// KARAHIDIR SAHASI: biriktirme deposu ve pompa, terfi hattı, üç depo ve köyün canlı benzetimi, grafikleri ve raporları.
// Tesisler ve hatlar envanterden okunur; sunucuya hiçbir şey yazılmaz. Ölçümler gerçek değil, benzetimdir.
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { FlaskConical, Pause, Play, RotateCcw } from 'lucide-react';
import { Sayfa } from '@/layout/Sayfa';
import { Anahtar, Bolumlu, Dugme, ListeIskeleti, Secim, Sekmeler, Serit } from '@/ui/temel';
import { DisaAktarDugmesi, RaporGorunumu, TarihAraligi, varsayilanAralik } from '@/ui/rapor';
import { Harita } from '@/ui/harita';
import { useVeri } from '@/data/sorgular';
import { rakimGetir } from '@/ortak/kesit';
import { uzunlukYaz } from '@/ortak/hat';
import { sayi } from '@/lib/bicim';
import { Sema, type Kotlar } from './Sema';
import { Grafikler } from './grafikler';
import { canliDurum, uyarilar } from './canli';
import { adim, gecmisBasi, gecmisUret, OLAY_YOK, VANALAR, VARSAYILAN, type Akis, type Durum, type Olaylar, type VanaId } from './model';
import { karahidirRaporu, RAPORLAR, type RaporId } from './rapor';
import { KODLAR, sahaBul, type Saha } from './saha';

const Sahne3D = lazy(() => import('./Sahne3D'));
type Sekme = 'saha' | 'grafik' | 'rapor';
type Gorunum = '3b' | 'sema' | 'harita';
const HIZLAR: [number, string][] = [[0, 'Durduruldu'], [1, '1 sn = 5 dk'], [6, '1 sn = 30 dk'], [24, '1 sn = 2 saat']];
const webglVar = () => typeof window !== 'undefined' && 'WebGL2RenderingContext' in window;
const OLAY_DUGME: [keyof Olaylar, string, string][] = [
  ['enerjiKesik', 'Elektrik kesintisi', 'Pompa durur, köy depodan yer'], ['pompaAriza', 'Pompa arızası', 'Su basılamaz'],
  ['terfiPatlak', 'Terfi hattı patladı', 'Su DEP-0002’ye ulaşmaz'], ['rfAriza', 'RF sinyali yok', 'Depo dolu bilgisi gelmez'],
  ['sebekeKacak', 'Şebekede kaçak', 'DEP-0001 hızlı boşalır'], ['kaynakAz', 'Kaynakta su az', 'Biriktirme deposu az dolar']
];

/** Şimdiden başlayan canlı benzetim: hız ve deneme olayları kullanıcıdan */
function useCanli(basla: Durum) {
  const ref = useRef<{ d: Durum; x: Akis } | null>(null);
  const [olay, setOlay] = useState<Olaylar>(OLAY_YOK);
  const [hiz, setHiz] = useState(1);
  const [tik, setTik] = useState(0);
  const olayRef = useRef(olay); olayRef.current = olay;
  const sifirla = () => { const d = { ...basla }; ref.current = { d, x: adim(d, VARSAYILAN, OLAY_YOK) }; setOlay(OLAY_YOK); setTik(n => n + 1); };
  if (!ref.current) { const d = { ...basla }; ref.current = { d, x: adim(d, VARSAYILAN, OLAY_YOK) }; }
  useEffect(() => {
    if (!hiz) return;
    let artan = 0;
    const id = setInterval(() => {
      artan += hiz / 2;
      for (; artan >= 1; artan--) ref.current!.x = adim(ref.current!.d, VARSAYILAN, olayRef.current);
      setTik(n => n + 1);
    }, 500);
    return () => clearInterval(id);
  }, [hiz]);
  // olay açılınca uyarı ve pompa durumu beklemeden güncellensin: bir adım sonrasının kopyası gösterilir
  const c = useMemo(() => canliDurum(ref.current!.d, ref.current!.x, VARSAYILAN, olay, !hiz), [tik, hiz, olay]); // eslint-disable-line react-hooks/exhaustive-deps
  const olayDegis = (k: keyof Olaylar, v: Olaylar[keyof Olaylar]) => {
    const yeni = { ...olay, [k]: v };
    ref.current!.x = adim(ref.current!.d, VARSAYILAN, yeni);
    setOlay(yeni); setTik(n => n + 1);
  };
  const vanaDegis = (id: VanaId, acik: boolean) => olayDegis('vana', { ...(olay.vana || {}), [id]: acik } as never);
  return { c, olay, olayDegis, vanaDegis, hiz, setHiz, sifirla };
}

function useKotlar(saha: Saha): Kotlar | null {
  const [kot, setKot] = useState<Kotlar | null>(null);
  useEffect(() => {
    let gecerli = true;
    const l = [saha.toplama, saha.d2, saha.d1, saha.d3];
    rakimGetir(l.map(t => ({ d: 0, lat: t.lat!, lon: t.lon!, h: null }))).then(o => {
      if (gecerli && o.every(x => x.h != null)) setKot({ toplama: o[0].h!, d2: o[1].h!, d1: o[2].h!, d3: o[3].h! });
    }).catch(() => { /* kesit göreli yüksekliklerle çizilir */ });
    return () => { gecerli = false; };
  }, [saha.toplama.id, saha.d1.id, saha.d2.id, saha.d3.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return kot;
}

function Olcer({ ad, v, alt }: { ad: string; v: number; alt?: string }) {
  return (
    <div className="kh-olcer">
      <span><b>{ad}</b><span className="sayi">%{Math.round(v)}</span></span>
      <div className="ilerleme"><span style={{ width: `${v}%`, background: v < 15 ? 'var(--danger)' : 'var(--accent)' }} /></div>
      {alt && <small>{alt}</small>}
    </div>);
}

function SahaSekmesi({ saha, basla }: { saha: Saha; basla: Durum }) {
  const { c, olay, olayDegis, vanaDegis, hiz, setHiz, sifirla } = useCanli(basla);
  const [gorunum, setGorunum] = useState<Gorunum>(webglVar() ? '3b' : 'sema');
  const kot = useKotlar(saha);
  const uy = uyarilar(c, VARSAYILAN);
  const tesisler = [saha.toplama, saha.d2, saha.d1, saha.d3];
  const yollar = [...saha.terfi, ...saha.isale1, ...saha.isale3];
  const secenek: { id: Gorunum; ad: string }[] = [{ id: '3b', ad: '3B maket' }, { id: 'sema', ad: 'Kesit (2B)' }, { id: 'harita', ad: 'Harita' }];
  const m3 = (v: number) => `${sayi((v / 100) * VARSAYILAN.depoM3, 1)} / ${VARSAYILAN.depoM3} m³`;
  return (
    <div className="kh-saha">
      <div className="kh-saha__ana">
        <div style={{ display: 'flex', gap: 'var(--s-3)', flexWrap: 'wrap', alignItems: 'center' }}>
          <Bolumlu secenek={webglVar() ? secenek : secenek.slice(1)} deger={gorunum} degis={setGorunum} etiket="Görünüm" />
          <Dugme boy="kucuk" ikon={hiz ? <Pause size={16} /> : <Play size={16} />} onClick={() => setHiz(hiz ? 0 : 1)}>{hiz ? 'Durdur' : 'Başlat'}</Dugme>
          <Secim style={{ width: 'auto' }} value={hiz} onChange={e => setHiz(Number(e.target.value))} aria-label="Benzetim hızı">{HIZLAR.map(([h, ad]) => <option key={h} value={h}>{ad}</option>)}</Secim>
          <Dugme boy="kucuk" tur="sade" ikon={<RotateCcw size={16} />} onClick={sifirla}>Sıfırla</Dugme>
          <span style={{ marginLeft: 'auto', color: 'var(--fg-3)', fontSize: 'var(--fs-sm)' }}>Benzetim saati <b className="sayi">{new Date(c.t).toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</b></span>
        </div>
        {gorunum === '3b' && <Suspense fallback={<div className="sahne3d sahne3d--bekle">3B maket yükleniyor…</div>}><Sahne3D c={c} saha={saha} vanaTikla={id => vanaDegis(id, !c.vana[id])} /></Suspense>}
        {gorunum === 'sema' && <SemaKap c={c} kot={kot} terfiM={saha.terfiM} />}
        {gorunum === 'harita' && <>
          <div className="kh-harita-kap"><Harita tesisler={tesisler} zemin="uydu" sigdir={yollar} sinirla={false} akis={{ noktalar: saha.terfi, hareket: c.pompa && !c.durdu }}
            hatlar={[{ id: -1, tesisDbId: saha.d2.dbId, tur: 'isale', noktalar: saha.isale1, aciklama: 'DEP-0001 hattı', grup: 1 }, { id: -2, tesisDbId: saha.d2.dbId, tur: 'isale', noktalar: saha.isale3, aciklama: 'DEP-0003 hattı', grup: 2 }] as never} etiket="Karahıdır tesisleri ve hatları" /></div>
          <p style={{ margin: 0, fontSize: 'var(--fs-sm)', color: 'var(--fg-3)' }}>Terfi {uzunlukYaz(saha.terfiM)}{saha.cizili.terfi ? '' : ' (hat çizili değil, kuş uçuşu)'} · DEP-0001 hattı {uzunlukYaz(saha.isale1M)} · DEP-0003 hattı {uzunlukYaz(saha.isale3M)}</p>
        </>}
      </div>

      <aside className="kh-saha__yan">
        <section className="kart kh-kart">
          <b style={{ color: c.pompa ? 'var(--ok)' : c.elektrik && !c.pompaAriza ? 'var(--fg)' : 'var(--danger)' }}>{c.pompa ? `Pompa çalışıyor · ${sayi(c.qPompa / 3.6, 1)} L/s` : c.pompaAriza ? 'Pompa arızada' : !c.elektrik ? 'Elektrik yok, pompa duruyor' : 'Pompa duruyor'}</b>
          <Olcer ad="Biriktirme deposu" v={c.top} />
          <Olcer ad="DEP-0002" v={c.d2} alt={m3(c.d2)} />
          <Olcer ad="DEP-0001" v={c.d1} alt={m3(c.d1)} />
          <Olcer ad="DEP-0003" v={c.d3} alt={m3(c.d3)} />
          <small style={{ color: 'var(--fg-3)' }}>Köy şu anda {sayi(c.koy1 + c.koy3, 1)} m³/h su kullanıyor.</small>
        </section>
        <div data-testid="kh-uyarilar" className="kh-uyarilar" aria-live="polite">
          {uy.length ? uy.map(u => <Serit key={u.metin} ton={u.ton}>{u.metin}</Serit>) : <Serit ton="ok">Uyarı yok, sistem olağan çalışıyor.</Serit>}
        </div>
        <section className="kart kh-kart" data-testid="kh-vanalar">
          <b>Vanalar</b>
          {VANALAR.map(v => <Anahtar key={v.id} acik={c.vana[v.id]} degis={x => vanaDegis(v.id, x)} etiket={`${v.ad}: ${c.vana[v.id] ? 'açık' : 'kapalı'}`} aciklama={v.alt} />)}
          <small style={{ color: 'var(--fg-3)' }}>3B makette vana çarklarına dokunarak da açıp kapatabilirsiniz; depo vanaları vana odasında, pompa çıkış vanası biriktirme deposunun üstündedir. Benzetimdir; gerçek vanaya komut gitmez.</small>
        </section>
        <section className="kart kh-kart">
          <b>Arıza denemesi</b>
          {OLAY_DUGME.map(([k, ad, alt]) => <Anahtar key={k} acik={!!olay[k]} degis={v => olayDegis(k, v)} etiket={ad} aciklama={alt} />)}
          <Anahtar acik={olay.tuketimCarpani > 1} degis={v => olayDegis('tuketimCarpani', v ? 2 : 1)} etiket="Tüketim iki katı" aciklama="Yaz günü, bahçe sulama" />
        </section>
      </aside>
    </div>);
}

/** Dar ekranda kesit dikey düzende çizilir */
function SemaKap(p: Parameters<typeof Sema>[0]) {
  const ref = useRef<HTMLDivElement>(null);
  const [dar, setDar] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ol = () => setDar(el.clientWidth > 0 && el.clientWidth < 560);
    ol(); const ro = new ResizeObserver(ol); ro.observe(el); return () => ro.disconnect();
  }, []);
  return <div ref={ref}><Sema {...p} dar={dar} /></div>;
}

export function KarahidirIcerik({ saha }: { saha: Saha }) {
  const [sekme, setSekme] = useState<Sekme>('saha');
  const [aralik, setAralik] = useState(varsayilanAralik);
  const [tur, setTur] = useState<RaporId>('ozet');
  const [simdi] = useState(() => Date.now());
  const gecmis = useMemo(() => gecmisUret(VARSAYILAN, gecmisBasi(simdi), simdi), [simdi]);
  const rapor = useMemo(() => (sekme === 'saha' ? null : karahidirRaporu(sekme === 'rapor' ? tur : 'ozet', gecmis, aralik)), [sekme, tur, gecmis, aralik]);
  return (
    <div className="kh">
      <Serit ton="uyari" ikon={<FlaskConical size={16} />}><b>Benzetim.</b> Tesisler ve hatlar envanterinizden okunur; ölçümler gerçek değildir, hiçbir şey kaydedilmez. Varsayım: biriktirme deposu ve depolar {VARSAYILAN.depoM3} m³, pompa {sayi(VARSAYILAN.debiLs, 1)} L/s, {VARSAYILAN.hmM} m, 11 kW (metraj), kaynak {VARSAYILAN.kaynakLs} L/s, nüfus {VARSAYILAN.nufus}.</Serit>
      <Sekmeler<Sekme> sekmeler={[{ id: 'saha', ad: 'Saha' }, { id: 'grafik', ad: 'Grafikler' }, { id: 'rapor', ad: 'Raporlar' }]} secili={sekme} degis={setSekme} etiket="Karahıdır bölümleri" />
      {sekme === 'saha' && <SahaSekmesi saha={saha} basla={gecmis.durum} />}
      {sekme !== 'saha' && <>
        <TarihAraligi deger={aralik} degis={setAralik} />
        <div style={{ display: 'flex', gap: 'var(--s-3)', flexWrap: 'wrap', alignItems: 'center' }}>
          {sekme === 'rapor' && <Secim style={{ width: 'auto' }} value={tur} onChange={e => setTur(e.target.value as RaporId)} aria-label="Rapor">{RAPORLAR.map(r => <option key={r.id} value={r.id}>{r.ad}</option>)}</Secim>}
          <DisaAktarDugmesi rapor={() => rapor!} />
          {sekme === 'rapor' && <span style={{ color: 'var(--fg-3)', fontSize: 'var(--fs-sm)' }}>{RAPORLAR.find(r => r.id === tur)!.aciklama}</span>}
        </div>
      </>}
      {sekme === 'grafik' && <Grafikler g={gecmis} a={aralik} />}
      {sekme === 'rapor' && <RaporGorunumu rapor={rapor!} />}
    </div>);
}

export default function KarahidirSayfasi() {
  const tesisler = useVeri('tesisler'), hatlar = useVeri('hatlar');
  const saha = useMemo(() => sahaBul(tesisler.data || [], hatlar.data || []), [tesisler.data, hatlar.data]);
  return (
    <Sayfa baslik="Karahıdır sahası" altBaslik="Biriktirme deposu ve pompa, üç depo, hatlar ve köy" dolgulu>
      {saha ? <KarahidirIcerik saha={saha} />
        : tesisler.isLoading || hatlar.isLoading ? <ListeIskeleti satir={6} />
        : <div className="bos-durum"><h3>Karahıdır tesisleri envanterde bulunamadı</h3><p>Şu dört kayıt koordinatıyla birlikte envanterde olmalı: {Object.values(KODLAR).join(', ')}.</p></div>}
    </Sayfa>);
}
