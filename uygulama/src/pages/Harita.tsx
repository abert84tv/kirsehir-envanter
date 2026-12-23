import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { koyAra, koyIndeksiYukle, type Koy } from '@/ortak/koyAra';
import { Layers, Satellite, Map as MapIcon, AlertTriangle, Route } from 'lucide-react';
import { Sayfa } from '@/layout/Sayfa';
import { Harita as HaritaBilesen, type Zemin } from '@/ui/harita';
import { useVeri } from '@/data/sorgular';
import { TESIS_TURLERI, TUR, type TesisTuru } from '@/lib/sabitler';
import { AramaKutusu, Bolumlu, Cip, TurIsaret } from '@/ui/temel';
import { useParam } from '@/ortak/param';
import { norm } from '@/lib/bicim';
import { TesisAyrinti } from './envanter/TesisAyrinti';
import { acikMi } from '@/ortak/ariza';

export default function Harita() {
  const tesis = useVeri('tesisler');
  const ariza = useVeri('arizalar');
  const hat = useVeri('hatlar');
  const [sec, setSec] = useParam('sec');
  const [tur, setTur] = useParam('tur');
  const [katman, setKatman] = useParam('katman', 'tesis,ariza,hat');
  const [q, setQ] = useState('');
  const [zemin, setZemin] = useState<Zemin>(() => (localStorage.getItem('ks2-zemin') as Zemin) || 'sokak');
  const [lat] = useParam('lat'); const [lon] = useParam('lon'); const [ad] = useParam('ad');
  const [, setArama] = useSearchParams();
  const [koyler, setKoyler] = useState<Koy[]>([]);
  useEffect(() => { if (q.trim().length >= 2 && !koyler.length) koyIndeksiYukle().then(setKoyler); }, [q, koyler.length]);
  const koyOneri = useMemo(() => koyAra(koyler, q, 6).filter(k => k.lat != null), [koyler, q]);
  const koyeGit = (k: Koy) => { setQ(''); setArama(p => { const y = new URLSearchParams(p); y.set('lat', String(k.lat)); y.set('lon', String(k.lon)); y.set('ad', `${k.ad}${k.ilce ? ' · ' + k.ilce : ''}`); y.delete('sec'); return y; }); };
  const acik = katman.split(',');
  const katmanDegis = (k: string) => setKatman((acik.includes(k) ? acik.filter(x => x !== k) : [...acik, k]).join(','));
  const turler = tur ? tur.split(',') as TesisTuru[] : TESIS_TURLERI;
  const T = tesis.data || [];
  const gorunen = useMemo(() => {
    const n = norm(q.trim());
    return acik.includes('tesis') ? T.filter(t => turler.includes(t.tur) && (!n || norm(t.kod).includes(n) || norm(t.koy).includes(n))) : [];
  }, [T, turler, q, acik]); // eslint-disable-line react-hooks/exhaustive-deps
  const secili = sec ? T.find(t => t.id === sec) : null;
  const acikAriza = (ariza.data || []).filter(acikMi);
  const odak = lat && lon ? { lat: +lat, lon: +lon, z: 14, etiket: ad || undefined } : null;
  const turDegis = (k: TesisTuru) => { const l = turler.includes(k) ? turler.filter(x => x !== k) : [...turler, k]; setTur(l.length === TESIS_TURLERI.length ? '' : l.join(',')); };
  return (
    <Sayfa baslik="Harita" say={gorunen.length} altBaslik="Tesisler, açık arızalar ve hatlar"
      arac={<>
        <AramaKutusu className="arac-cubugu__arama" deger={q} degis={setQ} yer="Haritada kod veya köy ara" />
        <div className="arac-cubugu__cipler">
          {TESIS_TURLERI.map(k => <Cip key={k} basili={turler.includes(k)} degis={() => turDegis(k)} ikon={<span className="renk-nokta" style={{ background: `var(--t-${k})` }} />}>{TUR[k].cogul}</Cip>)}
        </div>
      </>}
      suzgecler={<>
        <Cip basili={acik.includes('ariza')} degis={() => katmanDegis('ariza')} ikon={<AlertTriangle />} say={acikAriza.length}>Açık arızalar</Cip>
        <Cip basili={acik.includes('hat')} degis={() => katmanDegis('hat')} ikon={<Route />}>Hatlar</Cip>
        <Bolumlu etiket="Harita zemini" deger={zemin} degis={(z: Zemin) => { setZemin(z); localStorage.setItem('ks2-zemin', z); }} secenek={[{ id: 'sokak', ad: 'Sokak', ikon: <MapIcon /> }, { id: 'uydu', ad: 'Uydu', ikon: <Satellite /> }]} />
      </>}
      ayrinti={secili ? <TesisAyrinti key={secili.id} tesis={secili} kapat={() => setSec('')} /> : null}>
      <div className="icerik-kart" style={{ position: 'relative' }}>
        <HaritaBilesen tesisler={gorunen} arizalar={acik.includes('ariza') ? acikAriza : []} hatlar={acik.includes('hat') ? hat.data || [] : []} secili={sec || null} sec={setSec} zemin={zemin} odak={odak} etiket="Tesis haritası" />
        {koyOneri.length > 0 && <div className="harita-koy-oneri" role="listbox" aria-label="Uygun köyler">
          <small>Köyler</small>
          {koyOneri.map(k => <button key={k.ad + k.ilce} type="button" role="option" aria-selected={false} onClick={() => koyeGit(k)}><MapPin size={15} aria-hidden /><span><b>{k.ad}</b>{k.ilce && <small> · {k.ilce}</small>}</span></button>)}
        </div>}
        <div className="harita-lejant" aria-hidden>
          <span><Layers size={14} /> {gorunen.length} tesis</span>
          {TESIS_TURLERI.filter(k => turler.includes(k)).map(k => <span key={k}><TurIsaret tur={k} />{TUR[k].ad}</span>)}
        </div>
      </div>
    </Sayfa>
  );
}
