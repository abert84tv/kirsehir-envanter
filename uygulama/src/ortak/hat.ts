// Hat (boru / kablo güzergâhı) kuralları
import type { Hat } from '@/lib/tipler';
import type { HatGirdi } from '@/lib/sunucu';
export const HAT_MALZEME = ['PE100', 'PVC', 'Düktil', 'Çelik', 'AG kablo', 'OG kablo', 'Solar kablo'];
export function uzunluk(n: [number, number][]): number {
  let m = 0;
  for (let i = 1; i < n.length; i++) {
    const [a, b] = [n[i - 1], n[i]]; const r = Math.PI / 180;
    const d = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2;
    m += 2 * 6371000 * Math.asin(Math.sqrt(d));
  }
  return m;
}
export const uzunlukYaz = (m: number) => (m >= 1000 ? `${(m / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} km` : `${Math.round(m)} m`);
/** Eski programla aynı biçim: "Ø110 mm · PE100 · not" */
export const hatAciklama = (cap: string, malzeme: string, not: string) => [cap.trim() ? `Ø${cap.trim()} mm` : '', malzeme, not.trim()].filter(Boolean).join(' · ') || null;
export function hatKontrol(n: [number, number][], cap: string): string | null {
  if (n.length < 2) return 'Haritada en az iki noktaya dokunarak hattı çizin.';
  if (cap.trim() && !(Number(cap) > 0 && Number(cap) < 2000)) return 'Çapı milimetre olarak yazın (ör. 110).';
  return null;
}
export const hattanGirdi = (h: Hat): HatGirdi => ({ tur: h.tur, noktalar: h.noktalar, aciklama: h.aciklama || null, grup: h.grup });
