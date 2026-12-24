// İnternetsiz kuyruk: aynı kayıt iki kez açılmasın, iki düzeltme de yazılsın, başkasının adıyla gitmesin.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { kuyrugaEkle, kuyrukGonder, kuyrukOku, kuyruktanSil, kuyrukSahibiAyarla, iyimserAriza, iyimserTesis, type Gonderici } from '@/data/kuyruk';
import { useYaz } from '@/data/sorgular';
import type { Ariza, Sonuc, Tesis } from '@/lib/tipler';

vi.mock('@/lib/kip', async o => ({ ...(await o<typeof import('@/lib/kip')>()), yazmaAcik: () => true, kipOku: () => 'canli' }));

// Sunucunun davranışı: yeni kayıt numara alır; mevcut tesiste sürüm uyuşmazsa reddeder.
function sunucu(tesisSurum = 3) {
  const eklenen: unknown[] = [], guncellenen: (Ariza | Tesis)[] = [];
  const surum = new Map<number, number>([[1, tesisSurum]]);
  let sira = 100;
  const g: Gonderici = {
    async arizaKaydet(a) {
      if (!a.dbId) { eklenen.push(a); const id = ++sira; return { ok: true, data: { id, no: a.no || `ARZ-2026-${id}` } }; }
      guncellenen.push(a); return { ok: true, data: { id: a.dbId, no: a.no } };
    },
    async tesisKaydet(t): Promise<Sonuc<unknown>> {
      if (!t.dbId) { eklenen.push(t); const id = ++sira; surum.set(id, 1); return { ok: true, data: id }; }
      if (t.surum != null && t.surum !== surum.get(t.dbId)) return { ok: false, err: 'başkası değiştirdi' };
      surum.set(t.dbId, surum.get(t.dbId)! + 1); guncellenen.push(t); return { ok: true, data: t.dbId };
    },
    notEkle: async () => ({ ok: true, data: 1 }), ambarHareket: async () => ({ ok: true, data: 1 })
  };
  return { g, eklenen, guncellenen };
}
const yeniAriza = () => ({ id: 'yeni', dbId: null, no: '', durum: 'acik', tur: 'Pompa', koy: 'X' }) as unknown as Ariza;
const tesis = (koy: string, ek: Partial<Tesis> = {}) => ({ id: 't1', dbId: 1, surum: 3, kod: 'K-1', koy, d: {}, ...ek }) as unknown as Tesis;
const ilkAriza = (qc: QueryClient) => qc.getQueryData<Ariza[]>(['canli', 'arizalar'])![0];
const ilkTesis = (qc: QueryClient) => qc.getQueryData<Tesis[]>(['canli', 'tesisler'])![0];
function ekleAriza(qc: QueryClient, a: Ariza) { const k = kuyrugaEkle({ tur: 'ariza', arg: a }, 'ariza'); iyimserAriza(a)(qc, k); }
function ekleTesis(qc: QueryClient, t: Tesis) { const k = kuyrugaEkle({ tur: 'tesis', arg: t }, 'tesis'); iyimserTesis(t)(qc, k); }

beforeEach(() => { for (const k of kuyrukOku()) kuyruktanSil(k.id); kuyrukSahibiAyarla('ali'); });

describe('internetsiz kayıt sonradan değiştirilince', () => {
  it('arıza tek kayıt olarak açılır, değişiklik ona yazılır', async () => {
    const qc = new QueryClient(); qc.setQueryData(['canli', 'arizalar'], []);
    ekleAriza(qc, yeniAriza());
    ekleAriza(qc, { ...ilkAriza(qc), durum: 'atandi' } as Ariza);
    const s = sunucu(); await kuyrukGonder(s.g);
    expect(s.eklenen).toHaveLength(1);
    expect(s.guncellenen).toHaveLength(1);
    expect(s.guncellenen[0]).toMatchObject({ dbId: 101, durum: 'atandi', no: 'ARZ-2026-101' });
  });
  it('ekranda yazan "Gönderilecek" sözü sunucuya numara diye gitmez', async () => {
    const qc = new QueryClient(); qc.setQueryData(['canli', 'arizalar'], []);
    ekleAriza(qc, yeniAriza());
    ekleAriza(qc, { ...ilkAriza(qc), durum: 'atandi' } as Ariza);
    expect(kuyrukOku().map(k => (k.arg as Ariza).no)).toEqual(['', '']);
  });
  it('yeni tesis tek kayıt olarak açılır', async () => {
    const qc = new QueryClient(); qc.setQueryData(['canli', 'tesisler'], []);
    ekleTesis(qc, tesis('A', { id: 'yeni', dbId: null, surum: null }));
    ekleTesis(qc, { ...ilkTesis(qc), koy: 'B' });
    const s = sunucu(); const r = await kuyrukGonder(s.g);
    expect(r.reddedilen).toBe(0);
    expect(s.eklenen).toHaveLength(1);
    expect(s.guncellenen[0]).toMatchObject({ dbId: 101, koy: 'B', surum: 1 });
  });
  it('aynı tesise iki düzeltmenin ikisi de yazılır', async () => {
    const qc = new QueryClient(); qc.setQueryData(['canli', 'tesisler'], [tesis('A')]);
    ekleTesis(qc, tesis('B'));
    ekleTesis(qc, { ...ilkTesis(qc), koy: 'C' });
    const s = sunucu(3); const r = await kuyrukGonder(s.g);
    expect(r).toMatchObject({ gonderilen: 2, reddedilen: 0 });
    expect(s.guncellenen.map(t => (t as Tesis).koy)).toEqual(['B', 'C']);
  });
  it('başkası değiştirmişse üstüne yazılmaz', async () => {
    const qc = new QueryClient(); qc.setQueryData(['canli', 'tesisler'], [tesis('A')]);
    ekleTesis(qc, tesis('B'));
    ekleTesis(qc, { ...ilkTesis(qc), koy: 'C' });
    const s = sunucu(5); const r = await kuyrukGonder(s.g);
    expect(r).toMatchObject({ gonderilen: 0, reddedilen: 2 });
    expect(s.guncellenen).toHaveLength(0);
  });
  it('bağlantı gelmişken düzeltilse de sıraya girer, sunucuda ikinci kayıt açılmaz', async () => {
    const qc = new QueryClient(); qc.setQueryData(['canli', 'arizalar'], []);
    ekleAriza(qc, yeniAriza());
    const dogrudan = vi.fn(async (_: Ariza) => ({ ok: true as const, data: 1 }));
    const { result } = renderHook(() => useYaz(dogrudan, ['arizalar'], (x: Ariza) => ({ is: { tur: 'ariza', arg: x }, aciklama: 'a', iyimser: iyimserAriza(x) })),
      { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider> });
    result.current.mutate({ ...ilkAriza(qc), durum: 'atandi' } as Ariza);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(dogrudan).not.toHaveBeenCalled();
    expect(kuyrukOku()).toHaveLength(2);
  });
});

describe('ortak cihaz', () => {
  it('bir kullanıcının bekleyen kaydı başkasının oturumuyla gönderilmez', async () => {
    kuyrugaEkle({ tur: 'ariza', arg: yeniAriza() }, 'ali kaydı');
    kuyrukSahibiAyarla('veli');
    const s = sunucu(); await kuyrukGonder(s.g);
    expect(s.eklenen).toHaveLength(0);
    expect(kuyrukOku()).toHaveLength(0); // veli onu görmez de
    kuyrukSahibiAyarla('ali');
    expect(kuyrukOku()).toHaveLength(1);
    await kuyrukGonder(s.g);
    expect(s.eklenen).toHaveLength(1);
  });
});
