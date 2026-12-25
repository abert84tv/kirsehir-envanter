// Arıza ayrıntısı: iş akışı düğmeleri (rol ve duruma göre), bilgi, yer, geçmiş.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pencil, MapPin, Navigation, Clock, Users, CheckCircle2, ArrowRightCircle, Printer, Repeat, ImageOff, Recycle } from 'lucide-react';
import type { Ariza } from '@/lib/tipler';
import { ARIZA_DURUM, ARIZA_GRUP, IS_ASAMA, ONCELIK, TUR } from '@/lib/sabitler';
import { AyrintiPanel, Bolum } from '@/layout/Sayfa';
import { Alan, BosDurum, Dugme, Rozet, Secim, Sekmeler, Serit, TurIsaret, Iskelet } from '@/ui/temel';
import { Pencere, useOnay } from '@/ui/katman';
import { Harita } from '@/ui/harita';
import { useVeri, useYaz, kuyruktaMi } from '@/data/sorgular';
import { kaynak } from '@/data/kaynak';
import { iyimserAriza } from '@/data/kuyruk';
import { useOturum } from '@/data/oturum';
import { grupKodlari } from '@/koy3b/ag';
import { useKayitBildir } from '@/ortak/kaydet';
import { SIRADAKI, GECISLER, asama, slaDurum, yer, type Gecis } from '@/ortak/ariza';
import { goreli, koordinat, sayi, tarih } from '@/lib/bicim';
import { ArizaFormu } from './ArizaFormu';
import { AsamaFotoDugme, BeklemePenceresi, KapanisPenceresi, useAsamaSay } from './Kapanis';
import { ASAMA_AD, ekipDurumu, fotoAsama, hurdaOku, tekrarEden, tutanakHazirla, tutanakHtml, zimmetEksik } from '@/ortak/saha';
import { modulAcik, modulEtkin } from '@/ortak/ayarlar';
import { useParam } from '@/ortak/param';
import { useQueryClient } from '@tanstack/react-query';
import { kipOku } from '@/lib/kip';
import { arizaMesajTuru, arizaTalepBildir } from '@/data/talepMesaj';
import { konumAlinsinMi, noktaAl } from '@/ortak/konum';
import { useEkran } from '@/ui/ekran';
import { AlertTriangle } from 'lucide-react';

export function ArizaAyrinti({ ariza: f, kapat }: { ariza: Ariza; kapat: () => void }) {
  const [sekme, setSekme] = useState<'bilgi' | 'foto' | 'gecmis'>('bilgi');
  const [kapanis, setKapanis] = useState(false);
  const [bekleme, setBekleme] = useState(false);
  const [, setSec] = useParam('sec');
  const qc = useQueryClient();
  const [duzenle, setDuzenle] = useState(false);
  const [ekipSor, setEkipSor] = useState<Gecis | null>(null);
  const [ekip, setEkip] = useState(f.ekip);
  const { telefon } = useEkran();
  const [konumBekle, setKonumBekle] = useState(false);
  const { yetki, kullanici, sayfa: sayfaYetki } = useOturum();
  const onay = useOnay();
  const kb = useKayitBildir();
  const git = useNavigate();
  const tesisler = useVeri('tesisler');
  const kurum = useVeri('kurum');
  const tumAriza = useVeri('arizalar');
  const say = useAsamaSay(f);
  const kanit = modulAcik(kurum.data?.modul, 'kanit');
  const tekrar = tekrarEden(tumAriza.data || [], f.tesisDbId, f.id);
  const hurda = hurdaOku(f.aciklama);
  const aciklama = (f.aciklama || '').split('\n').filter(x => !x.startsWith('Sökülen hurda: ')).join('\n');
  const ekipBilgi = (ad: string) => ekipDurumu((kurum.data?.ekip || []).find(e => e.ad === ad), kurum.data?.personel || [], tumAriza.data || []);
  const secEkip = ekipBilgi(ekip);
  const yaz = useYaz((x: Ariza) => kaynak().arizaKaydet(x), ['arizalar'], x => ({ is: { tur: 'ariza', arg: x }, aciklama: `${x.no} · ${ARIZA_DURUM[x.durum].ad}`, iyimser: iyimserAriza(x) }));
  const t = tesisler.data?.find(x => x.dbId === f.tesisDbId) || null;
  // bağlı bir su ağındaki tesisin arızasından tek dokunuşla 3B haritaya (sayfa yetkisi açıksa)
  const uc3 = !!t && sayfaYetki('koy3b') !== 'yok' && modulEtkin(kurum.data?.modul, 'koy3b') && !!grupKodlari(tesisler.data || [], t.kod);
  const konum = f.nokta || (t?.lat != null ? { lat: t.lat, lon: t.lon! } : null);
  const sla = slaDurum(f);
  const gecisler = (GECISLER[f.durum] || []).filter(g => yetki(g.yetki) && f.yazilabilir);
  const asamaNo = f.durum === 'cozuldu' ? IS_ASAMA.length : IS_ASAMA.findIndex(a => a.id === asama(f));

  const konumluKaydet = async () => {
    setKonumBekle(true); const n = await noktaAl(); setKonumBekle(false);
    if (!n) return kb.hata('Konum alınamadı. Açık alanda, konum izni açıkken yeniden deneyin.');
    await kaydet({ ...f, ...n }, `${f.no}: arıza noktası kaydedildi (±${n.noktaDogruluk} m)`);
  };
  const kaydet = async (yeni: Ariza, mesaj: string) => {
    // Ekip telefonla sahadayken arızanın yeri kendiliğinden yazılır; haritada ve tesis kartında görünür
    if (telefon && konumAlinsinMi(f, yeni.durum)) {
      setKonumBekle(true); const n = await noktaAl(); setKonumBekle(false);
      if (n) yeni = { ...yeni, ...n };
    }
    try {
      const d = await yaz.mutateAsync(yeni);
      // Liste yeniden gelene kadar ekranda yeni hâli görünsün; hızlı arka arkaya basışta eski kayıt (ör. eski ekip) geri yazılmasın
      if (!kuyruktaMi(d)) qc.setQueryData<Ariza[]>([kipOku(), 'arizalar'], l => l?.map(x => (x.id === yeni.id ? yeni : x)));
      // Talepten açılan işte talep sahibine "işe başlandı" / "iş bitti" mesajı (ayarlarda açıksa)
      const tur = arizaMesajTuru(f.durum, yeni.durum);
      const mesajSay = tur && !kuyruktaMi(d) ? await arizaTalepBildir(yeni, tur, kurum.data, kullanici?.ad || '').catch(() => 0) : 0;
      if (mesajSay) void qc.invalidateQueries({ queryKey: [kipOku(), 'kurum'] });
      kb.basari(mesajSay ? `${mesaj} Talep sahibine bilgi mesajı hazırlandı.` : mesaj, d); setEkipSor(null); setKapanis(false); setBekleme(false); return true;
    }
    catch (e) { kb.hata(e); return false; }
  };
  const uygula = async (g: Gecis, yeniEkip?: string) => {
    // İş bitti: kanıt ve malzeme penceresi; beklemeye al: neden sorulur
    if (g.hedef === 'kontrol' && f.durum === 'sahada') return setKapanis(true);
    if (g.hedef === 'bekleme') return setBekleme(true);
    if (g.tehlike && !(await onay({ baslik: `${f.no}: ${g.ad}`, metin: 'Bu arıza kaydı iptal edilecek. İsterseniz sonra “Yeniden aç” ile geri açabilirsiniz.', evet: g.ad, tehlike: true }))) return;
    if (g.hedef === 'cozuldu') {
      const eksik = zimmetEksik(f, kurum.data);
      if (eksik.length && !(await onay({ baslik: `${f.no}: zimmette yeterli malzeme yok`, metin: `${eksik.map(x => `${x.ad}: ${x.gerek} gerekiyor, ${f.ekip} zimmetinde ${x.elde}`).join('; ')}. Kapatırsanız bu malzemeler stoktan düşülemez; önce ambardan ekibe zimmet verin.`, evet: 'Yine de kapat', tehlike: true }))) return;
    }
    if (g.ekipIster && yeniEkip) {
      const d = ekipBilgi(yeniEkip);
      if (d && !d.uygun && !(await onay({ baslik: `${yeniEkip} bugün çalışmıyor`, metin: d.uyari || '', evet: 'Yine de ata', tehlike: true }))) return;
    }
    const simdi = new Date().toISOString();
    const devir = g.ekipIster && f.ekip && yeniEkip && yeniEkip !== f.ekip && !['acik', 'yeniden'].includes(f.durum);
    const yeni: Ariza = { ...f, durum: g.hedef, ekip: yeniEkip ?? f.ekip,
      ...(devir ? { aciklama: [f.aciklama, `Devir: ${f.ekip} → ${yeniEkip} (${new Date().toLocaleDateString('tr-TR')})`].filter(Boolean).join('\n') } : {}),
      ...(g.hedef === 'cozuldu' || g.hedef === 'iptal' ? { kapatan: kullanici?.ad || '', kapandi: simdi } : {}), ...(g.hedef === 'yeniden' ? { kapatan: null, kapandi: null } : {}) };
    await kaydet(yeni, devir ? `${f.no}: ${yeniEkip} ekibine devredildi` : `${f.no}: ${ARIZA_DURUM[g.hedef].ad}`);
  };
  const beklet = async (neden: string) => {
    if (!(await kaydet({ ...f, durum: 'bekleme' }, `${f.no}: beklemeye alındı`))) return;
    if (f.dbId) { const r = await kaynak().arizaEkKaydet(f.dbId, { ...f.ek, beklemeNeden: neden, beklemeBas: new Date().toISOString(), slaGun: f.ek?.slaGun ?? null, anaId: f.ek?.anaId ?? null, planli: f.ek?.planli ?? null }); if (!r.ok) kb.hata(r.err); else qc.invalidateQueries({ queryKey: [kipOku(), 'arizalar'] }); }
  };
  const tutanakAc = () => {
    const tarihi = (f.kapandi || f.acildi || new Date().toISOString()).slice(0, 10);
    const t = tutanakHazirla([f], kurum.data, f.ekip, tarihi, tarihi, x => [yer(x), x.tesisKod].filter(Boolean).join(' · '));
    const w = window.open('', '_blank'); if (!w) return kb.hata('Tarayıcı yeni pencereyi engelledi; açılır pencerelere izin verin.');
    w.document.write(tutanakHtml(t)); w.document.close();
  };
  return (
    <AyrintiPanel etiket={`${f.no} ayrıntısı`} kapat={kapat}
      ikon={t ? <TurIsaret tur={t.tur} buyuk /> : <span className="tur-isaret tur-isaret--buyuk" style={{ ['--tc' as string]: 'var(--danger)' }}><AlertTriangle /></span>}
      baslik={f.tur} alt={`${f.no} · ${yer(f)}`}
      rozetler={<><Rozet ton={ARIZA_DURUM[f.durum].ton}>{ARIZA_DURUM[f.durum].ad}</Rozet><Rozet ton={ONCELIK[f.oncelik]?.ton || 'notr'} noktasiz>{f.oncelik}</Rozet>{sla.gecikti && <Rozet ton="tehlike">Hedef süre aşıldı</Rozet>}</>}
      eylemler={<>
        {gecisler.map(g => <Dugme key={g.hedef + g.ad} boy="kucuk" tur={g.ana ? 'ana' : g.tehlike ? 'tehlike-cizgi' : 'varsayilan'} yukleniyor={konumBekle || (yaz.isPending && yaz.variables?.durum === g.hedef)}
          onClick={() => (g.ekipIster ? (setEkip(f.ekip), setEkipSor(g)) : uygula(g))}>{g.ad}</Dugme>)}
        {yetki('write') && f.yazilabilir && <Dugme boy="kucuk" tur="sade" ikon={<Pencil />} onClick={() => setDuzenle(true)}>Düzenle</Dugme>}
        {(f.malzeme.length > 0 || hurda.length > 0) && <Dugme boy="kucuk" tur="sade" ikon={<Printer />} onClick={tutanakAc}>Tutanak</Dugme>}
      </>}
      sekmeler={<Sekmeler etiket="Arıza bölümleri" secili={sekme} degis={setSekme} sekmeler={[{ id: 'bilgi', ad: 'Bilgi' }, { id: 'foto', ad: 'Fotoğraflar', say: (say.once + say.sonra) || undefined }, { id: 'gecmis', ad: 'Geçmiş' }]} />}>
      {sekme === 'bilgi' && <>
        <ol className="asama-cizgisi" aria-label="İş aşaması">
          {IS_ASAMA.map((a, i) => <li key={a.id} data-durum={f.durum === 'iptal' ? 'iptal' : i < asamaNo ? 'gecti' : i === asamaNo ? 'simdi' : 'gelecek'}><span className="nokta">{i < asamaNo ? <CheckCircle2 size={14} /> : i + 1}</span><span>{a.ad}</span></li>)}
        </ol>
        {SIRADAKI[f.durum] && <p className="siradaki" role="status"><ArrowRightCircle size={16} aria-hidden /><span><b>{gecisler.some(g => g.ana) ? 'Sıra sizde: ' : 'Sıradaki adım: '}</b>{gecisler.some(g => g.ana) ? `yukarıdaki “${gecisler.find(g => g.ana)!.ad}” düğmesine basın.` : SIRADAKI[f.durum]}</span></p>}
        {f.durum === 'sahada' && yetki('write') && f.yazilabilir && kanit && !say.once && <Serit ton="uyari">İşe başlamadan önce öncesi fotoğrafını çekin; kapanışta sonrası fotoğrafı da istenir.<div style={{ marginTop: 8 }}><AsamaFotoDugme f={f} tesis={t} asama="once" say={say.once} /></div></Serit>}
        {tekrar.length > 0 && <Serit ton="uyari" ikon={<Repeat size={18} />}>Bu tesiste son 90 günde {tekrar.length} arıza daha var: {tekrar.slice(0, 3).map((x, i) => <span key={x.id}>{i ? ', ' : ''}<button type="button" className="baglanti-dugme" onClick={() => setSec(x.id)}>{x.no} {x.tur}</button></span>)}{tekrar.length > 3 ? '…' : ''}. Kalıcı çözüm gerekebilir.</Serit>}
        {aciklama && <p className="alinti" style={{ whiteSpace: 'pre-line' }}>{aciklama}</p>}
        <dl className="ozellik-liste">
          <dt>Grup</dt><dd>{ARIZA_GRUP[f.grup || '']?.ad || '—'}</dd>
          <dt>Tesis</dt><dd>{t ? <><button className="baglanti-dugme" onClick={() => git(`/envanter?sec=${t.id}`)}>{t.kod} · {TUR[t.tur].ad}</button>{uc3 && <> · <button className="baglanti-dugme" onClick={() => git(`/koy-3b?tesis=${encodeURIComponent(t.kod)}`)}>3B'de aç</button></>}</> : f.tesisKod || 'Şebeke (tesis yok)'}</dd>
          <dt>Yer</dt><dd>{yer(f) || '—'}</dd>
          <dt>Ekip</dt><dd className={f.ekip ? undefined : 'bos'}>{f.ekip || 'Atanmadı'}</dd>
          <dt>Açan</dt><dd>{f.acan || '—'} · {tarih(f.acildi, true)}</dd>
          {f.ek?.slaGun != null && <><dt>Hedef süre</dt><dd>{f.ek.slaGun} gün {sla.kalanGun != null && (sla.gecikti ? <Rozet ton="tehlike">{-sla.kalanGun} gün gecikti</Rozet> : <Rozet ton="ok">{sla.kalanGun} gün kaldı</Rozet>)}</dd></>}
          {f.ek?.beklemeNeden && f.durum === 'bekleme' && <><dt>Bekleme nedeni</dt><dd>{f.ek.beklemeNeden}</dd></>}
          {f.kapandi && <><dt>Kapatan</dt><dd>{f.kapatan} · {tarih(f.kapandi, true)}</dd></>}
          {f.maliyet != null && <><dt>Maliyet</dt><dd className="sayi">{sayi(f.maliyet)} ₺</dd></>}
        </dl>
        {f.malzeme.length > 0 && <Bolum baslik="Kullanılan malzeme" say={f.malzeme.length}><dl className="ozellik-liste">{f.malzeme.map((m, i) => <div key={i} style={{ display: 'contents' }}><dt>{m.ad}</dt><dd className="sayi">{m.adet} {m.birim || ''}</dd></div>)}</dl>
          <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--fg-3)', marginTop: 4 }}>{f.durum === 'cozuldu' ? `${f.ekip} zimmetinden düşüldü.` : 'İş kapanınca ekip zimmetinden düşülür.'}</p></Bolum>}
        {hurda.length > 0 && <Bolum baslik="Sökülen malzeme (hurda)" say={hurda.length}><dl className="ozellik-liste">{hurda.map((m, i) => <div key={i} style={{ display: 'contents' }}><dt><Recycle size={13} aria-hidden /> {m.ad}</dt><dd className="sayi">{m.adet} {m.birim}</dd></div>)}</dl></Bolum>}
        {konum && <Bolum baslik="Yer" sag={<a className="btn btn--kucuk btn--sade" href={`https://www.google.com/maps/dir/?api=1&destination=${konum.lat},${konum.lon}`} target="_blank" rel="noopener"><Navigation size={14} /> Yol tarifi</a>}>
          <div className="mini-harita"><Harita kucuk tesisler={t ? [t] : []} arizalar={[f]} odak={{ lat: konum.lat, lon: konum.lon, z: 15 }} etiket="Arıza yeri" /></div>
          <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--fg-3)', marginTop: 6 }}><MapPin size={12} /> {koordinat(konum.lat, konum.lon)} {f.nokta ? '· sahada işaretlenen nokta' : '· tesis konumu'}</p>
          {telefon && !f.nokta && f.yazilabilir && yetki('write') && !['cozuldu', 'iptal'].includes(f.durum) && <Dugme boy="kucuk" ikon={<MapPin />} yukleniyor={konumBekle} onClick={konumluKaydet}>Arıza noktasını al</Dugme>}
        </Bolum>}
      </>}
      {sekme === 'foto' && <>
        {yetki('write') && f.yazilabilir && f.dbId && <div className="kapanis-fotolar"><AsamaFotoDugme f={f} tesis={t} asama="once" say={say.once} tam /><AsamaFotoDugme f={f} tesis={t} asama="sonra" say={say.sonra} tam /></div>}
        {say.fotolar.isLoading ? <div className="foto-izgara">{[1, 2].map(i => <Iskelet key={i} y={110} r={10} />)}</div>
          : say.fotolar.data?.length ? <div className="foto-izgara" style={{ marginTop: 'var(--s-3)' }}>{say.fotolar.data.map(p => { const a = fotoAsama(p.aciklama); return <a key={p.id} href={p.url} target="_blank" rel="noopener"><img src={p.url} alt={`${f.no} ${a ? ASAMA_AD[a] : ''}`} loading="lazy" />{a && <span className="foto-asama">{ASAMA_AD[a]}</span>}<span>{tarih(p.yuklendi)}</span></a>; })}</div>
          : <BosDurum ikon={<ImageOff />} baslik="Fotoğraf yok" aciklama="Ekip sahada işe başlamadan önce ve iş bitince fotoğraf çeker." />}
      </>}
      {sekme === 'gecmis' && (
        <ol className="zaman-cizgisi">
          {f.kapandi && <li><b>{f.durum === 'iptal' ? 'İptal edildi' : 'Kapatıldı'}</b><span>{tarih(f.kapandi, true)}</span><p>{f.kapatan}</p></li>}
          {!['acik', 'cozuldu', 'iptal'].includes(f.durum) && <li><b>Şu an: {ARIZA_DURUM[f.durum].ad}</b><span>{f.ekip}</span></li>}
          <li><b>Arıza açıldı</b><span>{tarih(f.acildi, true)} · {goreli(f.acildi)}</span><p>{f.acan}</p></li>
        </ol>)}
      <ArizaFormu acik={duzenle} kapat={() => setDuzenle(false)} ariza={f} />
      {kapanis && <KapanisPenceresi f={f} tesis={t} kanit={kanit} acik={kapanis} kapat={() => setKapanis(false)} yukleniyor={yaz.isPending || konumBekle} gonder={y => kaydet(y, `${f.no}: onaya gönderildi`)} />}
      <BeklemePenceresi f={f} acik={bekleme} kapat={() => setBekleme(false)} yukleniyor={yaz.isPending} sec={beklet} />
      <Pencere acik={!!ekipSor} kapat={() => setEkipSor(null)} baslik={`${f.no}: ${ekipSor?.ad || ''}`} ikon={<Users size={18} />}
        alt={<><Dugme onClick={() => setEkipSor(null)}>Vazgeç</Dugme><Dugme tur="ana" disabled={!ekip} yukleniyor={yaz.isPending} onClick={() => ekipSor && uygula(ekipSor, ekip)}>Ata</Dugme></>}>
        <Alan etiket="Ekip">{id => <Secim id={id} value={ekip} onChange={e => setEkip(e.target.value)}><option value="">Seçin…</option>{(kurum.data?.ekip || []).map(e => { const d = ekipBilgi(e.ad); return <option key={e.ad} value={e.ad}>{e.ad}{d ? ` · ${d.acikIs} açık iş${!d.uygun ? ' · bugün kimse yok' : d.yok.length ? ` · ${d.yok.length} kişi yok` : ''}` : ''}</option>; })}</Secim>}</Alan>
        {secEkip?.uyari && <div style={{ marginTop: 'var(--s-3)' }}><Serit ton={secEkip.uygun ? 'uyari' : 'tehlike'}>{secEkip.uyari}</Serit></div>}
        {secEkip && secEkip.uyeler.length > 0 && <div className="ekip-durum">{secEkip.uyeler.map(u => <span key={u.ad}><span>{u.ad}{u.sef ? ' (şef)' : ''}</span><Rozet ton={u.gorevde ? 'ok' : 'uyari'}>{u.durum}</Rozet></span>)}</div>}
        <p style={{ marginTop: 'var(--s-3)', fontSize: 'var(--fs-sm)', color: 'var(--fg-3)', display: 'flex', gap: 6 }}><Clock size={16} /> Ekip işi telefondaki “İşler” ekranında görür.</p>
      </Pencere>
    </AyrintiPanel>
  );
}
