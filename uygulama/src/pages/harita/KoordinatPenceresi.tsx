// Koordinat dönüştür: ITRF96 / UTM / ED50 / enlem-boylam arasında, sonucu haritada gösterme
import { useMemo, useState } from 'react';
import { Compass, Copy, MapPin } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Pencere } from '@/ui/katman';
import { Alan, Dugme, Giris, IkonDugme, Secim, Serit } from '@/ui/temel';
import { useBildir } from '@/ui/katman';
import { SISTEMLER, donustur, yapistirAyir, type Sistem } from '@/ortak/koordinat';

export function KoordinatPenceresi({ kapat, baslangic }: { kapat: () => void; baslangic?: { lat: number; lon: number; ad?: string } }) {
  const [sistem, setSistem] = useState<Sistem>(() => (baslangic ? 'derece' : (localStorage.getItem('ks2-koord-sistem') as Sistem) || 'derece'));
  const [dilim, setDilim] = useState<33 | 36>(33);
  const [a, setA] = useState(baslangic ? String(baslangic.lat) : '');
  const [b, setB] = useState(baslangic ? String(baslangic.lon) : '');
  const git = useNavigate();
  const bildir = useBildir();
  const sec = (s: Sistem) => { setSistem(s); localStorage.setItem('ks2-koord-sistem', s); setA(''); setB(''); };
  const tanim = SISTEMLER.find(s => s.id === sistem)!;
  const sonuc = useMemo(() => (a.trim() || b.trim() ? donustur(sistem, a, b, dilim) : null), [sistem, a, b, dilim]);
  const yapistir = (v: string, alan: 'a' | 'b') => { const c = sistem === 'derece' ? yapistirAyir(v) : null; if (c) { setA(c[0]); setB(c[1]); } else (alan === 'a' ? setA : setB)(v); };
  const kopyala = (s: string) => { navigator.clipboard?.writeText(s); bildir({ ton: 'ok', metin: 'Kopyalandı.' }); };
  return (
    <Pencere acik kapat={kapat} baslik="Koordinat dönüştür" ikon={<Compass size={18} />} genis
      alt={<><Dugme onClick={kapat}>Kapat</Dugme>{sonuc && typeof sonuc !== 'string' && <Dugme tur="ana" ikon={<MapPin />} onClick={() => { kapat(); git(`/harita?lat=${sonuc.lat.toFixed(6)}&lon=${sonuc.lon.toFixed(6)}&ad=${encodeURIComponent(baslangic?.ad || 'Dönüştürülen nokta')}`); }}>Haritada göster</Dugme>}</>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-4)' }}>
        <div className="izgara izgara--2">
          <Alan etiket="Elinizdeki koordinat">{id => <Secim id={id} value={sistem} onChange={e => sec(e.target.value as Sistem)}>{SISTEMLER.map(s => <option key={s.id} value={s.id}>{s.ad}</option>)}</Secim>}</Alan>
          {(sistem === 'ITRF96' || sistem === 'ED50') && <Alan etiket="Dilim" ipucu="Kırşehir'in çoğu dilim 11'dedir; doğusu dilim 12.">{id => <Secim id={id} value={dilim} onChange={e => setDilim(Number(e.target.value) as 33 | 36)}><option value={33}>Dilim 11 · orta meridyen 33°</option><option value={36}>Dilim 12 · orta meridyen 36°</option></Secim>}</Alan>}
        </div>
        <div className="izgara izgara--2">
          <Alan etiket={tanim.a} ipucu={sistem === 'derece' ? 'Google’dan kopyaladığınızı yapıştırın; iki değer birden de olur.' : 'Metre, ör. 600123.45'}>{id => <Giris id={id} autoFocus inputMode={sistem === 'derece' ? 'text' : 'decimal'} value={a} onChange={e => yapistir(e.target.value, 'a')} placeholder={sistem === 'derece' ? '39.1462' : '600000'} className="mono" />}</Alan>
          <Alan etiket={tanim.b}>{id => <Giris id={id} inputMode={sistem === 'derece' ? 'text' : 'decimal'} value={b} onChange={e => yapistir(e.target.value, 'b')} placeholder={sistem === 'derece' ? '34.1583' : '4334000'} className="mono" />}</Alan>
        </div>
        {typeof sonuc === 'string' && <Serit ton="uyari">{sonuc}</Serit>}
        {sonuc && typeof sonuc !== 'string' && <>
          {sonuc.uyari && <Serit ton="uyari">{sonuc.uyari}</Serit>}
          <div className="liste-sade">{sonuc.satirlar.filter(s => s.id !== sistem).map(s => (
            <div key={s.id} className="liste-sade__oge"><span style={{ flex: 1, minWidth: 0 }}><small>{s.ad}</small><b className="mono" style={{ fontSize: 14 }}>{s.deger}</b></span>
              <IkonDugme etiket={`${s.ad} kopyala`} kucuk onClick={() => kopyala(s.deger)}><Copy /></IkonDugme></div>))}</div>
          <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--fg-3)' }}>ED50 dönüşümü Netcad’deki DMA Europe-West ortalamasıyla aynıdır (ΔX −87, ΔY −98, ΔZ −121 m); fark milimetre düzeyindedir.</p>
        </>}
      </div>
    </Pencere>
  );
}
