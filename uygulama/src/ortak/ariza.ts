import { onbellekMetin } from './arama';
import type { Ariza } from '@/lib/tipler';
import { ARIZA_DURUM, KAPALI_DURUM, type ArizaDurum } from '@/lib/sabitler';
import { gunFarki } from '@/lib/bicim';

// İş akışı: hangi durumdan hangisine, kim geçirebilir (sunucu da aynı kuralı denetler).
export interface Gecis { hedef: ArizaDurum; ad: string; yetki: string; ana?: boolean; tehlike?: boolean; ekipIster?: boolean; aciklama?: string }
export const GECISLER: Partial<Record<ArizaDurum, Gecis[]>> = {
  acik: [{ hedef: 'atandi', ad: 'Ekip ata', yetki: 'assign', ana: true, ekipIster: true }, { hedef: 'iptal', ad: 'İptal et', yetki: 'close', tehlike: true }],
  yeniden: [{ hedef: 'atandi', ad: 'Ekip ata', yetki: 'assign', ana: true, ekipIster: true }],
  atandi: [{ hedef: 'sahada', ad: 'Sahaya çıkıldı', yetki: 'write', ana: true }, { hedef: 'atandi', ad: 'Ekibi değiştir', yetki: 'assign', ekipIster: true }],
  sahada: [{ hedef: 'kontrol', ad: 'İş bitti, onaya gönder', yetki: 'write', ana: true }, { hedef: 'bekleme', ad: 'Beklemeye al', yetki: 'write' }, { hedef: 'bilgi', ad: 'Bilgi bekliyor', yetki: 'write' }, { hedef: 'atandi', ad: 'Başka ekibe devret', yetki: 'assign', ekipIster: true }],
  bekleme: [{ hedef: 'sahada', ad: 'Çalışmaya devam', yetki: 'write', ana: true }, { hedef: 'atandi', ad: 'Başka ekibe devret', yetki: 'assign', ekipIster: true }],
  bilgi: [{ hedef: 'sahada', ad: 'Çalışmaya devam', yetki: 'write', ana: true }],
  yonlendirildi: [{ hedef: 'sahada', ad: 'Çalışmaya devam', yetki: 'write', ana: true }],
  kontrol: [{ hedef: 'mudur_onayi', ad: 'Ön onay ver', yetki: 'onOnay', ana: true }, { hedef: 'sahada', ad: 'Sahaya iade et', yetki: 'onOnay' }],
  mudur_onayi: [{ hedef: 'cozuldu', ad: 'Onayla ve kapat', yetki: 'close', ana: true }, { hedef: 'kontrol', ad: 'Geri gönder', yetki: 'close' }],
  cozuldu: [{ hedef: 'yeniden', ad: 'Yeniden aç', yetki: 'close' }],
  iptal: [{ hedef: 'yeniden', ad: 'Yeniden aç', yetki: 'close' }]
};
export const acikMi = (f: Ariza) => !KAPALI_DURUM.includes(f.durum);
export const asama = (f: Ariza) => ARIZA_DURUM[f.durum]?.asama || 'yeni';
// Hedef süre (SLA): gün sayısı aşılmış mı?
export function slaDurum(f: Ariza): { gecikti: boolean; kalanGun: number | null } {
  if (!acikMi(f) || !f.ek?.slaGun || !f.acildi) return { gecikti: false, kalanGun: null };
  const g = gunFarki(f.acildi) ?? 0;
  return { gecikti: g > f.ek.slaGun, kalanGun: f.ek.slaGun - g };
}
export const yer = (f: Ariza) => [f.koy || f.tesisKoy, f.ilce].filter(Boolean).join(' · ');

// Sıradaki adım: kim, ne yapacak? Hiç bilmeyen kişi işin kimde olduğunu buradan anlar.
export const SIRADAKI: Partial<Record<ArizaDurum, string>> = {
  acik: 'Operatör bir ekip atayacak.', yeniden: 'Operatör bir ekip atayacak.',
  atandi: 'Ekip sahaya çıkınca “Sahaya çıkıldı” diyecek.', sahada: 'Ekip işi bitirince “İş bitti, onaya gönder” diyecek.',
  bekleme: 'Ekip yeniden başlayınca “Çalışmaya devam” diyecek.', bilgi: 'Ekip bilgi gelince “Çalışmaya devam” diyecek.', yonlendirildi: 'Ekip çalışmaya devam edecek.',
  kontrol: 'Operatör işi kontrol edip ön onay verecek.', mudur_onayi: 'Müdür son onayı verip kaydı kapatacak.',
  cozuldu: 'İş bitti ve kapandı.', iptal: 'Kayıt iptal edildi.'
};

/** Arıza arama metni: no, tür, yer, tesis kodu, ekip, açıklama, açan, durum ve öncelik */
export const arizaMetni = (f: Ariza) => onbellekMetin(f, x => [x.no, x.tur, x.koy, x.ilce, x.tesisKod, x.ekip, x.aciklama, x.acan, ARIZA_DURUM[x.durum]?.ad, x.oncelik]);
