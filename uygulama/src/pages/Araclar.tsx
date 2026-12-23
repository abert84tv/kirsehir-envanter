import { Truck, CalendarX } from 'lucide-react';
import { Sayfa } from '@/layout/Sayfa';
import { VeriTablosu } from '@/ui/tablo';
import { BosDurum, ListeIskeleti, Rozet, AramaKutusu } from '@/ui/temel';
import { useVeri } from '@/data/sorgular';
import { gunFarki, norm, sayi, tarih } from '@/lib/bicim';
import { useParam } from '@/ortak/param';
import type { Arac } from '@/lib/tipler';

const muayeneDurum = (a: Arac) => { if (!a.muayene) return null; const kalan = -(gunFarki(a.muayene) ?? 0); return kalan; };
export default function Araclar() {
  const kurum = useVeri('kurum');
  const [q, setQ] = useParam('q');
  const list = (kurum.data?.arac?.list || []).filter(a => !q || norm(`${a.ad} ${a.plaka} ${a.tur}`).includes(norm(q)));
  const rozet = (a: Arac) => { const k = muayeneDurum(a); if (k == null) return <Rozet>Muayene yok</Rozet>; return k < 0 ? <Rozet ton="tehlike">Muayene geçti</Rozet> : k < 30 ? <Rozet ton="uyari">{k} gün kaldı</Rozet> : <Rozet ton="ok">Geçerli</Rozet>; };
  return (
    <Sayfa baslik="Araçlar" say={list.length} altBaslik="Araç ve iş makineleri, muayene tarihleri"
      arac={<AramaKutusu className="arac-cubugu__arama" deger={q} degis={setQ} yer="Plaka veya araç ara" />}>
      <div className="icerik-kart">
        {kurum.isLoading ? <ListeIskeleti /> : <VeriTablosu etiket="Araç listesi" satirlar={list} anahtar={a => a.id} varsayilanSira={{ id: 'mua', yon: 1 }}
          sutunlar={[
            { id: 'ad', ad: 'Araç', deger: a => a.ad, hucre: a => <span style={{ display: 'inline-flex', gap: 10, alignItems: 'center', fontWeight: 550 }}><span className="tur-isaret" style={{ ['--tc' as string]: 'var(--accent)' }}><Truck /></span>{a.ad}</span> },
            { id: 'plaka', ad: 'Plaka', deger: a => a.plaka || '', hucre: a => <span className="mono">{a.plaka || '—'}</span> },
            { id: 'yil', ad: 'Model yılı', deger: a => +(a.yil || 0), hucre: a => a.yil || '—', sag: true, ikincil: true },
            { id: 'sayac', ad: 'Sayaç', deger: a => +(a.sayac || 0), hucre: a => sayi(+(a.sayac || 0)), sag: true, ikincil: true },
            { id: 'mua', ad: 'Muayene', deger: a => muayeneDurum(a) ?? 9999, hucre: a => <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>{tarih(a.muayene)}{rozet(a)}</span> }
          ]}
          kart={a => ({ sol: <span className="tur-isaret" style={{ ['--tc' as string]: 'var(--accent)' }}><Truck /></span>, ust: a.ad, alt: `${a.plaka || 'Plakasız'} · muayene ${tarih(a.muayene)}`, sag: rozet(a) })}
          bos={<BosDurum ikon={<CalendarX />} baslik="Araç kaydı yok" />} />}
      </div>
    </Sayfa>
  );
}
