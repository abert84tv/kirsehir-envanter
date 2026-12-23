// İş emri kuralları: sunucudaki is_emirleri tablosunun kısıtlarıyla aynı değerler.
import type { IsEmri } from '@/lib/tipler';
export const IS_EMRI_DURUM: Record<string, [string, 'tehlike' | 'vurgu' | 'ok' | 'notr' | 'uyari']> = {
  acik: ['Açık', 'tehlike'], atandi: ['Atandı', 'vurgu'], sahada: ['Sahada', 'uyari'], tamamlandi: ['Tamamlandı', 'ok'], kapatildi: ['Kapatıldı', 'ok'], iptal: ['İptal', 'notr']
};
export const IS_EMRI_TUR: Record<string, string> = { su: 'Su (kuyu, depo, şebeke)', elektrik: 'Elektrik (AG, GES, pano)', kanal: 'Kanal ve atık su' };
export const ACIK_DURUMLAR = ['acik', 'atandi', 'sahada', 'tamamlandi'];
export interface IsEmriFormu { tur: string; tesisDbId: number | null; tesisKod: string | null; ilce: string; koy: string; oncelik: string; aciklama: string; ekip: string; araclar: string[]; durum: string }
export const bosIsEmri = (): IsEmriFormu => ({ tur: 'su', tesisDbId: null, tesisKod: null, ilce: '', koy: '', oncelik: 'Normal', aciklama: '', ekip: '', araclar: [], durum: 'acik' });
export const isEmrindenForm = (x: IsEmri): IsEmriFormu => ({ tur: x.tur, tesisDbId: x.tesisDbId, tesisKod: x.tesisKod, ilce: x.ilce, koy: x.koy, oncelik: x.oncelik || 'Normal', aciklama: x.aciklama || '', ekip: x.ekip || '', araclar: x.araclar || [], durum: x.durum || 'acik' });
export function isEmriKontrol(g: IsEmriFormu): string | null {
  if (!IS_EMRI_TUR[g.tur]) return 'İşin türünü seçin.';
  if (!g.tesisDbId) return 'İşin yapılacağı tesisi seçin.';
  if (g.aciklama.trim().length < 5) return 'Yapılacak işi bir cümleyle yazın.';
  if (['atandi', 'sahada'].includes(g.durum) && !g.ekip) return 'Atandı ya da sahada denebilmesi için ekibi seçin.';
  return null;
}
/** Ekip seçilince "açık" iş kendiliğinden "atandı" olur; kullanıcının ayrıca durumu değiştirmesi gerekmez. */
export function isEmriKaydi(g: IsEmriFormu, eski: IsEmri | null): IsEmri {
  const durum = g.ekip && g.durum === 'acik' ? 'atandi' : g.durum;
  return {
    id: eski?.id || '', dbId: eski?.dbId || 0, no: eski?.no || '', talepId: eski?.talepId || null, arizaDbId: eski?.arizaDbId || null,
    tesisDbId: g.tesisDbId, tesisKod: g.tesisKod, ilce: g.ilce, koy: g.koy, tur: g.tur, altSistem: eski?.altSistem || null, oncelik: g.oncelik,
    aciklama: g.aciklama.trim(), ekip: g.ekip, araclar: g.araclar, durum, acan: eski?.acan || '', acildi: eski?.acildi || null,
    kapatan: eski?.kapatan || null, kapandi: eski?.kapandi || null, surum: eski?.surum || 0
  };
}
