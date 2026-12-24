import { describe, expect, it } from 'vitest';
import { aradeger, cerceve, cografyaya, gunIsigi, izgara, karoDuzeni, koyYeri, mercator, yerele } from './yerel';

const kuyu: [number, number] = [39.2, 34.1], depo: [number, number] = [39.2, 34.11]; // doğuya doğru ≈ 862 m
describe('sahnenin yerel koordinatları', () => {
  const c = cerceve([kuyu, depo]);
  it('kuyu solda, depo sağda, aynı hizada', () => {
    expect(c.L).toBeGreaterThan(850); expect(c.L).toBeLessThan(875);
    const [xk, zk] = yerele(c, ...kuyu), [xd, zd] = yerele(c, ...depo);
    expect(xk).toBeCloseTo(-c.L / 2, 0); expect(xd).toBeCloseTo(c.L / 2, 0); expect(zk).toBeCloseTo(0, 0); expect(zd).toBeCloseTo(0, 0);
  });
  it('hat doğuya giderken kuzeyde kalan yer arkada (z eksi) kalır', () => {
    expect(yerele(c, 39.201, 34.105)[1]).toBeLessThan(-100);
  });
  it('gidiş dönüş aynı noktayı verir', () => {
    const p = cografyaya(c, ...yerele(c, 39.2031, 34.1042));
    expect(p[0]).toBeCloseTo(39.2031, 6); expect(p[1]).toBeCloseTo(34.1042, 6);
  });
  it('maket hattın tamamını içine alır ve ön yüz kuyunun hemen önünden geçer', () => {
    expect(c.en).toBeGreaterThan(c.L * 1.3); expect(c.zOn).toBeGreaterThan(0); expect(c.zOn).toBeLessThan(c.en * 0.05);
    const g = izgara(c, 5, 3);
    expect(g).toHaveLength(15); expect(g[0].x).toBeCloseTo(-c.en / 2, 3); expect(g[14].x).toBeCloseTo(c.en / 2, 3); expect(g[14].z).toBeCloseTo(c.zOn, 3);
  });
  it('köy maketin dışındaysa deponun yanında, maketin içinde gösterilir', () => {
    const [x, z] = koyYeri(c, [39.4, 34.4]);
    expect(Math.abs(x)).toBeLessThan(c.en / 2); expect(z).toBeLessThan(c.zOn); expect(z).toBeGreaterThan(c.zOn - c.derinlik);
  });
  it('ızgara değerleri arasında düzgün geçiş', () => {
    expect(aradeger([0, 10, 20, 30], 2, 2, 0.5, 0.5)).toBeCloseTo(15, 6);
    expect(aradeger([0, 10, 20, 30], 2, 2, 1, 1)).toBeCloseTo(30, 6);
  });
  it('gün ışığı benzetim saatini izler', () => {
    const saat = (h: number, dk = 0) => gunIsigi(new Date(2026, 11, 24, h, dk).getTime());
    expect(saat(12)).toBe(1); expect(saat(0)).toBe(0); expect(saat(22)).toBe(0);
    expect(saat(7, 45)).toBeGreaterThan(0); expect(saat(7, 45)).toBeLessThan(1);
  });
  it('uydu karoları maketi örter', () => {
    expect(mercator(0, 0, 0)).toEqual([128, 128]);
    const k = karoDuzeni([kuyu, depo], 1024);
    expect(k.z).toBeGreaterThanOrEqual(14); expect((k.x1 - k.x0 + 1) * (k.y1 - k.y0 + 1)).toBeLessThanOrEqual(64);
  });
});
