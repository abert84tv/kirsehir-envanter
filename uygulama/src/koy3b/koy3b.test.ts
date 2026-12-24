import { describe, expect, it } from 'vitest';
import type { Tesis } from '@/lib/tipler';
import { baglantilar, baglantiYaz, koyAgi, koyOzetleri, VARSAYIM } from './ag';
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
