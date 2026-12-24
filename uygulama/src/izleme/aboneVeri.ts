// Abone verisi: deneme kipinde örnek aboneler ve okumalar (yapılan değişiklikler bu tarayıcıda saklanır);
// canlı kipte sunucu işlevleri (sunucu-hazirlik/2026-12-24-izleme-eksikler.sql UYGULANINCA). Önizleme salt okunurdur.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { cagir, tokenOku } from '@/lib/sunucu';
import { kipOku, yazmaAcik } from '@/lib/kip';
import type { Sonuc } from '@/lib/tipler';
import { aboneDenemeUret, type Abone, type AboneVeri, type Fatura, type Okuma, type Tarife } from './abone';
import { HazirDegil } from './veri';
import type { IzlemeVeri } from './tipler';

const KEY = 'ks2-abone-deneme';
interface Degisiklik { aboneler: Abone[]; okumalar: Okuma[]; tarifeler: Tarife[] | null; faturalar: Fatura[] }
const oku = (): Degisiklik => { try { return { aboneler: [], okumalar: [], tarifeler: null, faturalar: [], ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { aboneler: [], okumalar: [], tarifeler: null, faturalar: [] }; } };
const yaz = (d: Degisiklik) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* kota */ } };
let onbellek: { zaman: number; v: AboneVeri } | null = null;

export function useAbone(izleme: IzlemeVeri | undefined) {
  return useQuery<AboneVeri, Error>({
    queryKey: [kipOku(), 'abone', !!izleme], enabled: kipOku() !== 'deneme' || !!izleme, staleTime: 60_000, retry: (n, e) => n < 1 && !(e instanceof HazirDegil),
    queryFn: async () => {
      if (kipOku() === 'deneme') {
        if (!onbellek || Date.now() - onbellek.zaman > 10 * 60_000) onbellek = { zaman: Date.now(), v: aboneDenemeUret(izleme!) };
        const v = onbellek.v, d = oku();
        const ab = new Map(v.aboneler.map(a => [a.id, a])); for (const a of d.aboneler) ab.set(a.id, a);
        return { ...v, aboneler: [...ab.values()], okumalar: [...v.okumalar, ...d.okumalar], tarifeler: d.tarifeler || v.tarifeler, faturalar: d.faturalar };
      }
      const r = await cagir<AboneVeri>('abone_veri', { p_token: tokenOku() });
      if (!r.ok) { if (/could not find the function|does not exist|abone_veri/i.test(r.err)) throw new HazirDegil('Abone veritabanı hazırlığı henüz uygulanmadı.'); throw new Error(r.err); }
      return { ...r.data, ornek: false };
    }
  });
}
/** Abone değişikliği: deneme kipinde yerel, canlıda tek sunucu işlevi (abone_islem) */
export function useAboneIslem() {
  const qc = useQueryClient();
  return async (islem: 'abone' | 'okuma' | 'tarifeler' | 'fatura', f: (d: Degisiklik) => Degisiklik, sunucuVeri: unknown): Promise<Sonuc<null>> => {
    if (kipOku() === 'deneme') { yaz(f(oku())); await qc.invalidateQueries({ queryKey: [kipOku(), 'abone'] }); return { ok: true, data: null }; }
    if (!yazmaAcik()) return { ok: false, salt: true, err: 'Önizleme salt okunur: değişiklik kaydedilmedi.' };
    const r = await cagir('abone_islem', { p_token: tokenOku(), p_islem: islem, p_veri: sunucuVeri });
    if (r.ok) await qc.invalidateQueries({ queryKey: [kipOku(), 'abone'] });
    return r.ok ? { ok: true, data: null } : r;
  };
}
export type { Degisiklik };
