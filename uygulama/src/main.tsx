import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter/wght.css';
import 'leaflet/dist/leaflet.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/bilesenler.css';
import './styles/yerlesim.css';
import { Uygulama } from './Uygulama';

createRoot(document.getElementById('kok')!).render(<StrictMode><Uygulama /></StrictMode>);

// Çevrimdışı açılış için hizmet çalışanı (yalnız yayın sürümünde)
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  addEventListener('load', () => { navigator.serviceWorker.register('/yeni/sw.js', { scope: '/yeni/' }).catch(() => {}); });
}
