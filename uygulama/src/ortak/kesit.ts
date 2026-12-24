// Hat kesiti: çizilen güzergâh boyunca mesafe ve yükseklik profili (eski programdaki "Hat Kesiti" ile aynı hesap).
// Yükseklik Open-Meteo'nun ücretsiz yükseklik servisinden alınır (yalnız nokta koordinatları gider); sonuç cihazda saklanır.
import { uzunluk } from './hat';
import { donustur } from './koordinat';
import type { Rapor } from '@/lib/rapor';
export interface Ornek { d: number; lat: number; lon: number; h: number | null }
/** Güzergâhı eşit aralıklı en çok n noktaya böler (köşeler dahil) */
export function orneklem(noktalar: [number, number][], n = 180): Ornek[] {
  if (noktalar.length < 2) return [];
  const toplam = uzunluk(noktalar); const adim = Math.max(toplam / (n - 1), 5);
  const out: Ornek[] = []; let d0 = 0;
  for (let i = 1; i < noktalar.length; i++) {
    const [a, b] = [noktalar[i - 1], noktalar[i]]; const parca = uzunluk([a, b]);
    const ilk = out.length ? Math.ceil(d0 / adim) * adim - d0 : 0;
    for (let x = ilk; x < parca; x += adim) { const t = parca ? x / parca : 0; out.push({ d: d0 + x, lat: a[0] + (b[0] - a[0]) * t, lon: a[1] + (b[1] - a[1]) * t, h: null }); }
    d0 += parca;
  }
  const son = noktalar[noktalar.length - 1]; out.push({ d: d0, lat: son[0], lon: son[1], h: null });
  return out;
}
export interface KesitOzet { min: number; max: number; fark: number; cikis: number; inis: number; egimMax: number }
export function kesitOzet(o: Ornek[]): KesitOzet | null {
  const h = o.filter(x => x.h != null) as (Ornek & { h: number })[]; if (h.length < 2) return null;
  let cikis = 0, inis = 0, egimMax = 0;
  for (let i = 1; i < h.length; i++) { const dh = h[i].h - h[i - 1].h, dd = h[i].d - h[i - 1].d; if (dh > 0) cikis += dh; else inis -= dh; if (dd > 0) egimMax = Math.max(egimMax, Math.abs(dh / dd) * 100); }
  const y = h.map(x => x.h); return { min: Math.min(...y), max: Math.max(...y), fark: h[h.length - 1].h - h[0].h, cikis, inis, egimMax };
}
const BELLEK = 'ks2-rakim';
const anahtar = (o: { lat: number; lon: number }) => `${o.lat.toFixed(4)},${o.lon.toFixed(4)}`;
/** Yükseklikleri getirir: önce cihazdaki bellek, eksikler servise 100'erli gider */
export async function rakimGetir(o: Ornek[]): Promise<Ornek[]> {
  let b: Record<string, number> = {}; try { b = JSON.parse(localStorage.getItem(BELLEK) || '{}') || {}; } catch { b = {}; }
  const sonuc = o.map(x => ({ ...x, h: b[anahtar(x)] ?? null }));
  const eksik = sonuc.filter(x => x.h == null);
  for (let i = 0; i < eksik.length; i += 100) {
    const par = eksik.slice(i, i + 100);
    const u = `https://api.open-meteo.com/v1/elevation?latitude=${par.map(p => p.lat.toFixed(5)).join(',')}&longitude=${par.map(p => p.lon.toFixed(5)).join(',')}`;
    const r = await fetch(u); if (!r.ok) throw new Error(`Yükseklik servisi yanıt vermedi (${r.status}).`);
    const j = await r.json() as { elevation?: (number | null)[] };
    (j.elevation || []).forEach((h, k) => { if (par[k] && h != null) { par[k].h = h; b[anahtar(par[k])] = h; } });
  }
  try { const k = Object.keys(b); if (k.length > 6000) for (const x of k.slice(0, k.length - 6000)) delete b[x]; localStorage.setItem(BELLEK, JSON.stringify(b)); } catch { /* depolama dolu */ }
  return sonuc;
}

/** Hat kesiti raporu: özet, profil grafiği, kırılma noktaları ve eşit aralıklı kot tablosu (Excel/Word/PDF/JPEG çıktısı için) */
export function kesitRaporu(noktalar: [number, number][], profil: Ornek[] | null, o: { ad?: string; aciklama?: string; aralikM?: number } = {}): Rapor {
  const boy = uzunluk(noktalar);
  const oz = profil ? kesitOzet(profil) : null;
  const ad = o.ad || 'Hat kesiti';
  const ozet: Rapor['ozet'] = [{ ad: 'Uzunluk', deger: Math.round(boy * 10) / 10, birim: ' m' }, { ad: 'Kırılma noktası', deger: noktalar.length }];
  if (oz && profil) ozet.push({ ad: 'Başlangıç kotu', deger: Math.round(profil[0].h ?? 0), birim: ' m' }, { ad: 'Bitiş kotu', deger: Math.round(profil[profil.length - 1].h ?? 0), birim: ' m' },
    { ad: 'Kot farkı', deger: Math.round(oz.fark * 10) / 10, birim: ' m' }, { ad: 'En yüksek / en alçak', deger: `${Math.round(oz.max)} / ${Math.round(oz.min)} m` },
    { ad: 'Toplam çıkış / iniş', deger: `${Math.round(oz.cikis)} / ${Math.round(oz.inis)} m` }, { ad: 'En dik eğim', deger: `%${oz.egimMax.toFixed(1)}` });
  // Kırılma noktaları: her köşenin mesafesi ve (varsa) kotu
  let d = 0;
  const kirilma = noktalar.map((p, i) => {
    if (i) d += uzunluk([noktalar[i - 1], p]);
    const en = profil?.reduce((a, b) => (Math.abs(b.d - d) < Math.abs(a.d - d) ? b : a), profil[0]);
    const [y, x] = itrf(p[0], p[1]);
    return [i + 1, Math.round(d * 10) / 10, i ? Math.round(uzunluk([noktalar[i - 1], p]) * 10) / 10 : 0, +p[0].toFixed(7), +p[1].toFixed(7), y, x, en?.h != null ? Math.round(en.h * 10) / 10 : null];
  });
  const tablolar: Rapor['tablolar'] = [{ baslik: 'Kırılma noktaları', sutunlar: [{ ad: 'No', tur: 'sayi' }, { ad: 'Mesafe (m)', tur: 'sayi', kesir: 1 }, { ad: 'Önceki noktadan (m)', tur: 'sayi', kesir: 1 }, { ad: 'Enlem', tur: 'sayi', kesir: 7 }, { ad: 'Boylam', tur: 'sayi', kesir: 7 }, { ad: 'ITRF96 sağa (Y)', tur: 'sayi', kesir: 2 }, { ad: 'ITRF96 yukarı (X)', tur: 'sayi', kesir: 2 }, { ad: 'Arazi kotu (m)', tur: 'sayi', kesir: 1 }], satirlar: kirilma }];
  const grafikler: Rapor['grafikler'] = [];
  if (profil && oz) {
    const h = profil.filter(x => x.h != null) as (Ornek & { h: number })[];
    const adim = o.aralikM || (boy > 5000 ? 100 : boy > 1500 ? 50 : 25);
    const sec: (Ornek & { h: number })[] = []; let sonraki = 0;
    for (const p of h) if (p.d >= sonraki - 1e-6 || p === h[h.length - 1]) { sec.push(p); sonraki = (Math.floor(p.d / adim) + 1) * adim; }
    tablolar.push({ baslik: `Kot tablosu (her ${adim} m)`, sutunlar: [{ ad: 'Mesafe (m)', tur: 'sayi', kesir: 1 }, { ad: 'Arazi kotu (m)', tur: 'sayi', kesir: 1 }, { ad: 'Başlangıca göre (m)', tur: 'sayi', kesir: 1 }, { ad: 'Eğim (%)', tur: 'sayi', kesir: 1 }, { ad: 'Enlem', tur: 'sayi', kesir: 7 }, { ad: 'Boylam', tur: 'sayi', kesir: 7 }],
      satirlar: sec.map((p, i) => [Math.round(p.d * 10) / 10, Math.round(p.h * 10) / 10, Math.round((p.h - h[0].h) * 10) / 10, i ? Math.round(((p.h - sec[i - 1].h) / Math.max(p.d - sec[i - 1].d, 1)) * 1000) / 10 : null, +p.lat.toFixed(7), +p.lon.toFixed(7)]) });
    const g = h.length > 60 ? h.filter((_, i) => i % Math.ceil(h.length / 60) === 0 || i === h.length - 1) : h;
    grafikler.push({ baslik: 'Yükseklik profili', tur: 'cizgi', etiketler: g.map(p => `${Math.round(p.d)} m`), seriler: [{ ad: 'Arazi kotu', degerler: g.map(p => Math.round(p.h * 10) / 10) }], birim: ' m', taban: Math.floor((oz.min - 5) / 10) * 10 });
  }
  return { baslik: ad, altBaslik: 'Kırşehir İl Özel İdaresi · Hat kesiti', filtre: o.aciklama ? [o.aciklama] : [], ozet, grafikler, tablolar,
    dipnot: profil ? 'Arazi kotu Open-Meteo sayısal arazi modelinden alınmıştır; birkaç metre sapabilir. Terfi ve basınç hesabında sahada ölçülen kot esas alınmalıdır.' : 'Yükseklik profili çıkarılmadığı için yalnız mesafeler verilmiştir.', dosya: ad };
}
function itrf(lat: number, lon: number): [number, number] {
  const r = donustur('derece', String(lat), String(lon)); if (typeof r === 'string') return [0, 0];
  const v = r.satirlar.find(s => s.id === 'ITRF96')!.deger.split(',').map(x => parseFloat(x)); return [v[0], v[1]];
}
