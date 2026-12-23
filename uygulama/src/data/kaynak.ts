// Veri kaynağı: canlı kipte sunucu, deneme kipinde tarayıcıdaki örnek veri. Ekranlar hangisi olduğunu bilmez.
import * as S from '@/lib/sunucu';
import type { Ariza, Basvuru, CopOge, Deneme, Denetim, Foto, Hat, IsEmri, KurumVeri, Kullanici, SahaNotu, Sonuc, TelemetriAlarm, TelemetriCihaz, Tesis } from '@/lib/tipler';
import { kipOku } from '@/lib/kip';
import type { DenemeVerisi } from './deneme-verisi';
import { hareketUygula, type AmbarIslem } from '@/ortak/ambar';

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
  copGeriAl(o: CopOge): Promise<Sonuc<unknown>>;
  /** ekip/personel listesini değiştirir; f hata metni döndürürse hiçbir şey yazılmaz */
  ambarHareket(islemler: AmbarIslem[]): Promise<Sonuc<unknown>>;
  kullaniciKaydet(k: S.KullaniciFormu): Promise<Sonuc<unknown>>;
  sifreSifirla(id: number, sifre: string): Promise<Sonuc<unknown>>;
  hesapDurum(id: number, aktif: boolean): Promise<Sonuc<unknown>>;
  fotoYukle(dosya: Blob, t: { dbId: number; kod: string }, aciklama: string): Promise<Sonuc<unknown>>;
  kurumDegistir<T>(anahtar: S.KurumAnahtar, f: (eski: T[]) => T[] | string, denetim: { ne: string; detay: string; kapsam: string }): Promise<Sonuc<T[]>>;
}

export const canliKaynak: VeriKaynagi = {
  tesisler: S.tesisListesi, arizalar: S.arizaListesi, isEmirleri: S.isEmriListesi, denemeler: S.denemeListesi, notlar: S.notListesi,
  hatlar: S.hatListesi, kurum: S.kurumVeri, kullanicilar: S.kullaniciListesi, denetim: () => S.denetimListesi(500), cop: S.copListesi,
  basvurular: S.basvuruListesi, telemetriCihaz: S.telemetriCihazListesi, telemetriAlarm: () => S.telemetriAlarmListesi(30),
  fotolar: S.fotoListesi, tesisKaydet: S.tesisKaydet,
  async arizaKaydet(a) {
    if (!a.dbId && !a.no) { const n = await S.numaraAl('ariza'); if (!n.ok) return n; a = { ...a, no: String(n.data) }; }
    return S.arizaKaydet(a);
  }, notEkle: (id, m) => S.notEkle(id, m),
  copGeriAl: o => (o.tur === 'foto' ? S.fotoGeriAl(o.dbId) : S.tesisGeriAl(o.dbId)),
  ambarHareket: i => S.ambarHareket(i),
  fotoYukle: (d, t, a) => S.fotoYukle(d, t.dbId, t.kod, a),
  kullaniciKaydet: k => (k.dbId ? S.kullaniciGuncelle(k) : S.kullaniciEkle(k)),
  sifreSifirla: (id, s) => S.sifreSifirla(id, s),
  hesapDurum: (id, a) => S.hesapDurum(id, a),
  async kurumDegistir(anahtar, f, d) {
    const r = await S.kurumListeDegistir(anahtar, f);
    if (r.ok) void S.denetimEkle(d.ne, d.detay, d.kapsam); // iz kaydı: başarısızlığı işi bozmasın
    return r;
  }
};

// ── deneme kipi: bellekte + localStorage'da tutulur, sunucuya gitmez
const DENEME_KEY = 'ks2-deneme-veri';
const denemeFoto: Foto[] = [];
let dv: DenemeVerisi | null = null;
// Örnek veri üreticisi (264 kuyu listesiyle) yalnız deneme kipinde indirilir; gerçek kullanıcı bu yükü hiç taşımaz.
const uret = async () => (await import('./deneme-verisi')).denemeVerisiUret();
async function veri(): Promise<DenemeVerisi> {
  if (dv) return dv;
  try { const s = localStorage.getItem(DENEME_KEY); if (s) dv = JSON.parse(s); } catch { /* bozuk */ }
  if (!dv) dv = await uret();
  return dv!;
}
function sakla() { try { localStorage.setItem(DENEME_KEY, JSON.stringify(dv)); } catch { /* kota */ } }
export async function denemeSifirla() { dv = await uret(); sakla(); }
export function denemeTemizle() { dv = null; try { localStorage.removeItem(DENEME_KEY); } catch { /* yok */ } }
const bekle = (ms = 220) => new Promise(r => setTimeout(r, ms + Math.random() * 180));
const ok = async <T,>(f: (v: DenemeVerisi) => T): Promise<Sonuc<T>> => { await bekle(); return { ok: true, data: f(await veri()) }; };

export const denemeKaynak: VeriKaynagi = {
  tesisler: () => ok(v => v.tesisler), arizalar: () => ok(v => v.arizalar), isEmirleri: () => ok(v => v.isEmirleri),
  denemeler: () => ok(v => v.denemeler), notlar: () => ok(v => v.notlar), hatlar: () => ok(v => v.hatlar),
  kurum: () => ok(v => v.kurum), kullanicilar: () => ok(v => v.kullanicilar), denetim: () => ok(v => v.denetim),
  cop: () => ok(v => v.cop), basvurular: () => ok(v => v.basvurular), telemetriCihaz: () => ok(v => v.telemetriCihaz),
  telemetriAlarm: () => ok(v => v.telemetriAlarm), fotolar: id => ok(() => denemeFoto.filter(f => f.tesisDbId === id)),
  async tesisKaydet(t) {
    await bekle(400);
    const v = await veri(); const i = v.tesisler.findIndex(x => x.id === t.id);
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
    const v = await veri(); const i = v.arizalar.findIndex(x => x.id === a.id);
    if (i >= 0) v.arizalar[i] = { ...a };
    else { const dbId = Math.max(0, ...v.arizalar.map(x => x.dbId || 0)) + 1; v.arizalar.unshift({ ...a, id: 'f' + dbId, dbId, no: a.no || `ARZ-2026-${String(dbId).padStart(4, '0')}`, acildi: new Date().toISOString() }); }
    sakla(); return { ok: true, data: null };
  },
  async notEkle(tesisDbId, metin, yazan) {
    await bekle(300);
    const v = await veri(); v.notlar.unshift({ id: Date.now(), tesisDbId, metin, yazan, yazildi: new Date().toISOString() }); sakla();
    return { ok: true, data: null };
  },
  async kurumDegistir(anahtar, f, d) {
    await bekle(350); const v = await veri();
    const kv = v.kurum as unknown as Record<string, unknown>;
    const yeni = f((kv[anahtar] ?? (anahtar === 'arac' ? { list: [], hareket: [] } : [])) as never[]);
    if (typeof yeni === 'string') return { ok: false, err: yeni };
    (v.kurum as unknown as Record<string, unknown>)[anahtar] = yeni;
    v.denetim.unshift({ id: Date.now(), olusma: new Date().toISOString(), kim: 'Deneme kullanıcısı', sinif: 'ayar', ne: d.ne, detay: d.detay, kapsam: d.kapsam, nereden: 'Yeni arayüz' } as never);
    sakla(); return { ok: true, data: yeni };
  },
  async ambarHareket(islemler) {
    await bekle(350); const v = await veri();
    for (const i of islemler) {
      v.kurum.ambar = hareketUygula(v.kurum.ambar, i, 'Deneme kullanıcısı');
      if (i.istekId) v.kurum.siparis = (v.kurum.siparis || []).filter(x => x.id !== i.istekId);
    }
    v.denetim.unshift({ id: Date.now(), olusma: new Date().toISOString(), kim: 'Deneme kullanıcısı', sinif: 'ambar', ne: 'Ambar hareketi', detay: islemler.map(i => `${i.malzeme} × ${i.adet}`).join(', '), kapsam: islemler[0]?.ambar || islemler[0]?.ekip || '', nereden: 'Yeni arayüz' } as never);
    sakla(); return { ok: true, data: null };
  },
  async kullaniciKaydet(k) {
    await bekle(350); const v = await veri();
    if (k.dbId) v.kullanicilar = v.kullanicilar.map(u => (u.dbId === k.dbId ? { ...u, ad: k.ad, kullaniciAd: k.kullaniciAd, rol: k.rol, unvan: k.unvan, tel: k.tel, bolge: k.bolge } : u));
    else v.kullanicilar.push({ dbId: Math.max(0, ...v.kullanicilar.map(u => u.dbId)) + 1, ad: k.ad, kullaniciAd: k.kullaniciAd, rol: k.rol, unvan: k.unvan, tel: k.tel, bolge: k.bolge, ekip: null, ilkGiris: true, aktif: true, eklendi: new Date().toISOString(), sonGiris: null });
    sakla(); return { ok: true, data: null };
  },
  async sifreSifirla() { await bekle(300); return { ok: true, data: null }; },
  async hesapDurum(id, aktif) { await bekle(300); const v = await veri(); v.kullanicilar = v.kullanicilar.map(u => (u.dbId === id ? { ...u, aktif } : u)); sakla(); return { ok: true, data: null }; },
  async fotoYukle(d, t, aciklama) {
    // Örnek kipte fotoğraf yalnız bu sekmede, küçültülmüş haliyle bellekte durur; hiçbir yere gönderilmez.
    const k = await S.kucult(d, 900, 0.7);
    denemeFoto.unshift({ id: Date.now(), tesisDbId: t.dbId, arizaDbId: null, adres: '', aciklama, yukleyen: 'Deneme kullanıcısı', yuklendi: new Date().toISOString(), url: URL.createObjectURL(k.blob) });
    return { ok: true, data: null };
  },
  async copGeriAl(o) { await bekle(300); const v = await veri(); v.cop = v.cop.filter(x => !(x.dbId === o.dbId && x.tur === o.tur)); sakla(); return { ok: true, data: null }; }
};

export const kaynak = (): VeriKaynagi => (kipOku() === 'deneme' ? denemeKaynak : canliKaynak);
