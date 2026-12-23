// Saha zinciri: talep → arıza → ekip (izinli/raporlu uyarısı) → şef sahada → öncesi/sonrası foto → zimmetten malzeme + hurda
// → ön onay → müdür kapanış → zimmetten düşüm → talep kapanır → tutanak. Ek: devir, beklemeye al (neden), stokta yok, tekrar eden arıza.
import { chromium } from 'playwright';
const tel = process.argv[2] === 'telefon';
const sp = (await import('@sparticuz/chromium')).default;
const b = await chromium.launch({ executablePath: await sp.executablePath(), args: sp.args.filter(a => !a.includes('single-process')), headless: true });
const c = await b.newContext({ viewport: tel ? { width: 390, height: 844 } : { width: 1440, height: 900 }, locale: 'tr-TR', isMobile: tel, hasTouch: tel });
const s = await c.newPage();
const hatalar = []; s.on('pageerror', e => hatalar.push('pageerror: ' + e.message)); s.on('console', m => { if (m.type() === 'error') hatalar.push('console: ' + m.text().slice(0, 200)); });
await c.route(/tile\.openstreetmap|arcgisonline|open-meteo/, r => r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.alloc(0) }));
const K = 'http://localhost:4173/yeni', on = tel ? 'tel-' : '';
let n = 0, gecti = 0; const kalan = [];
async function adim(ad, f) { n++; const h0 = hatalar.length; try { await f(); await s.waitForTimeout(200); if (hatalar.length > h0) throw new Error(hatalar.slice(h0).join(' | ')); gecti++; console.log('✓', ad); } catch (e) { kalan.push(ad); console.log('✗', ad, '—', String(e.message).split('\n')[0].slice(0, 300)); await s.screenshot({ path: `/tmp/sen/${on}zincir-hata-${n}.png` }).catch(() => {}); } }
const bildirim = async m => { await s.locator('.bildirim').filter({ hasText: m }).first().waitFor({ timeout: 7000 }); };
const rol = async ad => { await s.goto(K + '/', { waitUntil: 'networkidle' }); await s.getByRole('button', { name: 'Kullanıcı menüsü' }).click(); await s.getByRole('menuitem', { name: new RegExp(ad) }).click(); await s.waitForTimeout(600); };
const git = async y => { await s.goto(K + y, { waitUntil: 'networkidle' }); await s.waitForTimeout(400); };
const foto = ad => s.screenshot({ path: `/tmp/sen/${on}zincir-${ad}.png` });
const ayr = () => s.locator('.ayrinti');
const gecis = async ad => { await ayr().getByRole('button', { name: ad, exact: true }).click(); };
const veri = () => s.evaluate(() => JSON.parse(localStorage.getItem('ks2-deneme-veri') || '{}'));
let no = '';
const ac = async () => { await git('/isler?gorunum=liste'); await s.getByPlaceholder(/ara/i).first().fill(no); await s.waitForTimeout(400); await s.locator('tbody tr, .kart-satir').filter({ hasText: no }).first().click(); await s.waitForTimeout(500); };
const malSec = async (d, ad) => { const o = await d.getByLabel(/Malzeme/).locator('option', { hasText: ad }).first().getAttribute('value'); await d.getByLabel(/Malzeme/).selectOption(o); };

await s.goto(K + '/', { waitUntil: 'networkidle' }); await s.evaluate(() => localStorage.clear()); await s.goto(K + '/', { waitUntil: 'networkidle' });
await s.getByRole('button', { name: 'Örnek veriyle dene' }).click(); await s.getByRole('button', { name: 'Müdür', exact: true }).click(); await s.waitForTimeout(1200);

await adim('Hazırlık: DENEME Personel Z (raporlu) ve DENEME Ekip Z kurulur', async () => {
  await git('/ekipler?sekme=personel');
  await s.getByRole('button', { name: 'Personel ekle' }).first().click();
  const d = s.getByRole('dialog'); await d.getByLabel('Ad soyad').fill('DENEME Personel Z'); await d.getByLabel('Durum').selectOption('rapor');
  await d.getByRole('button', { name: 'Kişiyi ekle' }).click(); await bildirim('DENEME Personel Z eklendi');
  await s.getByText('DENEME Personel Z').first().waitFor();
  await git('/ekipler'); await s.getByRole('button', { name: 'Ekip ekle' }).first().click();
  const e = s.getByRole('dialog'); await e.getByLabel('Ekip adı').fill('DENEME Ekip Z');
  await e.getByPlaceholder('Kişi ara').fill('DENEME Personel Z'); await s.waitForTimeout(300);
  await e.locator('.secim-liste__oge label', { hasText: 'DENEME Personel Z' }).click({ timeout: 8000 });
  await e.getByRole('button', { name: 'Ekibi ekle' }).click(); await bildirim('DENEME Ekip Z eklendi');
});
let zimOnce = 0;
await adim('Ambar: operatör 3 çekvalf ister, müdür onaylar, operatör Merkez Ekibi’ne teslim eder (zimmet)', async () => {
  await rol('Operatör'); await git('/ambar'); await s.getByRole('button', { name: 'Hareket gir' }).first().click();
  const d = s.getByRole('dialog'); await d.getByRole('radio', { name: 'Ekibe malzeme ver' }).click();
  await malSec(d, 'Çekvalf'); await d.getByLabel('Ambar').selectOption('Merkez ambar'); await d.getByLabel('Ekip').selectOption('Merkez Ekibi'); await d.getByLabel(/Miktar/).fill('3');
  await d.getByRole('button', { name: 'İstek aç' }).click(); await bildirim('müdür onaylayınca');
  await rol('Müdür'); await git('/ambar?gorunum=istek'); await s.locator('.liste-sade__oge').filter({ hasText: 'Çekvalf' }).getByRole('button', { name: 'Onayla' }).first().click(); await bildirim('isteği onaylandı');
  await rol('Operatör'); await git('/ambar?gorunum=istek'); await s.locator('.liste-sade__oge').filter({ hasText: 'Çekvalf' }).getByRole('button', { name: 'Ekibe teslim et' }).first().click();
  await s.getByRole('dialog').getByRole('button', { name: 'Kaydet' }).click(); await bildirim('Ekibe zimmet'); await s.waitForTimeout(500);
  zimOnce = (await veri()).kurum.ambar.zimmet['Merkez Ekibi']['Çekvalf'] || 0;
  if (zimOnce < 3) throw new Error('zimmet verilmedi: ' + zimOnce);
});
await adim('Operatör: muhtarın talebi alınır (KVKK onaylı)', async () => {
  await rol('Operatör'); await git('/isler?gorunum=talep');
  await s.getByRole('button', { name: 'Yeni talep' }).click();
  const d = s.getByRole('dialog'); await d.getByRole('button', { name: 'Muhtar' }).click();
  await d.getByLabel('Ad soyad').fill('DENEME Zincir Muhtarı'); await d.getByLabel(/Köy \/ yerleşim/).fill('Yağmurlu');
  await d.getByRole('button', { name: 'Susuzluk / su gelmiyor' }).click(); await d.getByLabel('Ne istiyor?').fill('DENEME zincir: köye su gelmiyor');
  await d.getByRole('checkbox').check(); await d.getByRole('button', { name: 'Talebi kaydet' }).click(); await bildirim('kaydedildi');
});
await adim('Operatör: talep arıza tipine çevrilir (kuyu, pompa çalışmıyor); tekrar eden arıza uyarısı görünür', async () => {
  await s.locator('.kart, tr, .liste-sade__oge').filter({ hasText: 'DENEME Zincir Muhtarı' }).first().getByRole('button', { name: 'Arızaya çevir' }).click().catch(async () => { await s.getByRole('button', { name: 'Arızaya çevir' }).first().click(); });
  const d = s.getByRole('dialog');
  await d.getByRole('radio', { name: 'Kuyu ve pompa' }).click();
  await d.getByLabel(/Hangi tesiste/).fill('KS-KUY-0002'); await d.getByRole('option').first().click();
  await d.getByRole('button', { name: 'Pompa çalışmıyor' }).click();
  await d.getByLabel(/Açıklama/).fill('DENEME zincir: talepten gelen arıza');
  await foto('01-talepten-ariza');
  await d.getByRole('button', { name: /Arızayı aç/ }).click(); await bildirim('Arızaya çevrildi');
  const v = await veri(); const f = v.arizalar.find(x => /DENEME zincir/.test(x.aciklama)); no = f?.no || '';
  if (!no) throw new Error('arıza bulunamadı');
  const t = v.kurum.talep.find(x => x.ad === 'DENEME Zincir Muhtarı'); if (t.arizaNo !== no || t.durum !== 'arizaya') throw new Error('talep arızaya bağlanmadı: ' + JSON.stringify({ a: t.arizaNo, d: t.durum }));
});
await adim('Operatör: raporlu kişiden oluşan ekibe atama uyarı verir, Merkez Ekibi’ne atanır', async () => {
  await ac(); await gecis('Ekip ata');
  const d = s.getByRole('dialog'); await d.getByLabel('Ekip').selectOption('DENEME Ekip Z');
  await d.locator('.serit').filter({ hasText: 'işte olan kimse yok' }).waitFor({ timeout: 3000 });
  await foto('02-raporlu-ekip');
  await d.getByRole('button', { name: 'Ata' }).click();
  const o = s.getByRole('alertdialog').or(s.getByRole('dialog').filter({ hasText: 'bugün çalışmıyor' }));
  await o.getByRole('button', { name: 'Vazgeç' }).click();
  await d.getByLabel('Ekip').selectOption('Merkez Ekibi');
  await d.getByRole('button', { name: 'Ata' }).click(); await bildirim('Atandı');
});
await adim('Şef (Merkez Ekibi): iş “Bana atanan” listesinde görünür, sahaya çıkılır', async () => {
  await rol('Ekip şefi|Şef'); await git('/isler?gorunum=liste&bana=1');
  await s.locator('tbody tr, .kart-satir').filter({ hasText: no }).first().waitFor({ timeout: 4000 });
  await ac(); await gecis('Sahaya çıkıldı'); await bildirim('Sahada');
});
await adim('Şef: kanıt yokken “İş bitti” gönderilemez; öncesi ve sonrası fotoğraf eklenir', async () => {
  await ayr().locator('.serit').filter({ hasText: 'öncesi fotoğrafını' }).waitFor({ timeout: 3000 });
  await gecis('İş bitti, onaya gönder');
  const d = s.getByRole('dialog');
  if (await d.getByRole('button', { name: /Onaya gönder/ }).isEnabled()) throw new Error('kanıtsız gönderilebiliyor');
  await d.getByLabel('Öncesi fotoğrafı').setInputFiles('/tmp/deneme-foto.png'); await bildirim('Öncesi fotoğrafı');
  await d.getByLabel('Sonrası fotoğrafı').setInputFiles('/tmp/deneme-foto.png'); await bildirim('Sonrası fotoğrafı');
  await d.getByRole('button', { name: /Onaya gönder/ }).waitFor({ state: 'visible' });
});
await adim('Şef: zimmetten 2 çekvalf işaretlenir (zimmetten fazlası seçilemez), sökülen hurda yazılır, onaya gönderilir', async () => {
  const d = s.getByRole('dialog');
  const satir = d.locator('.sayac-satir').filter({ hasText: 'Çekvalf' });
  for (let i = 0; i < 6; i++) await satir.getByRole('button', { name: 'Çekvalf artır' }).click({ trial: false }).catch(() => {});
  const deger = await satir.getByLabel('Çekvalf kullanılan miktar').inputValue();
  if (Number(deger) !== zimOnce) throw new Error('zimmetten fazla seçildi: ' + deger + ' / ' + zimOnce);
  await satir.getByLabel('Çekvalf kullanılan miktar').fill('2');
  await d.getByRole('button', { name: 'Sökülen malzeme ekle' }).click();
  await d.getByLabel('Sökülen malzeme').fill('DENEME yanık çekvalf'); await d.getByLabel('Adet').fill('2');
  await d.getByLabel(/Not/).fill('Çekvalfler değiştirildi, su verildi');
  await foto('03-kapanis');
  await d.getByRole('button', { name: /Onaya gönder · 1 malzeme/ }).click(); await bildirim('onaya gönderildi');
  const f = (await veri()).arizalar.find(x => x.no === no);
  if (f.durum !== 'kontrol' || !f.malzeme.some(m => m.ad === 'Çekvalf' && m.adet === 2) || !/Sökülen hurda: DENEME yanık çekvalf × 2 adet/.test(f.aciklama)) throw new Error('kapanış kaydı eksik: ' + JSON.stringify(f));
  if ((await veri()).kurum.ambar.zimmet['Merkez Ekibi']['Çekvalf'] !== zimOnce) throw new Error('onaydan önce zimmet düşmemeli');
});
await adim('Fotoğraflar sekmesinde öncesi ve sonrası etiketli görünür', async () => {
  await ayr().getByRole('tab', { name: /Fotoğraflar/ }).click();
  await ayr().locator('.foto-asama', { hasText: 'Öncesi' }).first().waitFor({ timeout: 3000 }); await ayr().locator('.foto-asama', { hasText: 'Sonrası' }).first().waitFor();
  await foto('04-fotolar');
});
await adim('Operatör ön onay, müdür kapatır → zimmetten 2 çekvalf düşer, talep çözüldü olur', async () => {
  await rol('Operatör'); await ac(); await gecis('Ön onay ver'); await bildirim('Müdür onayında');
  await rol('Müdür'); await ac(); await gecis('Onayla ve kapat'); await bildirim('Çözüldü');
  await s.waitForTimeout(400);
  const v = await veri();
  const z = v.kurum.ambar.zimmet['Merkez Ekibi']?.['Çekvalf'] || 0;
  if (z !== zimOnce - 2) throw new Error(`zimmet ${zimOnce} → ${z} (beklenen ${zimOnce - 2})`);
  if (!v.kurum.ambar.hareket.some(h => h.tur === 'sarf' && h.not === `${no} kapanışı`)) throw new Error('sarf hareketi yok');
  const t = v.kurum.talep.find(x => x.ad === 'DENEME Zincir Muhtarı'); if (t.durum !== 'cozuldu') throw new Error('talep kapanmadı: ' + t.durum);
  await ayr().getByText(/zimmetinden düşüldü/).waitFor();
});
await adim('Merkeze dönüş: ekip tutanağı kullanılan malzeme ve sökülen hurdayı gösterir', async () => {
  await git('/ambar'); await s.getByRole('button', { name: 'Tutanak' }).first().click();
  const d = s.getByRole('dialog'); await d.getByLabel('Ekip').selectOption('Merkez Ekibi');
  await d.locator('.serit').filter({ hasText: /\d+ kalem kullanılan malzeme, \d+ kalem sökülen hurda/ }).waitFor();
  const [p] = await Promise.all([c.waitForEvent('page'), d.getByRole('button', { name: 'Tutanağı aç' }).click()]);
  await p.waitForLoadState(); const icerik = await p.content();
  for (const x of [no, 'Çekvalf', 'DENEME yanık çekvalf', 'Teslim eden', 'Teslim alan']) if (!icerik.includes(x)) throw new Error('tutanakta yok: ' + x);
  await p.screenshot({ path: `/tmp/sen/${on}zincir-05-tutanak.png`, fullPage: true }); await p.close();
});
let no2 = '';
await adim('Tekrar eden arıza: aynı tesiste aynı sorun için yeni kayıt açılırken uyarır', async () => {
  await rol('Operatör'); await git('/'); await s.getByRole('button', { name: 'Arıza bildir' }).first().click();
  const d = s.getByRole('dialog'); await d.getByRole('radio', { name: 'Kuyu ve pompa' }).click();
  await d.getByLabel(/Hangi tesiste/).fill('KS-KUY-0002'); await d.getByRole('option').first().click();
  await d.getByRole('button', { name: 'Pompa çalışmıyor' }).click();
  await d.locator('.serit').filter({ hasText: /son 90 günde|açık bir kayıt/ }).waitFor({ timeout: 3000 });
  await d.getByLabel(/Açıklama/).fill('DENEME zincir 2: yine pompa'); await d.getByRole('button', { name: /Arızayı aç/ }).click(); await bildirim('Arıza kaydı açıldı');
  no2 = (await veri()).arizalar.find(x => /DENEME zincir 2/.test(x.aciklama)).no;
});
await adim('Yarım kalan iş: sahada beklemeye alınır (neden sorulur), sonra devam edilir', async () => {
  no = no2; await ac(); await gecis('Ekip ata'); const d = s.getByRole('dialog'); await d.getByLabel('Ekip').selectOption('Merkez Ekibi'); await d.getByRole('button', { name: 'Ata' }).click(); await bildirim('Atandı');
  await gecis('Sahaya çıkıldı'); await bildirim('Sahada');
  await gecis('Beklemeye al'); const b2 = s.getByRole('dialog'); await b2.getByText('Malzeme bekleniyor').click(); await b2.getByRole('button', { name: 'Beklemeye al' }).click(); await bildirim('beklemeye alındı');
  await ayr().getByText('Malzeme bekleniyor').waitFor({ timeout: 3000 });
});
await adim('Devir: beklemedeki iş başka ekibe devredilir, devir açıklamaya yazılır', async () => {
  await gecis('Başka ekibe devret'); const d = s.getByRole('dialog'); await d.getByLabel('Ekip').selectOption('Kaman Ekibi'); await d.getByRole('button', { name: 'Ata' }).click(); await bildirim('Kaman Ekibi ekibine devredildi');
  const f = (await veri()).arizalar.find(x => x.no === no2); if (f.ekip !== 'Kaman Ekibi' || f.durum !== 'atandi' || !/Devir: Merkez Ekibi → Kaman Ekibi/.test(f.aciklama)) throw new Error('devir: ' + JSON.stringify({ e: f.ekip, d: f.durum }));
});
await adim('Stokta yok: zimmeti boş ekip kapanışta uyarı ve malzeme isteği yolunu görür', async () => {
  await ac(); await gecis('Ekibi değiştir'); const d = s.getByRole('dialog'); await d.getByLabel('Ekip').selectOption('Akpınar Ekibi').catch(async () => { const o = await d.getByLabel('Ekip').locator('option').nth(4).getAttribute('value'); await d.getByLabel('Ekip').selectOption(o); }); await d.getByRole('button', { name: 'Ata' }).click(); await s.waitForTimeout(600);
  await gecis('Sahaya çıkıldı'); await bildirim('Sahada');
  await gecis('İş bitti, onaya gönder'); const k = s.getByRole('dialog');
  await k.locator('.serit').filter({ hasText: 'zimmetinde malzeme yok' }).waitFor({ timeout: 3000 });
  await k.getByRole('button', { name: 'Malzeme isteğine git' }).waitFor();
  await foto('06-stokta-yok');
  await k.getByRole('button', { name: 'Vazgeç' }).click();
});
await adim('Son onayda zimmet yetmezse müdür uyarılır', async () => {
  // Merkez Ekibi'ne kalan 1 çekvalften fazlasını yazan bir kaydı doğrudan onaya getir
  const v = await veri(); const f = v.arizalar.find(x => x.no === no2);
  Object.assign(f, { ekip: 'Merkez Ekibi', durum: 'mudur_onayi', malzeme: [{ ad: 'Çekvalf', adet: 5, birim: 'adet' }] });
  await s.evaluate(x => localStorage.setItem('ks2-deneme-veri', JSON.stringify(x)), v);
  await rol('Müdür'); await s.reload({ waitUntil: 'networkidle' }); await ac(); await gecis('Onayla ve kapat');
  const o = s.getByRole('alertdialog').or(s.getByRole('dialog').filter({ hasText: 'zimmette yeterli malzeme yok' }));
  await o.getByText(/Çekvalf: 5 gerekiyor/).waitFor({ timeout: 3000 }); await foto('07-zimmet-yetmez');
  await o.getByRole('button', { name: 'Vazgeç' }).click();
});
console.log(`\n${gecti}/${n} adım geçti`); if (kalan.length) console.log('Kalan:', kalan.join(' | '));
await b.close();
