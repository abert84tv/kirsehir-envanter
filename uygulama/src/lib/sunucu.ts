// Sunucu katmanı — eski programın supabase-baglanti.js'iyle aynı RPC'leri çağırır (veritabanı değişmez).
// Fark: her çağrıda zaman aşımı var, ağ hatası ile sunucu hatası ayrılır, salt okunur kip yazmayı sunucuya göndermeden durdurur.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Ariza, Basvuru, CopOge, Denetim, Deneme, Foto, Hat, IsEmri, KurumVeri, Kullanici, SahaNotu, Sonuc, Talep, TelemetriAlarm, TelemetriCihaz, Tesis } from './tipler';
import type { ArizaDurum, Oncelik, Rol, TesisDurum, TesisTuru } from './sabitler';
import { yazmaAcik } from './kip';

export const SUNUCU_URL = 'https://lcnsganomudmxigaqmgd.supabase.co';
const ANON = 'sb_publishable_U2WQsXUNkYAQ2aQ-f6npRA_Uhz8Yktc';
const TOKEN_KEY = 'ks-oturum'; // eski programla aynı anahtar: iki sürüm aynı oturumu paylaşır
const BUCKET = 'fotograflar';
const ZAMAN_ASIMI = 15000;
const SAYFA = 1000; // PostgREST max-rows

let istemci: SupabaseClient | null = null;
function sb(): SupabaseClient {
  if (!istemci) istemci = createClient(SUNUCU_URL, ANON, { auth: { persistSession: false, autoRefreshToken: false } });
  return istemci;
}
export function tokenOku(): string | null { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } }
export function tokenYaz(t: string | null) { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch { /* depolama kapalı */ } }

function temizle(msg?: string): string {
  if (!msg) return 'Bilinmeyen hata.';
  const m = String(msg).replace(/^.*?(?:ERROR|error):\s*/i, '');
  if (/duplicate key.*kullanici_ad/i.test(m)) return 'Bu kullanıcı adı başkasında var.';
  return m;
}

export async function cagir<T = unknown>(ad: string, arg: Record<string, unknown> = {}, bas = 0): Promise<Sonuc<T>> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ok: false, cevrimdisi: true, err: 'İnternet bağlantısı yok.' };
  const kontrol = new AbortController();
  const zaman = setTimeout(() => kontrol.abort(), ZAMAN_ASIMI);
  try {
    const istek = sb().rpc(ad, arg);
    const { data, error } = await (bas ? istek.range(bas, bas + SAYFA - 1) : istek).abortSignal(kontrol.signal);
    if (error) {
      const ag = /fetch|network|abort|failed to fetch|load failed/i.test(error.message || '');
      return { ok: false, cevrimdisi: ag, err: ag ? 'Sunucuya ulaşılamadı.' : temizle(error.message) };
    }
    return { ok: true, data: data as T };
  } catch (e) {
    const asim = (e as Error)?.name === 'AbortError';
    return { ok: false, cevrimdisi: true, err: asim ? 'Sunucu zamanında yanıt vermedi.' : 'Bağlantı kesildi.' };
  } finally { clearTimeout(zaman); }
}
// Yazan her çağrı buradan geçer: önizlemede (salt okunur) sunucuya hiç gitmez.
async function yaz<T = unknown>(ad: string, arg: Record<string, unknown>): Promise<Sonuc<T>> {
  if (!yazmaAcik()) return { ok: false, salt: true, err: 'Önizleme salt okunur: değişiklik kaydedilmedi.' };
  return cagir<T>(ad, arg);
}
const tk = () => ({ p_token: tokenOku() });
const tek = <T,>(r: unknown): T | null => (Array.isArray(r) ? (r[0] as T) ?? null : (r as T));

// ── dönüştürücüler (veritabanı satırı → program biçimi)
type Satir = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
export function kullaniciSuret(r: Satir): Kullanici {
  return { dbId: r.id, kullaniciAd: r.kullanici_ad, ad: r.ad, rol: r.rol as Rol, unvan: r.unvan || '', tel: r.tel || '', bolge: r.bolge || '', ekip: r.ekip || null, ilkGiris: !!r.ilk_giris, aktif: r.aktif !== false, eklendi: r.eklendi ?? null, sonGiris: r.son_giris ?? null };
}
export function tesisSuret(r: Satir): Tesis {
  const v = r.veri || {};
  return {
    id: 't' + r.id, dbId: r.id, surum: r.surum ?? null, tur: r.tur as TesisTuru, kod: r.kod, durum: (r.durum || 'aktif') as TesisDurum,
    ilce: r.ilce || '', koy: r.koy || '', lat: r.lat, lon: r.lon,
    // tesis_kaydet bu iki bilgi için parametre almıyor; kaydın d alanında "_" ile başlayan adlarla saklanır
    konumYaklasik: v.d?._konumYaklasik != null ? String(v.d._konumYaklasik) === 'true' : !!r.konum_yaklasik, kaynak: v.d?._kaynak || r.kaynak || '',
    yil: r.yapim_yili ? String(r.yapim_yili) : '', barkod: r.barkod || '', foto: v.photos || 0, d: v.d || {},
    yazilabilir: r.yazilabilir !== false, olusturan: r.olusturan, olusturuldu: r.olusturuldu, guncelleyen: r.guncelleyen, guncellendi: r.guncellendi
  };
}
export function arizaSuret(r: Satir): Ariza {
  return {
    id: 'f' + r.id, dbId: r.id, no: r.no, tesisDbId: r.tesis_id ?? null, tesisKod: r.tesis_kod ?? null, ilce: r.ilce || '', tur: r.tur || '',
    grup: r.grup || null, koy: r.koy || null, tesisKoy: r.tesis_koy || null,
    nokta: r.lat != null && r.lon != null ? { lat: r.lat, lon: r.lon } : null,
    oncelik: (r.oncelik || 'Normal') as Oncelik, durum: (r.durum || 'acik') as ArizaDurum, ekip: r.ekip || '', aciklama: r.aciklama || '',
    malzeme: Array.isArray(r.malzeme) ? r.malzeme : [], maliyet: r.maliyet ?? null, acan: r.acan || '', acildi: r.acildi || null,
    kapatan: r.kapatan || null, kapandi: r.kapandi || null, yazilabilir: r.yazilabilir !== false
  };
}
export function isEmriSuret(r: Satir): IsEmri {
  return {
    id: 'i' + r.id, dbId: r.id, no: r.no, talepId: r.talep_id, arizaDbId: r.ariza_id, tesisDbId: r.tesis_id, tesisKod: r.tesis_kod,
    ilce: r.ilce || '', koy: r.koy || '', tur: r.tur || '', altSistem: r.alt_sistem, oncelik: r.oncelik || 'Normal', aciklama: r.aciklama || '',
    ekip: r.ekip || '', araclar: r.araclar || [], durum: r.durum || '', acan: r.acan || '', acildi: r.acildi, kapatan: r.kapatan, kapandi: r.kapandi, surum: r.surum
  };
}
export const fotoAdres = (anahtar: string) => `${SUNUCU_URL}/storage/v1/object/public/${BUCKET}/${anahtar}`;

// ── oturum
export async function giris(ad: string, sifre: string, cihaz: string): Promise<Sonuc<Kullanici>> {
  if (!ad || !sifre) return { ok: false, err: 'Kullanıcı adı ve şifre gerekli.' };
  const r = await cagir('giris', { p_ad: ad, p_sifre: sifre, p_cihaz: cihaz });
  if (!r.ok) return r;
  const k = tek<Satir>(r.data);
  if (!k) return { ok: false, err: 'Kullanıcı adı veya şifre hatalı.' };
  tokenYaz(k.token);
  return { ok: true, data: (await yetkiEkle([kullaniciSuret(k)]))[0] };
}
export async function oturumAc(): Promise<Sonuc<Kullanici>> {
  if (!tokenOku()) return { ok: false, err: 'Kayıtlı oturum yok.' };
  const r = await cagir('oturum_ac', tk());
  if (!r.ok) return r;
  const k = tek<Satir>(r.data);
  if (!k) { tokenYaz(null); return { ok: false, err: 'Oturumun süresi dolmuş.' }; }
  return { ok: true, data: (await yetkiEkle([kullaniciSuret(k)]))[0] };
}
export async function cikis() { if (tokenOku()) await cagir('cikis', tk()); tokenYaz(null); }
export const sifreDegistir = (yeni: string) => yaz('sifre_degistir', { ...tk(), p_yeni: yeni }); // önizlemede bu da yazılmaz

// ── listeler
const liste = async <T,>(ad: string, f: (r: Satir) => T, ek: Record<string, unknown> = {}): Promise<Sonuc<T[]>> => {
  const arg = { ...tk(), ...ek }, hepsi: Satir[] = [];
  // Sunucu tek yanıtta en çok SAYFA satır verir: dolu gelen her yanıttan sonra devamı istenir.
  for (;;) {
    const r = await cagir<Satir[]>(ad, arg, hepsi.length);
    if (!r.ok) return r;
    const d = r.data || [];
    hepsi.push(...d);
    if (d.length < SAYFA) return { ok: true, data: hepsi.map(f) };
  }
};
export const tesisListesi = () => liste('tesis_listesi', tesisSuret);
export async function arizaListesi(): Promise<Sonuc<Ariza[]>> {
  const [a, e] = await Promise.all([liste('ariza_listesi', arizaSuret), cagir<Satir[]>('ariza_ek_listesi', tk())]);
  if (!a.ok) return a;
  const ek = new Map((e.ok ? e.data || [] : []).map(x => [x.ariza_id, { slaGun: x.sla_gun ?? null, planli: x.planli_zaman ?? null, beklemeNeden: x.bekleme_neden || '', anaId: x.ana_ariza_id ?? null }]));
  return { ok: true, data: a.data.map(x => ({ ...x, ek: ek.get(x.dbId) || null })) };
}
export const isEmriListesi = () => liste('is_emri_listesi', isEmriSuret);
export const denemeListesi = () => liste<Deneme>('deneme_listesi', r => ({ id: r.id, tesisDbId: r.tesis_id, tarih: r.tarih, statik: r.statik, dinamik: r.dinamik, debi: r.debi, ozgulDebi: r.ozgul_debi, sure: r.sure_saat, not: r.not_metni || '', giren: r.giren || '' }));
export const notListesi = () => liste<SahaNotu>('not_listesi', r => ({ id: r.id, tesisDbId: r.tesis_id, metin: r.metin, yazan: r.yazan, yazildi: r.yazildi }));
export const hatListesi = () => liste<Hat>('hat_listesi', r => ({ id: r.id, tesisDbId: r.tesis_id, tur: r.tur, noktalar: Array.isArray(r.noktalar) ? r.noktalar.map((p: any) => Array.isArray(p) ? [p[0], p[1]] : [p.lat, p.lon]) : [], aciklama: r.aciklama || '', grup: r.grup || null }));
export const fotoListesi = (tesisDbId: number) => liste<Foto>('foto_listesi', r => ({ id: r.id, tesisDbId: r.tesis_id, arizaDbId: r.ariza_id, adres: r.adres, aciklama: r.aciklama || '', yukleyen: r.yukleyen || '', yuklendi: r.yuklendi, url: fotoAdres(r.adres) }), { p_tesis_id: tesisDbId });
export const arizaFotoListesi = (arizaDbId: number) => liste<Foto>('ariza_foto_listesi', r => ({ id: r.id, tesisDbId: r.tesis_id, arizaDbId: r.ariza_id, adres: r.adres, aciklama: r.aciklama || '', yukleyen: r.yukleyen || '', yuklendi: r.yuklendi, url: fotoAdres(r.adres) }), { p_ariza_id: arizaDbId });
// Kişiye özel sayfa ve yetki seçimleri ayrı listeden gelir (eski programla aynı yol)
async function yetkiEkle(l: Kullanici[]): Promise<Kullanici[]> {
  const r = await cagir<Satir[]>('yetki_listesi', tk());
  if (!r.ok || !Array.isArray(r.data)) return l;
  const m = new Map(r.data.map(x => [x.id, x]));
  return l.map(u => { const y = m.get(u.dbId); if (!y) return u; const sy = y.sayfa_yetki, yi = y.yetki_istisna;
    return { ...u, sayfalar: sy && typeof sy === 'object' && Object.keys(sy).length ? sy : null, istisna: yi && typeof yi === 'object' && Object.keys(yi).length ? yi : null }; });
}
export async function kullaniciListesi(): Promise<Sonuc<Kullanici[]>> {
  const r = await liste('kullanici_listesi', kullaniciSuret);
  return r.ok ? { ok: true, data: await yetkiEkle(r.data) } : r;
}
export const denetimListesi = (limit = 500) => liste<Denetim>('denetim_listesi', r => ({ id: r.id, sinif: r.sinif, ne: r.ne, detay: r.detay || '', kapsam: r.kapsam || '', kim: r.kim || '', rol: r.rol || '', nereden: r.nereden || '', olusma: r.olusma }), { p_limit: limit });
export async function copListesi(): Promise<Sonuc<CopOge[]>> {
  const [k, f] = await Promise.all([cagir<Satir[]>('cop_listesi', tk()), cagir<Satir[]>('foto_cop_listesi', tk())]);
  if (!k.ok) return k;
  const out: CopOge[] = (k.data || []).map(r => ({ tur: 'tesis', dbId: r.id, kod: r.kod, tip: r.tur, ilce: r.ilce, koy: r.koy || '', silindi: r.silindi, silen: r.silen, kalanGun: r.kalan_gun }));
  if (f.ok) for (const r of f.data || []) out.push({ tur: 'foto', dbId: r.id, kod: r.kod || '—', tip: r.tur || 'foto', ilce: r.ilce, koy: r.koy || '', silindi: r.silindi, silen: r.silen, kalanGun: r.kalan_gun });
  return { ok: true, data: out.sort((a, b) => String(b.silindi).localeCompare(String(a.silindi))) };
}
export const basvuruListesi = () => liste<Basvuru>('basvuru_listesi', r => ({ id: r.id, takip: r.takip, ad: r.ad, sifat: r.sifat || '', ilce: r.ilce || '', koy: r.koy || '', konu: r.konu || '', aciklama: r.aciklama || '', durum: r.durum || 'yeni', sonuc: r.sonuc || '', olusma: r.olusma, tel: r.tel || '', lat: r.lat ?? null, lon: r.lon ?? null, talepNo: r.talep_no || '' }));
/** Herkese açık bildirim formu (vatandaş, muhtar, tesisteki QR kod): takip kodu döner */
export interface BasvuruGirdi { ad: string; tel: string; sifat: string; ilce: string; koy: string; konu: string; aciklama: string; lat: number | null; lon: number | null; kvkk: boolean }
export const basvuruEkle = (b: BasvuruGirdi) => yaz<string>('basvuru_ekle', { p_ad: b.ad, p_tel: b.tel, p_sifat: b.sifat, p_ilce: b.ilce, p_koy: b.koy, p_konu: b.konu, p_aciklama: b.aciklama, p_lat: b.lat, p_lon: b.lon, p_kvkk: b.kvkk, p_bal: '' });
export const basvuruDurum = (takip: string) => cagir<{ takip: string; durum: string; konu: string; koy: string; olusma: string; guncelleme: string | null; sonuc: string | null }[]>('basvuru_durum', { p_takip: takip });
export const basvuruGuncelle = (id: number, durum: string, sonuc: string, talepNo: string) => yaz('basvuru_guncelle', { ...tk(), p_id: id, p_durum: durum, p_sonuc: sonuc, p_talep_no: talepNo });
/** Sunucu son ölçümleri liste olarak verir ([{kanal, deger, ...}]); ekranlar kanal → değer tablosu kullanır */
export const olcumCoz = (x: unknown): Record<string, number> => Object.fromEntries((Array.isArray(x) ? x as { kanal: string; deger: number }[] : []).map(o => [o.kanal, o.deger]));
export const telemetriCihazListesi = () => liste<TelemetriCihaz>('telemetri_cihaz_listesi', r => ({ id: r.id, kod: r.kod, ad: r.ad, tesisDbId: r.tesis_id, tesisKod: r.tesis_kod, ilce: r.ilce || '', koy: r.koy || '', tur: r.tur || '', aktif: r.aktif !== false, sonGorulme: r.son_gorulme, degerler: olcumCoz(r.degerler), acikAlarm: r.acik_alarm || 0 }));
/** Bir kanalın son `saat` saatlik geçmişi (sunucu en çok 30 gün ve 150 dilim verir) */
export const telemetriGecmis = (cihazId: number, kanal: string, saat: number) => liste<[number, number]>('telemetri_gecmis', r => [Date.parse(r.zaman), r.deger], { p_cihaz_id: cihazId, p_kanal: kanal, p_saat: saat });
export const telemetriAlarmListesi = (gun = 30) => liste<TelemetriAlarm>('telemetri_alarm_listesi', r => ({ id: r.id, cihazAd: r.cihaz_ad, tesisKod: r.tesis_kod, kanal: r.kanal, deger: r.deger, esik: r.esik, op: r.op, onem: r.onem, mesaj: r.mesaj || '', acildi: r.acildi, kapandi: r.kapandi }), { p_gun: gun });
export async function kurumVeri(): Promise<Sonuc<KurumVeri>> {
  const r = await cagir<Record<string, any>>('veri_hepsi', tk());
  if (!r.ok) return r;
  const v = r.data || {};
  const al = (k: string) => (v[k] && typeof v[k] === 'object' && 'veri' in v[k] ? v[k].veri : v[k]);
  return { ok: true, data: {
    ekip: al('ekip') || [], personel: al('personel') || [], talep: al('talep') || [],
    arac: al('arac') || { list: [], hareket: [] }, ambar: al('ambar') || { stok: {}, zimmet: {}, hareket: [] }, modul: al('modul') || {}, malzeme: al('malzeme') || undefined, siparis: al('siparis') || [], muhtar: al('muhtar') || []
  } };
}

// Muhtar hesabı kurum verisini okuyamaz; yalnız kendi taleplerini bu iki işlevle görür ve açar.
export const muhtarTalepleri = () => cagir<Talep[]>('muhtar_talepleri', tk());
export const muhtarTalepEkle = (g: { konu: string; aciklama: string; oncelik: string; tip: string }) =>
  yaz<Talep>('muhtar_talep_ekle', { ...tk(), p_konu: g.konu, p_aciklama: g.aciklama, p_oncelik: g.oncelik, p_tip: g.tip });

// ── yazanlar (hepsi yaz() kapısından geçer)
export function tesisKaydet(a: Tesis) {
  return yaz<number>('tesis_kaydet', {
    ...tk(), p_id: a.dbId, p_kod: a.kod, p_tur: a.tur, p_durum: a.durum, p_ilce: a.ilce, p_koy: a.koy || null,
    p_lat: a.lat, p_lon: a.lon, p_yapim_yili: a.yil ? parseInt(a.yil, 10) || null : null, p_barkod: a.barkod || null, p_direk_barkod: null,
    p_veri: { d: { ...(a.d || {}), _konumYaklasik: !!a.konumYaklasik, ...(a.kaynak && a.kaynak !== 'Program girişi' ? { _kaynak: a.kaynak } : {}) }, photos: a.foto || 0 }, p_surum: a.surum
  });
}
export function arizaKaydet(f: Ariza) {
  return yaz<number>('ariza_kaydet', {
    ...tk(), p_id: f.dbId, p_no: f.no, p_tesis_id: f.tesisDbId, p_tur: f.tur, p_oncelik: f.oncelik, p_durum: f.durum,
    p_ekip: f.ekip || null, p_aciklama: f.aciklama || null, p_malzeme: f.malzeme || [], p_maliyet: f.maliyet, p_grup: f.grup,
    p_koy: f.koy, p_ilce: f.ilce, p_lat: f.nokta?.lat ?? null, p_lon: f.nokta?.lon ?? null, p_konum_dogruluk: null
  });
}
/** Arıza ek bilgisi (bekleme nedeni, hedef süre…): eski programın ariza_ek_kaydet çağrısıyla birebir */
export interface ArizaEkGirdi { slaGun?: number | null; slaIptal?: boolean; slaNot?: string | null; beklemeBas?: string | null; beklemeDk?: number; beklemeNeden?: string | null; anaId?: number | null; planli?: string | null }
export const arizaEkKaydet = (arizaDbId: number, ek: ArizaEkGirdi) => yaz('ariza_ek_kaydet', {
  ...tk(), p_ariza_id: arizaDbId, p_sla_gun: ek.slaGun ?? null, p_sla_iptal: !!ek.slaIptal, p_sla_not: ek.slaNot || null,
  p_bekleme_bas: ek.beklemeBas || null, p_bekleme_dk: ek.beklemeDk || 0, p_bekleme_neden: ek.beklemeNeden || null, p_ana_id: ek.anaId || null, p_planli: ek.planli || null
});
export const notEkle = (tesisDbId: number, metin: string) => yaz('not_ekle', { ...tk(), p_tesis_id: tesisDbId, p_metin: metin });
// Ekip/personel gibi liste kayıtları: sunucudaki güncel listeyi okur, değişikliği onun üstüne uygular,
// sürümüyle yazar. Bu arada başkası yazdıysa (çakışma) yeniden okuyup değişikliği bir kez daha uygular;
// böylece iki kişinin eklediği kayıtlar birbirini silmez.
export type KurumAnahtar = 'ekip' | 'personel' | 'siparis' | 'arac' | 'talep' | 'malzeme' | 'modul' | 'muhtar';
export async function kurumListeDegistir<T>(anahtar: KurumAnahtar, f: (eski: T[]) => T[] | string): Promise<Sonuc<T[]>> {
  if (!yazmaAcik()) return { ok: false, salt: true, err: 'Önizleme salt okunur: değişiklik kaydedilmedi.' };
  for (let d = 0; d < 3; d++) {
    const h = await cagir<Record<string, { veri?: unknown; surum?: number } | unknown>>('veri_hepsi_surumlu', tk());
    if (!h.ok) return h;
    const x = (h.data || {})[anahtar] as { veri?: unknown; surum?: number } | unknown;
    const kutu = x && typeof x === 'object' && 'veri' in (x as object) ? (x as { veri?: unknown; surum?: number }) : { veri: x, surum: null };
    const nesne = anahtar === 'arac' || anahtar === 'modul';
    const eski = (nesne ? (kutu.veri && typeof kutu.veri === 'object' ? kutu.veri : anahtar === 'arac' ? { list: [], hareket: [] } : {}) : Array.isArray(kutu.veri) ? kutu.veri : []) as T[];
    const yeni = f(eski);
    if (typeof yeni === 'string') return { ok: false, err: yeni };
    const r = await yaz<{ ok?: boolean; cakisma?: boolean }>('veri_yaz_surumlu', { ...tk(), p_anahtar: anahtar, p_veri: yeni, p_surum: kutu.surum ?? null });
    if (!r.ok) return r;
    if (r.data?.ok) return { ok: true, data: yeni };
    if (!r.data?.cakisma) return { ok: false, err: 'Sunucu kaydı kabul etmedi.' };
  }
  return { ok: false, err: 'Bu liste şu an başkası tarafından da değiştiriliyor. Birazdan yeniden deneyin.' };
}
// Ambar hareketi: cihaz bakiye hesaplamaz, hareketi gönderir; sunucu satır kilidiyle uygular ve yetmeyeni reddeder.
export async function ambarHareket(islemler: unknown[]): Promise<Sonuc<unknown>> {
  const r = await yaz<{ ok?: boolean; red?: { malzeme: string; neden: string }[] }>('ambar_hareket', { ...tk(), p_islemler: islemler });
  if (!r.ok) return r;
  if (!r.data?.ok) return { ok: false, err: 'Sunucu ambar hareketini kabul etmedi.' };
  if (r.data.red?.length) return { ok: false, err: 'İşlenmeyen kalem: ' + r.data.red.map(x => `${x.malzeme} (${x.neden})`).join(', ') };
  return { ok: true, data: r.data };
}
// ── fotoğraf yükleme: telefon karesi yüklemeden önce küçültülür (uzun kenar 1600 px, JPEG %80 ≈ 200 KB)
export async function kucult(dosya: Blob, uzunKenar = 1600, kalite = 0.8): Promise<{ blob: Blob; w: number; h: number }> {
  const bmp = await createImageBitmap(dosya);
  const o = Math.min(1, uzunKenar / Math.max(bmp.width, bmp.height));
  const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * o); cv.height = Math.round(bmp.height * o);
  const cx = cv.getContext('2d')!; cx.imageSmoothingQuality = 'high'; cx.drawImage(bmp, 0, 0, cv.width, cv.height); bmp.close?.();
  const blob = await new Promise<Blob | null>(ok => cv.toBlob(ok, 'image/jpeg', kalite));
  if (!blob) throw new Error('Fotoğraf dönüştürülemedi.');
  return { blob, w: cv.width, h: cv.height };
}
export async function fotoYukle(dosya: Blob, tesisDbId: number | null, kod: string, aciklama: string, arizaDbId?: number | null): Promise<Sonuc<number>> {
  if (!yazmaAcik()) return { ok: false, salt: true, err: 'Önizleme salt okunur: fotoğraf yüklenmedi.' };
  if (navigator.onLine === false) return { ok: false, cevrimdisi: true, err: 'İnternet yok.' };
  let k; try { k = await kucult(dosya); } catch { return { ok: false, err: 'Fotoğraf okunamadı; başka bir kare deneyin.' }; }
  const anahtar = `${kod || 'tesis'}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  try {
    const { error } = await sb().storage.from(BUCKET).upload(anahtar, k.blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false });
    if (error) { const ag = /fetch|network|failed/i.test(error.message || ''); return { ok: false, cevrimdisi: ag, err: temizle(error.message) }; }
  } catch { return { ok: false, cevrimdisi: true, err: 'Yükleme kesildi.' }; }
  const r = await cagir<number>('foto_ekle', { ...tk(), p_tesis_id: tesisDbId, p_adres: anahtar, p_boyut: k.blob.size, p_aciklama: aciklama || null, p_ariza_id: arizaDbId || null });
  // Kayıt başarısızsa yüklenen dosya sunucuda silinmek üzere işaretlenip kaldırılır (eski programdaki gibi)
  if (!r.ok) { try { await cagir('foto_yukleme_iptal', { ...tk(), p_adres: anahtar }); await sb().storage.from(BUCKET).remove([anahtar]); } catch { /* yok */ } }
  return r;
}
// ── kullanıcı yönetimi (yalnız yönetici; sunucu da denetler)
export interface KullaniciFormu { dbId: number | null; ad: string; kullaniciAd: string; rol: Rol; unvan: string; tel: string; bolge: string; sifre: string }
export const kullaniciEkle = (k: KullaniciFormu) => yaz('kullanici_ekle', { ...tk(), p_ad: k.ad, p_kullanici_ad: k.kullaniciAd, p_rol: k.rol, p_sifre: k.sifre, p_unvan: k.unvan || null, p_tel: k.tel || null, p_bolge: k.bolge || null });
export const kullaniciGuncelle = (k: KullaniciFormu) => yaz('kullanici_guncelle', { ...tk(), p_id: k.dbId, p_ad: k.ad, p_kullanici_ad: k.kullaniciAd, p_rol: k.rol, p_unvan: k.unvan || null, p_tel: k.tel || null, p_bolge: k.bolge || null });
export const sifreSifirla = (id: number, sifre: string) => yaz('sifre_sifirla', { ...tk(), p_id: id, p_sifre: sifre });
export const hesapDurum = (id: number, aktif: boolean) => yaz('hesap_durum', { ...tk(), p_id: id, p_aktif: aktif });
// ── iş emri, hat, yetki, telemetri kuralı
export const isEmriKaydet = (g: IsEmri) => yaz<number>('is_emri_kaydet', { ...tk(), p_id: g.dbId || null, p_no: g.no, p_talep_id: g.talepId || null, p_ariza_id: g.arizaDbId || null, p_tesis_id: g.tesisDbId || null, p_tur: g.tur, p_alt_sistem: g.altSistem || null, p_oncelik: g.oncelik || 'Normal', p_aciklama: g.aciklama || null, p_ekip: g.ekip || null, p_araclar: g.araclar || [], p_durum: g.durum || null, p_planlanan_malzeme: [], p_surum: g.surum || null });
export const isEmriKapat = (dbId: number, saat: number | null, detay: string) => yaz('is_emri_kapat', { ...tk(), p_id: dbId, p_kullanilan_malzeme: [], p_toplam_saat: saat, p_gecmis_detay: detay || null });
export interface HatGirdi { tur: string; noktalar: [number, number][]; aciklama: string | null; grup: string | null }
export const hatKaydet = (tesisDbId: number, hatlar: HatGirdi[]) => yaz('hat_kaydet', { ...tk(), p_tesis_id: tesisDbId, p_hatlar: hatlar });
export const yetkiListesi = () => cagir<Satir[]>('yetki_listesi', tk());
export const yetkiKaydet = (id: number, sayfa: Record<string, string>, istisna: Record<string, boolean>) => yaz('yetki_kaydet', { ...tk(), p_id: id, p_sayfa_yetki: sayfa, p_yetki_istisna: istisna });
export interface TelemetriKural { id: number | null; cihazId: number; cihazAd?: string; kanal: string; op: string; esik: number; onem: string; aciklama: string; aktif: boolean }
export const telemetriKuralListesi = () => liste<TelemetriKural>('telemetri_kural_listesi', r => ({ id: r.id, cihazId: r.cihaz_id, cihazAd: r.cihaz_ad || '', kanal: r.kanal, op: r.op, esik: r.esik, onem: r.onem || 'uyari', aciklama: r.aciklama || '', aktif: r.aktif !== false }));
export const telemetriKuralKaydet = (k: TelemetriKural) => yaz('telemetri_kural_kaydet', { ...tk(), p_id: k.id || null, p_cihaz_id: k.cihazId, p_kanal: k.kanal, p_op: k.op, p_esik: k.esik, p_onem: k.onem || 'uyari', p_aciklama: k.aciklama || null, p_aktif: k.aktif !== false });
export const telemetriKuralSil = (id: number) => yaz('telemetri_kural_sil', { ...tk(), p_id: id });
export const denetimEkle = (ne: string, detay: string, kapsam: string) => yaz('denetim_ekle', { ...tk(), p_sinif: 'ayar', p_ne: ne, p_detay: detay || null, p_kapsam: kapsam || null, p_nereden: 'Yeni arayüz', p_cevrimdisi: false });
export const numaraAl = (tur: string) => yaz<string>('numara_al', { ...tk(), p_tur: tur });
export const tesisSil = (dbId: number) => yaz('tesis_sil', { ...tk(), p_id: dbId });
export const tesisGeriAl = (dbId: number) => yaz('tesis_geri_al', { ...tk(), p_id: dbId });
export const fotoGeriAl = (id: number) => yaz('foto_geri_al', { ...tk(), p_id: id });
