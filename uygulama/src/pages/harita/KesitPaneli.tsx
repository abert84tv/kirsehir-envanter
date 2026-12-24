// Hat kesiti: haritaya dokunarak güzergâh çiz, mesafe ve yükseklik profili gör, istersen tesisin hattı olarak kaydet
import { useEffect, useMemo, useState } from 'react';
import { Ruler, Undo2, Trash2, Mountain, Save, FolderOpen } from 'lucide-react';
import { DisaAktarDugmesi } from '@/ui/rapor';
import { AyrintiPanel, Bolum } from '@/layout/Sayfa';
import { Alan, Dugme, Secim, Serit } from '@/ui/temel';
import { useVeri, useYaz } from '@/data/sorgular';
import { useOturum } from '@/data/oturum';
import { kaynak } from '@/data/kaynak';
import { useKayitBildir } from '@/ortak/kaydet';
import { TesisSecici } from '@/ortak/TesisSecici';
import { HAT_TURU } from '@/lib/sabitler';
import { hattanGirdi, uzunluk, uzunlukYaz } from '@/ortak/hat';
import { kesitOzet, kesitRaporu, orneklem, rakimGetir, type Ornek } from '@/ortak/kesit';
import type { Tesis } from '@/lib/tipler';

export function KesitPaneli({ noktalar, setNoktalar, kapat, kompakt }: { noktalar: [number, number][]; setNoktalar: (f: (n: [number, number][]) => [number, number][]) => void; kapat: () => void; kompakt?: boolean }) {
  const [profil, setProfil] = useState<Ornek[] | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState('');
  const [kayit, setKayit] = useState<{ tesis: Tesis | null; tur: string } | null>(null);
  const [getirTesis, setGetirTesis] = useState<Tesis | null | false>(false);
  const [kaynakAd, setKaynakAd] = useState('');
  const { yetki } = useOturum();
  const hatlar = useVeri('hatlar');
  const kb = useKayitBildir();
  const boy = uzunluk(noktalar);
  useEffect(() => { setProfil(null); setHata(''); }, [noktalar]);
  useEffect(() => { if (!noktalar.length) setKaynakAd(''); }, [noktalar.length]);
  const tesisHatlari = getirTesis ? (hatlar.data || []).filter(h => h.tesisDbId === getirTesis.dbId) : [];
  const ozet = useMemo(() => (profil ? kesitOzet(profil) : null), [profil]);
  const getir = async () => {
    setYukleniyor(true); setHata('');
    try { setProfil(await rakimGetir(orneklem(noktalar))); } catch (e) { setHata(e instanceof Error && /servis/.test(e.message) ? e.message : 'Yükseklik alınamadı; internet bağlantısını kontrol edin. Mesafe yine de doğrudur.'); }
    finally { setYukleniyor(false); }
  };
  const yaz = useYaz((a: { t: Tesis; tur: string }) => kaynak().hatKaydet(a.t.dbId!, [...(hatlar.data || []).filter(h => h.tesisDbId === a.t.dbId).map(hattanGirdi), { tur: a.tur, noktalar, aciklama: `${HAT_TURU[a.tur]?.ad || 'Hat'} · hat kesitinde çizildi · ${uzunlukYaz(boy)}`, grup: null }]), ['hatlar']);
  const icerik = (<>
      <div className="ozet-kutular">
        <div className="ozet-kutu"><span>Nokta</span><b className="sayi">{noktalar.length}</b></div>
        <div className="ozet-kutu"><span>Uzunluk</span><b className="sayi">{uzunlukYaz(boy)}</b></div>
        {ozet && <><div className="ozet-kutu"><span>Kot farkı</span><b className="sayi">{ozet.fark >= 0 ? '+' : ''}{ozet.fark.toFixed(1)} m</b></div>
          <div className="ozet-kutu"><span>En yüksek / en alçak</span><b className="sayi">{Math.round(ozet.max)} / {Math.round(ozet.min)} m</b></div></>}
      </div>
      {!noktalar.length && <Serit ton="bilgi">Başlangıç noktasına dokunun, sonra hattın geçtiği yerlere sırayla dokunun. Bir tesise dokunursanız nokta tam tesisin üstüne konur.</Serit>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Dugme ikon={<Undo2 />} disabled={!noktalar.length} onClick={() => setNoktalar(n => n.slice(0, -1))}>Son noktayı geri al</Dugme>
        <Dugme tur="sade" ikon={<Trash2 />} disabled={!noktalar.length} onClick={() => setNoktalar(() => [])}>Temizle</Dugme>
        <Dugme tur="ana" ikon={<Mountain />} disabled={noktalar.length < 2} yukleniyor={yukleniyor} onClick={getir}>Yükseklik profilini çıkar</Dugme>
        <DisaAktarDugmesi etiket="Kesit raporu" devreDisi={noktalar.length < 2} rapor={() => kesitRaporu(noktalar, profil, { ad: kaynakAd ? `Hat kesiti - ${kaynakAd}` : 'Hat kesiti', aciklama: kaynakAd })} />
        <Dugme tur="sade" ikon={<FolderOpen />} onClick={() => setGetirTesis(getirTesis === false ? null : false)} aria-expanded={getirTesis !== false}>Kayıtlı hattı getir</Dugme>
      </div>
      {getirTesis !== false && <Bolum baslik="Kayıtlı hattın kesiti">
        <Alan etiket="Hangi tesisin hattı?">{id => <TesisSecici id={id} dbId={getirTesis?.dbId ?? null} sec={t => setGetirTesis(t)} />}</Alan>
        {getirTesis && !tesisHatlari.length && <Serit ton="bilgi">Bu tesisin kayıtlı hattı yok.</Serit>}
        {tesisHatlari.length > 0 && <div className="liste-sade">{tesisHatlari.map(h => (
          <button key={h.id} type="button" className="liste-sade__oge liste-sade__oge--dugme" onClick={() => { setNoktalar(() => h.noktalar); setKaynakAd(`${getirTesis!.kod} · ${(h.aciklama || HAT_TURU[h.tur]?.ad || 'Hat').split(' · ').slice(0, 4).join(' · ')}`.slice(0, 80)); setGetirTesis(false); }}>
            <span style={{ flex: 1, minWidth: 0 }}><b>{(h.aciklama || HAT_TURU[h.tur]?.ad || 'Hat')}</b><small>{uzunlukYaz(uzunluk(h.noktalar))} · {h.noktalar.length} nokta</small></span></button>))}</div>}
      </Bolum>}
      {kaynakAd && <Serit ton="bilgi">Kesit: {kaynakAd}</Serit>}
      {hata && <Serit ton="uyari">{hata}</Serit>}
      {profil && ozet && <Bolum baslik="Yükseklik profili"><ProfilGrafik o={profil} />
        <dl className="ozellik-liste">
          <dt>Toplam çıkış</dt><dd className="sayi">{Math.round(ozet.cikis)} m</dd>
          <dt>Toplam iniş</dt><dd className="sayi">{Math.round(ozet.inis)} m</dd>
          <dt>En dik yer</dt><dd className="sayi">%{ozet.egimMax.toFixed(1)} eğim</dd>
          <dt>Başlangıç → bitiş</dt><dd className="sayi">{Math.round(profil[0].h ?? 0)} m → {Math.round(profil[profil.length - 1].h ?? 0)} m</dd>
        </dl>
        <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--fg-3)' }}>Yükseklik Open-Meteo sayısal arazi modelinden; birkaç metre sapabilir. Terfi hesabında sahada ölçülen kotu esas alın.</p>
      </Bolum>}
      {yetki('create') && noktalar.length > 1 && (kayit ? (
        <Bolum baslik="Tesisin hattı olarak kaydet">
          <Alan etiket="Hangi tesisin hattı?">{id => <TesisSecici id={id} dbId={kayit.tesis?.dbId ?? null} sec={t => setKayit(k => ({ ...k!, tesis: t }))} />}</Alan>
          <Alan etiket="Hat türü">{id => <Secim id={id} value={kayit.tur} onChange={e => setKayit(k => ({ ...k!, tur: e.target.value }))}>{Object.entries(HAT_TURU).map(([k, v]) => <option key={k} value={k}>{v.ad}</option>)}</Secim>}</Alan>
          <div style={{ display: 'flex', gap: 8 }}><Dugme onClick={() => setKayit(null)}>Vazgeç</Dugme>
            <Dugme tur="ana" ikon={<Save />} disabled={!kayit.tesis?.dbId} yukleniyor={yaz.isPending} onClick={async () => { try { await yaz.mutateAsync({ t: kayit.tesis!, tur: kayit.tur }); kb.basari(`${kayit.tesis!.kod} tesisine ${HAT_TURU[kayit.tur].ad.toLocaleLowerCase('tr')} eklendi (${uzunlukYaz(boy)}).`); setKayit(null); } catch (e) { kb.hata(e); } }}>Hattı kaydet</Dugme></div>
        </Bolum>) : <Dugme tam onClick={() => setKayit({ tesis: null, tur: 'terfi' })}>Bu güzergâhı bir tesisin hattı olarak kaydet</Dugme>)}
  </>);
  // Telefonda harita görünür kalsın diye araç, haritanın altında yarım sayfa olarak açılır
  if (kompakt) return (
    <div className="kesit-alt" role="region" aria-label="Hat kesiti">
      <div className="kesit-alt__ust"><Ruler size={16} aria-hidden /><b>Hat kesiti</b><span>{noktalar.length} nokta · {uzunlukYaz(boy)}</span><Dugme boy="kucuk" tur="sade" onClick={kapat}>Bitti</Dugme></div>
      <div className="kesit-alt__govde">{icerik}</div>
    </div>);
  return (
    <AyrintiPanel etiket="Hat kesiti" kapat={kapat} ikon={<span className="tur-isaret tur-isaret--buyuk" style={{ ['--tc' as string]: '#f97316' }}><Ruler /></span>}
      baslik="Hat kesiti" alt="Haritada güzergâh boyunca sırayla dokunun">
      {icerik}
    </AyrintiPanel>
  );
}

function ProfilGrafik({ o }: { o: Ornek[] }) {
  const h = o.filter(x => x.h != null) as (Ornek & { h: number })[];
  const G = 320, Y = 140, P = 28;
  const dMax = h[h.length - 1].d || 1, hMin = Math.min(...h.map(x => x.h)), hMax = Math.max(...h.map(x => x.h)), aralik = Math.max(hMax - hMin, 5);
  const x = (d: number) => P + (d / dMax) * (G - P - 6), y = (v: number) => 8 + (1 - (v - hMin) / aralik) * (Y - 30);
  const yol = h.map((p, i) => `${i ? 'L' : 'M'}${x(p.d).toFixed(1)},${y(p.h).toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${G} ${Y}`} role="img" aria-label={`Yükseklik profili: ${Math.round(hMin)} ile ${Math.round(hMax)} metre arası, ${uzunlukYaz(dMax)}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      <path d={`${yol} L${x(dMax)},${Y - 22} L${P},${Y - 22} Z`} fill="color-mix(in srgb, #f97316 18%, transparent)" />
      <path d={yol} fill="none" stroke="#f97316" strokeWidth={2} />
      <line x1={P} x2={G - 6} y1={Y - 22} y2={Y - 22} stroke="var(--border)" />
      <text x={2} y={12} fontSize={10} fill="var(--fg-3)">{Math.round(hMax)} m</text>
      <text x={2} y={Y - 26} fontSize={10} fill="var(--fg-3)">{Math.round(hMin)} m</text>
      <text x={P} y={Y - 8} fontSize={10} fill="var(--fg-3)">0</text>
      <text x={G - 6} y={Y - 8} fontSize={10} fill="var(--fg-3)" textAnchor="end">{uzunlukYaz(dMax)}</text>
    </svg>
  );
}
