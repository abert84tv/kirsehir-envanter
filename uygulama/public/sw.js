// Yeni arayüzün hizmet çalışanı: internetsiz açılış için uygulama kabuğunu ve derlenmiş dosyaları saklar.
// Veri isteklerine (Supabase) dokunmaz: veri IndexedDB önbelleğinden gelir.
const SURUM = 'ks2-v2';
self.addEventListener('install', e => { e.waitUntil(caches.open(SURUM).then(c => c.addAll(['/yeni', '/yeni/logo.svg', '/yeni/manifest.webmanifest'])).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('ks2-') && x !== SURUM).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !(u.pathname === '/yeni' || u.pathname.startsWith('/yeni/'))) return;
  if (e.request.mode === 'navigate') {
    // Sayfa: önce ağ (yeni sürüm hemen gelsin), yoksa saklı kabuk
    e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(SURUM).then(c => c.put('/yeni', k)); } return r; }).catch(() => caches.match('/yeni')));
    return;
  }
  if (u.pathname.startsWith('/yeni/assets/')) {
    // Adı içeriğe göre değişen dosyalar: önce saklı kopya
    e.respondWith(caches.match(e.request).then(h => h || fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(SURUM).then(c => c.put(e.request, k)); } return r; })));
  }
});
