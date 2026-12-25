// 3B görünümlerin döndürme/yakınlaştırma denetimini (OrbitControls) iz bırakmadan kapatır.
// OrbitControls sayfaya (document) bir tuş dinleyicisi ekler; kaldırırken tuvalin o an sayfada olmasını bekler.
// React ise sayfadan ayrılırken tuvali temizlikten ÖNCE çıkarır: dinleyici kalır ve eski sahneyi bellekte tutar.
import type { Material, Mesh, Scene, Texture, WebGLRenderer } from 'three';
export function yorungeKapat(k: { domElement: HTMLElement | SVGElement | null; dispose: () => void }) {
  const tuval = k.domElement;
  if (tuval && !tuval.isConnected) document.body.appendChild(tuval);
  k.dispose();
  tuval?.remove();
}

/** three.js, parlaklık hesabının küçük dokusunu (dfgLUT) bütün sahneler arasında paylaşır. Her yeni çizici bu dokuya bir
 *  kayıt ekler ve kendisi kapanırken kaldırmaz; kayıt eski sahneyi bellekte tutar. Doku burada serbest bırakılır
 *  (açık başka bir sahne varsa sonraki karede kendiliğinden yeniden yüklenir). Malzemeler atılmadan ÖNCE çağrılır. */
export function paylasilanDokuyuBirak(cizici: WebGLRenderer, sahne: Scene) {
  const dokular = new Set<Texture>();
  sahne.traverse(o => {
    for (const m of ([] as Material[]).concat((o as Mesh).material || [])) {
      const d = (cizici.properties.get(m) as { uniforms?: { dfgLUT?: { value?: Texture | null } } }).uniforms?.dfgLUT?.value;
      if (d) dokular.add(d);
    }
  });
  dokular.forEach(d => d.dispose());
}
