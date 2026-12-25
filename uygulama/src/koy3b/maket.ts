// KÖY 3B MAKETİ (genel) — köy ağındaki her tesis kendi tipine göre parça kütüphanesinden kurulur ve gerçek konumuna,
// gerçek araziye (kot) ve uydu görüntüsünün üstüne yerleşir: cazibeli kaynak (binasız: topraktan kaynayan gözler, kaptaj havuzu),
// kuyu (sondaj başı, pano), depo (toprak üstü prefabrik gözler + vana odası; gömülü betonarme + üstünde manevra odası;
// toprak üstü betonarme), hatlar (çizili güzergâh ya da kuş uçuşu) ve köy. Yapılar görünsün diye büyütülmüştür; yerler ölçeklidir.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { paylasilanDokuyuBirak, yorungeKapat } from '@/ortak/yorunge';
import { aradeger, cografyaya, gunIsigi, yerele, type Cerceve } from '@/karahidir/yerel';
import type { Dugum, KoyAgi, LL } from './ag';

type XZ = [number, number];
export interface NoktaDurum { baslik: string; alt: string; ton?: 'ok' | 'tehlike' | ''; /** depo doluluk yüzdesi */ yuzde?: number; /** pompa çalışıyor */ calisiyor?: boolean }
export interface MaketDurum { noktalar: Record<string, NoktaDurum>; /** kenar anahtarı (kaynak>hedef) → su akıyor mu */ akan: Record<string, boolean>; koyeAkan: Record<string, boolean>; koy: NoktaDurum; t: number; durdu: boolean }
export interface KoyMaketi { guncelle: (d: MaketDurum) => void; odakla: (kod: string) => void; /** seçili tesisi halkayla işaretle */ isaretle: (kod: string | null) => void; doku: (r: HTMLCanvasElement, uv: (lat: number, lon: number) => [number, number]) => void; kapat: () => void }

const EN = 100, TABAN = -6;
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const yumusak = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
function rastgele(tohum: number) { let s = tohum; return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; }

/** Köy ağının bütün noktalarını kuzeyi yukarıda tutarak içine alan çerçeve (x doğuya, z güneye) */
export function koyCercevesi(noktalar: LL[]): Cerceve {
  const lat0 = (Math.min(...noktalar.map(p => p[0])) + Math.max(...noktalar.map(p => p[0]))) / 2, lon0 = (Math.min(...noktalar.map(p => p[1])) + Math.max(...noktalar.map(p => p[1]))) / 2;
  const t = { lat0, lon0, ue: 1, un: 0 };
  const yer = noktalar.map(p => yerele(t, p[0], p[1])), xs = yer.map(p => p[0]), zs = yer.map(p => p[1]);
  const gx = Math.max(...xs) - Math.min(...xs), gz = Math.max(...zs) - Math.min(...zs);
  const en = Math.max(gx * 1.35 + 160, (gz * 1.35 + 160) / 0.7, 320), derinlik = Math.max(gz * 1.35 + 160, en * 0.6);
  const ortaZ = (Math.max(...zs) + Math.min(...zs)) / 2;
  return { ...t, L: Math.max(gx, gz), en, derinlik, zOn: ortaZ + derinlik / 2 };
}

export function kurKoyMaketi(kap: HTMLElement, ag: KoyAgi, c: Cerceve, kot: number[] | null, nx: number, nz: number, koyKonum: LL, secildi?: (kod: string) => void): KoyMaketi {
  const S = EN / c.en, hareketAz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const zOn = c.zOn * S, zArka = (c.zOn - c.derinlik) * S;
  const yerel = (p: LL): XZ => { const [x, z] = yerele(c, p[0], p[1]); return [x * S, z * S]; };
  // yapıların büyütme katsayısı: köy ne kadar genişse o kadar büyütülür ki yapılar seçilebilsin
  const B = Math.min(1.1, Math.max(.32, 160 / c.en * 1.8));

  const cizici = new THREE.WebGLRenderer({ antialias: true });
  cizici.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  cizici.shadowMap.enabled = true; cizici.toneMapping = THREE.ACESFilmicToneMapping;
  cizici.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
  kap.appendChild(cizici.domElement);
  const sahne = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(38, 2, .3, 1500);
  const kontrol = new OrbitControls(kamera, cizici.domElement);
  kontrol.maxPolarAngle = Math.PI * .49; kontrol.minDistance = 4; kontrol.maxDistance = 330; kontrol.screenSpacePanning = true;

  // ── Arazi ──
  let ham = kot;
  if (!ham) { ham = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) ham.push(1100 + 30 * Math.sin(i / nx * 3) + 20 * Math.cos(j / nz * 4)); }
  const duz = ham.map((_, k) => { const i = k % nx, j = (k - i) / nx; let t = 0, n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = i + a, q = j + b; if (p >= 0 && p < nx && q >= 0 && q < nz) { t += ham![q * nx + p]; n++; } } return t / n; });
  const enAz = Math.min(...duz), aralik = Math.max(...duz) - enAz;
  const abartma = Math.min(5, Math.max(1, 10 / Math.max(.01, aralik * S)));
  const hamY = (x: number, z: number) => (aradeger(duz, nx, nz, x / EN + .5, (z - zArka) / (zOn - zArka)) - enAz) * S * abartma;
  const yerler = new Map(ag.dugumler.map(d => [d.kod, yerel(d.konum)]));
  // köy yerleşimi tesislerin üstüne düşerse en yakın tesisten uzağa kaydırılır (köy gösterimdir; tesisler gerçek yerinde kalır)
  const koyXZ = ((): XZ => {
    let [x, z] = yerel(koyKonum); const pay = 9 * B + 3;
    for (let k = 0; k < 8; k++) {
      const yakin = [...yerler.values()].map(p => ({ p, m: Math.hypot(p[0] - x, p[1] - z) })).sort((a, b2) => a.m - b2.m)[0];
      if (!yakin || yakin.m >= pay) break;
      const dx = yakin.m > .01 ? (x - yakin.p[0]) / yakin.m : 0, dz = yakin.m > .01 ? (z - yakin.p[1]) / yakin.m : 1;
      x = yakin.p[0] + dx * pay; z = yakin.p[1] + dz * pay;
    }
    return [Math.min(EN / 2 - 6, Math.max(-EN / 2 + 6, x)), Math.min(zOn - 6, Math.max(zArka + 6, z))];
  })();
  const duzluk = [...[...yerler.values()].map(p => ({ x: p[0], z: p[1], r: 3.2 * B, y: hamY(p[0], p[1]) })), { x: koyXZ[0], z: koyXZ[1], r: 4, y: hamY(koyXZ[0], koyXZ[1]) }];
  const zemin = (x: number, z: number) => duzluk.reduce((y, p) => y + (p.y - y) * yumusak(p.r * 1.7, p.r, Math.hypot(x - p.x, z - p.z)), hamY(x, z));
  const taban = (n: XZ) => v3(n[0], zemin(n[0], n[1]), n[1]);

  const mat = (renk: THREE.ColorRepresentation, ek: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: renk, roughness: .85, metalness: 0, ...ek });
  const M = {
    beton: mat('#c3c8cd'), betonKoyu: mat('#8d949c'), turkuaz: mat('#45c3dd', { roughness: .8 }), bitum: mat('#1c1e21', { roughness: .92 }), gri: mat('#b9bec4'),
    celik: mat('#46525f', { metalness: .8, roughness: .4 }), boru: mat('#1f4f87', { metalness: .35, roughness: .38 }), pano: mat('#c9ccd1', { metalness: .5, roughness: .45 }),
    duvar: mat('#e9e0cf'), duvar2: mat('#f4f1ea'), kiremit: mat('#b4523a', { roughness: .7 }), tas: mat('#b9a88f'), kavak: mat('#4e6b33'),
    cam: mat('#dfe7ee', { transparent: true, opacity: .18, roughness: .2, depthWrite: false }), su: mat('#2b86d9', { emissive: '#1d5fa0', emissiveIntensity: .35 }),
    dere: mat('#3f8fc9', { transparent: true, opacity: .88, roughness: .1, metalness: .25, depthWrite: false }), islak: mat('#6d5f45', { transparent: true, opacity: .7, roughness: 1, depthWrite: false }),
    pencere: mat('#5b7187', { emissive: '#ffce73', emissiveIntensity: 0, roughness: .3 })
  };
  const ag_ = (g: THREE.BufferGeometry, m: THREE.Material, golge = true) => { const o = new THREE.Mesh(g, m); o.castShadow = golge; o.receiveShadow = true; return o; };
  const ekle = <T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0, ust: THREE.Object3D = sahne) => { o.position.set(x, y, z); ust.add(o); return o; };
  const kutu = (w: number, h: number, d: number, m: THREE.Material) => ag_(new THREE.BoxGeometry(w, h, d), m);
  const silindir = (r1: number, r2: number, h: number, m: THREE.Material, n = 18) => ag_(new THREE.CylinderGeometry(r1, r2, h, n), m);

  const NX = 160, NZ = 110;
  const zg = new THREE.PlaneGeometry(1, 1, NX, NZ); const yer = zg.attributes.position as THREE.BufferAttribute;
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const k = j * (NX + 1) + i, x = -EN / 2 + (i / NX) * EN, z = zArka + (j / NZ) * (zOn - zArka); yer.setXYZ(k, x, zemin(x, z), z); }
  zg.computeVertexNormals();
  const araziMat = mat('#a89a66', { roughness: .97 });
  sahne.add(ag_(zg, araziMat));
  const yanMat = mat('#8a6a48', { side: THREE.DoubleSide });
  const yuz = (ax: number, az: number, bx: number, bz: number, n: number) => {
    const p: number[] = [], idx: number[] = [];
    for (let i = 0; i <= n; i++) { const k = i / n, x = ax + (bx - ax) * k, z = az + (bz - az) * k; p.push(x, zemin(x, z), z, x, TABAN, z); if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); sahne.add(ag_(g, yanMat, false));
  };
  yuz(-EN / 2, zOn, EN / 2, zOn, 100); yuz(EN / 2, zOn, EN / 2, zArka, 70); yuz(EN / 2, zArka, -EN / 2, zArka, 70); yuz(-EN / 2, zArka, -EN / 2, zOn, 70);

  // ── Parça kütüphanesi (yerel metre ölçüsünde gruplar, B ile küçültülür) ──
  const bant = (u: THREE.Object3D, x: number, z: number, w: number, h: number, d: number, ust: THREE.Material = M.turkuaz) => {
    ekle(kutu(w, Math.min(1.2, h), d, M.bitum), x, Math.min(1.2, h) / 2, z, u);
    if (h > 1.2) ekle(kutu(w, h - 1.2, d, ust), x, 1.2 + (h - 1.2) / 2, z, u);
  };
  // Odalar: vana odası (deponun yanında, 3,0 × 3,0 m) ve manevra odası (gömülü deponun üstünde, 4,0 × 3,0 m; vanalar ve elektrik panosu)
  const oda = (u: THREE.Object3D, x: number, y: number, z: number, w: number, d: number) => {
    const g = ekle(new THREE.Group(), x, y, z, u);
    bant(g, 0, 0, w, 2.6, d); ekle(kutu(.8, 2, .05, mat('#34466f', { metalness: .5 })), -w / 2 + .7, 1, d / 2 + .03, g); ekle(kutu(w + .1, .12, d + .1, M.betonKoyu), 0, 2.66, 0, g);
    ekle(kutu(.5, .35, .04, mat('#b0bccb', { metalness: .4 })), w / 2 - .6, 2.1, d / 2 + .03, g);   // havalandırma menfezi
    return g;
  };
  type Parca = { kok: THREE.Group; gosterge?: THREE.Mesh; isik?: THREE.MeshStandardMaterial; ust: number; /** borular depoya bu noktadan (vana/manevra odası) girer ve çıkar; yerel koordinat */ ag?: [number, number] };
  const OLCEK = B * .55;
  // DEPO — ölçü kayıttan: bir göz hacmi ve göz sayısı (toprak üstü), toplam hacim (gömülü, 3 m su derinliği)
  const depoParca = (n: Dugum, p: THREE.Vector3): Parca => {
    const g = ekle(new THREE.Group(), p.x, p.y, p.z); g.scale.setScalar(OLCEK);
    const gosterge = ag_(new THREE.BoxGeometry(.5, 1, .5), M.su, false), odaT = n.maket.oda;
    if (n.depoTip === 'gomulu') {
      const derinlik = 3, d = Math.sqrt(Math.max(10, n.hacimM3) / derinlik / 1.5), w = d * 1.5, goz = Math.max(1, Math.min(6, n.gozSayisi));
      ekle(kutu(w + .6, .3, d + .6, M.betonKoyu), 0, .15, 0, g); ekle(ag_(new THREE.BoxGeometry(w, .05, d), M.cam, false), 0, .32, 0, g);
      for (let i = 1; i < goz; i++) ekle(kutu(.12, .06, d, M.beton), -w / 2 + (w * i) / goz, .33, 0, g);        // gözleri ayıran perde duvarlar
      ekle(ag_(new THREE.BoxGeometry(w - .2, 1, d - .2), mat('#2b86d9', { transparent: true, opacity: .55, depthWrite: false }), false), 0, -.6, 0, g).name = 'gomuluSu';
      if (odaT === 'manevra') oda(g, w / 2 - 2.2, .3, 0, 4, 3); else if (odaT === 'vana') oda(g, w / 2 + 2, 0, 0, 3, 3);
      const agN: [number, number] = odaT === 'manevra' ? [w / 2 - 2.2, 1.6] : odaT === 'vana' ? [w / 2 + 2, 1.6] : [w / 2 + .3, 0];
      ekle(kutu(.7, .5, .7, M.betonKoyu), -w / 2 + .8, .55, -d / 2 + .8, g);                                     // kapak bacası
      ekle(gosterge, -w / 2 + 1, .4, d / 2 - .4, g);
      return { kok: g, gosterge, ust: odaT === 'manevra' ? 3.2 : 1.2, ag: agN };
    }
    const nG = Math.max(1, Math.min(6, n.gozSayisi)), f = Math.min(2.2, Math.max(.6, Math.sqrt(n.gozHacim / 25))), gw = 3.6 * f, gd = 3.4 * f, gh = n.gozHacim > 60 ? 3.4 : n.depoTip === 'betonarme' ? 3 : 2.8;
    const adim = gw + .3, bas = -((nG - 1) * adim) / 2 - (odaT !== 'yok' ? 1.6 : 0);
    ekle(kutu(nG * adim + (odaT !== 'yok' ? 3.6 : .4), .24, gd + .6, M.beton), odaT !== 'yok' ? 0 : bas + ((nG - 1) * adim) / 2, -.1, 0, g);
    for (let i = 0; i < nG; i++) {
      const x = bas + i * adim;
      if (n.depoTip === 'betonarme') { ekle(kutu(gw, gh, gd, M.gri), x, gh / 2, 0, g); ekle(kutu(gw + .2, .15, gd + .2, M.betonKoyu), x, gh + .05, 0, g); }
      else bant(g, x, 0, gw, gh, gd);
      ekle(kutu(.6, .08, .6, M.betonKoyu), x, gh + .1, -gd / 4, g);                                               // üst kapak
    }
    if (odaT === 'vana') oda(g, bas + nG * adim + .1, 0, 0, 3, 3);
    else if (odaT === 'manevra') oda(g, bas + nG * adim + .6, 0, 0, 4, 3);
    const agN: [number, number] = odaT === 'yok' ? [bas + (nG - .5) * adim + .2, gd / 2 + .4] : [bas + nG * adim + (odaT === 'manevra' ? .6 : .1), 1.6];
    ekle(ag_(new THREE.BoxGeometry(.4, gh - .4, .06), M.cam, false), bas, gh / 2, gd / 2 + .05, g);
    ekle(gosterge, bas, .3, gd / 2 + .05, g); gosterge.scale.set(.6, 1, .2);
    return { kok: g, gosterge, ust: gh + .8, ag: agN };
  };
  // KUYU — sahada 3,0 × 2,0 m prefabrik pompa kabini (tek eğimli çatı: kapı cephesi 2,75 m, arka 2,65 m; 30 cm su basman; köşe sacları; 0,70 × 2,00 m kapı; tabela).
  // Kuyu başı ve pano kabinin içindedir; terfi borusu yan duvardan çıkar. İstenirse tel çit ve GES masası.
  const tabelaDokusu = (() => {
    let t: THREE.CanvasTexture | null = null;
    return () => {
      if (t) return t;
      const k = document.createElement('canvas'); k.width = 512; k.height = 112; const g = k.getContext('2d')!;
      g.fillStyle = '#14204f'; g.fillRect(0, 0, 512, 112); g.strokeStyle = '#c8102e'; g.lineWidth = 8; g.strokeRect(10, 10, 492, 92);
      g.fillStyle = '#fff'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('KIRŞEHİR İL ÖZEL İDARESİ', 256, 58);
      t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; return t;
    };
  })();
  const kabin = (u: THREE.Object3D) => {
    const EW = 3, NS = 2, ON = 2.75, ARKA = 2.65, SB = .3;
    ekle(kutu(EW + .6, SB, NS + .6, M.beton), 0, SB / 2, 0, u);
    const sekil = new THREE.Shape(); sekil.moveTo(0, 0); sekil.lineTo(-NS, 0); sekil.lineTo(-NS, ON); sekil.lineTo(0, ARKA); sekil.closePath();
    const govde = ag_(new THREE.ExtrudeGeometry(sekil, { depth: EW, bevelEnabled: false }), mat('#dfe4e8', { roughness: .5, metalness: .15 }));
    govde.rotation.y = Math.PI / 2; ekle(govde, -EW / 2, SB, -NS / 2, u);
    const egim = Math.atan2(ON - ARKA, NS), cati = kutu(EW + .2, .06, Math.hypot(NS, ON - ARKA) + .2, mat('#5b6670', { metalness: .6, roughness: .42 }));
    cati.rotation.x = -egim; ekle(cati, 0, SB + (ON + ARKA) / 2 + .03, 0, u);
    for (const [x, z, h] of [[-EW / 2, -NS / 2, ARKA], [EW / 2, -NS / 2, ARKA], [-EW / 2, NS / 2, ON], [EW / 2, NS / 2, ON]]) ekle(kutu(.085, h, .085, mat('#334155', { metalness: .4 })), x, SB + h / 2, z, u);
    ekle(kutu(.76, 2.03, .02, mat('#334155')), 0, SB + 1.01, NS / 2 + .012, u); ekle(kutu(.7, 2, .01, mat('#64748b', { metalness: .3, roughness: .5 })), 0, SB + 1, NS / 2 + .024, u);
    ekle(kutu(.03, .14, .03, mat('#e2e8f0', { metalness: .8 })), .27, SB + 1, NS / 2 + .04, u);
    const tb = new THREE.Mesh(new THREE.PlaneGeometry(2.3, .5), new THREE.MeshBasicMaterial({ map: tabelaDokusu() })); ekle(tb, 0, SB + ON - .32, NS / 2 + .03, u);
    const boru = silindir(.06, .06, 1.2, M.boru, 10); boru.rotation.z = Math.PI / 2; ekle(boru, EW / 2 + .6, SB + .5, -.3, u);   // terfi çıkışı (yan duvar)
    ekle(silindir(.06, .06, .8, M.boru, 10), EW / 2 + 1.2, SB + .1, -.3, u);
  };
  const kuyuParca = (n: Dugum, p: THREE.Vector3): Parca => {
    const g = ekle(new THREE.Group(), p.x, p.y, p.z); g.scale.setScalar(OLCEK);
    const isik = mat('#596573', { emissive: '#18c964', emissiveIntensity: 0 });
    if (n.maket.kabin) {
      kabin(g);
      ekle(ag_(new THREE.SphereGeometry(.12, 12, 12), isik, false), .75, .3 + 2.2, 1.06, g);               // çalışma lambası (kapı üstü)
    } else {
      ekle(kutu(3.2, .25, 3.2, M.beton), 0, .12, 0, g);
      ekle(silindir(.35, .35, 1.1, M.celik), 0, .8, 0, g); ekle(silindir(.5, .5, .12, M.celik), 0, 1.35, 0, g);
      ekle(silindir(.12, .12, 1.2, M.boru), .6, 1.2, 0, g).rotation.z = Math.PI / 2;
      ekle(kutu(1, 1.6, .6, M.pano), -1, 1.05, -1, g);
      ekle(ag_(new THREE.SphereGeometry(.18, 12, 12), isik, false), -1, 1.95, -.7, g);
    }
    if (n.maket.ges) {
      const panel = mat('#1e3a6e', { metalness: .5, roughness: .3 });
      for (let i = 0; i < 3; i++) { const m = ekle(kutu(1.1, .04, 1.7, panel), -1.3 + i * 1.2, 1.1, 3.4, g); m.rotation.x = -.5; ekle(silindir(.03, .03, 1, M.celik, 6), -1.3 + i * 1.2, .5, 3.7, g); ekle(silindir(.03, .03, .5, M.celik, 6), -1.3 + i * 1.2, .25, 3.0, g); }
    }
    if (n.maket.cit) {
      const W = 9, D = n.maket.ges ? 10 : 7, oz = n.maket.ges ? 1.4 : 0, ag2 = mat('#9aa3ab', { transparent: true, opacity: .28, side: THREE.DoubleSide, depthWrite: false });
      const kenar: [number, number, number, number][] = [[-W / 2, -D / 2, W / 2, -D / 2], [W / 2, -D / 2, W / 2, D / 2], [W / 2, D / 2, 1, D / 2], [-1, D / 2, -W / 2, D / 2], [-W / 2, D / 2, -W / 2, -D / 2]];
      for (const [ax, az, bx, bz] of kenar) {
        const L = Math.hypot(bx - ax, bz - az), n2 = Math.max(1, Math.round(L / 2));
        for (let i = 0; i <= n2; i++) ekle(silindir(.04, .04, 1.8, M.celik, 6), ax + (bx - ax) * i / n2, .9, az + (bz - az) * i / n2 + oz, g);
        const m = ag_(new THREE.PlaneGeometry(L, 1.7), ag2, false); m.rotation.y = -Math.atan2(bz - az, bx - ax); ekle(m, (ax + bx) / 2, .88, (az + bz) / 2 + oz, g);
      }
    }
    return { kok: g, isik, ust: n.maket.kabin ? 3.4 : 2.6 };
  };
  const kaynakParca = (n: Dugum, p: THREE.Vector3): Parca => {
    // cazibeli kaynak: bina yok; su topraktan gözler hâlinde kaynar, dere gibi birleşir, kaptaj havuzunda toplanıp boruyla alınır
    const g = ekle(new THREE.Group(), p.x, p.y, p.z); g.scale.setScalar(OLCEK);
    const r = rastgele(Math.round(p.x * 100)), nG = n.maket.kaynakGoz;
    for (let i = 0; i < nG; i++) {
      const a = (i / nG) * Math.PI * 1.6 + 2.2 + r() * .4, x = Math.cos(a) * 3.2, z = Math.sin(a) * 3.2;
      ekle(ag_(new THREE.CircleGeometry(1.1, 20), M.islak, false), x, .04, z, g).rotation.x = -Math.PI / 2;
      ekle(ag_(new THREE.CircleGeometry(.4, 16), M.dere, false), x, .07, z, g).rotation.x = -Math.PI / 2;
      const d = ag_(new THREE.PlaneGeometry(.5, Math.hypot(x, z)), M.dere, false); d.rotation.x = -Math.PI / 2; d.rotation.z = Math.atan2(x, z); ekle(d, x / 2, .06, z / 2, g);
    }
    if (n.maket.kaptaj) {
      ekle(ag_(new THREE.CircleGeometry(1.3, 28), mat('#4a9bd6', { transparent: true, opacity: .85, roughness: .1, metalness: .3 }), false), 0, .08, 0, g).rotation.x = -Math.PI / 2;
      const kaya = new THREE.DodecahedronGeometry(.28);
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; const o = ekle(ag_(kaya, M.tas), Math.cos(a) * 1.45, .1, Math.sin(a) * 1.45, g); o.scale.set(1 + (i % 3) * .3, .7, 1); }
    } else ekle(ag_(new THREE.CircleGeometry(.6, 20), M.dere, false), 0, .07, 0, g).rotation.x = -Math.PI / 2;
    return { kok: g, ust: 1.5 };
  };
  const parcalar = new Map<string, Parca>();
  for (const d of ag.dugumler) {
    const p = taban(yerler.get(d.kod)!);
    const pr = d.tur === 'depo' ? depoParca(d, p) : d.tur === 'kuyu' ? kuyuParca(d, p) : kaynakParca(d, p);
    pr.kok.userData.kod = d.kod; parcalar.set(d.kod, pr);
  }
  // boru ucu deponun üstünden değil, vana/manevra odasından girer-çıkar (boru depo içinden geçmez)
  const odaNoktasi = (kod: string): XZ | null => { const p = parcalar.get(kod); if (!p?.ag) return null; p.kok.updateMatrixWorld(true); const v = p.kok.localToWorld(v3(p.ag[0], 0, p.ag[1])); return [v.x, v.z]; };
  const depoUclari = (yol: XZ[], bas: string, son: string): XZ[] => { const l = [...yol]; const a = odaNoktasi(bas), b = odaNoktasi(son); if (a) l[0] = a; if (b) l[l.length - 1] = b; return l; };
  // seçili tesisin altında halka
  const halka = ag_(new THREE.RingGeometry(.86, 1, 48), new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false }), false);
  halka.rotation.x = -Math.PI / 2; halka.visible = false; halka.renderOrder = 3; sahne.add(halka);

  // ── Hatlar: zeminin üstünden güzergâh (gerçekte gömülü); su akarken üstünde akış dokusu kayar ──
  const akisDokusu = () => { const k = document.createElement('canvas'); k.width = 64; k.height = 8; const g = k.getContext('2d')!; const d = g.createLinearGradient(0, 0, 40, 0); d.addColorStop(0, 'rgba(190,235,255,0)'); d.addColorStop(.7, 'rgba(190,235,255,.95)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 40, 8); const t = new THREE.CanvasTexture(k); t.wrapS = THREE.RepeatWrapping; return t; };
  const hatYap = (yol: XZ[], r: number, renk: THREE.Material) => {
    const iz: THREE.Vector3[] = [];
    for (let i = 1; i < yol.length; i++) {
      const [ax, az] = yol[i - 1], [bx, bz] = yol[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / .7));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; iz.push(v3(x, zemin(x, z) + r + .08, z)); }
    }
    if (iz.length < 2) return null;
    const egri = new THREE.CatmullRomCurve3(iz, false, 'catmullrom', .08), boy = egri.getLength();
    sahne.add(ag_(new THREE.TubeGeometry(egri, Math.max(40, Math.round(boy * 5)), r, 8), renk));
    const t = akisDokusu(); t.repeat.set(boy / 1.6, 1);
    const o = ag_(new THREE.TubeGeometry(egri, Math.max(40, Math.round(boy * 5)), r * 1.15, 8), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }), false);
    o.renderOrder = 2; o.visible = false; sahne.add(o);
    return { o, t };
  };
  const hatlar = new Map<string, NonNullable<ReturnType<typeof hatYap>>>();
  const BR = Math.max(.035, .15 * B);   // boru yarıçapı yapılarla aynı oranda büyütülür
  for (const k of ag.kenarlar) { const h = hatYap(depoUclari(k.yol.map(yerel), k.kaynak, k.hedef), k.tur === 'terfi' ? BR : BR * .8, k.cizili ? M.boru : mat('#5d7fa8', { metalness: .2, roughness: .5 })); if (h) hatlar.set(`${k.kaynak}>${k.hedef}`, h); }
  // Köyün şebekesi (yüklenen projeden): içme suyu şebekesi mavi-yeşil, kollektör (atık su) kahverengi; depo çıkışından şebekeye bağlantı borusu
  const sebekeHat = new Map<string, NonNullable<ReturnType<typeof hatYap>>[]>();
  const sebekeM = mat('#0e9fb8', { metalness: .25, roughness: .45 }), kollektorM = mat('#8a6440', { roughness: .8 });
  for (const sh of ag.sebekeler) {
    const h = hatYap(sh.yol.map(yerel), sh.atiksu ? BR * .6 : BR * .65, sh.atiksu ? kollektorM : sebekeM);
    if (h && sh.depo) (sebekeHat.get(sh.depo) ?? sebekeHat.set(sh.depo, []).get(sh.depo)!).push(h);
  }
  for (const b of ag.sebekeBag) { const h = hatYap(depoUclari(b.yol.map(yerel), b.depo, ''), BR * .7, M.boru); if (h) (sebekeHat.get(b.depo) ?? sebekeHat.set(b.depo, []).get(b.depo)!).push(h); }
  const koyHat = new Map<string, NonNullable<ReturnType<typeof hatYap>>>();
  for (const kod of ag.koyeVeren.filter(k => !sebekeHat.has(k))) { const a = yerler.get(kod)!, h = hatYap([a, [(a[0] + koyXZ[0]) / 2 + .8, (a[1] + koyXZ[1]) / 2], koyXZ], .08, M.boru); if (h) koyHat.set(kod, h); }

  // ── Köy: evler ve cami (köy merkezinin çevresinde, tesislerin üstüne düşmeden) ──
  const r = rastgele(31), koyT = taban(koyXZ), evler: XZ[] = [];
  const EB_ = Math.max(.5, B * 1.2);
  // evler şebeke borularının üstüne oturmaz (borular sokak boyunca, evler yanlarında)
  const boruNokta: XZ[] = [];
  for (const y of [...ag.sebekeler.map(x => x.yol), ...ag.sebekeBag.map(b => b.yol)]) { const l = y.map(yerel); for (let i = 1; i < l.length; i++) { const n = Math.max(1, Math.ceil(Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]) / .4)); for (let k = 0; k <= n; k++) boruNokta.push([l[i - 1][0] + (l[i][0] - l[i - 1][0]) * k / n, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * k / n]); } }
  const bos = (x: number, z: number) => [...yerler.values()].every(([p, q]) => Math.hypot(p - x, q - z) > 3.5 * B + 1) && boruNokta.every(([p, q]) => Math.hypot(p - x, q - z) > 1.1 * EB_) && Math.abs(x) < EN / 2 - 1.5 && z < zOn - 1.5 && z > zArka + 1.5;
  const EB = Math.max(.5, B * 1.2);
  // cami köy ortasında, boruların üstüne gelmeyecek en yakın boş yere
  let camiXZ: XZ = [koyT.x, koyT.z];
  if (!boruNokta.every(([p, q]) => Math.hypot(p - koyT.x, q - koyT.z) > 2.2 * EB)) for (let k = 1; k < 60; k++) { const a = k * 2.4, u = .6 * k * EB * .3, x = koyT.x + Math.cos(a) * u, z = koyT.z + Math.sin(a) * u; if (boruNokta.every(([p, q]) => Math.hypot(p - x, q - z) > 2.2 * EB)) { camiXZ = [x, z]; break; } }
  for (let k = 0; k < 500 && evler.length < 28; k++) {
    const a = r() * 7, u = 1.4 + Math.sqrt(r()) * 7 * EB, x = koyT.x + Math.cos(a) * u, z = koyT.z + Math.sin(a) * u * .75;
    if (!bos(x, z) || evler.some(([p, q]) => Math.hypot(p - x, q - z) < 1.5 * EB) || Math.hypot(x - camiXZ[0], z - camiXZ[1]) < 2.4 * EB) continue;
    evler.push([x, z]);
    const w = (1 + r() * .45) * EB, d = (.8 + r() * .3) * EB, h = (.55 + (r() < .25 ? .35 : 0)) * EB, ev = ekle(new THREE.Group(), x, zemin(x, z), z); ev.rotation.y = (r() - .5) * 1.2;
    ekle(kutu(w, h, d, [M.duvar, M.duvar2, M.tas][k % 3]), 0, h / 2, 0, ev);
    const cati = ag_(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4), M.kiremit); cati.geometry.rotateY(Math.PI / 4); cati.scale.set(w + .2 * EB, .45 * EB, d + .2 * EB); ekle(cati, 0, h + .22 * EB, 0, ev);
    ekle(kutu(.18 * EB, .18 * EB, .03, M.pencere), 0, h * .55, d / 2 + .01, ev);
  }
  const cami = ekle(new THREE.Group(), camiXZ[0], zemin(camiXZ[0], camiXZ[1]), camiXZ[1]); cami.scale.setScalar(.42 * EB);
  ekle(kutu(4, 2.4, 3.6, M.duvar2), 0, 1.2, 0, cami); ekle(ag_(new THREE.SphereGeometry(1.5, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('#8fa6b8', { metalness: .6 })), 0, 2.4, 0, cami);
  ekle(silindir(.34, .42, 7, M.duvar2, 12), 2.7, 3.5, -1, cami);
  const kavak = new THREE.ConeGeometry(.28, 1.6, 8); kavak.translate(0, 1.05, 0);
  for (let k = 0, n = 0; k < 300 && n < 45; k++) { const x = koyT.x + (r() - .5) * 20 * EB, z = koyT.z + (r() - .5) * 14 * EB; if (!bos(x, z) || evler.some(([p, q]) => Math.hypot(p - x, q - z) < EB)) continue; n++; ekle(ag_(kavak, M.kavak), x, zemin(x, z), z).scale.setScalar((.6 + r() * .7) * EB); }

  // ── Gökyüzü ve ışık ──
  const gok = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ust: { value: new THREE.Color('#5d9fe0') }, ufuk: { value: new THREE.Color('#dceefa') } },
    vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 ust; uniform vec3 ufuk; varying float h; void main(){ gl_FragColor = vec4(mix(ufuk, ust, clamp(h*1.8+0.08,0.0,1.0)),1.0); \n#include <colorspace_fragment>\n }' });
  sahne.add(new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), gok));
  const yariKure = new THREE.HemisphereLight('#dcecff', '#8a7650', 1); sahne.add(yariKure);
  const gunes = new THREE.DirectionalLight('#fff2d8', 2); gunes.castShadow = true; gunes.shadow.mapSize.set(2048, 2048); gunes.shadow.bias = -.0006; gunes.shadow.normalBias = .15;
  const sc = gunes.shadow.camera; sc.left = -60; sc.right = 60; sc.top = 50; sc.bottom = -50; sc.near = 10; sc.far = 320; sahne.add(gunes);
  const R = (a: string, b: string, k: number) => new THREE.Color(a).lerp(new THREE.Color(b), k);
  function isikAyarla(t: number) {
    const g = gunIsigi(t), h = new Date(t).getHours() + new Date(t).getMinutes() / 60, k = Math.min(1, Math.max(0, (h - 7) / 10.5)), az = Math.PI * k;
    gunes.position.copy(g > 0 ? v3(Math.cos(az), .22 + Math.sin(az) * .75, Math.sin(az) * .75).normalize().multiplyScalar(150) : v3(-60, 90, 70));
    gunes.intensity = .95 + 1.55 * g; yariKure.intensity = .85 + .35 * g;
    gok.uniforms.ust.value.copy(R('#1b2d57', '#5d9fe0', g)); gok.uniforms.ufuk.value.copy(R('#52689a', '#dceefa', g));
    M.pencere.emissiveIntensity = (1 - g) * 1.6;
  }

  // ── Etiketler ──
  const katman = document.createElement('div'); katman.className = 'sahne3d__etiketler'; kap.appendChild(katman);
  const etiket = (yeri: THREE.Vector3) => { const el = document.createElement('div'); el.className = 'sahne3d__etiket'; const b = document.createElement('b'), s = document.createElement('span'); el.append(b, s); katman.appendChild(el); return { el, b, s, yeri }; };
  const et = new Map<string, ReturnType<typeof etiket>>();
  for (const [kod, p] of parcalar) et.set(kod, etiket(p.kok.position.clone().add(v3(0, p.ust * B * .55 + .4, 0))));
  et.set('koy', etiket(koyT.clone().add(v3(0, 2 * EB, 0))));

  // ── Kamera ──
  let en = 600, boy = 360, secili = 'genel', elle = false, kirli = true;
  const hepsi = [...[...yerler.values()].map(taban), koyT];
  const orta = hepsi.reduce((a, p) => a.add(p), v3(0, 0, 0)).multiplyScalar(1 / hepsi.length);
  const bakisYeri = (kod: string) => {
    const oran = en / boy;
    if (kod === 'genel') {
      const yari = Math.max(...hepsi.map(p => Math.abs(p.x - orta.x)), ...hepsi.map(p => Math.abs(p.z - orta.z) * oran)) + 8;
      const uzak = Math.max(35, yari / (Math.tan((kamera.fov * Math.PI) / 360) * oran));
      return { h: orta.clone(), k: orta.clone().add(v3(-3, 50, 60).normalize().multiplyScalar(uzak)) };
    }
    const p = kod === 'koy' ? koyT : parcalar.get(kod)?.kok.position ?? orta, u = Math.max(1, 1.3 / oran);
    return { h: p.clone().add(v3(0, .6, 0)), k: p.clone().add(v3(3, 6, 9).multiplyScalar(Math.sqrt(u) * Math.max(.8, B * 1.4))) };
  };
  let gecis: { t0: number; k0: THREE.Vector3; h0: THREE.Vector3; k1: THREE.Vector3; h1: THREE.Vector3 } | null = null;
  const odakla = (kod: string, aninda = false) => { secili = kod; const y = bakisYeri(kod); if (aninda || hareketAz) { kamera.position.copy(y.k); kontrol.target.copy(y.h); kontrol.update(); kirli = true; } else gecis = { t0: performance.now(), k0: kamera.position.clone(), h0: kontrol.target.clone(), k1: y.k, h1: y.h }; };
  kontrol.addEventListener('change', () => { kirli = true; });
  kontrol.addEventListener('start', () => { gecis = null; elle = true; });
  // yapıya dokununca seçilir (sürükleme sayılmaz)
  const isin = new THREE.Raycaster(), fare = new THREE.Vector2(); let basla: [number, number] | null = null;
  cizici.domElement.addEventListener('pointerdown', e => { basla = [e.clientX, e.clientY]; });
  cizici.domElement.addEventListener('pointerup', e => {
    if (!basla || Math.hypot(e.clientX - basla[0], e.clientY - basla[1]) > 6 || !secildi) return;
    const r = cizici.domElement.getBoundingClientRect(); fare.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    isin.setFromCamera(fare, kamera);
    for (const h of isin.intersectObjects([...parcalar.values()].map(p => p.kok), true)) { let o: THREE.Object3D | null = h.object; while (o && !o.userData.kod) o = o.parent; if (o) { secildi(o.userData.kod); return; } }
  });

  // ── Durum ve döngü ──
  let d: MaketDurum | null = null; const dol = new Map<string, number>();
  function uygula(dt: number) {
    if (!d) return;
    const hareket = !d.durdu && !hareketAz;
    for (const [kod, p] of parcalar) {
      const n = d.noktalar[kod]; if (!n) continue;
      if (p.gosterge && n.yuzde != null) {
        const eski = dol.get(kod) ?? n.yuzde, y = eski + (n.yuzde - eski) * Math.min(1, dt * 3); dol.set(kod, y);
        const g = p.kok.getObjectByName('gomuluSu');
        const h = Math.max(.03, 2.3 * y / 100); p.gosterge.scale.y = h; p.gosterge.position.y = (g ? .4 : .25) + h / 2;
        if (g) { g.scale.y = Math.max(.05, 3 * y / 100); g.position.y = -3.2 + g.scale.y / 2; }
      }
      if (p.isik) { p.isik.emissiveIntensity = n.calisiyor ? 1.6 : n.ton === 'tehlike' ? 1.2 : 0; p.isik.emissive.set(n.ton === 'tehlike' ? '#ff3b30' : '#18c964'); }
      const e = et.get(kod)!; if (e.b.textContent !== n.baslik) e.b.textContent = n.baslik; if (e.s.textContent !== n.alt) e.s.textContent = n.alt; e.el.dataset.ton = n.ton || '';
    }
    const ek = et.get('koy')!; ek.b.textContent = d.koy.baslik; ek.s.textContent = d.koy.alt; ek.el.dataset.ton = d.koy.ton || '';
    for (const [a, h] of hatlar) { h.o.visible = !!d.akan[a]; if (hareket && h.o.visible) h.t.offset.x -= dt; }
    for (const [a, h] of koyHat) { h.o.visible = !!d.koyeAkan[a]; if (hareket && h.o.visible) h.t.offset.x -= dt * .6; }
    for (const [a, l] of sebekeHat) for (const h of l) { h.o.visible = !!d.koyeAkan[a]; if (hareket && h.o.visible) h.t.offset.x -= dt * .6; }
  }
  const gp = new THREE.Vector3();
  function etiketleriKoy() {
    const konan: { x0: number; x1: number; y0: number; y1: number }[] = [];
    for (const e of et.values()) {
      gp.copy(e.yeri).project(kamera);
      const w = e.el.offsetWidth, h = e.el.offsetHeight, gor = !!w && gp.z < 1 && Math.abs(gp.x) < 1.05 && Math.abs(gp.y) < 1.05;
      e.el.style.visibility = gor ? 'visible' : 'hidden'; if (!gor) continue;
      const x = Math.min(en - w / 2 - 4, Math.max(w / 2 + 4, (gp.x + 1) * en / 2)); let y = Math.max(h + 4, (1 - gp.y) * boy / 2);
      for (let k = 0; k < 10; k++) { const c2 = konan.find(q => x - w / 2 < q.x1 && x + w / 2 > q.x0 && y - h < q.y1 && y > q.y0); if (!c2) break; y = c2.y0 - 4 >= h + 4 ? c2.y0 - 4 : c2.y1 + h + 4; }
      konan.push({ x0: x - w / 2, x1: x + w / 2, y0: y - h, y1: y });
      e.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
    }
  }
  let raf = 0, son = performance.now(), gorunur = true;
  const dongu = (simdi: number) => {
    raf = requestAnimationFrame(dongu);
    const dt = Math.min(.05, (simdi - son) / 1000); son = simdi;
    if (!gorunur || !d) return;
    if ((d.durdu || hareketAz) && !kirli && !gecis) return;
    if (gecis) { const k = yumusak(0, 1, (simdi - gecis.t0) / 800); kamera.position.lerpVectors(gecis.k0, gecis.k1, k); kontrol.target.lerpVectors(gecis.h0, gecis.h1, k); kontrol.update(); if (k >= 1) gecis = null; }
    isikAyarla(d.t); uygula(dt); cizici.render(sahne, kamera); etiketleriKoy(); kirli = false;
  };
  const boyutla = () => { en = kap.clientWidth || 600; boy = kap.clientHeight || 360; cizici.setSize(en, boy, false); kamera.aspect = en / boy; kamera.updateProjectionMatrix(); if (!elle) odakla(secili, true); kirli = true; };
  const ro = new ResizeObserver(boyutla); ro.observe(kap);
  const io = new IntersectionObserver(g => { gorunur = g[0].isIntersecting; kirli = true; }); io.observe(kap);
  boyutla(); odakla('genel', true); raf = requestAnimationFrame(dongu);
  return {
    guncelle: yeni => { d = yeni; kirli = true; },
    odakla: kod => { elle = false; odakla(kod); },
    isaretle: kod => { const p = kod ? parcalar.get(kod) : null; halka.visible = !!p; if (p) { const b = new THREE.Box3().setFromObject(p.kok), boy = b.getSize(v3(0, 0, 0)), c2 = b.getCenter(v3(0, 0, 0)); halka.position.set(c2.x, p.kok.position.y + .06, c2.z); halka.scale.setScalar(Math.max(boy.x, boy.z) * .62 + .3); } kirli = true; },
    doku: (resim, uv) => {
      const t = new THREE.CanvasTexture(resim); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = cizici.capabilities.getMaxAnisotropy();
      const a = zg.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < yer.count; i++) { const [lat, lon] = cografyaya(c, yer.getX(i) / S, yer.getZ(i) / S); const [u, v] = uv(lat, lon); a.setXY(i, u, v); }
      a.needsUpdate = true; araziMat.map = t; araziMat.color.set('#ffffff'); araziMat.needsUpdate = true; kirli = true;
    },
    kapat: () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); yorungeKapat(kontrol);
      paylasilanDokuyuBirak(cizici, sahne);
      sahne.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); for (const x of ([] as THREE.Material[]).concat((m.material as THREE.Material) || [])) { (x as THREE.MeshStandardMaterial).map?.dispose(); x.dispose(); } });
      cizici.dispose(); cizici.forceContextLoss(); cizici.domElement.remove(); katman.remove();
    }
  };
}
