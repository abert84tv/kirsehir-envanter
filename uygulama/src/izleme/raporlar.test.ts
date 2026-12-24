import { describe, expect, it } from 'vitest';
import { acikSure, aralikGunleri, aralikMs, veriBoslugu } from './raporlar';
import { tutarHesapla } from './abone';
import type { Nokta } from './tipler';

const S = new Date(2026, 11, 1).getTime(), dk = 60_000;
describe('izleme raporları', () => {
  it('açık süre: 0/1 dizisinde 1 olan süre ve kalkış sayısı', () => {
    const p: Nokta[] = [[S, 0], [S + 10 * dk, 1], [S + 20 * dk, 1], [S + 30 * dk, 0], [S + 40 * dk, 1], [S + 50 * dk, 0]];
    const r = acikSure(p, S, S + 60 * dk); expect(r.kez).toBe(2); expect(r.saat).toBeCloseTo(30 / 60, 5);
  });
  it('veri boşluğu: beklenenin 3 katından uzun aralıklar sayılır', () => {
    const p: Nokta[] = [[S, 1], [S + 15 * dk, 1], [S + 120 * dk, 1], [S + 135 * dk, 1]];
    const r = veriBoslugu(p, S, S + 150 * dk, 15); expect(r.kez).toBe(1); expect(r.saat).toBeCloseTo(105 / 60, 5);
  });
  it('tarih aralığı gün listesi son günü de içerir', () => {
    expect(aralikGunleri({ bas: '2026-12-01', son: '2026-12-07' }).length).toBe(7);
    const [b, s] = aralikMs({ bas: '2026-12-01', son: '2026-12-01' }); expect(s - b).toBe(86_400_000 - 1);
  });
  it('sıfır tüketimde yalnız sabit bedel', () => { expect(tutarHesapla(0, { id: 1, ad: '', tip: 'hepsi', kademeler: [{ ustM3: null, birimFiyat: 5 }], sabitBedel: 12, kdvYuzde: null, karar: '', gecerlilik: '', deneme: false })).toBe(12); });
});
