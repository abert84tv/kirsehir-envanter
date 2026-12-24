// Karahıdır raporları: seçilen döneme göre özet, depo seviyeleri, pompa ve enerji, su dengesi, olay günlüğü.
// Çıktı ortak Rapor biçimindedir: ekranda grafik ve tablo, indirirken Excel, Word, PDF, resim, CSV.
import { aralikGun, aralikMetni, gunStr, zamanDilimleri, type Aralik, type Rapor, type RaporGrafik, type RaporOzet } from '@/lib/rapor';
import { OLAY_AD, type Gecmis, type Saatlik } from './model';

export const BENZETIM_NOTU = 'BENZETİM VERİSİ: bu rapor gerçek ölçüm değildir. Pompa değerleri metrajdan, depo hacmi (50 m³), nüfus, kaynak debisi ve olaylar varsayımdır.';
export type RaporId = 'ozet' | 'depo' | 'pompa' | 'su' | 'olay';
export const RAPORLAR: { id: RaporId; ad: string; aciklama: string }[] = [
  { id: 'ozet', ad: 'Dönem özeti', aciklama: 'Basılan ve köye verilen su, pompa süresi, enerji ve kesinti bir arada' },
  { id: 'depo', ad: 'Depo seviyeleri', aciklama: 'Biriktirme deposu ve üç deponun en düşük, ortalama ve en yüksek doluluğu' },
  { id: 'pompa', ad: 'Pompa ve enerji', aciklama: 'Çalışma saati, kalkış sayısı, kWh ve birim enerji' },
  { id: 'su', ad: 'Su dengesi', aciklama: 'Pompalanan, köye verilen, kaçak, taşan ve verilemeyen su' },
  { id: 'olay', ad: 'Olay ve arıza günlüğü', aciklama: 'Kesinti, arıza, patlak ve kaçaklar, süreleriyle' }
];
export const DEPOLAR = [['top', 'Biriktirme deposu'], ['d2', 'DEP-0002'], ['d1', 'DEP-0001'], ['d3', 'DEP-0003']] as const;

/** Aralığın [başı, sonu) zaman damgaları */
export const sinirlar = (a: Aralik): [number, number] => { const s = new Date(a.son + 'T00:00'); s.setDate(s.getDate() + 1); return [new Date(a.bas + 'T00:00').getTime(), s.getTime()]; };
export function araliktaki(saatler: Saatlik[], a: Aralik) { const [b, s] = sinirlar(a); return saatler.filter(x => x.t >= b && x.t < s); }

export interface Toplam { saat: number; basilan: number; koy: number; eksik: number; kayip: number; tasma: number; kwh: number; kalkis: number; pompaSaat: number; kesintiSaat: number; kwhM3: number }
function topla(l: Saatlik[]): Toplam {
  const t = { saat: l.length, basilan: 0, koy: 0, eksik: 0, kayip: 0, tasma: 0, kwh: 0, kalkis: 0, pompaSaat: 0, kesintiSaat: 0, kwhM3: 0 };
  for (const s of l) { t.basilan += s.basilan; t.koy += s.koy; t.eksik += s.eksik; t.kayip += s.kayip; t.tasma += s.tasma; t.kwh += s.kwh; t.kalkis += s.kalkis; t.pompaSaat += s.pompaDk / 60; if (s.eksik > 0.05) t.kesintiSaat++; }
  t.kwhM3 = t.basilan > 0 ? t.kwh / t.basilan : 0;
  return t;
}
export const ozetle = (saatler: Saatlik[], a: Aralik) => topla(araliktaki(saatler, a));

export interface Dilim { ad: string; saatler: Saatlik[] }
/** İki güne kadar saat saat; sonra gün, hafta ya da ay. Verisi olmayan dilim atlanır. */
export function dilimler(saatler: Saatlik[], a: Aralik): Dilim[] {
  const l = araliktaki(saatler, a);
  if (aralikGun(a) <= 2) return l.map(s => ({ ad: new Date(s.t).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), saatler: [s] }));
  return zamanDilimleri(a).map(d => { const [b, s] = sinirlar({ bas: d.bas, son: d.son }); return { ad: d.ad, saatler: l.filter(x => x.t >= b && x.t < s) }; }).filter(d => d.saatler.length);
}
export const seviye = (l: Saatlik[], k: 'top' | 'd1' | 'd2' | 'd3') => {
  let az = 100, cok = 0, top = 0;
  for (const s of l) { az = Math.min(az, s[k]); cok = Math.max(cok, s[k]); top += s[k]; }
  return { az: l.length ? az : 0, cok, ort: l.length ? top / l.length : 0 };
};
/** Haftanın günü (Pazartesi 0) × saat: pompanın o saatte çalışma oranı (0–1) */
export function gunHaritasi(saatler: Saatlik[], a: Aralik): (number | null)[][] {
  const top = Array.from({ length: 7 }, () => Array<number>(24).fill(0)), n = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  for (const s of araliktaki(saatler, a)) { const d = new Date(s.t), g = (d.getDay() + 6) % 7, h = d.getHours(); top[g][h] += s.pompaDk / 60; n[g][h]++; }
  return top.map((satir, g) => satir.map((v, h) => (n[g][h] ? Math.min(1, v / n[g][h]) : null)));
}

const b1 = (x: number) => +x.toFixed(1);
export function karahidirRaporu(id: RaporId, g: Gecmis, a: Aralik): Rapor {
  const l = araliktaki(g.saatler, a), t = topla(l), D = dilimler(g.saatler, a), T = D.map(d => topla(d.saatler));
  const [bas, son] = sinirlar(a), olaylar = g.olaylar.filter(o => o.t >= bas && o.t < son);
  const tanim = RAPORLAR.find(r => r.id === id)!;
  const etiketler = D.map(d => d.ad);
  const cubuk = (baslik: string, birim: string, ...seriler: [string, (x: Toplam) => number][]): RaporGrafik => ({ baslik, birim, tur: 'cubuk', etiketler, seriler: seriler.map(([ad, f]) => ({ ad, degerler: T.map(x => b1(f(x))) })) });
  const seviyeGrafik: RaporGrafik = { baslik: 'Depo dolulukları (ortalama)', birim: ' %', tur: 'cizgi', etiketler, seriler: DEPOLAR.map(([k, ad]) => ({ ad, degerler: D.map(d => Math.round(seviye(d.saatler, k).ort)) })) };
  const suGrafik = cubuk('Pompalanan ve köye verilen su', ' m³', ['Pompalanan', x => x.basilan], ['Köye verilen', x => x.koy]);
  const temel: RaporOzet[] = [
    { ad: 'Pompalanan su', deger: Math.round(t.basilan), birim: 'm³' }, { ad: 'Köye verilen', deger: Math.round(t.koy), birim: 'm³' },
    { ad: 'Pompa çalışması', deger: b1(t.pompaSaat), birim: 'saat' }, { ad: 'Enerji', deger: Math.round(t.kwh), birim: 'kWh' },
    { ad: 'Birim enerji', deger: t.kwhM3.toFixed(2).replace('.', ','), birim: 'kWh/m³' }, { ad: 'Su verilemeyen', deger: t.kesintiSaat, birim: 'saat' }
  ];
  const sayi = (ad: string, kesir = 1) => ({ ad, tur: 'sayi' as const, kesir });
  const ortak = { baslik: `Karahıdır içme suyu: ${tanim.ad.toLocaleLowerCase('tr-TR')}`, altBaslik: 'Kırşehir İl Özel İdaresi · Merkez / Karahıdır', aralik: aralikMetni(a), dipnot: BENZETIM_NOTU, dosya: `karahidir-${id}-${a.bas}-${gunStr(new Date(son - 1))}` };
  const zaman = { ad: aralikGun(a) <= 2 ? 'Saat' : 'Dönem' };
  if (id === 'depo') return { ...ortak, grafikler: l.length ? [seviyeGrafik] : [], ozet: DEPOLAR.map(([k, ad]) => ({ ad: `${ad} en düşük`, deger: Math.round(seviye(l, k).az), birim: '%' })),
    tablolar: [{ baslik: 'Doluluk (%)', sutunlar: [zaman, ...DEPOLAR.flatMap(([, ad]) => [sayi(`${ad} en az`, 0), sayi(`${ad} ort.`, 0), sayi(`${ad} en çok`, 0)])],
      satirlar: D.map(d => [d.ad, ...DEPOLAR.flatMap(([k]) => { const s = seviye(d.saatler, k); return [Math.round(s.az), Math.round(s.ort), Math.round(s.cok)]; })]) }] };
  if (id === 'pompa') return { ...ortak, ozet: [temel[2], { ad: 'Kalkış', deger: t.kalkis }, temel[3], temel[4]], grafikler: l.length ? [cubuk('Pompa çalışma süresi', ' saat', ['Çalışma', x => x.pompaSaat]), cubuk('Enerji tüketimi', ' kWh', ['Enerji', x => x.kwh])] : [],
    tablolar: [{ baslik: 'Pompa', sutunlar: [zaman, sayi('Çalışma (saat)'), sayi('Kalkış', 0), sayi('Pompalanan (m³)'), sayi('Enerji (kWh)'), sayi('kWh/m³', 2)],
      satirlar: D.map((d, i) => [d.ad, b1(T[i].pompaSaat), T[i].kalkis, b1(T[i].basilan), b1(T[i].kwh), +T[i].kwhM3.toFixed(2)]), toplam: ['Toplam', b1(t.pompaSaat), t.kalkis, b1(t.basilan), b1(t.kwh), +t.kwhM3.toFixed(2)] }] };
  if (id === 'su') return { ...ortak, ozet: [temel[0], temel[1], { ad: 'Kaçak', deger: Math.round(t.kayip), birim: 'm³' }, { ad: 'Verilemeyen', deger: Math.round(t.eksik), birim: 'm³' }], grafikler: l.length ? [suGrafik] : [],
    tablolar: [{ baslik: 'Su dengesi (m³)', sutunlar: [zaman, sayi('Pompalanan'), sayi('Köye verilen'), sayi('Kaçak'), sayi('Taşan'), sayi('Verilemeyen')],
      satirlar: D.map((d, i) => [d.ad, b1(T[i].basilan), b1(T[i].koy), b1(T[i].kayip), b1(T[i].tasma), b1(T[i].eksik)]), toplam: ['Toplam', b1(t.basilan), b1(t.koy), b1(t.kayip), b1(t.tasma), b1(t.eksik)] }] };
  const olayTablo = { baslik: 'Olaylar', sutunlar: [{ ad: 'Başlangıç' }, { ad: 'Olay' }, sayi('Süre (saat)', 0)], satirlar: olaylar.map(o => [new Date(o.t).toLocaleString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }), OLAY_AD[o.tur], Math.round((o.bitis - o.t) / 3_600_000)]) };
  if (id === 'olay') {
    const turler = [...new Set(olaylar.map(o => o.tur))];
    return { ...ortak, ozet: [{ ad: 'Olay', deger: olaylar.length }, temel[5]], grafikler: turler.length ? [{ baslik: 'Olay sayısı', tur: 'yatay', etiketler: turler.map(x => OLAY_AD[x]), seriler: [{ ad: 'Olay', degerler: turler.map(x => olaylar.filter(o => o.tur === x).length) }] }] : [], tablolar: [olayTablo] };
  }
  return { ...ortak, ozet: l.length ? [...temel, { ad: 'Olay', deger: olaylar.length }] : [], grafikler: l.length ? [suGrafik, seviyeGrafik] : [],
    tablolar: [{ baslik: 'Dönem özeti', sutunlar: [zaman, sayi('Pompalanan (m³)'), sayi('Köye verilen (m³)'), sayi('Pompa (saat)'), sayi('Enerji (kWh)'), sayi('En düşük depo (%)', 0)],
      satirlar: D.map((d, i) => [d.ad, b1(T[i].basilan), b1(T[i].koy), b1(T[i].pompaSaat), b1(T[i].kwh), Math.round(Math.min(...(['d1', 'd2', 'd3'] as const).map(k => seviye(d.saatler, k).az)))]) }, olayTablo] };
}
