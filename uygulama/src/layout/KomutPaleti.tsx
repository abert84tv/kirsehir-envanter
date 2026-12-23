// Genel arama (Ctrl+K): sayfalar, tesisler, arızalar ve köyler tek kutudan.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Search, CornerDownLeft, MapPin, AlertTriangle } from 'lucide-react';
import type { Sayfa } from './menu';
import { useVeri } from '@/data/sorgular';
import { norm } from '@/lib/bicim';
import { ARIZA_DURUM, TUR } from '@/lib/sabitler';
import { TurIsaret } from '@/ui/temel';

type Sonuc = { id: string; grup: string; ad: string; alt?: string; ikon: React.ReactNode; git: string };
export function KomutPaleti({ acik, kapat, sayfalar }: { acik: boolean; kapat: () => void; sayfalar: Sayfa[] }) {
  const [q, setQ] = useState('');
  // Köy listesi (1043 nokta) palet ilk açıldığında indirilir.
  const [yerlesim, setYerlesim] = useState<typeof import('@kok/koyler.js').YERLESIM>([]);
  useEffect(() => { if (acik && !yerlesim.length) import('@kok/koyler.js').then(m => setYerlesim(m.YERLESIM)); }, [acik, yerlesim.length]);
  const [i, setI] = useState(0);
  const git = useNavigate();
  const tesis = useVeri('tesisler', { enabled: acik });
  const ariza = useVeri('arizalar', { enabled: acik });
  const listeRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (acik) { setQ(''); setI(0); } }, [acik]);
  const sonuclar = useMemo<Sonuc[]>(() => {
    const n = norm(q.trim());
    const out: Sonuc[] = [];
    for (const s of sayfalar) if (!n || norm(s.ad).includes(n) || norm(s.aciklama).includes(n)) out.push({ id: 's' + s.yol, grup: 'Sayfalar', ad: s.ad, alt: s.aciklama, ikon: <s.ikon size={18} />, git: s.yol });
    if (n.length >= 2) {
      let k = 0;
      for (const t of tesis.data || []) {
        if (k >= 8) break;
        if (norm(t.kod).includes(n) || norm(t.koy).includes(n) || norm(t.ilce).includes(n) || norm(t.barkod).includes(n)) { out.push({ id: t.id, grup: 'Tesisler', ad: t.kod, alt: `${TUR[t.tur].ad} · ${t.koy || '—'} · ${t.ilce}`, ikon: <TurIsaret tur={t.tur} />, git: `/envanter?sec=${t.id}` }); k++; }
      }
      k = 0;
      for (const f of ariza.data || []) {
        if (k >= 6) break;
        if (norm(f.no).includes(n) || norm(f.koy).includes(n) || norm(f.tur).includes(n) || norm(f.tesisKod).includes(n)) { out.push({ id: f.id, grup: 'Arızalar', ad: `${f.no} · ${f.tur}`, alt: `${ARIZA_DURUM[f.durum]?.ad} · ${f.koy || f.ilce}`, ikon: <AlertTriangle size={18} />, git: `/isler?gorunum=liste&sec=${f.id}` }); k++; }
      }
      k = 0;
      for (const y of yerlesim) {
        if (k >= 6) break;
        if (y[3] === 'YKOY' && norm(y[0]).startsWith(n)) { out.push({ id: 'y' + y[0] + y[1], grup: 'Köyler', ad: y[0], alt: 'Haritada göster', ikon: <MapPin size={18} />, git: `/harita?lat=${y[1]}&lon=${y[2]}&ad=${encodeURIComponent(y[0])}` }); k++; }
      }
    }
    return out;
  }, [q, sayfalar, tesis.data, ariza.data, yerlesim]);
  useEffect(() => setI(0), [q]);
  useEffect(() => { listeRef.current?.querySelector<HTMLElement>(`[data-i="${i}"]`)?.scrollIntoView({ block: 'nearest' }); }, [i]);
  if (!acik) return null;
  const sec = (s?: Sonuc) => { if (!s) return; kapat(); git(s.git); };
  let onceki = '';
  return createPortal(
    <>
      <div className="ortu" onClick={kapat} />
      <div className="pencere palet" role="dialog" aria-modal="true" aria-label="Genel arama" style={{ top: '12vh', transform: 'translateX(-50%)', animation: 'olcekBelir var(--d) var(--ease)', width: 'min(640px, calc(100vw - 24px))' }}
        onKeyDown={e => {
          if (e.key === 'Escape') kapat();
          if (e.key === 'ArrowDown') { e.preventDefault(); setI(x => Math.min(sonuclar.length - 1, x + 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setI(x => Math.max(0, x - 1)); }
          if (e.key === 'Enter') sec(sonuclar[i]);
        }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 var(--s-4)', borderBottom: '1px solid var(--border)' }}>
          <Search size={18} color="var(--fg-3)" aria-hidden />
          <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Tesis kodu, köy, arıza no veya sayfa…" aria-label="Ara" role="combobox" aria-expanded aria-controls="palet-liste" aria-activedescendant={sonuclar[i] ? 'p-' + i : undefined}
            style={{ flex: 1, height: 54, border: 0, background: 'transparent', fontSize: 16, outline: 'none' }} />
          <span className="kbd">Esc</span>
        </div>
        <div ref={listeRef} id="palet-liste" role="listbox" style={{ overflowY: 'auto', maxHeight: 'min(60vh, 480px)', padding: 'var(--s-2)' }}>
          {!sonuclar.length && <p style={{ padding: 'var(--s-6)', textAlign: 'center', color: 'var(--fg-3)' }}>“{q}” için sonuç yok.</p>}
          {sonuclar.map((s, k) => {
            const baslik = s.grup !== onceki ? (onceki = s.grup) : null;
            return (
              <div key={s.id}>
                {baslik && <div className="acilir__baslik" style={{ paddingTop: k ? 12 : 4 }}>{baslik}</div>}
                <div id={'p-' + k} data-i={k} role="option" aria-selected={k === i} onMouseMove={() => setI(k)} onClick={() => sec(s)}
                  style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 12px', borderRadius: 10, cursor: 'pointer', background: k === i ? 'var(--surface-hover)' : undefined }}>
                  <span style={{ color: 'var(--fg-3)', display: 'grid' }}>{s.ikon}</span>
                  <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: 'block', fontWeight: 550 }}>{s.ad}</span>{s.alt && <span style={{ display: 'block', fontSize: 'var(--fs-xs)', color: 'var(--fg-3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.alt}</span>}</span>
                  {k === i && <CornerDownLeft size={14} color="var(--fg-3)" aria-hidden />}
                </div>
              </div>);
          })}
        </div>
      </div>
    </>, document.body);
}
