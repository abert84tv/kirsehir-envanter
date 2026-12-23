import type { Malzeme } from '@/lib/tipler';
// Eski programdaki başlangıç kataloğu (sunucuda "malzeme" anahtarı yoksa bu kullanılır)
export const MALZEME_BASLANGIC: Malzeme[] = ([
  ['Dalgıç pompa (kademe değişimi)', 18500, 'adet', 'pompa'], ['Dalgıç motor', 24000, 'adet', 'pompa'],
  ['Kolon borusu Ø75 (6 m)', 2150, 'boy', 'boru'], ['Kolon borusu Ø90 (6 m)', 2900, 'boy', 'boru'],
  ['Motor kablosu 4×6 mm²', 285, 'metre', 'kablo'], ['Motor kablosu 4×10 mm²', 430, 'metre', 'kablo'],
  ['Termik röle', 1450, 'adet', 'pano'], ['Kontaktör', 1180, 'adet', 'pano'], ['Pano sigortası', 240, 'adet', 'pano'],
  ['Çekvalf', 890, 'adet', 'vana'], ['Küresel vana Ø75', 640, 'adet', 'vana'], ['Manometre', 320, 'adet', 'vana'],
  ['Klor tableti (10 kg)', 1250, 'kutu', 'sarf'], ['Şamandıra', 480, 'adet', 'vana'],
  ['Vinç / kamyon (kuyu çekme)', 6500, 'gün', 'hizmet'], ['İşçilik (ekip yevmiyesi)', 2800, 'gün', 'hizmet']
] as [string, number, string, string][]).map(([ad, fiyat, birim, kat]) => ({ ad, fiyat, birim, kat, esik: ({ metre: 50, boy: 4, kutu: 2, adet: 2, gun: 0 } as Record<string, number>)[birim] ?? 2 }));
export const MALZEME_KAT: Record<string, string> = { pompa: 'Pompa ve motor', boru: 'Boru ve bağlantı', kablo: 'Kablo', pano: 'Pano ve elektrik', vana: 'Vana ve armatür', sarf: 'Sarf malzemesi', hizmet: 'Hizmet' };
export const HAREKET_AD: Record<string, string> = { giris: 'Ambar girişi', cikis: 'Ambar çıkışı', zimmet: 'Ekibe zimmet', iade: 'Zimmet iadesi', sarf: 'Sahada sarf', hurda: 'Hurda' };
import type { KurumVeri } from '@/lib/tipler';
export interface StokOzet { ad: string; birim: string; kat: string; esik: number; fiyat: number; toplam: number; zimmette: number; ambarlar: Record<string, number>; kritik: boolean }
export function stokOzeti(k?: KurumVeri | null): StokOzet[] {
  if (!k) return [];
  const katalog = k.malzeme?.length ? k.malzeme.filter(m => !m.pasif) : MALZEME_BASLANGIC;
  const stok = (k.ambar?.stok && typeof k.ambar.stok === 'object' ? k.ambar.stok : {}) as Record<string, Record<string, number>>;
  const zimmet = (k.ambar?.zimmet && typeof k.ambar.zimmet === 'object' ? k.ambar.zimmet : {}) as Record<string, Record<string, number>>;
  const adlar = new Set([...katalog.map(m => m.ad), ...Object.values(stok).flatMap(o => Object.keys(o || {}))]);
  return [...adlar].map(ad => {
    const m = katalog.find(x => x.ad === ad);
    const ambarlar: Record<string, number> = {};
    for (const [amb, o] of Object.entries(stok)) if (o && Number(o[ad])) ambarlar[amb] = Number(o[ad]);
    const toplam = Object.values(ambarlar).reduce((a, b) => a + b, 0);
    const zimmette = Object.values(zimmet).reduce((a, o) => a + (Number(o?.[ad]) || 0), 0);
    const esik = m?.esik ?? 2;
    return { ad, birim: m?.birim || 'adet', kat: m?.kat || 'sarf', esik, fiyat: m?.fiyat || 0, toplam, zimmette, ambarlar, kritik: m?.kat !== 'hizmet' && esik > 0 && toplam <= esik };
  }).filter(s => s.kat !== 'hizmet');
}

// ── Ambar hareketi (eski programdaki ambarHareket ile aynı kurallar; bakiye sunucuda satır kilidiyle hesaplanır)
export type HareketTur = 'giris' | 'zimmet' | 'iade' | 'sarf' | 'hurda' | 'cikis';
export const HAREKET_YETKI: Record<HareketTur, string> = { giris: 'stokGiris', zimmet: 'stokZimmet', iade: 'stokZimmet', sarf: 'stokSarf', hurda: 'stokDuzelt', cikis: 'stokDuzelt' };
export const HAREKET_ACIKLAMA: Record<HareketTur, string> = {
  giris: 'Satın alınan ya da gelen malzeme ambara girer.', zimmet: 'Ambardan ekibe malzeme verilir; önce müdür onayı istenir.',
  iade: 'Ekip kullanmadığı malzemeyi ambara geri getirir.', sarf: 'Ekip sahada kullandığı malzemeyi düşer.',
  hurda: 'Bozuk ya da kullanılamaz malzeme ekip zimmetinden düşülür.', cikis: 'Malzeme ekibe gitmeden ambardan çıkar (devir, düzeltme).'
};
export interface Siparis { id: string; tur: 'zimmet' | 'alim'; malzeme: string; adet: number; birim: string; ekip?: string; ambar?: string; not?: string; ekleyen?: string; damga?: string; durum: 'istek' | 'onayli'; onaylayan?: string; onayDamga?: string; geriNot?: string }
export interface AmbarIslem { id: string; tur: HareketTur; malzeme: string; adet: number; birim: string; ambar: string; ekip: string; not: string; assetId: string | null; istekId?: string }
export interface HareketFormu { tur: HareketTur; malzeme: string; ambar: string; ekip: string; adet: string; not: string; istekId?: string }
type Kova = Record<string, Record<string, number>>;
const al = (k: Kova | undefined, a: string, m: string) => Number(k?.[a]?.[m]) || 0;

export function hareketKontrol(k: KurumVeri | null | undefined, g: HareketFormu): AmbarIslem | string {
  if (!g.malzeme) return 'Malzemeyi seçin.';
  const katalog = k?.malzeme?.length ? k.malzeme : MALZEME_BASLANGIC;
  const m = katalog.find(x => x.ad === g.malzeme);
  if (!m || m.kat === 'hizmet') return `“${g.malzeme}” katalogda yok. Listeden seçin.`;
  if (m.pasif) return `${g.malzeme} kullanımdan kaldırılmış.`;
  const n = Math.abs(parseFloat(String(g.adet).replace(',', '.')) || 0);
  if (!n) return 'Miktarı yazın.';
  const ambarGerek = !['sarf', 'hurda'].includes(g.tur);
  if (ambarGerek && !g.ambar) return 'Ambarı seçin.';
  if (['zimmet', 'iade', 'sarf', 'hurda'].includes(g.tur) && !g.ekip) return 'Ekibi seçin.';
  const stok = k?.ambar?.stok as Kova | undefined, zim = k?.ambar?.zimmet as Kova | undefined;
  const mevcut = al(stok, g.ambar, g.malzeme), elde = al(zim, g.ekip, g.malzeme);
  if (['cikis', 'zimmet'].includes(g.tur) && n > mevcut) return `${g.ambar} ambarında ${mevcut} ${m.birim} var; bundan fazlası çıkamaz.`;
  if (['iade', 'sarf', 'hurda'].includes(g.tur) && n > elde) return `${g.ekip} zimmetinde ${elde} ${m.birim} var; bundan fazlası düşülemez.`;
  return { id: 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), tur: g.tur, malzeme: g.malzeme, adet: n, birim: m.birim, ambar: ambarGerek ? g.ambar : '', ekip: g.ekip || '', not: g.not.trim(), assetId: null, ...(g.istekId ? { istekId: g.istekId } : {}) };
}
// Örnek veri kipinde sunucunun yaptığı hesabı tarayıcıda yapar.
export function hareketUygula(a: KurumVeri['ambar'], i: AmbarIslem, kim: string): KurumVeri['ambar'] {
  const stok = JSON.parse(JSON.stringify(a.stok || {})) as Kova, zim = JSON.parse(JSON.stringify(a.zimmet || {})) as Kova;
  const ekle = (k: Kova, x: string, d: number) => { k[x] = k[x] || {}; k[x][i.malzeme] = (Number(k[x][i.malzeme]) || 0) + d; if (k[x][i.malzeme] <= 0) delete k[x][i.malzeme]; };
  if (i.tur === 'giris') ekle(stok, i.ambar, i.adet);
  if (i.tur === 'cikis') ekle(stok, i.ambar, -i.adet);
  if (i.tur === 'zimmet') { ekle(stok, i.ambar, -i.adet); ekle(zim, i.ekip, i.adet); }
  if (i.tur === 'iade') { ekle(zim, i.ekip, -i.adet); ekle(stok, i.ambar, i.adet); }
  if (i.tur === 'sarf' || i.tur === 'hurda') ekle(zim, i.ekip, -i.adet);
  return { ...a, stok, zimmet: zim, hareket: [{ ...i, kim, damga: new Date().toISOString() }, ...(a.hareket || [])].slice(0, 400) };
}
