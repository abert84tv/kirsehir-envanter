// Bir köyün kuyu → terfi hattı → depo → köy zinciri: canlı değerler, son 48 saat grafikleri, vanalar, uyarılar.
import { useMemo, useState } from 'react';
import { Droplets, Cylinder, ArrowRight, Home } from 'lucide-react';
import { AyrintiPanel, Bolum } from '@/layout/Sayfa';
import { Rozet, Sekmeler } from '@/ui/temel';
import { goreli, sayi } from '@/lib/bicim';
import { aralikta, KOY_DURUM, saatMetni, son, type IstasyonOzet } from './hesap';
import { ZamanGrafik } from './grafik';
import { VanaListesi } from './Vanalar';
import type { IzlemeAlarm } from './alarm';
import type { Istasyon, IzlemeVeri, Nokta } from './tipler';
import { PROFIL } from './profil';

const Deger = ({ ad, v, birim, kesir = 1 }: { ad: string; v: number | null | undefined; birim?: string; kesir?: number }) => (
  <div className="ozet-kutu"><span>{ad}</span><b className="sayi">{v == null ? '—' : sayi(v, kesir)} {v != null && birim && <small style={{ fontSize: 12, color: 'var(--fg-3)' }}>{birim}</small>}</b></div>);

export function IstasyonAyrinti({ i, o, veri, alarmlar, simdi, kapat }: { i: Istasyon; o: IstasyonOzet; veri: IzlemeVeri; alarmlar: IzlemeAlarm[]; simdi: number; kapat: () => void }) {
  const s = veri.seriler[i.id] || {};
  const [sekme, setSekme] = useState<'sema' | 'grafik' | 'vana'>('sema');
  const v = (k: string) => son(s[k])?.[1] ?? null;
  const bas = simdi - 48 * 3_600_000;
  const p = (k: string): Nokta[] => aralikta(s[k], bas, simdi);
  const d = KOY_DURUM[o.durum];
  const vanalar = useMemo(() => veri.vanalar.filter(x => x.istasyonId === i.id), [veri.vanalar, i.id]);
  return (
    <AyrintiPanel etiket={`${i.koy} su izleme`} baslik={i.koy} alt={`${i.ilce} · ${i.kuyuKod} → ${i.depoKod}`} kapat={kapat}
      rozetler={<><Rozet ton={d.ton}>{d.ad}</Rozet>{i.devreyeAlmaBitis && Date.parse(i.devreyeAlmaBitis) > simdi && <Rozet ton="bilgi">Devreye alma</Rozet>}</>}
      sekmeler={<Sekmeler etiket="Ayrıntı" secili={sekme} degis={setSekme} sekmeler={[{ id: 'sema', ad: 'Şema' }, { id: 'grafik', ad: 'Grafikler' }, { id: 'vana', ad: 'Vanalar', say: vanalar.length }]} />}>
      {sekme === 'sema' && <>
        <Bolum baslik="Kuyu → terfi hattı → depo → köy">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr auto 1fr', alignItems: 'stretch', gap: 6 }}>
            <div className="kart" style={{ padding: 'var(--s-3)' }}><b style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Droplets size={16} />Kuyu</b>
              <small style={{ color: 'var(--fg-3)' }}>Pompa {v('pompa_ariza') ? 'arızada' : v('pompa_calisiyor') ? 'çalışıyor' : 'duruyor'}</small>
              <div style={{ fontSize: 'var(--fs-sm)', marginTop: 4 }}>{sayi(v('debi_kuyu') ?? 0, 1)} m³/h<br />{sayi(v('basinc_cikis') ?? 0, 1)} bar<br />Su {sayi(v('seviye_kuyu') ?? 0, 1)} m derinde</div></div>
            <ArrowRight style={{ alignSelf: 'center', color: o.kacak.durum === 'kacak' ? 'var(--danger)' : 'var(--fg-4)' }} />
            <div className="kart" style={{ padding: 'var(--s-3)' }}><b style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Cylinder size={16} />Depo</b>
              <small style={{ color: 'var(--fg-3)' }}>%{Math.round(o.doluluk ?? 0)} dolu · {sayi(o.kullanilabilirM3 ?? 0)} m³</small>
              <div className="ilerleme" style={{ margin: '6px 0' }}><span style={{ width: `${Math.min(100, o.doluluk ?? 0)}%`, background: (o.doluluk ?? 0) < 15 ? 'var(--danger)' : 'var(--t-depo, var(--accent))' }} /></div>
              <div style={{ fontSize: 'var(--fs-sm)' }}>Giriş {sayi(v('debi_depo_giris') ?? 0, 1)} m³/h<br />RF {v('rf_dolu') ? '"dolu"' : '"dolu değil"'}</div></div>
            <ArrowRight style={{ alignSelf: 'center', color: 'var(--fg-4)' }} />
            <div className="kart" style={{ padding: 'var(--s-3)' }}><b style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Home size={16} />Köy</b>
              <small style={{ color: 'var(--fg-3)' }}>{i.nufus ? `${i.nufus} kişi` : 'Nüfus girilmedi'}</small>
              <div style={{ fontSize: 'var(--fs-sm)', marginTop: 4 }}>{sayi(v('debi_depo_cikis') ?? 0, 1)} m³/h<br />{sayi(v('basinc_sebeke') ?? 0, 1)} bar<br />Klor {v('klor') == null ? '—' : sayi(v('klor'), 2)} mg/L</div></div>
          </div>
          <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--fg-3)', marginTop: 'var(--s-2)' }}>Son veri {goreli(o.sonVeri ? new Date(o.sonVeri).toISOString() : null)} · kalan süre {saatMetni(o.kalanSaat)}{o.netCekis != null ? ` · net ${o.netCekis > 0 ? 'çekiş' : 'dolum'} ${sayi(Math.abs(o.netCekis), 1)} m³/h` : ''}</p>
        </Bolum>
        {o.neden.length > 0 && <Bolum baslik="Muhtemel neden"><ul style={{ margin: 0, paddingLeft: 18 }}>{o.neden.map(n => <li key={n}>{n}</li>)}</ul></Bolum>}
        <Bolum baslik="Uyarılar" say={alarmlar.length}>{alarmlar.length ? <div className="liste-sade">{alarmlar.map(a => <div key={a.anahtar} className="liste-sade__oge"><span style={{ flex: 1 }}><b>{a.baslik}</b><small>{a.ayrinti}</small></span><Rozet ton={a.onem === 'kritik' ? 'tehlike' : 'uyari'}>{a.onem === 'kritik' ? 'Kritik' : 'Uyarı'}</Rozet></div>)}</div> : <p style={{ color: 'var(--fg-3)' }}>Açık uyarı yok.</p>}</Bolum>
        <Bolum baslik="Terfi hattı karşılaştırması">
          <p style={{ fontSize: 'var(--fs-sm)' }}>{o.kacak.durum === 'hesaplanamaz' ? o.kacak.neden : `Kuyu çıkışı − depo girişi: ${sayi(o.kacak.farkM3h ?? 0, 2)} m³/h (ölçüm hatası sınırı ${sayi(o.kacak.esikM3h ?? 0, 2)} m³/h). ${o.kacak.durum === 'kacak' ? `Sınır ${o.kacak.sureDk} dakikadır aşılıyor: kaçak.` : o.kacak.durum === 'suphe' ? 'Sınır aşıldı, süre dolmadı: şüphe.' : 'Fark ölçüm hatası içinde.'}`}</p>
        </Bolum>
        <Bolum baslik="Diğer ölçümler"><div className="ozet-kutular">
          {['motor_akim', 'frekans', 'ph', 'iletkenlik', 'ortam_sicaklik', 'aku_v', 'sinyal_dbm'].filter(k => s[k]).map(k => <Deger key={k} ad={PROFIL[k].ad} v={v(k)} birim={PROFIL[k].birim} kesir={k === 'iletkenlik' || k === 'sinyal_dbm' ? 0 : 1} />)}
        </div></Bolum>
      </>}
      {sekme === 'grafik' && <>
        <Bolum baslik="Depo su yüksekliği (son 48 saat)"><ZamanGrafik etiket="Depo su yüksekliği" birim="m" enAz={0} enCok={i.geometri.yukseklik} seriler={[{ ad: 'Su yüksekliği', renk: 'var(--accent)', noktalar: p('seviye_depo') }]} /></Bolum>
        <Bolum baslik="Kuyu çıkışı ve depo girişi"><ZamanGrafik etiket="Debi karşılaştırması" birim="m³/h" seriler={[{ ad: 'Kuyu çıkışı', renk: '#257de0', noktalar: p('debi_kuyu') }, { ad: 'Depo girişi', renk: '#f47230', noktalar: p('debi_depo_giris'), kesik: true }]} /></Bolum>
        <Bolum baslik="Köye giden su"><ZamanGrafik etiket="Depo çıkış debisi" birim="m³/h" seriler={[{ ad: 'Depo çıkışı', renk: '#00b894', noktalar: p('debi_depo_cikis') }]} /></Bolum>
        <Bolum baslik="Pompa"><ZamanGrafik etiket="Pompa ve RF" enAz={0} enCok={1.1} seriler={[{ ad: 'Pompa çalışıyor', renk: '#6a4ce2', noktalar: p('pompa_calisiyor'), basamak: true }, { ad: 'RF depo dolu', renk: '#ee7fac', noktalar: p('rf_dolu'), basamak: true, kesik: true }]} /></Bolum>
        {s.klor && <Bolum baslik="Serbest klor"><ZamanGrafik etiket="Serbest klor" birim="mg/L" enAz={0} bant={[0.2, 0.5]} seriler={[{ ad: 'Depo çıkışı', renk: '#f2a600', noktalar: p('klor') }]} /></Bolum>}
      </>}
      {sekme === 'vana' && <Bolum baslik="Vanalar"><VanaListesi vanalar={vanalar} komutlar={veri.komutlar.filter(k => k.istasyonId === i.id)} /></Bolum>}
    </AyrintiPanel>
  );
}
