import { beforeEach, describe, expect, it, vi } from 'vitest';
const depo = new Map<string, unknown>();
vi.mock('idb-keyval', () => ({ get: async (k: string) => depo.get(k), set: async (k: string, v: unknown) => { depo.set(k, v); } }));
import { kuyrugaEkle, kuyrukGonder, kuyrukOku, kuyruktanSil, kuyrukSahibiAyarla } from '@/data/kuyruk';
import { arizaninBekleyenleri, fotoKuyrugaEkle, fotoKuyrukGonder, fotoKuyrukOku, fotoKuyruktanSil } from '@/data/fotoKuyruk';
import type { Ariza } from '@/lib/tipler';

const blob = () => new Blob(['x'], { type: 'image/jpeg' });
describe('internetsiz fotoğraf sırası', () => {
  beforeEach(async () => { kuyrukSahibiAyarla('saha1'); for (const k of kuyrukOku()) kuyruktanSil(k.id); fotoKuyrukOku(); await new Promise(r => setTimeout(r)); for (const f of fotoKuyrukOku()) await fotoKuyruktanSil(f.id); localStorage.removeItem('ks2-yerel-kimlik'); });

  it('sunucudaki arızanın fotoğrafı bağlantı gelince o arızaya gider', async () => {
    await fotoKuyrugaEkle(blob(), { dbId: 5, kod: 'KS-KUY-0001' }, 'Arıza kaydı · Öncesi', { dbId: 40, id: 'a40' });
    expect(arizaninBekleyenleri(fotoKuyrukOku(), { dbId: 40, id: 'a40' })).toHaveLength(1);
    const gelen: (number | null | undefined)[] = [];
    const r = await fotoKuyrukGonder({ fotoYukle: async (_d, _t, _a, arizaDbId) => { gelen.push(arizaDbId); return { ok: true, data: 1 }; } });
    expect(r.gonderilen).toBe(1); expect(gelen).toEqual([40]); expect(fotoKuyrukOku()).toHaveLength(0);
  });

  it('internetsiz açılan arızanın fotoğrafı arıza gidene kadar bekler, sonra yeni numarasına bağlanır', async () => {
    const yerel = kuyrugaEkle({ tur: 'ariza', arg: { id: 'yeni', no: '', tur: 'Pompa çalışmıyor' } as unknown as Ariza }, 'arıza');
    const arizaYerelId = (yerel.arg as Ariza).id;
    await fotoKuyrugaEkle(blob(), { dbId: 5, kod: 'KS-KUY-0001' }, 'Arıza kaydı · Sonrası', { dbId: null, id: arizaYerelId });
    expect(arizaninBekleyenleri(fotoKuyrukOku(), { dbId: null, id: arizaYerelId })).toHaveLength(1);
    const gelen: (number | null | undefined)[] = [];
    const g = { fotoYukle: async (_d: Blob, _t: unknown, _a: string, arizaDbId?: number | null) => { gelen.push(arizaDbId); return { ok: true as const, data: 1 }; } };
    expect((await fotoKuyrukGonder(g)).gonderilen).toBe(0); // arıza henüz gitmedi
    const ok = async () => ({ ok: true as const, data: { id: 77, no: 'ARZ-2026-0077' } });
    await kuyrukGonder({ arizaKaydet: ok, tesisKaydet: ok as never, notEkle: ok as never, ambarHareket: ok as never });
    expect(arizaninBekleyenleri(fotoKuyrukOku(), { dbId: 77, id: '77' })).toHaveLength(1); // sunucudan gelen kayıtla da eşleşir
    expect((await fotoKuyrukGonder(g)).gonderilen).toBe(1);
    expect(gelen).toEqual([77]);
  });

  it('ağ koparsa durur; sunucu reddederse fotoğraf silinmez', async () => {
    await fotoKuyrugaEkle(blob(), { dbId: 5, kod: 'K' }, 'Arıza kaydı · Öncesi', { dbId: 1, id: 'a1' });
    await fotoKuyrugaEkle(blob(), { dbId: 5, kod: 'K' }, 'Arıza kaydı · Sonrası', { dbId: 1, id: 'a1' });
    expect((await fotoKuyrukGonder({ fotoYukle: async () => ({ ok: false, cevrimdisi: true, err: 'yok' }) })).gonderilen).toBe(0);
    expect(fotoKuyrukOku()).toHaveLength(2);
    const r = await fotoKuyrukGonder({ fotoYukle: async () => ({ ok: false, err: 'Reddedildi' }) });
    expect(r.reddedilen).toBe(2);
    expect(fotoKuyrukOku().every(f => f.durum === 'reddedildi')).toBe(true);
  });

  it('başka kullanıcının fotoğrafı bu oturumla gönderilmez', async () => {
    await fotoKuyrugaEkle(blob(), { dbId: 5, kod: 'K' }, 'x', { dbId: 1, id: 'a1' });
    kuyrukSahibiAyarla('baska');
    expect(fotoKuyrukOku()).toHaveLength(0);
    expect((await fotoKuyrukGonder({ fotoYukle: async () => ({ ok: true, data: 1 }) })).gonderilen).toBe(0);
    kuyrukSahibiAyarla('saha1');
  });
});
