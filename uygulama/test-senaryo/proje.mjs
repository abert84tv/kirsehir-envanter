// Şebeke projesi yükleme, koordinat al, hat kesiti raporu ve NetCAD nokta aktarımı senaryoları (örnek veri)
import { chromium } from 'playwright';
const tel = process.argv[2] === 'telefon';
const sp = (await import('@sparticuz/chromium')).default;
const b = await chromium.launch({ executablePath: await sp.executablePath(), args: sp.args.filter(a => !a.includes('single-process')), headless: true });
const c = await b.newContext({ viewport: tel ? { width: 390, height: 844 } : { width: 1440, height: 900 }, locale: 'tr-TR', isMobile: tel, hasTouch: tel, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write', 'geolocation'], geolocation: { latitude: 39.4523, longitude: 33.9107, accuracy: 8 } });
const s = await c.newPage();
const hatalar = []; s.on('pageerror', e => hatalar.push('pageerror: ' + e.message)); s.on('console', m => { if (m.type() === 'error' && !/TUNNEL|Failed to load resource/.test(m.text())) hatalar.push('console: ' + m.text()); });
await c.route(/tile\.openstreetmap|arcgisonline/, r => r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.alloc(0) }));
await c.route(/open-meteo/, r => { const u = new URL(r.request().url()); const n = u.searchParams.get('latitude').split(',').length; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ elevation: Array.from({ length: n }, (_, i) => 1187 - i * 0.12) }) }); });
const K = 'http://localhost:4173/yeni', on = tel ? 'tel-' : '', O = '/home/claude/araclar/ornek/';
let n = 0, gecti = 0; const kalan = [];
async function adim(ad, f) { n++; const h0 = hatalar.length; try { await f(); await s.waitForTimeout(200); if (hatalar.length > h0) throw new Error(hatalar.slice(h0).join(' | ')); gecti++; console.log('✓', ad); } catch (e) { kalan.push(ad); console.log('✗', ad, '\n   ', String(e.message || e).split('\n').slice(0, 4).join(' ')); await s.screenshot({ path: `/tmp/sen/${on}pr-hata-${n}.png` }).catch(() => {}); } }
const git = async y => { await s.goto(K + y, { waitUntil: 'networkidle' }); await s.waitForTimeout(400); };
import { writeFileSync } from 'node:fs';
const foto = async ad => { const cdp = await c.newCDPSession(s); const r = await cdp.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`/tmp/sen/${on}pr-${ad}.png`, Buffer.from(r.data, 'base64')); await cdp.detach(); };
const veri = () => s.evaluate(() => JSON.parse(localStorage.getItem('ks2-deneme-veri') || '{}'));
let depoKod = '', depoDb = 0;
await s.goto(K + '/', { waitUntil: 'networkidle' }); await s.evaluate(() => localStorage.clear()); await s.goto(K + '/', { waitUntil: 'networkidle' });
await s.getByRole('button', { name: 'Örnek veriyle dene' }).click(); await s.getByRole('button', { name: 'Müdür', exact: true }).click(); await s.waitForTimeout(1200);
await git('/envanter?tur=depo'); depoKod = (await s.locator('main').innerText()).match(/KS-DEP-\d+/)[0];
const depoBul = async () => { const v = await veri(); const d = v.tesisler.find(t => t.kod === depoKod); depoDb = d.dbId; return d; };
const projeAc = async () => { await git('/envanter'); await s.getByRole('button', { name: 'İçe aktar' }).click(); await s.getByRole('menuitem', { name: /Şebeke projesi/ }).click(); return s.getByRole('dialog'); };
const tesisSec = async (d, kod) => { await d.getByLabel('Tesis').fill(kod); await d.getByRole('option', { name: new RegExp(kod) }).first().click(); };

await adim('Envanter → İçe aktar → Şebeke projesi: DXF (ITRF96) + PDF hesap tablosu; 18 parça (ortak 1-2 tek kayıt), 18 baca, 4 vana bulunur', async () => {
  const d = await projeAc(); await tesisSec(d, depoKod);
  await d.locator('input[aria-label="Çizim dosyası"]').setInputFiles(O + 'DENEME-esrefli-sebeke.dxf');
  await d.locator('input[aria-label="Hesap tablosu"]').setInputFiles(O + 'DENEME-esrefli-hesap-tablosu.pdf');
  await d.getByText('18 parça eklenecek').waitFor({ timeout: 20000 });
  await d.getByText('18 baca · 4 vana').waitFor();
  const yok = await d.getByText('Çizimde bulunamadı').count(); if (yok) throw new Error(yok + ' parça bulunamadı');
  await d.locator('td', { hasText: 'Hat 1 + Hat 2' }).first().waitFor({ timeout: 5000 });
  await d.locator('.proje-yukle__sutun summary').click(); await foto('01-onizleme');
});
await adim('Ekle: hatlar depoya, bacalar ve vanalar envantere yazılır (açıklama eski aktarım biçiminde)', async () => {
  const d = s.getByRole('dialog'); const t0 = await s.evaluate(async () => 0); const sayi0 = (await s.locator('main').innerText()).length;
  await d.getByRole('button', { name: /18 parça ve 22 baca \/ vana ekle/ }).click();
  await d.getByText(/18 boru parçası ve 22 baca \/ vana eklendi/).waitFor({ timeout: 15000 });
  await depoBul(); const v = await veri(); const h = v.hatlar.filter(x => x.tesisDbId === depoDb);
  if (h.length < 18) throw new Error('hat sayısı ' + h.length);
  const a = h.find(x => /Hat 1 · 2-3 parçası/.test(x.aciklama))?.aciklama;
  if (a !== 'Ø63 mm · PE 10 atü · Hat 1 · 2-3 parçası · 321.176 m · 3 noktası: zemin kotu 1168.947 m, piyezometre kotu 1197.843 m, işletme basıncı 28.896 m') throw new Error('açıklama: ' + a);
  const yeni = v.tesisler.filter(t => /Şebeke projesi/.test(t.kaynak)).length; const baca = v.tesisler.filter(t => t.tur === 'baca' && /Şebeke projesi/.test(t.kaynak)).length;
  if (yeni !== 22 || baca !== 18) throw new Error(`yeni ${yeni}, baca ${baca}`);
  await foto('02-eklendi'); await d.locator('button.btn', { hasText: 'Kapat' }).click();
});
await adim('Aynı dosyalar ikinci kez: hepsi "zaten kayıtlı", hiçbir şey çift eklenmez', async () => {
  const d = await projeAc(); await tesisSec(d, depoKod);
  await d.locator('input[aria-label="Çizim dosyası"]').setInputFiles(O + 'DENEME-esrefli-sebeke.dxf');
  await d.locator('input[aria-label="Hesap tablosu"]').setInputFiles(O + 'DENEME-esrefli-hesap-tablosu.pdf');
  await d.getByText('18 parça zaten kayıtlı, atlanacak').waitFor({ timeout: 20000 });
  await d.getByText('0 baca · 0 vana').waitFor();
  if (await d.getByRole('button', { name: /ekle$/i }).isEnabled()) throw new Error('Ekle düğmesi açık');
  await d.getByRole('button', { name: 'Vazgeç' }).click();
});
await adim('KML (hesap tablosu olmadan): her çizgi bir parça, grup klasör adından; NCZ seçilince açıklayıcı uyarı', async () => {
  const d = await projeAc();
  await d.locator('input[aria-label="Çizim dosyası"]').setInputFiles({ name: 'proje.ncz', mimeType: 'application/octet-stream', buffer: Buffer.from('NCZ') });
  await d.getByText(/NCZ NetCAD’in kendi kapalı biçimidir/).waitFor({ timeout: 8000 });
  await d.locator('input[aria-label="Çizim dosyası"]').setInputFiles(O + 'DENEME-esrefli-sebeke.kml');
  await d.getByText('18 parça eklenecek').waitFor({ timeout: 10000 });
  await d.getByText('Kaydetmek için yukarıdan projenin bağlanacağı tesisi seçin.').waitFor();
  if (!(await d.getByRole('cell', { name: 'HAT 2' }).count())) throw new Error('klasör adı grup olmadı');
  await foto('03-kml'); await d.getByRole('button', { name: 'Vazgeç' }).click();
});
await adim('Tesis ayrıntısından: "Şebeke projesi yükle" depo hazır seçili açılır', async () => {
  await git(`/envanter?sec=t${depoDb}`); await s.locator('.ayrinti').getByRole('button', { name: 'Diğer işlemler' }).click();
  await s.getByRole('menuitem', { name: /Şebeke projesi yükle/ }).click();
  const d = s.getByRole('dialog'); await d.getByText(depoKod).first().waitFor(); await d.getByRole('button', { name: 'Vazgeç' }).click();
});
await adim('Harita → Koordinat al: haritaya dokun, ITRF96 / ED50 / UTM satırları ve kopyala; bulunduğum yer', async () => {
  await git('/harita'); await s.getByRole('button', { name: /Ölçüm/ }).click(); await s.getByRole('menuitem', { name: /Koordinat al/ }).click();
  const box = await s.locator('.harita-alan .leaflet-container').boundingBox(); await s.mouse.click(box.x + box.width * 0.45, box.y + box.height * 0.4);
  await s.getByText(/ITRF96 3° · dilim/).first().waitFor({ timeout: 5000 });
  await s.getByRole('button', { name: /ITRF96 3° · dilim .* kopyala/ }).first().click();
  const pano = await s.evaluate(() => navigator.clipboard.readText()); if (!/^\d{6}\.\d{2} , \d{7}\.\d{2}$/.test(pano)) throw new Error('pano: ' + pano);
  await s.getByRole('button', { name: 'Bulunduğum yer' }).click(); await s.getByText(/39\.4523000 , 33\.9107000/).waitFor({ timeout: 5000 });
  await foto('04-koordinat-al');
  const [dl] = await Promise.all([s.waitForEvent('download'), (async () => { await s.getByRole('button', { name: 'Noktaları dışa aktar' }).click(); await s.getByRole('menuitem', { name: /Excel/ }).click(); })()]);
  if (!/xlsx$/.test(dl.suggestedFilename())) throw new Error(dl.suggestedFilename());
  await s.getByRole('button', { name: 'Dönüştürücüde aç' }).click(); await s.getByRole('dialog', { name: /Koordinat dönüştür/ }).getByText(/ED50 3° · dilim/).first().waitFor(); await s.keyboard.press('Escape');
});
await adim('Hat kesiti: kayıtlı hattı getir (Hat 2 · 2-3), yükseklik profili, Excel + PDF kesit raporu', async () => {
  await git('/harita?arac=kesit'); const p = tel ? s.locator('.kesit-alt') : s.locator('.ayrinti');
  await p.getByRole('button', { name: 'Kayıtlı hattı getir' }).click(); await tesisSec(p, depoKod);
  await p.getByRole('button', { name: /Hat 2 · 2-3 parçası/ }).click(); await p.getByText(/Kesit: .*Hat 2 · 2-3/).waitFor();
  await p.getByRole('button', { name: 'Yükseklik profilini çıkar' }).click(); await p.getByText('Toplam çıkış').waitFor({ timeout: 8000 });
  for (const [bic, uz] of [['Excel', 'xlsx'], ['PDF', 'pdf']]) {
    const [dl] = await Promise.all([s.waitForEvent('download', { timeout: 60000 }), (async () => { await p.getByRole('button', { name: 'Kesit raporu' }).click(); await s.getByRole('menuitem', { name: new RegExp('^' + bic) }).click(); })()]);
    const yol = `/tmp/sen/${on}kesit.${uz}`; await dl.saveAs(yol); if (!dl.suggestedFilename().endsWith(uz)) throw new Error(dl.suggestedFilename());
  }
  await foto('05-kesit');
});
await adim('Toplu aktarım: NetCAD nokta listesi (NCN, ITRF96) → 18 baca, 4 vana satırı; köy en yakın yerleşimden; ED50 seçilince yer değişir', async () => {
  await git('/envanter'); await s.getByRole('button', { name: 'İçe aktar' }).click(); await s.getByRole('menuitem', { name: /Tesis listesi/ }).click();
  const d = s.getByRole('dialog'); await d.locator('input[type=file]').setInputFiles(O + 'DENEME-noktalar.ncn');
  await d.getByText(/DENEME-noktalar.ncn: 22 nokta/).waitFor({ timeout: 10000 });
  const m = await d.getByLabel('Aktarılacak satırlar').inputValue();
  if ((m.match(/^Baca;/gm) || []).length !== 18 || (m.match(/^Vana;/gm) || []).length !== 4) throw new Error('tür sayıları: ' + m.slice(0, 200));
  if (!/;Akpınar;/.test(m)) throw new Error('ilçe Akpınar değil: ' + m.split('\n')[1]);
  await d.getByText('22 eklenecek').waitFor();
  const ilk = m.split('\n')[1]; await d.getByLabel('Koordinat sistemi').selectOption('ED50'); await s.waitForTimeout(800);
  const m2 = await d.getByLabel('Aktarılacak satırlar').inputValue(); if (m2.split('\n')[1] === ilk) throw new Error('ED50 seçimi etkisiz');
  await foto('06-nokta-aktarim'); await d.getByRole('button', { name: 'Vazgeç' }).click();
});
console.log(`\n${gecti}/${n} adım geçti`); if (kalan.length) console.log('Kalanlar:', kalan.join(' | '));
await b.close();
