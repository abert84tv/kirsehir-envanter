// Ortak arama: her sayfada aynı kurallar.
// - Birden çok kelime: her kelime kayıtta bir yerde geçmeli ("kuyu karaova", "acil kaman").
// - Türkçe harfe duyarsız: "yagmurlu" = "Yağmurlu".
// - Kod numarası sıfırsız da bulunur: "kuy12", "12" → KS-KUY-0012; tire ve boşluk önemsiz.
import { norm } from '@/lib/bicim';
const duz = (s: string) => s.replace(/[^a-z0-9]/g, '');
const sifirsiz = (s: string) => s.replace(/(^|[^0-9])0+(?=\d)/g, '$1');
export function kelimeler(q: string): string[] { return norm(q).split(/[\s,;]+/).map(x => x.trim()).filter(Boolean); }
/** Kayıt alanlarından aranabilir metin üretir (bir kez hesaplanıp saklanabilir). */
export function aramaMetni(...alanlar: unknown[]): string {
  const n = norm(alanlar.filter(x => x != null && x !== '').join(' '));
  const d = duz(n);
  return `${n} ${d} ${sifirsiz(d)}`;
}
export function eslesir(metin: string, q: string | string[]): boolean {
  const k = Array.isArray(q) ? q : kelimeler(q);
  return k.every(t => metin.includes(t) || metin.includes(duz(t)) || (/\d/.test(t) && metin.includes(sifirsiz(duz(t)))));
}
/** Kısa yol: alanlar doğrudan verilir */
export const ara = (q: string, ...alanlar: unknown[]) => !q.trim() || eslesir(aramaMetni(...alanlar), q);

// Sık aranan kayıtların metni bir kez hesaplanır (yüzlerce satırda yazarken akıcı kalsın)
const bellek = new WeakMap<object, string>();
export function onbellekMetin<T extends object>(x: T, f: (x: T) => unknown[]): string {
  let m = bellek.get(x); if (m === undefined) { m = aramaMetni(...f(x)); bellek.set(x, m); } return m;
}
