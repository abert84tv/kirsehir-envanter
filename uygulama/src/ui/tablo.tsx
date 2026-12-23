// Ortak tablo: bilgisayarda sıralanabilir tablo, telefonda kart listesi. Her liste ekranı bunu kullanır.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronsUpDown, ChevronRight } from 'lucide-react';
import { karsilastir } from '@/lib/bicim';
import { useEkran } from './ekran';

export interface Sutun<T> { id: string; ad: string; deger?: (r: T) => unknown; hucre: (r: T) => ReactNode; sag?: boolean; ikincil?: boolean; genislik?: number | string }
interface Oz<T> {
  satirlar: T[]; sutunlar: Sutun<T>[]; anahtar: (r: T) => string; secili?: string | null; sec?: (r: T) => void;
  kart: (r: T) => { sol?: ReactNode; ust: ReactNode; alt?: ReactNode; sag?: ReactNode }; varsayilanSira?: { id: string; yon: 1 | -1 };
  etiket: string; bos?: ReactNode;
}
const ADIM = 120;
export function VeriTablosu<T>({ satirlar, sutunlar, anahtar, secili, sec, kart, varsayilanSira, etiket, bos }: Oz<T>) {
  const { telefon } = useEkran();
  const [sira, setSira] = useState(varsayilanSira || null);
  const [goster, setGoster] = useState(ADIM);
  const kapRef = useRef<HTMLDivElement>(null);
  const sirali = useMemo(() => {
    if (!sira) return satirlar;
    const s = sutunlar.find(x => x.id === sira.id);
    if (!s?.deger) return satirlar;
    return [...satirlar].sort((a, b) => karsilastir(s.deger!(a), s.deger!(b)) * sira.yon);
  }, [satirlar, sutunlar, sira]);
  useEffect(() => setGoster(ADIM), [satirlar]);
  const gorunen = sirali.slice(0, goster);
  const kaydir = () => { const k = kapRef.current; if (k && k.scrollTop + k.clientHeight > k.scrollHeight - 600 && goster < sirali.length) setGoster(g => g + ADIM); };
  const tus = (e: React.KeyboardEvent) => {
    if (!sec || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    const i = sirali.findIndex(r => anahtar(r) === secili);
    const y = sirali[Math.max(0, Math.min(sirali.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))];
    if (y) { sec(y); requestAnimationFrame(() => kapRef.current?.querySelector<HTMLElement>(`[data-k="${CSS.escape(anahtar(y))}"]`)?.focus()); }
  };
  if (!satirlar.length && bos) return <>{bos}</>;
  if (telefon) return (
    <div ref={kapRef} className="tablo-kap" onScroll={kaydir}>
      <div className="kart-liste" role="list" aria-label={etiket}>
        {gorunen.map(r => { const k = kart(r); return (
          <button key={anahtar(r)} data-k={anahtar(r)} role="listitem" className="kart-satir" aria-selected={secili === anahtar(r)} onClick={() => sec?.(r)}>
            {k.sol}
            <span className="kart-satir__ana"><span className="kart-satir__ust">{k.ust}</span>{k.alt && <span className="kart-satir__alt">{k.alt}</span>}</span>
            {k.sag && <span className="kart-satir__sag">{k.sag}</span>}
            <ChevronRight className="ok" aria-hidden />
          </button>); })}
      </div>
    </div>
  );
  return (
    <div ref={kapRef} className="tablo-kap" onScroll={kaydir}>
      <table className="tablo" aria-label={etiket} aria-rowcount={sirali.length} onKeyDown={tus}>
        <thead><tr>{sutunlar.map(s => {
          const aktif = sira?.id === s.id;
          return (
            <th key={s.id} className={s.sag ? 'sag' : undefined} style={{ width: s.genislik }} aria-sort={aktif ? (sira!.yon === 1 ? 'ascending' : 'descending') : 'none'}>
              {s.deger ? <button onClick={() => setSira(aktif ? (sira!.yon === 1 ? { id: s.id, yon: -1 } : null) : { id: s.id, yon: 1 })}>
                {s.ad}{aktif ? (sira!.yon === 1 ? <ArrowUp /> : <ArrowDown />) : <ChevronsUpDown style={{ opacity: .35 }} />}
              </button> : s.ad}
            </th>);
        })}</tr></thead>
        <tbody>
          {gorunen.map(r => (
            <tr key={anahtar(r)} data-k={anahtar(r)} tabIndex={0} aria-selected={secili === anahtar(r)} onClick={() => sec?.(r)} onKeyDown={e => { if (e.key === 'Enter') sec?.(r); }}>
              {sutunlar.map(s => <td key={s.id} className={[s.sag && 'sag', s.ikincil && 'ikincil'].filter(Boolean).join(' ') || undefined}>{s.hucre(r)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
