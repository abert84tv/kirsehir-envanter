// Sürüm 233 düzeltmeleri: depodan depoya pompa, çok depolu kuyu, karşılıklı bağlantı, 3B'den hacim kaydı,
// modül anahtarları, telemetri raporları ve saklanamayan internetsiz fotoğraf.
import { describe, expect, it, vi } from 'vitest';

let depoDolu = false;
const depo = new Map<string, unknown>();
vi.mock('idb-keyval', () => ({ get: async (k: string) => depo.get(k), set: async (k: string, v: unknown) => { if (depoDolu) throw new Error('QuotaExceededError'); depo.set(k, v); } }));

import { donguOlur, koyAgi, taslakUygula } from '@/koy3b/ag';
import { adim, baslat, OLAY_YOK, type Olaylar } from '@/koy3b/model';
import { fotoKuyrugaEkle } from '@/data/fotoKuyruk';
import { modulDegistir, modulEtkin } from '@/ortak/ayarlar';
import { RAPORLAR, bosSecim, type RaporVeri } from '@/ortak/raporlar';
import { sonGunler } from '@/lib/rapor';
import { olcumCoz } from '@/lib/sunucu';
import type { Tesis } from '@/lib/tipler';

const t = (kod: string, tur: Tesis['tur'], lat: number, d: Record<string, unknown> = {}): Tesis =>
  ({ id: kod, dbId: 1, surum: 1, tur, kod, durum: 'aktif', ilce: 'Merkez', koy: 'Deneme', lat, lon: 34.1, konumYaklasik: false, kaynak: '', yil: '', barkod: '', foto: 0, d, yazilabilir: true });
const agKur = (l: Tesis[]) => koyAgi(l, [], 'Merkez', 'Deneme');
/** `saat` boyunca koşar; bağlantı başına akan toplam m³ ve harcanan kWh */
function kosu(l: Tesis[], o: Olaylar = OLAY_YOK, saat = 48) {
  const ag = agKur(l), d = baslat(ag, 0);
  const m3: Record<string, number> = {}; let kwh = 0;
  for (let i = 0; i < saat * 12; i++) { const a = adim(ag, d, o); kwh += a.kw / 12; for (const [k, q] of Object.entries(a.kenar)) m3[k] = (m3[k] || 0) + q / 12; }
  return { m3, kwh, d, ag };
}

// Karahıdır düzeni: kaynak cazibeyle biriktirme deposuna, oradan pompayla üst depoya
const terfili = () => [
  t('MEM', 'memba', 39.1, { debi: 3, baglanti: [{ hedef: 'BIR', tur: 'cazibe' }] }),
  t('BIR', 'depo', 39.101, { hacim: 50, baglanti: [{ hedef: 'UST', tur: 'terfi' }] }),
  t('UST', 'depo', 39.102, { hacim: 50, nufus: 300 })
];

describe('depodan depoya pompa (terfi)', () => {
  it('pompayla basılır: enerji harcanır ve pompa debisi varsayım olarak yazılır', () => {
    const r = kosu(terfili());
    expect(r.m3['BIR>UST']).toBeGreaterThan(20);
    expect(r.kwh).toBeGreaterThan(1);
    expect(r.ag.varsayimlar.join(' ')).toMatch(/BIR: pompa debisi/);
  });
  it('elektrik kesilince su üst depoya çıkmaz', () => {
    const r = kosu(terfili(), { ...OLAY_YOK, enerjiKesik: true });
    expect(r.m3['BIR>UST'] ?? 0).toBe(0);
    expect(r.kwh).toBe(0);
  });
  it('cazibe (isale) bağlantısı elektrik kesilse de akar', () => {
    const l = terfili(); l[1] = t('BIR', 'depo', 39.101, { hacim: 50, baglanti: [{ hedef: 'UST', tur: 'isale' }] });
    expect(kosu(l, { ...OLAY_YOK, enerjiKesik: true }).m3['BIR>UST']).toBeGreaterThan(20);
  });
});

describe('iki depoya basan kuyu', () => {
  const l = () => [
    t('KUY', 'kuyu', 39.1, { debi: 3, baglanti: [{ hedef: 'D1', tur: 'terfi' }, { hedef: 'D2', tur: 'terfi' }] }),
    t('D1', 'depo', 39.101, { hacim: 50 }), t('D2', 'depo', 39.102, { hacim: 50 })
  ];
  it('kapalı giriş vanasındaki depoya su gitmez, öteki beslenmeyi sürdürür', () => {
    for (const [kapali, acik] of [['D2', 'D1'], ['D1', 'D2']]) {
      const r = kosu(l(), { ...OLAY_YOK, vana: { [`${kapali}:giris`]: false } });
      expect(r.m3[`KUY>${kapali}`] ?? 0).toBe(0);
      expect(r.m3[`KUY>${acik}`]).toBeGreaterThan(20);
    }
  });
});

describe('karşılıklı depo bağlantısı', () => {
  const l = [
    t('KUY', 'kuyu', 39.1, { baglanti: [{ hedef: 'D1', tur: 'terfi' }] }),
    t('D1', 'depo', 39.101, { baglanti: [{ hedef: 'D2', tur: 'isale' }] }),
    t('D2', 'depo', 39.102, { baglanti: [{ hedef: 'D1', tur: 'isale' }] })
  ];
  it('döngü oluşturacak bağlantı tanınır', () => {
    const temiz = [l[0], l[1], t('D2', 'depo', 39.102)];
    expect(donguOlur(temiz, 'D2', 'D1')).toBe(true);
    expect(donguOlur(temiz, 'D1', 'D2')).toBe(false);
    expect(donguOlur(temiz, 'KUY', 'D1')).toBe(false);
  });
  it('kayıtlarda döngü varsa nedeni eksiklerde yazılır', () => {
    expect(agKur(l).eksikler.join(' ')).toMatch(/birbirine su veriyor/);
  });
});

describe('3B görünümünden kayıt depo hacmini bozmaz', () => {
  it('göz sayısı değişince kayıtlı hacim aynı kalır', () => {
    const y = taslakUygula(t('D1', 'depo', 39.1, { hacim: 100 }), { kod: 'D1', gozSayisi: 2, maket: {} });
    expect(y.d.hacim).toBe(100); expect(y.d.gozSayisi).toBe(2); expect(y.d.gozHacim).toBe(50);
  });
  it('hacmi girilmemiş depoda göz sayısı hacim uydurmaz', () => {
    const y = taslakUygula(t('D1', 'depo', 39.1), { kod: 'D1', gozSayisi: 3, maket: {} });
    expect(y.d.hacim).toBeUndefined(); expect(y.d.gozSayisi).toBe(3);
  });
  it('yalnız "bir göz" hacmi seçilirse toplam hacim değişir', () => {
    const y = taslakUygula(t('D1', 'depo', 39.1, { hacim: 100, gozSayisi: 2 }), { kod: 'D1', gozHacim: 75, maket: {} });
    expect(y.d.hacim).toBe(150); expect(y.d.gozHacim).toBe(75);
  });
});

describe('modül anahtarları', () => {
  it('3B modülleri ayar yokken açık, telemetri ve alt modülleri kapalıdır', () => {
    expect(modulEtkin({}, 'koy3b')).toBe(true);
    expect(modulEtkin({}, 'karahidir')).toBe(true);
    for (const id of ['telemetri', 'izleme', 'suKalite', 'teleRapor']) expect(modulEtkin({}, id)).toBe(false);
  });
  it('alt modül açılınca telemetri de açılır; telemetri kapanınca hepsi kapanır', () => {
    const acik = modulDegistir({}, 'izleme', true);
    expect(modulEtkin(acik, 'izleme')).toBe(true);
    expect(modulEtkin(acik, 'teleRapor')).toBe(true);
    expect(modulEtkin({ ...acik, telemetri: false }, 'izleme')).toBe(false);
    expect(modulEtkin({ telemetri: true, suKalite: false }, 'suKalite')).toBe(false);
  });
});

describe('telemetri raporları', () => {
  const simdi = Date.now(), saatOnce = (n: number) => new Date(simdi - n * 3_600_000).toISOString();
  const veri = {
    tesisler: [], arizalar: [], kurum: null, hatlar: [], isEmirleri: [], cop: [],
    telemetri: {
      cihaz: [{ id: 1, kod: 'TLM-1', ad: 'Depo seviye', tesisDbId: 1, tesisKod: 'KS-DEP-0001', ilce: 'Merkez', koy: 'Deneme', tur: 'depo', aktif: true, sonGorulme: saatOnce(1), degerler: { seviye: 60 }, acikAlarm: 1 }],
      alarm: [{ id: 1, cihazAd: 'Depo seviye', tesisKod: 'KS-DEP-0001', kanal: 'seviye', deger: 12, esik: 20, op: '<', onem: 'kritik', mesaj: 'Depo seviyesi düşük', acildi: saatOnce(5), kapandi: saatOnce(2) }],
      gecmis: { '1:seviye': [[simdi - 3 * 3_600_000, 40], [simdi - 2 * 3_600_000, 50], [simdi - 3_600_000, 90], [simdi - 90 * 86_400_000, 5]] }
    }
  } as unknown as RaporVeri;
  const kur = (id: string) => RAPORLAR.find(r => r.id === id)!.kur(veri, bosSecim(sonGunler(7)));
  it('cihaz durumu her kanalın son değerini gösterir', () => {
    const s = kur('tele-durum').tablolar[0].satirlar;
    expect(s).toHaveLength(1); expect(s[0]).toContain('KS-DEP-0001'); expect(s[0]).toContain(60);
  });
  it('ölçüm özeti yalnız seçilen dönemin en düşük, ortalama ve en yüksek değerini verir', () => {
    const s = kur('tele-olcum').tablolar[0].satirlar[0];
    expect(s.slice(-4)).toEqual([40, 60, 90, 3]);
  });
  it('alarm raporu süreyi saat olarak hesaplar', () => {
    const r = kur('tele-alarm');
    expect(r.tablolar[0].satirlar[0]).toContain(3);
  });
});

describe('sunucudan gelen cihaz ölçümleri', () => {
  it('liste biçimindeki son değerler kanal → değer tablosuna çevrilir', () => {
    expect(olcumCoz([{ kanal: 'klor', deger: 0.4, birim: 'mg/L', zaman: 'x' }, { kanal: 'seviye', deger: 61 }])).toEqual({ klor: 0.4, seviye: 61 });
    expect(olcumCoz([])).toEqual({});
    expect(olcumCoz(null)).toEqual({});
  });
});

describe('internetsiz fotoğraf', () => {
  it('cihaz deposuna yazılamazsa çağırana bildirilir', async () => {
    depoDolu = true;
    const f = await fotoKuyrugaEkle(new Blob(['x']), { dbId: 1, kod: 'KS-DEP-0001' }, '');
    expect(f.kalici).toBe(false);
    depoDolu = false;
    expect((await fotoKuyrugaEkle(new Blob(['y']), { dbId: 1, kod: 'KS-DEP-0001' }, '')).kalici).toBe(true);
  });
});
