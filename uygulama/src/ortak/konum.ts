// Arıza noktası: ekibin cihaz konumu arızanın kendi koordinatı olarak kaydedilir
// (boru hattı arızası tesisin yerinde değildir). Eski programdaki kuralla aynıdır.
import type { Ariza } from '@/lib/tipler';
import type { ArizaDurum } from '@/lib/sabitler';

/** Yalnız ekibin sahadaki adımlarında: sahaya çıkış ve “iş bitti”. Ofisteki onay ya da geri gönderme konum yazmaz. */
export const konumAlinsinMi = (f: Ariza, hedef: ArizaDurum) => !f.nokta && (
  (hedef === 'sahada' && ['atandi', 'bekleme', 'bilgi', 'yonlendirildi'].includes(f.durum))
  || (hedef === 'kontrol' && f.durum === 'sahada'));

/** Cihazın konumu; alınamazsa ya da il sınırı dışındaysa null (iş akışı bunun için durmaz) */
export function noktaAl(bekle = 10000): Promise<{ nokta: { lat: number; lon: number }; noktaDogruluk: number } | null> {
  return new Promise(res => {
    if (!navigator.geolocation) return res(null);
    navigator.geolocation.getCurrentPosition(p => {
      const lat = +p.coords.latitude.toFixed(6), lon = +p.coords.longitude.toFixed(6);
      res(lat < 38.5 || lat > 40.1 || lon < 33 || lon > 35.1 ? null : { nokta: { lat, lon }, noktaDogruluk: Math.round(p.coords.accuracy || 0) });
    }, () => res(null), { enableHighAccuracy: true, timeout: bekle, maximumAge: 0 });
  });
}
