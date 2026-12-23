import { describe, expect, it } from 'vitest';
import { ekipDurumu, hurdaOku, hurdaYaz, kapanisUygula, tekrarEden, tutanakHazirla, zimmetEksik } from '@/ortak/saha';
import type { Ariza, KurumVeri } from '@/lib/tipler';
const f = (x: Partial<Ariza>): Ariza => ({ id: 'f1', dbId: 1, no: 'ARZ-1', tesisDbId: 5, tesisKod: 'K', ilce: 'Merkez', tur: 'Pompa', grup: 'kuyu', koy: 'A', tesisKoy: 'A', nokta: null, oncelik: 'Normal', durum: 'sahada', ekip: 'E1', aciklama: '', malzeme: [], maliyet: null, acan: '', acildi: new Date().toISOString(), kapatan: null, kapandi: null, yazilabilir: true, ...x });
const k = { ambar: { stok: {}, zimmet: { E1: { 'Çekvalf': 3 } }, hareket: [] } } as unknown as KurumVeri;
describe('saha kapanışı', () => {
  it('zimmetten fazla düşülemez; seçilen malzeme ve hurda kayda yazılır', () => {
    expect(kapanisUygula(f({}), k, { malzeme: { 'Çekvalf': 4 }, hurda: [], not: '' }, () => 'adet')).toMatch(/3 adet Çekvalf var/);
    expect(kapanisUygula(f({}), k, { malzeme: { 'Kablo': 1 }, hurda: [], not: '' }, () => 'adet')).toMatch(/zimmetinde yok/);
    const r = kapanisUygula(f({ aciklama: 'ilk' }), k, { malzeme: { 'Çekvalf': 2 }, hurda: [{ ad: 'Eski çekvalf', adet: 2, birim: 'adet' }], not: 'bitti' }, () => 'adet') as Ariza;
    expect(r.malzeme).toEqual([{ ad: 'Çekvalf', adet: 2, birim: 'adet' }]);
    expect(hurdaOku(r.aciklama)).toEqual([{ ad: 'Eski çekvalf', adet: 2, birim: 'adet' }]);
    expect(r.aciklama).toContain('Saha notu: bitti');
  });
  it('hurda satırı yazılıp okunur', () => { expect(hurdaOku(hurdaYaz([{ ad: 'Motor', adet: 1.5, birim: 'kg' }]))).toEqual([{ ad: 'Motor', adet: 1.5, birim: 'kg' }]); });
  it('son onayda zimmet yetmezse bildirilir, kapanışta düşüldüyse bildirilmez', () => {
    expect(zimmetEksik(f({ malzeme: [{ ad: 'Çekvalf', adet: 5 }] }), k)).toEqual([{ ad: 'Çekvalf', gerek: 5, elde: 3 }]);
    const k2 = { ambar: { ...k.ambar, hareket: [{ tur: 'sarf', not: 'ARZ-1 kapanışı' }] } } as unknown as KurumVeri;
    expect(zimmetEksik(f({ malzeme: [{ ad: 'Çekvalf', adet: 5 }] }), k2)).toEqual([]);
  });
});
describe('ekip durumu ve tekrar', () => {
  it('herkes raporlu/izinliyse ekip uygun değil', () => {
    const d = ekipDurumu({ ad: 'E', uyeIdler: ['p1'], sefId: 'p1' }, [{ id: 'p1', ad: 'Ali', durum: 'rapor' }], [])!;
    expect(d.uygun).toBe(false); expect(d.uyari).toMatch(/işte olan kimse yok.*Ali raporlu/);
    expect(ekipDurumu({ ad: 'E', uyeIdler: ['p1', 'p2'], sefId: 'p1' }, [{ id: 'p1', ad: 'Ali', durum: 'izin' }, { id: 'p2', ad: 'Veli' }], [])!.uyari).toMatch(/şefi bugün izinli/);
  });
  it('aynı tesiste 90 günde kayıt tekrar sayılır, iptal sayılmaz', () => {
    const l = [f({ id: 'a' }), f({ id: 'b', durum: 'iptal' }), f({ id: 'c', tesisDbId: 9 })];
    expect(tekrarEden(l, 5, 'x').map(x => x.id)).toEqual(['a']);
  });
  it('tutanak: ekibin işleri, kullanılan malzeme ve hurda', () => {
    const bugun = new Date().toISOString().slice(0, 10);
    const t = tutanakHazirla([f({ durum: 'cozuldu', kapandi: new Date().toISOString(), malzeme: [{ ad: 'Çekvalf', adet: 2, birim: 'adet' }], aciklama: hurdaYaz([{ ad: 'Eski', adet: 1, birim: 'adet' }]) }), f({ id: 'z', ekip: 'E2', durum: 'cozuldu', malzeme: [{ ad: 'X', adet: 1 }] })], k, 'E1', bugun, bugun, () => 'A');
    expect(t.kullanilan.map(x => x.ad)).toEqual(['Çekvalf']); expect(t.hurda.map(x => x.ad)).toEqual(['Eski']);
  });
});
