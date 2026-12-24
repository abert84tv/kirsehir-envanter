// Sanal benzetimi envanterdeki bir kuyu–depo çiftine bağlar. Envanter yalnız OKUNUR; envanterde boş olan değerler örnek kalır.
import { uzunluk } from '@/ortak/hat';
import type { Hat, Tesis } from '@/lib/tipler';
import type { SanalAyar } from './sanal';

export interface Cift { kuyu: Tesis; depo: Tesis }
const konumlu = (t: Tesis) => t.lat != null && t.lon != null;
/** Aynı köyde hem kuyusu hem deposu olan ilk yer (koordinatlı) */
export function varsayilanCift(tesisler: Tesis[]): Cift | null {
  for (const depo of tesisler) {
    if (depo.tur !== 'depo' || !depo.koy || !konumlu(depo)) continue;
    const kuyu = tesisler.find(t => t.tur === 'kuyu' && t.koy === depo.koy && t.ilce === depo.ilce && konumlu(t));
    if (kuyu) return { kuyu, depo };
  }
  return null;
}
const UC_PAYI_M = 150;
const ELEKTRIK = ['ag', 'og', 'dc'];
/** Kuyu ile depoyu birleştiren kayıtlı su hattı, kuyudan depoya doğru; yoksa null */
export function hatBul(kuyu: Tesis, depo: Tesis, hatlar: Hat[]): [number, number][] | null {
  if (!konumlu(kuyu) || !konumlu(depo)) return null;
  const a: [number, number] = [kuyu.lat!, kuyu.lon!], b: [number, number] = [depo.lat!, depo.lon!];
  const adaylar: { noktalar: [number, number][]; puan: number }[] = [];
  for (const h of hatlar) {
    if (h.noktalar.length < 2 || ELEKTRIK.includes(h.tur)) continue;
    for (const n of [h.noktalar, [...h.noktalar].reverse()]) {
      const bas = uzunluk([a, n[0]]), son = uzunluk([b, n[n.length - 1]]);
      if (bas <= UC_PAYI_M && son <= UC_PAYI_M) adaylar.push({ noktalar: n, puan: bas + son + (h.tur === 'terfi' ? 0 : 1000) });
    }
  }
  return adaylar.sort((x, y) => x.puan - y.puan)[0]?.noktalar ?? null;
}
const poz = (x: unknown) => { const n = Number(String(x ?? '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null; };
/** Envanterde yazılı değerleri benzetim ayarına taşır (uzunlukM: çizili hattın ya da kuş uçuşu mesafenin metresi) */
export function envanterAyari(a: SanalAyar, kuyu: Tesis, depo: Tesis, uzunlukM: number): SanalAyar {
  const k = kuyu.d || {}, d = depo.d || {};
  const debi = poz(k.debi), statik = poz(k.statik), dinamik = poz(k.dinamik), hacimM3 = poz(d.hacim);
  const pompaDebi = debi ? +(debi * 3.6).toFixed(1) : a.pompaDebi;   // envanterde debi L/s
  const kenar = hacimM3 ? +Math.sqrt(hacimM3 / (a.depoYukseklik * Math.max(1, a.goz))).toFixed(2) : null;
  return { ...a, koy: depo.koy || kuyu.koy, kuyuKod: kuyu.kod, depoKod: depo.kod,
    hatUzunlukM: uzunlukM > 0 ? Math.round(uzunlukM) : poz(d.terfiUzunluk) ?? a.hatUzunlukM,
    hatIcCapMm: poz(d.terfiCap) ?? a.hatIcCapMm, pompaDebi,
    statikSeviye: statik ?? a.statikSeviye, dusum: statik && dinamik && dinamik > statik ? (dinamik - statik) / pompaDebi : a.dusum,
    depoEn: kenar ?? a.depoEn, depoBoy: kenar ?? a.depoBoy, nufus: poz(d.nufus) ?? a.nufus };
}
/** Envanterden hangi değerlerin geldiğini ekranda söylemek için */
export function envanterdenGelen(kuyu: Tesis, depo: Tesis): string[] {
  const k = kuyu.d || {}, d = depo.d || {};
  return [poz(k.debi) && 'kuyu debisi', poz(k.statik) && 'statik seviye', poz(k.statik) && poz(k.dinamik) && 'dinamik seviye', poz(d.hacim) && 'depo hacmi', poz(d.terfiCap) && 'hat çapı', poz(d.nufus) && 'nüfus'].filter(Boolean) as string[];
}
