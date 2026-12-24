// NetCAD ve benzeri çizim/nokta dosyalarını okur: NCN / TXT / CSV nokta listesi, DXF çizimi, KML / KMZ (NetCAD'in Google Earth çıktısı).
// Koordinat sistemi verilmezse sayıların büyüklüğünden tahmin edilir (enlem-boylam ya da metre); 3° dilim, noktanın Kırşehir'e düştüğü dilimdir.
// NCZ NetCAD'in kendi kapalı biçimidir; tarayıcıda okunamaz, NetCAD'den DXF ya da KML olarak dışa verilmesi istenir.
import { donustur, KIRSEHIR, type Sistem } from './koordinat';

export interface DosyaNokta { ad: string; lat: number; lon: number; z: number | null; katman: string; ham?: [number, number] }
export interface DosyaCizgi { ad: string; katman: string; noktalar: [number, number][]; aciklama?: string }
export interface DosyaYazi { metin: string; lat: number; lon: number; katman: string }
export interface DosyaIcerik { noktalar: DosyaNokta[]; cizgiler: DosyaCizgi[]; yazilar: DosyaYazi[]; sistem: Sistem; dilim: 33 | 36; uyari: string[]; bicim: string }
export type SistemSecimi = Sistem | 'otomatik';

const sayi = (v: unknown) => { const x = parseFloat(String(v ?? '').trim().replace(/\s/g, '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
const icinde = (lat: number, lon: number) => lat > KIRSEHIR.s - .3 && lat < KIRSEHIR.n + .3 && lon > KIRSEHIR.w - .3 && lon < KIRSEHIR.e + .3;

/** Metre ya da derece çiftini WGS84'e çevirir. a: sağa (Y / easting) ya da enlem; b: yukarı (X / northing) ya da boylam. */
export function cevir(a: number, b: number, sistem: Sistem, dilim: 33 | 36): [number, number] | null {
  const r = donustur(sistem, String(a), String(b), dilim);
  return typeof r === 'string' ? null : [r.lat, r.lon];
}
/** Bir koordinat örneğinden sistem ve dilim tahmini (metre değerlerinde ITRF96 varsayılır; ED50 ise kullanıcı seçer). */
export function sistemTahmin(ornek: [number, number][], tercih: SistemSecimi = 'otomatik'): { sistem: Sistem; dilim: 33 | 36; takas: boolean } {
  const o = ornek.slice(0, 50);
  const derece = o.every(([a, b]) => Math.abs(a) <= 90 && Math.abs(b) <= 180);
  if (derece) { const takas = o.filter(([a, b]) => a > 30 && a < 36 && b > 37 && b < 41).length > o.length / 2; return { sistem: 'derece', dilim: 33, takas }; }
  const takas = o.filter(([a, b]) => a > 1e6 && b < 1e6).length > o.length / 2; // kuzey önce yazılmış
  const sistem: Sistem = tercih === 'otomatik' || tercih === 'derece' ? 'ITRF96' : tercih;
  if (sistem === 'UTM6' || sistem === 'ED50_6') return { sistem, dilim: 33, takas };
  const puan = (d: 33 | 36) => o.filter(([a, b]) => { const p = cevir(takas ? b : a, takas ? a : b, sistem, d); return p && icinde(p[0], p[1]); }).length;
  return { sistem, dilim: puan(36) > puan(33) ? 36 : 33, takas };
}

// ── Metin nokta listesi: NetCAD NCN ("Ad Y X Z"), boşluk/sekme/; ile ayrılmış TXT, başlıklı CSV
export function noktaListesiOku(metin: string, tercih: SistemSecimi = 'otomatik', dilimZorla?: 33 | 36): DosyaIcerik {
  const satirlar = metin.replace(/^\ufeff/, '').split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith('#'));
  const ayrac = [';', '\t', ','].find(a => satirlar.slice(0, 5).every(s => s.split(a).length >= 3)) || /\s+/;
  const bol = (s: string) => s.split(ayrac).map(x => x.trim().replace(/^"|"$/g, '')).filter((x, i, l) => x !== '' || i < l.length - 1);
  let bas = bol(satirlar[0] || '').map(h => h.toLocaleLowerCase('tr'));
  const baslikVar = bas.some(h => /^(ad|adı|nokta|no|name|y|x|z|enlem|boylam|lat|lon|sağa|yukarı|kot)/.test(h)) && bas.filter(h => sayi(h) == null).length >= 2;
  let iAd = 0, iA = 1, iB = 2, iZ = 3;
  if (baslikVar) {
    const bul = (re: RegExp) => bas.findIndex(h => re.test(h));
    iAd = bul(/^(ad|adı|nokta|no|name|kod)/); const iEn = bul(/^(enlem|lat)/), iBoy = bul(/^(boylam|lon|lng)/);
    if (iEn >= 0 && iBoy >= 0) { iA = iEn; iB = iBoy; } else { iA = bul(/^(y|sağa|saga|easting|e)$/); iB = bul(/^(x|yukarı|yukari|northing|n)$/); }
    iZ = bul(/^(z|kot|h|yükseklik|yukseklik)/);
  } else bas = [];
  const ham = (baslikVar ? satirlar.slice(1) : satirlar).map(s => bol(s)).filter(h => h.length >= 2);
  // Başlıksız satırda sayı sütunlarını bul: ilk sütun sayı değilse ad odur
  if (!baslikVar && ham.length) {
    const h = ham[0], say = h.map(sayi);
    if (h.length === 2) { iAd = -1; iA = 0; iB = 1; iZ = -1; }
    else if (h.length === 3 && say.every(x => x != null) && Math.abs(say[2]!) < 1e4 && Math.abs(say[0]!) > 1e4) { iAd = -1; iA = 0; iB = 1; iZ = 2; } // Y X Z
    else if (h.length === 3) { iAd = 0; iA = 1; iB = 2; iZ = -1; } // Ad Y X
  }
  const ciftler = ham.map(h => [sayi(h[iA]), sayi(h[iB])] as [number | null, number | null]).filter((c): c is [number, number] => c[0] != null && c[1] != null);
  const t = sistemTahmin(ciftler, tercih); const dilim = dilimZorla || t.dilim;
  const uyari: string[] = [];
  const noktalar: DosyaNokta[] = [];
  ham.forEach((h, i) => {
    let a = sayi(h[iA]), b = sayi(h[iB]); if (a == null || b == null) return;
    if (t.takas) [a, b] = [b, a];
    const p = t.sistem === 'derece' ? [a, b] as [number, number] : cevir(a, b, t.sistem, dilim);
    if (!p) return;
    noktalar.push({ ad: (iAd >= 0 && h[iAd]) || `N${i + 1}`, lat: p[0], lon: p[1], z: iZ >= 0 ? sayi(h[iZ]) : null, katman: 'Noktalar', ham: [a, b] });
  });
  const disarda = noktalar.filter(n => !icinde(n.lat, n.lon)).length;
  if (disarda) uyari.push(`${disarda} nokta Kırşehir dışına düşüyor; koordinat sistemi ya da dilim yanlış olabilir.`);
  if (t.takas) uyari.push('Sütunlar yer değiştirmiş görünüyordu (yukarı önce yazılmış); düzeltilerek okundu.');
  return { noktalar, cizgiler: [], yazilar: [], sistem: t.sistem, dilim, uyari, bicim: baslikVar ? 'CSV' : 'Nokta listesi (NCN/TXT)' };
}

// ── DXF (ASCII): LINE, LWPOLYLINE, POLYLINE/VERTEX, POINT, TEXT, MTEXT, INSERT (blok konumu nokta olarak)
export function dxfOku(metin: string, tercih: SistemSecimi = 'otomatik', dilimZorla?: 33 | 36): DosyaIcerik {
  const s = metin.replace(/\r/g, '').split('\n');
  const ciftler: [number, string][] = [];
  for (let i = 0; i + 1 < s.length; i += 2) ciftler.push([parseInt(s[i].trim(), 10), s[i + 1].trim()]);
  const bas = ciftler.findIndex(([k, v], i) => k === 2 && v === 'ENTITIES' && ciftler[i - 1]?.[1] === 'SECTION');
  if (bas < 0) throw new Error('DXF içinde çizim bölümü (ENTITIES) bulunamadı. Dosyayı NetCAD’den "DXF (ASCII)" olarak kaydedin.');
  type Ham = { tur: string; katman: string; xy: [number, number][]; metin?: string; ad?: string; z?: number | null };
  const varliklar: Ham[] = []; let cur: Ham | null = null; let poly: Ham | null = null;
  const bitir = () => { if (cur && cur.tur !== 'VERTEX' && cur.tur !== 'SEQEND' && cur.tur !== 'POLYLINE') varliklar.push(cur); };
  for (let i = bas + 1; i < ciftler.length; i++) {
    const [k, v] = ciftler[i];
    if (k === 0) {
      if (v === 'ENDSEC') { bitir(); break; }
      bitir();
      if (v === 'POLYLINE') { poly = { tur: 'LWPOLYLINE', katman: '', xy: [] }; cur = { tur: 'POLYLINE', katman: '', xy: [] }; continue; }
      if (v === 'VERTEX' && poly) { cur = { tur: 'VERTEX', katman: poly.katman, xy: [] }; continue; }
      if (v === 'SEQEND' && poly) { if (poly.xy.length > 1) varliklar.push(poly); poly = null; cur = { tur: 'SEQEND', katman: '', xy: [] }; continue; }
      cur = { tur: v, katman: '', xy: [] }; continue;
    }
    if (!cur) continue;
    if (k === 8) { cur.katman = v; if (cur.tur === 'POLYLINE' && poly) poly.katman = v; }
    else if (k === 10) { const x = parseFloat(v); const y = parseFloat(ciftler[i + 1]?.[0] === 20 ? ciftler[i + 1][1] : 'NaN'); if (Number.isFinite(x) && Number.isFinite(y)) { if (cur.tur === 'VERTEX' && poly) poly.xy.push([x, y]); else cur.xy.push([x, y]); } }
    else if (k === 11 && cur.tur === 'LINE') { const x = parseFloat(v); const y = parseFloat(ciftler[i + 1]?.[0] === 21 ? ciftler[i + 1][1] : 'NaN'); if (Number.isFinite(x) && Number.isFinite(y)) cur.xy.push([x, y]); }
    else if (k === 30 && cur.xy.length === 1) cur.z = parseFloat(v);
    else if (k === 1 && (cur.tur === 'TEXT' || cur.tur === 'MTEXT')) cur.metin = (cur.metin || '') + v.replace(/\\P/g, ' ').replace(/\{\\[^;]*;|\}/g, '');
    else if (k === 2 && cur.tur === 'INSERT') cur.ad = v;
  }
  // DXF'te X sağa (easting), Y yukarıdır (northing): sistem dönüşümüne (sağa, yukarı) olarak verilir
  const tum = varliklar.flatMap(v => v.xy);
  const t = sistemTahmin(tum.map(([x, y]) => [x, y]), tercih); const dilim = dilimZorla || t.dilim;
  const cv = ([x, y]: [number, number]): [number, number] | null => (t.sistem === 'derece' ? [y, x] : cevir(t.takas ? y : x, t.takas ? x : y, t.sistem, dilim));
  const out: DosyaIcerik = { noktalar: [], cizgiler: [], yazilar: [], sistem: t.sistem, dilim, uyari: [], bicim: 'DXF' };
  let n = 0;
  for (const v of varliklar) {
    if ((v.tur === 'LINE' || v.tur === 'LWPOLYLINE') && v.xy.length > 1) { const p = v.xy.map(cv).filter(Boolean) as [number, number][]; if (p.length > 1) out.cizgiler.push({ ad: `${v.katman || 'Hat'} ${++n}`, katman: v.katman, noktalar: p }); }
    else if ((v.tur === 'POINT' || v.tur === 'INSERT') && v.xy.length) { const p = cv(v.xy[0]); if (p) out.noktalar.push({ ad: v.ad || `${v.katman || 'Nokta'} ${out.noktalar.length + 1}`, lat: p[0], lon: p[1], z: v.z ?? null, katman: v.katman, ham: v.xy[0] }); }
    else if ((v.tur === 'TEXT' || v.tur === 'MTEXT') && v.xy.length && v.metin) { const p = cv(v.xy[0]); if (p) out.yazilar.push({ metin: v.metin.trim(), lat: p[0], lon: p[1], katman: v.katman }); }
  }
  if (!out.cizgiler.length && !out.noktalar.length) out.uyari.push('Dosyada çizgi ya da nokta bulunamadı.');
  const disarda = [...out.noktalar, ...out.cizgiler.map(c => ({ lat: c.noktalar[0][0], lon: c.noktalar[0][1] }))].filter(p => !icinde(p.lat, p.lon)).length;
  if (disarda) out.uyari.push(`${disarda} öğe Kırşehir dışına düşüyor; koordinat sistemi ya da dilim yanlış olabilir.`);
  return out;
}

// ── KML / KMZ
export async function kmzAc(dosya: Blob): Promise<string> {
  const { unzipSync, strFromU8 } = await import('fflate');
  const z = unzipSync(new Uint8Array(await dosya.arrayBuffer()));
  const ad = Object.keys(z).find(k => /\.kml$/i.test(k)); if (!ad) throw new Error('.kmz içinde .kml yok');
  return strFromU8(z[ad]);
}
export function kmlOku(metin: string): DosyaIcerik {
  const doc = new DOMParser().parseFromString(metin, 'text/xml');
  if (doc.querySelector('parsererror')) throw new Error('KML biçimi bozuk.');
  const out: DosyaIcerik = { noktalar: [], cizgiler: [], yazilar: [], sistem: 'derece', dilim: 33, uyari: [], bicim: 'KML' };
  const koord = (t: string) => t.trim().split(/\s+/).map(p => p.split(',').map(Number)).filter(p => p.length >= 2 && p.every(Number.isFinite)).map(p => [p[1], p[0]] as [number, number]);
  const klasor = (el: Element) => { let p = el.parentElement; while (p) { if (p.tagName === 'Folder') return p.getElementsByTagName('name')[0]?.textContent?.trim() || ''; p = p.parentElement; } return ''; };
  for (const pm of Array.from(doc.getElementsByTagName('Placemark'))) {
    const ad = pm.getElementsByTagName('name')[0]?.textContent?.trim() || '';
    const aciklama = pm.getElementsByTagName('description')[0]?.textContent?.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() || '';
    const katman = klasor(pm);
    for (const ls of Array.from(pm.getElementsByTagName('LineString'))) { const c = ls.getElementsByTagName('coordinates')[0]; const n = c ? koord(c.textContent || '') : []; if (n.length > 1) out.cizgiler.push({ ad: ad || `Hat ${out.cizgiler.length + 1}`, katman, noktalar: n, aciklama }); }
    for (const pt of Array.from(pm.getElementsByTagName('Point'))) { const c = pt.getElementsByTagName('coordinates')[0]; const n = c ? koord(c.textContent || '') : []; if (n.length) out.noktalar.push({ ad: ad || `Nokta ${out.noktalar.length + 1}`, lat: n[0][0], lon: n[0][1], z: null, katman }); }
  }
  if (!out.cizgiler.length && !out.noktalar.length) out.uyari.push('KML içinde çizgi ya da nokta bulunamadı.');
  return out;
}

export async function dosyaOku(dosya: File, tercih: SistemSecimi = 'otomatik', dilim?: 33 | 36): Promise<DosyaIcerik> {
  const ad = dosya.name.toLowerCase();
  if (/\.ncz$|\.net$|\.ncl$/.test(ad)) throw new Error('NCZ NetCAD’in kendi kapalı biçimidir ve tarayıcıda okunamaz. NetCAD’de çizimi açıp “DXF” ya da “KML (Google Earth)” olarak dışa verin; o dosyayı buraya bırakın.');
  if (/\.dwg$/.test(ad)) throw new Error('DWG okunamıyor. Çizimi “DXF (ASCII)” olarak kaydedip onu seçin.');
  if (/\.kmz$/.test(ad)) return kmlOku(await kmzAc(dosya));
  if (/\.kml$/.test(ad)) return kmlOku(await dosya.text());
  if (/\.dxf$/.test(ad)) return dxfOku(await dosya.text(), tercih, dilim);
  if (/\.(ncn|txt|csv|xyz|dat|nkt)$/.test(ad)) return noktaListesiOku(await metinOku(dosya), tercih, dilim);
  throw new Error('Bu dosya türü tanınmadı. NCN, TXT, CSV, DXF, KML ya da KMZ seçin.');
}
/** Türkçe karakterli eski dosyalar (Windows-1254) için: UTF-8 bozuk çıkarsa 1254 ile okunur */
async function metinOku(dosya: Blob) {
  const b = new Uint8Array(await dosya.arrayBuffer());
  const u = new TextDecoder('utf-8').decode(b);
  return u.includes('\ufffd') ? new TextDecoder('windows-1254').decode(b) : u;
}

/** Noktaları KML olarak verir (Google Earth, NetCAD'e geri alma) */
export function kmlYaz(ad: string, noktalar: { ad: string; lat: number; lon: number }[], cizgiler: { ad: string; noktalar: [number, number][] }[] = []): string {
  const x = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${x(ad)}</name>${noktalar.map(p => `<Placemark><name>${x(p.ad)}</name><Point><coordinates>${p.lon},${p.lat},0</coordinates></Point></Placemark>`).join('')}${cizgiler.map(c => `<Placemark><name>${x(c.ad)}</name><LineString><coordinates>${c.noktalar.map(([la, lo]) => `${lo},${la},0`).join(' ')}</coordinates></LineString></Placemark>`).join('')}</Document></kml>`;
}
