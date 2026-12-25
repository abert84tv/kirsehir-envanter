import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const sp = (await import('@sparticuz/chromium')).default;
const yol = process.argv[2] || '/envanter';
const b = await chromium.launch({ executablePath: await sp.executablePath(), args: sp.args.filter(a => !a.includes('single-process')), headless: true });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'tr-TR', permissions: ['geolocation'], geolocation: { latitude: 39.4523, longitude: 33.9107, accuracy: 8 } }); const s = await c.newPage();
await c.route(/tile\.openstreetmap|arcgisonline|open-meteo/, r => r.abort());
s.on('pageerror', e => console.log('ERR', e.message));
const foto = async ad => { const cdp = await c.newCDPSession(s); const r = await cdp.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`/tmp/sen/rp-${ad}.png`, Buffer.from(r.data, 'base64')); await cdp.detach(); };
const K = 'http://localhost:4173/yeni';
await s.goto(K + '/', { waitUntil: 'networkidle' }); await s.evaluate(() => localStorage.clear()); await s.goto(K + '/', { waitUntil: 'networkidle' });
await s.getByRole('button', { name: 'Örnek veriyle dene' }).click(); await s.getByRole('button', { name: 'Yönetici', exact: true }).click(); await s.waitForTimeout(1200);
await s.goto(K + yol, { waitUntil: 'networkidle' }); await s.waitForTimeout(800);
if (yol === '/envanter') await s.getByRole('button', { name: /Yeni tesis/ }).first().click();
else { await s.getByRole('button', { name: 'Ekle' }).click(); await s.getByRole('menuitem', { name: /Bulunduğum yere/ }).click(); }
const d = s.getByRole('dialog', { name: 'Yeni tesis' }); await d.waitFor();
await d.getByLabel('Tür').selectOption('depo'); await s.waitForTimeout(500);
console.log('tür sonrası:', await d.getByLabel('Tür').inputValue(), (await d.innerText()).match(/KS-[A-Z]+-\d+/)?.[0]);
await foto('1');
const yil = d.getByLabel(/Yapım yılı/).first(); console.log('yıl alanı sayısı', await d.getByLabel(/Yapım yılı/).count());
await yil.scrollIntoViewIfNeeded(); await yil.tap(); await s.waitForTimeout(300); await s.keyboard.type('20');
// klavye açılınca görünür alan küçülür; sayfa da arkada yeniden çizilir (pencereye dönüş, veri tazeleme)
await s.evaluate(() => { dispatchEvent(new Event('focus')); document.dispatchEvent(new Event('visibilitychange')); dispatchEvent(new Event('resize')); }); await s.waitForTimeout(600);
await s.keyboard.type('18'); console.log('odak:', await s.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.id || document.activeElement?.tagName));
// klavye açılınca görünür alan küçülür
await s.setViewportSize({ width: 390, height: 500 }); await s.waitForTimeout(800);
console.log('dialog açık mı', await s.getByRole('dialog', { name: 'Yeni tesis' }).count());
if (await d.count()) console.log('tür:', await d.getByLabel('Tür').inputValue(), 'yıl:', await d.getByLabel(/Yapım yılı/).first().inputValue(), (await d.innerText()).match(/KS-[A-Z]+-\d+/)?.[0]);
await foto('2'); await b.close();
