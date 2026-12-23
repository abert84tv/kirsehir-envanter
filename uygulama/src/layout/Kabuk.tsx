import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Search, PanelLeftClose, PanelLeftOpen, Moon, Sun, MonitorSmartphone, LogOut, CloudOff, RefreshCw, CheckCircle2, Eye, MoreHorizontal, FlaskConical, ExternalLink, UserCog, CircleHelp } from 'lucide-react';
import { useIsFetching, useQueryClient } from '@tanstack/react-query';
import { SAYFALAR, TELEFON_ANA, type Sayfa } from './menu';
import { Logo } from './Logo';
import { useTema } from './tema';
import { useOturum } from '@/data/oturum';
import { useVeri } from '@/data/sorgular';
import { KAPALI_DURUM, ROL_AD } from '@/lib/sabitler';
import { AcilirMenu } from '@/ui/katman';
import { IkonDugme, sinif } from '@/ui/temel';
import { basHarfler } from '@/lib/bicim';
import { KomutPaleti } from './KomutPaleti';
import { YardimPenceresi } from './Yardim';
import { Pencere } from '@/ui/katman';
import { kipOku, yazmaAcik } from '@/lib/kip';

function useGorunurSayfalar(): Sayfa[] {
  const { sayfa, kip } = useOturum();
  const kurum = useVeri('kurum');
  const modul = kurum.data?.modul || {};
  return useMemo(() => SAYFALAR.filter(s => sayfa(s.yetki) !== 'yok' && (!s.modul || modul[s.modul] !== false)), [sayfa, modul, kip]); // eslint-disable-line react-hooks/exhaustive-deps
}

function useCevrimici() {
  const [c, setC] = useState(navigator.onLine);
  useEffect(() => { const a = () => setC(true), b = () => setC(false); addEventListener('online', a); addEventListener('offline', b); return () => { removeEventListener('online', a); removeEventListener('offline', b); }; }, []);
  return c;
}
function EsitlemeGostergesi() {
  const cevrimici = useCevrimici();
  const yukleniyor = useIsFetching();
  const qc = useQueryClient();
  const { kip, kullanici } = useOturum();
  if (kip === 'deneme') return <span className="esitleme-gosterge esitleme-gosterge--uyari" title="Örnek veri; sunucuya hiçbir şey gitmez"><FlaskConical aria-hidden /><span>Deneme · {ROL_AD[kullanici?.rol as keyof typeof ROL_AD] || ''}</span></span>;
  if (!cevrimici) return <span className="esitleme-gosterge esitleme-gosterge--tehlike" role="status"><CloudOff aria-hidden /><span>İnternet yok</span></span>;
  return (
    <button className={sinif('esitleme-gosterge', !yukleniyor && 'esitleme-gosterge--ok')} onClick={() => qc.invalidateQueries()} title="Verileri şimdi yenile">
      {yukleniyor ? <RefreshCw className="doner" aria-hidden /> : <CheckCircle2 aria-hidden />}
      <span className="masaustu-yalniz">{yukleniyor ? 'Güncelleniyor' : 'Güncel'}</span>
    </button>
  );
}

export function Kabuk({ children }: { children: ReactNode }) {
  const [dar, setDar] = useState(() => localStorage.getItem('ks2-menu-dar') === '1');
  const [palet, setPalet] = useState(false);
  const [daha, setDaha] = useState(false);
  const [yardim, setYardim] = useState(false);
  useEffect(() => { const f = () => setYardim(true); addEventListener('ks2-yardim', f); return () => removeEventListener('ks2-yardim', f); }, []);
  const sayfalar = useGorunurSayfalar();
  const { kullanici, cikisYap, kip, denemeyeGir } = useOturum();
  const { tema, setTema } = useTema();
  const yer = useLocation();
  const git = useNavigate();
  const arizalar = useVeri('arizalar', { enabled: sayfalar.some(s => s.yol === '/isler') });
  const acikAriza = (arizalar.data || []).filter(f => !KAPALI_DURUM.includes(f.durum)).length;

  useEffect(() => {
    const f = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalet(p => !p); } };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, []);
  useEffect(() => setDaha(false), [yer.pathname]);
  const dar_ = (v: boolean) => { setDar(v); localStorage.setItem('ks2-menu-dar', v ? '1' : '0'); };
  const gruplar = [...new Set(sayfalar.map(s => s.grup))];
  const aktifMi = (s: Sayfa) => (s.yol === '/' ? yer.pathname === '/' : yer.pathname.startsWith(s.yol));
  const sayRozeti = (s: Sayfa) => (s.yol === '/isler' && acikAriza ? acikAriza : 0);
  const telAna = sayfalar.filter(s => TELEFON_ANA.includes(s.yol));
  const telDiger = sayfalar.filter(s => !TELEFON_ANA.includes(s.yol));

  const kullaniciMenusu = (
    <AcilirMenu sag tetik={(ac) => (
      <button className="ikon-btn" style={{ width: 'auto', padding: '0 4px', gap: 8, display: 'inline-flex' }} onClick={ac} aria-label="Kullanıcı menüsü">
        <span className="avatar">{basHarfler(kullanici?.ad || '?')}</span>
      </button>
    )} ogeler={[
      { baslik: `${kullanici?.ad} · ${ROL_AD[kullanici!.rol] || kullanici?.rol}` },
      { baslik: 'Görünüm' },
      { ad: (tema === 'acik' ? '✓ ' : '') + 'Açık tema', ikon: <Sun />, tik: () => setTema('acik') },
      { ad: (tema === 'koyu' ? '✓ ' : '') + 'Koyu tema', ikon: <Moon />, tik: () => setTema('koyu') },
      { ad: (tema === 'sistem' ? '✓ ' : '') + 'Cihaza göre', ikon: <MonitorSmartphone />, tik: () => setTema('sistem') },
      ...(kip === 'deneme' ? [{ baslik: 'Deneme: başka gözle bak' }, ...(['operator', 'sef', 'mudur', 'muhendis', 'yonetici', 'izleyici'] as const).map(r => ({ ad: (kullanici?.rol === r ? '✓ ' : '') + ROL_AD[r], ikon: <UserCog />, tik: () => denemeyeGir(r) }))] : []),
      'ayrac',
      { ad: 'Eski ekranı aç', ikon: <ExternalLink />, tik: () => { location.href = '/'; } },
      { ad: kip === 'deneme' ? 'Deneme kipinden çık' : 'Çıkış yap', ikon: <LogOut />, tik: () => cikisYap(), tehlike: true }
    ]} />
  );

  return (
    <div className="kabuk" data-dar={dar}>
      <a href="#icerik" className="atla-baglanti">İçeriğe geç</a>
      <nav className="yan-menu" aria-label="Ana menü">
        <div className="yan-menu__marka"><Logo /><div className="ad"><b>Kırşehir Envanter</b><span>Su ve elektrik tesisleri</span></div></div>
        <div className="yan-menu__liste">
          {gruplar.map(g => (
            <div key={g} style={{ display: 'contents' }}>
              <div className="yan-menu__grup">{g}</div>
              {sayfalar.filter(s => s.grup === g).map(s => (
                <NavLink key={s.yol} to={s.yol} className="menu-oge" aria-current={aktifMi(s) ? 'page' : undefined} title={dar ? s.ad : undefined} end={s.yol === '/'}>
                  <s.ikon aria-hidden /><span>{s.ad}</span>{sayRozeti(s) > 0 && <span className="say say--tehlike">{sayRozeti(s)}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </div>
        <div className="yan-menu__alt">
          <button className="menu-oge" style={{ border: 0, background: 'none', width: '100%' }} onClick={() => dar_(!dar)} title={dar ? 'Menüyü aç' : 'Menüyü daralt'}>
            {dar ? <PanelLeftOpen aria-hidden /> : <PanelLeftClose aria-hidden />}<span>Menüyü daralt</span>
          </button>
        </div>
      </nav>

      <header className="ust-cubuk">
        <div className="ust-cubuk__marka-tel"><Logo boy={28} /><span>Kırşehir Envanter</span></div>
        <button className="ust-cubuk__arama" onClick={() => setPalet(true)}><Search aria-hidden /><span className="yer">Tesis, köy, arıza veya sayfa ara…</span><span className="kbd">Ctrl</span><span className="kbd">K</span></button>
        <div className="ust-cubuk__bosluk" />
        {!yazmaAcik() && kip === 'canli' && <span className="esitleme-gosterge esitleme-gosterge--uyari masaustu-yalniz" title="Önizleme: değişiklikler kaydedilmez"><Eye aria-hidden /><span>Önizleme · salt okunur</span></span>}
        <EsitlemeGostergesi />
        <IkonDugme etiket="Ara" className="telefon-yalniz" onClick={() => setPalet(true)}><Search /></IkonDugme>
        <IkonDugme etiket="Nasıl yapılır?" title="Nasıl yapılır?" onClick={() => setYardim(true)}><CircleHelp /></IkonDugme>
        {kullaniciMenusu}
      </header>

      <div className="ana">{children}</div>

      <nav className="alt-menu" aria-label="Alt menü">
        {telAna.map(s => (
          <NavLink key={s.yol} to={s.yol} aria-current={aktifMi(s) ? 'page' : undefined} end={s.yol === '/'}>
            <s.ikon aria-hidden /><span>{s.kisa || s.ad}</span>{sayRozeti(s) > 0 && <span className="say">{sayRozeti(s)}</span>}
          </NavLink>
        ))}
        <button onClick={() => setDaha(true)} aria-current={telDiger.some(aktifMi) ? 'page' : undefined}><MoreHorizontal aria-hidden /><span>Daha fazla</span></button>
      </nav>

      <Pencere acik={daha} kapat={() => setDaha(false)} baslik="Bütün bölümler">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--s-3)' }}>
          {sayfalar.map(s => (
            <button key={s.yol} onClick={() => git(s.yol)} className="kart kart--tik" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: 'var(--s-4) var(--s-2)', border: '1px solid var(--border)', color: aktifMi(s) ? 'var(--accent-fg)' : 'var(--fg)' }}>
              <s.ikon size={24} aria-hidden /><span style={{ fontSize: 'var(--fs-sm)', fontWeight: 550 }}>{s.ad}</span>
            </button>
          ))}
        </div>
        {kipOku() === 'canli' && !yazmaAcik() && <p style={{ marginTop: 'var(--s-4)', fontSize: 'var(--fs-xs)', color: 'var(--fg-3)', display: 'flex', gap: 6, alignItems: 'center' }}><Eye size={14} />Önizleme salt okunur: değişiklikler kaydedilmez.</p>}
      </Pencere>
      <KomutPaleti acik={palet} kapat={() => setPalet(false)} sayfalar={sayfalar} />
      <YardimPenceresi acik={yardim} kapat={() => setYardim(false)} />
    </div>
  );
}
