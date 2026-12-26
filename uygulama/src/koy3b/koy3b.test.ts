import { describe, expect, it } from 'vitest';
import type { Tesis } from '@/lib/tipler';
import { baglantilar, baglantiYaz, grupAgi, grupKodlari, koyAgi, koyOzetleri, maketSecim, VARSAYIM } from './ag';
import { adim, baslat, OLAY_YOK, yuzde } from './model';

const t = (kod: string, tur: Tesis['tur'], lat: number, lon: number, d: Record<string, unknown> = {}, koy = 'Deneme'): Tesis =>
  ({ id: kod, dbId: 1, surum: 1, tur, kod, durum: 'aktif', ilce: 'Merkez', koy, lat, lon, konumYaklasik: false, kaynak: '', yil: '', barkod: '', foto: 0, d, yazilabilir: true });

describe('köy su ağı', () => {
  it('bağlantı yokken benzetim kurulmaz ve ne eksik olduğunu söyler', () => {
    const ag = koyAgi([t('K1', 'kuyu', 39.1, 34.1), t('D1', 'depo', 39.11, 34.1)], [], 'Merkez', 'Deneme');
    expect(ag.hazir).toBe(false);
    expect(ag.eksikler.join(' ')).toMatch(/bağlanmamış/);
  });
  it('kuyu depoya bağlanınca kurulur; boş ölçüler varsayım olarak yazılır', () => {
    const l = [t('K1', 'kuyu', 39.1, 34.1, { baglanti: [{ hedef: 'D1', tur: 'terfi' }] }), t('D1', 'depo', 39.11, 34.1)];
    const ag = koyAgi(l, [], 'Merkez', 'Deneme');
    expect(ag.hazir).toBe(true);
    expect(ag.kenarlar).toHaveLength(1);
    expect(ag.kenarlar[0].cizili).toBe(false);
    expect(ag.kenarlar[0].uzunlukM).toBeGreaterThan(1000);
    expect(ag.dugumler.find(d => d.kod === 'D1')!.hacimM3).toBe(VARSAYIM.depoM3);
    expect(ag.varsayimlar.join(' ')).toMatch(/K1: debi/);
    expect(ag.varsayimlar.join(' ')).toMatch(/kuş uçuşu/);
    expect(ag.koyeVeren).toEqual(['D1']);
  });
  it('göz sayısı × göz hacmi depo hacmidir; çizili hat güzergâh olarak alınır', () => {
    const l = [t('M1', 'memba', 39.2, 34.2, { baglanti: [{ hedef: 'D1', tur: 'cazibe' }] }), t('D1', 'depo', 39.21, 34.2, { gozSayisi: 2, gozHacim: 25, yapiTip: 'gomulu' })];
    const hat = { id: 1, tesisDbId: 1, tur: 'isale', noktalar: [[39.2, 34.2], [39.205, 34.205], [39.21, 34.2]] as [number, number][], aciklama: '', grup: null };
    const ag = koyAgi(l, [hat], 'Merkez', 'Deneme');
    const d = ag.dugumler.find(x => x.kod === 'D1')!;
    expect(d.hacimM3).toBe(50); expect(d.depoTip).toBe('gomulu');
    expect(ag.kenarlar[0].cizili).toBe(true); expect(ag.kenarlar[0].yol).toHaveLength(3);
  });
  it('başka köydeki depoya giden bağlantı da ağa katılır; depodan depoya isale köye vereni belirler', () => {
    const l = [t('K1', 'kuyu', 39.1, 34.1, { baglanti: [{ hedef: 'D1', tur: 'terfi' }] }), t('D1', 'depo', 39.11, 34.1, { baglanti: [{ hedef: 'D2', tur: 'isale' }] }), t('D2', 'depo', 39.12, 34.1, {}, 'Komşu')];
    const ag = koyAgi(l, [], 'Merkez', 'Deneme');
    expect(ag.dugumler.map(d => d.kod)).toContain('D2');
    expect(ag.koyeVeren).toEqual(['D2']);
  });
  it('köy listesi hazır köyleri öne alır; bozuk bağlantı satırları atlanır', () => {
    const l = [t('K1', 'kuyu', 39.1, 34.1, { baglanti: [{ hedef: 'D1', tur: 'terfi' }, { hedef: 5 }, 'x'] }), t('D1', 'depo', 39.11, 34.1), t('K9', 'kuyu', 39.5, 34.5, {}, 'Aaa')];
    expect(baglantilar(l[0])).toHaveLength(1);
    const o = koyOzetleri(l);
    expect(o[0]).toMatchObject({ koy: 'Deneme', hazir: true, baglanti: 1 });
    expect(baglantiYaz(l[2], [{ hedef: 'D1', tur: 'terfi' }]).d.baglanti).toHaveLength(1);
  });
});

describe('köy su benzetimi', () => {
  const l = [t('K1', 'kuyu', 39.1, 34.1, { debi: 4, baglanti: [{ hedef: 'D1', tur: 'terfi' }] }), t('D1', 'depo', 39.11, 34.1, { hacim: 50, nufus: 200, baglanti: [{ hedef: 'D2', tur: 'isale' }] }), t('D2', 'depo', 39.12, 34.1, { hacim: 50 }), t('M1', 'memba', 39.13, 34.1, { debi: 1, baglanti: [{ hedef: 'D2', tur: 'cazibe' }] })];
  const ag = koyAgi(l, [], 'Merkez', 'Deneme');
  const kos = (saat: number, o = OLAY_YOK) => { const d = baslat(ag, Date.UTC(2026, 5, 1)); for (let i = 0; i < saat * 12; i++) adim(ag, d, o); return d; };
  it('pompa depo %55 altında kalkar, %97 de durur; depo taşmaz', () => {
    const d = baslat(ag, Date.UTC(2026, 5, 1)); d.hacim.D1 = 20;
    adim(ag, d, OLAY_YOK); expect(d.pompa.K1).toBe(true);
    let enCok = 0; for (let i = 0; i < 24 * 12; i++) { adim(ag, d, OLAY_YOK); enCok = Math.max(enCok, d.hacim.D1); }
    expect(enCok).toBeLessThanOrEqual(50);
  });
  it('elektrik kesilince pompa çalışmaz; kaynak da azalınca köy kuyunun deposundan yer ve depo boşalır', () => {
    const d = kos(24 * 6, { ...OLAY_YOK, enerjiKesik: true, kaynakAz: true });
    expect(d.pompa.K1).toBe(false);
    expect(yuzde(d.hacim.D1, 50)).toBeLessThan(10);
  });
  it('dip tahliyesi açık depo dibine kadar boşalır; kapalı giriş vanası pompayı durdurur', () => {
    const d = kos(6, { ...OLAY_YOK, vana: { 'D2:tahliye': true, 'D1:giris': false } });
    expect(d.hacim.D2).toBeLessThan(1); expect(d.pompa.K1).toBe(false);
  });
  it('olağan günde köy susuz kalmaz', () => {
    const d = baslat(ag, Date.UTC(2026, 5, 1)); let eksik = 0;
    for (let i = 0; i < 72 * 12; i++) eksik += adim(ag, d, OLAY_YOK).eksik;
    expect(eksik).toBeLessThan(1);
  });
});

describe('3B harita: bağlı grup ve parçalar', () => {
  const l = [
    t('K1', 'kuyu', 39.1, 34.1, { baglanti: [{ hedef: 'D1', tur: 'terfi' }] }), t('D1', 'depo', 39.11, 34.1, { baglanti: [{ hedef: 'D2', tur: 'isale' }] }),
    t('D2', 'depo', 39.12, 34.1, {}, 'Komşu'), t('K9', 'kuyu', 39.5, 34.5), t('D9', 'depo', 39.51, 34.5, { yapiTip: 'gomulu' })
  ];
  it('bir tesise dokununca yalnız bağlı grubu kurulur; bağlantısız tesisin grubu yok', () => {
    expect([...grupKodlari(l, 'D2')!].sort()).toEqual(['D1', 'D2', 'K1']);
    expect(grupKodlari(l, 'K9')).toBeNull();
    const ag = grupAgi(l, [], 'K1')!;
    expect(ag.dugumler.map(d => d.kod).sort()).toEqual(['D1', 'D2', 'K1']);
    expect(ag.koy).toBe('Komşu');
  });
  it('parça seçenekleri yapı tipinden gelir, kayıttaki seçim önce gelir', () => {
    expect(maketSecim(l[4], 'gomulu').oda).toBe('manevra');
    expect(maketSecim(l[1], 'prefabrik').oda).toBe('vana');
    const m = maketSecim(t('K2', 'kuyu', 39, 34, { maket: { kabin: false, ges: true, kaynakGoz: 9 } }));
    expect(m.kabin).toBe(false); expect(m.ges).toBe(true); expect(m.cit).toBe(true); expect(m.kaynakGoz).toBe(5);
  });
  it('pompayı elle çalıştır depo dolu olsa da basar; durdur şamandırayı dinlemez', () => {
    const ag = grupAgi(l, [], 'K1')!;
    const d = baslat(ag, Date.UTC(2026, 5, 1)); d.hacim.D1 = 49;
    adim(ag, d, { ...OLAY_YOK, pompaElle: { K1: 'calistir' } }); expect(d.pompa.K1).toBe(true);
    d.hacim.D1 = 5; adim(ag, d, { ...OLAY_YOK, pompaElle: { K1: 'durdur' } }); expect(d.pompa.K1).toBe(false);
    adim(ag, d, { ...OLAY_YOK, enerjiKesik: true, pompaElle: { K1: 'calistir' } }); expect(d.pompa.K1).toBe(false);
  });
});

describe('3B: köy şebekesi', () => {
  it('içme suyu şebekesi köye veren depoya bağlanır, kollektör bağlanmaz', () => {
    const l = [t('K1', 'kuyu', 39.1, 34.1, { baglanti: [{ hedef: 'D1', tur: 'terfi' }] }), { ...t('D1', 'depo', 39.11, 34.1), dbId: 7 }];
    const h = (id: number, grup: string, n: [number, number][]) => ({ id, tesisDbId: 7, tur: 'sebeke', noktalar: n, aciklama: '', grup });
    const ag = grupAgi(l, [h(1, 'Şebeke', [[39.108, 34.1], [39.105, 34.102]]), h(2, 'Kollektör', [[39.107, 34.099], [39.104, 34.098]])], 'K1')!;
    expect(ag.sebekeler).toHaveLength(2);
    expect(ag.sebekeler.find(x => x.grup === 'Kollektör')!.depo).toBeNull();
    expect(ag.sebekeler.find(x => x.grup === 'Şebeke')!.depo).toBe('D1');
    expect(ag.sebekeBag).toHaveLength(1); expect(ag.sebekeBag[0].yol[1]).toEqual([39.108, 34.1]);
    expect(ag.sebekeBag[0].mesafeM).toBeGreaterThan(150);
  });
  it('hat üstündeki baca ve vanalar kayıtlı yerinde gelir; hatta uzak olanlar gelmez', () => {
    const l = [t('K1', 'kuyu', 39.1, 34.1, { baglanti: [{ hedef: 'D1', tur: 'terfi' }] }), { ...t('D1', 'depo', 39.11, 34.1), dbId: 7 },
      t('B1', 'baca', 39.1055, 34.0985), t('V1', 'vana', 39.1065, 34.1010), t('B9', 'baca', 39.120, 34.120), t('B8', 'baca', 39.1055, 34.0985, {}, 'Başka köy')];
    const h = (id: number, grup: string, n: [number, number][]) => ({ id, tesisDbId: 7, tur: 'sebeke', noktalar: n, aciklama: '', grup });
    const ag = grupAgi(l, [h(1, 'Şebeke', [[39.108, 34.1], [39.105, 34.102]]), h(2, 'Kollektör', [[39.107, 34.099], [39.104, 34.098]])], 'K1')!;
    expect(ag.bacalar.map(b => b.kod).sort()).toEqual(['B1', 'V1']);
    expect(ag.bacalar.find(b => b.kod === 'B1')!.atiksu).toBe(true);
    expect(ag.bacalar.find(b => b.kod === 'V1')!.tur).toBe('vana');
  });
});
