import { beforeEach, describe, expect, it } from 'vitest';
import { kuyrugaEkle, kuyrukGonder, kuyrukOku, kuyruktanSil } from '@/data/kuyruk';
import type { Ariza } from '@/lib/tipler';

const a = (no: string) => ({ id: 'yeni', no, tur: 'Pompa çalışmıyor' }) as unknown as Ariza;
const sahte = (sonuclar: ('ok' | 'ag' | 'red')[]) => { const gelen: string[] = []; const f = async (x: { no?: string }) => { gelen.push(x.no || ''); const s = sonuclar.shift(); return s === 'ok' ? { ok: true as const, data: null } : { ok: false as const, cevrimdisi: s === 'ag', err: s === 'ag' ? 'Bağlantı yok' : 'Reddedildi' }; };
  return { gelen, g: { arizaKaydet: f, tesisKaydet: f as never, notEkle: f as never, ambarHareket: f as never } }; };

describe('internetsiz kayıt kuyruğu', () => {
  beforeEach(() => { for (const k of kuyrukOku()) kuyruktanSil(k.id); });
  it('kayıtları sırayla gönderir ve gidenleri siler', async () => {
    kuyrugaEkle({ tur: 'ariza', arg: a('1') }, 'bir'); kuyrugaEkle({ tur: 'ariza', arg: a('2') }, 'iki');
    const s = sahte(['ok', 'ok']);
    expect(await kuyrukGonder(s.g)).toMatchObject({ gonderilen: 2, kalan: 0 });
    expect(s.gelen).toEqual(['1', '2']);
    expect(kuyrukOku()).toHaveLength(0);
  });
  it('bağlantı yine koparsa durur, sıra bozulmaz', async () => {
    kuyrugaEkle({ tur: 'ariza', arg: a('1') }, 'bir'); kuyrugaEkle({ tur: 'ariza', arg: a('2') }, 'iki');
    const s = sahte(['ag']);
    expect(await kuyrukGonder(s.g)).toMatchObject({ gonderilen: 0, kalan: 2 });
    expect(s.gelen).toEqual(['1']);
  });
  it('sunucu reddederse kayıt silinmez, reddedildi olarak kalır, sonraki gider', async () => {
    kuyrugaEkle({ tur: 'ariza', arg: a('1') }, 'bir'); kuyrugaEkle({ tur: 'ariza', arg: a('2') }, 'iki');
    const r = await kuyrukGonder(sahte(['red', 'ok']).g);
    expect(r).toMatchObject({ gonderilen: 1, reddedilen: 1 });
    expect(kuyrukOku()).toHaveLength(1);
    expect(kuyrukOku()[0]).toMatchObject({ durum: 'reddedildi', hata: 'Reddedildi' });
  });
  it('kuyruk cihaz kapanıp açılınca da durur (localStorage)', () => {
    kuyrugaEkle({ tur: 'not', arg: { tesisDbId: 3, metin: 'x', yazan: 'y' } }, 'not');
    expect(JSON.parse(localStorage.getItem('ks2-kuyruk') || '[]')).toHaveLength(1);
  });
});
