import { describe, expect, it } from 'vitest';
import { koyAra, koyIndeksi, koyAdresi } from '@/ortak/koyAra';
const Y: [string, number, number, string, string?][] = [['Karaova', 39.1, 34.1, 'YKOY'], ['Karaova', 38.0, 32.0, 'YKOY'], ['Yağmurlu', 39.2, 34.2, 'YKOY', 'Merkez'], ['Akkaya', 39.3, 34.3, 'YKOY']];
const I = koyIndeksi(Y, [{ name: 'Merkez', lat: 39.15, lon: 34.15 }], { merkez: ['Karaova', 'Yağmurlu', 'Tatarilyas'] }, () => 'Merkez');
describe('köy arama', () => {
  it('aynı adlı köylerden ilçeye yakın olanı alır', () => { expect(I.find(k => k.ad === 'Karaova' && k.resmi)).toMatchObject({ lat: 39.1, ilce: 'Merkez' }); });
  it('baştan eşleşeni önce, Türkçe harfe duyarsız bulur', () => {
    expect(koyAra(I, 'yag').map(k => k.ad)).toEqual(['Yağmurlu']);
    expect(koyAra(I, 'kar')[0]).toMatchObject({ ad: 'Karaova', resmi: true });
    expect(koyAra(I, 'ova').map(k => k.ad)).toContain('Karaova');
  });
  it('yalnız Kırşehir ili: resmî listede olmayan il dışı yerleşim çıkmaz, ilçe merkezi çıkar', () => {
    expect(koyAra(I, 'akkaya')).toEqual([]);
    expect(I.every(k => k.resmi)).toBe(true);
    expect(koyAra(I, 'kırş')[0]).toMatchObject({ ad: 'Kırşehir', ilce: 'il merkezi' });
  });
  it('konumu olmayan köy listeye, olan haritaya götürür; soru sorulmaz', () => {
    expect(koyAdresi(I.find(k => k.ad === 'Tatarilyas')!)).toBe('/envanter?q=Tatarilyas');
    expect(koyAdresi(I.find(k => k.ad === 'Yağmurlu')!)).toMatch(/^\/harita\?lat=39\.2/);
  });
});
