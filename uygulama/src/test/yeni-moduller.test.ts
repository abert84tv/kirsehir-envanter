// Bu turda eklenen bölümlerin kuralları
import { describe, expect, it } from 'vitest';
import { bosTalep, talepKontrol, talepKaydi } from '@/ortak/talep';
import { katalogUygula, bosMalzeme } from '@/ortak/katalog';
import { MALZEME_BASLANGIC } from '@/ortak/ambar';
import { bosIsEmri, isEmriKontrol, isEmriKaydi } from '@/ortak/isemri';
import { hatAciklama, hatKontrol, uzunluk } from '@/ortak/hat';
import { aktarimHazirla, csvCoz } from '@/ortak/aktarim';
import { modulAcik, modulDegistir, kvkkMetni } from '@/ortak/ayarlar';

describe('yeni talep', () => {
  it('ad, köy, açıklama ve KVKK onayı ister', () => {
    const g = bosTalep();
    expect(talepKontrol(g)).toMatch(/adını/);
    expect(talepKontrol({ ...g, ad: 'DENEME Kişi' })).toMatch(/Köy/);
    expect(talepKontrol({ ...g, ad: 'DENEME Kişi', koy: 'Yağmurlu', aciklama: 'Su yok' })).toMatch(/kutuyu/);
    expect(talepKontrol({ ...g, ad: 'DENEME Kişi', koy: 'Yağmurlu', aciklama: 'Su yok' }, false)).toBeNull();
    expect(talepKontrol({ ...g, ad: 'DENEME Kişi', koy: 'Yağmurlu', aciklama: 'Su yok', kvkkOnay: true })).toBeNull();
  });
  it('kayıt yeni durumda ve onay bilgisiyle oluşur', () => {
    const t = talepKaydi({ ...bosTalep(), ad: ' DENEME Kişi ', koy: 'Yağmurlu', aciklama: 'Su yok', kvkkOnay: true }, 'TLP-2026-0001', 'Operatör');
    expect(t).toMatchObject({ no: 'TLP-2026-0001', ad: 'DENEME Kişi', durum: 'yeni', kvkkOnay: true, alan: 'Operatör' });
  });
});

describe('malzeme kataloğu', () => {
  it('katalog yoksa başlangıç kataloğu korunur, yeni malzeme eklenir', () => {
    const r = katalogUygula([], { ...bosMalzeme(), ad: 'DENEME PE boru Ø110', fiyat: '850', esik: '4' }, true);
    expect(Array.isArray(r) && r.length).toBe(MALZEME_BASLANGIC.length + 1);
    expect(Array.isArray(r) && r.at(-1)).toMatchObject({ ad: 'DENEME PE boru Ø110', fiyat: 850, esik: 4 });
  });
  it('aynı adı ikinci kez eklemez, sayı olmayan fiyatı kabul etmez', () => {
    expect(katalogUygula([], { ...bosMalzeme(), ad: 'Kontaktör' }, true)).toMatch(/zaten var/);
    expect(katalogUygula([], { ...bosMalzeme(), ad: 'DENEME X', fiyat: 'abc' }, true)).toMatch(/fiyat/);
  });
  it('düzenleme yalnız o malzemeyi değiştirir; pasif işareti konur', () => {
    const r = katalogUygula(MALZEME_BASLANGIC, { ad: 'Kontaktör', kat: 'pano', birim: 'adet', fiyat: '1300', esik: '3', pasif: true }, false) as typeof MALZEME_BASLANGIC;
    expect(r.find(m => m.ad === 'Kontaktör')).toMatchObject({ fiyat: 1300, esik: 3, pasif: true });
    expect(r.find(m => m.ad === 'Termik röle')).toEqual(MALZEME_BASLANGIC.find(m => m.ad === 'Termik röle'));
  });
});

describe('iş emri', () => {
  it('tesis ve açıklama ister; ekipsiz "sahada" olmaz', () => {
    const g = bosIsEmri();
    expect(isEmriKontrol(g)).toMatch(/tesisi/);
    expect(isEmriKontrol({ ...g, tesisDbId: 1, tesisKod: 'KS-KUY-0001' })).toMatch(/cümle/);
    expect(isEmriKontrol({ ...g, tesisDbId: 1, aciklama: 'Pompa değişimi', durum: 'sahada' })).toMatch(/ekibi/);
  });
  it('ekip seçilince açık iş atandı olur', () => {
    expect(isEmriKaydi({ ...bosIsEmri(), tesisDbId: 1, aciklama: 'Pompa değişimi', ekip: 'DENEME Ekip' }, null).durum).toBe('atandi');
    expect(isEmriKaydi({ ...bosIsEmri(), tesisDbId: 1, aciklama: 'Pompa değişimi' }, null).durum).toBe('acik');
  });
});

describe('hat çizimi', () => {
  it('en az iki nokta ister, uzunluğu metre olarak hesaplar', () => {
    expect(hatKontrol([[39.1, 34.1]], '')).toMatch(/iki/);
    expect(hatKontrol([[39.1, 34.1], [39.101, 34.1]], 'x')).toMatch(/Çap/);
    const m = uzunluk([[39.1, 34.1], [39.101, 34.1]]);
    expect(m).toBeGreaterThan(105); expect(m).toBeLessThan(118);
  });
  it('açıklamayı eski programla aynı biçimde yazar', () => { expect(hatAciklama('110', 'PE100', 'yol kenarı')).toBe('Ø110 mm · PE100 · yol kenarı'); expect(hatAciklama('', '', '')).toBeNull(); });
});

describe('toplu aktarım', () => {
  const mevcut = [{ kod: 'KS-KUY-0007' }];
  it('noktalı virgül, virgül ve sekmeyle ayrılmış dosyayı okur; tırnaklı alanı bozmaz', () => {
    expect(csvCoz('a;b\n1;2')).toEqual([['a', 'b'], ['1', '2']]);
    expect(csvCoz('a,b\n"x, y",2')).toEqual([['a', 'b'], ['x, y', '2']]);
    expect(csvCoz('a\tb\n1\t2')).toEqual([['a', 'b'], ['1', '2']]);
  });
  it('eksik başlığı söyler', () => { expect(aktarimHazirla(csvCoz('kod;ilce\nX;Merkez'), mevcut).eksikBaslik).toEqual(['tur', 'koy']); });
  it('var olan kodu değiştirmez, kodsuz satıra sıradaki kodu verir, hatalı satırı atlar', () => {
    const r = aktarimHazirla(csvCoz('Tür;Kod;İlçe;Köy;Enlem;Boylam\nKuyu;KS-KUY-0007;Merkez;DENEME Köy;;\nKuyu;;Kaman;DENEME Köy 2;39.3;33.7\nKuyu;;Kaman;DENEME Köy 3;;\nUçak;;Merkez;A;;\nDepo;;Ankara;B;;\nKuyu;;Merkez;C;34.1;39.2'), mevcut);
    expect(r.satirlar.map(s => s.tesis?.kod || 'HATA')).toEqual(['HATA', 'KS-KUY-0008', 'KS-KUY-0009', 'HATA', 'HATA', 'HATA']);
    expect(r.satirlar[0].hata).toMatch(/zaten var/);
    expect(r.satirlar[5].hata).toMatch(/sınırları/);
    expect(r.satirlar[1].tesis).toMatchObject({ ilce: 'Kaman', lat: 39.3, lon: 33.7, kaynak: 'Toplu aktarım' });
  });
});

describe('ayarlar', () => {
  it('ana modüller varsayılan açık, bağlı ayarlar varsayılan kapalı', () => { expect(modulAcik({}, 'ambar')).toBe(true); expect(modulAcik({}, 'sure')).toBe(false); });
  it('bağlı ayar açılınca ana modül de açılır', () => { expect(modulDegistir({ ariza: false }, 'sure', true)).toEqual({ ariza: true, sure: true }); });
  it('KVKK metni kurum ve irtibatı içerir', () => { expect(kvkkMetni({ kurum: 'İl Özel İdaresi', irtibat: '0386', adres: '', onayZorunlu: true })).toMatch(/İl Özel İdaresi.*0386/); });
});
