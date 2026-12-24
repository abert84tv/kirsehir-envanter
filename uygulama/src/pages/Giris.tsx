import { useState } from 'react';
import { Eye, EyeOff, LogIn, FlaskConical, ShieldCheck, ExternalLink } from 'lucide-react';
import { Logo } from '@/layout/Logo';
import { Alan, Dugme, Giris as Kutu, IkonDugme, Serit } from '@/ui/temel';
import { useOturum } from '@/data/oturum';
import { Pencere } from '@/ui/katman';
import { ROL_AD, type Rol } from '@/lib/sabitler';
import { denemeVar, yazmaAcik } from '@/lib/kip';

export default function Giris() {
  const { girisYap, denemeyeGir, sonKullanici, ilkSifre } = useOturum();
  const [ilk, setIlk] = useState(false);
  const [yeni1, setYeni1] = useState(''); const [yeni2, setYeni2] = useState('');
  const [ad, setAd] = useState(sonKullanici);
  const [sifre, setSifre] = useState('');
  const [goster, setGoster] = useState(false);
  const [hatirla, setHatirla] = useState(!!sonKullanici);
  const [hata, setHata] = useState('');
  const [bekle, setBekle] = useState(false);
  const [deneme, setDeneme] = useState(false);
  const gonder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ad.trim()) { setHata('Kullanıcı adınızı yazın.'); return; }
    if (!sifre) { setHata('Şifrenizi yazın.'); return; }
    setBekle(true); setHata('');
    const h = await girisYap(ad, sifre, hatirla);
    setBekle(false);
    if (h === 'ILK_GIRIS') { setIlk(true); setSifre(''); return; }
    if (h) { setHata(h); setSifre(''); }
  };
  const ilkGonder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (yeni1 !== yeni2) return setHata('İki şifre aynı değil.');
    setBekle(true); setHata('');
    const h = await ilkSifre(yeni1);
    setBekle(false);
    if (h) setHata(h);
  };
  if (ilk) return (
    <div className="giris-sayfa"><div className="giris-kart">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 'var(--s-5)' }}><Logo boy={44} /><div><h1 style={{ fontSize: 'var(--fs-xl)' }}>Kendi şifrenizi belirleyin</h1><p style={{ color: 'var(--fg-3)', fontSize: 'var(--fs-sm)' }}>İlk girişiniz. Size verilen geçici şifre bir daha çalışmayacak.</p></div></div>
      <form onSubmit={ilkGonder} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-4)' }}>
        <Alan etiket="Yeni şifre" ipucu="En az 6 karakter. Kimseyle paylaşmayın.">{id => <Kutu id={id} type="password" autoComplete="new-password" autoFocus value={yeni1} onChange={e => setYeni1(e.target.value)} />}</Alan>
        <Alan etiket="Yeni şifre (tekrar)">{id => <Kutu id={id} type="password" autoComplete="new-password" value={yeni2} onChange={e => setYeni2(e.target.value)} />}</Alan>
        {hata && <Serit ton="tehlike">{hata}</Serit>}
        <Dugme tur="ana" boy="buyuk" tam type="submit" yukleniyor={bekle}>Şifremi kaydet ve devam et</Dugme>
      </form>
    </div></div>
  );
  return (
    <div className="giris-sayfa">
      <div className="giris-kart">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 'var(--s-6)' }}>
          <Logo boy={44} />
          <div><h1 style={{ fontSize: 'var(--fs-xl)' }}>Kırşehir Envanter</h1><p style={{ color: 'var(--fg-3)', fontSize: 'var(--fs-sm)' }}>Su ve elektrik tesisleri · arıza ve bakım</p></div>
        </div>
        <form onSubmit={gonder} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-4)' }} noValidate>
          <Alan etiket="Kullanıcı adı">{id => <Kutu id={id} value={ad} onChange={e => setAd(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus={!ad} aria-invalid={!!hata && !ad.trim()} />}</Alan>
          <Alan etiket="Şifre">{id => (
            <div style={{ position: 'relative' }}>
              <Kutu id={id} type={goster ? 'text' : 'password'} value={sifre} onChange={e => setSifre(e.target.value)} autoComplete="current-password" autoFocus={!!ad} aria-invalid={!!hata && !!ad.trim()} style={{ paddingRight: 44 }} />
              <IkonDugme etiket={goster ? 'Şifreyi gizle' : 'Şifreyi göster'} kucuk onClick={() => setGoster(!goster)} style={{ position: 'absolute', right: 5, top: '50%', transform: 'translateY(-50%)' }}>{goster ? <EyeOff /> : <Eye />}</IkonDugme>
            </div>)}
          </Alan>
          <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 'var(--fs-sm)', color: 'var(--fg-2)', cursor: 'pointer' }}>
            <input type="checkbox" checked={hatirla} onChange={e => setHatirla(e.target.checked)} style={{ width: 18, height: 18, accentColor: 'var(--accent)' }} />
            Kullanıcı adımı bu cihazda hatırla <span style={{ color: 'var(--fg-4)' }}>(şifre saklanmaz)</span>
          </label>
          {hata && <Serit ton="tehlike">{hata}</Serit>}
          <Dugme tur="ana" boy="buyuk" tam type="submit" yukleniyor={bekle} ikon={<LogIn />}>Giriş yap</Dugme>
        </form>
        {denemeVar() && <><div className="giris-ayrac"><span>ya da</span></div>
        <Dugme tam ikon={<FlaskConical />} onClick={() => setDeneme(true)}>Örnek veriyle dene</Dugme></>}
        {!yazmaAcik() && (
          <p className="giris-not"><ShieldCheck size={16} aria-hidden /> Bu önizleme salt okunurdur: gerçek hesabınızla girip verileri görebilirsiniz, hiçbir değişiklik kaydedilmez.</p>
        )}
        <a className="giris-not" href="/eski" style={{ marginTop: 4 }}><ExternalLink size={16} aria-hidden /> Eski ekranla devam et</a>
      </div>
      <Pencere acik={deneme} kapat={() => setDeneme(false)} baslik="Örnek veriyle dene">
        <p style={{ color: 'var(--fg-2)', marginBottom: 'var(--s-4)' }}>Deneme kipinde program örnek verilerle açılır. Kuyu konumları gerçek KML noktalarıdır; arıza, ekip ve stok kayıtları örnektir. Her şeyi değiştirebilirsiniz, sunucuya hiçbir şey gitmez. Hangi gözle bakmak istersiniz?</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 'var(--s-2)' }}>
          {(['mudur', 'operator', 'muhendis', 'sef', 'yonetici', 'izleyici', 'muhtar'] as Rol[]).map(r => (
            <Dugme key={r} boy="buyuk" onClick={() => denemeyeGir(r)}>{ROL_AD[r]}</Dugme>
          ))}
        </div>
      </Pencere>
    </div>
  );
}
