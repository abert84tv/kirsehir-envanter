// Envanter ekle / düzelt / sil: her tesis türü için, envanterden ve haritadan; telefon (390x844) ya da masaüstü
import { chromium } from 'playwright';
const tel = process.argv[2] === 'telefon';
const sp = (await import('@sparticuz/chromium')).default;
const b = await chromium.launch({ executablePath: await sp.executablePath(), args: sp.args.filter(a => !a.includes('single-process')), headless: true });
const V = tel ? { width: 390, height: 844 } : { width: 1440, height: 900 };
const c = await b.newContext({ viewport: V, isMobile: tel, hasTouch: tel, locale: 'tr-TR', permissions: ['geolocation'], geolocation: { latitude: 39.4523, longitude: 33.9107, accuracy: 8 } }); const s = await c.newPage();
await c.route(/tile\.openstreetmap|arcgisonline|open-meteo/, r => r.abort());
const hatalar = []; s.on('pageerror', e => hatalar.push(e.message));
const K = 'http://localhost:4173/yeni'; let n = 0, ok = 0; const kalan = [];
const adim = async (ad, f) => { n++; try { await f(); if (hatalar.length) throw new Error(hatalar.splice(0).join('|')); ok++; console.log('✓', ad); } catch (e) { kalan.push(ad); console.log('✗', ad, '—', String(e.message).split('\n')[0]); await s.screenshot({ path: `/tmp/sen/crud-${tel ? 't' : 'm'}-${n}.png` }).catch(() => {}); await s.keyboard.press('Escape').catch(() => {}); } };
const git = async y => { await s.goto(K + y, { waitUntil: 'networkidle' }); await s.waitForTimeout(500); };
const veri = () => s.evaluate(() => JSON.parse(localStorage.getItem('ks2-deneme-veri') || '{}'));
const bul = async kod => (await veri()).tesisler.find(x => x.kod === kod);
const bildirim = t => s.locator('.bildirim').filter({ hasText: t }).first().waitFor({ timeout: 8000 });
const klavye = async () => { await s.evaluate(() => { dispatchEvent(new Event('focus')); document.dispatchEvent(new Event('visibilitychange')); dispatchEvent(new Event('resize')); }); await s.setViewportSize({ width: V.width, height: tel ? 480 : 700 }); await s.waitForTimeout(400); };
await s.goto(K + '/', { waitUntil: 'networkidle' }); await s.evaluate(() => localStorage.clear()); await s.goto(K + '/', { waitUntil: 'networkidle' });
await s.getByRole('button', { name: 'Örnek veriyle dene' }).click(); await s.getByRole('button', { name: 'Yönetici', exact: true }).click(); await s.waitForTimeout(1200);
const ON = { kuyu: 'KUY', depo: 'DEP', ag: 'AGP', ges: 'GES', baca: 'BAC', vana: 'VAN', memba: 'MEM' };
const turler = Object.keys(ON); const kodlar = {};
for (const [i, tur] of turler.entries()) {
  const yol = i % 2 ? '/harita' : '/envanter';
  await adim(`${tur}: ${yol === '/harita' ? 'haritadan' : 'envanterden'} ekle (ilk alana yazarken ekran küçülür)`, async () => {
    await git(yol);
    if (yol === '/envanter') await s.getByRole('button', { name: /Yeni tesis/ }).first().click();
    else { await s.getByRole('button', { name: tel ? 'Ekle' : 'Tesis ekle' }).click(); await s.getByRole('menuitem', { name: /Bulunduğum yere/ }).click(); }
    const d = s.getByRole('dialog', { name: 'Yeni tesis' }); await d.getByLabel('Tür').selectOption(tur);
    if (yol === '/envanter') await d.getByLabel('Köy / yerleşim').fill('DENEME Kırşehir Köyü');
    else await s.waitForFunction(() => [...document.querySelectorAll('[role=dialog] input')].some(x => x.value && x.closest('.alan')?.textContent?.includes('Köy')), null, { timeout: 8000 }).catch(() => {});
    const ilk = d.locator('section.form-bolum').nth(2).locator('input').first(); await ilk.scrollIntoViewIfNeeded(); await ilk.click();
    await s.keyboard.type('20'); await klavye(); await s.keyboard.type('19'); await s.setViewportSize(V);
    if (await d.getByLabel('Tür').inputValue() !== tur) throw new Error('tür değişti: ' + await d.getByLabel('Tür').inputValue());
    if (await ilk.inputValue() !== '2019') throw new Error('alan: ' + await ilk.inputValue());
    const kod = (await d.innerText()).match(new RegExp(`KS-${ON[tur]}-\\d+`))?.[0]; if (!kod) throw new Error('kod türe uymuyor');
    await d.getByRole('button', { name: 'Kaydet' }).click(); await bildirim('kaydedildi');
    const t = await bul(kod); if (!t || t.tur !== tur) throw new Error('kayıt yok/tür yanlış'); kodlar[tur] = kod;
    if (yol === '/harita' && (t.lat == null)) throw new Error('konum yazılmadı');
  });
  await adim(`${tur}: kartından düzelt (durum Pasif, ilk alan 2020, köy adı)`, async () => {
    const t = await bul(kodlar[tur]); if (!t) throw new Error('önceki adım yok');
    await git(`/envanter?sec=${t.id}`); await s.locator('.ayrinti').getByRole('button', { name: 'Düzenle' }).click();
    const d = s.getByRole('dialog').filter({ hasText: kodlar[tur] }); await d.waitFor();
    await d.getByLabel('Durum').selectOption('pasif');
    const ilk = d.locator('section.form-bolum').nth(2).locator('input').first(); await ilk.click(); await ilk.fill('');
    await s.keyboard.type('20'); await klavye(); await s.keyboard.type('20'); await s.setViewportSize(V);
    await d.getByLabel('Köy / yerleşim').fill('DENEME Düzelt Köyü');
    if (await ilk.inputValue() !== '2020') throw new Error('alan: ' + await ilk.inputValue());
    await d.getByRole('button', { name: 'Kaydet' }).click(); await bildirim('kaydedildi');
    const y = await bul(kodlar[tur]); if (y.durum !== 'pasif' || y.koy !== 'DENEME Düzelt Köyü' || JSON.stringify(y).indexOf('2020') < 0) throw new Error(JSON.stringify({ d: y.durum, k: y.koy }));
    await s.locator('.ayrinti').getByText('Pasif').first().waitFor({ timeout: 4000 });
  });
  await adim(`${tur}: kartındaki Sil ile sil (onaylı), listeden kalkar`, async () => {
    const t = await bul(kodlar[tur]); if (!t) throw new Error('önceki adım yok');
    await git(`/envanter?sec=${t.id}`); await s.locator('.ayrinti').getByRole('button', { name: 'Sil', exact: true }).click();
    const o = s.getByRole('alertdialog').or(s.getByRole('dialog').filter({ hasText: 'silinsin mi?' })); await o.getByRole('button', { name: 'Sil', exact: true }).click();
    await bildirim('çöpe atıldı'); if (await bul(kodlar[tur])) throw new Error('silinmedi');
    await git('/envanter?q=' + encodeURIComponent(kodlar[tur])); await s.waitForTimeout(500);
    if (await s.locator('tbody tr, .kart-satir').filter({ hasText: kodlar[tur] }).count()) throw new Error('listede duruyor');
  });
}
await adim('Silinen bir tesis çöp kutusundan geri alınır, Vazgeç ile silme iptal olur', async () => {
  await git('/yonetim/cop'); await s.locator('li, tr, div').filter({ hasText: kodlar.depo }).filter({ has: s.getByRole('button', { name: /Geri/ }) }).last().getByRole('button', { name: /Geri/ }).click();
  await s.getByRole('alertdialog').or(s.getByRole('dialog').filter({ hasText: 'geri getirilsin mi' })).getByRole('button', { name: 'Geri getir' }).click(); await bildirim('geri getirildi');
  let t; for (let i = 0; i < 20 && !t; i++) { await s.waitForTimeout(250); t = await bul(kodlar.depo); } if (!t) throw new Error('geri gelmedi');
  await git(`/envanter?sec=${t.id}`); await s.locator('.ayrinti').getByRole('button', { name: 'Sil', exact: true }).click();
  await s.getByRole('alertdialog').or(s.getByRole('dialog').filter({ hasText: 'silinsin mi?' })).getByRole('button', { name: 'Vazgeç' }).click();
  await s.waitForTimeout(500); if (!(await bul(kodlar.depo))) throw new Error('vazgeçte silindi');
});
await adim('Düzenle penceresinde değişiklik yokken Kaydet kapalı, Vazgeç bir şey değiştirmez', async () => {
  const t = await bul(kodlar.depo); await git(`/envanter?sec=${t.id}`); await s.locator('.ayrinti').getByRole('button', { name: 'Düzenle' }).click();
  const d = s.getByRole('dialog').filter({ hasText: kodlar.depo }); if (!(await d.getByRole('button', { name: 'Kaydet' }).isDisabled())) throw new Error('kaydet açık');
  await d.getByLabel('Köy / yerleşim').fill('DEĞİŞMEMELİ'); await d.getByRole('button', { name: 'Vazgeç' }).click();
  if ((await bul(kodlar.depo)).koy === 'DEĞİŞMEMELİ') throw new Error('vazgeç kaydetti');
});
await adim('Kırşehir dışı koordinat ve boş köy uyarı verir, kaydetmez', async () => {
  await git('/envanter'); await s.getByRole('button', { name: /Yeni tesis/ }).first().click(); const d = s.getByRole('dialog', { name: 'Yeni tesis' });
  const once = (await veri()).tesisler.length;
  await d.getByRole('button', { name: 'Kaydet' }).click(); await d.getByText('Köy ya da yerleşim adını yazın').waitFor();
  await d.getByLabel('Köy / yerleşim').fill('DENEME Sınır'); await d.getByLabel('Enlem').fill('41.0'); await d.getByLabel('Boylam').fill('29.0');
  await d.getByRole('button', { name: 'Kaydet' }).click(); await d.getByText(/sınırlarının dışında/).waitFor();
  if ((await veri()).tesisler.length !== once) throw new Error('kaydetti'); await d.getByRole('button', { name: 'Vazgeç' }).click();
});
console.log(`\n${ok}/${n} geçti${kalan.length ? '\nKalan: ' + kalan.join(' · ') : ''}`); await b.close();
