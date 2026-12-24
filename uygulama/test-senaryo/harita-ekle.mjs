// Haritadan tesis ekleme (işaretle / bulunduğum yer / koordinat yazarak) ve hat kesitinde canlı kot (örnek veri)
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const tel = process.argv[2] === 'telefon';
const sp = (await import('@sparticuz/chromium')).default;
const b = await chromium.launch({ executablePath: await sp.executablePath(), args: sp.args.filter(a => !a.includes('single-process')), headless: true });
const c = await b.newContext({ viewport: tel ? { width: 390, height: 844 } : { width: 1440, height: 900 }, locale: 'tr-TR', isMobile: tel, hasTouch: tel, permissions: ['geolocation'], geolocation: { latitude: 39.4523, longitude: 33.9107, accuracy: 8 } });
const s = await c.newPage();
const hatalar = []; s.on('pageerror', e => hatalar.push('pageerror: ' + e.message)); s.on('console', m => { if (m.type() === 'error' && !/TUNNEL|Failed to load resource/.test(m.text())) hatalar.push('console: ' + m.text()); });
await c.route(/tile\.openstreetmap|arcgisonline/, r => r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.alloc(0) }));
await c.route(/open-meteo/, r => { const u = new URL(r.request().url()); const n = u.searchParams.get('latitude').split(',').length; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ elevation: Array.from({ length: n }, (_, i) => 1150 + 20 * Math.sin(i / 12)) }) }); });
const K = 'http://localhost:4173/yeni', on = tel ? 'tel-' : '';
let n = 0, gecti = 0; const kalan = [];
async function adim(ad, f) { n++; const h0 = hatalar.length; try { await f(); await s.waitForTimeout(200); if (hatalar.length > h0) throw new Error(hatalar.slice(h0).join(' | ')); gecti++; console.log('✓', ad); } catch (e) { kalan.push(ad); console.log('✗', ad, '\n   ', String(e.message || e).split('\n').slice(0, 4).join(' ')); await foto('hata-' + n).catch(() => {}); } }
const foto = async ad => { const cdp = await c.newCDPSession(s); const r = await cdp.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`/tmp/sen/${on}he-${ad}.png`, Buffer.from(r.data, 'base64')); await cdp.detach(); };
const git = async y => { await s.goto(K + y, { waitUntil: 'networkidle' }); await s.waitForTimeout(500); };
const veri = () => s.evaluate(() => JSON.parse(localStorage.getItem('ks2-deneme-veri') || '{}'));
const bildirim = async m => { await s.locator('.bildirim').filter({ hasText: m }).first().waitFor({ timeout: 8000 }); };
await s.goto(K + '/', { waitUntil: 'networkidle' }); await s.evaluate(() => localStorage.clear()); await s.goto(K + '/', { waitUntil: 'networkidle' });
await s.getByRole('button', { name: 'Örnek veriyle dene' }).click(); await s.getByRole('button', { name: 'Müdür', exact: true }).click(); await s.waitForTimeout(1200);
const ekleMenu = async ad => { await s.getByRole('button', { name: tel ? 'Ekle' : 'Tesis ekle' }).click(); await s.getByRole('menuitem', { name: ad }).click(); };
const kaydet = async (ad) => { const d = s.getByRole('dialog', { name: 'Yeni tesis' }); await d.getByRole('button', { name: 'Kaydet' }).click(); await bildirim('kaydedildi'); const v = await veri(); return v.tesisler.find(t => t.koy === ad || t.d?.not === ad) || v.tesisler[0]; };

await adim('Harita → Tesis ekle → Haritada yerini işaretle: dokunulan nokta forma gelir, köy ve ilçe en yakın yerleşimden yazılır', async () => {
  await git('/harita?lat=39.4523&lon=33.9107&ad=DENEME'); await ekleMenu('Haritada yerini işaretle');
  await s.getByText('Tesisin yerine dokunun').waitFor();
  const box = await s.locator('.harita-alan .leaflet-container').boundingBox(); await s.mouse.click(box.x + box.width * 0.5 + 30, box.y + box.height * 0.5 + 20);
  const d = s.getByRole('dialog', { name: 'Yeni tesis' }); await d.waitFor();
  await d.getByText(/En yakın yerleşim:/).waitFor({ timeout: 8000 });
  const lat = +(await d.getByLabel('Enlem').inputValue()); if (!(lat > 39.4 && lat < 39.5)) throw new Error('enlem ' + lat);
  const koy = await d.getByLabel('Köy / yerleşim').inputValue(); if (!koy) throw new Error('köy boş');
  await d.getByLabel('Tür').selectOption('baca'); await foto('01-isaretle');
  await d.getByRole('button', { name: 'Kaydet' }).click(); await bildirim('kaydedildi');
  const v = await veri(); const t = v.tesisler.find(x => x.tur === 'baca' && /işaretlenen nokta/.test(x.kaynak)); if (!t || Math.abs(t.lat - lat) > 1e-6) throw new Error('kayıt yok');
});
await adim('Harita → Tesis ekle → Bulunduğum yere ekle: telefon konumu forma gelir', async () => {
  await git('/harita'); await ekleMenu('Bulunduğum yere ekle');
  const d = s.getByRole('dialog', { name: 'Yeni tesis' }); await d.waitFor();
  if (await d.getByLabel('Enlem').inputValue() !== '39.4523') throw new Error('enlem ' + await d.getByLabel('Enlem').inputValue());
  await d.getByText(/En yakın yerleşim:/).waitFor({ timeout: 8000 });
  await d.getByLabel('Tür').selectOption('vana'); await d.getByRole('button', { name: 'Kaydet' }).click(); await bildirim('kaydedildi');
  const v = await veri(); if (!v.tesisler.find(x => x.tur === 'vana' && /telefon konumu/.test(x.kaynak))) throw new Error('kayıt yok');
});
await adim('Harita → Tesis ekle → Koordinat yazarak: ITRF96 (sağa, yukarı) yazılır, enlem-boylama çevrilir, köy bulunur', async () => {
  await git('/harita'); await ekleMenu(/Koordinat yazarak/);
  const d = s.getByRole('dialog', { name: 'Yeni tesis' }); await d.waitFor();
  await d.getByLabel('Koordinatı hangi sistemde gireceksiniz?').selectOption('ITRF96');
  await d.getByLabel('Sağa (Y)').fill('578371.58'); await d.getByLabel('Yukarı (X)').fill('4369488.66');
  await s.waitForTimeout(300);
  const lat = +(await d.getByLabel('Enlem').inputValue()), lon = +(await d.getByLabel('Boylam').inputValue());
  if (Math.abs(lat - 39.4556745) > 2e-6 || Math.abs(lon - 33.9105697) > 2e-6) throw new Error(`${lat} ${lon}`);
  await d.getByText(/En yakın yerleşim:/).waitFor({ timeout: 8000 }); await foto('02-koordinat');
  await d.getByLabel('Tür').selectOption('depo'); await d.getByRole('button', { name: 'Kaydet' }).click(); await bildirim('kaydedildi');
});
await adim('Koordinat al panelinden "Bu noktaya tesis ekle"', async () => {
  await git('/harita?arac=nokta'); const box = await s.locator('.harita-alan .leaflet-container').boundingBox(); await s.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.35);
  await s.getByRole('button', { name: 'Bu noktaya tesis ekle' }).click();
  const d = s.getByRole('dialog', { name: 'Yeni tesis' }); await d.waitFor(); await d.getByText(/En yakın yerleşim:/).waitFor({ timeout: 8000 }); await d.getByRole('button', { name: 'Vazgeç' }).click();
});
await adim('Hat kesiti: profilde gezinince mesafe, kot ve eğim; haritada aynı yer işaretlenir; iki dokunuşla kot farkı; nokta arası tablo', async () => {
  await git('/harita?lat=39.4523&lon=33.9107&ad=DENEME&arac=kesit');
  const box = await s.locator('.harita-alan .leaflet-container').boundingBox();
  for (const [fx, fy] of [[.3, .2], [.45, .28], [.6, .22], [.7, .35]]) { await s.mouse.click(box.x + box.width * fx, box.y + box.height * fy); await s.waitForTimeout(150); }
  const p = tel ? s.locator('.kesit-alt') : s.locator('.ayrinti');
  await p.getByRole('button', { name: 'Yükseklik profilini çıkar' }).click(); const g = p.locator('.profil svg'); await g.waitFor({ timeout: 8000 });
  await g.scrollIntoViewIfNeeded(); const gb = await g.boundingBox();
  await s.mouse.move(gb.x + gb.width * 0.5, gb.y + gb.height * 0.5); await s.waitForTimeout(200);
  await p.getByText(/arazi kotu/).waitFor(); if (!(await s.locator('path[fill="#1366d6"]').count())) throw new Error('haritada imleç yok');
  await foto('03-kesit-gezin');
  await s.mouse.click(gb.x + gb.width * 0.25, gb.y + gb.height * 0.5); await s.mouse.click(gb.x + gb.width * 0.75, gb.y + gb.height * 0.5);
  await s.mouse.move(gb.x + gb.width * 0.75, gb.y + gb.height + 80);
  await p.getByText('A → B mesafe').waitFor(); await p.getByText('Kot farkı').first().waitFor();
  const satir = await p.locator('.profil-tablo tbody tr').count(); if (satir !== 3) throw new Error('nokta arası satır ' + satir);
  await foto('04-kesit-olcum');
});
console.log(`\n${gecti}/${n} adım geçti`); if (kalan.length) console.log('Kalanlar:', kalan.join(' | '));
await b.close();
