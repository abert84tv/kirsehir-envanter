import { describe, expect, it } from 'vitest';
import { hacim, dolulukYuzde, kullanilabilir, entegre, sayacFarki, kalanSaat, koyDurumu, hatHacmiM3, dolumDk, olcumHatasi, kacakDegerlendir, geceMinimum, geceMinArtisi, ne43, aralikDisi, rfTutarlilik, gunlukDenge, patlamaSuphesi, saatMetni } from './hesap';
import { kanalEsle } from './profil';
import type { DepoGeometri, Nokta } from './tipler';

const D: DepoGeometri = { tip: 'dikdortgen', en: 5, boy: 10, yukseklik: 4, oluSeviye: 0.4, goz: 2 };
const dk = 60_000;
const seri = (bas: number, adimDk: number, f: (i: number) => number, n: number): Nokta[] => Array.from({ length: n }, (_, i) => [bas + i * adimDk * dk, f(i)]);

describe('depo hacmi', () => {
  it('dikdörtgen, iki göz', () => { expect(hacim(D, 4)).toBe(400); expect(hacim(D, 2)).toBe(200); expect(hacim(D, 9)).toBe(400); });
  it('ölü hacim düşülür', () => { expect(kullanilabilir(D, 0.4)).toBe(0); expect(kullanilabilir(D, 4)).toBe(360); expect(dolulukYuzde(D, 2.2)).toBeCloseTo(50, 5); });
  it('silindir', () => { expect(hacim({ tip: 'silindir', cap: 2, yukseklik: 3, oluSeviye: 0, goz: 1 }, 1)).toBeCloseTo(Math.PI, 6); });
  it('tablo ile doğrusal ara değer', () => {
    const g: DepoGeometri = { tip: 'tablo', yukseklik: 3, oluSeviye: 0, goz: 1, tablo: [[0, 0], [1, 10], [3, 50]] };
    expect(hacim(g, 0.5)).toBe(5); expect(hacim(g, 2)).toBe(30); expect(hacim(g, 3)).toBe(50);
  });
});
describe('hacim hesapları', () => {
  it('debiden hacim (yamuk)', () => { expect(entegre(seri(0, 30, () => 10, 3))).toBeCloseTo(10, 6); });
  it('uzun boşluk sayılmaz', () => { expect(entegre([[0, 10], [120 * dk, 10]])).toBe(0); });
  it('sayaç sıfırlanınca parçalar toplanır', () => { expect(sayacFarki([[0, 100], [1, 150], [2, 3], [3, 10]])).toBe(57); });
});
describe('kalan süre ve köy durumu', () => {
  it('dolarken kalan süre yok', () => { expect(kalanSaat(100, -5)).toBeNull(); expect(kalanSaat(100, 20)).toBe(5); });
  const o = { beklenenDk: 15, azalanYuzde: 40, kritikSaat: 6 };
  it('sınıflar', () => {
    expect(koyDurumu({ ...o, doluluk: 80, kalanSaat: null, netCekis: -3, sonVeriDk: 5 })).toBe('normal');
    expect(koyDurumu({ ...o, doluluk: 30, kalanSaat: 20, netCekis: 2, sonVeriDk: 5 })).toBe('azaliyor');
    expect(koyDurumu({ ...o, doluluk: 30, kalanSaat: 4, netCekis: 2, sonVeriDk: 5 })).toBe('kritik');
    expect(koyDurumu({ ...o, doluluk: 45, kalanSaat: 4, netCekis: 2, sonVeriDk: 5, pompaCalisiyor: true })).toBe('normal');
    expect(koyDurumu({ ...o, doluluk: 0.5, kalanSaat: 0, netCekis: 2, sonVeriDk: 5 })).toBe('bos');
    expect(koyDurumu({ ...o, doluluk: 80, kalanSaat: null, netCekis: 0, sonVeriDk: 60 })).toBe('veri_yok');
  });
  it('saat metni', () => { expect(saatMetni(0.5)).toBe('30 dk'); expect(saatMetni(5.25)).toBe('5 sa 15 dk'); expect(saatMetni(72)).toBe('3 gün'); });
});
describe('terfi hattı kaçağı', () => {
  it('hat hacmi ve dolum süresi', () => { expect(hatHacmiM3(1000, 100)).toBeCloseTo(7.854, 3); expect(dolumDk(7.854, 30)).toBeCloseTo(15.7, 1); });
  it('birleşik ölçüm hatası', () => { expect(olcumHatasi(100, 0.003, 0.004)).toBeCloseTo(0.5, 6); });
  const simdi = 200 * dk;
  const pompa = seri(0, 10, () => 1, 21);
  const ortak = { pompa, a1: 0.005, a2: 0.005, k: 2, enKucuk: 0.5, beklemeDk: 30, dolumDk: 10, simdi };
  it('fark ölçüm hatası içindeyse kaçak yok', () => {
    const r = kacakDegerlendir({ ...ortak, qKuyu: seri(0, 10, () => 30, 21), qDepo: seri(0, 10, () => 29.9, 21) });
    expect(r.durum).toBe('yok');
  });
  it('süren büyük fark kaçak', () => {
    const r = kacakDegerlendir({ ...ortak, qKuyu: seri(0, 10, () => 30, 21), qDepo: seri(0, 10, () => 26, 21) });
    expect(r.durum).toBe('kacak'); expect(r.farkM3h).toBeCloseTo(4, 6); expect(r.farkYuzde).toBeCloseTo(13.33, 1);
  });
  it('kısa süren fark yalnız şüphe', () => {
    const r = kacakDegerlendir({ ...ortak, qKuyu: seri(0, 10, i => (i >= 19 ? 30 : 30), 21), qDepo: seri(0, 10, i => (i >= 19 ? 26 : 30), 21) });
    expect(r.durum).toBe('suphe');
  });
  it('pompa kalkışından sonraki dolum süresinde karar verilmez', () => {
    const p = seri(0, 10, i => (i >= 19 ? 1 : 0), 21);
    const r = kacakDegerlendir({ ...ortak, pompa: p, dolumDk: 30, qKuyu: seri(0, 10, () => 30, 21), qDepo: seri(0, 10, () => 0, 21) });
    expect(r.durum).toBe('hesaplanamaz');
  });
  it('pompa şimdi dursa da son çalışmadaki kaçak bildirilir', () => {
    const p = seri(0, 10, i => (i <= 15 ? 1 : 0), 21);
    const r = kacakDegerlendir({ ...ortak, pompa: p, qKuyu: seri(0, 10, i => (i <= 15 ? 30 : 0), 21), qDepo: seri(0, 10, i => (i <= 15 ? 26 : 0), 21) });
    expect(r.durum).toBe('kacak');
  });
  it('doğruluk girilmemişse hesaplanmaz (tahmin yok)', () => {
    expect(kacakDegerlendir({ ...ortak, a1: null, qKuyu: seri(0, 10, () => 30, 21), qDepo: seri(0, 10, () => 20, 21) }).durum).toBe('hesaplanamaz');
  });
  it('patlama: basınç düşer, debi artar', () => { expect(patlamaSuphesi([[0, 6], [1, 3]], [[0, 30], [1, 40]])).toBe(true); expect(patlamaSuphesi([[0, 6], [1, 5.9]], [[0, 30], [1, 30.5]])).toBe(false); });
});
describe('denge ve gece minimumu', () => {
  const gun = new Date(2026, 11, 20).getTime();
  it('gece 02–04 en düşük çıkış', () => {
    const s = seri(gun, 60, h => (h >= 2 && h <= 4 ? 2 + h : 10), 24);
    expect(geceMinimum(s, gun)).toBe(4);
  });
  it('gece minimumu artışı', () => { expect(geceMinArtisi([2, 2, 2.1, 1.9, 2, 2, 2, 3, 3.1, 3.2])).toBe(true); expect(geceMinArtisi([2, 2, 2, 2, 2, 2, 2.1, 2, 2])).toBe(false); });
  it('günlük denge toplayıcıdan', () => {
    const d = gunlukDenge({ hacim_kuyu: [[gun + 1, 100], [gun + 2, 200]], hacim_depo_giris: [[gun + 1, 50], [gun + 2, 140]], debi_depo_cikis: seri(gun, 60, () => 3, 25), seviye_depo: seri(gun, 15, () => 2, 96) }, gun, 15);
    expect(d.kuyuM3).toBe(100); expect(d.girisM3).toBe(90); expect(d.farkYuzde).toBe(10); expect(d.cikisM3).toBeCloseTo(72, 6); expect(d.tamlik).toBe(1);
  });
});
describe('sensör ve RF', () => {
  it('NE 43', () => { expect(ne43(3.5)).toBe('alt_ariza'); expect(ne43(12)).toBe('normal'); expect(ne43(21.5)).toBe('ust_ariza'); });
  it('aralık dışı', () => { expect(aralikDisi(5.3, 0, 5)).toBe(true); expect(aralikDisi(5.05, 0, 5)).toBe(false); expect(aralikDisi(9, null, null)).toBe(false); });
  it('RF tutarlılığı', () => { expect(rfTutarlilik(0, 99, 1)).toBe('dolu_ama_rf_yok'); expect(rfTutarlilik(1, 40, 0)).toBe('rf_dolu_ama_depo_dolu_degil'); expect(rfTutarlilik(1, 99, 0)).toBe('uyumlu'); });
  it('kanal eşleme', () => { expect(kanalEsle('FT101', { FT101: 'debi_kuyu' })).toBe('debi_kuyu'); expect(kanalEsle('seviye_depo')).toBe('seviye_depo'); expect(kanalEsle('xyz')).toBeNull(); });
});
