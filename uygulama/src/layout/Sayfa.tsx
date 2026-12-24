// HER SAYFANIN İSKELETİ: konum yolu + başlık + ana eylem → araç çubuğu → içerik → (seçiliyse) ayrıntı paneli.
// Kullanıcının istediği "Windows gibi mantığı belli tek düzen" bu bileşendir; hiçbir sayfa kendi düzenini kurmaz.
import { useRef, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, ArrowLeft, X, SlidersHorizontal, PanelRightClose, PanelRightOpen } from 'lucide-react';
import { Dugme, IkonDugme, sinif } from '@/ui/temel';
import { Pencere } from '@/ui/katman';
import { useEkran } from '@/ui/ekran';

interface SayfaOz {
  baslik: string; yol?: { ad: string; to?: string }[]; say?: number | string; altBaslik?: ReactNode; eylem?: ReactNode;
  arac?: ReactNode; suzgecler?: ReactNode; suzgecSay?: number; ayrinti?: ReactNode; children: ReactNode; dolgulu?: boolean;
  /** Ayrıntı paneli içeriğin üstüne binmesin, yanında dursun (harita gibi her yeri önemli sayfalar) */ yanPanel?: boolean;
}
export function Sayfa({ baslik, yol = [], say, altBaslik, eylem, arac, suzgecler, suzgecSay = 0, ayrinti, children, dolgulu, yanPanel }: SayfaOz) {
  const { telefon } = useEkran();
  const [suzAcik, setSuzAcik] = useState(false);
  useEffect(() => { document.title = `${baslik} · Kırşehir Envanter`; }, [baslik]);
  return (
    <div className="sayfa" data-yan-panel={yanPanel || undefined}>
      <header className="sayfa-baslik">
        <div className="sayfa-baslik__sol">
          {yol.length > 0 && (
            <nav className="konum-yolu" aria-label="Konum">
              {yol.map((y, i) => <span key={i} style={{ display: 'contents' }}>{y.to ? <Link to={y.to}>{y.ad}</Link> : <span>{y.ad}</span>}<ChevronRight aria-hidden /></span>)}
              <span aria-current="page">{baslik}</span>
            </nav>
          )}
          <h1>{baslik}{say != null && <span className="say">{say}</span>}</h1>
          {altBaslik && <p className="sayfa-baslik__alt">{altBaslik}</p>}
        </div>
        {eylem && <div className="sayfa-baslik__eylem">{eylem}</div>}
      </header>
      {(arac || suzgecler) && (
        <div className="arac-cubugu" role="toolbar" aria-label="Araçlar">
          {arac}
          {suzgecler && (telefon
            ? <Dugme boy="kucuk" ikon={<SlidersHorizontal />} onClick={() => setSuzAcik(true)} className="suzgec-dugme">{suzgecSay ? `Süzgeç · ${suzgecSay}` : 'Süzgeç'}</Dugme>
            : <div className="arac-cubugu__sag">{suzgecler}</div>)}
        </div>)}
      {telefon && suzgecler && <Pencere acik={suzAcik} kapat={() => setSuzAcik(false)} baslik="Süzgeçler" alt={<Dugme tur="ana" tam onClick={() => setSuzAcik(false)}>Uygula</Dugme>}><div className="suzgec-pencere">{suzgecler}</div></Pencere>}
      <div className="sayfa-govde">
        <main id="icerik" className={sinif('icerik', dolgulu && 'icerik--dolgulu')} tabIndex={-1}>{children}</main>
        {ayrinti}
      </div>
    </div>
  );
}

/** Kapanan kartın bekleyen "geçmişte geri git" işi */
let geriAlma: ReturnType<typeof setTimeout> | undefined;

interface AyrintiOz { baslik: ReactNode; alt?: ReactNode; ikon?: ReactNode; rozetler?: ReactNode; eylemler?: ReactNode; sekmeler?: ReactNode; kapat: () => void; children: ReactNode; etiket: string }
export function AyrintiPanel({ baslik, alt, ikon, rozetler, eylemler, sekmeler, kapat, children, etiket }: AyrintiOz) {
  const { telefon } = useEkran();
  // Bilgisayarda kart sağa gizlenebilir; kenardaki sekmeyle geri açılır (kayıt değişince yeniden görünür)
  const [gizli, setGizli] = useState(false);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.pencere, .acilir')) kapat(); };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, [kapat]);
  // kapat her çizimde yeni işlev olabilir; geçmiş kaydı yalnız panel açılıp kapanınca değişsin diye ref'te tutulur.
  // (Önceden her yeniden çizimde geri adımı tetiklenip panel kendiliğinden kapanıyordu.)
  const kapatRef = useRef(kapat); kapatRef.current = kapat;
  useEffect(() => {
    if (!telefon) return;
    // Telefonda geri tuşu paneli kapatır (sayfadan çıkmaz)
    clearTimeout(geriAlma);
    if (!history.state?.ayrinti) history.pushState({ ayrinti: 1 }, '');
    const geri = () => kapatRef.current();
    addEventListener('popstate', geri);
    // back() olayı sonradan gelir ve o sırada açılmış yeni kartı kapatırdı. Bu yüzden geri alma bir adım ertelenir:
    // aynı anda başka bir kart açılıyorsa (ya da aynısı yeniden kuruluyorsa) iptal edilir, geçmiş kaydı ona kalır.
    return () => { removeEventListener('popstate', geri); geriAlma = setTimeout(() => { if (history.state?.ayrinti) history.back(); }); };
  }, [telefon]);
  if (gizli && !telefon) return (
    <button type="button" className="ayrinti-sekme" onClick={() => setGizli(false)} aria-label={`${etiket}: kartı göster`} title="Kartı göster">
      <PanelRightOpen aria-hidden /><span>{typeof baslik === 'string' ? baslik : 'Kartı göster'}</span>
    </button>);
  return (
    <aside className="ayrinti" aria-label={etiket}>
      <div className="ayrinti__ust">
        {telefon && <IkonDugme etiket="Geri" onClick={kapat}><ArrowLeft /></IkonDugme>}
        {ikon}
        <div className="ayrinti__baslik"><h2>{baslik}</h2>{alt && <div className="alt">{alt}</div>}{rozetler && <div className="ayrinti__rozetler">{rozetler}</div>}</div>
        {!telefon && <div className="ayrinti__dugmeler"><IkonDugme etiket="Kartı sağa gizle" onClick={() => setGizli(true)}><PanelRightClose /></IkonDugme><IkonDugme etiket="Kapat (Esc)" onClick={kapat}><X /></IkonDugme></div>}
      </div>
      {eylemler && <div className="ayrinti__eylemler">{eylemler}</div>}
      {sekmeler}
      <div className="ayrinti__govde">{children}</div>
    </aside>
  );
}
export function Bolum({ baslik, say, children, sag }: { baslik: string; say?: number; children: ReactNode; sag?: ReactNode }) {
  return <section className="ayrinti__bolum"><h3>{baslik}{say != null && <span className="say">{say}</span>}{sag && <span style={{ marginLeft: 'auto' }}>{sag}</span>}</h3>{children}</section>;
}
