import { describe, expect, it } from 'vitest';
import { ara } from '@/ortak/arama';
describe('ortak arama', () => {
  it('Türkçe harfe duyarsız', () => { expect(ara('yagmurlu', 'Yağmurlu')).toBe(true); expect(ara('ÇİÇEKDAĞI', 'Çiçekdağı')).toBe(true); });
  it('her kelime bir alanda geçmeli', () => { expect(ara('kuyu kaman', 'KS-KUY-0012', 'Kuyu', 'Kaman')).toBe(true); expect(ara('kuyu mucur', 'KS-KUY-0012', 'Kuyu', 'Kaman')).toBe(false); });
  it('kodu sıfırsız ve tiresiz bulur', () => {
    for (const q of ['12', 'kuy12', 'KUY-12', 'ks kuy 0012', 'kskuy0012']) expect(ara(q, 'KS-KUY-0012'), q).toBe(true);
    expect(ara('kuy13', 'KS-KUY-0012')).toBe(false);
  });
  it('boş arama her şeyi gösterir', () => { expect(ara('  ', 'x')).toBe(true); });
});
