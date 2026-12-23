// Genel arama (Ctrl+K): sayfalar, tesisler, arızalar ve köyler tek kutudan.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Search, CornerDownLeft, MapPin, AlertTriangle } from 'lucide-react';
import type { Sayfa } from './menu';
import { koyAdresi, koyAra, koyIndeksiYukle, type Koy } from '@/ortak/koyAra';
import { useVeri } from '@/data/sorgular';
import { norm } from '@/lib/bicim';
import { ARIZA_DURUM, TUR } from '@/lib/sabitler';
import { TurIsaret } from '@/ui/temel';

type Sonuc = { id: string; grup: string; ad: string; alt?: string; ikon: React.ReactNode; git: string };
export function KomutPaleti({ acik, kapat, sayfalar }: { acik: boolean; kapat: () => void; sayfalar: Sayfa[] }) {
  const [q, setQ] = useState('');
  // Köy listesi palet ilk açıldığında indirilir.
  const [koyler, setKoyler] = useState<Koy[]>([]);
  useEffect(() => { if (acik && !koyler.length) koyIndeksiYukle().then(setKoyler); }, [acik, koyler.length]);
  const [i, setI] = useState(0);
  const git = useNavigate();
  const tesis = useVeri('tesisler', { enabled: acik });
  const ariza = useVeri('arizalar', { enabled: acik });
  const listeRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (acik) { setQ(''); setI(0); } }, [acik]);
  const sonuclar = useMemo<Sonuc[]>(() => {
    const n = norm(q.trim());
    const out: Sonuc[] = [];
    // Köyler önce: yazmaya başlayınca uygun köyler listelenir; soru sorulmaz, seçilen köye gidilir
    if (n.length >= 2) {
      const sayi = new Map<string, number>(); for (const t of tesis.data || []) { const k = norm(t.koy); sayi.set(k, (sayi.get(k) || 0) + 1); }
      for (const k of koyAra(koyler, q, 8)) {
        const ts = sayi.get(norm(k.ad)) || 0;
        out.push({ id: 'y' + k.ad + k.ilce, grup: 'Köyler', ad: k.ad, alt: [k.ilce || (k.resmi ? '' : 'il dışı'), ts ? `${ts} tesis` : 'kayıtlı tesis yok', k.lat == null ? 'konum yok, listede açılır' : ''].filter(Boolean).join(' · '), ikon: <MapPin size={18} />, git: koyAdresi(k) });
      }
    }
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
    }
    return out;
  }, [q, sayfalar, tesis.data, ariza.data, koyler]);
  useEffect(() => setI(0), [q]);
  useEffect(() => { listeRef.current?.querySelector<HTMLElement>(`[data-i="${i}"]`)?.scrollIntoView({ block: 'nearest' }); }, [i]);
  if (!acik) return null;
  const sec = (s?: Sonuc) => { if (!s) return; kapat(); git(s.git); };
  let onceki = '';
  return createPortal(
    <>
      <div className="ortu" onClick={kapat} />
      <div className="palet" role="dialog" aria-modal="true" aria-label="Genel arama"
        onKeyDown={e => {
          if (e.key === 'Escape') kapat();
          if (e.key === 'ArrowDown') { e.preventDefault(); setI(x => Math.min(sonuclar.length - 1, x + 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setI(x => Math.max(0, x - 1)); }
          if (e.key === 'Enter') sec(sonuclar[i]);
        }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 var(--s-4)', borderBottom: '1px solid var(--border)' }}>
          <Search size={18} color="var(--fg-3)" aria-hidden />
          <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Köy, tesis kodu, arıza no…" enterKeyHint="search" autoComplete="off" aria-label="Ara" role="combobox" aria-expanded aria-controls="palet-liste" aria-activedescendant={sonuclar[i] ? 'p-' + i : undefined}
            style={{ flex: 1, height: 54, border: 0, background: 'transparent', fontSize: 16, outline: 'none' }} />
          <span className="kbd palet__esc">Esc</span>
          <button type="button" className="palet__kapat" onClick={kapat}>Vazgeç</button>
        </div>
        <div ref={listeRef} id="palet-liste" role="listbox" className="palet__liste">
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
