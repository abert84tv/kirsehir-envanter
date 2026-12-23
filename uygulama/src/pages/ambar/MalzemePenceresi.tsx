// Malzeme tanımlama ve düzenleme (yetki: stokKatalog)
import { useState } from 'react';
import { Package } from 'lucide-react';
import { Pencere } from '@/ui/katman';
import { Alan, Anahtar, Dugme, Giris, Secim, Serit } from '@/ui/temel';
import { useYaz } from '@/data/sorgular';
import { kaynak } from '@/data/kaynak';
import { useKayitBildir } from '@/ortak/kaydet';
import { MALZEME_KAT } from '@/ortak/ambar';
import { BIRIMLER, bosMalzeme, katalogUygula, malzemeFormu, malzemeKontrol, type MalzemeFormu } from '@/ortak/katalog';
import type { Malzeme } from '@/lib/tipler';

export function MalzemePenceresi({ kapat, mevcut, liste }: { kapat: () => void; mevcut?: Malzeme; liste: Malzeme[] }) {
  const yeni = !mevcut;
  const [g, setG] = useState<MalzemeFormu>(mevcut ? malzemeFormu(mevcut) : bosMalzeme());
  const [hata, setHata] = useState('');
  const d = (y: Partial<MalzemeFormu>) => { setG(x => ({ ...x, ...y })); setHata(''); };
  const kb = useKayitBildir();
  const yaz = useYaz((x: MalzemeFormu) => kaynak().kurumDegistir<Malzeme>('malzeme', l => katalogUygula(l, x, yeni), { ne: yeni ? 'Malzeme tanımlandı' : 'Malzeme güncellendi', detay: `${x.ad}${x.pasif ? ' · listeden kaldırıldı' : ''}`, kapsam: 'Malzeme kataloğu' }), ['kurum']);
  const kaydet = async () => {
    const h = malzemeKontrol(g, liste, yeni); if (h) return setHata(h);
    try { await yaz.mutateAsync(g); kb.basari(yeni ? `${g.ad.trim()} kataloğa eklendi.` : `${g.ad} güncellendi.`); kapat(); } catch (e) { kb.hata(e); }
  };
  return (
    <Pencere acik kapat={kapat} baslik={yeni ? 'Yeni malzeme' : 'Malzemeyi düzenle'} ikon={<Package size={18} />}
      alt={<><Dugme onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" yukleniyor={yaz.isPending} onClick={kaydet}>Kaydet</Dugme></>}>
      <form onSubmit={e => { e.preventDefault(); kaydet(); }} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-4)' }}>
        <Alan etiket="Malzeme adı" ipucu={yeni ? 'Stok bu adla tutulur; sonradan değiştirilemez.' : 'Stok bu adla tutulduğu için ad değiştirilemez.'}>{id => <Giris id={id} autoFocus={yeni} disabled={!yeni} value={g.ad} onChange={e => d({ ad: e.target.value })} placeholder="ör. PE boru Ø110 (6 m)" />}</Alan>
        <div className="izgara izgara--2">
          <Alan etiket="Kategori">{id => <Secim id={id} value={g.kat} onChange={e => d({ kat: e.target.value })}>{Object.entries(MALZEME_KAT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Secim>}</Alan>
          <Alan etiket="Birim">{id => <Secim id={id} value={g.birim} onChange={e => d({ birim: e.target.value })}>{BIRIMLER.map(b => <option key={b}>{b}</option>)}</Secim>}</Alan>
          <Alan etiket="Birim fiyat" birim="₺" ipucu="Stok değeri ve maliyet bununla hesaplanır.">{id => <Giris id={id} inputMode="decimal" value={g.fiyat} onChange={e => d({ fiyat: e.target.value })} />}</Alan>
          <Alan etiket="Kritik eşik" birim={g.birim} ipucu="Ambardaki miktar buna inince uyarı verir.">{id => <Giris id={id} inputMode="decimal" value={g.esik} onChange={e => d({ esik: e.target.value })} />}</Alan>
        </div>
        {!yeni && <Anahtar acik={g.pasif} degis={v => d({ pasif: v })} etiket="Listeden kaldır" aciklama="Artık alınmayan malzeme listede görünmez. Geçmiş hareketler silinmez." />}
        {hata && <Serit ton="tehlike">{hata}</Serit>}
        <button type="submit" hidden />
      </form>
    </Pencere>
  );
}
