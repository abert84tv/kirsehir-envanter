// Raporu dosyaya çevirir: Excel (.xlsx), Word (.docx), PDF, JPEG, CSV ve yazdırma. Dosyalar tarayıcıda üretilir, sunucuya gitmez.
import { zipSync, strToU8 } from 'fflate';
import { hucreMetni, dosyaAdi, type Hucre, type Rapor, type RaporSutun, type RaporTablo } from './rapor';
import { grafikPng } from './grafikResim';

export type Bicim = 'xlsx' | 'docx' | 'pdf' | 'jpeg' | 'csv' | 'yazdir';
const xml = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const hazirlanma = () => new Date().toLocaleString('tr-TR', { dateStyle: 'long', timeStyle: 'short' });
const sayiMi = (v: Hucre, s?: RaporSutun) => typeof v === 'number' && s?.tur !== 'metin' && s?.tur !== 'tarih';

export function indir(blob: Blob, ad: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = ad; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
const basliklar = (r: Rapor) => [r.baslik, r.altBaslik, r.aralik ? `Dönem: ${r.aralik}` : '', ...(r.filtre?.length ? [`Süzgeç: ${r.filtre.join(' · ')}`] : [])].filter(Boolean) as string[];

// ── Excel
function sutunHarf(i: number) { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
function sayfaXml(satirlar: { h: Hucre; stil: number }[][], genislik: number[], dondur?: number, suzgec?: string) {
  const sat = satirlar.map((r, ri) => `<row r="${ri + 1}">${r.map((c, ci) => {
    const ref = `${sutunHarf(ci)}${ri + 1}`;
    if (c.h == null || c.h === '') return c.stil ? `<c r="${ref}" s="${c.stil}"/>` : '';
    return typeof c.h === 'number' && isFinite(c.h) ? `<c r="${ref}" s="${c.stil}"><v>${c.h}</v></c>` : `<c r="${ref}" s="${c.stil}" t="inlineStr"><is><t xml:space="preserve">${xml(c.h)}</t></is></c>`;
  }).join('')}</row>`).join('');
  const pane = dondur ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${dondur}" topLeftCell="A${dondur + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${pane}<cols>${genislik.map((g, i) => `<col min="${i + 1}" max="${i + 1}" width="${g}" customWidth="1"/>`).join('')}</cols><sheetData>${sat}</sheetData>${suzgec ? `<autoFilter ref="${suzgec}"/>` : ''}<pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
}
// Stiller: 0 düz, 1 başlık satırı, 2 sayı, 3 rapor başlığı, 4 para, 5 toplam satırı metin, 6 toplam sayı, 7 ikincil metin, 8 yüzde
const STIL = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.##"/><numFmt numFmtId="165" formatCode="#,##0.00 &quot;₺&quot;"/></numFmts>
<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="15"/><name val="Calibri"/></font><font><sz val="10"/><color rgb="FF5B636E"/><name val="Calibri"/></font></fonts>
<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8EEF7"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF3F4F6"/></patternFill></fill></fills>
<borders count="2"><border/><border><bottom style="thin"><color rgb="FFB8C0CC"/></bottom></border></borders>
<cellStyleXfs count="1"><xf/></cellStyleXfs>
<cellXfs count="9"><xf/><xf fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1"><alignment wrapText="1" vertical="center"/></xf><xf numFmtId="164" applyNumberFormat="1"/><xf fontId="2" applyFont="1"/><xf numFmtId="165" applyNumberFormat="1"/><xf fontId="1" fillId="3" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="1" fillId="3" applyNumberFormat="1" applyFont="1" applyFill="1"/><xf fontId="3" applyFont="1"/><xf numFmtId="164" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
function tabloSatirlari(t: RaporTablo) {
  const st = (v: Hucre, s: RaporSutun, toplam = false) => (sayiMi(v, s) ? (toplam ? 6 : s.tur === 'para' ? 4 : 2) : toplam ? 5 : 0);
  return [
    t.sutunlar.map(s => ({ h: s.ad as Hucre, stil: 1 })),
    ...t.satirlar.map(r => t.sutunlar.map((s, i) => ({ h: r[i], stil: st(r[i], s) }))),
    ...(t.toplam ? [t.sutunlar.map((s, i) => ({ h: t.toplam![i], stil: st(t.toplam![i], s, true) }))] : [])
  ];
}
const genislikler = (t: RaporTablo) => t.sutunlar.map((s, i) => Math.min(60, Math.max(8, s.ad.length + 2, ...t.satirlar.slice(0, 400).map(r => hucreMetni(r[i], s).length + 2))));
export function excelBlob(r: Rapor): Blob {
  const sayfalar: { ad: string; xml: string }[] = [];
  const adlar = new Set<string>();
  const sayfaAdi = (s: string) => { let a = s.replace(/[\\/?*[\]:]/g, ' ').slice(0, 28).trim() || 'Sayfa'; let k = a, i = 2; while (adlar.has(k.toLocaleLowerCase('tr'))) k = `${a.slice(0, 25)} ${i++}`; adlar.add(k.toLocaleLowerCase('tr')); return k; };
  // Özet sayfası: başlık, dönem, süzgeç, göstergeler ve grafik verileri
  const oz: { h: Hucre; stil: number }[][] = [[{ h: r.baslik, stil: 3 }], ...basliklar(r).slice(1).map(s => [{ h: s, stil: 7 }]), [{ h: `Hazırlanma: ${hazirlanma()}`, stil: 7 }], []];
  if (r.ozet?.length) { oz.push([{ h: 'Gösterge', stil: 1 }, { h: 'Değer', stil: 1 }]); for (const o of r.ozet) oz.push([{ h: o.ad, stil: 0 }, { h: typeof o.deger === 'number' ? o.deger : `${o.deger}${o.birim ? ' ' + o.birim : ''}`, stil: typeof o.deger === 'number' ? 2 : 0 }, ...(o.birim && typeof o.deger === 'number' ? [{ h: o.birim, stil: 7 }] : [])]); oz.push([]); }
  for (const g of r.grafikler || []) {
    oz.push([{ h: g.baslik, stil: 5 }]);
    oz.push([{ h: '', stil: 1 }, ...g.seriler.map(s => ({ h: s.ad as Hucre, stil: 1 }))]);
    g.etiketler.forEach((e, i) => oz.push([{ h: e, stil: 0 }, ...g.seriler.map(s => ({ h: s.degerler[i] ?? 0, stil: 2 }))]));
    oz.push([]);
  }
  if (r.dipnot) oz.push([{ h: r.dipnot, stil: 7 }]);
  sayfalar.push({ ad: sayfaAdi('Özet'), xml: sayfaXml(oz, [42, 16, 16, 16, 16, 16]) });
  r.tablolar.forEach((t, i) => {
    const s = tabloSatirlari(t);
    const son = `${sutunHarf(t.sutunlar.length - 1)}${t.satirlar.length + 1}`;
    sayfalar.push({ ad: sayfaAdi(t.baslik || `Tablo ${i + 1}`), xml: sayfaXml(s, genislikler(t), 1, t.satirlar.length ? `A1:${son}` : undefined) });
  });
  const dosyalar: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>${sayfalar.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`),
    '_rels/.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`),
    'docProps/core.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xml(r.baslik)}</dc:title><dc:creator>Kırşehir Envanter</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString()}</dcterms:created></cp:coreProperties>`),
    'xl/workbook.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sayfalar.map((s, i) => `<sheet name="${xml(s.ad)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${(() => { const dn = sayfalar.slice(1).map((s, i) => r.tablolar[i].satirlar.length ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i + 1}" hidden="1">'${xml(s.ad)}'!$A$1:$${sutunHarf(r.tablolar[i].sutunlar.length - 1)}$${r.tablolar[i].satirlar.length + 1}</definedName>` : '').join(''); return dn ? `<definedNames>${dn}</definedNames>` : ''; })()}</workbook>`),
    'xl/_rels/workbook.xml.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sayfalar.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sayfalar.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    'xl/styles.xml': strToU8(STIL)
  };
  sayfalar.forEach((s, i) => { dosyalar[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(s.xml); });
  return new Blob([zipSync(dosyalar, { level: 6 }) as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

// ── Word
const EMU = 9525; // 1 piksel
function pngBayt(dataUrl: string) { const b = atob(dataUrl.split(',')[1]); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
export function wordBlob(r: Rapor): Blob {
  const genis = r.tablolar.some(t => t.sutunlar.length > 6);
  const sayfaEn = genis ? 16838 : 11906, sayfaBoy = genis ? 11906 : 16838, kenar = 1000; const icEn = sayfaEn - 2 * kenar; // twip
  const p = (metin: string, o: { b?: boolean; boy?: number; renk?: string; once?: number; sonra?: number; hiza?: string } = {}) =>
    `<w:p><w:pPr><w:spacing w:before="${o.once ?? 0}" w:after="${o.sonra ?? 80}"/>${o.hiza ? `<w:jc w:val="${o.hiza}"/>` : ''}</w:pPr><w:r><w:rPr>${o.b ? '<w:b/>' : ''}<w:sz w:val="${(o.boy || 10) * 2}"/>${o.renk ? `<w:color w:val="${o.renk}"/>` : ''}</w:rPr><w:t xml:space="preserve">${xml(metin)}</w:t></w:r></w:p>`;
  const hucre = (m: string, o: { en: number; b?: boolean; dolgu?: string; sag?: boolean }) => `<w:tc><w:tcPr><w:tcW w:w="${o.en}" w:type="dxa"/>${o.dolgu ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.dolgu}"/>` : ''}</w:tcPr><w:p><w:pPr><w:spacing w:before="20" w:after="20"/>${o.sag ? '<w:jc w:val="right"/>' : ''}</w:pPr><w:r><w:rPr>${o.b ? '<w:b/>' : ''}<w:sz w:val="17"/></w:rPr><w:t xml:space="preserve">${xml(m)}</w:t></w:r></w:p></w:tc>`;
  const tablo = (sutunlar: RaporSutun[], satirlar: Hucre[][], toplam?: Hucre[]) => {
    const agirlik = sutunlar.map((s, i) => Math.min(40, Math.max(6, s.ad.length, ...satirlar.slice(0, 200).map(r => hucreMetni(r[i], s).length))));
    const top = agirlik.reduce((a, b) => a + b, 0); const en = agirlik.map(a => Math.floor((a / top) * icEn));
    const sinir = '<w:tblBorders><w:top w:val="single" w:sz="4" w:color="B8C0CC"/><w:bottom w:val="single" w:sz="4" w:color="B8C0CC"/><w:insideH w:val="single" w:sz="2" w:color="E3E6EA"/></w:tblBorders>';
    return `<w:tbl><w:tblPr><w:tblW w:w="${icEn}" w:type="dxa"/>${sinir}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="60" w:type="dxa"/><w:right w:w="60" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${en.map(e => `<w:gridCol w:w="${e}"/>`).join('')}</w:tblGrid>
<w:tr><w:trPr><w:tblHeader/></w:trPr>${sutunlar.map((s, i) => hucre(s.ad, { en: en[i], b: true, dolgu: 'E8EEF7', sag: s.tur && s.tur !== 'metin' && s.tur !== 'tarih' })).join('')}</w:tr>
${satirlar.map(r => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${sutunlar.map((s, i) => hucre(hucreMetni(r[i], s), { en: en[i], sag: sayiMi(r[i], s) })).join('')}</w:tr>`).join('')}
${toplam ? `<w:tr>${sutunlar.map((s, i) => hucre(hucreMetni(toplam[i], s), { en: en[i], b: true, dolgu: 'F3F4F6', sag: sayiMi(toplam[i], s) })).join('')}</w:tr>` : ''}</w:tbl>${p('', { sonra: 120 })}`;
  };
  const resimler: Uint8Array[] = []; let govde = '';
  govde += p(r.baslik, { b: true, boy: 17, sonra: 60 });
  for (const s of basliklar(r).slice(1)) govde += p(s, { boy: 10, renk: '5B636E', sonra: 20 });
  govde += p(`Hazırlanma: ${hazirlanma()}`, { boy: 9, renk: '5B636E', sonra: 200 });
  if (r.ozet?.length) govde += tablo([{ ad: 'Gösterge' }, { ad: 'Değer', tur: 'sayi' }], r.ozet.map(o => [o.ad, typeof o.deger === 'number' ? `${o.deger.toLocaleString('tr-TR')}${o.birim ? ' ' + o.birim : ''}` : `${o.deger}${o.birim ? ' ' + o.birim : ''}`]));
  const genP = Math.round((icEn / 1440) * 96); // twip → px
  for (const g of r.grafikler || []) {
    resimler.push(pngBayt(grafikPng(g, 960, 400)));
    const id = resimler.length, w = Math.min(genP, 640), h = Math.round(w * 400 / 960);
    govde += `<w:p><w:pPr><w:spacing w:after="160"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${w * EMU}" cy="${h * EMU}"/><wp:docPr id="${id}" name="Grafik ${id}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="grafik${id}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdG${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${w * EMU}" cy="${h * EMU}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
  }
  for (const t of r.tablolar) { if (t.baslik) govde += p(t.baslik, { b: true, boy: 12, once: 120, sonra: 80 }); govde += t.satirlar.length ? tablo(t.sutunlar, t.satirlar, t.toplam) : p('Kayıt yok.', { renk: '5B636E' }); }
  if (r.dipnot) govde += p(r.dipnot, { boy: 9, renk: '5B636E', once: 120 });
  const belge = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${govde}<w:sectPr><w:footerReference w:type="default" r:id="rIdF"/><w:pgSz w:w="${sayfaEn}" w:h="${sayfaBoy}"${genis ? ' w:orient="landscape"' : ''}/><w:pgMar w:top="900" w:right="${kenar}" w:bottom="900" w:left="${kenar}" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const altBilgi = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="right"/></w:pPr><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="5B636E"/></w:rPr><w:t xml:space="preserve">${xml(r.baslik)} · Sayfa </w:t></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="5B636E"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`;
  const stiller = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri" w:eastAsia="Calibri"/><w:sz w:val="20"/><w:lang w:val="tr-TR"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>`;
  const dosyalar: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>`),
    '_rels/.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`),
    'word/_rels/document.xml.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdS" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdF" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>${resimler.map((_, i) => `<Relationship Id="rIdG${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/grafik${i + 1}.png"/>`).join('')}</Relationships>`),
    'word/document.xml': strToU8(belge), 'word/styles.xml': strToU8(stiller), 'word/footer1.xml': strToU8(altBilgi)
  };
  resimler.forEach((b, i) => { dosyalar[`word/media/grafik${i + 1}.png`] = b; });
  return new Blob([zipSync(dosyalar, { level: 6 }) as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}

// ── PDF (pdfmake ve Türkçe harfli yazı tipi yalnız gerektiğinde indirilir)
export async function pdfBlob(r: Rapor): Promise<Blob> {
  const [{ default: pdfMake }, yazi] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')]);
  const pm = pdfMake as unknown as { addVirtualFileSystem?: (v: Record<string, string>) => void; vfs?: Record<string, string>; createPdf: (d: unknown) => { getBlob: (f: (b: Blob) => void) => void } };
  const y = yazi as unknown as { default?: Record<string, unknown> } & Record<string, unknown>;
  const ham = (y.default && typeof y.default === 'object' ? y.default : y) as Record<string, unknown>;
  const vfs = (ham['Roboto-Regular.ttf'] ? ham : (ham.pdfMake as { vfs?: Record<string, string> })?.vfs || ham.vfs || {}) as Record<string, string>;
  if (pm.addVirtualFileSystem) pm.addVirtualFileSystem(vfs); else pm.vfs = vfs;
  const genis = r.tablolar.some(t => t.sutunlar.length > 6);
  const icerik: unknown[] = [{ text: r.baslik, fontSize: 16, bold: true, margin: [0, 0, 0, 4] }];
  for (const s of basliklar(r).slice(1)) icerik.push({ text: s, fontSize: 9, color: '#5b636e' });
  icerik.push({ text: `Hazırlanma: ${hazirlanma()}`, fontSize: 8, color: '#5b636e', margin: [0, 0, 0, 10] });
  const tablo = (sutunlar: RaporSutun[], satirlar: Hucre[][], toplam?: Hucre[]) => ({
    table: { headerRows: 1, dontBreakRows: true, widths: sutunlar.map((s, i) => (i === 0 || s.tur === 'metin' || !s.tur ? '*' : 'auto')),
      body: [sutunlar.map(s => ({ text: s.ad, bold: true, fillColor: '#e8eef7', alignment: s.tur && s.tur !== 'metin' && s.tur !== 'tarih' ? 'right' : 'left' })),
        ...satirlar.map(r => sutunlar.map((s, i) => ({ text: hucreMetni(r[i], s), alignment: sayiMi(r[i], s) ? 'right' : 'left' }))),
        ...(toplam ? [sutunlar.map((s, i) => ({ text: hucreMetni(toplam[i], s), bold: true, fillColor: '#f3f4f6', alignment: sayiMi(toplam[i], s) ? 'right' : 'left' }))] : [])] },
    layout: { hLineWidth: (i: number) => (i === 0 || i === 1 ? 0.8 : 0.3), vLineWidth: () => 0, hLineColor: () => '#c9ced6', paddingTop: () => 3, paddingBottom: () => 3 },
    fontSize: sutunlar.length > 8 ? 7 : 8.5, margin: [0, 0, 0, 12]
  });
  if (r.ozet?.length) icerik.push({ columns: r.ozet.map(o => ({ stack: [{ text: o.ad, fontSize: 8, color: '#5b636e' }, { text: `${typeof o.deger === 'number' ? o.deger.toLocaleString('tr-TR') : o.deger}${o.birim ? ' ' + o.birim : ''}`, fontSize: 14, bold: true }] })), columnGap: 10, margin: [0, 0, 0, 12] });
  for (const g of r.grafikler || []) icerik.push({ image: grafikPng(g, 960, 400), width: genis ? 620 : 500, margin: [0, 0, 0, 10] });
  for (const t of r.tablolar) { if (t.baslik) icerik.push({ text: t.baslik, bold: true, fontSize: 11, margin: [0, 6, 0, 4] }); icerik.push(t.satirlar.length ? tablo(t.sutunlar, t.satirlar, t.toplam) : { text: 'Kayıt yok.', color: '#5b636e', fontSize: 9 }); }
  if (r.dipnot) icerik.push({ text: r.dipnot, fontSize: 8, color: '#5b636e' });
  const tanim = { pageSize: 'A4', pageOrientation: genis ? 'landscape' : 'portrait', pageMargins: [32, 32, 32, 36], content: icerik, defaultStyle: { font: 'Roboto', fontSize: 9 },
    info: { title: r.baslik, creator: 'Kırşehir Envanter' },
    footer: (s: number, t: number) => ({ text: `${r.baslik} · Sayfa ${s} / ${t}`, alignment: 'right', fontSize: 7, color: '#5b636e', margin: [32, 8, 32, 0] }) };
  return new Promise((ok, red) => {
    const sure = setTimeout(() => red(new Error('PDF hazırlanırken zaman aşımı')), 60000);
    try { pm.createPdf(tanim).getBlob(b => { clearTimeout(sure); ok(b); }); } catch (e) { clearTimeout(sure); red(e); }
  });
}

// ── HTML: yazdırma ve resim için aynı görünüm
export function raporHtml(r: Rapor, enCok = Infinity): string {
  const t = (tb: RaporTablo) => {
    const kes = tb.satirlar.length > enCok;
    return `${tb.baslik ? `<h2>${xml(tb.baslik)}</h2>` : ''}${tb.satirlar.length ? `<table><thead><tr>${tb.sutunlar.map(s => `<th class="${s.tur && s.tur !== 'metin' && s.tur !== 'tarih' ? 'sag' : ''}">${xml(s.ad)}</th>`).join('')}</tr></thead><tbody>${tb.satirlar.slice(0, enCok).map(r => `<tr>${tb.sutunlar.map((s, i) => `<td class="${sayiMi(r[i], s) ? 'sag' : ''}">${xml(hucreMetni(r[i], s))}</td>`).join('')}</tr>`).join('')}${tb.toplam ? `<tr class="top">${tb.sutunlar.map((s, i) => `<td class="${sayiMi(tb.toplam![i], s) ? 'sag' : ''}">${xml(hucreMetni(tb.toplam![i], s))}</td>`).join('')}</tr>` : ''}</tbody></table>${kes ? `<p class="kucuk">Resimde ilk ${enCok} satır var; tamamı için Excel ya da PDF alın (${tb.satirlar.length} satır).</p>` : ''}` : '<p class="kucuk">Kayıt yok.</p>'}`;
  };
  return `<div class="rapor-cikti"><style>
.rapor-cikti{font:13px/1.45 "Inter Variable","Segoe UI",Roboto,Arial,sans-serif;color:#1f2328;background:#fff;padding:28px;max-width:1040px}
.rapor-cikti h1{font-size:21px;margin:0 0 4px}.rapor-cikti h2{font-size:15px;margin:20px 0 8px}
.rapor-cikti .ust{color:#5b636e;font-size:12px;margin:0}.rapor-cikti .kucuk{color:#5b636e;font-size:11px}
.rapor-cikti .oz{display:flex;flex-wrap:wrap;gap:10px;margin:16px 0}.rapor-cikti .oz div{border:1px solid #e3e6ea;border-radius:8px;padding:8px 12px;min-width:120px}
.rapor-cikti .oz span{display:block;color:#5b636e;font-size:11px}.rapor-cikti .oz b{font-size:19px}
.rapor-cikti img{width:100%;max-width:820px;display:block;margin:10px 0}
.rapor-cikti table{width:100%;border-collapse:collapse;font-size:12px}.rapor-cikti th,.rapor-cikti td{padding:5px 7px;border-bottom:1px solid #e3e6ea;text-align:left;vertical-align:top}
.rapor-cikti th{background:#e8eef7;font-weight:600}.rapor-cikti .sag{text-align:right;font-variant-numeric:tabular-nums}.rapor-cikti tr.top td{font-weight:700;background:#f3f4f6}
@media print{.rapor-cikti{padding:0;max-width:none}.yazdir-gizle{display:none}thead{display:table-header-group}tr{break-inside:avoid}}
</style><h1>${xml(r.baslik)}</h1>${basliklar(r).slice(1).map(s => `<p class="ust">${xml(s)}</p>`).join('')}<p class="ust">Hazırlanma: ${hazirlanma()}</p>
${r.ozet?.length ? `<div class="oz">${r.ozet.map(o => `<div><span>${xml(o.ad)}</span><b>${xml(typeof o.deger === 'number' ? o.deger.toLocaleString('tr-TR') : o.deger)}</b>${o.birim ? ` <span style="display:inline">${xml(o.birim)}</span>` : ''}</div>`).join('')}</div>` : ''}
${(r.grafikler || []).map(g => `<img alt="${xml(g.baslik)}" src="${grafikPng(g, 960, 400)}">`).join('')}
${r.tablolar.map(t).join('')}${r.dipnot ? `<p class="kucuk">${xml(r.dipnot)}</p>` : ''}</div>`;
}
export function yazdir(r: Rapor) {
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${xml(r.baslik)}</title></head><body style="margin:0"><div class="yazdir-gizle" style="padding:12px 28px;background:#f3f4f6;font:14px sans-serif"><button onclick="print()" style="font:inherit;padding:8px 16px">Yazdır / PDF olarak kaydet</button></div>${raporHtml(r)}<script>setTimeout(function(){print()},600)<\/script></body></html>`);
  w.document.close(); return true;
}
export async function jpegBlob(r: Rapor): Promise<Blob> {
  const { toJpeg } = await import('html-to-image');
  const kap = document.createElement('div');
  kap.style.cssText = 'position:fixed;left:-20000px;top:0;width:1040px;background:#fff;z-index:-1';
  kap.innerHTML = raporHtml(r, 150);
  document.body.appendChild(kap);
  try {
    await Promise.all([...kap.querySelectorAll('img')].map(i => (i.complete ? null : new Promise(ok => { i.onload = ok; i.onerror = ok; }))));
    const url = await toJpeg(kap.firstElementChild as HTMLElement, { quality: 0.92, pixelRatio: 2, backgroundColor: '#ffffff', skipFonts: true });
    return await (await fetch(url)).blob();
  } finally { kap.remove(); }
}
export function csvBlob(r: Rapor): Blob {
  const kac = (v: string) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const parca = r.tablolar.map(t => [t.baslik ? kac(t.baslik) : '', t.sutunlar.map(s => kac(s.ad)).join(';'), ...t.satirlar.map(x => t.sutunlar.map((s, i) => kac(typeof x[i] === 'number' ? String(x[i]).replace('.', ',') : hucreMetni(x[i], s))).join(';'))].filter(Boolean).join('\n'));
  return new Blob(['\uFEFF' + parca.join('\n\n')], { type: 'text/csv;charset=utf-8' });
}

export const UZANTI: Record<Exclude<Bicim, 'yazdir'>, string> = { xlsx: 'xlsx', docx: 'docx', pdf: 'pdf', jpeg: 'jpg', csv: 'csv' };
export async function raporBlob(r: Rapor, b: Exclude<Bicim, 'yazdir'>): Promise<Blob> {
  return b === 'xlsx' ? excelBlob(r) : b === 'docx' ? wordBlob(r) : b === 'pdf' ? pdfBlob(r) : b === 'jpeg' ? jpegBlob(r) : csvBlob(r);
}
export const raporDosyaAdi = (r: Rapor, b: Exclude<Bicim, 'yazdir'>) => `${dosyaAdi(r.dosya || r.baslik)}-${new Date().toISOString().slice(0, 10)}.${UZANTI[b]}`;
export async function disaAktar(r: Rapor, b: Bicim) {
  if (b === 'yazdir') return yazdir(r);
  indir(await raporBlob(r, b), raporDosyaAdi(r, b)); return true;
}
/** Telefonda paylaşma menüsü (WhatsApp, e-posta…) ile gönderir; desteklenmiyorsa false döner. */
export async function paylas(r: Rapor, b: Exclude<Bicim, 'yazdir'>) {
  const blob = await raporBlob(r, b);
  const dosya = new File([blob], raporDosyaAdi(r, b), { type: blob.type });
  const n = navigator as Navigator & { canShare?: (d: unknown) => boolean };
  if (!n.share || !n.canShare?.({ files: [dosya] })) { indir(blob, dosya.name); return false; }
  try { await n.share({ files: [dosya], title: r.baslik }); } catch { /* kullanıcı vazgeçti */ }
  return true;
}
