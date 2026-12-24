import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { eslestir, hesapTablosuCoz, bacaVanaBul, parcaAciklama, type PdfSatir } from '@/ortak/sebeke';
import { uzunluk } from '@/ortak/hat';

// Eşrefli şebekesi (Ekim 2026'da elle aktarılan): geometri + tablo uzunlukları
const sql = readFileSync(resolve(process.cwd(), '../src/moduller/aktarim/sql/SQL-esrefli-sebeke-2026-10-15.sql'), 'utf8');
const hatlar = [...sql.matchAll(/insert into hat \(tesis_id, tur, noktalar, aciklama\) values \(v_depo, '(\w+)'::hat_turu, '(\[\[.*?\]\])'::jsonb, '(.*?)'\);/g)].map(m => {
  const a = m[3]; const g = /Hat 1 ve Hat 2/.test(a) ? 'ortak' : (a.match(/· (Hat \d) ·/) || [])[1]; const p = a.match(/· (\d+)-(\d+) parçası · ([\d.]+) m/)!;
  return { grup: g!, bas: p[1], son: p[2], L: +p[3], n: JSON.parse(m[2]) as [number, number][] };
});
const tablo = [...['Hat 1', 'Hat 2'].flatMap(g => hatlar.filter(h => h.grup === 'ortak' || h.grup === g).map(h => ({ grup: g, bas: h.bas, son: h.son, uzunluk: h.L })))];
const depo: [number, number] = [39.4519967, 33.910566];

describe('Şebeke projesi eşleştirme (Eşrefli)', () => {
  it('çizim parçaları tablo uzunluklarıyla eşleşir, her parça doğru çizgiye oturur', () => {
    expect(hatlar.length).toBe(18);
    const cizgiler = hatlar.map(h => h.n);
    const r = eslestir(cizgiler, tablo, { kok: depo });
    const yok = r.filter(p => p.kalite === 'yok'); expect(yok.map(p => `${p.grup} ${p.bas}-${p.son}`)).toEqual([]);
    for (const p of r) {
      const gercek = hatlar.find(h => (h.grup === p.grup || h.grup === 'ortak') && h.bas === p.bas && h.son === p.son)!;
      // Çizim boşluğu varsa başa düğüm noktası eklenir; asıl çizgi değişmeden sonda durur
      expect(p.noktalar.slice(-gercek.n.length)).toEqual(gercek.n);
      expect(p.kalite).toBe('tam');
    }
  });
  it('çizgiler karışık yönde ve sırada çizilmiş olsa da eşleşir', () => {
    const karisik = hatlar.map((h, i) => (i % 2 ? [...h.n].reverse() : h.n)).reverse();
    const r = eslestir(karisik, tablo, { kok: depo });
    expect(r.filter(p => p.kalite === 'yok')).toEqual([]);
    for (const p of r) { const g = hatlar.find(h => h.bas === p.bas && h.son === p.son && (h.grup === p.grup || h.grup === 'ortak'))!; expect(p.noktalar.slice(-g.n.length)).toEqual(g.n); }
  });
  it('Hat 2 ana kolu tek çizgi olarak çizilmişse uzunluğa göre kesilir', () => {
    const h2 = (b: string, s: string) => hatlar.find(h => h.grup === 'Hat 2' && h.bas === b && h.son === s)!;
    const birlesik = [...h2('2', '3').n, ...h2('3', '12').n.slice(1)];
    const cizgiler = [hatlar[0].n, birlesik];
    const r = eslestir(cizgiler, [{ grup: 'Hat 2', bas: '1', son: '2', uzunluk: hatlar[0].L }, { grup: 'Hat 2', bas: '2', son: '3', uzunluk: h2('2', '3').L }, { grup: 'Hat 2', bas: '3', son: '12', uzunluk: h2('3', '12').L }], { kok: depo });
    expect(r.map(p => p.kalite)).toEqual(['tam', 'kesildi', 'tam']);
    expect(Math.abs(uzunluk(r[1].noktalar) - h2('2', '3').L)).toBeLessThan(7); // 6,4 m çizim boşluğu düğüme bağlanır
  });
  it('PDF satırlarından hesap tablosu: hat başlığı, sütun adları ve roller', () => {
    const s = (y: number, h: [string, number][]): PdfSatir => ({ sayfa: 1, y, hucreler: h.map(([t, x]) => ({ t, x, g: t.length * 5 })) });
    const satir: PdfSatir[] = [
      s(800, [['EŞREFLİ KÖYÜ HAT 1 HESAP TABLOSU', 40]]),
      s(780, [['Parça', 40], ['Uzunluk', 100], ['Debi', 160], ['Çap', 220], ['Zemin', 280], ['Piyezometre', 340], ['Basınç', 420]]),
      s(770, [['(m)', 100], ['(l/s)', 160], ['(mm)', 220], ['Kotu (m)', 280], ['Kotu (m)', 340], ['(m)', 420]]),
      s(750, [['1-2', 40], ['417.937', 100], ['1.20', 160], ['75', 222], ['1187.032', 280], ['1204.353', 340], ['17.321', 420], ['PE 10 atü', 470]]),
      s(740, [['2', 40], ['-', 47], ['3', 52], ['321.176', 100], ['0.80', 160], ['63', 222], ['1168.947', 280], ['1197.843', 340], ['28.896', 420]]),
      s(700, [['HAT 2', 40]]),
      s(690, [['2-3', 40], ['390.548', 100], ['0.70', 160], ['63', 222], ['1170.100', 280], ['1196.000', 340], ['25.900', 420]])
    ];
    const t = hesapTablosuCoz(satir);
    expect(t.parcalar.map(p => `${p.grup} ${p.bas}-${p.son}`)).toEqual(['Hat 1 1-2', 'Hat 1 2-3', 'Hat 2 2-3']);
    expect(t.sutunlar[t.roller.uzunluk!].ornek).toBe('417.937');
    expect(t.sutunlar[t.roller.cap!].ad).toMatch(/Çap/);
    expect(t.parcalar[1].degerler[t.roller.piyezo!]).toBe(1197.843);
    expect(t.parcalar[0].degerler[t.roller.basinc!]).toBe(17.321);
    expect(t.malzeme).toBe('PE 10 atü');
  });
  it('baca yazısı en yakın boruya oturur; açıklama eski aktarım biçiminde', () => {
    const r = eslestir(hatlar.map(h => h.n), tablo, { kok: depo });
    r.forEach(p => { p.cap = 63; });
    const b = bacaVanaBul({ noktalar: [], cizgiler: [], yazilar: [{ metin: 'BACA P1', lat: 39.45581, lon: 33.91052, katman: 'YAZI' }, { metin: 'V1', lat: 39.4560, lon: 33.9106, katman: 'VANA' }], sistem: 'derece', dilim: 33, uyari: [], bicim: 'KML' }, r);
    expect(b.map(x => x.tur)).toEqual(['baca', 'vana']); expect(b[0].yaklasik).toBe(true); expect(b[0].parca).toMatch(/2-3/);
    const p = { ...r[1], cap: 63, zemin: 1168.947, piyezo: 1197.843, basinc: 28.896 };
    expect(parcaAciklama(p, 'PE 10 atü')).toBe('Ø63 mm · PE 10 atü · Hat 1 · 2-3 parçası · 321.176 m · 3 noktası: zemin kotu 1168.947 m, piyezometre kotu 1197.843 m, işletme basıncı 28.896 m');
  });
});
