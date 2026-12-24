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
export type KuyrukKayit = KuyrukIs & { id: string; aciklama: string; zaman: string; durum: 'bekliyor' | 'reddedildi'; hata?: string; /** Kaydı yapan kullanıcı: yalnız onun oturumuyla gönderilir */ kim: string };
export interface Gonderici { arizaKaydet(a: Ariza): Promise<Sonuc<unknown>>; tesisKaydet(t: Tesis): Promise<Sonuc<unknown>>; notEkle(id: number, m: string, y: string): Promise<Sonuc<unknown>>; ambarHareket(i: AmbarIslem[]): Promise<Sonuc<unknown>> }

const KEY = 'ks2-kuyruk';
type Dinleyici = () => void;
const dinleyiciler = new Set<Dinleyici>();
let onbellek: KuyrukKayit[] | null = null;
let sahip = '';
let benimkiler: KuyrukKayit[] | null = null; // useSyncExternalStore için: değişmedikçe aynı dizi

function tumu(): KuyrukKayit[] {
  if (onbellek) return onbellek;
  try { onbellek = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { onbellek = []; }
  return onbellek!;
}
function yaz(l: KuyrukKayit[]) {
  onbellek = l; benimkiler = null;
  try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* depolama dolu: bellekte kalır */ }
  dinleyiciler.forEach(f => f());
}
/** Oturumu açık kullanıcı. Kuyruk kişiye özeldir: ortak cihazda kimsenin kaydı başkasının adıyla gitmez. */
export function kuyrukSahibiAyarla(ad: string | null | undefined) {
  if ((ad || '') === sahip) return;
  sahip = ad || ''; benimkiler = null;
  dinleyiciler.forEach(f => f());
}
/** Yalnız oturumu açık kullanıcının bekleyen kayıtları */
export function kuyrukOku(): KuyrukKayit[] {
  return (benimkiler ??= tumu().filter(k => k.kim === sahip));
}
/** Oturumu açık kullanıcı (fotoğraf kuyruğu da aynı sahibi kullanır) */
export const kuyrukSahibi = () => sahip;
// Cihazda açılan kaydın geçici kimliği → sunucudaki kimliği. İnternetsiz çekilen fotoğraf, arızası gidince bununla bağlanır.
const YEREL_KEY = 'ks2-yerel-kimlik';
export function yerelKimlik(id: string | null | undefined): number | null {
  if (!id) return null;
  try { const m = JSON.parse(localStorage.getItem(YEREL_KEY) || '{}'); return typeof m[id] === 'number' ? m[id] : null; } catch { return null; }
}
function yerelKimlikYaz(id: string, dbId: number) {
  try { const m = JSON.parse(localStorage.getItem(YEREL_KEY) || '{}'); m[id] = dbId; localStorage.setItem(YEREL_KEY, JSON.stringify(m)); } catch { /* depolama kapalı */ }
}
export const kuyrukDinle = (f: Dinleyici) => { dinleyiciler.add(f); return () => { dinleyiciler.delete(f); }; };
const rastgele = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
/** Numarası henüz sunucudan alınmamış arızanın ekrandaki yazısı (sunucuya gönderilmez) */
export const NUMARA_BEKLIYOR = 'Gönderilecek';
// Sunucuda henüz olmayan kayda cihazda geçici kimlik verilir; sonradan yapılan düzeltme bu kimlikle eşleşir.
function yerelBicim(is: KuyrukIs): KuyrukIs {
  if (is.tur === 'tesis') return is.arg.id === 'yeni' ? { tur: 'tesis', arg: { ...is.arg, id: 'k' + rastgele() } } : is;
  if (is.tur !== 'ariza') return is;
  const a = is.arg;
  return { tur: 'ariza', arg: { ...a, id: a.id === 'yeni' ? 'k' + rastgele() : a.id, no: a.no === NUMARA_BEKLIYOR ? '' : a.no } };
}
type Kayit = { id: string; dbId: number | null };
type Gidebilen = Kayit & { no?: string; surum?: number | null };
const ayniKayit = (a: Kayit, b: Kayit) => (a.id !== 'yeni' && a.id === b.id) || (!!a.dbId && a.dbId === b.dbId);
/** Bu kaydın gönderilmemiş bir hâli sırada mı? Öyleyse yeni değişiklik de sıraya girmeli (yoksa ikinci kayıt açılır). */
export function sirada(is: KuyrukIs): boolean {
  if (is.tur !== 'ariza' && is.tur !== 'tesis') return false;
  return kuyrukOku().some(k => k.tur === is.tur && k.durum === 'bekliyor' && ayniKayit(k.arg as Kayit, is.arg));
}
export function kuyrugaEkle(is: KuyrukIs, aciklama: string): KuyrukKayit {
  const k = { ...yerelBicim(is), id: 'q' + rastgele(), aciklama, zaman: new Date().toISOString(), durum: 'bekliyor', kim: sahip } as KuyrukKayit;
  yaz([...tumu(), k]);
  return k;
}
export const kuyruktanSil = (id: string) => yaz(tumu().filter(k => k.id !== id));
export const yenidenDene = (id: string) => yaz(tumu().map(k => (k.id === id ? { ...k, durum: 'bekliyor', hata: undefined } : k)));

// Bir kayıt gidince sıradaki düzeltmeleri onun üstüne oturtulur: yeni kayıtsa sunucudaki kimliğini,
// mevcut tesisse artan sürümü alırlar. (Araya başkası girdiyse sürüm tutmaz ve reddedilir.)
function gidenIsle(giden: KuyrukKayit, data: unknown) {
  if (giden.tur !== 'ariza' && giden.tur !== 'tesis') return;
  const g = giden.arg as unknown as Gidebilen;
  const yeni = g.dbId ? null : giden.tur === 'ariza' ? (data as { id: number; no?: string }) : { id: data as number, no: undefined };
  if (yeni && typeof yeni.id === 'number' && g.id && g.id !== 'yeni') yerelKimlikYaz(g.id, yeni.id);
  yaz(tumu().map(k => {
    if (k.tur !== giden.tur || k.kim !== giden.kim || !ayniKayit(k.arg as Kayit, g)) return k;
    const a = k.arg as unknown as Gidebilen;
    if (yeni) return { ...k, arg: { ...a, dbId: yeni.id, ...(giden.tur === 'ariza' ? { no: yeni.no || a.no } : { surum: 1 }) } } as KuyrukKayit;
    if (giden.tur === 'tesis' && g.surum != null && a.surum === g.surum) return { ...k, arg: { ...a, surum: g.surum + 1 } } as KuyrukKayit;
    return k;
  }));
}

let gonderiyor = false;
// Sırayla gönderir. Ağ hatasında durur (sıra bozulmasın); sunucu reddederse kaydı işaretleyip devam eder.
export async function kuyrukGonder(g: Gonderici): Promise<{ gonderilen: number; reddedilen: number; kalan: number }> {
  const sonuc = { gonderilen: 0, reddedilen: 0, kalan: 0 };
  if (gonderiyor) return { ...sonuc, kalan: kuyrukOku().length };
  gonderiyor = true;
  try {
    // Yalnız kimlikler alınır, kayıt her turda yeniden okunur: önceki gönderim sonrakini güncelleyebilir.
    for (const id of kuyrukOku().map(x => x.id)) {
      const k = kuyrukOku().find(x => x.id === id);
      if (!k || k.durum !== 'bekliyor') continue;
      const r = k.tur === 'ariza' ? await g.arizaKaydet(k.arg) : k.tur === 'tesis' ? await g.tesisKaydet(k.arg)
        : k.tur === 'not' ? await g.notEkle(k.arg.tesisDbId, k.arg.metin, k.arg.yazan) : await g.ambarHareket(k.arg);
      if (r.ok) { kuyruktanSil(k.id); gidenIsle(k, r.data); sonuc.gonderilen++; continue; }
      if (r.cevrimdisi) { yaz(tumu()); break; } // bu arada alınan arıza numarası da saklansın
      yaz(tumu().map(x => (x.id === k.id ? { ...x, durum: 'reddedildi', hata: r.err } : x)));
      sonuc.reddedilen++;
    }
  } finally { gonderiyor = false; }
  sonuc.kalan = kuyrukOku().filter(k => k.durum === 'bekliyor').length;
  return sonuc;
}

// Kuyruğa giren kaydın ekranda hemen görünmesi için önbelleği iyimser günceller (bağlantı gelince sunucudaki gerçeği yazar).
import type { QueryClient } from '@tanstack/react-query';
import type { SahaNotu } from '@/lib/tipler';
export const iyimserAriza = (ilk: Ariza) => (qc: QueryClient, kayit?: KuyrukKayit) => qc.setQueryData<Ariza[]>(['canli', 'arizalar'], l => {
  const a = (kayit?.arg as Ariza | undefined) ?? ilk;
  const x = { ...a, no: a.no || NUMARA_BEKLIYOR, acildi: a.acildi || new Date().toISOString(), ek: { ...(a.ek || {}), bekliyor: true } } as Ariza;
  return l ? (l.some(y => y.id === x.id) ? l.map(y => (y.id === x.id ? x : y)) : [x, ...l]) : l;
});
export const iyimserTesis = (ilk: Tesis) => (qc: QueryClient, kayit?: KuyrukKayit) => qc.setQueryData<Tesis[]>(['canli', 'tesisler'], l => {
  const x = (kayit?.arg as Tesis | undefined) ?? ilk;
  return l ? (l.some(y => y.id === x.id) ? l.map(y => (y.id === x.id ? x : y)) : [x, ...l]) : l;
});
export const iyimserNot = (n: { tesisDbId: number; metin: string; yazan: string }) => (qc: QueryClient) => qc.setQueryData<SahaNotu[]>(['canli', 'notlar'], l => (l ? [{ id: Date.now(), tesisDbId: n.tesisDbId, metin: n.metin, yazan: n.yazan + ' (gönderilecek)', yazildi: new Date().toISOString() } as SahaNotu, ...l] : l));
