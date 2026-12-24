// 3. bölümün veri katmanı. Deneme kipinde örnek benzetim; canlı kipte sunucu işlevleri
// (sunucu-hazirlik/2026-12-24-izleme-3-bolum.sql UYGULANINCA var olur). Yazma, programın genel kuralıyla önizlemede kapalıdır.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { cagir, tokenOku } from '@/lib/sunucu';
import { kipOku, yazmaAcik } from '@/lib/kip';
import { kaynak } from '@/data/kaynak';
import type { Sonuc } from '@/lib/tipler';
import { izlemeDenemeUret } from './deneme';
import { ayarOku } from './ayar';
import type { IzlemeVeri, Nokta, OlcumNoktasi, UzakKomut, Vana } from './tipler';

const DEPO_KEY = 'ks2-izleme-deneme'; // deneme kipinde komutlar, vana konumları ve cihaz değişimleri
interface DenemeDurum { komutlar: UzakKomut[]; vana: Record<number, Vana['konum']>; noktalar: Record<number, Partial<OlcumNoktasi>> }
const durumOku = (): DenemeDurum => { try { return { komutlar: [], vana: {}, noktalar: {}, ...JSON.parse(localStorage.getItem(DEPO_KEY) || '{}') }; } catch { return { komutlar: [], vana: {}, noktalar: {} }; } };
const durumYaz = (d: DenemeDurum) => { try { localStorage.setItem(DEPO_KEY, JSON.stringify(d)); } catch { /* kota */ } };

export class HazirDegil extends Error {}
let denemeOnbellek: { zaman: number; v: IzlemeVeri } | null = null;
async function denemeVeri(): Promise<IzlemeVeri> {
  if (!denemeOnbellek || Date.now() - denemeOnbellek.zaman > 10 * 60_000) {
    const t = await kaynak().tesisler(); if (!t.ok) throw new Error(t.err);
    denemeOnbellek = { zaman: Date.now(), v: izlemeDenemeUret(t.data) };
  }
  const v = denemeOnbellek.v, d = durumOku(), a = ayarOku();
  // Tesis tanımlarındaki değişiklikler örnek tesislerin üstüne yazılır; yeni tanımlanan tesisten henüz veri yoktur
  const istasyonlar = [...v.istasyonlar.map(i => ({ ...i, ...(a.tanim[i.id] || {}), id: i.id })), ...a.yeniIstasyon.map(i => ({ ...i, ...(a.tanim[i.id] || {}), id: i.id }))];
  return { ...v, istasyonlar, komutlar: d.komutlar, vanalar: v.vanalar.map(x => (d.vana[x.id] ? { ...x, konum: d.vana[x.id] } : x)), noktalar: v.noktalar.map(n => ({ ...n, ...(d.noktalar[n.id] || {}) })) };
}
type Satir = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
async function canliVeri(saat: number): Promise<IzlemeVeri> {
  const r = await cagir<Satir>('izleme_veri', { p_token: tokenOku(), p_saat: saat });
  if (!r.ok) {
    if (/could not find the function|does not exist|izleme_veri/i.test(r.err)) throw new HazirDegil('Uzaktan izleme veritabanı hazırlığı henüz uygulanmadı.');
    throw new Error(r.err);
  }
  const d = r.data || {};
  const seriler: IzlemeVeri['seriler'] = {};
  for (const x of (d.olcumler || []) as Satir[]) ((seriler[x.istasyon_id] ||= {})[x.kanal] ||= []).push([Date.parse(x.zaman), x.deger] as Nokta);
  return { ornek: false, istasyonlar: d.istasyonlar || [], noktalar: d.noktalar || [], vanalar: d.vanalar || [], komutlar: d.komutlar || [], seriler };
}
export function useIzleme(saat = 24 * 7, o: { enabled?: boolean } = {}) {
  return useQuery<IzlemeVeri, Error>({
    queryKey: [kipOku(), 'izleme', saat], enabled: o.enabled ?? true, staleTime: 60_000, retry: (n, e) => n < 1 && !(e instanceof HazirDegil),
    queryFn: () => (kipOku() === 'deneme' ? denemeVeri() : canliVeri(saat))
  });
}

/** Vana komutu: yalnız operatör. Deneme kipinde birkaç saniye sonra "uygulandı" olur ve vana konumu değişir. */
export function useKomut() {
  const qc = useQueryClient();
  return async (vana: Vana, komut: 'ac' | 'kapat', gerekce: string, isteyen: string): Promise<Sonuc<UzakKomut>> => {
    if (kipOku() === 'deneme') {
      const d = durumOku();
      const k: UzakKomut = { id: Date.now(), vanaId: vana.id, istasyonId: vana.istasyonId, komut, gerekce, isteyen, istendi: new Date().toISOString(), durum: 'gonderildi', sonuc: '', gecerlilikSn: 120 };
      d.komutlar = [k, ...d.komutlar].slice(0, 200); d.vana[vana.id] = 'arada'; durumYaz(d); qc.invalidateQueries({ queryKey: [kipOku(), 'izleme'] });
      setTimeout(() => { const e = durumOku(); e.komutlar = e.komutlar.map(x => (x.id === k.id ? { ...x, durum: 'uygulandi', sonuc: `Limit şalteri: ${komut === 'ac' ? 'açık' : 'kapalı'}` } : x)); e.vana[vana.id] = komut === 'ac' ? 'acik' : 'kapali'; durumYaz(e); qc.invalidateQueries({ queryKey: [kipOku(), 'izleme'] }); }, 4000);
      return { ok: true, data: k };
    }
    if (!yazmaAcik()) return { ok: false, salt: true, err: 'Önizleme salt okunur: komut gönderilmedi.' };
    const r = await cagir<UzakKomut>('izleme_komut_iste', { p_token: tokenOku(), p_vana_id: vana.id, p_komut: komut, p_gerekce: gerekce });
    if (r.ok) qc.invalidateQueries({ queryKey: [kipOku(), 'izleme'] });
    return r;
  };
}
/** Ölçüm noktasında cihaz değişimi: nokta ve geçmiş verisi kalır, yalnız cihaz bilgisi değişir */
export function useNoktaKaydet() {
  const qc = useQueryClient();
  return async (n: OlcumNoktasi, yeni: Partial<OlcumNoktasi>, kim: string, not: string): Promise<Sonuc<unknown>> => {
    const gecmis = [{ tarih: new Date().toISOString(), eski: `${n.markaModel} ${n.seriNo}`.trim(), yeni: `${yeni.markaModel ?? n.markaModel} ${yeni.seriNo ?? n.seriNo}`.trim(), kim, not }, ...n.gecmis];
    if (kipOku() === 'deneme') {
      const d = durumOku(); d.noktalar[n.id] = { ...(d.noktalar[n.id] || {}), ...yeni, gecmis }; durumYaz(d); qc.invalidateQueries({ queryKey: [kipOku(), 'izleme'] });
      return { ok: true, data: null };
    }
    if (!yazmaAcik()) return { ok: false, salt: true, err: 'Önizleme salt okunur: değişiklik kaydedilmedi.' };
    const r = await cagir('izleme_nokta_kaydet', { p_token: tokenOku(), p_id: n.id, p_marka_model: yeni.markaModel ?? n.markaModel, p_seri_no: yeni.seriNo ?? n.seriNo, p_dogruluk: yeni.dogruluk ?? n.dogruluk,
      p_olcum_alt: yeni.olcumAlt ?? n.olcumAlt, p_olcum_ust: yeni.olcumUst ?? n.olcumUst, p_kalibrasyon: yeni.kalibrasyon ?? n.kalibrasyon, p_gelen_kanal: yeni.gelenKanal ?? n.gelenKanal ?? null, p_not: not });
    if (r.ok) qc.invalidateQueries({ queryKey: [kipOku(), 'izleme'] });
    return r;
  };
}
// Komut yetkisi artık işlem yetkisidir (vanaKomut): varsayılan yalnız operatörde, sahadaki ekiplere verilmez; kişiye özel açılıp kapatılır. Bkz. ayar.ts useIzlemeYetki.
