// Sanal tesisin envanterdeki kuyu–depo çiftine bağlanması ve canlı kesit şeması
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { envanterAyari, hatBul, varsayilanCift } from './sanalEnvanter';
import { SanalSema } from './SanalSema';
import { SANAL_VARSAYILAN } from './sanal';
import { izlemeDenemeUret } from './deneme';
import type { Hat, Tesis } from '@/lib/tipler';

afterEach(cleanup);
const tesis = (x: Partial<Tesis>) => ({ id: 't1', dbId: 1, tur: 'kuyu', kod: 'KS-KUY-0001', koy: 'Güzler', ilce: 'Merkez', lat: 39.1, lon: 34.1, d: {}, ...x }) as Tesis;
const kuyu = tesis({ d: { debi: '8', statik: '40', dinamik: '52' } });
const depo = tesis({ id: 't2', dbId: 2, tur: 'depo', kod: 'KS-DEP-0001', lat: 39.11, lon: 34.11, d: { hacim: '200', terfiCap: '125', nufus: '640' } });

describe('envanterden kuyu–depo', () => {
  it('aynı köydeki, koordinatlı ilk çift seçilir', () => {
    const baska = tesis({ id: 't3', dbId: 3, koy: 'Akçakent' });
    expect(varsayilanCift([baska, depo, kuyu])).toEqual({ kuyu, depo });
    expect(varsayilanCift([baska, depo])).toBeNull();
  });
  it('iki tesisi birleştiren kayıtlı hat kuyudan depoya doğru döner; uzak hat alınmaz', () => {
    const hat = (noktalar: [number, number][]) => ({ id: 1, tesisDbId: null, tur: 'terfi', noktalar, aciklama: '', grup: null }) as Hat;
    const ters: [number, number][] = [[39.11, 34.11], [39.105, 34.108], [39.1, 34.1]];
    expect(hatBul(kuyu, depo, [hat(ters)])).toEqual([...ters].reverse());
    expect(hatBul(kuyu, depo, [hat([[39.3, 34.3], [39.4, 34.4]])])).toBeNull();
  });
  it('envanterde yazılı değerler kullanılır, boş olanlar örnek kalır', () => {
    const a = envanterAyari(SANAL_VARSAYILAN, kuyu, depo, 1432.6);
    expect(a).toMatchObject({ koy: 'Güzler', kuyuKod: 'KS-KUY-0001', depoKod: 'KS-DEP-0001', hatUzunlukM: 1433, hatIcCapMm: 125, pompaDebi: 28.8, statikSeviye: 40, nufus: 640 });
    expect(a.dusum).toBeCloseTo(12 / 28.8, 3);
    expect(a.depoEn * a.depoBoy * a.depoYukseklik * a.goz).toBeCloseTo(200, 0);
    const bos = envanterAyari(SANAL_VARSAYILAN, tesis({}), tesis({ tur: 'depo' }), 0);
    expect(bos).toMatchObject({ pompaDebi: SANAL_VARSAYILAN.pompaDebi, depoEn: SANAL_VARSAYILAN.depoEn, hatUzunlukM: SANAL_VARSAYILAN.hatUzunlukM });
  });
});

describe('canlı kesit şeması', () => {
  const ciz = (x: Partial<Parameters<typeof SanalSema>[0]>) => render(<SanalSema ayar={SANAL_VARSAYILAN} pompa debiKuyu={30} debiGiris={30} debiCikis={5} derinlik={63} doluluk={60} elektrik rf={false} kacak={false} klorBitti={false} girisAcik cikisAcik {...x} />).container;
  const akan = (c: Element, ad: string) => c.querySelector(`[data-hat="${ad}"]`)!.classList.contains('akis');
  it('pompa çalışırken terfi hattında su akar, durunca akmaz', () => {
    expect(akan(ciz({}), 'terfi')).toBe(true); cleanup();
    const c = ciz({ pompa: false, debiKuyu: 0, debiGiris: 0 });
    expect(akan(c, 'terfi')).toBe(false); expect(akan(c, 'koy')).toBe(true);
  });
  it('telefonda dar yerleşim: kaydırmadan sığacak genişlikte', () => {
    const en = (c: Element) => Number(c.querySelector('svg')!.getAttribute('viewBox')!.split(' ')[2]);
    expect(en(ciz({}))).toBeGreaterThan(700); cleanup();
    expect(en(ciz({ dar: true }))).toBeLessThan(600);
  });
  it('arazi kotu verilince depo ile kuyu arasındaki yükseklik farkı yazılır', () => {
    const c = ciz({ profil: [{ d: 0, lat: 39.1, lon: 34.1, h: 1010 }, { d: 700, lat: 39.105, lon: 34.105, h: 1040 }, { d: 1400, lat: 39.11, lon: 34.11, h: 1085 }] });
    expect(c.textContent).toContain('75 m yukarıda');
  });
});

describe('örnek izleme verisi', () => {
  it('pompa dururken depoya su girmez', () => {
    const tesisler = [tesis({}), tesis({ id: 't2', dbId: 2, tur: 'depo', kod: 'KS-DEP-0001' })];
    const v = izlemeDenemeUret(tesisler, new Date(2026, 11, 24, 12).getTime());
    const s = v.seriler[1], giris = new Map(s.debi_depo_giris);
    expect(s.pompa_calisiyor.filter(n => n[1] === 0 && giris.get(n[0])! > 0)).toEqual([]);
  });
});
