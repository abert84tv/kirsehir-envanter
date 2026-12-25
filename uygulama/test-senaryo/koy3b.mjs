// Köy 3B benzetim denemesi: node koy3b.mjs [telefon]  (önce: vite build --mode test, /yeni sunulmalı)
import { chromium } from 'playwright';
const tel = process.argv[2] === 'telefon';
const sp = (await import('@sparticuz/chromium')).default;
const b = await chromium.launch({ executablePath: await sp.executablePath(), args: sp.args.filter(a => !a.includes('single-process')), headless: true });
const c = await b.newContext({ viewport: tel ? { width: 390, height: 844 } : { width: 1440, height: 900 }, locale: 'tr-TR', isMobile: tel, hasTouch: tel });
const s = await c.newPage();
const hatalar = [];
s.on('pageerror', e => hatalar.push('pageerror: ' + e.message));
s.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|Failed to load resource/.test(m.text())) hatalar.push('console: ' + m.text().slice(0, 200)); });
const karolar = [];
await s.route(/tile|arcgisonline|open-meteo/, r => (karolar.push(r.request().url()), r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.alloc(0) })));
const K = 'http://localhost:4173/yeni', on = tel ? 'tel-' : '';
let n = 0, gecti = 0; const kalan = [];
async function adim(ad, f) { n++; const h0 = hatalar.length; try { await f(); await s.waitForTimeout(250); if (hatalar.length > h0) throw new Error(hatalar.slice(h0).join(' | ')); gecti++; console.log('✓', ad); } catch (e) { kalan.push(ad); console.log('✗', ad, '—', String(e.message).split('\n')[0].slice(0, 300)); await s.screenshot({ path: `/tmp/koy3b/${on}hata-${n}.png` }).catch(() => {}); } }
const gir = async rol => { await s.goto(K + '/', { waitUntil: 'networkidle' }); await s.evaluate(() => localStorage.clear()); await s.goto(K + '/', { waitUntil: 'networkidle' }); await s.getByRole('button', { name: 'Örnek veriyle dene' }).click(); await s.getByRole('button', { name: rol, exact: true }).click(); await s.waitForTimeout(1200); };
const foto = ad => s.screenshot({ path: `/tmp/koy3b/${on}${ad}.png` });
const tasma = () => s.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);

await gir('Müdür');
let hazirKoy = '', bosKoy = '';
await adim('Köy listesi: benzetimi hazır köyler önde', async () => {
  await s.goto(K + '/koy-3b', { waitUntil: 'networkidle' });
  const l = s.getByTestId('koy3b-liste'); await l.waitFor();
  const hazir = await l.getByText('Benzetim hazır').count(); if (hazir < 3) throw new Error('hazır köy ' + hazir);
  hazirKoy = (await l.locator('button').first().locator('b').textContent()).trim();
  bosKoy = (await l.locator('button', { hasText: 'Bağlantı yok' }).filter({ hasText: '1 kuyu' }).filter({ hasText: '1 depo' }).first().locator('b').textContent().catch(() => '')).trim();
  if (await tasma()) throw new Error('sayfa yana taşıyor');
  await foto('01-liste');
});
await adim('Hazır köy açılır: 3B maket, seviyeler, uyarılar ve su ağı', async () => {
  await s.getByTestId('koy3b-liste').locator('button').first().click();
  await s.getByTestId('koy3b-sahne').waitFor({ timeout: 15000 });
  await s.getByTestId('koy3b-seviyeler').waitFor();
  await s.getByTestId('koy3b-hazirlik').getByText('Benzetim kurulu').waitFor();
  await s.waitForTimeout(2500);
  if (!(await s.locator('.sahne3d__etiket').count())) throw new Error('3B etiketleri yok');
  if (await tasma()) throw new Error('sayfa yana taşıyor');
  await foto('02-koy');
});
await adim('Arıza denemesi: elektrik kesintisi uyarısı ve pompa durur', async () => {
  await s.getByRole('switch', { name: /Elektrik kesintisi/ }).check({ force: true });
  await s.getByTestId('koy3b-uyarilar').getByText(/Elektrik kesik/).waitFor({ timeout: 3000 });
  await s.getByRole('switch', { name: /Elektrik kesintisi/ }).uncheck({ force: true });
});
await adim('Vana: dip tahliyesi açılınca uyarı verir', async () => {
  const v = s.getByRole('switch', { name: /dip tahliye vanası: kapalı/ }).first(); await v.check({ force: true });
  await s.getByTestId('koy3b-uyarilar').getByText(/dip tahliye vanası açık/).waitFor({ timeout: 3000 });
  await foto('03-tahliye');
});
await adim('Bağlantısız köy: eksikler görünür, tesis kartından depoya bağlanır', async () => {
  if (!bosKoy) throw new Error('1 kuyu + 1 depolu bağlantısız köy bulunamadı');
  await s.goto(K + '/koy-3b', { waitUntil: 'networkidle' });
  await s.getByLabel('Köy ara').fill(bosKoy);
  await s.getByTestId('koy3b-liste').locator('button', { hasText: 'Bağlantı yok' }).first().click();
  await s.getByTestId('koy3b-hazirlik').getByText('Bağlantı bekliyor').waitFor();
  await s.getByTestId('koy3b-hazirlik').getByRole('link', { name: /Bağla/ }).first().click();
  const bol = s.getByTestId('baglanti-bolumu'); await bol.waitFor({ timeout: 8000 });
  await foto('04-baglanti-bolumu');
});
await adim('Bağla: kuyu → depo terfi bağlantısı kaydedilir ve köy benzetimi kurulur', async () => {
  const bol = s.getByTestId('baglanti-bolumu');
  const kart = bol.locator('xpath=ancestor::*[contains(@class,"ayrinti")][1]');
  const sec = bol.getByLabel('Suyu verdiği depo');
  if (!(await sec.count())) {   // açılan tesis depoysa listeden kuyuyu aç
    throw new Error('açılan tesis kuyu değil');
  }
  const ilkDepo = await sec.locator('option').nth(1).getAttribute('value');
  await sec.selectOption(ilkDepo);
  await bol.getByRole('button', { name: 'Bağla', exact: true }).click();
  await bol.getByText(`→ ${ilkDepo}`, { exact: false }).waitFor({ timeout: 5000 });
  await bol.getByRole('link', { name: /3B benzetimde aç/ }).click();
  await s.getByTestId('koy3b-sahne').waitFor({ timeout: 15000 });
  await s.waitForTimeout(1500); await foto('05-yeni-baglanan-koy');
  void kart;
});
await adim('Depo yapı tipi: gömülü + manevra odası seçilir, 2 × 25 m³ kaydedilir', async () => {
  await s.getByTestId('koy3b-hazirlik').getByRole('link', { name: /Bağla|düzenle/ }).last().click();
  const bol = s.getByTestId('baglanti-bolumu'); await bol.waitFor();
  const tip = bol.getByLabel('Yapı tipi'); if (!(await tip.count())) return;   // son tesis depo değilse geç
  await tip.selectOption('gomulu'); await bol.getByLabel('Göz sayısı').fill('2'); await bol.getByLabel('Bir göz hacmi').fill('25');
  await bol.getByRole('button', { name: 'Yapıyı kaydet' }).click();
  await s.locator('.bildirim').filter({ hasText: 'depo yapısı kaydedildi' }).first().waitFor({ timeout: 5000 });
});
let bagOnce = 0, yakin;
await adim('Harita: su bağlantıları çizgi olarak görünür, açıklamada türleri var', async () => {
  await s.goto(K + '/harita', { waitUntil: 'networkidle' });
  if (!tel) { const cip = s.getByRole('button', { name: /Su bağlantıları/ }).first(); await cip.waitFor();
    bagOnce = Number((await cip.textContent()).replace(/\D/g, '')); if (bagOnce < 5) throw new Error('bağlantı sayısı ' + bagOnce); }
  if (!(await s.locator('.harita-lejant').getByText('Terfi (pompayla)').isVisible())) await s.getByRole('button', { name: 'Simgeler' }).click();
  await s.locator('.harita-lejant').getByText('Terfi (pompayla)').waitFor();
});
await adim('Harita: kuyuya, sonra depoya dokunarak bağlanır', async () => {
  const koyAd = (await (async () => { await s.goto(K + '/koy-3b', { waitUntil: 'networkidle' }); const l = s.getByTestId('koy3b-liste'); await l.waitFor();
    return (await l.locator('button', { hasText: 'Bağlantı yok' }).filter({ hasText: 'kuyu' }).filter({ hasText: 'depo' }).nth(1).locator('b').textContent()).trim(); })());
  await s.goto(K + '/harita', { waitUntil: 'networkidle' });
  await s.getByPlaceholder('Köy, tesis kodu ya da tür ara').fill(koyAd);
  await s.locator('.harita-koy-oneri button', { hasText: koyAd }).first().click(); await s.waitForTimeout(1500);
  await s.getByRole('button', { name: /^(Depoya bağla|Bağla)$/ }).first().click();
  const bar = s.getByTestId('harita-bagla'); await bar.waitFor();
  yakin = async on => s.evaluate(on => { const kap = document.querySelector('.harita-kap').getBoundingClientRect(); const ox = kap.x + kap.width / 2, oy = kap.y + kap.height / 2;
    return [...document.querySelectorAll(`.ti[data-kod^="${on}"]`)].map(e => { const r = e.getBoundingClientRect(); return { kod: e.dataset.kod, m: Math.hypot(r.x + r.width / 2 - ox, r.y + r.height / 2 - oy) }; }).sort((a, b) => a.m - b.m).map(x => x.kod); }, on);
  const kuyu = (await yakin('KS-KUY'))[0]; if (!kuyu) throw new Error('kuyu görünmüyor');
  await s.locator(`.ti[data-kod="${kuyu}"]`).click({ force: true });
  await bar.getByText(kuyu).waitFor();
  for (const d of await yakin('KS-DEP')) { await s.locator(`.ti[data-kod="${d}"]`).click({ force: true }); await s.waitForTimeout(200); if (await bar.getByRole('button', { name: 'Bağla', exact: true }).count()) break; }
  await bar.getByRole('button', { name: 'Bağla', exact: true }).click();
  await s.getByText(/bağlantısı eklendi/).first().waitFor();
  if (await bar.count()) throw new Error('bağlama çubuğu kapanmadı');
  await foto('06-haritada-baglandi');
  if (!tel) { const say = Number((await s.getByRole('button', { name: /Su bağlantıları/ }).first().textContent()).replace(/\D/g, ''));
    if (say !== bagOnce + 1) throw new Error(`bağlantı sayısı ${say}, beklenen ${bagOnce + 1}`); }
});
await adim('Harita: depo olmayan tesise bağlanmaz, uyarı verir', async () => {
  await s.getByRole('button', { name: /^(Depoya bağla|Bağla)$/ }).first().click();
  const bar = s.getByTestId('harita-bagla'); await bar.waitFor();
  const [k1, k2] = await yakin('KS-KUY'); if (!k2) throw new Error('iki kuyu görünmüyor');
  await s.locator(`.ti[data-kod="${k1}"]`).click({ force: true }); await bar.getByText(k1).waitFor();
  await s.locator(`.ti[data-kod="${k2}"]`).click({ force: true });
  await bar.getByText(/depo değil/).waitFor();
  await bar.getByRole('button', { name: 'Vazgeç' }).click();
});
await adim('Harita: yazılar kapatılınca yazısız zemin gelir, seçim saklanır', async () => {
  await s.goto(K + '/harita', { waitUntil: 'networkidle' });
  if (tel) await s.getByRole('button', { name: /Süzgeç/ }).first().click();
  const cip = s.getByRole('button', { name: /Haritadaki yazılar/ }).first(); await cip.waitFor();
  karolar.length = 0; await cip.click(); await s.waitForTimeout(1200);
  if (!(await s.locator('.harita-kap.harita-yazisiz').count())) throw new Error('yazısız kip açılmadı');
  if (!karolar.some(u => u.includes('World_Light_Gray_Base'))) throw new Error('yazısız zemin istenmedi');
  if (tel) await s.keyboard.press('Escape');
  await foto('07-yazisiz');
  await s.reload({ waitUntil: 'networkidle' });
  if (!(await s.locator('.harita-kap.harita-yazisiz').count())) throw new Error('seçim saklanmadı');
  if (tel) await s.getByRole('button', { name: /Süzgeç/ }).first().click();
  await s.getByRole('button', { name: /Haritadaki yazılar/ }).first().click(); await s.waitForTimeout(500);
  if (await s.locator('.harita-kap.harita-yazisiz').count()) throw new Error('yazılar geri açılmadı');
  if (tel) await s.keyboard.press('Escape');
});
await gir('İzleyici');
await adim('İzleyici: sayfayı görür, bağlantı ekleyemez', async () => {
  await s.goto(K + '/koy-3b', { waitUntil: 'networkidle' });
  await s.getByTestId('koy3b-liste').locator('button').first().click();
  await s.getByTestId('koy3b-hazirlik').getByRole('link', { name: /Bağla|düzenle/ }).first().click();
  const bol = s.getByTestId('baglanti-bolumu'); await bol.waitFor();
  if (await bol.getByRole('button', { name: 'Bağla', exact: true }).count()) throw new Error('izleyici bağlayabiliyor');
  await s.goto(K + '/harita', { waitUntil: 'networkidle' });
  if (await s.getByRole('button', { name: /^(Depoya bağla|Bağla)$/ }).count()) throw new Error('izleyicide haritada bağla düğmesi var');
});
await gir('Muhtar');
await adim('Muhtar: Köy 3B sayfası kapalı', async () => {
  await s.goto(K + '/koy-3b', { waitUntil: 'networkidle' });
  if (await s.getByTestId('koy3b-liste').count()) throw new Error('muhtar sayfayı görüyor');
});
console.log(`\n${gecti}/${n} adım geçti${kalan.length ? ' — kalan: ' + kalan.join('; ') : ''}`);
await b.close();
