import { forwardRef, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Droplets, Cylinder, Zap, Sun, CircleDot, Disc3, Waves, Search, X } from 'lucide-react';
import type { TesisTuru, Ton } from '@/lib/sabitler';

export function sinif(...s: (string | false | null | undefined)[]) { return s.filter(Boolean).join(' '); }

type BtnTur = 'ana' | 'sade' | 'tehlike' | 'tehlike-cizgi' | 'varsayilan';
interface BtnOz extends ButtonHTMLAttributes<HTMLButtonElement> { tur?: BtnTur; boy?: 'kucuk' | 'buyuk'; ikon?: ReactNode; yukleniyor?: boolean; tam?: boolean }
export const Dugme = forwardRef<HTMLButtonElement, BtnOz>(function Dugme({ tur = 'varsayilan', boy, ikon, yukleniyor, tam, className, children, disabled, ...p }, ref) {
  return (
    <button ref={ref} type="button" className={sinif('btn', tur !== 'varsayilan' && `btn--${tur}`, boy && `btn--${boy}`, tam && 'btn--tam', className)} disabled={disabled || yukleniyor} aria-busy={yukleniyor || undefined} {...p}>
      {yukleniyor ? <span className="yukleniyor" aria-hidden /> : ikon}
      {children != null && <span>{children}</span>}
    </button>
  );
});
interface IkonBtnOz extends ButtonHTMLAttributes<HTMLButtonElement> { etiket: string; kucuk?: boolean; rozet?: number; basili?: boolean }
export const IkonDugme = forwardRef<HTMLButtonElement, IkonBtnOz>(function IkonDugme({ etiket, kucuk, rozet, basili, className, children, ...p }, ref) {
  return (
    <button ref={ref} type="button" aria-label={etiket} data-ipucu={etiket} aria-pressed={basili} className={sinif('ikon-btn', kucuk && 'ikon-btn--kucuk', className)} {...p}>
      {children}
      {!!rozet && <span className="nokta" aria-hidden>{rozet > 99 ? '99+' : rozet}</span>}
    </button>
  );
});

const tonSinif = (t: Ton) => (t === 'notr' ? '' : `rozet--${t === 'tehlike' ? 'tehlike' : t === 'uyari' ? 'uyari' : t}`);
export function Rozet({ ton = 'notr', noktasiz, children }: { ton?: Ton; noktasiz?: boolean; children: ReactNode }) {
  return <span className={sinif('rozet', tonSinif(ton), noktasiz && 'rozet--noktasiz')}>{children}</span>;
}

export const TUR_IKON: Record<TesisTuru, typeof Droplets> = { kuyu: Droplets, depo: Cylinder, ag: Zap, ges: Sun, baca: CircleDot, vana: Disc3, memba: Waves };
export function TurIsaret({ tur, buyuk }: { tur: TesisTuru; buyuk?: boolean }) {
  const I = TUR_IKON[tur] || Droplets;
  return <span className={sinif('tur-isaret', buyuk && 'tur-isaret--buyuk')} style={{ ['--tc' as string]: `var(--t-${tur})` }} aria-hidden><I /></span>;
}

export function Iskelet({ g = '100%', y = 14, r }: { g?: number | string; y?: number; r?: number }) {
  return <span className="iskelet" style={{ display: 'block', width: g, height: y, borderRadius: r }} aria-hidden />;
}
export function ListeIskeleti({ satir = 8 }: { satir?: number }) {
  return (
    <div role="status" aria-label="Yükleniyor" style={{ padding: 'var(--s-4)', display: 'flex', flexDirection: 'column', gap: 18 }}>
      {Array.from({ length: satir }, (_, i) => (
        <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'center', opacity: 1 - i * .08 }}>
          <Iskelet g={32} y={32} r={10} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}><Iskelet g="38%" y={12} /><Iskelet g="62%" y={10} /></div>
          <Iskelet g={64} y={20} r={20} />
        </div>
      ))}
    </div>
  );
}
export function BosDurum({ ikon, baslik, aciklama, eylem }: { ikon: ReactNode; baslik: string; aciklama?: ReactNode; eylem?: ReactNode }) {
  return (
    <div className="bos-durum">
      <div className="bos-durum__ikon">{ikon}</div>
      <h3>{baslik}</h3>
      {aciklama && <p>{aciklama}</p>}
      {eylem}
    </div>
  );
}

// ── form alanları
export function Alan({ etiket, birim, ipucu, hata, children, id }: { etiket: ReactNode; birim?: string; ipucu?: ReactNode; hata?: string; children: (id: string) => ReactNode; id?: string }) {
  const oto = useId(); const k = id || oto;
  return (
    <div className="alan">
      <label className="alan__etiket" htmlFor={k}>{etiket}{birim && <span className="birim">{birim}</span>}</label>
      {children(k)}
      {hata ? <span className="alan__hata" role="alert">{hata}</span> : ipucu && <span className="alan__ipucu">{ipucu}</span>}
    </div>
  );
}
export const Giris = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Giris({ className, ...p }, ref) {
  return <input ref={ref} className={sinif('giris', className)} {...p} />;
});
export const Metin = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Metin({ className, ...p }, ref) {
  return <textarea ref={ref} className={sinif('giris', className)} {...p} />;
});
export function Secim({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={sinif('giris', className)} {...p}>{children}</select>;
}
export function AramaKutusu({ deger, degis, yer = 'Ara…', otoOdak, className, kisayol }: { deger: string; degis: (s: string) => void; yer?: string; otoOdak?: boolean; className?: string; kisayol?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!kisayol) return;
    const f = (e: KeyboardEvent) => { if (e.key === '/' && !(e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable]')) { e.preventDefault(); ref.current?.focus(); } };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, [kisayol]);
  return (
    <div className={sinif('giris-ikonlu', className)}>
      <Search aria-hidden />
      <input ref={ref} type="search" className="giris" value={deger} onChange={e => degis(e.target.value)} placeholder={yer} aria-label={yer} autoFocus={otoOdak}
        onKeyDown={e => { if (e.key === 'Escape' && deger) { e.stopPropagation(); degis(''); } }} />
      {deger && <IkonDugme etiket="Aramayı temizle" kucuk className="temizle" onClick={() => { degis(''); ref.current?.focus(); }}><X /></IkonDugme>}
    </div>
  );
}
export function Anahtar({ acik, degis, etiket, aciklama }: { acik: boolean; degis: (v: boolean) => void; etiket: string; aciklama?: string }) {
  return (
    <label className="anahtar">
      <input type="checkbox" role="switch" checked={acik} onChange={e => degis(e.target.checked)} />
      <span className="anahtar__ray" aria-hidden />
      <span style={{ display: 'flex', flexDirection: 'column' }}><span style={{ fontWeight: 550 }}>{etiket}</span>{aciklama && <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--fg-3)' }}>{aciklama}</span>}</span>
    </label>
  );
}
export function Bolumlu<T extends string>({ secenek, deger, degis, etiket }: { secenek: { id: T; ad: string; ikon?: ReactNode }[]; deger: T; degis: (v: T) => void; etiket: string }) {
  return (
    <div className="bolumlu" role="group" aria-label={etiket}>
      {secenek.map(s => <button key={s.id} type="button" aria-pressed={deger === s.id} onClick={() => degis(s.id)}>{s.ikon}<span>{s.ad}</span></button>)}
    </div>
  );
}
export function Cip({ basili, degis, children, say, ikon }: { basili: boolean; degis: () => void; children: ReactNode; say?: number; ikon?: ReactNode }) {
  return <button type="button" className="cip" aria-pressed={basili} onClick={degis}>{ikon}{children}{say != null && <span className="say">{say}</span>}</button>;
}
export function Sekmeler<T extends string>({ sekmeler, secili, degis, etiket }: { sekmeler: { id: T; ad: string; say?: number }[]; secili: T; degis: (v: T) => void; etiket: string }) {
  return (
    <div className="sekmeler" role="tablist" aria-label={etiket}
      onKeyDown={e => {
        const i = sekmeler.findIndex(s => s.id === secili);
        if (e.key === 'ArrowRight') degis(sekmeler[(i + 1) % sekmeler.length].id);
        if (e.key === 'ArrowLeft') degis(sekmeler[(i - 1 + sekmeler.length) % sekmeler.length].id);
      }}>
      {sekmeler.map(s => (
        <button key={s.id} role="tab" type="button" aria-selected={secili === s.id} tabIndex={secili === s.id ? 0 : -1} onClick={() => degis(s.id)}>
          {s.ad}{s.say != null && <span className="say">{s.say}</span>}
        </button>
      ))}
    </div>
  );
}
export function Serit({ ton = 'bilgi', ikon, children }: { ton?: 'bilgi' | 'uyari' | 'tehlike' | 'ok'; ikon?: ReactNode; children: ReactNode }) {
  return <div className={sinif('serit', ton !== 'bilgi' && `serit--${ton}`)} role={ton === 'tehlike' ? 'alert' : 'note'}>{ikon}<div>{children}</div></div>;
}
// Sayının yumuşakça sayarak gelmesi ("hareketi azalt" açıksa doğrudan yazar)
export function SayanSayi({ deger, kesir = 0 }: { deger: number; kesir?: number }) {
  const [g, setG] = useState(deger);
  const onceki = useRef(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setG(deger); onceki.current = deger; return; }
    const bas = onceki.current, t0 = performance.now(), sure = 600;
    let id = 0;
    const adim = (t: number) => { const p = Math.min(1, (t - t0) / sure); const e = 1 - Math.pow(1 - p, 3); setG(bas + (deger - bas) * e); if (p < 1) id = requestAnimationFrame(adim); else onceki.current = deger; };
    id = requestAnimationFrame(adim); return () => cancelAnimationFrame(id);
  }, [deger]);
  return <span className="sayi">{g.toLocaleString('tr-TR', { maximumFractionDigits: kesir, minimumFractionDigits: kesir })}</span>;
}
