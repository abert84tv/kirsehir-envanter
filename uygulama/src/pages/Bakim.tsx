import { ara } from '@/ortak/arama';
import { useMemo } from 'react';
import { CalendarClock, CalendarCheck, CalendarX } from 'lucide-react';
import { Sayfa } from '@/layout/Sayfa';
import { VeriTablosu } from '@/ui/tablo';
import { AramaKutusu, BosDurum, Cip, ListeIskeleti, Rozet, TurIsaret, SayanSayi } from '@/ui/temel';
import { useVeri } from '@/data/sorgular';
import { TUR } from '@/lib/sabitler';
import { bakimDurum, type BakimDurum as Durum } from '@/ortak/bakim';
import { tarih } from '@/lib/bicim';
import { sonBakim } from '@/ortak/tesis';
import { listeRaporu } from '@/lib/rapor';
import { DisaAktarDugmesi } from '@/ui/rapor';
import { useParam } from '@/ortak/param';
import { TesisAyrinti } from './envanter/TesisAyrinti';

const AD: Record<Durum, [string, 'tehlike' | 'uyari' | 'ok' | 'notr']> = { gecikmis: ['Gecikmiş', 'tehlike'], yaklasan: ['30 gün içinde', 'uyari'], guncel: ['Güncel', 'ok'], kayityok: ['Kaydı yok', 'notr'] };

export default function Bakim() {
  const tesis = useVeri('tesisler');
  const [suz, setSuz] = useParam('suz', 'gecikmis');
  const [q, setQ] = useParam('q');
  const [sec, setSec] = useParam('sec');
  const satirlar = useMemo(() => (tesis.data || []).filter(t => t.durum !== 'pasif').map(t => ({ t, ...bakimDurum(t) })), [tesis.data]);
  const say = (d: Durum) => satirlar.filter(s => s.durum === d).length;
  const liste = satirlar.filter(s => (suz === 'hepsi' || s.durum === suz) && ara(q, s.t.kod, s.t.koy, s.t.ilce, s.t.tur));
  const secili = sec ? (tesis.data || []).find(t => t.id === sec) : null;
  return (
    <Sayfa baslik="Bakım" say={liste.length} altBaslik="Periyot: kuyu ve GES 6 ayda bir, depo, cazibeli kaynak, AG, baca ve vana yılda bir"
      arac={<>
        <AramaKutusu className="arac-cubugu__arama" deger={q} degis={setQ} yer="Kod veya köy ara" />
        <div className="arac-cubugu__cipler">
          {(['gecikmis', 'yaklasan', 'guncel', 'kayityok'] as Durum[]).map(d => <Cip key={d} basili={suz === d} degis={() => setSuz(d)} say={say(d)}>{AD[d][0]}</Cip>)}
          <Cip basili={suz === 'hepsi'} degis={() => setSuz('hepsi')} say={satirlar.length}>Hepsi</Cip>
        </div>
      </>}
      eylem={<DisaAktarDugmesi devreDisi={!liste.length} rapor={() => listeRaporu(`Bakım listesi · ${suz === 'hepsi' ? 'Hepsi' : AD[suz as Durum][0]}`, [{ ad: 'Kod' }, { ad: 'Tür' }, { ad: 'Köy' }, { ad: 'İlçe' }, { ad: 'Son bakım', tur: 'tarih' }, { ad: 'Sıradaki', tur: 'tarih' }, { ad: 'Kalan gün', tur: 'sayi' }, { ad: 'Durum' }],
        liste.map(s => [s.t.kod, TUR[s.t.tur].ad, s.t.koy, s.t.ilce, tarih(sonBakim(s.t)), tarih(s.sonraki), s.kalan, AD[s.durum][0]]), { filtre: [q && `Arama: ${q}`] })} />}
      ayrinti={secili ? <TesisAyrinti key={secili.id} tesis={secili} kapat={() => setSec('')} /> : null}>
      <div className="izgara izgara--4" style={{ padding: '0 var(--s-6) var(--s-4)' }} data-bakim-ozet>
        {([['gecikmis', <CalendarX key="x" />, 'var(--danger)'], ['yaklasan', <CalendarClock key="c" />, 'var(--warn)'], ['guncel', <CalendarCheck key="k" />, 'var(--ok)'], ['kayityok', <CalendarClock key="y" />, 'var(--fg-3)']] as [Durum, React.ReactNode, string][]).map(([d, ikon, renk]) => (
          <button key={d} className="kart kart--tik gosterge" style={{ textAlign: 'left', borderColor: suz === d ? renk : undefined }} onClick={() => setSuz(d)}>
            <span className="gosterge__ust"><span style={{ color: renk, display: 'grid' }}>{ikon}</span>{AD[d][0]}</span><span className="gosterge__deger" style={{ fontSize: 'var(--fs-2xl)' }}><SayanSayi deger={say(d)} /></span>
          </button>))}
      </div>
      <div className="icerik-kart">
        {tesis.isLoading ? <ListeIskeleti /> : <VeriTablosu etiket="Bakım listesi" satirlar={liste} anahtar={s => s.t.id} secili={sec} sec={s => setSec(s.t.id)} varsayilanSira={{ id: 'kalan', yon: 1 }}
          sutunlar={[
            { id: 'kod', ad: 'Tesis', deger: s => s.t.kod, hucre: s => <span style={{ display: 'inline-flex', gap: 10, alignItems: 'center', fontWeight: 600 }}><TurIsaret tur={s.t.tur} />{s.t.kod}</span> },
            { id: 'yer', ad: 'Yer', deger: s => s.t.koy, hucre: s => `${s.t.koy || '—'} · ${s.t.ilce}`, ikincil: true },
            { id: 'son', ad: 'Son bakım', deger: s => sonBakim(s.t) || '', hucre: s => tarih(sonBakim(s.t)) },
            { id: 'kalan', ad: 'Sıradaki', deger: s => s.kalan ?? 99999, hucre: s => s.sonraki ? <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>{tarih(s.sonraki)}<span style={{ color: 'var(--fg-3)', fontSize: 12 }}>{s.kalan! < 0 ? `${-s.kalan!} gün geçti` : `${s.kalan} gün`}</span></span> : '—' },
            { id: 'durum', ad: 'Durum', deger: s => s.durum, hucre: s => <Rozet ton={AD[s.durum][1]}>{AD[s.durum][0]}</Rozet> }
          ]}
          kart={s => ({ sol: <TurIsaret tur={s.t.tur} />, ust: s.t.kod, alt: `${s.t.koy || s.t.ilce} · son bakım ${tarih(sonBakim(s.t))}`, sag: <Rozet ton={AD[s.durum][1]}>{AD[s.durum][0]}</Rozet> })}
          bos={<BosDurum ikon={<CalendarCheck />} baslik={suz === 'gecikmis' ? 'Gecikmiş bakım yok' : 'Bu listede tesis yok'} aciklama="Bakım tarihi tesis kartındaki “Son bakım” alanından okunur." />} />}
      </div>
    </Sayfa>
  );
}
