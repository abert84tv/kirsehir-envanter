// Haritada "Konumuma git": izin verilince mavi nokta ve ortalama; izin yoksa uyarı. telefon | masaüstü
import { chromium } from 'playwright';
const tel = process.argv[2] === 'telefon';
const sp = (await import('@sparticuz/chromium')).default;
const b = await chromium.launch({ executablePath: await sp.executablePath(), args: sp.args.filter(a => !a.includes('single-process')), headless: true });
const V = tel ? { width: 390, height: 844 } : { width: 1440, height: 900 };
const K = 'http://localhost:4173/yeni'; let n = 0, ok = 0;
const KONUM = { latitude: 39.2401, longitude: 33.6105, accuracy: 12 };
const ac = async izin => {
  const c = await b.newContext({ viewport: V, isMobile: tel, hasTouch: tel, locale: 'tr-TR', permissions: izin ? ['geolocation'] : [], geolocation: KONUM });
  const s = await c.newPage(); await c.route(/tile\.openstreetmap|arcgisonline|open-meteo/, r => r.abort());
  if (!izin) await s.addInitScript(() => { navigator.geolocation.watchPosition = (_ok, hata) => { setTimeout(() => hata({ code: 1, message: 'denied' }), 50); return 1; }; navigator.geolocation.clearWatch = () => {}; });
  const h = []; s.on('pageerror', e => h.push(e.message));
  await s.goto(K + '/', { waitUntil: 'networkidle' }); await s.evaluate(() => localStorage.clear()); await s.goto(K + '/', { waitUntil: 'networkidle' });
  await s.getByRole('button', { name: 'Örnek veriyle dene' }).click(); await s.getByRole('button', { name: 'Operatör', exact: true }).click(); await s.waitForTimeout(800);
  await s.goto(K + '/harita', { waitUntil: 'networkidle' }); await s.waitForTimeout(800); return { s, h };
};
const adim = async (ad, f) => { n++; try { await f(); ok++; console.log('✓', ad); } catch (e) { console.log('✗', ad, '—', String(e.message).split('\n')[0]); } };
let s1;
await adim('Düğme haritada görünür ve büyük (≥44 px), başka düğmeyle çakışmaz', async () => {
  const { s } = await ac(true); s1 = s;
  const d = s.getByRole('button', { name: 'Konumuma git' }); await d.waitFor(); const r = await d.boundingBox();
  if (r.width < 44 || r.height < 44) throw new Error('küçük ' + r.width);
  for (const ad of ['Simgeler', /tesis ekranda/]) { const o = s.getByRole('button', { name: ad }).first(); if (await o.isVisible().catch(() => false)) { const q = await o.boundingBox(); if (!(r.x + r.width <= q.x || q.x + q.width <= r.x || r.y + r.height <= q.y || q.y + q.height <= r.y)) throw new Error('çakışıyor: ' + ad); } }
  await s.screenshot({ path: `/tmp/sen/konum-${tel ? 't' : 'm'}-1.png` });
});
await adim('Basınca mavi nokta çıkar, harita konuma ortalanır ve yakınlaşır', async () => {
  const s = s1; await s.getByRole('button', { name: 'Konumuma git' }).click(); await s.locator('path.harita-ben').waitFor({ timeout: 8000 }); await s.waitForTimeout(800);
  const z = Number(await s.locator('.harita-kap').getAttribute('data-yakinlik')); if (z < 16) throw new Error('yakınlık ' + z);
  const kap = await s.locator('.harita-kap').boundingBox(); const nb = await s.locator('path.harita-ben').boundingBox();
  const dx = Math.abs(nb.x + nb.width / 2 - (kap.x + kap.width / 2)), dy = Math.abs(nb.y + nb.height / 2 - (kap.y + kap.height / 2));
  if (dx > 30 || dy > 30) throw new Error(`ortada değil ${dx} ${dy}`);
  await s.screenshot({ path: `/tmp/sen/konum-${tel ? 't' : 'm'}-2.png` });
});
await adim('Haritayı kaydırınca ikinci basış yeniden ortalar', async () => {
  const s = s1; const kap = await s.locator('.harita-kap').boundingBox();
  await s.mouse.move(kap.x + 100, kap.y + 200); await s.mouse.down(); await s.mouse.move(kap.x + 300, kap.y + 400, { steps: 8 }); await s.mouse.up(); await s.waitForTimeout(400);
  await s.getByRole('button', { name: 'Konumuma git' }).click(); await s.waitForTimeout(800);
  const nb = await s.locator('path.harita-ben').boundingBox(); const dx = Math.abs(nb.x + nb.width / 2 - (kap.x + kap.width / 2));
  if (dx > 30) throw new Error('ortalanmadı ' + dx);
});
await adim('İzin verilmezse anlaşılır uyarı çıkar, kapatılabilir; sayfa hatası yok', async () => {
  const { s, h } = await ac(false); await s.getByRole('button', { name: 'Konumuma git' }).click();
  const u = s.getByRole('alert').filter({ hasText: 'Konum izni verilmedi' }); await u.waitFor({ timeout: 5000 });
  await s.screenshot({ path: `/tmp/sen/konum-${tel ? 't' : 'm'}-3.png` });
  await s.getByRole('button', { name: 'Uyarıyı kapat' }).click(); if (await u.count()) throw new Error('kapanmadı');
  if (h.length) throw new Error(h.join('|'));
});
console.log(`\n${ok}/${n} geçti`); await b.close();
