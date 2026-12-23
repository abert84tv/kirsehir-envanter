// Yönetim: Windows "Ayarlar" gibi solda bölüm listesi, sağda içerik (telefonda liste → bölüm).
import { useMemo, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Users, Palette, History, Trash2, MapPinned, HardDrive, Info, ChevronRight, RotateCcw, Moon, Sun, MonitorSmartphone, ShieldCheck, Undo2 } from 'lucide-react';
import { Sayfa } from '@/layout/Sayfa';
import { useVeri, useYaz, onbellekTemizle } from '@/data/sorgular';
import { useOturum } from '@/data/oturum';
import { kaynak, denemeSifirla } from '@/data/kaynak';
import { VeriTablosu } from '@/ui/tablo';
import { AramaKutusu, Bolumlu, BosDurum, Dugme, ListeIskeleti, Rozet, Serit, Cip } from '@/ui/temel';
import { useOnay } from '@/ui/katman';
import { useTema, type Tema } from '@/layout/tema';
import { ROL_AD, TUR, type TesisTuru } from '@/lib/sabitler';
import { basHarfler, goreli, norm, tarih } from '@/lib/bicim';
import { useEkran } from '@/ui/ekran';
import { useKayitBildir } from '@/ortak/kaydet';
import type { CopOge } from '@/lib/tipler';
import { YERLESIM } from '@kok/koyler.js';
import { DISTRICTS, VILLAGES } from '@kok/kirsehir-data.js';
import { yazmaAcik } from '@/lib/kip';

const BOLUMLER = [
  { yol: 'kullanicilar', ad: 'Kullanıcılar ve yetkiler', ikon: Users, aciklama: 'Kim programa girebilir, rolü ne', yetki: 'admin' },
  { yol: 'denetim', ad: 'Denetim izi', ikon: History, aciklama: 'Kim neyi ne zaman değiştirdi' },
  { yol: 'cop', ad: 'Çöp kutusu', ikon: Trash2, aciklama: 'Silinenler 30 gün burada bekler' },
  { yol: 'koyler', ad: 'Köyler', ikon: MapPinned, aciklama: 'İlçe ve köy listesi, konumlar' },
  { yol: 'gorunum', ad: 'Görünüm', ikon: Palette, aciklama: 'Tema ve menü' },
  { yol: 'veri', ad: 'Veri ve önbellek', ikon: HardDrive, aciklama: 'Eşitleme, cihazdaki kopya, hata kaydı' },
  { yol: 'hakkinda', ad: 'Hakkında', ikon: Info, aciklama: 'Sürüm ve güvenlik notları' }
];
export default function Yonetim() {
  const { yetki } = useOturum();
  const { telefon } = useEkran();
  const yer = useLocation();
  const bolumler = BOLUMLER.filter(b => !b.yetki || yetki(b.yetki));
  const aktif = bolumler.find(b => yer.pathname.endsWith('/' + b.yol));
  const liste = (
    <nav className="ayar-liste" aria-label="Yönetim bölümleri">
      {bolumler.map(b => <NavLink key={b.yol} to={`/yonetim/${b.yol}`} className="ayar-oge" aria-current={aktif?.yol === b.yol ? 'page' : undefined}><b.ikon aria-hidden /><span><b>{b.ad}</b><small>{b.aciklama}</small></span><ChevronRight className="ok" aria-hidden /></NavLink>)}
    </nav>
  );
  if (telefon && !aktif) return <Sayfa baslik="Yönetim" dolgulu>{liste}</Sayfa>;
  return (
    <Sayfa baslik={aktif?.ad || 'Yönetim'} yol={[{ ad: 'Yönetim', to: '/yonetim' }]} dolgulu>
      <div className="ayar-duzen">
        {!telefon && liste}
        <div className="ayar-icerik">
          <Routes>
            <Route path="kullanicilar" element={<Kullanicilar />} />
            <Route path="denetim" element={<DenetimIzi />} />
            <Route path="cop" element={<Cop />} />
            <Route path="koyler" element={<Koyler />} />
            <Route path="gorunum" element={<Gorunum />} />
            <Route path="veri" element={<Veri />} />
            <Route path="hakkinda" element={<Hakkinda />} />
            <Route path="*" element={telefon ? null : <Navigate to={bolumler[0].yol} replace />} />
          </Routes>
        </div>
      </div>
    </Sayfa>
  );
}

function Kullanicilar() {
  const k = useVeri('kullanicilar');
  const [q, setQ] = useState('');
  const l = (k.data || []).filter(u => !q || norm(`${u.ad} ${u.kullaniciAd} ${u.unvan}`).includes(norm(q)));
  return <div className="kart" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', minHeight: 400 }}>
    <div style={{ padding: 'var(--s-4)', display: 'flex', gap: 'var(--s-3)', alignItems: 'center', flexWrap: 'wrap' }}><AramaKutusu deger={q} degis={setQ} yer="Kişi ara" className="arac-cubugu__arama" /><span style={{ color: 'var(--fg-3)', fontSize: 'var(--fs-sm)' }}>Hesap ekleme ve şifre sıfırlama şimdilik eski ekranda.</span></div>
    {k.isLoading ? <ListeIskeleti /> : <VeriTablosu etiket="Kullanıcılar" satirlar={l} anahtar={u => String(u.dbId)} varsayilanSira={{ id: 'ad', yon: 1 }}
      sutunlar={[
        { id: 'ad', ad: 'Ad', deger: u => u.ad, hucre: u => <span style={{ display: 'inline-flex', gap: 10, alignItems: 'center', fontWeight: 550 }}><span className="avatar avatar--kucuk">{basHarfler(u.ad)}</span>{u.ad}</span> },
        { id: 'k', ad: 'Kullanıcı adı', deger: u => u.kullaniciAd, hucre: u => <span className="mono">{u.kullaniciAd}</span>, ikincil: true },
        { id: 'rol', ad: 'Rol', deger: u => u.rol, hucre: u => <Rozet noktasiz ton="vurgu">{ROL_AD[u.rol] || u.rol}</Rozet> },
        { id: 'ekip', ad: 'Ekip / bölge', deger: u => u.ekip || u.bolge, hucre: u => u.ekip || u.bolge || '—', ikincil: true },
        { id: 'son', ad: 'Son giriş', deger: u => u.sonGiris || '', hucre: u => goreli(u.sonGiris) },
        { id: 'akt', ad: 'Durum', deger: u => (u.aktif === false ? 1 : 0), hucre: u => u.aktif === false ? <Rozet>Kapalı</Rozet> : <Rozet ton="ok">Etkin</Rozet> }
      ]}
      kart={u => ({ sol: <span className="avatar">{basHarfler(u.ad)}</span>, ust: u.ad, alt: `${ROL_AD[u.rol] || u.rol} · son giriş ${goreli(u.sonGiris)}`, sag: u.aktif === false ? <Rozet>Kapalı</Rozet> : undefined })} />}
  </div>;
}
function DenetimIzi() {
  const d = useVeri('denetim');
  const [q, setQ] = useState('');
  const l = (d.data || []).filter(x => !q || norm(`${x.ne} ${x.kim} ${x.kapsam} ${x.detay}`).includes(norm(q)));
  return <div className="kart" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', minHeight: 400 }}>
    <div style={{ padding: 'var(--s-4)' }}><AramaKutusu deger={q} degis={setQ} yer="Kişi, işlem veya kayıt ara" className="arac-cubugu__arama" /></div>
    {d.isLoading ? <ListeIskeleti /> : <VeriTablosu etiket="Denetim izi" satirlar={l} anahtar={x => String(x.id)} varsayilanSira={{ id: 'z', yon: -1 }}
      sutunlar={[
        { id: 'z', ad: 'Zaman', deger: x => x.olusma, hucre: x => tarih(x.olusma, true), ikincil: true },
        { id: 'kim', ad: 'Kim', deger: x => x.kim, hucre: x => x.kim },
        { id: 'ne', ad: 'İşlem', deger: x => x.ne, hucre: x => x.ne },
        { id: 'kap', ad: 'Kayıt', deger: x => x.kapsam, hucre: x => <span className="mono">{x.kapsam || '—'}</span> },
        { id: 'ner', ad: 'Cihaz', deger: x => x.nereden, hucre: x => x.nereden || '—', ikincil: true }
      ]}
      kart={x => ({ ust: x.ne, alt: `${x.kim} · ${x.kapsam || ''} · ${goreli(x.olusma)}` })} bos={<BosDurum ikon={<History />} baslik="Kayıt yok" />} />}
  </div>;
}
function Cop() {
  const c = useVeri('cop');
  const { yetki } = useOturum();
  const kb = useKayitBildir();
  const onay = useOnay();
  const geri = useYaz((o: CopOge) => kaynak().copGeriAl(o), ['cop', 'tesisler']);
  const l = c.data || [];
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-4)' }}>
    <Serit ikon={<ShieldCheck />}>Silinen kayıt ve fotoğraflar burada 30 gün bekler. Yeni arayüz hiçbir zaman kendiliğinden kalıcı silme yapmaz.</Serit>
    <div className="kart" style={{ overflow: 'hidden' }}>
      {c.isLoading ? <ListeIskeleti satir={3} /> : l.length ? <div className="liste-sade" style={{ border: 0 }}>{l.map(o => (
        <div key={o.tur + o.dbId} className="liste-sade__oge">
          <span style={{ flex: 1 }}><b>{o.kod} · {o.tur === 'foto' ? 'Fotoğraf' : TUR[o.tip as TesisTuru]?.ad || o.tip}</b><small>{o.koy} · {o.ilce} · {o.silen} sildi, {goreli(o.silindi)} · {o.kalanGun} gün kaldı</small></span>
          {yetki('sil') && <Dugme boy="kucuk" ikon={<Undo2 />} yukleniyor={geri.isPending && geri.variables === o} onClick={async () => { if (await onay({ baslik: `${o.kod} geri getirilsin mi?`, metin: 'Kayıt bütün alanları, fotoğrafları ve geçmişiyle eski yerine döner.', evet: 'Geri getir' })) { try { await geri.mutateAsync(o); kb.basari(`${o.kod} geri getirildi.`); } catch (e) { kb.hata(e); } } }}>Geri getir</Dugme>}
        </div>))}</div> : <BosDurum ikon={<Trash2 />} baslik="Çöp kutusu boş" />}
    </div>
  </div>;
}
function Koyler() {
  const [q, setQ] = useState('');
  const [ilce, setIlce] = useState('');
  const git = useNavigate();
  const resmi = useMemo(() => DISTRICTS.flatMap(d => (VILLAGES[d.id] || []).map(k => ({ ad: k, ilce: d.name }))), []);
  // Resmî listede "Çadırlıhacıyusuf", konum listesinde "Çadırlı Hacıyusuf" yazılabiliyor: boşluksuz eşle, aynı ilçeyi öne al.
  const anahtar = (a: unknown) => norm(a).replace(/[^a-z0-9]/g, '');
  const konum = useMemo(() => { const m = new Map<string, (typeof YERLESIM)[number][]>(); for (const y of YERLESIM) { const k = anahtar(y[0]); m.set(k, [...(m.get(k) || []), y]); } return m; }, []);
  const bul = (ad: string, ilce: string) => { const l = konum.get(anahtar(ad)); return l && (l.find(y => y[4] === ilce) || l.find(y => !y[4]) || l[0]); };
  const l = resmi.filter(k => (!ilce || k.ilce === ilce) && (!q || norm(k.ad).includes(norm(q))));
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-4)' }}>
    <div style={{ display: 'flex', gap: 'var(--s-2)', flexWrap: 'wrap', alignItems: 'center' }}>
      <AramaKutusu deger={q} degis={setQ} yer="Köy ara" className="arac-cubugu__arama" />
      <Cip basili={!ilce} degis={() => setIlce('')} say={resmi.length}>Hepsi</Cip>
      {DISTRICTS.map(d => <Cip key={d.id} basili={ilce === d.name} degis={() => setIlce(ilce === d.name ? '' : d.name)} say={(VILLAGES[d.id] || []).length}>{d.name}</Cip>)}
    </div>
    <div className="kart" style={{ overflow: 'hidden' }}><div className="koy-izgara">{l.map(k => { const y = bul(k.ad, k.ilce); return (
      <button key={k.ilce + k.ad} className="koy-oge" disabled={!y} onClick={() => y && git(`/harita?lat=${y[1]}&lon=${y[2]}&ad=${encodeURIComponent(k.ad)}`)}><b>{k.ad}</b><small>{k.ilce}{y ? '' : ' · konum yok'}</small></button>); })}</div></div>
  </div>;
}
function Gorunum() {
  const { tema, setTema } = useTema();
  return <div className="kart"><div className="kart__govde" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-5)', paddingTop: 'var(--s-5)' }}>
    <div><h3 style={{ fontSize: 'var(--fs-md)', marginBottom: 'var(--s-2)' }}>Tema</h3><Bolumlu etiket="Tema" deger={tema} degis={(t: Tema) => setTema(t)} secenek={[{ id: 'acik', ad: 'Açık', ikon: <Sun /> }, { id: 'koyu', ad: 'Koyu', ikon: <Moon /> }, { id: 'sistem', ad: 'Cihaza göre', ikon: <MonitorSmartphone /> }]} /></div>
    <p style={{ color: 'var(--fg-3)', fontSize: 'var(--fs-sm)' }}>Cihazınızda “hareketi azalt” açıksa program da animasyonları kapatır.</p>
  </div></div>;
}
function Veri() {
  const { kip } = useOturum();
  const onay = useOnay();
  const hatalar = (() => { try { return JSON.parse(localStorage.getItem('ks2-hatalar') || '[]') as { z: string; m: string; s: string }[]; } catch { return []; } })();
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-4)' }}>
    <div className="kart"><div className="kart__govde" style={{ paddingTop: 'var(--s-5)', display: 'flex', flexDirection: 'column', gap: 'var(--s-3)' }}>
      <h3 style={{ fontSize: 'var(--fs-md)' }}>Cihazdaki kopya</h3>
      <p style={{ color: 'var(--fg-2)', fontSize: 'var(--fs-sm)' }}>Son indirilen veri bu cihazda saklanır; internet yokken program bu kopyayla açılır. Kopyayı silmek sunucudaki kayıtlara dokunmaz.</p>
      <div><Dugme ikon={<RotateCcw />} onClick={async () => { if (await onay({ baslik: 'Cihazdaki kopya silinsin mi?', metin: 'Sunucudaki kayıtlar etkilenmez. Program veriyi yeniden indirir.', evet: 'Sil ve yenile' })) { await onbellekTemizle(); location.reload(); } }}>Cihazdaki kopyayı sil</Dugme></div>
      {kip === 'deneme' && <div><Dugme onClick={async () => { await denemeSifirla(); location.reload(); }}>Örnek veriyi baştan kur</Dugme></div>}
    </div></div>
    <div className="kart"><div className="kart__ust"><h2 className="kart__baslik">Hata kaydı</h2><Rozet>{hatalar.length}</Rozet></div><div className="kart__govde">
      {hatalar.length ? <ol className="zaman-cizgisi">{hatalar.slice(0, 15).map((h, i) => <li key={i}><b className="mono" style={{ fontSize: 12 }}>{h.m}</b><span>{tarih(h.z, true)} · {h.s}</span></li>)}</ol> : <p style={{ color: 'var(--fg-3)', fontSize: 'var(--fs-sm)' }}>Bu cihazda kaydedilmiş hata yok.</p>}
    </div></div>
  </div>;
}
function Hakkinda() {
  return <div className="kart"><div className="kart__govde" style={{ paddingTop: 'var(--s-5)', display: 'flex', flexDirection: 'column', gap: 'var(--s-3)', fontSize: 'var(--fs-sm)', color: 'var(--fg-2)' }}>
    <p><b style={{ color: 'var(--fg)' }}>Kırşehir Envanter 2</b> · yeni arayüz önizlemesi (2026.12)</p>
    <p>Veritabanı, sunucu fonksiyonları ve yetki kuralları eski programla aynıdır; iki arayüz aynı kayıtları kullanır.</p>
    <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4 }}>
      <li>Şifre cihaza hiçbir zaman yazılmaz; yalnız oturum anahtarı saklanır.</li>
      <li>Kalıcı silme kendiliğinden yapılmaz.</li>
      <li>Başkasının değiştirdiği kayıt, sürüm denetimiyle korunur; sunucu reddederse “kaydedildi” denmez.</li>
      <li>{yazmaAcik() ? 'Bu sürüm sunucuya yazabilir.' : 'Bu önizleme salt okunurdur: sunucuya hiçbir değişiklik gönderilmez.'}</li>
    </ul>
  </div></div>;
}
