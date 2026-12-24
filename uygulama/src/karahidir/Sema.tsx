// Karahıdır sisteminin yandan kesiti (2B). Yükseklikler arazi kotuyla orantılıdır; yatay mesafeler ölçekli değildir.
// Resim olduğu için renkleri temadan bağımsızdır; gökyüzü benzetim saatine göre gece/gündüz olur.
import { sayi } from '@/lib/bicim';
import { gunIsigi } from './yerel';
import type { Canli } from './canli';

export interface Kotlar { toplama: number; d2: number; d1: number; d3: number }
/** kot alınamadıysa yalnız çizim için kullanılan göreli yükseklikler */
const TASLAK: Kotlar = { toplama: 0, d2: 71, d1: 38, d3: 6 };
const SU = '#2f8fe8', SU_ACIK = '#d8efff', BORU = '#173b66', KOYU = '#10233a', SOLUK = '#4b5a70', OK = '#0f8a46', KOTU = '#c62828';
type N = [number, number];
const yol = (n: N[]) => n.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1].toFixed(1)}`).join(' ');

export function Sema({ c, kot, terfiM, dar }: { c: Canli; kot: Kotlar | null; terfiM: number; dar?: boolean }) {
  const W = dar ? 430 : 920, H = dar ? 660 : 480, k = kot || TASLAK;
  const enAz = Math.min(k.toplama, k.d1, k.d3), ara = Math.max(20, Math.max(k.d2, k.d1) - enAz);
  const Yalt = dar ? 540 : 380, Yust = dar ? 190 : 150;
  const y = (h: number) => Yalt - ((h - enAz) / ara) * (Yalt - Yust);
  const x = dar ? { toplama: 62, d2: 172, d1: 280, d3: 368, koy: 368 } : { toplama: 140, d2: 430, d1: 640, d3: 770, koy: 865 };
  const yt = y(k.toplama), y2 = y(k.d2), y1 = y(k.d1), y3 = y(k.d3);
  const genis = dar ? 56 : 80, boy = dar ? 50 : 66;
  const arazi: N[] = [[0, yt + 6], [x.toplama + 40, yt], [x.toplama + (x.d2 - x.toplama) * .35, yt - (yt - y2) * .2], [x.toplama + (x.d2 - x.toplama) * .7, yt - (yt - y2) * .72],
    [x.d2 - genis * .6, y2], [x.d2 + genis * .6, y2], [x.d1 - genis * .6, y1], [x.d1 + genis * .6, y1], [x.d3 - genis * .6, y3], [x.d3 + genis * .6, y3], [W, y3 + 14]];
  const zemin = `${yol(arazi)} L${W} ${H} L0 ${H} Z`;
  const gunduz = gunIsigi(c.t), gece = gunduz < .5;
  const tankW = dar ? 92 : 130, tankH = dar ? 74 : 96, tx = x.toplama - tankW / 2;
  const suT = (tankH - 8) * c.top / 100;
  /** kuyunun dibi: zeminin altında */
  const kd = yt + (dar ? 48 : 32);
  const kaynak: N[] = [[0, yt - 12], [tx * .5, yt + 12], [tx + 6, yt + 12]];
  const terfi: N[] = [[x.toplama, kd - tankH + 30], [x.toplama, yt - tankH - 14], [tx + tankW + 14, yt - tankH - 14], [tx + tankW + 14, yt + 14], ...arazi.slice(2, 4).map(p => [p[0], p[1] + 14] as N), [x.d2 - genis * .75, y2 + 14], [x.d2 - genis * .75, y2 - boy * .8], [x.d2 - genis / 2 + 4, y2 - boy * .8]];
  const isale1: N[] = [[x.d2 + genis / 2 - 2, y2 - 14], [x.d2 + genis * .72, y2 - 14], [x.d2 + genis * .72, y2 + 12], [x.d1 - genis * .8, y1 + 12], [x.d1 - genis * .8, y1 - boy * .7], [x.d1 - genis / 2 + 4, y1 - boy * .7]];
  const isale3: N[] = [[x.d2 + 6, y2], [x.d2 + 6, y2 + 30], [x.d1 - genis * .2, y1 + 30], [x.d3 - genis * .8, y3 + 16], [x.d3 - genis * .8, y3 - boy * .6], [x.d3 - genis / 2 + 4, y3 - boy * .6]];
  const koyY = Math.min(y3 + (dar ? 62 : 56), H - 82);
  const sebeke1: N[] = [[x.d1 + genis / 2 - 2, y1 - 10], [x.d1 + genis * .66, y1 - 10], [x.d1 + genis * .66, koyY - 4], [dar ? x.koy - 80 : x.koy - 40, koyY - 4]];
  const sebeke3: N[] = [[x.d3 + genis / 2 - 2, y3 - 10], [x.d3 + genis * .62, y3 - 10], [x.d3 + genis * .62, koyY + 4], [dar ? x.koy - 80 : x.koy - 40, koyY + 4]];
  const punto = dar ? 12.5 : 12;

  const boru = (n: N[], w: number, ad: string, akar: boolean) => <g>
    <path d={yol(n)} fill="none" stroke={BORU} strokeWidth={w} strokeLinejoin="round" />
    <path d={yol(n)} fill="none" stroke={SU} strokeWidth={w * .6} strokeLinejoin="round" />
    <path data-hat={ad} d={yol(n)} fill="none" stroke={SU_ACIK} strokeWidth={w * .34} strokeLinejoin="round" opacity={akar ? 1 : 0} className={akar ? 'akis' : undefined} />
  </g>;
  /** Okunur etiket: beyaz kutu */
  const kutu = (cx: number, ust: number, satirlar: { m: string; k?: boolean; r?: string }[]) => {
    const p = (s: { k?: boolean }) => (s.k ? punto - 1.5 : punto);
    const w = Math.max(...satirlar.map(s => s.m.length * p(s) * (s.k ? .53 : .6))) + 14, bx = Math.min(W - w - 3, Math.max(3, cx - w / 2));
    return <g><rect x={bx} y={ust} width={w} height={satirlar.length * 15 + 8} rx="6" fill="#fff" opacity=".95" />
      {satirlar.map((s, i) => <text key={i} x={bx + w / 2} y={ust + (i + 1) * 15} fontSize={p(s)} fontWeight={s.k ? 500 : 700} textAnchor="middle" fill={s.r || (s.k ? SOLUK : KOYU)}>{s.m}</text>)}</g>;
  };
  const depo = (cx: number, taban: number, v: number, ad: string, alt: string) => {
    const h = (boy - 10) * v / 100, sx = cx - genis / 2;
    return <g>
      <rect x={sx - 6} y={taban - 3} width={genis + 12} height="8" fill="#7d858d" />
      <rect x={sx} y={taban - boy} width={genis} height={boy - 2} fill="#eef2f5" />
      <rect x={sx + 3} y={taban - 3 - h} width={genis - 6} height={h} fill={v < 15 ? '#e5484d' : 'url(#kh-su)'} opacity=".92" />
      {h > 4 && <path d={`M${sx + 3} ${taban - 3 - h} q${(genis - 6) / 8} -3.4 ${(genis - 6) / 4} 0 t${(genis - 6) / 4} 0 t${(genis - 6) / 4} 0 t${(genis - 6) / 4} 0`} fill="none" stroke={SU_ACIK} strokeWidth="2" className="dalga" />}
      <path d={`M${sx} ${taban - boy} V${taban - 2} H${sx + genis} V${taban - boy}`} fill="none" stroke="#98a2ac" strokeWidth="5" />
      <rect x={sx - 5} y={taban - boy - 7} width={genis + 10} height="8" rx="2" fill="#aeb7c0" />
      <text x={cx} y={taban - boy / 2 + 4} fontSize={dar ? 14 : 16} fontWeight="800" textAnchor="middle" fill={KOYU} stroke="#fff" strokeWidth="3" paintOrder="stroke">{`%${Math.round(v)}`}</text>
      {kutu(cx, taban - boy - (dar ? 44 : 46), [{ m: ad }, { m: alt, k: true }])}
    </g>;
  };
  const ev = (ex: number, ey: number, i: number) => <g key={i} transform={`translate(${ex} ${ey})`}>
    <path d="M-2 2 L10 -9 L22 2 Z" fill={i % 2 ? '#a3452f' : '#bd5a3c'} /><rect y="1" width="20" height="14" fill={i % 2 ? '#f2ecdf' : '#e6d9bf'} />
    <rect x="3" y="4" width="4" height="4" fill={gece ? '#ffd36b' : '#587894'} /><rect x="12" y="5" width="5" height="10" fill="#6b4a2f" />
  </g>;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={c.durdu ? 'sema sema--durdu' : 'sema'} role="img" data-testid="kh-sema" data-gece={gece ? '1' : '0'}
      aria-label={`Karahıdır kesiti. Pompa ${c.pompa ? 'çalışıyor' : 'duruyor'}; DEP-0002 yüzde ${Math.round(c.d2)}, DEP-0001 yüzde ${Math.round(c.d1)}, DEP-0003 yüzde ${Math.round(c.d3)} dolu.`}
      style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 'var(--r-lg)', fontFamily: 'inherit' }}>
      <defs>
        <linearGradient id="kh-gok" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={gece ? '#0c1a36' : '#6fb1e8'} /><stop offset="1" stopColor={gece ? '#31456a' : '#e3f2fb'} /></linearGradient>
        <linearGradient id="kh-toprak" gradientUnits="userSpaceOnUse" x1="0" y1={y2} x2="0" y2={H}><stop offset="0" stopColor="#b98a58" /><stop offset=".5" stopColor="#8f6842" /><stop offset="1" stopColor="#4f3a2a" /></linearGradient>
        <linearGradient id="kh-su" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7cc4ff" /><stop offset="1" stopColor="#1565c0" /></linearGradient>
        <linearGradient id="kh-celik" x1="0" x2="1"><stop offset="0" stopColor="#7d8a98" /><stop offset=".35" stopColor="#eef3f7" /><stop offset="1" stopColor="#66727f" /></linearGradient>
        <pattern id="kh-tas" width="46" height="30" patternUnits="userSpaceOnUse"><ellipse cx="8" cy="7" rx="4" ry="2.6" fill="#fff" opacity=".13" /><ellipse cx="31" cy="21" rx="6" ry="3.4" fill="#000" opacity=".12" /><circle cx="40" cy="6" r="1.6" fill="#000" opacity=".16" /></pattern>
      </defs>
      <rect width={W} height={H} fill="url(#kh-gok)" />
      {gece ? <g><circle cx={W * .08} cy="40" r="12" fill="#eef2ff" /><circle cx={W * .08 + 5} cy="36" r="11" fill="#132242" />{[.2, .34, .52, .63, .78, .9].map((p, i) => <circle key={p} cx={W * p} cy={18 + (i * 31) % 60} r="1.2" fill="#fff" />)}</g>
        : <g><circle cx={W * .08} cy="42" r="20" fill="#fff3b0" opacity=".45" /><circle cx={W * .08} cy="42" r="12" fill="#ffd84d" /><g fill="#fff" opacity=".85"><ellipse cx={W * .66} cy="44" rx="30" ry="9" /><ellipse cx={W * .66 + 16} cy="36" rx="17" ry="10" /></g></g>}
      <path d={`M0 ${yt - 90} C${W * .2} ${y2 - 10} ${W * .34} ${yt - 60} ${W * .55} ${y2 + 30} S${W * .85} ${y1 - 60} ${W} ${y1} L${W} ${H} L0 ${H} Z`} fill={gece ? '#223152' : '#a9c6cf'} opacity=".75" />
      <path d={zemin} fill="url(#kh-toprak)" /><path d={zemin} fill="url(#kh-tas)" />
      <path d={yol(arazi)} fill="none" stroke="#6f8a3c" strokeWidth="5" strokeLinejoin="round" />

      {boru(isale3, 8, 'isale3', c.q23 > .05)}
      {boru(terfi, 11, 'terfi', c.pompa && c.qPompa > 0)}
      {boru(isale1, 8, 'isale1', c.q21 > .05)}
      {boru(sebeke3, 6, 'sebeke3', c.koy3 > 0)}
      {boru(sebeke1, 6, 'sebeke1', c.koy1 > 0)}

      {/* biriktirme deposu ve içindeki dalgıç pompa */}
      <rect x={tx - 8} y={kd - 3} width={tankW + 16} height="9" fill="#7d858d" />
      <rect x={tx} y={kd - tankH} width={tankW} height={tankH - 2} fill="#eef2f5" />
      <rect x={tx + 4} y={kd - 4 - suT} width={tankW - 8} height={suT} fill="url(#kh-su)" opacity=".88" />
      <rect x={x.toplama - 5} y={kd - tankH + 30} width="10" height={tankH - 66} fill={BORU} />
      <rect x={x.toplama - 12} y={kd - 40} width="24" height="17" rx="2" fill="url(#kh-celik)" />
      <path d={`M${x.toplama - 9} ${kd - 23} v6 M${x.toplama - 3} ${kd - 23} v6 M${x.toplama + 3} ${kd - 23} v6 M${x.toplama + 9} ${kd - 23} v6`} stroke={KOYU} strokeWidth="2" className={c.pompa ? 'doner-emis' : undefined} />
      <rect x={x.toplama - 13} y={kd - 17} width="26" height="12" rx="4" fill={c.pompa ? '#19b35c' : '#6b7785'} />
      {c.pompa && [0, 1, 2].map(i => <circle key={i} className="kabarcik" style={{ animationDelay: `${i * .5}s` }} cx={x.toplama - 20 + i * 20} cy={kd - 14} r="2.4" fill="#fff" />)}
      <path d={`M${tx} ${kd - tankH} V${kd - 2} H${tx + tankW} V${kd - tankH}`} fill="none" stroke="#98a2ac" strokeWidth="6" />
      {!dar && <text x={tx + 26} y={kd - tankH / 2 - 8} fontSize="16" fontWeight="800" textAnchor="middle" fill={KOYU} stroke="#fff" strokeWidth="3" paintOrder="stroke">{`%${Math.round(c.top)}`}</text>}
      {boru(kaynak, 8, 'kaynak', c.qKaynak > .05)}
      {/* kuyu ağzı: zemin kotunda kapak */}
      <rect x={tx - 10} y={yt - 5} width="10" height="8" fill="#aeb7c0" /><rect x={tx + tankW} y={yt - 5} width="10" height="8" fill="#aeb7c0" />
      {kutu(x.toplama, yt - tankH - (dar ? 66 : 62), [{ m: 'Biriktirme deposu' }, { m: `%${Math.round(c.top)} dolu`, k: true }, { m: `cazibeyle ${sayi(c.qKaynak / 3.6, 1)} L/s`, k: true }])}
      {kutu(x.toplama, kd + 10, [{ m: c.pompa ? `Pompa: ${sayi(c.qPompa / 3.6, 1)} L/s` : 'Pompa duruyor', r: c.pompa ? OK : c.elektrik && !c.pompaAriza ? KOYU : KOTU }, { m: !c.elektrik ? 'elektrik yok' : c.pompaAriza ? 'arızada' : c.rf ? 'RF: depo dolu' : 'RF ile DEP-0002’ye bağlı', k: true }])}
      {kutu((x.toplama + x.d2) / 2 + (dar ? 24 : 40), (yt + y2) / 2 + (dar ? -34 : 30), [{ m: `Terfi ${sayi(terfiM)} m`, k: true }, { m: c.patlak ? 'HAT PATLADI' : c.pompa ? 'su yukarı çıkıyor' : 'hat dolu (çek valf)', k: true, r: c.patlak ? KOTU : undefined }])}
      {c.patlak && <g><ellipse cx={(x.toplama + x.d2) / 2 - 10} cy={(yt + y2) / 2 + 8} rx="28" ry="8" fill={SU} opacity=".55" />
        {c.pompa && Array.from({ length: 10 }, (_, i) => <circle key={i} className="sicra" style={{ animationDelay: `${(i * .13).toFixed(2)}s`, ['--dx' as string]: `${(i % 2 ? 1 : -1) * (6 + i * 2.4)}px`, ['--dy' as string]: `-${40 + (i % 3) * 8}px` }} cx={(x.toplama + x.d2) / 2 - 10} cy={(yt + y2) / 2 + 4} r="2.6" fill={SU_ACIK} />)}
        <circle cx={(x.toplama + x.d2) / 2 - 10} cy={(yt + y2) / 2 + 6} r="7" fill="#e5484d" /></g>}

      {depo(x.d2, y2, c.d2, 'DEP-0002', kot ? `${sayi(k.d2)} m · dağıtım` : 'dağıtım deposu')}
      {depo(x.d1, y1, c.d1, 'DEP-0001', `köye ${sayi(c.koy1, 1)} m³/h`)}
      {depo(x.d3, y3, c.d3, 'DEP-0003', `köye ${sayi(c.koy3, 1)} m³/h`)}

      {ev(dar ? x.koy - 78 : x.koy - 42, koyY + 8, 0)}{ev(dar ? x.koy - 50 : x.koy - 14, koyY + 16, 1)}{ev(dar ? x.koy - 22 : x.koy + 14, koyY + 6, 2)}
      {kutu(dar ? x.koy - 40 : x.koy - 4, koyY + 36, [{ m: 'Karahıdır' }, { m: c.kacak ? 'şebekede kaçak' : `${sayi(c.koy1 + c.koy3, 1)} m³/h kullanıyor`, k: true, r: c.kacak ? KOTU : undefined }])}
      {kot && <text x="10" y={H - 12} fontSize="11" fill="#fff" opacity=".9">{dar ? 'Yatay mesafeler ölçekli değildir.' : `Arazi kotu: biriktirme deposu ${sayi(k.toplama)} m · DEP-0002 ${sayi(k.d2)} m. Yatay mesafeler ölçekli değildir.`}</text>}
    </svg>);
}
