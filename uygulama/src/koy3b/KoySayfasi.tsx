// KÖY 3B BENZETİMİ: envanterde birbirine bağlanan kuyu, cazibeli kaynak ve depolardan her köyün su sistemi kendiliğinden kurulur.
// Bağlantı ekledikçe köy burada açılır. Boş ölçüler varsayımla dolar ve listelenir. Sunucuya hiçbir şey yazılmaz; ölçümler benzetimdir.
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Boxes, Link2, Pause, Play, RotateCcw, Search } from 'lucide-react';
import { Sayfa } from '@/layout/Sayfa';
import { Anahtar, BosDurum, Dugme, Giris, ListeIskeleti, Rozet, Secim, Serit } from '@/ui/temel';
import { useVeri } from '@/data/sorgular';
import { uzunlukYaz } from '@/ortak/hat';
import { norm, sayi } from '@/lib/bicim';
import { TUR } from '@/lib/sabitler';
import { YERLESIM } from '@kok/koyler.js';
import { BAG_TUR, DEPO_TIP, koyAgi, koyOzetleri, type KoyAgi, type LL } from './ag';
import { adim, baslat, kenarAnahtari, OLAY_YOK, uyarilar, vanaAcik, VANA_AD, yuzde, type Akis, type Durum, type Olaylar, type VanaYeri } from './model';
import type { MaketDurum } from './maket';

const Sahne = lazy(() => import('./Sahne'));
const HIZLAR: [number, string][] = [[0, 'Durduruldu'], [1, '1 sn = 5 dk'], [6, '1 sn = 30 dk'], [24, '1 sn = 2 saat']];
const webglVar = () => typeof window !== 'undefined' && 'WebGL2RenderingContext' in window;
const OLAY_DUGME: [keyof Olaylar, string, string][] = [
  ['enerjiKesik', 'Elektrik kesintisi', 'Pompalar durur, köy depodan yer'], ['pompaAriza', 'Pompa arızası', 'Kuyular su basamaz'],
  ['kaynakAz', 'Kaynakta su az', 'Cazibeli kaynak dörtte bir verir'], ['sebekeKacak', 'Şebekede kaçak', 'Köye giden suyun bir kısmı kaybolur']
];

/** Köy merkezi: yerleşim listesinden, yoksa köye su veren depoların biraz güneyi */
function koyMerkezi(ag: KoyAgi): LL {
  const veren = ag.dugumler.filter(d => ag.koyeVeren.includes(d.kod));
  const orta: LL = veren.length ? [veren.reduce((a, d) => a + d.konum[0], 0) / veren.length, veren.reduce((a, d) => a + d.konum[1], 0) / veren.length] : ag.dugumler[0].konum;
  const en = (YERLESIM as unknown as [string, number, number, string][]).filter(y => norm(y[0].replace(/_.*$/, '')) === norm(ag.koy))
    .sort((p, q) => Math.hypot(p[1] - orta[0], p[2] - orta[1]) - Math.hypot(q[1] - orta[0], q[2] - orta[1]))[0];
  return en && Math.hypot(en[1] - orta[0], en[2] - orta[1]) < 0.06 ? [en[1], en[2]] : [orta[0] - 0.004, orta[1] + 0.002];
}

/** Şimdiden başlayan benzetim; ilk açılışta 3 gün ısındırılır ki depolar gerçekçi seviyede başlasın */
function useBenzetim(ag: KoyAgi) {
  const kur = () => { const d = baslat(ag, Date.now() - 72 * 3_600_000); let x: Akis = adim(ag, d, OLAY_YOK); while (d.t < Date.now()) x = adim(ag, d, OLAY_YOK); return { d, x }; };
  const ref = useRef<{ d: Durum; x: Akis; ag: KoyAgi } | null>(null);
  if (!ref.current || ref.current.ag !== ag) ref.current = { ...kur(), ag };
  const [olay, setOlay] = useState<Olaylar>(OLAY_YOK);
  const [hiz, setHiz] = useState(1);
  const [, setTik] = useState(0);
  const olayRef = useRef(olay); olayRef.current = olay;
  useEffect(() => { setOlay(OLAY_YOK); }, [ag]);
  useEffect(() => {
    if (!hiz) return;
    let artan = 0;
    const id = setInterval(() => { artan += hiz / 2; for (; artan >= 1; artan--) ref.current!.x = adim(ag, ref.current!.d, olayRef.current); setTik(n => n + 1); }, 500);
    return () => clearInterval(id);
  }, [hiz, ag]);
  const olayDegis = (yeni: Olaylar) => { ref.current!.x = adim(ag, ref.current!.d, yeni); setOlay(yeni); setTik(n => n + 1); };
  const sifirla = () => { ref.current = { ...kur(), ag }; setOlay(OLAY_YOK); setTik(n => n + 1); };
  return { d: ref.current.d, x: ref.current.x, olay, olayDegis, hiz, setHiz, sifirla };
}

function maketDurumu(ag: KoyAgi, d: Durum, x: Akis, durdu: boolean): MaketDurum {
  const noktalar: MaketDurum['noktalar'] = {};
  for (const n of ag.dugumler) {
    if (n.tur === 'depo') { const y = yuzde(d.hacim[n.kod], n.hacimM3); noktalar[n.kod] = { baslik: n.kod, alt: `%${Math.round(y)} dolu · ${sayi(n.hacimM3)} m³`, yuzde: y, ton: y < 15 ? 'tehlike' : '' }; }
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

function Benzetim({ ag }: { ag: KoyAgi }) {
  const { d, x, olay, olayDegis, hiz, setHiz, sifirla } = useBenzetim(ag);
  const koyKonum = useMemo(() => koyMerkezi(ag), [ag]);
  const durum = maketDurumu(ag, d, x, !hiz);
  const uy = uyarilar(ag, d, x, olay);
  const depolar = ag.dugumler.filter(n => n.tur === 'depo'), kuyular = ag.dugumler.filter(n => n.tur === 'kuyu');
  const vanaDegis = (kod: string, yer: VanaYeri, acik: boolean) => olayDegis({ ...olay, vana: { ...(olay.vana || {}), [`${kod}:${yer}`]: acik } });
  const bakislar: [string, string][] = [['genel', 'Genel'], ...ag.dugumler.map(n => [n.kod, n.kod.replace(/^KS-/, '')] as [string, string]), ['koy', 'Köy']];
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
          ? <Suspense fallback={<div className="sahne3d sahne3d--bekle">3B maket yükleniyor…</div>}><Sahne ag={ag} koyKonum={koyKonum} durum={durum} bakislar={bakislar} /></Suspense>
          : <Serit ton="uyari">Bu cihazda 3B görünüm açılamıyor; depo seviyeleri ve uyarılar yandaki panelde.</Serit>}
      </div>
      <aside className="kh-saha__yan">
        <section className="kart kh-kart" data-testid="koy3b-seviyeler">
          {kuyular.map(n => <b key={n.kod} style={{ color: d.pompa[n.kod] ? 'var(--ok)' : 'var(--fg)' }}>{n.kod}: {d.pompa[n.kod] ? `pompa çalışıyor · ${sayi(n.debiLs, 1)} L/s` : 'pompa duruyor'}</b>)}
          {depolar.map(n => <Olcer key={n.kod} ad={n.kod} v={yuzde(d.hacim[n.kod], n.hacimM3)} alt={`${sayi(d.hacim[n.kod], 1)} / ${sayi(n.hacimM3)} m³ · ${DEPO_TIP[n.depoTip]}`} />)}
          <small style={{ color: 'var(--fg-3)' }}>Köy şu anda {sayi(x.koy, 1)} m³/h su kullanıyor ({ag.nufus} kişi{ag.nufusVarsayim ? ', varsayım' : ''}).</small>
        </section>
        <div className="kh-uyarilar" aria-live="polite" data-testid="koy3b-uyarilar">
          {uy.length ? uy.map(u => <Serit key={u} ton="uyari">{u}</Serit>) : <Serit ton="ok">Uyarı yok, sistem olağan çalışıyor.</Serit>}
        </div>
        <section className="kart kh-kart">
          <b>Vanalar</b>
          {depolar.flatMap(n => (['giris', 'cikis', 'tahliye'] as VanaYeri[]).map(v => { const a = vanaAcik(olay, n.kod, v); return <Anahtar key={n.kod + v} acik={a} degis={y => vanaDegis(n.kod, v, y)} etiket={`${n.kod} ${VANA_AD[v]}: ${a ? 'açık' : 'kapalı'}`} />; }))}
          <small style={{ color: 'var(--fg-3)' }}>Vanalar her deponun vana odasında; tahliye suyu dışarı atar. Benzetimdir, gerçek vanaya komut gitmez.</small>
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
      <div className="kart__ust"><h2 className="kart__baslik">Köyün su ağı</h2><Rozet ton={ag.hazir ? 'ok' : 'uyari'}>{ag.hazir ? 'Benzetim kurulu' : 'Bağlantı bekliyor'}</Rozet></div>
      <div className="kart__govde" style={{ display: 'grid', gap: 'var(--s-3)' }}>
        <div className="liste-sade" style={{ border: 0 }}>
          {ag.dugumler.map(n => {
            const cikan = ag.kenarlar.filter(k => k.kaynak === n.kod);
            return (
              <div key={n.kod} className="liste-sade__oge">
                <span style={{ flex: 1 }}><b>{n.kod} · {TUR[n.tur].ad}</b><small>{n.koy}{n.tur === 'depo' ? ` · ${sayi(n.hacimM3)} m³ · ${DEPO_TIP[n.depoTip]}` : ` · ${sayi(n.debiLs, 1)} L/s`}{cikan.length ? ` · su verdiği: ${cikan.map(k => `${k.hedef} (${BAG_TUR[k.tur].ad.split(' ')[0].toLocaleLowerCase('tr')}, ${uzunlukYaz(k.uzunlukM)}${k.cizili ? '' : ', kuş uçuşu'})`).join(', ')}` : ''}</small></span>
                <Link className="btn btn--varsayilan btn--kucuk" to={`/envanter?sec=${n.tesis.id}`}><Link2 size={14} aria-hidden /> {cikan.length ? 'Bağlantıyı düzenle' : 'Bağla'}</Link>
              </div>);
          })}
        </div>
        {ag.eksikler.length > 0 && <div><b style={{ fontSize: 'var(--fs-sm)' }}>Eksikler</b><ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: 'var(--fs-sm)' }}>{ag.eksikler.map(e => <li key={e}>{e}</li>)}</ul></div>}
        {ag.varsayimlar.length > 0 && <div><b style={{ fontSize: 'var(--fs-sm)' }}>Varsayımlar</b> <small style={{ color: 'var(--fg-3)' }}>(envanterde girilmeyen ölçüler; girdikçe benzetim gerçeğe yaklaşır)</small><ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: 'var(--fs-sm)', color: 'var(--warn-fg, var(--fg-2))' }}>{ag.varsayimlar.map(e => <li key={e}>{e}</li>)}</ul></div>}
      </div>
    </section>);
}

export default function KoySayfasi() {
  const tesisler = useVeri('tesisler'), hatlar = useVeri('hatlar');
  const [sec, setSec] = useState(() => new URLSearchParams(location.search).get('koy') || '');
  const [ara, setAra] = useState('');
  const ozet = useMemo(() => koyOzetleri(tesisler.data || []), [tesisler.data]);
  const [ilce, koy] = sec.split('|');
  const ag = useMemo(() => (koy ? koyAgi(tesisler.data || [], hatlar.data || [], ilce, koy) : null), [tesisler.data, hatlar.data, ilce, koy]);
  const secKoy = (v: string) => { setSec(v); const u = new URL(location.href); if (v) u.searchParams.set('koy', v); else u.searchParams.delete('koy'); history.replaceState(history.state, '', u); };
  const hazir = ozet.filter(o => o.hazir).length;
  const liste = ozet.filter(o => !ara || norm(`${o.koy} ${o.ilce}`).includes(norm(ara))).slice(0, 60);
  if (tesisler.isLoading || hatlar.isLoading) return <Sayfa baslik="Köy 3B benzetim" dolgulu><ListeIskeleti satir={6} /></Sayfa>;
  return (
    <Sayfa baslik="Köy 3B benzetim" altBaslik={ag ? `${ag.koy} · ${ag.ilce}` : `${ozet.length} köy · ${hazir} köyde benzetim kurulu`} dolgulu
      eylem={ag ? <Dugme boy="kucuk" tur="sade" onClick={() => secKoy('')}>Köy listesi</Dugme> : undefined}>
      {!ag && <>
        <Serit ton="bilgi">Bir köyde kuyu ya da cazibeli kaynak beslediği depoya bağlanınca o köyün 3B benzetimi burada kendiliğinden kurulur. Bağlantıyı tesisin kartında, “Su ağı ve 3B” bölümünden eklersiniz.</Serit>
        <div style={{ display: 'flex', gap: 'var(--s-2)', alignItems: 'center', margin: 'var(--s-3) 0' }}>
          <Search size={16} aria-hidden /><Giris value={ara} onChange={e => setAra(e.target.value)} placeholder="Köy ya da ilçe ara…" aria-label="Köy ara" style={{ maxWidth: 360 }} />
        </div>
        {liste.length ? <div className="liste-sade" data-testid="koy3b-liste">{liste.map(o => (
          <button key={o.ilce + o.koy} type="button" className="liste-sade__oge" style={{ width: '100%', textAlign: 'left', background: 'none', border: 0, cursor: 'pointer' }} onClick={() => secKoy(`${o.ilce}|${o.koy}`)}>
            <span style={{ flex: 1 }}><b>{o.koy}</b><small>{o.ilce} · {o.kuyu} kuyu · {o.kaynak} kaynak · {o.depo} depo{o.baglanti ? ` · ${o.baglanti} bağlantı` : ''}</small></span>
            <Rozet ton={o.hazir ? 'ok' : 'notr'}>{o.hazir ? 'Benzetim hazır' : 'Bağlantı yok'}</Rozet>
          </button>))}</div>
          : <BosDurum ikon={<Boxes />} baslik="Köy bulunamadı" aciklama="Aramayı değiştirin." />}
      </>}
      {ag && (ag.hazir ? <Benzetim ag={ag} /> : <Serit ton="uyari">{ag.koy} köyünde benzetim için en az bir kuyu ya da cazibeli kaynağın beslediği depoya bağlanması gerekiyor. Aşağıdan tesisi açıp “Bağla” deyin.</Serit>)}
      {ag && <Hazirlik ag={ag} />}
    </Sayfa>);
}
