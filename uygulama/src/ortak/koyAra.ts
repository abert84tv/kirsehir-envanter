// Köy arama: yalnız Kırşehir ilinin resmî köy listesi (ilçesiyle) ve ilçe merkezleri, konumu HGM yerleşim listesinden. Soru sormaz; konum yoksa haritaya değil listeye götürür.
import { norm } from '@/lib/bicim';
type Yerlesim = [string, number, number, string, string?][];
type Ilce = { name: string; lat: number; lon: number };
export interface Koy { ad: string; ilce: string; lat: number | null; lon: number | null; resmi: boolean }

const uzak = (a: number, b: number, c: number, d: number) => Math.hypot(a - c, (b - d) * Math.cos(a * Math.PI / 180)) * 111;
export function koyIndeksi(Y: Yerlesim, ilceler: Ilce[], koyler: Record<string, string[]>, ilceAd: (id: string) => string): Koy[] {
  const adla = new Map<string, Yerlesim>();
  for (const y of Y) if (y[3] === 'YKOY' || y[3] === 'BCK') { const k = norm(y[0]); adla.set(k, [...(adla.get(k) || []), y]); }
  const out: Koy[] = [];
  for (const [id, liste] of Object.entries(koyler)) {
    const ilce = ilceAd(id); const m = ilceler.find(d => d.name === ilce);
    for (const ad of liste) {
      const adaylar = (adla.get(norm(ad)) || []).filter(y => y[4] ? y[4] === ilce : !m || uzak(y[1], y[2], m.lat, m.lon) < 45);
      const y = adaylar.sort((a, b) => (m ? uzak(a[1], a[2], m.lat, m.lon) - uzak(b[1], b[2], m.lat, m.lon) : 0))[0];
      out.push({ ad, ilce, lat: y ? y[1] : null, lon: y ? y[2] : null, resmi: true });
    }
  }
  // Yalnız Kırşehir ili: resmî köy listesi ve ilçe merkezleri. İl dışındaki komşu yerleşimler aramada çıkmaz.
  for (const m of ilceler) { const ad = m.name === 'Merkez' ? 'Kırşehir' : m.name; if (!out.some(k => norm(k.ad) === norm(ad))) out.push({ ad, ilce: m.name === 'Merkez' ? 'il merkezi' : 'ilçe merkezi', lat: m.lat, lon: m.lon, resmi: true }); }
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
/** Bir noktaya en yakın yerleşim (haritadan tesis eklerken köy ve ilçe kendiliğinden yazılır) */
export function enYakinKoy(indeks: Koy[], lat: number, lon: number): { koy: Koy; m: number } | null {
  const c = Math.cos(lat * Math.PI / 180); let en: Koy | null = null, d = Infinity;
  for (const k of indeks) { if (k.lat == null || k.lon == null) continue; const dd = (k.lat - lat) ** 2 + ((k.lon - lon) * c) ** 2; if (dd < d) { d = dd; en = k; } }
  return en ? { koy: en, m: Math.sqrt(d) * 111320 } : null;
}
