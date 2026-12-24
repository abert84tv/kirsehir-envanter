// 3. bölüm (kuyu-depo uzaktan izleme) veri tipleri. Veritabanı karşılıkları: sunucu-hazirlik/2026-12-24-izleme-3-bolum.sql
export type Nokta = [number, number]; // [zaman ms, değer]
export interface DepoGeometri {
  tip: 'dikdortgen' | 'silindir' | 'tablo';
  /** m */ en?: number; boy?: number; cap?: number;
  /** m — taşma seviyesindeki su yüksekliği */ yukseklik: number;
  /** m — çıkış borusunun altında kalan (köye verilemeyen) su yüksekliği */ oluSeviye: number;
  /** tip 'tablo' için: [su yüksekliği m, hacim m³], artan sırada */ tablo?: Nokta[];
  goz: number;
}
/** Bir ölçüm noktası: "Eşrefli kuyusu çıkış debisi". Cihaz değişse de nokta ve geçmişi kalır. */
export interface OlcumNoktasi {
  id: number; istasyonId: number; kanal: string; yer: 'kuyu' | 'depo';
  cihazKod: string; markaModel: string; seriNo: string;
  /** Katalogdaki doğruluk, okunan değerin oranı (%0,5 → 0.005). Bilinmiyorsa null: kaçak eşiği hesaplanmaz. */
  dogruluk: number | null;
  olcumAlt: number | null; olcumUst: number | null;
  kalibrasyon: string | null; sonrakiKalibrasyon: string | null;
  /** Cihazın gönderdiği kanal adı farklıysa */ gelenKanal?: string;
  gecmis: { tarih: string; eski: string; yeni: string; kim: string; not: string }[];
}
export type VanaRol = 'giris' | 'cikis' | 'tahliye';
export interface Vana { id: number; istasyonId: number; rol: VanaRol; ad: string; konum: 'acik' | 'kapali' | 'arada' | 'bilinmiyor'; uzaktan: boolean; enCokAcikDk?: number }
export type KomutDurum = 'bekliyor' | 'gonderildi' | 'uygulandi' | 'reddedildi' | 'zaman_asimi';
export interface UzakKomut { id: number; vanaId: number; istasyonId: number; komut: 'ac' | 'kapat'; gerekce: string; isteyen: string; istendi: string; durum: KomutDurum; sonuc: string; gecerlilikSn: number }
export interface Istasyon {
  id: number; ad: string; ilce: string; koy: string;
  kuyuKod: string; depoKod: string; kuyuTesisDbId: number | null; depoTesisDbId: number | null;
  geometri: DepoGeometri;
  /** Terfi hattı: envanterdeki hattan; hat hacmi dolum süresi için */ hatUzunlukM: number | null; hatIcCapMm: number | null;
  /** Kaçak kuralı ayarları */ kacakK: number; enKucukFarkM3h: number; beklemeDk: number;
  /** Uyarı ayarları */ azalanYuzde: number; kritikSaat: number;
  /** 'rf' mevcut RF+şamandıra, '4g' iki PLC arası, 'yok' */ doluSinyali: 'rf' | '4g' | 'yok';
  /** Kurulumdan sonraki ilk 30 gün: uyarılar yalnız mühendise */ devreyeAlmaBitis: string | null;
  beklenenDk: number; nufus: number | null; faturalayan: 'muhtarlik' | 'kaymakamlik' | 'khgb' | 'ioi' | null;
}
export interface IzlemeVeri { istasyonlar: Istasyon[]; seriler: Record<number, Record<string, Nokta[]>>; noktalar: OlcumNoktasi[]; vanalar: Vana[]; komutlar: UzakKomut[]; ornek: boolean }
