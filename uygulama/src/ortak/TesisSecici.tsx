// Kod ya da köy adıyla tesis seçimi (iş emri ve benzeri formlarda ortak)
import { useMemo, useState } from 'react';
import { Dugme, Giris, TurIsaret } from '@/ui/temel';
import { useVeri } from '@/data/sorgular';
import { TUR } from '@/lib/sabitler';
import { norm } from '@/lib/bicim';
import type { Tesis } from '@/lib/tipler';

export function TesisSecici({ id, dbId, sec, hatali, tur }: { id: string; dbId: number | null; sec: (t: Tesis | null) => void; hatali?: boolean; /** yalnız bu türdeki tesisler */ tur?: Tesis['tur'] }) {
  const tesisler = useVeri('tesisler');
  const [q, setQ] = useState('');
  const secili = tesisler.data?.find(t => t.dbId === dbId) || null;
  const adaylar = useMemo(() => { const n = norm(q.trim()); return n.length < 2 ? [] : (tesisler.data || []).filter(t => (!tur || t.tur === tur) && (norm(t.kod).includes(n) || norm(t.koy).includes(n))).slice(0, 8); }, [q, tesisler.data, tur]);
  if (secili) return (
    <div className="secili-oge"><TurIsaret tur={secili.tur} /><span style={{ flex: 1 }}><b>{secili.kod}</b><br /><small>{TUR[secili.tur].ad} · {secili.koy} · {secili.ilce}</small></span>
      <Dugme boy="kucuk" tur="sade" onClick={() => sec(null)}>Değiştir</Dugme></div>);
  return (
    <div style={{ position: 'relative' }}>
      <Giris id={id} value={q} onChange={e => setQ(e.target.value)} placeholder="ör. KS-KUY-0012 ya da köy adı" autoComplete="off" aria-invalid={hatali || undefined} />
      {adaylar.length > 0 && <div className="oneri-liste" role="listbox">{adaylar.map(t => (
        <button key={t.id} role="option" aria-selected={false} type="button" onClick={() => { sec(t); setQ(''); }}>
          <TurIsaret tur={t.tur} /><span><b>{t.kod}</b> <small>{t.koy} · {t.ilce}</small></span></button>))}</div>}
      {q.trim().length >= 2 && !adaylar.length && tesisler.data && <p className="alan__ipucu" style={{ marginTop: 6 }}>Bu aramaya uyan tesis bulunamadı.</p>}
    </div>);
}
