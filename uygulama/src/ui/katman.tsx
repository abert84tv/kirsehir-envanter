// Pencere, açılır menü, bildirim ve onay — üst katmanda açılan her şey.
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';
import { Dugme, IkonDugme, sinif } from './temel';

const ODAKLANABILIR = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
function odakTuzagi(kap: HTMLElement | null, e: KeyboardEvent) {
  if (!kap || e.key !== 'Tab') return;
  const l = [...kap.querySelectorAll<HTMLElement>(ODAKLANABILIR)].filter(x => x.offsetParent !== null);
  if (!l.length) return;
  const ilk = l[0], son = l[l.length - 1];
  if (e.shiftKey && document.activeElement === ilk) { e.preventDefault(); son.focus(); }
  else if (!e.shiftKey && document.activeElement === son) { e.preventDefault(); ilk.focus(); }
}

export function Pencere({ acik, kapat, baslik, children, alt, genis, ikon }: { acik: boolean; kapat: () => void; baslik: string; children: ReactNode; alt?: ReactNode; genis?: boolean; ikon?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const onceki = useRef<HTMLElement | null>(null);
  // kapat her çizimde yeni işlev olabilir; etki ona bağlanırsa üst sayfa her yeniden çizildiğinde odak ilk alana atlıyordu
  // (telefonda klavye açılınca yazılan alan odağı kaybedip klavye kapanıyordu). Bu yüzden son kapat bir ref'te tutulur.
  const kapatRef = useRef(kapat); kapatRef.current = kapat;
  useEffect(() => {
    if (!acik) return;
    onceki.current = document.activeElement as HTMLElement;
    const t = setTimeout(() => { const ilk = ref.current?.querySelector<HTMLElement>('[autofocus],input,select,textarea') || ref.current?.querySelector<HTMLElement>(ODAKLANABILIR); ilk?.focus(); }, 30);
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); kapatRef.current(); } odakTuzagi(ref.current, e); };
    document.addEventListener('keydown', k, true);
    document.body.style.overflow = 'hidden';
    return () => { clearTimeout(t); document.removeEventListener('keydown', k, true); document.body.style.overflow = ''; onceki.current?.focus?.(); };
  }, [acik]);
  if (!acik) return null;
  return createPortal(
    <>
      <div className="ortu" onClick={kapat} aria-hidden />
      <div ref={ref} className={sinif('pencere', genis && 'pencere--genis')} role="dialog" aria-modal="true" aria-label={baslik}>
        <div className="pencere__ust">{ikon}<h2>{baslik}</h2><IkonDugme etiket="Kapat" onClick={kapat}><X /></IkonDugme></div>
        <div className="pencere__govde">{children}</div>
        {alt && <div className="pencere__alt">{alt}</div>}
      </div>
    </>, document.body);
}

// ── Açılır menü (bağlam menüsü): tetikleyiciye göre konumlanır, ok tuşlarıyla gezilir
export type MenuOge = { ad: string; ikon?: ReactNode; tik: () => void; tehlike?: boolean } | 'ayrac' | { baslik: string };
export function AcilirMenu({ tetik, ogeler, sag }: { tetik: (ac: (e: React.MouseEvent<HTMLElement>) => void, acik: boolean) => ReactNode; ogeler: MenuOge[]; sag?: boolean }) {
  const [kon, setKon] = useState<{ x: number; y: number; alt: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const ac = (e: React.MouseEvent<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(); setKon({ x: sag ? r.right : r.left, y: r.bottom + 6, alt: r.top }); };
  useLayoutEffect(() => {
    if (!kon || !ref.current) return;
    const m = ref.current.getBoundingClientRect();
    let x = sag ? kon.x - m.width : kon.x, y = kon.y;
    if (x + m.width > innerWidth - 8) x = innerWidth - m.width - 8;
    if (x < 8) x = 8;
    if (y + m.height > innerHeight - 8) y = Math.max(8, kon.alt - m.height - 6);
    ref.current.style.left = x + 'px'; ref.current.style.top = y + 'px';
    ref.current.querySelector<HTMLElement>('button')?.focus();
  }, [kon, sag]);
  useEffect(() => {
    if (!kon) return;
    const kapat = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setKon(null); };
    const tus = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setKon(null);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const l = [...(ref.current?.querySelectorAll<HTMLElement>('button') || [])];
        const i = l.indexOf(document.activeElement as HTMLElement);
        l[(i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length]?.focus();
      }
    };
    setTimeout(() => document.addEventListener('mousedown', kapat));
    document.addEventListener('keydown', tus);
    return () => { document.removeEventListener('mousedown', kapat); document.removeEventListener('keydown', tus); };
  }, [kon]);
  return (
    <>
      {tetik(ac, !!kon)}
      {kon && createPortal(
        <div ref={ref} className="acilir" role="menu" style={{ left: -9999, top: -9999 }}>
          {ogeler.map((o, i) => o === 'ayrac' ? <div key={i} className="acilir__ayrac" /> : 'baslik' in o ? <div key={i} className="acilir__baslik">{o.baslik}</div> : (
            <button key={i} role="menuitem" type="button" className={sinif('acilir__oge', o.tehlike && 'acilir__oge--tehlike')} onClick={() => { setKon(null); o.tik(); }}>{o.ikon}{o.ad}</button>
          ))}
        </div>, document.body)}
    </>
  );
}

// ── Bildirimler: sıraya girer (yenisi eskisini silmez), en fazla 4 görünür
type BildirimTon = 'ok' | 'tehlike' | 'uyari' | 'bilgi';
interface Bildirim { id: number; ton: BildirimTon; baslik?: string; metin: string; eylem?: { ad: string; tik: () => void }; sure: number }
const BildirimBag = createContext<(b: Omit<Bildirim, 'id' | 'sure'> & { sure?: number }) => void>(() => {});
export const useBildir = () => useContext(BildirimBag);
const IKON = { ok: CheckCircle2, tehlike: XCircle, uyari: AlertTriangle, bilgi: Info };
export function BildirimSaglayici({ children }: { children: ReactNode }) {
  const [liste, setListe] = useState<Bildirim[]>([]);
  const kaldir = useCallback((id: number) => setListe(l => l.filter(x => x.id !== id)), []);
  const bildir = useCallback((b: Omit<Bildirim, 'id' | 'sure'> & { sure?: number }) => {
    const id = Date.now() + Math.random();
    const sure = b.sure ?? (b.ton === 'tehlike' ? 9000 : b.eylem ? 8000 : 4500);
    setListe(l => [...l.slice(-3), { ...b, id, sure }]);
    if (sure > 0) setTimeout(() => kaldir(id), sure);
  }, [kaldir]);
  return (
    <BildirimBag.Provider value={bildir}>
      {children}
      {createPortal(
        <div className="bildirim-yigin" aria-live="polite" aria-relevant="additions">
          {liste.map(b => { const I = IKON[b.ton]; return (
            <div key={b.id} className={`bildirim bildirim--${b.ton}`} role={b.ton === 'tehlike' ? 'alert' : 'status'}>
              <I aria-hidden />
              <div className="bildirim__metin">{b.baslik && <b>{b.baslik}</b>}{b.metin}</div>
              {b.eylem && <button className="bildirim__eylem" onClick={() => { b.eylem!.tik(); kaldir(b.id); }}>{b.eylem.ad}</button>}
              <button className="bildirim__eylem" aria-label="Kapat" onClick={() => kaldir(b.id)} style={{ textDecoration: 'none', opacity: .7 }}><X size={16} /></button>
            </div>); })}
        </div>, document.body)}
    </BildirimBag.Provider>
  );
}

// ── Onay penceresi (tarayıcının kendi onay kutusu yerine)
interface OnayIstek { baslik: string; metin: ReactNode; evet: string; tehlike?: boolean; coz: (v: boolean) => void }
const OnayBag = createContext<(o: Omit<OnayIstek, 'coz'>) => Promise<boolean>>(async () => false);
export const useOnay = () => useContext(OnayBag);
export function OnaySaglayici({ children }: { children: ReactNode }) {
  const [istek, setIstek] = useState<OnayIstek | null>(null);
  const sor = useCallback((o: Omit<OnayIstek, 'coz'>) => new Promise<boolean>(coz => setIstek({ ...o, coz })), []);
  const bitir = (v: boolean) => { istek?.coz(v); setIstek(null); };
  return (
    <OnayBag.Provider value={sor}>
      {children}
      <Pencere acik={!!istek} kapat={() => bitir(false)} baslik={istek?.baslik || ''}
        alt={<><Dugme onClick={() => bitir(false)}>Vazgeç</Dugme><Dugme tur={istek?.tehlike ? 'tehlike' : 'ana'} onClick={() => bitir(true)}>{istek?.evet}</Dugme></>}>
        <div style={{ color: 'var(--fg-2)' }}>{istek?.metin}</div>
      </Pencere>
    </OnayBag.Provider>
  );
}
