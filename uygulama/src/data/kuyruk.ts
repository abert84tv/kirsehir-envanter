// İnternetsiz kayıt kuyruğu. Sahada bağlantı yokken yapılan arıza, tesis, not ve ambar hareketi
// bu cihazda sırayla saklanır; bağlantı gelince aynı sırayla gönderilir. Hiçbiri sessizce kaybolmaz:
// sunucu reddederse kayıt "reddedildi" olarak kalır ve kullanıcı ne yapacağına karar verir.
import type { Ariza, Sonuc, Tesis } from '@/lib/tipler';
import type { AmbarIslem } from '@/ortak/ambar';

export type KuyrukIs =
  | { tur: 'ariza'; arg: Ariza }
  | { tur: 'tesis'; arg: Tesis }
  | { tur: 'not'; arg: { tesisDbId: number; metin: string; yazan: string } }
  | { tur: 'ambar'; arg: AmbarIslem[] };
export type KuyrukKayit = KuyrukIs & { id: string; aciklama: string; zaman: string; durum: 'bekliyor' | 'reddedildi'; hata?: string };
export interface Gonderici { arizaKaydet(a: Ariza): Promise<Sonuc<unknown>>; tesisKaydet(t: Tesis): Promise<Sonuc<unknown>>; notEkle(id: number, m: string, y: string): Promise<Sonuc<unknown>>; ambarHareket(i: AmbarIslem[]): Promise<Sonuc<unknown>> }

const KEY = 'ks2-kuyruk';
type Dinleyici = () => void;
const dinleyiciler = new Set<Dinleyici>();
let onbellek: KuyrukKayit[] | null = null;

export function kuyrukOku(): KuyrukKayit[] {
  if (onbellek) return onbellek;
  try { onbellek = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { onbellek = []; }
  return onbellek!;
}
function yaz(l: KuyrukKayit[]) {
  onbellek = l;
  try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* depolama dolu: bellekte kalır */ }
  dinleyiciler.forEach(f => f());
}
export const kuyrukDinle = (f: Dinleyici) => { dinleyiciler.add(f); return () => { dinleyiciler.delete(f); }; };
export function kuyrugaEkle(is: KuyrukIs, aciklama: string): KuyrukKayit {
  const k = { ...is, id: 'q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), aciklama, zaman: new Date().toISOString(), durum: 'bekliyor' } as KuyrukKayit;
  yaz([...kuyrukOku(), k]);
  return k;
}
export const kuyruktanSil = (id: string) => yaz(kuyrukOku().filter(k => k.id !== id));
export const yenidenDene = (id: string) => yaz(kuyrukOku().map(k => (k.id === id ? { ...k, durum: 'bekliyor', hata: undefined } : k)));

let gonderiyor = false;
// Sırayla gönderir. Ağ hatasında durur (sıra bozulmasın); sunucu reddederse kaydı işaretleyip devam eder.
export async function kuyrukGonder(g: Gonderici): Promise<{ gonderilen: number; reddedilen: number; kalan: number }> {
  const sonuc = { gonderilen: 0, reddedilen: 0, kalan: 0 };
  if (gonderiyor) return { ...sonuc, kalan: kuyrukOku().length };
  gonderiyor = true;
  try {
    for (const k of [...kuyrukOku()]) {
      if (k.durum !== 'bekliyor') continue;
      const r = k.tur === 'ariza' ? await g.arizaKaydet(k.arg) : k.tur === 'tesis' ? await g.tesisKaydet(k.arg)
        : k.tur === 'not' ? await g.notEkle(k.arg.tesisDbId, k.arg.metin, k.arg.yazan) : await g.ambarHareket(k.arg);
      if (r.ok) { kuyruktanSil(k.id); sonuc.gonderilen++; continue; }
      if (r.cevrimdisi) break;
      yaz(kuyrukOku().map(x => (x.id === k.id ? { ...x, durum: 'reddedildi', hata: r.err } : x)));
      sonuc.reddedilen++;
    }
  } finally { gonderiyor = false; }
  sonuc.kalan = kuyrukOku().filter(k => k.durum === 'bekliyor').length;
  return sonuc;
}

// Kuyruğa giren kaydın ekranda hemen görünmesi için önbelleği iyimser günceller (bağlantı gelince sunucudaki gerçeği yazar).
import type { QueryClient } from '@tanstack/react-query';
import type { SahaNotu } from '@/lib/tipler';
export const iyimserAriza = (a: Ariza) => (qc: QueryClient) => qc.setQueryData<Ariza[]>(['canli', 'arizalar'], l => {
  const x = { ...a, id: a.id === 'yeni' ? 'k' + Date.now() : a.id, no: a.no || 'Gönderilecek', acildi: a.acildi || new Date().toISOString(), ek: { ...(a.ek || {}), bekliyor: true } } as Ariza;
  return l ? (l.some(y => y.id === a.id) ? l.map(y => (y.id === a.id ? x : y)) : [x, ...l]) : l;
});
export const iyimserTesis = (t: Tesis) => (qc: QueryClient) => qc.setQueryData<Tesis[]>(['canli', 'tesisler'], l => {
  const x = { ...t, id: t.id === 'yeni' ? 'k' + Date.now() : t.id } as Tesis;
  return l ? (l.some(y => y.id === t.id) ? l.map(y => (y.id === t.id ? x : y)) : [x, ...l]) : l;
});
export const iyimserNot = (n: { tesisDbId: number; metin: string; yazan: string }) => (qc: QueryClient) => qc.setQueryData<SahaNotu[]>(['canli', 'notlar'], l => (l ? [{ id: Date.now(), tesisDbId: n.tesisDbId, metin: n.metin, yazan: n.yazan + ' (gönderilecek)', yazildi: new Date().toISOString() } as SahaNotu, ...l] : l));
