import { describe, expect, it } from 'vitest';
import { ADIM_DK, OLAY_YOK, VARSAYILAN, adim, baslat, gecmisUret, pompaKw, type Olaylar } from './model';

const a = VARSAYILAN, T = new Date(2026, 6, 15, 8, 0).getTime();
const calistir = (d = baslat(a, T), o: Partial<Olaylar> = {}, saat = 1) => {
  const top = { basilan: 0, giren: 0, koy: 0, eksik: 0, kayip: 0, tasma: 0 };
  for (let i = 0; i < (saat * 60) / ADIM_DK; i++) {
    const x = adim(d, a, { ...OLAY_YOK, ...o }), s = ADIM_DK / 60;
    top.basilan += x.qPompa * s; top.giren += x.qD2 * s; top.koy += (x.koy1 + x.koy3) * s; top.eksik += x.eksik * s; top.kayip += x.kayip * s; top.tasma += x.tasma;
  }
  return { d, ...top };
};

describe('Karahıdır benzetimi', () => {
  it('pompa gücü metrajdaki pompayla tutarlı: 3,9 L/s ve 176 m, 11 kW motorun altında', () => {
    expect(pompaKw(a)).toBeGreaterThan(9);
    expect(pompaKw(a)).toBeLessThanOrEqual(11);
  });
  it('DEP-0002 azalınca pompa kalkar ve dakikada 3,9 L/s basar', () => {
    const d = baslat(a, T); d.d2 = a.depoM3 * 0.3; d.top = a.toplamaM3 * 0.9;
    const x = adim(d, a, OLAY_YOK);
    expect(d.pompa).toBe(true);
    expect(x.qPompa).toBeCloseTo(3.9 * 3.6, 1);
  });
  it('DEP-0002 dolunca pompa durur; durunca depoya su girmez (çek valf)', () => {
    const d = baslat(a, T); d.pompa = true; d.d2 = a.depoM3 * 0.99;
    const x = adim(d, a, OLAY_YOK);
    expect(d.pompa).toBe(false);
    expect(x.qD2).toBe(0);
  });
  it('biriktirme deposu boşalmaya yakınken pompa korunur ve dolmadan kalkmaz', () => {
    const d = baslat(a, T); d.pompa = true; d.d2 = a.depoM3 * 0.3; d.top = a.toplamaM3 * 0.1;
    adim(d, a, { ...OLAY_YOK, kaynakAz: true });
    expect(d.pompa).toBe(false);
  });
  it('elektrik kesilince pompa durur, köy depolardaki suyu kullanmayı sürdürür', () => {
    const d = baslat(a, T); d.pompa = true; d.d2 = a.depoM3 * 0.6;
    const r = calistir(d, { enerjiKesik: true }, 2);
    expect(r.basilan).toBe(0);
    expect(r.koy).toBeGreaterThan(1);
  });
  it('uzun kesintide depolar boşalır ve verilemeyen su eksik olarak sayılır', () => {
    const r = calistir(baslat(a, T), { enerjiKesik: true }, 72);
    expect(r.d.d1).toBeLessThan(a.depoM3 * 0.1);
    expect(r.eksik).toBeGreaterThan(10);
  });
  it('terfi hattı patlayınca basılan suyun çoğu kaybolur', () => {
    const d = baslat(a, T); d.d2 = a.depoM3 * 0.3;
    const r = calistir(d, { terfiPatlak: true }, 1);
    expect(r.kayip).toBeGreaterThan(r.giren);
  });
  it('su korunumu: kaynaktan giren = depolarda biriken + köye giden + kayıp + taşma', () => {
    const d = baslat(a, T), once = d.top + d.d2 + d.d1 + d.d3;
    let kaynak = 0, koy = 0, kayip = 0, tasma = 0;
    for (let i = 0; i < 24 * 12; i++) { const x = adim(d, a, OLAY_YOK); kaynak += x.qKaynak / 12; koy += (x.koy1 + x.koy3) / 12; kayip += x.kayip / 12; tasma += x.tasma; }
    expect(d.top + d.d2 + d.d1 + d.d3 - once).toBeCloseTo(kaynak - koy - kayip - tasma, 3);
  });
});

describe('Karahıdır geçmişi', () => {
  const bas = new Date(2026, 0, 1).getTime(), son = new Date(2026, 2, 1).getTime();
  const g = gecmisUret(a, bas, son);
  it('her saat için bir kayıt üretir ve aynı aralık hep aynı sonucu verir', () => {
    expect(g.saatler).toHaveLength((son - bas) / 3_600_000);
    expect(gecmisUret(a, bas, son).saatler.at(-1)).toEqual(g.saatler.at(-1));
  });
  it('seviyeler yüzde 0–100 arasında, pompa bir saatte en çok 60 dakika çalışır', () => {
    for (const s of g.saatler) {
      for (const v of [s.top, s.d1, s.d2, s.d3]) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100.001); }
      expect(s.pompaDk).toBeLessThanOrEqual(60);
    }
  });
  it('örnek olaylar aralığın içindedir ve açıklamalıdır', () => {
    expect(g.olaylar.length).toBeGreaterThan(0);
    for (const o of g.olaylar) { expect(o.t).toBeGreaterThanOrEqual(bas); expect(o.t).toBeLessThan(son); expect(o.metin).toBeTruthy(); }
  });
  it('DEP-0002 giriş vanası kapalıysa pompa kalkmaz', () => {
    const d = baslat(a, T); d.d2 = a.depoM3 * 0.3; d.top = a.toplamaM3 * 0.9;
    const x = adim(d, a, { ...OLAY_YOK, vana: { d2Giris: false } });
    expect(d.pompa).toBe(false); expect(x.qPompa).toBe(0);
  });
  it('köy çıkış vanası kapalıysa o depodan köye su gitmez, eksik kalır', () => {
    const r = calistir(undefined, { vana: { d1Cikis: false } }, 2);
    expect(r.koy).toBeGreaterThan(0); expect(r.eksik).toBeGreaterThan(0);
    const d = baslat(a, T); const x = adim(d, a, { ...OLAY_YOK, vana: { d1Cikis: false } }); expect(x.koy1).toBe(0);
  });
  it('giriş vanası kapalı depoya DEP-0002’den su girmez', () => {
    const d = baslat(a, T); d.d1 = a.depoM3 * 0.2; const x = adim(d, a, { ...OLAY_YOK, vana: { d1Giris: false } }); expect(x.q21).toBe(0);
  });
  it('dip tahliye açılınca depo boşalır ve dibinde durur', () => {
    const d = baslat(a, T); const once = d.d3;
    const x = adim(d, a, { ...OLAY_YOK, vana: { d3Tahliye: true } }); expect(x.tahliye).toBeGreaterThan(0); expect(d.d3).toBeLessThan(once);
    for (let i = 0; i < 200; i++) adim(d, a, { ...OLAY_YOK, vana: { d3Tahliye: true, d3Giris: false } });
    expect(d.d3).toBeGreaterThanOrEqual(0); expect(d.d3).toBeLessThan(0.01);
  });
  it('pompa çıkış vanası kapalıysa pompa kalkmaz', () => {
    const d = baslat(a, T); d.d2 = a.depoM3 * 0.3; d.top = a.toplamaM3 * 0.9;
    const x = adim(d, a, { ...OLAY_YOK, vana: { pompaCikis: false } });
    expect(d.pompa).toBe(false); expect(x.qPompa).toBe(0);
  });
  it('DEP-0002 çıkış vanası kapalıysa ilgili depoya su gitmez, öbürüne gider', () => {
    const d = baslat(a, T); d.d1 = a.depoM3 * 0.2; d.d3 = a.depoM3 * 0.2;
    const x = adim(d, a, { ...OLAY_YOK, vana: { d2Cikis1: false } }); expect(x.q21).toBe(0); expect(x.q23).toBeGreaterThan(0);
  });
});
