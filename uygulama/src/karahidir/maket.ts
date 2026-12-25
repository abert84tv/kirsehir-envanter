// Karahıdır sahasının 3B maketi: gerçek arazi ve uydu görüntüsü, topraktan kaynayan cazibeli kaynak, gömülü biriktirme deposu ve dalgıç pompa, terfi hattı,
// prefabrik depolar (2 × 25 m³ göz + vana odası), isale hatları ve köy. Tesislerin yeri ve hatların güzergâhı ölçeklidir; yapılar görünsün diye büyütülmüştür.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { paylasilanDokuyuBirak, yorungeKapat } from '@/ortak/yorunge';
import { aradeger, cografyaya, gunIsigi, type Cerceve } from './yerel';
import type { Canli } from './canli';
import { VANALAR, type VanaId } from './model';

type XZ = [number, number];
export type DepoAdi = 'd2' | 'd1' | 'd3';
export interface SahneVerisi {
  c: Cerceve; /** nx×nz arazi kotu (m); null: taslak yamaç */ kot: number[] | null; nx: number; nz: number;
  /** yerel metre */ toplama: XZ; d2: XZ; d1: XZ; d3: XZ; koy: XZ; terfi: XZ[]; isale1: XZ[]; isale3: XZ[];
  /** vana çarkına dokununca */ vanaTikla?: (id: VanaId) => void;
}
export interface Etiketler { toplama: [string, string]; d2: [string, string]; d1: [string, string]; d3: [string, string]; koy: [string, string]; terfi: [string, string]; kaynak: [string, string] }
export type Bakis = 'genel' | 'kaynak' | 'pompa' | DepoAdi | 'koy';
export interface Sahne {
  guncelle: (c: Canli, e: Etiketler) => void; odakla: (b: Bakis) => void;
  doku: (resim: HTMLCanvasElement, uv: (lat: number, lon: number) => [number, number]) => void; kapat: () => void;
}

const EN = 100, TABAN = -7;
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
function rastgele(tohum: number) { let s = tohum; return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; }
const yumusak = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
function tuval(en: number, boy: number, ciz: (g: CanvasRenderingContext2D) => void) {
  const k = document.createElement('canvas'); k.width = en; k.height = boy; ciz(k.getContext('2d')!);
  const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function benek(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, renk: string, tohum: number, adet: number) {
  g.fillStyle = renk; g.fillRect(x, y, w, h); const r = rastgele(tohum);
  for (let i = 0; i < adet; i++) { g.fillStyle = r() < .5 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.18)'; const c = 1 + r() * 2.5; g.fillRect(x + r() * w, y + r() * h, c, c); }
}
const katmanDokusu = () => tuval(1024, 256, g => {
  [['#8a5f39', 0], ['#b08352', 34], ['#c9a875', 92], ['#9b8c7a', 150], ['#5d5650', 204]].forEach(([renk, ust], i) => benek(g, 0, ust as number, 1024, 256 - (ust as number), renk as string, 7 + i, 1800));
});
const zeminDokusu = () => tuval(512, 512, g => {
  benek(g, 0, 0, 512, 512, '#a89a66', 3, 9000); const r = rastgele(9);
  for (let i = 0; i < 26; i++) { g.fillStyle = ['rgba(150,118,72,.45)', 'rgba(120,128,62,.4)', 'rgba(198,172,108,.45)'][i % 3]; g.save(); g.translate(r() * 512, r() * 512); g.rotate(r() * 3); g.fillRect(-40, -22, 40 + r() * 70, 26 + r() * 40); g.restore(); }
});
const akisDokusu = () => { const t = tuval(64, 8, g => { const d = g.createLinearGradient(0, 0, 40, 0); d.addColorStop(0, 'rgba(190,235,255,0)'); d.addColorStop(.7, 'rgba(190,235,255,.95)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 40, 8); }); t.wrapS = THREE.RepeatWrapping; return t; };

export function kurSahne(kap: HTMLElement, veri: SahneVerisi): Sahne {
  const { c } = veri, S = EN / c.en, hareketAz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const zOn = c.zOn * S, zArka = (c.zOn - c.derinlik) * S;
  const birim = ([x, z]: XZ): XZ => [x * S, z * S];

  const cizici = new THREE.WebGLRenderer({ antialias: true });
  cizici.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  cizici.shadowMap.enabled = true; cizici.shadowMap.type = THREE.PCFShadowMap; cizici.toneMapping = THREE.ACESFilmicToneMapping;
  cizici.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
  kap.appendChild(cizici.domElement);
  const sahne = new THREE.Scene();
  const kamera = new THREE.PerspectiveCamera(38, 2, .3, 1500);
  const kontrol = new OrbitControls(kamera, cizici.domElement);
  kontrol.maxPolarAngle = Math.PI * .49; kontrol.minDistance = 6; kontrol.maxDistance = 330; kontrol.screenSpacePanning = true;

  // ── Arazi ──
  let ham = veri.kot;
  if (!ham) { ham = []; for (let j = 0; j < veri.nz; j++) for (let i = 0; i < veri.nx; i++) { const u = i / (veri.nx - 1); ham.push(1200 + 75 * Math.exp(-(((u - .68) / .2) ** 2)) + 4 * Math.sin(u * 9 + j)); } }
  const duz = ham.map((_, k) => { const i = k % veri.nx, j = (k - i) / veri.nx; let t = 0, n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = i + a, q = j + b; if (p >= 0 && p < veri.nx && q >= 0 && q < veri.nz) { t += ham![q * veri.nx + p]; n++; } } return t / n; });
  const enAz = Math.min(...duz), aralik = Math.max(...duz) - enAz;
  const abartma = Math.min(6, Math.max(1, 11 / Math.max(.01, aralik * S)));
  const hamY = (x: number, z: number) => (aradeger(duz, veri.nx, veri.nz, x / EN + .5, (z - zArka) / (zOn - zArka)) - enAz) * S * abartma;
  const P = { toplama: birim(veri.toplama), d2: birim(veri.d2), d1: birim(veri.d1), d3: birim(veri.d3), koy: birim(veri.koy) };
  const duzluk = ([[P.toplama, 3.4], [P.d2, 2.6], [P.d1, 2.6], [P.d3, 2.6], [P.koy, 4]] as [XZ, number][]).map(([[x, z], r]) => ({ x, z, r, y: hamY(x, z) }));
  const zemin = (x: number, z: number) => duzluk.reduce((y, p) => y + (p.y - y) * yumusak(p.r * 1.7, p.r, Math.hypot(x - p.x, z - p.z)), hamY(x, z));
  const taban = (n: XZ) => v3(n[0], zemin(n[0], n[1]), n[1]);
  const enYuksek = Math.max(...duz.map(h => (h - enAz) * S * abartma), 1);

  const mat = (renk: THREE.ColorRepresentation, ek: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: renk, roughness: .85, metalness: 0, ...ek });
  const M = {
    beton: mat('#c3c8cd'), betonKoyu: mat('#8d949c'), duvar: mat('#e9e0cf'), duvar2: mat('#f4f1ea'), tas: mat('#b9a88f'), kiremit: mat('#b4523a', { roughness: .7 }), cati2: mat('#8f4632'),
    ahsap: mat('#6b4a2f'), metal: mat('#9aa7b4', { metalness: .75, roughness: .35 }), celik: mat('#46525f', { metalness: .8, roughness: .4 }), siyah: mat('#22272e'),
    boru: mat('#1f4f87', { metalness: .35, roughness: .38 }), kavak: mat('#4e6b33'), govde: mat('#7b6248'),
    su: mat('#2b86d9', { transparent: true, opacity: .75, roughness: .15, metalness: .1, depthWrite: false }),
    cam: mat('#dfe7ee', { transparent: true, opacity: .16, roughness: .2, depthWrite: false }),
    pencere: mat('#5b7187', { emissive: '#ffce73', emissiveIntensity: 0, roughness: .3 })
  };
  const ekle = <T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0, ust: THREE.Object3D = sahne) => { o.position.set(x, y, z); ust.add(o); return o; };
  const ag = (g: THREE.BufferGeometry, m: THREE.Material, golge = true) => { const o = new THREE.Mesh(g, m); o.castShadow = golge; o.receiveShadow = true; return o; };
  const kutu = (w: number, h: number, d: number, m: THREE.Material) => ag(new THREE.BoxGeometry(w, h, d), m);
  const silindir = (r1: number, r2: number, h: number, m: THREE.Material, n = 20) => ag(new THREE.CylinderGeometry(r1, r2, h, n), m);
  const cizgi = (n: THREE.Vector3[], r: number, m: THREE.Material, seg = 24) => ag(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(n, false, 'catmullrom', .08), seg, r, 8), m);
  const cati = (w: number, h: number, d: number, m: THREE.Material) => { const o = ag(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4), m); o.geometry.rotateY(Math.PI / 4); o.scale.set(w, h, d); return o; };

  const T = taban(P.toplama), BS = .62, BH = 4.2;   // biriktirme deposu: yeri, ölçeği, iç yüksekliği (m)
  const NX = 180, NZ = 120;
  const zg = new THREE.PlaneGeometry(1, 1, NX, NZ); const yer = zg.attributes.position as THREE.BufferAttribute;
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const k = j * (NX + 1) + i, x = -EN / 2 + (i / NX) * EN, z = zArka + (j / NZ) * (zOn - zArka); yer.setXYZ(k, x, zemin(x, z), z); }
  { // gömülü biriktirme deposunun üstündeki zemini aç (kenarı beton döşemeyle örtülür)
    const ix = zg.index!, yeniIx: number[] = [], ax = 4.2 * BS, az = 3 * BS;
    for (let i = 0; i < ix.count; i += 3) {
      const a = ix.getX(i), b = ix.getX(i + 1), c2 = ix.getX(i + 2);
      if (Math.abs((yer.getX(a) + yer.getX(b) + yer.getX(c2)) / 3 - T.x) < ax && Math.abs((yer.getZ(a) + yer.getZ(b) + yer.getZ(c2)) / 3 - T.z) < az) continue;
      yeniIx.push(a, b, c2);
    }
    zg.setIndex(yeniIx);
  }
  zg.computeVertexNormals();
  const araziMat = mat('#ffffff', { map: zeminDokusu(), roughness: .97 });
  sahne.add(ag(zg, araziMat));
  const yanMat = mat('#ffffff', { map: katmanDokusu(), side: THREE.DoubleSide });
  const yuz = (ax: number, az: number, bx: number, bz: number, n: number) => {
    const p: number[] = [], uv: number[] = [], idx: number[] = [], boy = Math.hypot(bx - ax, bz - az);
    for (let i = 0; i <= n; i++) {
      const k = i / n, x = ax + (bx - ax) * k, z = az + (bz - az) * k, y = zemin(x, z);
      p.push(x, y, z, x, TABAN, z); uv.push(k * boy / EN, (y - TABAN) / (enYuksek - TABAN), k * boy / EN, 0);
      if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    sahne.add(ag(g, yanMat, false));
  };
  yuz(-EN / 2, zOn, EN / 2, zOn, 120); yuz(EN / 2, zOn, EN / 2, zArka, 80); yuz(EN / 2, zArka, -EN / 2, zArka, 80); yuz(-EN / 2, zArka, -EN / 2, zOn, 80);
  ekle(kutu(EN, .6, zOn - zArka, mat('#3d3833')), 0, TABAN - .3, (zOn + zArka) / 2);

  // ── Ortak: düz boru parçaları (dirsekli), vana gövdesi ──
  const boruGeo = new THREE.CylinderGeometry(1, 1, 1, 14), dirsekGeo = new THREE.SphereGeometry(1, 14, 10);
  const boruCiz = (n: THREE.Vector3[], r: number, m: THREE.Material, ust: THREE.Object3D = sahne) => {
    for (let i = 1; i < n.length; i++) {
      const a = n[i - 1], b = n[i], o = ag(boruGeo, m); o.scale.set(r, a.distanceTo(b), r);
      o.position.copy(a).add(b).multiplyScalar(.5); o.quaternion.setFromUnitVectors(v3(0, 1, 0), b.clone().sub(a).normalize()); ust.add(o);
    }
    for (let i = 1; i < n.length - 1; i++) { const k = ag(dirsekGeo, m); k.scale.setScalar(r * 1.18); k.position.copy(n[i]); ust.add(k); }
  };
  const govde = (yeri: THREE.Vector3, eksen: THREE.Vector3, r: number, boy: number, m: THREE.Material, ust: THREE.Object3D = sahne) => {
    const o = ag(boruGeo, m); o.scale.set(r, boy, r); o.position.copy(yeri); o.quaternion.setFromUnitVectors(v3(0, 1, 0), eksen.clone().normalize()); ust.add(o);
    for (const s of [-1, 1]) { const f = ag(boruGeo, M.celik); f.scale.set(r * 1.25, boy * .12, r * 1.25); f.position.copy(yeri).add(eksen.clone().normalize().multiplyScalar(s * boy * .5)); f.quaternion.copy(o.quaternion); ust.add(f); }
  };
  const ust = (o: THREE.Object3D, x: number, y: number, z: number) => o.localToWorld(v3(x, y, z));
  const disari = (bas: THREE.Vector3, yon: THREE.Vector3, ax: number, az: number, pay: number) => {
    let s = 0; while (Math.abs(bas.x + yon.x * s - T.x) < ax + pay && Math.abs(bas.z + yon.z * s - T.z) < az + pay && s < 20) s += .05; return s;
  };
  const turkuaz = mat('#45c3dd', { roughness: .8 }), bitum = mat('#1c1e21', { roughness: .92 }), kapiMat = mat('#34466f', { metalness: .5, roughness: .5 });
  const yazi = (metin: string) => new THREE.MeshStandardMaterial({ transparent: true, roughness: .8, map: tuval(512, 128, g => { g.fillStyle = '#2846a6'; g.font = 'bold 76px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(metin, 256, 66); }) });
  const yaziSu = yazi('SU DEPOSU'), yaziVana = yazi('VANA ODASI');
  const bant = (u: THREE.Object3D, x: number, z: number, w: number, h: number, d: number) => {
    ekle(kutu(w, Math.min(1.2, h), d, bitum), x, Math.min(1.2, h) / 2, z, u);
    if (h > 1.2) ekle(kutu(w, h - 1.2, d, turkuaz), x, 1.2 + (h - 1.2) / 2, z, u);
  };
  const vanaKonum = {} as Record<VanaId, { p: THREE.Vector3; s: number }>;

  // ── Biriktirme deposu: toprağa gömülü; üst döşemede içi görünsün diye saydam kapak, içinde dalgıç pompa ──
  const ist = ekle(new THREE.Group(), T.x, T.y - BH * BS, T.z); ist.scale.setScalar(BS);
  ekle(kutu(8.4, .4, 6, M.betonKoyu), 0, .2, 0, ist);
  for (const z of [-2.8, 2.8]) ekle(kutu(8.4, 3.8, .4, M.beton), 0, 2.3, z, ist);
  for (const x of [-4, 4]) ekle(kutu(.4, 3.8, 5.2, M.beton), x, 2.3, 0, ist);
  // zeminle aynı kotta beton döşeme (ortası saydam kapak), menhol kapağı ve havalık
  for (const z of [-3, 3]) ekle(kutu(10.6, .25, 2.2, M.betonKoyu), 0, BH + .12, z, ist);
  for (const x of [-4.2, 4.2]) ekle(kutu(2.2, .25, 3.8, M.betonKoyu), x, BH + .12, 0, ist);
  ekle(ag(new THREE.BoxGeometry(6.2, .06, 3.8), M.cam, false), 0, BH + .1, 0, ist);
  ekle(silindir(.55, .55, .08, M.celik, 24), -4.2, BH + .29, .9, ist);
  ekle(silindir(.08, .08, .9, M.metal, 8), 4.2, BH + .7, -1, ist); ekle(silindir(.28, .2, .22, M.metal, 14), 4.2, BH + 1.2, -1, ist);
  const tankSu = ekle(ag(new THREE.BoxGeometry(7.55, 1, 5.15), M.su, false), 0, 1, 0, ist);
  const tankYuz = ekle(ag(new THREE.PlaneGeometry(7.55, 5.15, 16, 12), mat('#86cdfa', { roughness: .08, metalness: .3, transparent: true, opacity: .85 }), false), 0, 2, 0, ist); tankYuz.rotation.x = -Math.PI / 2;
  const PX = 2.7;   // pompa ve manevra odası, deponun bu ucunda
  const pompa = ekle(new THREE.Group(), PX, 1.45, 0, ist);
  ekle(silindir(.5, .5, 1.1, M.celik), 0, -.55, 0, pompa);                       // motor
  ekle(silindir(.45, .45, 1, M.metal), 0, .6, 0, pompa);                         // kademeler
  for (let i = 0; i < 3; i++) ekle(ag(new THREE.TorusGeometry(.46, .045, 8, 24), M.celik), 0, .3 + i * .3, 0, pompa).rotation.x = Math.PI / 2;
  const emis = ekle(new THREE.Group(), 0, .05, 0, pompa);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; ekle(kutu(.07, .26, .16, M.siyah), Math.cos(a) * .5, 0, Math.sin(a) * .5, emis).rotation.y = -a; }
  const pompaIsik = mat('#596573', { emissive: '#18c964', emissiveIntensity: 0 });
  ekle(ag(new THREE.TorusGeometry(.56, .09, 10, 28), pompaIsik), 0, -.3, 0, pompa).rotation.x = Math.PI / 2;
  const kabarcik = Array.from({ length: 10 }, (_, i) => ekle(ag(new THREE.SphereGeometry(.07 + (i % 3) * .03, 8, 8), mat('#eaf7ff', { transparent: true, opacity: .85 }), false), 0, 1, .8, ist));
  ist.updateMatrixWorld(true);
  // pompa çıkışı: düşey boru döşemenin üstüne çıkar, terfi hattı yönünde döner; çekvalf ve vanadan geçip toprağa girer
  const tYol = veri.terfi.map(birim), ileri = tYol.find(([x, z]) => Math.hypot(x - T.x, z - T.z) > 6) ?? tYol[tYol.length - 1] ?? [T.x + 1, T.z];
  const tYon = v3(ileri[0] - T.x, 0, ileri[1] - T.z).normalize();
  // kaynak, biriktirme deposunun terfi hattına dik yanında, arazide yeri en geniş olan tarafa konur (gösterim)
  const bosluk = (p: THREE.Vector3) => Math.min(EN / 2 - Math.abs(p.x), zOn - p.z, p.z - zArka);
  const kd = [v3(-tYon.z, 0, tYon.x), v3(tYon.z, 0, -tYon.x)].map(y => y.add(tYon.clone().multiplyScalar(-.25)).normalize()).sort((a, b) => bosluk(T.clone().addScaledVector(b, 11)) - bosluk(T.clone().addScaledVector(a, 11)))[0], kp = v3(-kd.z, 0, kd.x);
  const R0 = ust(ist, PX, 2.1, 0), R1 = ust(ist, PX, BH + 1.45, 0), dS = disari(R1, tYon, 5.3 * BS, 4.1 * BS, .35);
  const R2 = R1.clone().add(tYon.clone().multiplyScalar(dS)), G0 = v3(R2.x, zemin(R2.x, R2.z) + .16, R2.z);
  boruCiz([R0, R1, R2, G0], .1, M.boru);
  govde(R1.clone().addScaledVector(tYon, .3), tYon, .16, .34, mat('#7d2e2e', { metalness: .5, roughness: .45 }));   // çekvalf
  const pv = R1.clone().addScaledVector(tYon, .68); govde(pv, tYon, .15, .3, M.celik);
  vanaKonum.pompaCikis = { p: pv.clone().add(v3(0, .32, 0)), s: .5 };
  // manevra (vana) odası: biriktirme deposunun üstünde, toprak üstü prefabrik; içinde pompa çıkış borusu, çekvalf, vana ve elektrik panosu.
  // Tavanı içi görünsün diye saydam; zemin döşemesindeki cam kapaktan pompa da görünür.
  const oda = ekle(new THREE.Group(), PX, BH + .25, 0, ist), OW = 3, OH = 2.5;
  bant(oda, 0, -OW / 2 + .075, OW, OH, .15);                                   // arka
  bant(oda, -OW / 2 + .075, 0, .15, OH, OW - .3); bant(oda, OW / 2 - .075, 0, .15, OH, OW - .3);
  bant(oda, -1.375, OW / 2 - .075, .25, OH, .15); bant(oda, .55, OW / 2 - .075, 1.9, OH, .15);   // ön: kapının iki yanı
  ekle(kutu(.75, .45, .15, turkuaz), -.875, 2.275, OW / 2 - .075, oda);
  ekle(ag(new THREE.PlaneGeometry(1.7, .43), yaziVana, false), .55, 1.85, OW / 2 + .01, oda);
  const odaKapi = ekle(new THREE.Group(), -.5, 0, OW / 2, oda); odaKapi.rotation.y = 1.9; ekle(kutu(.75, 2, .05, kapiMat), -.375, 1.02, 0, odaKapi);
  ekle(ag(new THREE.BoxGeometry(OW, .05, OW), M.cam, false), 0, OH + .02, 0, oda);
  ekle(kutu(.3, 1.25, .9, mat('#c9ccd1', { metalness: .5, roughness: .45 })), 1.2, .95, -.85, oda);   // elektrik panosu
  const led = mat('#666', { emissive: '#18c964', emissiveIntensity: 1 });
  ekle(ag(new THREE.SphereGeometry(.09, 12, 12), led, false), 1.03, 1.3, -.6, oda);
  ekle(silindir(.04, .04, 1.1, M.celik, 6), -1.15, OH + .55, -1.15, oda); ekle(ag(new THREE.TorusGeometry(.2, .035, 8, 20, Math.PI), M.metal), -1.15, OH + 1.1, -1.15, oda);   // GSM anteni
  ist.updateMatrixWorld(true);
  sahne.add(cizgi([ust(ist, PX + .3, 1.9, .3), ust(ist, PX + .3, BH + .3, .3), ust(ist, PX + 1.3, BH + .6, -.6)], .035, M.siyah, 20));   // pompa kablosu panoya
  // enerji hattı: son direkten odanın duvarına
  const PK = taban([T.x + (PX + 4) * BS, T.z - 1.2]);
  ekle(silindir(.07, .1, 3.4, M.ahsap), PK.x, PK.y + 1.7, PK.z);
  const odaUc = ust(ist, PX + 1.5, BH + 2.4, -.9), dUc = PK.clone().add(v3(0, 3.35, 0));
  sahne.add(cizgi([dUc, dUc.clone().lerp(odaUc, .5).add(v3(0, -.2, 0)), odaUc], .025, M.siyah, 12));
  const lamba = new THREE.PointLight('#ffd9a0', 0, 14, 1.6); ekle(lamba, PK.x, PK.y + 3, PK.z + 1);
  const tel = mat('#3a4049', { emissive: '#ffb020', emissiveIntensity: 0 });
  const direkler = [1, 2, 3].map(i => taban([Math.min(EN / 2 - 2, Math.max(-EN / 2 + 2, PK.x - kd.x * i * 3.6 + tYon.x * i)), Math.min(zOn - 2, Math.max(zArka + 2, PK.z - kd.z * i * 3.6 + tYon.z * i))]));   // kaynağın ters yönünde
  direkler.forEach((p, i) => {
    ekle(silindir(.07, .12, 3.6, M.ahsap), p.x, p.y + 1.8, p.z); ekle(kutu(.9, .08, .08, M.ahsap), p.x, p.y + 3.45, p.z);
    const a = v3(p.x, p.y + 3.5, p.z), b = i ? v3(direkler[i - 1].x, direkler[i - 1].y + 3.5, direkler[i - 1].z) : PK.clone().add(v3(0, 3.35, 0));
    sahne.add(cizgi([a, a.clone().lerp(b, .5).add(v3(0, -.3, 0)), b], .025, tel, 12));
  });

  // ── Cazibeli kaynak: bina yok; su topraktan gözler hâlinde kaynar, küçük derelerle birleşir, kaptaj havuzundan boruyla biriktirme deposuna akar ──
  const sinir = (x: number, z: number): XZ => [Math.min(EN / 2 - 1.5, Math.max(-EN / 2 + 1.5, x)), Math.min(zOn - 1.5, Math.max(zArka + 1.5, z))];
  const K0 = taban(sinir(T.x + kd.x * 6, T.z + kd.z * 6));
  const kaynakTaraf = (a: number, b: number) => taban(sinir(K0.x + kd.x * a + kp.x * b, K0.z + kd.z * a + kp.z * b));
  const gozler = [kaynakTaraf(4.2, -1.8), kaynakTaraf(5, .5), kaynakTaraf(3.6, 2.1)], birlesme = kaynakTaraf(1.7, .2);
  const dereDoku: THREE.Texture[] = [];
  const dereMat = mat('#3f8fc9', { transparent: true, opacity: .88, roughness: .1, metalness: .25, side: THREE.DoubleSide, depthWrite: false });
  const serit = (n: THREE.Vector3[], gen: number) => {
    const e = new THREE.CatmullRomCurve3(n, false, 'catmullrom', .5), boy = e.getLength(), N = 36, p: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= N; i++) {
      const k = i / N, o = e.getPointAt(k), t = e.getTangentAt(k), s = v3(-t.z, 0, t.x).normalize().multiplyScalar(gen / 2 * (.55 + .45 * k));
      for (const [q, u] of [[o.clone().add(s), 0], [o.clone().sub(s), 1]] as const) { p.push(q.x, zemin(q.x, q.z) + .05, q.z); uv.push(k * boy / 1.6, u); }
      if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    sahne.add(ag(g, dereMat, false));
    const t = akisDokusu(); t.repeat.set(1, 1); dereDoku.push(t);
    const ust2 = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide })); ust2.position.y = .015; ust2.renderOrder = 2; sahne.add(ust2);
  };
  const islak = mat('#6d5f45', { transparent: true, opacity: .7, roughness: 1, depthWrite: false });
  const halkalar: { o: THREE.Mesh; m: THREE.MeshStandardMaterial; faz: number }[] = [];
  gozler.forEach((g, i) => {
    ekle(ag(new THREE.CircleGeometry(.9, 24), islak, false), g.x, g.y + .03, g.z).rotation.x = -Math.PI / 2;
    ekle(ag(new THREE.CircleGeometry(.32, 20), dereMat, false), g.x, g.y + .06, g.z).rotation.x = -Math.PI / 2;
    for (let k = 0; k < 2; k++) {
      const m = mat('#d8f1ff', { transparent: true, opacity: .8, depthWrite: false }), o = ekle(ag(new THREE.TorusGeometry(.22, .025, 6, 24), m, false), g.x, g.y + .08, g.z);
      o.rotation.x = Math.PI / 2; halkalar.push({ o, m, faz: (i * .37 + k * .5) % 1 });
    }
    const orta = g.clone().lerp(birlesme, .5).add(kp.clone().multiplyScalar((i - 1) * .4));
    serit([g, orta, birlesme], .32);
  });
  serit([birlesme, birlesme.clone().lerp(K0, .5).add(kp.clone().multiplyScalar(.3)), K0], .5);
  // kaptaj havuzu: dere burada toplanır, boru buradan alır (çevresi taş tahkimat)
  ekle(ag(new THREE.CircleGeometry(1.1, 32), mat('#4a9bd6', { transparent: true, opacity: .85, roughness: .1, metalness: .3 }), false), K0.x, K0.y + .07, K0.z).rotation.x = -Math.PI / 2;
  const kaya = new THREE.DodecahedronGeometry(.22);
  for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2 + .3; if (Math.abs(a - Math.atan2(kd.z, kd.x) - Math.PI) < .45) continue; const o = ekle(ag(kaya, M.tas), K0.x + Math.cos(a) * 1.2, K0.y + .08, K0.z + Math.sin(a) * 1.2); o.scale.set(1 + (i % 3) * .3, .7, 1); o.rotation.y = i; }
  // kaptaj borusu: havuzdan biriktirme deposuna toprak üstünden (gerçekte gömülü) gelir, depo duvarından girip suyu döker
  const kS = disari(T.clone(), kd, 5.3 * BS, 4.1 * BS, .1), A0 = v3(T.x + kd.x * kS, 0, T.z + kd.z * kS);
  const kN: THREE.Vector3[] = [];
  for (let i = 0; i <= 12; i++) { const k = i / 12, x = K0.x - kd.x * 1.05 + (A0.x - K0.x + kd.x * 1.05) * k, z = K0.z - kd.z * 1.05 + (A0.z - K0.z + kd.z * 1.05) * k; kN.push(v3(x, zemin(x, z) + .12, z)); }
  kN.push(v3(A0.x, zemin(A0.x, A0.z) - .4, A0.z));
  const kaynakEgri = new THREE.CatmullRomCurve3(kN, false, 'catmullrom', .1);
  sahne.add(ag(new THREE.TubeGeometry(kaynakEgri, 60, .12, 10), M.boru));
  const kDuvar = Math.min(3.8 / Math.max(.01, Math.abs(kd.x)), 2.6 / Math.max(.01, Math.abs(kd.z)));
  const kAgiz = v3(kd.x * (kDuvar - 1.5), 3.7, kd.z * (kDuvar - 1.5));
  boruCiz([v3(kd.x * kDuvar, 3.7, kd.z * kDuvar), kAgiz], .16, M.boru, ist);
  const dokus = ekle(ag(new THREE.CylinderGeometry(.1, .14, 1, 10), mat('#6cc0f2', { transparent: true, opacity: .75, depthWrite: false }), false), kAgiz.x, 2, kAgiz.z, ist);

  // ── Depolar: toprak üstü prefabrik betonarme; her depo 2 adet 25 m³ gözden ve vana (manevra) odasından oluşur ──
  // Boru depo içinden geçmez: giriş vana odasından vanayla depoya girer, çıkışlar depodan vana odasına ve vanalarla diğer hatlara gider.
  const DS = .45;
  type DepoBag = { yeri: THREE.Vector3; gosterge: THREE.Mesh[]; giris: THREE.Vector3[]; cikis: THREE.Vector3[][]; tahliye: { agiz: THREE.Vector3; yon: THREE.Vector3 } };
  const depoYap = (ad: DepoAdi, yeri: THREE.Vector3, cikisZ: number[]): DepoBag => {
    const g = ekle(new THREE.Group(), yeri.x, yeri.y, yeri.z); g.scale.setScalar(DS);
    ekle(kutu(11.2, .24, 4, M.beton), 0, -.1, 0, g);
    const gosterge: THREE.Mesh[] = [];
    for (const x of [-3.35, .35]) {                                    // iki adet 25 m³ göz
      bant(g, x, 0, 3.6, 2.8, 3.4);
      ekle(ag(new THREE.PlaneGeometry(2.3, .58), yaziSu, false), x - .3, 2.05, 1.71, g);
      for (const dx of [-.9, .9]) ekle(ag(new THREE.TorusGeometry(.2, .05, 8, 18), M.metal), x + dx, 3, 0, g);   // kaldırma halkaları
      ekle(kutu(.8, .07, .8, M.celik), x - .6, 2.84, -.8, g);           // kapak
      ekle(silindir(.06, .06, .5, M.metal, 8), x + 1.1, 3.05, -1.1, g); ekle(silindir(.2, .14, .14, M.metal, 12), x + 1.1, 3.33, -1.1, g);
      // seviye göstergesi (benzetimdeki doluluk)
      ekle(ag(new THREE.BoxGeometry(.38, 2.34, .06), M.cam, false), x + 1.3, 1.4, 1.73, g);
      for (const y of [.22, 2.58]) ekle(kutu(.46, .06, .1, M.celik), x + 1.3, y, 1.73, g);
      gosterge.push(ekle(ag(new THREE.BoxGeometry(.28, 1, .05), mat('#2b86d9', { emissive: '#1d5fa0', emissiveIntensity: .4 }), false), x + 1.3, .3, 1.73, g));
    }
    // vana odası: tavanı içi görünsün diye saydam
    const VX = 3.85, VW = 3, VD = 3, VH = 2.6;
    ekle(kutu(VW, .1, VD, M.beton), VX, .05, 0, g);
    bant(g, VX, -VD / 2 + .075, VW, VH, .15);                           // arka duvar
    bant(g, VX - VW / 2 + .075, 0, .15, VH, VD - .3);                   // depo tarafı
    bant(g, VX + VW / 2 - .075, 0, .15, VH, VD - .3);                   // hat tarafı
    bant(g, 2.475, VD / 2 - .075, .25, VH, .15);                         // ön duvar: kapının iki yanı
    bant(g, 4.375, VD / 2 - .075, 1.95, VH, .15);
    ekle(kutu(.8, .5, .15, turkuaz), 3, 2.35, VD / 2 - .075, g);       // kapı üstü
    ekle(ag(new THREE.PlaneGeometry(1.75, .44), yaziVana, false), 4.38, 1.95, VD / 2 + .01, g);
    const mente = ekle(new THREE.Group(), 3.4, 0, VD / 2, g); mente.rotation.y = 1.9;
    ekle(kutu(.8, 2.05, .05, kapiMat), -.4, 1.06, 0, mente);
    ekle(ag(new THREE.BoxGeometry(VW, .05, VD), M.cam, false), VX, VH + .02, 0, g);
    // borular (yerel ölçü, m)
    const BR = .2, yb = (x: number, y: number, z: number) => v3(x, y, z);
    const vana = (id: VanaId, x: number, y: number, z: number) => { govde(yb(x, y, z), v3(1, 0, 0), BR * 1.4, .5, M.celik, g); vanaKonum[id] = { p: ust(g, x, y + .62, z), s: .5 }; };
    boruCiz([yb(6.6, .45, -.9), yb(4.0, .45, -.9), yb(4.0, 2.2, -.9), yb(2.15, 2.2, -.9)], BR, M.boru, g);    // giriş: depoya üstten girer
    vana(`${ad}Giris` as VanaId, 4.85, .45, -.9);
    const cikisId: VanaId[] = ad === 'd2' ? ['d2Cikis1', 'd2Cikis3'] : [`${ad}Cikis` as VanaId];
    cikisZ.forEach((z, i) => { boruCiz([yb(2.15, .5, z), yb(6.6, .5, z)], BR, M.boru, g); vana(cikisId[i], i ? 4.6 : 3.3, .5, z); });
    boruCiz([yb(2.15, .22, 1.05), yb(6.05, .22, 1.05)], BR * .8, M.boru, g);                                 // dip tahliye: dışarı atar
    vana(`${ad}Tahliye` as VanaId, 3.3, .22, 1.05);
    g.updateMatrixWorld(true);
    const yerde = (x: number, z: number) => { const p = ust(g, x, 0, z); p.y = zemin(p.x, p.z) + .14; return p; };
    return {
      yeri, gosterge, giris: [yerde(8.2, -.9), ust(g, 6.6, .45, -.9)], cikis: cikisZ.map(z => [ust(g, 6.6, .5, z), yerde(8.2, z)]),
      tahliye: { agiz: ust(g, 6.05, .22, 1.05), yon: v3(1, 0, 0) }
    };
  };
  const depolar = { d2: depoYap('d2', taban(P.d2), [0, .55]), d1: depoYap('d1', taban(P.d1), [0]), d3: depoYap('d3', taban(P.d3), [0]) };

  // ── Hatlar: arazinin üstünden gerçek güzergâh (gerçekte gömülü) ──
  const akisKilifi = (egri: THREE.Curve<THREE.Vector3>, r: number) => {
    const boy = egri.getLength(), t = akisDokusu(); t.repeat.set(boy / 1.6, 1);
    const o = ag(new THREE.TubeGeometry(egri, Math.max(60, Math.round(boy * 8)), r, 10), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }), false);
    o.renderOrder = 2; sahne.add(o); return { o, t };
  };
  // hat, yapıların üstünden geçmesin: biriktirme deposu döşemesi ve depo/vana odası alanı atlanır
  const yapiAlani = (x: number, z: number) => (Math.abs(x - T.x) < 5.6 * BS && Math.abs(z - T.z) < 4.4 * BS) || Object.values(depolar).some(d => Math.abs(x - d.yeri.x) < 7.4 * DS && Math.abs(z - d.yeri.z) < 2.9 * DS);
  const hatYap = (yol: XZ[], bas: THREE.Vector3[], son: THREE.Vector3[], r: number) => {
    const iz: THREE.Vector3[] = [...bas], noktalar = yol.map(birim), b0 = bas[bas.length - 1], s0 = son[0];
    for (let i = 1; i < noktalar.length; i++) {
      const [ax, az] = noktalar[i - 1], [bx, bz] = noktalar[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / .8));
      for (let k = 1; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; if (!yapiAlani(x, z) && Math.hypot(x - b0.x, z - b0.z) > 1.6 && Math.hypot(x - s0.x, z - s0.z) > 1.6 && Math.hypot(x - bas[0].x, z - bas[0].z) > 2 && Math.hypot(x - son[son.length - 1].x, z - son[son.length - 1].z) > 2) iz.push(v3(x, zemin(x, z) + r + .06, z)); }
    }
    iz.push(...son);
    const egri = new THREE.CatmullRomCurve3(iz, false, 'catmullrom', .08);
    sahne.add(ag(new THREE.TubeGeometry(egri, Math.max(80, Math.round(egri.getLength() * 6)), r, 10), M.boru));
    return { egri, akis: akisKilifi(egri, r * 1.14) };
  };
  const kaynakAkis = akisKilifi(kaynakEgri, .14);
  const terfi = hatYap(veri.terfi, [G0, v3(G0.x + tYon.x * .9, zemin(G0.x + tYon.x * .9, G0.z + tYon.z * .9) + .16, G0.z + tYon.z * .9)], depolar.d2.giris, .14);
  const isale1 = hatYap(veri.isale1, depolar.d2.cikis[0], depolar.d1.giris, .11);
  const isale3 = hatYap(veri.isale3, depolar.d2.cikis[1], depolar.d3.giris, .11);
  const koyT = taban(P.koy);
  const koyeHat = (ad: 'd1' | 'd3', kay: number) => { const a = depolar[ad].yeri, orta: XZ[] = [[a.x / S, a.z / S], [(a.x + koyT.x) / 2 / S, ((a.z + koyT.z) / 2 + kay) / S], [koyT.x / S, koyT.z / S]]; return hatYap(orta, depolar[ad].cikis[0], [v3(koyT.x + 1.6, zemin(koyT.x + 1.6, koyT.z) + .2, koyT.z + kay * .4)], .09); };
  const sebeke1 = koyeHat('d1', -.8), sebeke3 = koyeHat('d3', .8);

  // ── Köy ──
  const r = rastgele(17), evler: XZ[] = [];
  const koy = ekle(new THREE.Group(), 0, 0, 0);
  const uzak = (x: number, z: number) => [P.d1, P.d2, P.d3, P.toplama].every(([p, q]) => Math.hypot(p - x, q - z) > 4) && Math.abs(x) < EN / 2 - 1.5 && z < zOn - 1.5 && z > zArka + 1.5;
  for (let k = 0; k < 500 && evler.length < 26; k++) {
    const a = r() * 7, u = 1.2 + Math.sqrt(r()) * 6, x = koyT.x + Math.cos(a) * u, z = koyT.z + Math.sin(a) * u * .75;
    if (!uzak(x, z) || evler.some(([p, q]) => Math.hypot(p - x, q - z) < 1.5)) continue;
    evler.push([x, z]);
    const w = 1 + r() * .45, d = .8 + r() * .3, h = .55 + (r() < .25 ? .35 : 0), ev = ekle(new THREE.Group(), x, zemin(x, z), z, koy); ev.rotation.y = (r() - .5) * 1.2;
    ekle(kutu(w, h, d, [M.duvar, M.duvar2, M.tas][k % 3]), 0, h / 2, 0, ev); ekle(cati(w + .2, .4 + r() * .15, d + .2, k % 4 ? M.kiremit : M.cati2), 0, h + .22, 0, ev);
    for (const dx of [-w / 4, w / 4]) ekle(kutu(.18, .18, .03, M.pencere), dx, h * .55, d / 2 + .01, ev);
  }
  const cami = ekle(new THREE.Group(), koyT.x, koyT.y, koyT.z, koy); cami.scale.setScalar(.42);
  ekle(kutu(4, 2.4, 3.6, M.duvar2), 0, 1.2, 0, cami);
  ekle(ag(new THREE.SphereGeometry(1.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#8fa6b8', { metalness: .6, roughness: .35 })), 0, 2.4, 0, cami);
  ekle(silindir(.34, .42, 7, M.duvar2, 14), 2.7, 3.5, -1, cami); ekle(ag(new THREE.ConeGeometry(.46, 1.9, 14), mat('#5d7186', { metalness: .6 })), 2.7, 7.9, -1, cami);
  const kavak = new THREE.ConeGeometry(.28, 1.6, 8); kavak.translate(0, 1.05, 0);
  for (let k = 0, n = 0; k < 400 && n < 60; k++) { const x = koyT.x + (r() - .5) * 18, z = koyT.z + (r() - .5) * 13; if (!uzak(x, z) || evler.some(([p, q]) => Math.hypot(p - x, q - z) < 1)) continue; n++; const o = ekle(ag(kavak, M.kavak), x, zemin(x, z), z); o.scale.setScalar(.6 + r() * .7); }

  // ── Kaçak fıskiyeleri ──
  const fiskiyeYap = (yeri: THREE.Vector3, boyut: number) => {
    const N = 160, dam = new Float32Array(N * 3), faz = Array.from({ length: N }, () => ({ a: r() * 7, h: r(), y: .5 + r() * .5 }));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(dam, 3));
    const nokta = new THREE.Points(g, new THREE.PointsMaterial({ color: '#aee0ff', size: .18 * boyut, transparent: true, opacity: .9, depthWrite: false })); nokta.frustumCulled = false; sahne.add(nokta);
    const gol = ekle(ag(new THREE.CircleGeometry(1.2 * boyut, 32), mat('#4a86b8', { transparent: true, opacity: .75, roughness: .1, metalness: .3 }), false), yeri.x, yeri.y - .08, yeri.z); gol.rotation.x = -Math.PI / 2;
    return (acik: boolean, akiyor: boolean, simdi: number) => {
      gol.visible = acik; nokta.visible = acik && akiyor;
      if (!nokta.visible) return;
      faz.forEach((f, i) => { const t = (simdi / 850 + f.h) % 1, u = t * 1.2 * boyut * f.y; dam.set([yeri.x + Math.cos(f.a) * u, yeri.y + Math.sin(t * Math.PI) * 2.4 * boyut * f.y, yeri.z + Math.sin(f.a) * u], i * 3); });
      g.attributes.position.needsUpdate = true;
    };
  };
  const patlakFiskiye = fiskiyeYap(terfi.egri.getPointAt(.5), 1.2), kacakFiskiye = fiskiyeYap(sebeke1.egri.getPointAt(.5), .8);

  // ── Vanalar: dokunulabilir çarklar (yeşil açık, kırmızı kapalı); dip tahliye açıkken su vana odasının dışına atılır ──
  const jetYap = (agiz: THREE.Vector3, yon: THREE.Vector3) => {
    const N = 110, dam = new Float32Array(N * 3), faz = Array.from({ length: N }, () => ({ h: r(), s: (r() - .5) * .35, y: .75 + r() * .45 }));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(dam, 3));
    const nokta = new THREE.Points(g, new THREE.PointsMaterial({ color: '#aee0ff', size: .08, transparent: true, opacity: .9, depthWrite: false })); nokta.frustumCulled = false; sahne.add(nokta);
    const yan = v3(-yon.z, 0, yon.x), dus = agiz.clone().add(yon.clone().multiplyScalar(1.2)), gy = zemin(dus.x, dus.z) + .03;
    const gol = ekle(ag(new THREE.CircleGeometry(.75, 28), mat('#4a86b8', { transparent: true, opacity: .7, roughness: .1, metalness: .3, depthWrite: false }), false), dus.x, gy, dus.z); gol.rotation.x = -Math.PI / 2; gol.scale.set(1, .7, 1);
    return (acik: boolean, akiyor: boolean, simdi: number) => {
      gol.visible = acik; nokta.visible = acik && akiyor;
      if (!nokta.visible) return;
      faz.forEach((f, i) => { const t = (simdi / 650 + f.h) % 1, u = t * 1.2 * f.y, y = agiz.y + .22 * t - (agiz.y - gy + .22) * t * t; dam.set([agiz.x + yon.x * u + yan.x * f.s * t, y, agiz.z + yon.z * u + yan.z * f.s * t], i * 3); });
      g.attributes.position.needsUpdate = true;
    };
  };
  const carkGeo = new THREE.TorusGeometry(.34, .08, 10, 24), kolGeo = new THREE.BoxGeometry(.62, .06, .06), milGeo = new THREE.CylinderGeometry(.06, .06, .5, 8), vurGeo = new THREE.SphereGeometry(.75, 12, 8);
  const vurMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const vanalar = VANALAR.map(v => {
    const k = vanaKonum[v.id], g = ekle(new THREE.Group(), k.p.x, k.p.y, k.p.z); g.scale.setScalar(k.s);
    const m = mat('#18c964', { metalness: .4, roughness: .4, emissive: '#18c964', emissiveIntensity: .35 });
    ekle(ag(milGeo, M.celik), 0, -.25, 0, g);
    const cark = ekle(new THREE.Group(), 0, .05, 0, g); cark.rotation.x = Math.PI / 2;
    ekle(ag(carkGeo, m), 0, 0, 0, cark); ekle(ag(kolGeo, m), 0, 0, 0, cark); const k2 = ekle(ag(kolGeo, m), 0, 0, 0, cark); k2.rotation.z = Math.PI / 2;
    const vur = ekle(new THREE.Mesh(vurGeo, vurMat), 0, 0, 0, g); vur.userData.vana = v.id;
    const th = v.id.endsWith('Tahliye') ? depolar[v.depo as DepoAdi].tahliye : null;
    return { v, m, cark, vur, fis: th ? jetYap(th.agiz, th.yon) : null };
  });
  const isin = new THREE.Raycaster(), fare = new THREE.Vector2();
  const vanaBul = (e: PointerEvent): VanaId | null => {
    const r = cizici.domElement.getBoundingClientRect(); fare.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    isin.setFromCamera(fare, kamera); const h = isin.intersectObjects(vanalar.map(x => x.vur), false)[0];
    return h ? (h.object.userData.vana as VanaId) : null;
  };
  let basXY: [number, number] | null = null;
  const basildi = (e: PointerEvent) => { basXY = [e.clientX, e.clientY]; };
  const birakildi = (e: PointerEvent) => { if (!basXY || Math.hypot(e.clientX - basXY[0], e.clientY - basXY[1]) > 6) { basXY = null; return; } basXY = null; const id = vanaBul(e); if (id) veri.vanaTikla?.(id); };
  const gezdi = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; const id = vanaBul(e); cizici.domElement.style.cursor = id ? 'pointer' : ''; cizici.domElement.title = id ? `${VANALAR.find(v => v.id === id)!.ad}: aç / kapat` : ''; };
  cizici.domElement.addEventListener('pointerdown', basildi); cizici.domElement.addEventListener('pointerup', birakildi); cizici.domElement.addEventListener('pointermove', gezdi);

  // ── Gökyüzü ve ışık ──
  const gok = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ust: { value: new THREE.Color() }, ufuk: { value: new THREE.Color() } },
    vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 ust; uniform vec3 ufuk; varying float h; void main(){ gl_FragColor = vec4(mix(ufuk, ust, clamp(h*1.8+0.08,0.0,1.0)),1.0); \n#include <colorspace_fragment>\n }' });
  sahne.add(new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), gok));
  const yariKure = new THREE.HemisphereLight('#dcecff', '#8a7650', 1); sahne.add(yariKure);
  const gunes = new THREE.DirectionalLight('#fff2d8', 2); gunes.castShadow = true; gunes.shadow.mapSize.set(2048, 2048); gunes.shadow.bias = -.0006; gunes.shadow.normalBias = .15;
  const sc = gunes.shadow.camera; sc.left = -60; sc.right = 60; sc.top = 50; sc.bottom = -50; sc.near = 10; sc.far = 320; sahne.add(gunes);
  const dolgu = new THREE.DirectionalLight('#dfe8ff', .55); dolgu.position.set(20, 25, 100); sahne.add(dolgu);
  const R = (a: string, b: string, k: number) => new THREE.Color(a).lerp(new THREE.Color(b), k);
  function isikAyarla(t: number) {
    const g = gunIsigi(t), d = new Date(t), h = d.getHours() + d.getMinutes() / 60;
    const k = Math.min(1, Math.max(0, (h - 7) / 10.5)), az = Math.PI * k, e = Math.cos(az), n = -Math.sin(az) * .75;
    const yon = v3(e * c.ue + n * c.un, .22 + Math.sin(az) * .75, e * c.un - n * c.ue).normalize();
    gunes.position.copy(g > 0 ? yon.multiplyScalar(150) : v3(-60, 90, 70));
    gunes.intensity = .95 + 1.55 * g; gunes.color.copy(R('#8fb0ff', Math.sin(az) < .35 ? '#ffbf80' : '#fff2d8', g));
    yariKure.intensity = .85 + .35 * g; dolgu.intensity = .45 + .15 * g;
    gok.uniforms.ust.value.copy(R('#1b2d57', '#5d9fe0', g)); gok.uniforms.ufuk.value.copy(R('#52689a', '#dceefa', g).lerp(new THREE.Color('#f3a86b'), g * (1 - g) * 1.6));
    M.pencere.emissiveIntensity = (1 - g) * 1.6; lamba.intensity = (1 - g) * 18;
  }

  // ── Etiketler ──
  const katmanEl = document.createElement('div'); katmanEl.className = 'sahne3d__etiketler'; kap.appendChild(katmanEl);
  const etiket = (ad: string, yeri: THREE.Vector3) => { const el = document.createElement('div'); el.className = `sahne3d__etiket sahne3d__etiket--${ad}`; const b = document.createElement('b'), s = document.createElement('span'); el.append(b, s); katmanEl.appendChild(el); return { el, b, s, yeri }; };
  const et = {
    toplama: etiket('toplama', T.clone().add(v3(0, 2.4, 0))), d2: etiket('d2', depolar.d2.yeri.clone().add(v3(0, 2.6, 0))), d1: etiket('d1', depolar.d1.yeri.clone().add(v3(0, 2.6, 0))),
    d3: etiket('d3', depolar.d3.yeri.clone().add(v3(0, 2.6, 0))), koy: etiket('koy', koyT.clone().add(v3(0, 4, 0))), terfi: etiket('terfi', terfi.egri.getPointAt(.4).add(v3(0, 1.6, 0))),
    kaynak: etiket('kaynak', K0.clone().add(v3(0, 1.6, 0)))
  };

  // ── Bakış noktaları ──
  let en = 2, boy = 1, secili: Bakis = 'genel';
  const orta = v3((T.x + koyT.x) / 2, 0, (P.d2[1] + P.toplama[1]) / 2);
  const bakisYeri = (b: Bakis) => {
    const oran = en / boy, u = Math.max(1, 1.3 / oran);
    const h = b === 'genel' ? orta.clone() : b === 'kaynak' ? K0.clone().addScaledVector(kd, 2) : b === 'pompa' ? ust(ist, PX, 1.8, 0) : b === 'koy' ? koyT.clone().add(v3(0, .8, 0)) : depolar[b].yeri.clone().add(v3(0, .9, 0));
    // genel bakış: biriktirme deposundan köye her şey ekran enine sığacak uzaklık
    const yari = Math.max(...[T, K0, koyT, depolar.d1.yeri, depolar.d2.yeri, depolar.d3.yeri].map(p => Math.abs(p.x - h.x))) + 5;
    const uzak = Math.max(45, yari / (Math.tan((kamera.fov * Math.PI) / 360) * oran));
    const f = b === 'genel' ? v3(-4, 52, 63).normalize().multiplyScalar(uzak) : b === 'kaynak' ? kd.clone().multiplyScalar(-6).add(v3(0, 8, 0)).add(kp.clone().multiplyScalar(4)).multiplyScalar(Math.sqrt(u)) : b === 'pompa' ? v3(2.5, 7.5, 7).multiplyScalar(Math.sqrt(u)) : b === 'koy' ? v3(4, 11, 18).multiplyScalar(Math.sqrt(u)) : v3(2.5, 4, 8).multiplyScalar(Math.sqrt(u));
    return { h, k: h.clone().add(f) };
  };
  let gecis: { t0: number; k0: THREE.Vector3; h0: THREE.Vector3; k1: THREE.Vector3; h1: THREE.Vector3 } | null = null;
  let kirli = true, elle = false;
  const odakla = (b: Bakis, aninda = false) => { secili = b; const y = bakisYeri(b); if (aninda || hareketAz) { kamera.position.copy(y.k); kontrol.target.copy(y.h); kontrol.update(); kirli = true; } else gecis = { t0: performance.now(), k0: kamera.position.clone(), h0: kontrol.target.clone(), k1: y.k, h1: y.h }; };
  kontrol.addEventListener('change', () => { kirli = true; });
  kontrol.addEventListener('start', () => { gecis = null; elle = true; });

  // ── Durum ve döngü ──
  let d: Canli | null = null, yazilar: Etiketler | null = null, ilk = true;
  const dol = { top: 0, d2: 0, d1: 0, d3: 0 };
  const dalgala = (o: THREE.Mesh, simdi: number, guc: number) => { const p = o.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 2.2 + simdi / 260) * Math.cos(p.getY(i) * 1.7 + simdi / 330) * guc); p.needsUpdate = true; };
  function uygula(simdi: number, dt: number) {
    if (!d || !yazilar) return;
    const hareket = !d.durdu && !hareketAz, k = ilk ? 1 : Math.min(1, dt * 3); ilk = false;
    for (const a of ['top', 'd2', 'd1', 'd3'] as const) dol[a] += (d[a] - dol[a]) * k;
    const th = Math.max(.05, 3.6 * dol.top / 100); tankSu.scale.y = th; tankSu.position.y = .4 + th / 2; tankYuz.position.y = .41 + th; if (hareket) dalgala(tankYuz, simdi, d.pompa ? .07 : .02);
    for (const a of ['d2', 'd1', 'd3'] as const) { const h = Math.max(.02, 2.3 * dol[a] / 100); for (const s of depolar[a].gosterge) { s.scale.y = h; s.position.y = .25 + h / 2; } }
    const kH = .41 + th; dokus.visible = d.qKaynak > .05; dokus.scale.y = Math.max(.05, 3.7 - kH); dokus.position.y = (3.7 + kH) / 2;
    for (const t of dereDoku) if (hareket) t.offset.x -= dt * .8;
    for (const h of halkalar) { const f = ((hareket ? simdi / 1600 : 0) + h.faz) % 1; h.o.scale.setScalar(.6 + f * 1.6); h.m.opacity = .8 * (1 - f); }
    const akar: [ReturnType<typeof hatYap>, boolean, number][] = [[terfi, d.pompa && d.qPompa > 0, 1.6], [isale1, d.q21 > .05, 1], [isale3, d.q23 > .05, 1], [sebeke1, d.koy1 > 0, .6], [sebeke3, d.koy3 > 0, .6]];
    for (const [h, acik, hiz] of akar) { h.akis.o.visible = acik; if (hareket && acik) h.akis.t.offset.x -= dt * hiz; }
    kaynakAkis.o.visible = d.qKaynak > .05; if (hareket && kaynakAkis.o.visible) kaynakAkis.t.offset.x -= dt;
    if (hareket && d.pompa) emis.rotation.y += dt * 9;
    pompaIsik.emissiveIntensity = d.pompa ? 1.6 : 0; pompaIsik.color.set(d.pompa ? '#18c964' : '#596573');
    led.emissive.set(!d.elektrik || d.pompaAriza ? '#ff3b30' : d.pompa ? '#18c964' : '#2f81f7');
    tel.emissiveIntensity = d.elektrik && d.pompa ? .55 + (hareket ? .25 * Math.sin(simdi / 140) : 0) : 0; tel.color.set(d.elektrik ? '#3a4049' : '#b42318');
    const suUst = .4 + th;
    kabarcik.forEach((b, i) => { b.visible = d!.pompa; const f = (simdi / 900 + i / kabarcik.length) % 1; b.position.set(PX + Math.sin(i * 2.4 + simdi / 200) * .7, .5 + f * Math.max(.3, suUst - .6), Math.cos(i) * .6); });
    patlakFiskiye(d.patlak, d.pompa, simdi); kacakFiskiye(d.kacak, d.koy1 > 0, simdi);
    for (const x of vanalar) {
      const acik = d.vana?.[x.v.id] ?? !x.v.id.endsWith('Tahliye'), renk = acik ? '#18c964' : '#e5484d';
      if (x.m.userData.renk !== renk) { x.m.color.set(renk); x.m.emissive.set(renk); x.m.userData.renk = renk; x.cark.rotation.z = acik ? 0 : Math.PI / 4; }
      x.fis?.(acik, acik && d[x.v.depo] > 1, simdi);
    }
    for (const a of Object.keys(et) as (keyof typeof et)[]) { const e = et[a], [b, s] = yazilar[a]; if (e.b.textContent !== b) e.b.textContent = b; if (e.s.textContent !== s) e.s.textContent = s; }
    et.toplama.el.dataset.ton = !d.elektrik || d.pompaAriza ? 'tehlike' : d.pompa ? 'ok' : ''; et.terfi.el.dataset.ton = d.patlak ? 'tehlike' : '';
    for (const a of ['d2', 'd1', 'd3'] as const) et[a].el.dataset.ton = d[a] < 15 ? 'tehlike' : '';
  }
  const gp = new THREE.Vector3();
  function etiketleriKoy() {
    const konan: { x0: number; x1: number; y0: number; y1: number }[] = [];
    for (const e of Object.values(et)) {
      gp.copy(e.yeri).project(kamera);
      const w = e.el.offsetWidth, h = e.el.offsetHeight;
      const gorunur = !!w && gp.z < 1 && Math.abs(gp.x) < 1.05 && Math.abs(gp.y) < 1.05;
      e.el.style.visibility = gorunur ? 'visible' : 'hidden';
      if (!gorunur) continue;
      const x = Math.min(en - w / 2 - 4, Math.max(w / 2 + 4, (gp.x + 1) * en / 2));
      let y = Math.max(h + 4, (1 - gp.y) * boy / 2);
      for (let k = 0; k < 10; k++) {
        const c2 = konan.find(q => x - w / 2 < q.x1 && x + w / 2 > q.x0 && y - h < q.y1 && y > q.y0);
        if (!c2) break;
        y = c2.y0 - 4 >= h + 4 ? c2.y0 - 4 : c2.y1 + h + 4;
      }
      konan.push({ x0: x - w / 2, x1: x + w / 2, y0: y - h, y1: y });
      e.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
    }
  }
  let raf = 0, son = performance.now(), gorunur = true, sonT = -1;
  const dongu = (simdi: number) => {
    raf = requestAnimationFrame(dongu);
    const dt = Math.min(.05, (simdi - son) / 1000); son = simdi;
    if (!gorunur || !d) return;
    if ((d.durdu || hareketAz) && !kirli && !gecis) return;
    if (gecis) { const k = yumusak(0, 1, (simdi - gecis.t0) / 800); kamera.position.lerpVectors(gecis.k0, gecis.k1, k); kontrol.target.lerpVectors(gecis.h0, gecis.h1, k); kontrol.update(); if (k >= 1) gecis = null; }
    sonT = sonT < 0 || Math.abs(d.t - sonT) > 86_400_000 ? d.t : sonT + (d.t - sonT) * Math.min(1, dt * 2.5);
    isikAyarla(d.durdu ? d.t : sonT);
    uygula(simdi, dt); cizici.render(sahne, kamera); etiketleriKoy(); kirli = false;
  };
  const boyutla = () => { en = kap.clientWidth || 600; boy = kap.clientHeight || 360; cizici.setSize(en, boy, false); kamera.aspect = en / boy; kamera.updateProjectionMatrix(); if (!elle) odakla(secili, true); kirli = true; };
  const ro = new ResizeObserver(boyutla); ro.observe(kap);
  const io = new IntersectionObserver(g => { gorunur = g[0].isIntersecting; kirli = true; }); io.observe(kap);
  boyutla(); odakla('genel', true); raf = requestAnimationFrame(dongu);

  return {
    guncelle: (yeni, e) => { d = yeni; yazilar = e; kirli = true; },
    odakla: b => { elle = false; odakla(b); },
    doku: (resim, uv) => {
      const t = new THREE.CanvasTexture(resim); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = cizici.capabilities.getMaxAnisotropy();
      const a = zg.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < yer.count; i++) { const [lat, lon] = cografyaya(c, yer.getX(i) / S, yer.getZ(i) / S); const [u, v] = uv(lat, lon); a.setXY(i, u, v); }
      a.needsUpdate = true; araziMat.map?.dispose(); araziMat.map = t; araziMat.needsUpdate = true; kirli = true;
    },
    kapat: () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); yorungeKapat(kontrol);
      paylasilanDokuyuBirak(cizici, sahne);
      cizici.domElement.removeEventListener('pointerdown', basildi); cizici.domElement.removeEventListener('pointerup', birakildi); cizici.domElement.removeEventListener('pointermove', gezdi);
      sahne.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); for (const x of ([] as THREE.Material[]).concat((m.material as THREE.Material) || [])) { (x as THREE.MeshStandardMaterial).map?.dispose(); x.dispose(); } });
      cizici.dispose(); cizici.forceContextLoss(); cizici.domElement.remove(); katmanEl.remove();
    }
  };
}
