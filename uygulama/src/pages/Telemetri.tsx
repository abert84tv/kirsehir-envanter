import { Activity, Bell, WifiOff, Wifi } from 'lucide-react';
import { Sayfa } from '@/layout/Sayfa';
import { BosDurum, Iskelet, Rozet } from '@/ui/temel';
import { useVeri } from '@/data/sorgular';
import { goreli, sayi } from '@/lib/bicim';

const KANAL: Record<string, [string, string]> = { seviye: ['Seviye', '%'], klor: ['Klor', 'mg/L'], debi: ['Debi', 'L/s'], basinc: ['Basınç', 'bar'], akim: ['Akım', 'A'], gerilim: ['Gerilim', 'V'] };
export default function Telemetri() {
  const cihaz = useVeri('telemetriCihaz');
  const alarm = useVeri('telemetriAlarm');
  const C = cihaz.data || [], A = (alarm.data || []).filter(a => !a.kapandi);
  const cevrimdisi = (s: string | null) => !s || Date.now() - new Date(s).getTime() > 6 * 3600_000;
  return (
    <Sayfa baslik="Telemetri" say={C.length} altBaslik={`${C.filter(c => !cevrimdisi(c.sonGorulme)).length} cihaz çevrimiçi · ${A.length} açık alarm`} dolgulu>
      {A.length > 0 && <section className="kart" style={{ marginBottom: 'var(--s-5)', borderColor: 'color-mix(in srgb, var(--danger) 40%, var(--border))' }}>
        <div className="kart__ust"><span className="tur-isaret" style={{ ['--tc' as string]: 'var(--danger)' }}><Bell /></span><h2 className="kart__baslik">Açık alarmlar</h2></div>
        <div className="kart__govde"><div className="liste-sade">{A.map(a => <div key={a.id} className="liste-sade__oge"><span style={{ flex: 1 }}><b>{a.mesaj || `${a.kanal} ${a.op} ${a.esik}`}</b><small>{a.cihazAd} · {a.tesisKod} · {goreli(a.acildi)} · ölçülen {sayi(a.deger, 2)}</small></span><Rozet ton={a.onem === 'yuksek' ? 'tehlike' : 'uyari'}>{a.onem === 'yuksek' ? 'Yüksek' : 'Orta'}</Rozet></div>)}</div></div>
      </section>}
      {cihaz.isLoading ? <div className="izgara izgara--3">{[1, 2, 3].map(i => <Iskelet key={i} y={150} r={14} />)}</div> : C.length ? (
        <div className="izgara izgara--3">{C.map((c, i) => { const kapali = cevrimdisi(c.sonGorulme); return (
          <section key={c.id} className="kart" style={{ animation: `yukselBelir var(--d-slow) var(--ease) ${i * 40}ms both` }}>
            <div className="kart__ust"><span className="tur-isaret" style={{ ['--tc' as string]: kapali ? 'var(--fg-3)' : 'var(--ok)' }}>{kapali ? <WifiOff /> : <Wifi />}</span><div style={{ flex: 1, minWidth: 0 }}><h2 className="kart__baslik">{c.ad}</h2><small style={{ color: 'var(--fg-3)' }}>{c.tesisKod} · {c.koy || c.ilce}</small></div>{c.acikAlarm > 0 && <Rozet ton="tehlike">Alarm</Rozet>}</div>
            <div className="kart__govde">
              <div className="ozet-kutular">{Object.entries(c.degerler).map(([k, v]) => <div key={k} className="ozet-kutu"><span>{(KANAL[k] || [k])[0]}</span><b className="sayi">{sayi(v, 2)} <small style={{ fontSize: 12, color: 'var(--fg-3)' }}>{(KANAL[k] || ['', ''])[1]}</small></b>{k === 'seviye' && <div className="ilerleme" style={{ marginTop: 4 }}><span style={{ width: `${Math.min(100, v)}%`, background: v < 25 ? 'var(--danger)' : 'var(--t-depo)' }} /></div>}</div>)}</div>
              <p style={{ fontSize: 'var(--fs-xs)', color: kapali ? 'var(--danger-fg)' : 'var(--fg-3)', marginTop: 'var(--s-3)' }}>Son veri: {goreli(c.sonGorulme)}</p>
            </div>
          </section>); })}</div>
      ) : <BosDurum ikon={<Activity />} baslik="Telemetri cihazı yok" aciklama="Depo seviyesi, klor ya da pompa verisi gönderen cihazlar burada görünür. Cihazlar eski ekrandaki Telemetri bölümünden eklenir." />}
    </Sayfa>
  );
}
