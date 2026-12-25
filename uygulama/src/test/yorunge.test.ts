// 3B görünümden çıkınca OrbitControls'un sayfaya eklediği tuş dinleyicisi kalmamalı; kalırsa eski sahne bellekte birikir.
import { describe, expect, it, vi } from 'vitest';
import { BoxGeometry, DataTexture, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, type WebGLRenderer } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { paylasilanDokuyuBirak, yorungeKapat } from '@/ortak/yorunge';

describe('3B denetimini kapatma', () => {
  it('tuval sayfadan çıkarılmış olsa da tuş dinleyicisi sayfadan kaldırılır', () => {
    const ekle = vi.spyOn(document, 'addEventListener'), kaldir = vi.spyOn(document, 'removeEventListener');
    const tuval = document.createElement('div'); document.body.appendChild(tuval);
    const k = new OrbitControls(new PerspectiveCamera(), tuval);
    const dinleyici = ekle.mock.calls.find(c => c[0] === 'keydown')![1];
    tuval.remove(); // React sayfadan ayrılırken önce bunu yapar
    yorungeKapat(k);
    expect(kaldir.mock.calls.some(c => c[0] === 'keydown' && c[1] === dinleyici)).toBe(true);
    expect(tuval.isConnected).toBe(false);
  });
  it('kütüphanenin sahneler arasında paylaştığı doku serbest bırakılır', () => {
    const doku = new DataTexture(), birakildi = vi.fn(); doku.addEventListener('dispose', birakildi);
    const sahne = new Scene(); sahne.add(new Mesh(new BoxGeometry(), new MeshStandardMaterial()));
    // gerçek WebGL testte yok: çizicinin malzeme kaydını taklit eder
    paylasilanDokuyuBirak({ properties: { get: () => ({ uniforms: { dfgLUT: { value: doku } } }) } } as unknown as WebGLRenderer, sahne);
    expect(birakildi).toHaveBeenCalled();
  });
});
