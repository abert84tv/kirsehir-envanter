// Hat kesiti: çizilen güzergâh boyunca mesafe ve yükseklik profili (eski programdaki "Hat Kesiti" ile aynı hesap).
// Yükseklik Open-Meteo'nun ücretsiz yükseklik servisinden alınır (yalnız nokta koordinatları gider); sonuç cihazda saklanır.
import { uzunluk } from './hat';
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
