// Köy / tesis seçilince harita onu görünen alanın tam ortasına getiriyor mu? (piksel sapması)
import { chromium } from 'playwright';
const sp = (await import('@sparticuz/chromium')).default;
const b = await chromium.launch({ executablePath: await sp.executablePath(), args: sp.args.filter(a => !a.includes('single-process')), headless: true });
const K = 'http://localhost:4173/yeni';
const sapma = (s, sec) => s.evaluate(sec => { const k = document.querySelector('.harita-icerik .harita-kap, .icerik .harita-kap') || document.querySelector('.harita-kap'); const m = document.querySelector(sec); if (!k || !m) return null; const a = k.getBoundingClientRect(), c = m.getBoundingClientRect(); return Math.round(Math.hypot((c.left + c.width / 2) - (a.left + a.width / 2), (c.top + c.height / 2) - (a.top + a.height / 2))); }, sec);
for (const [ad, w, h, tel] of [['masaustu-1440', 1440, 900, false], ['samsung-1000', 1000, 820, false], ['telefon-390', 390, 844, true]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: tel, hasTouch: tel, locale: 'tr-TR' });
  await ctx.route(/tile\.openstreetmap|arcgisonline|open-meteo/, r => r.abort());
  const s = await ctx.newPage();
  await s.goto(K + '/', { waitUntil: 'networkidle' }); await s.evaluate(() => localStorage.clear()); await s.goto(K + '/', { waitUntil: 'networkidle' });
  await s.getByRole('button', { name: 'Örnek veriyle dene' }).click(); await s.getByRole('button', { name: 'Müdür', exact: true }).click(); await s.waitForTimeout(1500);
  // 1) Kart açıkken haritadaki aramadan köy seç
  await s.goto(K + (tel ? '/harita' : '/harita?sec=t3'), { waitUntil: 'networkidle' }); await s.waitForTimeout(1500);
  await s.getByPlaceholder(/Köy, tesis kodu ya da tür/).fill('karaova'); await s.waitForTimeout(600);
  await s.locator('.harita-koy-oneri button').first().click(); await s.waitForTimeout(1800);
  console.log(ad, 'haritadan köy →', await sapma(s, '.odak-isaret'), 'px');
  if (tel) { // telefonda klavye açıkken seçip klavye kapanınca (ekran boyu değişir)
    await s.getByPlaceholder(/Köy, tesis kodu ya da tür/).fill('kalank'); await s.waitForTimeout(600);
    await s.setViewportSize({ width: w, height: 480 }); await s.waitForTimeout(300);
    await s.locator('.harita-koy-oneri button').first().click(); await s.waitForTimeout(150);
    await s.setViewportSize({ width: w, height: h }); await s.waitForTimeout(1800);
    console.log(ad, 'klavye kapanınca köy →', await sapma(s, '.odak-isaret'), 'px');
  }
  // 2) Üstteki genel aramadan köy seç (başka sayfadayken)
  await s.goto(K + '/envanter', { waitUntil: 'networkidle' }); await s.waitForTimeout(800);
  if (tel) await s.getByRole('button', { name: 'Ara' }).first().click(); else await s.locator('.ust-cubuk button, .ust-cubuk [role=button]').filter({ hasText: 'Tesis, köy' }).first().click();
  await s.waitForTimeout(400); await s.keyboard.type('kalankaldı'); await s.waitForTimeout(700);
  await s.locator('.palet [role=option], .palet button').filter({ hasText: 'Kalankaldı' }).first().click(); await s.waitForTimeout(2200);
  console.log(ad, 'genel aramadan köy →', await sapma(s, '.odak-isaret'), 'px', new URL(s.url()).pathname);
  // 3) Haritada tesise dokun (kart açılır)
  await s.goto(K + '/harita', { waitUntil: 'networkidle' }); await s.waitForTimeout(1500);
  await s.getByRole('button', { name: 'Zoom in' }).click(); await s.waitForTimeout(400); await s.getByRole('button', { name: 'Zoom in' }).click(); await s.waitForTimeout(600);
  await s.evaluate(() => { const k = document.querySelector('.harita-kap').getBoundingClientRect(); const l = [...document.querySelectorAll('.ti')].find(e => { const r = e.getBoundingClientRect(); return r.left > k.left + 40 && r.right < k.right - 40 && r.top > k.top + 60 && r.bottom < k.bottom - 60; }); l?.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); await s.waitForTimeout(2000);
  if (!tel) console.log(ad, 'tesis seçimi →', await sapma(s, '.ti--secili'), 'px');
  await ctx.close();
}
await b.close();
