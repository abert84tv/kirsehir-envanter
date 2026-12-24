// Üst üste binen düğme/bağlantı taraması: her sayfada görünen her etkileşimli öğenin ortasına başka bir şey binmiş mi?
import { chromium } from 'playwright';
const sp = (await import('@sparticuz/chromium')).default;
const b = await chromium.launch({ executablePath: await sp.executablePath(), args: sp.args.filter(a => !a.includes('single-process')), headless: true });
const EKRANLAR = [['masaustu-1440', 1440, 900, false], ['samsung-masaustu-1000', 1000, 820, false], ['tablet-1180', 1180, 820, false], ['telefon-390', 390, 844, true]];
const SAYFALAR = ['/', '/harita', '/harita?sec=t3', '/harita?arac=liste', '/envanter', '/envanter?sec=t3', '/isler', '/isler?gorunum=liste', '/isler?gorunum=isemri', '/isler?gorunum=talep', '/bakim', '/telemetri', '/ambar', '/araclar', '/ekipler', '/raporlar', '/raporlar?r=stok', '/raporlar?r=hat', '/harita?arac=kesit', '/harita?arac=nokta', '/isler?gorunum=talep&tsekme=basvuru', '/isler?gorunum=talep&tsekme=mesaj', '/isler?gorunum=talep&tsekme=muhtar', '/ambar?gorunum=hareket', '/yonetim', '/yonetim?b=ayarlar', '/bildir'];
const K = 'http://localhost:4173/yeni';
let toplam = 0;
for (const [ad, w, h, tel] of EKRANLAR) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: tel, hasTouch: tel, locale: 'tr-TR' });
  await ctx.route(/tile\.openstreetmap|arcgisonline|open-meteo/, r => r.abort());
  const s = await ctx.newPage();
  const hatalar = []; s.on('pageerror', e => hatalar.push(String(e)));
  await s.goto(K + '/', { waitUntil: 'networkidle' }); await s.evaluate(() => localStorage.clear()); await s.goto(K + '/', { waitUntil: 'networkidle' });
  await s.getByRole('button', { name: 'Örnek veriyle dene' }).click(); await s.getByRole('button', { name: 'Müdür', exact: true }).click(); await s.waitForTimeout(1500);
  for (const yol of SAYFALAR) {
    await s.goto(K + yol, { waitUntil: 'networkidle' }).catch(() => {}); await s.waitForTimeout(1300);
    const sorun = await s.evaluate(() => {
      const out = [];
      const W = innerWidth, H = innerHeight;
      const ogeler = [...document.querySelectorAll('button, a[href], input:not([type=hidden]), select, [role=tab], [role=switch]')];
      for (const el of ogeler) {
        if (el.closest('.leaflet-marker-pane, .leaflet-tooltip-pane')) continue;
        const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue;
        const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.opacity === '0') continue;
        if (r.left < 0 || r.top < 0 || r.right > W + 1 || r.bottom > H + 1) continue;
        // kaydırma kabı dışında kalanlar sayılmaz
        let gizli = false; for (let p = el.parentElement; p; p = p.parentElement) { const ps = getComputedStyle(p); if (/(auto|scroll|hidden)/.test(ps.overflow + ps.overflowX + ps.overflowY)) { const pr = p.getBoundingClientRect(); if (r.left < pr.left - 1 || r.right > pr.right + 1 || r.top < pr.top - 1 || r.bottom > pr.bottom + 1) { gizli = true; break; } } }
        if (gizli) continue;
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        const t = document.elementFromPoint(x, y);
        if (!t || el === t || el.contains(t) || t.contains(el)) continue;
        // Telefonda tam ekran açılan kart / pencere arkasında kalanlar bilerek örtülüdür
        const ort = t.closest('.ayrinti, .pencere, [role=dialog], .acilir, .palet');
        if (ort && !ort.contains(el) && (getComputedStyle(ort).position === 'fixed' || ort.closest('[role=dialog]'))) continue;
        if (el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio') && el.closest('label')?.contains(t)) continue;
        const ad = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || el.tagName).trim().slice(0, 40);
        const ust = (t.closest('[class]')?.className?.toString() || t.tagName).slice(0, 60);
        out.push(`${ad} ← üstünde: ${ust}`);
      }
      return out;
    });
    for (const x of sorun) { console.log(`[${ad}] ${yol}: ${x}`); toplam++; }
  }
  if (hatalar.length) console.log(`[${ad}] sayfa hataları:`, hatalar.slice(0, 3));
  await ctx.close();
}
console.log('Toplam çakışma:', toplam);
await b.close();
