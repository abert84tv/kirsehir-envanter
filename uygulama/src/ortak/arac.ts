// Araç kuralları (eski programdaki aracKaydet / aracGorevIsle ile aynı).
import type { Arac } from '@/lib/tipler';
export const ARAC_TUR: Record<string, { ad: string; birim: string; plaka: boolean }> = {
  kamyon: { ad: 'Kamyon', birim: 'km', plaka: true }, kamyonet: { ad: 'Kamyonet', birim: 'km', plaka: true }, vinc: { ad: 'Vinç', birim: 'km', plaka: true },
  kepce: { ad: 'Kepçe / ekskavatör', birim: 'saat', plaka: true }, sondaj: { ad: 'Sondaj makinesi', birim: 'saat', plaka: false },
  jenerator: { ad: 'Jeneratör', birim: 'saat', plaka: false }, kompresor: { ad: 'Kompresör', birim: 'saat', plaka: false }, pompa: { ad: 'Seyyar pompa', birim: 'saat', plaka: false }
};
export const ARAC_DURUM: Record<string, string> = { musait: 'Müsait', gorevde: 'Görevde', bakimda: 'Bakımda', arizali: 'Arızalı', disi: 'Hizmet dışı' };
export interface AracVeri { list: Arac[]; hareket: unknown[] }
export interface AracFormu { id: string; ad: string; tur: string; plaka: string; yil: string; sayac: string; muayene: string; sigorta: string }
export const bosArac = (): AracFormu => ({ id: '', ad: '', tur: 'kamyonet', plaka: '', yil: '', sayac: '', muayene: '', sigorta: '' });
export const aractanForm = (a: Arac): AracFormu => ({ id: a.id, ad: a.ad, tur: a.tur || 'kamyonet', plaka: a.plaka || '', yil: String(a.yil || ''), sayac: String(a.sayac || ''), muayene: a.muayene || '', sigorta: a.sigorta || '' });
const sayiAl = (s: string) => parseFloat(String(s || '').replace(',', '.'));

export function aracKaydet(v: AracVeri, g: AracFormu): AracVeri | string {
  const ad = g.ad.trim();
  if (!ad) return 'Araç adını yazın. Örnek: “Ford Transit”.';
  const tur = ARAC_TUR[g.tur] ? g.tur : 'kamyonet';
  if (ARAC_TUR[tur].plaka && !g.plaka.trim()) return 'Plakayı yazın; bu tür plakalı araçtır.';
  const plaka = g.plaka.trim().toLocaleUpperCase('tr');
  const list = [...(v.list || [])];
  if (plaka && list.some(a => a.plaka === plaka && a.id !== g.id)) return `${plaka} plakalı araç zaten listede.`;
  const kart: Arac = { id: g.id || 'ar' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ad, tur, plaka, yil: g.yil.trim(), sayac: String(sayiAl(g.sayac) || 0), muayene: g.muayene, sigorta: g.sigorta };
  const i = list.findIndex(a => a.id === kart.id);
  if (i < 0) list.unshift({ ...kart, durum: 'musait', ekip: '', surucu: '', is: '' }); else list[i] = { ...list[i], ...kart };
  return { ...v, list };
}
export interface GorevFormu { id: string; mod: 'ver' | 'al' | 'durum'; sayac: string; ekip: string; surucu: string; is: string; durum: string; not: string }
export function gorevIsle(v: AracVeri, g: GorevFormu, kim: string): AracVeri | string {
  const list = [...(v.list || [])];
  const i = list.findIndex(a => a.id === g.id);
  if (i < 0) return 'Araç bulunamadı; liste yenilenmiş olabilir.';
  const kart = list[i], birim = ARAC_TUR[kart.tur || 'kamyonet']?.birim || 'km';
  const okuma = sayiAl(g.sayac), onceki = sayiAl(String(kart.sayac)) || 0;
  if (g.mod !== 'durum' && !isFinite(okuma)) return `Sayaç okumasını yazın (${birim}).`;
  if (g.mod !== 'durum' && okuma < onceki) return `Sayaç geriye gidemez; kayıtlı değer ${onceki} ${birim}.`;
  let yeni: Arac, ne: string, detay: string;
  if (g.mod === 'ver') {
    if (!g.ekip) return 'Ekibi seçin.';
    yeni = { ...kart, durum: 'gorevde', ekip: g.ekip, surucu: g.surucu.trim(), is: g.is, sayac: String(okuma) };
    ne = 'Görev verildi'; detay = `${g.ekip}${yeni.surucu ? ' · ' + yeni.surucu : ''}${g.is ? ' · ' + g.is : ''} · çıkış ${okuma} ${birim}`;
  } else if (g.mod === 'al') {
    yeni = { ...kart, durum: 'musait', ekip: '', surucu: '', is: '', sayac: String(okuma) };
    ne = 'Görevden döndü'; detay = `${kart.ekip || 'ekip yazılmamış'} · dönüş ${okuma} ${birim} · bu görevde ${Math.round((okuma - onceki) * 10) / 10} ${birim}`;
  } else {
    const d = ARAC_DURUM[g.durum] && g.durum !== 'gorevde' ? g.durum : 'musait';
    yeni = { ...kart, durum: d, ...(d === 'musait' ? { ekip: '', surucu: '', is: '' } : {}) };
    ne = 'Durum değişti'; detay = ARAC_DURUM[d] + (g.not.trim() ? ' · ' + g.not.trim() : '');
  }
  list[i] = yeni;
  const kayit = { id: 'ag' + Date.now() + Math.random().toString(36).slice(2, 5), damga: new Date().toISOString(), aracId: kart.id, arac: kart.ad, plaka: kart.plaka, ne, detay, kim };
  return { ...v, list, hareket: [kayit, ...(v.hareket || [])].slice(0, 400) };
}
export const aracSil = (v: AracVeri, id: string): AracVeri | string => {
  const k = (v.list || []).find(a => a.id === id);
  if (!k) return 'Araç bulunamadı.';
  if (k.durum === 'gorevde') return `${k.ad} şu an görevde. Önce “Teslim al” ile geri alın.`;
  return { ...v, list: v.list.filter(a => a.id !== id) };
};
