// Periyodik bakım durumu (Bakım sayfası ve harita süzgeci aynı hesabı kullanır)
import type { SahaNotu, Tesis } from '@/lib/tipler';
import { BAKIM_PERIYOT_GUN } from '@/lib/sabitler';
import { gunFarki, isoTarih } from '@/lib/bicim';
import { sonBakim } from './tesis';
export type BakimDurum = 'gecikmis' | 'yaklasan' | 'guncel' | 'kayityok';
export function bakimDurum(t: Tesis): { durum: BakimDurum; kalan: number | null; sonraki: string | null } {
  const b = sonBakim(t); if (!b) return { durum: 'kayityok', kalan: null, sonraki: null };
  const per = BAKIM_PERIYOT_GUN[t.tur]; const gecen = gunFarki(b) ?? 0; const kalan = per - gecen;
  const s = new Date(b); s.setDate(s.getDate() + per);
  return { durum: kalan < 0 ? 'gecikmis' : kalan <= 30 ? 'yaklasan' : 'guncel', kalan, sonraki: s.toISOString().slice(0, 10) };
}

// Yapılan bakımlar tesisin saha notlarında “BAKIM gg.aa.yyyy — iş · …” biçiminde durur (eski programla ortak).
const trTarih = (iso: string) => iso.slice(0, 10).split('-').reverse().join('.');
export const bakimNotuMu = (metin: string) => metin.startsWith('BAKIM ');
export const bakimNotu = (iso: string, is: string, malzeme?: string) =>
  `BAKIM ${trTarih(iso)} — ${is.trim()}${malzeme?.trim() ? ` · Malzeme: ${malzeme.trim()}` : ''}`;
export function bakimKayitlari(notlar: SahaNotu[]) {
  return notlar.filter(n => bakimNotuMu(n.metin || '')).map(n => {
    const [ilk, ...ek] = n.metin.slice(6).split(' · ');
    const [gun, ...is] = ilk.split(' — ');
    return { id: n.id, tarih: isoTarih(gun) || String(n.yazildi).slice(0, 10), is: is.join(' — '), ek: ek.join(' · '), yazan: n.yazan };
  }).sort((a, b) => b.tarih.localeCompare(a.tarih));
}
