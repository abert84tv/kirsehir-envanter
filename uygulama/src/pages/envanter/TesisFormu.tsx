// Tesis düzenleme / yeni kayıt formu — bütün türler için tek form, gruplu ve katlanır.
import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, LocateFixed } from 'lucide-react';
import { Pencere } from '@/ui/katman';
import { Alan, Dugme, Giris, Metin, Secim, Serit } from '@/ui/temel';
import { ALANLAR, TESIS_DURUM, TESIS_TURLERI, TUR, type TesisDurum, type TesisTuru } from '@/lib/sabitler';
import type { Tesis } from '@/lib/tipler';
import { siradakiKod, ILCELER, doluMu } from '@/ortak/tesis';
import { useVeri, useYaz } from '@/data/sorgular';
import { kaynak } from '@/data/kaynak';
import { iyimserTesis } from '@/data/kuyruk';
import { useKayitBildir } from '@/ortak/kaydet';

const bosTesis = (tur: TesisTuru): Tesis => ({ id: 'yeni', dbId: null, surum: null, tur, kod: '', durum: 'aktif', ilce: 'Merkez', koy: '', lat: null, lon: null, konumYaklasik: false, kaynak: 'Program girişi', yil: '', barkod: '', foto: 0, d: {}, yazilabilir: true });

export function TesisFormu({ acik, kapat, tesis, varsayilanTur = 'kuyu' }: { acik: boolean; kapat: () => void; tesis?: Tesis | null; varsayilanTur?: TesisTuru }) {
  const [t, setT] = useState<Tesis>(() => tesis || bosTesis(varsayilanTur));
  const [acikGrup, setAcikGrup] = useState<Record<string, boolean>>({});
  const [konumBekle, setKonumBekle] = useState(false);
  const [hata, setHata] = useState('');
  const kb = useKayitBildir();
  const yaz = useYaz((x: Tesis) => kaynak().tesisKaydet(x), ['tesisler'], x => ({ is: { tur: 'tesis', arg: x }, aciklama: `${x.kod} · ${x.koy}`, iyimser: iyimserTesis(x) }));
  const tumu = useVeri('tesisler', { enabled: acik && !tesis });
  const onerilenKod = !tesis ? siradakiKod(t.tur, tumu.data || []) : t.kod;
  useEffect(() => { if (acik) { setT(tesis || bosTesis(varsayilanTur)); setHata(''); setAcikGrup({}); } }, [acik, tesis, varsayilanTur]);
  const yeni = !tesis;
  const gruplar = ALANLAR[t.tur] || [];
  const d = (k: string, v: unknown) => setT(x => (k === 'year' ? { ...x, yil: String(v) } : { ...x, d: { ...x.d, [k]: v } }));
  const degisiklik = useMemo(() => JSON.stringify(t) !== JSON.stringify(tesis || bosTesis(varsayilanTur)), [t, tesis, varsayilanTur]);
  const konumAl = () => {
    if (!navigator.geolocation) return setHata('Bu cihaz konum vermiyor.');
    setKonumBekle(true);
    navigator.geolocation.getCurrentPosition(p => { setT(x => ({ ...x, lat: +p.coords.latitude.toFixed(6), lon: +p.coords.longitude.toFixed(6), konumYaklasik: p.coords.accuracy > 30 })); setKonumBekle(false); },
      e => { setHata(e.code === 1 ? 'Konum izni verilmedi. Tarayıcı ayarlarından bu siteye konum izni verin.' : 'Konum alınamadı; açık alanda yeniden deneyin.'); setKonumBekle(false); },
      { enableHighAccuracy: true, timeout: 15000 });
  };
  const kaydet = async () => {
    if (!t.ilce) return setHata('İlçe seçin.');
    if (!t.koy.trim()) return setHata('Köy ya da yerleşim adını yazın.');
    if (t.lat != null && (t.lat < 38.5 || t.lat > 40 || (t.lon ?? 0) < 33 || (t.lon ?? 0) > 35.2)) return setHata('Konum Kırşehir sınırlarının dışında görünüyor. Enlem/boylamı kontrol edin.');
    setHata('');
    const kayit = yeni && !t.kod ? { ...t, kod: onerilenKod, koy: t.koy.trim() } : t;
    try { const d = await yaz.mutateAsync(kayit); kb.basari(yeni ? `${kayit.kod} kaydedildi. Listede ve haritada görünüyor.` : `${t.kod} kaydedildi.`, d); kapat(); }
    catch (e) { kb.hata(e); }
  };
  return (
    <Pencere acik={acik} kapat={kapat} genis baslik={yeni ? 'Yeni tesis' : `${t.kod} · düzenle`}
      alt={<><Dugme onClick={kapat}>Vazgeç</Dugme><Dugme tur="ana" onClick={kaydet} yukleniyor={yaz.isPending} disabled={!degisiklik && !yeni}>Kaydet</Dugme></>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-5)' }}>
        <section className="form-bolum">
          <h3>Genel</h3>
          <div className="alan-izgara">
            {yeni && <Alan etiket="Tür">{id => <Secim id={id} value={t.tur} onChange={e => setT(x => ({ ...x, tur: e.target.value as TesisTuru, d: {} }))}>{TESIS_TURLERI.map(k => <option key={k} value={k}>{TUR[k].tam}</option>)}</Secim>}</Alan>}
            <Alan etiket="Durum">{id => <Secim id={id} value={t.durum} onChange={e => setT(x => ({ ...x, durum: e.target.value as TesisDurum }))}>{Object.entries(TESIS_DURUM).map(([k, v]) => <option key={k} value={k}>{v.ad}</option>)}</Secim>}</Alan>
            <Alan etiket="İlçe">{id => <Secim id={id} value={t.ilce} onChange={e => setT(x => ({ ...x, ilce: e.target.value }))}>{ILCELER.map(i => <option key={i}>{i}</option>)}</Secim>}</Alan>
            <Alan etiket="Köy / yerleşim">{id => <Giris id={id} value={t.koy} onChange={e => { setT(x => ({ ...x, koy: e.target.value })); setHata(''); }} aria-invalid={!!hata && !t.koy.trim()} />}</Alan>
          </div>
          {yeni && <p className="alan__ipucu" style={{ marginTop: 'var(--s-2)' }}>Kod kendiliğinden verilir: <b className="mono">{onerilenKod}</b></p>}
        </section>
        <section className="form-bolum">
          <h3>Konum</h3>
          <div className="alan-izgara">
            <Alan etiket="Enlem">{id => <Giris id={id} inputMode="decimal" value={t.lat ?? ''} onChange={e => setT(x => ({ ...x, lat: e.target.value === '' ? null : +e.target.value.replace(',', '.') }))} />}</Alan>
            <Alan etiket="Boylam">{id => <Giris id={id} inputMode="decimal" value={t.lon ?? ''} onChange={e => setT(x => ({ ...x, lon: e.target.value === '' ? null : +e.target.value.replace(',', '.') }))} />}</Alan>
            <div style={{ display: 'flex', alignItems: 'flex-end' }}><Dugme ikon={<LocateFixed />} onClick={konumAl} yukleniyor={konumBekle} tam>Bulunduğum yeri al</Dugme></div>
          </div>
        </section>
        {gruplar.map(([g, alanlar], gi) => {
          const dolu = alanlar.filter(([k]) => doluMu(k === 'year' ? t.yil : t.d[k])).length;
          const ac = acikGrup[g] ?? gi === 0;
          return (
            <section key={g} className="form-bolum">
              <button type="button" className="form-bolum__ac" aria-expanded={ac} onClick={() => setAcikGrup(x => ({ ...x, [g]: !ac }))}>
                <h3>{g}</h3><span className="say">{dolu}/{alanlar.length} dolu</span><ChevronDown className="ok" aria-hidden />
              </button>
              {ac && <div className="alan-izgara" style={{ marginTop: 'var(--s-3)' }}>
                {alanlar.map(([k, ad, birim, tip]) => {
                  const v = k === 'year' ? t.yil : t.d[k];
                  return (
                    <Alan key={k} etiket={ad} birim={birim}>{id =>
                      tip === 'uzun' ? <Metin id={id} value={String(v ?? '')} onChange={e => d(k, e.target.value)} rows={3} />
                      : tip === 'evet' ? <Secim id={id} value={v === true ? 'evet' : v === false ? 'hayir' : ''} onChange={e => d(k, e.target.value === '' ? '' : e.target.value === 'evet')}><option value="">—</option><option value="evet">Var</option><option value="hayir">Yok</option></Secim>
                      : <Giris id={id} type={tip === 'tarih' ? 'date' : 'text'} inputMode={tip === 'sayi' ? 'decimal' : undefined} value={String(v ?? '')} onChange={e => d(k, e.target.value)} />}
                    </Alan>);
                })}
              </div>}
            </section>);
        })}
        {hata && <Serit ton="tehlike">{hata}</Serit>}
      </div>
    </Pencere>
  );
}
