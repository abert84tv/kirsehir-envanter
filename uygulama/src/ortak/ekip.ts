// Ekip ve personel kuralları (eski programdaki ekipKaydet/personelKaydet ile aynı).
// Saf işlevler: listenin yenisini ya da kullanıcıya gösterilecek hata metnini döndürür.
import type { Ariza, Ekip, KurumVeri, Personel } from '@/lib/tipler';
import { ATANMADI, KAPALI_DURUM, PERSONEL_YOK } from '@/lib/sabitler';

const MESLEK_YETKINLIK: Record<string, string> = { 'Elektrik teknisyeni': 'Elektrik', 'Makine teknisyeni': 'Mekanik', 'Su tesisatçısı': 'Mekanik', 'Sondaj operatörü': 'Sondaj', 'Kaynakçı': 'Kaynak' };
const kucuk = (s: string) => s.toLocaleLowerCase('tr').trim();

export interface EkipFormu { ad: string; vardiya: string; tel: string; bolgeler: string[]; uyeIdler: string[]; sefId: string; not: string }
export const bosEkip = (): EkipFormu => ({ ad: '', vardiya: 'Gündüz', tel: '', bolgeler: [], uyeIdler: [], sefId: '', not: '' });
export const ekiptenForm = (e: Ekip): EkipFormu => ({ ad: e.ad, vardiya: e.vardiya || 'Gündüz', tel: e.tel || '', bolgeler: e.bolgeler || [], uyeIdler: e.uyeIdler || [], sefId: e.sefId || '', not: e.not || '' });

export function ekipKaydet(liste: Ekip[], personel: Personel[], g: EkipFormu, eskiAd: string | null): Ekip[] | string {
  const ad = g.ad.trim();
  if (!ad) return 'Ekip adını yazın. Örnek: “Ekip 5 — Akpınar”.';
  if (ad === ATANMADI) return '“Atanmadı” ekip adı olamaz; ekip atanmamış işler için kullanılıyor.';
  if (liste.some(e => kucuk(e.ad) === kucuk(ad) && e.ad !== eskiAd)) return `“${ad}” adında bir ekip zaten var.`;
  const uyeIdler = g.uyeIdler.filter(id => personel.some(p => p.id === id));
  const eski = eskiAd ? liste.find(e => e.ad === eskiAd) : undefined;
  const meslekten = uyeIdler.map(id => MESLEK_YETKINLIK[personel.find(p => p.id === id)?.meslek || '']).filter(Boolean);
  const kart: Ekip = {
    ...(eski || {}), ad, vardiya: g.vardiya || 'Gündüz', tel: g.tel.trim(), not: g.not.trim(),
    sefId: uyeIdler.includes(g.sefId) ? g.sefId : '', bolgeler: g.bolgeler.filter(Boolean), uyeIdler,
    yetkinlik: [...new Set([...(eski?.yetkinlik || []), ...meslekten])]
  };
  return eski ? liste.map(e => (e.ad === eskiAd ? kart : e)) : [...liste, kart];
}
// Ekip başka kayıtlarda adıyla geçiyorsa ad değişikliği o kayıtları koparır: yalnız boşken izin verilir.
export function ekipBagli(ad: string, arizalar: Ariza[], k?: KurumVeri | null) {
  const acik = arizalar.filter(f => f.ekip === ad && !KAPALI_DURUM.includes(f.durum)).length;
  const tum = arizalar.filter(f => f.ekip === ad).length;
  const zimmet = Object.keys(((k?.ambar?.zimmet || {}) as Record<string, Record<string, number>>)[ad] || {}).filter(m => Number(((k?.ambar?.zimmet || {}) as Record<string, Record<string, number>>)[ad][m])).length;
  const arac = ((k?.arac?.list || []) as { ekip?: string }[]).filter(v => v.ekip === ad).length;
  return { acik, tum, zimmet, arac };
}
export function ekipSil(liste: Ekip[], ad: string, bagli: ReturnType<typeof ekipBagli>): Ekip[] | string {
  const engel = [bagli.acik && `${bagli.acik} açık iş`, bagli.zimmet && `${bagli.zimmet} zimmetli malzeme`, bagli.arac && `${bagli.arac} araç`].filter(Boolean);
  if (engel.length) return `${ad} silinemez: üzerinde ${engel.join(', ')} var. Önce bunları başka ekibe aktarın.`;
  return liste.filter(e => e.ad !== ad);
}

export interface PersonelFormu { id: string; ad: string; meslek: string; tel: string; durum: string; not: string }
export const bosPersonel = (): PersonelFormu => ({ id: '', ad: '', meslek: '', tel: '', durum: 'aktif', not: '' });
export const personeldenForm = (p: Personel): PersonelFormu => ({ id: p.id, ad: p.ad, meslek: p.meslek || '', tel: p.tel || '', durum: p.durum || 'aktif', not: p.not || '' });
export const yeniKimlik = () => 'ps' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function personelKaydet(liste: Personel[], g: PersonelFormu): Personel[] | string {
  const ad = g.ad.trim().replace(/\s+/g, ' ');
  if (!ad) return 'Ad soyad yazın.';
  if (liste.some(p => kucuk(p.ad) === kucuk(ad) && p.id !== g.id)) return `${ad} listede zaten var. Aynı adda ikinci kişi varsa ayırt edici bir şey ekleyin.`;
  const eski = liste.find(p => p.id === g.id);
  const kart: Personel = { ...(eski || {}), id: g.id || yeniKimlik(), ad, meslek: g.meslek.trim(), tel: g.tel.trim(), durum: g.durum || 'aktif', not: g.not.trim() };
  return eski ? liste.map(p => (p.id === eski.id ? kart : p)) : [...liste, kart];
}
export function personelSil(liste: Personel[], ekipler: Ekip[], id: string): Personel[] | string {
  const p = liste.find(x => x.id === id);
  if (!p) return 'Kişi bulunamadı; liste yenilenmiş olabilir.';
  const e = ekipler.filter(x => (x.uyeIdler || []).includes(id) || x.sefId === id);
  if (e.length) return `${p.ad} silinemez: ${e.map(x => x.ad).join(', ')} ekibinde. Önce ekipten çıkarın.`;
  return liste.filter(x => x.id !== id);
}
export const gorevde = (p: Personel) => !PERSONEL_YOK.includes(p.durum || 'aktif');
