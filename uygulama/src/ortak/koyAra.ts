// Köy arama: resmî köy listesi (ilçesiyle) önce, konumu HGM yerleşim listesinden. Soru sormaz; konum yoksa haritaya değil listeye götürür.
import { norm } from '@/lib/bicim';
type Yerlesim = [string, number, number, string, string?][];
type Ilce = { name: string; lat: number; lon: number };
export interface Koy { ad: string; ilce: string; lat: number | null; lon: number | null; resmi: boolean }

const uzak = (a: number, b: number, c: number, d: number) => Math.hypot(a - c, (b - d) * Math.cos(a * Math.PI / 180)) * 111;
export function koyIndeksi(Y: Yerlesim, ilceler: Ilce[], koyler: Record<string, string[]>, ilceAd: (id: string) => string): Koy[] {
  const adla = new Map<string, Yerlesim>();
  for (const y of Y) if (y[3] === 'YKOY' || y[3] === 'BCK') { const k = norm(y[0]); adla.set(k, [...(adla.get(k) || []), y]); }
  const out: Koy[] = []; const kullanildi = new Set<Yerlesim[number]>();
  for (const [id, liste] of Object.entries(koyler)) {
    const ilce = ilceAd(id); const m = ilceler.find(d => d.name === ilce);
    for (const ad of liste) {
      const adaylar = (adla.get(norm(ad)) || []).filter(y => y[4] ? y[4] === ilce : !m || uzak(y[1], y[2], m.lat, m.lon) < 45);
      const y = adaylar.sort((a, b) => (m ? uzak(a[1], a[2], m.lat, m.lon) - uzak(b[1], b[2], m.lat, m.lon) : 0))[0];
      if (y) kullanildi.add(y);
      out.push({ ad, ilce, lat: y ? y[1] : null, lon: y ? y[2] : null, resmi: true });
    }
  }
  // İl dışındaki komşu yerleşimler de bulunabilsin (sonda, "çevre" diye)
  for (const y of Y) if (y[3] === 'YKOY' && !kullanildi.has(y)) out.push({ ad: y[0], ilce: y[4] || '', lat: y[1], lon: y[2], resmi: false });
  return out;
}
/** Baştan eşleşen önce, sonra içinde geçen; resmî köyler önce. */
export function koyAra(indeks: Koy[], q: string, sinir = 8): Koy[] {
  const n = norm(q.trim()); if (n.length < 2) return [];
  const bas: Koy[] = [], ic: Koy[] = [];
  for (const k of indeks) { const a = norm(k.ad); if (a.startsWith(n)) bas.push(k); else if (a.includes(n)) ic.push(k); }
  const sira = (a: Koy, b: Koy) => Number(b.resmi) - Number(a.resmi) || a.ad.localeCompare(b.ad, 'tr');
  return [...bas.sort(sira), ...ic.sort(sira)].slice(0, sinir);
}
/** Köy seçilince gidilecek yer: konum varsa harita, yoksa o köyün tesis listesi */
export const koyAdresi = (k: Koy) => (k.lat != null ? `/harita?lat=${k.lat}&lon=${k.lon}&ad=${encodeURIComponent(`${k.ad}${k.ilce ? ' · ' + k.ilce : ''}`)}` : `/envanter?q=${encodeURIComponent(k.ad)}`);

let bellek: Promise<Koy[]> | null = null;
/** Köy listesi ilk aramada indirilir (yaklaşık 50 kB) ve oturum boyunca saklanır */
export function koyIndeksiYukle(): Promise<Koy[]> {
  bellek ??= Promise.all([import('@kok/koyler.js'), import('@kok/kirsehir-data.js')]).then(([y, d]) =>
    koyIndeksi(y.YERLESIM, d.DISTRICTS, d.VILLAGES, id => d.DISTRICTS.find(x => x.id === id)?.name || id));
  return bellek;
}
