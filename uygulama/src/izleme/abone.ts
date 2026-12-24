// Abone ve fatura (3. bölümün ileri fazı): aboneler, sayaç okumaları, tüketim, köy su dengesi (şebeke kaybı), tarife ve fatura.
// Saf işlevler + deneme verisi üretici. Tarife tutarları kurumun yetkili kurul kararıyla girilir; deneme tarifesi GERÇEK DEĞİLDİR.
import type { Istasyon, IzlemeVeri } from './tipler';
import { aralikta, entegre } from './hesap';

export type AboneTip = 'konut' | 'ahir' | 'isyeri' | 'kamu' | 'cami';
export const ABONE_TIP: Record<AboneTip, string> = { konut: 'Konut', ahir: 'Ahır / hayvancılık', isyeri: 'İş yeri', kamu: 'Kamu', cami: 'İbadethane' };
export type SayacTur = 'mekanik' | 'lorawan' | 'mbus';
export const SAYAC_TUR: Record<SayacTur, string> = { mekanik: 'Mekanik (elle okunur)', lorawan: 'Uzaktan okumalı (LoRaWAN)', mbus: 'Uzaktan okumalı (kablosuz M-Bus)' };
export interface Abone { id: number; aboneNo: string; ad: string; ilce: string; koy: string; istasyonId: number | null; tip: AboneTip; sayacNo: string; sayacTur: SayacTur; durum: 'aktif' | 'kapali'; acilis: string }
export interface Okuma { id: number; aboneId: number; zaman: string; endeks: number; kaynak: 'uzaktan' | 'el'; okuyan: string }
export interface Kademe { ustM3: number | null; birimFiyat: number }
export interface Tarife { id: number; ad: string; tip: AboneTip | 'hepsi'; kademeler: Kademe[]; sabitBedel: number; kdvYuzde: number | null; karar: string; gecerlilik: string; deneme: boolean }
export interface Fatura { id: number; aboneId: number; donem: string; ilkEndeks: number; sonEndeks: number; tuketim: number; tutar: number; tarifeId: number; durum: 'kesildi' | 'odendi' | 'iptal'; kesen: string; faturalayan: string; kesildi: string; odendi: string | null }
export interface AboneVeri { aboneler: Abone[]; okumalar: Okuma[]; tarifeler: Tarife[]; faturalar: Fatura[]; ornek: boolean }

const GUN = 86_400_000;
const okSirala = (l: Okuma[]) => [...l].sort((a, b) => Date.parse(a.zaman) - Date.parse(b.zaman));
/** Bir anda sayaç endeksi: o andan önceki son okuma (yoksa null) */
export function endeksAn(okumalar: Okuma[], t: number): Okuma | null { let b: Okuma | null = null; for (const o of okSirala(okumalar)) { if (Date.parse(o.zaman) > t) break; b = o; } return b; }
/** İki an arasındaki tüketim (m³): endeks farkı; sayaç geri gittiyse null */
export function tuketim(okumalar: Okuma[], bas: number, bit: number): number | null {
  const a = endeksAn(okumalar, bas) ?? okSirala(okumalar).find(o => Date.parse(o.zaman) >= bas) ?? null, b = endeksAn(okumalar, bit);
  if (!a || !b || Date.parse(b.zaman) <= Date.parse(a.zaman)) return null;
  const d = b.endeks - a.endeks; return d < 0 ? null : d;
}
/** Kademeli tutar: her kademe kendi fiyatıyla; KDV girilmişse eklenir. Kademeler artan üst sınırla, son kademe sınırsız (null). */
export function tutarHesapla(m3: number, t: Tarife): number {
  let kalan = Math.max(0, m3), alt = 0, tutar = t.sabitBedel || 0;
  for (const k of t.kademeler) { const genislik = k.ustM3 == null ? kalan : Math.max(0, Math.min(kalan, k.ustM3 - alt)); tutar += genislik * k.birimFiyat; kalan -= genislik; alt = k.ustM3 ?? alt; if (kalan <= 0) break; }
  if (t.kdvYuzde) tutar *= 1 + t.kdvYuzde / 100;
  return Math.round(tutar * 100) / 100;
}
export const tarifeBul = (tarifeler: Tarife[], tip: AboneTip) => tarifeler.find(t => t.tip === tip) || tarifeler.find(t => t.tip === 'hepsi') || null;
export const donemAraligi = (donem: string): [number, number] => { const [y, m] = donem.split('-').map(Number); return [new Date(y, m - 1, 1).getTime(), new Date(y, m, 1).getTime() - 1]; };
export const donemAd = (donem: string) => { const [y, m] = donem.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' }); };

/** Sayaç uyarıları: sayaç geri gitti, tüketim yok, ani artış (tesisat kaçağı olabilir), okuma gelmiyor */
export type AnomaliTur = 'ters' | 'durdu' | 'artis' | 'okunmadi';
export const ANOMALI_AD: Record<AnomaliTur, string> = { ters: 'Sayaç geri gitti', durdu: 'Tüketim yok', artis: 'Tüketim birden arttı', okunmadi: 'Okuma gelmiyor' };
export function anomaliler(a: Abone, okumalar: Okuma[], simdi: number): { tur: AnomaliTur; ayrinti: string }[] {
  if (a.durum !== 'aktif') return [];
  const l = okSirala(okumalar); const r: { tur: AnomaliTur; ayrinti: string }[] = [];
  for (let k = 1; k < l.length; k++) if (l[k].endeks < l[k - 1].endeks) { r.push({ tur: 'ters', ayrinti: `${new Date(l[k].zaman).toLocaleDateString('tr-TR')} okumasında endeks ${l[k - 1].endeks} → ${l[k].endeks}: sayaç değişmiş ya da okuma hatalı.` }); break; }
  const son = l[l.length - 1]; const sinir = a.sayacTur === 'mekanik' ? 45 : 3;
  if (!son || simdi - Date.parse(son.zaman) > sinir * GUN) r.push({ tur: 'okunmadi', ayrinti: son ? `Son okuma ${Math.round((simdi - Date.parse(son.zaman)) / GUN)} gün önce.` : 'Hiç okuma yok.' });
  if (a.sayacTur !== 'mekanik' && l.length > 20) {
    const t30 = tuketim(l, simdi - 30 * GUN, simdi);
    if (t30 === 0) r.push({ tur: 'durdu', ayrinti: 'Son 30 günde hiç tüketim yok: sayaç durmuş, ev boş ya da sayaç atlatılmış olabilir.' });
    const t7 = tuketim(l, simdi - 7 * GUN, simdi), once = tuketim(l, simdi - 35 * GUN, simdi - 7 * GUN);
    if (t7 != null && once != null && once > 0 && t7 / 7 > 3 * (once / 28) && t7 > 2) r.push({ tur: 'artis', ayrinti: `Son 7 günde günde ${(t7 / 7).toFixed(2)} m³; önceki 4 haftada ${(once / 28).toFixed(2)} m³. Abonenin tesisatında kaçak olabilir.` });
  }
  return r;
}
/** Köy su dengesi: depodan köye giden su ile abonelerin tükettiği su; aradaki fark şebeke kaybıdır (kaçak, kaçak kullanım, sayaç hatası). */
export function koyDengesi(i: Istasyon, v: IzlemeVeri, d: AboneVeri, bas: number, bit: number) {
  const cikis = entegre(aralikta(v.seriler[i.id]?.debi_depo_cikis, bas, bit), Math.max(30, 4 * i.beklenenDk));
  const ab = d.aboneler.filter(a => a.istasyonId === i.id && a.durum === 'aktif');
  let toplam = 0, okunan = 0;
  for (const a of ab) { const t = tuketim(d.okumalar.filter(o => o.aboneId === a.id), bas, bit); if (t != null) { toplam += t; okunan++; } }
  const kayip = cikis - toplam;
  return { cikis, tuketim: toplam, kayip, kayipYuzde: cikis > 0 ? (100 * kayip) / cikis : null, abone: ab.length, okunan };
}

// ── Deneme verisi
function rng(s: number) { return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; }
const ADLAR = ['Ahmet', 'Mehmet', 'Ayşe', 'Fatma', 'Ali', 'Hasan', 'Hüseyin', 'Zeynep', 'Emine', 'Mustafa', 'İbrahim', 'Hatice', 'Osman', 'Halil', 'Elif', 'Yusuf'];
const SOYADLAR = ['Yılmaz', 'Kaya', 'Demir', 'Şahin', 'Çelik', 'Yıldız', 'Aydın', 'Öztürk', 'Arslan', 'Doğan', 'Kılıç', 'Aslan', 'Çetin', 'Kara', 'Koç', 'Kurt'];
export const DENEME_TARIFE: Tarife = { id: 1, ad: 'DENEME konut tarifesi', tip: 'hepsi', kademeler: [{ ustM3: 10, birimFiyat: 10 }, { ustM3: 20, birimFiyat: 14 }, { ustM3: null, birimFiyat: 18 }], sabitBedel: 0, kdvYuzde: null, karar: 'DENEME: gerçek karar değil', gecerlilik: '2026-01-01', deneme: true };
/** İzlenen ilk 4 köy için aboneler ve 60 günlük okumalar. Abonelerin toplam tüketimi depodan köye gidenin %75–85'i; 4. köyde şebeke kaçağı senaryosuyla kayıp büyüktür. */
export function aboneDenemeUret(v: IzlemeVeri, simdi = Date.now()): AboneVeri {
  const r = rng(91); const aboneler: Abone[] = [], okumalar: Okuma[] = [];
  const bugun = new Date(simdi); bugun.setHours(6, 0, 0, 0); const sonOkuma = bugun.getTime() > simdi ? bugun.getTime() - GUN : bugun.getTime();
  v.istasyonlar.slice(0, 4).forEach((i, n) => {
    const s = v.seriler[i.id] || {}; const gunlukCikis = entegre(aralikta(s.debi_depo_cikis, simdi - 7 * GUN, simdi), 60) / 7 || 40;
    const pay = n === 3 ? 0.55 : 0.78 + r() * 0.07; // 4. köy: şebeke kaçağı senaryosu
    const sayi = Math.max(12, Math.min(48, Math.round((i.nufus || 160) / 4)));
    const tipler: AboneTip[] = Array.from({ length: sayi }, (_, k) => (k === 0 ? 'cami' : k === 1 ? 'kamu' : k < 6 ? 'ahir' : k < 8 ? 'isyeri' : 'konut'));
    const agirlik = tipler.map(t => (t === 'ahir' ? 2.5 : t === 'isyeri' ? 1.4 : t === 'cami' ? 0.6 : t === 'kamu' ? 0.8 : 1) * (0.6 + r() * 0.8));
    const top = agirlik.reduce((a, b) => a + b, 0);
    tipler.forEach((tip, k) => {
      const id = aboneler.length + 1; const tur: SayacTur = k % 10 < 7 ? 'lorawan' : k % 10 < 9 ? 'mbus' : 'mekanik';
      aboneler.push({ id, aboneNo: `${String(n + 1).padStart(2, '0')}${String(k + 1).padStart(4, '0')}`, ad: tip === 'cami' ? `${i.koy} Camii` : tip === 'kamu' ? `${i.koy} Muhtarlığı` : `DENEME ${ADLAR[Math.floor(r() * ADLAR.length)]} ${SOYADLAR[Math.floor(r() * SOYADLAR.length)]}`,
        ilce: i.ilce, koy: i.koy, istasyonId: i.id, tip, sayacNo: `SY${String(200000 + id * 37)}`, sayacTur: tur, durum: n === 0 && k === sayi - 1 ? 'kapali' : 'aktif', acilis: '2026-01-01' });
      let endeks = Math.round(50 + r() * 400); const gunluk = (gunlukCikis * pay * agirlik[k]) / top;
      const durdu = n === 1 && k === 4, artis = n === 2 && k === 11, ters = n === 0 && k === 12;
      for (let g = 60; g >= 0; g--) {
        const t = sonOkuma - g * GUN; let d = gunluk * (0.7 + r() * 0.6); if (durdu && g < 40) d = 0; if (artis && g < 7) d = d * 4 + 0.5;
        endeks += d;
        const okunur = tur === 'mekanik' ? new Date(t).getDate() === 1 : !(tur === 'lorawan' && r() < 0.03);
        if (okunur) okumalar.push({ id: okumalar.length + 1, aboneId: id, zaman: new Date(t).toISOString(), endeks: ters && g === 3 ? Math.round(endeks - 120) : Math.round(endeks * 1000) / 1000, kaynak: tur === 'mekanik' ? 'el' : 'uzaktan', okuyan: tur === 'mekanik' ? 'DENEME Saha Ekibi' : 'Sayaç ağ geçidi' });
      }
    });
  });
  return { aboneler, okumalar, tarifeler: [DENEME_TARIFE], faturalar: [], ornek: true };
}
