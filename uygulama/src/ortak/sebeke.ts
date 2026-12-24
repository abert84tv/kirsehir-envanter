// Şebeke (kollektör / içme suyu) projesini programa kendiliğinden yükler:
//   çizim (DXF / KML / KMZ, NetCAD çıktısı) + NetCAD hesap tablosu (PDF) → her boru parçası için hat, bacalar ve vanalar.
// Eşleştirme parça uzunluğu ve ağ yapısına (1 noktasından dallanma) göre yapılır; nokta numarası yazıları varsa ipucu olarak kullanılır.
// Parça numaraları her hatta yeniden başlar (Hat 1'in 2-3'ü ile Hat 2'nin 2-3'ü farklı borulardır), bu yüzden her hat kendi ağacında eşleşir.
import { uzunluk } from './hat';
import type { DosyaIcerik, DosyaNokta } from './netcad';

// ── 1. PDF'ten satırlar
export interface PdfHucre { t: string; x: number; g: number }
export interface PdfSatir { sayfa: number; y: number; hucreler: PdfHucre[] }
export async function pdfSatirlari(dosya: Blob): Promise<PdfSatir[]> {
  const pdfjs = await import('pdfjs-dist');
  const isci = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = isci;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await dosya.arrayBuffer()), isEvalSupported: false, disableFontFace: true, useSystemFonts: false }).promise;
  const out: PdfSatir[] = [];
  for (let s = 1; s <= doc.numPages; s++) {
    const sayfa = await doc.getPage(s);
    const ic = await sayfa.getTextContent();
    const ogeler = (ic.items as { str: string; transform: number[]; width: number }[]).filter(o => o.str?.trim()).map(o => ({ t: o.str.trim(), x: o.transform[4], y: o.transform[5], g: o.width }));
    ogeler.sort((a, b) => b.y - a.y || a.x - b.x);
    for (const o of ogeler) {
      const sat = out.find(r => r.sayfa === s && Math.abs(r.y - o.y) < 3);
      if (sat) sat.hucreler.push({ t: o.t, x: o.x, g: o.g }); else out.push({ sayfa: s, y: o.y, hucreler: [{ t: o.t, x: o.x, g: o.g }] });
    }
  }
  void doc.destroy(); // yazı tipleri ve işçi serbest kalsın
  // PDF kelimeleri ayrı parçalar olarak verebilir ("PE", "10", "atü"): aralarında bir boşluk kadar mesafe olanlar birleşir
  for (const r of out) {
    r.hucreler.sort((a, b) => a.x - b.x);
    const b: PdfHucre[] = [];
    for (const h of r.hucreler) { const o = b[b.length - 1]; if (o && h.x - (o.x + o.g) < 3.2 && !(sayiOku(o.t) != null && sayiOku(h.t) != null)) { o.t = `${o.t} ${h.t}`; o.g = h.x + h.g - o.x; } else b.push({ ...h }); }
    r.hucreler = b;
  }
  return out;
}

// ── 2. Hesap tablosu
export type Rol = 'uzunluk' | 'cap' | 'zemin' | 'piyezo' | 'basinc';
export const ROL_AD: Record<Rol, string> = { uzunluk: 'Uzunluk (m)', cap: 'Çap (mm)', zemin: 'Zemin kotu (m)', piyezo: 'Piyezometre kotu (m)', basinc: 'İşletme basıncı (m)' };
export interface Sutun { ad: string; x: number; ornek: string }
export interface TabloParca { grup: string; bas: string; son: string; degerler: (number | null)[]; metin: string }
export interface HesapTablosu { sutunlar: Sutun[]; parcalar: TabloParca[]; roller: Partial<Record<Rol, number>>; malzeme: string }

const sayiOku = (t: string): number | null => {
  let s = t.replace(/\s/g, '');
  if (!/^-?[\d.,]+$/.test(s)) return null;
  if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (s.includes(',')) s = s.replace(',', '.');
  const v = parseFloat(s); return Number.isFinite(v) ? v : null;
};
const PARCA = /^([A-Za-z]{0,2}\d+[A-Za-z]?)\s*[-–—]\s*([A-Za-z]{0,2}\d+[A-Za-z]?)$/;
const grupAdi = (t: string) => { const m = t.match(/\bHAT\s*[-–.:]?\s*(\d+|[IVX]+)\b/i); return m ? `Hat ${m[1].toUpperCase()}` : null; };

export function hesapTablosuCoz(satirlar: PdfSatir[]): HesapTablosu {
  // Parça hücresi: "2-3" ya da "2", "-", "3" art arda
  const veri: { s: PdfSatir; bas: string; son: string; sayilar: PdfHucre[]; metin: string[]; grup: string }[] = [];
  let grup = '';
  const basliklar: PdfSatir[] = [];
  for (const s of satirlar) {
    const h = s.hucreler; let bas = '', son = '', atla = new Set<number>();
    for (let i = 0; i < h.length && !bas; i++) {
      const m = h[i].t.match(PARCA);
      if (m) { bas = m[1]; son = m[2]; atla = new Set([i]); }
      else if (i + 2 < h.length && /^[A-Za-z]{0,2}\d+[A-Za-z]?$/.test(h[i].t) && /^[-–—]$/.test(h[i + 1].t) && /^[A-Za-z]{0,2}\d+[A-Za-z]?$/.test(h[i + 2].t)) { bas = h[i].t; son = h[i + 2].t; atla = new Set([i, i + 1, i + 2]); }
    }
    const tum = h.map(x => x.t).join(' ');
    if (!bas) { const g = grupAdi(tum); if (g) grup = g; else if (h.filter(x => sayiOku(x.t) == null).length >= 3) basliklar.push(s); continue; }
    const sayilar = h.filter((x, i) => !atla.has(i) && sayiOku(x.t) != null);
    if (sayilar.length < 1) continue;
    const g = grupAdi(tum); if (g) grup = g;
    veri.push({ s, bas, son, sayilar, metin: h.filter((x, i) => !atla.has(i) && sayiOku(x.t) == null && !grupAdi(x.t)).map(x => x.t), grup });
  }
  // Sütunlar: sayı hücrelerinin orta noktaları 14 px içinde kümelenir
  const merkezler = veri.flatMap(v => v.sayilar.map(c => c.x + c.g / 2)).sort((a, b) => a - b);
  const kumeler: number[][] = [];
  for (const m of merkezler) { const k = kumeler[kumeler.length - 1]; if (k && m - k[k.length - 1] < 14) k.push(m); else kumeler.push([m]); }
  const esik = Math.max(1, veri.length * 0.3);
  const xs = kumeler.filter(k => k.length >= esik).map(k => k.reduce((a, b) => a + b, 0) / k.length);
  const sutunlar: Sutun[] = xs.map((x, i) => {
    const ad = basliklar.flatMap(b => b.hucreler.filter(c => Math.abs(c.x + c.g / 2 - x) < 28 || (c.x - 4 <= x && x <= c.x + c.g + 4)).map(c => c.t));
    const ornek = veri.map(v => v.sayilar.find(c => Math.abs(c.x + c.g / 2 - x) < 14)?.t).find(Boolean) || '';
    return { ad: [...new Set(ad)].join(' ').replace(/\s+/g, ' ').trim() || `Sütun ${i + 1}`, x, ornek };
  });
  const parcalar: TabloParca[] = veri.map(v => ({
    grup: v.grup || 'Hat 1', bas: v.bas, son: v.son, metin: v.metin.join(' '),
    degerler: xs.map(x => { const c = v.sayilar.find(c => Math.abs(c.x + c.g / 2 - x) < 14); return c ? sayiOku(c.t) : null; })
  }));
  const roller = rolTahmin(sutunlar, parcalar);
  const malzeme = (veri.flatMap(v => v.metin).find(t => /\b(PE|PVC|HDPE|DUKT|ÇELİK|CTP|PN\s*\d+|\d+\s*at[üu])\b/i.test(t)) || '');
  return { sutunlar, parcalar, roller, malzeme };
}
const CAPLAR = [20, 25, 32, 40, 50, 63, 75, 90, 110, 125, 140, 160, 180, 200, 225, 250, 280, 315, 355, 400, 450, 500];
export function rolTahmin(sutunlar: Sutun[], parcalar: TabloParca[]): Partial<Record<Rol, number>> {
  const r: Partial<Record<Rol, number>> = {};
  const bul = (re: RegExp, haric: number[] = []) => sutunlar.findIndex((s, i) => !haric.includes(i) && re.test(s.ad.toLocaleLowerCase('tr')));
  const ata = (rol: Rol, i: number) => { if (i >= 0 && !Object.values(r).includes(i)) r[rol] = i; };
  ata('piyezo', bul(/piyez|piez|hidrolik|enerji çiz/));
  ata('zemin', bul(/zemin|arazi|toprak/));
  ata('basinc', bul(/basın|basin|işletme|isletme|\bp\b/));
  ata('cap', bul(/çap|^cap|\bcap\b|ø|\bdn\b|\bd\s*\(mm\)|anma/));
  ata('uzunluk', bul(/uzun|boy\b|\bl\s*\(m\)|^l$|mesafe/));
  // Başlık yoksa değerlere bakarak: çap standart boru çaplarından, uzunluk ilk ondalıklı sütun
  const sutunDeger = (i: number) => parcalar.map(p => p.degerler[i]).filter((v): v is number => v != null);
  if (r.cap == null) { const i = sutunlar.findIndex((_, i) => !Object.values(r).includes(i) && sutunDeger(i).length > 0 && sutunDeger(i).every(v => CAPLAR.includes(v))); ata('cap', i); }
  if (r.uzunluk == null) { const i = sutunlar.findIndex((_, i) => !Object.values(r).includes(i) && sutunDeger(i).some(v => !Number.isInteger(v)) && sutunDeger(i).every(v => v > 0 && v < 5000)); ata('uzunluk', i); }
  return r;
}
export const deger = (p: TabloParca, t: HesapTablosu, rol: Rol) => { const i = t.roller[rol]; return i == null ? null : p.degerler[i] ?? null; };

// ── 3. Çizimle eşleştirme
export type Kalite = 'tam' | 'yakin' | 'kesildi' | 'etiket' | 'yok';
export const KALITE_AD: Record<Kalite, string> = { tam: 'Uzunluk tutuyor', yakin: 'Uzunluk yakın', kesildi: 'Uzun çizgiden kesildi', etiket: 'Nokta yazılarından', yok: 'Çizimde bulunamadı' };
export interface ProjeParca { grup: string; bas: string; son: string; uzunluk: number | null; cap: number | null; zemin: number | null; piyezo: number | null; basinc: number | null; noktalar: [number, number][]; kalite: Kalite; fark: number | null; cizgi: number | null; /** tablodaki sırası (elle eşleştirme için) */ sira?: number }
type Nk = [number, number];
const m = (a: Nk, b: Nk) => uzunluk([a, b]);
/** Çizginin başından L metre ileriye kadar olan kısmı ve kalanı */
function kes(n: Nk[], L: number): [Nk[], Nk[]] {
  let d = 0; const bas: Nk[] = [n[0]];
  for (let i = 1; i < n.length; i++) {
    const p = m(n[i - 1], n[i]);
    if (d + p >= L) { const t = p ? (L - d) / p : 0; const c: Nk = [n[i - 1][0] + (n[i][0] - n[i - 1][0]) * t, n[i - 1][1] + (n[i][1] - n[i - 1][1]) * t]; bas.push(c); return [bas, [c, ...n.slice(i)]]; }
    d += p; bas.push(n[i]);
  }
  return [bas, [n[n.length - 1]]];
}
interface Kenar { id: number; n: Nk[]; boy: number; kaynak: number }

export function eslestir(cizgiler: Nk[][], parcalar: { grup: string; bas: string; son: string; uzunluk: number | null }[], o: { kok?: Nk | null; etiketler?: { ad: string; lat: number; lon: number }[]; tolerans?: number } = {}): ProjeParca[] {
  const TOL = o.tolerans ?? 3;
  const gruplar = [...new Set(parcalar.map(p => p.grup))];
  const sonuc = new Map<string, ProjeParca>();
  // Uç noktalar
  const uclar: Nk[] = cizgiler.flatMap(c => [c[0], c[c.length - 1]]);
  const derece = (p: Nk) => uclar.filter(u => m(u, p) < TOL).length;
  // Kök adayları: depoya en yakın uç, yoksa tek bağlı uçlar
  let kokler = uclar.filter(u => derece(u) === 1);
  if (o.kok) { const y = [...uclar].sort((a, b) => m(a, o.kok!) - m(b, o.kok!))[0]; if (y && m(y, o.kok) < 400) kokler = [y, ...kokler.filter(k => m(k, y) > TOL)]; }
  const etiket = (ad: string) => o.etiketler?.find(e => e.ad.replace(/^(P|N|K|NOKTA)\s*/i, '').toUpperCase() === ad.toUpperCase());
  for (const g of gruplar) {
    const gp = parcalar.filter(p => p.grup === g);
    const kokAd = (() => { const sonlar = new Set(gp.map(p => p.son)); return gp.find(p => !sonlar.has(p.bas))?.bas || gp[0]?.bas; })();
    let enIyi: { puan: number; esles: Map<string, ProjeParca> } | null = null;
    for (const kok of kokler.slice(0, 40)) {
      const kenarlar: Kenar[] = cizgiler.map((n, i) => ({ id: i, n, boy: uzunluk(n), kaynak: i }));
      let sira = kenarlar.length;
      const konum = new Map<string, Nk>([[kokAd, kok]]);
      const esles = new Map<string, ProjeParca>();
      const kuyruk = [kokAd]; let puan = 0;
      while (kuyruk.length) {
        const dug = kuyruk.shift()!; const p0 = konum.get(dug)!;
        for (const p of gp.filter(x => (x.bas === dug && !konum.has(x.son)) || (x.son === dug && !konum.has(x.bas)))) {
          const ileri = p.bas === dug; const hedef = ileri ? p.son : p.bas; const L = p.uzunluk;
          // Bu düğümden çıkan kullanılmamış çizgiler (uç bu düğümdeyse yönlendir)
          // Çizimde uçlar tam birleşmemiş olabilir (NetCAD'de birkaç metre boşluk): önce yakın, bulunmazsa 15 m içindeki uçlar
          const ucBul = (t: number) => kenarlar.map(k => { const d0 = m(k.n[0], p0), d1 = m(k.n[k.n.length - 1], p0); return { k, ters: d1 < d0, uc: Math.min(d0, d1) < t, bosluk: Math.min(d0, d1) }; }).filter(a => a.uc);
          const aday = ucBul(Math.max(TOL, 15));
          let sec: { n: Nk[]; kalite: Kalite; fark: number | null; kaynak: number } | null = null;
          const et = etiket(hedef);
          if (L != null && aday.length) {
            const sirali = aday.map(a => ({ ...a, fark: Math.abs(a.k.boy - L) / Math.max(L, 1) })).sort((a, b) => {
              const eA = et ? m(a.ters ? a.k.n[0] : a.k.n[a.k.n.length - 1], [et.lat, et.lon]) : 0, eB = et ? m(b.ters ? b.k.n[0] : b.k.n[b.k.n.length - 1], [et.lat, et.lon]) : 0;
              return (a.fark + eA / 500 + a.bosluk / 200) - (b.fark + eB / 500 + b.bosluk / 200);
            });
            const a = sirali[0];
            const n = a.ters ? [...a.k.n].reverse() : a.k.n;
            if (a.fark <= 0.02 || Math.abs(a.k.boy - L) <= 1) sec = { n, kalite: 'tam', fark: a.k.boy - L, kaynak: a.k.kaynak };
            else if (a.k.boy > L * 1.02 && aday.every(x => Math.abs(x.k.boy - L) / L > 0.1)) {
              // Uzun çizgi birden çok parçayı taşıyor: L metresi kesilir, kalan yeni kenar olur
              const uzun = aday.filter(x => x.k.boy > L).sort((x, y) => x.k.boy - y.k.boy)[0];
              const nn = uzun.ters ? [...uzun.k.n].reverse() : uzun.k.n; const [bas, kalan] = kes(nn, L);
              sec = { n: bas, kalite: 'kesildi', fark: 0, kaynak: uzun.k.kaynak };
              kenarlar.push({ id: sira++, n: kalan, boy: uzunluk(kalan), kaynak: uzun.k.kaynak }); kenarlar.splice(kenarlar.indexOf(uzun.k), 1);
            } else if (a.fark <= 0.1) sec = { n, kalite: 'yakin', fark: a.k.boy - L, kaynak: a.k.kaynak };
            if (sec && sec.kalite !== 'kesildi') kenarlar.splice(kenarlar.findIndex(k => k.n === a.k.n), 1);
          } else if (L == null && aday.length === 1) { const a = aday[0]; sec = { n: a.ters ? [...a.k.n].reverse() : a.k.n, kalite: 'yakin', fark: null, kaynak: a.k.kaynak }; kenarlar.splice(kenarlar.indexOf(a.k), 1); }
          if (!sec && et) sec = { n: [p0, [et.lat, et.lon]], kalite: 'etiket', fark: L != null ? m(p0, [et.lat, et.lon]) - L : null, kaynak: -1 };
          if (!sec) continue;
          if (m(sec.n[0], p0) > 0.05) sec.n = [p0, ...sec.n];
          const son = sec.n[sec.n.length - 1];
          konum.set(hedef, son); kuyruk.push(hedef);
          const nokta = ileri ? sec.n : [...sec.n].reverse();
          esles.set(`${p.bas}-${p.son}`, { grup: g, bas: p.bas, son: p.son, uzunluk: L, cap: null, zemin: null, piyezo: null, basinc: null, noktalar: nokta.map(q => [+q[0].toFixed(7), +q[1].toFixed(7)]), kalite: sec.kalite, fark: sec.fark, cizgi: sec.kaynak });
          puan += sec.kalite === 'tam' ? 3 : sec.kalite === 'kesildi' ? 2 : 1;
        }
      }
      if (!enIyi || puan > enIyi.puan) enIyi = { puan, esles };
      if (enIyi.esles.size === gp.length && kok === kokler[0]) break;
    }
    for (const p of gp) {
      const e = enIyi?.esles.get(`${p.bas}-${p.son}`);
      sonuc.set(`${g}|${p.bas}-${p.son}`, e || { grup: g, bas: p.bas, son: p.son, uzunluk: p.uzunluk, cap: null, zemin: null, piyezo: null, basinc: null, noktalar: [], kalite: 'yok', fark: null, cizgi: null });
    }
  }
  return parcalar.map(p => sonuc.get(`${p.grup}|${p.bas}-${p.son}`)!);
}

// ── 4. Baca ve vanalar: çizimdeki nokta ya da yazılardan
export interface ProjeNokta { tur: 'baca' | 'vana'; ad: string; lat: number; lon: number; yaklasik: boolean; parca: string; grup: string; cap: number | null }
const BACA_VANA = /baca|vana|vantuz|tahliye|hidrant|yangın|\bBV\b|\bV\s*\d+\b|\bB\s*\d+\b/i;
export function bacaVanaBul(ic: DosyaIcerik, parcalar: ProjeParca[]): ProjeNokta[] {
  const adaylar: { ad: string; lat: number; lon: number; yazi: boolean; katman: string }[] = [
    ...ic.noktalar.filter((n: DosyaNokta) => BACA_VANA.test(n.ad) || BACA_VANA.test(n.katman)).map(n => ({ ad: n.ad, lat: n.lat, lon: n.lon, yazi: false, katman: n.katman })),
    ...ic.yazilar.filter(y => BACA_VANA.test(y.metin) || BACA_VANA.test(y.katman)).map(y => ({ ad: y.metin, lat: y.lat, lon: y.lon, yazi: true, katman: y.katman }))
  ];
  const out: ProjeNokta[] = [];
  for (const a of adaylar) {
    const tur: 'baca' | 'vana' = /vana|vantuz|tahliye|hidrant|yangın|\bBV\b|\bV\s*\d/i.test(`${a.ad} ${a.katman}`) ? 'vana' : 'baca';
    // En yakın boruya oturt (yazı noktası borunun yanındadır)
    let en: { d: number; p: Nk; pr: ProjeParca } | null = null;
    for (const pr of parcalar) for (let i = 1; i < pr.noktalar.length; i++) { const q = izdus([a.lat, a.lon], pr.noktalar[i - 1], pr.noktalar[i]); const d = m(q, [a.lat, a.lon]); if (!en || d < en.d) en = { d, p: q, pr }; }
    const otur = en && en.d < 20;
    const p: Nk = otur ? en!.p : [a.lat, a.lon];
    if (out.some(x => x.tur === tur && m([x.lat, x.lon], p) < 2)) continue;
    out.push({ tur, ad: a.ad.slice(0, 40), lat: +p[0].toFixed(7), lon: +p[1].toFixed(7), yaklasik: a.yazi || !otur, parca: en && otur ? `${en.pr.grup} · ${en.pr.bas}-${en.pr.son}` : '', grup: en && otur ? en.pr.grup : '', cap: en && otur ? en.pr.cap : null });
  }
  return out;
}
function izdus(p: Nk, a: Nk, b: Nk): Nk {
  const k = Math.cos(p[0] * Math.PI / 180); const ax = a[1] * k, ay = a[0], bx = b[1] * k, by = b[0], px = p[1] * k, py = p[0];
  const dx = bx - ax, dy = by - ay; const L = dx * dx + dy * dy; const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
  return [ay + dy * t, (ax + dx * t) / k];
}

// ── 5. Kayda hazırlık
const sy = (v: number | null, k = 3) => (v == null ? null : v.toFixed(k));
export function parcaAciklama(p: ProjeParca, malzeme: string) {
  const kot = [p.zemin != null && `zemin kotu ${sy(p.zemin)} m`, p.piyezo != null && `piyezometre kotu ${sy(p.piyezo)} m`, p.basinc != null && `işletme basıncı ${sy(p.basinc)} m`].filter(Boolean).join(', ');
  return [p.cap != null && `Ø${p.cap} mm`, malzeme, p.grup, p.son ? `${p.bas}-${p.son} parçası` : p.bas, p.uzunluk != null ? `${sy(p.uzunluk)} m` : `${uzunluk(p.noktalar).toFixed(1)} m (çizimden)`, kot && (p.son ? `${p.son} noktası: ${kot}` : kot)].filter(Boolean).join(' · ');
}
/** Aynı parça zaten kayıtlıysa (aynı hat grubu ve parça numarası) yeniden eklenmez */
export const parcaVarMi = (aciklamalar: string[], p: ProjeParca) => (p.son ? aciklamalar.some(a => a.includes(`${p.grup} · ${p.bas}-${p.son} parçası`) || (a.includes(` ${p.bas}-${p.son} parçası`) && a.includes(p.grup))) : aciklamalar.some(a => a.includes(`${p.grup} · ${p.bas} ·`)));
/** İki hatta da aynı çizgiye oturan ortak parça (ör. depodan çıkan 1-2) tek kayıt olur: "Hat 1 + Hat 2" */
export function ortakBirlestir(p: ProjeParca[]): ProjeParca[] {
  const out: ProjeParca[] = [];
  for (const x of p) {
    const ayni = x.noktalar.length > 1 ? out.find(y => y.bas === x.bas && y.son === x.son && ((x.cizgi != null && x.cizgi >= 0 && y.cizgi === x.cizgi && Math.abs(uzunluk(x.noktalar) - uzunluk(y.noktalar)) < 1) || ayniCizgi(x.noktalar, y.noktalar))) : null;
    if (ayni) { if (!ayni.grup.split(' + ').includes(x.grup)) ayni.grup = `${ayni.grup} + ${x.grup}`; } else out.push({ ...x });
  }
  return out;
}
const ayniCizgi = (a: Nk[], b: Nk[]) => a.length === b.length && (a.every((q, i) => m(q, b[i]) < 0.5) || a.every((q, i) => m(q, b[b.length - 1 - i]) < 0.5));
