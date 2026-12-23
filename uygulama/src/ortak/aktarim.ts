// Toplu tesis aktarımı: Excel'den "CSV olarak kaydet" ya da kopyala-yapıştır. Var olan kayıt asla değiştirilmez.
import type { Tesis } from '@/lib/tipler';
import { TESIS_TURLERI, TUR, type TesisTuru } from '@/lib/sabitler';
import { ILCELER, siradakiKod } from './tesis';
import { norm } from '@/lib/bicim';

export const AKTARIM_SUTUN = ['tur', 'kod', 'ilce', 'koy', 'enlem', 'boylam', 'yil', 'not'] as const;
export const ORNEK_CSV = 'tur;kod;ilce;koy;enlem;boylam;yil;not\nKuyu;;Merkez;Kaman Yolu;39.1452;34.1601;2019;Örnek satır, silin\n';
const BASLIK: Record<string, (typeof AKTARIM_SUTUN)[number]> = {
  tur: 'tur', tür: 'tur', tesis: 'tur', 'tesis turu': 'tur', kod: 'kod', 'tesis kodu': 'kod', ilce: 'ilce', ilçe: 'ilce',
  koy: 'koy', köy: 'koy', yerlesim: 'koy', yerleşim: 'koy', enlem: 'enlem', lat: 'enlem', boylam: 'boylam', lon: 'boylam', lng: 'boylam',
  yil: 'yil', yıl: 'yil', 'yapim yili': 'yil', 'yapım yılı': 'yil', not: 'not', aciklama: 'not', açıklama: 'not'
};
/** Ayraç ; , ya da sekme olabilir; tırnaklı alanlar desteklenir. */
export function csvCoz(metin: string): string[][] {
  const temiz = metin.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (!temiz) return [];
  const ilk = temiz.split('\n')[0];
  const ayrac = ilk.includes('\t') ? '\t' : (ilk.split(';').length >= ilk.split(',').length ? ';' : ',');
  const satirlar: string[][] = []; let satir: string[] = []; let alan = ''; let tirnak = false;
  for (let i = 0; i < temiz.length; i++) {
    const c = temiz[i];
    if (tirnak) { if (c === '"' && temiz[i + 1] === '"') { alan += '"'; i++; } else if (c === '"') tirnak = false; else alan += c; continue; }
    if (c === '"' && !alan) tirnak = true;
    else if (c === ayrac) { satir.push(alan.trim()); alan = ''; }
    else if (c === '\n') { satir.push(alan.trim()); satirlar.push(satir); satir = []; alan = ''; }
    else alan += c;
  }
  satir.push(alan.trim()); satirlar.push(satir);
  return satirlar.filter(s => s.some(x => x !== ''));
}
const turBul = (s: string): TesisTuru | null => { const n = norm(s); return TESIS_TURLERI.find(t => n === t || n === norm(TUR[t].ad) || n === norm(TUR[t].tam) || n === norm(TUR[t].on) || norm(TUR[t].cogul) === n) || null; };
const ilceBul = (s: string) => ILCELER.find(i => norm(i) === norm(s)) || null;
const sayiAl = (s: string) => { if (!s) return null; const n = Number(s.replace(',', '.')); return Number.isFinite(n) ? n : NaN; };

export interface AktarimSatiri { sira: number; tesis: Tesis | null; hata: string | null; uyari: string | null }
export function aktarimHazirla(satirlar: string[][], mevcut: { kod: string }[]): { satirlar: AktarimSatiri[]; eksikBaslik: string[] } {
  if (!satirlar.length) return { satirlar: [], eksikBaslik: ['tur', 'ilce', 'koy'] };
  const basliklar = satirlar[0].map(b => BASLIK[norm(b)] || BASLIK[b.toLocaleLowerCase('tr').trim()] || null);
  const eksikBaslik = (['tur', 'ilce', 'koy'] as const).filter(b => !basliklar.includes(b));
  if (eksikBaslik.length) return { satirlar: [], eksikBaslik };
  const kodlar = new Set(mevcut.map(t => String(t.kod).toUpperCase()));
  const sanal = [...mevcut];
  const sonuc: AktarimSatiri[] = [];
  satirlar.slice(1).forEach((s, i) => {
    const al = (k: (typeof AKTARIM_SUTUN)[number]) => { const j = basliklar.indexOf(k); return j >= 0 ? (s[j] || '').trim() : ''; };
    const sira = i + 2;
    const tur = turBul(al('tur'));
    if (!tur) return sonuc.push({ sira, tesis: null, hata: `Tür anlaşılamadı: “${al('tur') || 'boş'}”. Kuyu, Depo, AG panosu, GES, Baca ya da Vana yazın.`, uyari: null });
    const ilce = ilceBul(al('ilce'));
    if (!ilce) return sonuc.push({ sira, tesis: null, hata: `İlçe anlaşılamadı: “${al('ilce') || 'boş'}”.`, uyari: null });
    if (!al('koy')) return sonuc.push({ sira, tesis: null, hata: 'Köy boş.', uyari: null });
    const lat = sayiAl(al('enlem')), lon = sayiAl(al('boylam'));
    if (Number.isNaN(lat) || Number.isNaN(lon)) return sonuc.push({ sira, tesis: null, hata: 'Enlem ya da boylam sayı değil.', uyari: null });
    if ((lat == null) !== (lon == null)) return sonuc.push({ sira, tesis: null, hata: 'Enlem ve boylam birlikte yazılmalı.', uyari: null });
    if (lat != null && lon != null && (lat < 38.5 || lat > 40 || lon < 33 || lon > 35.2)) return sonuc.push({ sira, tesis: null, hata: 'Konum Kırşehir sınırları dışında görünüyor (enlem ve boylam yer değiştirmiş olabilir).', uyari: null });
    let kod = al('kod').toUpperCase(); let uyari: string | null = null;
    if (kod && kodlar.has(kod)) return sonuc.push({ sira, tesis: null, hata: `${kod} kodu zaten var; var olan kayıt değiştirilmez.`, uyari: null });
    if (!kod) { kod = siradakiKod(tur, sanal); uyari = `Kod verildi: ${kod}`; }
    kodlar.add(kod); sanal.push({ kod });
    const yil = al('yil');
    const tesis: Tesis = { id: 'yeni', dbId: null, surum: null, tur, kod, durum: 'aktif', ilce, koy: al('koy'), lat, lon, konumYaklasik: false, kaynak: 'Toplu aktarım', yil: /^\d{4}$/.test(yil) ? yil : '', barkod: '', foto: 0, d: al('not') ? { not: al('not') } : {}, yazilabilir: true };
    sonuc.push({ sira, tesis, hata: null, uyari });
  });
  return { satirlar: sonuc, eksikBaslik: [] };
}
