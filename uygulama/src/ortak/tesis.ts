import { isoTarih } from '@/lib/bicim';
import { onbellekMetin } from './arama';
import { ALANLAR, TUR, type TesisTuru } from '@/lib/sabitler';
import type { Tesis } from '@/lib/tipler';
import { DISTRICTS } from '@kok/kirsehir-data.js';

export const ILCELER = DISTRICTS.map(d => d.name);
export const doluMu = (v: unknown) => v !== undefined && v !== null && v !== '' && v !== false;
export function alanDegeri(t: Tesis, k: string): unknown { return k === 'year' ? t.yil : t.d?.[k]; }
export function doluluk(t: Tesis) {
  const alanlar = (ALANLAR[t.tur] || []).flatMap(([, a]) => a);
  const dolu = alanlar.filter(([k]) => doluMu(alanDegeri(t, k))).length;
  return { dolu, toplam: alanlar.length, oran: alanlar.length ? dolu / alanlar.length : 0 };
}
export const tesisAdi = (t: Tesis) => `${TUR[t.tur]?.ad || t.tur} · ${t.koy || t.ilce}`;
export const turAdi = (t: TesisTuru) => TUR[t]?.ad || t;
// Son bakım tarihi (alan 'bakim'), yoksa null
export function sonBakim(t: Tesis): string | null { return isoTarih(t.d?.bakim); }
export function csvIndir(ad: string, basliklar: string[], satirlar: (string | number | null | undefined)[][]) {
  const kac = (v: unknown) => { const s = v == null ? '' : String(v); return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const metin = '\ufeff' + [basliklar, ...satirlar].map(r => r.map(kac).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([metin], { type: 'text/csv;charset=utf-8' }));
  a.download = ad; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// Sıradaki tesis kodu (eski programdaki kodSira ile aynı): türün en büyük numarasının bir fazlası.
export function siradakiKod(tur: TesisTuru, tesisler: { kod: string }[]): string {
  const on = `KS-${TUR[tur].on}-`;
  let enb = 0;
  for (const t of tesisler) { const k = String(t.kod || '').toUpperCase(); if (k.startsWith(on)) { const m = k.slice(on.length).match(/^(\d{1,6})$/); if (m) enb = Math.max(enb, +m[1]); } }
  return on + String(enb + 1).padStart(4, '0');
}

/** Tesis arama metni: kod, köy, ilçe, tür, durum, barkod ve not */
export const tesisMetni = (t: Tesis) => onbellekMetin(t, x => [x.kod, x.koy, x.ilce, TUR[x.tur]?.ad, TUR[x.tur]?.tam, x.durum === 'ariza' ? 'arızalı' : x.durum, x.barkod, x.kaynak, x.d?.not, x.yil]);
