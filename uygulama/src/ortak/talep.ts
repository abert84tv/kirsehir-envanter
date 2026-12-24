// Talep kuralları (eski programdaki talepKaydet ile aynı) ve talep sahibine giden bilgi mesajları.
import type { Talep, TalepMesaj } from '@/lib/tipler';
import { MESAJ_KANAL, TALEP_KONU } from '@/lib/sabitler';
export interface TalepFormu {
  ad: string; tel: string; sifat: string; kanal: string; tip: string; ilce: string; koy: string; konu: string; oncelik: string; aciklama: string; kvkkOnay: boolean;
  mesajIzni: boolean; mesajKanal: string; takip?: string; tesisKod?: string; nokta?: { lat: number; lon: number } | null;
}
export const bosTalep = (): TalepFormu => ({ ad: '', tel: '', sifat: 'vatandas', kanal: 'telefon', tip: 'ariza', ilce: 'Merkez', koy: '', konu: TALEP_KONU[0], oncelik: 'Normal', aciklama: '', kvkkOnay: false, mesajIzni: true, mesajKanal: 'sms' });
export const telNormal = (t: string) => String(t || '').replace(/\D/g, '').slice(-10);
export function talepKontrol(g: TalepFormu, kvkkZorunlu = true): string | null {
  if (!g.ad.trim()) return 'Bildiren kişinin adını yazın.';
  if (!g.koy.trim()) return 'Köy ya da yerleşimi yazın.';
  if (!g.aciklama.trim()) return 'Talebin ne olduğunu bir iki cümleyle yazın.';
  if (g.mesajIzni && g.tel.trim() && telNormal(g.tel).length < 10) return 'Bilgi mesajı için telefonu 10 haneli yazın (ör. 0532 123 45 67).';
  if (kvkkZorunlu && !g.kvkkOnay) return 'Bildiren kişiye adının ve telefonunun neden kaydedildiğini söyleyip kutuyu işaretleyin.';
  return null;
}
export function talepKaydi(g: TalepFormu, no: string, alan: string, gecici = false): Talep {
  const simdi = new Date().toISOString();
  return { id: 'tl' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), no, noGecici: gecici, acilis: simdi, tarih: simdi, guncelleme: simdi,
    ad: g.ad.trim(), tel: g.tel.trim(), sifat: g.sifat, kanal: g.kanal, tip: g.tip, ilce: g.ilce, koy: g.koy.trim(), konu: g.konu, oncelik: g.oncelik,
    aciklama: g.aciklama.trim(), durum: 'yeni', sonuc: '', kvkkOnay: g.kvkkOnay, alan,
    mesajIzni: g.mesajIzni && !!telNormal(g.tel), mesajKanal: g.mesajKanal, mesajlar: [], ...(g.takip ? { takip: g.takip } : {}), ...(g.tesisKod ? { tesisKod: g.tesisKod } : {}), ...(g.nokta ? { nokta: g.nokta } : {}) };
}
/** Mesajın kanalı: kişinin seçtiği, yoksa talebin geldiği mesajlaşma kanalı, o da yoksa SMS */
export const mesajKanali = (t: Talep) => (t.mesajKanal && MESAJ_KANAL[t.mesajKanal] ? t.mesajKanal : MESAJ_KANAL[t.kanal] ? t.kanal : 'sms');

// ── Bilgi mesajı ayarları: kurum ayarlarında (modül nesnesinin "mesaj" alanı) durur, bütün cihazlarda aynıdır
export type MesajTur = 'alindi' | 'basladi' | 'bitti';
export interface MesajAyar { alindi: boolean; basladi: boolean; bitti: boolean; imza: string; sablon: Record<MesajTur, string> }
export const MESAJ_TUR_AD: Record<MesajTur | 'elle', string> = { alindi: 'Talep alındı', basladi: 'İşe başlandı', bitti: 'İş bitti', elle: 'Elle gönderilen' };
export const VARSAYILAN_SABLON: Record<MesajTur, string> = {
  alindi: 'Sayın {ad}, {koy} için "{konu}" talebiniz {no} numarasıyla alındı. Gelişmeleri size bildireceğiz.',
  basladi: 'Sayın {ad}, {no} numaralı talebiniz için {ekip} sahada çalışmaya başladı.',
  bitti: 'Sayın {ad}, {no} numaralı talebinizle ilgili iş {tarih} tarihinde tamamlandı. Sorun sürerse bu numarayla bize ulaşabilirsiniz.'
};
export function mesajAyarOku(modul: Record<string, unknown> | undefined): MesajAyar {
  const m = (modul?.mesaj && typeof modul.mesaj === 'object' ? modul.mesaj : {}) as Partial<MesajAyar>;
  return { alindi: m.alindi !== false, basladi: m.basladi !== false, bitti: m.bitti !== false, imza: typeof m.imza === 'string' ? m.imza : 'Kırşehir İl Özel İdaresi',
    sablon: { ...VARSAYILAN_SABLON, ...(m.sablon || {}) } };
}
export const SABLON_ALANLARI = ['{ad}', '{no}', '{koy}', '{konu}', '{ekip}', '{tarih}'];
export function mesajMetni(sablon: string, t: Talep, ek: { ekip?: string } = {}, imza = '') {
  const v: Record<string, string> = { ad: t.ad || 'vatandaşımız', no: t.no, koy: t.koy || t.ilce, konu: t.konu, ekip: ek.ekip || 'ekibimiz', tarih: new Date().toLocaleDateString('tr-TR') };
  const m = sablon.replace(/\{(\w+)\}/g, (a, k) => v[k] ?? a).trim();
  return imza ? `${m} ${imza}` : m;
}
/** Bu talebe bu türde mesaj gitmeli mi? Aynı türde ikinci mesaj gitmez. */
export function mesajGerekir(t: Talep, tur: MesajTur, ayar: MesajAyar): boolean {
  return !!ayar[tur] && !!t.mesajIzni && telNormal(t.tel || '').length === 10 && !(t.mesajlar || []).some(x => x.tur === tur);
}
/** Mesaj kaydı. Deneme kipinde hiçbir mesaj gönderilmez ("deneme"); canlıda gönderim sırasına girer. */
export function mesajKaydi(t: Talep, tur: TalepMesaj['tur'], metin: string, deneme: boolean, kim = ''): TalepMesaj {
  return { tur, kanal: mesajKanali(t), tel: t.tel || '', metin, durum: deneme ? 'deneme' : 'kuyrukta', zaman: new Date().toISOString(), kim };
}
export const MESAJ_DURUM: Record<TalepMesaj['durum'], [string, 'notr' | 'uyari' | 'ok' | 'tehlike']> = {
  deneme: ['Örnek veri: gönderilmedi', 'notr'], kuyrukta: ['Gönderim sırasında', 'uyari'], gonderildi: ['Gönderildi', 'ok'], hata: ['Gönderilemedi', 'tehlike']
};
/** Gerekiyorsa talebe bu türde bilgi mesajı ekler (ayar yoksa ya da gerekmiyorsa talep aynen döner). */
export function talepMesajiEkle(t: Talep, tur: MesajTur, ayar: MesajAyar | undefined, deneme: boolean, kim = '', ek: { ekip?: string } = {}): Talep {
  if (!ayar || !mesajGerekir(t, tur, ayar)) return t;
  return { ...t, mesajlar: [...(t.mesajlar || []), mesajKaydi(t, tur, mesajMetni(ayar.sablon[tur], t, ek, ayar.imza), deneme, kim)] };
}
