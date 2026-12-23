// Saha iş akışı kuralları: ekibin o günkü durumu, kapanış (malzeme, sökülen hurda), tekrar eden arıza, tutanak.
// Saf işlevler; arayüz ve örnek veri kipi aynı kuralı kullanır.
import type { Ariza, Ekip, KurumVeri, Personel } from '@/lib/tipler';
import { KAPALI_DURUM, PERSONEL_DURUM } from '@/lib/sabitler';
import { gorevde } from './ekip';
import { gunFarki } from '@/lib/bicim';

export const BEKLEME_NEDEN = ['Dış kurum bekleniyor (elektrik dağıtım, karayolları…)', 'Malzeme bekleniyor', 'Hava ya da yol koşulu', 'Abone / muhtar bekleniyor', 'Diğer'];
/** Fotoğraf aşaması açıklama metnine yazılır (eski programla aynı: "Arıza kaydı · Öncesi") */
export const ASAMA_AD = { once: 'Öncesi', sonra: 'Sonrası' } as const;
export type Asama = keyof typeof ASAMA_AD;
export const fotoAsama = (aciklama: string): Asama | null => (/Sonrası/.test(aciklama) ? 'sonra' : /Öncesi/.test(aciklama) ? 'once' : null);

// ── Ekibin bugünkü durumu
export interface EkipDurum { ekip: string; uyeler: { ad: string; durum: string; sef: boolean; gorevde: boolean }[]; gorevdeSay: number; yok: { ad: string; durum: string }[]; acikIs: number; uygun: boolean; uyari: string | null }
export function ekipDurumu(ekip: Ekip | undefined, personel: Personel[], arizalar: Ariza[]): EkipDurum | null {
  if (!ekip) return null;
  const idler = [...new Set([...(ekip.uyeIdler || []), ...(ekip.sefId ? [ekip.sefId] : [])])];
  const uyeler = idler.map(id => personel.find(p => p.id === id)).filter((p): p is Personel => !!p)
    .map(p => ({ ad: p.ad, durum: PERSONEL_DURUM[p.durum || 'aktif'] || p.durum || 'Görevde', sef: p.id === ekip.sefId, gorevde: gorevde(p) }));
  const gorevdeSay = uyeler.filter(u => u.gorevde).length;
  const yok = uyeler.filter(u => !u.gorevde).map(u => ({ ad: u.ad, durum: u.durum }));
  const acikIs = arizalar.filter(f => f.ekip === ekip.ad && !KAPALI_DURUM.includes(f.durum)).length;
  const sefYok = uyeler.some(u => u.sef && !u.gorevde);
  let uyari: string | null = null;
  if (uyeler.length && !gorevdeSay) uyari = `${ekip.ad} ekibinde bugün işte olan kimse yok (${yok.map(y => `${y.ad} ${y.durum.toLocaleLowerCase('tr')}`).join(', ')}). İş atanırsa kimse görmeyebilir; başka ekip seçin.`;
  else if (sefYok) uyari = `${ekip.ad} ekibinin şefi bugün ${yok.find(y => uyeler.find(u => u.sef)?.ad === y.ad)?.durum.toLocaleLowerCase('tr')}. İş ekipte ${gorevdeSay} kişiye düşer.`;
  else if (yok.length) uyari = `${ekip.ad} ekibinde ${yok.map(y => `${y.ad} ${y.durum.toLocaleLowerCase('tr')}`).join(', ')}; ${gorevdeSay} kişi işte.`;
  return { ekip: ekip.ad, uyeler, gorevdeSay, yok, acikIs, uygun: !uyeler.length || gorevdeSay > 0, uyari };
}

// ── Kapanış: ekip zimmetinden seçilen malzeme ve sahadan sökülen hurda
export interface HurdaSatir { ad: string; adet: number; birim: string }
const HURDA_ON = 'Sökülen hurda: ';
/** Sökülen hurda arıza açıklamasında tek satırda tutulur (sunucuda yeni alan açmadan; eski kayıtlarla uyumlu) */
export const hurdaYaz = (l: HurdaSatir[]) => (l.length ? HURDA_ON + l.map(h => `${h.ad.replace(/[;×]/g, ' ').trim()} × ${h.adet} ${h.birim}`).join('; ') : '');
export function hurdaOku(aciklama: string | null | undefined): HurdaSatir[] {
  const satir = (aciklama || '').split('\n').filter(s => s.startsWith(HURDA_ON));
  return satir.flatMap(s => s.slice(HURDA_ON.length).split(';').map(p => {
    const m = /^(.*)×\s*([\d.,]+)\s*(.*)$/.exec(p.trim()); if (!m) return null;
    return { ad: m[1].trim(), adet: Number(m[2].replace(',', '.')) || 0, birim: m[3].trim() || 'adet' };
  }).filter((x): x is HurdaSatir => !!x && !!x.ad));
}
type Kova = Record<string, Record<string, number>>;
export const zimmetListesi = (k: KurumVeri | null | undefined, ekip: string) =>
  Object.entries(((k?.ambar?.zimmet || {}) as Kova)[ekip] || {}).filter(([, n]) => Number(n) > 0).map(([ad, n]) => ({ ad, elde: Number(n) })).sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));

export interface KapanisGirdi { malzeme: Record<string, number>; hurda: HurdaSatir[]; not: string }
/** İş bitti: seçilen malzeme arızanın malzeme listesine eklenir, hurda ve not açıklamaya yazılır. Kontrol metni ya da yeni kayıt döner. */
export function kapanisUygula(f: Ariza, k: KurumVeri | null | undefined, g: KapanisGirdi, birimBul: (ad: string) => string): Ariza | string {
  const zim = zimmetListesi(k, f.ekip);
  const secilen = Object.entries(g.malzeme).filter(([, n]) => n > 0);
  for (const [ad, n] of secilen) {
    const z = zim.find(x => x.ad === ad);
    if (!z) return `${ad} ${f.ekip || 'ekip'} zimmetinde yok.`;
    if (n > z.elde) return `${f.ekip} zimmetinde ${z.elde} ${birimBul(ad)} ${ad} var; ${n} düşülemez.`;
  }
  const hurda = g.hurda.map(h => ({ ...h, ad: h.ad.trim() })).filter(h => h.ad || h.adet);
  for (const h of hurda) { if (!h.ad) return 'Sökülen malzemenin adını yazın.'; if (!(h.adet > 0)) return `${h.ad} için adet yazın.`; }
  const malzeme = [...f.malzeme];
  for (const [ad, n] of secilen) {
    const i = malzeme.findIndex(m => m.ad === ad);
    if (i >= 0) malzeme[i] = { ...malzeme[i], adet: malzeme[i].adet + n }; else malzeme.push({ ad, adet: n, birim: birimBul(ad) });
  }
  const ekSatir = [hurdaYaz(hurda), g.not.trim() ? `Saha notu: ${g.not.trim()}` : ''].filter(Boolean);
  return { ...f, malzeme, aciklama: [f.aciklama, ...ekSatir].filter(Boolean).join('\n') };
}
/** Son onayda: arızanın malzemesi ekip zimmetinde hâlâ var mı? Yoksa kapanışta stoktan düşülemez. */
export function zimmetEksik(f: Ariza, k: KurumVeri | null | undefined): { ad: string; gerek: number; elde: number }[] {
  const zim = zimmetListesi(k, f.ekip);
  const zatenDusuldu = (k?.ambar?.hareket || []).some((h: { tur?: string; not?: string }) => h.tur === 'sarf' && h.not === `${f.no} kapanışı`);
  if (zatenDusuldu) return [];
  return f.malzeme.map(m => ({ ad: m.ad, gerek: m.adet, elde: zim.find(z => z.ad === m.ad)?.elde || 0 })).filter(x => x.gerek > x.elde);
}

// ── Tekrar eden arıza: aynı tesiste yakın zamanda başka arıza
export function tekrarEden(arizalar: Ariza[], tesisDbId: number | null | undefined, haric?: string | null, gun = 90): Ariza[] {
  if (tesisDbId == null) return [];
  return arizalar.filter(f => f.tesisDbId === tesisDbId && f.id !== haric && f.durum !== 'iptal' && (gunFarki(f.acildi) ?? 999) <= gun)
    .sort((a, b) => String(b.acildi).localeCompare(String(a.acildi)));
}

// ── Tutanak: ekibin bir aralıkta kullandığı malzeme ve sökülen hurda
export interface TutanakSatir { no: string; yer: string; tarih: string | null; ad: string; adet: number; birim: string }
export interface Tutanak { ekip: string; bas: string; son: string; kullanilan: TutanakSatir[]; hurda: TutanakSatir[]; zimmetHurda: TutanakSatir[]; toplamKullanilan: { ad: string; adet: number; birim: string }[] }
const gunIcinde = (d: string | null | undefined, bas: string, son: string) => !!d && d.slice(0, 10) >= bas && d.slice(0, 10) <= son;
export function tutanakHazirla(arizalar: Ariza[], k: KurumVeri | null | undefined, ekip: string, bas: string, son: string, yerAd: (f: Ariza) => string): Tutanak {
  // İş bitti diyen (onayda ya da kapanmış) işler; tarih olarak kapanış, yoksa açılış alınır
  const isler = arizalar.filter(f => f.ekip === ekip && ['kontrol', 'mudur_onayi', 'cozuldu'].includes(f.durum) && gunIcinde(f.kapandi || f.acildi, bas, son));
  const kullanilan = isler.flatMap(f => f.malzeme.map(m => ({ no: f.no, yer: yerAd(f), tarih: f.kapandi || f.acildi, ad: m.ad, adet: m.adet, birim: m.birim || 'adet' })));
  const hurda = isler.flatMap(f => hurdaOku(f.aciklama).map(h => ({ no: f.no, yer: yerAd(f), tarih: f.kapandi || f.acildi, ...h })));
  const zimmetHurda = ((k?.ambar?.hareket || []) as { tur?: string; ekip?: string; damga?: string; malzeme?: string; adet?: number; birim?: string; not?: string }[])
    .filter(h => h.tur === 'hurda' && h.ekip === ekip && gunIcinde(h.damga, bas, son))
    .map(h => ({ no: h.not || '—', yer: 'Ekip zimmeti', tarih: h.damga || null, ad: h.malzeme || '', adet: Number(h.adet) || 0, birim: h.birim || 'adet' }));
  const top = new Map<string, { ad: string; adet: number; birim: string }>();
  for (const s of kullanilan) { const x = top.get(s.ad) || { ad: s.ad, adet: 0, birim: s.birim }; x.adet += s.adet; top.set(s.ad, x); }
  return { ekip, bas, son, kullanilan, hurda, zimmetHurda, toplamKullanilan: [...top.values()].sort((a, b) => a.ad.localeCompare(b.ad, 'tr')) };
}
const kac = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const tr = (d: string | null) => (d ? new Date(d).toLocaleDateString('tr-TR') : '—');
/** Yazdırılacak tutanak (ayrı pencerede açılır; A4) */
export function tutanakHtml(t: Tutanak, kurum = 'Kırşehir İl Özel İdaresi'): string {
  const tablo = (baslik: string, l: TutanakSatir[], bos: string) => `<h2>${kac(baslik)}</h2>${l.length ? `<table><thead><tr><th>Sıra</th><th>İş no</th><th>Yer</th><th>Tarih</th><th>Malzeme</th><th class="s">Miktar</th></tr></thead><tbody>${l.map((s, i) => `<tr><td>${i + 1}</td><td>${kac(s.no)}</td><td>${kac(s.yer)}</td><td>${tr(s.tarih)}</td><td>${kac(s.ad)}</td><td class="s">${kac(s.adet)} ${kac(s.birim)}</td></tr>`).join('')}</tbody></table>` : `<p class="bos">${kac(bos)}</p>`}`;
  const aralik = t.bas === t.son ? tr(t.bas) : `${tr(t.bas)} – ${tr(t.son)}`;
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${kac(t.ekip)} malzeme ve hurda tutanağı</title><style>
body{font:12px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#111;margin:24px}h1{font-size:17px;margin:0 0 2px}h2{font-size:13px;margin:18px 0 6px}
.ust{display:flex;justify-content:space-between;border-bottom:2px solid #111;padding-bottom:8px;margin-bottom:8px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #999;padding:4px 6px;text-align:left}th{background:#eee}.s{text-align:right;white-space:nowrap}
.bos{color:#555;font-style:italic}.imza{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:40px}.imza div{border-top:1px solid #111;padding-top:6px;min-height:60px}
.dugme{margin:12px 0}@media print{.dugme{display:none}body{margin:12mm}}</style></head><body>
<div class="dugme"><button onclick="print()">Yazdır</button></div>
<div class="ust"><div><h1>Malzeme kullanım ve hurda teslim tutanağı</h1><div>${kac(kurum)}</div></div><div style="text-align:right"><b>${kac(t.ekip)}</b><br>${aralik}</div></div>
<p>Aşağıda dökümü yapılan malzemeler ekip tarafından sahada kullanılmış, sökülen malzemeler merkez ambara hurda olarak teslim edilmiştir.</p>
${tablo('1. Sahada kullanılan malzeme (ekip zimmetinden düşülür)', t.kullanilan, 'Bu aralıkta kullanılan malzeme yok.')}
${t.toplamKullanilan.length > 1 ? `<h2>Kullanılan malzeme toplamı</h2><table><tbody>${t.toplamKullanilan.map(x => `<tr><td>${kac(x.ad)}</td><td class="s">${kac(x.adet)} ${kac(x.birim)}</td></tr>`).join('')}</tbody></table>` : ''}
${tablo('2. Sahadan sökülüp merkeze getirilen hurda', t.hurda, 'Bu aralıkta sökülen hurda yok.')}
${t.zimmetHurda.length ? tablo('3. Ekip zimmetinden hurdaya ayrılan malzeme', t.zimmetHurda, '') : ''}
<div class="imza"><div>Teslim eden (ekip şefi)<br>Ad soyad, imza</div><div>Teslim alan (ambar sorumlusu)<br>Ad soyad, imza</div></div>
<p style="margin-top:24px;color:#555">Düzenlenme: ${new Date().toLocaleString('tr-TR')}</p></body></html>`;
}
