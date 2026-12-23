import { chromium } from 'playwright';
const tel = process.argv[2] === 'telefon';
const sp = (await import('@sparticuz/chromium')).default;
const b = await chromium.launch({ executablePath: await sp.executablePath(), args: sp.args.filter(a => !a.includes('single-process')), headless: true });
const s = await (await b.newContext({ viewport: tel ? { width: 393, height: 800 } : { width: 1440, height: 900 }, locale: 'tr-TR', isMobile: tel, hasTouch: tel })).newPage();
const hata = []; s.on('pageerror', e => hata.push(e.message)); s.on('console', m => { if (m.type() === 'error') hata.push(m.text().slice(0, 150)); });
await s.route(/tile\.openstreetmap|arcgisonline/, r => r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.alloc(0) }));
await s.route(/open-meteo/, r => { const u = new URL(r.request().url()); const n = u.searchParams.get('latitude').split(',').length; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ elevation: Array.from({ length: n }, (_, i) => 1000 + Math.sin(i / 10) * 40 + i * .3) }) }); });
const K = 'http://localhost:4173/yeni'; const on = tel ? 'tel-' : '';
await s.goto(K + '/', { waitUntil: 'networkidle' }); await s.evaluate(() => localStorage.clear()); await s.goto(K + '/', { waitUntil: 'networkidle' });
await s.getByRole('button', { name: 'Örnek veriyle dene' }).click(); await s.getByRole('button', { name: 'Müdür', exact: true }).click(); await s.waitForTimeout(1200);
await s.goto(K + '/harita', { waitUntil: 'networkidle' }); await s.waitForTimeout(800);
await s.screenshot({ path: `/tmp/sen/${on}h1-genel.png` });
const ad = (await s.locator('.harita-kap').evaluate(e => e.classList.contains('harita-uzak')));
console.log('uzak görünüm', ad, 'simge sayısı', await s.locator('.ti').count());
// yakınlaş
await s.goto(K + '/harita?sec=t3', { waitUntil: 'networkidle' }); await s.waitForTimeout(1500); console.log('fps', await s.evaluate(() => new Promise(r => { let n = 0; const t = performance.now(); const f = () => { n++; if (performance.now() - t < 1000) requestAnimationFrame(f); else r(n); }; requestAnimationFrame(f); })));
await s.screenshot({ path: `/tmp/sen/${on}h2-yakin.png` });
console.log('yakın: simge svg var mı', await s.locator('.ti__ic svg').first().isVisible().catch(() => false));
if (tel) { await s.goto(K + '/harita', { waitUntil: 'networkidle' }); await s.waitForTimeout(600); await s.getByRole('button', { name: 'Simgeler' }).click(); await s.waitForTimeout(300); await s.screenshot({ path: `/tmp/sen/${on}h3-lejant.png` }); await s.getByRole('button', { name: 'Simgeler' }).click(); }
// süzgeç
await s.goto(K + '/harita?ozel=arizali', { waitUntil: 'networkidle' }); await s.waitForTimeout(600);
console.log('arızalı süzgeci başlık', await s.locator('h1').first().innerText().catch(() => ''), await s.locator('.sayfa-ust, header').first().innerText().catch(() => '').then(x => x.slice(0, 80)));
await s.goto(K + '/harita', { waitUntil: 'networkidle' }); await s.waitForTimeout(600);
await s.getByRole('button', { name: /tesis ekranda/ }).click(); await s.waitForTimeout(400);
await s.screenshot({ path: `/tmp/sen/${on}h4-ekranda.png` });
console.log('ekrandaki liste', await s.locator('.ayrinti .liste-sade__oge').count());
// kesit
await s.goto(K + '/harita?arac=kesit&lat=39.15&lon=34.16', { waitUntil: 'networkidle' }); await s.waitForTimeout(800);
const kutu = await s.locator('.harita-kap').boundingBox();
for (const [x, y] of [[.25, .3], [.5, .45], [.7, .35]]) { const px = kutu.x + kutu.width * x, py = kutu.y + kutu.height * y; if (tel) await s.touchscreen.tap(px, py); else await s.mouse.click(px, py); await s.waitForTimeout(300); }
console.log('ipucu', await s.locator('.harita-ipucu').innerText().catch(e => 'yok'));
await s.getByRole('button', { name: 'Yükseklik profilini çıkar' }).click(); await s.waitForTimeout(1200);
await s.screenshot({ path: `/tmp/sen/${on}h5-kesit.png` });
console.log('profil', await s.locator('svg[aria-label^="Yükseklik profili"]').count());
// koordinat
await s.goto(K + '/harita', { waitUntil: 'networkidle' });
await s.getByRole('button', { name: /^Ölçüm/ }).click(); await s.getByRole('menuitem', { name: 'Koordinat dönüştür' }).click();
const d = s.getByRole('dialog'); await d.getByLabel('Enlem').fill('39.1462, 34.1583'); await s.waitForTimeout(300);
console.log('dönüşüm', (await d.locator('.liste-sade__oge').allInnerTexts()).slice(0, 3).map(x => x.replace(/\n/g, ' ')));
await s.screenshot({ path: `/tmp/sen/${on}h6-koord.png` });
await d.getByRole('button', { name: 'Haritada göster' }).click(); await s.waitForTimeout(600); console.log('gidildi', s.url().replace(K, ''));
// arama
await s.goto(K + '/envanter?q=kuy12', { waitUntil: 'networkidle' }); await s.waitForTimeout(500);
console.log('kuy12 sonucu', (await s.locator('tbody tr, .kart-satir').allInnerTexts()).slice(0, 2).map(x => x.replace(/\s+/g, ' ').slice(0, 60)));
await s.goto(K + '/envanter?q=depo%20kaman', { waitUntil: 'networkidle' }); await s.waitForTimeout(500);
console.log('depo kaman', await s.locator('tbody tr, .kart-satir').count());
console.log('hatalar', hata);
await b.close();
