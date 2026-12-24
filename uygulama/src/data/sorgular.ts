// Sorgu katmanı: TanStack Query + IndexedDB önbelleği (internetsiz açılış için).
// Eski programın "her 30 saniyede her şeyi yeniden çek" davranışı yerine: veri 1 dk taze sayılır,
// sekme görünürken 2 dk'da bir ve pencereye dönünce yenilenir; ekranlar yalnız kendi verisini ister.
import { QueryClient, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { fotoKuyrukDinle, fotoKuyrukOku } from './fotoKuyruk';
import { kuyrugaEkle, kuyrukDinle, kuyrukOku, sirada, type KuyrukIs, type KuyrukKayit } from './kuyruk';
import { yazmaAcik } from '@/lib/kip';
import { get, set, keys, del } from 'idb-keyval';
import { kaynak, type VeriKaynagi } from './kaynak';
import { kipOku } from '@/lib/kip';
import type { Sonuc } from '@/lib/tipler';

export class VeriHatasi extends Error {
  constructor(msg: string, public cevrimdisi = false, public salt = false) { super(msg); }
}
export const istemci = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000, gcTime: 30 * 60_000, retry: (n, e) => n < 1 && !(e instanceof VeriHatasi && !e.cevrimdisi),
      refetchOnWindowFocus: true, refetchInterval: () => (document.visibilityState === 'visible' ? 120_000 : false), networkMode: 'always'
    }
  }
});

const ONEK = 'ks2:';
const anahtar = (ad: string) => `${ONEK}${kipOku()}:${ad}`;
export async function onbellekYukle() {
  try {
    const hepsi = (await keys()).filter(k => typeof k === 'string' && k.startsWith(ONEK + kipOku() + ':')) as string[];
    await Promise.all(hepsi.map(async k => {
      const v = await get(k);
      if (v && v.veri !== undefined) istemci.setQueryData([kipOku(), k.split(':').slice(2).join(':')], v.veri, { updatedAt: v.zaman || 0 });
    }));
  } catch { /* IndexedDB yok (gizli sekme) */ }
}
/** Önbelleği siler; kip verilirse yalnız o kipin kayıtlarını (ör. örnek veri baştan üretildiyse eski örnek listeler görünmesin) */
export async function onbellekTemizle(kip?: string) {
  const on = kip ? `${ONEK}${kip}:` : ONEK;
  try { for (const k of await keys()) if (typeof k === 'string' && k.startsWith(on)) await del(k); } catch { /* yok */ }
  istemci.clear();
}

// Cihazdaki canlı kopya kimin oturumuyla alındıysa yalnız ona gösterilir.
const SAHIP_KEY = 'ks2-onbellek-sahibi';
export async function onbellekSahibi(kullaniciAd: string) {
  let eski: string | null = null;
  try { eski = localStorage.getItem(SAHIP_KEY); } catch { /* yok */ }
  if (eski !== kullaniciAd) await onbellekTemizle('canli');
  try { localStorage.setItem(SAHIP_KEY, kullaniciAd); } catch { /* yok */ }
}

type Liste = { [K in keyof VeriKaynagi]: VeriKaynagi[K] extends () => Promise<Sonuc<unknown>> ? K : never }[keyof VeriKaynagi];
export function useVeri<K extends Liste>(ad: K, secenek: { enabled?: boolean } = {}) {
  type T = VeriKaynagi[K] extends () => Promise<Sonuc<infer U>> ? U : never;
  return useQuery<T, VeriHatasi>({
    queryKey: [kipOku(), ad],
    enabled: secenek.enabled !== false,
    queryFn: async () => {
      const r = await (kaynak()[ad] as () => Promise<Sonuc<T>>)();
      if (!r.ok) throw new VeriHatasi(r.err, !!r.cevrimdisi);
      set(anahtar(ad), { veri: r.data, zaman: Date.now() }).catch(() => {});
      return r.data;
    }
  });
}
export function useFotolar(tesisDbId: number | null | undefined) {
  return useQuery({
    queryKey: [kipOku(), 'foto', tesisDbId], enabled: !!tesisDbId, staleTime: 5 * 60_000,
    queryFn: async () => { const r = await kaynak().fotolar(tesisDbId!); if (!r.ok) throw new VeriHatasi(r.err, !!r.cevrimdisi); return r.data; }
  });
}
export function useArizaFotolar(arizaDbId: number | null | undefined) {
  return useQuery({
    queryKey: [kipOku(), 'arizaFoto', arizaDbId], enabled: !!arizaDbId, staleTime: 60_000,
    queryFn: async () => { const r = await kaynak().arizaFotolar(arizaDbId!); if (!r.ok) throw new VeriHatasi(r.err, !!r.cevrimdisi); return r.data; }
  });
}
// Yazma: hata olursa ekranda "yazıldı" DENMEZ; çağıran sonuç nesnesine göre bildirir.
export interface KuyrukTarifi { is: KuyrukIs; aciklama: string; iyimser?: (qc: QueryClient, kayit: KuyrukKayit) => void }
export function useYaz<A>(fn: (a: A) => Promise<Sonuc<unknown>>, yenile: Liste[], kuyruk?: (a: A) => KuyrukTarifi) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (a: A): Promise<unknown> => {
      const kuyrukAcik = !!kuyruk && kipOku() === 'canli' && yazmaAcik();
      const sirala = () => { const k = kuyruk!(a); k.iyimser?.(qc, kuyrugaEkle(k.is, k.aciklama)); return { kuyrukta: true }; };
      // Kaydın gönderilmemiş bir hâli sıradaysa bu değişiklik de arkasına girer (sunucuda ikinci kayıt açılmasın)
      if (kuyrukAcik && sirada(kuyruk!(a).is)) return sirala();
      const r = await fn(a);
      if (!r.ok && r.cevrimdisi && kuyrukAcik) return sirala();
      if (!r.ok) throw new VeriHatasi(r.err, !!r.cevrimdisi, !!r.salt);
      return r.data;
    },
    onSuccess: (d) => {
      if ((d as { kuyrukta?: boolean })?.kuyrukta) return;
      for (const k of yenile) {
        qc.invalidateQueries({ queryKey: [kipOku(), k] });
        // Cihazdaki kopya da eskimiş sayılsın: sayfa yeniden açılınca bu liste taze sanılıp eski hâli gösterilmesin
        get(anahtar(k)).then(v => (v ? set(anahtar(k), { ...v, zaman: 0 }) : undefined)).catch(() => {});
      }
    }
  });
}
export const kuyruktaMi = (d: unknown) => !!(d as { kuyrukta?: boolean } | null)?.kuyrukta;
export function useKuyruk() { return useSyncExternalStore(kuyrukDinle, kuyrukOku, kuyrukOku); }
export function useFotoKuyruk() { return useSyncExternalStore(fotoKuyrukDinle, fotoKuyrukOku, fotoKuyrukOku); }
