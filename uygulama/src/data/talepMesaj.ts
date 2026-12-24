// Arızanın durumu değişince ona bağlı talebin sahibine bilgi mesajı hazırlanır (işe başlandı / iş bitti).
// Deneme kipinde hiçbir mesaj gönderilmez; canlıda mesaj gönderim sırasına girer (sağlayıcı bağlanınca gider).
import { kaynak } from './kaynak';
import { kipOku } from '@/lib/kip';
import type { Ariza, KurumVeri, Talep } from '@/lib/tipler';
import { mesajAyarOku, mesajGerekir, talepMesajiEkle, type MesajTur } from '@/ortak/talep';

export function arizaMesajTuru(eski: Ariza['durum'], yeni: Ariza['durum']): MesajTur | null {
  if (yeni === 'sahada' && eski !== 'sahada') return 'basladi';
  if (yeni === 'cozuldu' && eski !== 'cozuldu') return 'bitti';
  return null;
}
/** Bağlı talebe mesaj ekler; gerekmiyorsa hiçbir şey yazmaz. Kaç mesaj eklendiğini döner. */
export async function arizaTalepBildir(f: Ariza, tur: MesajTur, kurum: KurumVeri | null | undefined, kim: string): Promise<number> {
  const ayar = mesajAyarOku(kurum?.modul as Record<string, unknown> | undefined);
  const ilgili = (kurum?.talep || []).filter(t => t.arizaNo === f.no && mesajGerekir(t, tur, ayar));
  if (!ilgili.length) return 0;
  const deneme = kipOku() === 'deneme';
  const ekip = f.ekip && f.ekip !== 'Atanmadı' ? f.ekip : '';
  const r = await kaynak().kurumDegistir<Talep>('talep', l => l.map(t => (t.arizaNo === f.no ? talepMesajiEkle(t, tur, ayar, deneme, kim, { ekip }) : t)),
    { ne: 'Talep sahibine bilgi mesajı', detay: `${tur === 'basladi' ? 'İşe başlandı' : 'İş bitti'} · ${f.no}`, kapsam: ilgili.map(t => t.no).join(', ') });
  return r.ok ? ilgili.length : 0;
}
