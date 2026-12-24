import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { donustur } from '/tmp/koord.mjs';
const require = createRequire('/home/claude/kirsehir-envanter/uygulama/package.json');
const sql = readFileSync('/home/claude/kirsehir-envanter/src/moduller/aktarim/sql/SQL-esrefli-sebeke-2026-10-15.sql', 'utf8');
const hatlar = [...sql.matchAll(/insert into hat \(tesis_id, tur, noktalar, aciklama\) values \(v_depo, '(\w+)'::hat_turu, '(\[\[.*?\]\])'::jsonb, '(.*?)'\);/g)].map(m => {
  const a = m[3]; const p = a.match(/(Hat [^·]*?) · (\d+)-(\d+) parçası · ([\d.]+) m(?: · \d+ noktası: zemin kotu ([\d.]+) m, piyezometre kotu ([\d.]+) m, işletme basıncı ([\d.]+) m)?/);
  return { grup: /ortak/.test(p[1]) ? 'ortak' : p[1].trim(), bas: p[2], son: p[3], L: p[4], z: p[5], pz: p[6], b: p[7], cap: (a.match(/Ø(\d+)/) || [])[1], n: JSON.parse(m[2]) };
});
const tesis = [...sql.matchAll(/values \('KS-(BAC|VAN)-\d+', '(baca|vana)'::tesis_turu, 'aktif', '[^']*', '[^']*', ([\d.]+), ([\d.]+), (true|false), '[^']*', '[^']*', '([^']*)'/g)].map(m => ({ tur: m[2], lat: +m[3], lon: +m[4], ad: m[6] }));
const itrf = (la, lo) => { const r = donustur('derece', String(la), String(lo)); const v = r.satirlar.find(s => s.id === 'ITRF96').deger.split(',').map(Number); return v; };
// DXF (ITRF96 3°, dilim 11): her parça bir LWPOLYLINE, katman HAT1/HAT2; düğüm numaraları ve baca/vana yazıları TEXT
const L = ['0', 'SECTION', '2', 'HEADER', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES'];
const ent = (...a) => L.push(...a.map(String));
for (const h of hatlar) {
  const k = h.grup === 'ortak' ? 'ANA_BORU' : h.grup.replace(' ', '').toUpperCase();
  ent('0', 'LWPOLYLINE', '8', k, '90', h.n.length, '70', 0); for (const [la, lo] of h.n) { const [y, x] = itrf(la, lo); ent('10', y.toFixed(3), '20', x.toFixed(3)); }
}
for (const t of tesis) { const [y, x] = itrf(t.lat + 0.00002, t.lon + 0.00002); ent('0', 'TEXT', '8', t.tur === 'baca' ? 'BACA' : 'VANA', '10', y.toFixed(3), '20', x.toFixed(3), '30', 0, '40', 1.5, '1', (t.tur === 'baca' ? 'BACA ' : 'VANA ') + t.ad); }
L.push('0', 'ENDSEC', '0', 'EOF');
writeFileSync('/home/claude/araclar/ornek/DENEME-esrefli-sebeke.dxf', L.join('\r\n'));
// KML (WGS84) aynı çizim
const kml = `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>DENEME Eşrefli</name>${['ortak', 'Hat 1', 'Hat 2'].map(g => `<Folder><name>${g === 'ortak' ? 'ANA BORU' : g.toUpperCase()}</name>${hatlar.filter(h => h.grup === g).map(h => `<Placemark><name></name><LineString><coordinates>${h.n.map(([a, b]) => `${b},${a},0`).join(' ')}</coordinates></LineString></Placemark>`).join('')}</Folder>`).join('')}<Folder><name>BACA VANA</name>${tesis.map(t => `<Placemark><name>${t.tur === 'baca' ? 'BACA' : 'VANA'} ${t.ad}</name><Point><coordinates>${t.lon},${t.lat},0</coordinates></Point></Placemark>`).join('')}</Folder></Document></kml>`;
writeFileSync('/home/claude/araclar/ornek/DENEME-esrefli-sebeke.kml', kml);
// PDF hesap tablosu (NetCAD benzeri): her hat ayrı başlık, 1-2 iki hatta da var
const PdfPrinter = require('pdfmake'); const vfs = require('pdfmake/build/vfs_fonts.js');
const fonts = { Roboto: { normal: Buffer.from(vfs['Roboto-Regular.ttf'], 'base64'), bold: Buffer.from(vfs['Roboto-Medium.ttf'], 'base64'), italics: Buffer.from(vfs['Roboto-Italic.ttf'], 'base64'), bolditalics: Buffer.from(vfs['Roboto-MediumItalic.ttf'], 'base64') } };
const printer = new PdfPrinter(fonts);
const tablo = g => { const s = hatlar.filter(h => h.grup === 'ortak' || h.grup === g); return { table: { headerRows: 2, widths: ['auto', '*', '*', '*', '*', '*', '*', '*', 'auto'], body: [
  ['Parça', 'Uzunluk', 'Debi', 'Çap', 'Hız', 'Zemin', 'Piyezometre', 'Basınç', 'Boru'].map(t => ({ text: t, bold: true })),
  ['No', '(m)', '(l/s)', '(mm)', '(m/s)', 'Kotu (m)', 'Kotu (m)', '(m)', 'Cinsi'].map(t => ({ text: t, bold: true })),
  ...s.map(h => [`${h.bas}-${h.son}`, h.L, '0.85', h.cap || '63', '0.42', h.z || '', h.pz || '', h.b || '', 'PE 10 atü'])] }, fontSize: 8, margin: [0, 4, 0, 14] }; };
const doc = printer.createPdfKitDocument({ pageOrientation: 'landscape', content: [{ text: 'DENEME EŞREFLİ KÖYÜ İÇME SUYU ŞEBEKESİ', bold: true, fontSize: 12 }, { text: 'HAT 1 HESAP TABLOSU', bold: true, margin: [0, 10, 0, 4] }, tablo('Hat 1'), { text: 'HAT 2 HESAP TABLOSU', bold: true, margin: [0, 10, 0, 4] }, tablo('Hat 2')], defaultStyle: { fontSize: 9 } });
const parca = []; doc.on('data', d => parca.push(d)); doc.on('end', () => writeFileSync('/home/claude/araclar/ornek/DENEME-esrefli-hesap-tablosu.pdf', Buffer.concat(parca))); doc.end();
// NCN nokta listesi (Ad Y X Z) ITRF96 ve ED50 için iki sürüm
writeFileSync('/home/claude/araclar/ornek/DENEME-noktalar.ncn', tesis.map(t => { const [y, x] = itrf(t.lat, t.lon); return `${t.tur === 'baca' ? 'BACA' : 'VANA'}-${t.ad} ${y.toFixed(3)} ${x.toFixed(3)} 1180.00`; }).join('\r\n'));
console.log('hat', hatlar.length, 'baca/vana', tesis.length);
