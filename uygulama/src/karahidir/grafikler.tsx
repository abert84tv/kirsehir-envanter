// Karahıdır grafikleri: göstergeler, depo başına doluluk grafiği, su/pompa/enerji sütunları ve saat-gün haritası.
import { useState } from 'react';
import { RaporGrafikGorunum, RaporTabloGorunum } from '@/ui/rapor';
import { aralikGun, gunStr, type Aralik } from '@/lib/rapor';
import { sayi } from '@/lib/bicim';
import { dilimler, gunHaritasi, karahidirRaporu, ozetle, seviye, DEPOLAR, type Dilim, type Toplam } from './rapor';
import { VARSAYILAN, type Gecmis } from './model';

const GUNLER = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
/** Aynı uzunlukta bir önceki dönem */
export function oncekiDonem(a: Aralik): Aralik {
  const n = aralikGun(a), b = new Date(a.bas + 'T12:00'), s = new Date(a.bas + 'T12:00');
  b.setDate(b.getDate() - n); s.setDate(s.getDate() - 1);
  return { bas: gunStr(b), son: gunStr(s) };
}

/** Bir önceki döneme göre fark; yon: artış 1, azalış -1, yok 0 */
export function farkMetni(simdi: number, once: number, veriVar: boolean): { metin: string; yon: -1 | 0 | 1 } {
  if (!veriVar) return { metin: 'önceki dönem yok', yon: 0 };
  if (!(once > 0)) return simdi > 0 ? { metin: 'önceki dönemde hiç yoktu', yon: 1 } : { metin: 'önceki dönemle aynı', yon: 0 };
  const f = Math.round(((simdi - once) / once) * 100);
  return f ? { metin: `${f > 0 ? '▲' : '▼'} %${Math.abs(f)} önceki döneme göre`, yon: f > 0 ? 1 : -1 } : { metin: 'önceki dönemle aynı', yon: 0 };
}

function Gosterge({ ad, deger, birim, once, simdi, veriVar, artisIyi }: { ad: string; deger: string; birim: string; once: number; simdi: number; veriVar: boolean; artisIyi: boolean | null }) {
  const f = farkMetni(simdi, once, veriVar);
  const ton = !f.yon || artisIyi == null ? 'var(--fg-3)' : (f.yon > 0) === artisIyi ? 'var(--ok)' : 'var(--danger)';
  return (
    <div className="kart gosterge">
      <span className="gosterge__ust">{ad}</span>
      <span className="gosterge__deger sayi">{deger}<small> {birim}</small></span>
      <span style={{ fontSize: 'var(--fs-xs)', color: ton }}>{f.metin}</span>
    </div>);
}

function Gostergeler({ t, o }: { t: Toplam; o: Toplam }) {
  const v = o.saat > 0;
  return (
    <div className="kh-gostergeler" data-testid="kh-gostergeler">
      <Gosterge veriVar={v} ad="Pompalanan su" deger={sayi(t.basilan)} birim="m³" simdi={t.basilan} once={o.basilan} artisIyi={null} />
      <Gosterge veriVar={v} ad="Köye verilen" deger={sayi(t.koy)} birim="m³" simdi={t.koy} once={o.koy} artisIyi={null} />
      <Gosterge veriVar={v} ad="Pompa çalışması" deger={sayi(t.pompaSaat, 1)} birim="saat" simdi={t.pompaSaat} once={o.pompaSaat} artisIyi={null} />
      <Gosterge veriVar={v} ad="Enerji" deger={sayi(t.kwh)} birim="kWh" simdi={t.kwh} once={o.kwh} artisIyi={false} />
      <Gosterge veriVar={v} ad="Birim enerji" deger={t.kwhM3.toFixed(2).replace('.', ',')} birim="kWh/m³" simdi={t.kwhM3} once={o.kwhM3} artisIyi={false} />
      <Gosterge veriVar={v} ad="Su verilemeyen" deger={sayi(t.kesintiSaat)} birim="saat" simdi={t.kesintiSaat} once={o.kesintiSaat} artisIyi={false} />
    </div>);
}

/** Tek depo: en az–en çok bandı, ortalama çizgisi ve pompa eşikleri. Dikey eksen her depoda aynı (0–100 %). */
function SeviyeGrafik({ ad, D, k, esikler }: { ad: string; D: Dilim[]; k: 'top' | 'd1' | 'd2' | 'd3'; esikler: { v: number; ad: string }[] }) {
  const [ust, setUst] = useState<number | null>(null);
  const v = D.map(d => seviye(d.saatler, k)), n = v.length;
  const G = 420, Y = 170, p = { l: 34, r: 10, t: 8, b: 22 }, W = G - p.l - p.r, H = Y - p.t - p.b;
  const x = (i: number) => p.l + (n < 2 ? W / 2 : (W * i) / (n - 1)), y = (s: number) => p.t + H - (H * s) / 100;
  const cizgi = (f: (s: (typeof v)[number]) => number) => v.map((s, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(f(s)).toFixed(1)}`).join(' ');
  const bant = `${cizgi(s => s.cok)} ${v.map((_, i) => `L${x(n - 1 - i).toFixed(1)},${y(v[n - 1 - i].az).toFixed(1)}`).join(' ')} Z`;
  const enAz = n ? Math.min(...v.map(s => s.az)) : 0, ort = n ? v.reduce((a, s) => a + s.ort, 0) / n : 0;
  const adim = Math.max(1, Math.ceil(n / 5));
  return (
    <figure className="kart rapor-grafik">
      <figcaption className="rapor-grafik__ust"><b>{ad}</b><span style={{ fontSize: 'var(--fs-xs)', color: 'var(--fg-2)' }}>ortalama %{Math.round(ort)} · en düşük <b style={{ color: enAz < 15 ? 'var(--danger)' : 'var(--fg)' }}>%{Math.round(enAz)}</b></span></figcaption>
      {n ? <div className="rapor-eksenli" onMouseLeave={() => setUst(null)}>
        <svg viewBox={`0 0 ${G} ${Y}`} style={{ width: '100%', height: 'auto' }} role="img" aria-label={`${ad} doluluğu: ortalama yüzde ${Math.round(ort)}, en düşük yüzde ${Math.round(enAz)}`}>
          {[0, 25, 50, 75, 100].map(s => <g key={s}><line x1={p.l} x2={G - p.r} y1={y(s)} y2={y(s)} stroke="var(--border)" /><text x={p.l - 5} y={y(s) + 4} textAnchor="end" className="eksen-yazi">%{s}</text></g>)}
          {esikler.map(e => <g key={e.ad}><line x1={p.l} x2={G - p.r} y1={y(e.v)} y2={y(e.v)} stroke="var(--fg-3)" strokeDasharray="4 4" /><text x={G - p.r - 2} y={y(e.v) - 3} textAnchor="end" className="eksen-yazi">{e.ad}</text></g>)}
          <path d={bant} fill="var(--s1)" opacity=".18" />
          <path d={cizgi(s => s.ort)} fill="none" stroke="var(--s1)" strokeWidth="2" strokeLinejoin="round" />
          {D.map((d, i) => (i % adim ? null : <text key={i} x={Math.min(G - 34, Math.max(p.l + 12, x(i)))} y={Y - 6} textAnchor="middle" className="eksen-yazi">{d.ad.length > 10 ? d.ad.slice(0, 6) : d.ad}</text>))}
          {ust != null && <><line x1={x(ust)} x2={x(ust)} y1={p.t} y2={p.t + H} stroke="var(--fg-4)" strokeDasharray="3 3" /><circle cx={x(ust)} cy={y(v[ust].ort)} r="4" fill="var(--surface)" stroke="var(--s1)" strokeWidth="2" /></>}
          {D.map((_, i) => <rect key={i} x={x(i) - W / n / 2} y={0} width={W / n} height={Y} fill="transparent" onMouseEnter={() => setUst(i)} onClick={() => setUst(i)} />)}
        </svg>
        {ust != null && <div className="grafik-ipucu" style={{ left: `${(x(ust) / G) * 100}%` }}><span>{D[ust].ad}</span><b>ortalama %{Math.round(v[ust].ort)}</b><b>en az %{Math.round(v[ust].az)} · en çok %{Math.round(v[ust].cok)}</b></div>}
      </div> : <p className="rapor-grafik__bos">Bu dönemde kayıt yok.</p>}
    </figure>);
}

function SaatHaritasi({ g, a }: { g: Gecmis; a: Aralik }) {
  const [ust, setUst] = useState<[number, number] | null>(null);
  const h = gunHaritasi(g.saatler, a);
  const renk = (v: number | null) => (v == null ? 'transparent' : `color-mix(in srgb, var(--s1) ${Math.round(v * 100)}%, var(--bg-sunken))`);
  const metin = (gi: number, s: number) => `${GUNLER[gi]} ${String(s).padStart(2, '0')}:00 · ${h[gi][s] == null ? 'veri yok' : `saatin %${Math.round(h[gi][s]! * 100)}’inde çalışmış`}`;
  return (
    <figure className="kart rapor-grafik">
      <figcaption className="rapor-grafik__ust"><b>Pompa hangi saatlerde çalışıyor</b><span style={{ fontSize: 'var(--fs-xs)', color: 'var(--fg-2)' }} aria-live="polite">{ust ? metin(ust[0], ust[1]) : 'Koyu kutu: pompa o saatte daha çok çalışmış'}</span></figcaption>
      <div className="kh-harita" role="img" aria-label="Pompa hangi saatlerde çalışıyor: haftanın günü ve saate göre çalışma oranı" onMouseLeave={() => setUst(null)}>
        {GUNLER.map((gun, gi) => <div key={gun} className="kh-harita__satir"><span>{gun}</span>{h[gi].map((v, s) => <i key={s} style={{ background: renk(v) }} title={metin(gi, s)} onMouseEnter={() => setUst([gi, s])} onClick={() => setUst([gi, s])} />)}</div>)}
        <div className="kh-harita__satir kh-harita__eksen"><span />{Array.from({ length: 24 }, (_, s) => <small key={s}>{s % 6 ? '' : s}</small>)}</div>
      </div>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 'var(--fs-xs)', color: 'var(--fg-3)' }}>%0{[0, .25, .5, .75, 1].map(v => <i key={v} style={{ width: 16, height: 10, borderRadius: 2, background: renk(v) }} />)}%100</div>
    </figure>);
}

export function Grafikler({ g, a }: { g: Gecmis; a: Aralik }) {
  const D = dilimler(g.saatler, a), t = ozetle(g.saatler, a), once = ozetle(g.saatler, oncekiDonem(a));
  const su = karahidirRaporu('su', g, a), pompa = karahidirRaporu('pompa', g, a), olay = karahidirRaporu('olay', g, a);
  const esik = { top: [{ v: VARSAYILAN.toplamaDurYuzde, ad: 'pompa korunur' }], d2: [{ v: VARSAYILAN.pompaDurYuzde, ad: 'pompa durur' }, { v: VARSAYILAN.pompaKalkYuzde, ad: 'pompa çalışır' }], d1: [], d3: [] };
  return (
    <div className="rapor-gorunum">
      <Gostergeler t={t} o={once} />
      <div className="rapor-grafikler">
        {DEPOLAR.map(([k, ad]) => <div key={k}><SeviyeGrafik ad={ad} D={D} k={k} esikler={esik[k]} /></div>)}
        <div className="tam">{su.grafikler?.[0] ? <RaporGrafikGorunum g={su.grafikler[0]} /> : null}</div>
        {pompa.grafikler?.map(x => <div key={x.baslik}><RaporGrafikGorunum g={x} /></div>)}
        <div className="tam"><SaatHaritasi g={g} a={a} /></div>
      </div>
      <RaporTabloGorunum t={olay.tablolar[0]} />
      <p className="rapor-dipnot">{su.dipnot}</p>
    </div>);
}
