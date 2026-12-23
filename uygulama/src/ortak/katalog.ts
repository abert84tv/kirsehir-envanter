// Malzeme kataloğu kuralları. Stok malzeme adıyla tutulduğu için ad sonradan değiştirilmez.
import type { Malzeme } from '@/lib/tipler';
import { MALZEME_BASLANGIC } from './ambar';
export interface MalzemeFormu { ad: string; kat: string; birim: string; fiyat: string; esik: string; pasif: boolean }
export const BIRIMLER = ['adet', 'metre', 'boy', 'kutu', 'kg', 'litre', 'takım', 'gün'];
export const bosMalzeme = (): MalzemeFormu => ({ ad: '', kat: 'sarf', birim: 'adet', fiyat: '', esik: '2', pasif: false });
export const malzemeFormu = (m: Malzeme): MalzemeFormu => ({ ad: m.ad, kat: m.kat || 'sarf', birim: m.birim, fiyat: m.fiyat != null ? String(m.fiyat) : '', esik: m.esik != null ? String(m.esik) : '', pasif: !!m.pasif });
const sayiMi = (s: string) => s.trim() === '' || (Number.isFinite(Number(s.replace(',', '.'))) && Number(s.replace(',', '.')) >= 0);
const sayiAl = (s: string) => (s.trim() === '' ? undefined : Number(s.replace(',', '.')));
export function malzemeKontrol(g: MalzemeFormu, liste: Malzeme[], yeni: boolean): string | null {
  if (g.ad.trim().length < 3) return 'Malzemenin adını yazın (en az 3 harf).';
  if (yeni && liste.some(m => m.ad.toLocaleLowerCase('tr') === g.ad.trim().toLocaleLowerCase('tr'))) return 'Bu adla bir malzeme zaten var. Onu düzenleyin.';
  if (!sayiMi(g.fiyat)) return 'Birim fiyat sayı olmalı (ör. 1250).';
  if (!sayiMi(g.esik)) return 'Kritik eşik sayı olmalı (ör. 2).';
  return null;
}
/** Sunucuda katalog yoksa eski programın başlangıç kataloğundan başlanır; aksi halde o liste kaybolurdu. */
export function katalogUygula(l: Malzeme[], g: MalzemeFormu, yeni: boolean): Malzeme[] | string {
  const taban = l.length ? l : MALZEME_BASLANGIC;
  const h = malzemeKontrol(g, taban, yeni); if (h) return h;
  const kayit: Malzeme = { ad: g.ad.trim(), kat: g.kat, birim: g.birim, fiyat: sayiAl(g.fiyat), esik: sayiAl(g.esik), pasif: g.pasif || undefined };
  if (yeni) return [...taban, kayit];
  if (!taban.some(m => m.ad === kayit.ad)) return 'Malzeme bulunamadı; sayfayı yenileyin.';
  return taban.map(m => (m.ad === kayit.ad ? { ...m, ...kayit } : m));
}
