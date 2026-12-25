// Rapor kataloğu: her rapor veriden, seçilen dönem ve süzgeçlerle bir Rapor kurar. Saf işlevler; ekran ve dışa aktarma aynı sonucu kullanır.
import type { Ariza, Hat, IsEmri, KurumVeri, Talep, Tesis, CopOge } from '@/lib/tipler';
import { ARIZA_DURUM, HAT_TURU, TALEP_KANAL, TESIS_DURUM, TESIS_TURLERI, TUR, type TesisTuru } from '@/lib/sabitler';
import { aralikMetni, aralikta, dilimle, dilimSay, gunStr, zamanDilimleri, type Aralik, type Hucre, type Rapor } from '@/lib/rapor';
import { ILCELER, doluluk, sonBakim } from './tesis';
import { acikMi } from './ariza';
import { bakimDurum } from './bakim';
import { HAREKET_AD, MALZEME_KAT, stokOzeti } from './ambar';
import { hurdaOku } from './saha';
import { uzunluk } from './hat';
import type { IzlemeVeri } from '@/izleme/tipler';
import type { KaliteSinir } from '@/izleme/kalite';
import { izlemeRaporu, IZLEME_RAPORLARI, type IzlemeRaporId } from '@/izleme/raporlar';
import { alarmRaporu, cihazDurumRaporu, olcumOzetRaporu, type TeleVeri } from '@/izleme/teleRaporlar';

export interface RaporVeri { tesisler: Tesis[]; arizalar: Ariza[]; kurum: KurumVeri | null; hatlar: Hat[]; isEmirleri: IsEmri[]; cop: CopOge[]; /** Su izleme verisi: yalnız Su izleme raporları seçilince yüklenir */ izleme?: IzlemeVeri | null; izlemeSinir?: KaliteSinir; /** Telemetri cihaz verisi: yalnız Telemetri raporları seçilince yüklenir */ telemetri?: TeleVeri | null }
export interface Secim { aralik: Aralik; ilce: string; tur: string; durum: string; ekip: string; kanal: string; kat: string; hareket: string; grupla: string; koy: string }
export type SuzgecId = 'ilce' | 'tur' | 'durum' | 'ekip' | 'kanal' | 'kat' | 'hareket' | 'grupla' | 'koy';
export interface RaporTanim { id: string; ad: string; grup: string; aciklama: string; tarihli: boolean; suzgec: SuzgecId[]; durumlar?: [string, string][]; gruplar?: [string, string][]; kur: (v: RaporVeri, s: Secim) => Rapor }

export const TALEP_DURUM: Record<string, string> = { yeni: 'Yeni', incelemede: 'İncelemede', arizaya: 'Arızaya çevrildi', cozuldu: 'Çözüldü', red: 'Karşılanamaz' };
const kanalAnahtar = (k: string) => Object.keys(TALEP_KANAL).find(x => x === k || TALEP_KANAL[x].toLocaleLowerCase('tr') === String(k).toLocaleLowerCase('tr')) || k || 'diger';
export const kanalAd = (k: string) => TALEP_KANAL[kanalAnahtar(k)] || k || 'Belirtilmemiş';
const gun = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('tr-TR') : '');
const say = <T,>(l: T[], k: (x: T) => string) => { const m = new Map<string, number>(); for (const x of l) { const a = k(x) || 'Belirtilmemiş'; m.set(a, (m.get(a) || 0) + 1); } return [...m]; };
const topla = (l: number[]) => l.reduce((a, b) => a + b, 0);
const ort = (l: number[]) => (l.length ? topla(l) / l.length : 0);
const yuv = (v: number, k = 1) => Math.round(v * 10 ** k) / 10 ** k;
const fiyatBul = (k: KurumVeri | null) => { const m = new Map<string, number>(); for (const s of stokOzeti(k)) m.set(s.ad, s.fiyat); for (const x of k?.malzeme || []) if (x.fiyat) m.set(x.ad, x.fiyat); return (ad: string) => m.get(ad) || 0; };
const tesisTuru = (v: RaporVeri) => { const m = new Map<number, TesisTuru>(); for (const t of v.tesisler) if (t.dbId) m.set(t.dbId, t.tur); return (f: Ariza) => (f.tesisDbId ? m.get(f.tesisDbId) : undefined); };
const sureGun = (f: Ariza) => (f.acildi && f.kapandi ? (new Date(f.kapandi).getTime() - new Date(f.acildi).getTime()) / 86400000 : null);
function suzgecMetni(s: Secim, kullan: SuzgecId[], t: RaporTanim): string[] {
  const o: string[] = [];
  if (kullan.includes('ilce') && s.ilce) o.push(`İlçe: ${s.ilce}`);
  if (kullan.includes('koy') && s.koy) o.push(`Köy: ${s.koy}`);
  if (kullan.includes('tur') && s.tur) o.push(`Tür: ${TUR[s.tur as TesisTuru]?.ad || s.tur}`);
  if (kullan.includes('durum') && s.durum) o.push(`Durum: ${t.durumlar?.find(d => d[0] === s.durum)?.[1] || s.durum}`);
  if (kullan.includes('ekip') && s.ekip) o.push(`Ekip: ${s.ekip}`);
  if (kullan.includes('kanal') && s.kanal) o.push(`Kanal: ${kanalAd(s.kanal)}`);
  if (kullan.includes('kat') && s.kat) o.push(`Kategori: ${MALZEME_KAT[s.kat] || s.kat}`);
  if (kullan.includes('hareket') && s.hareket) o.push(`Hareket: ${HAREKET_AD[s.hareket] || s.hareket}`);
  return o;
}
const ust = (t: RaporTanim, s: Secim) => ({ baslik: t.ad, altBaslik: 'Kırşehir İl Özel İdaresi · İçme suyu tesisleri', aralik: t.tarihli ? aralikMetni(s.aralik) : `${new Date().toLocaleDateString('tr-TR', { dateStyle: 'long' })} itibarıyla`, filtre: suzgecMetni(s, t.suzgec, t), dosya: t.ad });
const koyUyar = (koy: string, q: string) => !q || koy.toLocaleLowerCase('tr').includes(q.toLocaleLowerCase('tr'));
const tesisSuz = (v: RaporVeri, s: Secim) => v.tesisler.filter(t => (!s.ilce || t.ilce === s.ilce) && (!s.tur || t.tur === s.tur) && koyUyar(t.koy || '', s.koy));
const arizaSuz = (v: RaporVeri, s: Secim) => { const tt = tesisTuru(v); return v.arizalar.filter(f => (!s.ilce || f.ilce === s.ilce) && (!s.tur || tt(f) === s.tur) && (!s.ekip || f.ekip === s.ekip) && koyUyar(f.koy || f.tesisKoy || '', s.koy)); };
const hareketler = (k: KurumVeri | null) => (k?.ambar?.hareket || []).filter(h => h && h.malzeme);

const GRUP_ENVANTER: [string, string][] = [['ilce', 'İlçe'], ['tur', 'Tür'], ['durum', 'Durum'], ['koy', 'Köy'], ['yil', 'Yapım yılı']];
const grupDeger = (t: Tesis, g: string) => g === 'tur' ? TUR[t.tur]?.cogul || t.tur : g === 'durum' ? TESIS_DURUM[t.durum]?.ad || t.durum : g === 'koy' ? t.koy || '—' : g === 'yil' ? (t.yil ? String(t.yil).slice(0, 4) : 'Bilinmiyor') : t.ilce;

export const RAPORLAR: RaporTanim[] = [
  // ── Genel
  { id: 'genel', grup: 'Genel', ad: 'Genel özet', aciklama: 'Dönemin özeti: tesis, arıza, talep ve ambar göstergeleri bir arada.', tarihli: true, suzgec: ['ilce'],
    kur(v, s) {
      const t = tesisSuz(v, s), a = arizaSuz(v, s);
      const acilan = a.filter(f => aralikta(f.acildi, s.aralik)), cozulen = a.filter(f => f.durum === 'cozuldu' && aralikta(f.kapandi, s.aralik));
      const talep = ((v.kurum?.talep || []) as Talep[]).filter(x => aralikta(x.acilis || x.tarih, s.aralik) && (!s.ilce || x.ilce === s.ilce));
      const sarf = hareketler(v.kurum).filter(h => h.tur === 'sarf' && aralikta(h.damga, s.aralik)); const fiyat = fiyatBul(v.kurum);
      const d = dilimSay(acilan, f => f.acildi, s.aralik), c = dilimSay(cozulen, f => f.kapandi, s.aralik), tl = dilimSay(talep, x => x.acilis || x.tarih, s.aralik);
      const sure = cozulen.map(sureGun).filter((x): x is number => x != null);
      const ilce = ILCELER.filter(i => t.some(x => x.ilce === i));
      return { ...ust(this, s),
        ozet: [{ ad: 'Tesis', deger: t.length }, { ad: 'Açılan arıza', deger: acilan.length }, { ad: 'Çözülen arıza', deger: cozulen.length }, { ad: 'Ortalama onarım', deger: yuv(ort(sure)), birim: 'gün' }, { ad: 'Gelen talep', deger: talep.length }, { ad: 'Sahada kullanılan malzeme', deger: Math.round(topla(sarf.map(h => (Number(h.adet) || 0) * fiyat(h.malzeme)))), birim: '₺' }],
        grafikler: [
          { baslik: 'Arıza ve talep', tur: 'cizgi', etiketler: d.map(x => x.ad), seriler: [{ ad: 'Açılan arıza', degerler: d.map(x => x.n) }, { ad: 'Çözülen arıza', degerler: c.map(x => x.n) }, { ad: 'Gelen talep', degerler: tl.map(x => x.n) }] },
          { baslik: 'İlçelere göre tesis', tur: 'yatay', etiketler: ilce, seriler: [{ ad: 'Tesis', degerler: ilce.map(i => t.filter(x => x.ilce === i).length) }] },
          { baslik: 'Tesis türleri', tur: 'halka', etiketler: TESIS_TURLERI.filter(k => t.some(x => x.tur === k)).map(k => TUR[k].cogul), seriler: [{ ad: 'Tesis', degerler: TESIS_TURLERI.filter(k => t.some(x => x.tur === k)).map(k => t.filter(x => x.tur === k).length) }] }
        ],
        tablolar: [{ baslik: 'İlçe özeti', sutunlar: [{ ad: 'İlçe' }, ...TESIS_TURLERI.map(k => ({ ad: TUR[k].cogul, tur: 'sayi' as const })), { ad: 'Toplam', tur: 'sayi' }, { ad: 'Açılan arıza', tur: 'sayi' }, { ad: 'Şu an açık', tur: 'sayi' }, { ad: 'Talep', tur: 'sayi' }],
          satirlar: ilce.map(i => [i, ...TESIS_TURLERI.map(k => t.filter(x => x.ilce === i && x.tur === k).length), t.filter(x => x.ilce === i).length, acilan.filter(f => f.ilce === i).length, a.filter(f => f.ilce === i && acikMi(f)).length, talep.filter(x => x.ilce === i).length]),
          toplam: ['Toplam', ...TESIS_TURLERI.map(k => t.filter(x => x.tur === k).length), t.length, acilan.length, a.filter(acikMi).length, talep.length] }] };
    } },
  // ── Envanter
  { id: 'envanter-sayim', grup: 'Envanter', ad: 'Envanter sayımı', aciklama: 'Tesis sayıları; ilçe, tür, durum, köy ya da yapım yılına göre kırılım.', tarihli: false,
    suzgec: ['ilce', 'tur', 'durum', 'koy', 'grupla'], durumlar: Object.entries(TESIS_DURUM).map(([k, d]) => [k, d.ad]), gruplar: GRUP_ENVANTER,
    kur(v, s) {
      const l = tesisSuz(v, s).filter(t => !s.durum || t.durum === s.durum);
      const g = s.grupla || 'ilce'; const gAd = GRUP_ENVANTER.find(x => x[0] === g)?.[1] || 'İlçe';
      const gruplar = [...new Set(l.map(t => grupDeger(t, g)))].sort((a, b) => a.localeCompare(b, 'tr'));
      const turler = TESIS_TURLERI.filter(k => l.some(t => t.tur === k));
      const satir = gruplar.map(a => { const x = l.filter(t => grupDeger(t, g) === a); return [a, ...turler.map(k => x.filter(t => t.tur === k).length), x.length, x.filter(t => t.durum === 'ariza').length]; });
      const konumsuz = l.filter(t => t.lat == null || t.lon == null).length;
      return { ...ust(this, s),
        ozet: [{ ad: 'Toplam tesis', deger: l.length }, { ad: 'Aktif', deger: l.filter(t => t.durum === 'aktif').length }, { ad: 'Arızalı', deger: l.filter(t => t.durum === 'ariza').length }, { ad: 'Konumu olmayan', deger: konumsuz }, { ad: 'Ortalama bilgi doluluğu', deger: `%${Math.round(ort(l.map(t => doluluk(t).oran)) * 100)}` }],
        grafikler: [
          { baslik: 'Türlere göre', tur: 'halka', etiketler: turler.map(k => TUR[k].cogul), seriler: [{ ad: 'Tesis', degerler: turler.map(k => l.filter(t => t.tur === k).length) }] },
          { baslik: `${gAd} kırılımı`, tur: 'yatay', ...(() => { const d = dilimle(satir.map(r => [String(r[0]), Number(r[turler.length + 1])] as [string, number]), 12); return { etiketler: d.map(x => x[0]), seriler: [{ ad: 'Tesis', degerler: d.map(x => x[1]) }] }; })() }
        ],
        tablolar: [
          { baslik: `${gAd} ve türe göre sayım`, sutunlar: [{ ad: gAd }, ...turler.map(k => ({ ad: TUR[k].cogul, tur: 'sayi' as const })), { ad: 'Toplam', tur: 'sayi' }, { ad: 'Arızalı', tur: 'sayi' }], satirlar: satir,
            toplam: ['Toplam', ...turler.map(k => l.filter(t => t.tur === k).length), l.length, l.filter(t => t.durum === 'ariza').length] },
          { baslik: 'Tesis listesi', sutunlar: [{ ad: 'Kod' }, { ad: 'Tür' }, { ad: 'Durum' }, { ad: 'İlçe' }, { ad: 'Köy' }, { ad: 'Enlem', tur: 'sayi', kesir: 6 }, { ad: 'Boylam', tur: 'sayi', kesir: 6 }, { ad: 'Yapım yılı' }, { ad: 'Bilgi doluluğu', tur: 'yuzde' }],
            satirlar: [...l].sort((a, b) => a.kod.localeCompare(b.kod, 'tr')).map(t => [t.kod, TUR[t.tur]?.ad, TESIS_DURUM[t.durum]?.ad, t.ilce, t.koy, t.lat, t.lon, t.yil || '', Math.round(doluluk(t).oran * 100)]) }
        ] };
    } },
  { id: 'envanter-degisim', grup: 'Envanter', ad: 'Envanter değişiklikleri', aciklama: 'Dönem içinde eklenen, güncellenen ve silinen tesisler.', tarihli: true, suzgec: ['ilce', 'tur'],
    kur(v, s) {
      const l = tesisSuz(v, s);
      const eklenen = l.filter(t => aralikta(t.olusturuldu, s.aralik));
      const guncel = l.filter(t => aralikta(t.guncellendi, s.aralik) && !eklenen.includes(t));
      const silinen = v.cop.filter(c => c.tur === 'tesis' && aralikta(c.silindi, s.aralik) && (!s.ilce || c.ilce === s.ilce));
      const d = zamanDilimleri(s.aralik);
      const n = (x: (string | null | undefined)[]) => d.map(z => x.filter(t => t && gunStr(new Date(t)) >= z.bas && gunStr(new Date(t)) <= z.son).length);
      return { ...ust(this, s),
        ozet: [{ ad: 'Eklenen', deger: eklenen.length }, { ad: 'Güncellenen', deger: guncel.length }, { ad: 'Silinen (çöpte)', deger: silinen.length }],
        grafikler: [{ baslik: 'Zamana göre değişiklik', tur: 'yigin', etiketler: d.map(z => z.ad), seriler: [{ ad: 'Eklenen', degerler: n(eklenen.map(t => t.olusturuldu)) }, { ad: 'Güncellenen', degerler: n(guncel.map(t => t.guncellendi)) }, { ad: 'Silinen', degerler: n(silinen.map(c => c.silindi)) }] }],
        tablolar: [
          { baslik: 'Eklenen tesisler', sutunlar: [{ ad: 'Kod' }, { ad: 'Tür' }, { ad: 'İlçe' }, { ad: 'Köy' }, { ad: 'Ekleyen' }, { ad: 'Tarih', tur: 'tarih' }], satirlar: eklenen.map(t => [t.kod, TUR[t.tur]?.ad, t.ilce, t.koy, t.olusturan || '', gun(t.olusturuldu)]) },
          { baslik: 'Güncellenen tesisler', sutunlar: [{ ad: 'Kod' }, { ad: 'Tür' }, { ad: 'İlçe' }, { ad: 'Köy' }, { ad: 'Güncelleyen' }, { ad: 'Tarih', tur: 'tarih' }], satirlar: guncel.map(t => [t.kod, TUR[t.tur]?.ad, t.ilce, t.koy, t.guncelleyen || '', gun(t.guncellendi)]) },
          { baslik: 'Silinen tesisler', sutunlar: [{ ad: 'Kod' }, { ad: 'Tür' }, { ad: 'İlçe' }, { ad: 'Köy' }, { ad: 'Silen' }, { ad: 'Tarih', tur: 'tarih' }, { ad: 'Geri alma için kalan gün', tur: 'sayi' }], satirlar: silinen.map(c => [c.kod, c.tip, c.ilce, c.koy, c.silen, gun(c.silindi), c.kalanGun]) }
        ] };
    } },
  { id: 'envanter-eksik', grup: 'Envanter', ad: 'Eksik bilgi ve konum', aciklama: 'Bilgisi eksik, konumu olmayan ya da yaklaşık olan tesisler.', tarihli: false, suzgec: ['ilce', 'tur', 'koy'],
    kur(v, s) {
      const l = tesisSuz(v, s).filter(t => t.durum !== 'pasif');
      const satir = l.map(t => ({ t, d: doluluk(t) })).filter(x => x.d.oran < 1 || x.t.lat == null || x.t.konumYaklasik).sort((a, b) => a.d.oran - b.d.oran);
      return { ...ust(this, s),
        ozet: [{ ad: 'İncelenen tesis', deger: l.length }, { ad: 'Bilgisi eksik', deger: satir.filter(x => x.d.oran < 1).length }, { ad: 'Konumu yok', deger: l.filter(t => t.lat == null).length }, { ad: 'Konumu yaklaşık', deger: l.filter(t => t.konumYaklasik).length }],
        grafikler: [{ baslik: 'Türlere göre ortalama bilgi doluluğu', tur: 'yatay', birim: '%', etiketler: TESIS_TURLERI.filter(k => l.some(t => t.tur === k)).map(k => TUR[k].cogul), seriler: [{ ad: 'Doluluk', degerler: TESIS_TURLERI.filter(k => l.some(t => t.tur === k)).map(k => Math.round(ort(l.filter(t => t.tur === k).map(t => doluluk(t).oran)) * 100)) }] }],
        tablolar: [{ baslik: 'Tamamlanması gereken tesisler', sutunlar: [{ ad: 'Kod' }, { ad: 'Tür' }, { ad: 'İlçe' }, { ad: 'Köy' }, { ad: 'Dolu alan', tur: 'sayi' }, { ad: 'Toplam alan', tur: 'sayi' }, { ad: 'Doluluk', tur: 'yuzde' }, { ad: 'Konum' }],
          satirlar: satir.map(({ t, d }) => [t.kod, TUR[t.tur]?.ad, t.ilce, t.koy, d.dolu, d.toplam, Math.round(d.oran * 100), t.lat == null ? 'Yok' : t.konumYaklasik ? 'Yaklaşık' : 'Var'] as Hucre[]) }] };
    } },
  // ── İşler
  { id: 'ariza', grup: 'İşler', ad: 'Arıza raporu', aciklama: 'Açılan, çözülen ve açık arızalar; süre, maliyet, tür ve ilçe dağılımı.', tarihli: true, suzgec: ['ilce', 'tur', 'ekip', 'durum', 'koy'],
    durumlar: Object.entries(ARIZA_DURUM).map(([k, d]) => [k, d.ad]),
    kur(v, s) {
      const tum = arizaSuz(v, s).filter(f => !s.durum || f.durum === s.durum);
      const acilan = tum.filter(f => aralikta(f.acildi, s.aralik));
      const cozulen = tum.filter(f => f.durum === 'cozuldu' && aralikta(f.kapandi, s.aralik));
      const sureler = cozulen.map(sureGun).filter((x): x is number => x != null);
      const fiyat = fiyatBul(v.kurum);
      const maliyet = (f: Ariza) => f.maliyet ?? topla(f.malzeme.map(m => (m.adet || 0) * fiyat(m.ad)));
      const d = dilimSay(acilan, f => f.acildi, s.aralik), c = dilimSay(cozulen, f => f.kapandi, s.aralik);
      const tur = dilimle(say(acilan, f => f.tur)), ilce = dilimle(say(acilan, f => f.ilce), 12);
      return { ...ust(this, s),
        ozet: [{ ad: 'Açılan', deger: acilan.length }, { ad: 'Çözülen', deger: cozulen.length }, { ad: 'Şu an açık', deger: tum.filter(acikMi).length }, { ad: 'Ortalama onarım', deger: yuv(ort(sureler)), birim: 'gün' }, { ad: 'Malzeme tutarı', deger: Math.round(topla(cozulen.map(maliyet))), birim: '₺' }],
        grafikler: [
          { baslik: 'Açılan ve çözülen arıza', tur: 'cizgi', etiketler: d.map(x => x.ad), seriler: [{ ad: 'Açılan', degerler: d.map(x => x.n) }, { ad: 'Çözülen', degerler: c.map(x => x.n) }] },
          { baslik: 'Arıza türleri', tur: 'halka', etiketler: tur.map(x => x[0]), seriler: [{ ad: 'Arıza', degerler: tur.map(x => x[1]) }] },
          { baslik: 'İlçelere göre', tur: 'yatay', etiketler: ilce.map(x => x[0]), seriler: [{ ad: 'Arıza', degerler: ilce.map(x => x[1]) }] }
        ],
        tablolar: [{ baslik: 'Dönemde açılan arızalar', sutunlar: [{ ad: 'No' }, { ad: 'Arıza' }, { ad: 'Durum' }, { ad: 'Öncelik' }, { ad: 'İlçe' }, { ad: 'Köy' }, { ad: 'Tesis' }, { ad: 'Ekip' }, { ad: 'Açıldı', tur: 'tarih' }, { ad: 'Kapandı', tur: 'tarih' }, { ad: 'Süre (gün)', tur: 'sayi', kesir: 1 }, { ad: 'Malzeme tutarı', tur: 'para' }],
          satirlar: acilan.map(f => [f.no, f.tur, ARIZA_DURUM[f.durum]?.ad, f.oncelik, f.ilce, f.koy || f.tesisKoy, f.tesisKod, f.ekip, gun(f.acildi), gun(f.kapandi), sureGun(f) != null ? yuv(sureGun(f)!) : null, maliyet(f) || null]) }],
        dipnot: 'Onarım süresi açılış ile kapanış arasındaki gündür. Malzeme tutarı katalog birim fiyatıyla hesaplanır.' };
    } },
  { id: 'ekip', grup: 'İşler', ad: 'Ekip performansı', aciklama: 'Her ekibin aldığı, bitirdiği ve açık işleri, ortalama süre ve kullandığı malzeme.', tarihli: true, suzgec: ['ilce'],
    kur(v, s) {
      const l = arizaSuz(v, s); const fiyat = fiyatBul(v.kurum);
      const ekipler = [...new Set([...(v.kurum?.ekip || []).map(e => e.ad), ...l.map(f => f.ekip)])].filter(e => e && e !== 'Atanmadı');
      const satir = ekipler.map(e => {
        const x = l.filter(f => f.ekip === e);
        const alinan = x.filter(f => aralikta(f.acildi, s.aralik)), biten = x.filter(f => f.durum === 'cozuldu' && aralikta(f.kapandi, s.aralik));
        const sure = biten.map(sureGun).filter((y): y is number => y != null);
        const tutar = topla(biten.flatMap(f => f.malzeme.map(m => (m.adet || 0) * fiyat(m.ad))));
        return [e, alinan.length, biten.length, x.filter(acikMi).length, sure.length ? yuv(ort(sure)) : null, Math.round(tutar)] as Hucre[];
      }).sort((a, b) => Number(b[2]) - Number(a[2]));
      return { ...ust(this, s),
        ozet: [{ ad: 'Ekip', deger: ekipler.length }, { ad: 'Biten iş', deger: topla(satir.map(r => Number(r[2]))) }, { ad: 'Açık iş', deger: topla(satir.map(r => Number(r[3]))) }],
        grafikler: [{ baslik: 'Ekiplere göre iş', tur: 'cubuk', etiketler: satir.map(r => String(r[0])), seriler: [{ ad: 'Biten', degerler: satir.map(r => Number(r[2])) }, { ad: 'Açık', degerler: satir.map(r => Number(r[3])) }] }],
        tablolar: [{ baslik: 'Ekip özeti', sutunlar: [{ ad: 'Ekip' }, { ad: 'Alınan iş', tur: 'sayi' }, { ad: 'Biten iş', tur: 'sayi' }, { ad: 'Şu an açık', tur: 'sayi' }, { ad: 'Ortalama süre (gün)', tur: 'sayi', kesir: 1 }, { ad: 'Kullanılan malzeme', tur: 'para' }], satirlar: satir,
          toplam: ['Toplam', topla(satir.map(r => Number(r[1]))), topla(satir.map(r => Number(r[2]))), topla(satir.map(r => Number(r[3]))), null, topla(satir.map(r => Number(r[5])))] }] };
    } },
  { id: 'tesis-ariza', grup: 'İşler', ad: 'En çok arızalanan tesisler', aciklama: 'Dönemde en sık arıza açılan tesisler ve tekrar eden sorunlar.', tarihli: true, suzgec: ['ilce', 'tur'],
    kur(v, s) {
      const l = arizaSuz(v, s).filter(f => f.tesisDbId && aralikta(f.acildi, s.aralik));
      const m = new Map<number, Ariza[]>(); for (const f of l) m.set(f.tesisDbId!, [...(m.get(f.tesisDbId!) || []), f]);
      const satir = [...m].map(([id, x]) => { const t = v.tesisler.find(y => y.dbId === id); const tur = dilimle(say(x, f => f.tur), 3); return [t?.kod || x[0].tesisKod, t ? TUR[t.tur]?.ad : '', t?.ilce || x[0].ilce, t?.koy || x[0].tesisKoy, x.length, tur.map(y => `${y[0]} (${y[1]})`).join(', '), gun(x.map(f => f.acildi).sort().pop())] as Hucre[]; }).sort((a, b) => Number(b[4]) - Number(a[4]));
      const ilk = satir.slice(0, 12);
      return { ...ust(this, s), ozet: [{ ad: 'Arıza açılan tesis', deger: satir.length }, { ad: '3 ve daha çok arıza', deger: satir.filter(r => Number(r[4]) >= 3).length }],
        grafikler: [{ baslik: 'En çok arızalanan 12 tesis', tur: 'yatay', etiketler: ilk.map(r => `${r[0]} · ${r[3]}`), seriler: [{ ad: 'Arıza', degerler: ilk.map(r => Number(r[4])) }] }],
        tablolar: [{ baslik: 'Tesislere göre arıza', sutunlar: [{ ad: 'Kod' }, { ad: 'Tür' }, { ad: 'İlçe' }, { ad: 'Köy' }, { ad: 'Arıza sayısı', tur: 'sayi' }, { ad: 'Sık görülen' }, { ad: 'Son arıza', tur: 'tarih' }], satirlar: satir }] };
    } },
  { id: 'isemri', grup: 'İşler', ad: 'İş emirleri', aciklama: 'Dönemde açılan ve kapanan iş emirleri.', tarihli: true, suzgec: ['ilce', 'ekip'],
    kur(v, s) {
      const l = v.isEmirleri.filter(g => (!s.ilce || g.ilce === s.ilce) && (!s.ekip || g.ekip === s.ekip) && aralikta(g.acildi, s.aralik));
      const d = dilimSay(l, g => g.acildi, s.aralik); const tur = dilimle(say(l, g => g.tur));
      return { ...ust(this, s), ozet: [{ ad: 'Açılan', deger: l.length }, { ad: 'Kapanan', deger: l.filter(g => g.kapandi).length }, { ad: 'Açık', deger: l.filter(g => !g.kapandi).length }],
        grafikler: [{ baslik: 'Açılan iş emri', tur: 'cubuk', etiketler: d.map(x => x.ad), seriler: [{ ad: 'İş emri', degerler: d.map(x => x.n) }] }, { baslik: 'İş türleri', tur: 'halka', etiketler: tur.map(x => x[0]), seriler: [{ ad: 'İş emri', degerler: tur.map(x => x[1]) }] }],
        tablolar: [{ baslik: 'İş emirleri', sutunlar: [{ ad: 'No' }, { ad: 'Tür' }, { ad: 'İlçe' }, { ad: 'Köy' }, { ad: 'Ekip' }, { ad: 'Durum' }, { ad: 'Açıldı', tur: 'tarih' }, { ad: 'Kapandı', tur: 'tarih' }], satirlar: l.map(g => [g.no, g.tur, g.ilce, g.koy, g.ekip, g.durum, gun(g.acildi), gun(g.kapandi)]) }] };
    } },
  // ── Talepler
  { id: 'talep', grup: 'Talepler', ad: 'Talep raporu', aciklama: 'Hangi kanaldan, kimden, hangi konuda talep geldi; sonuçlanma süresi.', tarihli: true, suzgec: ['ilce', 'kanal', 'durum', 'koy'], durumlar: Object.entries(TALEP_DURUM),
    kur(v, s) {
      const tum = (v.kurum?.talep || []) as Talep[];
      const l = tum.filter(t => aralikta(t.acilis || t.tarih, s.aralik) && (!s.ilce || t.ilce === s.ilce) && (!s.kanal || kanalAnahtar(t.kanal) === s.kanal) && (!s.durum || t.durum === s.durum) && koyUyar(t.koy || '', s.koy));
      const biten = l.filter(t => ['cozuldu', 'red'].includes(t.durum) && t.guncelleme);
      const sure = biten.map(t => (new Date(t.guncelleme!).getTime() - new Date(t.acilis || t.tarih!).getTime()) / 86400000).filter(x => x >= 0);
      const kanal = dilimle(say(l, t => kanalAd(t.kanal))), konu = dilimle(say(l, t => t.konu), 10), d = dilimSay(l, t => t.acilis || t.tarih, s.aralik);
      return { ...ust(this, s),
        ozet: [{ ad: 'Gelen talep', deger: l.length }, { ad: 'Sonuçlanan', deger: biten.length }, { ad: 'Bekleyen', deger: l.filter(t => ['yeni', 'incelemede'].includes(t.durum)).length }, { ad: 'Arızaya çevrilen', deger: l.filter(t => t.arizaNo || t.durum === 'arizaya').length }, { ad: 'Ortalama sonuçlanma', deger: yuv(ort(sure)), birim: 'gün' }],
        grafikler: [{ baslik: 'Kanallara göre', tur: 'halka', etiketler: kanal.map(x => x[0]), seriler: [{ ad: 'Talep', degerler: kanal.map(x => x[1]) }] }, { baslik: 'Konulara göre', tur: 'yatay', etiketler: konu.map(x => x[0]), seriler: [{ ad: 'Talep', degerler: konu.map(x => x[1]) }] },
          { baslik: 'Gelen talep', tur: 'cubuk', etiketler: d.map(x => x.ad), seriler: [{ ad: 'Talep', degerler: d.map(x => x.n) }] }],
        tablolar: [{ baslik: 'Talepler', sutunlar: [{ ad: 'No' }, { ad: 'Tarih', tur: 'tarih' }, { ad: 'Kanal' }, { ad: 'Bildiren' }, { ad: 'Sıfat' }, { ad: 'İlçe' }, { ad: 'Köy' }, { ad: 'Konu' }, { ad: 'Durum' }, { ad: 'Arıza no' }, { ad: 'Sonuç' }],
          satirlar: l.map(t => [t.no, gun(t.acilis || t.tarih), kanalAd(t.kanal), t.ad, t.sifat || '', t.ilce, t.koy, t.konu, TALEP_DURUM[t.durum] || t.durum, t.arizaNo || '', t.sonuc || '']) }] };
    } },
  // ── Ambar
  { id: 'stok', grup: 'Ambar', ad: 'Stok durumu', aciklama: 'Ambarda ve ekiplerdeki malzeme, birim fiyat, toplam değer ve kritik stok.', tarihli: false, suzgec: ['kat'],
    kur(v, s) {
      const l = stokOzeti(v.kurum).filter(x => !s.kat || x.kat === s.kat);
      const kat = dilimle([...new Set(l.map(x => x.kat))].map(k => [MALZEME_KAT[k] || k, Math.round(topla(l.filter(x => x.kat === k).map(x => (x.toplam + x.zimmette) * x.fiyat)))] as [string, number]));
      const kritik = l.filter(x => x.kritik);
      return { ...ust(this, s),
        ozet: [{ ad: 'Malzeme çeşidi', deger: l.length }, { ad: 'Ambardaki değer', deger: Math.round(topla(l.map(x => x.toplam * x.fiyat))), birim: '₺' }, { ad: 'Ekiplerdeki değer', deger: Math.round(topla(l.map(x => x.zimmette * x.fiyat))), birim: '₺' }, { ad: 'Kritik stok', deger: kritik.length }],
        grafikler: [{ baslik: 'Kategoriye göre stok değeri (₺)', tur: 'halka', etiketler: kat.map(x => x[0]), seriler: [{ ad: 'Değer', degerler: kat.map(x => x[1]) }] },
          { baslik: 'Ambarda en çok bulunan', tur: 'yatay', ...(() => { const d = [...l].sort((a, b) => b.toplam - a.toplam).slice(0, 10); return { etiketler: d.map(x => `${x.ad} (${x.birim})`), seriler: [{ ad: 'Miktar', degerler: d.map(x => x.toplam) }] }; })() }],
        tablolar: [{ baslik: 'Stok', sutunlar: [{ ad: 'Malzeme' }, { ad: 'Kategori' }, { ad: 'Birim' }, { ad: 'Ambarda', tur: 'sayi' }, { ad: 'Ekiplerde', tur: 'sayi' }, { ad: 'Kritik eşik', tur: 'sayi' }, { ad: 'Birim fiyat', tur: 'para' }, { ad: 'Toplam değer', tur: 'para' }, { ad: 'Durum' }],
          satirlar: l.map(x => [x.ad, MALZEME_KAT[x.kat] || x.kat, x.birim, x.toplam, x.zimmette, x.esik, x.fiyat || null, (x.toplam + x.zimmette) * x.fiyat || null, x.kritik ? 'Kritik' : 'Yeterli']),
          toplam: ['Toplam', '', '', null, null, null, null, topla(l.map(x => (x.toplam + x.zimmette) * x.fiyat)), ''] }] };
    } },
  { id: 'hareket', grup: 'Ambar', ad: 'Ambar hareketleri', aciklama: 'Giriş, ekibe zimmet, iade, sahada sarf, hurda ve çıkış dökümü.', tarihli: true, suzgec: ['hareket', 'ekip', 'kat'],
    kur(v, s) {
      const katOf = new Map(stokOzeti(v.kurum).map(x => [x.ad, x.kat]));
      const fiyat = fiyatBul(v.kurum);
      const l = hareketler(v.kurum).filter(h => aralikta(h.damga, s.aralik) && (!s.hareket || h.tur === s.hareket) && (!s.ekip || h.ekip === s.ekip) && (!s.kat || katOf.get(h.malzeme) === s.kat))
        .sort((a, b) => String(b.damga).localeCompare(String(a.damga)));
      const d = zamanDilimleri(s.aralik); const turler = ['giris', 'zimmet', 'iade', 'sarf', 'hurda', 'cikis'].filter(t => l.some(h => h.tur === t));
      return { ...ust(this, s),
        ozet: turler.map(t => ({ ad: HAREKET_AD[t], deger: l.filter(h => h.tur === t).length, birim: 'kayıt' })),
        grafikler: [{ baslik: 'Zamana göre hareket sayısı', tur: 'yigin', etiketler: d.map(z => z.ad), seriler: turler.map(t => ({ ad: HAREKET_AD[t], degerler: d.map(z => l.filter(h => h.tur === t && h.damga && gunStr(new Date(h.damga)) >= z.bas && gunStr(new Date(h.damga)) <= z.son).length) })) }],
        tablolar: [{ baslik: 'Hareket dökümü', sutunlar: [{ ad: 'Tarih', tur: 'tarih' }, { ad: 'Hareket' }, { ad: 'Malzeme' }, { ad: 'Miktar', tur: 'sayi' }, { ad: 'Birim' }, { ad: 'Ekip' }, { ad: 'Ambar' }, { ad: 'Tutar', tur: 'para' }, { ad: 'Yapan' }, { ad: 'Not' }],
          satirlar: l.map(h => [h.damga ? new Date(h.damga).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }) : '', HAREKET_AD[h.tur] || h.tur, h.malzeme, h.adet, h.birim, h.ekip || '', h.ambar || '', (h.adet || 0) * fiyat(h.malzeme) || null, h.kim || '', h.not || '']) }] };
    } },
  { id: 'tuketim', grup: 'Ambar', ad: 'Malzeme tüketimi', aciklama: 'Sahada kullanılan (sarf) malzeme: malzemeye ve ekibe göre miktar ve tutar.', tarihli: true, suzgec: ['ekip', 'kat'],
    kur(v, s) {
      const katOf = new Map(stokOzeti(v.kurum).map(x => [x.ad, x.kat])); const fiyat = fiyatBul(v.kurum);
      const l = hareketler(v.kurum).filter(h => h.tur === 'sarf' && aralikta(h.damga, s.aralik) && (!s.ekip || h.ekip === s.ekip) && (!s.kat || katOf.get(h.malzeme) === s.kat));
      const mal = [...new Set(l.map(h => h.malzeme))].map(ad => { const x = l.filter(h => h.malzeme === ad); const n = topla(x.map(h => Number(h.adet) || 0)); return [ad, MALZEME_KAT[katOf.get(ad) || ''] || '', n, x[0].birim, fiyat(ad) || null, n * fiyat(ad) || null] as Hucre[]; }).sort((a, b) => Number(b[5] || 0) - Number(a[5] || 0));
      const ek = [...new Set(l.map(h => h.ekip || 'Belirtilmemiş'))].map(e => [e, Math.round(topla(l.filter(h => (h.ekip || 'Belirtilmemiş') === e).map(h => (Number(h.adet) || 0) * fiyat(h.malzeme))))] as [string, number]);
      return { ...ust(this, s),
        ozet: [{ ad: 'Sarf kaydı', deger: l.length }, { ad: 'Malzeme çeşidi', deger: mal.length }, { ad: 'Toplam tutar', deger: Math.round(topla(mal.map(r => Number(r[5]) || 0))), birim: '₺' }],
        grafikler: [{ baslik: 'En çok tüketilen (tutar, ₺)', tur: 'yatay', etiketler: mal.slice(0, 10).map(r => String(r[0])), seriler: [{ ad: 'Tutar', degerler: mal.slice(0, 10).map(r => Math.round(Number(r[5]) || 0)) }] },
          { baslik: 'Ekiplere göre tutar (₺)', tur: 'halka', etiketler: dilimle(ek).map(x => x[0]), seriler: [{ ad: 'Tutar', degerler: dilimle(ek).map(x => x[1]) }] }],
        tablolar: [{ baslik: 'Malzemeye göre', sutunlar: [{ ad: 'Malzeme' }, { ad: 'Kategori' }, { ad: 'Miktar', tur: 'sayi' }, { ad: 'Birim' }, { ad: 'Birim fiyat', tur: 'para' }, { ad: 'Tutar', tur: 'para' }], satirlar: mal, toplam: ['Toplam', '', null, '', null, topla(mal.map(r => Number(r[5]) || 0))] },
          { baslik: 'Ekip ve malzemeye göre', sutunlar: [{ ad: 'Ekip' }, { ad: 'Malzeme' }, { ad: 'Miktar', tur: 'sayi' }, { ad: 'Birim' }, { ad: 'Tutar', tur: 'para' }],
            satirlar: [...new Set(l.map(h => `${h.ekip || 'Belirtilmemiş'}\u0000${h.malzeme}`))].map(k => { const [e, ad] = k.split('\u0000'); const x = l.filter(h => (h.ekip || 'Belirtilmemiş') === e && h.malzeme === ad); const n = topla(x.map(h => Number(h.adet) || 0)); return [e, ad, n, x[0].birim, n * fiyat(ad) || null]; }).sort((a, b) => String(a[0]).localeCompare(String(b[0]), 'tr')) }] };
    } },
  { id: 'zimmet', grup: 'Ambar', ad: 'Ekip zimmetleri', aciklama: 'Her ekibin üzerindeki malzeme ve tutarı.', tarihli: false, suzgec: ['ekip'],
    kur(v, s) {
      const z = (v.kurum?.ambar?.zimmet || {}) as Record<string, Record<string, number>>; const fiyat = fiyatBul(v.kurum); const birim = new Map(stokOzeti(v.kurum).map(x => [x.ad, x.birim]));
      const satir = Object.entries(z).filter(([e]) => !s.ekip || e === s.ekip).flatMap(([e, o]) => Object.entries(o || {}).filter(([, n]) => Number(n) > 0).map(([ad, n]) => [e, ad, Number(n), birim.get(ad) || 'adet', Number(n) * fiyat(ad) || null] as Hucre[]));
      const ek = [...new Set(satir.map(r => String(r[0])))].map(e => [e, Math.round(topla(satir.filter(r => r[0] === e).map(r => Number(r[4]) || 0)))] as [string, number]);
      return { ...ust(this, s), ozet: [{ ad: 'Zimmetli ekip', deger: ek.length }, { ad: 'Toplam tutar', deger: Math.round(topla(ek.map(x => x[1]))), birim: '₺' }],
        grafikler: [{ baslik: 'Ekiplerdeki malzeme tutarı (₺)', tur: 'yatay', etiketler: ek.map(x => x[0]), seriler: [{ ad: 'Tutar', degerler: ek.map(x => x[1]) }] }],
        tablolar: [{ baslik: 'Zimmet', sutunlar: [{ ad: 'Ekip' }, { ad: 'Malzeme' }, { ad: 'Miktar', tur: 'sayi' }, { ad: 'Birim' }, { ad: 'Tutar', tur: 'para' }], satirlar: satir, toplam: ['Toplam', '', null, '', topla(satir.map(r => Number(r[4]) || 0))] }] };
    } },
  { id: 'kritik', grup: 'Ambar', ad: 'Kritik stok ve sipariş önerisi', aciklama: 'Eşiğin altındaki malzeme; son 90 günlük tüketime göre önerilen sipariş miktarı.', tarihli: false, suzgec: ['kat'],
    kur(v, s) {
      const doksan = { bas: gunStr(new Date(Date.now() - 89 * 86400000)), son: gunStr(new Date()) };
      const h = hareketler(v.kurum).filter(x => x.tur === 'sarf' && aralikta(x.damga, doksan));
      const l = stokOzeti(v.kurum).filter(x => (!s.kat || x.kat === s.kat)).map(x => { const tuk = topla(h.filter(y => y.malzeme === x.ad).map(y => Number(y.adet) || 0)); const aylik = tuk / 3; const oneri = Math.max(0, Math.ceil(x.esik * 2 + aylik * 2 - x.toplam)); return { ...x, aylik, oneri }; })
        .filter(x => x.kritik || x.oneri > 0).sort((a, b) => Number(b.kritik) - Number(a.kritik) || b.oneri - a.oneri);
      return { ...ust(this, s), ozet: [{ ad: 'Kritik malzeme', deger: l.filter(x => x.kritik).length }, { ad: 'Önerilen sipariş tutarı', deger: Math.round(topla(l.map(x => x.oneri * x.fiyat))), birim: '₺' }],
        grafikler: [{ baslik: 'Önerilen sipariş miktarı', tur: 'yatay', etiketler: l.slice(0, 12).map(x => `${x.ad} (${x.birim})`), seriler: [{ ad: 'Miktar', degerler: l.slice(0, 12).map(x => x.oneri) }] }],
        tablolar: [{ baslik: 'Sipariş önerisi', sutunlar: [{ ad: 'Malzeme' }, { ad: 'Birim' }, { ad: 'Ambarda', tur: 'sayi' }, { ad: 'Kritik eşik', tur: 'sayi' }, { ad: 'Aylık tüketim', tur: 'sayi', kesir: 1 }, { ad: 'Önerilen', tur: 'sayi' }, { ad: 'Tahmini tutar', tur: 'para' }],
          satirlar: l.map(x => [x.ad, x.birim, x.toplam, x.esik, yuv(x.aylik), x.oneri, x.oneri * x.fiyat || null]), toplam: ['Toplam', '', null, null, null, null, topla(l.map(x => x.oneri * x.fiyat))] }],
        dipnot: 'Öneri: iki aylık tüketim artı iki kat kritik eşik, eksi ambardaki miktar. Son 90 günün sarf kayıtlarına dayanır.' };
    } },
  { id: 'hurda', grup: 'Ambar', ad: 'Hurda raporu', aciklama: 'Sahadan sökülen ve ekip zimmetinden hurdaya ayrılan malzeme.', tarihli: true, suzgec: ['ekip'],
    kur(v, s) {
      const saha = arizaSuz(v, s).filter(f => aralikta(f.kapandi || f.acildi, s.aralik)).flatMap(f => hurdaOku(f.aciklama).map(h => [gun(f.kapandi || f.acildi), f.no, f.ekip, f.koy || f.tesisKoy || f.ilce, h.ad, h.adet, h.birim, 'Sahadan söküldü'] as Hucre[]));
      const zim = hareketler(v.kurum).filter(h => h.tur === 'hurda' && aralikta(h.damga, s.aralik) && (!s.ekip || h.ekip === s.ekip)).map(h => [gun(h.damga), h.not || '', h.ekip || '', 'Ekip zimmeti', h.malzeme, h.adet, h.birim, 'Zimmetten hurdaya'] as Hucre[]);
      const tum = [...saha, ...zim]; const mal = dilimle(say(tum, r => String(r[4])), 10);
      return { ...ust(this, s), ozet: [{ ad: 'Sahadan sökülen kalem', deger: saha.length }, { ad: 'Zimmetten hurdaya', deger: zim.length }],
        grafikler: [{ baslik: 'Malzemeye göre hurda kaydı', tur: 'yatay', etiketler: mal.map(x => x[0]), seriler: [{ ad: 'Kayıt', degerler: mal.map(x => x[1]) }] }],
        tablolar: [{ baslik: 'Hurda dökümü', sutunlar: [{ ad: 'Tarih', tur: 'tarih' }, { ad: 'Arıza / not' }, { ad: 'Ekip' }, { ad: 'Yer' }, { ad: 'Malzeme' }, { ad: 'Miktar', tur: 'sayi' }, { ad: 'Birim' }, { ad: 'Kaynak' }], satirlar: tum }] };
    } },
  // ── Bakım
  { id: 'bakim', grup: 'Bakım', ad: 'Bakım durumu', aciklama: 'Geciken, yaklaşan ve güncel periyodik bakımlar.', tarihli: false, suzgec: ['ilce', 'tur'],
    kur(v, s) {
      const l = tesisSuz(v, s).filter(t => t.durum !== 'pasif').map(t => ({ t, ...bakimDurum(t) }));
      const AD: Record<string, string> = { gecikmis: 'Gecikmiş', yaklasan: '30 gün içinde', guncel: 'Güncel', kayityok: 'Kaydı yok' };
      const d = Object.keys(AD).map(k => [AD[k], l.filter(x => x.durum === k).length] as [string, number]);
      return { ...ust(this, s), ozet: d.map(([ad, n]) => ({ ad, deger: n })),
        grafikler: [{ baslik: 'Bakım durumu', tur: 'halka', etiketler: d.map(x => x[0]), seriler: [{ ad: 'Tesis', degerler: d.map(x => x[1]) }] },
          { baslik: 'İlçelere göre geciken bakım', tur: 'yatay', etiketler: ILCELER.filter(i => l.some(x => x.t.ilce === i && x.durum === 'gecikmis')), seriler: [{ ad: 'Gecikmiş', degerler: ILCELER.filter(i => l.some(x => x.t.ilce === i && x.durum === 'gecikmis')).map(i => l.filter(x => x.t.ilce === i && x.durum === 'gecikmis').length) }] }],
        tablolar: [{ baslik: 'Bakım listesi', sutunlar: [{ ad: 'Kod' }, { ad: 'Tür' }, { ad: 'İlçe' }, { ad: 'Köy' }, { ad: 'Son bakım', tur: 'tarih' }, { ad: 'Sıradaki', tur: 'tarih' }, { ad: 'Kalan gün', tur: 'sayi' }, { ad: 'Durum' }],
          satirlar: [...l].sort((a, b) => (a.kalan ?? 9999) - (b.kalan ?? 9999)).map(x => [x.t.kod, TUR[x.t.tur]?.ad, x.t.ilce, x.t.koy, gun(sonBakim(x.t)), gun(x.sonraki), x.kalan, AD[x.durum]]) }] };
    } },
  // ── Şebeke
  { id: 'hat', grup: 'Şebeke', ad: 'Hat uzunlukları', aciklama: 'Terfi, isale, şebeke ve enerji hatlarının türe, çapa ve köye göre uzunluğu.', tarihli: false, suzgec: ['ilce', 'koy'],
    kur(v, s) {
      const tes = new Map(v.tesisler.map(t => [t.dbId, t]));
      const l = v.hatlar.map(h => { const t = h.tesisDbId ? tes.get(h.tesisDbId) : undefined; const cap = /Ø\s*(\d+)/.exec(h.aciklama || '')?.[1]; return { h, t, m: uzunluk(h.noktalar), cap: cap ? `Ø${cap} mm` : 'Belirtilmemiş' }; })
        .filter(x => (!s.ilce || x.t?.ilce === s.ilce) && koyUyar(x.t?.koy || '', s.koy));
      const tur = [...new Set(l.map(x => x.h.tur))].map(k => [HAT_TURU[k]?.ad || k, Math.round(topla(l.filter(x => x.h.tur === k).map(x => x.m)))] as [string, number]);
      const cap = [...new Set(l.map(x => x.cap))].map(c => [c, Math.round(topla(l.filter(x => x.cap === c).map(x => x.m)))] as [string, number]).sort((a, b) => b[1] - a[1]);
      const koy = [...new Set(l.map(x => `${x.t?.koy || '—'}\u0000${x.t?.ilce || ''}`))].map(k => { const [ky, il] = k.split('\u0000'); const x = l.filter(y => (y.t?.koy || '—') === ky && (y.t?.ilce || '') === il); return [ky, il, x.length, Math.round(topla(x.map(y => y.m)))] as Hucre[]; }).sort((a, b) => Number(b[3]) - Number(a[3]));
      return { ...ust(this, s), ozet: [{ ad: 'Hat parçası', deger: l.length }, { ad: 'Toplam uzunluk', deger: yuv(topla(l.map(x => x.m)) / 1000, 2), birim: 'km' }],
        grafikler: [{ baslik: 'Türe göre uzunluk (m)', tur: 'halka', etiketler: tur.map(x => x[0]), seriler: [{ ad: 'Metre', degerler: tur.map(x => x[1]) }] }, { baslik: 'Çapa göre uzunluk (m)', tur: 'yatay', etiketler: cap.slice(0, 10).map(x => x[0]), seriler: [{ ad: 'Metre', degerler: cap.slice(0, 10).map(x => x[1]) }] }],
        tablolar: [{ baslik: 'Köylere göre', sutunlar: [{ ad: 'Köy' }, { ad: 'İlçe' }, { ad: 'Hat parçası', tur: 'sayi' }, { ad: 'Uzunluk (m)', tur: 'sayi' }], satirlar: koy },
          { baslik: 'Hat parçaları', sutunlar: [{ ad: 'Tesis' }, { ad: 'Köy' }, { ad: 'Tür' }, { ad: 'Grup' }, { ad: 'Çap' }, { ad: 'Uzunluk (m)', tur: 'sayi' }, { ad: 'Açıklama' }], satirlar: l.map(x => [x.t?.kod || '', x.t?.koy || '', HAT_TURU[x.h.tur]?.ad || x.h.tur, x.h.grup || '', x.cap, Math.round(x.m), x.h.aciklama || '']) }] };
    } }
];
// ── Su izleme (3. bölüm): aynı raporlar Su izleme › Raporlar sekmesinde de var
const IZLEME_BOS = (ad: string, s: Secim): Rapor => ({ baslik: ad, altBaslik: 'Kırşehir İl Özel İdaresi · İçme suyu tesisleri uzaktan izleme', aralik: aralikMetni(s.aralik), dosya: ad, tablolar: [{ sutunlar: [{ ad: 'Bilgi' }], satirlar: [['Uzaktan izleme verisi yok: veritabanı hazırlığı uygulanmadı ya da tesislerden henüz ölçüm gelmedi.']] }] });
for (const r of IZLEME_RAPORLARI.filter(x => x.tarihli)) RAPORLAR.push({ id: `izleme-${r.id}`, grup: 'Su izleme', ad: r.ad, aciklama: r.aciklama + (r.koyGerek ? ' Köy süzgecine yazılan ilk uyan köy gösterilir.' : ''), tarihli: true, suzgec: r.koyGerek ? ['koy'] : ['ilce'],
  kur(v, s) {
    if (!v.izleme) return IZLEME_BOS(r.ad, s);
    const iz = s.ilce ? { ...v.izleme, istasyonlar: v.izleme.istasyonlar.filter(i => i.ilce === s.ilce) } : v.izleme;
    const ist = iz.istasyonlar.find(i => koyUyar(i.koy, s.koy)) || iz.istasyonlar[0] || null;
    const rap = izlemeRaporu(r.id as IzlemeRaporId, iz, s.aralik, { oz: new Map(), istasyon: ist, sinir: v.izlemeSinir });
    return { ...rap, filtre: suzgecMetni(s, this.suzgec, this) };
  } });
// ── Telemetri cihazları
const TELE_YOK: TeleVeri = { cihaz: [], alarm: [], gecmis: {} };
RAPORLAR.push(
  { id: 'tele-durum', grup: 'Telemetri', ad: 'Cihaz durumu ve son ölçümler', aciklama: 'Her cihazın çevrimiçi durumu ve gönderdiği son değerler.', tarihli: false, suzgec: ['ilce', 'koy'], kur: (v, s) => cihazDurumRaporu(v.telemetri || TELE_YOK, s) },
  { id: 'tele-olcum', grup: 'Telemetri', ad: 'Ölçüm özeti', aciklama: 'Dönemde her cihaz ve ölçüm için en düşük, ortalama ve en yüksek değer (en çok son 30 gün).', tarihli: true, suzgec: ['ilce', 'koy'], kur: (v, s) => olcumOzetRaporu(v.telemetri || TELE_YOK, s) },
  { id: 'tele-alarm', grup: 'Telemetri', ad: 'Alarmlar', aciklama: 'Dönemde açılan telemetri alarmları, süreleri ve sınır değerleri.', tarihli: true, suzgec: ['ilce', 'koy'], kur: (v, s) => alarmRaporu(v.telemetri || TELE_YOK, s) }
);
export const RAPOR_GRUPLARI = [...new Set(RAPORLAR.map(r => r.grup))];
export const bosSecim = (aralik: Aralik): Secim => ({ aralik, ilce: '', tur: '', durum: '', ekip: '', kanal: '', kat: '', hareket: '', grupla: '', koy: '' });
