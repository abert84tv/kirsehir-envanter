// Yeni arıza / arıza düzenleme formu. Tesis seçilirse grup ve yer kendiliğinden dolar.
import { useEffect, useMemo, useState } from 'react';
import { Pencere } from '@/ui/katman';
import { Alan, Cip, Dugme, Giris, Metin, Secim, Serit, TurIsaret, Bolumlu } from '@/ui/temel';
import { Droplets, Container, Zap, Sun, Waves, CircleDot } from 'lucide-react';
import type { TesisTuru } from '@/lib/sabitler';

const GRUP_SIRA = ['kuyu', 'depo', 'elektrik', 'ges', 'su', 'kanal'];
const GRUP_IKON: Record<string, typeof Droplets> = { kuyu: Droplets, depo: Container, elektrik: Zap, ges: Sun, su: Waves, kanal: CircleDot };
const GRUP_RENK: Record<string, string> = { kuyu: 'kuyu', depo: 'depo', elektrik: 'ag', ges: 'ges', su: 'vana', kanal: 'baca' };
// Seçili tesis bu arıza grubuna uyuyor mu? (şebeke gruplarına her tesis bağlanabilir)
const tesisUyar = (tur: TesisTuru, grup: string) => { const g = ARIZA_GRUP[grup]; return !!g && (g.sebeke || g.tesis === tur); };
import { ARIZA_GRUP, ONCELIK, TESIS_GRUP, TUR, type Oncelik } from '@/lib/sabitler';
import type { Ariza, Tesis } from '@/lib/tipler';
import { useVeri, useYaz } from '@/data/sorgular';
import { kaynak } from '@/data/kaynak';
import { iyimserAriza } from '@/data/kuyruk';
import { useOturum } from '@/data/oturum';
import { useKayitBildir } from '@/ortak/kaydet';
import { ILCELER } from '@/ortak/tesis';
import { norm } from '@/lib/bicim';

const bos = (t?: Tesis | null): Ariza => ({
  id: 'yeni', dbId: null, no: '', tesisDbId: t?.dbId ?? null, tesisKod: t?.kod ?? null, ilce: t?.ilce || 'Merkez', tur: '', grup: t ? TESIS_GRUP[t.tur] : 'kuyu',
  koy: t?.koy || '', tesisKoy: t?.koy || null, nokta: null, oncelik: 'Normal', durum: 'acik', ekip: '', aciklama: '', malzeme: [], maliyet: null,
  acan: '', acildi: null, kapatan: null, kapandi: null, yazilabilir: true, ek: null
});
export function ArizaFormu({ acik, kapat, ariza, tesis, baslangic, kaydedildi }: { acik: boolean; kapat: () => void; ariza?: Ariza | null; tesis?: Tesis | null; baslangic?: Partial<Ariza>; kaydedildi?: () => void }) {
  const [f, setF] = useState<Ariza>(() => ariza || { ...bos(tesis), ...baslangic });
  const [tq, setTq] = useState('');
  const [hata, setHata] = useState('');
  const tesisler = useVeri('tesisler', { enabled: acik });
  const kurum = useVeri('kurum', { enabled: acik });
  const { kullanici, yetki } = useOturum();
  const kb = useKayitBildir();
  const yaz = useYaz((x: Ariza) => kaynak().arizaKaydet(x), ['arizalar'], x => ({ is: { tur: 'ariza', arg: x }, aciklama: `${x.no || 'Yeni arıza'} · ${x.tur} · ${x.koy || x.ilce}`, iyimser: iyimserAriza(x) }));
  useEffect(() => { if (acik) { setF(ariza || { ...bos(tesis), ...baslangic }); setTq(''); setHata(''); } }, [acik, ariza, tesis]); // eslint-disable-line react-hooks/exhaustive-deps
  const grup = ARIZA_GRUP[f.grup || 'kuyu'];
  const degis = (fn: (x: Ariza) => Ariza) => { setF(fn); setHata(''); };
  const secTesis = tesisler.data?.find(t => t.dbId === f.tesisDbId) || null;
  const adaylar = useMemo(() => {
    const n = norm(tq.trim()); if (n.length < 2) return [];
    return (tesisler.data || []).filter(t => (!grup?.tesis || t.tur === grup.tesis || grup.sebeke) && (norm(t.kod).includes(n) || norm(t.koy).includes(n))).slice(0, 8);
  }, [tq, tesisler.data, grup]);
  const kaydet = async () => {
    if (!grup.sebeke && !f.tesisDbId) return setHata('Hangi tesiste olduğunu seçin: kodu ya da köy adını yazıp listeden seçin.');
    if (grup.sebeke && !f.koy) return setHata('Arızanın olduğu köyü yazın.');
    if (!f.tur) return setHata('“Sorun ne?” bölümünden bir seçenek seçin.');
    setHata('');
    try { const d = await yaz.mutateAsync({ ...f, acan: f.acan || kullanici?.ad || '' }); kb.basari(ariza ? `${f.no} kaydedildi.` : 'Arıza kaydı açıldı.', d); kaydedildi?.(); kapat(); }
    catch (e) { kb.hata(e); }
  };
  return (
    <Pencere acik={acik} kapat={kapat} baslik={ariza ? `${ariza.no} · düzenle` : 'Yeni arıza'}
      alt={<><Dugme onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" onClick={kaydet} yukleniyor={yaz.isPending}>{ariza ? 'Kaydet' : 'Arızayı aç'}</Dugme></>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-4)' }}>
        <div className="alan"><span className="alan__etiket"><span className="adim-no">1</span>Ne arızalandı?</span>
          <div className="secim-karolar" role="radiogroup" aria-label="Ne arızalandı?">{GRUP_SIRA.map(k => { const g = ARIZA_GRUP[k]; const I = GRUP_IKON[k]; return (
            <button key={k} type="button" role="radio" aria-checked={f.grup === k} className="secim-karo" style={{ ['--tc' as string]: `var(--t-${GRUP_RENK[k]})` }}
              onClick={() => degis(x => ({ ...x, grup: k, tur: x.grup === k ? x.tur : '', ...(secTesis && !tesisUyar(secTesis.tur, k) ? { tesisDbId: null, tesisKod: null } : {}) }))}><I aria-hidden /><span>{g.ad}</span></button>); })}</div>
        </div>
        {(!grup.sebeke || f.tesisDbId) && (
          <Alan etiket={<><span className="adim-no">2</span>{grup.sebeke ? 'Hangi tesiste? (isteğe bağlı)' : 'Hangi tesiste?'}</>} ipucu={secTesis ? undefined : 'Tesis kodunu ya da köy adını yazmaya başlayın, listeden seçin.'}>{id => secTesis ? (
            <div className="secili-oge"><TurIsaret tur={secTesis.tur} /><span style={{ flex: 1 }}><b>{secTesis.kod}</b><br /><small>{TUR[secTesis.tur].ad} · {secTesis.koy} · {secTesis.ilce}</small></span>
              {!tesis && <Dugme boy="kucuk" tur="sade" onClick={() => degis(x => ({ ...x, tesisDbId: null, tesisKod: null }))}>Değiştir</Dugme>}</div>
          ) : (
            <div style={{ position: 'relative' }}>
              <Giris id={id} value={tq} onChange={e => setTq(e.target.value)} placeholder="ör. KS-KUY-0012 ya da köy adı" autoComplete="off" aria-invalid={!!hata && !f.tesisDbId && !grup.sebeke} />
              {adaylar.length > 0 && <div className="oneri-liste" role="listbox">{adaylar.map(t => (
                <button key={t.id} role="option" type="button" onClick={() => { degis(x => ({ ...x, tesisDbId: t.dbId, tesisKod: t.kod, ilce: t.ilce, koy: t.koy, tesisKoy: t.koy, grup: tesisUyar(t.tur, x.grup || '') ? x.grup : TESIS_GRUP[t.tur] })); setTq(''); }}>
                  <TurIsaret tur={t.tur} /><span><b>{t.kod}</b> <small>{t.koy} · {t.ilce}</small></span></button>))}</div>}
              {tq.trim().length >= 2 && !adaylar.length && tesisler.data && <p className="alan__ipucu" style={{ marginTop: 6 }}>Bu aramaya uyan {grup.tesis ? TUR[grup.tesis].ad.toLocaleLowerCase('tr') : 'tesis'} bulunamadı.</p>}
            </div>)}
          </Alan>)}
        {grup.sebeke && !f.tesisDbId && (
          <div className="alan-izgara">
            <Alan etiket={<><span className="adim-no">2</span>İlçe</>}>{id => <Secim id={id} value={f.ilce} onChange={e => degis(x => ({ ...x, ilce: e.target.value }))}>{ILCELER.map(i => <option key={i}>{i}</option>)}</Secim>}</Alan>
            <Alan etiket="Köy">{id => <Giris id={id} value={f.koy || ''} onChange={e => degis(x => ({ ...x, koy: e.target.value }))} aria-invalid={!!hata && !f.koy} />}</Alan>
          </div>)}
        <div className="alan"><span className="alan__etiket"><span className="adim-no">3</span>Sorun ne?</span>
          <div className="cip-izgara" role="radiogroup" aria-label="Arıza türü">{grup.turler.map(t => <Cip key={t} basili={f.tur === t} degis={() => degis(x => ({ ...x, tur: t }))}>{t}</Cip>)}</div>
        </div>
        <Alan etiket="Ne kadar acil?">{() => <Bolumlu etiket="Öncelik" deger={f.oncelik} degis={(v: Oncelik) => degis(x => ({ ...x, oncelik: v }))} secenek={(Object.keys(ONCELIK) as Oncelik[]).map(k => ({ id: k, ad: k }))} />}</Alan>
        {yetki('assign') && (
          <Alan etiket="Ekip" ipucu="Şimdi atamak zorunda değilsiniz; sonra da atanabilir.">{id => <Secim id={id} value={f.ekip} onChange={e => degis(x => ({ ...x, ekip: e.target.value, durum: e.target.value && x.durum === 'acik' ? 'atandi' : x.durum }))}><option value="">Atanmadı</option>{(kurum.data?.ekip || []).map(e => <option key={e.ad}>{e.ad}</option>)}</Secim>}</Alan>)}
        <Alan etiket="Açıklama" ipucu="İsteğe bağlı. Kim bildirdi, ne görüldü?">{id => <Metin id={id} value={f.aciklama} onChange={e => degis(x => ({ ...x, aciklama: e.target.value }))} placeholder="ör. Muhtar aradı, sabahtan beri su yok" />}</Alan>
        {hata && <Serit ton="tehlike">{hata}</Serit>}
      </div>
    </Pencere>
  );
}
