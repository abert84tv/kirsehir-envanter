// Program sabitleri — eski programın src/sabitler dosyalarıyla aynı anlamda (veritabanı değerleri değişmez).
export type TesisTuru = 'kuyu' | 'depo' | 'ag' | 'ges' | 'baca' | 'vana' | 'memba';
export const TESIS_TURLERI: TesisTuru[] = ['kuyu', 'depo', 'memba', 'ag', 'ges', 'baca', 'vana'];
export const TUR: Record<TesisTuru, { ad: string; cogul: string; tam: string; on: string }> = {
  kuyu: { ad: 'Kuyu', cogul: 'Kuyular', tam: 'Su kuyusu', on: 'KUY' },
  depo: { ad: 'Depo', cogul: 'Depolar', tam: 'Su deposu', on: 'DEP' },
  ag: { ad: 'AG panosu', cogul: 'AG panoları', tam: 'AG şebeke / pano', on: 'AGP' },
  ges: { ad: 'GES', cogul: 'GES', tam: 'Güneş enerji santrali', on: 'GES' },
  baca: { ad: 'Baca', cogul: 'Bacalar', tam: 'Şebeke bacası', on: 'BAC' },
  vana: { ad: 'Vana', cogul: 'Vanalar', tam: 'Şebeke vanası', on: 'VAN' },
  memba: { ad: 'Cazibeli kaynak', cogul: 'Cazibeli kaynaklar', tam: 'Cazibeyle gelen su kaynağı', on: 'MEM' }
};

export type TesisDurum = 'aktif' | 'ariza' | 'pasif';
export const TESIS_DURUM: Record<TesisDurum, { ad: string; ton: Ton }> = {
  aktif: { ad: 'Aktif', ton: 'ok' }, ariza: { ad: 'Arızalı', ton: 'tehlike' }, pasif: { ad: 'Pasif', ton: 'notr' }
};

export type Ton = 'ok' | 'uyari' | 'tehlike' | 'bilgi' | 'vurgu' | 'notr';

export type ArizaDurum = 'acik' | 'atandi' | 'sahada' | 'bilgi' | 'bekleme' | 'yonlendirildi' | 'kontrol' | 'mudur_onayi' | 'yeniden' | 'cozuldu' | 'iptal';
export const ARIZA_DURUM: Record<ArizaDurum, { ad: string; ton: Ton; asama: IsAsama }> = {
  acik: { ad: 'Açık', ton: 'tehlike', asama: 'yeni' },
  yeniden: { ad: 'Yeniden açıldı', ton: 'tehlike', asama: 'yeni' },
  atandi: { ad: 'Atandı', ton: 'vurgu', asama: 'atandi' },
  sahada: { ad: 'Sahada', ton: 'uyari', asama: 'sahada' },
  bilgi: { ad: 'Bilgi bekliyor', ton: 'uyari', asama: 'sahada' },
  bekleme: { ad: 'Beklemede', ton: 'uyari', asama: 'sahada' },
  yonlendirildi: { ad: 'Yönlendirildi', ton: 'bilgi', asama: 'sahada' },
  kontrol: { ad: 'Ön onay bekliyor', ton: 'bilgi', asama: 'onay' },
  mudur_onayi: { ad: 'Müdür onayında', ton: 'bilgi', asama: 'onay' },
  cozuldu: { ad: 'Çözüldü', ton: 'ok', asama: 'bitti' },
  iptal: { ad: 'İptal', ton: 'notr', asama: 'bitti' }
};
export const KAPALI_DURUM: ArizaDurum[] = ['cozuldu', 'iptal'];
export type IsAsama = 'yeni' | 'atandi' | 'sahada' | 'onay' | 'bitti';
export const IS_ASAMA: { id: IsAsama; ad: string; ton: Ton }[] = [
  { id: 'yeni', ad: 'Yeni', ton: 'tehlike' },
  { id: 'atandi', ad: 'Atandı', ton: 'vurgu' },
  { id: 'sahada', ad: 'Sahada', ton: 'uyari' },
  { id: 'onay', ad: 'Onayda', ton: 'bilgi' },
  { id: 'bitti', ad: 'Bitti', ton: 'ok' }
];

export type Oncelik = 'Acil' | 'Yüksek' | 'Normal' | 'Düşük';
export const ONCELIK: Record<Oncelik, { ton: Ton; sira: number }> = {
  Acil: { ton: 'tehlike', sira: 0 }, 'Yüksek': { ton: 'uyari', sira: 1 }, Normal: { ton: 'notr', sira: 2 }, 'Düşük': { ton: 'notr', sira: 3 }
};

export const ARIZA_GRUP: Record<string, { ad: string; sebeke: boolean; tesis: TesisTuru | null; turler: string[] }> = {
  su: { ad: 'Su şebekesi / boru hattı', sebeke: true, tesis: null, turler: ['Boru patlağı', 'Boru kaçağı / sızıntı', 'Su yok / kesinti', 'Basınç düşüklüğü', 'Vana arızası', 'Vana kaçağı', 'Abone bağlantısı arızası', 'Sayaç arızası', 'Bulanık / kirli su', 'Çeşme / hidrant arızası', 'Donma', 'Diğer'] },
  kuyu: { ad: 'Kuyu ve pompa', sebeke: false, tesis: 'kuyu', turler: ['Pompa çalışmıyor', 'Debi düşüklüğü', 'Motor aşırı akım', 'Motor yandı', 'Kolon borusu kaçağı', 'Çekvalf arızası', 'Kuyu kumlanması', 'Seviye / şamandıra arızası', 'Kuyu başı kaçağı', 'RF haberleşme kesildi', 'Diğer'] },
  depo: { ad: 'Depo', sebeke: false, tesis: 'depo', turler: ['Depo kaçağı / çatlak', 'Taşma', 'Klorlama cihazı arızası', 'Klor yetersiz / fazla', 'Seviye sensörü arızası', 'Giriş / çıkış vanası arızası', 'Kapak / güvenlik', 'Temizlik gerekiyor', 'RF modülü arızası', 'Diğer'] },
  elektrik: { ad: 'Elektrik / pano', sebeke: false, tesis: 'ag', turler: ['Elektrik kesintisi', 'Sigorta attı', 'Kontaktör / röle arızası', 'Kablo arızası', 'Pano su aldı', 'Termik attı', 'Faz kaybı', 'Trafo arızası', 'Topraklama sorunu', 'Kompanzasyon arızası', 'Diğer'] },
  ges: { ad: 'GES', sebeke: false, tesis: 'ges', turler: ['İnverter arızası', 'Panel kırığı', 'Panel kirli', 'Üretim düşüklüğü', 'Bağlantı / şalt arızası', 'Kablo / konnektör arızası', 'Diğer'] },
  kanal: { ad: 'Kanalizasyon', sebeke: true, tesis: null, turler: ['Tıkanıklık', 'Taşma', 'Rögar kapağı kırık / yok', 'Koku', 'Hat çökmesi / göçük', 'Foseptik dolu', 'Diğer'] }
};
export const TESIS_GRUP: Record<TesisTuru, string> = { kuyu: 'kuyu', depo: 'depo', ag: 'elektrik', ges: 'ges', baca: 'su', vana: 'su', memba: 'su' };

// Alan tanımı: [anahtar, etiket, birim, tip]. DSİ ruhsat alanı 2026-12 kaldırıldı (kullanıcı kararı).
export type AlanTip = 'sayi' | 'metin' | 'tarih' | 'uzun' | 'evet';
export type AlanTanim = [string, string, string, AlanTip];
export const ALANLAR: Record<TesisTuru, [string, AlanTanim[]][]> = {
  kuyu: [
    ['Kuyu ve ölçüm', [['year', 'Yapım (sondaj) yılı', '', 'sayi'], ['derinlik', 'Kuyu derinliği', 'm', 'sayi'], ['pompaD', 'Pompa / montaj derinliği', 'm', 'sayi'], ['cap', 'Kuyu çapı', 'mm', 'sayi'], ['statik', 'Statik seviye', 'm', 'sayi'], ['dinamik', 'Dinamik seviye', 'm', 'sayi'], ['debi', 'Debi', 'L/s', 'sayi'], ['kolon', 'Kolon borusu', '', 'metin'], ['kolonCap', 'Kolon borusu çapı', 'mm', 'sayi'], ['rf', 'RF haberleşme', '', 'metin']]],
    ['Sondaj', [['sondajFirma', 'Sondaj firması', '', 'metin'], ['sondajTarih', 'Sondaj tarihi', '', 'tarih'], ['kot', 'Kuyu başı kotu', 'm', 'sayi'], ['kuyuLog', 'Kuyu logu', '', 'uzun'], ['filtre', 'Filtre aralıkları', '', 'metin'], ['cakil', 'Çakıl zarfı / şap', '', 'metin']]],
    ['Su kalitesi', [['suAnaliz', 'Su analizi sonucu', '', 'metin'], ['suAnalizTarih', 'Analiz tarihi', '', 'tarih'], ['klorDeger', 'Klor ölçümü', 'mg/L', 'metin']]],
    ['Pompa ve elektrik', [['pompaMarka', 'Pompa markası', '', 'metin'], ['pompaModel', 'Pompa modeli', '', 'metin'], ['kademe', 'Kademe', '', 'metin'], ['motor', 'Pompa gücü', 'kW', 'sayi'], ['motorSeri', 'Motor seri no', '', 'metin'], ['montajTarih', 'Montaj tarihi', '', 'tarih'], ['kablo', 'Motor kablosu', 'mm²', 'sayi'], ['kalkis', 'Kalkış tipi', '', 'metin'], ['termik', 'Termik ayar değeri', 'A', 'metin'], ['akim', 'Ölçülen akım', 'A', 'metin'], ['isletmeSaat', 'İşletme saati', 'saat', 'sayi'], ['sayac', 'Sayaç değeri', 'kWh', 'metin'], ['yedekPompa', 'Yedek pompa', '', 'metin'], ['pompaHesap', 'Pompa hesabı', '', 'metin']]],
    ['Bakım', [['bakim', 'Son bakım', '', 'tarih']]]
  ],
  depo: [
    ['Depo', [['year', 'Yapım yılı', '', 'sayi'], ['hacim', 'Hacim', 'm³', 'sayi'], ['kaynak', 'Besleyen kaynak sayısı', '', 'sayi'], ['malzeme', 'Malzeme', '', 'metin'], ['rfMod', 'RF modülü', '', 'evet']]],
    ['Klorlama ve seviye', [['klorCihaz', 'Klorlama cihazı', '', 'metin'], ['seviyeSensor', 'Seviye sensörü / telemetri', '', 'metin']]],
    ['Terfi hattı ve şebeke', [['terfiUzunluk', 'Terfi hattı uzunluğu', 'm', 'sayi'], ['terfiCap', 'Terfi hattı çapı', 'mm', 'sayi'], ['hizmetKoy', 'Hizmet ettiği yerleşim', '', 'metin'], ['nufus', 'Hizmet ettiği nüfus', '', 'sayi'], ['abone', 'Abone sayısı', '', 'sayi']]],
    ['Bakım ve güvenlik', [['temizlik', 'Son temizlik', '', 'tarih'], ['kapak', 'Kapak ve güvenlik', '', 'metin'], ['bakim', 'Son bakım', '', 'tarih']]]
  ],
  ag: [['AG panosu', [['year', 'Kurulum yılı', '', 'sayi'], ['pano', 'Pano tipi', '', 'metin'], ['trafoTipi', 'Trafo tipi', '', 'metin'], ['trafo', 'Besleyen trafo', 'kVA', 'sayi'], ['sigorta', 'Ana sigorta', 'A', 'sayi'], ['brans', 'Branş sigortası', 'A', 'sayi'], ['kalkis', 'Kalkış tipi', '', 'metin'], ['klor', 'Kompanzasyon', '', 'evet'], ['bakim', 'Son bakım', '', 'tarih']]]],
  ges: [['GES', [['year', 'Devreye alma yılı', '', 'sayi'], ['guc', 'Kurulu güç', 'kW', 'sayi'], ['panelAdet', 'Panel adedi', '', 'sayi'], ['inverter', 'İnverter', '', 'metin'], ['baglanti', 'Bağlantı tipi', '', 'metin'], ['bakim', 'Son bakım', '', 'tarih']]]],
  baca: [['Baca', [['ad', 'Çizimdeki adı', '', 'metin'], ['hat', 'Bağlı hat', '', 'metin'], ['parca', 'Boru parçası', '', 'metin'], ['cap', 'Boru çapı', 'mm', 'sayi'], ['zeminKot', 'Zemin kotu', 'm', 'sayi'], ['piyezoKot', 'Piyezometre kotu', 'm', 'sayi'], ['basinc', 'İşletme basıncı', 'm', 'sayi'], ['bakim', 'Son bakım', '', 'tarih']]]],
  vana: [['Vana', [['ad', 'Çizimdeki adı', '', 'metin'], ['vanaTip', 'Vana tipi', '', 'metin'], ['hat', 'Bağlı hat', '', 'metin'], ['parca', 'Boru parçası', '', 'metin'], ['cap', 'Boru çapı', 'mm', 'sayi'], ['zeminKot', 'Zemin kotu', 'm', 'sayi'], ['bakim', 'Son bakım', '', 'tarih']]]],
  memba: [
    ['Kaynak', [['year', 'Yapım (kaptaj) yılı', '', 'sayi'], ['debi', 'Debi', 'L/s', 'sayi'], ['kot', 'Kaynak kotu', 'm', 'sayi'], ['kaptaj', 'Kaptaj tipi', '', 'metin'], ['hat', 'Bağlı hat', '', 'metin']]],
    ['Su kalitesi ve bakım', [['suAnaliz', 'Su analizi sonucu', '', 'metin'], ['suAnalizTarih', 'Analiz tarihi', '', 'tarih'], ['bakim', 'Son bakım', '', 'tarih']]]
  ]
};
// Kartın üstünde her zaman görünen temel alanlar
export const TEMEL_ALAN: Record<TesisTuru, string[]> = {
  kuyu: ['derinlik', 'debi', 'motor', 'statik', 'dinamik', 'pompaD'],
  depo: ['hacim', 'malzeme', 'hizmetKoy', 'nufus'],
  ag: ['pano', 'trafo', 'sigorta', 'kalkis'],
  ges: ['guc', 'panelAdet', 'inverter', 'baglanti'],
  baca: ['hat', 'cap', 'zeminKot', 'basinc'],
  vana: ['vanaTip', 'hat', 'cap', 'zeminKot'],
  memba: ['debi', 'kot', 'kaptaj', 'hat']
};
export const BAKIM_PERIYOT_GUN: Record<TesisTuru, number> = { kuyu: 180, depo: 365, ag: 365, ges: 180, baca: 365, vana: 365, memba: 365 };

export const HAT_TURU: Record<string, { ad: string; renk: string }> = {
  terfi: { ad: 'Terfi hattı', renk: '#1366d6' }, isale: { ad: 'İsale hattı', renk: '#0d9488' }, sebeke: { ad: 'Şebeke', renk: '#0891b2' },
  ag: { ad: 'AG hattı', renk: '#d97706' }, og: { ad: 'OG hattı', renk: '#dc2626' }, dc: { ad: 'GES DC', renk: '#ca8a04' }
};

// ── Roller ve yetkiler (eski programla birebir; sunucu da aynı kuralı uygular)
export type Rol = 'yonetici' | 'mudur' | 'muhendis' | 'operator' | 'sef' | 'personel' | 'izleyici' | 'muhtar';
export const ROL_AD: Record<Rol, string> = {
  yonetici: 'Yönetici', mudur: 'Müdür', muhendis: 'Mühendis', operator: 'Operatör', sef: 'Saha Şefi', personel: 'Personel', izleyici: 'İzleyici', muhtar: 'Muhtar'
};
const TUM: Rol[] = ['yonetici', 'mudur', 'muhendis', 'operator', 'sef', 'izleyici'];
const ISLEM: Rol[] = TUM.filter(r => r !== 'izleyici');
export const YETKI: Record<string, { ad: string; roller: Rol[] }> = {
  gor: { ad: 'Envanteri ve haritayı görüntüleme', roller: TUM },
  foto: { ad: 'Fotoğraf, not ve sesli kayıt ekleme', roller: ISLEM },
  arizaAc: { ad: 'Arıza kaydı açma', roller: ISLEM },
  write: { ad: 'Kayıt bilgisi güncelleme', roller: ['yonetici', 'mudur', 'muhendis', 'operator', 'sef', 'personel'] },
  create: { ad: 'Yeni tesis kaydı açma', roller: ['yonetici', 'mudur', 'muhendis'] },
  tesisOner: { ad: 'Tesis ekleme/silme önerme', roller: [] },
  assign: { ad: 'Ekip atama ve iş emri açma', roller: ['operator'] },
  talepYonet: { ad: 'Talep ve başvuru yönetimi', roller: ['operator'] },
  onOnay: { ad: 'Ön onay', roller: ['operator'] },
  close: { ad: 'Son onay: kapatma, iptal, yeniden açma', roller: ['yonetici', 'mudur'] },
  rapor: { ad: 'Rapor ve veri dışa aktarma', roller: ['yonetici', 'mudur', 'muhendis'] },
  stokGiris: { ad: 'Stok: ambara mal alımı', roller: ['operator'] },
  stokZimmet: { ad: 'Stok: ekibe malzeme verme', roller: ['operator'] },
  stokSarf: { ad: 'Stok: sahada kullanılanı düşme', roller: ['yonetici', 'mudur', 'operator'] },
  stokDuzelt: { ad: 'Stok: hurda ve düzeltme', roller: ['yonetici', 'mudur'] },
  stokKatalog: { ad: 'Stok: malzeme tanımlama', roller: ['yonetici', 'mudur'] },
  stokSiparis: { ad: 'Stok: malzeme isteği açma', roller: ['operator'] },
  stokSiparisOnay: { ad: 'Stok: malzeme isteğini onaylama', roller: ['yonetici', 'mudur'] },
  sil: { ad: 'Kayıt silme / arşivleme', roller: ['yonetici', 'mudur'] },
  ekipYonet: { ad: 'Ekip ve personel tanımlama', roller: ['yonetici', 'mudur', 'muhendis'] },
  isEmri: { ad: 'İş emri açma ve düzenleme', roller: ['yonetici', 'mudur', 'muhendis', 'sef'] },
  isEmriKapat: { ad: 'İş emrini kapatma', roller: ['yonetici', 'mudur', 'sef'] },
  admin: { ad: 'Kullanıcı, rol ve cihaz yönetimi', roller: ['yonetici'] },
  // ── Su izleme (3. bölüm) ve abone hizmetleri
  vanaKomut: { ad: 'Su izleme: vana açma ve kapama komutu', roller: ['operator'] },
  klorAyar: { ad: 'Su izleme: klor hedefi ve su kalitesi sınırları', roller: ['yonetici', 'mudur', 'muhendis'] },
  izlemeTanim: { ad: 'Su izleme: tesis, depo, hat ve ölçüm noktası tanımları', roller: ['yonetici', 'mudur', 'muhendis'] },
  izlemeBildirim: { ad: 'Su izleme: uyarı bildirimlerini (SMS) ayarlama', roller: ['yonetici', 'mudur'] },
  aboneYonet: { ad: 'Abone: kayıt, sayaç ve okuma', roller: ['operator'] },
  faturaKes: { ad: 'Abone: tarife ve fatura dönemi oluşturma', roller: ['yonetici', 'mudur'] },
  tahsilat: { ad: 'Abone: ödeme işleme', roller: ['operator'] }
};
// Sunucu da rolle denetlediği için kişiye özel açılamayanlar
export const ISTISNA_DISI = ['sil', 'admin', 'gor', 'isEmri', 'isEmriKapat'];
export type SayfaYetki = 'tam' | 'gor' | 'yok';
// Rolün sayfa varsayılanı (kişiye özel seçim yoksa) — eski sayfa kimlikleriyle
/** Sayfa kendi yetki anahtarını alınca eskiden paylaştığı anahtardaki kişiye özel ayar geçerli kalır */
export const ESKI_SAYFA_ANAHTARI: Record<string, string> = { ekip: 'arac', telemetri: 'ozet', karahidir: 'harita', koy3b: 'harita' };
export const ROL_SAYFA: Partial<Record<Rol, Record<string, SayfaYetki>>> = {
  sef: { ambar: 'yok', talep: 'yok', arac: 'gor', ekip: 'gor', telemetri: 'yok', ayarlar: 'yok', aktarim: 'yok', yerlesim: 'yok', ozet: 'yok', izleme: 'gor', suKalite: 'gor', abone: 'yok' },
  muhendis: { ambar: 'yok', talep: 'yok', gunluk: 'yok', ariza: 'gor', arac: 'yok', ekip: 'yok', abone: 'gor' },
  operator: { aktarim: 'yok', yerlesim: 'yok' },
  muhtar: { harita: 'yok', karahidir: 'yok', koy3b: 'yok', ekip: 'yok', telemetri: 'yok', ariza: 'yok', envanter: 'yok', bakim: 'yok', ozet: 'yok', ambar: 'yok', arac: 'yok', ayarlar: 'yok', talep: 'yok', gunluk: 'yok', aktarim: 'yok', yerlesim: 'yok', kuyruk: 'yok', izleme: 'yok', suKalite: 'yok', abone: 'yok' },
  izleyici: { ambar: 'yok', talep: 'yok', gunluk: 'yok', bakim: 'yok', ariza: 'yok', arac: 'gor', ekip: 'gor', ozet: 'gor', telemetri: 'gor', ayarlar: 'yok', aktarim: 'yok', yerlesim: 'yok', kuyruk: 'yok', izleme: 'gor', suKalite: 'gor', abone: 'yok' }
};

// ── Ekip ve personel (eski programla aynı değerler)
export const ATANMADI = 'Atanmadı';
export const VARDIYALAR = ['Gündüz', 'Vardiyalı', 'Nöbet', 'İzinli'];
export const PERSONEL_DURUM: Record<string, string> = { aktif: 'Görevde', izin: 'İzinli', rapor: 'Raporlu', gorevli: 'Başka görevde', ayrildi: 'Ayrıldı' };
export const PERSONEL_YOK = ['izin', 'rapor', 'gorevli', 'ayrildi'];
export const MESLEKLER = ['Elektrik teknisyeni', 'Makine teknisyeni', 'Su tesisatçısı', 'Sondaj operatörü', 'Kaynakçı', 'İş makinesi operatörü', 'Şoför', 'Mühendis', 'Tekniker', 'Düz işçi'];

// ── Talep (eski programla aynı)
export const TALEP_KANAL: Record<string, string> = { telefon: 'Telefon (çağrı)', whatsapp: 'WhatsApp', telegram: 'Telegram', sms: 'SMS', muhtar: 'Muhtar paneli', web: 'Web formu', qr: 'Tesisteki QR kod', eposta: 'E-posta', dilekce: 'Dilekçe', sahsen: 'Şahsen', cimer: 'CİMER / BİMER' };
/** Talep tipi: kimin ne istediğini sınıflar (konu daha ayrıntılıdır) */
export const TALEP_TIP: Record<string, string> = { ariza: 'Arıza bildirimi', istek: 'Hizmet isteği', sikayet: 'Şikâyet', bilgi: 'Bilgi isteği', oneri: 'Öneri' };
/** Talep sahibine bilgi mesajının gidebileceği kanallar */
export const MESAJ_KANAL: Record<string, string> = { sms: 'SMS', whatsapp: 'WhatsApp', telegram: 'Telegram' };
export const TALEP_SIFAT: Record<string, string> = { muhtar: 'Muhtar', vatandas: 'Vatandaş', kurum: 'Kurum', personel: 'Personel' };
export const TALEP_KONU = ['Susuzluk / su gelmiyor', 'Su kesintisi', 'Su bulanık / kirli', 'Boru patlağı — kaçak', 'Depo taşması', 'Elektrik kesintisi', 'Yeni kuyu / depo isteği', 'Şebeke genişletme isteği', 'Sayaç / abonelik', 'Şikâyet', 'Bilgi isteği', 'Diğer'];
