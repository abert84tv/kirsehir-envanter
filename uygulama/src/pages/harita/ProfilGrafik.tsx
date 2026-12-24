// Hat kesiti yükseklik profili: üzerinde gezinince (ya da parmakla kaydırınca) o noktanın mesafesi, kotu ve eğimi görünür,
// harita üzerinde aynı yer işaretlenir. İki yere dokununca aradaki mesafe, kot farkı ve ortalama eğim hesaplanır.
// Altındaki tabloda çizilen her iki nokta arasındaki kot farkı ve eğim yazar.
import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Dugme } from '@/ui/temel';
import { uzunluk, uzunlukYaz } from '@/ortak/hat';
import type { Ornek } from '@/ortak/kesit';

type H = Ornek & { h: number };
const kot = (v: number) => `${v.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m`;
const egim = (dh: number, dd: number) => (dd > 0 ? `%${((dh / dd) * 100).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}` : '–');
const isaretli = (v: number) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m`;

/** Mesafeye göre kot (iki örnek arası doğrusal) */
function kotBul(h: H[], d: number): number { if (d <= h[0].d) return h[0].h; for (let i = 1; i < h.length; i++) if (h[i].d >= d) { const t = (d - h[i - 1].d) / Math.max(h[i].d - h[i - 1].d, 1e-9); return h[i - 1].h + (h[i].h - h[i - 1].h) * t; } return h[h.length - 1].h; }

export function ProfilGrafik({ o, noktalar, imlec }: { o: Ornek[]; noktalar: [number, number][]; imlec?: (p: [number, number] | null) => void }) {
  const h = useMemo(() => o.filter(x => x.h != null) as H[], [o]);
  const kap = useRef<HTMLDivElement>(null);
  const [en, setEn] = useState(340);
  const [ust, setUst] = useState<number | null>(null); // gezinilen örnek
  const [a, setA] = useState<number | null>(null), [b, setB] = useState<number | null>(null); // ölçülen iki yer (mesafe)
  useEffect(() => { const el = kap.current; if (!el) return; const r = new ResizeObserver(([e]) => setEn(Math.max(260, Math.round(e.contentRect.width)))); r.observe(el); return () => r.disconnect(); }, []);
  useEffect(() => { setA(null); setB(null); setUst(null); }, [o]);
  // Çizilen noktaların güzergâh üzerindeki mesafesi
  const kirik = useMemo(() => { let d = 0; return noktalar.map((p, i) => { if (i) d += uzunluk([noktalar[i - 1], p]); return d; }); }, [noktalar]);
  if (h.length < 2) return null;
  const Y = 190, P = { l: 46, r: 10, t: 12, b: 26 };
  const dMax = h[h.length - 1].d || 1, hMin = Math.min(...h.map(x => x.h)), hMax = Math.max(...h.map(x => x.h));
  const pay = Math.max((hMax - hMin) * 0.12, 2), lo = hMin - pay, hi = hMax + pay;
  const W = en - P.l - P.r, H_ = Y - P.t - P.b;
  const x = (d: number) => P.l + (d / dMax) * W, y = (v: number) => P.t + (1 - (v - lo) / (hi - lo)) * H_;
  const yol = h.map((p, i) => `${i ? 'L' : 'M'}${x(p.d).toFixed(1)},${y(p.h).toFixed(1)}`).join(' ');
  const enYakin = (cx: number) => { const d = ((cx - P.l) / W) * dMax; let k = 0; for (let i = 1; i < h.length; i++) if (Math.abs(h[i].d - d) < Math.abs(h[k].d - d)) k = i; return k; };
  const konum = (e: React.PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(); return enYakin(e.clientX - r.left); };
  const gez = (i: number | null) => { setUst(i); imlec?.(i == null ? null : [h[i].lat, h[i].lon]); };
  const sec = (i: number) => { if (a == null || b != null) { setA(i); setB(null); } else setB(i); };
  const yerel = (i: number) => { const j = Math.min(h.length - 1, i + 1), k = Math.max(0, i - 1); return egim(h[j].h - h[k].h, h[j].d - h[k].d); };
  const izgara = [0, .25, .5, .75, 1].map(f => lo + (hi - lo) * f);
  const ab = a != null && b != null ? [Math.min(a, b), Math.max(a, b)] : null;
  const p = ust != null ? h[ust] : null;
  const kutuX = p ? Math.min(Math.max(x(p.d) - 80, P.l), en - P.r - 160) : 0;
  return (
    <div className="profil" ref={kap}>
      <svg width={en} height={Y} role="img" aria-label={`Yükseklik profili: ${Math.round(hMin)} ile ${Math.round(hMax)} metre arası, ${uzunlukYaz(dMax)}. Üzerinde gezinince kot görünür.`}
        style={{ touchAction: 'pan-y', display: 'block', cursor: 'crosshair' }}
        onPointerMove={e => gez(konum(e))} onPointerDown={e => gez(konum(e))} onPointerLeave={() => gez(null)} onClick={e => sec(enYakin(e.clientX - e.currentTarget.getBoundingClientRect().left))}>
        {izgara.map(v => <g key={v}><line x1={P.l} x2={en - P.r} y1={y(v)} y2={y(v)} stroke="var(--border)" /><text x={P.l - 6} y={y(v) + 4} textAnchor="end" className="eksen-yazi">{Math.round(v)}</text></g>)}
        {[0, .5, 1].map(f => <text key={f} x={x(dMax * f)} y={Y - 8} textAnchor={f === 0 ? 'start' : f === 1 ? 'end' : 'middle'} className="eksen-yazi">{uzunlukYaz(dMax * f)}</text>)}
        {ab && <rect x={x(h[ab[0]].d)} y={P.t} width={Math.max(1, x(h[ab[1]].d) - x(h[ab[0]].d))} height={H_} fill="color-mix(in srgb, var(--s1) 14%, transparent)" />}
        <path d={`${yol} L${x(dMax)},${P.t + H_} L${P.l},${P.t + H_} Z`} fill="color-mix(in srgb, var(--s2) 16%, transparent)" />
        <path d={yol} fill="none" stroke="var(--s2)" strokeWidth={2} strokeLinejoin="round" />
        {kirik.map((d, i) => { const v = kotBul(h, d); return <g key={i}><line x1={x(d)} x2={x(d)} y1={y(v)} y2={P.t + H_} stroke="var(--fg-4)" strokeDasharray="2 3" /><circle cx={x(d)} cy={y(v)} r={4} fill="var(--surface)" stroke="var(--s2)" strokeWidth={2} />{kirik.length <= 14 && <text x={x(d)} y={y(v) - 8} textAnchor="middle" className="eksen-yazi">{i + 1}</text>}</g>; })}
        {[a, b].map((i, k) => i != null && <g key={k}><line x1={x(h[i].d)} x2={x(h[i].d)} y1={P.t} y2={P.t + H_} stroke="var(--s1)" strokeWidth={1.5} /><text x={x(h[i].d) + 4} y={P.t + 10} className="eksen-yazi" style={{ fill: 'var(--s1)', fontWeight: 600 }}>{k ? 'B' : 'A'}</text></g>)}
        {p && <g pointerEvents="none">
          <line x1={x(p.d)} x2={x(p.d)} y1={P.t} y2={P.t + H_} stroke="var(--fg-3)" strokeDasharray="3 3" />
          <circle cx={x(p.d)} cy={y(p.h)} r={5} fill="var(--s2)" stroke="var(--surface)" strokeWidth={2} />
          <rect x={kutuX} y={P.t + 2} width={160} height={46} rx={6} fill="var(--surface)" stroke="var(--border)" />
          <text x={kutuX + 8} y={P.t + 19} className="profil-ipucu" style={{ fontWeight: 600 }}>{kot(p.h)}</text>
          <text x={kutuX + 8} y={P.t + 37} className="profil-ipucu">{uzunlukYaz(p.d)} · eğim {yerel(ust!)}</text>
        </g>}
      </svg>
      <p className="profil-not" aria-live="polite">
        {p ? <>Mesafe <b>{uzunlukYaz(p.d)}</b> · arazi kotu <b>{kot(p.h)}</b> · başlangıca göre <b>{isaretli(p.h - h[0].h)}</b></>
          : ab ? null : a != null ? 'İkinci yere dokunun; aradaki kot farkı hesaplanır.' : 'Profilin üzerinde gezinin; iki yere dokunarak aradaki kot farkını ölçün.'}
      </p>
      {ab && <div className="profil-olcum">
        <span><small>A → B mesafe</small><b className="sayi">{uzunlukYaz(h[ab[1]].d - h[ab[0]].d)}</b></span>
        <span><small>Kot farkı</small><b className="sayi">{isaretli(h[ab[1]].h - h[ab[0]].h)}</b></span>
        <span><small>Ortalama eğim</small><b className="sayi">{egim(h[ab[1]].h - h[ab[0]].h, h[ab[1]].d - h[ab[0]].d)}</b></span>
        <Dugme boy="kucuk" tur="sade" ikon={<X />} onClick={() => { setA(null); setB(null); }}>Temizle</Dugme>
      </div>}
      {kirik.length > 1 && <div className="tablo-kap profil-tablo"><table className="tablo">
        <caption className="sr-only">Çizilen noktalar arası kot farkı ve eğim</caption>
        <thead><tr><th>Noktalar</th><th className="sag">Mesafe</th><th className="sag">Kot</th><th className="sag">Fark</th><th className="sag">Eğim</th></tr></thead>
        <tbody>{kirik.slice(1).map((d, i) => { const d0 = kirik[i], k0 = kotBul(h, d0), k1 = kotBul(h, d); return (
          <tr key={i} onMouseEnter={() => imlec?.(noktalar[i + 1])} onMouseLeave={() => imlec?.(null)}>
            <td>{i + 1} → {i + 2}</td><td className="sag sayi">{uzunlukYaz(d - d0)}</td><td className="sag sayi">{Math.round(k0)} → {Math.round(k1)}</td>
            <td className="sag sayi">{isaretli(k1 - k0)}</td><td className="sag sayi">{egim(k1 - k0, d - d0)}</td></tr>); })}</tbody></table></div>}
    </div>
  );
}
