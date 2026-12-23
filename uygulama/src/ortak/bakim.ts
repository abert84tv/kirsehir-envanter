// Periyodik bakım durumu (Bakım sayfası ve harita süzgeci aynı hesabı kullanır)
import type { Tesis } from '@/lib/tipler';
import { BAKIM_PERIYOT_GUN } from '@/lib/sabitler';
import { gunFarki } from '@/lib/bicim';
import { sonBakim } from './tesis';
export type BakimDurum = 'gecikmis' | 'yaklasan' | 'guncel' | 'kayityok';
export function bakimDurum(t: Tesis): { durum: BakimDurum; kalan: number | null; sonraki: string | null } {
  const b = sonBakim(t); if (!b) return { durum: 'kayityok', kalan: null, sonraki: null };
  const per = BAKIM_PERIYOT_GUN[t.tur]; const gecen = gunFarki(b) ?? 0; const kalan = per - gecen;
  const s = new Date(b); s.setDate(s.getDate() + per);
  return { durum: kalan < 0 ? 'gecikmis' : kalan <= 30 ? 'yaklasan' : 'guncel', kalan, sonraki: s.toISOString().slice(0, 10) };
}
