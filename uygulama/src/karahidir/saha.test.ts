import { describe, expect, it } from 'vitest';
import { sahaBul } from './saha';
import type { Hat, Tesis } from '@/lib/tipler';

const t = (kod: string, lat: number, lon: number, dbId: number) => ({ id: 't' + dbId, dbId, kod, lat, lon, koy: 'Karahıdır', ilce: 'Merkez', d: {} }) as Tesis;
const tesisler = [t('KS-KUY-0042', 39.38, 34.12, 1), t('KS-DEP-0002', 39.366, 34.092, 2), t('KS-DEP-0001', 39.367, 34.089, 3), t('KS-DEP-0003', 39.363, 34.09, 4)];
const hat = (id: number, tur: string, noktalar: [number, number][]) => ({ id, tur, noktalar, tesisDbId: 2, aciklama: '', grup: null }) as Hat;

describe('Karahıdır tesislerini envanterden bulma', () => {
  it('dört tesisi kodundan bulur, çizili hatları su akışı yönünde verir', () => {
    const s = sahaBul(tesisler, [hat(1, 'terfi', [[39.366, 34.092], [39.373, 34.105], [39.38, 34.12]]), hat(2, 'isale', [[39.366, 34.092], [39.3668, 34.091], [39.367, 34.089]])])!;
    expect(s.toplama.kod).toBe('KS-KUY-0042');
    expect(s.terfi[0]).toEqual([39.38, 34.12]);
    expect(s.terfi.at(-1)).toEqual([39.366, 34.092]);
    expect(s.isale1).toHaveLength(3);
    expect(s.isale3).toEqual([[39.366, 34.092], [39.363, 34.09]]);
    expect(s.cizili).toEqual({ terfi: true, isale1: true, isale3: false });
    expect(s.terfiM).toBeGreaterThan(2500);
  });
  it('tesislerden biri yoksa ya da koordinatsızsa null döner', () => {
    expect(sahaBul(tesisler.slice(1), [])).toBeNull();
    expect(sahaBul([{ ...tesisler[0], lat: null }, ...tesisler.slice(1)], [])).toBeNull();
  });
});
