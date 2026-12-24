// Zaman grafiği: birden çok seri aynı zaman ekseninde (kuyu çıkışı ve depo girişi debisi gibi). Ekrana sığacak kadar noktaya seyreltilir.
import { useMemo, useState } from 'react';
import { sayi } from '@/lib/bicim';
import type { Nokta } from './tipler';

export interface ZamanSeri { ad: string; renk: string; noktalar: Nokta[]; basamak?: boolean; kesik?: boolean }
const seyrelt = (s: Nokta[], n = 240) => (s.length <= n ? s : s.filter((_, i) => i % Math.ceil(s.length / n) === 0 || i === s.length - 1));
const saatEt = (t: number, uzun: boolean) => new Date(t).toLocaleString('tr-TR', uzun ? { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' } : { hour: '2-digit', minute: '2-digit' });

export function ZamanGrafik({ seriler, birim = '', etiket, yukseklik = 190, enAz, enCok, bant }: { seriler: ZamanSeri[]; birim?: string; etiket: string; yukseklik?: number; enAz?: number; enCok?: number; bant?: [number, number] }) {
  const [ust, setUst] = useState<number | null>(null);
  const S = useMemo(() => seriler.map(s => ({ ...s, noktalar: seyrelt(s.noktalar) })), [seriler]);
  const hepsi = S.flatMap(s => s.noktalar);
  if (!hepsi.length) return <p style={{ color: 'var(--fg-3)', fontSize: 'var(--fs-sm)' }}>Bu aralıkta ölçüm yok.</p>;
  const G = 640, Y = yukseklik, p = { l: 40, r: 12, t: 10, b: 24 };
  const t0 = Math.min(...hepsi.map(n => n[0])), t1 = Math.max(...hepsi.map(n => n[0]));
  const v0 = enAz ?? Math.min(0, ...hepsi.map(n => n[1])), v1 = enCok ?? (Math.max(...hepsi.map(n => n[1]), bant?.[1] ?? -Infinity) * 1.05 || 1);
  const x = (t: number) => p.l + ((t - t0) / (t1 - t0 || 1)) * (G - p.l - p.r);
  const y = (v: number) => p.t + (1 - (v - v0) / (v1 - v0 || 1)) * (Y - p.t - p.b);
  const yol = (s: ZamanSeri) => s.noktalar.map((n, i) => (i ? (s.basamak ? `H${x(n[0])}V${y(n[1])}` : `L${x(n[0])},${y(n[1])}`) : `M${x(n[0])},${y(n[1])}`)).join('');
  const uzun = t1 - t0 > 36 * 3_600_000;
  const xt = Array.from({ length: 5 }, (_, i) => t0 + (i * (t1 - t0)) / 4);
  const yakin = (t: number) => S.map(s => { let b: Nokta | null = null; for (const n of s.noktalar) { if (n[0] > t) break; b = n; } return b; });
  return (
    <figure className="cizgi-grafik" style={{ position: 'relative', margin: 0 }}>
      <svg viewBox={`0 0 ${G} ${Y}`} width="100%" height={Y} preserveAspectRatio="none" role="img" aria-label={etiket}
        onMouseMove={e => { const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect(); setUst(t0 + ((((e.clientX - r.left) / r.width) * G - p.l) / (G - p.l - p.r)) * (t1 - t0)); }} onMouseLeave={() => setUst(null)}>
        {bant && <rect x={p.l} width={G - p.l - p.r} y={y(bant[1])} height={Math.max(0, y(bant[0]) - y(bant[1]))} fill="var(--ok)" opacity=".08" />}
        {[0, 0.25, 0.5, 0.75, 1].map(f => { const v = v0 + f * (v1 - v0); return <g key={f}><line x1={p.l} x2={G - p.r} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" /><text x={p.l - 6} y={y(v) + 4} textAnchor="end" fontSize="10" fill="var(--fg-4)">{sayi(v, v1 - v0 < 5 ? 1 : 0)}</text></g>; })}
        {xt.map((t, k) => <text key={t} x={x(t)} y={Y - 6} textAnchor={k === 0 ? 'start' : k === xt.length - 1 ? 'end' : 'middle'} fontSize="10" fill="var(--fg-4)">{saatEt(t, uzun)}</text>)}
        {S.map(s => <path key={s.ad} d={yol(s)} fill="none" stroke={s.renk} strokeWidth="2" strokeDasharray={s.kesik ? '5 4' : undefined} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />)}
        {ust != null && <line x1={x(ust)} x2={x(ust)} y1={p.t} y2={Y - p.b} stroke="var(--fg-4)" vectorEffect="non-scaling-stroke" />}
      </svg>
      <div style={{ display: 'flex', gap: 'var(--s-4)', flexWrap: 'wrap', fontSize: 'var(--fs-xs)', color: 'var(--fg-3)' }}>
        {S.map(s => <span key={s.ad} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 14, height: 0, borderTop: `2px ${s.kesik ? 'dashed' : 'solid'} ${s.renk}` }} />{s.ad}</span>)}
        {bant && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 14, height: 8, background: 'color-mix(in srgb, var(--ok) 20%, transparent)' }} />İstenen aralık</span>}
      </div>
      {ust != null && <div className="grafik-ipucu" style={{ left: `${(x(ust) / G) * 100}%` }}><span>{saatEt(ust, true)}</span>{yakin(ust).map((n, i) => n && <b key={i} style={{ color: S[i].renk }}>{S[i].ad}: {sayi(n[1], 2)} {birim}</b>)}</div>}
    </figure>
  );
}
/** Küçük doluluk göstergesi (liste satırında) */
export function DolulukCubugu({ yuzde }: { yuzde: number | null }) {
  if (yuzde == null) return <span style={{ color: 'var(--fg-4)' }}>—</span>;
  const renk = yuzde < 15 ? 'var(--danger)' : yuzde < 40 ? 'var(--warn, #f2a600)' : 'var(--t-depo, var(--accent))';
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 110 }}><span className="ilerleme" style={{ flex: 1, minWidth: 60 }}><span style={{ width: `${Math.max(2, Math.min(100, yuzde))}%`, background: renk }} /></span><span className="sayi" style={{ fontSize: 'var(--fs-sm)' }}>%{Math.round(yuzde)}</span></span>;
}
