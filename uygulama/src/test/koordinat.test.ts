// Koordinat dönüşümü eski programla birebir mi? Eski dosya okunup aynı noktalarla karşılaştırılır.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { donustur, dereceOku, yapistirAyir, tmIleri } from '@/ortak/koordinat';
const eski = new Function(readFileSync('../src/sabitler/01-koordinat.js', 'utf8') + '; return { tmForward, ed50GridToWgs, wgsToEd50Grid, ELL };')() as {
  tmForward: (a: number, b: number, c: number, e: unknown, k?: number) => [number, number]; ed50GridToWgs: (e: number, n: number, cm: number, k?: number) => [number, number];
  wgsToEd50Grid: (a: number, b: number, cm: number, k?: number) => [number, number]; ELL: { grs80: unknown } };
const yakin = (a: number, b: number, mm = 0.001) => expect(Math.abs(a - b)).toBeLessThan(mm);
describe('koordinat dönüşümü', () => {
  const nokta = [[39.1462, 34.1583], [39.5, 33.6], [38.9, 34.6]] as const;
  it('ITRF96 ileri hesabı eski programla aynı', () => { for (const [la, lo] of nokta) { const [e, n] = tmIleri(la, lo, 33, { a: 6378137, f: 1 / 298.257222101 }); const [e2, n2] = eski.tmForward(la, lo, 33, eski.ELL.grs80); yakin(e, e2); yakin(n, n2); } });
  it('ITRF96 → enlem-boylam → ITRF96 milimetre içinde döner', () => {
    for (const [la, lo] of nokta) {
      const r = donustur('derece', String(la), String(lo)) as Exclude<ReturnType<typeof donustur>, string>;
      const [e, n] = r.satirlar.find(s => s.id === 'ITRF96')!.deger.split(' , ').map(Number);
      const g = donustur('ITRF96', String(e), String(n), lo < 34.5 ? 33 : 36) as Exclude<ReturnType<typeof donustur>, string>;
      yakin(g.lat, la, 1e-7); yakin(g.lon, lo, 1e-7);
    }
  });
  it('ED50 sonuçları eski programla aynı', () => {
    for (const [la, lo] of nokta) {
      const r = donustur('derece', String(la), String(lo)) as Exclude<ReturnType<typeof donustur>, string>;
      const cm = lo < 34.5 ? 33 : 36; const [e, n] = eski.wgsToEd50Grid(la, lo, cm);
      expect(r.satirlar.find(s => s.id === 'ED50')!.deger).toBe(`${e.toFixed(2)} , ${n.toFixed(2)}`);
      const g = donustur('ED50', String(e), String(n), cm) as Exclude<ReturnType<typeof donustur>, string>; const [la2, lo2] = eski.ed50GridToWgs(e, n, cm);
      yakin(g.lat, la2, 1e-9); yakin(g.lon, lo2, 1e-9);
    }
  });
  it('Google biçimini ve yapıştırılan çifti okur, yer değiştirmiş sağa/yukarıyı düzeltir', () => {
    yakin(dereceOku('39°08\'46.3"N'), 39.146194, 1e-5);
    expect(yapistirAyir('39.1462, 34.1583')).toEqual(['39.1462', '34.1583']);
    expect(yapistirAyir('39°08\'46.3"N 34°09\'29.9"E')).toEqual(['39°08\'46.3"N', '34°09\'29.9"E']);
    const r = donustur('ITRF96', '4334000', '600000', 33) as Exclude<ReturnType<typeof donustur>, string>;
    expect(r.uyari).toMatch(/yer değiştirmiş/);
  });
  it('anlamsız girişte açıklama verir', () => { expect(donustur('derece', '600000', '4334000')).toMatch(/metre/); expect(donustur('ITRF96', '', '')).toMatch(/Sağa/); });
});
