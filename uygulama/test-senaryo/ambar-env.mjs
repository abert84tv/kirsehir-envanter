// Ambar stok senaryoları (yeni malzeme, giriş, istek/onay/teslim, iade, sarf, hurda, çıkış, fazla çıkış reddi, kritik stok, raporlar)
// ve envanter ekleme / düzeltme / silme / geri alma, süzgeç ve sayım raporu. Hepsi örnek veride, adlar DENEME ile başlar.
import { chromium } from 'playwright';
const tel = process.argv[2] === 'telefon';
const sp = (await import('@sparticuz/chromium')).default;
const b = await chromium.launch({ executablePath: await sp.executablePath(), args: sp.args.filter(a => !a.includes('single-process')), headless: true });
const c = await b.newContext({ viewport: tel ? { width: 390, height: 844 } : { width: 1440, height: 900 }, locale: 'tr-TR', isMobile: tel, hasTouch: tel, acceptDownloads: true });
const s = await c.newPage();
const hatalar = []; s.on('pageerror', e => hatalar.push('pageerror: ' + e.message)); s.on('console', m => { if (m.type() === 'error' && !/TUNNEL|Failed to load resource/.test(m.text())) hatalar.push('console: ' + m.text().slice(0, 200)); });
await c.route(/tile\.openstreetmap|arcgisonline|open-meteo/, r => r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.alloc(0) }));
const K = 'http://localhost:4173/yeni', on = tel ? 'tel-' : '';
let n = 0, gecti = 0; const kalan = [];
async function adim(ad, f) { n++; const h0 = hatalar.length; try { await f(); await s.waitForTimeout(200); if (hatalar.length > h0) throw new Error(hatalar.slice(h0).join(' | ')); gecti++; console.log('✓', ad); } catch (e) { kalan.push(ad); console.log('✗', ad, '—', String(e.message).split('\n')[0].slice(0, 300)); await s.screenshot({ path: `/tmp/sen/${on}ae-hata-${n}.png` }).catch(() => {}); } }
const bildirim = async m => { await s.locator('.bildirim').filter({ hasText: m }).first().waitFor({ timeout: 7000 }); };
const rol = async ad => { await s.goto(K + '/', { waitUntil: 'networkidle' }); await s.getByRole('button', { name: 'Kullanıcı menüsü' }).click(); await s.getByRole('menuitem', { name: new RegExp(ad) }).click(); await s.waitForTimeout(700); };
const git = async y => { await s.goto(K + y, { waitUntil: 'networkidle' }); await s.waitForTimeout(400); };
const foto = ad => s.screenshot({ path: `/tmp/sen/${on}ae-${ad}.png` });
const ayr = () => s.locator('.ayrinti');
const veri = () => s.evaluate(() => JSON.parse(localStorage.getItem('ks2-deneme-veri') || '{}'));
const M = 'DENEME Vana Ø90';
const stok = async () => { const v = await veri(); return v.kurum.ambar.stok['Merkez ambar']?.[M] || 0; };
const zim = async () => { const v = await veri(); return v.kurum.ambar.zimmet['Kaman Ekibi']?.[M] || 0; };
const malSec = async (d, ad) => { const o = await d.getByLabel(/Malzeme/).locator('option', { hasText: ad }).first().getAttribute('value'); await d.getByLabel(/Malzeme/).selectOption(o); };
const hareket = async (tur, adet, o = {}) => {
  await git('/ambar'); await s.getByRole('button', { name: 'Hareket gir' }).first().click();
  const d = s.getByRole('dialog'); await d.getByRole('radio', { name: tur }).click(); await malSec(d, M);
  if (o.ambar) await d.getByLabel('Ambar').selectOption(o.ambar); if (o.ekip) await d.getByLabel('Ekip').selectOption(o.ekip);
  await d.getByLabel(/Miktar/).fill(String(adet)); if (o.not) await d.getByLabel('Not').fill(o.not);
  await d.getByRole('button', { name: o.istek ? 'İstek aç' : 'Kaydet' }).click(); return d;
};
const indir = async (ad) => { const [d] = await Promise.all([s.waitForEvent('download', { timeout: 30000 }), (async () => { await s.getByRole('button', { name: 'Dışa aktar' }).first().click(); await s.getByRole('menuitem', { name: 'Excel (.xlsx)' }).click(); })()]); await d.saveAs(`/tmp/rapor/ae-${ad}.xlsx`); };
const rapor = async (r, ad, beklenen) => { await git(`/raporlar?r=${r}`); await s.getByRole('button', { name: 'Son 7 gün' }).click().catch(() => {}); await s.waitForTimeout(400); for (const b of beklenen) await s.locator('.rapor-gorunum').getByText(b, { exact: false }).first().waitFor({ timeout: 4000 }); await indir(ad); };

await s.goto(K + '/', { waitUntil: 'networkidle' }); await s.evaluate(() => localStorage.clear()); await s.goto(K + '/', { waitUntil: 'networkidle' });
await s.getByRole('button', { name: 'Örnek veriyle dene' }).click(); await s.getByRole('button', { name: 'Müdür', exact: true }).click(); await s.waitForTimeout(1200);

// ── AMBAR
await adim('Müdür: kataloğa yeni malzeme (DENEME Vana Ø90, 1.500 ₺, eşik 3)', async () => {
  await git('/ambar'); await s.getByRole('button', { name: 'Yeni malzeme' }).click(); const d = s.getByRole('dialog');
  await d.getByLabel('Malzeme adı').fill(M); await d.getByLabel('Kategori').selectOption('vana'); await d.getByLabel('Birim', { exact: true }).selectOption({ label: 'adet' }).catch(async () => d.getByLabel('Birim', { exact: true }).fill('adet'));
  await d.getByLabel('Birim fiyat').fill('1500'); await d.getByLabel('Kritik eşik').fill('3'); await d.getByRole('button', { name: 'Kaydet' }).click(); await bildirim(M);
});
await adim('Operatör: ambara 10 adet giriş', async () => { await rol('Operatör'); await hareket('Ambara mal girdi', 10, { ambar: 'Merkez ambar', not: 'DENEME fatura 001' }); await bildirim('Ambar'); if (await stok() !== 10) throw new Error('stok ' + await stok()); });
await adim('Operatör ekibe 4 adet ister, müdür onaylar, operatör teslim eder → ambar 6, Kaman Ekibi 4', async () => {
  await hareket('Ekibe malzeme ver', 4, { ambar: 'Merkez ambar', ekip: 'Kaman Ekibi', istek: true }); await bildirim('müdür onaylayınca');
  await rol('Müdür'); await git('/ambar?gorunum=istek'); await s.locator('.liste-sade__oge').filter({ hasText: M }).getByRole('button', { name: 'Onayla' }).click(); await bildirim('onaylandı');
  await rol('Operatör'); await git('/ambar?gorunum=istek'); await s.locator('.liste-sade__oge').filter({ hasText: M }).getByRole('button', { name: 'Ekibe teslim et' }).click();
  await s.getByRole('dialog').getByRole('button', { name: 'Kaydet' }).click(); await bildirim('Ekibe zimmet'); await s.waitForTimeout(300);
  if (await stok() !== 6 || await zim() !== 4) throw new Error(`stok ${await stok()} zimmet ${await zim()}`);
});
await adim('Ekip 1 adet iade eder → ambar 7, zimmet 3', async () => { await hareket('Ekip geri getirdi', 1, { ambar: 'Merkez ambar', ekip: 'Kaman Ekibi' }); await bildirim('iade'); if (await stok() !== 7 || await zim() !== 3) throw new Error(`stok ${await stok()} zimmet ${await zim()}`); });
await adim('Sahada 2 adet kullanılır (sarf) → zimmet 1', async () => { await hareket('Sahada kullanıldı', 2, { ekip: 'Kaman Ekibi', not: 'DENEME sarf' }); await bildirim('sarf'); if (await zim() !== 1) throw new Error('zimmet ' + await zim()); });
await adim('Müdür 1 adet hurdaya ayırır → zimmet 0', async () => { await rol('Müdür'); await hareket('Hurdaya ayır', 1, { ekip: 'Kaman Ekibi', not: 'DENEME kırık gövde' }); await bildirim('Hurda'); if (await zim() !== 0) throw new Error('zimmet ' + await zim()); });
await adim('Ambarda olandan fazla çıkış reddedilir (20 > 7)', async () => {
  const d = await hareket('Ambardan çıkış', 20, { ambar: 'Merkez ambar' }); await d.locator('.serit').filter({ hasText: /yetmiyor|yok|fazla|en çok/i }).first().waitFor({ timeout: 5000 });
  await d.getByRole('button', { name: 'Vazgeç' }).click(); if (await stok() !== 7) throw new Error('stok değişti ' + await stok());
});
await adim('Müdür 5 adet çıkış (düzeltme) → ambar 2, kritik seviyeye düşer ve Kritik süzgecinde görünür', async () => {
  await hareket('Ambardan çıkış', 5, { ambar: 'Merkez ambar', not: 'DENEME sayım düzeltmesi' }); await bildirim('çıkış'); if (await stok() !== 2) throw new Error('stok ' + await stok());
  await git('/ambar?kritik=1'); await s.locator('tbody tr, .kart-satir').filter({ hasText: M }).first().waitFor(); await foto('01-kritik');
});
await adim('Stok durumu raporu: DENEME malzeme ve değer; Excel alınır', async () => rapor('stok', 'stok', [M]));
await adim('Ambar hareketleri raporu (son 7 gün): 6 DENEME hareketi', async () => { await rapor('hareket', 'hareket', [M]); const v = await veri(); const h = v.kurum.ambar.hareket.filter(x => x.malzeme === M); if (h.length !== 6) throw new Error('hareket ' + h.length); await foto('02-hareket-rapor'); });
await adim('Malzeme tüketimi raporu: 2 adet × 1.500 ₺ = 3.000 ₺', async () => { await rapor('tuketim', 'tuketim', [M, '3.000']); });
await adim('Kritik stok ve sipariş önerisi raporu: DENEME malzeme önerilir', async () => { await rapor('kritik', 'kritik', [M]); await foto('03-kritik-rapor'); });
await adim('Hurda raporu: zimmetten hurdaya ayrılan görünür', async () => { await rapor('hurda', 'hurda', [M]); });

// ── ENVANTER
let kod = '';
await adim('Müdür: yeni tesis (DENEME kuyu, Kaman) eklenir; listede görünür', async () => {
  await git('/envanter'); const once = (await veri()).tesisler.length;
  await s.getByRole('button', { name: 'Yeni tesis' }).click(); const d = s.getByRole('dialog');
  await d.getByLabel('Tür').selectOption('kuyu').catch(() => d.getByRole('radio', { name: /Kuyu/ }).first().click());
  await d.getByLabel('İlçe').selectOption('Kaman'); await d.getByLabel(/Köy/).fill('DENEME Köyü');
  await d.getByLabel('Enlem').fill('39.3571'); await d.getByLabel('Boylam').fill('33.7290');
  await foto('04-yeni-tesis');
  await d.getByRole('button', { name: 'Kaydet' }).click(); await bildirim('');
  await s.waitForTimeout(600); const v = await veri(); const t = v.tesisler.find(x => x.koy === 'DENEME Köyü'); if (!t || v.tesisler.length !== once + 1) throw new Error('eklenmedi'); kod = t.kod;
});
await adim('Tesis düzeltilir: durum arızalı yapılır, kaydedilir', async () => {
  await git('/envanter?q=' + encodeURIComponent(kod)); await s.locator('tbody tr, .kart-satir').filter({ hasText: kod }).first().click();
  await ayr().getByRole('button', { name: 'Düzenle' }).click(); const d = s.getByRole('dialog'); await d.getByLabel('Durum').selectOption('ariza');
  await d.getByRole('button', { name: 'Kaydet' }).click(); await bildirim(''); await s.waitForTimeout(500);
  const t = (await veri()).tesisler.find(x => x.kod === kod); if (t.durum !== 'ariza' || t.surum < 2) throw new Error(JSON.stringify({ d: t.durum, s: t.surum }));
});
await adim('Envanter sayımı (Kaman, kuyu, arızalı süzgeci) yeni tesisi sayar; Excel alınır', async () => {
  await git('/raporlar?r=envanter-sayim&ilce=Kaman&tur=kuyu&durum=ariza'); await s.locator('.rapor-gorunum').getByText(kod).first().waitFor(); await indir('envanter-sayim'); await foto('05-envanter-sayim');
});
await adim('Açık arızası olan tesis çöpe atılamaz', async () => {
  await git('/envanter?q=' + encodeURIComponent(kod)); await s.locator('tbody tr, .kart-satir').filter({ hasText: kod }).first().click();
  await ayr().getByRole('button', { name: 'Arıza aç' }).click(); const a = s.getByRole('dialog'); await a.getByRole('button', { name: 'Pompa çalışmıyor' }).click().catch(() => {});
  await a.getByLabel(/Açıklama/).fill('DENEME silme denemesi'); await a.getByRole('button', { name: /Arızayı aç/ }).click(); await bildirim('');
  await s.waitForTimeout(500); await ayr().getByRole('button', { name: 'Diğer işlemler' }).click(); await s.getByRole('menuitem', { name: 'Çöpe at' }).click();
  await bildirim('açık arıza var');
  const f = (await veri()).arizalar.find(x => /DENEME silme denemesi/.test(x.aciklama));
  await git('/isler?gorunum=liste'); await s.getByPlaceholder(/ara/i).first().fill(f.no); await s.waitForTimeout(400); await s.locator('tbody tr, .kart-satir').filter({ hasText: f.no }).first().click();
  await ayr().getByRole('button', { name: 'İptal et', exact: true }).click(); await s.getByRole('alertdialog').or(s.getByRole('dialog')).getByRole('button', { name: 'İptal et' }).last().click(); await bildirim('');
});
await adim('Tesis çöpe atılır (onay sorulur), listeden kalkar, çöp kutusunda görünür', async () => {
  await git('/envanter?q=' + encodeURIComponent(kod)); await s.locator('tbody tr, .kart-satir').filter({ hasText: kod }).first().click();
  await ayr().getByRole('button', { name: 'Diğer işlemler' }).click(); await s.getByRole('menuitem', { name: 'Çöpe at' }).click();
  const o = s.getByRole('alertdialog').or(s.getByRole('dialog').filter({ hasText: 'çöpe atılsın mı' })); await foto('06-cope-at'); await o.getByRole('button', { name: 'Çöpe at' }).click(); await bildirim('çöpe atıldı');
  if ((await veri()).tesisler.some(x => x.kod === kod)) throw new Error('hâlâ listede');
  await git('/yonetim/cop'); await s.getByText(kod).first().waitFor();
});
await adim('Çöp kutusundan geri alınır; tesis listeye döner; değişiklik raporunda eklenen ve silinen görünür', async () => {
  await s.locator('.liste-sade__oge, tr, .kart-satir').filter({ hasText: kod }).first().getByRole('button', { name: /Geri (al|getir)/ }).click();
  await s.getByRole('alertdialog').or(s.getByRole('dialog').filter({ hasText: 'geri getirilsin mi' })).getByRole('button', { name: 'Geri getir' }).click(); await bildirim('geri getirildi');
  await s.waitForTimeout(500); if (!(await veri()).tesisler.some(x => x.kod === kod)) throw new Error('geri gelmedi');
  await git('/raporlar?r=envanter-degisim'); await s.getByRole('button', { name: 'Son 7 gün' }).click(); await s.locator('.rapor-gorunum').getByText(kod).first().waitFor(); await indir('envanter-degisim');
});
await adim('Envanter listesi süzgeci (Kaman + kuyu) ve dışa aktarma', async () => { await git('/envanter?ilce=Kaman&tur=kuyu'); await s.waitForTimeout(400); await indir('envanter-kaman'); });
console.log(`\n${gecti}/${n} adım geçti`); if (kalan.length) console.log('Kalan:', kalan.join(' · '));
await b.close();
