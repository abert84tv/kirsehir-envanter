// Tesis düzenleme / yeni kayıt formu — bütün türler için tek form, gruplu ve katlanır.
import { isoTarih } from '@/lib/bicim';
import { useEffect, useMemo, useRef, useState } from 'react';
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
import { SISTEMLER, donustur, type Sistem } from '@/ortak/koordinat';
import { enYakinKoy, koyIndeksiYukle } from '@/ortak/koyAra';

const bosTesis = (tur: TesisTuru): Tesis => ({ id: 'yeni', dbId: null, surum: null, tur, kod: '', durum: 'aktif', ilce: 'Merkez', koy: '', lat: null, lon: null, konumYaklasik: false, kaynak: 'Program girişi', yil: '', barkod: '', foto: 0, d: {}, yazilabilir: true });

// Yazılan metin ayrı tutulur: sayıya her tuşta çevrilirse "39." yazılırken nokta kaybolur.
const sayiya = (s: string) => (s.trim() === '' ? null : Number(s.trim().replace(',', '.')));
function DereceGiris({ id, deger, degis }: { id: string; deger: number | null; degis: (v: number | null) => void }) {
  const [metin, setMetin] = useState(() => String(deger ?? ''));
  // Değer başka yerden değiştiyse (cihaz konumu, koordinat dönüşümü) kutu ona uyar
  useEffect(() => { setMetin(m => (Object.is(sayiya(m), deger) ? m : deger == null || Number.isNaN(deger) ? '' : String(deger))); }, [deger]);
  return <Giris id={id} inputMode="decimal" value={metin} onChange={e => { setMetin(e.target.value); degis(sayiya(e.target.value)); }} />;
}

export function TesisFormu({ acik, kapat, tesis, varsayilanTur = 'kuyu', konum }: { acik: boolean; kapat: () => void; tesis?: Tesis | null; varsayilanTur?: TesisTuru; /** Haritadan eklerken: dokunulan nokta, bulunduğu yer ya da girilen koordinat */ konum?: { lat: number; lon: number; yaklasik?: boolean; kaynak?: string } | null }) {
  const [t, setT] = useState<Tesis>(() => tesis || bosTesis(varsayilanTur));
  const [acikGrup, setAcikGrup] = useState<Record<string, boolean>>({});
  const [konumBekle, setKonumBekle] = useState(false);
  const [hata, setHata] = useState('');
  const kb = useKayitBildir();
  const yaz = useYaz((x: Tesis) => kaynak().tesisKaydet(x), ['tesisler'], x => ({ is: { tur: 'tesis', arg: x }, aciklama: `${x.kod} · ${x.koy}`, iyimser: iyimserTesis(x) }));
  const tumu = useVeri('tesisler', { enabled: acik && !tesis });
  const onerilenKod = !tesis ? siradakiKod(t.tur, tumu.data || []) : t.kod;
  const [koySecimi, setKoySecimi] = useState('');
  const koySecimiRef = useRef('');
  const [sistem, setSistem] = useState<Sistem>('derece');
  const [dilim, setDilim] = useState<33 | 36>(33);
  const [ab, setAb] = useState<[string, string]>(['', '']);
  // Konum gelince köy ve ilçe en yakın yerleşimden yazılır (boşsa ya da önceki öneriyse); kullanıcı değiştirebilir
  const koyDoldur = (lat: number, lon: number) => { void koyIndeksiYukle().then(ix => { const y = enYakinKoy(ix, lat, lon); if (!y) return; setT(x => (x.koy.trim() && x.koy !== koySecimiRef.current ? x : { ...x, koy: y.koy.ad, ilce: ILCELER.includes(y.koy.ilce) ? y.koy.ilce : x.ilce })); koySecimiRef.current = y.koy.ad; setKoySecimi(`${y.koy.ad} · ${y.koy.ilce} (${y.m < 1000 ? Math.round(y.m) + ' m' : (y.m / 1000).toFixed(1) + ' km'})`); }); };
  useEffect(() => {
    if (!acik) return;
    const b = tesis || bosTesis(varsayilanTur);
    setT(konum && !tesis ? { ...b, lat: +konum.lat.toFixed(7), lon: +konum.lon.toFixed(7), konumYaklasik: !!konum.yaklasik, kaynak: konum.kaynak || 'Haritadan eklendi' } : b);
    setHata(''); setAcikGrup({}); setKoySecimi(''); koySecimiRef.current = ''; setAb(['', '']);
    if (konum && !tesis) koyDoldur(konum.lat, konum.lon);
    // Yalnız pencere açılırken (ya da başka tesis/konum gelince) sıfırlanır. Nesne kimliğine bağlanmaz: telefonda klavye açılıp ekran
  // küçülünce üst sayfa yeniden çizilir ve yeni bir konum nesnesi gelir; buna bağlanırsa form sıfırlanıp tür kuyuya dönüyordu.
  }, [acik, tesis?.id, tesis?.surum, varsayilanTur, konum?.lat, konum?.lon]); // eslint-disable-line react-hooks/exhaustive-deps
  const koordGir = (a: string, b: string, sis = sistem, dl = dilim) => {
    setAb([a, b]); if (!a.trim() || !b.trim()) return;
    const r = donustur(sis, a, b, dl);
    if (typeof r === 'string') { setHata(r); return; }
    setHata(r.uyari || ''); setT(x => ({ ...x, lat: +r.lat.toFixed(7), lon: +r.lon.toFixed(7), konumYaklasik: false })); koyDoldur(r.lat, r.lon);
  };
  const yeni = !tesis;
  const gruplar = ALANLAR[t.tur] || [];
  const d = (k: string, v: unknown) => setT(x => (k === 'year' ? { ...x, yil: String(v) } : { ...x, d: { ...x.d, [k]: v } }));
  const degisiklik = useMemo(() => JSON.stringify(t) !== JSON.stringify(tesis || bosTesis(varsayilanTur)), [t, tesis, varsayilanTur]);
  const konumAl = () => {
    if (!navigator.geolocation) return setHata('Bu cihaz konum vermiyor.');
    setKonumBekle(true);
    navigator.geolocation.getCurrentPosition(p => { setT(x => ({ ...x, lat: +p.coords.latitude.toFixed(6), lon: +p.coords.longitude.toFixed(6), konumYaklasik: p.coords.accuracy > 30 })); setKonumBekle(false); if (yeni) koyDoldur(p.coords.latitude, p.coords.longitude); },
      e => { setHata(e.code === 1 ? 'Konum izni verilmedi. Tarayıcı ayarlarından bu siteye konum izni verin.' : 'Konum alınamadı; açık alanda yeniden deneyin.'); setKonumBekle(false); },
      { enableHighAccuracy: true, timeout: 15000 });
  };
  const kaydet = async () => {
    if (!t.ilce) return setHata('İlçe seçin.');
    if (!t.koy.trim()) return setHata('Köy ya da yerleşim adını yazın.');
    if (Number.isNaN(t.lat) || Number.isNaN(t.lon)) return setHata('Enlem/boylam sayı olmalı (ör. 39.1458).');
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
            <Alan etiket="Koordinatı hangi sistemde gireceksiniz?">{id => <Secim id={id} value={sistem} onChange={e => { const v = e.target.value as Sistem; setSistem(v); setAb(['', '']); }}>{SISTEMLER.map(x => <option key={x.id} value={x.id}>{x.ad}</option>)}</Secim>}</Alan>
            {sistem !== 'derece' && <>
              {(sistem === 'ITRF96' || sistem === 'ED50') && <Alan etiket="Dilim">{id => <Secim id={id} value={dilim} onChange={e => { const v = Number(e.target.value) as 33 | 36; setDilim(v); koordGir(ab[0], ab[1], sistem, v); }}><option value={33}>Dilim 11 (33°), Kırşehir’in çoğu</option><option value={36}>Dilim 12 (36°), doğusu</option></Secim>}</Alan>}
              <Alan etiket="Sağa (Y)">{id => <Giris id={id} inputMode="decimal" value={ab[0]} placeholder="ör. 578371.58" onChange={e => koordGir(e.target.value, ab[1])} />}</Alan>
              <Alan etiket="Yukarı (X)">{id => <Giris id={id} inputMode="decimal" value={ab[1]} placeholder="ör. 4369488.66" onChange={e => koordGir(ab[0], e.target.value)} />}</Alan>
            </>}
          </div>
          <div className="alan-izgara" style={{ marginTop: 'var(--s-3)' }}>
            <Alan etiket="Enlem">{id => <DereceGiris id={id} deger={t.lat} degis={lat => setT(x => ({ ...x, lat, konumYaklasik: false }))} />}</Alan>
            <Alan etiket="Boylam">{id => <DereceGiris id={id} deger={t.lon} degis={lon => setT(x => ({ ...x, lon, konumYaklasik: false }))} />}</Alan>
            <div style={{ display: 'flex', alignItems: 'flex-end' }}><Dugme ikon={<LocateFixed />} onClick={konumAl} yukleniyor={konumBekle} tam>Bulunduğum yeri al</Dugme></div>
          </div>
          {koySecimi && <p className="alan__ipucu" style={{ marginTop: 'var(--s-2)' }}>En yakın yerleşim: <b>{koySecimi}</b>. Köy ve ilçe buna göre yazıldı; farklıysa yukarıdan değiştirin.</p>}
          {t.konumYaklasik && t.lat != null && <p className="alan__ipucu">Konum yaklaşık olarak işaretlendi (telefon konumu 30 m’den kötüydü).</p>}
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
                      : <Giris id={id} type={tip === 'tarih' ? 'date' : 'text'} inputMode={tip === 'sayi' ? 'decimal' : undefined} value={tip === 'tarih' ? (isoTarih(v)?.slice(0, 10) || '') : String(v ?? '')} onChange={e => d(k, e.target.value)} />}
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
