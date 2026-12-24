// Biçimlendirme yardımcıları — tarih, sayı, Türkçe karşılaştırma.
const tr = 'tr-TR';
export const sayi = (n: number | null | undefined, kesir = 0) =>
  n == null || Number.isNaN(n) ? '—' : n.toLocaleString(tr, { maximumFractionDigits: kesir, minimumFractionDigits: 0 });
export function tarih(iso?: string | null, saat = false): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString(tr, { day: '2-digit', month: '2-digit', year: 'numeric', ...(saat ? { hour: '2-digit', minute: '2-digit' } : {}) });
}
export function goreli(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso).getTime();
  if (Number.isNaN(d)) return '—';
  const fark = (Date.now() - d) / 1000;
  const ileri = fark < 0; const s = Math.abs(fark);
  const f = (n: number, b: string) => `${Math.round(n)} ${b} ${ileri ? 'sonra' : 'önce'}`;
  if (s < 60) return ileri ? 'birazdan' : 'az önce';
  if (s < 3600) return f(s / 60, 'dk');
  if (s < 86400) return f(s / 3600, 'saat');
  if (s < 86400 * 30) return f(s / 86400, 'gün');
  if (s < 86400 * 365) return f(s / 86400 / 30, 'ay');
  return f(s / 86400 / 365, 'yıl');
}
/** Tarih alanını ISO'ya çevirir: eski program 'gg.aa.yyyy' yazar, yeni arayüzün tarih kutusu 'yyyy-aa-gg' */
export function isoTarih(v: unknown): string | null {
  const s = String(v ?? '').trim(); const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(s);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s : null;
}
export const gunFarki = (iso?: string | null) => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 86400000) : null);
// Türkçe harf duyarsız arama anahtarı
export const norm = (s: unknown) => String(s ?? '').toLocaleLowerCase(tr)
  .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/i̇/g, 'i');
export const karsilastir = (a: unknown, b: unknown) => {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a ?? '').localeCompare(String(b ?? ''), tr, { numeric: true, sensitivity: 'base' });
};
export const basHarfler = (ad: string) => ad.split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]?.toLocaleUpperCase(tr)).join('');
export const koordinat = (lat?: number | null, lon?: number | null) => (lat == null || lon == null ? '—' : `${lat.toFixed(5)}, ${lon.toFixed(5)}`);
/** Haritanın balonu ve yazdırma penceresi HTML yorumlar: kayıttan gelen metin önce buradan geçer */
export const kacis = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
