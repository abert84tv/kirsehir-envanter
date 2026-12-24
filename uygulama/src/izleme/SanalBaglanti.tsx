// Sanal tesisi envanterdeki kuyu ve depoya bağlayan seçim + haritada aradaki hat. Envanter yalnız okunur, hiçbir şey yazılmaz.
import { useEffect, useMemo, useState } from 'react';
import { useVeri } from '@/data/sorgular';
import { Alan, Dugme } from '@/ui/temel';
import { TesisSecici } from '@/ortak/TesisSecici';
import { Harita } from '@/ui/harita';
import { orneklem, rakimGetir, type Ornek } from '@/ortak/kesit';
import { uzunluk, uzunlukYaz } from '@/ortak/hat';
import { envanterdenGelen, hatBul, varsayilanCift, type Cift } from './sanalEnvanter';

const KEY = 'ks2-sanal-cift';
type Secim = { kuyu: number | null; depo: number | null };
const oku = (): Secim | null => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };

export interface Baglanti {
  secim: Secim; sec: (s: Secim) => void; cift: Cift | null; yol: [number, number][] | null; kayitli: boolean; uzunlukM: number;
  profil: Ornek[] | null; kotHata: string | null;
}
/** Seçili çift, aralarındaki hat (kayıtlı ya da kuş uçuşu) ve hat boyunca arazi kotu */
export function useBaglanti(): Baglanti {
  const tesisler = useVeri('tesisler'), hatlar = useVeri('hatlar');
  const [kayit, setKayit] = useState<Secim | null>(oku);
  const oneri = useMemo(() => varsayilanCift(tesisler.data || []), [tesisler.data]);
  const secim: Secim = kayit ?? { kuyu: oneri?.kuyu.dbId ?? null, depo: oneri?.depo.dbId ?? null };
  const sec = (s: Secim) => { setKayit(s); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* depolama dolu */ } };
  const kuyu = tesisler.data?.find(t => t.dbId === secim.kuyu && secim.kuyu != null);
  const depo = tesisler.data?.find(t => t.dbId === secim.depo && secim.depo != null);
  const cift = useMemo(() => (kuyu && depo ? { kuyu, depo } : null), [kuyu, depo]);
  const kayitliYol = useMemo(() => (cift ? hatBul(cift.kuyu, cift.depo, hatlar.data || []) : null), [cift, hatlar.data]);
  const yol = useMemo<[number, number][] | null>(() => kayitliYol ?? (cift && cift.kuyu.lat != null && cift.depo.lat != null ? [[cift.kuyu.lat, cift.kuyu.lon!], [cift.depo.lat, cift.depo.lon!]] : null), [cift, kayitliYol]);
  const uzunlukM = yol ? uzunluk(yol) : 0;
  const [profil, setProfil] = useState<Ornek[] | null>(null);
  const [kotHata, setKotHata] = useState<string | null>(null);
  const anahtar = yol ? yol.map(p => p.join(',')).join(';') : '';
  useEffect(() => {
    setProfil(null); setKotHata(null);
    if (!yol) return;
    let gecerli = true;
    rakimGetir(orneklem(yol, 60)).then(o => { if (gecerli) setProfil(o); }).catch(() => { if (gecerli) setKotHata('Arazi kotu alınamadı; şema örnek yamaçla çizildi.'); });
    return () => { gecerli = false; };
  }, [anahtar]); // eslint-disable-line react-hooks/exhaustive-deps
  return { secim, sec, cift, yol, kayitli: !!kayitliYol, uzunlukM, profil, kotHata };
}

export function SanalHarita({ b, pompa }: { b: Baglanti; pompa: boolean }) {
  const tesisler = useMemo(() => (b.cift ? [b.cift.kuyu, b.cift.depo] : []), [b.cift]);
  const gelen = b.cift ? envanterdenGelen(b.cift.kuyu, b.cift.depo) : [];
  return (
    <div style={{ display: 'grid', gap: 'var(--s-3)', gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))', gap: 'var(--s-3)' }}>
        <Alan etiket="Kuyu (envanterden)">{id => <TesisSecici id={id} tur="kuyu" dbId={b.secim.kuyu} sec={t => b.sec({ ...b.secim, kuyu: t?.dbId ?? null })} />}</Alan>
        <Alan etiket="Depo (envanterden)">{id => <TesisSecici id={id} tur="depo" dbId={b.secim.depo} sec={t => b.sec({ ...b.secim, depo: t?.dbId ?? null })} />}</Alan>
      </div>
      {b.yol ? <>
        <div className="sanal-harita"><Harita tesisler={tesisler} zemin="uydu" sigdir={b.yol} sinirla={false} akis={{ noktalar: b.yol, hareket: pompa }} etiket="Kuyu–depo hattı haritası" /></div>
        <p style={{ margin: 0, fontSize: 'var(--fs-sm)', color: 'var(--fg-3)' }} data-test="hat-bilgisi">
          {b.kayitli ? `Haritada çizili hat: ${uzunlukYaz(b.uzunlukM)}.` : `Bu iki tesis arasında çizili hat yok; kuş uçuşu ${uzunlukYaz(b.uzunlukM)} gösteriliyor. Gerçek güzergâhı Harita sayfasından çizerseniz burada o kullanılır.`}
          {gelen.length ? ` Envanterden alınan: ${gelen.join(', ')}; boş olanlar örnek değer.` : ' Envanterde ölçü yazılı değil; debi, hacim ve nüfus örnek değer.'}
          {b.kotHata ? ` ${b.kotHata}` : ''}</p>
      </> : <p style={{ margin: 0, color: 'var(--fg-3)' }}>Haritada görmek için koordinatı olan bir kuyu ve bir depo seçin.
        {(b.secim.kuyu != null || b.secim.depo != null) && <> <Dugme boy="kucuk" tur="sade" onClick={() => b.sec({ kuyu: null, depo: null })}>Seçimi temizle</Dugme></>}</p>}
    </div>);
}
