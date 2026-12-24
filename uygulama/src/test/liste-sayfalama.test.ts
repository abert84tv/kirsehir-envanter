// Sunucu tek yanıtta en çok 1000 satır döndürür (PostgREST max-rows): uzun listeler sessizce kesilmemeli.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.fn();
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    rpc: (ad: string) => {
      const kur = (bas: number) => ({ range: (f: number) => kur(f), abortSignal: () => rpc(ad, bas) });
      return kur(0);
    }
  })
}));

import { tesisListesi } from '@/lib/sunucu';

const satirlar = (bas: number, adet: number) => Array.from({ length: adet }, (_, i) => ({ id: bas + i, tur: 'memba', kod: 'KS-MEM-' + (bas + i) }));
beforeEach(() => rpc.mockReset());

describe('uzun listeler', () => {
  it('1000 satırdan sonrasını da alır', async () => {
    rpc.mockImplementation(async (_ad: string, bas: number) => ({ data: satirlar(bas, bas < 2000 ? 1000 : 5), error: null }));
    const r = await tesisListesi();
    expect(r.ok && r.data.length).toBe(2005);
    expect(rpc.mock.calls.map(c => c[1])).toEqual([0, 1000, 2000]);
  });
  it('kısa listede tek çağrı yapar', async () => {
    rpc.mockResolvedValue({ data: satirlar(0, 933), error: null });
    const r = await tesisListesi();
    expect(r.ok && r.data.length).toBe(933);
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it('ara sayfa alınamazsa eksik listeyi başarılı saymaz', async () => {
    rpc.mockImplementation(async (_ad: string, bas: number) => (bas ? { data: null, error: { message: 'Failed to fetch' } } : { data: satirlar(0, 1000), error: null }));
    const r = await tesisListesi();
    expect(r.ok).toBe(false);
  });
});
