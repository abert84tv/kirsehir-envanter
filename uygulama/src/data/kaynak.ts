// Veri kaynağı: canlı kipte sunucu, deneme kipinde tarayıcıdaki örnek veri. Ekranlar hangisi olduğunu bilmez.
import * as S from '@/lib/sunucu';
import type { Ariza, Basvuru, CopOge, Deneme, Denetim, Foto, Hat, IsEmri, KurumVeri, Kullanici, SahaNotu, Sonuc, TelemetriAlarm, TelemetriCihaz, Tesis } from '@/lib/tipler';
import { kipOku } from '@/lib/kip';
import { denemeVerisiUret, type DenemeVerisi } from './deneme-verisi';

export interface VeriKaynagi {
  tesisler(): Promise<Sonuc<Tesis[]>>;
  arizalar(): Promise<Sonuc<Ariza[]>>;
  isEmirleri(): Promise<Sonuc<IsEmri[]>>;
  denemeler(): Promise<Sonuc<Deneme[]>>;
  notlar(): Promise<Sonuc<SahaNotu[]>>;
  hatlar(): Promise<Sonuc<Hat[]>>;
  kurum(): Promise<Sonuc<KurumVeri>>;
  kullanicilar(): Promise<Sonuc<Kullanici[]>>;
  denetim(): Promise<Sonuc<Denetim[]>>;
  cop(): Promise<Sonuc<CopOge[]>>;
  basvurular(): Promise<Sonuc<Basvuru[]>>;
  telemetriCihaz(): Promise<Sonuc<TelemetriCihaz[]>>;
  telemetriAlarm(): Promise<Sonuc<TelemetriAlarm[]>>;
  fotolar(tesisDbId: number): Promise<Sonuc<Foto[]>>;
  tesisKaydet(t: Tesis): Promise<Sonuc<unknown>>;
  arizaKaydet(a: Ariza): Promise<Sonuc<unknown>>;
  notEkle(tesisDbId: number, metin: string, yazan: string): Promise<Sonuc<unknown>>;
}

export const canliKaynak: VeriKaynagi = {
  tesisler: S.tesisListesi, arizalar: S.arizaListesi, isEmirleri: S.isEmriListesi, denemeler: S.denemeListesi, notlar: S.notListesi,
  hatlar: S.hatListesi, kurum: S.kurumVeri, kullanicilar: S.kullaniciListesi, denetim: () => S.denetimListesi(500), cop: S.copListesi,
  basvurular: S.basvuruListesi, telemetriCihaz: S.telemetriCihazListesi, telemetriAlarm: () => S.telemetriAlarmListesi(30),
  fotolar: S.fotoListesi, tesisKaydet: S.tesisKaydet,
  async arizaKaydet(a) {
    if (!a.dbId && !a.no) { const n = await S.numaraAl('ariza'); if (!n.ok) return n; a = { ...a, no: String(n.data) }; }
    return S.arizaKaydet(a);
  }, notEkle: (id, m) => S.notEkle(id, m)
};

// ── deneme kipi: bellekte + localStorage'da tutulur, sunucuya gitmez
const DENEME_KEY = 'ks2-deneme-veri';
let dv: DenemeVerisi | null = null;
function veri(): DenemeVerisi {
  if (dv) return dv;
  try { const s = localStorage.getItem(DENEME_KEY); if (s) dv = JSON.parse(s); } catch { /* bozuk */ }
  if (!dv) dv = denemeVerisiUret();
  return dv!;
}
function sakla() { try { localStorage.setItem(DENEME_KEY, JSON.stringify(dv)); } catch { /* kota */ } }
export function denemeSifirla() { dv = denemeVerisiUret(); sakla(); }
const bekle = (ms = 220) => new Promise(r => setTimeout(r, ms + Math.random() * 180));
const ok = async <T,>(f: () => T): Promise<Sonuc<T>> => { await bekle(); return { ok: true, data: f() }; };

export const denemeKaynak: VeriKaynagi = {
  tesisler: () => ok(() => veri().tesisler), arizalar: () => ok(() => veri().arizalar), isEmirleri: () => ok(() => veri().isEmirleri),
  denemeler: () => ok(() => veri().denemeler), notlar: () => ok(() => veri().notlar), hatlar: () => ok(() => veri().hatlar),
  kurum: () => ok(() => veri().kurum), kullanicilar: () => ok(() => veri().kullanicilar), denetim: () => ok(() => veri().denetim),
  cop: () => ok(() => veri().cop), basvurular: () => ok(() => veri().basvurular), telemetriCihaz: () => ok(() => veri().telemetriCihaz),
  telemetriAlarm: () => ok(() => veri().telemetriAlarm), fotolar: () => ok(() => []),
  async tesisKaydet(t) {
    await bekle(400);
    const v = veri(); const i = v.tesisler.findIndex(x => x.id === t.id);
    if (i >= 0) {
      if (t.surum != null && v.tesisler[i].surum !== t.surum) return { ok: false, err: 'Bu kaydı siz açtıktan sonra başkası değiştirdi.' };
      v.tesisler[i] = { ...t, surum: (t.surum || 0) + 1, guncellendi: new Date().toISOString(), guncelleyen: 'Deneme kullanıcısı' };
    } else {
      const dbId = Math.max(0, ...v.tesisler.map(x => x.dbId || 0)) + 1;
      v.tesisler.unshift({ ...t, id: 't' + dbId, dbId, surum: 1, olusturuldu: new Date().toISOString() });
    }
    sakla(); return { ok: true, data: null };
  },
  async arizaKaydet(a) {
    await bekle(400);
    const v = veri(); const i = v.arizalar.findIndex(x => x.id === a.id);
    if (i >= 0) v.arizalar[i] = { ...a };
    else { const dbId = Math.max(0, ...v.arizalar.map(x => x.dbId || 0)) + 1; v.arizalar.unshift({ ...a, id: 'f' + dbId, dbId, no: a.no || `ARZ-2026-${String(dbId).padStart(4, '0')}`, acildi: new Date().toISOString() }); }
    sakla(); return { ok: true, data: null };
  },
  async notEkle(tesisDbId, metin, yazan) {
    await bekle(300);
    const v = veri(); v.notlar.unshift({ id: Date.now(), tesisDbId, metin, yazan, yazildi: new Date().toISOString() }); sakla();
    return { ok: true, data: null };
  }
};

export const kaynak = (): VeriKaynagi => (kipOku() === 'deneme' ? denemeKaynak : canliKaynak);
