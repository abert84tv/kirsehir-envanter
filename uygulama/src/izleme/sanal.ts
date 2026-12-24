// SANAL DENEME TESİSİ — tarayıcıda çalışan canlı benzetim. Gerçek veriye, sunucuya ve veritabanına hiç dokunmaz.
// Bir DENEME köyünün tamamı: kuyu (pompa + sürücü + kuyu PLC) → terfi hattı → depo (seviye, RF + şamandıra, vanalar, klorlama, depo PLC) → köy.
// Ayarlar (depo ölçüleri, hat, pompa debisi, nüfus…) ÖRNEKTİR ve kullanıcı tarafından değiştirilebilir; katalog değeri değildir.
import { dolulukYuzde, hacim, hatHacmiM3 } from './hesap';
import type { DepoGeometri, Istasyon, Nokta, OlcumNoktasi, VanaRol } from './tipler';

export interface SanalAyar {
  koy: string; kuyuKod: string; depoKod: string;
  depoEn: number; depoBoy: number; depoYukseklik: number; oluSeviye: number; goz: number;
  hatUzunlukM: number; hatIcCapMm: number;
  pompaDebi: number; statikSeviye: number; /** m³/h başına düşüm (m) */ dusum: number;
  nufus: number; /** L/kişi/gün */ kisiBasi: number;
  pompaBaslatYuzde: number; rfDoluYuzde: number; yedekDurdurDk: number;
  klorHedef: number; klorTankL: number; /** L hipoklorit / m³ su (örnek) */ klorTuketim: number;
  tahliyeDebi: number; tahliyeEnCokDk: number;
  dogrulukKuyu: number | null; dogrulukDepo: number | null;
}
export const SANAL_VARSAYILAN: SanalAyar = {
  koy: 'DENEME Sanal Köy', kuyuKod: 'DENEME-KUY-01', depoKod: 'DENEME-DEP-01',
  depoEn: 7, depoBoy: 7, depoYukseklik: 3.5, oluSeviye: 0.3, goz: 2,
  hatUzunlukM: 1800, hatIcCapMm: 110,
  pompaDebi: 30, statikSeviye: 45, dusum: 0.6,
  nufus: 900, kisiBasi: 150,
  pompaBaslatYuzde: 55, rfDoluYuzde: 97, yedekDurdurDk: 30,
  klorHedef: 0.4, klorTankL: 200, klorTuketim: 0.01,
  tahliyeDebi: 40, tahliyeEnCokDk: 60,
  dogrulukKuyu: 0.005, dogrulukDepo: 0.005
};
export interface SanalOlaylar {
  enerjiKesik: boolean; surucuAriza: boolean; rfAriza: boolean; hatPatladi: boolean;
  terfiKacakYuzde: number; sebekeKacakM3h: number; tuketimCarpani: number;
  klorTankBos: boolean; haberlesmeYok: boolean; kapiAcik: boolean;
}
export const OLAY_YOK: SanalOlaylar = { enerjiKesik: false, surucuAriza: false, rfAriza: false, hatPatladi: false, terfiKacakYuzde: 0, sebekeKacakM3h: 0, tuketimCarpani: 1, klorTankBos: false, haberlesmeYok: false, kapiAcik: false };
export type VanaKonum = 'acik' | 'kapali' | 'arada';
export interface SanalDurum {
  t: number; h: number; pompa: boolean; kalkis: number | null; hatIci: number; bosalan: number; rfYok: number;
  kwh: number; hk: number; hg: number; hc: number; derin: number; aku: number; klorTank: number; klor: number; tahliyeDk: number;
  vana: Record<VanaRol, { konum: VanaKonum; hedef: 'acik' | 'kapali' }>;
  seriler: Record<string, Nokta[]>; gunluk: { t: number; metin: string; ton: 'bilgi' | 'uyari' | 'tehlike' }[];
  kayipM3: number; tasmaM3: number; seed: number;
}
const PROFIL_HAM = [0.35, 0.3, 0.28, 0.28, 0.3, 0.5, 0.9, 1.4, 1.5, 1.3, 1.1, 1.0, 1.1, 1.0, 0.95, 1.0, 1.1, 1.3, 1.5, 1.6, 1.4, 1.0, 0.7, 0.5];
const PORT = PROFIL_HAM.reduce((a, b) => a + b, 0) / 24;
export const ADIM_DK = 5;
const SAKLA_MS = 7 * 86_400_000;

export const sanalGeometri = (a: SanalAyar): DepoGeometri => ({ tip: 'dikdortgen', en: a.depoEn, boy: a.depoBoy, yukseklik: a.depoYukseklik, oluSeviye: a.oluSeviye, goz: a.goz });
export const sanalIstasyon = (a: SanalAyar): Istasyon => ({ id: -1, ad: `${a.koy} içme suyu`, ilce: 'Sanal', koy: a.koy, kuyuKod: a.kuyuKod, depoKod: a.depoKod, kuyuTesisDbId: null, depoTesisDbId: null,
  geometri: sanalGeometri(a), hatUzunlukM: a.hatUzunlukM, hatIcCapMm: a.hatIcCapMm, kacakK: 2, enKucukFarkM3h: 0.5, beklemeDk: 30, azalanYuzde: 40, kritikSaat: 6,
  doluSinyali: 'rf', devreyeAlmaBitis: null, beklenenDk: 15, nufus: a.nufus, faturalayan: null });
export function sanalNoktalar(a: SanalAyar): OlcumNoktasi[] {
  const n = (id: number, kanal: string, yer: 'kuyu' | 'depo', dogruluk: number | null): OlcumNoktasi => ({ id, istasyonId: -1, kanal, yer, cihazKod: `${yer === 'kuyu' ? a.kuyuKod : a.depoKod}-PLC`, markaModel: 'SANAL (benzetim)', seriNo: '', dogruluk, olcumAlt: null, olcumUst: null, kalibrasyon: null, sonrakiKalibrasyon: null, gecmis: [] });
  return [n(-1, 'debi_kuyu', 'kuyu', a.dogrulukKuyu), n(-2, 'debi_depo_giris', 'depo', a.dogrulukDepo), n(-3, 'debi_depo_cikis', 'depo', a.dogrulukDepo), n(-4, 'seviye_depo', 'depo', null), n(-5, 'seviye_kuyu', 'kuyu', null), n(-6, 'klor', 'depo', null)];
}
function rng(s: number) { return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; }

export function sanalBaslat(a: SanalAyar, baslangic: number, isinmaSaat = 72): SanalDurum {
  const d: SanalDurum = { t: baslangic - isinmaSaat * 3_600_000, h: a.depoYukseklik * 0.7, pompa: false, kalkis: null, hatIci: 0, bosalan: 0, rfYok: 0,
    kwh: 0, hk: 0, hg: 0, hc: 0, derin: a.statikSeviye, aku: 27.2, klorTank: a.klorTankL, klor: a.klorHedef, tahliyeDk: 0,
    vana: { giris: { konum: 'acik', hedef: 'acik' }, cikis: { konum: 'acik', hedef: 'acik' }, tahliye: { konum: 'kapali', hedef: 'kapali' } },
    seriler: {}, gunluk: [], kayipM3: 0, tasmaM3: 0, seed: 11 };
  const adim = Math.round((isinmaSaat * 60) / ADIM_DK);
  for (let i = 0; i < adim; i++) sanalAdim(d, a, OLAY_YOK, true);
  d.gunluk = [{ t: d.t, metin: 'Sanal tesis başladı (önceki 3 gün benzetimle dolduruldu).', ton: 'bilgi' }];
  return d;
}
/** Vana komutu: sahadaki PLC gibi bir adımda hareket eder ve konum şalterinden geri bildirir */
export function sanalVana(d: SanalDurum, rol: VanaRol, hedef: 'acik' | 'kapali') {
  if (d.vana[rol].konum === hedef) return;
  d.vana[rol] = { konum: 'arada', hedef };
  d.gunluk.unshift({ t: d.t, metin: `${ROL_AD[rol]}: ${hedef === 'acik' ? 'aç' : 'kapat'} komutu verildi.`, ton: 'bilgi' });
}
export const ROL_AD: Record<VanaRol, string> = { giris: 'Depo giriş vanası', cikis: 'Köy çıkış vanası', tahliye: 'Dip tahliye vanası' };

export function sanalAdim(d: SanalDurum, a: SanalAyar, o: SanalOlaylar, sessiz = false) {
  const r = rng(d.seed); d.seed = Math.floor(r() * 2147483647) + 1;
  const g = sanalGeometri(a), dt = ADIM_DK / 60, yaz = (m: string, ton: 'bilgi' | 'uyari' | 'tehlike' = 'bilgi') => { if (!sessiz) d.gunluk.unshift({ t: d.t, metin: m, ton }); };
  d.t += ADIM_DK * 60_000;
  // vanalar: bir adımda yerine oturur
  for (const k of Object.keys(d.vana) as VanaRol[]) if (d.vana[k].konum === 'arada') { d.vana[k].konum = d.vana[k].hedef; yaz(`${ROL_AD[k]} ${d.vana[k].hedef === 'acik' ? 'açıldı' : 'kapandı'} (konum şalteri).`); }
  const enerji = !o.enerjiKesik, ariza = o.surucuAriza, girisAcik = d.vana.giris.konum === 'acik';
  const dol = dolulukYuzde(g, d.h);
  const rfGercek = dol >= a.rfDoluYuzde ? 1 : 0, rf = o.rfAriza ? 0 : rfGercek;
  // kuyu PLC: depo %X altına inince kalkar; RF "dolu" deyince, enerji gidince, arızada ya da giriş vanası kapalıyken durur
  if (!d.pompa && dol < a.pompaBaslatYuzde && enerji && !ariza && girisAcik && !rf) { d.pompa = true; d.kalkis = d.t; yaz('Kuyu pompası kalktı (depo alt sınırın altında).'); }
  if (d.pompa) {
    const neden = rf ? 'RF "depo dolu" sinyali geldi' : !enerji ? 'şebeke elektriği kesildi' : ariza ? 'sürücü arızaya geçti' : !girisAcik ? 'depo giriş vanası kapalı' : null;
    if (neden) { d.pompa = false; d.rfYok = 0; yaz(`Kuyu pompası durdu: ${neden}.`, rf ? 'bilgi' : 'uyari'); }
  }
  // depo PLC yedeği: depo dolu ama RF gelmiyorsa 4G ile pompayı durdurur
  if (d.pompa && dol >= 99.5 && !rf) { d.rfYok += ADIM_DK; if (d.rfYok >= a.yedekDurdurDk) { d.pompa = false; d.rfYok = 0; yaz(`Depo dolu ama RF sinyali yok: depo PLC'si ${a.yedekDurdurDk} dk sonra pompayı 4G ile durdurdu.`, 'tehlike'); } } else if (!d.pompa) d.rfYok = 0;
  const qk = d.pompa ? a.pompaDebi * (0.98 + r() * 0.04) * (o.hatPatladi ? 1.25 : 1) : 0;
  const hatM3 = hatHacmiM3(a.hatUzunlukM, a.hatIcCapMm);
  const dolum = d.pompa && d.kalkis != null && (d.t - d.kalkis) / 60_000 < (hatM3 / a.pompaDebi) * 60;
  const kacak = o.hatPatladi ? 0.7 : Math.max(0, Math.min(1, o.terfiKacakYuzde / 100));
  let qg = d.pompa && !dolum ? qk * (1 - kacak) : 0;
  if (d.pompa && !dolum) d.kayipM3 += qk * kacak * dt;
  if (dolum) d.hatIci += qk * dt;
  if (d.pompa) d.bosalan = 0;
  if (!d.pompa && d.hatIci > 0) { if (!d.bosalan) d.bosalan = d.hatIci / 3; const b = Math.min(d.hatIci, d.bosalan); qg = b / dt; d.hatIci -= b; if (d.hatIci <= 0) d.bosalan = 0; }
  // köy tüketimi (saat profiliyle), şebeke kaçağı; çıkış vanası kapalıysa ya da depo ölü seviyedeyse köye su gitmez
  const saat = new Date(d.t).getHours();
  let qc = ((a.nufus * a.kisiBasi) / 1000 / 24) * (PROFIL_HAM[saat] / PORT) * o.tuketimCarpani * (0.9 + r() * 0.2) + o.sebekeKacakM3h;
  if (d.vana.cikis.konum !== 'acik') qc = 0;
  let qt = d.vana.tahliye.konum === 'acik' ? a.tahliyeDebi : 0;
  const vOlu = hacim(g, g.oluSeviye), v0 = hacim(g, d.h);
  if (v0 <= vOlu + 0.01) qc = 0; else qc = Math.min(qc, (v0 - vOlu) / dt);
  qt = Math.min(qt, v0 / dt);
  let v = v0 + (qg - qc - qt) * dt;
  const vMax = hacim(g, g.yukseklik);
  const tasma = v > vMax; if (tasma) { d.tasmaM3 += v - vMax; v = vMax; }
  d.h = Math.max(0, v / ((a.depoEn * a.depoBoy) * Math.max(1, a.goz)));
  // tahliye: süre dolunca ya da depo dibinde PLC kapatır
  if (d.vana.tahliye.konum === 'acik') { d.tahliyeDk += ADIM_DK; if (d.tahliyeDk >= a.tahliyeEnCokDk || d.h <= 0.05) { sanalVana(d, 'tahliye', 'kapali'); d.tahliyeDk = 0; yaz(d.h <= 0.05 ? 'Depo boşaldı: PLC tahliye vanasını kapattı.' : 'Tahliye süresi doldu: PLC tahliye vanasını kapattı.', 'uyari'); } } else d.tahliyeDk = 0;
  d.hk += qk * dt; d.hg += qg * dt; d.hc += qc * dt;
  d.derin += ((d.pompa ? a.statikSeviye + qk * a.dusum : a.statikSeviye) - d.derin) * 0.35 + (r() - 0.5) * 0.2;
  const guc = d.pompa ? 0.36 * qk * (0.97 + r() * 0.06) : 0; d.kwh += guc * dt;
  d.aku = enerji ? 27.2 : Math.max(23, d.aku - 0.03);
  // klorlama: debiye oranlı dozaj + ölçüme göre ince ayar; tank biterse klor depoda azalarak söner
  if (o.klorTankBos) d.klorTank = 0;
  if (qg > 0 && d.klorTank > 0) { d.klorTank = Math.max(0, d.klorTank - qg * dt * a.klorTuketim); d.klor += (a.klorHedef - d.klor) * 0.5 + (r() - 0.5) * 0.03; if (d.klorTank === 0) yaz('Klor tankı bitti: dozaj durdu.', 'tehlike'); }
  else d.klor *= qg > 0 ? 0.85 : 0.995;
  const basinc = d.pompa ? (o.hatPatladi ? 2.6 : 5.5) + r() * 0.4 : 0.3;
  if (o.haberlesmeYok) return; // tesis çalışır, ama programa veri gitmez
  const ek = (k: string, val: number) => { const s = (d.seriler[k] ||= []); s.push([d.t, +val.toFixed(3)]); while (s.length && s[0][0] < d.t - SAKLA_MS) s.shift(); };
  ek('pompa_calisiyor', d.pompa ? 1 : 0); ek('pompa_ariza', ariza ? 1 : 0); ek('sebeke_var', enerji ? 1 : 0); ek('motor_akim', guc * 1.6); ek('motor_guc', guc); ek('frekans', d.pompa ? 49 + r() : 0); ek('enerji_kwh', d.kwh);
  ek('debi_kuyu', qk * (0.997 + r() * 0.006)); ek('hacim_kuyu', d.hk); ek('seviye_kuyu', d.derin); ek('basinc_cikis', basinc);
  ek('debi_depo_giris', qg * (0.997 + r() * 0.006)); ek('hacim_depo_giris', d.hg); ek('debi_depo_cikis', qc); ek('hacim_depo_cikis', d.hc); ek('seviye_depo', d.h);
  ek('basinc_sebeke', d.vana.cikis.konum === 'acik' && d.h > g.oluSeviye ? 1.8 + d.h * 0.1 - qc * 0.01 : 0); ek('rf_dolu', rf); ek('tasma', tasma ? 1 : 0);
  ek('kapi', o.kapiAcik ? 1 : 0); ek('klor', Math.max(0, d.klor)); ek('ph', 7.3 + (r() - 0.5) * 0.2); ek('iletkenlik', 640 + r() * 15);
  ek('klor_tank_dusuk', d.klorTank < a.klorTankL * 0.1 ? 1 : 0); ek('ortam_sicaklik', 6 + 5 * Math.sin(((saat - 8) / 24) * 2 * Math.PI)); ek('aku_v', d.aku); ek('sinyal_dbm', -91 - r() * 4);
}
