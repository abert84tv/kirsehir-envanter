// Hat (boru / kablo güzergâhı) kuralları
import type { Hat } from '@/lib/tipler';
import { HAT_TURU } from '@/lib/sabitler';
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

// Hat grupları (Hat 1, Hat 2 …): eski programdaki gibi her grup kendi rengiyle çizilir.
// Renkler programın renk kartelasından (mavi, kırmızı, yeşil, turuncu, mor, camgöbeği, pembe, zeytin, gri).
export const GRUP_PALET = ['#1366d6', '#d92d20', '#15803d', '#c2620a', '#7c3aed', '#0e7490', '#db2777', '#4d7c0f', '#475569'];
export function grupRenk(ad: string | null | undefined): string | null {
  if (!ad) return null;
  const m = /(\d+)\s*$/.exec(ad);
  let i = 0;
  if (m) i = parseInt(m[1], 10) - 1;
  else for (const c of ad) i = (i * 31 + c.charCodeAt(0)) >>> 0;
  return GRUP_PALET[((i % GRUP_PALET.length) + GRUP_PALET.length) % GRUP_PALET.length];
}
export interface HatGorunum { ad: string; renk: string; tur: string }
/** Her hattın haritadaki adı ve rengi. Grubu yazılmamış hatlar, tesisinde birden çok hat varsa sırayla Hat 1, Hat 2 … sayılır. */
export function hatGorunumleri(hatlar: Hat[]): Map<number, HatGorunum> {
  const out = new Map<number, HatGorunum>();
  const tesise = new Map<string, Hat[]>();
  for (const h of hatlar) { const k = String(h.tesisDbId ?? 'yok'); tesise.set(k, [...(tesise.get(k) || []), h]); }
  for (const liste of tesise.values()) {
    const coklu = liste.length > 1;
    let n = 0;
    const kullanilan = new Set(liste.map(h => h.grup).filter(Boolean));
    for (const h of [...liste].sort((a, b) => a.id - b.id)) {
      const turAd = HAT_TURU[h.tur]?.ad || h.tur;
      if (h.grup) { out.set(h.id, { ad: h.grup, renk: grupRenk(h.grup)!, tur: turAd }); continue; }
      if (!coklu) { out.set(h.id, { ad: turAd, renk: HAT_TURU[h.tur]?.renk || GRUP_PALET[0], tur: turAd }); continue; }
      do n++; while (kullanilan.has(`Hat ${n}`));
      out.set(h.id, { ad: `Hat ${n}`, renk: grupRenk(`Hat ${n}`)!, tur: turAd });
    }
  }
  return out;
}
/** Yeni çizilecek hat için önerilen grup adı (tesisin hatlarından sonraki numara) */
export function sonrakiGrup(hatlar: Hat[]): string {
  const g = hatGorunumleri(hatlar); let en = 0;
  for (const v of g.values()) { const m = /^Hat\s+(\d+)$/i.exec(v.ad); if (m) en = Math.max(en, +m[1]); }
  return `Hat ${Math.max(en, hatlar.length) + 1}`;
}
