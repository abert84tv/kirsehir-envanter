// ÖRNEK İZLEME VERİSİ — yalnız "örnek veriyle dene" kipinde, bu tarayıcıda üretilir; sunucuya hiç gitmez.
// Gerçek bir tesisin ölçümü değildir: ekranları ve uyarı kurallarını denemek için 7 günlük benzetimdir.
// Bazı köylere bilerek sorun konur (kaçak, pompa arızası, şebeke kaçağı, RF arızası, veri kesintisi, düşük klor, enerji kesintisi).
import type { Tesis } from '@/lib/tipler';
import { dolulukYuzde, hacim, kullanilabilirToplam } from './hesap';
import type { DepoGeometri, Istasyon, IzlemeVeri, Nokta, OlcumNoktasi, Vana } from './tipler';

function rng(seed: number) { let s = seed; return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; }
const ADIM_DK = 10, GUN = 7;
// Saatlik tüketim katsayısı (gece düşük, sabah ve akşam yüksek); ortalaması 1'e ölçeklenir
const PROFIL_HAM = [0.35, 0.3, 0.28, 0.28, 0.3, 0.5, 0.9, 1.4, 1.5, 1.3, 1.1, 1.0, 1.1, 1.0, 0.95, 1.0, 1.1, 1.3, 1.5, 1.6, 1.4, 1.0, 0.7, 0.5];
const PORT = PROFIL_HAM.reduce((a, b) => a + b, 0) / 24;
export const SENARYO: Record<number, string> = {
  1: 'Terfi hattında kaçak (son 2 gün)', 2: 'Pompa sürücüsü arızada (son 10 saat)', 3: 'Şebekede yeni kaçak (son 3 gece)',
  4: 'RF "depo dolu" sinyali gelmiyor (son gün)', 5: 'Tesisten veri gelmiyor (son 7 saat)', 6: 'Klor düşük (son 12 saat)', 7: 'Enerji kesintisi (son 3 saat)',
  9: 'İletkenlik sınırın üstünde (son gün)', 10: 'pH sınır dışında (son 6 saat)'
};

export function izlemeDenemeUret(tesisler: Tesis[], simdiGercek = Date.now()): IzlemeVeri {
  const r = rng(77);
  const simdi = Math.floor(simdiGercek / (ADIM_DK * 60_000)) * ADIM_DK * 60_000;
  const bas = simdi - GUN * 86_400_000;
  const depolar = tesisler.filter(t => t.tur === 'depo' && t.koy).slice(0, 12);
  const kuyular = tesisler.filter(t => t.tur === 'kuyu');
  const istasyonlar: Istasyon[] = [], seriler: IzlemeVeri['seriler'] = {}, noktalar: OlcumNoktasi[] = [], vanalar: Vana[] = [];
  depolar.forEach((d, i) => {
    const id = i + 1;
    const kuyu = kuyular.find(k => k.koy === d.koy) || kuyular.find(k => k.ilce === d.ilce) || kuyular[i];
    const hacimM3 = Math.max(100, Number(d.d.hacim) || 150); const yuk = 3.5, goz = 2; const kenar = Math.sqrt(hacimM3 / (yuk * goz));
    const g: DepoGeometri = { tip: 'dikdortgen', en: +kenar.toFixed(2), boy: +kenar.toFixed(2), yukseklik: yuk, oluSeviye: 0.3, goz };
    const qP = 18 + Math.round(r() * 24);                // pompa debisi m³/h (örnek)
    const qOrt = qP * (0.32 + r() * 0.12) * (i === 2 ? 1.8 : 1);
    const hat = 800 + Math.round(r() * 1700);
    istasyonlar.push({ id, ad: `${d.koy} içme suyu`, ilce: d.ilce, koy: d.koy, kuyuKod: kuyu?.kod || '', depoKod: d.kod, kuyuTesisDbId: kuyu?.dbId ?? null, depoTesisDbId: d.dbId,
      geometri: g, hatUzunlukM: hat, hatIcCapMm: 110, kacakK: 2, enKucukFarkM3h: 0.5, beklemeDk: 30, azalanYuzde: 40, kritikSaat: 6, doluSinyali: i % 5 === 3 ? '4g' : 'rf',
      devreyeAlmaBitis: i === 9 ? new Date(simdi + 12 * 86_400_000).toISOString() : null, beklenenDk: 15, nufus: Number(d.d.nufus) || null, faturalayan: 'muhtarlik' });
    const s: Record<string, Nokta[]> = {};
    const ek = (k: string, t: number, v: number) => (s[k] ||= []).push([t, +v.toFixed(3)]);
    let h = yuk * (0.5 + r() * 0.4), pompa = false, kalkis = 0, kwh = 10000 + r() * 50000, hk = 1e5 * r(), hg = hk * 0.97, hc = hg * 0.95, derin = 40 + r() * 40, aku = 27.2;
    const statik = derin; const dolumDk = (Math.PI * 0.055 ** 2 * hat) / qP * 60;
    let rfAc = 0, hatIci = 0, bosalan = 0, oncekiPompa = false;
    for (let t = bas; t <= simdi; t += ADIM_DK * 60_000) {
      const kalanSaat = (simdi - t) / 3_600_000;
      if (i === 5 && kalanSaat < 7) continue;                         // veri gelmiyor
      const saat = new Date(t).getHours();
      const enerji = !(i === 7 && kalanSaat < 3);
      const ariza = i === 2 && kalanSaat < 10;
      const dol = dolulukYuzde(g, h);
      let rf = dol >= 97 ? 1 : 0; if (i === 4 && kalanSaat < 24) rf = 0;
      if (rf) rfAc = 0; else if (dol >= 99.9 && pompa) rfAc += ADIM_DK;
      // pompa: depo %55 altına inince kalkar, RF "dolu" deyince durur; RF yoksa depo PLC'si 4G ile 30 dk sonra durdurur
      if (!pompa && dol < 55 && enerji && !ariza) { pompa = true; kalkis = t; }
      if (pompa && (rf || rfAc >= 30 || !enerji || ariza)) { pompa = false; rfAc = 0; }
      const dt = ADIM_DK / 60;
      const qk = pompa ? qP * (0.98 + r() * 0.04) : 0;
      const dolumda = pompa && (t - kalkis) / 60_000 < dolumDk;
      const kacak = i === 1 && kalanSaat < 48 ? 0.15 : 0;
      // Pompa kalkınca hat dolar (depoya su gelmez); durunca hattaki su depoya boşalır: su kaybolmaz
      let qg = pompa && !dolumda ? qk * (1 - kacak) * (0.995 + r() * 0.01) : 0;
      if (dolumda) hatIci += qk * dt;
      if (!pompa && oncekiPompa) { bosalan = hatIci / 3; }
      if (!pompa && hatIci > 0) { const b = Math.min(hatIci, bosalan); qg = b / dt; hatIci -= b; }
      oncekiPompa = pompa;
      let qc = qOrt * (PROFIL_HAM[saat] / PORT) * (0.9 + r() * 0.2);
      if (i === 3 && kalanSaat < 72) qc += 2.5;
      const v = Math.max(0, hacim(g, h) + (qg - qc) * dt);
      const vKul = hacim(g, g.oluSeviye); if (v <= vKul) qc = Math.max(0, qc - (vKul - v) / dt);
      h = Math.min(yuk, Math.max(g.oluSeviye * 0.98, v / ((g.en || 1) * (g.boy || 1) * goz)));
      hk += qk * dt; hg += qg * dt; hc += qc * dt;
      derin += ((pompa ? statik + qP * 0.6 : statik) - derin) * 0.35 + (r() - 0.5) * 0.2;
      const guc = pompa ? 0.06 * qP * (0.97 + r() * 0.06) * 6 : 0; kwh += guc * dt;
      aku = enerji ? 27.2 : Math.max(23, aku - 0.05);
      ek('pompa_calisiyor', t, pompa ? 1 : 0); ek('pompa_ariza', t, ariza ? 1 : 0); ek('sebeke_var', t, enerji ? 1 : 0);
      ek('motor_akim', t, pompa ? guc * 1.6 : 0); ek('motor_guc', t, guc); ek('frekans', t, pompa ? 48 + r() * 2 : 0); ek('enerji_kwh', t, kwh);
      ek('debi_kuyu', t, qk); ek('hacim_kuyu', t, hk); ek('seviye_kuyu', t, derin); ek('basinc_cikis', t, pompa ? 5.5 + r() * 0.4 : 0.3);
      ek('debi_depo_giris', t, qg); ek('hacim_depo_giris', t, hg); ek('debi_depo_cikis', t, qc); ek('hacim_depo_cikis', t, hc);
      ek('seviye_depo', t, h); ek('basinc_sebeke', t, 2 + h * 0.1 - qc * 0.01); ek('rf_dolu', t, rf); ek('tasma', t, h >= yuk && pompa ? 1 : 0);
      ek('kapi', t, (i === 8 && kalanSaat > 30 && kalanSaat < 30.4) ? 1 : 0);
      ek('klor', t, i === 6 && kalanSaat < 12 ? 0.08 + r() * 0.04 : 0.3 + r() * 0.12); ek('ph', t, i === 10 && kalanSaat < 6 ? 9.7 + r() * 0.2 : 7.2 + r() * 0.3); ek('iletkenlik', t, i === 9 && kalanSaat < 24 ? 2650 + r() * 80 : 600 + i * 30 + r() * 20); ek('bulaniklik', t, 0.3 + r() * 0.3);
      ek('ortam_sicaklik', t, 4 + 6 * Math.sin(((saat - 8) / 24) * 2 * Math.PI) + r()); ek('aku_v', t, aku); ek('sinyal_dbm', t, -88 - i * 1.5 - r() * 4);
    }
    seriler[id] = s;
    // ölçüm noktaları: doğruluk ÖRNEKTİR (gerçek değer seçilen debimetrenin kataloğundan girilir)
    const nokta = (kanal: string, yer: 'kuyu' | 'depo', dogruluk: number | null, alt: number | null, ust: number | null) =>
      noktalar.push({ id: noktalar.length + 1, istasyonId: id, kanal, yer, cihazKod: `${yer === 'kuyu' ? kuyu?.kod : d.kod}-PLC`, markaModel: 'ÖRNEK (katalog girilmedi)', seriNo: '', dogruluk, olcumAlt: alt, olcumUst: ust, kalibrasyon: null, sonrakiKalibrasyon: null, gecmis: [] });
    nokta('debi_kuyu', 'kuyu', 0.005, 0, 80); nokta('seviye_kuyu', 'kuyu', null, 0, 150); nokta('basinc_cikis', 'kuyu', null, 0, 16);
    nokta('debi_depo_giris', 'depo', 0.005, 0, 80); nokta('debi_depo_cikis', 'depo', 0.005, 0, 80); nokta('seviye_depo', 'depo', null, 0, yuk);
    nokta('klor', 'depo', null, 0, 2); nokta('ph', 'depo', null, 0, 14); nokta('iletkenlik', 'depo', null, 0, 5000); nokta('bulaniklik', 'depo', null, 0, 100);
    const vana = (rol: Vana['rol'], ad: string, konum: Vana['konum']) => vanalar.push({ id: vanalar.length + 1, istasyonId: id, rol, ad, konum, uzaktan: i % 3 !== 2, enCokAcikDk: rol === 'tahliye' ? 60 : undefined });
    vana('giris', 'Depo giriş vanası', 'acik'); vana('cikis', 'Köy çıkış vanası', 'acik'); vana('tahliye', 'Dip tahliye vanası', 'kapali');
  });
  void kullanilabilirToplam;
  return { istasyonlar, seriler, noktalar, vanalar, komutlar: [], ornek: true };
}
