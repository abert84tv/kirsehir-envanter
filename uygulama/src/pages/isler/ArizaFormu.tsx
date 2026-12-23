// Yeni arıza / arıza düzenleme formu. Tesis seçilirse grup ve yer kendiliğinden dolar.
import { useEffect, useMemo, useState } from 'react';
import { Pencere } from '@/ui/katman';
import { Alan, Dugme, Giris, Metin, Secim, Serit, TurIsaret, Bolumlu } from '@/ui/temel';
import { ARIZA_GRUP, ONCELIK, TESIS_GRUP, TUR, type Oncelik } from '@/lib/sabitler';
import type { Ariza, Tesis } from '@/lib/tipler';
import { useVeri, useYaz } from '@/data/sorgular';
import { kaynak } from '@/data/kaynak';
import { useOturum } from '@/data/oturum';
import { useKayitBildir } from '@/ortak/kaydet';
import { ILCELER } from '@/ortak/tesis';
import { norm } from '@/lib/bicim';

const bos = (t?: Tesis | null): Ariza => ({
  id: 'yeni', dbId: null, no: '', tesisDbId: t?.dbId ?? null, tesisKod: t?.kod ?? null, ilce: t?.ilce || 'Merkez', tur: '', grup: t ? TESIS_GRUP[t.tur] : 'su',
  koy: t?.koy || '', tesisKoy: t?.koy || null, nokta: null, oncelik: 'Normal', durum: 'acik', ekip: '', aciklama: '', malzeme: [], maliyet: null,
  acan: '', acildi: null, kapatan: null, kapandi: null, yazilabilir: true, ek: null
});
export function ArizaFormu({ acik, kapat, ariza, tesis }: { acik: boolean; kapat: () => void; ariza?: Ariza | null; tesis?: Tesis | null }) {
  const [f, setF] = useState<Ariza>(() => ariza || bos(tesis));
  const [tq, setTq] = useState('');
  const [hata, setHata] = useState('');
  const tesisler = useVeri('tesisler', { enabled: acik });
  const kurum = useVeri('kurum', { enabled: acik });
  const { kullanici, yetki } = useOturum();
  const kb = useKayitBildir();
  const yaz = useYaz((x: Ariza) => kaynak().arizaKaydet(x), ['arizalar']);
  useEffect(() => { if (acik) { setF(ariza || bos(tesis)); setTq(''); setHata(''); } }, [acik, ariza, tesis]);
  const grup = ARIZA_GRUP[f.grup || 'su'];
  const secTesis = tesisler.data?.find(t => t.dbId === f.tesisDbId) || null;
  const adaylar = useMemo(() => {
    const n = norm(tq.trim()); if (n.length < 2) return [];
    return (tesisler.data || []).filter(t => (!grup?.tesis || t.tur === grup.tesis || grup.sebeke) && (norm(t.kod).includes(n) || norm(t.koy).includes(n))).slice(0, 8);
  }, [tq, tesisler.data, grup]);
  const kaydet = async () => {
    if (!f.tur) return setHata('Arıza türünü seçin.');
    if (!grup.sebeke && !f.tesisDbId) return setHata('Bu arıza grubu için tesis seçin.');
    if (grup.sebeke && !f.koy) return setHata('Şebeke arızası için köyü yazın.');
    setHata('');
    try { await yaz.mutateAsync({ ...f, acan: f.acan || kullanici?.ad || '' }); kb.basari(ariza ? `${f.no} kaydedildi.` : 'Arıza kaydı açıldı.'); kapat(); }
    catch (e) { kb.hata(e); }
  };
  return (
    <Pencere acik={acik} kapat={kapat} baslik={ariza ? `${ariza.no} · düzenle` : 'Yeni arıza'}
      alt={<><Dugme onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" onClick={kaydet} yukleniyor={yaz.isPending}>{ariza ? 'Kaydet' : 'Arızayı aç'}</Dugme></>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-4)' }}>
        <Alan etiket="Ne arızalandı?">{id => <Secim id={id} value={f.grup || 'su'} onChange={e => setF(x => ({ ...x, grup: e.target.value, tur: '', ...(ARIZA_GRUP[e.target.value].sebeke ? {} : {}) }))}>{Object.entries(ARIZA_GRUP).map(([k, g]) => <option key={k} value={k}>{g.ad}</option>)}</Secim>}</Alan>
        <Alan etiket="Arıza türü">{id => <Secim id={id} value={f.tur} onChange={e => setF(x => ({ ...x, tur: e.target.value }))} aria-invalid={!!hata && !f.tur}><option value="">Seçin…</option>{grup.turler.map(t => <option key={t}>{t}</option>)}</Secim>}</Alan>
        {(!grup.sebeke || f.tesisDbId) && (
          <Alan etiket={grup.sebeke ? 'Tesis (isteğe bağlı)' : 'Tesis'} ipucu={secTesis ? undefined : 'Kod ya da köy adıyla arayın'}>{id => secTesis ? (
            <div className="secili-oge"><TurIsaret tur={secTesis.tur} /><span style={{ flex: 1 }}><b>{secTesis.kod}</b><br /><small>{TUR[secTesis.tur].ad} · {secTesis.koy} · {secTesis.ilce}</small></span>
              {!tesis && <Dugme boy="kucuk" tur="sade" onClick={() => setF(x => ({ ...x, tesisDbId: null, tesisKod: null }))}>Değiştir</Dugme>}</div>
          ) : (
            <div style={{ position: 'relative' }}>
              <Giris id={id} value={tq} onChange={e => setTq(e.target.value)} placeholder="ör. KS-KUY-0012 ya da köy adı" autoComplete="off" />
              {adaylar.length > 0 && <div className="oneri-liste" role="listbox">{adaylar.map(t => (
                <button key={t.id} role="option" type="button" onClick={() => { setF(x => ({ ...x, tesisDbId: t.dbId, tesisKod: t.kod, ilce: t.ilce, koy: t.koy, tesisKoy: t.koy, grup: x.grup || TESIS_GRUP[t.tur] })); setTq(''); }}>
                  <TurIsaret tur={t.tur} /><span><b>{t.kod}</b> <small>{t.koy} · {t.ilce}</small></span></button>))}</div>}
            </div>)}
          </Alan>)}
        {grup.sebeke && !f.tesisDbId && (
          <div className="alan-izgara">
            <Alan etiket="İlçe">{id => <Secim id={id} value={f.ilce} onChange={e => setF(x => ({ ...x, ilce: e.target.value }))}>{ILCELER.map(i => <option key={i}>{i}</option>)}</Secim>}</Alan>
            <Alan etiket="Köy">{id => <Giris id={id} value={f.koy || ''} onChange={e => setF(x => ({ ...x, koy: e.target.value }))} />}</Alan>
          </div>)}
        <Alan etiket="Öncelik">{() => <Bolumlu etiket="Öncelik" deger={f.oncelik} degis={(v: Oncelik) => setF(x => ({ ...x, oncelik: v }))} secenek={(Object.keys(ONCELIK) as Oncelik[]).map(k => ({ id: k, ad: k }))} />}</Alan>
        {yetki('assign') && (
          <Alan etiket="Ekip" ipucu="Şimdi atamak zorunda değilsiniz.">{id => <Secim id={id} value={f.ekip} onChange={e => setF(x => ({ ...x, ekip: e.target.value, durum: e.target.value && x.durum === 'acik' ? 'atandi' : x.durum }))}><option value="">Atanmadı</option>{(kurum.data?.ekip || []).map(e => <option key={e.ad}>{e.ad}</option>)}</Secim>}</Alan>)}
        <Alan etiket="Açıklama">{id => <Metin id={id} value={f.aciklama} onChange={e => setF(x => ({ ...x, aciklama: e.target.value }))} placeholder="Kim bildirdi, ne görüldü?" />}</Alan>
        {hata && <Serit ton="tehlike">{hata}</Serit>}
      </div>
    </Pencere>
  );
}
