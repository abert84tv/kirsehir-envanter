import { describe, expect, it } from 'vitest';
import { farkMetni } from './grafikler';

describe('önceki döneme göre fark', () => {
  it('önceki dönemde veri yoksa öyle söyler', () => expect(farkMetni(5, 0, false).metin).toBe('önceki dönem yok'));
  it('iki dönem de sıfırsa aynı der', () => expect(farkMetni(0, 0, true).metin).toBe('önceki dönemle aynı'));
  it('yalnız bu dönemde varsa öyle söyler', () => expect(farkMetni(4, 0, true)).toEqual({ metin: 'önceki dönemde hiç yoktu', yon: 1 }));
  it('yüzde artış ve azalış', () => {
    expect(farkMetni(120, 100, true)).toEqual({ metin: '▲ %20 önceki döneme göre', yon: 1 });
    expect(farkMetni(80, 100, true)).toEqual({ metin: '▼ %20 önceki döneme göre', yon: -1 });
  });
});
