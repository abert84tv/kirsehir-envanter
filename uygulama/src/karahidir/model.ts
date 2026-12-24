// KARAHIDIR İÇME SUYU BENZETİMİ — biriktirme deposu (dalgıç pompa) → terfi hattı → DEP-0002 → cazibeyle DEP-0001 ve DEP-0003 → köy.
// Gerçek ölçüm değildir; sunucuya hiçbir şey yazmaz. Pompa değerleri Karahıdır metrajından, depo hacmi ve diğerleri VARSAYIMDIR.
export const ADIM_DK = 5;
/** Metrajdaki dalgıç motopomp: Q 3,9 L/s, Hm 176 m, 11 kW */
export const POMPA = { debiLs: 3.9, hmM: 176, motorKw: 11, verim: 0.65 };
export const VARSAYILAN = {
  toplamaM3: 50, depoM3: 50,
  /** biriktirme deposuna gelen su, L/s (pompadan az: pompa çalışırken depo alçalır) */ kaynakLs: 3,
  nufus: 600, kisiBasiL: 150,
  /** DEP-0002'den bir depoya cazibeyle en çok, L/s */ dagitimLs: 4,
  pompaKalkYuzde: 55, pompaDurYuzde: 97, toplamaDurYuzde: 15, toplamaKalkYuzde: 40,
  /** RF sinyali gelmezse depo PLC'sinin pompayı durdurma süresi */ yedekDurdurDk: 30,
  debiLs: POMPA.debiLs, hmM: POMPA.hmM
};
export type Ayar = typeof VARSAYILAN;
/** Benzetimdeki vanalar: giriş ve köye çıkış vanaları normalde açık, dip tahliye vanaları kapalı. Tahliye debisi VARSAYIMDIR. */
export type VanaId = 'pompaCikis' | 'd2Giris' | 'd2Cikis1' | 'd2Cikis3' | 'd2Tahliye' | 'd1Giris' | 'd1Cikis' | 'd1Tahliye' | 'd3Giris' | 'd3Cikis' | 'd3Tahliye';
/** Vanalar: pompa çıkışında (çekvalften sonra) ve her deponun vana odasında. Boru depo içinden geçmez; giriş ve çıkışlar vana odasından. */
export const VANALAR: { id: VanaId; depo: 'top' | 'd2' | 'd1' | 'd3'; ad: string; alt: string }[] = [
  { id: 'pompaCikis', depo: 'top', ad: 'Pompa çıkış vanası', alt: 'Biriktirme deposunda, çekvalften sonra; kapanınca pompa durur' },
  { id: 'd2Giris', depo: 'd2', ad: 'DEP-0002 giriş vanası', alt: 'Terfi hattının depoya girişi; kapanınca pompa durur' },
  { id: 'd2Cikis1', depo: 'd2', ad: 'DEP-0002 → DEP-0001 çıkış vanası', alt: 'Kapanınca DEP-0001’e su gitmez' },
  { id: 'd2Cikis3', depo: 'd2', ad: 'DEP-0002 → DEP-0003 çıkış vanası', alt: 'Kapanınca DEP-0003’e su gitmez' },
  { id: 'd2Tahliye', depo: 'd2', ad: 'DEP-0002 dip tahliye vanası', alt: 'Açılınca depo dışarı boşalır' },
  { id: 'd1Giris', depo: 'd1', ad: 'DEP-0001 giriş vanası', alt: 'DEP-0002’den gelen hat' },
  { id: 'd1Cikis', depo: 'd1', ad: 'DEP-0001 köy çıkış vanası', alt: 'Kapanınca bu depodan köye su gitmez' },
  { id: 'd1Tahliye', depo: 'd1', ad: 'DEP-0001 dip tahliye vanası', alt: 'Açılınca depo dışarı boşalır' },
  { id: 'd3Giris', depo: 'd3', ad: 'DEP-0003 giriş vanası', alt: 'DEP-0002’den gelen hat' },
  { id: 'd3Cikis', depo: 'd3', ad: 'DEP-0003 köy çıkış vanası', alt: 'Kapanınca bu depodan köye su gitmez' },
  { id: 'd3Tahliye', depo: 'd3', ad: 'DEP-0003 dip tahliye vanası', alt: 'Açılınca depo dışarı boşalır' }
];
export const TAHLIYE_LS = 10;
/** Vananın açık olup olmadığı (tanımlanmamışsa olağan konumu) */
export const vanaAcik = (o: Olaylar, id: VanaId) => o.vana?.[id] ?? !id.endsWith('Tahliye');
export interface Olaylar { enerjiKesik: boolean; pompaAriza: boolean; rfAriza: boolean; terfiPatlak: boolean; sebekeKacak: boolean; kaynakAz: boolean; tuketimCarpani: number; /** açık mı; yazılmayan vana olağan konumunda */ vana?: Partial<Record<VanaId, boolean>> }
export const OLAY_YOK: Olaylar = { enerjiKesik: false, pompaAriza: false, rfAriza: false, terfiPatlak: false, sebekeKacak: false, kaynakAz: false, tuketimCarpani: 1 };
/** hacimler m³ */
export interface Durum { t: number; top: number; d2: number; d1: number; d3: number; pompa: boolean; rfBekleme: number }
/** bir adımın debileri m³/h; taşma m³ */
export interface Akis { qKaynak: number; qPompa: number; qD2: number; q21: number; q23: number; koy1: number; koy3: number; eksik: number; kayip: number; tasma: number; kw: number; /** dip tahliyeden boşaltılan, m³/h */ tahliye: number }

export const pompaKw = (a: Ayar) => Math.min(POMPA.motorKw, (9.81 * a.debiLs * a.hmM) / 1000 / POMPA.verim);
export const yuzde = (m3: number, kap: number) => (kap > 0 ? Math.min(100, Math.max(0, (m3 / kap) * 100)) : 0);
/** Gün içi köy tüketim dağılımı (ortalaması 1) */
const HAM = [0.35, 0.3, 0.28, 0.28, 0.3, 0.5, 0.9, 1.4, 1.5, 1.3, 1.1, 1.0, 1.1, 1.0, 0.95, 1.0, 1.1, 1.3, 1.5, 1.6, 1.4, 1.0, 0.7, 0.5];
const PROFIL = HAM.map(x => (x * 24) / HAM.reduce((a, b) => a + b, 0));
/** Yazın tüketim artar, kışın azalır (varsayım) */
const mevsim = (ay: number) => (ay >= 5 && ay <= 8 ? 1.3 : ay <= 1 || ay === 11 ? 0.9 : 1);

export function baslat(a: Ayar, t: number): Durum {
  return { t, top: a.toplamaM3 * 0.8, d2: a.depoM3 * 0.75, d1: a.depoM3 * 0.7, d3: a.depoM3 * 0.7, pompa: false, rfBekleme: 0 };
}

/** Benzetimi bir adım ilerletir; durumu yerinde değiştirir ve o adımın debilerini verir */
export function adim(d: Durum, a: Ayar, o: Olaylar): Akis {
  const dt = ADIM_DK / 60, C = a.depoM3, z = new Date(d.t);
  d.t += ADIM_DK * 60_000;
  let tasma = 0;
  // kaynak → biriktirme deposu (şamandıra dolunca keser)
  const qKaynak = Math.min(a.kaynakLs * 3.6 * (o.kaynakAz ? 0.25 : 1), Math.max(0, a.toplamaM3 - d.top) / dt);
  d.top += qKaynak * dt;
  // pompa kararı: DEP-0002 seviyesi RF ile; biriktirme deposu elektrotlarla korunur
  const d2y = yuzde(d.d2, C), topY = yuzde(d.top, a.toplamaM3);
  // pompa çıkış vanası ya da DEP-0002 giriş vanası kapalıysa pompa çıkışındaki basınç anahtarı pompayı durdurur
  const olmaz = o.enerjiKesik || o.pompaAriza || topY <= a.toplamaDurYuzde || !vanaAcik(o, 'd2Giris') || !vanaAcik(o, 'pompaCikis');
  if (d.pompa && (olmaz || (d2y >= a.pompaDurYuzde && !o.rfAriza))) d.pompa = false;
  else if (!d.pompa && !olmaz && d2y < a.pompaKalkYuzde && topY >= a.toplamaKalkYuzde) d.pompa = true;
  // RF sinyali yoksa dolu depoyu PLC yedeği durdurur
  if (d.pompa && o.rfAriza && d2y >= 99.5) { d.rfBekleme += ADIM_DK; if (d.rfBekleme >= a.yedekDurdurDk) { d.pompa = false; d.rfBekleme = 0; } } else if (!d.pompa) d.rfBekleme = 0;
  const qPompa = d.pompa ? Math.min(a.debiLs * 3.6, d.top / dt) : 0;
  d.top -= qPompa * dt;
  let kayip = o.terfiPatlak ? qPompa * 0.7 : 0;
  const qD2 = qPompa - kayip;
  d.d2 += qD2 * dt;
  if (d.d2 > C) { tasma += d.d2 - C; d.d2 = C; }
  // DEP-0002 → DEP-0001 ve DEP-0003: şamandıra %97'ye yaklaştıkça kısar
  const olu = C * 0.05;
  const ister = (v: number) => Math.min(a.dagitimLs * 3.6 * Math.min(1, Math.max(0, (C * 0.97 - v) / (C * 0.1))), Math.max(0, C - v) / dt);
  let q21 = vanaAcik(o, 'd2Cikis1') && vanaAcik(o, 'd1Giris') ? ister(d.d1) : 0, q23 = vanaAcik(o, 'd2Cikis3') && vanaAcik(o, 'd3Giris') ? ister(d.d3) : 0;
  const verilebilir = Math.max(0, d.d2 - olu) / dt;
  if (q21 + q23 > verilebilir) { const k = verilebilir / (q21 + q23 || 1); q21 *= k; q23 *= k; }
  d.d2 -= (q21 + q23) * dt; d.d1 += q21 * dt; d.d3 += q23 * dt;
  // köy: tüketim iki depoya yarı yarıya (varsayım); depo biterse eksik kalır
  const saatlik = (a.nufus * a.kisiBasiL) / 1000 / 24 * PROFIL[z.getHours()] * mevsim(z.getMonth()) * o.tuketimCarpani;
  const cek = (v: number, istek: number) => Math.min(istek, Math.max(0, v - olu) / dt);
  const sizinti = o.sebekeKacak ? 3 : 0;
  const koy1 = vanaAcik(o, 'd1Cikis') ? cek(d.d1, saatlik / 2) : 0; d.d1 -= koy1 * dt;
  const kacak = vanaAcik(o, 'd1Cikis') ? cek(d.d1, sizinti) : 0; d.d1 -= kacak * dt; kayip += kacak;
  const koy3 = vanaAcik(o, 'd3Cikis') ? cek(d.d3, saatlik / 2) : 0; d.d3 -= koy3 * dt;
  // dip tahliye: açık vana depoyu dibine kadar boşaltır
  let tahliye = 0;
  for (const k of ['d2', 'd1', 'd3'] as const) if (vanaAcik(o, `${k}Tahliye` as VanaId)) { const q = Math.min(TAHLIYE_LS * 3.6, d[k] / dt); d[k] -= q * dt; tahliye += q; }
  return { qKaynak, qPompa, qD2, q21, q23, koy1, koy3, eksik: saatlik - koy1 - koy3, kayip, tasma, kw: d.pompa ? pompaKw(a) : 0, tahliye };
}

// ── Geçmiş: seçilen dönemin saat saat kaydı ──
export interface Saatlik { t: number; top: number; d1: number; d2: number; d3: number; pompaDk: number; basilan: number; koy: number; eksik: number; kayip: number; tasma: number; kwh: number; kalkis: number }
export type OlayTuru = 'enerji' | 'pompa' | 'rf' | 'patlak' | 'kacak';
export interface Olay { t: number; bitis: number; tur: OlayTuru; metin: string }
export const OLAY_AD: Record<OlayTuru, string> = { enerji: 'Elektrik kesintisi', pompa: 'Pompa arızası', rf: 'RF sinyali yok', patlak: 'Terfi hattı patlağı', kacak: 'Şebekede kaçak' };
const ALAN: Record<OlayTuru, keyof Olaylar> = { enerji: 'enerjiKesik', pompa: 'pompaAriza', rf: 'rfAriza', patlak: 'terfiPatlak', kacak: 'sebekeKacak' };
/** tür, güne düşme olasılığı, en az ve en çok süre (saat) — ÖRNEK sıklıklar */
const SIKLIK: [OlayTuru, number, number, number][] = [['enerji', 1 / 14, 1, 5], ['pompa', 1 / 110, 5, 24], ['rf', 1 / 75, 4, 16], ['patlak', 1 / 170, 4, 10], ['kacak', 1 / 55, 20, 60]];
const karma = (n: number) => { let x = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); x = Math.imul(x ^ (x >>> 12), 0x297a2d39); return ((x ^ (x >>> 15)) >>> 0) / 4294967296; };

/** Takvim gününe bağlı örnek olaylar: aynı gün hep aynı olayı verir */
export function olayPlani(bas: number, son: number): Olay[] {
  const out: Olay[] = [];
  for (const g = new Date(new Date(bas).setHours(0, 0, 0, 0)); g.getTime() < son; g.setDate(g.getDate() + 1)) {
    const no = g.getFullYear() * 10_000 + (g.getMonth() + 1) * 100 + g.getDate();
    SIKLIK.forEach(([tur, olasilik, az, cok], i) => {
      if (karma(no * 7 + i) >= olasilik) return;
      const t = g.getTime() + Math.floor(karma(no * 11 + i) * 22) * 3_600_000;
      const sure = az + Math.floor(karma(no * 13 + i) * (cok - az + 1));
      if (t >= bas && t < son) out.push({ t, bitis: t + sure * 3_600_000, tur, metin: `${OLAY_AD[tur]} (${sure} saat)` });
    });
  }
  return out.sort((x, y) => x.t - y.t);
}

export interface Gecmis { saatler: Saatlik[]; olaylar: Olay[]; durum: Durum }
export function gecmisUret(a: Ayar, bas: number, son: number): Gecmis {
  const olaylar = olayPlani(bas, son), d = baslat(a, bas), saatler: Saatlik[] = [], dt = ADIM_DK / 60;
  let sira = 0, acik: Olay[] = [], k: Saatlik | null = null;
  while (d.t < son) {
    const t = d.t;
    while (sira < olaylar.length && olaylar[sira].t <= t) acik.push(olaylar[sira++]);
    if (acik.length) acik = acik.filter(o => o.bitis > t);
    const o = { ...OLAY_YOK };
    for (const x of acik) (o as unknown as Record<string, boolean>)[ALAN[x.tur]] = true;
    const saatBasi = Math.floor(t / 3_600_000) * 3_600_000;
    if (!k || k.t !== saatBasi) { k = { t: saatBasi, top: 0, d1: 0, d2: 0, d3: 0, pompaDk: 0, basilan: 0, koy: 0, eksik: 0, kayip: 0, tasma: 0, kwh: 0, kalkis: 0 }; saatler.push(k); }
    const once = d.pompa, x = adim(d, a, o);
    if (d.pompa && !once) k.kalkis++;
    if (d.pompa) k.pompaDk += ADIM_DK;
    k.basilan += x.qPompa * dt; k.koy += (x.koy1 + x.koy3) * dt; k.eksik += x.eksik * dt; k.kayip += x.kayip * dt; k.tasma += x.tasma; k.kwh += x.kw * dt;
    k.top = yuzde(d.top, a.toplamaM3); k.d1 = yuzde(d.d1, a.depoM3); k.d2 = yuzde(d.d2, a.depoM3); k.d3 = yuzde(d.d3, a.depoM3);
  }
  return { saatler, olaylar, durum: d };
}
/** Geçmişin başladığı gün: geçen yılın ilk günü ("Geçen yıl" raporu dolu gelsin) */
export const gecmisBasi = (simdi: number) => new Date(new Date(simdi).getFullYear() - 1, 0, 1).getTime();
