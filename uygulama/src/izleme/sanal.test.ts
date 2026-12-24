import { describe, expect, it } from 'vitest';
import { OLAY_YOK, SANAL_VARSAYILAN, sanalAdim, sanalBaslat, sanalVana } from './sanal';
import { dolulukYuzde } from './hesap';
import { sanalGeometri } from './sanal';

const A = SANAL_VARSAYILAN, T0 = new Date(2026, 11, 24, 12).getTime();
const kos = (d: ReturnType<typeof sanalBaslat>, n: number, o = OLAY_YOK) => { for (let i = 0; i < n; i++) sanalAdim(d, A, o); };
describe('sanal tesis benzetimi', () => {
  it('ısınmadan sonra 3 günlük veri var, depo sınırlar içinde', () => {
    const d = sanalBaslat(A, T0);
    expect(d.seriler.seviye_depo.length).toBeGreaterThan(800);
    const dol = dolulukYuzde(sanalGeometri(A), d.h); expect(dol).toBeGreaterThanOrEqual(0); expect(dol).toBeLessThanOrEqual(100);
  });
  it('su kaybolmaz: kuyudan basılan depoya girer (kaçak yokken)', () => {
    const d = sanalBaslat(A, T0); expect(d.hk).toBeCloseTo(d.hg, 3);
  });
  it('depo kuyudan yüksekte: pompa durunca depoya su akmaz, kalkınca hemen akar (çek valf, hat dolu kalır)', () => {
    const d = sanalBaslat(A, T0);
    const giris = new Map(d.seriler.debi_depo_giris);
    const p = d.seriler.pompa_calisiyor;
    expect(p.some(n => n[1] === 1)).toBe(true); expect(p.some(n => n[1] === 0)).toBe(true);
    expect(p.filter(n => n[1] === 0 && giris.get(n[0])! > 0)).toEqual([]);
    expect(p.filter(n => n[1] === 1 && !(giris.get(n[0])! > 0))).toEqual([]);
  });
  it('terfi kaçağında fark kayıp olarak sayılır', () => {
    const d = sanalBaslat(A, T0); const k0 = d.hk - d.hg; kos(d, 288, { ...OLAY_YOK, terfiKacakYuzde: 20 });
    expect(d.kayipM3).toBeGreaterThan(0); expect(d.hk - d.hg - k0).toBeCloseTo(d.kayipM3, 3);
  });
  it('RF arızasında depo taşmaz uzun süre: depo PLC yedeği pompayı durdurur', () => {
    const d = sanalBaslat(A, T0); kos(d, 900, { ...OLAY_YOK, rfAriza: true, tuketimCarpani: 0.3 });
    expect(d.gunluk.some(g => g.metin.includes('depo PLC'))).toBe(true);
  });
  it('çıkış vanası kapalıyken köye su gitmez', () => {
    const d = sanalBaslat(A, T0); sanalVana(d, 'cikis', 'kapali'); kos(d, 13);
    expect(d.seriler.debi_depo_cikis.slice(-12).every(n => n[1] === 0)).toBe(true);
  });
  it('enerji kesilince pompa durur ve kalkmaz', () => {
    const d = sanalBaslat(A, T0); kos(d, 100, { ...OLAY_YOK, enerjiKesik: true });
    expect(d.seriler.pompa_calisiyor.slice(-99).every(n => n[1] === 0)).toBe(true);
  });
  it('haberleşme kesilince tesis çalışır ama veri yazılmaz', () => {
    const d = sanalBaslat(A, T0); const n0 = d.seriler.seviye_depo.length; const t0 = d.t; kos(d, 10, { ...OLAY_YOK, haberlesmeYok: true });
    expect(d.seriler.seviye_depo.length).toBe(n0); expect(d.t).toBeGreaterThan(t0);
  });
  it('tahliye süre dolunca kendiliğinden kapanır', () => {
    const d = sanalBaslat(A, T0); sanalVana(d, 'tahliye', 'acik'); kos(d, 20);
    expect(d.vana.tahliye.konum).toBe('kapali');
  });
});
