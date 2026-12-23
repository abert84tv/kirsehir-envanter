import { describe, expect, it } from 'vitest';
import { grupRenk, hatGorunumleri, sonrakiGrup, GRUP_PALET } from '@/ortak/hat';
import type { Hat } from '@/lib/tipler';
const h = (id: number, tesis: number, grup: string | null, tur = 'terfi'): Hat => ({ id, tesisDbId: tesis, tur, noktalar: [[39, 34], [39.1, 34.1]], aciklama: '', grup });
describe('hat renkleri', () => {
  it('Hat 1, Hat 2 farklı renkte ve kartelaya uygun', () => {
    expect(grupRenk('Hat 1')).toBe(GRUP_PALET[0]);
    expect(grupRenk('Hat 2')).toBe(GRUP_PALET[1]);
    expect(grupRenk('Hat 1')).not.toBe(grupRenk('Hat 2'));
  });
  it('grubu boş, aynı tesiste birden çok hat sırayla numaralanır; tek hat tür adıyla kalır', () => {
    const g = hatGorunumleri([h(1, 10, null), h(2, 10, null), h(3, 11, null)]);
    expect(g.get(1)!.ad).toBe('Hat 1'); expect(g.get(2)!.ad).toBe('Hat 2');
    expect(g.get(1)!.renk).not.toBe(g.get(2)!.renk);
    expect(g.get(3)!.ad).toBe('Terfi hattı');
  });
  it('yazılı grup korunur, numara çakışmaz; sonraki öneri bir fazlası', () => {
    const l = [h(1, 10, 'Hat 1'), h(2, 10, null)];
    expect(hatGorunumleri(l).get(2)!.ad).toBe('Hat 2');
    expect(sonrakiGrup(l)).toBe('Hat 3');
    expect(sonrakiGrup([])).toBe('Hat 1');
  });
});
