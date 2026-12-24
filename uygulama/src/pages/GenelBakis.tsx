import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Clock, Wrench, CheckCircle2, Database, Package, Truck, CalendarClock, ChevronRight, Plus, ShieldAlert, Activity, LifeBuoy } from 'lucide-react';
import { Sayfa } from '@/layout/Sayfa';
import { useVeri } from '@/data/sorgular';
import { useOturum } from '@/data/oturum';
import { Dugme, Iskelet, Rozet, SayanSayi, TurIsaret } from '@/ui/temel';
import { CizgiGrafik, CubukGrafik, HalkaGrafik } from '@/ui/grafik';
import { Harita } from '@/ui/harita';
import { ARIZA_DURUM, BAKIM_PERIYOT_GUN, IS_ASAMA, ROL_AD, TESIS_TURLERI, TUR } from '@/lib/sabitler';
import { acikMi, asama, slaDurum, yer } from '@/ortak/ariza';
import { sonBakim, ILCELER } from '@/ortak/tesis';
import { goreli, gunFarki } from '@/lib/bicim';
import { stokOzeti } from '@/ortak/ambar';
import { useState } from 'react';
import { ArizaFormu } from './isler/ArizaFormu';

const TUR_RENK: Record<string, string> = { kuyu: 'var(--t-kuyu)', depo: 'var(--t-depo)', ag: 'var(--t-ag)', ges: 'var(--t-ges)', baca: 'var(--t-baca)', vana: 'var(--t-vana)', memba: 'var(--t-memba)' };
function selam() { const s = new Date().getHours(); return s < 5 ? 'İyi geceler' : s < 12 ? 'Günaydın' : s < 18 ? 'İyi günler' : 'İyi akşamlar'; }

export default function GenelBakis() {
  const { kullanici, yetki } = useOturum();
  const git = useNavigate();
  const [yeniAriza, setYeniAriza] = useState(false);
  const [hosgeldinKapali, setHosgeldinKapali] = useState(() => localStorage.getItem('ks2-hosgeldin') === '1');
  const tesis = useVeri('tesisler');
  const ariza = useVeri('arizalar');
  const kurum = useVeri('kurum');
  const T = tesis.data || [], A = ariza.data || [];
  const acik = A.filter(acikMi);
  const gecikmis = acik.filter(f => slaDurum(f).gecikti);
  const sahada = acik.filter(f => asama(f) === 'sahada');
  const onayda = acik.filter(f => asama(f) === 'onay');
  const benim = kullanici?.ekip ? acik.filter(f => f.ekip === kullanici.ekip) : [];
  const arizali = T.filter(t => t.durum === 'ariza').length;

  const dikkat = useMemo(() => {
    const l: { id: string; ikon: React.ReactNode; ton: 'tehlike' | 'uyari' | 'bilgi'; baslik: string; alt: string; git: string }[] = [];
    for (const f of gecikmis.slice(0, 4)) l.push({ id: f.id, ikon: <Clock />, ton: 'tehlike', baslik: `${f.no} hedef süreyi aştı`, alt: `${f.tur} · ${yer(f)} · ${goreli(f.acildi)} açıldı`, git: `/isler?gorunum=liste&sec=${f.id}` });
    if (yetki('close')) for (const f of acik.filter(x => x.durum === 'mudur_onayi').slice(0, 3)) l.push({ id: 'o' + f.id, ikon: <ShieldAlert />, ton: 'bilgi', baslik: `${f.no} onayınızı bekliyor`, alt: `${f.tur} · ${f.ekip}`, git: `/isler?gorunum=liste&sec=${f.id}` });
    if (yetki('onOnay')) for (const f of acik.filter(x => x.durum === 'kontrol').slice(0, 3)) l.push({ id: 'k' + f.id, ikon: <ShieldAlert />, ton: 'bilgi', baslik: `${f.no} ön onay bekliyor`, alt: `${f.tur} · ${f.ekip}`, git: `/isler?gorunum=liste&sec=${f.id}` });
    for (const st of stokOzeti(kurum.data).filter(x => x.kritik).slice(0, 4)) l.push({ id: 's' + st.ad, ikon: <Package />, ton: 'uyari', baslik: `${st.ad} kritik seviyede`, alt: `Ambarda ${st.toplam} ${st.birim} kaldı (eşik ${st.esik})`, git: '/ambar?kritik=1' });
    for (const a of kurum.data?.arac?.list || []) { const g = a.muayene ? -(gunFarki(a.muayene) ?? 0) : null; if (g != null && g < 30) l.push({ id: 'a' + a.id, ikon: <Truck />, ton: g < 0 ? 'tehlike' : 'uyari', baslik: `${a.plaka} muayenesi ${g < 0 ? 'geçti' : `${g} gün sonra`}`, alt: a.tur || '', git: '/araclar' }); }
    const bakimGec = T.filter(t => { const b = sonBakim(t); return b && (gunFarki(b) ?? 0) > BAKIM_PERIYOT_GUN[t.tur]; }).length;
    if (bakimGec) l.push({ id: 'bk', ikon: <CalendarClock />, ton: 'uyari', baslik: `${bakimGec} tesisin bakımı gecikmiş`, alt: 'Periyodik bakım süresi dolmuş', git: '/bakim?suz=gecikmis' });
    return l;
  }, [gecikmis, acik, kurum.data, T, yetki]);

  const gunluk = useMemo(() => {
    const g: { x: string; y: number }[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i); const k = d.toISOString().slice(0, 10);
      g.push({ x: `${d.getDate()}.${d.getMonth() + 1}`, y: A.filter(f => f.acildi?.slice(0, 10) === k).length });
    }
    return g;
  }, [A]);
  const yukleniyor = tesis.isLoading || ariza.isLoading;
  const kpi = [
    { ad: 'Açık arıza', deger: acik.length, ikon: <AlertTriangle />, renk: 'var(--danger)', alt: gecikmis.length ? <Rozet ton="tehlike">{gecikmis.length} gecikmiş</Rozet> : <span>Gecikmiş yok</span>, git: '/isler' },
    { ad: 'Sahada', deger: sahada.length, ikon: <Wrench />, renk: 'var(--warn)', alt: <span>{new Set(sahada.map(f => f.ekip).filter(Boolean)).size} ekip çalışıyor</span>, git: '/isler?asama=sahada' },
    { ad: 'Onay bekleyen', deger: onayda.length, ikon: <CheckCircle2 />, renk: 'var(--info)', alt: <span>Ön onay ve müdür onayı</span>, git: '/isler?asama=onay' },
    { ad: 'Tesis', deger: T.length, ikon: <Database />, renk: 'var(--accent)', alt: arizali ? <Rozet ton="tehlike">{arizali} arızalı</Rozet> : <span>Hepsi çalışıyor</span>, git: '/envanter' }
  ];
  return (
    <Sayfa baslik={`${selam()}, ${(kullanici?.ad || '').split(' ')[0]}`} altBaslik={`${new Date().toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' })} · ${ROL_AD[kullanici!.rol]}${benim.length ? ` · ekibinize ${benim.length} açık iş düşüyor` : ''}`}
      eylem={yetki('arizaAc') ? <Dugme tur="ana" ikon={<Plus />} onClick={() => setYeniAriza(true)}>Arıza bildir</Dugme> : undefined} dolgulu>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-5)' }}>
        {!hosgeldinKapali && (
          <section className="hosgeldin" aria-label="Hoş geldiniz">
            <span className="rehber__ikon" aria-hidden><LifeBuoy /></span>
            <div style={{ flex: 1 }}>
              <h2>Programı ilk kez mi kullanıyorsunuz?</h2>
              <p>Soldaki menüde her işin bir sayfası var. Ne yapacağınızı bilmediğiniz her an sağ üstteki <b>?</b> düğmesine basın; adım adım anlatır.</p>
              <div className="hosgeldin__eylem">
                <Dugme tur="ana" boy="kucuk" ikon={<LifeBuoy />} onClick={() => dispatchEvent(new Event('ks2-yardim'))}>Nasıl yapılır?</Dugme>
                <Dugme boy="kucuk" tur="sade" onClick={() => { localStorage.setItem('ks2-hosgeldin', '1'); setHosgeldinKapali(true); }}>Bir daha gösterme</Dugme>
              </div>
            </div>
          </section>)}
        <div className="izgara izgara--4">
          {kpi.map((k, i) => (
            <button key={k.ad} className="kart kart--tik gosterge" onClick={() => git(k.git)} style={{ textAlign: 'left', animation: `yukselBelir var(--d-slow) var(--ease) ${i * 50}ms both` }}>
              <span className="gosterge__ust"><span style={{ color: k.renk, display: 'grid' }}>{k.ikon}</span>{k.ad}<ChevronRight size={14} style={{ marginLeft: 'auto', opacity: .5 }} /></span>
              <span className="gosterge__deger">{yukleniyor ? <Iskelet g={60} y={30} /> : <SayanSayi deger={k.deger} />}</span>
              <span className="gosterge__alt">{k.alt}</span>
            </button>
          ))}
        </div>

        <div className="izgara" style={{ gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr)' }} data-iki-sutun>
          <section className="kart">
            <div className="kart__ust"><h2 className="kart__baslik">Dikkat isteyenler</h2>{dikkat.length > 0 && <Rozet ton="uyari">{dikkat.length}</Rozet>}</div>
            <div className="kart__govde" style={{ paddingTop: 'var(--s-3)' }}>
              {yukleniyor ? <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>{[1, 2, 3].map(i => <Iskelet key={i} y={44} r={10} />)}</div>
                : dikkat.length ? <div className="dikkat-liste">{dikkat.map(d => (
                  <button key={d.id} className={`dikkat dikkat--${d.ton}`} onClick={() => git(d.git)}>
                    <span className="dikkat__ikon">{d.ikon}</span><span className="dikkat__metin"><b>{d.baslik}</b><small>{d.alt}</small></span><ChevronRight size={16} className="ok" />
                  </button>))}</div>
                : <div className="bos-durum" style={{ padding: 'var(--s-8) 0' }}><div className="bos-durum__ikon" style={{ color: 'var(--ok)' }}><CheckCircle2 /></div><h3>Her şey yolunda</h3><p>Gecikmiş iş, onay bekleyen kayıt ya da kritik stok yok.</p></div>}
            </div>
          </section>
          <section className="kart" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <div className="kart__ust"><h2 className="kart__baslik">Açık arızalar haritada</h2><Dugme boy="kucuk" tur="sade" onClick={() => git('/harita?katman=ariza')}>Haritayı aç</Dugme></div>
            <div style={{ flex: 1, minHeight: 260, margin: 'var(--s-3)', borderRadius: 'var(--r-md)', overflow: 'hidden' }}>
              <Harita tesisler={T.filter(t => acik.some(f => f.tesisDbId === t.dbId))} arizalar={acik} etiket="Açık arızaların haritası" sec={id => git(`/envanter?sec=${id}`)} />
            </div>
          </section>
        </div>

        <div className="izgara izgara--3">
          <section className="kart">
            <div className="kart__ust"><h2 className="kart__baslik">İş akışı</h2></div>
            <div className="kart__govde"><CubukGrafik etiket="Aşamalara göre açık işler" veri={IS_ASAMA.filter(a => a.id !== 'bitti').map(a => ({ ad: a.ad, deger: acik.filter(f => asama(f) === a.id).length, renk: `var(--${a.ton === 'vurgu' ? 'accent' : a.ton === 'tehlike' ? 'danger' : a.ton === 'uyari' ? 'warn' : 'info'})`, tik: () => git(`/isler?asama=${a.id}`) }))} /></div>
          </section>
          <section className="kart">
            <div className="kart__ust"><h2 className="kart__baslik">Tesisler</h2></div>
            <div className="kart__govde"><HalkaGrafik boy={140} etiket="Türlere göre tesisler" merkez={String(T.length)} merkezAlt="tesis" veri={TESIS_TURLERI.map(k => ({ ad: TUR[k].cogul, deger: T.filter(t => t.tur === k).length, renk: TUR_RENK[k], tik: () => git(`/envanter?tur=${k}`) })).filter(v => v.deger)} /></div>
          </section>
          <section className="kart">
            <div className="kart__ust"><h2 className="kart__baslik">İlçelere göre açık arıza</h2></div>
            <div className="kart__govde"><CubukGrafik etiket="İlçelere göre açık arıza" veri={ILCELER.map(i => ({ ad: i, deger: acik.filter(f => f.ilce === i).length, renk: 'var(--accent)' })).sort((a, b) => b.deger - a.deger)} /></div>
          </section>
        </div>

        <div className="izgara" style={{ gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr)' }} data-iki-sutun>
          <section className="kart">
            <div className="kart__ust"><h2 className="kart__baslik">Son 30 günde açılan arızalar</h2><Activity size={16} color="var(--fg-3)" /></div>
            <div className="kart__govde"><CizgiGrafik noktalar={gunluk} etiket="Son 30 günde günlük açılan arıza sayısı" yukseklik={170} /></div>
          </section>
          <section className="kart">
            <div className="kart__ust"><h2 className="kart__baslik">Son arızalar</h2><Dugme boy="kucuk" tur="sade" onClick={() => git('/isler?gorunum=liste')}>Tümü</Dugme></div>
            <div className="kart__govde" style={{ paddingTop: 'var(--s-2)' }}>
              <div className="liste-sade" style={{ border: 0 }}>{A.slice().sort((a, b) => String(b.acildi).localeCompare(String(a.acildi))).slice(0, 6).map(f => {
                const t = T.find(x => x.dbId === f.tesisDbId);
                return (
                  <button key={f.id} className="liste-sade__oge" onClick={() => git(`/isler?gorunum=liste&sec=${f.id}`)} style={{ padding: 'var(--s-2) 0' }}>
                    {t ? <TurIsaret tur={t.tur} /> : <span className="tur-isaret"><AlertTriangle size={16} /></span>}
                    <span style={{ flex: 1, minWidth: 0 }}><b>{f.tur}</b><small>{yer(f)} · {goreli(f.acildi)}</small></span>
                    <Rozet ton={ARIZA_DURUM[f.durum].ton}>{ARIZA_DURUM[f.durum].ad}</Rozet>
                  </button>);
              })}</div>
            </div>
          </section>
        </div>
      </div>
      <ArizaFormu acik={yeniAriza} kapat={() => setYeniAriza(false)} />
    </Sayfa>
  );
}
