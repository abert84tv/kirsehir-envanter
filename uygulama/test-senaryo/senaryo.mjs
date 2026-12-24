// Uçtan uca senaryolar: node senaryo.mjs [telefon]
import { chromium } from 'playwright';
const tel = process.argv[2] === 'telefon';
const sp = (await import('@sparticuz/chromium')).default;
const b = await chromium.launch({ executablePath: await sp.executablePath(), args: sp.args.filter(a => !a.includes('single-process')), headless: true });
const c = await b.newContext({ viewport: tel ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'tr-TR', isMobile: tel, hasTouch: tel });
const s = await c.newPage();
const hatalar = [];
s.on('pageerror', e => hatalar.push('pageerror: ' + e.message));
s.on('console', m => { if (m.type() === 'error') hatalar.push('console: ' + m.text().slice(0, 200)); });
await s.route(/tile\.openstreetmap|arcgisonline/, r => r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.alloc(0) }));
const K = 'http://localhost:4173/yeni';
const on = tel ? 'tel-' : '';
let n = 0, gecti = 0; const kalan = [];
async function adim(ad, f) {
  n++; const h0 = hatalar.length;
  try { await f(); await s.waitForTimeout(250); if (hatalar.length > h0) throw new Error(hatalar.slice(h0).join(' | ')); gecti++; console.log('✓', ad); }
  catch (e) { kalan.push(ad); console.log('✗', ad, '—', String(e.message).split('\n')[0].slice(0, 300)); await s.screenshot({ path: `/tmp/sen/${on}hata-${n}.png` }).catch(() => {}); }
}
const bildirim = async (metin) => { await s.locator('.bildirim').filter({ hasText: metin }).first().waitFor({ timeout: 7000 }); };
const menuAc = async () => { await s.getByRole('button', { name: 'Kullanıcı menüsü' }).click(); };
const rol = async (ad) => { await s.goto(K + '/', { waitUntil: 'networkidle' }); await menuAc(); await s.getByRole('menuitem', { name: new RegExp(ad) }).click(); await s.waitForTimeout(600); };
const git = async (yol) => { await s.goto(K + yol, { waitUntil: 'networkidle' }); await s.waitForTimeout(400); };
const foto = async (ad) => s.screenshot({ path: `/tmp/sen/${on}${ad}.png` });

await s.goto(K + '/', { waitUntil: 'networkidle' });
await s.evaluate(() => localStorage.clear());
await s.goto(K + '/', { waitUntil: 'networkidle' });

await adim('Giriş ekranı açılır, boş giriş uyarı verir', async () => {
  await s.getByRole('button', { name: 'Giriş yap' }).click();
  await s.waitForTimeout(400); await foto('01-giris-bos');
});
await adim('Örnek veriyle dene → Müdür', async () => {
  await s.getByRole('button', { name: 'Örnek veriyle dene' }).click();
  await s.getByRole('button', { name: 'Müdür', exact: true }).click();
  await s.getByText(/İyi (günler|sabahlar|akşamlar|geceler)|Günaydın/).first().waitFor({ timeout: 8000 });
});
await adim('Personel: boş adla eklemeye izin vermez', async () => {
  await git('/ekipler?sekme=personel');
  await s.getByRole('button', { name: 'Personel ekle' }).first().click();
  await s.getByRole('dialog').getByRole('button', { name: 'Kişiyi ekle' }).click();
  await s.getByRole('dialog').getByText('Ad soyad yazın.').waitFor({ timeout: 3000 });
  await foto('02-personel-bos');
});
await adim('Personel: DENEME Personel 1 ekle', async () => {
  const d = s.getByRole('dialog');
  await d.getByLabel('Ad soyad').fill('DENEME Personel 1');
  await d.getByLabel('Meslek').fill('Elektrik teknisyeni');
  await d.getByLabel('Telefon').fill('0555 111 11 11');
  await d.getByRole('button', { name: 'Kişiyi ekle' }).click();
  await bildirim('DENEME Personel 1 eklendi');
});
await adim('Personel: DENEME Personel 2 ekle', async () => {
  await s.getByRole('button', { name: 'Personel ekle' }).first().click();
  const d = s.getByRole('dialog');
  await d.getByLabel('Ad soyad').fill('DENEME Personel 2');
  await d.getByLabel('Meslek').fill('Su tesisatçısı');
  await d.getByRole('button', { name: 'Kişiyi ekle' }).click();
  await bildirim('DENEME Personel 2 eklendi');
});
await adim('Personel: aynı adı ikinci kez eklemez', async () => {
  await s.getByRole('button', { name: 'Personel ekle' }).first().click();
  const d = s.getByRole('dialog');
  await d.getByLabel('Ad soyad').fill('deneme personel 1');
  await d.getByRole('button', { name: 'Kişiyi ekle' }).click();
  await d.getByText(/zaten var/).waitFor({ timeout: 3000 });
  await d.getByRole('button', { name: 'Vazgeç' }).click();
});
await adim('Ekip: DENEME Ekip 1 kur (2 üye, şef, Merkez)', async () => {
  await git('/ekipler');
  await s.getByRole('button', { name: 'Ekip ekle' }).first().click();
  const d = s.getByRole('dialog');
  await d.getByLabel('Ekip adı').fill('DENEME Ekip 1');
  await d.getByRole('button', { name: 'Merkez' }).click();
  await d.locator('label', { hasText: 'DENEME Personel 1' }).click();
  await d.locator('label', { hasText: 'DENEME Personel 2' }).click();
  await d.locator('.secim-liste__oge', { hasText: 'DENEME Personel 1' }).getByRole('button', { name: 'Şef yap' }).click();
  await foto('03-ekip-formu');
  await d.getByRole('button', { name: 'Ekibi ekle' }).click();
  await bildirim('DENEME Ekip 1 eklendi');
  await s.locator('.kart', { hasText: 'DENEME Ekip 1' }).getByText('Şef').waitFor();
  await foto('04-ekipler');
});
await adim('Personel: ekipteki kişi silinemez, açıklama verir', async () => {
  await git('/ekipler?sekme=personel');
  if (tel) { await s.locator('.kart-satir').filter({ hasText: 'DENEME Personel 1' }).first().click(); await s.getByRole('dialog').getByRole('button', { name: 'Sil' }).click(); }
  else await s.getByRole('button', { name: 'DENEME Personel 1 kişisini sil' }).click();
  await bildirim('ekibinde');
});
await adim('Operatör: Arıza bildir (yönlendirmeli form)', async () => {
  await rol('Operatör');
  await git('/');
  await s.getByRole('button', { name: 'Arıza bildir' }).first().click();
  const d = s.getByRole('dialog');
  await d.getByRole('button', { name: /Arızayı aç/ }).click();
  await d.getByText(/Hangi tesiste olduğunu seçin/).waitFor({ timeout: 3000 });
  await d.getByRole('radio', { name: 'Kuyu ve pompa' }).click();
  await d.getByLabel(/Hangi tesiste/).fill('KS-KUY-0001');
  await d.getByRole('option').first().click();
  await d.getByRole('button', { name: 'Pompa çalışmıyor' }).click();
  await d.getByLabel(/Açıklama/).fill('DENEME senaryosu: pompa çalışmıyor, muhtar bildirdi.');
  await foto('05-ariza-formu');
  await d.getByRole('button', { name: /Arızayı aç/ }).click();
  await bildirim('Arıza kaydı açıldı');
});
let no = '';
await adim('Operatör: yeni arızayı listede bul ve aç', async () => {
  await git('/isler?gorunum=liste');
  await s.getByPlaceholder(/ara/i).first().fill('DENEME senaryosu');
  await s.waitForTimeout(500);
  const satir = s.locator('tbody tr, .kart-satir').filter({ hasText: 'Pompa çalışmıyor' }).first();
  await satir.click();
  await s.waitForTimeout(500);
  no = (await s.locator('.ayrinti').getByText(/ARZ-\d{4}-\d+/).first().textContent() || '').match(/ARZ-\d{4}-\d+/)?.[0] || '';
  if (!no) throw new Error('arıza numarası görünmedi');
  await foto('06-ariza-ayrinti');
});
const gecis = async (ad) => { await s.locator('.ayrinti').getByRole('button', { name: ad }).click(); };
const ac = async () => { await git('/isler?gorunum=liste'); await s.getByPlaceholder(/ara/i).first().fill(no); await s.waitForTimeout(400); await s.locator('tbody tr, .kart-satir').filter({ hasText: no }).first().click(); await s.waitForTimeout(400); };
await adim('Operatör: DENEME Ekip 1 ata', async () => {
  await gecis('Ekip ata');
  const d = s.getByRole('dialog');
  await d.getByLabel('Ekip').selectOption('DENEME Ekip 1');
  await d.getByRole('button', { name: 'Ata' }).click();
  await s.waitForTimeout(600);
  await s.locator('.ayrinti').getByText('DENEME Ekip 1').first().waitFor();
});
await adim('Şef: sahaya çıkıldı → iş bitti, onaya gönder', async () => {
  await rol('Ekip şefi|Şef'); await ac();
  await gecis('Sahaya çıkıldı'); await s.waitForTimeout(700);
  await gecis('İş bitti, onaya gönder');
  const d = s.getByRole('dialog');
  await d.getByLabel('Öncesi fotoğrafı').setInputFiles('/tmp/deneme-foto.png'); await bildirim('Öncesi fotoğrafı');
  await d.getByLabel('Sonrası fotoğrafı').setInputFiles('/tmp/deneme-foto.png'); await bildirim('Sonrası fotoğrafı');
  await d.getByRole('button', { name: /Onaya gönder/ }).click(); await bildirim('onaya gönderildi');
  await foto('07-sef-sonra');
});
await adim('Operatör: ön onay ver', async () => {
  await rol('Operatör'); await ac();
  await gecis('Ön onay ver'); await s.waitForTimeout(700);
});
await adim('Müdür: onayla ve kapat', async () => {
  await rol('Müdür'); await ac();
  await gecis('Onayla ve kapat'); await s.waitForTimeout(700);
  await s.locator('.ayrinti').getByText(/Çözüldü/).first().waitFor();
  await foto('08-kapandi');
});
await adim('Müdür: Envanter → yeni tesis ekle (DENEME köyü)', async () => {
  await git('/envanter');
  await s.getByRole('button', { name: 'Yeni tesis' }).first().click();
  const d = s.getByRole('dialog');
  await foto('09-tesis-formu');
  await d.getByRole('button', { name: 'Kaydet' }).click();
  await d.getByText(/Köy ya da yerleşim adını yazın/).waitFor({ timeout: 3000 });
  await d.getByLabel('Köy / yerleşim').fill('DENEME Köyü');
  await d.getByRole('button', { name: 'Kaydet' }).click();
  await bildirim('KS-KUY-0265 kaydedildi');
  await s.getByPlaceholder(/Kod, köy/).fill('DENEME Köyü');
  await s.waitForTimeout(400);
  await s.locator('tbody tr, .kart-satir').filter({ hasText: 'KS-KUY-0265' }).first().waitFor();
  await foto('11-tesis-sonra');
});
await adim('Müdür: tesise not ekle', async () => {
  await git('/envanter?sec=t3&sekme=not');
  const m = s.locator('.ayrinti textarea').first();
  await m.fill('DENEME notu: senaryo denemesi.');
  await s.locator('.ayrinti').getByRole('button', { name: /Not ekle|Ekle|Kaydet/ }).first().click();
  await s.locator('.ayrinti').getByText('DENEME notu').waitFor({ timeout: 4000 });
});
await adim('Yardım: Nasıl yapılır? açılır, Bana göster doğru sayfaya gider', async () => {
  await git('/');
  await s.getByRole('button', { name: 'Nasıl yapılır?' }).first().click();
  const d = s.getByRole('dialog');
  await d.getByRole('button', { name: /Ekip ve personel tanımlamak/ }).click();
  await foto('12-yardim');
  await d.getByRole('button', { name: 'Bana göster' }).click();
  await s.waitForURL(/ekipler\?sekme=personel/);
});
await adim('Komut paleti: köy ara ve haritada aç', async () => {
  await s.keyboard.press('Control+k');
  await s.keyboard.type('Akçaağıl');
  await s.waitForTimeout(800);
  await s.getByRole('option', { name: /Akçaağıl/ }).first().click();
  await s.waitForURL(/harita/);
});
await adim('İzleyici: düzenleme düğmeleri görünmez', async () => {
  await rol('İzleyici'); await git('/ekipler');
  if (await s.getByRole('button', { name: 'Ekip ekle' }).count()) throw new Error('İzleyici ekip ekleyebiliyor');
  await git('/');
  if (await s.getByRole('button', { name: /Arıza bildir/ }).count()) throw new Error('İzleyici arıza açabiliyor');
});
await adim('Müdür: Ambar › İstekler › bekleyen isteği onayla', async () => {
  await rol('Müdür'); await git('/ambar?gorunum=istek');
  await s.getByRole('button', { name: 'Onayla' }).first().click();
  await bildirim('isteği onaylandı');
});
await adim('Operatör: Ambara mal girişi (Manometre × 5)', async () => {
  await rol('Operatör'); await git('/ambar');
  await s.getByRole('button', { name: 'Hareket gir' }).first().click();
  const d = s.getByRole('dialog');
  await d.getByRole('radio', { name: 'Ambara mal girdi' }).click();
  await d.getByLabel(/Malzeme/).selectOption({ label: /Manometre/ }).catch(async () => { const o = await d.getByLabel(/Malzeme/).locator('option', { hasText: 'Manometre' }).first().getAttribute('value'); await d.getByLabel(/Malzeme/).selectOption(o); });
  await d.getByLabel('Ambar').selectOption('Merkez ambar');
  await d.getByLabel(/Miktar/).fill('5');
  await foto('13-ambar-hareket');
  await d.getByRole('button', { name: 'Kaydet' }).click();
  await bildirim('Ambar girişi');
});
await adim('Operatör: onaylı isteği ekibe teslim et', async () => {
  await git('/ambar?gorunum=istek');
  await s.getByRole('button', { name: 'Ekibe teslim et' }).first().click();
  await s.getByRole('dialog').getByRole('button', { name: 'Kaydet' }).click();
  await bildirim('Ekibe zimmet');
});
await adim('Operatör: fazla sarf reddedilir, açıklama verir', async () => {
  await git('/ambar');
  await s.getByRole('button', { name: 'Hareket gir' }).first().click();
  const d = s.getByRole('dialog');
  await d.getByRole('radio', { name: 'Sahada kullanıldı' }).click();
  const o = await d.getByLabel(/Malzeme/).locator('option', { hasText: 'Termik röle' }).first().getAttribute('value');
  await d.getByLabel(/Malzeme/).selectOption(o);
  await d.getByLabel('Ekip').selectOption('Merkez Ekibi');
  await d.getByLabel(/Miktar/).fill('99');
  await d.getByRole('button', { name: 'Kaydet' }).click();
  await d.locator('.serit').filter({ hasText: 'bundan fazlası düşülemez' }).waitFor({ timeout: 3000 });
  await d.getByRole('button', { name: 'Vazgeç' }).click();
});
await adim('Operatör: ekibe malzeme ver → müdür onaylı istek açılır', async () => {
  await git('/ambar');
  await s.getByRole('button', { name: 'Hareket gir' }).first().click();
  const d = s.getByRole('dialog');
  await d.getByRole('radio', { name: 'Ekibe malzeme ver' }).click();
  const o = await d.getByLabel(/Malzeme/).locator('option', { hasText: 'Pano sigortası' }).first().getAttribute('value');
  await d.getByLabel(/Malzeme/).selectOption(o);
  await d.getByLabel('Ambar').selectOption('Merkez ambar');
  await d.getByLabel('Ekip').selectOption('DENEME Ekip 1');
  await d.getByLabel(/Miktar/).fill('3');
  await d.getByRole('button', { name: 'İstek aç' }).click();
  await bildirim('müdür onaylayınca');
});
await adim('Müdür: DENEME Araç ekle, sayaç geri gidince uyarır, görev ver, teslim al', async () => {
  await rol('Müdür'); await git('/araclar');
  await s.getByRole('button', { name: 'Araç ekle' }).first().click();
  let d = s.getByRole('dialog');
  await d.getByLabel('Araç adı').fill('DENEME Araç');
  await d.getByRole('button', { name: 'Aracı ekle' }).click();
  await d.getByText(/Plakayı yazın/).waitFor({ timeout: 3000 });
  await d.getByLabel(/Plaka/).fill('40 dnm 01');
  await d.getByLabel(/Sayaç/).fill('1000');
  await d.getByRole('button', { name: 'Aracı ekle' }).click();
  await bildirim('DENEME Araç listeye eklendi');
  await s.locator('tbody tr, .kart-satir').filter({ hasText: 'DENEME Araç' }).first().click();
  await s.locator('.ayrinti').getByRole('button', { name: 'Görev ver' }).click();
  d = s.getByRole('dialog');
  await d.getByLabel('Hangi ekibe?').selectOption('DENEME Ekip 1');
  await d.getByLabel(/Çıkıştaki sayaç/).fill('900');
  await d.getByRole('button', { name: 'Görev ver' }).click();
  await d.getByText(/Sayaç geriye gidemez/).waitFor({ timeout: 3000 });
  await d.getByLabel(/Çıkıştaki sayaç/).fill('1010');
  await d.getByRole('button', { name: 'Görev ver' }).click();
  await bildirim('görev verildi');
  await s.locator('.ayrinti').getByRole('button', { name: 'Teslim al' }).click();
  d = s.getByRole('dialog');
  await d.getByLabel(/Dönüşteki sayaç/).fill('1085');
  await d.getByRole('button', { name: 'Teslim al' }).click();
  await bildirim('teslim alındı');
  await foto('14-arac');
});
await adim('Operatör: talebi arızaya çevir', async () => {
  await rol('Operatör'); await git('/isler?gorunum=talep');
  await s.locator('tbody tr, .kart-satir').filter({ hasText: /Yeni|İncelemede/ }).first().click();
  await s.getByRole('dialog').getByRole('button', { name: 'Arızaya çevir' }).click(); await s.waitForTimeout(400);
  const d = s.getByRole('dialog');
  await d.locator('.cip-izgara button').first().click();
  await d.getByRole('button', { name: /Arızayı aç/ }).click();
  await bildirim('Arızaya çevrildi');
});
await adim('Müdür: tesise fotoğraf ekle', async () => {
  await rol('Müdür'); await git('/envanter?sec=t3&sekme=foto');
  await s.locator('.ayrinti input[type=file]').setInputFiles('/tmp/deneme-foto.png');
  await bildirim('1 fotoğraf eklendi');
  await s.locator('.ayrinti .foto-izgara img').first().waitFor({ timeout: 4000 });
});
await adim('Yönetici: DENEME kullanıcı ekle (hatalı kullanıcı adı uyarır)', async () => {
  await rol('Yönetici'); await git('/yonetim/kullanicilar');
  await s.getByRole('button', { name: 'Kullanıcı ekle' }).first().click();
  const d = s.getByRole('dialog');
  await d.getByLabel('Ad soyad').fill('DENEME Kullanıcı');
  await d.getByLabel('Kullanıcı adı').fill('Deneme Kullanıcı');
  await d.getByLabel('Başlangıç şifresi').fill('1234');
  await d.getByRole('button', { name: 'Kullanıcıyı ekle' }).click();
  await d.getByText(/Türkçe harf yok/).first().waitFor({ timeout: 3000 });
  await d.getByLabel('Kullanıcı adı').fill('deneme.kullanici');
  await d.getByRole('button', { name: 'Kullanıcıyı ekle' }).click();
  await bildirim('DENEME Kullanıcı eklendi');
  await s.locator('tbody tr, .kart-satir').filter({ hasText: 'DENEME Kullanıcı' }).first().waitFor();
});
await adim('Operatör: yeni talep al (KVKK kutusu zorunlu)', async () => {
  await rol('Operatör'); await git('/isler?gorunum=talep');
  await s.getByRole('button', { name: 'Yeni talep' }).click();
  const d = s.getByRole('dialog');
  await d.getByRole('button', { name: 'Muhtar' }).click();
  await d.getByLabel('Ad soyad').fill('DENEME Talep Sahibi');
  await d.getByLabel(/Köy \/ yerleşim/).fill('Yağmurlu');
  await d.getByRole('button', { name: 'Susuzluk / su gelmiyor' }).click();
  await d.getByLabel('Ne istiyor?').fill('DENEME: üç gündür su gelmiyor');
  await d.getByRole('button', { name: 'Talebi kaydet' }).click();
  await d.getByText(/kutuyu işaretleyin/).waitFor({ timeout: 3000 });
  await d.getByRole('checkbox', { name: /KVKK/ }).check();
  await d.getByRole('button', { name: 'Talebi kaydet' }).click();
  await bildirim('kaydedildi');
  await s.getByText('Susuzluk / su gelmiyor · Yağmurlu').first().waitFor({ timeout: 4000 });
  await foto('20-talep');
});
await adim('Müdür: iş emri aç, ekip ata, sahada, tamamlandı, kapat', async () => {
  await rol('Müdür'); await git('/isler?gorunum=isemri');
  await s.getByRole('button', { name: 'Yeni iş emri' }).click();
  const d = s.getByRole('dialog');
  await d.getByRole('button', { name: 'İş emrini aç' }).click();
  await d.getByText(/tesisi seçin/).waitFor({ timeout: 3000 });
  await d.getByLabel(/Hangi tesiste/).fill('KS-KUY');
  await d.getByRole('option').first().click();
  await d.getByLabel(/Ne yapılacak/).fill('DENEME iş emri: pompa kademe değişimi');
  await d.getByLabel('Ekip').selectOption('DENEME Ekip 1');
  await d.getByRole('button', { name: 'İş emrini aç' }).click();
  await bildirim('İş emri açıldı');
  await s.locator('tbody tr, .kart-satir').filter({ hasText: 'DENEME iş emri' }).first().click();
  const p = s.locator('.ayrinti');
  await p.getByRole('button', { name: 'Ekip sahaya çıktı' }).click(); await bildirim('Sahada');
  await p.getByRole('button', { name: 'İş tamamlandı' }).click(); await bildirim('Tamamlandı');
  await p.getByRole('button', { name: 'İş emrini kapat' }).click();
  const k = s.getByRole('dialog', { name: /kapat$/ });
  await k.getByLabel(/Toplam işçilik/).fill('6');
  await k.getByRole('button', { name: 'İş emrini kapat' }).click();
  await bildirim('kapatıldı');
  await foto('21-isemri');
});
await adim('Müdür: kataloğa DENEME malzeme tanımla, fiyatını düzenle', async () => {
  await rol('Müdür'); await git('/ambar');
  await s.getByRole('button', { name: 'Yeni malzeme' }).click();
  let d = s.getByRole('dialog');
  await d.getByLabel('Malzeme adı').fill('DENEME PE boru Ø110');
  await d.getByLabel('Kategori').selectOption('boru');
  await d.getByLabel('Birim', { exact: true }).selectOption('boy');
  await d.getByLabel(/Birim fiyat/).fill('abc');
  await d.getByRole('button', { name: 'Kaydet' }).click();
  await d.getByText(/fiyat sayı olmalı/).waitFor({ timeout: 3000 });
  await d.getByLabel(/Birim fiyat/).fill('850');
  await d.getByLabel(/Kritik eşik/).fill('4');
  await d.getByRole('button', { name: 'Kaydet' }).click();
  await bildirim('kataloğa eklendi');
  await s.locator('tbody tr, .kart-satir').filter({ hasText: 'DENEME PE boru' }).first().click();
  await s.locator('.ayrinti').getByRole('button', { name: /Fiyat, eşik/ }).click();
  d = s.getByRole('dialog');
  await d.getByLabel(/Birim fiyat/).fill('900');
  await d.getByRole('button', { name: 'Kaydet' }).click();
  await bildirim('güncellendi');
  await foto('22-katalog');
});
await adim('Müdür: tesise hat çiz, uzunluk görünür, sil', async () => {
  await rol('Müdür'); await git('/envanter?sec=t3');
  await s.locator('.ayrinti').getByRole('button', { name: /Hat çiz|Hatları düzenle/ }).click();
  const d = s.getByRole('dialog');
  const h = d.locator('.hat-cizim-harita'); await h.waitFor(); await h.scrollIntoViewIfNeeded(); await s.waitForTimeout(300);
  const kutu = await h.boundingBox();
  for (const [x, y] of [[.3, .35], [.5, .5], [.7, .45]]) { const px = kutu.x + kutu.width * x, py = kutu.y + kutu.height * y; if (tel) await s.touchscreen.tap(px, py); else await s.mouse.click(px, py); await s.waitForTimeout(400); }
  await d.getByText(/^3$/).first().waitFor({ timeout: 3000 });
  await d.getByLabel('Çap').fill('110');
  await d.getByRole('button', { name: 'Hattı kaydet' }).click();
  await bildirim('kaydedildi');
  await foto('23-hat');
  await d.getByRole('button', { name: 'Hattı sil' }).first().click();
  await s.getByRole('dialog', { name: /silinsin mi/ }).getByRole('button', { name: 'Hattı sil' }).click();
  await bildirim('Hat silindi');
  await d.getByRole('button', { name: 'Bitti' }).click();
});
await adim('Müdür: telemetri alarm kuralı ekle ve sil', async () => {
  await rol('Müdür'); await git('/telemetri');
  await s.getByRole('button', { name: 'Kural ekle' }).click();
  const d = s.getByRole('dialog');
  await d.getByLabel(/^Eşik/).fill('');
  await d.getByRole('button', { name: 'Kaydet' }).click();
  await d.getByText(/sayı olarak/).waitFor({ timeout: 3000 });
  await d.getByLabel(/^Eşik/).fill('15');
  await d.getByLabel(/Açıklama/).fill('DENEME kuralı');
  await d.getByRole('button', { name: 'Kaydet' }).click();
  await bildirim('Kural kaydedildi');
  await s.getByText(/DENEME kuralı/).first().waitFor();
  await s.getByRole('button', { name: 'Kuralı sil' }).first().click();
  await s.getByRole('dialog', { name: /silinsin mi/ }).getByRole('button', { name: 'Kuralı sil' }).click();
  await bildirim('Kural silindi');
});
await adim('Müdür: toplu tesis aktarımı (2 DENEME tesis eklenir, hatalı satır atlanır)', async () => {
  await rol('Müdür'); await git('/envanter');
  await s.getByRole('button', { name: 'İçe aktar' }).click(); await s.getByRole('menuitem', { name: /Tesis listesi/ }).click();
  const d = s.getByRole('dialog');
  await d.getByLabel('Aktarılacak satırlar').fill('tur;kod;ilce;koy;enlem;boylam\nKuyu;;Merkez;DENEME Aktarım Köyü;39.15;34.16\nDepo;;Kaman;DENEME Aktarım Köyü 2;;\nUçak;;Merkez;DENEME Hatalı;;');
  await d.getByText('1 satır atlanacak').waitFor({ timeout: 3000 });
  await d.getByRole('button', { name: '2 tesisi ekle' }).click();
  await bildirim('2 tesis eklendi');
  await s.waitForTimeout(500); await git('/envanter?q=DENEME%20Aktar');
  const m = s.locator('tbody tr, .kart-satir').filter({ hasText: 'DENEME Aktarım Köyü 2' });
  await s.waitForTimeout(1200);
  const say = await m.count(); const gor = []; for (let i = 0; i < say; i++) gor.push(await m.nth(i).isVisible() + ':' + await m.nth(i).evaluate(e => e.tagName + '.' + e.className + ' < ' + e.parentElement?.className));
  if (!gor.some(x => x.startsWith('true'))) throw new Error('Aktarılan tesis listede yok: ' + say + ' ' + gor.join(' | ') + ' url=' + s.url());
  await foto('24-aktarim');
});
await adim('Yönetici: modül kapat/aç, kişiye özel yetki ver', async () => {
  await rol('Yönetici'); await git('/yonetim/ayarlar');
  await s.getByRole('switch', { name: /^Araç ve ekipman/ }).click({ force: true });
  await bildirim('kapatıldı');
  await s.waitForTimeout(900);
  if (!tel) { if (await s.locator('nav').getByRole('link', { name: 'Araçlar' }).count()) throw new Error('Kapalı modül menüde duruyor'); }
  await s.getByRole('switch', { name: /^Araç ve ekipman/ }).click({ force: true });
  await bildirim('açıldı');
  await foto('25-ayarlar');
  await git('/yonetim/kullanicilar');
  await s.locator('tbody tr, .kart-satir').filter({ hasText: 'DENEME Kullanıcı' }).first().click();
  await s.getByRole('dialog').getByRole('button', { name: /Kişiye özel yetkiler/ }).click();
  const y = s.getByRole('dialog').last();
  await y.getByRole('group', { name: 'Ambar sayfası' }).getByRole('button', { name: 'Kapalı' }).click();
  await y.getByRole('button', { name: 'Yetkileri kaydet' }).click();
  await bildirim('yetkiler kaydedildi');
});
await adim('Bütün sayfalar hatasız açılır', async () => {
  await rol('Müdür');
  for (const y of ['/', '/harita', '/isler', '/isler?gorunum=liste', '/isler?gorunum=talep', '/ambar?gorunum=istek', '/yonetim/kullanicilar', '/envanter', '/bakim', '/telemetri', '/ambar', '/ambar?gorunum=hareket', '/araclar', '/ekipler', '/raporlar', '/yonetim/denetim', '/yonetim/cop', '/yonetim/koyler', '/yonetim/veri', '/yonetim/hakkinda', '/yonetim/ayarlar', '/isler?gorunum=isemri']) { await git(y); }
});
await adim('Denetim izinde senaryo kayıtları var', async () => {
  await git('/yonetim/denetim');
  await s.getByText('DENEME Ekip 1').first().waitFor({ timeout: 4000 });
});
console.log(`\n${gecti}/${n} adım geçti`);
if (kalan.length) console.log('Kalan:', kalan.join(' · '));
await b.close();
