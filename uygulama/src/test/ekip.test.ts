import { describe, expect, it } from 'vitest';
import { bosEkip, bosPersonel, ekipBagli, ekipKaydet, ekipSil, personelKaydet, personelSil } from '@/ortak/ekip';
import { siradakiKod } from '@/ortak/tesis';
import type { Ariza, Ekip, Personel } from '@/lib/tipler';

const kisiler: Personel[] = [{ id: 'p1', ad: 'Ali Veli', meslek: 'Elektrik teknisyeni' }, { id: 'p2', ad: 'Ayşe Kaya', meslek: 'Şoför' }];
const ekipler: Ekip[] = [{ ad: 'Merkez Ekibi', uyeIdler: ['p1'], sefId: 'p1' }];

describe('ekip kuralları', () => {
  it('boş ad, Atanmadı ve aynı ad reddedilir', () => {
    expect(ekipKaydet(ekipler, kisiler, { ...bosEkip(), ad: ' ' }, null)).toMatch(/Ekip adını/);
    expect(ekipKaydet(ekipler, kisiler, { ...bosEkip(), ad: 'Atanmadı' }, null)).toMatch(/olamaz/);
    expect(ekipKaydet(ekipler, kisiler, { ...bosEkip(), ad: 'merkez ekibi' }, null)).toMatch(/zaten var/);
  });
  it('yeni ekip eklenir, şef üye değilse düşer, meslekten yetkinlik gelir', () => {
    const l = ekipKaydet(ekipler, kisiler, { ...bosEkip(), ad: 'DENEME Ekip', uyeIdler: ['p1', 'yok'], sefId: 'p2' }, null) as Ekip[];
    const e = l.find(x => x.ad === 'DENEME Ekip')!;
    expect(l).toHaveLength(2);
    expect(e.uyeIdler).toEqual(['p1']);
    expect(e.sefId).toBe('');
    expect(e.yetkinlik).toContain('Elektrik');
  });
  it('açık işi olan ekip silinmez, boş ekip silinir', () => {
    const ariza = [{ ekip: 'Merkez Ekibi', durum: 'sahada' }] as unknown as Ariza[];
    expect(ekipSil(ekipler, 'Merkez Ekibi', ekipBagli('Merkez Ekibi', ariza, null))).toMatch(/1 açık iş/);
    expect(ekipSil(ekipler, 'Merkez Ekibi', ekipBagli('Merkez Ekibi', [], null))).toEqual([]);
  });
});

describe('personel kuralları', () => {
  it('aynı ad büyük küçük harf fark etmeden reddedilir', () => {
    expect(personelKaydet(kisiler, { ...bosPersonel(), id: 'yeni', ad: 'ali veli' })).toMatch(/zaten var/);
  });
  it('ekipteki kişi silinmez', () => {
    expect(personelSil(kisiler, ekipler, 'p1')).toMatch(/Merkez Ekibi/);
    expect(personelSil(kisiler, ekipler, 'p2')).toHaveLength(1);
  });
});

describe('tesis kodu', () => {
  it('türün en büyük numarasının bir fazlası', () => {
    expect(siradakiKod('kuyu', [{ kod: 'KS-KUY-0007' }, { kod: 'KS-KUY-0264' }, { kod: 'KS-DEP-0900' }, { kod: 'eski-kod' }])).toBe('KS-KUY-0265');
    expect(siradakiKod('ges', [])).toBe('KS-GES-0001');
  });
});
