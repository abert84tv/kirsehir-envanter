// Ortak rapor modeli: her ekran raporunu bu biçimde kurar; aynı rapor Excel, Word, PDF, resim, CSV ve yazdırma olarak çıkar.
export type Hucre = string | number | null | undefined;
export type SutunTur = 'metin' | 'sayi' | 'para' | 'yuzde' | 'tarih';
export interface RaporSutun { ad: string; tur?: SutunTur; kesir?: number }
export interface RaporTablo { baslik?: string; sutunlar: RaporSutun[]; satirlar: Hucre[][]; toplam?: Hucre[] }
export type GrafikTur = 'cubuk' | 'yatay' | 'cizgi' | 'halka' | 'yigin';
export interface RaporGrafik { baslik: string; tur: GrafikTur; etiketler: string[]; seriler: { ad: string; degerler: number[] }[]; birim?: string; /** Çizgi grafikte dikey eksen sıfırdan değil bu değerden başlar (ör. arazi kotu) */ taban?: number }
export interface RaporOzet { ad: string; deger: string | number; birim?: string }
export interface Rapor {
  baslik: string; altBaslik?: string; aralik?: string; filtre?: string[];
  ozet?: RaporOzet[]; grafikler?: RaporGrafik[]; tablolar: RaporTablo[]; dipnot?: string; dosya: string;
}

/** Sabit sırada atanan dizi renkleri (renk-körlüğüne göre denetlenmiş sıra). Dokuzuncu dizi "Diğer"e katılır. */
export const SERI_RENK = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
export const SERI_RENK_KOYU = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];

const tr = 'tr-TR';
export const hucreMetni = (v: Hucre, s?: RaporSutun): string => {
  if (v == null || v === '') return '';
  if (typeof v === 'number') {
    const k = s?.kesir ?? (s?.tur === 'para' ? 2 : Number.isInteger(v) ? 0 : 2);
    const m = v.toLocaleString(tr, { minimumFractionDigits: s?.tur === 'para' ? 2 : 0, maximumFractionDigits: k });
    return s?.tur === 'para' ? `${m} ₺` : s?.tur === 'yuzde' ? `%${m}` : m;
  }
  return String(v);
};
export const dosyaAdi = (s: string) => s.toLocaleLowerCase(tr).replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'rapor';

/** Bir dağılımı en fazla n dilime indirir; kalanlar "Diğer" olur. */
export function dilimle(cift: [string, number][], n = 8): [string, number][] {
  const s = [...cift].filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
  if (s.length <= n) return s;
  const bas = s.slice(0, n - 1); const kalan = s.slice(n - 1).reduce((a, x) => a + x[1], 0);
  return [...bas, ['Diğer', kalan]];
}

// ── Tarih aralığı
export interface Aralik { bas: string; son: string } // YYYY-MM-DD, ikisi de dahil
export const gunStr = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function sonGunler(n: number): Aralik { const s = new Date(); const b = new Date(); b.setDate(b.getDate() - (n - 1)); return { bas: gunStr(b), son: gunStr(s) }; }
export const aralikta = (iso: string | null | undefined, a: Aralik) => { if (!iso) return false; const g = gunStr(new Date(iso)); return g >= a.bas && g <= a.son; };
export const aralikGun = (a: Aralik) => Math.round((new Date(a.son).getTime() - new Date(a.bas).getTime()) / 86400000) + 1;
export const aralikMetni = (a: Aralik) => { const f = (s: string) => new Date(s + 'T12:00').toLocaleDateString(tr, { day: 'numeric', month: 'long', year: 'numeric' }); return a.bas === a.son ? f(a.bas) : `${f(a.bas)} – ${f(a.son)} (${aralikGun(a)} gün)`; };
/** Aralığı grafik için gün, hafta ya da ay dilimlerine böler. */
export function zamanDilimleri(a: Aralik): { ad: string; bas: string; son: string }[] {
  const gun = aralikGun(a); const out: { ad: string; bas: string; son: string }[] = [];
  const b = new Date(a.bas + 'T12:00'), s = new Date(a.son + 'T12:00');
  if (gun <= 31) for (const d = new Date(b); d <= s; d.setDate(d.getDate() + 1)) out.push({ ad: d.toLocaleDateString(tr, { day: 'numeric', month: 'short' }), bas: gunStr(d), son: gunStr(d) });
  else if (gun <= 120) for (const d = new Date(b); d <= s; d.setDate(d.getDate() + 7)) { const e = new Date(d); e.setDate(e.getDate() + 6); out.push({ ad: d.toLocaleDateString(tr, { day: 'numeric', month: 'short' }), bas: gunStr(d), son: gunStr(e > s ? s : e) }); }
  else for (const d = new Date(b.getFullYear(), b.getMonth(), 1, 12); d <= s; d.setMonth(d.getMonth() + 1)) { const e = new Date(d.getFullYear(), d.getMonth() + 1, 0, 12); out.push({ ad: d.toLocaleDateString(tr, { month: 'short', year: '2-digit' }), bas: gunStr(d < b ? b : d), son: gunStr(e > s ? s : e) }); }
  return out;
}
export const dilimSay = <T,>(liste: T[], tarihi: (x: T) => string | null | undefined, a: Aralik) =>
  zamanDilimleri(a).map(d => ({ ad: d.ad, n: liste.filter(x => { const t = tarihi(x); if (!t) return false; const g = gunStr(new Date(t)); return g >= d.bas && g <= d.son; }).length }));

/** Ekrandaki listeyi (süzülmüş haliyle) rapora çevirir; her liste sayfasının "Dışa aktar" düğmesi bunu kullanır. */
export function listeRaporu(baslik: string, sutunlar: RaporSutun[], satirlar: Hucre[][], o: { filtre?: (string | false | null | undefined)[]; aralik?: Aralik; grafik?: RaporGrafik; ozet?: RaporOzet[] } = {}): Rapor {
  return { baslik, altBaslik: 'Kırşehir İl Özel İdaresi · İçme suyu tesisleri', aralik: o.aralik ? aralikMetni(o.aralik) : undefined, filtre: (o.filtre || []).filter(Boolean) as string[],
    ozet: [{ ad: 'Kayıt', deger: satirlar.length }, ...(o.ozet || [])], grafikler: o.grafik ? [o.grafik] : undefined, tablolar: [{ baslik, sutunlar, satirlar }], dosya: baslik };
}
