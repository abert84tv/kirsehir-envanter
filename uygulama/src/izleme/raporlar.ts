// İzleme raporları: seçilen tarih aralığına göre; programın ortak dışa aktarma düzenine (Excel, Word, PDF, JPEG, CSV) uyar.
// Hem Su izleme › Raporlar sekmesinde hem de Raporlar sayfasının "Su izleme" grubunda aynı işlevler kullanılır.
import { aralikMetni, type Aralik, type Rapor } from '@/lib/rapor';
import { gunlukDenge, KOY_DURUM, saatMetni, aralikta, sayacFarki, entegre, type IstasyonOzet } from './hesap';
import { YONETMELIK_SINIR, type KaliteSinir } from './kalite';
import type { Istasyon, IzlemeVeri, Nokta } from './tipler';

const ALT = 'Kırşehir İl Özel İdaresi · İçme suyu tesisleri uzaktan izleme';
const gunAd = (t: number) => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
const ornekNot = (v: IzlemeVeri) => (v.ornek ? 'ÖRNEK VERİ: bu rapor deneme kipindeki benzetimden üretildi, gerçek ölçüm değildir.' : undefined);
const not = (...l: (string | undefined | false)[]) => l.filter(Boolean).join(' ') || undefined;
const yuv = (x: number, k = 1) => Math.round(x * 10 ** k) / 10 ** k;
/** Aralığın başı ve sonu (son gün dahil) */
export const aralikMs = (a: Aralik): [number, number] => [new Date(a.bas + 'T00:00:00').getTime(), new Date(a.son + 'T00:00:00').getTime() + 86_400_000 - 1];
export const aralikGunleri = (a: Aralik) => { const [b, s] = aralikMs(a); const l: number[] = []; for (let t = b; t <= s; t += 86_400_000) { const d = new Date(t); d.setHours(0, 0, 0, 0); if (!l.includes(d.getTime())) l.push(d.getTime()); } return l; };
/** 0/1 dizisinde 1 olarak geçen süre (saat) ve 0→1 geçiş sayısı; ölçüm boşlukları en çok `bosluk` dk sayılır */
export function acikSure(s: Nokta[] | undefined, bas: number, bit: number, boslukDk = 30): { saat: number; kez: number } {
  const p = aralikta(s, bas, bit); let ms = 0, kez = 0;
  for (let k = 0; k < p.length; k++) { const sonraki = k + 1 < p.length ? p[k + 1][0] : Math.min(bit, p[k][0] + boslukDk * 60_000);
    if (p[k][1] >= 0.5) { ms += Math.min(sonraki - p[k][0], boslukDk * 60_000); if (k === 0 || p[k - 1][1] < 0.5) kez++; } }
  return { saat: ms / 3_600_000, kez };
}
/** Veri gelmeyen süre: beklenen aralığın 3 katından uzun boşlukların toplamı (saat) ve sayısı */
export function veriBoslugu(s: Nokta[] | undefined, bas: number, bit: number, beklenenDk: number): { saat: number; kez: number } {
  const p = aralikta(s, bas, bit), esik = 3 * beklenenDk * 60_000; let ms = 0, kez = 0, onceki = bas;
  for (const [t] of [...p, [bit, 0] as Nokta]) { if (t - onceki > esik) { ms += t - onceki; kez++; } onceki = t; }
  return { saat: ms / 3_600_000, kez };
}
const ortanca = (l: number[]) => { if (!l.length) return null; const x = [...l].sort((a, b) => a - b); return x[Math.floor(x.length / 2)]; };
const veriYok = (baslik: string, a: Aralik, v: IzlemeVeri): Rapor => ({ baslik, altBaslik: ALT, aralik: aralikMetni(a), dosya: baslik, dipnot: ornekNot(v), tablolar: [{ sutunlar: [{ ad: 'Bilgi' }], satirlar: [['Bu dönemde veri yok.']] }] });

export function koyDurumRaporu(v: IzlemeVeri, oz: Map<number, IstasyonOzet>): Rapor {
  const sat = v.istasyonlar.map(i => { const o = oz.get(i.id); return o ? [i.ilce, i.koy, KOY_DURUM[o.durum].ad, o.doluluk == null ? null : Math.round(o.doluluk), saatMetni(o.kalanSaat), Math.round(o.bugunCikisM3), o.neden.join(' ')] : [i.ilce, i.koy, 'Veri yok', null, '—', null, '']; });
  return { baslik: 'Köy su durumu', altBaslik: ALT, aralik: `${new Date().toLocaleString('tr-TR')} itibarıyla`, dosya: 'koy-su-durumu', dipnot: ornekNot(v),
    ozet: (['bos', 'kritik', 'azaliyor', 'veri_yok'] as const).map(d => ({ ad: KOY_DURUM[d].ad, deger: [...oz.values()].filter(o => o.durum === d).length })),
    tablolar: [{ baslik: 'Köyler', sutunlar: [{ ad: 'İlçe' }, { ad: 'Köy' }, { ad: 'Durum' }, { ad: 'Doluluk %', tur: 'sayi' }, { ad: 'Kalan süre' }, { ad: 'Bugün köye giden m³', tur: 'sayi' }, { ad: 'Muhtemel neden' }], satirlar: sat }] };
}
export function dengeRaporu(v: IzlemeVeri, i: Istasyon, a: Aralik): Rapor {
  const s = v.seriler[i.id] || {};
  const gunler = aralikGunleri(a).map(g => gunlukDenge(s, g, i.beklenenDk));
  return { baslik: `${i.koy}: kuyu–depo su dengesi`, altBaslik: ALT, aralik: aralikMetni(a), dosya: `su-dengesi-${i.koy}`, dipnot: ornekNot(v),
    ozet: [{ ad: 'Kuyudan basılan', deger: Math.round(gunler.reduce((x, g) => x + g.kuyuM3, 0)), birim: 'm³' }, { ad: 'Depoya giren', deger: Math.round(gunler.reduce((x, g) => x + g.girisM3, 0)), birim: 'm³' }, { ad: 'Köye giden', deger: Math.round(gunler.reduce((x, g) => x + g.cikisM3, 0)), birim: 'm³' }],
    grafikler: [{ baslik: 'Günlük su dengesi (m³)', tur: 'cubuk', etiketler: gunler.map(g => gunAd(g.gun)), seriler: [{ ad: 'Kuyudan basılan', degerler: gunler.map(g => Math.round(g.kuyuM3)) }, { ad: 'Depoya giren', degerler: gunler.map(g => Math.round(g.girisM3)) }, { ad: 'Köye giden', degerler: gunler.map(g => Math.round(g.cikisM3)) }], birim: 'm³' },
      { baslik: 'Gece en düşük çıkış debisi (m³/h)', tur: 'cizgi', etiketler: gunler.map(g => gunAd(g.gun)), seriler: [{ ad: 'Gece minimumu', degerler: gunler.map(g => +(g.geceMin ?? 0).toFixed(2)) }], birim: 'm³/h' }],
    tablolar: [{ baslik: 'Günlük denge', sutunlar: [{ ad: 'Gün' }, { ad: 'Kuyudan basılan m³', tur: 'sayi' }, { ad: 'Depoya giren m³', tur: 'sayi' }, { ad: 'Fark m³', tur: 'sayi', kesir: 1 }, { ad: 'Fark %', tur: 'sayi', kesir: 1 }, { ad: 'Köye giden m³', tur: 'sayi' }, { ad: 'Gece min. m³/h', tur: 'sayi', kesir: 2 }, { ad: 'Veri tamlığı %', tur: 'sayi' }],
      satirlar: gunler.map(g => [gunAd(g.gun), Math.round(g.kuyuM3), Math.round(g.girisM3), +g.farkM3.toFixed(1), g.farkYuzde == null ? null : +g.farkYuzde.toFixed(1), Math.round(g.cikisM3), g.geceMin == null ? null : +g.geceMin.toFixed(2), Math.round(g.tamlik * 100)]) }] };
}
export function kaliteRaporu(v: IzlemeVeri, a: Aralik, sinir: KaliteSinir = YONETMELIK_SINIR): Rapor {
  const [bas, bit] = aralikMs(a);
  const ist = (l: number[]) => (l.length ? [+Math.min(...l).toFixed(2), +(l.reduce((x, y) => x + y, 0) / l.length).toFixed(2), +Math.max(...l).toFixed(2)] : [null, null, null]);
  const sat = v.istasyonlar.map(i => { const s = v.seriler[i.id] || {};
    const k = aralikta(s.klor, bas, bit).map(n => n[1]), p = aralikta(s.ph, bas, bit).map(n => n[1]), il = aralikta(s.iletkenlik, bas, bit).map(n => n[1]);
    const dis = (l: number[], f: (x: number) => boolean) => (l.length ? Math.round((100 * l.filter(f).length) / l.length) : null);
    return [i.ilce, i.koy, ...ist(k), dis(k, x => x < sinir.klorAlt || x > sinir.klorUst), ...ist(p).slice(0, 1), ...ist(p).slice(2), dis(p, x => x < sinir.phAlt || x > sinir.phUst), il.length ? Math.round(Math.max(...il)) : null, dis(il, x => x > sinir.iletkenlikUst)]; });
  return { baslik: 'Su kalitesi uyumu (depo çıkışı)', altBaslik: ALT, aralik: aralikMetni(a), dosya: 'su-kalitesi-uyumu',
    dipnot: not(ornekNot(v), `Sınırlar: serbest klor ${sinir.klorAlt}–${sinir.klorUst} mg/L, pH ${sinir.phAlt}–${sinir.phUst}, iletkenlik ${sinir.iletkenlikUst} µS/cm. Yönetmelik ölçütü uç noktadadır (İnsani Tüketim Amaçlı Sular Hakkında Yönetmelik); bu tablo depo çıkışını gösterir.`),
    tablolar: [{ baslik: 'Köyler', sutunlar: [{ ad: 'İlçe' }, { ad: 'Köy' }, { ad: 'Klor en düşük', tur: 'sayi', kesir: 2 }, { ad: 'Klor ortalama', tur: 'sayi', kesir: 2 }, { ad: 'Klor en yüksek', tur: 'sayi', kesir: 2 }, { ad: 'Klor sınır dışı %', tur: 'sayi' }, { ad: 'pH en düşük', tur: 'sayi', kesir: 2 }, { ad: 'pH en yüksek', tur: 'sayi', kesir: 2 }, { ad: 'pH sınır dışı %', tur: 'sayi' }, { ad: 'İletkenlik en yüksek µS/cm', tur: 'sayi' }, { ad: 'İletkenlik sınır üstü %', tur: 'sayi' }], satirlar: sat }] };
}
/** Pompa ve enerji: çalışma saati, kalkış sayısı, enerji, basılan su ve m³ başına enerji */
export function enerjiRaporu(v: IzlemeVeri, a: Aralik): Rapor {
  const [bas, bit] = aralikMs(a);
  const sat = v.istasyonlar.map(i => { const s = v.seriler[i.id] || {};
    const p = acikSure(s.pompa_calisiyor, bas, bit, Math.max(30, 3 * i.beklenenDk));
    const kwh = sayacFarki(aralikta(s.enerji_kwh, bas, bit));
    const hk = aralikta(s.hacim_kuyu, bas, bit); const m3 = hk.length > 1 ? sayacFarki(hk) : entegre(aralikta(s.debi_kuyu, bas, bit), Math.max(30, 4 * i.beklenenDk));
    const kalkisSaat = p.saat > 0 ? p.kez / (aralikGunleri(a).length) : 0;
    return { i, saat: p.saat, kez: p.kez, kwh, m3, ozgul: m3 > 0 ? kwh / m3 : null, gunlukKalkis: kalkisSaat }; });
  const top = (f: (x: typeof sat[number]) => number) => sat.reduce((x, y) => x + f(y), 0);
  return { baslik: 'Pompa çalışması ve enerji', altBaslik: ALT, aralik: aralikMetni(a), dosya: 'pompa-enerji',
    dipnot: not(ornekNot(v), 'Enerji, kuyu panosundaki enerji analizörü sayacının dönem içindeki artışıdır. m³ başına enerjinin aynı kuyuda zamanla artması pompa aşınması ya da kuyu seviyesinin düşmesine işaret edebilir.'),
    ozet: [{ ad: 'Toplam çalışma', deger: Math.round(top(x => x.saat)), birim: 'saat' }, { ad: 'Toplam enerji', deger: Math.round(top(x => x.kwh)), birim: 'kWh' }, { ad: 'Basılan su', deger: Math.round(top(x => x.m3)), birim: 'm³' }, { ad: 'Ortalama', deger: top(x => x.m3) > 0 ? yuv(top(x => x.kwh) / top(x => x.m3), 2) : '—', birim: 'kWh/m³' }],
    grafikler: [{ baslik: 'm³ başına enerji (kWh/m³)', tur: 'yatay', etiketler: sat.map(x => x.i.koy), seriler: [{ ad: 'kWh/m³', degerler: sat.map(x => yuv(x.ozgul ?? 0, 2)) }], birim: 'kWh/m³' }],
    tablolar: [{ baslik: 'Kuyular', sutunlar: [{ ad: 'İlçe' }, { ad: 'Köy' }, { ad: 'Kuyu' }, { ad: 'Çalışma saati', tur: 'sayi', kesir: 1 }, { ad: 'Kalkış sayısı', tur: 'sayi' }, { ad: 'Günde kalkış', tur: 'sayi', kesir: 1 }, { ad: 'Enerji kWh', tur: 'sayi' }, { ad: 'Basılan m³', tur: 'sayi' }, { ad: 'kWh/m³', tur: 'sayi', kesir: 2 }],
      satirlar: sat.map(x => [x.i.ilce, x.i.koy, x.i.kuyuKod, yuv(x.saat), x.kez, yuv(x.gunlukKalkis), Math.round(x.kwh), Math.round(x.m3), x.ozgul == null ? null : yuv(x.ozgul, 2)]),
      toplam: ['Toplam', '', '', yuv(top(x => x.saat)), top(x => x.kez), null, Math.round(top(x => x.kwh)), Math.round(top(x => x.m3)), top(x => x.m3) > 0 ? yuv(top(x => x.kwh) / top(x => x.m3), 2) : null] }] };
}
/** Kuyu verimi: pompa çalışırken ortalama debi, statik ve dinamik su seviyesi, düşüm ve özgül verim; dönemin ilk ve son yarısı karşılaştırılır */
export function kuyuVerimRaporu(v: IzlemeVeri, a: Aralik): Rapor {
  const [bas, bit] = aralikMs(a), orta = (bas + bit) / 2;
  const olc = (s: Record<string, Nokta[]>, b: number, e: number) => {
    const pom = aralikta(s.pompa_calisiyor, b, e), sev = aralikta(s.seviye_kuyu, b, e), q = aralikta(s.debi_kuyu, b, e);
    const calisiyor = (t: number) => { let d = 0; for (const n of pom) { if (n[0] > t) break; d = n[1]; } return d >= 0.5; };
    const st = ortanca(sev.filter(n => !calisiyor(n[0])).map(n => n[1])), dn = ortanca(sev.filter(n => calisiyor(n[0])).map(n => n[1]));
    const qo = q.filter(n => n[1] > 0.5).map(n => n[1]); const qOrt = qo.length ? qo.reduce((x, y) => x + y, 0) / qo.length : null;
    const dusum = st != null && dn != null ? dn - st : null;
    return { st, dn, qOrt, dusum, ozgul: qOrt != null && dusum != null && dusum > 0.1 ? qOrt / dusum : null };
  };
  const sat = v.istasyonlar.map(i => { const s = v.seriler[i.id] || {}; const t = olc(s, bas, bit), b1 = olc(s, bas, orta), b2 = olc(s, orta, bit);
    const degisim = b1.ozgul && b2.ozgul ? ((b2.ozgul - b1.ozgul) / b1.ozgul) * 100 : null;
    return [i.ilce, i.koy, i.kuyuKod, t.qOrt == null ? null : yuv(t.qOrt), t.st == null ? null : yuv(t.st), t.dn == null ? null : yuv(t.dn), t.dusum == null ? null : yuv(t.dusum), t.ozgul == null ? null : yuv(t.ozgul, 2), degisim == null ? null : yuv(degisim)]; });
  return { baslik: 'Kuyu verimi', altBaslik: ALT, aralik: aralikMetni(a), dosya: 'kuyu-verimi',
    dipnot: not(ornekNot(v), 'Su seviyesi kuyu ağzından derinliktir. Özgül verim = ortalama debi / düşüm (m³/h/m). Dönemin ikinci yarısında özgül verim belirgin düşüyorsa kuyu veya pompa kontrol edilmelidir.'),
    tablolar: [{ baslik: 'Kuyular', sutunlar: [{ ad: 'İlçe' }, { ad: 'Köy' }, { ad: 'Kuyu' }, { ad: 'Ortalama debi m³/h', tur: 'sayi', kesir: 1 }, { ad: 'Statik seviye m', tur: 'sayi', kesir: 1 }, { ad: 'Dinamik seviye m', tur: 'sayi', kesir: 1 }, { ad: 'Düşüm m', tur: 'sayi', kesir: 1 }, { ad: 'Özgül verim m³/h/m', tur: 'sayi', kesir: 2 }, { ad: 'Değişim % (ilk yarı → son yarı)', tur: 'sayi', kesir: 1 }], satirlar: sat }] };
}
/** Kesintiler: şebeke elektriği yok, tesisten veri gelmiyor, depo boş, sürücü arızada */
export function kesintiRaporu(v: IzlemeVeri, a: Aralik): Rapor {
  const [bas, bit] = aralikMs(a);
  const sat = v.istasyonlar.map(i => { const s = v.seriler[i.id] || {};
    const sebekeYok = acikSure(aralikta(s.sebeke_var, bas, bit).map(n => [n[0], n[1] >= 0.5 ? 0 : 1] as Nokta), bas, bit, Math.max(30, 3 * i.beklenenDk));
    const veri = veriBoslugu(s.seviye_depo, bas, bit, i.beklenenDk);
    const bos = acikSure(aralikta(s.seviye_depo, bas, bit).map(n => [n[0], n[1] <= i.geometri.oluSeviye + 0.05 ? 1 : 0] as Nokta), bas, bit, Math.max(30, 3 * i.beklenenDk));
    const ariza = acikSure(s.pompa_ariza, bas, bit, Math.max(30, 3 * i.beklenenDk));
    return [i.ilce, i.koy, sebekeYok.kez, yuv(sebekeYok.saat), veri.kez, yuv(veri.saat), bos.kez, yuv(bos.saat), ariza.kez, yuv(ariza.saat)]; });
  const top = (k: number) => sat.reduce((x, r) => x + (Number(r[k]) || 0), 0);
  return { baslik: 'Kesintiler', altBaslik: ALT, aralik: aralikMetni(a), dosya: 'kesintiler', dipnot: not(ornekNot(v), 'Veri kesintisi, beklenen gönderim aralığının 3 katından uzun boşluklardır. Depo boş: su yüksekliği ölü seviyede.'),
    ozet: [{ ad: 'Elektrik kesintisi', deger: yuv(top(3)), birim: 'saat' }, { ad: 'Veri gelmeyen', deger: yuv(top(5)), birim: 'saat' }, { ad: 'Depo boş', deger: yuv(top(7)), birim: 'saat' }, { ad: 'Sürücü arızası', deger: yuv(top(9)), birim: 'saat' }],
    tablolar: [{ baslik: 'Köyler', sutunlar: [{ ad: 'İlçe' }, { ad: 'Köy' }, { ad: 'Elektrik kesintisi (kez)', tur: 'sayi' }, { ad: 'Elektrik kesintisi saat', tur: 'sayi', kesir: 1 }, { ad: 'Veri kesintisi (kez)', tur: 'sayi' }, { ad: 'Veri kesintisi saat', tur: 'sayi', kesir: 1 }, { ad: 'Depo boş (kez)', tur: 'sayi' }, { ad: 'Depo boş saat', tur: 'sayi', kesir: 1 }, { ad: 'Sürücü arızası (kez)', tur: 'sayi' }, { ad: 'Sürücü arızası saat', tur: 'sayi', kesir: 1 }], satirlar: sat }] };
}
export type IzlemeRaporId = 'durum' | 'denge' | 'kalite' | 'enerji' | 'verim' | 'kesinti';
export const IZLEME_RAPORLARI: { id: IzlemeRaporId; ad: string; aciklama: string; tarihli: boolean; koyGerek?: boolean }[] = [
  { id: 'durum', ad: 'Köy su durumu', aciklama: 'Şu anki depo doluluğu, kalan süre ve muhtemel neden.', tarihli: false },
  { id: 'denge', ad: 'Kuyu–depo su dengesi', aciklama: 'Seçilen köyde kuyudan basılan, depoya giren ve köye giden su; gece minimumu.', tarihli: true, koyGerek: true },
  { id: 'kalite', ad: 'Su kalitesi uyumu', aciklama: 'Klor, pH ve iletkenliğin sınırlara uyumu.', tarihli: true },
  { id: 'enerji', ad: 'Pompa çalışması ve enerji', aciklama: 'Çalışma saati, kalkış sayısı, enerji ve m³ başına enerji.', tarihli: true },
  { id: 'verim', ad: 'Kuyu verimi', aciklama: 'Ortalama debi, statik ve dinamik seviye, düşüm, özgül verim ve değişimi.', tarihli: true },
  { id: 'kesinti', ad: 'Kesintiler', aciklama: 'Elektrik, veri, depo boş ve sürücü arızası süreleri.', tarihli: true }
];
export function izlemeRaporu(id: IzlemeRaporId, v: IzlemeVeri, a: Aralik, o: { oz: Map<number, IstasyonOzet>; istasyon?: Istasyon | null; sinir?: KaliteSinir }): Rapor {
  if (id === 'durum') return koyDurumRaporu(v, o.oz);
  if (id === 'denge') return o.istasyon ? dengeRaporu(v, o.istasyon, a) : veriYok('Kuyu–depo su dengesi', a, v);
  if (id === 'kalite') return kaliteRaporu(v, a, o.sinir);
  if (id === 'enerji') return enerjiRaporu(v, a);
  if (id === 'verim') return kuyuVerimRaporu(v, a);
  return kesintiRaporu(v, a);
}
