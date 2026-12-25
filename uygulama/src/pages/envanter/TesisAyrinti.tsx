// Tesis ayrıntısı — sağ panel (telefonda tam ekran). Sekmeler: Bilgi, Arızalar, Ölçümler, Notlar, Fotoğraflar, Geçmiş.
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { QrCode, Trash2, Pencil, AlertTriangle, MapPin, Navigation, MoreHorizontal, Copy, Printer, Send, ImageOff, Eye, EyeOff, MessageSquarePlus, Camera, Route, Compass, FileUp } from 'lucide-react';
import type { Tesis } from '@/lib/tipler';
import { ALANLAR, ARIZA_DURUM, TEMEL_ALAN, TESIS_DURUM, TUR } from '@/lib/sabitler';
import { AyrintiPanel, Bolum } from '@/layout/Sayfa';
import { Dugme, IkonDugme, Metin, Rozet, Sekmeler, TurIsaret, BosDurum, Iskelet } from '@/ui/temel';
import { AcilirMenu, useOnay } from '@/ui/katman';
import { BildirimQrPenceresi, bildirimAdresi } from '@/ui/BildirimQr';
import { Harita } from '@/ui/harita';
import { HatCizimi } from './HatCizimi';
import { ProjeYukle } from './ProjeYukle';
import { KoordinatPenceresi } from '../harita/KoordinatPenceresi';
import { CizgiGrafik } from '@/ui/grafik';
import { useFotolar, useVeri, useYaz, VeriHatasi } from '@/data/sorgular';
import { useQueryClient } from '@tanstack/react-query';
import { kipOku } from '@/lib/kip';
import { kaynak } from '@/data/kaynak';
import { FOTO_BELLEKTE, fotoKuyrugaEkle } from '@/data/fotoKuyruk';
import { kucult } from '@/lib/sunucu';
import { iyimserNot } from '@/data/kuyruk';
import { useOturum } from '@/data/oturum';
import { alanDegeri, doluluk, doluMu } from '@/ortak/tesis';
import { goreli, koordinat, sayi, tarih } from '@/lib/bicim';
import { useKayitBildir } from '@/ortak/kaydet';
import { useBildir } from '@/ui/katman';
import { yer } from '@/ortak/ariza';
import { useParam } from '@/ortak/param';
import { TesisFormu } from './TesisFormu';
import { BakimSekmesi } from './BakimSekmesi';
import { bakimKayitlari, bakimNotuMu } from '@/ortak/bakim';
import { modulAcik } from '@/ortak/ayarlar';
import { ArizaFormu } from '../isler/ArizaFormu';
import { BaglantiBolumu } from './BaglantiBolumu';

type Sekme = 'bilgi' | 'ariza' | 'olcum' | 'not' | 'bakim' | 'foto' | 'gecmis';
const deger = (v: unknown, tip: string) => (tip === 'evet' ? (v ? 'Var' : 'Yok') : tip === 'tarih' ? tarih(String(v)) : String(v));

/** kisa: haritada açılır; küçük harita gösterilmez, yalnız ilk bölümler görünür (kart haritayı kapatmasın) */
export function TesisAyrinti({ tesis: t, kapat, kisa, haritadaBagla }: { tesis: Tesis; kapat: () => void; kisa?: boolean; haritadaBagla?: () => void }) {
  const [tumu, setTumu] = useState(!kisa);
  const [sekmeP, setSekmeP] = useParam('sekme', 'bilgi');
  const [fotoBekle, setFotoBekle] = useState(0);
  const qc = useQueryClient();
  const sekme = sekmeP as Sekme; const setSekme = (v: Sekme) => setSekmeP(v);
  const [bosGoster, setBosGoster] = useState(false);
  const [duzenle, setDuzenle] = useState(false);
  const [arizaAc, setArizaAc] = useState(false);
  const [notMetni, setNot] = useState('');
  const { yetki, kullanici } = useOturum();
  const git = useNavigate();
  const bildir = useBildir();
  const kb = useKayitBildir();
  const arizalar = useVeri('arizalar');
  const denemeler = useVeri('denemeler', { enabled: t.tur === 'kuyu' });
  const notlar = useVeri('notlar');
  const fotolar = useFotolar(sekme === 'foto' ? t.dbId : null);
  const notYaz = useYaz((m: string) => kaynak().notEkle(t.dbId!, m, kullanici?.ad || ''), ['notlar'], m => { const a = { tesisDbId: t.dbId!, metin: m, yazan: kullanici?.ad || '' }; return { is: { tur: 'not', arg: a }, aciklama: `${t.kod} notu`, iyimser: iyimserNot(a) }; });
  const benimAriza = useMemo(() => (arizalar.data || []).filter(f => f.tesisDbId === t.dbId).sort((a, b) => String(b.acildi).localeCompare(String(a.acildi))), [arizalar.data, t.dbId]);
  const benimOlcum = useMemo(() => (denemeler.data || []).filter(d => d.tesisDbId === t.dbId).sort((a, b) => a.tarih.localeCompare(b.tarih)), [denemeler.data, t.dbId]);
  const tumNot = useMemo(() => (notlar.data || []).filter(n => n.tesisDbId === t.dbId), [notlar.data, t.dbId]);
  const benimNot = useMemo(() => tumNot.filter(n => !bakimNotuMu(n.metin)), [tumNot]);
  const benimBakim = useMemo(() => bakimKayitlari(tumNot), [tumNot]);
  const kurum = useVeri('kurum');
  const bakimAcik = modulAcik(kurum.data?.modul, 'bakim');
  const dl = doluluk(t);
  const acikAriza = benimAriza.filter(f => !['cozuldu', 'iptal'].includes(f.durum)).length;
  const yazabilir = yetki('write') && t.yazilabilir;

  const sekmeler = [
    { id: 'bilgi' as const, ad: 'Bilgi' },
    { id: 'ariza' as const, ad: 'Arızalar', say: benimAriza.length || undefined },
    ...(t.tur === 'kuyu' ? [{ id: 'olcum' as const, ad: 'Ölçümler', say: benimOlcum.length || undefined }] : []),
    ...(bakimAcik ? [{ id: 'bakim' as const, ad: 'Bakım', say: benimBakim.length || undefined }] : []),
    { id: 'not' as const, ad: 'Notlar', say: benimNot.length || undefined },
    { id: 'foto' as const, ad: 'Fotoğraflar', say: t.foto || undefined },
    { id: 'gecmis' as const, ad: 'Geçmiş' }
  ];
  const notGonder = async () => {
    if (!notMetni.trim() || !t.dbId) return;
    try { const d = await notYaz.mutateAsync(notMetni.trim()); setNot(''); kb.basari('Not eklendi.', d); } catch (e) { kb.hata(e); }
  };
  const [hatAc, setHatAc] = useState(false);
  const [koordAc, setKoordAc] = useState(false);
  const hatV = useVeri('hatlar');
  const hatlarim = useMemo(() => (hatV.data || []).filter(h => h.tesisDbId === t.dbId), [hatV.data, t.dbId]);
  const yolTarifi = t.lat != null ? `https://www.google.com/maps/dir/?api=1&destination=${t.lat},${t.lon}` : null;

  const onayla = useOnay();
  const [qrAc, setQrAc] = useState(false);
  const [projeAc, setProjeAc] = useState(false);
  const silYaz = useYaz((x: Tesis) => kaynak().tesisSil(x), ['tesisler', 'cop']);
  const sil = async () => {
    if (!t.dbId) { bildir({ ton: 'uyari', metin: `${t.kod} henüz sunucuya yazılmadı (internet bekleniyor). Yazılınca silebilirsiniz; bekleyen kayıtlar üst çubukta görünür.` }); return; }
    if (acikAriza > 0) { bildir({ ton: 'uyari', metin: `${t.kod} tesisinde ${acikAriza} açık arıza var. Önce arızayı kapatın ya da iptal edin.` }); return; }
    if (!(await onayla({ baslik: `${t.kod} silinsin mi?`, metin: `${TUR[t.tur].tam} · ${t.koy || '—'} · ${t.ilce}. Kayıt listelerden kalkar; 30 gün içinde Yönetim › Çöp kutusundan geri alınabilir. Arıza ve fotoğraf geçmişi silinmez.`, evet: 'Sil', tehlike: true }))) return;
    try { await silYaz.mutateAsync(t); bildir({ ton: 'ok', metin: `${t.kod} çöpe atıldı. 30 gün içinde geri alabilirsiniz.` }); kapat(); } catch (e) { kb.hata(e); }
  };
  return (
    <AyrintiPanel etiket={`${t.kod} ayrıntısı`} kapat={kapat} ikon={<TurIsaret tur={t.tur} buyuk />}
      baslik={t.kod} alt={`${TUR[t.tur].tam} · ${t.koy || '—'} · ${t.ilce}`}
      rozetler={<><Rozet ton={TESIS_DURUM[t.durum].ton}>{TESIS_DURUM[t.durum].ad}</Rozet>{acikAriza > 0 && <Rozet ton="tehlike">{acikAriza} açık arıza</Rozet>}{t.konumYaklasik && <Rozet ton="uyari">Konum yaklaşık</Rozet>}</>}
      eylemler={<>
        {yazabilir && <Dugme boy="kucuk" ikon={<Pencil />} onClick={() => setDuzenle(true)}>Düzenle</Dugme>}
        {yetki('arizaAc') && <Dugme boy="kucuk" ikon={<AlertTriangle />} onClick={() => setArizaAc(true)}>Arıza aç</Dugme>}
        {t.lat != null && <Dugme boy="kucuk" ikon={<MapPin />} onClick={() => git(`/harita?sec=${t.id}`)}>Haritada</Dugme>}
        {yetki('sil') && <Dugme boy="kucuk" tur="tehlike-cizgi" ikon={<Trash2 />} yukleniyor={silYaz.isPending} onClick={sil}>Sil</Dugme>}
        <AcilirMenu sag tetik={ac => <IkonDugme etiket="Diğer işlemler" kucuk onClick={ac}><MoreHorizontal /></IkonDugme>} ogeler={[
          ...(yetki('create') && t.dbId ? [{ ad: 'Hat çiz / düzenle', ikon: <Route />, tik: () => setHatAc(true) }, { ad: 'Şebeke projesi yükle (çizim + hesap tablosu)', ikon: <FileUp />, tik: () => setProjeAc(true) }] : []),
          ...(t.lat != null ? [{ ad: 'Koordinatı dönüştür (ITRF96, ED50…)', ikon: <Compass />, tik: () => setKoordAc(true) }] : []),
          ...(yolTarifi ? [{ ad: 'Yol tarifi al', ikon: <Navigation />, tik: () => window.open(yolTarifi, '_blank', 'noopener') }] : []),
          { ad: 'Bildirim QR kodu (etiket)', ikon: <QrCode />, tik: () => setQrAc(true) },
          { ad: 'Kodu kopyala', ikon: <Copy />, tik: () => { navigator.clipboard?.writeText(t.kod); bildir({ ton: 'ok', metin: 'Kod kopyalandı.' }); } },
          { ad: 'Paylaş', ikon: <Send />, tik: () => { const u = `${location.origin}/yeni/envanter?sec=${t.id}`; (navigator.share ? navigator.share({ title: t.kod, url: u }) : navigator.clipboard?.writeText(u))?.catch?.(() => {}); } },
          { ad: 'Kartı yazdır', ikon: <Printer />, tik: () => { document.body.classList.add('kart-yazdir'); window.print(); setTimeout(() => document.body.classList.remove('kart-yazdir'), 500); } },
          ...(yetki('sil') ? ['ayrac' as const, { ad: 'Sil (çöp kutusuna at)', ikon: <Trash2 />, tehlike: true, tik: sil }] : [])
        ]} />
      </>}
      sekmeler={<Sekmeler etiket="Tesis bölümleri" sekmeler={sekmeler} secili={sekme} degis={setSekme} />}>

      {sekme === 'bilgi' && <>
        <div className="ozet-kutular">
          {TEMEL_ALAN[t.tur].map(k => {
            const tanim = ALANLAR[t.tur].flatMap(([, a]) => a).find(a => a[0] === k);
            const v = alanDegeri(t, k);
            return tanim ? <div key={k} className="ozet-kutu"><span>{tanim[1]}</span><b className={doluMu(v) ? 'sayi' : 'bos'}>{doluMu(v) ? `${deger(v, tanim[3])}${tanim[2] ? ' ' + tanim[2] : ''}` : '—'}</b></div> : null;
          })}
        </div>
        <div className="doluluk">
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--fs-xs)', color: 'var(--fg-3)', marginBottom: 6 }}><span>Bilgi doluluğu</span><span className="sayi">{dl.dolu}/{dl.toplam} alan</span></div>
          <div className="ilerleme"><span style={{ width: `${dl.oran * 100}%`, background: dl.oran > .7 ? 'var(--ok)' : dl.oran > .3 ? 'var(--warn)' : 'var(--danger)' }} /></div>
        </div>
        {t.lat != null && !kisa && <div className="mini-harita"><Harita kucuk tesisler={[t]} hatlar={hatlarim} secili={t.id} odak={{ lat: t.lat, lon: t.lon!, z: 15 }} etiket={`${t.kod} konumu`} /></div>}
        {(hatlarim.length > 0 || (yetki('create') && t.dbId)) && <div className="satir-bilgi"><Route size={15} aria-hidden /><span>{hatlarim.length ? `${hatlarim.length} hat çizili` : 'Bu tesise bağlı hat çizilmemiş'}</span>{yetki('create') && t.dbId && <Dugme boy="kucuk" onClick={() => setHatAc(true)}>{hatlarim.length ? 'Hatları düzenle' : 'Hat çiz'}</Dugme>}</div>}
        <BaglantiBolumu t={t} yazabilir={yazabilir && !!t.dbId} haritadaBagla={yazabilir && t.dbId ? haritadaBagla : undefined} />
        <dl className="ozellik-liste">
          <dt>Koordinat</dt><dd className="mono">{koordinat(t.lat, t.lon)}</dd>
          <dt>Kaynak</dt><dd>{t.kaynak || '—'}</dd>
          {t.barkod && <><dt>Barkod</dt><dd className="mono">{t.barkod}</dd></>}
        </dl>
        {(() => { let sayac = 0; return ALANLAR[t.tur].map(([g, alanlar]) => {
          const gorunen = alanlar.filter(([k]) => bosGoster || doluMu(alanDegeri(t, k)));
          if (!gorunen.length) return null;
          if (!tumu && ++sayac > 2) return null;
          return (
            <Bolum key={g} baslik={g} say={alanlar.filter(([k]) => doluMu(alanDegeri(t, k))).length}>
              <dl className="ozellik-liste">{gorunen.map(([k, ad, birim, tip]) => { const v = alanDegeri(t, k); return (
                <div key={k} style={{ display: 'contents' }}><dt>{ad}</dt><dd className={doluMu(v) ? undefined : 'bos'}>{doluMu(v) ? `${deger(v, tip)}${birim ? ' ' + birim : ''}` : 'Girilmemiş'}</dd></div>); })}</dl>
            </Bolum>);
        }); })()}
        {tumu
          ? <Dugme tur="sade" boy="kucuk" ikon={bosGoster ? <EyeOff /> : <Eye />} onClick={() => setBosGoster(!bosGoster)}>{bosGoster ? 'Boş alanları gizle' : `Boş alanları da göster (${dl.toplam - dl.dolu})`}</Dugme>
          : <Dugme tur="sade" boy="kucuk" ikon={<Eye />} onClick={() => setTumu(true)}>Tüm bilgileri göster</Dugme>}
      </>}

      {sekme === 'ariza' && (benimAriza.length ? (
        <div className="liste-sade">{benimAriza.map(f => (
          <button key={f.id} className="liste-sade__oge" onClick={() => git(`/isler?gorunum=liste&sec=${f.id}`)}>
            <span style={{ flex: 1 }}><b>{f.tur}</b><small>{f.no} · açıldı {tarih(f.acildi)}{f.kapandi ? ` · kapandı ${tarih(f.kapandi)}` : ''} · {f.ekip || 'Ekip yok'}</small></span>
            <Rozet ton={ARIZA_DURUM[f.durum].ton}>{ARIZA_DURUM[f.durum].ad}</Rozet>
          </button>))}</div>
      ) : <BosDurum ikon={<AlertTriangle />} baslik="Arıza kaydı yok" aciklama="Bu tesiste açılmış arıza bulunmuyor." eylem={yetki('arizaAc') ? <Dugme boy="kucuk" onClick={() => setArizaAc(true)}>Arıza aç</Dugme> : undefined} />)}

      {sekme === 'olcum' && (denemeler.isLoading ? <Iskelet y={160} /> : benimOlcum.length ? <>
        <Bolum baslik="Debi (L/s)"><CizgiGrafik noktalar={benimOlcum.map(d => ({ x: tarih(d.tarih).slice(0, 5) + '.' + d.tarih.slice(2, 4), y: d.debi ?? 0 }))} birim=" L/s" etiket="Debi ölçümleri" /></Bolum>
        <Bolum baslik="Seviyeler (m)"><CizgiGrafik renk="var(--t-depo)" noktalar={benimOlcum.map(d => ({ x: d.tarih.slice(5), y: d.dinamik ?? 0 }))} birim=" m" etiket="Dinamik seviye" yukseklik={140} /></Bolum>
        <dl className="ozellik-liste">{benimOlcum.slice().reverse().map(d => <div key={d.id} style={{ display: 'contents' }}><dt>{tarih(d.tarih)}</dt><dd className="sayi">Debi {sayi(d.debi, 1)} L/s · Statik {sayi(d.statik, 1)} m · Dinamik {sayi(d.dinamik, 1)} m{d.ozgulDebi ? ` · Özgül ${sayi(d.ozgulDebi, 2)}` : ''}</dd></div>)}</dl>
      </> : <BosDurum ikon={<AlertTriangle />} baslik="Ölçüm yok" aciklama="Bu kuyuda pompa deneme (debi/seviye) ölçümü girilmemiş." />)}

      {sekme === 'bakim' && <BakimSekmesi tesis={t} kayitlar={benimBakim} yazabilir={yazabilir && !!t.dbId} />}

      {sekme === 'not' && <>
        {yetki('foto') && t.dbId && (
          <div className="not-yaz">
            <Metin value={notMetni} onChange={e => setNot(e.target.value)} placeholder="Sahada ne gördünüz? (ör. pano kapağı kilitlendi)" rows={2} aria-label="Yeni saha notu" />
            <Dugme tur="ana" boy="kucuk" ikon={<MessageSquarePlus />} onClick={notGonder} yukleniyor={notYaz.isPending} disabled={!notMetni.trim()}>Not ekle</Dugme>
          </div>)}
        {benimNot.length ? <ol className="zaman-cizgisi">{benimNot.map(n => <li key={n.id}><b>{n.yazan}</b><span>{goreli(n.yazildi)}</span><p>{n.metin}</p></li>)}</ol>
          : <BosDurum ikon={<MessageSquarePlus />} baslik="Henüz not yok" aciklama="Saha notları burada tarih sırasıyla görünür." />}
      </>}

      {sekme === 'foto' && yetki('foto') && (
        <div style={{ display: 'flex', gap: 'var(--s-2)', alignItems: 'center', flexWrap: 'wrap' }}>
          <label className="btn btn--ana" aria-disabled={fotoBekle > 0 || undefined}>
            <Camera size={16} aria-hidden /><span>{fotoBekle ? `${fotoBekle} fotoğraf yükleniyor…` : 'Fotoğraf ekle'}</span>
            <input type="file" accept="image/*" multiple hidden disabled={fotoBekle > 0} onChange={async e => {
              const dosyalar = [...(e.target.files || [])]; e.target.value = '';
              if (!dosyalar.length) return;
              setFotoBekle(dosyalar.length);
              let tamam = 0, sirada = 0;
              // İnternet yoksa fotoğraf bu cihazda bekler; bağlantı gelince kendiliğinden gönderilir
              let bellekte = false;
              const sirala = async (d: Blob) => { const k = await kucult(d); if (!(await fotoKuyrugaEkle(k.blob, { dbId: t.dbId!, kod: t.kod }, '')).kalici) bellekte = true; sirada++; };
              for (const d of dosyalar) {
                try {
                  if (kipOku() === 'canli' && navigator.onLine === false) await sirala(d);
                  else {
                    const r = await kaynak().fotoYukle(d, { dbId: t.dbId!, kod: t.kod }, '');
                    if (r.ok) tamam++; else if (r.cevrimdisi && kipOku() === 'canli') await sirala(d); else { kb.hata(new VeriHatasi(r.err, !!r.cevrimdisi, !!r.salt)); break; }
                  }
                } catch { kb.hata(new VeriHatasi('Fotoğraf okunamadı; başka bir kare deneyin.')); break; }
                setFotoBekle(x => x - 1);
              }
              if (bellekte) kb.hata(new VeriHatasi(FOTO_BELLEKTE));
              else if (sirada) kb.basari(`${sirada} fotoğraf bu cihazda saklandı; internet gelince gönderilecek.`);
              if (tamam) { kb.basari(`${tamam} fotoğraf eklendi.`); qc.invalidateQueries({ queryKey: [kipOku(), 'foto', t.dbId] }); }
              setFotoBekle(0);
            }} />
          </label>
          <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--fg-3)' }}>Telefonda kamera açılır. Fotoğraf küçültülerek yüklenir.</span>
        </div>)}
      {sekme === 'foto' && (fotolar.isLoading ? <div className="foto-izgara">{[1, 2, 3].map(i => <Iskelet key={i} y={110} r={10} />)}</div>
        : (fotolar.data?.length ? <div className="foto-izgara">{fotolar.data.map(f => <a key={f.id} href={f.url} target="_blank" rel="noopener"><img src={f.url} alt={f.aciklama || t.kod} loading="lazy" /><span>{tarih(f.yuklendi)}</span></a>)}</div>
          : <BosDurum ikon={<ImageOff />} baslik="Fotoğraf yok" aciklama={t.foto ? 'Fotoğraflar yüklenemedi; bağlantıyı kontrol edin.' : 'Bu tesise fotoğraf eklenmemiş.'} />))}

      {sekme === 'gecmis' && (
        <ol className="zaman-cizgisi">
          {t.guncellendi && <li><b>Son güncelleme</b><span>{tarih(t.guncellendi, true)}</span><p>{t.guncelleyen || '—'}</p></li>}
          {benimAriza.slice(0, 10).map(f => <li key={f.id}><b>Arıza: {f.tur}</b><span>{tarih(f.acildi, true)}</span><p>{f.no} · {ARIZA_DURUM[f.durum].ad} · {yer(f)}</p></li>)}
          {benimBakim.slice(0, 10).map(b => <li key={`b${b.id}`}><b>Bakım</b><span>{tarih(b.tarih)}</span><p>{b.is}{b.ek ? ` · ${b.ek}` : ''}</p></li>)}
          {t.olusturuldu && <li><b>Kayıt açıldı</b><span>{tarih(t.olusturuldu, true)}</span><p>{t.olusturan || '—'} · {t.kaynak}</p></li>}
        </ol>)}

      <TesisFormu acik={duzenle} kapat={() => setDuzenle(false)} tesis={t} />
      <ArizaFormu acik={arizaAc} kapat={() => setArizaAc(false)} tesis={t} />
      {hatAc && <HatCizimi tesis={t} kapat={() => setHatAc(false)} />}
      {koordAc && t.lat != null && <KoordinatPenceresi baslangic={{ lat: t.lat, lon: t.lon!, ad: t.kod }} kapat={() => setKoordAc(false)} />}
    {projeAc && <ProjeYukle tesis={t} kapat={() => setProjeAc(false)} />}
    {qrAc && <BildirimQrPenceresi adres={bildirimAdresi({ koy: t.koy, ilce: t.ilce, tesis: t.kod })} baslik={t.kod} alt={`${TUR[t.tur].tam} · ${t.koy || ''} · ${t.ilce}`} kapat={() => setQrAc(false)} />}
    </AyrintiPanel>
  );
}
