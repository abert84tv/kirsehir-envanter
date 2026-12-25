// Veri kaynağı: canlı kipte sunucu, deneme kipinde tarayıcıdaki örnek veri. Ekranlar hangisi olduğunu bilmez.
import * as S from '@/lib/sunucu';
import type { Ariza, Basvuru, CopOge, Deneme, Denetim, Foto, Hat, IsEmri, KurumVeri, Kullanici, Talep, SahaNotu, Sonuc, TelemetriAlarm, TelemetriCihaz, Tesis } from '@/lib/tipler';
import { kipOku } from '@/lib/kip';
import type { DenemeVerisi } from './deneme-verisi';
import { hareketUygula, type AmbarIslem } from '@/ortak/ambar';
import { talepKaydi, talepMesajiEkle, mesajAyarOku, type MesajAyar, type TalepFormu } from '@/ortak/talep';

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
  telemetriGecmis(cihazId: number, kanal: string, saat: number): Promise<Sonuc<[number, number][]>>;
  fotolar(tesisDbId: number): Promise<Sonuc<Foto[]>>;
  /** Bir arızaya bağlı (öncesi/sonrası) fotoğraflar */
  arizaFotolar(arizaDbId: number): Promise<Sonuc<Foto[]>>;
  /** Arıza ek bilgisi: bekleme nedeni vb. */
  arizaEkKaydet(arizaDbId: number, ek: S.ArizaEkGirdi): Promise<Sonuc<unknown>>;
  tesisKaydet(t: Tesis): Promise<Sonuc<unknown>>;
  arizaKaydet(a: Ariza): Promise<Sonuc<unknown>>;
  notEkle(tesisDbId: number, metin: string, yazan: string): Promise<Sonuc<unknown>>;
  copGeriAl(o: CopOge): Promise<Sonuc<unknown>>;
  /** Tesisi çöpe atar (30 gün içinde geri alınabilir) */
  tesisSil(t: Tesis): Promise<Sonuc<unknown>>;
  /** ekip/personel listesini değiştirir; f hata metni döndürürse hiçbir şey yazılmaz */
  ambarHareket(islemler: AmbarIslem[]): Promise<Sonuc<unknown>>;
  talepEkle(g: TalepFormu, alan: string, ayar?: MesajAyar): Promise<Sonuc<Talep>>;
  muhtarTalepleri(): Promise<Sonuc<Talep[]>>;
  muhtarTalepEkle(g: TalepFormu, alan: string): Promise<Sonuc<Talep>>;
  basvuruEkle(b: S.BasvuruGirdi): Promise<Sonuc<string>>;
  basvuruDurum(takip: string): Promise<Sonuc<{ takip: string; durum: string; konu: string; koy: string; olusma: string; guncelleme: string | null; sonuc: string | null }[]>>;
  basvuruGuncelle(id: number, durum: string, sonuc: string, talepNo: string): Promise<Sonuc<unknown>>;
  isEmriKaydet(g: IsEmri): Promise<Sonuc<unknown>>;
  isEmriKapat(g: IsEmri, saat: number | null, detay: string): Promise<Sonuc<unknown>>;
  hatKaydet(tesisDbId: number, hatlar: S.HatGirdi[]): Promise<Sonuc<unknown>>;
  telemetriKurallar(): Promise<Sonuc<S.TelemetriKural[]>>;
  telemetriKuralKaydet(k: S.TelemetriKural): Promise<Sonuc<unknown>>;
  telemetriKuralSil(id: number): Promise<Sonuc<unknown>>;
  yetkiKaydet(id: number, sayfa: Record<string, string>, istisna: Record<string, boolean>): Promise<Sonuc<unknown>>;
  kullaniciKaydet(k: S.KullaniciFormu): Promise<Sonuc<unknown>>;
  sifreSifirla(id: number, sifre: string): Promise<Sonuc<unknown>>;
  hesapDurum(id: number, aktif: boolean): Promise<Sonuc<unknown>>;
  fotoYukle(dosya: Blob, t: { dbId: number | null; kod: string }, aciklama: string, arizaDbId?: number | null): Promise<Sonuc<unknown>>;
  kurumDegistir<T>(anahtar: S.KurumAnahtar, f: (eski: T[]) => T[] | string, denetim: { ne: string; detay: string; kapsam: string }): Promise<Sonuc<T[]>>;
}

export const canliKaynak: VeriKaynagi = {
  tesisler: S.tesisListesi, arizalar: S.arizaListesi, isEmirleri: S.isEmriListesi, denemeler: S.denemeListesi, notlar: S.notListesi,
  hatlar: S.hatListesi, kurum: S.kurumVeri, kullanicilar: S.kullaniciListesi, denetim: () => S.denetimListesi(500), cop: S.copListesi,
  basvurular: S.basvuruListesi, telemetriCihaz: S.telemetriCihazListesi, telemetriAlarm: () => S.telemetriAlarmListesi(30),
  telemetriGecmis: S.telemetriGecmis,
  fotolar: S.fotoListesi, arizaFotolar: S.arizaFotoListesi, arizaEkKaydet: (id, ek) => S.arizaEkKaydet(id, ek), tesisKaydet: S.tesisKaydet,
  async arizaKaydet(a) {
    // Numara nesnenin üstünde kalır: bağlantı tam gönderirken koparsa sonraki deneme aynı numarayla gider
    // (sunucu ikinci kaydı numara tekrarı diye reddeder, iki arıza açılmaz)
    if (!a.dbId && !a.no) { const n = await S.numaraAl('ariza'); if (!n.ok) return n; a.no = String(n.data); }
    const r = await S.arizaKaydet(a);
    // Numara çağırana döner (talepten açılan arızada talebe yazılır; kapanınca talep de kapanır)
    return r.ok ? { ok: true, data: { id: r.data, no: a.no } } : r;
  }, notEkle: (id, m) => S.notEkle(id, m),
  copGeriAl: o => (o.tur === 'foto' ? S.fotoGeriAl(o.dbId) : S.tesisGeriAl(o.dbId)),
  tesisSil: t => (t.dbId ? S.tesisSil(t.dbId) : Promise.resolve({ ok: false, err: 'Kaydı henüz sunucuya yazılmamış tesis silinemez.' } as Sonuc<unknown>)),
  ambarHareket: i => S.ambarHareket(i),
  basvuruEkle: S.basvuruEkle, basvuruDurum: S.basvuruDurum, basvuruGuncelle: S.basvuruGuncelle,
  fotoYukle: (d, t, a, arizaDbId) => S.fotoYukle(d, t.dbId, t.kod, a, arizaDbId),
  muhtarTalepleri: S.muhtarTalepleri,
  muhtarTalepEkle: g => S.muhtarTalepEkle(g),
  async talepEkle(g, alan, ayar) {
    // Numara ancak kayıt kesinleşince sunucudan alınır (hatalı denemede numara yanmasın)
    const n = await S.numaraAl('talep');
    if (!n.ok) return n;
    const kayit = talepMesajiEkle(talepKaydi(g, String(n.data), alan), 'alindi', ayar, false, alan);
    const r = await S.kurumListeDegistir<Talep>('talep', l => [kayit, ...l].slice(0, 1000));
    if (!r.ok) return r;
    void S.denetimEkle('Talep alındı', `${kayit.konu} · ${kayit.koy}`, kayit.no);
    return { ok: true, data: kayit };
  },
  async isEmriKaydet(g) {
    if (!g.no) { const n = await S.numaraAl('isemri'); if (!n.ok) return n; g = { ...g, no: String(n.data) }; }
    return S.isEmriKaydet(g);
  },
  isEmriKapat: (g, saat, detay) => S.isEmriKapat(g.dbId, saat, detay),
  hatKaydet: (id, h) => S.hatKaydet(id, h),
  telemetriKurallar: S.telemetriKuralListesi, telemetriKuralKaydet: S.telemetriKuralKaydet, telemetriKuralSil: S.telemetriKuralSil,
  yetkiKaydet: (id, s, i) => S.yetkiKaydet(id, s, i),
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
  telemetriGecmis: (id, kanal, saat) => ok(v => {
    // örnek geçmiş: son değerin çevresinde gün içinde dalgalanan 150 nokta
    const son = v.telemetriCihaz.find(c => c.id === id)?.degerler[kanal];
    if (son == null) return [];
    const adim = (saat * 3600_000) / 150, simdi = Date.now();
    return Array.from({ length: 150 }, (_, i) => { const t = simdi - (149 - i) * adim; return [t, Math.max(0, +(son * (1 + 0.18 * Math.sin((t / 3600_000 / 24) * 2 * Math.PI + id)) ).toFixed(2))] as [number, number]; });
  }),
  telemetriAlarm: () => ok(v => v.telemetriAlarm), fotolar: id => ok(() => denemeFoto.filter(f => f.tesisDbId === id)),
  arizaFotolar: id => ok(() => denemeFoto.filter(f => f.arizaDbId === id)),
  async arizaEkKaydet(id, ek) {
    await bekle(250); const v = await veri();
    v.arizalar = v.arizalar.map(f => (f.dbId === id ? { ...f, ek: { slaGun: f.ek?.slaGun ?? null, planli: f.ek?.planli ?? null, anaId: f.ek?.anaId ?? null, ...(f.ek || {}), beklemeNeden: ek.beklemeNeden || '' } } : f)); sakla();
    return { ok: true, data: null };
  },
  async tesisKaydet(t) {
    await bekle(400);
    const v = await veri(); const i = v.tesisler.findIndex(x => x.id === t.id);
    if (i >= 0) {
      if (t.surum != null && v.tesisler[i].surum !== t.surum) return { ok: false, err: 'Bu kaydı siz açtıktan sonra başkası değiştirdi.' };
      v.tesisler[i] = { ...t, surum: (t.surum || 0) + 1, guncellendi: new Date().toISOString(), guncelleyen: 'Deneme kullanıcısı' };
    } else {
      // çöpteki tesislerin numarası da sayılır; yoksa silinenin numarası yeni kayda verilip geri almada karışıyordu
      const dbId = Math.max(0, ...v.tesisler.map(x => x.dbId || 0), ...((v as DenemeVerisi & { copTesis?: Tesis[] }).copTesis || []).map(x => x.dbId || 0), ...v.cop.map(x => x.dbId || 0)) + 1;
      v.tesisler.unshift({ ...t, id: 't' + dbId, dbId, surum: 1, olusturuldu: new Date().toISOString() });
    }
    sakla(); return { ok: true, data: null };
  },
  async arizaKaydet(a) {
    await bekle(400);
    const v = await veri(); const i = v.arizalar.findIndex(x => x.id === a.id);
    // Sunucudaki ariza_kapanis_isle ile aynı: ilk kez kapanınca malzeme ekip zimmetinden "sarf" düşülür, bağlı talep kapanır
    if (i >= 0 && a.durum === 'cozuldu' && v.arizalar[i].durum !== 'cozuldu') {
      const ekip = a.ekip && a.ekip !== 'Atanmadı' ? a.ekip : '';
      const notu = `${a.no} kapanışı`;
      const islemler: AmbarIslem[] = ekip ? a.malzeme.filter(m => m.ad && m.adet && !(v.kurum.ambar.hareket || []).some(h => h.tur === 'sarf' && h.not === notu && h.ekip === ekip && h.malzeme === m.ad))
        .map(m => ({ id: 'h' + Date.now().toString(36) + m.ad, tur: 'sarf', malzeme: m.ad, adet: Math.abs(m.adet), birim: m.birim || 'adet', ambar: '', ekip, not: notu, assetId: a.tesisDbId != null ? 't' + a.tesisDbId : null })) : [];
      const zim = (v.kurum.ambar.zimmet || {}) as Record<string, Record<string, number>>;
      // Sunucu hepsini tek seferde uygular; biri yetmezse hiçbiri düşülmez
      if (islemler.every(x => (Number(zim[ekip]?.[x.malzeme]) || 0) >= x.adet)) for (const x of islemler) v.kurum.ambar = hareketUygula(v.kurum.ambar, x, 'Sunucu (kapanış)');
      v.kurum.talep = v.kurum.talep.map(t => (t.arizaNo === a.no && t.durum === 'arizaya' ? { ...t, durum: 'cozuldu', sonuc: t.sonuc || 'Arıza giderildi.' } : t));
    }
    if (i >= 0) v.arizalar[i] = { ...a };
    else { const dbId = Math.max(0, ...v.arizalar.map(x => x.dbId || 0)) + 1; v.arizalar.unshift({ ...a, id: 'f' + dbId, dbId, no: a.no || `ARZ-2026-${String(dbId).padStart(4, '0')}`, acildi: new Date().toISOString() }); }
    sakla(); return { ok: true, data: { no: i >= 0 ? a.no : v.arizalar[0].no } };
  },
  async notEkle(tesisDbId, metin, yazan) {
    await bekle(300);
    const v = await veri(); v.notlar.unshift({ id: Date.now(), tesisDbId, metin, yazan, yazildi: new Date().toISOString() }); sakla();
    return { ok: true, data: null };
  },
  async kurumDegistir(anahtar, f, d) {
    await bekle(350); const v = await veri();
    const kv = v.kurum as unknown as Record<string, unknown>;
    const yeni = f((kv[anahtar] ?? (anahtar === 'arac' ? { list: [], hareket: [] } : anahtar === 'modul' ? {} : [])) as never[]);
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
  async muhtarTalepleri() {
    const r = await ok(v => v.kurum.talep.filter(t => t.sifat === 'muhtar' && t.koy === 'Eşrefli'));
    if (!r.ok) return r;
    const arizalar = (await veri()).arizalar;
    return { ok: true, data: r.data.map(t => { const f = t.arizaNo ? arizalar.find(x => x.no === t.arizaNo) : null; return f ? { ...t, arizaDurum: f.durum, arizaEkip: f.ekip } : t; }) };
  },
  async muhtarTalepEkle(g, alan) { const v = await veri(); return this.talepEkle(g, alan, mesajAyarOku(v.kurum.modul as Record<string, unknown> | undefined)); },
  async talepEkle(g, alan, ayar) {
    await bekle(350); const v = await veri();
    const y = new Date().getFullYear(); const n = v.kurum.talep.filter(t => String(t.no).includes(`-${y}-`)).length + 1;
    const kayit = talepMesajiEkle(talepKaydi(g, `TLP-${y}-${String(n).padStart(4, '0')}`, alan), 'alindi', ayar, true, alan);
    v.kurum.talep = [kayit, ...v.kurum.talep]; sakla();
    return { ok: true, data: kayit };
  },
  async basvuruEkle(b) {
    await bekle(400); const v = await veri();
    const kod = 'BSV-' + Math.random().toString(36).slice(2, 8).toUpperCase();
    v.basvurular.unshift({ id: Math.max(0, ...v.basvurular.map(x => x.id)) + 1, takip: kod, ad: b.ad, tel: b.tel, sifat: b.sifat, ilce: b.ilce, koy: b.koy, konu: b.konu, aciklama: b.aciklama, lat: b.lat, lon: b.lon, durum: 'yeni', sonuc: '', olusma: new Date().toISOString() });
    sakla(); return { ok: true, data: kod };
  },
  async basvuruDurum(takip) {
    await bekle(250); const v = await veri(); const b = v.basvurular.find(x => x.takip === takip.trim().toUpperCase());
    const t = b?.talepNo ? v.kurum.talep.find(x => x.no === b.talepNo) : undefined;
    return { ok: true, data: b ? [{ takip: b.takip, durum: t?.durum === 'cozuldu' ? 'cozuldu' : b.durum, konu: b.konu, koy: b.koy, olusma: b.olusma, guncelleme: t?.guncelleme || null, sonuc: t?.sonuc || b.sonuc || null }] : [] };
  },
  async basvuruGuncelle(id, durum, sonuc, talepNo) {
    await bekle(250); const v = await veri(); v.basvurular = v.basvurular.map(b => (b.id === id ? { ...b, durum, sonuc, talepNo } : b)); sakla(); return { ok: true, data: null };
  },
  async isEmriKaydet(g) {
    await bekle(350); const v = await veri(); const i = v.isEmirleri.findIndex(x => x.id === g.id);
    if (i >= 0) v.isEmirleri[i] = { ...g, surum: (g.surum || 0) + 1 };
    else { const dbId = Math.max(0, ...v.isEmirleri.map(x => x.dbId)) + 1; v.isEmirleri.unshift({ ...g, id: 'i' + dbId, dbId, no: g.no || `IE-2026-${String(dbId).padStart(4, '0')}`, acildi: new Date().toISOString(), acan: 'Deneme kullanıcısı', surum: 1 }); }
    sakla(); return { ok: true, data: null };
  },
  async isEmriKapat(g) { await bekle(300); const v = await veri(); v.isEmirleri = v.isEmirleri.map(x => (x.id === g.id ? { ...x, durum: 'kapatildi', kapatan: 'Deneme kullanıcısı', kapandi: new Date().toISOString() } : x)); sakla(); return { ok: true, data: null }; },
  async hatKaydet(id, hatlar) {
    await bekle(300); const v = await veri();
    const n = Math.max(0, ...v.hatlar.map(h => h.id)) + 1;
    v.hatlar = [...v.hatlar.filter(h => h.tesisDbId !== id), ...hatlar.map((h, j) => ({ id: n + j, tesisDbId: id, tur: h.tur, noktalar: h.noktalar, aciklama: h.aciklama || '', grup: h.grup }))];
    sakla(); return { ok: true, data: null };
  },
  async telemetriKurallar() { await bekle(); const v = await veri(); return { ok: true, data: (v as unknown as { kurallar?: S.TelemetriKural[] }).kurallar || [] }; },
  async telemetriKuralKaydet(k) { await bekle(); const v = await veri() as unknown as { kurallar?: S.TelemetriKural[] }; const l = v.kurallar || []; v.kurallar = k.id ? l.map(x => (x.id === k.id ? k : x)) : [...l, { ...k, id: Date.now() }]; sakla(); return { ok: true, data: null }; },
  async telemetriKuralSil(id) { await bekle(); const v = await veri() as unknown as { kurallar?: S.TelemetriKural[] }; v.kurallar = (v.kurallar || []).filter(x => x.id !== id); sakla(); return { ok: true, data: null }; },
  async yetkiKaydet(id, sayfa, istisna) { await bekle(300); const v = await veri(); v.kullanicilar = v.kullanicilar.map(u => (u.dbId === id ? { ...u, sayfalar: sayfa, istisna } : u)); sakla(); return { ok: true, data: null }; },
  async kullaniciKaydet(k) {
    await bekle(350); const v = await veri();
    if (k.dbId) v.kullanicilar = v.kullanicilar.map(u => (u.dbId === k.dbId ? { ...u, ad: k.ad, kullaniciAd: k.kullaniciAd, rol: k.rol, unvan: k.unvan, tel: k.tel, bolge: k.bolge } : u));
    else v.kullanicilar.push({ dbId: Math.max(0, ...v.kullanicilar.map(u => u.dbId)) + 1, ad: k.ad, kullaniciAd: k.kullaniciAd, rol: k.rol, unvan: k.unvan, tel: k.tel, bolge: k.bolge, ekip: null, ilkGiris: true, aktif: true, eklendi: new Date().toISOString(), sonGiris: null });
    sakla(); return { ok: true, data: null };
  },
  async sifreSifirla() { await bekle(300); return { ok: true, data: null }; },
  async hesapDurum(id, aktif) { await bekle(300); const v = await veri(); v.kullanicilar = v.kullanicilar.map(u => (u.dbId === id ? { ...u, aktif } : u)); sakla(); return { ok: true, data: null }; },
  async fotoYukle(d, t, aciklama, arizaDbId) {
    // Örnek kipte fotoğraf yalnız bu sekmede, küçültülmüş haliyle bellekte durur; hiçbir yere gönderilmez.
    const k = await S.kucult(d, 900, 0.7);
    denemeFoto.unshift({ id: Date.now(), tesisDbId: t.dbId, arizaDbId: arizaDbId ?? null, adres: '', aciklama, yukleyen: 'Deneme kullanıcısı', yuklendi: new Date().toISOString(), url: URL.createObjectURL(k.blob) });
    return { ok: true, data: null };
  },
  async copGeriAl(o) {
    await bekle(300); const v = await veri(); v.cop = v.cop.filter(x => !(x.dbId === o.dbId && x.tur === o.tur));
    const yedek = (v as DenemeVerisi & { copTesis?: Tesis[] }).copTesis || [];
    const t = o.tur === 'tesis' ? yedek.find(x => x.dbId === o.dbId) : undefined;
    if (t) { v.tesisler.unshift({ ...t, guncellendi: new Date().toISOString() }); (v as DenemeVerisi & { copTesis?: Tesis[] }).copTesis = yedek.filter(x => x !== t); }
    sakla(); return { ok: true, data: null };
  },
  async tesisSil(t) {
    await bekle(300); const v = await veri();
    if (v.arizalar.some(f => f.tesisDbId === t.dbId && !['cozuldu', 'iptal'].includes(f.durum))) return { ok: false, err: 'Bu tesiste açık arıza var; önce arızayı kapatın ya da iptal edin.' };
    v.tesisler = v.tesisler.filter(x => x.id !== t.id);
    const ek = v as DenemeVerisi & { copTesis?: Tesis[] }; ek.copTesis = [...(ek.copTesis || []), t];
    v.cop.unshift({ tur: 'tesis', dbId: t.dbId || 0, kod: t.kod, tip: t.tur, ilce: t.ilce, koy: t.koy, silindi: new Date().toISOString(), silen: 'Deneme kullanıcısı', kalanGun: 30 });
    sakla(); return { ok: true, data: null };
  }
};

export const kaynak = (): VeriKaynagi => (kipOku() === 'deneme' ? denemeKaynak : canliKaynak);

// Hat yazmak o tesisin bütün hatlarını baştan yazar. Bu yüzden liste her kayıttan hemen önce sunucudan okunur:
// okunamazsa hiçbir şey yazılmaz (eski ya da boş listeyle var olan hatlar silinmesin).
export async function hatGuncelle(tesisDbId: number, f: (mevcut: Hat[]) => S.HatGirdi[] | string): Promise<Sonuc<unknown>> {
  const r = await kaynak().hatlar();
  if (!r.ok) return r;
  const yeni = f(r.data.filter(h => h.tesisDbId === tesisDbId));
  return typeof yeni === 'string' ? { ok: false, err: yeni } : kaynak().hatKaydet(tesisDbId, yeni);
}
