// Ekipler modülü: kurum ayarından aç/kapat, kişiye özel sayfa yetkisi ayrı satır, kapalı sayfaya adresle gelince açıklama
import { chromium } from 'playwright';
const sp = (await import('@sparticuz/chromium')).default;
const tel = process.argv[2] === 'telefon';
const b = await chromium.launch({ executablePath: await sp.executablePath(), args: sp.args.filter(a => !a.includes('single-process')), headless: true });
const c = await b.newContext({ viewport: tel ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: tel, hasTouch: tel, locale: 'tr-TR' }); const s = await c.newPage();
await c.route(/tile\.openstreetmap|arcgisonline|open-meteo/, r => r.abort());
const hatalar = []; s.on('pageerror', e => hatalar.push(e.message));
const K = 'http://localhost:4173/yeni'; let n = 0, ok = 0;
const adim = async (ad, f) => { n++; try { await f(); if (hatalar.length) throw new Error(hatalar.splice(0).join('|')); ok++; console.log('✓', ad); } catch (e) { console.log('✗', ad, String(e.message).split('\n')[0]); await s.screenshot({ path: `/tmp/sen/ek-hata-${n}.png` }).catch(() => {}); } };
const git = async y => { await s.goto(K + y, { waitUntil: 'networkidle' }); await s.waitForTimeout(500); };
const menudeEkipler = async () => { await git('/'); const nav = tel ? (await s.getByRole('button', { name: /Daha fazla/ }).click(), await s.waitForTimeout(700), s.locator('body')) : s.locator('nav').first(); const v = tel ? await s.getByRole('dialog').locator('a, button').filter({ hasText: /^\s*Ekipler/ }).count() : await nav.getByRole('link', { name: 'Ekipler', exact: true }).count(); if (tel) await s.keyboard.press('Escape'); return v > 0; };
await s.goto(K + '/', { waitUntil: 'networkidle' }); await s.evaluate(() => localStorage.clear()); await s.goto(K + '/', { waitUntil: 'networkidle' });
await s.getByRole('button', { name: 'Örnek veriyle dene' }).click(); await s.getByRole('button', { name: 'Yönetici', exact: true }).click(); await s.waitForTimeout(1200);
await adim('Kurum ayarları → Modüller: "Ekipler ve personel" anahtarı var, kapatınca menüden kalkar', async () => {
  if (!(await menudeEkipler())) throw new Error('başta menüde yok');
  await git('/yonetim/ayarlar'); await s.locator('label.anahtar', { hasText: 'Ekipler ve personel' }).click(); await s.waitForTimeout(1500);
  if (await menudeEkipler()) throw new Error('kapatınca menüde hâlâ var');
});
await adim('Kapalı Ekipler sayfası adresten açılınca içerik yerine açıklama görünür', async () => { await git('/ekipler'); await s.getByText('Ekipler sayfası sizin için kapalı').waitFor(); await s.getByText(/Modüller’den kapatılmış/).waitFor(); await s.screenshot({ path: `/tmp/sen/${tel ? 'tel-' : ''}ek-kapali.png` }); });
await adim('Yeniden açınca menüye ve sayfaya döner', async () => { await git('/yonetim/ayarlar'); await s.locator('label.anahtar', { hasText: 'Ekipler ve personel' }).click(); await s.waitForTimeout(1500); if (!(await menudeEkipler())) throw new Error('menüye dönmedi'); await git('/ekipler'); await s.getByRole('heading', { name: 'Ekipler' }).first().waitFor(); });
await adim('Kişiye özel yetkiler: Ekipler, Araçlar, Telemetri, Raporlar ayrı satır', async () => {
  await git('/yonetim/kullanicilar'); await s.locator('tbody tr, .kart-satir, .liste-sade__oge').filter({ hasText: /Operatör|Şef/ }).first().click();
  await s.getByRole('button', { name: /Kişiye özel yetkiler/ }).click(); const d = s.getByRole('dialog', { name: /kişiye özel yetkiler/ });
  for (const ad of ['Ekipler', 'Araçlar', 'Telemetri', 'Raporlar']) await d.getByRole('group', { name: `${ad} sayfası` }).waitFor({ timeout: 4000 });
  await d.getByRole('group', { name: 'Ekipler sayfası' }).getByRole('button', { name: 'Kapalı' }).click(); await s.screenshot({ path: `/tmp/sen/${tel ? 'tel-' : ''}ek-yetki.png` });
  await d.getByRole('button', { name: 'Yetkileri kaydet' }).click(); await s.waitForTimeout(1200);
  const v = await s.evaluate(() => JSON.parse(localStorage.getItem('ks2-deneme-veri') || '{}')); const u = (v.kullanicilar || []).find(x => x.sayfalar?.ekip === 'yok'); if (!u) throw new Error('kayıt yok');
});
await adim('Şef rolünde Ekipler yalnız görür (önceki gibi), Muhtar rolünde menüde yok', async () => {
  for (const [rol, var_] of [['Şef', true], ['Muhtar', false]]) { await git('/'); await s.getByRole('button', { name: 'Kullanıcı menüsü' }).click(); await s.getByRole('menuitem', { name: new RegExp(rol) }).click(); await s.waitForTimeout(1000);
    if (rol === 'Muhtar') { await git('/ekipler'); await s.getByText('Ekipler sayfası sizin için kapalı').waitFor(); } else if (!(await menudeEkipler())) throw new Error('şefte yok'); }
});
console.log(`\n${ok}/${n} geçti`); await b.close();
