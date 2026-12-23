// Koordinat dönüşümü — eski programdaki hesapla birebir (src/sabitler/01-koordinat.js ve hazirlik-donusum.js).
// ITRF96-3°, WGS84 UTM 6°, ED50 3°, ED50 6° ve enlem/boylam (ondalık ya da Google'ın derece-dakika-saniye biçimi).
// ED50 ↔ WGS84: Netcad'deki "DMA Europe-West (ED50 Mean)" 3 parametreli kayma ΔX −87 · ΔY −98 · ΔZ −121 m.
type Elipsoid = { a: number; f: number };
const ELL: Record<'grs80' | 'intl', Elipsoid> = { grs80: { a: 6378137, f: 1 / 298.257222101 }, intl: { a: 6378388, f: 1 / 297 } };
const D = Math.PI / 180;
const ED50_P = [87, 98, 121] as const;
const UTM_K = 0.9996;
export const KIRSEHIR = { w: 33.35, e: 34.75, s: 38.75, n: 39.75 };

export function tmIleri(lat: number, lon: number, cm: number, ell: Elipsoid, k0 = 1): [number, number] {
  const { a, f } = ell, e2 = 2 * f - f * f, ep2 = e2 / (1 - e2);
  const p = lat * D, l = lon * D, l0 = cm * D;
  const N = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2);
  const T = Math.tan(p) ** 2, C = ep2 * Math.cos(p) ** 2, A = (l - l0) * Math.cos(p);
  const M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * p - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * p)
    + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * p) - (35 * e2 ** 3 / 3072) * Math.sin(6 * p));
  return [500000 + k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5 / 120),
    k0 * (M + N * Math.tan(p) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6 / 720))];
}
export function tmGeri(E: number, N0: number, cm: number, ell: Elipsoid, k0 = 1): [number, number] {
  const { a, f } = ell, e2 = 2 * f - f * f, ep2 = e2 / (1 - e2);
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const x = (E - 500000) / k0, N = N0 / k0;
  const mu = N / (a * (1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256));
  const p1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + (151 * e1 ** 3 / 96) * Math.sin(6 * mu);
  const C1 = ep2 * Math.cos(p1) ** 2, T1 = Math.tan(p1) ** 2;
  const N1 = a / Math.sqrt(1 - e2 * Math.sin(p1) ** 2);
  const R1 = a * (1 - e2) / (1 - e2 * Math.sin(p1) ** 2) ** 1.5;
  const Dd = x / N1;
  const lat = p1 - (N1 * Math.tan(p1) / R1) * (Dd * Dd / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ep2) * Dd ** 4 / 24 + (61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * ep2 - 3 * C1 * C1) * Dd ** 6 / 720);
  const lon = cm * D + (Dd - (1 + 2 * T1 + C1) * Dd ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ep2 + 24 * T1 * T1) * Dd ** 5 / 120) / Math.cos(p1);
  return [lat / D, lon / D];
}
function geoEcef(lat: number, lon: number, ell: Elipsoid): [number, number, number] {
  const { a, f } = ell, e2 = 2 * f - f * f, p = lat * D, l = lon * D, N = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2);
  return [N * Math.cos(p) * Math.cos(l), N * Math.cos(p) * Math.sin(l), N * (1 - e2) * Math.sin(p)];
}
function ecefGeo(x: number, y: number, z: number, ell: Elipsoid): [number, number] {
  const { a, f } = ell, e2 = 2 * f - f * f, lon = Math.atan2(y, x), r = Math.hypot(x, y);
  let lat = Math.atan2(z, r * (1 - e2));
  for (let i = 0; i < 6; i++) { const N = a / Math.sqrt(1 - e2 * Math.sin(lat) ** 2); lat = Math.atan2(z + N * e2 * Math.sin(lat), r); }
  return [lat / D, lon / D];
}
function ed50Grid2Wgs(E: number, N: number, cm: number, k0 = 1): [number, number] {
  const [la, lo] = tmGeri(E, N, cm, ELL.intl, k0); const [bx, by, bz] = geoEcef(la, lo, ELL.intl);
  let x = bx, y = by, z = bz; for (let i = 0; i < 4; i++) { x = bx - ED50_P[0]; y = by - ED50_P[1]; z = bz - ED50_P[2]; }
  return ecefGeo(x, y, z, ELL.grs80);
}
function wgs2Ed50Geo(lat: number, lon: number): [number, number] { const [x, y, z] = geoEcef(lat, lon, ELL.grs80); return ecefGeo(x + ED50_P[0], y + ED50_P[1], z + ED50_P[2], ELL.intl); }
function wgs2Ed50Grid(lat: number, lon: number, cm: number, k0 = 1): [number, number] { const [la, lo] = wgs2Ed50Geo(lat, lon); return tmIleri(la, lo, cm, ELL.intl, k0); }

export type Sistem = 'derece' | 'ITRF96' | 'UTM6' | 'ED50' | 'ED50_6';
export const SISTEMLER: { id: Sistem; ad: string; kisa: string; a: string; b: string }[] = [
  { id: 'derece', ad: 'Enlem / boylam (Google)', kisa: 'Enlem-boylam', a: 'Enlem', b: 'Boylam' },
  { id: 'ITRF96', ad: 'ITRF96 3° (TUREF)', kisa: 'ITRF96 3°', a: 'Sağa (Y)', b: 'Yukarı (X)' },
  { id: 'UTM6', ad: 'WGS84 UTM 6°', kisa: 'UTM 6°', a: 'Sağa (Y)', b: 'Yukarı (X)' },
  { id: 'ED50', ad: 'ED50 3°', kisa: 'ED50 3°', a: 'Sağa (Y)', b: 'Yukarı (X)' },
  { id: 'ED50_6', ad: 'ED50 6° (UTM)', kisa: 'ED50 6°', a: 'Sağa (Y)', b: 'Yukarı (X)' }
];
/** Google'ın 39°08'46.3"N biçimi ya da ondalık derece */
export function dereceOku(t: string): number {
  const m = String(t || '').match(/(-?\d+(?:[.,]\d+)?)[°\s]+(\d+(?:[.,]\d+)?)['′\s]+(\d+(?:[.,]\d+)?)["″\s]*([NSEWKGDBnsewkgdb])?/);
  if (!m) return parseFloat(String(t).replace(',', '.'));
  const v = Math.abs(+m[1].replace(',', '.')) + (+m[2].replace(',', '.')) / 60 + (+m[3].replace(',', '.')) / 3600;
  return (+m[1].replace(',', '.')) < 0 || /[SWsw]/.test(m[4] || '') ? -v : v;
}
export const dmsYaz = (v: number, enlem: boolean) => { const s = v < 0 ? (enlem ? 'S' : 'W') : (enlem ? 'N' : 'E'); const a = Math.abs(v), d = Math.floor(a), mn = Math.floor((a - d) * 60), sn = ((a - d) * 60 - mn) * 60; return `${d}°${String(mn).padStart(2, '0')}'${sn.toFixed(2)}"${s}`; };
/** "39.1462, 34.1583" ya da "39°08'46.3\"N 34°09'29.9\"E" tek kutuya yapıştırılırsa ikiye ayırır */
export function yapistirAyir(t: string): [string, string] | null {
  const dms = t.match(/(-?\d+[°\s]+\d+['′\s]+[\d.,]+["″]?\s*[NSns])\s*,?\s*(-?\d+[°\s]+\d+['′\s]+[\d.,]+["″]?\s*[EWew])/);
  if (dms) return [dms[1], dms[2]];
  const ond = t.trim().match(/^(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)$/);
  return ond ? [ond[1], ond[2]] : null;
}
export interface Satir { id: Sistem | 'dms' | 'ed50geo'; ad: string; deger: string }
export interface Donusum { lat: number; lon: number; satirlar: Satir[]; uyari: string | null }
const utmDilim = (lon: number) => { const z = Math.floor((lon + 180) / 6) + 1; return { z, cm: 6 * z - 183 }; };

/** Her sistemden WGS84'e, oradan bütün sistemlere. dilim: 3° sistemlerde 33 (dilim 11) ya da 36 (dilim 12) orta meridyen. */
export function donustur(sistem: Sistem, aYazi: string, bYazi: string, dilim: 33 | 36 = 33): Donusum | string {
  let a: number, b: number, lat: number, lon: number, uyari: string | null = null;
  if (sistem === 'derece') {
    lat = dereceOku(aYazi); lon = dereceOku(bYazi);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return 'Enlem ve boylamı yazın. Ör. 39.1462 ve 34.1583, ya da Google’dan kopyaladığınız 39°08\'46.3"N.';
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return 'Bu değerler derece değil, metre gibi görünüyor. Yukarıdan ITRF96 ya da ED50 sistemini seçin.';
  } else {
    a = parseFloat(String(aYazi).replace(/\s/g, '').replace(',', '.')); b = parseFloat(String(bYazi).replace(/\s/g, '').replace(',', '.'));
    if (!Number.isFinite(a) || !Number.isFinite(b)) return 'Sağa (Y) ve yukarı (X) değerlerini metre olarak yazın.';
    if (a > 1e6 && b < 1e6) { [a, b] = [b, a]; uyari = 'Sağa ve yukarı yer değiştirmiş görünüyordu; düzeltilerek hesaplandı (sağa küçük, yukarı büyük sayıdır).'; }
    if (sistem === 'UTM6') [lat, lon] = tmGeri(a, b, 33, ELL.grs80, UTM_K);
    else if (sistem === 'ITRF96') [lat, lon] = tmGeri(a, b, dilim, ELL.grs80);
    else if (sistem === 'ED50_6') [lat, lon] = ed50Grid2Wgs(a, b, 33, UTM_K);
    else [lat, lon] = ed50Grid2Wgs(a, b, dilim);
  }
  if (!(lat > KIRSEHIR.s && lat < KIRSEHIR.n && lon > KIRSEHIR.w && lon < KIRSEHIR.e)) uyari = 'Bu nokta Kırşehir sınırının dışına düşüyor. Sistem ya da dilim doğru mu?' + (uyari ? ' ' + uyari : '');
  const cm3 = sistem === 'ITRF96' || sistem === 'ED50' ? dilim : lon < 34.5 ? 33 : 36; const z3 = cm3 === 33 ? 11 : 12; const u = utmDilim(lon);
  const xy = ([e, n]: [number, number]) => `${e.toFixed(2)} , ${n.toFixed(2)}`;
  const [la50, lo50] = wgs2Ed50Geo(lat, lon);
  const satirlar: Satir[] = [
    { id: 'derece', ad: 'Enlem, boylam (WGS84)', deger: `${lat.toFixed(7)} , ${lon.toFixed(7)}` },
    { id: 'dms', ad: 'Derece-dakika-saniye (Google)', deger: `${dmsYaz(lat, true)} ${dmsYaz(lon, false)}` },
    { id: 'ITRF96', ad: `ITRF96 3° · dilim ${z3} (${cm3}°) · sağa, yukarı`, deger: xy(tmIleri(lat, lon, cm3, ELL.grs80)) },
    { id: 'UTM6', ad: `WGS84 UTM 6° · dilim ${u.z} · sağa, yukarı`, deger: xy(tmIleri(lat, lon, u.cm, ELL.grs80, UTM_K)) },
    { id: 'ED50', ad: `ED50 3° · dilim ${z3} (${cm3}°) · sağa, yukarı`, deger: xy(wgs2Ed50Grid(lat, lon, cm3)) },
    { id: 'ED50_6', ad: `ED50 6° · dilim ${u.z} · sağa, yukarı`, deger: xy(wgs2Ed50Grid(lat, lon, u.cm, UTM_K)) },
    { id: 'ed50geo', ad: 'ED50 enlem, boylam', deger: `${la50.toFixed(7)} , ${lo50.toFixed(7)}` }
  ];
  return { lat, lon, satirlar, uyari };
}
