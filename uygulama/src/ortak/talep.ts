// Yeni talep kuralları (eski programdaki talepKaydet ile aynı).
import type { Talep } from '@/lib/tipler';
import { TALEP_KONU } from '@/lib/sabitler';
export interface TalepFormu { ad: string; tel: string; sifat: string; kanal: string; ilce: string; koy: string; konu: string; oncelik: string; aciklama: string; kvkkOnay: boolean }
export const bosTalep = (): TalepFormu => ({ ad: '', tel: '', sifat: 'vatandas', kanal: 'telefon', ilce: 'Merkez', koy: '', konu: TALEP_KONU[0], oncelik: 'Normal', aciklama: '', kvkkOnay: false });
export function talepKontrol(g: TalepFormu, kvkkZorunlu = true): string | null {
  if (!g.ad.trim()) return 'Bildiren kişinin adını yazın.';
  if (!g.koy.trim()) return 'Köy ya da yerleşimi yazın.';
  if (!g.aciklama.trim()) return 'Talebin ne olduğunu bir iki cümleyle yazın.';
  if (kvkkZorunlu && !g.kvkkOnay) return 'Bildiren kişiye adının ve telefonunun neden kaydedildiğini söyleyip kutuyu işaretleyin.';
  return null;
}
export function talepKaydi(g: TalepFormu, no: string, alan: string, gecici = false): Talep {
  const simdi = new Date().toISOString();
  return { id: 'tl' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), no, noGecici: gecici, acilis: simdi, tarih: simdi, guncelleme: simdi,
    ad: g.ad.trim(), tel: g.tel.trim(), sifat: g.sifat, kanal: g.kanal, ilce: g.ilce, koy: g.koy.trim(), konu: g.konu, oncelik: g.oncelik,
    aciklama: g.aciklama.trim(), durum: 'yeni', sonuc: '', kvkkOnay: g.kvkkOnay, alan };
}
