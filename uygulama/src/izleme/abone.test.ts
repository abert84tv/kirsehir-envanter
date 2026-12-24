import { describe, expect, it } from 'vitest';
import { anomaliler, DENEME_TARIFE, donemAraligi, tutarHesapla, tuketim, type Abone, type Okuma } from './abone';

const ok = (gun: number, endeks: number): Okuma => ({ id: gun, aboneId: 1, zaman: new Date(2026, 10, gun, 6).toISOString(), endeks, kaynak: 'uzaktan', okuyan: '' });
const A: Abone = { id: 1, aboneNo: '1', ad: 'x', ilce: '', koy: '', istasyonId: 1, tip: 'konut', sayacNo: '', sayacTur: 'lorawan', durum: 'aktif', acilis: '' };
describe('abone hesapları', () => {
  it('kademeli tutar: 25 m³ = 10×10 + 10×14 + 5×18', () => { expect(tutarHesapla(25, DENEME_TARIFE)).toBe(100 + 140 + 90); });
  it('kademeli tutar: 7 m³ yalnız ilk kademe', () => { expect(tutarHesapla(7, DENEME_TARIFE)).toBe(70); });
  it('KDV girilmişse eklenir', () => { expect(tutarHesapla(10, { ...DENEME_TARIFE, kdvYuzde: 10 })).toBe(110); });
  it('tüketim endeks farkıdır', () => { expect(tuketim([ok(1, 100), ok(15, 112), ok(30, 130)], new Date(2026, 10, 1, 7).getTime(), new Date(2026, 10, 30, 7).getTime())).toBe(30); });
  it('sayaç geri giderse tüketim hesaplanmaz ve uyarı verilir', () => {
    const l = [ok(1, 100), ok(2, 90)];
    expect(tuketim(l, new Date(2026, 10, 1, 7).getTime(), new Date(2026, 10, 2, 7).getTime())).toBeNull();
    expect(anomaliler(A, l, new Date(2026, 10, 2, 8).getTime()).map(x => x.tur)).toContain('ters');
  });
  it('okuma gelmeyen uzaktan okumalı sayaç uyarı verir', () => { expect(anomaliler(A, [ok(1, 100)], new Date(2026, 10, 10).getTime()).map(x => x.tur)).toContain('okunmadi'); });
  it('dönem aralığı ayın başı ile sonu', () => { const [b, s] = donemAraligi('2026-11'); expect(new Date(b).getDate()).toBe(1); expect(new Date(s).getMonth()).toBe(10); expect(new Date(s + 1).getMonth()).toBe(11); });
});
