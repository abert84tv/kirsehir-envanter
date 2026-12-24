// Karahıdır tesislerini envanterden bulur. Envanter yalnız OKUNUR; koordinat ve hat koda gömülmez.
import { uzunluk } from '@/ortak/hat';
import type { Hat, Tesis } from '@/lib/tipler';

export const KODLAR = { toplama: 'KS-KUY-0042', d2: 'KS-DEP-0002', d1: 'KS-DEP-0001', d3: 'KS-DEP-0003' } as const;
export type Yol = [number, number][];
export interface Saha {
  toplama: Tesis; d1: Tesis; d2: Tesis; d3: Tesis;
  /** su akışı yönünde */ terfi: Yol; isale1: Yol; isale3: Yol;
  /** hat haritada çizili mi (değilse kuş uçuşu) */ cizili: { terfi: boolean; isale1: boolean; isale3: boolean };
  terfiM: number; isale1M: number; isale3M: number;
}
const UC_PAYI_M = 150, ELEKTRIK = ['ag', 'og', 'dc'];
const konum = (t: Tesis): [number, number] => [t.lat!, t.lon!];
/** İki tesisi birleştiren kayıtlı su hattı, ilkinden ikinciye doğru; yoksa null */
export function hatBul(a: Tesis, b: Tesis, hatlar: Hat[]): Yol | null {
  const adaylar: { noktalar: Yol; puan: number }[] = [];
  for (const h of hatlar) {
    if (h.noktalar.length < 2 || ELEKTRIK.includes(h.tur)) continue;
    for (const n of [h.noktalar, [...h.noktalar].reverse()]) {
      const bas = uzunluk([konum(a), n[0]]), son = uzunluk([konum(b), n[n.length - 1]]);
      if (bas <= UC_PAYI_M && son <= UC_PAYI_M) adaylar.push({ noktalar: n, puan: bas + son + (h.tur === 'terfi' ? 0 : 1000) });
    }
  }
  return adaylar.sort((x, y) => x.puan - y.puan)[0]?.noktalar ?? null;
}
export function sahaBul(tesisler: Tesis[], hatlar: Hat[]): Saha | null {
  const bul = (kod: string) => tesisler.find(t => t.kod === kod && t.lat != null && t.lon != null);
  const toplama = bul(KODLAR.toplama), d1 = bul(KODLAR.d1), d2 = bul(KODLAR.d2), d3 = bul(KODLAR.d3);
  if (!toplama || !d1 || !d2 || !d3) return null;
  const terfi = hatBul(toplama, d2, hatlar), isale1 = hatBul(d2, d1, hatlar), isale3 = hatBul(d2, d3, hatlar);
  const yol = (h: Yol | null, a: Tesis, b: Tesis): Yol => h ?? [konum(a), konum(b)];
  const s = { toplama, d1, d2, d3, terfi: yol(terfi, toplama, d2), isale1: yol(isale1, d2, d1), isale3: yol(isale3, d2, d3), cizili: { terfi: !!terfi, isale1: !!isale1, isale3: !!isale3 } };
  return { ...s, terfiM: uzunluk(s.terfi), isale1M: uzunluk(s.isale1), isale3M: uzunluk(s.isale3) };
}
