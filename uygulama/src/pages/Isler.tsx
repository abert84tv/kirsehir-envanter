import { useMemo, useState } from 'react';
import { Plus, KanbanSquare, List, ClipboardCheck, Inbox, AlertTriangle, Clock, MoreHorizontal } from 'lucide-react';
import { Sayfa } from '@/layout/Sayfa';
import { VeriTablosu, type Sutun } from '@/ui/tablo';
import { AramaKutusu, Bolumlu, BosDurum, Cip, Dugme, ListeIskeleti, Rozet, Secim, TurIsaret, IkonDugme } from '@/ui/temel';
import { useVeri, useYaz } from '@/data/sorgular';
import { kaynak } from '@/data/kaynak';
import { useKayitBildir } from '@/ortak/kaydet';
import { AcilirMenu } from '@/ui/katman';
import { useOturum } from '@/data/oturum';
import { ARIZA_DURUM, IS_ASAMA, ONCELIK, TALEP_KANAL, type Oncelik } from '@/lib/sabitler';
import type { Ariza, IsEmri, Talep, Basvuru } from '@/lib/tipler';
import { goreli, tarih } from '@/lib/bicim';
import { asama, slaDurum, yer, acikMi, arizaMetni } from '@/ortak/ariza';
import { ara, eslesir, kelimeler } from '@/ortak/arama';
import { useParam } from '@/ortak/param';
import { ILCELER } from '@/ortak/tesis';
import { listeRaporu } from '@/lib/rapor';
import { DisaAktarDugmesi } from '@/ui/rapor';
import { useEkran } from '@/ui/ekran';
import { ArizaAyrinti } from './isler/ArizaAyrinti';
import { ArizaFormu } from './isler/ArizaFormu';
import { TalepPenceresi } from './isler/TalepFormu';
import { IsEmriAyrinti, IsEmriPenceresi } from './isler/IsEmri';
import { IS_EMRI_DURUM, ACIK_DURUMLAR } from '@/ortak/isemri';

type Gorunum = 'pano' | 'liste' | 'isemri' | 'talep';
export default function Isler() {
  const { kullanici, yetki, sayfa } = useOturum();
  const { telefon } = useEkran();
  const ariza = useVeri('arizalar');
  const tesis = useVeri('tesisler');
  const kurum = useVeri('kurum');
  const [gorunum, setGorunum] = useParam('gorunum', 'pano');
  const [q, setQ] = useParam('q');
  const [as, setAs] = useParam('asama');
  const [ekip, setEkip] = useParam('ekip');
  const [ilce, setIlce] = useParam('ilce');
  const [onc, setOnc] = useParam('oncelik');
  const [bana, setBana] = useParam('bana');
  const [kapali, setKapali] = useParam('kapali');
  const [sec, setSec] = useParam('sec');
  const [yeniP, setYeniP] = useParam('yeni');
  const [yeni, setYeni_] = useState(yeniP === '1');
  const setYeni = (v: boolean) => { setYeni_(v); if (!v && yeniP) setYeniP(''); };
  const A = ariza.data || [];
  const tesisKod = useMemo(() => new Map((tesis.data || []).map(t => [t.dbId, t])), [tesis.data]);
  const liste = useMemo(() => {
    const n = kelimeler(q);
    return A.filter(f => (kapali || gorunum === 'pano' || acikMi(f)) && (!as || asama(f) === as) && (!ekip || f.ekip === ekip) && (!ilce || f.ilce === ilce) && (!onc || f.oncelik === onc)
      && (!bana || (kullanici?.ekip && f.ekip === kullanici.ekip))
      && (!n.length || eslesir(arizaMetni(f), n)));
  }, [A, q, as, ekip, ilce, onc, bana, kapali, gorunum, kullanici]);
  const ieV = useVeri('isEmirleri');
  const [yeniIe, setYeniIe] = useState(false);
  const secili = sec && gorunum !== 'isemri' ? A.find(f => f.id === sec) : null;
  const seciliIe = sec && gorunum === 'isemri' ? (ieV.data || []).find(x => x.id === sec) : null;
  const ekipler = (kurum.data?.ekip || []).map(e => e.ad);
  const sutunlar: Sutun<Ariza>[] = [
    { id: 'no', ad: 'No', deger: f => f.no, hucre: f => <span style={{ fontWeight: 600 }} className="mono">{f.no}</span> },
    { id: 'tur', ad: 'Arıza', deger: f => f.tur, hucre: f => { const t = tesisKod.get(f.tesisDbId!); return <span style={{ display: 'inline-flex', gap: 10, alignItems: 'center' }}>{t && <TurIsaret tur={t.tur} />}{f.tur}</span>; } },
    { id: 'yer', ad: 'Yer', deger: f => yer(f), hucre: f => <>{yer(f)}{f.tesisKod && <small className="mono" style={{ display: 'block', color: 'var(--fg-3)', fontSize: 11 }}>{f.tesisKod}</small>}</>, ikincil: true },
    { id: 'durum', ad: 'Durum', deger: f => IS_ASAMA.findIndex(a => a.id === asama(f)), hucre: f => <Rozet ton={ARIZA_DURUM[f.durum].ton}>{ARIZA_DURUM[f.durum].ad}</Rozet> },
    { id: 'onc', ad: 'Öncelik', deger: f => ONCELIK[f.oncelik]?.sira, hucre: f => <Rozet noktasiz ton={ONCELIK[f.oncelik]?.ton}>{f.oncelik}</Rozet> },
    { id: 'ekip', ad: 'Ekip', deger: f => f.ekip, hucre: f => f.ekip || <span style={{ color: 'var(--fg-4)' }}>Atanmadı</span> },
    { id: 'acildi', ad: 'Açıldı', deger: f => f.acildi || '', hucre: f => <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>{slaDurum(f).gecikti && <Clock size={14} color="var(--danger)" aria-label="Hedef süre aşıldı" />}{goreli(f.acildi)}</span>, ikincil: true }
  ];
  const suzgecSay = [ekip, ilce, onc, kapali].filter(Boolean).length;
  const gorunumler = [
    { id: 'pano' as const, ad: 'Pano', ikon: <KanbanSquare /> }, { id: 'liste' as const, ad: 'Arızalar', ikon: <List /> },
    { id: 'isemri' as const, ad: 'İş emirleri', ikon: <ClipboardCheck /> },
    ...(sayfa('talep') !== 'yok' && kurum.data?.modul?.talep !== false ? [{ id: 'talep' as const, ad: 'Talepler', ikon: <Inbox /> }] : [])
  ];
  return (
    <Sayfa baslik="İşler" say={gorunum === 'pano' || gorunum === 'liste' ? liste.filter(acikMi).length : undefined} altBaslik={gorunum === 'pano' ? 'Talepten kapanışa bütün arızalar, aşama aşama' : undefined}
      eylem={gorunum === 'isemri' ? (yetki('isEmri') ? <Dugme tur="ana" ikon={<Plus />} onClick={() => setYeniIe(true)}>Yeni iş emri</Dugme> : undefined)
        : gorunum === 'talep' ? undefined : <>
          <DisaAktarDugmesi ayrinti="/raporlar?r=ariza" devreDisi={!liste.length} rapor={() => listeRaporu(gorunum === 'pano' ? 'Arıza panosu' : kapali ? 'Arızalar (kapananlar dahil)' : 'Açık arızalar',
            [{ ad: 'No' }, { ad: 'Arıza' }, { ad: 'Durum' }, { ad: 'Öncelik' }, { ad: 'İlçe' }, { ad: 'Köy' }, { ad: 'Tesis' }, { ad: 'Ekip' }, { ad: 'Açıldı', tur: 'tarih' }, { ad: 'Kapandı', tur: 'tarih' }],
            liste.map(f => [f.no, f.tur, ARIZA_DURUM[f.durum].ad, f.oncelik, f.ilce, f.koy || f.tesisKoy, f.tesisKod, f.ekip, tarih(f.acildi, true), tarih(f.kapandi, true)]),
            { filtre: [ekip && `Ekip: ${ekip}`, ilce && `İlçe: ${ilce}`, onc && `Öncelik: ${onc}`, bana && 'Bana atananlar', as && `Aşama: ${IS_ASAMA.find(a => a.id === as)?.ad}`, q && `Arama: ${q}`],
              grafik: { baslik: 'Aşamalara göre', tur: 'cubuk', etiketler: IS_ASAMA.map(a => a.ad), seriler: [{ ad: 'Arıza', degerler: IS_ASAMA.map(a => liste.filter(f => asama(f) === a.id).length) }] } })} />
          {yetki('arizaAc') && <Dugme tur="ana" ikon={<Plus />} onClick={() => setYeni(true)}>Arıza bildir</Dugme>}</>}
      arac={<>
        <Bolumlu etiket="Görünüm" deger={gorunum as Gorunum} degis={v => { setGorunum(v); setSec(''); }} secenek={telefon ? gorunumler.map(g => ({ ...g, ad: g.ad.split(' ')[0] })) : gorunumler} />
        {(gorunum === 'pano' || gorunum === 'liste') && <>
          <AramaKutusu className="arac-cubugu__arama" deger={q} degis={setQ} yer="No, köy, tür veya ekip ara" kisayol />
          <div className="arac-cubugu__cipler">
            {kullanici?.ekip && <Cip basili={!!bana} degis={() => setBana(bana ? '' : '1')}>Bana atanan</Cip>}
            {gorunum === 'liste' && IS_ASAMA.filter(a => a.id !== 'bitti').map(a => <Cip key={a.id} basili={as === a.id} degis={() => setAs(as === a.id ? '' : a.id)} say={A.filter(f => acikMi(f) && asama(f) === a.id).length}>{a.ad}</Cip>)}
          </div>
        </>}
      </>}
      suzgecSay={suzgecSay}
      suzgecler={gorunum === 'pano' || gorunum === 'liste' ? <>
        <Secim value={ekip} onChange={e => setEkip(e.target.value)} aria-label="Ekip" style={{ width: 'auto', height: 32 }}><option value="">Bütün ekipler</option>{ekipler.map(e => <option key={e}>{e}</option>)}</Secim>
        <Secim value={ilce} onChange={e => setIlce(e.target.value)} aria-label="İlçe" style={{ width: 'auto', height: 32 }}><option value="">Bütün ilçeler</option>{ILCELER.map(i => <option key={i}>{i}</option>)}</Secim>
        <Secim value={onc} onChange={e => setOnc(e.target.value)} aria-label="Öncelik" style={{ width: 'auto', height: 32 }}><option value="">Her öncelik</option>{(Object.keys(ONCELIK) as Oncelik[]).map(o => <option key={o}>{o}</option>)}</Secim>
        {gorunum === 'liste' && <Cip basili={!!kapali} degis={() => setKapali(kapali ? '' : '1')}>Kapananlar da</Cip>}
      </> : undefined}
      ayrinti={secili ? <ArizaAyrinti key={secili.id} ariza={secili} kapat={() => setSec('')} /> : seciliIe ? <IsEmriAyrinti key={seciliIe.id} ie={seciliIe} kapat={() => setSec('')} /> : null}>
      {ariza.isLoading ? <div className="icerik-kart"><ListeIskeleti /></div>
        : gorunum === 'pano' ? <Pano liste={liste} sec={sec} setSec={setSec} tesisKod={tesisKod} />
        : gorunum === 'liste' ? (
          <div className="icerik-kart">
            <VeriTablosu etiket="Arıza listesi" satirlar={liste} sutunlar={sutunlar} anahtar={f => f.id} secili={sec} sec={f => setSec(f.id)} varsayilanSira={{ id: 'acildi', yon: -1 }}
              kart={f => { const t = tesisKod.get(f.tesisDbId!); return { sol: t ? <TurIsaret tur={t.tur} /> : <span className="tur-isaret" style={{ ['--tc' as string]: 'var(--danger)' }}><AlertTriangle /></span>, ust: f.tur, alt: `${f.no} · ${yer(f)} · ${goreli(f.acildi)}`, sag: <Rozet ton={ARIZA_DURUM[f.durum].ton}>{ARIZA_DURUM[f.durum].ad}</Rozet> }; }}
              bos={<BosDurum ikon={<ClipboardCheck />} baslik="Bu süzgeçle arıza yok" aciklama="Açık arıza kalmadıysa harika. Kapananları görmek için “Kapananlar da” süzgecini açın." />} />
          </div>)
        : gorunum === 'isemri' ? <IsEmirleri sec={sec} setSec={setSec} />
        : <Talepler />}
      <ArizaFormu acik={yeni} kapat={() => setYeni(false)} />
      {yeniIe && <IsEmriPenceresi kapat={() => setYeniIe(false)} />}
    </Sayfa>
  );
}

function Pano({ liste, sec, setSec, tesisKod }: { liste: Ariza[]; sec: string; setSec: (s: string) => void; tesisKod: Map<number | null, { tur: import('@/lib/sabitler').TesisTuru }> }) {
  const renk: Record<string, string> = { tehlike: 'var(--danger)', vurgu: 'var(--accent)', uyari: 'var(--warn)', bilgi: 'var(--info)', ok: 'var(--ok)' };
  return (
    <div className="pano" role="list" aria-label="İş panosu">
      {IS_ASAMA.map(a => {
        let isler = liste.filter(f => asama(f) === a.id).sort((x, y) => (ONCELIK[x.oncelik]?.sira ?? 9) - (ONCELIK[y.oncelik]?.sira ?? 9) || String(y.acildi).localeCompare(String(x.acildi)));
        const toplam = isler.length;
        if (a.id === 'bitti') isler = isler.sort((x, y) => String(y.kapandi).localeCompare(String(x.kapandi))).slice(0, 15);
        return (
          <section key={a.id} className="pano-sutun" role="listitem" aria-label={`${a.ad}: ${toplam}`}>
            <div className="pano-sutun__ust"><span className="renk" style={{ background: renk[a.ton] }} />{a.ad}<span className="say">{toplam}</span>{a.id === 'bitti' && toplam > 15 && <span style={{ marginLeft: 'auto', fontWeight: 400, fontSize: 11, color: 'var(--fg-3)' }}>son 15</span>}</div>
            <div className="pano-sutun__liste">
              {isler.map((f, i) => { const t = tesisKod.get(f.tesisDbId); const sla = slaDurum(f); return (
                <button key={f.id} className="pano-kart" aria-selected={sec === f.id} onClick={() => setSec(f.id)} style={{ animationDelay: `${Math.min(i, 10) * 25}ms` }}>
                  <span className="pano-kart__ust">{t && <TurIsaret tur={t.tur} />}<span className="mono">{f.no}</span>{f.oncelik !== 'Normal' && <span style={{ marginLeft: 'auto' }}><Rozet noktasiz ton={ONCELIK[f.oncelik]?.ton}>{f.oncelik}</Rozet></span>}</span>
                  <span className="pano-kart__baslik">{f.tur}</span>
                  <span className="pano-kart__alt"><span>{yer(f)}</span>{f.ekip && <><span>·</span><span>{f.ekip}</span></>}</span>
                  <span className="pano-kart__alt">{sla.gecikti ? <Rozet ton="tehlike">{-sla.kalanGun!} gün gecikti</Rozet> : <span>{goreli(f.durum === 'cozuldu' || f.durum === 'iptal' ? f.kapandi : f.acildi)}</span>}{f.durum !== 'acik' && a.id !== 'bitti' && ARIZA_DURUM[f.durum].ad !== a.ad && <Rozet ton={ARIZA_DURUM[f.durum].ton}>{ARIZA_DURUM[f.durum].ad}</Rozet>}</span>
                </button>); })}
              {!isler.length && <p className="pano-bos">Bu aşamada iş yok</p>}
            </div>
          </section>);
      })}
    </div>
  );
}

function IsEmirleri({ sec, setSec }: { sec: string; setSec: (s: string) => void }) {
  const ie = useVeri('isEmirleri');
  const [q, setQ] = useState('');
  const [kapali, setKapali] = useState(false);
  const liste = (ie.data || []).filter(x => (kapali || ACIK_DURUMLAR.includes(x.durum)) && ara(q, x.no, x.koy, x.ilce, x.ekip, x.tesisKod, x.aciklama, IS_EMRI_DURUM[x.durum]?.[0], x.oncelik));
  const sutunlar: Sutun<IsEmri>[] = [
    { id: 'no', ad: 'No', deger: x => x.no, hucre: x => <span className="mono" style={{ fontWeight: 600 }}>{x.no}</span> },
    { id: 'tur', ad: 'İş', deger: x => x.tur, hucre: x => x.aciklama || x.tur },
    { id: 'tesis', ad: 'Tesis', deger: x => x.tesisKod || '', hucre: x => x.tesisKod || '—', ikincil: true },
    { id: 'yer', ad: 'Yer', deger: x => x.koy, hucre: x => [x.koy, x.ilce].filter(Boolean).join(' · ') },
    { id: 'ekip', ad: 'Ekip', deger: x => x.ekip, hucre: x => x.ekip || '—' },
    { id: 'durum', ad: 'Durum', deger: x => x.durum, hucre: x => <Rozet ton={(IS_EMRI_DURUM[x.durum] || ['', 'notr'])[1]}>{(IS_EMRI_DURUM[x.durum] || [x.durum])[0]}</Rozet> },
    { id: 'acildi', ad: 'Açıldı', deger: x => x.acildi || '', hucre: x => goreli(x.acildi), ikincil: true }
  ];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div style={{ padding: "0 var(--s-6) var(--s-3)", display: "flex", gap: 8, alignItems: "center" }} className="arac-ic"><AramaKutusu deger={q} degis={setQ} yer="İş emri ara" className="arac-cubugu__arama" /><Cip basili={kapali} degis={() => setKapali(!kapali)}>Kapananlar da</Cip></div>
      <div className="icerik-kart">
        {ie.isLoading ? <ListeIskeleti /> : <VeriTablosu etiket="İş emirleri" satirlar={liste} sutunlar={sutunlar} anahtar={x => x.id} secili={sec} sec={x => setSec(x.id)} varsayilanSira={{ id: 'acildi', yon: -1 }}
          kart={x => ({ ust: x.aciklama || x.tur, alt: `${x.no} · ${x.koy || x.ilce} · ${x.ekip || 'ekip yok'}`, sag: <Rozet ton={(IS_EMRI_DURUM[x.durum] || ['', 'notr'])[1]}>{(IS_EMRI_DURUM[x.durum] || [x.durum])[0]}</Rozet> })}
          bos={<BosDurum ikon={<ClipboardCheck />} baslik="İş emri yok" aciklama="Planlı işler için “Yeni iş emri” ile açın; arızaya ekip atandığında açılanlar da burada görünür." />} />}
      </div>
    </div>
  );
}

const TALEP_DURUM: Record<string, [string, 'tehlike' | 'vurgu' | 'ok' | 'notr' | 'uyari']> = { yeni: ['Yeni', 'tehlike'], incelemede: ['İncelemede', 'uyari'], arizaya: ['Arızaya çevrildi', 'vurgu'], cozuldu: ['Çözüldü', 'ok'], red: ['Karşılanamaz', 'notr'] };
const BASVURU_DURUM: Record<string, [string, 'tehlike' | 'vurgu' | 'ok' | 'notr' | 'uyari']> = { yeni: ['Yeni', 'tehlike'], incelendi: ['İncelendi', 'vurgu'], arizaya: ['Arızaya çevrildi', 'vurgu'], kapandi: ['Kapandı', 'ok'] };
function Talepler() {
  const kurum = useVeri('kurum');
  const bas = useVeri('basvurular');
  const { yetki, kullanici } = useOturum();
  const kb = useKayitBildir();
  const yonetir = yetki('talepYonet');
  const talepler: Talep[] = kurum.data?.talep || [];
  const basvurular: Basvuru[] = bas.data || [];
  const [cevir, setCevir] = useState<Talep | null>(null);
  const [yeniTalep, setYeniTalep] = useState(false);
  const yaz = useYaz((a: { t: Talep; durum: string; sonuc?: string; arizaNo?: string }) => kaynak().kurumDegistir<Talep>('talep', l => l.map(x => (x.id === a.t.id ? { ...x, durum: a.durum, sonuc: a.sonuc ?? (x as Talep & { sonuc?: string }).sonuc, ...(a.arizaNo ? { arizaNo: a.arizaNo } : {}), guncelleme: new Date().toISOString() } as Talep : x)), { ne: 'Talep durumu değişti', detay: `${TALEP_DURUM[a.durum]?.[0] || a.durum}${a.sonuc ? ' · ' + a.sonuc : ''}`, kapsam: a.t.no }), ['kurum']);
  const durum = async (t: Talep, d: string, sonuc?: string, arizaNo?: string) => { try { await yaz.mutateAsync({ t, durum: d, sonuc, arizaNo }); kb.basari(`${t.no}: ${TALEP_DURUM[d][0]}${arizaNo ? ` (${arizaNo})` : ''}.`); } catch (e) { kb.hata(e); } };
  const acik = talepler.filter(t => !['cozuldu', 'red', 'arizaya'].includes(t.durum));
  return (
    <div className="icerik--dolgulu" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-5)', overflow: 'auto' }}>
      <section className="kart">
        <div className="kart__ust"><h2 className="kart__baslik">Talepler</h2><Rozet ton={acik.length ? 'tehlike' : 'ok'}>{acik.length} açık</Rozet>{yetki('talepYonet') && <Dugme boy="kucuk" tur="ana" ikon={<Plus />} onClick={() => setYeniTalep(true)} style={{ marginLeft: 'auto' }}>Yeni talep</Dugme>}</div>
        <div className="kart__govde">{talepler.length ? <div className="liste-sade">{talepler.map(t => (
          <div key={t.id} className="liste-sade__oge" style={{ flexWrap: 'wrap' }}>
            <span style={{ flex: 1, minWidth: 220 }}><b>{t.konu} · {t.koy}</b><small>{t.no} · {t.ilce} · {TALEP_KANAL[t.kanal] || t.kanal}{t.tarih ? ' · ' + goreli(t.tarih) : ''}{t.arizaNo ? ' · arıza ' + t.arizaNo : ''}{t.sonuc ? ' · ' + t.sonuc : t.aciklama ? ' · ' + t.aciklama : ''}</small></span>
            <Rozet ton={(TALEP_DURUM[t.durum] || ['', 'notr'])[1]}>{(TALEP_DURUM[t.durum] || [t.durum])[0]}</Rozet>
            {yonetir && !['cozuldu', 'red', 'arizaya'].includes(t.durum) && <>
              {yetki('arizaAc') && <Dugme boy="kucuk" tur="ana" onClick={() => setCevir(t)}>Arızaya çevir</Dugme>}
              {t.durum === 'yeni' && <Dugme boy="kucuk" onClick={() => durum(t, 'incelemede')}>İncelemeye al</Dugme>}
              <AcilirMenu sag tetik={ac => <IkonDugme etiket="Diğer" kucuk onClick={ac}><MoreHorizontal /></IkonDugme>} ogeler={[
                { ad: 'Çözüldü', tik: () => durum(t, 'cozuldu') }, { ad: 'Karşılanamaz', tik: () => durum(t, 'red') }]} />
            </>}
          </div>))}</div>
          : <BosDurum ikon={<Inbox />} baslik="Talep yok" />}</div>
      </section>
      <section className="kart">
        <div className="kart__ust"><h2 className="kart__baslik">Vatandaş başvuruları</h2><Rozet ton="tehlike">{basvurular.filter(b => b.durum === 'yeni').length} yeni</Rozet></div>
        <div className="kart__govde">{basvurular.length ? <div className="liste-sade">{basvurular.map(b => (
          <div key={b.id} className="liste-sade__oge"><span style={{ flex: 1 }}><b>{b.konu}</b><small>{b.koy} · {b.ilce} · {b.sifat} · {goreli(b.olusma)} · takip {b.takip}</small></span><Rozet ton={(BASVURU_DURUM[b.durum] || ['', 'notr'])[1]}>{(BASVURU_DURUM[b.durum] || [b.durum])[0]}</Rozet></div>))}</div>
          : <BosDurum ikon={<Inbox />} baslik="Başvuru yok" aciklama="Web formundan gelen başvurular burada görünür." />}</div>
      </section>
      {yeniTalep && <TalepPenceresi kapat={() => setYeniTalep(false)} />}
      {cevir && <ArizaFormu acik kapat={() => setCevir(null)} baslangic={{ grup: 'su', ilce: cevir.ilce || 'Merkez', koy: cevir.koy, aciklama: `${cevir.no} · ${cevir.ad} · ${cevir.aciklama || cevir.konu}`, acan: kullanici?.ad || '' }}
        kaydedildi={no => durum(cevir, 'arizaya', undefined, no)} />}
    </div>
  );
}
