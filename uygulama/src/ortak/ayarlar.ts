// Kurum ayarları: modüller sunucuda (bütün cihazlarda aynı), KVKK bilgileri cihazda (eski programla aynı anahtar).
export const MODULLER: { id: string; ad: string; aciklama: string; bagli?: string }[] = [
  { id: 'ariza', ad: 'Arıza ve iş emri', aciklama: 'İşler sayfası: arıza kaydı, ekip atama, iş emri.' },
  { id: 'bakim', ad: 'Periyodik bakım', aciklama: 'Bakım takvimi ve geciken bakımlar.' },
  { id: 'ambar', ad: 'Ambar ve zimmet', aciklama: 'Stok, ekip zimmeti, malzeme istekleri.' },
  { id: 'arac', ad: 'Araç ve ekipman', aciklama: 'Araç listesi, görev, muayene ve sigorta.' },
  { id: 'ekip', ad: 'Ekipler ve personel', aciklama: 'Ekipler sayfası: ekip, personel, izin ve iş yükü. Kapatılsa da işlerde ekip atanabilir.' },
  { id: 'raporlar', ad: 'Raporlar', aciklama: 'Raporlar sayfası. Listelerdeki “Dışa aktar” düğmesi ayrıca “Rapor ve veri dışa aktarma” yetkisine bağlıdır.' },
  { id: 'talep', ad: 'Dış talep', aciklama: 'Telefon, dilekçe ve web başvuruları.' },
  { id: 'telemetri', ad: 'Telemetri ve su izleme', aciklama: 'Depo seviyesi, klor, pompa ölçümleri, su izleme ve su kalitesi.' },
  { id: 'abone', ad: 'Abone ve fatura', aciklama: 'Abone sayaçları, okuma, tüketim, şebeke kaybı ve faturalar.' },
  { id: 'sure', ad: 'Hedef süre', aciklama: 'Arızaların önceliğe göre çözülme süresi.', bagli: 'ariza' },
  { id: 'kanit', ad: 'Kanıt zorunluluğu', aciklama: 'Kapatırken fotoğraf ya da not istenir.', bagli: 'ariza' },
  { id: 'onay', ad: 'Merkez onayı', aciklama: 'Saha kapatmasını müdür onaylar.', bagli: 'ariza' }
];
/** Eski programla aynı: hedef süre, telemetri, abone ve merkez onayı ayarı varsayılan kapalı; kanıt zorunluluğu ve diğerleri varsayılan açık. */
export const modulAcik = (m: Record<string, boolean> | undefined, id: string) => (['sure', 'onay', 'telemetri', 'abone'].includes(id) ? m?.[id] === true : m?.[id] !== false);
export function modulDegistir(m: Record<string, boolean>, id: string, ac: boolean): Record<string, boolean> {
  const y = { ...m, [id]: ac };
  const tanim = MODULLER.find(x => x.id === id);
  if (ac && tanim?.bagli && y[tanim.bagli] === false) y[tanim.bagli] = true; // bağlı ayar açılırsa ana modül de açılır
  return y;
}
export interface KvkkAyar { kurum: string; irtibat: string; adres: string; onayZorunlu: boolean }
const KVKK_KEY = 'ks-kvkk';
export function kvkkOku(): KvkkAyar {
  const v: KvkkAyar = { kurum: 'Kırşehir İl Özel İdaresi', irtibat: '', adres: '', onayZorunlu: true };
  try { const p = JSON.parse(localStorage.getItem(KVKK_KEY) || 'null'); if (p && typeof p === 'object') {
    for (const k of ['kurum', 'irtibat', 'adres'] as const) if (typeof p[k] === 'string') v[k] = p[k];
    if (typeof p.onayZorunlu === 'boolean') v.onayZorunlu = p.onayZorunlu; } } catch { /* depolama kapalı */ }
  return v;
}
export function kvkkYaz(y: Partial<KvkkAyar>) {
  try { const eski = JSON.parse(localStorage.getItem(KVKK_KEY) || '{}') || {}; localStorage.setItem(KVKK_KEY, JSON.stringify({ ...eski, ...y })); } catch { /* depolama kapalı */ }
}
export const kvkkMetni = (k: KvkkAyar) => `${k.kurum || 'Kurumumuz'}, adınızı ve telefonunuzu yalnız bu talebi yürütmek ve size dönüş yapmak için kaydeder.${k.irtibat ? ` Bilgi ve başvuru: ${k.irtibat}.` : ''}`;
