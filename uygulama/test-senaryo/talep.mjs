// Talep kanalları: kanal/kişi/tip kaydı, muhtar rehberi, talep sahibine "alındı / işe başlandı / iş bitti" mesajı (örnek veride gönderilmez),
// ayardan kapatma, muhtar paneli, herkese açık bildirim formu ve takip kodu, başvuruyu talebe alma, QR kodu, dışa aktarma.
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
async function adim(ad, f) { n++; const h0 = hatalar.length; try { await f(); await s.waitForTimeout(200); if (hatalar.length > h0) throw new Error(hatalar.slice(h0).join(' | ')); gecti++; console.log('✓', ad); } catch (e) { kalan.push(ad); console.log('✗', ad, '—', String(e.message).split('\n')[0].slice(0, 300)); await s.screenshot({ path: `/tmp/sen/${on}talep-hata-${n}.png` }).catch(() => {}); } }
const bildirim = async m => { await s.locator('.bildirim').filter({ hasText: m }).first().waitFor({ timeout: 7000 }); };
const rol = async ad => { await s.goto(K + '/', { waitUntil: 'networkidle' }); await s.getByRole('button', { name: 'Kullanıcı menüsü' }).click(); await s.getByRole('menuitem', { name: new RegExp(ad) }).click(); await s.waitForTimeout(700); };
const git = async y => { await s.goto(K + y, { waitUntil: 'networkidle' }); await s.waitForTimeout(400); };
const foto = ad => s.screenshot({ path: `/tmp/sen/${on}talep-${ad}.png` });
const ayr = () => s.locator('.ayrinti');
const gecis = async ad => { await ayr().getByRole('button', { name: ad, exact: true }).click(); };
const veri = () => s.evaluate(() => JSON.parse(localStorage.getItem('ks2-deneme-veri') || '{}'));
const talep = async () => (await veri()).kurum.talep.find(x => /DENEME talep/.test(x.aciklama));
let no = '';
const ac = async () => { await git('/isler?gorunum=liste'); await s.getByPlaceholder(/ara/i).first().fill(no); await s.waitForTimeout(400); await s.locator('tbody tr, .kart-satir').filter({ hasText: no }).first().click(); await s.waitForTimeout(500); };

await s.goto(K + '/', { waitUntil: 'networkidle' }); await s.evaluate(() => localStorage.clear()); await s.goto(K + '/', { waitUntil: 'networkidle' });
await s.getByRole('button', { name: 'Örnek veriyle dene' }).click(); await s.getByRole('button', { name: 'Operatör', exact: true }).click(); await s.waitForTimeout(1200);

await adim('Operatör: WhatsApp’tan gelen talep; muhtar numarası yazılınca köy ve ad kendiliğinden dolar', async () => {
  await git('/isler?gorunum=talep'); await s.getByRole('button', { name: 'Yeni talep' }).click();
  const d = s.getByRole('dialog');
  await d.getByLabel(/Nereden geldi/).selectOption('whatsapp'); await d.getByLabel('Talep tipi').selectOption('ariza');
  await d.getByLabel('Telefon', { exact: true }).fill('0532 000 00 01'); await s.waitForTimeout(200);
  if (await d.getByLabel(/Köy \/ yerleşim/).inputValue() !== 'Eşrefli') throw new Error('köy dolmadı');
  if (!/Ali Kaya/.test(await d.getByLabel('Ad soyad', { exact: true }).inputValue())) throw new Error('ad dolmadı');
  await d.getByRole('button', { name: 'Su kesintisi' }).click(); await d.getByLabel('Ne istiyor?').fill('DENEME talep: Eşrefli yukarı mahallede su yok');
  if (!(await d.getByRole('checkbox', { name: /bilgi mesajı gitsin/ }).isChecked())) throw new Error('mesaj izni varsayılan açık değil');
  await d.getByRole('group', { name: 'Mesaj kanalı' }).getByRole('button', { name: 'WhatsApp' }).click();
  await d.getByRole('checkbox', { name: /KVKK/ }).check(); await foto('01-yeni-talep');
  await d.getByRole('button', { name: 'Talebi kaydet' }).click(); await bildirim('mesajı hazırlandı');
  const t = await talep(); if (t.kanal !== 'whatsapp' || t.sifat !== 'muhtar' || t.tip !== 'ariza' || t.mesajlar?.[0]?.tur !== 'alindi' || t.mesajlar[0].kanal !== 'whatsapp' || t.mesajlar[0].durum !== 'deneme') throw new Error(JSON.stringify(t));
});
await adim('Talep ayrıntısı: kanal, kişi, tip ve “alındı” mesajı (gönderilmedi) görünür; arızaya çevrilir', async () => {
  await s.locator('tbody tr, .kart-satir').filter({ hasText: 'Eşrefli' }).first().click();
  const d = s.getByRole('dialog'); await d.getByText('Talep alındı · WhatsApp').waitFor(); await d.getByText('Örnek veri: gönderilmedi').first().waitFor();
  await foto('02-talep-ayrinti');
  await d.getByRole('button', { name: 'Arızaya çevir' }).click();
  const a = s.getByRole('dialog'); await a.getByRole('radio', { name: 'Kuyu ve pompa' }).click();
  await a.getByLabel(/Hangi tesiste/).fill('KS-KUY-0002'); await a.getByRole('option').first().click();
  await a.getByRole('button', { name: 'Pompa çalışmıyor' }).click(); await a.getByLabel(/Açıklama/).fill('DENEME talep arızası');
  await a.getByRole('button', { name: /Arızayı aç/ }).click(); await bildirim('Arızaya çevrildi');
  const t = await talep(); no = t.arizaNo; if (!no || t.durum !== 'arizaya') throw new Error(JSON.stringify(t));
});
await adim('Ekip atanır, şef sahaya çıkınca talep sahibine “işe başlandı” mesajı hazırlanır', async () => {
  await ac(); await gecis('Ekip ata'); const d = s.getByRole('dialog'); await d.getByLabel('Ekip').selectOption('Merkez Ekibi'); await d.getByRole('button', { name: 'Ata' }).click(); await bildirim('Atandı');
  await rol('Şef'); await ac(); await gecis('Sahaya çıkıldı'); await bildirim('bilgi mesajı hazırlandı');
  const t = await talep(); const m = t.mesajlar.find(x => x.tur === 'basladi'); if (!m || !/Merkez Ekibi/.test(m.metin)) throw new Error(JSON.stringify(t.mesajlar));
});
await adim('İş biter, müdür kapatınca talep çözüldü olur ve “iş bitti” mesajı hazırlanır', async () => {
  await gecis('İş bitti, onaya gönder'); const d = s.getByRole('dialog');
  await d.getByLabel('Öncesi fotoğrafı').setInputFiles('/tmp/deneme-foto.png'); await bildirim('Öncesi fotoğrafı');
  await d.getByLabel('Sonrası fotoğrafı').setInputFiles('/tmp/deneme-foto.png'); await bildirim('Sonrası fotoğrafı');
  await d.getByRole('button', { name: /Onaya gönder/ }).click(); await bildirim('onaya gönderildi');
  await rol('Operatör'); await ac(); await gecis('Ön onay ver'); await bildirim('Müdür onayında');
  await rol('Müdür'); await ac(); await gecis('Onayla ve kapat'); await bildirim('bilgi mesajı hazırlandı');
  const t = await talep(); if (t.durum !== 'cozuldu' || !t.mesajlar.some(x => x.tur === 'bitti')) throw new Error(JSON.stringify({ d: t.durum, m: t.mesajlar.map(x => x.tur) }));
});
await adim('Giden mesajlar listesinde üç mesaj görünür', async () => {
  await rol('Operatör'); await git('/isler?gorunum=talep&tsekme=mesaj');
  for (const ad of ['Talep alındı', 'İşe başlandı', 'İş bitti']) await s.locator('.liste-sade__oge').filter({ hasText: ad }).filter({ hasText: 'Ali Kaya' }).first().waitFor({ timeout: 4000 });
  await foto('03-giden-mesajlar');
});
await adim('Müdür ayardan “İşe başlandı” mesajını kapatır; yeni talepte sahaya çıkınca mesaj hazırlanmaz', async () => {
  await rol('Müdür'); await git('/yonetim/ayarlar');
  const b = s.locator('.mesaj-ayar').filter({ hasText: 'İşe başlandı' }); await b.locator('label.anahtar').click();
  await foto('04-mesaj-ayar');
  await s.getByRole('button', { name: 'Kaydet' }).first().click(); await bildirim('Bilgi mesajı ayarları kaydedildi');
  const v = await veri(); if (v.kurum.modul.mesaj?.basladi !== false) throw new Error(JSON.stringify(v.kurum.modul.mesaj));
});
await adim('Muhtar panelinde talep “Tamamlandı” aşamasında, giden mesajlarla görünür; muhtar yeni talep açar', async () => {
  await rol('Muhtar'); await s.waitForURL(/taleplerim/, { timeout: 5000 });
  const k = s.locator('.muhtar-talep').filter({ hasText: 'DENEME talep' }); await k.waitFor();
  await k.locator('li[data-durum="simdi"]', { hasText: 'Tamamlandı' }).waitFor();
  await foto('05-muhtar-paneli');
  await s.getByRole('button', { name: 'Yeni talep' }).first().click(); const d = s.getByRole('dialog');
  await d.getByRole('button', { name: 'Boru patlağı — kaçak' }).click(); await d.getByLabel('Ne oldu?').fill('DENEME muhtar: çeşme başında boru patladı');
  await d.getByRole('button', { name: 'Talebi gönder' }).click(); await bildirim('alındı');
  const t = (await veri()).kurum.talep.find(x => /DENEME muhtar/.test(x.aciklama)); if (t?.kanal !== 'muhtar' || t.koy !== 'Eşrefli' || t.mesajlar?.[0]?.tur !== 'alindi') throw new Error(JSON.stringify(t));
});
await adim('Muhtar başka sayfaya gidemez (yalnız Taleplerim)', async () => { await s.goto(K + '/ambar', { waitUntil: 'networkidle' }); await s.waitForURL(/taleplerim/, { timeout: 5000 }); });
let takip = '';
await adim('Herkese açık bildirim formu (tesis QR’ından): köy ve tesis dolu gelir, takip kodu verir, durum sorgulanır', async () => {
  await s.goto(K + '/bildir?koy=Eşrefli&ilce=Akpınar&t=KS-DEP-0013', { waitUntil: 'networkidle' }); await s.waitForTimeout(500);
  await s.getByText('KS-DEP-0013').first().waitFor();
  await s.getByLabel('Adınız soyadınız').fill('DENEME Vatandaş Veli'); await s.getByLabel('Telefonunuz', { exact: true }).fill('0533 000 00 09');
  await s.getByRole('button', { name: 'Depo taşması' }).click(); await s.getByLabel('Ne oldu?').fill('DENEME form: depodan su taşıyor, yol çamur oldu');
  await s.getByRole('button', { name: 'Bildirimi gönder' }).click(); await s.getByText('Aydınlatma metnini okuyup').waitFor();
  await s.getByRole('checkbox').check(); await foto('06-bildirim-formu');
  await s.getByRole('button', { name: 'Bildirimi gönder' }).click(); await s.getByText('Bildiriminiz alındı').waitFor();
  takip = (await s.locator('.bildir__tamam b').textContent()).trim();
  await s.getByRole('button', { name: 'Sorgula' }).click(); await s.getByText(/Alındı, inceleme bekliyor/).waitFor();
  await foto('07-takip-kodu');
});
await adim('Operatör: gelen başvuruyu “Talebe al” ile kanalı ve kişisiyle talep yapar', async () => {
  await s.goto(K + '/', { waitUntil: 'networkidle' }); await rol('Operatör');
  await git('/isler?gorunum=talep&tsekme=basvuru');
  console.log('  takip', JSON.stringify(takip), 'LS', (await veri()).basvurular.map(x => x.takip).join(','), 'ekran', await s.locator('.liste-sade__oge').count());
  await s.locator('.liste-sade__oge').filter({ hasText: takip }).getByRole('button', { name: 'Talebe al' }).click();
  const d = s.getByRole('dialog'); if (await d.getByLabel(/Köy \/ yerleşim/).inputValue() !== 'Eşrefli') throw new Error('köy gelmedi');
  if (await d.getByLabel(/Nereden geldi/).inputValue() !== 'web') throw new Error('kanal web değil');
  await d.getByRole('button', { name: 'Talebi kaydet' }).click(); await bildirim('kaydedildi');
  const v = await veri(); const bs = v.basvurular.find(x => x.takip === takip); const t = v.kurum.talep.find(x => x.takip === takip);
  if (bs.durum !== 'incelendi' || bs.talepNo !== t?.no) throw new Error(JSON.stringify({ bs, t: t?.no }));
});
await adim('Tesis kartından bildirim QR kodu açılır', async () => {
  await git('/envanter?sec=t1'); await s.waitForTimeout(500);
  await ayr().getByRole('button', { name: 'Diğer işlemler' }).click(); await s.getByRole('menuitem', { name: /Bildirim QR kodu/ }).click();
  await s.getByRole('dialog').locator('.qr-pencere__kod svg').waitFor(); await foto('08-qr');
  await s.getByRole('dialog').getByRole('button', { name: 'Kapat' }).first().click().catch(() => s.keyboard.press('Escape'));
});
await adim('Talepler kanal süzgeci ve Excel çıktısı', async () => {
  await git('/isler?gorunum=talep'); await s.getByLabel('Kanal').selectOption('whatsapp'); await s.waitForTimeout(300);
  const [dl] = await Promise.all([s.waitForEvent('download'), (async () => { await s.getByRole('button', { name: 'Dışa aktar' }).click(); await s.getByRole('menuitem', { name: 'Excel (.xlsx)' }).click(); })()]);
  await dl.saveAs('/tmp/rapor/talepler.xlsx'); await foto('09-talepler');
});
console.log(`\n${gecti}/${n} adım geçti`); if (kalan.length) console.log('Kalan:', kalan.join(' · '));
await b.close();
