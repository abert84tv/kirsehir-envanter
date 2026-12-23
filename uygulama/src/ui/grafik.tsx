// Hafif SVG grafikler: eksen, değer ipucu, açıklama ve ekran okuyucu için tablo karşılığı ile.
import { useState } from 'react';
import { sayi } from '@/lib/bicim';

export interface Dilim { ad: string; deger: number; renk: string; tik?: () => void }
export function CubukGrafik({ veri, birim = '', etiket }: { veri: Dilim[]; birim?: string; etiket: string }) {
  const max = Math.max(1, ...veri.map(v => v.deger));
  return (
    <figure className="cubuk-grafik" aria-label={etiket}>
      {veri.map((v, i) => (
        <button key={v.ad} type="button" className="cubuk-grafik__satir" onClick={v.tik} disabled={!v.tik} style={{ animationDelay: `${i * 40}ms` }}>
          <span className="ad">{v.ad}</span>
          <span className="ray"><span style={{ width: `${(v.deger / max) * 100}%`, background: v.renk }} /></span>
          <span className="deger sayi">{sayi(v.deger)}{birim}</span>
        </button>
      ))}
    </figure>
  );
}
export function HalkaGrafik({ veri, merkez, merkezAlt, etiket, boy = 168 }: { veri: Dilim[]; merkez?: string; merkezAlt?: string; etiket: string; boy?: number }) {
  const [ust, setUst] = useState<number | null>(null);
  const top = veri.reduce((a, v) => a + v.deger, 0) || 1;
  const r = 15.9155, c = 2 * Math.PI * r; let bas = 0;
  return (
    <figure className="halka-grafik">
      <div style={{ position: 'relative', width: boy, height: boy, flex: 'none' }}>
        <svg viewBox="0 0 42 42" width={boy} height={boy} role="img" aria-label={`${etiket}: ${veri.map(v => `${v.ad} ${v.deger}`).join(', ')}`}>
          <circle cx="21" cy="21" r={r} fill="none" stroke="var(--bg-sunken)" strokeWidth="5" />
          {veri.map((v, i) => {
            const uz = (v.deger / top) * c; const el = (
              <circle key={v.ad} cx="21" cy="21" r={r} fill="none" stroke={v.renk} strokeWidth={ust === i ? 6.2 : 5} strokeDasharray={`${Math.max(0, uz - .4)} ${c - Math.max(0, uz - .4)}`} strokeDashoffset={-bas + c / 4}
                style={{ transition: 'stroke-width var(--d)', cursor: v.tik ? 'pointer' : undefined }} onMouseEnter={() => setUst(i)} onMouseLeave={() => setUst(null)} onClick={v.tik} className="halka-dilim" />);
            bas += uz; return el;
          })}
        </svg>
        <div className="halka-grafik__merkez"><b className="sayi">{ust != null ? sayi(veri[ust].deger) : merkez}</b><span>{ust != null ? veri[ust].ad : merkezAlt}</span></div>
      </div>
      <ul className="lejant">
        {veri.map((v, i) => (
          <li key={v.ad} onMouseEnter={() => setUst(i)} onMouseLeave={() => setUst(null)}>
            <button type="button" onClick={v.tik} disabled={!v.tik}><span className="renk" style={{ background: v.renk }} />{v.ad}<span className="sayi">{sayi(v.deger)}</span><span className="oran">%{Math.round((v.deger / top) * 100)}</span></button>
          </li>))}
      </ul>
    </figure>
  );
}
export function CizgiGrafik({ noktalar, birim = '', etiket, yukseklik = 180, renk = 'var(--accent)' }: { noktalar: { x: string; y: number }[]; birim?: string; etiket: string; yukseklik?: number; renk?: string }) {
  const [ust, setUst] = useState<number | null>(null);
  if (!noktalar.length) return null;
  const G = 600, Y = yukseklik, p = { l: 36, r: 12, t: 12, b: 24 };
  const ys = noktalar.map(n => n.y); const max = Math.max(...ys), min = Math.min(0, ...ys); const aralik = max - min || 1;
  const x = (i: number) => p.l + (noktalar.length === 1 ? (G - p.l - p.r) / 2 : (i * (G - p.l - p.r)) / (noktalar.length - 1));
  const y = (v: number) => p.t + (1 - (v - min) / aralik) * (Y - p.t - p.b);
  const yol = noktalar.map((n, i) => `${i ? 'L' : 'M'}${x(i)},${y(n.y)}`).join(' ');
  const alan = `${yol} L${x(noktalar.length - 1)},${Y - p.b} L${x(0)},${Y - p.b} Z`;
  const izgara = [0, .25, .5, .75, 1].map(f => min + f * aralik);
  return (
    <figure className="cizgi-grafik" style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${G} ${Y}`} width="100%" height={Y} preserveAspectRatio="none" role="img" aria-label={etiket} onMouseLeave={() => setUst(null)}>
        <defs><linearGradient id="cg-dol" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={renk} stopOpacity=".22" /><stop offset="1" stopColor={renk} stopOpacity="0" /></linearGradient></defs>
        {izgara.map(v => <g key={v}><line x1={p.l} x2={G - p.r} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" /><text x={p.l - 6} y={y(v) + 4} textAnchor="end" fontSize="10" fill="var(--fg-4)">{sayi(v, 1)}</text></g>)}
        <path d={alan} fill="url(#cg-dol)" />
        <path d={yol} fill="none" stroke={renk} strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" className="cizgi-ciz" />
        {noktalar.map((n, i) => (
          <g key={i}>
            <rect x={x(i) - 14} y={0} width={28} height={Y} fill="transparent" onMouseEnter={() => setUst(i)} />
            <circle cx={x(i)} cy={y(n.y)} r={ust === i ? 5 : 3} fill="var(--surface)" stroke={renk} strokeWidth="2" vectorEffect="non-scaling-stroke" />
            {(noktalar.length <= 12 || i % Math.ceil(noktalar.length / 8) === 0) && <text x={x(i)} y={Y - 6} textAnchor="middle" fontSize="10" fill="var(--fg-4)">{n.x}</text>}
          </g>))}
      </svg>
      {ust != null && <div className="grafik-ipucu" style={{ left: `${(x(ust) / G) * 100}%` }}><b>{sayi(noktalar[ust].y, 2)}{birim}</b><span>{noktalar[ust].x}</span></div>}
      <table className="gizli-erisim"><caption>{etiket}</caption><tbody>{noktalar.map((n, i) => <tr key={i}><th>{n.x}</th><td>{n.y}{birim}</td></tr>)}</tbody></table>
    </figure>
  );
}
