import { Component, lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { AlertOctagon } from 'lucide-react';
import { istemci } from './data/sorgular';
import { OturumSaglayici, useOturum } from './data/oturum';
import { TemaSaglayici } from './layout/tema';
import { BildirimSaglayici, OnaySaglayici } from './ui/katman';
import { Kabuk } from './layout/Kabuk';
import { Dugme, ListeIskeleti } from './ui/temel';
import Giris from './pages/Giris';

const GenelBakis = lazy(() => import('./pages/GenelBakis'));
const Envanter = lazy(() => import('./pages/Envanter'));
const Harita = lazy(() => import('./pages/Harita'));
const Isler = lazy(() => import('./pages/Isler'));
const Bakim = lazy(() => import('./pages/Bakim'));
const Ambar = lazy(() => import('./pages/Ambar'));
const Araclar = lazy(() => import('./pages/Araclar'));
const Ekipler = lazy(() => import('./pages/Ekipler'));
const Telemetri = lazy(() => import('./pages/Telemetri'));
const Karahidir = lazy(() => import('./karahidir/KarahidirSayfasi'));
const Koy3B = lazy(() => import('./koy3b/KoySayfasi'));
const SuIzleme = lazy(() => import('./izleme/IzlemeSayfasi'));
const SuKalitesi = lazy(() => import('./izleme/SuKalitesi'));
const AboneSayfasi = lazy(() => import('./izleme/AboneSayfasi'));
const Raporlar = lazy(() => import('./pages/Raporlar'));
const Yonetim = lazy(() => import('./pages/Yonetim'));
const MuhtarPaneli = lazy(() => import('./pages/MuhtarPaneli'));
const Bildir = lazy(() => import('./pages/Bildir'));

// Bir sayfadaki hata bütün programı düşürmez: yalnız o sayfa hata kartı gösterir.
class HataSiniri extends Component<{ children: ReactNode; anahtar: string }, { hata: Error | null }> {
  state = { hata: null as Error | null };
  static getDerivedStateFromError(hata: Error) { return { hata }; }
  componentDidCatch(hata: Error) { try { const l = JSON.parse(localStorage.getItem('ks2-hatalar') || '[]'); l.unshift({ z: new Date().toISOString(), m: String(hata.message).slice(0, 300), s: location.pathname }); localStorage.setItem('ks2-hatalar', JSON.stringify(l.slice(0, 30))); } catch { /* yok */ } }
  componentDidUpdate(p: { anahtar: string }) { if (p.anahtar !== this.props.anahtar && this.state.hata) this.setState({ hata: null }); }
  render() {
    if (!this.state.hata) return this.props.children;
    return (
      <div className="bos-durum" role="alert" style={{ flex: 1 }}>
        <div className="bos-durum__ikon" style={{ color: 'var(--danger)' }}><AlertOctagon /></div>
        <h3>Bu sayfa açılırken bir sorun oldu</h3>
        <p>Verileriniz etkilenmedi. Sayfayı yeniden yüklemeyi deneyin; sorun sürerse bu mesajı bildirin.</p>
        <p className="mono" style={{ fontSize: 12, color: 'var(--fg-4)' }}>{this.state.hata.message}</p>
        <Dugme tur="ana" onClick={() => location.reload()}>Yeniden yükle</Dugme>
      </div>
    );
  }
}

function Sayfalar() {
  const { durum, kullanici } = useOturum();
  const yer = useLocation();
  // Herkese açık bildirim formu (vatandaş, muhtar, tesisteki QR kod): giriş istemez
  if (yer.pathname.startsWith('/bildir')) return <Suspense fallback={<div id="acilis"><div /></div>}><Bildir /></Suspense>;
  if (durum === 'yukleniyor') return <div id="acilis"><div /></div>;
  if (durum === 'giris') return <Giris />;
  if (kullanici?.rol === 'muhtar') return (
    <Kabuk><HataSiniri anahtar={yer.pathname}><Suspense fallback={<div style={{ padding: 'var(--s-6)' }}><ListeIskeleti satir={6} /></div>}>
      <Routes><Route path="/taleplerim" element={<MuhtarPaneli />} /><Route path="*" element={<Navigate to="/taleplerim" replace />} /></Routes>
    </Suspense></HataSiniri></Kabuk>);
  return (
    <Kabuk>
      <HataSiniri anahtar={yer.pathname}>
        <Suspense fallback={<div style={{ padding: 'var(--s-6)' }}><ListeIskeleti satir={6} /></div>}>
          <Routes>
            <Route path="/" element={<GenelBakis />} />
            <Route path="/envanter" element={<Envanter />} />
            <Route path="/harita" element={<Harita />} />
            <Route path="/isler" element={<Isler />} />
            <Route path="/bakim" element={<Bakim />} />
            <Route path="/ambar" element={<Ambar />} />
            <Route path="/araclar" element={<Araclar />} />
            <Route path="/ekipler" element={<Ekipler />} />
            <Route path="/telemetri" element={<Telemetri />} />
            <Route path="/karahidir" element={<Karahidir />} />
            <Route path="/koy-3b" element={<Koy3B />} />
            <Route path="/izleme" element={<SuIzleme />} />
            <Route path="/su-kalitesi" element={<SuKalitesi />} />
            <Route path="/abone" element={<AboneSayfasi />} />
            <Route path="/raporlar" element={<Raporlar />} />
            <Route path="/yonetim/*" element={<Yonetim />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </HataSiniri>
    </Kabuk>
  );
}

export function Uygulama() {
  return (
    <QueryClientProvider client={istemci}>
      <TemaSaglayici>
        <BildirimSaglayici>
          <OnaySaglayici>
            <BrowserRouter basename="/yeni">
              <OturumSaglayici><Sayfalar /></OturumSaglayici>
            </BrowserRouter>
          </OnaySaglayici>
        </BildirimSaglayici>
      </TemaSaglayici>
    </QueryClientProvider>
  );
}
