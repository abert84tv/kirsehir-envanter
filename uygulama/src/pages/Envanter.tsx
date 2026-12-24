import { useMemo, useState } from 'react';
import { Plus, Database, MapPin, SlidersHorizontal, Upload, Route } from 'lucide-react';
import { AktarimPenceresi } from './envanter/AktarimPenceresi';
import { ProjeYukle } from './envanter/ProjeYukle';
import { AcilirMenu } from '@/ui/katman';
import { Sayfa } from '@/layout/Sayfa';
import { VeriTablosu, type Sutun } from '@/ui/tablo';
import { AramaKutusu, BosDurum, Cip, Dugme, ListeIskeleti, Rozet, Secim, Serit, TurIsaret } from '@/ui/temel';
import { useVeri } from '@/data/sorgular';
import { useOturum } from '@/data/oturum';
import { TESIS_DURUM, TESIS_TURLERI, TUR, type TesisDurum, type TesisTuru } from '@/lib/sabitler';
import type { Tesis } from '@/lib/tipler';
import { goreli } from '@/lib/bicim';
import { ILCELER, doluluk, tesisMetni } from '@/ortak/tesis';
import { listeRaporu } from '@/lib/rapor';
import { DisaAktarDugmesi } from '@/ui/rapor';
import { eslesir, kelimeler } from '@/ortak/arama';
import { useParam } from '@/ortak/param';
import { TesisAyrinti } from './envanter/TesisAyrinti';
import { TesisFormu } from './envanter/TesisFormu';
import { useNavigate } from 'react-router-dom';

export default function Envanter() {
  const { data, isLoading, error } = useVeri('tesisler');
  const { yetki } = useOturum();
  const git = useNavigate();
  const [q, setQ] = useParam('q');
  const [tur, setTur] = useParam('tur');
  const [ilce, setIlce] = useParam('ilce');
  const [durum, setDurum] = useParam('durum');
  const [eksik, setEksik] = useParam('eksik');
  const [sec, setSec] = useParam('sec');
  const [yeni, setYeni] = useState(false);
  const [aktar, setAktar] = useState(false);
  const [proje, setProje] = useState(false);
  const tum = data || [];
  const turSay = useMemo(() => Object.fromEntries(TESIS_TURLERI.map(t => [t, tum.filter(x => x.tur === t).length])), [tum]);
  const liste = useMemo(() => {
    const k = kelimeler(q);
    return tum.filter(t => (!tur || t.tur === tur) && (!ilce || t.ilce === ilce) && (!durum || t.durum === durum)
      && (!eksik || doluluk(t).oran < .5)
      && (!k.length || eslesir(tesisMetni(t), k)));
  }, [tum, q, tur, ilce, durum, eksik]);
  const secili = sec ? tum.find(t => t.id === sec) : null;
  const sutunlar: Sutun<Tesis>[] = [
    { id: 'kod', ad: 'Kod', deger: t => t.kod, hucre: t => <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontWeight: 600 }}><TurIsaret tur={t.tur} />{t.kod}</span> },
    { id: 'tur', ad: 'Tür', deger: t => TUR[t.tur].ad, hucre: t => TUR[t.tur].ad, ikincil: true },
    { id: 'koy', ad: 'Köy', deger: t => t.koy, hucre: t => t.koy || <span style={{ color: 'var(--fg-4)' }}>—</span> },
    { id: 'ilce', ad: 'İlçe', deger: t => t.ilce, hucre: t => t.ilce },
    { id: 'durum', ad: 'Durum', deger: t => t.durum, hucre: t => <Rozet ton={TESIS_DURUM[t.durum].ton}>{TESIS_DURUM[t.durum].ad}</Rozet> },
    { id: 'yil', ad: 'Yıl', deger: t => +t.yil || 0, hucre: t => t.yil || '—', sag: true, ikincil: true },
    { id: 'dol', ad: 'Bilgi', deger: t => doluluk(t).oran, hucre: t => { const d = doluluk(t); return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><span className="ilerleme" style={{ width: 64 }}><span style={{ width: `${d.oran * 100}%`, background: d.oran > .7 ? 'var(--ok)' : d.oran > .3 ? 'var(--warn)' : 'var(--danger)' }} /></span><span className="sayi" style={{ color: 'var(--fg-3)', fontSize: 12 }}>%{Math.round(d.oran * 100)}</span></span>; } },
    { id: 'gun', ad: 'Güncelleme', deger: t => t.guncellendi || '', hucre: t => goreli(t.guncellendi), ikincil: true }
  ];
  const raporu = () => listeRaporu(tur ? `${TUR[tur as TesisTuru].cogul} listesi` : 'Envanter listesi',
    [{ ad: 'Kod' }, { ad: 'Tür' }, { ad: 'Durum' }, { ad: 'İlçe' }, { ad: 'Köy' }, { ad: 'Enlem', tur: 'sayi', kesir: 6 }, { ad: 'Boylam', tur: 'sayi', kesir: 6 }, { ad: 'Yapım yılı' }, { ad: 'Bilgi doluluğu', tur: 'yuzde' }],
    liste.map(t => [t.kod, TUR[t.tur].ad, TESIS_DURUM[t.durum].ad, t.ilce, t.koy, t.lat, t.lon, t.yil, Math.round(doluluk(t).oran * 100)]),
    { filtre: [ilce && `İlçe: ${ilce}`, durum && `Durum: ${TESIS_DURUM[durum as TesisDurum]?.ad}`, eksik && 'Bilgisi eksik olanlar', q && `Arama: ${q}`],
      grafik: { baslik: 'İlçelere göre', tur: 'yatay', etiketler: ILCELER.filter(i => liste.some(t => t.ilce === i)), seriler: [{ ad: 'Tesis', degerler: ILCELER.filter(i => liste.some(t => t.ilce === i)).map(i => liste.filter(t => t.ilce === i).length) }] } });
  const suzgecVar = !!(tur || ilce || durum || eksik || q);
  return (
    <Sayfa baslik={tur ? TUR[tur as TesisTuru].cogul : 'Envanter'} yol={tur ? [{ ad: 'Envanter', to: '/envanter' }] : []} say={isLoading ? undefined : liste.length}
      altBaslik={tur ? TUR[tur as TesisTuru].tam : 'Bütün su ve elektrik tesisleri'}
      eylem={<>
        <Dugme ikon={<MapPin />} onClick={() => git('/harita' + (tur ? `?tur=${tur}` : ''))}>Haritada</Dugme>
        <DisaAktarDugmesi rapor={raporu} devreDisi={!liste.length} />
        {yetki('create') && <AcilirMenu sag tetik={ac => <Dugme ikon={<Upload />} onClick={ac}>İçe aktar</Dugme>} ogeler={[
          { ad: 'Tesis listesi: Excel / CSV, NetCAD nokta (NCN), DXF, KML', ikon: <Upload />, tik: () => setAktar(true) },
          { ad: 'Şebeke projesi: çizim + hesap tablosu (PDF)', ikon: <Route />, tik: () => setProje(true) }
        ]} />}
        {yetki('create') && <Dugme tur="ana" ikon={<Plus />} onClick={() => setYeni(true)}>Yeni tesis</Dugme>}
      </>}
      arac={<>
        <AramaKutusu className="arac-cubugu__arama" deger={q} degis={setQ} yer="Kod, köy veya ilçe ara  ( / )" kisayol />
        <div className="arac-cubugu__cipler">
          <Cip basili={!tur} degis={() => setTur('')} say={tum.length}>Tümü</Cip>
          {TESIS_TURLERI.filter(k => turSay[k]).map(k => <Cip key={k} basili={tur === k} degis={() => setTur(tur === k ? '' : k)} say={turSay[k]}>{TUR[k].cogul}</Cip>)}
        </div>
      </>}
      suzgecSay={[ilce, durum, eksik].filter(Boolean).length}
      suzgecler={<>
          <Secim value={ilce} onChange={e => setIlce(e.target.value)} aria-label="İlçe" style={{ width: 'auto', height: 32 }}><option value="">Bütün ilçeler</option>{ILCELER.map(i => <option key={i}>{i}</option>)}</Secim>
          <Secim value={durum} onChange={e => setDurum(e.target.value)} aria-label="Durum" style={{ width: 'auto', height: 32 }}><option value="">Her durum</option>{Object.entries(TESIS_DURUM).map(([k, v]) => <option key={k} value={k}>{v.ad}</option>)}</Secim>
          <Cip basili={!!eksik} degis={() => setEksik(eksik ? '' : '1')} ikon={<SlidersHorizontal />}>Bilgisi eksik</Cip>
      </>}
      ayrinti={secili ? <TesisAyrinti key={secili.id} tesis={secili} kapat={() => setSec('')} /> : null}>
      {error && !data && <div style={{ padding: '0 var(--s-6) var(--s-4)' }}><Serit ton="tehlike">Tesisler yüklenemedi: {error.message}</Serit></div>}
      <div className="icerik-kart">
        {isLoading ? <ListeIskeleti /> : (
          <VeriTablosu etiket="Tesis listesi" satirlar={liste} sutunlar={sutunlar} anahtar={t => t.id} secili={sec} sec={t => setSec(t.id)} varsayilanSira={{ id: 'kod', yon: 1 }}
            kart={t => ({ sol: <TurIsaret tur={t.tur} />, ust: <>{t.kod}{t.durum !== 'aktif' && <Rozet ton={TESIS_DURUM[t.durum].ton}>{TESIS_DURUM[t.durum].ad}</Rozet>}</>, alt: `${TUR[t.tur].ad} · ${t.koy || '—'} · ${t.ilce}` })}
            bos={<BosDurum ikon={<Database />} baslik={suzgecVar ? 'Bu süzgeçle kayıt yok' : 'Henüz tesis yok'} aciklama={suzgecVar ? 'Arama ya da süzgeçleri değiştirin.' : 'İlk tesisi “Yeni tesis” ile ekleyin.'}
              eylem={suzgecVar ? <Dugme onClick={() => { setQ(''); setTur(''); setIlce(''); setDurum(''); setEksik(''); }}>Süzgeçleri temizle</Dugme> : undefined} />} />)}
        {!isLoading && liste.length > 0 && <div className="icerik-kart__alt"><span>{liste.length} kayıt{suzgecVar ? ` (toplam ${tum.length})` : ''}</span><span className="masaustu-yalniz">↑↓ ile gezin, Enter ile açın</span></div>}
      </div>
      <TesisFormu acik={yeni} kapat={() => setYeni(false)} varsayilanTur={(tur as TesisTuru) || 'kuyu'} />
      {aktar && <AktarimPenceresi kapat={() => setAktar(false)} />}
      {proje && <ProjeYukle kapat={() => setProje(false)} />}
    </Sayfa>
  );
}
