// PROGRAMIN 3. BÖLÜMÜ — Kuyu ve depo uzaktan izleme. Tasarım: Claude Doc "Kırşehir Envanter 3. bölüm".
// Sekmeler: köy su durumu · kaçak ve su dengesi · uyarılar · vanalar · ölçüm noktaları · raporlar · sanal deneme tesisi.
import { useMemo, useState } from 'react';
import { Waves, Database, AlertTriangle, FlaskConical, Lock, Settings2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Sayfa } from '@/layout/Sayfa';
import { AramaKutusu, BosDurum, Iskelet, Rozet, Secim, Sekmeler, Serit } from '@/ui/temel';
import { VeriTablosu } from '@/ui/tablo';
import { DisaAktarDugmesi, RaporGorunumu, TarihAraligi } from '@/ui/rapor';
import { sonGunler, type Aralik } from '@/lib/rapor';
import { goreli, norm, sayi } from '@/lib/bicim';
import { useOturum } from '@/data/oturum';
import { alarmlar as alarmHesapla, alarmSirala, type IzlemeAlarm } from './alarm';
import { istasyonOzeti, KOY_DURUM, saatMetni, type IstasyonOzet } from './hesap';
import { HazirDegil, useIzleme } from './veri';
import { DolulukCubugu } from './grafik';
import { IstasyonAyrinti } from './IstasyonAyrinti';
import { VanaListesi } from './Vanalar';
import { NoktaBolumu } from './Noktalar';
import { KacakDenge } from './KacakDenge';
import { IZLEME_RAPORLARI, izlemeRaporu, koyDurumRaporu, type IzlemeRaporId } from './raporlar';
import { useIzlemeAyar, useIzlemeYetki, YONETMELIK_SINIR } from './ayar';
import { UyariListesi } from './UyariListesi';
import { SENARYO } from './deneme';
import { SanalTesis } from './SanalTesis';
import type { Istasyon } from './tipler';

type Sekme = 'durum' | 'denge' | 'uyari' | 'vana' | 'nokta' | 'rapor' | 'sanal';
export default function IzlemeSayfasi() {
  const q = useIzleme();
  const { kip } = useOturum();
  const [sekme, setSekme] = useState<Sekme>('durum');
  const [secili, setSecili] = useState<number | null>(null);
  const [ara, setAra] = useState('');
  const [rapor, setRapor] = useState<IzlemeRaporId>('durum');
  const [aralik, setAralik] = useState<Aralik>(() => sonGunler(7));
  const y = useIzlemeYetki();
  const ayarQ = useIzlemeAyar();
  const sinir = ayarQ.data?.ayar.sinir || YONETMELIK_SINIR;
  const [raporKoy, setRaporKoy] = useState<number | null>(null);
  const simdi = useMemo(() => Date.now(), [q.dataUpdatedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const v = q.data;
  const { oz, alarm } = useMemo(() => {
    const oz = new Map<number, IstasyonOzet>(); const alarm: IzlemeAlarm[] = [];
    if (!v) return { oz, alarm };
    for (const i of v.istasyonlar) {
      const d = (k: string) => v.noktalar.find(n => n.istasyonId === i.id && n.kanal === k)?.dogruluk ?? null;
      const o = istasyonOzeti(i, v.seriler[i.id] || {}, { kuyu: d('debi_kuyu'), depo: d('debi_depo_giris') }, simdi);
      oz.set(i.id, o); alarm.push(...alarmHesapla(i, o, v.seriler[i.id] || {}, simdi, sinir));
    }
    return { oz, alarm: alarmSirala(alarm) };
  }, [v, simdi, sinir]);
  const satirlar = useMemo(() => (v?.istasyonlar || []).filter(i => !ara || norm(`${i.koy} ${i.ilce} ${i.kuyuKod} ${i.depoKod}`).includes(norm(ara)))
    .sort((a, b) => KOY_DURUM[oz.get(a.id)!.durum].sira - KOY_DURUM[oz.get(b.id)!.durum].sira || (oz.get(a.id)!.kalanSaat ?? 1e9) - (oz.get(b.id)!.kalanSaat ?? 1e9)), [v, oz, ara]);
  const sec = v?.istasyonlar.find(i => i.id === secili) || null;
  const sayac = (d: keyof typeof KOY_DURUM) => [...oz.values()].filter(o => o.durum === d).length;

  if (y.izleme === 'yok') return <Sayfa baslik="Su izleme" dolgulu><BosDurum ikon={<Lock />} baslik="Bu sayfa için yetkiniz yok" aciklama="Su izleme sayfası rolünüzde kapalı. Yönetici, Yönetim › Kullanıcılar › Kişiye özel yetkiler'den açabilir." /></Sayfa>;
  if (q.isLoading) return <Sayfa baslik="Su izleme" dolgulu><div className="izgara izgara--3">{[1, 2, 3].map(k => <Iskelet key={k} y={120} r={14} />)}</div></Sayfa>;
  if (q.error instanceof HazirDegil) return (
    <Sayfa baslik="Su izleme" dolgulu arac={<Sekmeler etiket="Su izleme" secili={sekme === 'sanal' ? 'sanal' : 'durum'} degis={setSekme} sekmeler={[{ id: 'durum', ad: 'Köy su durumu' }, { id: 'sanal', ad: 'Sanal tesis' }]} />}>
      {sekme === 'sanal' ? <SanalTesis /> : <BosDurum ikon={<Database />} baslik="Uzaktan izleme henüz kurulmadı"
      aciklama={<>Kuyu ve depolardan gelecek ölçümler için veritabanı hazırlığı yazıldı ama onayınız olmadan uygulanmadı. Ekranları şimdi denemek için sağ üstteki menüden <b>Örnek veriyle dene</b> kipine geçin ya da <b>Sanal tesis</b> sekmesini açın.</>} />}</Sayfa>);
  if (q.error || !v) return <Sayfa baslik="Su izleme" dolgulu><BosDurum ikon={<AlertTriangle />} baslik="Veri alınamadı" aciklama={q.error?.message} /></Sayfa>;

  const ayrinti = sec && oz.get(sec.id) ? <IstasyonAyrinti i={sec} o={oz.get(sec.id)!} veri={v} alarmlar={alarm.filter(a => a.istasyonId === sec.id)} simdi={simdi} kapat={() => setSecili(null)} /> : undefined;
  return (
    <Sayfa baslik="Su izleme" say={v.istasyonlar.length} dolgulu ayrinti={ayrinti}
      altBaslik={sekme === 'sanal' ? 'Sanal deneme tesisi: yalnız bu tarayıcıda çalışır, gerçek tesislerle karışmaz' : `${sayac('bos') + sayac('kritik')} köyde su bitiyor ya da bitti · ${sayac('azaliyor')} köyde azalıyor · ${sayac('veri_yok')} tesisten veri yok · ${alarm.filter(a => a.onem === 'kritik').length} kritik uyarı`}
      arac={<Sekmeler etiket="Su izleme" secili={sekme} degis={setSekme} sekmeler={[{ id: 'durum', ad: 'Köy su durumu' }, { id: 'denge', ad: 'Kaçak ve denge' }, { id: 'uyari', ad: 'Uyarılar', say: alarm.length }, { id: 'vana', ad: 'Vanalar' }, { id: 'nokta', ad: 'Ölçüm noktaları' }, { id: 'rapor', ad: 'Raporlar' }, { id: 'sanal', ad: 'Sanal tesis' }]} />}
      eylem={sekme === 'sanal' ? undefined : <div style={{ display: 'flex', gap: 8 }}>{y.tanim && <Link className="btn btn--sade" to="/yonetim/izleme-tanim"><Settings2 size={16} aria-hidden />Tesis tanımları</Link>}<DisaAktarDugmesi rapor={() => koyDurumRaporu(v, oz)} /></div>}>
      {v.ornek && kip === 'deneme' && sekme !== 'sanal' && <Serit ton="uyari" ikon={<FlaskConical size={16} />}><b>Örnek veri.</b> Bu ekran 7 günlük bir benzetimi gösterir; gerçek ölçüm değildir. Denemek için bazı köylere bilerek sorun kondu: {Object.values(SENARYO).join(' · ')}.</Serit>}
      {sekme === 'durum' && <>
        <div style={{ margin: 'var(--s-3) 0' }}><AramaKutusu deger={ara} degis={setAra} yer="Köy, ilçe veya tesis kodu ara…" /></div>
        <VeriTablosu<Istasyon> etiket="Köy su durumu" satirlar={satirlar} anahtar={i => String(i.id)} secili={secili != null ? String(secili) : null} sec={i => setSecili(i.id)}
          sutunlar={[
            { id: 'koy', ad: 'Köy', deger: i => i.koy, hucre: i => <span><b>{i.koy}</b><br /><small style={{ color: 'var(--fg-3)' }}>{i.ilce}</small></span> },
            { id: 'durum', ad: 'Durum', deger: i => KOY_DURUM[oz.get(i.id)!.durum].sira, hucre: i => { const d = KOY_DURUM[oz.get(i.id)!.durum]; return <Rozet ton={d.ton}>{d.ad}</Rozet>; } },
            { id: 'doluluk', ad: 'Depo', deger: i => oz.get(i.id)!.doluluk, hucre: i => <DolulukCubugu yuzde={oz.get(i.id)!.doluluk} /> },
            { id: 'kalan', ad: 'Kalan süre', sag: true, deger: i => oz.get(i.id)!.kalanSaat ?? 1e9, hucre: i => (oz.get(i.id)!.durum === 'bos' ? 'Su yok' : saatMetni(oz.get(i.id)!.kalanSaat)) },
            { id: 'pompa', ad: 'Pompa', deger: i => oz.get(i.id)!.pompa, hucre: i => { const o = oz.get(i.id)!; const p = o.pompa; return p == null ? '—' : <>{p >= 0.5 ? 'Çalışıyor' : 'Duruyor'}{o.durum === 'veri_yok' && <small style={{ color: 'var(--fg-4)' }}> (son bilinen)</small>}</>; }, ikincil: true },
            { id: 'bugun', ad: 'Bugün köye', sag: true, deger: i => oz.get(i.id)!.bugunCikisM3, hucre: i => `${sayi(oz.get(i.id)!.bugunCikisM3)} m³`, ikincil: true },
            { id: 'neden', ad: 'Muhtemel neden', hucre: i => <small>{oz.get(i.id)!.neden[0] || '—'}</small>, ikincil: true },
            { id: 'son', ad: 'Son veri', deger: i => oz.get(i.id)!.sonVeri, hucre: i => { const t = oz.get(i.id)!.sonVeri; return <small>{t ? goreli(new Date(t).toISOString()) : '—'}</small>; }, ikincil: true }
          ]}
          kart={i => { const o = oz.get(i.id)!; const d = KOY_DURUM[o.durum]; return { ust: <b>{i.koy}</b>, alt: <>{i.ilce} · kalan {saatMetni(o.kalanSaat)}{o.neden[0] ? ` · ${o.neden[0]}` : ''}</>, sag: <><Rozet ton={d.ton}>{d.ad}</Rozet><DolulukCubugu yuzde={o.doluluk} /></> }; }}
          bos={<BosDurum ikon={<Waves />} baslik="İzlenen tesis yok" aciklama="Kuyu-depo zinciri tanımlanınca burada görünür." />} />
      </>}
      {sekme === 'denge' && <KacakDenge v={v} oz={oz} simdi={simdi} />}
      {sekme === 'uyari' && (alarm.length ? <div style={{ marginTop: 'var(--s-3)' }}><UyariListesi alarmlar={alarm} istasyonlar={v.istasyonlar} sec={setSecili} /></div>
        : <BosDurum ikon={<Waves />} baslik="Açık uyarı yok" />)}
      {sekme === 'vana' && <div style={{ marginTop: 'var(--s-3)', display: 'grid', gap: 'var(--s-4)' }}>{v.istasyonlar.map(i => (
        <section key={i.id} className="kart"><div className="kart__ust"><h2 className="kart__baslik">{i.koy}</h2><small style={{ color: 'var(--fg-3)' }}>{i.ilce}</small></div>
          <div className="kart__govde"><VanaListesi vanalar={v.vanalar.filter(x => x.istasyonId === i.id)} komutlar={v.komutlar.filter(k => k.istasyonId === i.id)} /></div></section>))}</div>}
      {sekme === 'nokta' && <NoktaBolumu v={v} />}
      {sekme === 'sanal' && <SanalTesis />}
      {sekme === 'rapor' && (() => { const t = IZLEME_RAPORLARI.find(r => r.id === rapor)!; const i = v.istasyonlar.find(x => x.id === raporKoy) || v.istasyonlar[0];
        const r = izlemeRaporu(rapor, v, aralik, { oz, istasyon: i, sinir }); return <div style={{ marginTop: 'var(--s-3)' }}>
        <div style={{ display: 'flex', gap: 'var(--s-3)', flexWrap: 'wrap', alignItems: 'center', marginBottom: 'var(--s-3)' }}>
          <Secim style={{ width: 'auto' }} value={rapor} onChange={e => setRapor(e.target.value as IzlemeRaporId)} aria-label="Rapor">{IZLEME_RAPORLARI.map(x => <option key={x.id} value={x.id}>{x.ad}</option>)}</Secim>
          {t.koyGerek && <Secim style={{ width: 'auto' }} value={i?.id ?? ''} onChange={e => setRaporKoy(Number(e.target.value))} aria-label="Köy">{v.istasyonlar.map(x => <option key={x.id} value={x.id}>{x.koy}</option>)}</Secim>}
          <DisaAktarDugmesi rapor={() => r} />
        </div>
        <p style={{ color: 'var(--fg-3)', margin: '0 0 var(--s-3)' }}>{t.aciklama}</p>
        {t.tarihli && <div className="kart" style={{ padding: 'var(--s-3)', marginBottom: 'var(--s-3)' }}><TarihAraligi deger={aralik} degis={setAralik} /></div>}
        <RaporGorunumu rapor={r} />
      </div>; })()}
    </Sayfa>
  );
}
