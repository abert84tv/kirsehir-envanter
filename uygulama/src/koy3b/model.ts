// KÖY SU BENZETİMİ (genel) — Karahıdır benzetiminin kurallarının her köy ağına uygulanmış hâli.
// Kaynak (cazibe) depoya kendiliğinden akar, depo dolunca şamandıra keser. Kuyu pompası beslediği depo %55'in altına inince kalkar,
// %97'de durur (RF "depo dolu"). Depo başka depoya cazibeyle verir (şamandıra kısar). Köye su veren depolar köyün tüketimini paylaşır.
// Gerçek ölçüm değildir; sunucuya hiçbir şey yazmaz. Boş ölçüler ağdaki varsayımlarla dolar.
import type { KoyAgi } from './ag';

export const ADIM_DK = 5;
export const KURAL = { pompaKalkYuzde: 55, pompaDurYuzde: 97, dagitimLs: 4, kisiBasiL: 150, tahliyeLs: 10, olu: 0.05 };
export interface Olaylar { enerjiKesik: boolean; pompaAriza: boolean; kaynakAz: boolean; sebekeKacak: boolean; tuketimCarpani: number; /** `${depoKodu}:giris|cikis|tahliye` → açık mı */ vana?: Record<string, boolean>; /** kuyu kodu → elle çalıştır / durdur (şamandırayı dinlemez) */ pompaElle?: Record<string, 'calistir' | 'durdur'> }
export const OLAY_YOK: Olaylar = { enerjiKesik: false, pompaAriza: false, kaynakAz: false, sebekeKacak: false, tuketimCarpani: 1 };
export type VanaYeri = 'giris' | 'cikis' | 'tahliye';
export const VANA_AD: Record<VanaYeri, string> = { giris: 'giriş vanası', cikis: 'çıkış vanası', tahliye: 'dip tahliye vanası' };
export const vanaAcik = (o: Olaylar, depo: string, yer: VanaYeri) => o.vana?.[`${depo}:${yer}`] ?? yer !== 'tahliye';

export interface Durum { t: number; /** depo kodu → m³ */ hacim: Record<string, number>; /** kuyu kodu → çalışıyor mu */ pompa: Record<string, boolean> }
export interface Akis {
  /** kenar (kaynak→hedef) → m³/h */ kenar: Record<string, number>; koy: number; eksik: number; kayip: number; tahliye: number; kw: number;
  /** depo kodu → köye verdiği m³/h */ koyeVerilen: Record<string, number>;
}
export const kenarAnahtari = (k: { kaynak: string; hedef: string }) => `${k.kaynak}>${k.hedef}`;
const HAM = [0.35, 0.3, 0.28, 0.28, 0.3, 0.5, 0.9, 1.4, 1.5, 1.3, 1.1, 1.0, 1.1, 1.0, 0.95, 1.0, 1.1, 1.3, 1.5, 1.6, 1.4, 1.0, 0.7, 0.5];
const PROFIL = HAM.map(x => (x * 24) / HAM.reduce((a, b) => a + b, 0));

export function baslat(ag: KoyAgi, t: number): Durum {
  const hacim: Record<string, number> = {}, pompa: Record<string, boolean> = {};
  for (const d of ag.dugumler) { if (d.tur === 'depo') hacim[d.kod] = d.hacimM3 * 0.7; if (d.tur === 'kuyu') pompa[d.kod] = false; }
  return { t, hacim, pompa };
}
export const yuzde = (m3: number, kap: number) => (kap > 0 ? Math.min(100, Math.max(0, (m3 / kap) * 100)) : 0);

/** Benzetimi bir adım (5 dk) ilerletir */
export function adim(ag: KoyAgi, d: Durum, o: Olaylar): Akis {
  const dt = ADIM_DK / 60, saat = new Date(d.t).getHours(); d.t += ADIM_DK * 60_000;
  const kap = (kod: string) => ag.dugumler.find(x => x.kod === kod)!.hacimM3;
  const akis: Akis = { kenar: {}, koy: 0, eksik: 0, kayip: 0, tahliye: 0, kw: 0, koyeVerilen: {} };
  const ekle = (kod: string, m3: number) => { const k = kap(kod), y = d.hacim[kod] + m3; d.hacim[kod] = Math.min(k, y); return Math.max(0, y - k); };
  // 1) kaynaklar ve kuyular
  for (const n of ag.dugumler) {
    if (n.tur === 'depo') continue;
    const cikan = ag.kenarlar.filter(k => k.kaynak === n.kod);
    if (!cikan.length) continue;
    if (n.tur === 'memba') {
      // cazibe: şamandıra dolu depoya vermez; su kaynağın taşma ağzından dereye döner
      const acik = cikan.filter(k => vanaAcik(o, k.hedef, 'giris') && yuzde(d.hacim[k.hedef], kap(k.hedef)) < 99.5);
      const q = n.debiLs * 3.6 * (o.kaynakAz ? 0.25 : 1);
      for (const k of acik) { const pay = q / acik.length; ekle(k.hedef, pay * dt); akis.kenar[kenarAnahtari(k)] = pay; }
    } else {
      // kuyu: ilk bağlı depo seviyesine göre kalk/dur (RF); enerji ya da arıza yoksa
      const hedef = cikan[0].hedef, y = yuzde(d.hacim[hedef], kap(hedef));
      const olmaz = o.enerjiKesik || o.pompaAriza || !vanaAcik(o, hedef, 'giris');
      const elle = o.pompaElle?.[n.kod];
      if (elle) d.pompa[n.kod] = elle === 'calistir' && !olmaz;
      else if (d.pompa[n.kod] && (olmaz || y >= KURAL.pompaDurYuzde)) d.pompa[n.kod] = false;
      else if (!d.pompa[n.kod] && !olmaz && y < KURAL.pompaKalkYuzde) d.pompa[n.kod] = true;
      if (d.pompa[n.kod]) {
        const q = n.debiLs * 3.6;
        for (const k of cikan) { const pay = q / cikan.length; akis.kayip += ekle(k.hedef, pay * dt) / dt; akis.kenar[kenarAnahtari(k)] = pay; }
        akis.kw += n.motorKw;
      }
    }
  }
  // 2) depodan depoya cazibe (şamandıra dolmaya yaklaşınca kısar)
  for (const k of ag.kenarlar) {
    const kaynak = ag.dugumler.find(x => x.kod === k.kaynak)!;
    if (kaynak.tur !== 'depo') continue;
    if (!vanaAcik(o, k.kaynak, 'cikis') || !vanaAcik(o, k.hedef, 'giris')) continue;
    const C = kap(k.hedef), v = d.hacim[k.hedef];
    const ister = Math.min(KURAL.dagitimLs * 3.6 * Math.min(1, Math.max(0, (C * 0.97 - v) / (C * 0.1))), Math.max(0, C - v) / dt);
    const q = Math.min(ister, Math.max(0, d.hacim[k.kaynak] - kaynak.hacimM3 * KURAL.olu) / dt);
    d.hacim[k.kaynak] -= q * dt; d.hacim[k.hedef] += q * dt; akis.kenar[kenarAnahtari(k)] = q;
  }
  // 3) köy tüketimi: köye veren depolar eşit paylaşır
  const ihtiyac = (ag.nufus * KURAL.kisiBasiL) / 1000 / 24 * PROFIL[saat] * o.tuketimCarpani;
  const verenler = ag.koyeVeren.filter(kod => vanaAcik(o, kod, 'cikis'));
  for (const kod of verenler) {
    const n = ag.dugumler.find(x => x.kod === kod)!, istek = ihtiyac / Math.max(1, ag.koyeVeren.length) + (o.sebekeKacak ? 3 / verenler.length : 0);
    const q = Math.min(istek, Math.max(0, d.hacim[kod] - n.hacimM3 * KURAL.olu) / dt);
    d.hacim[kod] -= q * dt; akis.koyeVerilen[kod] = q;
    const kacak = o.sebekeKacak ? Math.min(q, 3 / verenler.length) : 0;
    akis.koy += q - kacak; akis.kayip += kacak;
  }
  akis.eksik = Math.max(0, ihtiyac - akis.koy);
  // 4) dip tahliyesi açık depolar dışarı boşalır
  for (const n of ag.dugumler) if (n.tur === 'depo' && vanaAcik(o, n.kod, 'tahliye')) { const q = Math.min(KURAL.tahliyeLs * 3.6, d.hacim[n.kod] / dt); d.hacim[n.kod] -= q * dt; akis.tahliye += q; }
  return akis;
}

/** Ekranda gösterilecek uyarılar (benzetimin o anki durumundan) */
export function uyarilar(ag: KoyAgi, d: Durum, a: Akis, o: Olaylar): string[] {
  const l: string[] = [];
  if (o.enerjiKesik) l.push('Elektrik kesik: pompalar çalışmıyor.');
  if (o.pompaAriza) l.push('Pompa arızalı: kuyular su basamıyor.');
  if (o.kaynakAz) l.push('Kaynak debisi düştü (dörtte bir).');
  if (o.sebekeKacak) l.push('Şebekede kaçak: köye giden suyun bir kısmı kayboluyor.');
  for (const [kod, e] of Object.entries(o.pompaElle || {})) {
    const k = ag.kenarlar.find(x => x.kaynak === kod), dolu = k && yuzde(d.hacim[k.hedef], ag.dugumler.find(x => x.kod === k.hedef)!.hacimM3) >= 99.5;
    l.push(e === 'calistir' ? `${kod} pompası elle çalıştırılıyor${dolu ? `; ${k!.hedef} dolu, su taşma borusundan atılıyor` : ''}.` : `${kod} pompası elle durduruldu (şamandıra dinlenmiyor).`);
  }
  for (const n of ag.dugumler) if (n.tur === 'depo') {
    const y = yuzde(d.hacim[n.kod], n.hacimM3);
    if (y < 15) l.push(`${n.kod} deposunda su bitmek üzere (%${Math.round(y)}).`);
    for (const v of ['giris', 'cikis', 'tahliye'] as VanaYeri[]) if (vanaAcik(o, n.kod, v) !== (v !== 'tahliye')) l.push(`${n.kod} ${VANA_AD[v]} ${v === 'tahliye' ? 'açık: depo boşalıyor' : 'kapalı'}.`);
  }
  if (a.eksik > 0.5) l.push(`Köye su yetmiyor: saatte ${a.eksik.toFixed(1)} m³ eksik.`);
  return l;
}
