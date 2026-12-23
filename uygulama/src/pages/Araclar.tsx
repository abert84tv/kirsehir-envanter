// Araçlar: liste + ayrıntı paneli. Görev ver / teslim al / durum değiştir, araç ekle-düzenle-sil.
import { ara } from '@/ortak/arama';
import { useState } from 'react';
import { Truck, CalendarX, Plus, Pencil, Trash2, LogOut, LogIn, Settings2 } from 'lucide-react';
import { Sayfa, AyrintiPanel, Bolum } from '@/layout/Sayfa';
import { VeriTablosu } from '@/ui/tablo';
import { Alan, AramaKutusu, BosDurum, Dugme, Giris, ListeIskeleti, Metin, Rozet, Secim, Serit } from '@/ui/temel';
import { Pencere, useOnay } from '@/ui/katman';
import { useVeri, useYaz } from '@/data/sorgular';
import { useOturum } from '@/data/oturum';
import { kaynak } from '@/data/kaynak';
import { useKayitBildir } from '@/ortak/kaydet';
import { gunFarki, goreli, sayi, tarih } from '@/lib/bicim';
import { useParam } from '@/ortak/param';
import { ARAC_DURUM, ARAC_TUR, aracKaydet, aracSil, aractanForm, bosArac, gorevIsle, type AracFormu, type AracVeri, type GorevFormu } from '@/ortak/arac';
import type { Arac } from '@/lib/tipler';

const muayeneKalan = (a: Arac) => (a.muayene ? -(gunFarki(a.muayene) ?? 0) : null);
const durumTon = (d?: string) => (d === 'gorevde' ? 'vurgu' : d === 'musait' || !d ? 'ok' : d === 'arizali' ? 'tehlike' : 'uyari') as 'vurgu' | 'ok' | 'tehlike' | 'uyari';
interface Yaz { f: (v: AracVeri) => AracVeri | string; ne: string; detay: string; kapsam: string }

export default function Araclar() {
  const kurum = useVeri('kurum');
  const ariza = useVeri('arizalar');
  const { yetki, kullanici } = useOturum();
  const [q, setQ] = useParam('q');
  const [sec, setSec] = useParam('sec');
  const [form, setForm] = useState<AracFormu | null>(null);
  const [gorev, setGorev] = useState<GorevFormu | null>(null);
  const kb = useKayitBildir();
  const onay = useOnay();
  const tanimlar = yetki('ekipYonet'), gorevVerir = yetki('assign') || tanimlar;
  const veri: AracVeri = (kurum.data?.arac as AracVeri) || { list: [], hareket: [] };
  const list = veri.list.filter(a => ara(q, a.ad, a.plaka, ARAC_TUR[a.tur || '']?.ad, a.ekip, a.surucu, a.marka, a.model));
  const secili = veri.list.find(a => a.id === sec) || null;
  const yaz = useYaz((y: Yaz) => kaynak().kurumDegistir<never>('arac', y.f as never, { ne: y.ne, detay: y.detay, kapsam: y.kapsam }), ['kurum']);
  const calistir = async (y: Yaz, mesaj: string, sonra?: () => void) => { try { await yaz.mutateAsync(y); kb.basari(mesaj); sonra?.(); } catch (e) { kb.hata(e); } };
  const rozetMua = (a: Arac) => { const k = muayeneKalan(a); if (k == null) return <Rozet>Muayene girilmemiş</Rozet>; return k < 0 ? <Rozet ton="tehlike">Muayene geçti</Rozet> : k < 30 ? <Rozet ton="uyari">Muayeneye {k} gün</Rozet> : <Rozet ton="ok">Muayene geçerli</Rozet>; };
  const hareket = (veri.hareket as { id: string; aracId: string; ne: string; detay: string; kim: string; damga: string }[]).filter(h => h.aracId === sec).slice(0, 12);
  const acikIsler = (ariza.data || []).filter(f => !['cozuldu', 'iptal'].includes(f.durum)).slice(0, 60);

  return (
    <Sayfa baslik="Araçlar" say={list.length} altBaslik={`${veri.list.filter(a => a.durum === 'gorevde').length} görevde · ${veri.list.filter(a => (muayeneKalan(a) ?? 99) < 30).length} aracın muayenesi yaklaştı ya da geçti`}
      eylem={tanimlar ? <Dugme tur="ana" ikon={<Plus />} onClick={() => setForm(bosArac())}>Araç ekle</Dugme> : undefined}
      arac={<AramaKutusu className="arac-cubugu__arama" deger={q} degis={setQ} yer="Plaka, araç ya da ekip ara" />}
      ayrinti={secili ? (
        <AyrintiPanel etiket={`${secili.ad} ayrıntısı`} kapat={() => setSec('')} ikon={<span className="tur-isaret tur-isaret--buyuk" style={{ ['--tc' as string]: 'var(--accent)' }}><Truck /></span>}
          baslik={secili.ad} alt={`${secili.plaka || 'Plakasız'} · ${ARAC_TUR[secili.tur || '']?.ad || ''}`} rozetler={<><Rozet ton={durumTon(secili.durum)}>{ARAC_DURUM[secili.durum || 'musait']}</Rozet>{rozetMua(secili)}</>}
          eylemler={<>
            {gorevVerir && secili.durum !== 'gorevde' && <Dugme boy="kucuk" tur="ana" ikon={<LogOut />} onClick={() => setGorev({ id: secili.id, mod: 'ver', sayac: String(secili.sayac || ''), ekip: '', surucu: '', is: '', durum: '', not: '' })}>Görev ver</Dugme>}
            {gorevVerir && secili.durum === 'gorevde' && <Dugme boy="kucuk" tur="ana" ikon={<LogIn />} onClick={() => setGorev({ id: secili.id, mod: 'al', sayac: String(secili.sayac || ''), ekip: '', surucu: '', is: '', durum: '', not: '' })}>Teslim al</Dugme>}
            {gorevVerir && <Dugme boy="kucuk" ikon={<Settings2 />} onClick={() => setGorev({ id: secili.id, mod: 'durum', sayac: '', ekip: '', surucu: '', is: '', durum: secili.durum === 'gorevde' ? 'musait' : secili.durum || 'musait', not: '' })}>Durum</Dugme>}
            {tanimlar && <Dugme boy="kucuk" tur="sade" ikon={<Pencil />} onClick={() => setForm(aractanForm(secili))}>Düzenle</Dugme>}
          </>}>
          <dl className="ozellik-liste">
            <dt>Sayaç</dt><dd className="sayi">{sayi(+(secili.sayac || 0))} {ARAC_TUR[secili.tur || '']?.birim}</dd>
            <dt>Model yılı</dt><dd>{secili.yil || '—'}</dd>
            <dt>Muayene</dt><dd>{tarih(secili.muayene)}</dd>
            <dt>Sigorta</dt><dd>{tarih(secili.sigorta)}</dd>
            {secili.durum === 'gorevde' && <><dt>Görevde</dt><dd>{[secili.ekip, secili.surucu, secili.is].filter(Boolean).join(' · ')}</dd></>}
          </dl>
          <Bolum baslik="Son görevler">{hareket.length ? <ol className="zaman-cizgisi">{hareket.map(h => <li key={h.id}><b>{h.ne}</b><span>{goreli(h.damga)} · {h.kim}</span><p>{h.detay}</p></li>)}</ol> : <p style={{ color: 'var(--fg-3)', fontSize: 'var(--fs-sm)' }}>Kayıt yok.</p>}</Bolum>
          {tanimlar && <Dugme tur="tehlike-cizgi" ikon={<Trash2 />} onClick={async () => {
            const s = aracSil(veri, secili.id); if (typeof s === 'string') return kb.hata(new Error(s));
            if (await onay({ baslik: `${secili.ad} listeden kaldırılsın mı?`, metin: 'Görev dökümü kalır.', evet: 'Kaldır', tehlike: true }))
              calistir({ f: v => aracSil(v, secili.id), ne: 'Araç listeden kaldırıldı', detay: secili.plaka || '', kapsam: secili.ad }, `${secili.ad} listeden kaldırıldı.`, () => setSec(''));
          }}>Listeden kaldır</Dugme>}
        </AyrintiPanel>) : null}>
      <div className="icerik-kart">
        {kurum.isLoading ? <ListeIskeleti /> : <VeriTablosu etiket="Araç listesi" satirlar={list} anahtar={a => a.id} secili={sec} sec={a => setSec(a.id)} varsayilanSira={{ id: 'ad', yon: 1 }}
          sutunlar={[
            { id: 'ad', ad: 'Araç', deger: a => a.ad, hucre: a => <span style={{ display: 'inline-flex', gap: 10, alignItems: 'center', fontWeight: 550 }}><span className="tur-isaret" style={{ ['--tc' as string]: 'var(--accent)' }}><Truck /></span>{a.ad}</span> },
            { id: 'plaka', ad: 'Plaka', deger: a => a.plaka || '', hucre: a => <span className="mono">{a.plaka || '—'}</span> },
            { id: 'durum', ad: 'Durum', deger: a => a.durum || 'musait', hucre: a => <Rozet ton={durumTon(a.durum)}>{ARAC_DURUM[a.durum || 'musait']}{a.durum === 'gorevde' && a.ekip ? ` · ${a.ekip}` : ''}</Rozet> },
            { id: 'sayac', ad: 'Sayaç', deger: a => +(a.sayac || 0), hucre: a => `${sayi(+(a.sayac || 0))} ${ARAC_TUR[a.tur || '']?.birim || ''}`, sag: true, ikincil: true },
            { id: 'mua', ad: 'Muayene', deger: a => muayeneKalan(a) ?? 9999, hucre: a => <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>{tarih(a.muayene)}{rozetMua(a)}</span> }
          ]}
          kart={a => ({ sol: <span className="tur-isaret" style={{ ['--tc' as string]: 'var(--accent)' }}><Truck /></span>, ust: a.ad, alt: `${a.plaka || 'Plakasız'} · ${ARAC_DURUM[a.durum || 'musait']}${a.ekip ? ' · ' + a.ekip : ''}`, sag: rozetMua(a) })}
          bos={<BosDurum ikon={<CalendarX />} baslik="Araç kaydı yok" eylem={tanimlar ? <Dugme tur="ana" ikon={<Plus />} onClick={() => setForm(bosArac())}>İlk aracı ekle</Dugme> : undefined} />} />}
      </div>
      {form && <AracPenceresi form={form} kapat={() => setForm(null)} bekliyor={yaz.isPending} kaydet={g => {
        const s = aracKaydet(veri, g); if (typeof s === 'string') return s;
        const g2 = { ...g, id: g.id || s.list[0].id };
        calistir({ f: v => aracKaydet(v, g2), ne: g.id ? 'Araç bilgisi güncellendi' : 'Araç eklendi', detay: g.plaka, kapsam: g.ad.trim() }, `${g.ad.trim()} ${g.id ? 'güncellendi' : 'listeye eklendi'}.`, () => setForm(null));
        return null;
      }} />}
      {gorev && secili && <GorevPenceresi g0={gorev} arac={secili} ekipler={(kurum.data?.ekip || []).map(e => e.ad)} isler={acikIsler.map(f => `${f.no} · ${f.tur}`)} kapat={() => setGorev(null)} bekliyor={yaz.isPending} kaydet={g => {
        const s = gorevIsle(veri, g, kullanici?.ad || ''); if (typeof s === 'string') return s;
        calistir({ f: v => gorevIsle(v, g, kullanici?.ad || ''), ne: 'Araç görevi', detay: g.mod, kapsam: secili.plaka || secili.ad }, `${secili.ad}: ${g.mod === 'ver' ? 'görev verildi' : g.mod === 'al' ? 'teslim alındı' : 'durum değişti'}.`, () => setGorev(null));
        return null;
      }} />}
    </Sayfa>
  );
}

function AracPenceresi({ form, kapat, kaydet, bekliyor }: { form: AracFormu; kapat: () => void; kaydet: (g: AracFormu) => string | null; bekliyor: boolean }) {
  const [g, setG] = useState(form); const [hata, setHata] = useState<string | null>(null);
  const d = (y: Partial<AracFormu>) => { setG(x => ({ ...x, ...y })); setHata(null); };
  const tur = ARAC_TUR[g.tur];
  return (
    <Pencere acik kapat={kapat} baslik={form.id ? `${form.ad} · düzenle` : 'Yeni araç'} ikon={<Truck size={18} />}
      alt={<><Dugme onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" yukleniyor={bekliyor} onClick={() => setHata(kaydet(g))}>{form.id ? 'Kaydet' : 'Aracı ekle'}</Dugme></>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-4)' }}>
        <Alan etiket="Araç adı" hata={hata || undefined} ipucu="Örnek: Ford Transit, Hidromek kepçe">{id => <Giris id={id} autoFocus={!form.id} value={g.ad} onChange={e => d({ ad: e.target.value })} />}</Alan>
        <div className="izgara izgara--2">
          <Alan etiket="Türü">{id => <Secim id={id} value={g.tur} onChange={e => d({ tur: e.target.value })}>{Object.entries(ARAC_TUR).map(([k, v]) => <option key={k} value={k}>{v.ad}</option>)}</Secim>}</Alan>
          <Alan etiket={tur?.plaka ? 'Plaka' : 'Plaka (yoksa boş)'}>{id => <Giris id={id} value={g.plaka} onChange={e => d({ plaka: e.target.value })} placeholder="40 ABC 123" autoCapitalize="characters" />}</Alan>
          <Alan etiket="Model yılı">{id => <Giris id={id} inputMode="numeric" value={g.yil} onChange={e => d({ yil: e.target.value })} />}</Alan>
          <Alan etiket="Sayaç" birim={tur?.birim}>{id => <Giris id={id} inputMode="decimal" value={g.sayac} onChange={e => d({ sayac: e.target.value })} />}</Alan>
          <Alan etiket="Muayene bitişi">{id => <Giris id={id} type="date" value={g.muayene} onChange={e => d({ muayene: e.target.value })} />}</Alan>
          <Alan etiket="Sigorta bitişi">{id => <Giris id={id} type="date" value={g.sigorta} onChange={e => d({ sigorta: e.target.value })} />}</Alan>
        </div>
      </div>
    </Pencere>
  );
}
function GorevPenceresi({ g0, arac, ekipler, isler, kapat, kaydet, bekliyor }: { g0: GorevFormu; arac: Arac; ekipler: string[]; isler: string[]; kapat: () => void; kaydet: (g: GorevFormu) => string | null; bekliyor: boolean }) {
  const [g, setG] = useState(g0); const [hata, setHata] = useState<string | null>(null);
  const d = (y: Partial<GorevFormu>) => { setG(x => ({ ...x, ...y })); setHata(null); };
  const birim = ARAC_TUR[arac.tur || '']?.birim || 'km';
  const baslik = g.mod === 'ver' ? 'Görev ver' : g.mod === 'al' ? 'Teslim al' : 'Durum değiştir';
  return (
    <Pencere acik kapat={kapat} baslik={`${arac.ad}: ${baslik}`} ikon={<Truck size={18} />}
      alt={<><Dugme onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" yukleniyor={bekliyor} onClick={() => setHata(kaydet(g))}>{baslik}</Dugme></>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-4)' }}>
        {g.mod === 'ver' && <>
          <Alan etiket="Hangi ekibe?">{id => <Secim id={id} value={g.ekip} onChange={e => d({ ekip: e.target.value })}><option value="">Seçin…</option>{ekipler.map(e => <option key={e}>{e}</option>)}</Secim>}</Alan>
          <Alan etiket="Sürücü" ipucu="İsteğe bağlı">{id => <Giris id={id} value={g.surucu} onChange={e => d({ surucu: e.target.value })} />}</Alan>
          <Alan etiket="Hangi iş için?" ipucu="İsteğe bağlı">{id => <Secim id={id} value={g.is} onChange={e => d({ is: e.target.value })}><option value="">Seçilmedi</option>{isler.map(e => <option key={e}>{e}</option>)}</Secim>}</Alan>
        </>}
        {g.mod !== 'durum' && <Alan etiket={g.mod === 'ver' ? 'Çıkıştaki sayaç' : 'Dönüşteki sayaç'} birim={birim} ipucu={`Kayıtlı değer ${sayi(+(arac.sayac || 0))} ${birim}. Bundan küçük olamaz.`}>{id => <Giris id={id} inputMode="decimal" value={g.sayac} onChange={e => d({ sayac: e.target.value })} />}</Alan>}
        {g.mod === 'durum' && <>
          <Alan etiket="Yeni durum">{id => <Secim id={id} value={g.durum} onChange={e => d({ durum: e.target.value })}>{Object.entries(ARAC_DURUM).filter(([k]) => k !== 'gorevde').map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Secim>}</Alan>
          <Alan etiket="Not" ipucu="Örnek: lastik değişiyor, cuma çıkar">{id => <Metin id={id} rows={2} value={g.not} onChange={e => d({ not: e.target.value })} />}</Alan>
        </>}
        {hata && <Serit ton="tehlike">{hata}</Serit>}
      </div>
    </Pencere>
  );
}
