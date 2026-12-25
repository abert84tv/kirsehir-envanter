// Bilgi mimarisi — menünün tek kaynağı. Her sayfanın bir grubu, simgesi ve sayfa-yetkisi kimliği vardır
// (yetki kimlikleri eski programın sayfa kimlikleriyle aynıdır; kullanıcı kayıtlarındaki yetkiler değişmez).
import type { Rol } from '@/lib/sabitler';
import { Boxes, Megaphone, LayoutDashboard, Map, Database, ClipboardList, CalendarClock, Package, Truck, Users, Activity, Waves, BarChart3, Settings, FlaskConical, Receipt, type LucideIcon, Droplets } from 'lucide-react';

export interface Sayfa { yol: string; ad: string; kisa?: string; ikon: LucideIcon; grup: string; yetki: string; modul?: string; aciklama: string; /** yalnız bu rollerde görünür */ rol?: Rol[] }
export const SAYFALAR: Sayfa[] = [
  { yol: '/taleplerim', ad: 'Taleplerim', ikon: Megaphone, grup: 'Muhtarlık', yetki: 'muhtarPanel', rol: ['muhtar'], aciklama: 'Köyünüz için talep açın, durumunu izleyin' },
  { yol: '/', ad: 'Genel bakış', kisa: 'Özet', ikon: LayoutDashboard, grup: 'Çalışma', yetki: 'harita', aciklama: 'Bugün dikkat isteyen işler ve göstergeler' },
  { yol: '/harita', ad: 'Harita', ikon: Map, grup: 'Çalışma', yetki: 'harita', aciklama: 'Bütün tesisler, arızalar ve hatlar haritada' },
  { yol: '/isler', ad: 'İşler', ikon: ClipboardList, grup: 'Çalışma', yetki: 'ariza', modul: 'ariza', aciklama: 'İş panosu, arızalar, iş emirleri ve talepler' },
  { yol: '/karahidir', ad: 'Karahıdır sahası', kisa: 'Karahıdır', ikon: Droplets, grup: 'Su hizmeti', yetki: 'karahidir', modul: 'karahidir', aciklama: 'Toplama deposu ve pompa, üç depo: 3B benzetim, grafik ve rapor' },
  { yol: '/koy-3b', ad: '3B harita', kisa: '3B harita', ikon: Boxes, grup: 'Su hizmeti', yetki: 'koy3b', modul: 'koy3b', aciklama: 'Haritada bağlı bir tesise dokunun; o su ağının 3B maketi, pompası ve benzetimi açılır' },
  { yol: '/izleme', ad: 'Su izleme', ikon: Waves, grup: 'Su hizmeti', yetki: 'izleme', modul: 'izleme', aciklama: 'Köylerde depo durumu, kalan su, kaçak ve vanalar' },
  { yol: '/su-kalitesi', ad: 'Su kalitesi ve klor', kisa: 'Su kalitesi', ikon: FlaskConical, grup: 'Su hizmeti', yetki: 'suKalite', modul: 'suKalite', aciklama: 'Klor, pH, iletkenlik; klor hedefi ve uyarı sınırları' },
  { yol: '/abone', ad: 'Abone ve fatura', kisa: 'Abone', ikon: Receipt, grup: 'Su hizmeti', yetki: 'abone', modul: 'abone', aciklama: 'Aboneler, sayaç okuma, tüketim, şebeke kaybı ve faturalar' },
  { yol: '/envanter', ad: 'Envanter', ikon: Database, grup: 'Varlıklar', yetki: 'envanter', aciklama: 'Kuyu, depo, cazibeli kaynak, AG panosu, GES, baca ve vanalar' },
  { yol: '/bakim', ad: 'Bakım', ikon: CalendarClock, grup: 'Varlıklar', yetki: 'bakim', modul: 'bakim', aciklama: 'Periyodik bakım takvimi' },
  { yol: '/telemetri', ad: 'Telemetri', ikon: Activity, grup: 'Varlıklar', yetki: 'telemetri', modul: 'telemetri', aciklama: 'Cihazlar, son ölçümler ve alarmlar' },
  { yol: '/ambar', ad: 'Ambar', ikon: Package, grup: 'Kaynaklar', yetki: 'ambar', modul: 'ambar', aciklama: 'Stok, hareketler ve kritik malzemeler' },
  { yol: '/araclar', ad: 'Araçlar', ikon: Truck, grup: 'Kaynaklar', yetki: 'arac', modul: 'arac', aciklama: 'Araç ve ekipman, muayene tarihleri' },
  { yol: '/ekipler', ad: 'Ekipler', ikon: Users, grup: 'Kaynaklar', yetki: 'ekip', modul: 'ekip', aciklama: 'Ekipler, personel ve iş yükü' },
  { yol: '/raporlar', ad: 'Raporlar', ikon: BarChart3, grup: 'Çözümleme', yetki: 'ozet', modul: 'raporlar', aciklama: 'İlçe dağılımı, eksik bilgi, arıza göstergeleri' },
  { yol: '/yonetim', ad: 'Yönetim', ikon: Settings, grup: 'Çözümleme', yetki: 'ayarlar', aciklama: 'Kullanıcılar, köyler, denetim izi, çöp kutusu, görünüm' }
];
// Telefon alt menüsü: dört ana sayfa + "Daha fazla"
export const TELEFON_ANA = ['/', '/isler', '/envanter', '/harita', '/taleplerim'];
