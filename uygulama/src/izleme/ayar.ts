// Su izleme ayarları: su kalitesi sınırları, köy bazında klor ayarı, uyarı bildirimleri (SMS), tesis tanımları ve uyarı → arıza bağları.
// Deneme kipinde bu tarayıcıda saklanır; canlı kipte sunucu işlevleri (sunucu-hazirlik/2026-12-24-izleme-eksikler.sql UYGULANINCA) kullanılır.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { cagir, tokenOku } from '@/lib/sunucu';
import { kipOku, yazmaAcik } from '@/lib/kip';
import { useOturum } from '@/data/oturum';
import type { Sonuc } from '@/lib/tipler';
import type { Istasyon } from './tipler';

import { YONETMELIK_SINIR, type KaliteSinir } from './kalite';
export { YONETMELIK_SINIR, type KaliteSinir } from './kalite';
export type KlorKip = 'oransal_olcum' | 'oransal' | 'sabit';
export const KLOR_KIP_AD: Record<KlorKip, string> = { oransal_olcum: 'Debiye oranlı + ölçüme göre düzeltme', oransal: 'Yalnız debiye oranlı', sabit: 'Sabit dozaj (ölçüm arızasında)' };
export interface KlorAyar { hedef: number; kip: KlorKip; durum: 'kaydedildi' | 'gonderildi' | 'uygulandi'; kim: string; zaman: string; gerekce: string }

/** Uyarı türleri: alarm anahtarındaki tür kodu */
export const UYARI_TUR: Record<string, { ad: string; varsayilanSms: boolean }> = {
  bos: { ad: 'Depo boş', varsayilanSms: true }, kritik: { ad: 'Su bitmek üzere', varsayilanSms: true }, azaliyor: { ad: 'Depo azalıyor', varsayilanSms: false },
  kacak: { ad: 'Terfi hattında kaçak', varsayilanSms: true }, patlama: { ad: 'Hat patlaması şüphesi', varsayilanSms: true }, gece: { ad: 'Şebekede yeni kaçak olabilir', varsayilanSms: false },
  surucu: { ad: 'Pompa sürücüsü arızada', varsayilanSms: true }, sebeke: { ad: 'Şebeke elektriği yok', varsayilanSms: true }, rf: { ad: 'RF sinyali sorunu', varsayilanSms: true },
  tasma: { ad: 'Depo taşıyor', varsayilanSms: true }, veri: { ad: 'Tesisten veri gelmiyor', varsayilanSms: false }, kapi: { ad: 'Kapı veya kapak açıldı', varsayilanSms: false },
  klor: { ad: 'Klor sınır dışında', varsayilanSms: true }, ph: { ad: 'pH sınır dışında', varsayilanSms: false }, iletkenlik: { ad: 'İletkenlik sınırın üstünde', varsayilanSms: false }, bulaniklik: { ad: 'Bulanıklık sınırın üstünde', varsayilanSms: false }
};
export const ALICI_AD: Record<string, string> = { operator: 'Operatör', muhendis: 'Mühendis', mudur: 'Müdür', sef: 'Saha şefi', muhtar: 'Köy muhtarı' };
export interface BildirimKural { sms: boolean; alicilar: string[] }
export interface BildirimAyar { acik: boolean; yalnizKritikGece: boolean; geceBas: string; geceSon: string; tekrarDk: number; kurallar: Record<string, BildirimKural> }
export const VARSAYILAN_BILDIRIM: BildirimAyar = {
  acik: false, yalnizKritikGece: true, geceBas: '22:00', geceSon: '07:00', tekrarDk: 240,
  kurallar: Object.fromEntries(Object.entries(UYARI_TUR).map(([k, t]) => [k, { sms: t.varsayilanSms, alicilar: k === 'bos' || k === 'kritik' ? ['operator', 'muhtar'] : ['operator'] }]))
};
export interface ArizaBag { no: string; zaman: string; kim: string }
export interface IzlemeAyar {
  sinir: KaliteSinir; klor: Record<number, KlorAyar>; bildirim: BildirimAyar;
  /** Tesis tanımındaki değişiklikler (istasyon id → alanlar); deneme kipinde örnek tesislerin üstüne yazılır */
  tanim: Record<number, Partial<Istasyon>>; yeniIstasyon: Istasyon[]; arizaBag: Record<string, ArizaBag>;
}
export const BOS_AYAR: IzlemeAyar = { sinir: YONETMELIK_SINIR, klor: {}, bildirim: VARSAYILAN_BILDIRIM, tanim: {}, yeniIstasyon: [], arizaBag: {} };

const KEY = 'ks2-izleme-ayar';
export function ayarOku(): IzlemeAyar {
  try { const p = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; return { ...BOS_AYAR, ...p, sinir: { ...YONETMELIK_SINIR, ...(p.sinir || {}) }, bildirim: { ...VARSAYILAN_BILDIRIM, ...(p.bildirim || {}), kurallar: { ...VARSAYILAN_BILDIRIM.kurallar, ...(p.bildirim?.kurallar || {}) } } }; }
  catch { return BOS_AYAR; }
}
const ayarYaz = (a: IzlemeAyar) => { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* kota */ } };

/** Canlıda ayar işlevi yoksa (hazırlık uygulanmadı) yönetmelik varsayılanlarıyla çalışılır; `hazir` false döner */
export function useIzlemeAyar() {
  return useQuery<{ ayar: IzlemeAyar; hazir: boolean }, Error>({
    queryKey: [kipOku(), 'izleme-ayar'], staleTime: 60_000,
    queryFn: async () => {
      if (kipOku() === 'deneme') return { ayar: ayarOku(), hazir: true };
      const r = await cagir<Partial<IzlemeAyar>>('izleme_ayar_oku', { p_token: tokenOku() });
      if (!r.ok) return { ayar: BOS_AYAR, hazir: false };
      return { ayar: { ...BOS_AYAR, ...(r.data || {}) }, hazir: true };
    }
  });
}
/** Ayarı değiştirir. Deneme kipinde bu tarayıcıda saklanır; canlıda önizleme salt okunurdur. */
export function useAyarDegistir() {
  const qc = useQueryClient();
  return async (anahtar: keyof IzlemeAyar, f: (a: IzlemeAyar) => IzlemeAyar): Promise<Sonuc<IzlemeAyar>> => {
    if (kipOku() === 'deneme') {
      const y = f(ayarOku()); ayarYaz(y);
      await qc.invalidateQueries({ queryKey: [kipOku(), 'izleme-ayar'] }); await qc.invalidateQueries({ queryKey: [kipOku(), 'izleme'] });
      return { ok: true, data: y };
    }
    if (!yazmaAcik()) return { ok: false, salt: true, err: 'Önizleme salt okunur: değişiklik kaydedilmedi.' };
    const eski = (qc.getQueryData([kipOku(), 'izleme-ayar']) as { ayar: IzlemeAyar } | undefined)?.ayar || BOS_AYAR;
    const y = f(eski);
    const r = await cagir('izleme_ayar_kaydet', { p_token: tokenOku(), p_anahtar: anahtar, p_deger: y[anahtar] });
    if (r.ok) { await qc.invalidateQueries({ queryKey: [kipOku(), 'izleme-ayar'] }); await qc.invalidateQueries({ queryKey: [kipOku(), 'izleme'] }); }
    return r.ok ? { ok: true, data: y } : r;
  };
}

/** Bu bölümün yetkileri: sayfa yetkisi (tam/görür/kapalı) ve işlem yetkileri, Yönetim › Kullanıcılar › Kişiye özel yetkiler'den açılıp kapatılır. */
export function useIzlemeYetki() {
  const { yetki, sayfa } = useOturum();
  const tam = (id: string) => sayfa(id) === 'tam';
  return {
    izleme: sayfa('izleme'), suKalite: sayfa('suKalite'), abone: sayfa('abone'),
    vanaKomut: tam('izleme') && yetki('vanaKomut'),
    klorAyar: tam('suKalite') && yetki('klorAyar'),
    tanim: yetki('izlemeTanim'),
    bildirim: yetki('izlemeBildirim'),
    arizaAc: sayfa('izleme') !== 'yok' && sayfa('ariza') !== 'yok' && yetki('arizaAc'),
    aboneYonet: tam('abone') && yetki('aboneYonet'),
    faturaKes: tam('abone') && yetki('faturaKes'),
    tahsilat: tam('abone') && yetki('tahsilat'),
    rapor: yetki('rapor')
  };
}
