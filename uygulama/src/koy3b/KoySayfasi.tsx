// 3B HARİTA: haritada köy aranır; birbirine bağlı kuyu, cazibeli kaynak ve depolardan birine dokununca yalnız o su ağının 3B maketi ve benzetimi açılır
// (900 tesis aynı anda 3B çizilmez). Maket tesis kaydından kurulur (depo hacmi, göz sayısı, oda; kuyu kabini, çit, GES; kaynak gözleri) ve parça parça
// düzenlenip kaydedilebilir. Benzetim tarayıcıda çalışır, sunucuya ölçüm yazmaz; yalnız "Görünümü kaydet" tesis kaydını günceller.
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Link2, MapPin, Pause, Play, Power, RotateCcw, Save, Search, Wand2 } from 'lucide-react';
import { Sayfa } from '@/layout/Sayfa';
import { Alan, Anahtar, Dugme, Giris, ListeIskeleti, Rozet, Secim, Serit } from '@/ui/temel';
import { Harita as HaritaBilesen } from '@/ui/harita';
import { useVeri } from '@/data/sorgular';
import { useOturum } from '@/data/oturum';
import { uzunlukYaz } from '@/ortak/hat';
import { koyAra, koyIndeksiYukle, type Koy } from '@/ortak/koyAra';
import { norm, sayi } from '@/lib/bicim';
import { TUR } from '@/lib/sabitler';
import type { Tesis } from '@/lib/tipler';
import { YERLESIM } from '@kok/koyler.js';
import { ZamanGrafik } from '@/izleme/grafik';
import { useBaglantiYaz } from '@/pages/envanter/BaglantiBolumu';
import { AG_TURLERI, BAG_TUR, DEPO_TIP, grupAgi, grupKodlari, haritaBaglari, sebekeliDepolar, ODA_TIP, taslakUygula, type DepoTip, type Dugum, type KoyAgi, type LL, type OdaTip, type Taslak } from './ag';
import { adim, baslat, kenarAnahtari, OLAY_YOK, pompali, uyarilar, vanaAcik, VANA_AD, yuzde, type Akis, type Durum, type Olaylar, type VanaYeri } from './model';
import type { MaketDurum } from './maket';

const Sahne = lazy(() => import('./Sahne'));
const HIZLAR: [number, string][] = [[0, 'Durduruldu'], [1, '1 sn = 5 dk'], [6, '1 sn = 30 dk'], [24, '1 sn = 2 saat']];
const webglVar = () => typeof window !== 'undefined' && 'WebGL2RenderingContext' in window;
const OLAY_DUGME: [keyof Olaylar, string, string][] = [
  ['enerjiKesik', 'Elektrik kesintisi', 'Pompalar durur, köy depodan yer'], ['pompaAriza', 'Pompa arızası', 'Kuyular su basamaz'],
  ['kaynakAz', 'Kaynakta su az', 'Cazibeli kaynak dörtte bir verir'], ['sebekeKacak', 'Şebekede kaçak', 'Köye giden suyun bir kısmı kaybolur']
];

/** Köy merkezi: şebekenin ortası, yoksa yerleşim listesinden, o da yoksa köye su veren depoların biraz güneyi */
function koyMerkezi(ag: KoyAgi): LL {
  // köyün şebekesi yüklüyse köy adı şebekenin ortasına yazılır (köy şebekenin olduğu yerdedir)
  const su = ag.sebekeler.filter(x => !x.atiksu).flatMap(x => x.yol);
  if (su.length) return [su.reduce((a, p) => a + p[0], 0) / su.length, su.reduce((a, p) => a + p[1], 0) / su.length];
  const veren = ag.dugumler.filter(d => ag.koyeVeren.includes(d.kod));
  const orta: LL = veren.length ? [veren.reduce((a, d) => a + d.konum[0], 0) / veren.length, veren.reduce((a, d) => a + d.konum[1], 0) / veren.length] : ag.dugumler[0].konum;
  const en = (YERLESIM as unknown as [string, number, number, string][]).filter(y => norm(y[0].replace(/_.*$/, '')) === norm(ag.koy))
    .sort((p, q) => Math.hypot(p[1] - orta[0], p[2] - orta[1]) - Math.hypot(q[1] - orta[0], q[2] - orta[1]))[0];
  return en && Math.hypot(en[1] - orta[0], en[2] - orta[1]) < 0.06 ? [en[1], en[2]] : [orta[0] - 0.004, orta[1] + 0.002];
}

/** Geçmiş kaydı (grafikler için): her adımda depo doluluğu, pompa ve kaynak debisi; en çok 3 gün */
type Kayit = { t: number; v: Record<string, number> };
const GECMIS_ADIM = 864;
function kaydet(ag: KoyAgi, d: Durum, x: Akis, l: Kayit[]) {
  const v: Record<string, number> = {};
  for (const n of ag.dugumler) {
    if (n.tur === 'depo') v[n.kod] = yuzde(d.hacim[n.kod], n.hacimM3);
    else v[n.kod] = ag.kenarlar.filter(k => k.kaynak === n.kod).reduce((a, k) => a + (x.kenar[kenarAnahtari(k)] || 0), 0) / 3.6;   // L/s
  }
  l.push({ t: d.t, v }); if (l.length > GECMIS_ADIM) l.splice(0, l.length - GECMIS_ADIM);
}
/** Şimdiden başlayan benzetim; ilk açılışta 3 gün ısındırılır ki depolar gerçekçi seviyede başlasın (grafikte bu 3 gün görünür) */
function useBenzetim(ag: KoyAgi) {
  const kur = () => { const g: Kayit[] = [], d = baslat(ag, Date.now() - 72 * 3_600_000); let x: Akis = adim(ag, d, OLAY_YOK); kaydet(ag, d, x, g); while (d.t < Date.now()) { x = adim(ag, d, OLAY_YOK); kaydet(ag, d, x, g); } return { d, x, g }; };
  const ref = useRef<{ d: Durum; x: Akis; g: Kayit[]; ag: KoyAgi } | null>(null);
  const imza = (a: KoyAgi) => JSON.stringify([a.dugumler.map(n => [n.kod, n.hacimM3, n.debiLs]), a.kenarlar.map(k => [kenarAnahtari(k), k.tur])]);
  const yapi = imza(ag);
  if (!ref.current || imza(ref.current.ag) !== yapi) ref.current = { ...kur(), ag };
  else ref.current.ag = ag;
  const [olay, setOlay] = useState<Olaylar>(OLAY_YOK);
  const [hiz, setHiz] = useState(1);
  const [, setTik] = useState(0);
  const olayRef = useRef(olay); olayRef.current = olay;
  useEffect(() => { setOlay(OLAY_YOK); }, [yapi]);
  useEffect(() => {
    if (!hiz) return;
    let artan = 0;
    const id = setInterval(() => { artan += hiz / 2; for (; artan >= 1; artan--) { const r = ref.current!; r.x = adim(r.ag, r.d, olayRef.current); kaydet(r.ag, r.d, r.x, r.g); } setTik(n => n + 1); }, 500);
    return () => clearInterval(id);
  }, [hiz, yapi]);
  const olayDegis = (yeni: Olaylar) => { const r = ref.current!; r.x = adim(r.ag, r.d, yeni); kaydet(r.ag, r.d, r.x, r.g); setOlay(yeni); setTik(n => n + 1); };
  const sifirla = () => { ref.current = { ...kur(), ag }; setOlay(OLAY_YOK); setTik(n => n + 1); };
  return { d: ref.current.d, x: ref.current.x, g: ref.current.g, olay, olayDegis, hiz, setHiz, sifirla };
}

function maketDurumu(ag: KoyAgi, d: Durum, x: Akis, durdu: boolean): MaketDurum {
  const noktalar: MaketDurum['noktalar'] = {};
  for (const n of ag.dugumler) {
    if (n.tur === 'depo') { const y = yuzde(d.hacim[n.kod], n.hacimM3); noktalar[n.kod] = { baslik: n.kod, alt: `%${Math.round(y)} dolu · ${sayi(n.hacimM3)} m³${d.pompa[n.kod] ? ' · pompa basıyor' : ''}`, yuzde: y, calisiyor: d.pompa[n.kod], ton: y < 15 ? 'tehlike' : '' }; }
    else if (n.tur === 'kuyu') { const c = d.pompa[n.kod]; noktalar[n.kod] = { baslik: `${n.kod} kuyu`, alt: c ? `pompa ${sayi(n.debiLs, 1)} L/s basıyor` : 'pompa duruyor', calisiyor: c, ton: c ? 'ok' : '' }; }
    else { const q = ag.kenarlar.filter(k => k.kaynak === n.kod).reduce((a, k) => a + (x.kenar[kenarAnahtari(k)] || 0), 0); noktalar[n.kod] = { baslik: `${n.kod} kaynak`, alt: q > .05 ? `${sayi(q / 3.6, 1)} L/s geliyor` : 'depo dolu, taşıyor', ton: '' }; }
  }
  const akan: Record<string, boolean> = {}; for (const [k, q] of Object.entries(x.kenar)) akan[k] = q > .05;
  const koyeAkan: Record<string, boolean> = {}; for (const [k, q] of Object.entries(x.koyeVerilen)) koyeAkan[k] = q > .02;
  return { noktalar, akan, koyeAkan, koy: { baslik: ag.koy, alt: x.eksik > .5 ? `su yetmiyor · ${sayi(x.eksik, 1)} m³/h eksik` : `${sayi(x.koy, 1)} m³/h kullanıyor`, ton: x.eksik > .5 ? 'tehlike' : '' }, t: d.t, durdu };
}

function Olcer({ ad, v, alt }: { ad: string; v: number; alt?: string }) {
  return <div className="kh-olcer"><span><b>{ad}</b><span className="sayi">%{Math.round(v)}</span></span><div className="ilerleme"><span style={{ width: `${v}%`, background: v < 15 ? 'var(--danger)' : 'var(--accent)' }} /></div>{alt && <small>{alt}</small>}</div>;
}

function GorunumDuzenle({ n, taslak, setTaslak, yazabilir }: { n: Dugum; taslak: Taslak | null; setTaslak: (x: Taslak | null) => void; yazabilir: boolean }) {
  const { kaydet, bekliyor } = useBaglantiYaz();
  const x: Taslak = taslak?.kod === n.kod ? taslak : { kod: n.kod, maket: {} };
  const m = { ...n.maket, ...x.maket };
  const degis = (y: Partial<Taslak>) => setTaslak({ ...x, ...y, maket: { ...x.maket, ...(y.maket || {}) } });
  const kirli = taslak?.kod === n.kod;
  const kaydetT = async () => { if (await kaydet(taslakUygula(n.tesis, x), `${n.kod} 3B görünümü kaydedildi.`)) setTaslak(null); };
  const secim = <T extends string | number>(etiket: string, deger: T, secenek: [T, string][], f: (v: T) => void) =>
    <Alan etiket={etiket}>{id => <Secim id={id} value={String(deger)} disabled={!yazabilir} onChange={e => f((typeof deger === 'number' ? Number(e.target.value) : e.target.value) as T)}>{secenek.map(([k, ad]) => <option key={String(k)} value={String(k)}>{ad}</option>)}</Secim>}</Alan>;
  return (
    <div style={{ display: 'grid', gap: 'var(--s-2)' }} data-testid="koy3b-duzenle">
      <b style={{ fontSize: 'var(--fs-sm)', display: 'flex', alignItems: 'center', gap: 6 }}><Wand2 size={14} aria-hidden /> Görünüm parçaları</b>
      {n.tur === 'depo' && <>
        {secim('Yapı tipi', x.yapiTip ?? n.depoTip, Object.entries(DEPO_TIP) as [DepoTip, string][], v => degis({ yapiTip: v, maket: { oda: v === 'gomulu' ? 'manevra' : 'vana' } }))}
        {secim('Oda', m.oda, Object.entries(ODA_TIP) as [OdaTip, string][], v => degis({ maket: { oda: v } }))}
        <div style={{ display: 'flex', gap: 'var(--s-2)' }}>
          {secim('Göz sayısı', x.gozSayisi ?? n.gozSayisi, [1, 2, 3, 4, 5, 6].map(k => [k, String(k)] as [number, string]), v => degis({ gozSayisi: v }))}
          {secim('Bir göz', x.gozHacim ?? Math.round(n.gozHacim), [10, 25, 50, 75, 100, 150, 200, 250, 500].map(k => [k, `${k} m³`] as [number, string]).concat(([10, 25, 50, 75, 100, 150, 200, 250, 500].includes(Math.round(n.gozHacim)) ? [] : [[Math.round(n.gozHacim), `${Math.round(n.gozHacim)} m³`]])), v => degis({ gozHacim: v, gozSayisi: x.gozSayisi ?? n.gozSayisi }))}
        </div>
        {x.gozHacim
          ? <Serit ton="uyari">Kaydedince depo hacmi {sayi((x.gozSayisi ?? n.gozSayisi) * x.gozHacim)} m³ olarak değişir.</Serit>
          : <small style={{ color: 'var(--fg-3)' }}>Göz sayısını değiştirmek toplam hacmi değiştirmez; "Bir göz" seçimi değiştirir.</small>}
      </>}
      {n.tur === 'kuyu' && <>
        <Anahtar acik={m.kabin} degis={v => yazabilir && degis({ maket: { kabin: v } })} etiket="Pompa kabini (3,0 × 2,0 m)" aciklama="Kapalıysa açık kuyu başı ve pano" />
        <Anahtar acik={m.cit} degis={v => yazabilir && degis({ maket: { cit: v } })} etiket="Tel çit" />
        <Anahtar acik={m.ges} degis={v => yazabilir && degis({ maket: { ges: v } })} etiket="GES masası" />
      </>}
      {n.tur === 'memba' && <>
        {secim('Kaynayan göz', m.kaynakGoz, [1, 2, 3, 4, 5].map(k => [k, String(k)] as [number, string]), v => degis({ maket: { kaynakGoz: v } }))}
        <Anahtar acik={m.kaptaj} degis={v => yazabilir && degis({ maket: { kaptaj: v } })} etiket="Kaptaj havuzu" />
      </>}
      {yazabilir
        ? <div style={{ display: 'flex', gap: 'var(--s-2)' }}><Dugme boy="kucuk" tur="ana" ikon={<Save size={14} />} disabled={!kirli || bekliyor} onClick={() => void kaydetT()}>Görünümü kaydet</Dugme>{kirli && <Dugme boy="kucuk" tur="sade" onClick={() => setTaslak(null)}>Vazgeç</Dugme>}</div>
        : <small style={{ color: 'var(--fg-3)' }}>Görünümü değiştirme yetkiniz yok.</small>}
      {kirli && <small style={{ color: 'var(--fg-3)' }}>Değişiklik 3B'de deneniyor; kaydedince tesis kaydına yazılır.</small>}
    </div>);
}

function SeciliTesis({ n, ag, d, g, olay, olayDegis, taslak, setTaslak, yazabilir, kapat }: { n: Dugum; ag: KoyAgi; d: Durum; g: Kayit[]; olay: Olaylar; olayDegis: (o: Olaylar) => void; taslak: Taslak | null; setTaslak: (x: Taslak | null) => void; yazabilir: boolean; kapat: () => void }) {
  const elle = olay.pompaElle?.[n.kod];
  const pompa = (e: 'calistir' | 'durdur' | null) => { const p = { ...(olay.pompaElle || {}) }; if (e) p[n.kod] = e; else delete p[n.kod]; olayDegis({ ...olay, pompaElle: p }); };
  const hedef = ag.kenarlar.find(k => k.kaynak === n.kod);
  const pompaVar = pompali(ag).some(p => p.kod === n.kod);
  const seri = g.map(k => [k.t, k.v[n.kod] ?? 0] as [number, number]);
  return (
    <section className="kart kh-kart" data-testid="koy3b-secili">
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><b style={{ flex: 1 }}>{n.kod} · {TUR[n.tur].ad}</b><Dugme boy="kucuk" tur="sade" onClick={kapat}>Kapat</Dugme></div>
      <small style={{ color: 'var(--fg-3)' }}>{n.koy}{n.tur === 'depo' ? ` · ${sayi(n.hacimM3)} m³ (${n.gozSayisi} × ${sayi(n.gozHacim)} m³)` : ` · ${sayi(n.debiLs, 1)} L/s`}{hedef ? ` · suyu ${hedef.hedef} deposuna ${BAG_TUR[hedef.tur].ad.split(' ')[0].toLocaleLowerCase('tr')}` : ''}</small>
      {(n.tur === 'kuyu' || pompaVar) && <div style={{ display: 'grid', gap: 6 }}>
        <b style={{ color: d.pompa[n.kod] ? 'var(--ok)' : 'var(--fg)' }}>{d.pompa[n.kod] ? `Pompa çalışıyor · ${sayi(n.debiLs, 1)} L/s basıyor` : 'Pompa duruyor'}{elle ? ' (elle)' : ' (şamandıraya göre)'}</b>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <Dugme boy="kucuk" tur={elle === 'calistir' ? 'ana' : 'varsayilan'} ikon={<Power size={14} />} aria-pressed={elle === 'calistir'} onClick={() => pompa('calistir')}>Pompayı çalıştır</Dugme>
          <Dugme boy="kucuk" aria-pressed={elle === 'durdur'} onClick={() => pompa('durdur')}>Durdur</Dugme>
          <Dugme boy="kucuk" tur="sade" aria-pressed={!elle} onClick={() => pompa(null)}>Otomatik</Dugme>
        </div>
        {!hedef && <small style={{ color: 'var(--fg-3)' }}>Bu kuyu bir depoya bağlı değil; basacağı yer yok.</small>}
      </div>}
      <div data-testid="koy3b-grafik">
        <ZamanGrafik etiket={`${n.kod} son 3 gün`} yukseklik={130} birim={n.tur === 'depo' ? '%' : 'L/s'} enAz={0} enCok={n.tur === 'depo' ? 100 : undefined}
          seriler={[{ ad: n.tur === 'depo' ? 'Doluluk (%)' : n.tur === 'kuyu' ? 'Pompa debisi (L/s)' : 'Depoya giden (L/s)', renk: n.tur === 'depo' ? 'var(--accent)' : 'var(--ok)', noktalar: seri, basamak: n.tur === 'kuyu' }]} />
        <small style={{ color: 'var(--fg-3)' }}>Benzetimden; sahadaki cihaz bağlanınca gerçek ölçüm Su izleme sayfasında görünür.</small>
      </div>
      <GorunumDuzenle n={n} taslak={taslak} setTaslak={setTaslak} yazabilir={yazabilir} />
      <Link to={`/envanter?sec=${n.tesis.id}`} className="btn btn--sade btn--kucuk" style={{ justifySelf: 'start' }}><Link2 size={14} aria-hidden /> Tesis kartını aç</Link>
    </section>);
}

function Benzetim({ ag, secili, sec, taslak, setTaslak, yazabilir }: { ag: KoyAgi; secili: string | null; sec: (kod: string | null) => void; taslak: Taslak | null; setTaslak: (x: Taslak | null) => void; yazabilir: (t: Tesis) => boolean }) {
  const { d, x, g, olay, olayDegis, hiz, setHiz, sifirla } = useBenzetim(ag);
  const koyKonum = useMemo(() => koyMerkezi(ag), [ag]);
  const durum = maketDurumu(ag, d, x, !hiz);
  const uy = uyarilar(ag, d, x, olay);
  const depolar = ag.dugumler.filter(n => n.tur === 'depo');
  const vanaDegis = (kod: string, yer: VanaYeri, acik: boolean) => olayDegis({ ...olay, vana: { ...(olay.vana || {}), [`${kod}:${yer}`]: acik } });
  const bakislar: [string, string][] = [['genel', 'Genel'], ...ag.dugumler.map(n => [n.kod, n.kod.replace(/^KS-/, '')] as [string, string]), ['koy', 'Köy']];
  const sn = secili ? ag.dugumler.find(n => n.kod === secili) : undefined;
  return (
    <div className="kh-saha">
      <div className="kh-saha__ana">
        <div style={{ display: 'flex', gap: 'var(--s-3)', flexWrap: 'wrap', alignItems: 'center' }}>
          <Dugme boy="kucuk" ikon={hiz ? <Pause size={16} /> : <Play size={16} />} onClick={() => setHiz(hiz ? 0 : 1)}>{hiz ? 'Durdur' : 'Başlat'}</Dugme>
          <Secim style={{ width: 'auto' }} value={hiz} onChange={e => setHiz(Number(e.target.value))} aria-label="Benzetim hızı">{HIZLAR.map(([h, ad]) => <option key={h} value={h}>{ad}</option>)}</Secim>
          <Dugme boy="kucuk" tur="sade" ikon={<RotateCcw size={16} />} onClick={sifirla}>Sıfırla</Dugme>
          <span style={{ marginLeft: 'auto', color: 'var(--fg-3)', fontSize: 'var(--fs-sm)' }}>Benzetim saati <b className="sayi">{new Date(d.t).toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</b></span>
        </div>
        {webglVar()
          ? <Suspense fallback={<div className="sahne3d sahne3d--bekle">3B maket yükleniyor…</div>}><Sahne ag={ag} koyKonum={koyKonum} durum={durum} bakislar={bakislar} secili={secili} sec={k => sec(k)} /></Suspense>
          : <Serit ton="uyari">Bu cihazda 3B görünüm açılamıyor; depo seviyeleri ve uyarılar yandaki panelde.</Serit>}
      </div>
      <aside className="kh-saha__yan">
        {sn ? <SeciliTesis n={sn} ag={ag} d={d} g={g} olay={olay} olayDegis={olayDegis} taslak={taslak} setTaslak={setTaslak} yazabilir={yazabilir(sn.tesis)} kapat={() => sec(null)} />
          : <Serit ton="bilgi">Bir yapıya dokunun ya da üstteki düğmelerden seçin: pompayı çalıştırma, grafik ve görünüm parçaları açılır.</Serit>}
        <section className="kart kh-kart" data-testid="koy3b-seviyeler">
          {pompali(ag).map(n => <b key={n.kod} style={{ color: d.pompa[n.kod] ? 'var(--ok)' : 'var(--fg)' }}>{n.kod}: {d.pompa[n.kod] ? `pompa çalışıyor · ${sayi(n.debiLs, 1)} L/s` : 'pompa duruyor'}</b>)}
          {depolar.map(n => <Olcer key={n.kod} ad={n.kod} v={yuzde(d.hacim[n.kod], n.hacimM3)} alt={`${sayi(d.hacim[n.kod], 1)} / ${sayi(n.hacimM3)} m³ · ${DEPO_TIP[n.depoTip]}`} />)}
          <small style={{ color: 'var(--fg-3)' }}>{ag.koy} şu anda {sayi(x.koy, 1)} m³/h su kullanıyor ({ag.nufus} kişi{ag.nufusVarsayim ? ', varsayım' : ''}).</small>
        </section>
        <div className="kh-uyarilar" aria-live="polite" data-testid="koy3b-uyarilar">
          {uy.length ? uy.map(u => <Serit key={u} ton="uyari">{u}</Serit>) : <Serit ton="ok">Uyarı yok, sistem olağan çalışıyor.</Serit>}
        </div>
        <section className="kart kh-kart">
          <b>Vanalar</b>
          {depolar.flatMap(n => (['giris', 'cikis', 'tahliye'] as VanaYeri[]).map(v => { const a = vanaAcik(olay, n.kod, v); return <Anahtar key={n.kod + v} acik={a} degis={y => vanaDegis(n.kod, v, y)} etiket={`${n.kod} ${VANA_AD[v]}: ${a ? 'açık' : 'kapalı'}`} />; }))}
          <small style={{ color: 'var(--fg-3)' }}>Vanalar her deponun vana ya da manevra odasında; tahliye suyu dışarı atar. Benzetimdir, gerçek vanaya komut gitmez.</small>
        </section>
        <section className="kart kh-kart">
          <b>Arıza denemesi</b>
          {OLAY_DUGME.map(([k, ad, alt]) => <Anahtar key={k} acik={!!olay[k]} degis={v => olayDegis({ ...olay, [k]: v })} etiket={ad} aciklama={alt} />)}
          <Anahtar acik={olay.tuketimCarpani > 1} degis={v => olayDegis({ ...olay, tuketimCarpani: v ? 2 : 1 })} etiket="Tüketim iki katı" aciklama="Yaz günü, bahçe sulama" />
        </section>
      </aside>
    </div>);
}

function Hazirlik({ ag }: { ag: KoyAgi }) {
  return (
    <section className="kart" style={{ marginTop: 'var(--s-4)' }} data-testid="koy3b-hazirlik">
      <div className="kart__ust"><h2 className="kart__baslik">Bu su ağındaki tesisler</h2><Rozet ton={ag.hazir ? 'ok' : 'uyari'}>{ag.hazir ? 'Benzetim kurulu' : 'Bağlantı bekliyor'}</Rozet></div>
      <div className="kart__govde" style={{ display: 'grid', gap: 'var(--s-3)' }}>
        <div className="liste-sade" style={{ border: 0 }}>
          {ag.dugumler.map(n => {
            const cikan = ag.kenarlar.filter(k => k.kaynak === n.kod);
            return (
              <div key={n.kod} className="liste-sade__oge">
                <span style={{ flex: 1 }}><b>{n.kod} · {TUR[n.tur].ad}</b><small>{n.koy}{n.tur === 'depo' ? ` · ${sayi(n.hacimM3)} m³ · ${DEPO_TIP[n.depoTip]}` : ` · ${sayi(n.debiLs, 1)} L/s`}{cikan.length ? ` · su verdiği: ${cikan.map(k => `${k.hedef} (${BAG_TUR[k.tur].ad.split(' ')[0].toLocaleLowerCase('tr')}, ${uzunlukYaz(k.uzunlukM)}${k.cizili ? '' : ', kuş uçuşu'})`).join(', ')}` : ''}</small></span>
                <Link className="btn btn--varsayilan btn--kucuk" to={`/harita?sec=${n.tesis.id}`}><Link2 size={14} aria-hidden /> {cikan.length ? 'Bağlantıyı düzenle' : 'Bağla'}</Link>
              </div>);
          })}
        </div>
        {ag.sebekeler.length > 0 && <div data-testid="koy3b-sebeke" style={{ fontSize: 'var(--fs-sm)' }}><b>Köy şebekesi</b>: {ag.sebekeler.filter(x => !x.atiksu).length} içme suyu hattı{ag.sebekeler.some(x => x.atiksu) ? `, ${ag.sebekeler.filter(x => x.atiksu).length} kollektör hattı (atık su, depoya bağlanmaz)` : ''}{ag.bacalar.length ? ` · ${ag.bacalar.filter(b => b.tur === 'baca').length} baca, ${ag.bacalar.filter(b => b.tur === 'vana').length} vana (mavi kapaklı)` : ''}{ag.sebekeBag.length ? ` · ${ag.sebekeBag.map(b => `${b.depo} çıkışı şebekeye ${uzunlukYaz(b.mesafeM)}`).join(', ')}` : ''}</div>}
        {ag.eksikler.length > 0 && <div><b style={{ fontSize: 'var(--fs-sm)' }}>Eksikler</b><ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: 'var(--fs-sm)' }}>{ag.eksikler.map(e => <li key={e}>{e}</li>)}</ul></div>}
        {ag.varsayimlar.length > 0 && <div><b style={{ fontSize: 'var(--fs-sm)' }}>Varsayımlar</b> <small style={{ color: 'var(--fg-3)' }}>(envanterde girilmeyen ölçüler; girdikçe benzetim gerçeğe yaklaşır)</small><ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: 'var(--fs-sm)', color: 'var(--warn-fg, var(--fg-2))' }}>{ag.varsayimlar.map(e => <li key={e}>{e}</li>)}</ul></div>}
      </div>
    </section>);
}

interface AgGrubu { kod: string; koy: string; ilce: string; sayi: number; yalnizSebeke?: boolean }
/** Bütün bağlı su ağları (köy adıyla); haritanın yanındaki listede */
function gruplar(tesisler: Tesis[], sebekeli: Set<string>): AgGrubu[] {
  const gorulen = new Set<string>(), l: AgGrubu[] = [];
  for (const t of tesisler) {
    if (gorulen.has(t.kod) || !(AG_TURLERI as readonly string[]).includes(t.tur)) continue;
    const g = grupKodlari(tesisler, t.kod);
    if (!g) { if (sebekeli.has(t.kod)) l.push({ kod: t.kod, koy: t.koy, ilce: t.ilce, sayi: 1, yalnizSebeke: true }); continue; }
    for (const k of g) gorulen.add(k);
    const uy = tesisler.filter(x => g.has(x.kod)), depo = uy.find(x => x.tur === 'depo') ?? uy[0];
    l.push({ kod: depo.kod, koy: depo.koy, ilce: depo.ilce, sayi: g.size });
  }
  return l.sort((a, b) => a.koy.localeCompare(b.koy, 'tr'));
}

export default function KoySayfasi() {
  const tesisler = useVeri('tesisler'), hatlar = useVeri('hatlar');
  const { yetki } = useOturum();
  const [arama, setArama] = useSearchParams();
  const kod = arama.get('tesis') || '';
  const [secili, setSecili] = useState<string | null>(kod || null);
  const [taslak, setTaslak] = useState<Taslak | null>(null);
  const [q, setQ] = useState('');
  const [koyler, setKoyler] = useState<Koy[]>([]);
  const [odak, setOdak] = useState<{ lat: number; lon: number; z: number; etiket?: string } | null>(null);
  const [uyari, setUyari] = useState('');
  useEffect(() => { if (q.trim().length >= 2 && !koyler.length) koyIndeksiYukle().then(setKoyler); }, [q, koyler.length]);
  // eski bağlantılar: ?koy=ilçe|köy → haritada o köye git
  useEffect(() => { const k = arama.get('koy'); if (!k) return; koyIndeksiYukle().then(l => { const [, ad] = k.split('|'); const y = l.find(x => norm(x.ad) === norm(ad) && x.lat != null); if (y) setOdak({ lat: y.lat!, lon: y.lon!, z: 14, etiket: y.ad }); }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setSecili(kod || null); setTaslak(null); }, [kod]);
  const T = useMemo(() => (tesisler.data || []).map(t => taslakUygula(t, taslak)), [tesisler.data, taslak]);
  const ag = useMemo(() => (kod ? grupAgi(T, hatlar.data || [], kod) : null), [T, hatlar.data, kod]);
  const su = useMemo(() => T.filter(t => (AG_TURLERI as readonly string[]).includes(t.tur)), [T]);
  const baglar = useMemo(() => haritaBaglari(su), [su]);
  const sebekeli = useMemo(() => sebekeliDepolar(su, hatlar.data || []), [su, hatlar.data]);
  const liste = useMemo(() => gruplar(su, sebekeli), [su, sebekeli]);
  const koyOneri = useMemo(() => koyAra(koyler, q, 6).filter(k => k.lat != null), [koyler, q]);
  const tesisOneri = useMemo(() => (q.trim().length >= 3 ? su.filter(t => norm(t.kod).includes(norm(q))).slice(0, 5) : []), [su, q]);
  const ac = (k: string) => { setUyari(''); setArama(p => { const y = new URLSearchParams(p); y.set('tesis', k); y.delete('koy'); return y; }); };
  const kapat3B = () => setArama(p => { const y = new URLSearchParams(p); y.delete('tesis'); return y; });
  const dokun = (id: string) => {
    const t = su.find(x => x.id === id); if (!t) return;
    if (grupKodlari(su, t.kod) || sebekeli.has(t.kod)) ac(t.kod);
    else setUyari(`${t.kod} henüz hiçbir tesise bağlı değil. 3B için önce haritada depoya bağlayın.|${t.id}`);
  };
  const yazabilir = (t: Tesis) => yetki('write') && !!t.yazilabilir && !!t.dbId;
  if (tesisler.isLoading || hatlar.isLoading) return <Sayfa baslik="3B harita" dolgulu><ListeIskeleti satir={6} /></Sayfa>;
  if (kod && !ag) return (
    <Sayfa baslik="3B harita" dolgulu eylem={<Dugme boy="kucuk" tur="sade" ikon={<ArrowLeft size={16} />} onClick={kapat3B}>Haritaya dön</Dugme>}>
      <Serit ton="uyari">{kod} bağlı bir su ağında değil ya da konumu yok. Haritada kuyuyu ya da kaynağı depoya bağlayınca 3B burada açılır.</Serit>
    </Sayfa>);
  if (ag) return (
    <Sayfa baslik="3B harita" altBaslik={`${ag.koy} · ${ag.ilce} su ağı · ${ag.dugumler.length} tesis`} dolgulu eylem={<Dugme boy="kucuk" tur="sade" ikon={<ArrowLeft size={16} />} onClick={kapat3B}>Haritaya dön</Dugme>}>
      {!ag.hazir && <Serit ton="uyari">Bu depoya henüz kuyu ya da cazibeli kaynak bağlanmamış; benzetimde depo dolmaz, yalnız boşalır. Kuyuyu ya da kaynağı haritada “Depoya bağla” ile bağlayınca su ağı tamamlanır.</Serit>}
      {ag.dugumler.some(n => n.tur === 'depo') && (ag.hazir || ag.sebekeler.length > 0) ? <Benzetim ag={ag} secili={secili} sec={setSecili} taslak={taslak} setTaslak={setTaslak} yazabilir={yazabilir} /> : null}
      <Hazirlik ag={ag} />
    </Sayfa>);
  const [uyMetin, uyId] = uyari.split('|');
  return (
    <Sayfa baslik="3B harita" altBaslik={`${liste.length} bağlı su ağı · bağlı bir tesise dokunun, yalnız o ağın 3B'si açılır`} dolgulu>
      <div className="koy3b-harita">
        <div className="koy3b-harita__ana">
          <div className="koy3b-harita__ara">
            <Search size={16} aria-hidden /><Giris value={q} onChange={e => setQ(e.target.value)} placeholder="Köy ya da tesis kodu ara" aria-label="Köy ya da tesis ara" />
            {(koyOneri.length > 0 || tesisOneri.length > 0) && <div className="harita-koy-oneri" role="listbox" aria-label="Arama sonuçları" style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 900 }}>
              {koyOneri.map(k => <button key={k.ad + k.ilce} type="button" role="option" aria-selected={false} onClick={() => { setQ(''); setOdak({ lat: k.lat!, lon: k.lon!, z: 14, etiket: `${k.ad}${k.ilce ? ' · ' + k.ilce : ''}` }); }}><MapPin size={15} aria-hidden /><span><b>{k.ad}</b>{k.ilce && <small> · {k.ilce}</small>}</span></button>)}
              {tesisOneri.map(t => <button key={t.id} type="button" role="option" aria-selected={false} onClick={() => { setQ(''); dokun(t.id); }}><MapPin size={15} aria-hidden /><span><b>{t.kod}</b><small> · {TUR[t.tur].ad} · {t.koy}</small></span></button>)}
            </div>}
          </div>
          <div className="icerik-kart harita-alan koy3b-harita__kap" data-testid="koy3b-harita">
            <HaritaBilesen tesisler={su} baglar={baglar} sec={dokun} odak={odak} etiket="3B için su tesisleri haritası" sinirla />
          </div>
          {uyMetin && <Serit ton="uyari">{uyMetin} <Link to={`/harita?sec=${uyId}`}>Haritada bağla</Link></Serit>}
        </div>
        <aside className="koy3b-harita__yan kart" data-testid="koy3b-liste">
          <div className="kart__ust"><h2 className="kart__baslik">Bağlı su ağları</h2><Rozet ton={liste.length ? 'ok' : 'notr'}>{liste.length}</Rozet></div>
          {liste.length
            ? <div className="liste-sade" style={{ border: 0 }}>{liste.map(o => (
              <button key={o.kod} type="button" className="liste-sade__oge liste-sade__oge--dugme" onClick={() => ac(o.kod)}>
                <span style={{ flex: 1, textAlign: 'left' }}><b>{o.koy}</b><small>{o.ilce} · {o.yalnizSebeke ? `${o.kod} · şebeke yüklü, kuyu/kaynak bağlı değil` : `${o.sayi} tesis bağlı`}</small></span><Rozet ton={o.yalnizSebeke ? 'uyari' : 'ok'}>{o.yalnizSebeke ? 'Şebeke' : '3B hazır'}</Rozet>
              </button>))}</div>
            : <p style={{ padding: 'var(--s-3)', margin: 0, color: 'var(--fg-3)', fontSize: 'var(--fs-sm)' }}>Henüz bağlı su ağı yok. Haritada bir kuyuyu ya da kaynağı “Depoya bağla” ile deposuna bağlayınca burada görünür.</p>}
        </aside>
      </div>
    </Sayfa>);
}
