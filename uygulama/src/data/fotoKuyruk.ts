// İnternetsiz fotoğraf sırası. Sahada çekim yokken çekilen öncesi/sonrası fotoğrafı bu cihazda (IndexedDB) küçültülmüş
// haliyle bekler; bağlantı gelince sırayla gönderilir. İnternetsiz açılan arızanın fotoğrafı, arıza sunucuya gidip
// numarasını alınca ona bağlanır. Hiçbir fotoğraf sessizce kaybolmaz: sunucu reddederse "reddedildi" olarak kalır.
import { get, set } from 'idb-keyval';
import type { Sonuc } from '@/lib/tipler';
import { kuyrukSahibi, yerelKimlik } from './kuyruk';

export interface BekleyenFoto {
  id: string; kim: string; zaman: string; durum: 'bekliyor' | 'reddedildi'; hata?: string;
  tesisDbId: number | null; kod: string; aciklama: string;
  /** sunucudaki arıza; arıza henüz gitmediyse null ve arizaYerel dolu */ arizaDbId: number | null; arizaYerel: string | null;
}
type Kayit = BekleyenFoto & { blob: Blob };
const KEY = 'ks2-foto-kuyruk';
let liste: Kayit[] | null = null;
let ozet: BekleyenFoto[] = [];
let ozetSahibi = '';
/** Depo okunamadıysa üstüne yazılmaz (cihazda bekleyen eski fotoğraflar silinmesin) */
let okunamadi = false;
const dinleyiciler = new Set<() => void>();
const ozetle = () => { const k = kuyrukSahibi(); ozetSahibi = k; ozet = (liste || []).filter(x => x.kim === k).map(({ blob: _b, ...m }) => m); };
async function yukle(): Promise<Kayit[]> {
  if (liste) return liste;
  try { liste = ((await get(KEY)) as Kayit[] | undefined) || []; } catch { liste = []; okunamadi = true; }
  ozetle(); dinleyiciler.forEach(f => f());
  return liste;
}
/** Cihaza yazılabildiyse true; yazılamazsa liste yalnız bellekte kalır */
async function yaz(l: Kayit[]): Promise<boolean> {
  liste = l; ozetle();
  let yazildi = !okunamadi;
  if (yazildi) try { await set(KEY, l); } catch { yazildi = false; }
  dinleyiciler.forEach(f => f());
  return yazildi;
}
/** Oturum sahibi değişince ya da sayfa açılınca çağrılır */
export const fotoKuyrukYenile = () => { if (liste) { ozetle(); dinleyiciler.forEach(f => f()); } else void yukle(); };
export const fotoKuyrukOku = (): BekleyenFoto[] => { if (!liste) void yukle(); else if (ozetSahibi !== kuyrukSahibi()) ozetle(); return ozet; };
export const fotoKuyrukDinle = (f: () => void) => { dinleyiciler.add(f); return () => { dinleyiciler.delete(f); }; };

const rastgele = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export async function fotoKuyrugaEkle(blob: Blob, t: { dbId: number | null; kod: string }, aciklama: string, ariza?: { dbId: number | null; id: string } | null): Promise<BekleyenFoto & { /** cihaza kaydedildi mi (yoksa program kapanınca kaybolur) */ kalici: boolean }> {
  const l = await yukle();
  const k: Kayit = { id: 'f' + rastgele(), kim: kuyrukSahibi(), zaman: new Date().toISOString(), durum: 'bekliyor', tesisDbId: t.dbId, kod: t.kod, aciklama,
    arizaDbId: ariza?.dbId ?? null, arizaYerel: ariza && !ariza.dbId ? ariza.id : null, blob };
  const kalici = await yaz([...l, k]);
  const { blob: _b, ...m } = k; return { ...m, kalici };
}
export const FOTO_BELLEKTE = 'Fotoğraf cihaza kaydedilemedi (hafıza dolu olabilir). Programı kapatmayın; internet gelince gönderilir. Kapatırsanız kaybolur.';
export const fotoKuyruktanSil = async (id: string) => yaz((await yukle()).filter(k => k.id !== id));
export const fotoYenidenDene = async (id: string) => yaz((await yukle()).map(k => (k.id === id ? { ...k, durum: 'bekliyor', hata: undefined } : k)));
/** Bu arızaya ait (gönderilmeyi bekleyen) fotoğraflar */
export const arizaninBekleyenleri = (l: BekleyenFoto[], a: { dbId: number | null; id: string }) =>
  l.filter(f => f.durum === 'bekliyor' && ((a.dbId && (f.arizaDbId === a.dbId || yerelKimlik(f.arizaYerel) === a.dbId)) || (!!f.arizaYerel && f.arizaYerel === a.id)));

export interface FotoGonderici { fotoYukle(d: Blob, t: { dbId: number | null; kod: string }, aciklama: string, arizaDbId?: number | null): Promise<Sonuc<unknown>> }
let gonderiyor = false;
/** Sırayla gönderir; arızası henüz gitmemiş fotoğrafı bekletir; ağ hatasında durur. */
export async function fotoKuyrukGonder(g: FotoGonderici): Promise<{ gonderilen: number; reddedilen: number }> {
  const s = { gonderilen: 0, reddedilen: 0 };
  if (gonderiyor) return s;
  gonderiyor = true;
  try {
    for (const k of [...(await yukle())]) {
      if (k.kim !== kuyrukSahibi() || k.durum !== 'bekliyor') continue;
      const arizaDbId = k.arizaDbId ?? (k.arizaYerel ? yerelKimlik(k.arizaYerel) : null);
      if (k.arizaYerel && !arizaDbId) continue; // arıza daha sunucuya gitmedi
      const r = await g.fotoYukle(k.blob, { dbId: k.tesisDbId, kod: k.kod }, k.aciklama, arizaDbId);
      if (r.ok) { await yaz((liste || []).filter(x => x.id !== k.id)); s.gonderilen++; continue; }
      if (r.cevrimdisi) break;
      await yaz((liste || []).map(x => (x.id === k.id ? { ...x, durum: 'reddedildi', hata: r.err } : x)));
      s.reddedilen++;
    }
  } finally { gonderiyor = false; }
  return s;
}
export const fotoBekleyenVar = () => (liste || []).some(k => k.kim === kuyrukSahibi() && k.durum === 'bekliyor');
