// 3B maketin hesapları: coğrafi konum ↔ makette metre, arazi ızgarası, uydu karoları ve gün ışığı. Saf fonksiyonlar.
export type LL = [number, number];
export interface Cerceve {
  lat0: number; lon0: number; /** kuyu → depo yönü (doğu, kuzey) */ ue: number; un: number; /** kuyu–depo arası, m */ L: number;
  /** maketin eni (x), derinliği (z) ve ön yüzü (m) */ en: number; derinlik: number; zOn: number;
}
const MD = 111_320;
const kos = (lat: number) => Math.cos((lat * Math.PI) / 180);
/** x: kuyudan depoya doğru (sağa), z: bakan kişiye doğru; orta nokta sıfır */
export function yerele(c: Pick<Cerceve, 'lat0' | 'lon0' | 'ue' | 'un'>, lat: number, lon: number): [number, number] {
  const e = (lon - c.lon0) * MD * kos(c.lat0), n = (lat - c.lat0) * MD;
  return [e * c.ue + n * c.un, e * c.un - n * c.ue];
}
export function cografyaya(c: Cerceve, x: number, z: number): LL {
  const e = x * c.ue + z * c.un, n = x * c.un - z * c.ue;
  return [c.lat0 + n / MD, c.lon0 + e / (MD * kos(c.lat0))];
}
/** enKat: maketin eni, uç noktalar arasının kaç katı olsun */
export function cerceve(yol: LL[], enKat = 1.5): Cerceve {
  const a = yol[0], b = yol[yol.length - 1];
  const lat0 = (a[0] + b[0]) / 2, lon0 = (a[1] + b[1]) / 2;
  const e = (b[1] - a[1]) * MD * kos(lat0), n = (b[0] - a[0]) * MD, L = Math.hypot(e, n);
  const t = { lat0, lon0, ue: L ? e / L : 1, un: L ? n / L : 0 };
  const en = Math.max(L * enKat, L + 260);
  const zOn = Math.max(...yol.map(p => yerele(t, p[0], p[1])[1])) + en * 0.025;
  return { ...t, L, en, derinlik: Math.max(en * 0.6, 220), zOn };
}
export function izgara(c: Cerceve, nx: number, nz: number) {
  const out: { x: number; z: number; lat: number; lon: number }[] = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = -c.en / 2 + (i / (nx - 1)) * c.en, z = c.zOn - c.derinlik + (j / (nz - 1)) * c.derinlik;
    const [lat, lon] = cografyaya(c, x, z); out.push({ x, z, lat, lon });
  }
  return out;
}
/** nx×nz ızgarada (satır satır) u,v ∈ [0,1] noktasının değeri */
export function aradeger(h: number[], nx: number, nz: number, u: number, v: number) {
  const x = Math.min(1, Math.max(0, u)) * (nx - 1), y = Math.min(1, Math.max(0, v)) * (nz - 1);
  const i = Math.min(nx - 2, Math.floor(x)), j = Math.min(nz - 2, Math.floor(y)), a = x - i, b = y - j;
  const d = (p: number, q: number) => h[q * nx + p];
  return d(i, j) * (1 - a) * (1 - b) + d(i + 1, j) * a * (1 - b) + d(i, j + 1) * (1 - a) * b + d(i + 1, j + 1) * a * b;
}
/** Köy gerçek yerinde; maketin dışındaysa ya da bir yapının üstüne geliyorsa deponun yanında, köy yönünde */
export function koyYeri(c: Cerceve, koy?: LL | null): [number, number] {
  const depo: [number, number] = [c.L / 2, 0];
  const p = koy ? yerele(c, koy[0], koy[1]) : null;
  const icte = (q: [number, number]) => Math.abs(q[0]) < c.en * 0.42 && q[1] < c.zOn - c.derinlik * 0.18 && q[1] > c.zOn - c.derinlik * 0.85;
  if (p && icte(p) && Math.hypot(p[0] - depo[0], p[1] - depo[1]) > c.en * 0.1 && Math.hypot(p[0] + depo[0], p[1]) > c.en * 0.1) return p;
  let dx = p ? p[0] - depo[0] : 0.5, dz = p ? p[1] - depo[1] : -1; const m = Math.hypot(dx, dz) || 1; dx /= m; dz /= m;
  const sik = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
  return [sik(depo[0] + dx * c.en * 0.19, -c.en * 0.41, c.en * 0.41), sik(depo[1] + dz * c.en * 0.19, c.zOn - c.derinlik * 0.84, c.zOn - c.derinlik * 0.3)];
}
/** Web Mercator piksel konumu */
export function mercator(lat: number, lon: number, z: number): [number, number] {
  const b = 256 * 2 ** z, s = Math.sin((lat * Math.PI) / 180);
  return [((lon + 180) / 360) * b, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * b];
}
/** Verilen noktaları örten, en çok 64 karoluk en yakın yakınlık düzeyi */
export function karoDuzeni(noktalar: LL[], hedefPiksel: number) {
  for (let z = 17; ; z--) {
    const p = noktalar.map(n => mercator(n[0], n[1], z)), xs = p.map(q => q[0]), ys = p.map(q => q[1]);
    const x0 = Math.floor(Math.min(...xs) / 256), x1 = Math.floor(Math.max(...xs) / 256), y0 = Math.floor(Math.min(...ys) / 256), y1 = Math.floor(Math.max(...ys) / 256);
    if (z <= 10 || (Math.max(...xs) - Math.min(...xs) <= hedefPiksel * 1.5 && (x1 - x0 + 1) * (y1 - y0 + 1) <= 64)) return { z, x0, y0, x1, y1 };
  }
}
/** Benzetim saatine göre gün ışığı: 0 gece, 1 gündüz; gün doğumu ve batımında ara değer */
export function gunIsigi(t: number) {
  const d = new Date(t), h = d.getHours() + d.getMinutes() / 60;
  const gec = (a: number, b: number) => { const k = Math.min(1, Math.max(0, (h - a) / (b - a))); return k * k * (3 - 2 * k); };
  return gec(6.5, 8.25) * (1 - gec(16.75, 18.5));
}
