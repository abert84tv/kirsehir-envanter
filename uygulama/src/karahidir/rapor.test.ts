import { describe, expect, it } from 'vitest';
import { VARSAYILAN, gecmisUret } from './model';
import { RAPORLAR, gunHaritasi, karahidirRaporu, ozetle } from './rapor';

const g = gecmisUret(VARSAYILAN, new Date(2026, 0, 1).getTime(), new Date(2026, 3, 1).getTime());
const hafta = { bas: '2026-02-02', son: '2026-02-08' };

describe('Karahıdır raporları', () => {
  it('yalnız seçilen aralığın saatlerini toplar', () => {
    const o = ozetle(g.saatler, hafta);
    expect(o.saat).toBe(7 * 24);
    const elle = g.saatler.filter(s => s.t >= new Date(2026, 1, 2).getTime() && s.t < new Date(2026, 1, 9).getTime()).reduce((a, s) => a + s.basilan, 0);
    expect(o.basilan).toBeCloseTo(elle, 6);
    expect(o.pompaSaat).toBeGreaterThan(0);
    expect(o.kwhM3).toBeGreaterThan(0.5);
  });
  it('her rapor türü başlık, özet, tablo ve benzetim uyarısıyla gelir', () => {
    for (const r of RAPORLAR) {
      const x = karahidirRaporu(r.id, g, hafta);
      expect(x.baslik).toContain('Karahıdır');
      expect(x.tablolar[0].sutunlar.length).toBeGreaterThan(1);
      expect(x.dipnot).toContain('BENZETİM');
      expect(x.aralik).toContain('2026');
    }
  });
  it('tek gün saat saat, bir hafta gün gün gösterilir', () => {
    expect(karahidirRaporu('su', g, { bas: '2026-02-02', son: '2026-02-02' }).tablolar[0].satirlar).toHaveLength(24);
    expect(karahidirRaporu('su', g, hafta).tablolar[0].satirlar).toHaveLength(7);
  });
  it('veri olmayan aralık boş tablo verir, hata vermez', () => {
    expect(karahidirRaporu('ozet', g, { bas: '2030-01-01', son: '2030-01-07' }).tablolar[0].satirlar).toHaveLength(0);
  });
  it('pompa haritası 7 gün × 24 saatlik oran verir', () => {
    const h = gunHaritasi(g.saatler, hafta);
    expect(h).toHaveLength(7);
    expect(h.every(s => s.length === 24 && s.every(v => v === null || (v >= 0 && v <= 1)))).toBe(true);
  });
});
