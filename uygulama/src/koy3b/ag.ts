// KÖY SU AĞI — envanterdeki tesislerin birbirine bağlantısından (kuyu → depo, cazibeli kaynak → depo, depo → depo)
// köyün su sistemini kurar. Bağlantı tesis kaydında tutulur (d.baglanti: [{ hedef: tesis kodu, tur }]); hat çizilmişse güzergâh
// hattan, çizilmemişse kuş uçuşu alınır. Boş ölçüler varsayımla doldurulur ve her varsayım listede yazılır.
import { uzunluk } from '@/ortak/hat';
import { norm } from '@/lib/bicim';
import type { Hat, Tesis } from '@/lib/tipler';

export type BagTur = 'terfi' | 'cazibe' | 'isale';
export const BAG_TUR: Record<BagTur, { ad: string; aciklama: string }> = {
  terfi: { ad: 'Terfi (pompayla)', aciklama: 'Kuyudaki ya da depodaki pompa suyu basar' },
  cazibe: { ad: 'Cazibe (kendiliğinden)', aciklama: 'Kaynaktan aşağıya kendiliğinden akar' },
  isale: { ad: 'İsale (depodan depoya)', aciklama: 'Depodan diğer depoya cazibeyle gider' }
};
export interface Baglanti { hedef: string; tur: BagTur }
export type DepoTip = 'prefabrik' | 'gomulu' | 'betonarme';
export const DEPO_TIP: Record<DepoTip, string> = {
  prefabrik: 'Toprak üstü prefabrik + vana odası',
  gomulu: 'Gömülü betonarme + üstünde manevra odası',
  betonarme: 'Toprak üstü betonarme + vana odası'
};
/** 3B parça seçenekleri (tesis kaydında d.maket; boşsa yapı tipinden gelir) */
export type OdaTip = 'yok' | 'vana' | 'manevra';
export const ODA_TIP: Record<OdaTip, string> = { yok: 'Oda yok', vana: 'Yanında vana odası', manevra: 'Üstünde manevra odası' };
export interface MaketSecim { oda: OdaTip; /** kuyu: 3,0 × 2,0 m prefabrik pompa kabini */ kabin: boolean; cit: boolean; ges: boolean; /** kaynak: topraktan kaynayan göz sayısı */ kaynakGoz: number; kaptaj: boolean }
export function maketSecim(t: Tesis, depoTip: DepoTip = 'prefabrik'): MaketSecim {
  const m = (t.d?.maket && typeof t.d.maket === 'object' ? t.d.maket : {}) as Partial<MaketSecim>;
  const oda: OdaTip = m.oda && m.oda in ODA_TIP ? m.oda : depoTip === 'gomulu' ? 'manevra' : 'vana';
  return { oda, kabin: m.kabin ?? true, cit: m.cit ?? true, ges: m.ges ?? false, kaynakGoz: Math.max(1, Math.min(5, Number(m.kaynakGoz) || 3)), kaptaj: m.kaptaj ?? true };
}
/** 3B sayfasında seçili tesisin henüz kaydedilmemiş görünümü */
export interface Taslak { kod: string; yapiTip?: DepoTip; gozSayisi?: number; gozHacim?: number; maket: Partial<MaketSecim> }
/** Taslağı tesis kaydına uygular. Göz SAYISI değişince kayıtlı hacim korunur (bir göz = hacim / sayı);
 *  toplam hacim yalnız "bir göz" hacmi açıkça seçilince değişir. */
export function taslakUygula(t: Tesis, x: Taslak | null): Tesis {
  if (!x || x.kod !== t.kod) return t;
  const d: Record<string, unknown> = { ...t.d, maket: { ...((t.d?.maket as object) || {}), ...x.maket } };
  if (x.yapiTip) d.yapiTip = x.yapiTip;
  const sayisi = x.gozSayisi ?? (Number(t.d?.gozSayisi) || 0);
  if (x.gozHacim) {
    const n = sayisi || 1;
    d.gozSayisi = n; d.gozHacim = x.gozHacim; d.hacim = n * x.gozHacim;
  } else if (x.gozSayisi) {
    const toplam = Number(String(t.d?.hacim ?? '').replace(',', '.')) || (Number(t.d?.gozSayisi) || 0) * (Number(t.d?.gozHacim) || 0);
    d.gozSayisi = x.gozSayisi;
    if (toplam > 0) { d.hacim = toplam; d.gozHacim = Math.round((toplam / x.gozSayisi) * 100) / 100; }
  }
  return { ...t, d };
}
/** `kaynak` → `hedef` bağlantısı eklenirse depolar birbirine su veren bir döngü oluşur mu? */
export function donguOlur(tesisler: Tesis[], kaynak: string, hedef: string): boolean {
  const kodla = new Map(tesisler.map(t => [t.kod, t]));
  const gorulen = new Set<string>(), yigin = [hedef];
  while (yigin.length) {
    const k = yigin.pop()!;
    if (k === kaynak) return true;
    if (gorulen.has(k)) continue;
    gorulen.add(k);
    const t = kodla.get(k);
    if (t) for (const b of baglantilar(t)) yigin.push(b.hedef);
  }
  return false;
}
/** Ağa giren tesis türleri */
export const AG_TURLERI = ['kuyu', 'memba', 'depo'] as const;
export type AgTur = (typeof AG_TURLERI)[number];
export const agTuru = (t: Tesis): t is Tesis & { tur: AgTur } => (AG_TURLERI as readonly string[]).includes(t.tur);
/** Bu tesisten çıkan bağlantılar için varsayılan tür */
export const varsayilanTur = (t: Tesis): BagTur => (t.tur === 'kuyu' ? 'terfi' : t.tur === 'memba' ? 'cazibe' : 'isale');

const sayi = (v: unknown): number | null => { if (v == null || v === '') return null; const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null; };
/** Tesis kaydındaki bağlantılar (bozuk satırlar atlanır) */
export function baglantilar(t: Tesis): Baglanti[] {
  const l = t.d?.baglanti;
  if (!Array.isArray(l)) return [];
  return l.filter((b): b is Baglanti => !!b && typeof (b as Baglanti).hedef === 'string' && ['terfi', 'cazibe', 'isale'].includes((b as Baglanti).tur));
}
/** Bağlantı listesini güncellenmiş tesis olarak verir (kayıt için) */
export const baglantiYaz = (t: Tesis, l: Baglanti[]): Tesis => ({ ...t, d: { ...t.d, baglanti: l } });

export type LL = [number, number];
export interface Dugum {
  kod: string; tur: AgTur; tesis: Tesis; konum: LL; koy: string; ilce: string;
  /** depo */ hacimM3: number; gozSayisi: number; depoTip: DepoTip; nufus: number | null;
  /** kuyu ve kaynak */ debiLs: number; hmM: number; motorKw: number;
  /** 3B parça seçenekleri */ maket: MaketSecim; gozHacim: number;
  /** bu düğümün ölçülerinden hangileri varsayım */ varsayim: string[];
}
export interface Kenar { kaynak: string; hedef: string; tur: BagTur; yol: LL[]; cizili: boolean; uzunlukM: number }
export interface KoyAgi {
  ilce: string; koy: string; dugumler: Dugum[]; kenarlar: Kenar[];
  /** köye su veren depolar (başka depoya su vermeyenler) */ koyeVeren: string[];
  nufus: number; nufusVarsayim: boolean;
  /** benzetim kurulabilir mi */ hazir: boolean; eksikler: string[]; varsayimlar: string[];
  /** köyün yüklenen şebeke projesi hatları: içme suyu şebekesi depoya bağlanır, kollektör (atık su) ayrı çizilir */
  sebekeler: SebekeHatti[];
  /** köye veren deponun çıkışından şebekenin en yakın noktasına bağlantı */ sebekeBag: { depo: string; yol: LL[]; mesafeM: number }[];
  /** şebeke ve kollektör hatları üstündeki kayıtlı baca ve vanalar (projeden yüklenen ya da elle girilen, gerçek konumunda) */
  bacalar: AgBaca[];
}
export interface AgBaca { kod: string; tur: 'baca' | 'vana'; konum: LL; atiksu: boolean }
export interface SebekeHatti { yol: LL[]; atiksu: boolean; depo: string | null; grup: string }
/** Kollektör, atık su, kanalizasyon hattı mı (adı ya da açıklamasından) */
export const atiksuMu = (h: Hat) => /kollekt|atık|atik|kanaliz|pis ?su|yağmur suyu/i.test(`${h.grup || ''} ${h.aciklama || ''}`);

export const VARSAYIM = { depoM3: 50, gozM3: 25, kuyuLs: 3, kuyuHm: 120, kaynakLs: 2, terfiLs: 3, terfiHm: 60, nufus: 300, verim: 0.62 };
const ELEKTRIK = ['ag', 'og', 'dc'], UC_PAYI_M = 150;
/** İki tesisi birleştiren kayıtlı su hattı (ilkinden ikinciye doğru); yoksa null */
export function hatBul(a: LL, b: LL, hatlar: Hat[]): LL[] | null {
  const aday: { n: LL[]; p: number }[] = [];
  for (const h of hatlar) {
    if (h.noktalar.length < 2 || ELEKTRIK.includes(h.tur)) continue;
    for (const n of [h.noktalar, [...h.noktalar].reverse()]) {
      const bas = uzunluk([a, n[0]]), son = uzunluk([b, n[n.length - 1]]);
      if (bas <= UC_PAYI_M && son <= UC_PAYI_M) aday.push({ n: n as LL[], p: bas + son });
    }
  }
  return aday.sort((x, y) => x.p - y.p)[0]?.n ?? null;
}

function dugumYap(t: Tesis & { tur: AgTur }): Dugum {
  const d = t.d || {}, v: string[] = [];
  let hacim = sayi(d.hacim), goz = sayi(d.gozSayisi), gozH = sayi(d.gozHacim);
  const tipHam = String(d.yapiTip || ''), depoTip: DepoTip = tipHam in DEPO_TIP ? (tipHam as DepoTip) : /prefabrik/i.test(String(d.malzeme || '')) ? 'prefabrik' : /göm|gom/i.test(String(d.malzeme || '')) ? 'gomulu' : 'prefabrik';
  if (t.tur === 'depo') {
    if (!hacim && goz && gozH) hacim = goz * gozH;
    if (!hacim) { hacim = VARSAYIM.depoM3; v.push(`hacim ${VARSAYIM.depoM3} m³`); }
    if (!goz) goz = Math.max(1, Math.round(hacim / (gozH || VARSAYIM.gozM3)));
    if (!(tipHam in DEPO_TIP) && !d.malzeme) v.push('yapı tipi prefabrik');
  }
  let debi = sayi(d.debi), hm = sayi(d.hm) ?? sayi(d.pompaHm), kw = sayi(d.motor);
  if (t.tur === 'kuyu') {
    if (!debi) { debi = VARSAYIM.kuyuLs; v.push(`debi ${VARSAYIM.kuyuLs} L/s`); }
    if (!hm) { hm = VARSAYIM.kuyuHm; v.push(`basma yüksekliği ${VARSAYIM.kuyuHm} m`); }
    if (!kw) kw = Math.round((9.81 * debi * hm) / 1000 / VARSAYIM.verim * 10) / 10;
  }
  if (t.tur === 'memba' && !debi) { debi = VARSAYIM.kaynakLs; v.push(`debi ${VARSAYIM.kaynakLs} L/s`); }
  // depoda ya da kaynakta pompa: "terfi" bağlantısı varsa debi ve basma yüksekliği gerekir
  if (t.tur !== 'kuyu' && baglantilar(t).some(b => b.tur === 'terfi')) {
    if (!debi) { debi = VARSAYIM.terfiLs; v.push(`pompa debisi ${VARSAYIM.terfiLs} L/s`); }
    if (!hm) { hm = VARSAYIM.terfiHm; v.push(`basma yüksekliği ${VARSAYIM.terfiHm} m`); }
    if (!kw) kw = Math.round((9.81 * debi * hm) / 1000 / VARSAYIM.verim * 10) / 10;
  }
  return { kod: t.kod, tur: t.tur, tesis: t, konum: [t.lat!, t.lon!], koy: t.koy, ilce: t.ilce, hacimM3: hacim || 0, gozSayisi: goz || 0, depoTip, nufus: sayi(d.nufus),
    debiLs: debi || 0, hmM: hm || 0, motorKw: kw || 0, varsayim: v, maket: maketSecim(t, depoTip), gozHacim: gozH || (hacim && goz ? hacim / goz : VARSAYIM.gozM3) };
}

const koyAnahtari = (ilce: string, koy: string) => `${norm(ilce)}|${norm(koy)}`;
/** Bir köyün su ağı. Başka köydeki bir tesise giden ya da oradan gelen bağlantı da ağa katılır. */
export function koyAgi(tesisler: Tesis[], hatlar: Hat[], ilce: string, koy: string): KoyAgi {
  const anahtar = koyAnahtari(ilce, koy);
  const konumlu = tesisler.filter(t => agTuru(t) && t.lat != null && t.lon != null) as (Tesis & { tur: AgTur })[];
  const kodla = new Map(konumlu.map(t => [t.kod, t]));
  const secili = new Set(konumlu.filter(t => koyAnahtari(t.ilce, t.koy) === anahtar).map(t => t.kod));
  // köydeki tesislere bağlı (giden ya da gelen) dış tesisler de katılır
  for (const t of konumlu) for (const b of baglantilar(t)) if ((secili.has(t.kod) || secili.has(b.hedef)) && kodla.has(b.hedef)) { secili.add(t.kod); secili.add(b.hedef); }
  return agKur(kodla, secili, hatlar, ilce, koy, koyDbIdleri(tesisler, secili, kodla), koyBacalari(tesisler, secili, kodla));
}
/** Ağın köylerindeki konumlu baca ve vana kayıtları (hangilerinin hat üstünde olduğuna agKur karar verir) */
function koyBacalari(tesisler: Tesis[], secili: Set<string>, kodla: Map<string, Tesis>) {
  const koyler = new Set([...secili].map(k => kodla.get(k)).filter(Boolean).map(t => koyAnahtari(t!.ilce, t!.koy)));
  return tesisler.filter(t => (t.tur === 'baca' || t.tur === 'vana') && t.lat != null && t.lon != null && koyler.has(koyAnahtari(t.ilce, t.koy)));
}
/** Şebeke hattının yüklendiği tesis: ağdaki tesisler ya da ağın köylerindeki herhangi bir tesis (baca, vana …) */
function koyDbIdleri(tesisler: Tesis[], secili: Set<string>, kodla: Map<string, Tesis>) {
  const koyler = new Set([...secili].map(k => kodla.get(k)).filter(Boolean).map(t => koyAnahtari(t!.ilce, t!.koy)));
  return new Set(tesisler.filter(t => t.dbId != null && (secili.has(t.kod) || koyler.has(koyAnahtari(t.ilce, t.koy)))).map(t => t.dbId!));
}

/** Bir tesisin bağlı olduğu su ağı grubu: bağlantılar boyunca (iki yönde) ulaşılan bütün kuyu, kaynak ve depolar. Bağlantısı yoksa null. */
export function grupKodlari(tesisler: Tesis[], kod: string): Set<string> | null {
  const konumlu = tesisler.filter(t => agTuru(t) && t.lat != null && t.lon != null);
  const kom = new Map<string, Set<string>>(), ekle = (a: string, b: string) => { (kom.get(a) ?? kom.set(a, new Set()).get(a)!).add(b); };
  const var_ = new Set(konumlu.map(t => t.kod));
  for (const t of konumlu) for (const b of baglantilar(t)) if (var_.has(b.hedef) && b.hedef !== t.kod) { ekle(t.kod, b.hedef); ekle(b.hedef, t.kod); }
  if (!kom.has(kod)) return null;
  const g = new Set([kod]), yigin = [kod];
  while (yigin.length) for (const k of kom.get(yigin.pop()!) ?? []) if (!g.has(k)) { g.add(k); yigin.push(k); }
  return g;
}
/** Şebeke projesi yüklenmiş depolar (henüz kuyu ya da kaynak bağlanmamış olsa da 3B'de şebekesiyle açılır) */
export function sebekeliDepolar(tesisler: Tesis[], hatlar: Hat[]): Set<string> {
  const db = new Set(hatlar.filter(h => (h.tur === 'sebeke' || h.tur === 'isale') && h.tesisDbId != null && h.noktalar.length > 1).map(h => h.tesisDbId!));
  return new Set(tesisler.filter(t => t.tur === 'depo' && t.dbId != null && db.has(t.dbId) && t.lat != null).map(t => t.kod));
}
export function grupAgi(tesisler: Tesis[], hatlar: Hat[], kod: string): KoyAgi | null {
  const g = grupKodlari(tesisler, kod) ?? (sebekeliDepolar(tesisler, hatlar).has(kod) ? new Set([kod]) : null); if (!g) return null;
  const kodla = new Map((tesisler.filter(t => agTuru(t) && t.lat != null && t.lon != null) as (Tesis & { tur: AgTur })[]).map(t => [t.kod, t]));
  // grubun köyü: suyu köye veren depoların en çok geçen köyü (yoksa seçilen tesisin köyü)
  const say = new Map<string, number>();
  for (const k of g) { const t = kodla.get(k)!; if (t.tur === 'depo' && !baglantilar(t).some(b => kodla.get(b.hedef)?.tur === 'depo') && t.koy) say.set(`${t.ilce}|${t.koy}`, (say.get(`${t.ilce}|${t.koy}`) || 0) + 1); }
  const sec = kodla.get(kod)!, enCok = [...say].sort((a, b) => b[1] - a[1])[0]?.[0] ?? `${sec.ilce}|${sec.koy}`;
  const [ilce, koy] = enCok.split('|');
  return agKur(kodla, g, hatlar, ilce, koy, koyDbIdleri(tesisler, g, kodla), koyBacalari(tesisler, g, kodla));
}

function agKur(kodla: Map<string, Tesis & { tur: AgTur }>, secili: Set<string>, hatlar: Hat[], ilce: string, koy: string, sebekeDb: Set<number> = new Set(), bacaAday: Tesis[] = []): KoyAgi {
  const dugumler = [...secili].map(k => dugumYap(kodla.get(k)!)).sort((a, b) => ['memba', 'kuyu', 'depo'].indexOf(a.tur) - ['memba', 'kuyu', 'depo'].indexOf(b.tur) || a.kod.localeCompare(b.kod));
  const kenarlar: Kenar[] = [], eksikler: string[] = [];
  for (const n of dugumler) for (const b of baglantilar(n.tesis)) {
    const h = kodla.get(b.hedef);
    if (!h) { eksikler.push(`${n.kod} → ${b.hedef}: hedef tesis bulunamadı ya da konumu yok`); continue; }
    if (!secili.has(h.kod) || h.kod === n.kod) continue;
    if (h.tur !== 'depo') { eksikler.push(`${n.kod} → ${h.kod}: su yalnız depoya bağlanabilir`); continue; }
    const hat = hatBul(n.konum, [h.lat!, h.lon!], hatlar), yol = hat ?? [n.konum, [h.lat!, h.lon!] as LL];
    kenarlar.push({ kaynak: n.kod, hedef: h.kod, tur: b.tur, yol, cizili: !!hat, uzunlukM: Math.round(uzunluk(yol)) });
  }
  const depolar = dugumler.filter(d => d.tur === 'depo');
  const besleyen = (kod: string) => kenarlar.filter(k => k.hedef === kod);
  const koyeVeren = depolar.filter(d => !kenarlar.some(k => k.kaynak === d.kod && kodla.get(k.hedef)?.tur === 'depo')).map(d => d.kod);
  const kaynakli = depolar.filter(d => besleyen(d.kod).length);
  if (!dugumler.some(d => d.tur !== 'depo')) eksikler.push('Köyde kuyu ya da cazibeli kaynak kaydı yok.');
  if (!depolar.length) eksikler.push('Köyde depo kaydı yok.');
  if (dugumler.length && !kenarlar.length) eksikler.push('Tesisler birbirine bağlanmamış: kuyuyu ya da kaynağı beslediği depoya bağlayın.');
  for (const d of dugumler) if (d.tur !== 'depo' && !kenarlar.some(k => k.kaynak === d.kod) && kenarlar.length) eksikler.push(`${d.kod} hiçbir depoya bağlı değil (benzetimde yok sayılır).`);
  for (const d of depolar) if (!besleyen(d.kod).length && kenarlar.length) eksikler.push(`${d.kod} deposunu besleyen bağlantı yok.`);
  // birbirine su veren depolar: köye giden su hesaplanamaz, kullanıcıya nedeni söylenir
  const ulasir = (a: string, b: string, gorulen = new Set<string>()): boolean =>
    kenarlar.some(k => k.kaynak === a && !gorulen.has(k.hedef) && (k.hedef === b || (gorulen.add(k.hedef), ulasir(k.hedef, b, gorulen))));
  const dongu = depolar.filter(d => ulasir(d.kod, d.kod)).map(d => d.kod);
  if (dongu.length) eksikler.push(`${dongu.join(', ')} depoları birbirine su veriyor; köye giden su hesaplanamıyor. Bağlantılardan birini kaldırın.`);
  for (const k of kenarlar) if (k.tur === 'cazibe' && kodla.get(k.kaynak)?.tur === 'kuyu') eksikler.push(`${k.kaynak} kuyu olduğu hâlde bağlantısı cazibe seçilmiş; pompalı kuyu için terfi seçin.`);
  const nufusKayit = depolar.map(d => d.nufus).filter((n): n is number => !!n);
  const nufus = nufusKayit.length ? nufusKayit.reduce((a, b) => a + b, 0) : VARSAYIM.nufus;
  const varsayimlar = [...dugumler.flatMap(d => d.varsayim.map(v => `${d.kod}: ${v}`)), ...kenarlar.filter(k => !k.cizili).map(k => `${k.kaynak} → ${k.hedef}: hat çizilmemiş, kuş uçuşu ${k.uzunlukM} m`)];
  if (!nufusKayit.length) varsayimlar.push(`Köy nüfusu ${VARSAYIM.nufus} kişi (depolarda "Hizmet ettiği nüfus" girilmemiş)`);
  // şebeke: projeden yüklenen hatlar (terfi/isale güzergâhı olarak kullanılanlar hariç); içme suyu hattı en yakın köye veren depoya bağlanır
  const kullanilan = new Set(kenarlar.filter(k => k.cizili).map(k => JSON.stringify(k.yol)));
  const dbKod = new Map(dugumler.filter(d => d.tesis.dbId != null).map(d => [d.tesis.dbId!, d.kod]));
  const sebekeler: SebekeHatti[] = [];
  for (const h of hatlar) {
    if (h.tesisDbId == null || !sebekeDb.has(h.tesisDbId) || h.noktalar.length < 2 || ELEKTRIK.includes(h.tur) || h.tur === 'terfi') continue;
    if (kullanilan.has(JSON.stringify(h.noktalar)) || kullanilan.has(JSON.stringify([...h.noktalar].reverse()))) continue;
    if (h.tur === 'isale' && !atiksuMu(h) && dbKod.has(h.tesisDbId) && kenarlar.some(k => hatBul(k.yol[0], k.yol[k.yol.length - 1], [h]))) continue;
    const atiksu = atiksuMu(h);
    const sahip = dbKod.get(h.tesisDbId);
    const enYakin = (p: LL) => koyeVeren.map(k => ({ k, m: uzunluk([p, dugumler.find(d => d.kod === k)!.konum]) })).sort((a, b) => a.m - b.m)[0]?.k ?? null;
    const depo = atiksu ? null : sahip && koyeVeren.includes(sahip) ? sahip : enYakin(h.noktalar[0] as LL);
    sebekeler.push({ yol: h.noktalar as LL[], atiksu, depo, grup: h.grup || (atiksu ? 'Kollektör' : 'Şebeke') });
  }
  const sebekeBag: KoyAgi['sebekeBag'] = [];
  for (const kod of koyeVeren) {
    const d = dugumler.find(x => x.kod === kod)!, hatlari = sebekeler.filter(x => x.depo === kod);
    if (!hatlari.length) continue;
    let en: LL = hatlari[0].yol[0], enM = Infinity;
    for (const h of hatlari) for (const p of h.yol) { const m = uzunluk([d.konum, p]); if (m < enM) { enM = m; en = p; } }
    sebekeBag.push({ depo: kod, yol: [d.konum, en], mesafeM: Math.round(enM) });
    if (enM > 300) varsayimlar.push(`${kod} çıkışı şebekenin en yakın noktasına ${Math.round(enM)} m kuş uçuşu bağlandı (isale hattı çizilmemiş).`);
  }
  if (sebekeler.some(x => x.atiksu)) varsayimlar.push('Kollektör (atık su) hatları gösteriliyor ama depoya bağlanmaz; benzetime girmez.');
  // baca ve vanalar: yalnız çizilen bir şebeke ya da kollektör hattına 25 m'den yakın olanlar (başka işin bacası sahneye girmez)
  const bacalar: AgBaca[] = [];
  for (const t of bacaAday) {
    const p: LL = [t.lat!, t.lon!]; let enM = Infinity, atiksu = false;
    for (const sh of sebekeler) for (let i = 1; i < sh.yol.length; i++) { const m = parcayaUzaklik(p, sh.yol[i - 1], sh.yol[i]); if (m < enM) { enM = m; atiksu = sh.atiksu; } }
    if (enM <= 25) bacalar.push({ kod: t.kod, tur: t.tur as 'baca' | 'vana', konum: p, atiksu });
  }
  return { ilce, koy, dugumler, kenarlar, koyeVeren, nufus, nufusVarsayim: !nufusKayit.length, hazir: kaynakli.length > 0, eksikler, varsayimlar, sebekeler, sebekeBag, bacalar };
}
/** Noktanın bir hat parçasına uzaklığı (m; köy ölçeğinde düzlem yaklaşımı) */
export function parcayaUzaklik(p: LL, a: LL, b: LL): number {
  const ky = 110540, kx = 111320 * Math.cos(p[0] * Math.PI / 180);
  const ax = (a[1] - p[1]) * kx, ay = (a[0] - p[0]) * ky, bx = (b[1] - p[1]) * kx, by = (b[0] - p[0]) * ky;
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0;
  return Math.hypot(ax + dx * t, ay + dy * t);
}

export interface KoyOzeti { ilce: string; koy: string; kuyu: number; kaynak: number; depo: number; baglanti: number; hazir: boolean }
/** Köylerin listesi: tesis sayıları ve benzetimin kurulabilir olup olmadığı (hazırlar önce) */
export function koyOzetleri(tesisler: Tesis[]): KoyOzeti[] {
  const m = new Map<string, KoyOzeti>();
  const kodla = new Map(tesisler.map(t => [t.kod, t]));
  for (const t of tesisler) {
    if (!agTuru(t) || !t.koy) continue;
    const a = koyAnahtari(t.ilce, t.koy);
    const o = m.get(a) ?? { ilce: t.ilce, koy: t.koy, kuyu: 0, kaynak: 0, depo: 0, baglanti: 0, hazir: false };
    if (t.tur === 'kuyu') o.kuyu++; else if (t.tur === 'memba') o.kaynak++; else o.depo++;
    for (const b of baglantilar(t)) if (kodla.get(b.hedef)?.tur === 'depo' && t.lat != null && kodla.get(b.hedef)?.lat != null) { o.baglanti++; o.hazir = true; }
    m.set(a, o);
  }
  return [...m.values()].sort((a, b) => Number(b.hazir) - Number(a.hazir) || b.baglanti - a.baglanti || a.koy.localeCompare(b.koy, 'tr'));
}

/** Haritada çizilecek bağlantılar: konumu bilinen iki tesis arasında düz çizgi */
export const BAG_RENK: Record<BagTur, string> = { terfi: '#7c3aed', cazibe: '#0891b2', isale: '#16a34a' };
export function haritaBaglari(tesisler: Tesis[]) {
  const kod = new Map(tesisler.map(t => [t.kod, t]));
  const l: { a: [number, number]; b: [number, number]; renk: string; ipucu: string; kaynak: string; hedef: string }[] = [];
  for (const t of tesisler) {
    if (t.lat == null || t.lon == null) continue;
    for (const b of baglantilar(t)) {
      const h = kod.get(b.hedef); if (!h || h.lat == null || h.lon == null) continue;
      l.push({ a: [t.lat, t.lon], b: [h.lat, h.lon], renk: BAG_RENK[b.tur], ipucu: `${t.kod} → ${h.kod} · ${BAG_TUR[b.tur].ad}`, kaynak: t.kod, hedef: h.kod });
    }
  }
  return l;
}
