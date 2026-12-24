// SAHA PROFİLİ (v1) — programın cihazdan bağımsız olmasının dayanağı.
// Her tesisteki PLC, markası ne olursa olsun ölçümleri bu standart kanal adlarıyla gönderir.
// Program cihazı değil ÖLÇÜM NOKTASINI tanır: cihaz (PLC, router, sensör) değişince yalnız eşleme değişir, geçmiş kopmaz.
export type Buyukluk = 'debi' | 'hacim' | 'seviye' | 'basinc' | 'elektrik' | 'kalite' | 'ortam' | 'durum' | 'saglik';
export interface ProfilKanal { kanal: string; ad: string; birim: string; buyukluk: Buyukluk; yer: 'kuyu' | 'depo' | 'ikisi'; aciklama: string; ikili?: boolean }

export const SAHA_PROFILI_SURUM = 'ks-saha-profili/1';
export const SAHA_PROFILI: ProfilKanal[] = [
  { kanal: 'pompa_calisiyor', ad: 'Pompa çalışıyor', birim: '', buyukluk: 'durum', yer: 'kuyu', ikili: true, aciklama: 'Sürücünün "çalışıyor" rölesi: 1 çalışıyor, 0 duruyor' },
  { kanal: 'pompa_ariza', ad: 'Sürücü arızası', birim: '', buyukluk: 'durum', yer: 'kuyu', ikili: true, aciklama: 'Sürücünün "arıza" rölesi: 1 arızada' },
  { kanal: 'surucu_ariza_kodu', ad: 'Sürücü arıza kodu', birim: '', buyukluk: 'durum', yer: 'kuyu', aciklama: 'Sürücünün Modbus arıza kodu (anlamı sürücü kataloğunda)' },
  { kanal: 'motor_akim', ad: 'Motor akımı', birim: 'A', buyukluk: 'elektrik', yer: 'kuyu', aciklama: 'Sürücüden Modbus ile' },
  { kanal: 'motor_guc', ad: 'Motor gücü', birim: 'kW', buyukluk: 'elektrik', yer: 'kuyu', aciklama: 'Sürücüden Modbus ile' },
  { kanal: 'frekans', ad: 'Çıkış frekansı', birim: 'Hz', buyukluk: 'elektrik', yer: 'kuyu', aciklama: 'Sürücüden Modbus ile' },
  { kanal: 'enerji_kwh', ad: 'Enerji sayacı', birim: 'kWh', buyukluk: 'elektrik', yer: 'ikisi', aciklama: 'Enerji analizörünün toplam sayacı (artan değer)' },
  { kanal: 'sebeke_var', ad: 'Şebeke var', birim: '', buyukluk: 'durum', yer: 'ikisi', ikili: true, aciklama: 'Faz koruma rölesi: 1 şebeke var' },
  { kanal: 'debi_kuyu', ad: 'Kuyu çıkış debisi', birim: 'm³/h', buyukluk: 'debi', yer: 'kuyu', aciklama: 'Kuyu çıkış debimetresi' },
  { kanal: 'hacim_kuyu', ad: 'Kuyu çıkış toplam hacim', birim: 'm³', buyukluk: 'hacim', yer: 'kuyu', aciklama: 'Debimetrenin toplayıcısı (artan değer); su dengesi bundan hesaplanır' },
  { kanal: 'seviye_kuyu', ad: 'Kuyu su seviyesi (derinlik)', birim: 'm', buyukluk: 'seviye', yer: 'kuyu', aciklama: 'Yer yüzünden su yüzüne derinlik; büyüdükçe su iniyor demektir' },
  { kanal: 'basinc_cikis', ad: 'Pompa çıkış basıncı', birim: 'bar', buyukluk: 'basinc', yer: 'kuyu', aciklama: 'Çıkış kolektörü' },
  { kanal: 'debi_depo_giris', ad: 'Depo giriş debisi', birim: 'm³/h', buyukluk: 'debi', yer: 'depo', aciklama: 'Terfi hattı sonu' },
  { kanal: 'hacim_depo_giris', ad: 'Depo giriş toplam hacim', birim: 'm³', buyukluk: 'hacim', yer: 'depo', aciklama: 'Toplayıcı (artan değer)' },
  { kanal: 'debi_depo_cikis', ad: 'Depo çıkış debisi', birim: 'm³/h', buyukluk: 'debi', yer: 'depo', aciklama: 'Köye giden su' },
  { kanal: 'hacim_depo_cikis', ad: 'Depo çıkış toplam hacim', birim: 'm³', buyukluk: 'hacim', yer: 'depo', aciklama: 'Toplayıcı (artan değer); Faz 3 su dengesinde sisteme giren su' },
  { kanal: 'seviye_depo', ad: 'Depo su yüksekliği', birim: 'm', buyukluk: 'seviye', yer: 'depo', aciklama: 'Depo dibinden su yüzüne; hacim programda geometriden hesaplanır' },
  { kanal: 'basinc_sebeke', ad: 'Şebeke basıncı', birim: 'bar', buyukluk: 'basinc', yer: 'depo', aciklama: 'Depo çıkışı' },
  { kanal: 'rf_dolu', ad: 'RF "depo dolu" sinyali', birim: '', buyukluk: 'durum', yer: 'ikisi', ikili: true, aciklama: 'Mevcut RF + şamandıra düzeninin kontağı: 1 depo dolu' },
  { kanal: 'tasma', ad: 'Taşma', birim: '', buyukluk: 'durum', yer: 'depo', ikili: true, aciklama: 'Taşma borusu anahtarı: 1 taşıyor' },
  { kanal: 'kapi', ad: 'Kapı / kapak açık', birim: '', buyukluk: 'durum', yer: 'ikisi', ikili: true, aciklama: 'Manyetik kontak: 1 açık' },
  { kanal: 'su_basmasi', ad: 'Su basması', birim: '', buyukluk: 'durum', yer: 'ikisi', ikili: true, aciklama: 'Taban su sensörü: 1 su var' },
  { kanal: 'klor', ad: 'Serbest klor', birim: 'mg/L', buyukluk: 'kalite', yer: 'depo', aciklama: 'Depo çıkışı akış hücresi' },
  { kanal: 'ph', ad: 'pH', birim: '', buyukluk: 'kalite', yer: 'depo', aciklama: 'Klor akış hücresi' },
  { kanal: 'iletkenlik', ad: 'İletkenlik', birim: 'µS/cm', buyukluk: 'kalite', yer: 'ikisi', aciklama: '20 °C\'ye kompanze' },
  { kanal: 'bulaniklik', ad: 'Bulanıklık', birim: 'NTU', buyukluk: 'kalite', yer: 'depo', aciklama: 'Nefelometrik (seçmeli)' },
  { kanal: 'klor_tank_dusuk', ad: 'Klor tankı bitiyor', birim: '', buyukluk: 'durum', yer: 'depo', ikili: true, aciklama: 'Tank alt seviye anahtarı' },
  { kanal: 'ortam_sicaklik', ad: 'Ortam sıcaklığı', birim: '°C', buyukluk: 'ortam', yer: 'ikisi', aciklama: 'Pano / vana odası' },
  { kanal: 'nem', ad: 'Bağıl nem', birim: '%', buyukluk: 'ortam', yer: 'ikisi', aciklama: 'Pano içi' },
  { kanal: 'aku_v', ad: 'Akü gerilimi', birim: 'V', buyukluk: 'saglik', yer: 'ikisi', aciklama: '24 V DC UPS aküsü' },
  { kanal: 'sinyal_dbm', ad: '4G sinyal gücü', birim: 'dBm', buyukluk: 'saglik', yer: 'ikisi', aciklama: 'Router RSRP' }
];
export const PROFIL = Object.fromEntries(SAHA_PROFILI.map(k => [k.kanal, k])) as Record<string, ProfilKanal>;
export const kanalAdi = (k: string) => PROFIL[k]?.ad || k;
export const kanalBirim = (k: string) => PROFIL[k]?.birim || '';

/** Cihazın gönderdiği kanal adını standart kanala çevirir. Eşleme yoksa ve ad profilde varsa olduğu gibi kabul edilir. */
export function kanalEsle(gelen: string, esleme: Record<string, string> = {}): string | null {
  const k = esleme[gelen] ?? gelen;
  return PROFIL[k] ? k : null;
}
