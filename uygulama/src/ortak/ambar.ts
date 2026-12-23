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
