// Koordinat al: haritaya dokunulan ya da telefonun bulduğu noktanın bütün sistemlerdeki koordinatı; tek dokunuşla kopyalanır.
import { useState } from 'react';
import { Copy, Crosshair, LocateFixed, Compass, Trash2, Plus } from 'lucide-react';
import { AyrintiPanel } from '@/layout/Sayfa';
import { Dugme, IkonDugme, Serit } from '@/ui/temel';
import { useBildir } from '@/ui/katman';
import { DisaAktarDugmesi } from '@/ui/rapor';
import { donustur } from '@/ortak/koordinat';
import type { Rapor } from '@/lib/rapor';

export function NoktaPaneli({ noktalar, setNoktalar, kapat, kompakt, donusturucu, tesisEkle }: { noktalar: [number, number][]; setNoktalar: (f: (n: [number, number][]) => [number, number][]) => void; kapat: () => void; kompakt?: boolean; donusturucu: (p: { lat: number; lon: number }) => void; tesisEkle?: (p: { lat: number; lon: number }) => void }) {
  const bildir = useBildir();
  const [konumHata, setKonumHata] = useState('');
  const [bul, setBul] = useState(false);
  const son = noktalar[noktalar.length - 1];
  const d = son ? donustur('derece', String(son[0]), String(son[1])) : null;
  const kopyala = (s: string) => { navigator.clipboard?.writeText(s).then(() => bildir({ ton: 'ok', metin: 'Kopyalandı.' }), () => bildir({ ton: 'uyari', metin: 'Kopyalanamadı; değeri basılı tutup seçin.' })); };
  const konum = () => {
    setKonumHata(''); if (!navigator.geolocation) { setKonumHata('Bu cihaz konum vermiyor.'); return; }
    setBul(true);
    navigator.geolocation.getCurrentPosition(p => { setBul(false); setNoktalar(n => [...n, [+p.coords.latitude.toFixed(7), +p.coords.longitude.toFixed(7)]]); if (p.coords.accuracy > 30) setKonumHata(`Konum ±${Math.round(p.coords.accuracy)} m doğrulukla bulundu; açık alanda tekrar deneyin.`); },
      e => { setBul(false); setKonumHata(e.code === 1 ? 'Konum izni verilmedi. Tarayıcı ayarlarından bu siteye konum izni verin.' : 'Konum bulunamadı; açık alanda tekrar deneyin.'); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  };
  const rapor = (): Rapor => ({
    baslik: 'Alınan koordinatlar', altBaslik: 'Kırşehir İl Özel İdaresi', dosya: 'koordinatlar', ozet: [{ ad: 'Nokta', deger: noktalar.length }],
    tablolar: [{ baslik: 'Noktalar', sutunlar: ['No', 'Enlem', 'Boylam', 'ITRF96 3°', 'ED50 3°', 'UTM 6°', 'Google'].map((ad, i) => ({ ad, tur: i === 0 ? 'sayi' as const : 'metin' as const })),
      satirlar: noktalar.map((p, i) => { const r = donustur('derece', String(p[0]), String(p[1])); const s = (id: string) => (typeof r === 'string' ? '' : r.satirlar.find(x => x.id === id)?.deger || ''); return [i + 1, p[0].toFixed(7), p[1].toFixed(7), s('ITRF96'), s('ED50'), s('UTM6'), s('dms')]; }) }]
  });
  const icerik = (<>
    {!son && <Serit ton="bilgi" ikon={<Crosshair size={16} />}>Haritada koordinatını almak istediğiniz yere dokunun ya da bulunduğunuz yeri alın. Her dokunuş yeni nokta ekler.</Serit>}
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      <Dugme ikon={<LocateFixed />} yukleniyor={bul} onClick={konum}>Bulunduğum yer</Dugme>
      {son && tesisEkle && <Dugme tur="ana" ikon={<Plus />} onClick={() => tesisEkle({ lat: son[0], lon: son[1] })}>Bu noktaya tesis ekle</Dugme>}
      {son && <Dugme tur="sade" ikon={<Compass />} onClick={() => donusturucu({ lat: son[0], lon: son[1] })}>Dönüştürücüde aç</Dugme>}
      {noktalar.length > 0 && <Dugme tur="sade" ikon={<Trash2 />} onClick={() => setNoktalar(() => [])}>Temizle</Dugme>}
      {noktalar.length > 0 && <DisaAktarDugmesi etiket="Noktaları dışa aktar" rapor={rapor} />}
    </div>
    {konumHata && <Serit ton="uyari">{konumHata}</Serit>}
    {d && typeof d !== 'string' && <>
      {d.uyari && <Serit ton="uyari">{d.uyari}</Serit>}
      <div className="liste-sade" aria-label={`${noktalar.length}. noktanın koordinatları`}>{d.satirlar.map(s => (
        <div key={s.id} className="liste-sade__oge"><span style={{ flex: 1, minWidth: 0 }}><small>{s.ad}</small><b className="mono" style={{ fontSize: 14 }}>{s.deger}</b></span>
          <IkonDugme etiket={`${s.ad} kopyala`} kucuk onClick={() => kopyala(s.deger)}><Copy /></IkonDugme></div>))}</div>
      <Dugme tam ikon={<Copy />} onClick={() => kopyala(d.satirlar.map(s => `${s.ad}: ${s.deger}`).join('\n'))}>Hepsini kopyala</Dugme>
    </>}
    {noktalar.length > 1 && <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--fg-3)' }}>{noktalar.length} nokta alındı; en son dokunulan gösteriliyor. Hepsini “Noktaları dışa aktar” ile Excel’e alabilirsiniz.</p>}
  </>);
  if (kompakt) return (
    <div className="kesit-alt" role="region" aria-label="Koordinat al">
      <div className="kesit-alt__ust"><Crosshair size={16} aria-hidden /><b>Koordinat al</b><span>{noktalar.length} nokta</span><Dugme boy="kucuk" tur="sade" onClick={kapat}>Bitti</Dugme></div>
      <div className="kesit-alt__govde">{icerik}</div>
    </div>);
  return (
    <AyrintiPanel etiket="Koordinat al" kapat={kapat} ikon={<span className="tur-isaret tur-isaret--buyuk" style={{ ['--tc' as string]: '#0ea5e9' }}><Crosshair /></span>} baslik="Koordinat al" alt="Haritaya dokunun; bütün sistemlerde görürsünüz">
      {icerik}
    </AyrintiPanel>);
}
