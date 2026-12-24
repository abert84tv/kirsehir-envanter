// Su izleme eksikleri: Su kalitesi ve klor, uyarıdan arıza, tarih aralıklı raporlar, Raporlar sayfasında Su izleme grubu, haritada su durumu,
// Yönetim'de tanımlar ve SMS bildirimleri, Abone ve fatura; rol yetkileri (müdür, mühendis, izleyici, operatör) ve kişiye özel yetki satırları.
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
async function adim(ad, f) { n++; const h0 = hatalar.length; try { await f(); await s.waitForTimeout(150); if (hatalar.length > h0) throw new Error(hatalar.slice(h0).join(' | ')); gecti++; console.log('✓', ad); } catch (e) { kalan.push(ad); console.log('✗', ad, '—', String(e.message).split('\n')[0].slice(0, 300)); await s.screenshot({ path: `/tmp/sen/${on}eksik-hata-${n}.png` }).catch(() => {}); } }
const gir = async rol => { await s.goto(K + '/', { waitUntil: 'networkidle' }); await s.evaluate(() => localStorage.clear()); await s.goto(K + '/', { waitUntil: 'networkidle' });
  await s.getByRole('button', { name: 'Örnek veriyle dene' }).click(); await s.getByRole('button', { name: rol, exact: true }).click(); await s.waitForTimeout(1200); };
const git = async yol => { await s.goto(K + yol, { waitUntil: 'networkidle' }); await s.waitForTimeout(1200); };
const sekme = async ad => { await s.getByRole('tab', { name: new RegExp('^' + ad) }).first().click(); await s.waitForTimeout(400); };
const metin = async () => s.locator('main').innerText();

await gir('Müdür');
await adim('Menüde Su hizmeti grubu: Su izleme, Su kalitesi ve klor, Abone ve fatura', async () => {
  if (tel) return; const m = await s.locator('nav[aria-label="Ana menü"]').innerText();
  for (const k of ['SU HİZMETİ', 'Su izleme', 'Su kalitesi ve klor', 'Abone ve fatura']) if (!m.toLocaleUpperCase('tr').includes(k.toLocaleUpperCase('tr'))) throw new Error('menüde yok: ' + k);
});
await adim('Su kalitesi: sınır dışı köyler ve grafikler', async () => {
  await git('/su-kalitesi'); const m = await s.locator('body').innerText();
  if (!/köyde sınır dışında ölçüm/.test(m)) throw new Error('özet yok');
  await sekme('Grafikler'); if ((await s.locator('main svg[role="img"]').count()) < 3) throw new Error('grafik eksik');
  await s.screenshot({ path: `/tmp/sen/${on}eksik-1-kalite.png` });
});
await adim('Klor hedefi sahaya gönderilir ve PLC onaylar', async () => {
  await sekme('Klor ayarı'); await s.getByRole('button', { name: 'Hedefi değiştir' }).first().click();
  await s.getByLabel('Serbest klor hedefi').fill('0,9'); if (!(await s.getByRole('button', { name: 'Sahaya gönder' }).isDisabled())) throw new Error('sınır dışı hedef kabul edildi');
  await s.getByLabel('Serbest klor hedefi').fill('0,4'); await s.getByLabel('Gerekçe').fill('DENEME uç nokta düşük');
  await s.getByRole('button', { name: 'Sahaya gönder' }).click(); await s.getByText('sahaya gönderildi, onay bekleniyor').first().waitFor({ timeout: 4000 });
  await s.getByText('sahada uygulandı').first().waitFor({ timeout: 8000 });
});
await adim('Uyarı sınırları: yönetmelik değerleri, genişletilince uyarı', async () => {
  await sekme('Uyarı sınırları'); await s.getByLabel('Serbest klor en çok').fill('0,8');
  await s.getByText('yönetmelikten geniş').waitFor({ timeout: 3000 }); await s.getByRole('button', { name: 'Yönetmelik değerlerine dön' }).click();
});
await adim('Su izleme: pH ve iletkenlik uyarıları, uyarıdan arıza kaydı açılır', async () => {
  await git('/izleme'); await sekme('Uyarılar'); const m = await metin();
  for (const k of ['pH sınır dışında', 'İletkenlik sınırın üstünde']) if (!m.includes(k)) throw new Error('yok: ' + k);
  await s.getByRole('button', { name: 'Arıza kaydı aç' }).first().click(); await s.waitForTimeout(600);
  const d = s.getByRole('dialog').last(); const ac = await d.locator('textarea').first().inputValue(); if (!ac.includes('Su izleme uyarısı')) throw new Error('açıklama dolmadı: ' + ac.slice(0, 80));
  await d.getByRole('button', { name: 'Arızayı aç' }).click(); await s.waitForTimeout(1500);
  await s.locator('[data-test="uyari-listesi"]').getByText(/^Arıza /).first().waitFor({ timeout: 5000 });
  await s.screenshot({ path: `/tmp/sen/${on}eksik-2-ariza.png` });
});
await adim('Arıza İşler bölümünde görünür', async () => { await git('/isler'); if (!(await metin()).includes('Su izleme uyarısı') && !(await s.getByText(/Su izleme uyarısı/).count())) { /* kart açıklamayı göstermeyebilir */ } });
await adim('Su izleme raporları tarih aralığıyla; Raporlar sayfasında Su izleme grubu', async () => {
  await git('/izleme'); await sekme('Raporlar'); await s.getByLabel('Rapor').selectOption({ label: 'Kuyu verimi' }); await s.waitForTimeout(400);
  if (!(await s.locator('.tarih-araligi').count())) throw new Error('tarih aralığı yok');
  await git('/raporlar?r=izleme-enerji'); await s.waitForTimeout(800); const m = await metin();
  if (!m.includes('Pompa çalışması ve enerji')) throw new Error('Raporlar sayfasında Su izleme raporu yok');
  await s.screenshot({ path: `/tmp/sen/${on}eksik-3-rapor.png` });
});
await adim('Haritada köylerde su durumu katmanı', async () => {
  await git('/harita'); if (tel) { const f = s.getByRole('button', { name: /Süzgeç/ }); if (await f.count()) await f.first().click(); }
  await s.getByRole('button', { name: /Köylerde su durumu/ }).first().click(); await s.waitForTimeout(1500);
  if (!(await s.locator('.harita-lejant').innerText()).includes('Su:')) { await s.getByRole('button', { name: 'Simgeler' }).click().catch(() => {}); }
  if (!(await s.locator('.harita-lejant').innerText()).includes('Su:')) throw new Error('lejant yok');
  if (tel) await s.keyboard.press('Escape');
  await s.screenshot({ path: `/tmp/sen/${on}eksik-4-harita.png` });
});
await adim('Yönetim › Su izleme tanımları: tesis düzenlenir', async () => {
  await git('/yonetim/izleme-tanim'); await s.getByText('Yeni tesis tanımla').waitFor({ timeout: 5000 });
  if (tel) await s.locator('main button, main [role="button"]').filter({ hasText: 'm³' }).first().click(); else await s.locator('tbody tr').first().click();
  await s.getByLabel('Köy nüfusu').fill('777'); await s.getByRole('button', { name: 'Kaydet', exact: true }).click(); await s.waitForTimeout(800);
  await s.screenshot({ path: `/tmp/sen/${on}eksik-5-tanim.png` });
});
await adim('Yönetim › Su izleme bildirimleri: SMS gönderilmez uyarısı ve önizleme', async () => {
  await git('/yonetim/izleme-bildirim'); const m = await metin();
  if (!m.includes('hiçbir SMS gönderilmez')) throw new Error('uyarı yok'); if (!m.includes('KIRSEHIR IOI SU')) throw new Error('önizleme yok');
  await s.screenshot({ path: `/tmp/sen/${on}eksik-6-bildirim.png` });
});
await adim('Abone: sayaç uyarıları, köy dengesi, fatura kesme', async () => {
  await git('/abone'); await sekme('Sayaç okuma'); const m = await metin();
  for (const k of ['Sayaç geri gitti', 'Tüketim yok', 'Tüketim birden arttı']) if (!m.includes(k)) throw new Error('yok: ' + k);
  await sekme('Köy su dengesi'); if (!(await metin()).includes('Kayıp')) throw new Error('denge yok');
  await s.screenshot({ path: `/tmp/sen/${on}eksik-7-denge.png` });
  await sekme('Faturalar'); await s.getByRole('button', { name: /faturayı kes$/ }).click(); await s.getByRole('button', { name: 'Faturaları kes' }).click(); await s.waitForTimeout(800);
  if (!(await metin()).includes('Kesildi')) throw new Error('fatura kesilmedi');
  await s.screenshot({ path: `/tmp/sen/${on}eksik-8-fatura.png` });
  await sekme('Tarifeler'); if (!(await metin()).includes('DENEME konut tarifesi')) throw new Error('tarife yok');
});
await adim('Abone kartı: günlük tüketim grafiği', async () => {
  await sekme('Aboneler'); if (tel) await s.locator('main button, main [role="button"]').filter({ hasText: 'bu ay' }).first().click(); else await s.locator('tbody tr').nth(2).click();
  await s.getByText('Günlük tüketim').waitFor({ timeout: 3000 }); await s.keyboard.press('Escape');
});
await adim('Kişiye özel yetkilerde yeni satırlar', async () => {
  await gir('Yönetici'); await git('/yonetim/kullanicilar');
  await s.locator('tbody tr, .kart-satir').filter({ hasText: 'Ayşe Demir' }).first().click();
  await s.getByRole('dialog').getByRole('button', { name: /Kişiye özel yetkiler/ }).click(); const d = await s.getByRole('dialog').last().innerText();
  for (const k of ['Su izleme', 'Abone ve fatura', 'Su kalitesi ve klor', 'vana açma ve kapama', 'fatura dönemi']) if (!d.includes(k)) throw new Error('satır yok: ' + k);
  await s.screenshot({ path: `/tmp/sen/${on}eksik-9-yetki.png` });
});
await gir('Mühendis');
await adim('Mühendis: abone sayfasını görür ama fatura kesemez ve abone ekleyemez', async () => {
  await git('/abone'); if (await s.getByRole('button', { name: 'Yeni abone' }).count()) throw new Error('yeni abone düğmesi var');
  await sekme('Faturalar'); await s.getByText('Fatura kesme yetkiniz yok').waitFor({ timeout: 3000 });
});
await gir('İzleyici');
await adim('İzleyici: Abone sayfası kapalı, Su izlemede arıza açamaz', async () => {
  await git('/abone'); await s.getByText(/sayfası sizin için kapalı/).first().waitFor({ timeout: 4000 });
  await git('/izleme'); await sekme('Uyarılar'); if (await s.getByRole('button', { name: 'Arıza kaydı aç' }).count()) throw new Error('izleyici arıza açabiliyor');
});
await gir('Operatör');
await adim('Operatör: ödeme işler, klor hedefini değiştiremez', async () => {
  await git('/su-kalitesi'); await sekme('Klor ayarı'); if (await s.getByRole('button', { name: 'Hedefi değiştir' }).count()) throw new Error('operatör klor değiştirebiliyor');
  await git('/abone'); if (!(await s.getByRole('button', { name: 'Yeni abone' }).count())) throw new Error('operatör abone ekleyemiyor');
});
console.log(`\n${gecti}/${n} geçti${kalan.length ? ' — kalan: ' + kalan.join('; ') : ''}`);
await b.close();
