import { ara } from '@/ortak/arama';
import { useMemo, useState } from 'react';
import { Package, PackagePlus, Download, AlertTriangle, ArrowDownLeft, ArrowUpRight, Plus, ClipboardList, Check, Truck, X, FileText } from 'lucide-react';
import { HareketPenceresi, izinliTurler } from './ambar/HareketPenceresi';
import { TutanakPenceresi } from './ambar/TutanakPenceresi';
import { MalzemePenceresi } from './ambar/MalzemePenceresi';
import { MALZEME_BASLANGIC } from '@/ortak/ambar';
import type { Malzeme } from '@/lib/tipler';
import { useOturum } from '@/data/oturum';
import { kaynak } from '@/data/kaynak';
import { useYaz } from '@/data/sorgular';
import { useOnay } from '@/ui/katman';
import { useKayitBildir } from '@/ortak/kaydet';
import type { HareketFormu, Siparis } from '@/ortak/ambar';
import { Sayfa, AyrintiPanel, Bolum } from '@/layout/Sayfa';
import { VeriTablosu, type Sutun } from '@/ui/tablo';
import { AramaKutusu, BosDurum, Cip, Dugme, ListeIskeleti, Rozet, Secim, Bolumlu } from '@/ui/temel';
import { useVeri } from '@/data/sorgular';
import { stokOzeti, MALZEME_KAT, HAREKET_AD, type StokOzet } from '@/ortak/ambar';
import { useParam } from '@/ortak/param';
import { goreli, sayi, tarih } from '@/lib/bicim';
import { csvIndir } from '@/ortak/tesis';
import type { AmbarHareket } from '@/lib/tipler';

export default function Ambar() {
  const kurum = useVeri('kurum');
  const [tutanak, setTutanak] = useState(false);
  const [gorunum, setGorunum] = useParam('gorunum', 'stok');
  const [q, setQ] = useParam('q');
  const [kat, setKat] = useParam('kat');
  const [kritik, setKritik] = useParam('kritik');
  const [amb, setAmb] = useParam('ambar');
  const [sec, setSec] = useParam('sec');
  const stok = useMemo(() => stokOzeti(kurum.data), [kurum.data]);
  const ambarlar = useMemo(() => [...new Set(stok.flatMap(s => Object.keys(s.ambarlar)))], [stok]);
  const liste = stok.filter(s => (!kat || s.kat === kat) && (!kritik || s.kritik) && (!amb || s.ambarlar[amb]) && ara(q, s.ad, MALZEME_KAT[s.kat], s.birim));
  const hareket: AmbarHareket[] = (kurum.data?.ambar?.hareket || []).slice().sort((a, b) => String(b.damga).localeCompare(String(a.damga)));
  const secili = sec ? stok.find(s => s.ad === sec) : null;
  const deger = stok.reduce((a, s) => a + s.toplam * s.fiyat, 0);
  const { yetki, kullanici } = useOturum();
  const [form, setForm] = useState<Partial<HareketFormu> | null>(null);
  const [malz, setMalz] = useState<{ m?: Malzeme } | null>(null);
  const katalog: Malzeme[] = kurum.data?.malzeme?.length ? kurum.data.malzeme : MALZEME_BASLANGIC;
  const istekler: Siparis[] = (kurum.data?.siparis || []).filter(x => x.tur === 'zimmet');
  const hareketYetkisi = izinliTurler(yetki).length > 0;
  const kb = useKayitBildir();
  const onay = useOnay();
  const istekYaz = useYaz((a: { f: (l: Siparis[]) => Siparis[]; ne: string; x: Siparis }) => kaynak().kurumDegistir<Siparis>('siparis', a.f, { ne: a.ne, detay: `${a.x.malzeme} × ${a.x.adet} → ${a.x.ekip}`, kapsam: a.x.ekip || '' }), ['kurum']);
  const istekIslem = async (x: Siparis, tur: 'onay' | 'sil') => {
    if (tur === 'sil' && !(await onay({ baslik: 'İstek silinsin mi?', metin: `${x.malzeme} × ${x.adet} → ${x.ekip} isteği kaldırılır. Stok değişmez.`, evet: 'İsteği sil', tehlike: true }))) return;
    const simdi = new Date().toISOString();
    try {
      await istekYaz.mutateAsync({ x, ne: tur === 'onay' ? 'Malzeme isteği onaylandı' : 'Malzeme isteği silindi', f: l => tur === 'onay' ? l.map(y => (y.id === x.id ? { ...y, durum: 'onayli', onaylayan: kullanici?.ad || '', onayDamga: simdi } : y)) : l.filter(y => y.id !== x.id) });
      kb.basari(tur === 'onay' ? `${x.malzeme} isteği onaylandı. Operatör ekibe teslim edebilir.` : 'İstek silindi.');
    } catch (e) { kb.hata(e); }
  };
  const sutunlar: Sutun<StokOzet>[] = [
    { id: 'ad', ad: 'Malzeme', deger: s => s.ad, hucre: s => <span style={{ fontWeight: 550 }}>{s.ad}</span> },
    { id: 'kat', ad: 'Kategori', deger: s => s.kat, hucre: s => MALZEME_KAT[s.kat] || s.kat, ikincil: true },
    { id: 'top', ad: 'Ambarda', deger: s => s.toplam, hucre: s => <span className="sayi" style={{ fontWeight: 600, color: s.kritik ? 'var(--danger-fg)' : undefined }}>{sayi(s.toplam)} {s.birim}</span>, sag: true },
    { id: 'zim', ad: 'Ekiplerde', deger: s => s.zimmette, hucre: s => s.zimmette ? `${sayi(s.zimmette)} ${s.birim}` : '—', sag: true, ikincil: true },
    { id: 'esik', ad: 'Kritik eşik', deger: s => s.esik, hucre: s => `${s.esik} ${s.birim}`, sag: true, ikincil: true },
    { id: 'durum', ad: 'Durum', deger: s => (s.kritik ? 0 : 1), hucre: s => s.kritik ? <Rozet ton="tehlike">Kritik</Rozet> : <Rozet ton="ok">Yeterli</Rozet> }
  ];
  return (
    <Sayfa baslik="Ambar" say={gorunum === 'stok' ? liste.length : gorunum === 'istek' ? istekler.length : hareket.length}
      eylem={<>
        <Dugme ikon={<FileText />} onClick={() => setTutanak(true)}>Tutanak</Dugme>
        {yetki('stokKatalog') && <Dugme ikon={<PackagePlus />} onClick={() => setMalz({})}>Yeni malzeme</Dugme>}
        {hareketYetkisi && <Dugme tur="ana" ikon={<Plus />} onClick={() => setForm({})}>Hareket gir</Dugme>}
      </>} altBaslik={`Stok değeri yaklaşık ${sayi(deger)} ₺ · ${stok.filter(s => s.kritik).length} malzeme kritik seviyede`}
      arac={<>
        <Bolumlu etiket="Görünüm" deger={gorunum} degis={setGorunum} secenek={[{ id: 'stok', ad: 'Stok', ikon: <Package /> }, { id: 'istek', ad: `İstekler${istekler.length ? ` (${istekler.length})` : ''}`, ikon: <ClipboardList /> }, { id: 'hareket', ad: 'Hareketler', ikon: <ArrowDownLeft /> }]} />
        {gorunum === 'stok' && <>
          <AramaKutusu className="arac-cubugu__arama" deger={q} degis={setQ} yer="Malzeme ara" />
          <div className="arac-cubugu__cipler">
            <Cip basili={!!kritik} degis={() => setKritik(kritik ? '' : '1')} ikon={<AlertTriangle />} say={stok.filter(s => s.kritik).length}>Kritik</Cip>
            {Object.entries(MALZEME_KAT).filter(([k]) => stok.some(s => s.kat === k)).map(([k, ad]) => <Cip key={k} basili={kat === k} degis={() => setKat(kat === k ? '' : k)}>{ad}</Cip>)}
          </div>
        </>}
      </>}
      suzgecSay={amb ? 1 : 0}
      suzgecler={gorunum === 'stok' ? <>
        <Secim value={amb} onChange={e => setAmb(e.target.value)} aria-label="Ambar" style={{ width: 'auto', height: 32 }}><option value="">Bütün ambarlar</option>{ambarlar.map(a => <option key={a}>{a}</option>)}</Secim>
        <Dugme boy="kucuk" ikon={<Download />} onClick={() => csvIndir('stok.csv', ['Malzeme', 'Kategori', 'Ambarda', 'Birim', 'Ekiplerde', 'Kritik eşik'], liste.map(s => [s.ad, MALZEME_KAT[s.kat], s.toplam, s.birim, s.zimmette, s.esik]))}>CSV</Dugme>
      </> : undefined}
      ayrinti={secili ? (
        <AyrintiPanel etiket={`${secili.ad} stok ayrıntısı`} kapat={() => setSec('')} ikon={<span className="tur-isaret tur-isaret--buyuk" style={{ ['--tc' as string]: secili.kritik ? 'var(--danger)' : 'var(--accent)' }}><Package /></span>}
          baslik={secili.ad} alt={MALZEME_KAT[secili.kat]} rozetler={secili.kritik ? <Rozet ton="tehlike">Kritik seviyede</Rozet> : <Rozet ton="ok">Yeterli</Rozet>}>
          <div className="ozet-kutular">
            <div className="ozet-kutu"><span>Ambarda</span><b className="sayi">{sayi(secili.toplam)} {secili.birim}</b></div>
            <div className="ozet-kutu"><span>Ekiplerde</span><b className="sayi">{sayi(secili.zimmette)} {secili.birim}</b></div>
            <div className="ozet-kutu"><span>Kritik eşik</span><b className="sayi">{secili.esik} {secili.birim}</b></div>
            <div className="ozet-kutu"><span>Birim fiyat</span><b className="sayi">{sayi(secili.fiyat)} ₺</b></div>
          </div>
          {hareketYetkisi && <Dugme tam ikon={<Plus />} onClick={() => setForm({ malzeme: secili.ad })}>Bu malzeme için hareket gir</Dugme>}
          {yetki('stokKatalog') && <Dugme tam tur="sade" onClick={() => setMalz({ m: katalog.find(m => m.ad === secili.ad) || { ad: secili.ad, birim: secili.birim, kat: secili.kat, esik: secili.esik, fiyat: secili.fiyat } })}>Fiyat, eşik ve birimi düzenle</Dugme>}
          <Bolum baslik="Ambarlara göre"><dl className="ozellik-liste">{Object.entries(secili.ambarlar).map(([a, n]) => <div key={a} style={{ display: 'contents' }}><dt>{a}</dt><dd className="sayi">{n} {secili.birim}</dd></div>)}{!Object.keys(secili.ambarlar).length && <><dt>Ambar</dt><dd className="bos">Stok yok</dd></>}</dl></Bolum>
          <Bolum baslik="Son hareketler">{hareket.filter(h => h.malzeme === secili.ad).length ? <ol className="zaman-cizgisi">{hareket.filter(h => h.malzeme === secili.ad).slice(0, 12).map(h => <li key={h.id}><b>{HAREKET_AD[h.tur] || h.tur} · {h.adet} {secili.birim}</b><span>{goreli(h.damga)}</span><p>{[h.ekip, h.kim].filter(Boolean).join(' · ')}</p></li>)}</ol> : <p style={{ color: 'var(--fg-3)', fontSize: 'var(--fs-sm)' }}>Hareket yok.</p>}</Bolum>
        </AyrintiPanel>) : null}>
      <div className="icerik-kart">
        {kurum.isLoading ? <ListeIskeleti /> : gorunum === 'istek' ? (
          istekler.length ? <div className="liste-sade" style={{ border: 0 }}>{istekler.map(x => (
            <div key={x.id} className="liste-sade__oge" style={{ flexWrap: 'wrap' }}>
              <span style={{ flex: 1, minWidth: 220 }}><b>{x.malzeme} × {x.adet} {x.birim} → {x.ekip}</b><small>{x.ambar} · {x.ekleyen} açtı, {goreli(x.damga)}{x.not ? ` · ${x.not}` : ''}{x.geriNot ? ` · geri gönderildi: ${x.geriNot}` : ''}</small></span>
              {x.durum === 'istek' ? <Rozet ton="uyari">Müdür onayı bekliyor</Rozet> : <Rozet ton="ok">Onaylı · teslim bekliyor</Rozet>}
              {x.durum === 'istek' && yetki('stokSiparisOnay') && <Dugme boy="kucuk" tur="ana" ikon={<Check />} onClick={() => istekIslem(x, 'onay')}>Onayla</Dugme>}
              {x.durum === 'onayli' && yetki('stokZimmet') && <Dugme boy="kucuk" tur="ana" ikon={<Truck />} onClick={() => setForm({ tur: 'zimmet', malzeme: x.malzeme, ambar: x.ambar, ekip: x.ekip, adet: String(x.adet), not: x.not || '', istekId: x.id })}>Ekibe teslim et</Dugme>}
              {(yetki('stokSiparisOnay') || x.ekleyen === kullanici?.ad) && <Dugme boy="kucuk" tur="sade" ikon={<X />} onClick={() => istekIslem(x, 'sil')}>Sil</Dugme>}
            </div>))}</div>
            : <BosDurum ikon={<ClipboardList />} baslik="Bekleyen istek yok" aciklama="Ekibe malzeme vermek için “Hareket gir › Ekibe malzeme ver” ile istek açılır; müdür onaylar, operatör teslim eder." />
        ) : gorunum === 'stok' ? (
          <VeriTablosu etiket="Stok listesi" satirlar={liste} sutunlar={sutunlar} anahtar={s => s.ad} secili={sec} sec={s => setSec(s.ad)} varsayilanSira={{ id: 'durum', yon: 1 }}
            kart={s => ({ sol: <span className="tur-isaret" style={{ ['--tc' as string]: s.kritik ? 'var(--danger)' : 'var(--accent)' }}><Package /></span>, ust: s.ad, alt: `${sayi(s.toplam)} ${s.birim} ambarda${s.zimmette ? ` · ${s.zimmette} ekiplerde` : ''}`, sag: s.kritik ? <Rozet ton="tehlike">Kritik</Rozet> : undefined })}
            bos={<BosDurum ikon={<Package />} baslik="Malzeme bulunamadı" />} />
        ) : (
          <VeriTablosu etiket="Ambar hareketleri" satirlar={hareket} anahtar={h => h.id} varsayilanSira={{ id: 'z', yon: -1 }}
            sutunlar={[
              { id: 'z', ad: 'Tarih', deger: h => h.damga || '', hucre: h => tarih(h.damga, true), ikincil: true },
              { id: 'tur', ad: 'Hareket', deger: h => h.tur, hucre: h => <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>{['giris', 'iade'].includes(h.tur) ? <ArrowDownLeft size={15} color="var(--ok)" /> : <ArrowUpRight size={15} color="var(--warn)" />}{HAREKET_AD[h.tur] || h.tur}</span> },
              { id: 'm', ad: 'Malzeme', deger: h => h.malzeme, hucre: h => h.malzeme },
              { id: 'a', ad: 'Miktar', deger: h => h.adet, hucre: h => <span className="sayi">{h.adet}</span>, sag: true },
              { id: 'e', ad: 'Ekip / ambar', deger: h => h.ekip || h.ambar || '', hucre: h => h.ekip || h.ambar || '—', ikincil: true },
              { id: 'k', ad: 'Kim', deger: h => h.kim || '', hucre: h => h.kim || '—', ikincil: true }
            ]}
            kart={h => ({ sol: <span className="tur-isaret" style={{ ['--tc' as string]: ['giris', 'iade'].includes(h.tur) ? 'var(--ok)' : 'var(--warn)' }}>{['giris', 'iade'].includes(h.tur) ? <ArrowDownLeft /> : <ArrowUpRight />}</span>, ust: `${h.malzeme} · ${h.adet}`, alt: `${HAREKET_AD[h.tur] || h.tur} · ${h.ekip || h.ambar || ''} · ${goreli(h.damga)}` })}
            bos={<BosDurum ikon={<ArrowDownLeft />} baslik="Hareket yok" />} />
        )}
      </div>
      {malz && <MalzemePenceresi kapat={() => setMalz(null)} mevcut={malz.m} liste={katalog} />}
      {form && <HareketPenceresi kapat={() => setForm(null)} baslangic={form} />}
      <TutanakPenceresi acik={tutanak} kapat={() => setTutanak(false)} />
    </Sayfa>
  );
}
