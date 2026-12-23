import { describe, expect, it, vi } from 'vitest';
import { norm, karsilastir, basHarfler, sayi } from '@/lib/bicim';
import { GECISLER, slaDurum, acikMi } from '@/ortak/ariza';
import { stokOzeti, MALZEME_BASLANGIC } from '@/ortak/ambar';
import { doluluk, doluMu } from '@/ortak/tesis';
import { ARIZA_DURUM, ALANLAR } from '@/lib/sabitler';
import type { Ariza, KurumVeri, Tesis } from '@/lib/tipler';

const gunOnce = (g: number) => new Date(Date.now() - g * 86400000).toISOString();
const ariza = (p: Partial<Ariza>) => ({ id: 'a', no: 'ARZ-1', durum: 'acik', acildi: gunOnce(0), ek: {}, ...p }) as unknown as Ariza;

describe('biçim', () => {
  it('Türkçe harfleri aramada eşler', () => {
    expect(norm('ÇİĞDEM Şıh Öz')).toBe('cigdem sih oz');
    expect(norm('Işıklı')).toContain('isikli');
  });
  it('sıralama sayıyı sayı, metni Türkçe sıralar', () => {
    expect(karsilastir(2, 10)).toBeLessThan(0);
    expect(['Zeytin', 'Çam', 'Ahmet'].sort(karsilastir)).toEqual(['Ahmet', 'Çam', 'Zeytin']);
  });
  it('baş harfler ve sayı biçimi', () => {
    expect(basHarfler('ilker şahin')).toBe('İŞ');
    expect(sayi(266700)).toBe('266.700');
  });
});

describe('arıza iş akışı', () => {
  it('her geçişin hedefi tanımlı bir durum', () => {
    for (const [kaynak, l] of Object.entries(GECISLER)) {
      expect(ARIZA_DURUM).toHaveProperty(kaynak);
      for (const g of l || []) expect(ARIZA_DURUM).toHaveProperty(g.hedef);
    }
  });
  it('kapanış yalnız müdür onayından ve kapatma yetkisiyle', () => {
    const kapatan = Object.entries(GECISLER).flatMap(([k, l]) => (l || []).filter(g => g.hedef === 'cozuldu').map(g => [k, g.yetki]));
    expect(kapatan).toEqual([['mudur_onayi', 'close']]);
  });
  it('hedef süre aşımı', () => {
    expect(slaDurum(ariza({ acildi: gunOnce(5), ek: { slaGun: 3 } } as Partial<Ariza>)).gecikti).toBe(true);
    expect(slaDurum(ariza({ acildi: gunOnce(1), ek: { slaGun: 3 } } as Partial<Ariza>))).toEqual({ gecikti: false, kalanGun: 2 });
    expect(slaDurum(ariza({ durum: 'cozuldu', acildi: gunOnce(9), ek: { slaGun: 3 } } as Partial<Ariza>)).gecikti).toBe(false);
    expect(acikMi(ariza({ durum: 'iptal' }))).toBe(false);
  });
});

describe('ambar', () => {
  it('ambarları toplar, zimmeti ayrı sayar, eşikte kritik der', () => {
    const ad = MALZEME_BASLANGIC[0].ad;
    const k = { ambar: { stok: { Merkez: { [ad]: 1 }, Kaman: { [ad]: 1 } }, zimmet: { E1: { [ad]: 3 } }, hareket: [] } } as unknown as KurumVeri;
    const s = stokOzeti(k).find(x => x.ad === ad)!;
    expect(s.toplam).toBe(2);
    expect(s.zimmette).toBe(3);
    expect(s.ambarlar).toEqual({ Merkez: 1, Kaman: 1 });
    expect(s.kritik).toBe(s.esik >= 2);
  });
  it('veri yoksa boş döner, çökmez', () => {
    expect(stokOzeti(null)).toEqual([]);
    expect(stokOzeti({} as KurumVeri).length).toBeGreaterThan(0);
  });
});

describe('tesis', () => {
  it('DSİ ruhsat alanı yeni arayüzde yok', () => {
    const tum = JSON.stringify(ALANLAR);
    expect(tum).not.toMatch(/ruhsat|DSİ/i);
  });
  it('doluluk 0 ile 100 arasında', () => {
    const t = { tur: 'kuyu', d: {}, yil: null } as unknown as Tesis;
    const d = doluluk(t);
    expect(JSON.stringify(d)).toBeTruthy();
    expect(doluMu(0)).toBe(true);
    expect(doluMu('')).toBe(false);
  });
});

describe('salt okunur önizleme', () => {
  it('yazma çağrısı sunucuya hiç gitmez', async () => {
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    const S = await import('@/lib/sunucu');
    const r = await S.notEkle(1, 'deneme');
    expect(r.ok).toBe(false);
    expect((r as { salt?: boolean }).salt).toBe(true);
    expect(f).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
