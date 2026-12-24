// Sahanın yandan görünüşü: kuyu ve pompa aşağıda, depo yukarıda, köy deponun beslediği yerde. Her parça benzetimin o anki değerini gösterir.
import type { Ornek } from '@/ortak/kesit';
import { sayi } from '@/lib/bicim';
import type { SanalAyar } from './sanal';

export interface SemaOz {
  ayar: SanalAyar; pompa: boolean; debiKuyu: number; debiGiris: number; debiCikis: number; derinlik: number; doluluk: number;
  elektrik: boolean; rf: boolean; kacak: boolean; klorBitti: boolean; girisAcik: boolean; cikisAcik: boolean;
  /** Hat boyunca arazi kotu (varsa) */ profil?: Ornek[] | null; /** Benzetim duraklatıldıysa hareket de durur */ durdu?: boolean;
  /** Telefon: hat kısaltılır, yazılar büyür; kaydırmadan sığar */ dar?: boolean;
}
const SU = '#2e86de', BORU = 'var(--border-strong)', METIN = 'var(--fg-2)';
const X0 = 205, Y_ALT = 262, Y_UST = 108;

export function SanalSema({ ayar, pompa, debiKuyu, debiGiris, debiCikis, derinlik, doluluk, elektrik, rf, kacak, klorBitti, girisAcik, cikisAcik, profil, durdu, dar }: SemaOz) {
  const X1 = dar ? 292 : 500, sol = dar ? -40 : -28, sag = X1 + 220, orta0 = (sol + sag) / 2, buyut = dar ? 1.3 : 1;
  const h = (profil || []).filter(x => x.h != null) as (Ornek & { h: number })[];
  // Arazi çizgisi: kot varsa gerçek profil (yüksek yer yukarıda), yoksa depoya doğru yükselen örnek yamaç
  let arazi: [number, number][] = [[0, Y_ALT], [.24, 246], [.49, 196], [.75, 140], [1, Y_UST]].map(([o, y]) => [X0 + o * (X1 - X0), y]);
  let fark: number | null = null;
  if (h.length > 1) {
    // Ücretsiz yükseklik verisi kaba (≈90 m) olduğu için basamaklı görünür: çizim için yumuşatılır, uçlar olduğu gibi kalır
    const duz = h.map((_, i) => { const w = Math.min(5, i, h.length - 1 - i), d = h.slice(i - w, i + w + 1); return d.reduce((t, y) => t + y.h, 0) / d.length; });
    const min = Math.min(...duz), L = h[h.length - 1].d || 1, ara = Math.max(30, Math.max(...duz) - min);
    arazi = h.map((x, i) => [X0 + (x.d / L) * (X1 - X0), Y_ALT - ((duz[i] - min) / ara) * (Y_ALT - Y_UST)] as [number, number]);
    fark = Math.round(h[h.length - 1].h - h[0].h);
  }
  const [, y0] = arazi[0], [, y1] = arazi[arazi.length - 1];
  const yol = arazi.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const zemin = `M${sol} ${y0} L150 ${y0} ${yol.replace('M', 'L')} L${X1 + 90} ${y1} C${X1 + 125} ${y1} ${X1 + 140} ${y1 + 45} ${sag} ${y1 + 48} L${sag} 420 L${sol} 420 Z`;
  // terfi borusu: kuyu başından çıkar, arazinin hemen altından depoya gider
  const terfi = `M120 ${y0 - 12} L150 ${y0 - 12} L150 ${y0 + 8} ${arazi.map(([x, y]) => `L${x.toFixed(1)} ${(y + 8).toFixed(1)}`).join(' ')} L${X1 + 8} ${y1 - 34} L${X1 + 22} ${y1 - 34}`;
  const koyYol = `M${X1 + 76} ${y1 - 8} L${X1 + 92} ${y1 - 8} L${X1 + 92} ${y1 + 9} L${X1 + 100} ${y1 + 10} C${X1 + 125} ${y1 + 12} ${X1 + 145} ${y1 + 52} ${X1 + 205} ${y1 + 56}`;
  const orta = arazi[Math.floor(arazi.length / 2)];
  const suY = y0 + 18 + Math.min(1, Math.max(0, derinlik / 150)) * 100;   // kuyudaki su yüzeyi
  const pompaY = y0 + 128;
  const depoH = 62, suH = (depoH - 6) * Math.min(1, Math.max(0, doluluk / 100));
  const akar = (kosul: boolean) => kosul ? 'akis' : undefined;
  const yazi = (x: number, y: number, m: string, o: { k?: boolean; a?: 'middle' | 'end'; r?: string } = {}) =>
    <text x={x} y={y} fontSize={(o.k ? 10.5 : 12) * buyut} fontWeight={o.k ? 400 : 700} textAnchor={o.a} fill={o.r || METIN}>{m}</text>;
  return (
    <svg viewBox={`${sol} 0 ${sag - sol} 420`} className={durdu ? 'sema sema--durdu' : 'sema'} role="img" data-test="sanal-sema" style={{ width: '100%', height: 'auto', display: 'block' }}
      aria-label={`Kuyu–depo kesiti. Pompa ${pompa ? 'çalışıyor' : 'duruyor'}, depo yüzde ${Math.round(doluluk)} dolu.`}>
      <path d={zemin} fill="var(--bg-sunken)" stroke="var(--border-strong)" strokeWidth="1.5" />
      {/* kuyu */}
      <rect x="98" y={y0 - 4} width="44" height="146" fill="var(--surface)" stroke={BORU} strokeWidth="3" />
      <rect x="100" y={suY} width="40" height={y0 + 140 - suY} fill={SU} opacity=".3" />
      <path d={`M120 ${pompaY} L120 ${y0 - 12}`} fill="none" stroke={BORU} strokeWidth="8" />
      <path d={`M120 ${pompaY} L120 ${y0 - 12}`} fill="none" stroke={SU} strokeWidth="4" className={akar(pompa && debiKuyu > 0)} />
      <rect x="108" y={pompaY - 4} width="24" height="30" rx="6" fill={pompa ? 'var(--ok)' : 'var(--fg-4)'} />
      <g className={pompa ? 'doner' : undefined} style={{ transformOrigin: `120px ${pompaY + 11}px` }}><path d={`M120 ${pompaY + 3}v16M112 ${pompaY + 11}h16`} stroke="#fff" strokeWidth="2.4" strokeLinecap="round" /></g>
      {yazi(92, suY + 4, `su ${sayi(derinlik, 0)} m derinde`, { k: true, a: 'end' })}
      {yazi(92, pompaY + 14, pompa ? 'pompa çalışıyor' : 'pompa duruyor', { a: 'end', r: pompa ? 'var(--ok)' : METIN })}
      {/* kuyu binası, pano ve çek valf */}
      <path d={`M16 ${y0 - 46} L51 ${y0 - 66} L86 ${y0 - 46} Z`} fill="var(--border-strong)" />
      <rect x="20" y={y0 - 46} width="62" height="46" fill="var(--surface)" stroke={BORU} />
      <rect x="30" y={y0 - 36} width="22" height="28" rx="2" fill={!elektrik ? 'var(--danger)' : pompa ? 'var(--ok)' : 'var(--info)'} />
      <path d={`M82 ${y0 - 22} H108`} stroke={elektrik ? '#f59f00' : 'var(--fg-4)'} strokeWidth="2.5" fill="none" className={akar(elektrik && pompa)} />
      {yazi(51, y0 - 74, ayar.kuyuKod, { a: 'middle' })}
      {yazi(51, y0 + 15, elektrik ? 'elektrik var' : 'elektrik yok', { k: true, a: 'middle', r: elektrik ? METIN : 'var(--danger)' })}
      {/* terfi hattı */}
      <path d={terfi} fill="none" stroke={BORU} strokeWidth="9" strokeLinejoin="round" />
      <path data-hat="terfi" d={terfi} fill="none" stroke={SU} strokeWidth="5" strokeLinejoin="round" className={akar(pompa && debiKuyu > 0)} />
      <path d={`M143 ${y0 - 19} l12 7 l-12 7 Z M156 ${y0 - 20} v16`} fill="var(--fg-2)" stroke="var(--fg-2)" strokeWidth="1.5"><title>Çek valf: pompa durunca su geri dönmez, hat dolu kalır</title></path>
      {yazi(150, y0 - 26, 'çek valf', { k: true, a: 'middle' })}
      {yazi(orta[0] + 16, orta[1] + 30, `${sayi(ayar.hatUzunlukM)} m · Ø${ayar.hatIcCapMm}`, { k: true })}
      {yazi(orta[0] + 16, orta[1] + 44, pompa ? `${sayi(debiKuyu, 1)} m³/h yukarı` : 'su hatta bekliyor', { r: pompa ? SU : METIN })}
      {kacak && <g><circle cx={orta[0]} cy={orta[1] + 8} r="9" fill="var(--danger)" opacity=".85" />{yazi(orta[0], orta[1] - 8, 'kaçak', { a: 'middle', r: 'var(--danger)' })}</g>}
      {/* depo */}
      <rect x={X1 + 18} y={y1 - depoH} width="58" height={depoH} fill="var(--surface)" stroke="var(--fg-3)" strokeWidth="2" />
      <rect x={X1 + 20} y={y1 - 2 - suH} width="54" height={suH} fill={doluluk < 15 ? 'var(--danger)' : SU} opacity=".55" />
      <path data-hat="giris" d={`M${X1 + 22} ${y1 - 34} h12 v14`} fill="none" stroke={SU} strokeWidth="4" className={akar(debiGiris > 0)} />
      {yazi(X1 + 47, y1 - depoH - 36 * buyut, ayar.depoKod, { a: 'middle' })}
      {yazi(X1 + 47, y1 - depoH - 22 * buyut, `%${Math.round(doluluk)} dolu · giriş ${sayi(debiGiris, 1)}`, { k: true, a: 'middle' })}
      {yazi(X1 + 47, y1 - depoH - 8, `${rf ? 'RF: depo dolu' : girisAcik ? 'giriş vanası açık' : 'giriş vanası kapalı'}${klorBitti ? ' · klor bitti' : ''}`, { k: true, a: 'middle', r: rf ? 'var(--ok)' : girisAcik ? METIN : 'var(--danger)' })}
      {/* köy */}
      <path d={koyYol} fill="none" stroke={BORU} strokeWidth="7" />
      <path data-hat="koy" d={koyYol} fill="none" stroke={SU} strokeWidth="3.5" className={akar(cikisAcik && debiCikis > 0)} />
      {[X1 + 136, X1 + 168].map((x, i) => <g key={x} transform={`translate(${x} ${y1 + 26 + i * 8})`}><path d="M-2 12 L11 0 L24 12 Z" fill="var(--border-strong)" /><rect y="12" width="22" height="16" fill="var(--surface)" stroke={BORU} /></g>)}
      {yazi(X1 + 164, y1 + 82, ayar.koy, { a: 'middle' })}
      {yazi(X1 + 164, y1 + 98, cikisAcik ? `${sayi(debiCikis, 1)} m³/h gidiyor` : 'çıkış vanası kapalı', { k: true, a: 'middle', r: cikisAcik ? METIN : 'var(--danger)' })}
      {/* yükseklik farkı */}
      {fark != null && <g>
        {fark >= 0 ? yazi(orta0, 22, `Depo kuyudan ${fark} m yukarıda (arazi kotu)`, { a: 'middle' }) : <>
          {yazi(orta0, 20, `Arazi kotuna göre depo ${-fark} m aşağıda görünüyor:`, { a: 'middle', r: 'var(--warn)' })}
          {yazi(orta0, 38, 'tesis konumlarını kontrol edin', { a: 'middle', r: 'var(--warn)' })}</>}
        {yazi(orta0, 408, 'Arazi çizgisi yaklaşık; kot farkı büyütülmüştür.', { k: true, a: 'middle' })}
      </g>}
    </svg>);
}
