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
await adim('3B harita açılır: harita ve bağlı su ağları listesi', async () => {
  await s.goto(K + '/koy-3b', { waitUntil: 'networkidle' });
  await s.getByTestId('koy3b-harita').waitFor();
  const l = s.getByTestId('koy3b-liste'); await l.waitFor();
  const n = await l.getByText('3B hazır').count(); if (n < 2) throw new Error('bağlı ağ ' + n);   // örnek veri rastgele: kuyular aynı ilçenin depolarına bağlanınca ağlar birleşebilir
  if (await tasma()) throw new Error('sayfa yana taşıyor');
  await foto('01-harita');
});
await adim('Ağ açılır: yalnız o ağın 3B maketi, seviyeler ve uyarılar', async () => {
  await s.getByTestId('koy3b-liste').locator('button').first().click();
  await s.getByTestId('koy3b-sahne').waitFor({ timeout: 15000 });
  await s.getByTestId('koy3b-seviyeler').waitFor();
  await s.getByTestId('koy3b-hazirlik').getByText('Benzetim kurulu').waitFor();
  await s.waitForTimeout(2500);
  if (!(await s.locator('.sahne3d__etiket').count())) throw new Error('3B etiketleri yok');
  if (await tasma()) throw new Error('sayfa yana taşıyor');
  await foto('02-ag');
});
await adim('Kuyu seçilir: pompayı çalıştır, terfi hattında akış ve grafik', async () => {
  await s.locator('.sahne3d__bakis button', { hasText: /^KUY-/ }).first().click();
  const p = s.getByTestId('koy3b-secili'); await p.waitFor();
  await p.getByTestId('koy3b-grafik').locator('svg').waitFor();
  await p.getByRole('button', { name: 'Pompayı çalıştır' }).click();
  await s.getByTestId('koy3b-uyarilar').getByText(/elle çalıştırılıyor/).waitFor({ timeout: 3000 });
  await p.getByText(/Pompa çalışıyor/).waitFor({ timeout: 3000 });
  await s.waitForTimeout(1500); await foto('03-pompa');
  await p.getByRole('button', { name: 'Otomatik' }).click();
});
await adim('Görünüm parçaları: kuyunun GES masası değiştirilir ve kaydedilir', async () => {
  const p = s.getByTestId('koy3b-duzenle');
  await p.getByRole('switch', { name: /GES masası/ }).click({ force: true });   // önceki denemede kaydedilmiş olabilir: tersine çevrilir
  await p.getByText(/deneniyor/).waitFor();
  await p.getByRole('button', { name: 'Görünümü kaydet' }).click();
  await s.locator('.bildirim').filter({ hasText: '3B görünümü kaydedildi' }).first().waitFor({ timeout: 5000 });
});
await adim('Depo seçilir: oda ve göz hacmi değişince maket yeniden kurulur', async () => {
  await s.locator('.sahne3d__bakis button', { hasText: /^DEP-/ }).first().click();
  const p = s.getByTestId('koy3b-duzenle'); await p.getByLabel('Oda').waitFor();
  await p.getByLabel('Oda').selectOption('manevra'); await p.getByLabel('Bir göz').selectOption('50');
  await s.getByTestId('koy3b-sahne').waitFor(); await s.waitForTimeout(2500);
  await foto('04-depo-duzenle');
  await p.getByRole('button', { name: 'Görünümü kaydet' }).click();
  await s.locator('.bildirim').filter({ hasText: '3B görünümü kaydedildi' }).first().waitFor({ timeout: 5000 });
});
await adim('Arıza denemesi: elektrik kesintisi uyarısı ve pompa durur', async () => {
  await s.getByRole('switch', { name: /Elektrik kesintisi/ }).check({ force: true });
  await s.getByTestId('koy3b-uyarilar').getByText(/Elektrik kesik/).waitFor({ timeout: 3000 });
  await s.getByRole('switch', { name: /Elektrik kesintisi/ }).uncheck({ force: true });
});
await adim('Vana: dip tahliyesi açılınca uyarı verir', async () => {
  const v = s.getByRole('switch', { name: /dip tahliye vanası: kapalı/ }).first(); await v.check({ force: true });
  await s.getByTestId('koy3b-uyarilar').getByText(/dip tahliye vanası açık/).waitFor({ timeout: 3000 });
});
await adim('Şebeke: depo çıkışı köyün şebekesine bağlı, kollektör ayrı, bacalar mavi kapaklı', async () => {
  let bulundu = false;
  for (let i = 0; i < 3 && !bulundu; i++) {
    await s.goto(K + '/koy-3b', { waitUntil: 'networkidle' });
    await s.getByTestId('koy3b-liste').locator('button').nth(i).click();
    await s.getByTestId('koy3b-hazirlik').waitFor();
    bulundu = !!(await s.getByTestId('koy3b-sebeke').filter({ hasText: 'kollektör' }).count());
  }
  if (!bulundu) throw new Error('şebekeli ağ yok');
  const m = await s.getByTestId('koy3b-sebeke').textContent();
  if (!/içme suyu hattı/.test(m) || !/kollektör/.test(m) || !/çıkışı şebekeye/.test(m) || !/3 baca, 1 vana \(mavi kapaklı\)/.test(m)) throw new Error(m);
  await s.getByTestId('koy3b-sahne').waitFor({ timeout: 15000 }); await s.waitForTimeout(2500);
  await s.locator('.sahne3d__bakis button', { hasText: 'Köy' }).click(); await s.waitForTimeout(1500);
  await foto('05-sebeke');
});
await adim('Haritaya dönülür; köy aramayla harita o köye gider', async () => {
  await s.getByRole('button', { name: 'Haritaya dön' }).click();
  await s.getByTestId('koy3b-harita').waitFor();
  await s.getByLabel('Köy ya da tesis ara').fill('Akçakent');
  await s.locator('.harita-koy-oneri button', { hasText: 'Akçakent' }).first().click();
  await s.locator('.odak-isaret').waitFor({ timeout: 4000 });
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
  const koyAd = 'Akçakent';
  await s.goto(K + '/harita', { waitUntil: 'networkidle' });
  await s.getByPlaceholder('Köy, tesis kodu ya da tür ara').fill(koyAd);
  await s.locator('.harita-koy-oneri button', { hasText: koyAd }).first().click(); await s.waitForTimeout(1500);
  await s.getByRole('button', { name: /^(Depoya bağla|Bağla)$/ }).first().click();
  const bar = s.getByTestId('harita-bagla'); await bar.waitFor();
  yakin = async on => s.evaluate(on => { const kap = document.querySelector('.harita-kap').getBoundingClientRect(); const ox = kap.x + kap.width / 2, oy = kap.y + kap.height / 2;
    return [...document.querySelectorAll(`.ti[data-kod^="${on}"]`)].map(e => { const r = e.getBoundingClientRect(); return { kod: e.dataset.kod, ic: r.x > kap.x + 10 && r.right < kap.right - 10 && r.y > kap.y + 10 && r.bottom < kap.bottom - 10 && [...document.querySelectorAll('[data-testid=harita-bagla], .harita-lejant, .harita-ekran-liste, .leaflet-control-zoom')].every(o => { const q = o.getBoundingClientRect(); return !q.width || r.right < q.x || r.x > q.right || r.bottom < q.y || r.y > q.bottom; }), m: Math.hypot(r.x + r.width / 2 - ox, r.y + r.height / 2 - oy) }; }).filter(x => x.ic).sort((a, b) => a.m - b.m).map(x => x.kod); }, on);
  const kuyu = (await yakin('KS-KUY'))[0]; if (!kuyu) throw new Error('kuyu görünmüyor');
  await s.locator(`.ti[data-kod="${kuyu}"]`).click({ force: true });
  await bar.getByText(kuyu).waitFor();
  for (let z = 0; z < 4 && !(await bar.getByRole('button', { name: 'Bağla', exact: true }).count()); z++) {
    for (const d of await yakin('KS-DEP')) { await s.locator(`.ti[data-kod="${d}"]`).click(); await s.waitForTimeout(200); if (await bar.getByRole('button', { name: 'Bağla', exact: true }).count()) break; }
    if (!(await bar.getByRole('button', { name: 'Bağla', exact: true }).count())) { await s.locator('.leaflet-control-zoom-out').click(); await s.waitForTimeout(700); }
  }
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
  await s.locator('.sahne3d__bakis button', { hasText: /^DEP-/ }).first().click();
  const p = s.getByTestId('koy3b-duzenle'); await p.getByText('Görünümü değiştirme yetkiniz yok.').waitFor();
  await s.getByTestId('koy3b-hazirlik').getByRole('link', { name: /Bağla|düzenle/ }).first().click();
  const bol = s.getByTestId('baglanti-bolumu'); await bol.waitFor();
  if (await bol.getByRole('button', { name: 'Bağla', exact: true }).count()) throw new Error('izleyici bağlayabiliyor');
  await s.goto(K + '/harita', { waitUntil: 'networkidle' });
  if (await s.getByRole('button', { name: /^(Depoya bağla|Bağla)$/ }).count()) throw new Error('izleyicide haritada bağla düğmesi var');
});
await gir('Muhtar');
await adim('Muhtar: 3B harita sayfası kapalı', async () => {
  await s.goto(K + '/koy-3b', { waitUntil: 'networkidle' });
  if (await s.getByTestId('koy3b-liste').count()) throw new Error('muhtar sayfayı görüyor');
});
console.log(`\n${gecti}/${n} adım geçti${kalan.length ? ' — kalan: ' + kalan.join('; ') : ''}`);
await b.close();
