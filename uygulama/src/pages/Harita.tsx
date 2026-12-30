// Harita: tesisler tür simgeleriyle, süzgeçler, köy arama, ekrandaki tesislerin listesi ve ölçüm araçları (hat kesiti, koordinat dönüştür)
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MapPin, Satellite, Map as MapIcon, AlertTriangle, Route, Ruler, Compass, Crosshair, Wrench, Plus, LocateFixed, List, Info, X, Waves, CheckCircle2, Share2, Type } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useSuDurumuHalkalari, SU_HALKA_LEJANT } from '@/izleme/haritaKatmani';
import { Sayfa, AyrintiPanel } from '@/layout/Sayfa';
import { Harita as HaritaBilesen, simgeHtml, type Zemin } from '@/ui/harita';
import { hatGorunumleri } from '@/ortak/hat';
import { useVeri } from '@/data/sorgular';
import { TESIS_DURUM, TESIS_TURLERI, TUR, type TesisTuru } from '@/lib/sabitler';
import { AramaKutusu, Bolumlu, Cip, Dugme, Secim, TurIsaret, Rozet } from '@/ui/temel';
import { AcilirMenu } from '@/ui/katman';
import { useParam } from '@/ortak/param';
import { eslesir, kelimeler } from '@/ortak/arama';
import { ILCELER, tesisMetni } from '@/ortak/tesis';
import { bakimDurum } from '@/ortak/bakim';
import { koyAra, koyIndeksiYukle, type Koy } from '@/ortak/koyAra';
import { acikMi } from '@/ortak/ariza';
import { TesisAyrinti } from './envanter/TesisAyrinti';
import { useEkran } from '@/ui/ekran';
import { KesitPaneli } from './harita/KesitPaneli';
import { NoktaPaneli } from './harita/NoktaPaneli';
import { TesisFormu } from './envanter/TesisFormu';
import { useOturum } from '@/data/oturum';
import { KoordinatPenceresi } from './harita/KoordinatPenceresi';
import type { Tesis } from '@/lib/tipler';
import { agTuru, BAG_RENK, BAG_TUR, baglantilar, baglantiYaz, donguOlur, haritaBaglari, varsayilanTur, type BagTur } from '@/koy3b/ag';
import { useBaglantiYaz } from './envanter/BaglantiBolumu';
import { uzunluk, uzunlukYaz } from '@/ortak/hat';

type Alan = { s: number; w: number; n: number; e: number };

export default function Harita() {
  const { telefon } = useEkran();
  const git = useNavigate();
  const tesis = useVeri('tesisler');
  const ariza = useVeri('arizalar');
  const hat = useVeri('hatlar');
  const [sec, setSec] = useParam('sec');
  const [tur, setTur] = useParam('tur');
  const [katman, setKatman] = useParam('katman', 'tesis,ariza,hat,bag');
  const [durum, setDurum] = useParam('durum');
  const [ilce, setIlce] = useParam('ilce');
  const [ozel, setOzel] = useParam('ozel'); // arizali | bakim | yaklasik
  const [arac, setArac] = useParam('arac'); // kesit | liste
  const [q, setQ] = useState('');
  const [zemin, setZemin] = useState<Zemin>(() => (localStorage.getItem('ks2-zemin') as Zemin) || 'sokak');
  // Zemindeki yer ve yol adları kapatılabilir (kalabalık yerde simgeler okunur kalsın); seçim cihazda saklanır
  const [yazilar, setYazilar] = useState(() => localStorage.getItem('ks2-harita-yazilar') !== '0');
  const yaziDegis = () => { const y = !yazilar; setYazilar(y); localStorage.setItem('ks2-harita-yazilar', y ? '1' : '0'); };
  const [lat] = useParam('lat'); const [lon] = useParam('lon'); const [ad] = useParam('ad');
  const [, setArama] = useSearchParams();
  const [koyler, setKoyler] = useState<Koy[]>([]);
  const [kesit, setKesit] = useState<[number, number][]>([]);
  const [nokta, setNokta] = useState<[number, number][]>([]);
  const [imlec, setImlec] = useState<[number, number] | null>(null);
  const [koordBas, setKoordBas] = useState<{ lat: number; lon: number } | undefined>();
  // Haritadan tesis ekleme: dokunulan nokta, bulunduğu yer ya da yazılan koordinat
  const [yeniKonum, setYeniKonum] = useState<{ lat?: number; lon?: number; yaklasik?: boolean; kaynak?: string; yok?: boolean } | null>(null);
  const [konumHata, setKonumHata] = useState('');
  const yeniKonumNesne = useMemo(() => (yeniKonum && yeniKonum.lat != null ? { lat: yeniKonum.lat, lon: yeniKonum.lon!, yaklasik: yeniKonum.yaklasik, kaynak: yeniKonum.kaynak } : null), [yeniKonum]);
  const { yetki } = useOturum();
  // Haritadan bağlama: önce kuyu/kaynak/depo (kaynak), sonra suyu verdiği depo (hedef) seçilir
  const [bagla, setBagla] = useState<{ kaynak?: string; hedef?: string; tur: BagTur; uyari?: string } | null>(null);
  const bagYaz = useBaglantiYaz();
  const bulunduguYer = () => { setKonumHata(''); if (!navigator.geolocation) { setKonumHata('Bu cihaz konum vermiyor.'); return; }
    navigator.geolocation.getCurrentPosition(p => setYeniKonum({ lat: p.coords.latitude, lon: p.coords.longitude, yaklasik: p.coords.accuracy > 30, kaynak: 'Haritadan eklendi (telefon konumu)' }),
      e => setKonumHata(e.code === 1 ? 'Konum izni verilmedi. Tarayıcı ayarlarından bu siteye konum izni verin.' : 'Konum bulunamadı; açık alanda tekrar deneyin.'), { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }); };
  const [koord, setKoord_] = useState(() => new URLSearchParams(location.search).get('arac') === 'koord');
  useEffect(() => { if (arac === 'koord') setKoord_(true); }, [arac]);
  const setKoord = (v: boolean) => { setKoord_(v); if (!v && arac === 'koord') setArac(''); };
  const [lejant, setLejant] = useState(false);
  const [alan, setAlan_] = useState<Alan | null>(null);
  // Yalnız görünen alan gerçekten değişince güncellenir (yeniden çizim döngüsü olmasın)
  const setAlan = useCallback((b: Alan) => setAlan_(o => (o && Math.abs(o.s - b.s) < 1e-6 && Math.abs(o.n - b.n) < 1e-6 && Math.abs(o.w - b.w) < 1e-6 && Math.abs(o.e - b.e) < 1e-6 ? o : b)), []);
  useEffect(() => { if (q.trim().length >= 2 && !koyler.length) koyIndeksiYukle().then(setKoyler); }, [q, koyler.length]);
  const koyOneri = useMemo(() => koyAra(koyler, q, 6).filter(k => k.lat != null), [koyler, q]);
  const koyeGit = (k: Koy) => { setQ(''); setArama(p => { const y = new URLSearchParams(p); y.set('lat', String(k.lat)); y.set('lon', String(k.lon)); y.set('ad', `${k.ad}${k.ilce ? ' · ' + k.ilce : ''}`); y.delete('sec'); return y; }); };
  const acik = useMemo(() => katman.split(','), [katman]);
  const katmanDegis = (k: string) => setKatman((acik.includes(k) ? acik.filter(x => x !== k) : [...acik, k]).join(','));
  const turler = useMemo(() => (tur ? tur.split(',') as TesisTuru[] : TESIS_TURLERI), [tur]);
  const T = tesis.data || [];
  const acikAriza = useMemo(() => (ariza.data || []).filter(acikMi), [ariza.data]);
  const arizaliDb = useMemo(() => new Set(acikAriza.map(f => f.tesisDbId).filter((x): x is number => x != null)), [acikAriza]);
  const gorunen = useMemo(() => {
    const k = kelimeler(q);
    if (!acik.includes('tesis')) return [];
    return T.filter(t => turler.includes(t.tur) && (!durum || t.durum === durum) && (!ilce || t.ilce === ilce)
      && (ozel !== 'arizali' || (t.dbId != null && arizaliDb.has(t.dbId)) || t.durum === 'ariza')
      && (ozel !== 'bakim' || bakimDurum(t).durum === 'gecikmis')
      && (ozel !== 'yaklasik' || t.konumYaklasik || t.lat == null)
      && (!k.length || eslesir(tesisMetni(t), k)));
  }, [T, turler, q, acik, durum, ilce, ozel, arizaliDb]);
  const hatlarG = useMemo(() => (acik.includes('hat') ? hat.data || [] : []), [acik, hat.data]);
  // Açıklamada görünen hat grupları (Hat 1, Hat 2 …) renkleriyle; en çok 5
  const hatGrup = useMemo(() => { const m = new Map<string, string>(); for (const g of hatGorunumleri(hatlarG).values()) if (!m.has(g.ad)) m.set(g.ad, g.renk); return [...m].sort((a, b) => a[0].localeCompare(b[0], 'tr', { numeric: true })).slice(0, 5); }, [hatlarG]);
  const arizaG = useMemo(() => (acik.includes('ariza') ? acikAriza : []), [acik, acikAriza]);
  const kapananAriza = useMemo(() => (ariza.data || []).filter(f => f.durum === 'cozuldu'), [ariza.data]);
  const kapananG = useMemo(() => (acik.includes('kapali') ? kapananAriza : []), [acik, kapananAriza]);
  const su = useSuDurumuHalkalari(T, acik.includes('su'));
  const ekranda = useMemo(() => (alan ? gorunen.filter(t => t.lat != null && t.lat >= alan.s && t.lat <= alan.n && t.lon! >= alan.w && t.lon! <= alan.e) : []), [gorunen, alan]);
  const secili = sec ? T.find(t => t.id === sec) : null;
  const odak = lat && lon ? { lat: +lat, lon: +lon, z: 14, etiket: ad || undefined } : null;
  const turDegis = (k: TesisTuru) => { const l = turler.includes(k) ? turler.filter(x => x !== k) : [...turler, k]; setTur(l.length === TESIS_TURLERI.length ? '' : l.join(',')); };
  const suzgecSay = [durum, ilce, ozel].filter(Boolean).length + (tur ? 1 : 0);
  const temizle = () => setArama(p => { const y = new URLSearchParams(p); for (const k of ['tur', 'durum', 'ilce', 'ozel']) y.delete(k); return y; });
  const kesitAcik = arac === 'kesit';
  const noktaAcik = arac === 'nokta';
  const ekleAcik = arac === 'ekle';
  const cizimAcik = kesitAcik || noktaAcik || ekleAcik;
  // Kesit kipinde tesise dokunmak noktayı tam tesisin üstüne koyar
  const tesisSec = (id: string) => { if (ekleAcik) return;
    if (bagla) { baglaDokun(id); return; } if (cizimAcik) { const t = T.find(x => x.id === id); if (t?.lat != null) (kesitAcik ? setKesit : setNokta)(n => [...n, [t.lat!, t.lon!]]); return; } setArac(''); setSec(id); };
  const noktaKapat = () => { setArac(''); setNokta([]); };
  const donusturucu = (p: { lat: number; lon: number }) => { setKoordBas(p); setKoord(true); };
  const konumsuz = T.filter(t => t.lat == null).length;
  const gorunenKod = useMemo(() => new Set(gorunen.map(t => t.kod)), [gorunen]);
  const baglaKaynak = bagla?.kaynak ? T.find(t => t.id === bagla.kaynak) : undefined;
  const baglaHedef = bagla?.hedef ? T.find(t => t.id === bagla.hedef) : undefined;
  const baglaBasla = (kaynakId?: string) => { const t = kaynakId ? T.find(x => x.id === kaynakId) : undefined; setArac(''); setSec(''); setBagla({ kaynak: kaynakId, tur: t ? varsayilanTur(t) : 'terfi' }); };
  const baglaDokun = (id: string) => {
    const t = T.find(x => x.id === id); if (!t || !bagla) return;
    if (!bagla.kaynak) {
      if (!agTuru(t)) { setBagla({ ...bagla, uyari: `${TUR[t.tur].ad} su ağına bağlanmaz; kuyu, kaynak ya da depo seçin.` }); return; }
      if (!t.dbId || !t.yazilabilir) { setBagla({ ...bagla, uyari: `${t.kod} kaydını değiştirme yetkiniz yok.` }); return; }
      setBagla({ kaynak: t.id, tur: varsayilanTur(t) }); return;
    }
    const k = baglaKaynak!;
    if (t.id === k.id) { setBagla({ ...bagla, hedef: undefined, uyari: 'Aynı tesis seçildi; suyu verdiği depoya dokunun.' }); return; }
    if (t.tur !== 'depo') { setBagla({ ...bagla, uyari: `${t.kod} bir depo değil; su yalnız depoya bağlanır.` }); return; }
    if (baglantilar(k).some(b => b.hedef === t.kod)) { setBagla({ ...bagla, uyari: `${k.kod} zaten ${t.kod} deposuna bağlı.` }); return; }
    if (k.tur === 'depo' && donguOlur(T, k.kod, t.kod)) { setBagla({ ...bagla, hedef: undefined, uyari: `${t.kod} zaten ${k.kod} deposuna su veriyor; iki depo birbirine bağlanamaz.` }); return; }
    setBagla({ ...bagla, hedef: t.id, tur: k.tur === 'depo' ? 'isale' : bagla.tur, uyari: undefined });
  };
  const baglaKaydet = async () => {
    if (!baglaKaynak || !baglaHedef || !bagla) return;
    const ok = await bagYaz.kaydet(baglantiYaz(baglaKaynak, [...baglantilar(baglaKaynak), { hedef: baglaHedef.kod, tur: bagla.tur }]), `${baglaKaynak.kod} → ${baglaHedef.kod} bağlantısı eklendi.`);
    if (ok) setBagla(null);
  };
  const baglarG = useMemo(() => {
    const l: { a: [number, number]; b: [number, number]; renk: string; ipucu: string; kesik?: boolean }[] = acik.includes('bag') || bagla ? haritaBaglari(T).filter(x => gorunenKod.has(x.kaynak) || gorunenKod.has(x.hedef)) : [];
    if (baglaKaynak?.lat != null && baglaHedef?.lat != null && bagla) l.push({ a: [baglaKaynak.lat, baglaKaynak.lon!], b: [baglaHedef.lat, baglaHedef.lon!], renk: BAG_RENK[bagla.tur], ipucu: 'Kaydedilmedi', kesik: true });
    return l;
  }, [T, acik, bagla, baglaKaynak, baglaHedef, gorunenKod]);
  const bagSay = useMemo(() => T.reduce((n, t) => n + baglantilar(t).length, 0), [T]);

  const ayrinti = kesitAcik ? (telefon ? null : <KesitPaneli noktalar={kesit} setNoktalar={setKesit} imlec={setImlec} kapat={() => { setArac(''); setKesit([]); setImlec(null); }} />)
    : noktaAcik ? (telefon ? null : <NoktaPaneli noktalar={nokta} setNoktalar={setNokta} kapat={noktaKapat} donusturucu={donusturucu} tesisEkle={yetki('create') ? p => setYeniKonum({ ...p, kaynak: 'Haritadan eklendi (alınan koordinat)' }) : undefined} />)
    : secili ? <TesisAyrinti key={secili.id} tesis={secili} kapat={() => setSec('')} kisa haritadaBagla={agTuru(secili) ? () => baglaBasla(secili.id) : undefined} />
    : arac === 'liste' ? <EkrandakiListe liste={ekranda} sec={tesisSec} kapat={() => setArac('')} arizali={arizaliDb} /> : null;

  return (
    <Sayfa yanPanel baslik="Harita" say={gorunen.length} altBaslik={`${gorunen.length} tesis haritada${konumsuz ? ` · ${konumsuz} tesisin konumu yok` : ''}`}
      eylem={<><AcilirMenu sag tetik={ac => <Dugme className="btn--etiketli" ikon={<Wrench />} onClick={ac}>{telefon ? 'Ölçüm' : 'Ölçüm araçları'}</Dugme>} ogeler={[
        { ad: 'Hat kesiti: mesafe ve yükseklik', ikon: <Ruler />, tik: () => { setSec(''); setArac('kesit'); } },
        { ad: 'Koordinat al: haritaya dokun ya da konumunu bul', ikon: <Crosshair />, tik: () => { setSec(''); setArac('nokta'); } },
        { ad: 'Koordinat dönüştür', ikon: <Compass />, tik: () => { setKoordBas(undefined); setKoord(true); } }
      ]} />{yetki('create') && <AcilirMenu sag tetik={ac => <Dugme tur="ana" className="btn--etiketli" ikon={<Plus />} onClick={ac}>{telefon ? 'Ekle' : 'Tesis ekle'}</Dugme>} ogeler={[
        { ad: 'Haritada yerini işaretle', ikon: <MapPin />, tik: () => { setSec(''); setArac('ekle'); } },
        { ad: 'Bulunduğum yere ekle', ikon: <LocateFixed />, tik: bulunduguYer },
        { ad: 'Koordinat yazarak ekle (ITRF96, ED50, UTM, enlem-boylam)', ikon: <Compass />, tik: () => setYeniKonum({ yok: true }) }
      ]} />}{yetki('write') && <Dugme className="btn--etiketli" ikon={<Share2 />} aria-pressed={!!bagla} onClick={() => (bagla ? setBagla(null) : baglaBasla())}>{telefon ? 'Bağla' : 'Depoya bağla'}</Dugme>}</>}
      arac={<>
        <AramaKutusu className="arac-cubugu__arama" deger={q} degis={setQ} yer="Köy, tesis kodu ya da tür ara" />
        <div className="arac-cubugu__cipler">
          {TESIS_TURLERI.map(k => <Cip key={k} basili={turler.includes(k)} degis={() => turDegis(k)} ikon={<span className="renk-nokta" style={{ background: `var(--t-${k})` }} />} say={T.filter(t => t.tur === k).length}>{TUR[k].cogul}</Cip>)}
        </div>
      </>}
      suzgecSay={suzgecSay}
      suzgecler={<>
        <Secim value={durum} onChange={e => setDurum(e.target.value)} aria-label="Durum" style={{ width: 'auto', height: 32 }}><option value="">Her durum</option>{Object.entries(TESIS_DURUM).map(([k, v]) => <option key={k} value={k}>{v.ad}</option>)}</Secim>
        <Secim value={ilce} onChange={e => setIlce(e.target.value)} aria-label="İlçe" style={{ width: 'auto', height: 32 }}><option value="">Bütün ilçeler</option>{ILCELER.map(i => <option key={i}>{i}</option>)}</Secim>
        <Cip basili={ozel === 'arizali'} degis={() => setOzel(ozel === 'arizali' ? '' : 'arizali')} ikon={<AlertTriangle />}>Arızalı tesisler</Cip>
        <Cip basili={ozel === 'bakim'} degis={() => setOzel(ozel === 'bakim' ? '' : 'bakim')}>Bakımı gecikmiş</Cip>
        <Cip basili={ozel === 'yaklasik'} degis={() => setOzel(ozel === 'yaklasik' ? '' : 'yaklasik')}>Konumu yaklaşık</Cip>
        <Cip basili={acik.includes('ariza')} degis={() => katmanDegis('ariza')} ikon={<AlertTriangle />} say={acikAriza.length}>Arızaları göster</Cip>
        <Cip basili={acik.includes('kapali')} degis={() => katmanDegis('kapali')} ikon={<CheckCircle2 />} say={kapananAriza.length}>Kapanan arızalar</Cip>
        <Cip basili={acik.includes('hat')} degis={() => katmanDegis('hat')} ikon={<Route />}>Hatları göster</Cip>
        <Cip basili={acik.includes('bag')} degis={() => katmanDegis('bag')} ikon={<Share2 />} say={bagSay}>Su bağlantıları</Cip>
        {su.izinli && <Cip basili={acik.includes('su')} degis={() => katmanDegis('su')} ikon={<Waves />} say={su.sorunlu || undefined}>Köylerde su durumu</Cip>}
        <Cip basili={yazilar} degis={yaziDegis} ikon={<Type />}>Haritadaki yazılar</Cip>
        <Bolumlu etiket="Harita zemini" deger={zemin} degis={(z: Zemin) => { setZemin(z); localStorage.setItem('ks2-zemin', z); }} secenek={[{ id: 'sokak', ad: 'Sokak', ikon: <MapIcon /> }, { id: 'uydu', ad: 'Uydu', ikon: <Satellite /> }]} />
        {suzgecSay > 0 && <Dugme boy="kucuk" tur="sade" ikon={<X />} onClick={temizle}>Süzgeçleri temizle</Dugme>}
      </>}
      ayrinti={ayrinti}>
      <div className="icerik-kart harita-alan" style={{ position: 'relative' }}>
        <HaritaBilesen konumDugmesi tesisler={gorunen} arizalar={arizaG} kapananlar={kapananG} arizaSec={f => git(`/isler?gorunum=liste&sec=${f.id}`)} hatlar={hatlarG}
          uzunBas={yetki('create') && !kesitAcik && !noktaAcik ? (la, lo) => { setSec(''); setArac(''); setYeniKonum({ lat: la, lon: lo, kaynak: 'Haritadan eklendi (basılı tutulan nokta)' }); } : undefined} secili={sec || null} sec={tesisSec} zemin={zemin} odak={odak} etiket="Tesis haritası"
          tikla={kesitAcik ? (la, lo) => setKesit(n => [...n, [la, lo]]) : noktaAcik ? (la, lo) => setNokta(n => [...n, [la, lo]]) : ekleAcik ? (la, lo) => { setArac(''); setYeniKonum({ lat: la, lon: lo, kaynak: 'Haritadan eklendi (işaretlenen nokta)' }); } : undefined} cizim={kesitAcik ? kesit : noktaAcik ? nokta : undefined} imlec={kesitAcik ? imlec : null} alan={setAlan} sinirla={!suzgecSay && !q} halkalar={su.halkalar} baglar={baglarG} yazisiz={!yazilar} />
        {kesitAcik && telefon && <KesitPaneli kompakt noktalar={kesit} setNoktalar={setKesit} imlec={setImlec} kapat={() => { setArac(''); setKesit([]); setImlec(null); }} />}
        {noktaAcik && telefon && <NoktaPaneli kompakt noktalar={nokta} setNoktalar={setNokta} kapat={noktaKapat} donusturucu={donusturucu} tesisEkle={yetki('create') ? p => setYeniKonum({ ...p, kaynak: 'Haritadan eklendi (alınan koordinat)' }) : undefined} />}
        {bagla && <div className="harita-ipucu harita-ipucu--eylem harita-bagla" role="status" data-testid="harita-bagla">
          <Share2 size={15} aria-hidden />
          {!baglaKaynak ? <span>Bağlanacak kuyu, kaynak ya da depoya dokunun</span>
            : !baglaHedef ? <span><b>{baglaKaynak.kod}</b> → suyu verdiği depoya dokunun</span>
            : <><span><b>{baglaKaynak.kod}</b> → <b>{baglaHedef.kod}</b>{baglaKaynak.lat != null && baglaHedef.lat != null ? ` · kuş uçuşu ${uzunlukYaz(uzunluk([[baglaKaynak.lat, baglaKaynak.lon!], [baglaHedef.lat, baglaHedef.lon!]]))}` : ''}</span>
              <Secim aria-label="Nasıl gider" value={bagla.tur} onChange={e => setBagla({ ...bagla, tur: e.target.value as BagTur })} style={{ width: 'auto', height: 30 }}>{(Object.keys(BAG_TUR) as BagTur[]).map(k => <option key={k} value={k}>{BAG_TUR[k].ad}</option>)}</Secim>
              <Dugme boy="kucuk" tur="ana" disabled={bagYaz.bekliyor} onClick={() => void baglaKaydet()}>Bağla</Dugme></>}
          {bagla.uyari && <small role="alert" style={{ color: 'var(--danger)', flexBasis: '100%' }}>{bagla.uyari}</small>}
          <Dugme boy="kucuk" tur="sade" onClick={() => setBagla(null)}>Vazgeç</Dugme>
        </div>}
        {ekleAcik && <div className="harita-ipucu harita-ipucu--eylem"><MapPin size={15} aria-hidden /> Tesisin yerine dokunun <Dugme boy="kucuk" tur="sade" onClick={() => setArac('')}>Vazgeç</Dugme></div>}
        {konumHata && <div className="harita-ipucu harita-ipucu--eylem" role="alert">{konumHata} <Dugme boy="kucuk" tur="sade" onClick={() => setKonumHata('')}>Tamam</Dugme></div>}
        {noktaAcik && !nokta.length && <div className="harita-ipucu"><Crosshair size={15} aria-hidden /> Koordinatını almak istediğiniz yere dokunun</div>}
        {kesitAcik && <div className="harita-ipucu"><Ruler size={15} aria-hidden /> Güzergâh boyunca sırayla dokunun · {kesit.length} nokta</div>}
        {koyOneri.length > 0 && <div className="harita-koy-oneri" role="listbox" aria-label="Uygun köyler">
          <small>Köyler</small>
          {koyOneri.map(k => <button key={k.ad + k.ilce} type="button" role="option" aria-selected={false} onClick={() => koyeGit(k)}><MapPin size={15} aria-hidden /><span><b>{k.ad}</b>{k.ilce && <small> · {k.ilce}</small>}</span></button>)}
        </div>}
        {!cizimAcik && alan && <Dugme boy="kucuk" className="harita-ekran-liste" ikon={<List />} onClick={() => { setSec(''); setArac(arac === 'liste' ? '' : 'liste'); }}>{ekranda.length} tesis ekranda</Dugme>}
        {!(cizimAcik && telefon) && <Dugme boy="kucuk" className="lejant-dugme" ikon={<Info />} onClick={() => setLejant(!lejant)} aria-expanded={lejant}>Simgeler</Dugme>}
        <div className="harita-lejant" data-acik={lejant || undefined}>
          {TESIS_TURLERI.filter(k => turler.includes(k)).map(k => <span key={k}><i className="lejant-simge" dangerouslySetInnerHTML={{ __html: simgeHtml(k) }} />{TUR[k].ad}</span>)}
          <span><i className="lejant-ornek" style={{ background: '#94a3b8', boxShadow: '0 0 0 2px var(--danger)' }} />Açık arızası var</span>
          <span><i className="lejant-ornek" style={{ background: 'var(--danger)' }}><AlertTriangle aria-hidden /></i>Şebeke arızası</span>
          <span><i className="lejant-ornek" style={{ background: '#94a3b8', opacity: .5 }} />Pasif</span>
          <span><i className="lejant-ornek" style={{ background: '#94a3b8', borderStyle: 'dashed', borderColor: '#334155' }} />Konum yaklaşık</span>
          {acik.includes('su') && su.halkalar.length > 0 && SU_HALKA_LEJANT.map(([ad, renk]) => <span key={ad}><i className="lejant-ornek" style={{ background: 'transparent', boxShadow: `0 0 0 3px ${renk}` }} />{ad}</span>)}
          {(acik.includes('bag') || bagla) && bagSay > 0 && (Object.keys(BAG_TUR) as BagTur[]).map(k => <span key={k}><i className="lejant-cizgi" style={{ background: BAG_RENK[k] }} />{BAG_TUR[k].ad}</span>)}
          {acik.includes('hat') && hatGrup.length > 0 && hatGrup.map(([ad, renk]) => <span key={ad}><i className="lejant-cizgi" style={{ background: renk }} />{ad}</span>)}
        </div>
      </div>
      <TesisFormu acik={!!yeniKonum} kapat={() => setYeniKonum(null)} varsayilanTur={turler.length === 1 ? turler[0] : 'kuyu'} konum={yeniKonumNesne} />
      {koord && <KoordinatPenceresi kapat={() => setKoord(false)} baslangic={koordBas} />}
    </Sayfa>
  );
}

function EkrandakiListe({ liste, sec, kapat, arizali }: { liste: Tesis[]; sec: (id: string) => void; kapat: () => void; arizali: Set<number> }) {
  const sirali = [...liste].sort((a, b) => a.kod.localeCompare(b.kod, 'tr', { numeric: true }));
  return (
    <AyrintiPanel etiket="Ekrandaki tesisler" kapat={kapat} ikon={<span className="tur-isaret tur-isaret--buyuk" style={{ ['--tc' as string]: 'var(--accent)' }}><List /></span>}
      baslik={`Ekranda ${liste.length} tesis`} alt="Haritayı kaydırınca liste de değişir">
      {sirali.length ? <div className="liste-sade">{sirali.slice(0, 300).map(t => (
        <button key={t.id} type="button" className="liste-sade__oge liste-sade__oge--dugme" onClick={() => sec(t.id)}>
          <TurIsaret tur={t.tur} /><span style={{ flex: 1, minWidth: 0, textAlign: 'left' }}><b>{t.kod}</b><small>{TUR[t.tur].ad} · {t.koy || '—'} · {t.ilce}</small></span>
          {t.dbId != null && arizali.has(t.dbId) && <Rozet ton="tehlike">Arıza</Rozet>}
        </button>))}</div>
        : <p style={{ color: 'var(--fg-3)', fontSize: 'var(--fs-sm)' }}>Bu alanda süzgece uyan tesis yok. Haritayı uzaklaştırın ya da süzgeçleri temizleyin.</p>}
      {sirali.length > 300 && <p style={{ color: 'var(--fg-3)', fontSize: 'var(--fs-xs)' }}>İlk 300 tesis gösteriliyor; yakınlaştırarak daraltın.</p>}
    </AyrintiPanel>
  );
}
