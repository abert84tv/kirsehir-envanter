import { VeriHatasi, kuyruktaMi } from '@/data/sorgular';
import { useBildir } from '@/ui/katman';

// Kaydetme sonucunu tek biçimde bildirir. Sunucu reddederse ya da önizlemedeysek "kaydedildi" DENMEZ.
export function useKayitBildir() {
  const bildir = useBildir();
  return {
    basari: (metin: string, sonuc?: unknown) => kuyruktaMi(sonuc)
      ? bildir({ ton: 'uyari', baslik: 'Bu cihazda saklandı', metin: 'İnternet yok. Kayıt kaybolmaz; bağlantı gelince kendiliğinden gönderilecek.' })
      : bildir({ ton: 'ok', metin }),
    hata: (e: unknown) => {
      if (e instanceof VeriHatasi && e.salt) return bildir({ ton: 'uyari', baslik: 'Kaydedilmedi', metin: 'Bu önizleme salt okunur. Değişiklikleri denemek için “Örnek veriyle dene” kipini kullanın.' });
      if (e instanceof VeriHatasi && e.cevrimdisi) return bildir({ ton: 'tehlike', baslik: 'Kaydedilmedi', metin: 'Sunucuya ulaşılamadı. Girdikleriniz bu pencerede duruyor; bağlantı gelince yeniden kaydedin.' });
      bildir({ ton: 'tehlike', baslik: 'Kaydedilmedi', metin: (e as Error)?.message || 'Bilinmeyen hata.' });
    }
  };
}
