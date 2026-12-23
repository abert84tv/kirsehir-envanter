// Kullanıcı formu kuralları (eski programdaki kullanıcı kaydetme ile aynı).
import type { Kullanici } from '@/lib/tipler';
import type { KullaniciFormu } from '@/lib/sunucu';
export const bosKullanici = (): KullaniciFormu => ({ dbId: null, ad: '', kullaniciAd: '', rol: 'sef', unvan: '', tel: '', bolge: '', sifre: '' });
export const kullanicidanForm = (u: Kullanici): KullaniciFormu => ({ dbId: u.dbId, ad: u.ad, kullaniciAd: u.kullaniciAd, rol: u.rol, unvan: u.unvan || '', tel: u.tel || '', bolge: u.bolge || '', sifre: '' });
export function kullaniciKontrol(liste: Kullanici[], g: KullaniciFormu): KullaniciFormu | string {
  const ad = g.ad.trim(), kad = g.kullaniciAd.trim().toLocaleLowerCase('tr');
  if (!ad) return 'Ad soyad yazın.';
  if (!/^[a-z0-9._-]{3,}$/.test(kad)) return 'Kullanıcı adı en az 3 karakter olmalı; küçük harf, sayı, nokta ve alt çizgi kullanın (Türkçe harf yok).';
  if (liste.some(u => u.kullaniciAd === kad && u.dbId !== g.dbId)) return 'Bu kullanıcı adı başkasında var.';
  if (!g.dbId && g.sifre.length < 4) return 'Başlangıç şifresi en az 4 karakter olmalı.';
  const eski = g.dbId ? liste.find(u => u.dbId === g.dbId) : null;
  if (eski?.rol === 'yonetici' && g.rol !== 'yonetici' && liste.filter(u => u.rol === 'yonetici' && u.aktif !== false).length <= 1)
    return 'Sistemdeki son yönetici bu kişi; rolü düşürülemez. Önce başka birini yönetici yapın.';
  return { ...g, ad, kullaniciAd: kad };
}
export const sonYonetici = (liste: Kullanici[], u: Kullanici) => u.rol === 'yonetici' && liste.filter(x => x.rol === 'yonetici' && x.aktif !== false).length <= 1;
