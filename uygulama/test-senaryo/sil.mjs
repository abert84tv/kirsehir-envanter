// Tesis kartında görünür Sil düğmesi: telefonda yeni depo ekle (yıl yazarken form bozulmaz), sonra sil, çöp kutusundan geri al
import { chromium } from 'playwright';
const tel = process.argv[2] === 'telefon';
const sp = (await import('@sparticuz/chromium')).default;
const b = await chromium.launch({ executablePath: await sp.executablePath(), args: sp.args.filter(a => !a.includes('single-process')), headless: true });
const c = await b.newContext({ viewport: tel ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: tel, hasTouch: tel, locale: 'tr-TR', permissions: ['geolocation'], geolocation: { latitude: 39.4523, longitude: 33.9107, accuracy: 8 } }); const s = await c.newPage();
await c.route(/tile\.openstreetmap|arcgisonline|open-meteo/, r => r.abort());
const hatalar = []; s.on('pageerror', e => hatalar.push(e.message));
const K = 'http://localhost:4173/yeni'; let n = 0, ok = 0;
const adim = async (ad, f) => { n++; try { await f(); if (hatalar.length) throw new Error(hatalar.splice(0).join('|')); ok++; console.log('✓', ad); } catch (e) { console.log('✗', ad, String(e.message).split('\n')[0]); await s.screenshot({ path: `/tmp/sen/sil-hata-${n}.png` }).catch(() => {}); } };
const git = async y => { await s.goto(K + y, { waitUntil: 'networkidle' }); await s.waitForTimeout(600); };
const veri = () => s.evaluate(() => JSON.parse(localStorage.getItem('ks2-deneme-veri') || '{}'));
await s.goto(K + '/', { waitUntil: 'networkidle' }); await s.evaluate(() => localStorage.clear()); await s.goto(K + '/', { waitUntil: 'networkidle' });
await s.getByRole('button', { name: 'Örnek veriyle dene' }).click(); await s.getByRole('button', { name: 'Müdür', exact: true }).click(); await s.waitForTimeout(1200);
let kod = '';
for (const yol of ['/harita', '/envanter']) await adim(`${yol}: yeni depo, yapım yılı yazılırken sayfa yeniden çizilse de tür depo kalır, yıl yazılır`, async () => {
  await git(yol);
  if (yol === '/envanter') await s.getByRole('button', { name: /Yeni tesis/ }).first().click(); else { await s.getByRole('button', { name: tel ? 'Ekle' : 'Tesis ekle' }).click(); await s.getByRole('menuitem', { name: /Bulunduğum yere/ }).click(); }
  const d = s.getByRole('dialog', { name: 'Yeni tesis' }); await d.getByLabel('Tür').selectOption('depo');
  if (yol === '/envanter') { await d.getByLabel('Köy / yerleşim').fill('DENEME Sil Köyü'); }
  const y = d.getByLabel(/Yapım yılı/).first(); await y.scrollIntoViewIfNeeded(); await y.click(); await s.keyboard.type('20');
  await s.evaluate(() => { dispatchEvent(new Event('focus')); document.dispatchEvent(new Event('visibilitychange')); dispatchEvent(new Event('resize')); }); await s.setViewportSize(tel ? { width: 390, height: 480 } : { width: 1440, height: 700 }); await s.waitForTimeout(600);
  await s.keyboard.type('19'); await s.setViewportSize(tel ? { width: 390, height: 844 } : { width: 1440, height: 900 });
  if (await d.getByLabel('Tür').inputValue() !== 'depo') throw new Error('tür değişti');
  if (await y.inputValue() !== '2019') throw new Error('yıl: ' + await y.inputValue());
  kod = (await d.innerText()).match(/KS-DEP-\d+/)[0];
  await d.getByRole('button', { name: 'Kaydet' }).click(); await s.locator('.bildirim').filter({ hasText: 'kaydedildi' }).first().waitFor({ timeout: 8000 });
  const t = (await veri()).tesisler.find(x => x.kod === kod); if (!t || t.tur !== 'depo' || t.yil !== '2019') throw new Error(JSON.stringify(t && { tur: t.tur, yil: t.yil }));
});
await adim('Tesis kartında görünür "Sil" düğmesi: onay sorulur, çöp kutusuna gider, geri alınır', async () => {
  const t = (await veri()).tesisler.find(x => x.kod === kod);
  await git(`/envanter?sec=${t.id}`); const p = s.locator('.ayrinti');
  await p.getByRole('button', { name: 'Sil', exact: true }).click();
  const o = s.getByRole('alertdialog').or(s.getByRole('dialog')).filter({ hasText: 'silinsin mi?' }); await o.waitFor(); await o.getByRole('button', { name: 'Sil', exact: true }).click();
  await s.locator('.bildirim').filter({ hasText: 'çöpe atıldı' }).first().waitFor({ timeout: 8000 });
  if ((await veri()).tesisler.some(x => x.kod === kod)) throw new Error('silinmedi');
  await git('/yonetim/cop'); await s.locator('tr, .liste-sade__oge, .kart-satir').filter({ hasText: kod }).first().getByRole('button', { name: /Geri/ }).click();
  await s.getByRole('alertdialog').or(s.getByRole('dialog').filter({ hasText: 'geri getirilsin mi' })).getByRole('button', { name: 'Geri getir' }).click(); await s.locator('.bildirim').filter({ hasText: 'geri getirildi' }).first().waitFor({ timeout: 8000 });
  await s.waitForTimeout(1200); if (!(await veri()).tesisler.some(x => x.kod === kod)) throw new Error('geri gelmedi');
});
await adim('Silme yetkisi olmayan rolde (Operatör) düğme görünmez', async () => {
  await git('/'); await s.getByRole('button', { name: 'Kullanıcı menüsü' }).click(); await s.getByRole('menuitem', { name: /Operatör/ }).click(); await s.waitForTimeout(800);
  const t = (await veri()).tesisler[0]; await git(`/envanter?sec=${t.id}`); await s.locator('.ayrinti').waitFor();
  if (await s.locator('.ayrinti').getByRole('button', { name: 'Sil', exact: true }).count()) throw new Error('operatörde görünüyor');
});
console.log(`\n${ok}/${n} geçti`); await b.close();
