import { useMemo } from 'react';
import { Users, Phone, Wrench, MapPin } from 'lucide-react';
import { Sayfa } from '@/layout/Sayfa';
import { BosDurum, Iskelet, Rozet } from '@/ui/temel';
import { useVeri } from '@/data/sorgular';
import { acikMi, asama } from '@/ortak/ariza';
import { basHarfler } from '@/lib/bicim';
import { useNavigate } from 'react-router-dom';

export default function Ekipler() {
  const kurum = useVeri('kurum');
  const ariza = useVeri('arizalar');
  const git = useNavigate();
  const ekipler = kurum.data?.ekip || [];
  const personel = kurum.data?.personel || [];
  const acik = useMemo(() => (ariza.data || []).filter(acikMi), [ariza.data]);
  const enCok = Math.max(1, ...ekipler.map(e => acik.filter(f => f.ekip === e.ad).length));
  return (
    <Sayfa baslik="Ekipler" say={ekipler.length} altBaslik={`${personel.length} personel · ${acik.filter(f => f.ekip).length} atanmış açık iş`} dolgulu>
      {kurum.isLoading ? <div className="izgara izgara--3">{[1, 2, 3].map(i => <Iskelet key={i} y={220} r={14} />)}</div> : ekipler.length ? (
        <div className="izgara izgara--3">
          {ekipler.map((e, i) => {
            const isler = acik.filter(f => f.ekip === e.ad);
            const uyeler = personel.filter(p => (e.uyeIdler || []).includes(p.id));
            const sef = personel.find(p => p.id === e.sefId);
            return (
              <section key={e.ad} className="kart" style={{ animation: `yukselBelir var(--d-slow) var(--ease) ${i * 50}ms both` }}>
                <div className="kart__ust"><span className="tur-isaret" style={{ ['--tc' as string]: 'var(--accent)' }}><Users /></span><h2 className="kart__baslik">{e.ad}</h2>{e.vardiya && <Rozet noktasiz>{e.vardiya}</Rozet>}</div>
                <div className="kart__govde" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-3)' }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--fs-xs)', color: 'var(--fg-3)', marginBottom: 6 }}><span>İş yükü</span><span className="sayi">{isler.length} açık iş · {isler.filter(f => asama(f) === 'sahada').length} sahada</span></div>
                    <div className="ilerleme"><span style={{ width: `${(isler.length / enCok) * 100}%`, background: isler.length > 5 ? 'var(--warn)' : 'var(--accent)' }} /></div>
                  </div>
                  {(e.bolgeler || []).length > 0 && <p style={{ fontSize: 'var(--fs-sm)', color: 'var(--fg-2)', display: 'flex', gap: 6, alignItems: 'center' }}><MapPin size={14} /> {(e.bolgeler || []).join(', ')}</p>}
                  <div className="uye-liste">{uyeler.map(p => <span key={p.id} className="uye" title={`${p.ad}${p.meslek ? ' · ' + p.meslek : ''}`}><span className="avatar avatar--kucuk">{basHarfler(p.ad)}</span>{p.ad}{p.id === e.sefId && <Rozet noktasiz ton="vurgu">Şef</Rozet>}{p.durum === 'izinli' && <Rozet ton="uyari">İzinli</Rozet>}</span>)}{!uyeler.length && <span style={{ color: 'var(--fg-4)', fontSize: 'var(--fs-sm)' }}>Üye tanımlanmamış</span>}</div>
                  <div style={{ display: 'flex', gap: 'var(--s-2)', flexWrap: 'wrap' }}>
                    <button className="btn btn--kucuk" onClick={() => git(`/isler?gorunum=liste&ekip=${encodeURIComponent(e.ad)}`)}><Wrench size={14} /> İşlerini gör</button>
                    {(e.tel || sef?.tel) && <a className="btn btn--kucuk" href={`tel:${e.tel || sef?.tel}`}><Phone size={14} /> Ara</a>}
                  </div>
                </div>
              </section>);
          })}
        </div>
      ) : <BosDurum ikon={<Users />} baslik="Ekip tanımlanmamış" aciklama="Ekipler eski ekrandaki Ayarlar › Ekipler bölümünden tanımlanır." />}
    </Sayfa>
  );
}
