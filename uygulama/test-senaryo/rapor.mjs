// Raporlar: her rapor açılır, ekranda hata olmadığı ve dışa aktarmaların (Excel, Word, PDF, JPEG, CSV) indirildiği denenir.
import { chromium } from 'playwright';
const tel = process.argv[2] === 'telefon';
const hepsi = process.argv.includes('hepsi');
const sp = (await import('@sparticuz/chromium')).default;
const b = await chromium.launch({ executablePath: await sp.executablePath(), args: sp.args.filter(a => !a.includes('single-process')), headless: true });
const c = await b.newContext({ viewport: tel ? { width: 390, height: 844 } : { width: 1440, height: 900 }, locale: 'tr-TR', isMobile: tel, hasTouch: tel, acceptDownloads: true });
const s = await c.newPage();
const hatalar = []; s.on('pageerror', e => hatalar.push('pageerror: ' + e.message)); s.on('console', m => { if (m.type() === 'error') hatalar.push('console: ' + m.text().slice(0, 200)); });
await c.route(/tile\.openstreetmap|arcgisonline|open-meteo/, r => r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.alloc(0) }));
const K = 'http://localhost:4173/yeni', on = tel ? 'tel-' : '';
let n = 0, gecti = 0; const kalan = [];
async function adim(ad, f) { n++; const h0 = hatalar.length; try { await f(); await s.waitForTimeout(150); if (hatalar.length > h0) throw new Error(hatalar.slice(h0).join(' | ')); gecti++; console.log('✓', ad); } catch (e) { kalan.push(ad); console.log('✗', ad, '—', String(e.message).split('\n')[0].slice(0, 300)); await s.screenshot({ path: `/tmp/sen/${on}rapor-hata-${n}.png` }).catch(() => {}); } }
await s.goto(K + '/', { waitUntil: 'networkidle' }); await s.evaluate(() => localStorage.clear()); await s.goto(K + '/', { waitUntil: 'networkidle' });
await s.getByRole('button', { name: 'Örnek veriyle dene' }).click(); await s.getByRole('button', { name: 'Müdür', exact: true }).click(); await s.waitForTimeout(1200);
await s.goto(K + '/raporlar', { waitUntil: 'networkidle' }); await s.waitForTimeout(800);
const idler = await s.evaluate(async () => (await import('/yeni/assets/' + '')).catch?.(() => null)).catch(() => null);
const raporlar = tel ? await s.getByLabel('Rapor').locator('option').allTextContents() : await s.locator('.raporlar__oge').allTextContents();
console.log(raporlar.length, 'rapor');
const indir = async (bicim, ad) => {
  const [d] = await Promise.all([s.waitForEvent('download', { timeout: 30000 }), (async () => { await s.getByRole('button', { name: 'Dışa aktar' }).first().click(); await s.getByRole('menuitem', { name: bicim }).click(); })()]);
  const yol = `/tmp/rapor/${on}${ad}-${d.suggestedFilename()}`; await d.saveAs(yol); return yol;
};
for (const [i, ad] of raporlar.entries()) {
  await adim(`${ad}: açılır, grafik/tablo görünür`, async () => {
    if (tel) await s.getByLabel('Rapor').selectOption({ label: ad }); else await s.locator('.raporlar__oge', { hasText: ad }).first().click();
    await s.waitForTimeout(500);
    await s.getByRole('heading', { name: ad, level: 2 }).waitFor({ timeout: 5000 });
    const son90 = s.getByRole('button', { name: 'Son 3 ay' });
    if (await son90.count()) await son90.click();
    await s.waitForTimeout(400);
    if (!(await s.locator('.rapor-tablo-kart, .rapor-grafik').count())) throw new Error('içerik yok');
    if (i < 3 || hepsi) await s.screenshot({ path: `/tmp/sen/${on}rapor-${i}.png`, fullPage: false });
  });
  const bicimler = hepsi || i === 0 || i === 1 ? ['Excel (.xlsx)', 'Word (.docx)', 'PDF', 'Resim (JPEG)', 'CSV (düz tablo)'] : ['Excel (.xlsx)'];
  for (const bc of bicimler) await adim(`${ad}: ${bc} indirilir`, async () => { await indir(bc, String(i).padStart(2, '0')); });
}
await adim('Gün sayısı serbest: "Son 45 gün" yazılınca dönem değişir', async () => {
  if (tel) await s.getByLabel('Rapor').selectOption({ label: 'Arıza raporu' }); else await s.locator('.raporlar__oge', { hasText: 'Arıza raporu' }).click();
  await s.getByLabel('Son kaç gün').fill('45'); await s.waitForTimeout(500);
  const t = await s.locator('.tarih-araligi__ozet').textContent(); if (!/45 gün/.test(t)) throw new Error(t);
});
await adim('Envanter listesi dışa aktarılır (Excel)', async () => { await s.goto(K + '/envanter', { waitUntil: 'networkidle' }); await s.waitForTimeout(600); await indir('Excel (.xlsx)', 'envanter'); });
await adim('Ambar hareketleri dönemli süzülür ve dışa aktarılır (PDF)', async () => { await s.goto(K + '/ambar?gorunum=hareket', { waitUntil: 'networkidle' }); await s.waitForTimeout(600); await s.getByRole('button', { name: 'Son 3 ay' }).click(); await s.waitForTimeout(300); await indir('PDF', 'ambar-hareket'); });
await adim('Bakım listesi dışa aktarılır (Word)', async () => { await s.goto(K + '/bakim', { waitUntil: 'networkidle' }); await s.waitForTimeout(600); await indir('Word (.docx)', 'bakim'); });
await adim('Arızalar dışa aktarılır (JPEG)', async () => { await s.goto(K + '/isler?gorunum=liste', { waitUntil: 'networkidle' }); await s.waitForTimeout(600); await indir('Resim (JPEG)', 'ariza'); });
console.log(`\n${gecti}/${n} adım geçti`); if (kalan.length) console.log('Kalan:', kalan.join(' · '));
await b.close();
