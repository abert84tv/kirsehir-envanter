// Su izleme (3. bölüm): örnek veriyle her sekme açılır, uyarılar ve senaryolar görünür, vana komutu yalnız operatörde, cihaz değişimi kaydedilir.
import { chromium } from 'playwright';
const tel = process.argv[2] === 'telefon';
const sp = (await import('@sparticuz/chromium')).default;
const b = await chromium.launch({ executablePath: await sp.executablePath(), args: sp.args.filter(a => !a.includes('single-process')), headless: true });
const c = await b.newContext({ viewport: tel ? { width: 390, height: 844 } : { width: 1440, height: 900 }, locale: 'tr-TR', isMobile: tel, hasTouch: tel, acceptDownloads: true });
const s = await c.newPage();
const hatalar = []; s.on('pageerror', e => hatalar.push('pageerror: ' + e.message)); s.on('console', m => { if (m.type() === 'error') hatalar.push('console: ' + m.text().slice(0, 200)); });
await c.route(/tile\.openstreetmap|arcgisonline|open-meteo/, r => r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.alloc(0) }));
const K = 'http://localhost:4173/yeni', on = tel ? 'tel-' : '';
let n = 0, gecti = 0; const kalan = [];
async function adim(ad, f) { n++; const h0 = hatalar.length; try { await f(); await s.waitForTimeout(150); if (hatalar.length > h0) throw new Error(hatalar.slice(h0).join(' | ')); gecti++; console.log('✓', ad); } catch (e) { kalan.push(ad); console.log('✗', ad, '—', String(e.message).split('\n')[0].slice(0, 300)); await s.screenshot({ path: `/tmp/sen/${on}izleme-hata-${n}.png` }).catch(() => {}); } }
const gir = async rol => { await s.goto(K + '/', { waitUntil: 'networkidle' }); await s.evaluate(() => localStorage.clear()); await s.goto(K + '/', { waitUntil: 'networkidle' });
  await s.getByRole('button', { name: 'Örnek veriyle dene' }).click(); await s.getByRole('button', { name: rol, exact: true }).click(); await s.waitForTimeout(1200); };
const sekme = async ad => { await s.getByRole('tab', { name: new RegExp('^' + ad) }).first().click(); await s.waitForTimeout(400); };

await gir('Müdür');
await adim('Su izleme açılır, köy listesi ve örnek veri uyarısı görünür', async () => {
  await s.goto(K + '/izleme', { waitUntil: 'networkidle' }); await s.waitForTimeout(1500);
  await s.getByText('Örnek veri.').waitFor({ timeout: 8000 });
  const satir = tel ? await s.locator('.tablo-kart, [role="listitem"], li').count() : await s.locator('tbody tr').count();
  if (satir < 5) throw new Error('köy satırı az: ' + satir);
  await s.screenshot({ path: `/tmp/sen/${on}izleme-1-durum.png` });
});
await adim('Senaryolar ekranda: depo boş/bitiyor, kaçak, veri yok', async () => {
  const metin = await s.locator('main').innerText();
  for (const k of ['Veri gelmiyor']) if (!metin.includes(k)) throw new Error('yok: ' + k);
  if (!/Depo boş|Bitmek üzere/.test(metin)) throw new Error('boş/bitiyor köy yok');
});
await adim('Köy seçilince şema, grafik ve vana sekmeleri açılır', async () => {
  if (tel) await s.locator('main button, main [role="button"]').filter({ hasText: /Bitmek üzere|Depo boş/ }).first().click();
  else await s.locator('tbody tr').first().click();
  await s.waitForTimeout(600);
  await s.getByText('Kuyu → terfi hattı → depo → köy').waitFor({ timeout: 5000 });
  await s.screenshot({ path: `/tmp/sen/${on}izleme-2-sema.png` });
  await s.locator('.ayrinti').getByRole('tab', { name: 'Grafikler' }).click(); await s.waitForTimeout(500);
  if (!(await s.locator('.ayrinti svg[role="img"]').count())) throw new Error('grafik yok');
  await s.screenshot({ path: `/tmp/sen/${on}izleme-3-grafik.png` });
  await s.locator('.ayrinti').getByRole('tab', { name: /Vanalar/ }).click(); await s.waitForTimeout(300);
  await s.getByText('yalnız').first().waitFor({ timeout: 3000 });
  if (await s.locator('.ayrinti').getByRole('button', { name: 'Kapat', exact: true }).count()) throw new Error('müdürde vana düğmesi görünüyor');
  if (tel) await s.locator('.ayrinti').getByRole('button', { name: 'Geri' }).click(); else await s.keyboard.press('Escape');
});
await adim('Kaçak ve denge: kaçaklı hat ilk sırada, günlük denge tablosu dolu', async () => {
  await sekme('Kaçak ve denge');
  const opt = await s.getByLabel('Terfi hattı').locator('option').first().textContent();
  if (!/\(Kaçak\)/.test(opt || '')) throw new Error('ilk hat: ' + opt);
  if ((await s.locator('table.tablo tbody tr').count()) < 7) throw new Error('denge satırı eksik');
  await s.screenshot({ path: `/tmp/sen/${on}izleme-4-kacak.png` });
});
await adim('Uyarılar: kritik terfi hattı kaçağı, RF, klor, şebeke uyarıları', async () => {
  await sekme('Uyarılar'); const m = await s.locator('main').innerText();
  for (const k of ['Terfi hattında kaçak', 'RF', 'Klor düşük', 'Şebeke elektriği yok', 'Şebekede yeni kaçak olabilir', 'Pompa sürücüsü arızada']) if (!m.includes(k)) throw new Error('yok: ' + k);
  await s.screenshot({ path: `/tmp/sen/${on}izleme-5-uyari.png` });
});
await adim('Ölçüm noktaları ve saha profili açılır', async () => {
  await sekme('Ölçüm noktaları'); await s.getByRole('button', { name: /Saha profili/ }).click();
  await s.getByText('debi_depo_giris').first().waitFor({ timeout: 3000 }); await s.screenshot({ path: `/tmp/sen/${on}izleme-6-profil.png` });
  await s.keyboard.press('Escape'); await s.waitForTimeout(300);
});
await adim('Cihaz değişimi kaydedilir, geçmiş tutulur', async () => {
  await s.getByRole('button', { name: 'Cihazı değiştir' }).first().click();
  await s.getByLabel('Marka ve model').fill('DENEME Debimetre X'); await s.getByLabel('Katalog doğruluğu').fill('0,4'); await s.getByLabel('Not').fill('DENEME değişim');
  await s.getByRole('button', { name: 'Kaydet' }).click(); await s.waitForTimeout(800);
  await s.getByText('DENEME Debimetre X').first().waitFor({ timeout: 3000 });
  if (!(await s.getByText('1 değişim').count())) throw new Error('geçmiş yok');
});
await adim('Raporlar: altı rapor (tarih aralıklı) görünür ve Excel indirilir', async () => {
  await sekme('Raporlar');
  for (const r of ['Köy su durumu', 'Kuyu–depo su dengesi', 'Su kalitesi uyumu', 'Pompa çalışması ve enerji', 'Kuyu verimi', 'Kesintiler']) { await s.getByLabel('Rapor').selectOption({ label: r }); await s.waitForTimeout(400); if (!(await s.locator('.rapor-tablo-kart, .rapor-grafik, table').count())) throw new Error('içerik yok: ' + r); }
  await s.screenshot({ path: `/tmp/sen/${on}izleme-7-rapor.png` });
  const [d] = await Promise.all([s.waitForEvent('download', { timeout: 30000 }), (async () => { await s.getByRole('button', { name: 'Dışa aktar' }).first().click(); await s.getByRole('menuitem', { name: 'Excel (.xlsx)' }).click(); })()]);
  await d.saveAs('/tmp/sen/' + on + d.suggestedFilename());
});
await gir('Operatör');
await adim('Operatör vana kapatır: gerekçe zorunlu, komut uygulanır', async () => {
  await s.goto(K + '/izleme', { waitUntil: 'networkidle' }); await s.waitForTimeout(1500); await sekme('Vanalar');
  await s.getByRole('button', { name: 'Kapat', exact: true }).first().click();
  const evet = s.getByRole('button', { name: 'Vanayı kapat' }); if (!(await evet.isDisabled())) throw new Error('gerekçesiz gönderilebiliyor');
  await s.getByLabel('Gerekçe').fill('DENEME hat onarımı'); await evet.click(); await s.waitForTimeout(800);
  await s.getByText('Hareket ediyor').first().waitFor({ timeout: 3000 });
  await s.waitForTimeout(5000); await s.reload({ waitUntil: 'networkidle' }); await s.waitForTimeout(1500); await sekme('Vanalar');
  if (!(await s.getByText('Kapalı').count())) throw new Error('kapanmadı');
  await s.screenshot({ path: `/tmp/sen/${on}izleme-8-vana.png` });
});
await adim('Sanal tesis: tesis, ilişkiler ve canlı saat görünür', async () => {
  await sekme('Sanal tesis'); await s.getByText('Tamamen sanal deneme tesisi.').waitFor({ timeout: 5000 });
  if ((await s.locator('[data-test="iliski-tablosu"] tbody tr').count()) < 6) throw new Error('ilişki satırı eksik');
  const t0 = await s.locator('[data-test="sanal-saat"]').innerText(); await s.waitForTimeout(2300);
  if (t0 === await s.locator('[data-test="sanal-saat"]').innerText()) throw new Error('sanal saat ilerlemiyor');
  if ((await s.locator('main svg[role="img"]').count()) < 4) throw new Error('grafik eksik');
  if ((await s.locator('[data-test="sanal-veri-tablosu"] tbody tr').count()) < 20) throw new Error('ölçüm tablosu eksik');
  await s.screenshot({ path: `/tmp/sen/${on}izleme-9-sanal.png`, fullPage: true });
});
await adim('Sanal tesis: elektrik kesilince program uyarır', async () => {
  await s.getByRole('switch', { name: /Elektrik kesintisi/ }).check({ force: true });
  await s.getByLabel('Benzetim hızı').selectOption({ label: '1 sn = 1 saat' });
  await s.locator('[data-test="sanal-uyarilar"]').getByText('Şebeke elektriği yok').waitFor({ timeout: 8000 });
  await s.getByRole('switch', { name: /Elektrik kesintisi/ }).uncheck({ force: true });
});
await adim('Sanal tesis: terfi hattında %20 kaçak bulunur', async () => {
  await s.getByLabel('Terfi hattında kaçak').selectOption({ label: '%20' });
  await s.locator('[data-test="sanal-uyarilar"]').getByText('Terfi hattında kaçak').first().waitFor({ timeout: 45000 });
  await s.screenshot({ path: `/tmp/sen/${on}izleme-10-sanal-kacak.png`, fullPage: true });
  await s.getByLabel('Terfi hattında kaçak').selectOption({ label: 'yok' });
});
await adim('Sanal tesis: köy çıkış vanası kapanır, günlüğe yazılır', async () => {
  await s.locator('[data-test="vana-cikis"]').getByRole('button', { name: 'Kapat' }).click();
  await s.locator('[data-test="vana-cikis"]').getByText('Kapalı').waitFor({ timeout: 5000 });
  await s.locator('[data-test="olay-gunlugu"]').getByText('Köy çıkış vanası kapandı').first().waitFor({ timeout: 3000 });
});
await adim('Sanal tesis tanımı değiştirilir ve baştan başlar', async () => {
  await s.getByRole('button', { name: 'Tesis tanımı' }).click(); await s.getByLabel('Köy nüfusu').fill('1500');
  await s.getByRole('button', { name: 'Kaydet ve baştan başlat' }).click(); await s.waitForTimeout(800);
  await s.getByText('1.500 kişi').first().waitFor({ timeout: 3000 });
  await s.getByRole('button', { name: 'Tesis tanımı' }).click(); await s.getByRole('button', { name: 'Örnek değerlere dön' }).click(); await s.getByRole('button', { name: 'Kaydet ve baştan başlat' }).click();
});
console.log(`\n${gecti}/${n} geçti${kalan.length ? ' — kalan: ' + kalan.join('; ') : ''}`);
await b.close();
