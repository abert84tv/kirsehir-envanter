// 3. bölümün bütün hesapları: saf işlevler, ekran ve sunucudan bağımsız, birim testli (izleme/hesap.test.ts).
// Hiçbir katalog değeri burada uydurulmaz: doğruluklar ölçüm noktası kaydından, eşikler istasyon ayarından gelir.
import type { DepoGeometri, Istasyon, Nokta } from './tipler';

// ── Depo hacmi
export function hacim(g: DepoGeometri, h: number): number {
  const s = Math.max(0, Math.min(h, g.yukseklik));
  const goz = Math.max(1, g.goz || 1);
  if (g.tip === 'dikdortgen') return (g.en || 0) * (g.boy || 0) * s * goz;
  if (g.tip === 'silindir') return Math.PI * ((g.cap || 0) / 2) ** 2 * s * goz;
  const t = g.tablo || [];
  if (!t.length) return 0;
  if (s <= t[0][0]) return t[0][0] > 0 ? (t[0][1] * s) / t[0][0] : t[0][1];
  for (let i = 1; i < t.length; i++) if (s <= t[i][0]) { const [h0, v0] = t[i - 1], [h1, v1] = t[i]; return v0 + ((v1 - v0) * (s - h0)) / (h1 - h0); }
  return t[t.length - 1][1];
}
export const toplamHacim = (g: DepoGeometri) => hacim(g, g.yukseklik);
/** Köye verilebilecek hacim: ölü hacim düşülür */
export const kullanilabilir = (g: DepoGeometri, h: number) => Math.max(0, hacim(g, h) - hacim(g, g.oluSeviye));
export const kullanilabilirToplam = (g: DepoGeometri) => kullanilabilir(g, g.yukseklik);
export const dolulukYuzde = (g: DepoGeometri, h: number) => { const t = kullanilabilirToplam(g); return t > 0 ? (100 * kullanilabilir(g, h)) / t : 0; };

// ── Seri yardımcıları
export const son = (s?: Nokta[]) => (s && s.length ? s[s.length - 1] : null);
export function aralikta(s: Nokta[] | undefined, bas: number, bit: number) { return (s || []).filter(([t]) => t >= bas && t <= bit); }
/** m³/h debi serisinin hacme çevrilmesi (yamuk kuralı); iki nokta arası boşluk enCokBoslukDk'dan büyükse o aralık sayılmaz */
export function entegre(s: Nokta[], enCokBoslukDk = 30): number {
  let v = 0;
  for (let i = 1; i < s.length; i++) { const dt = (s[i][0] - s[i - 1][0]) / 3_600_000; if (dt <= 0 || dt * 60 > enCokBoslukDk) continue; v += ((s[i][1] + s[i - 1][1]) / 2) * dt; }
  return v;
}
/** Toplayıcı (artan sayaç) farkı; sayaç sıfırlanırsa (cihaz değişimi) parçalar ayrı toplanır */
export function sayacFarki(s: Nokta[]): number { let v = 0; for (let i = 1; i < s.length; i++) { const d = s[i][1] - s[i - 1][1]; if (d > 0) v += d; } return v; }

// ── Kalan süre ve köy durumu
/** Son penceredeki net çekiş (m³/h): hacim azalıyorsa pozitif. Seviyeden hesaplanır, debimetre gerekmez. */
// Pencere 6 saat: sabah/akşam tepesini tek başına büyütmemek için (3 saatte tepe saatleri kalan süreyi olduğundan kısa gösterir)
export function netCekis(g: DepoGeometri, seviye: Nokta[] | undefined, simdi: number, pencereSaat = 6): number | null {
  const p = aralikta(seviye, simdi - pencereSaat * 3_600_000, simdi);
  if (p.length < 2) return null;
  const dt = (p[p.length - 1][0] - p[0][0]) / 3_600_000; if (dt < 0.5) return null;
  return (hacim(g, p[0][1]) - hacim(g, p[p.length - 1][1])) / dt;
}
/** Kalan saat: kullanılabilir hacim ÷ net çekiş. Depo doluyor ya da sabitse null. */
export function kalanSaat(kullanilabilirM3: number, netCekisM3h: number | null): number | null {
  if (netCekisM3h == null || netCekisM3h <= 0.01) return null;
  return kullanilabilirM3 / netCekisM3h;
}
export type KoyDurum = 'normal' | 'azaliyor' | 'kritik' | 'bos' | 'veri_yok';
export const KOY_DURUM: Record<KoyDurum, { ad: string; ton: 'ok' | 'uyari' | 'tehlike' | 'notr'; sira: number }> = {
  bos: { ad: 'Depo boş', ton: 'tehlike', sira: 0 }, kritik: { ad: 'Bitmek üzere', ton: 'tehlike', sira: 1 },
  veri_yok: { ad: 'Veri gelmiyor', ton: 'notr', sira: 2 }, azaliyor: { ad: 'Azalıyor', ton: 'uyari', sira: 3 }, normal: { ad: 'Normal', ton: 'ok', sira: 4 }
};
export function koyDurumu(o: { doluluk: number | null; kalanSaat: number | null; netCekis: number | null; sonVeriDk: number | null; beklenenDk: number; azalanYuzde: number; kritikSaat: number; pompaCalisiyor?: boolean }): KoyDurum {
  if (o.sonVeriDk == null || o.sonVeriDk > 3 * o.beklenenDk || o.doluluk == null) return 'veri_yok';
  if (o.doluluk <= 1) return 'bos';
  // Pompa çalışıyor ve depo yarı doluysa, hat dolarken görülen geçici düşüş "bitiyor" sayılmaz
  if (o.kalanSaat != null && o.kalanSaat <= o.kritikSaat && (!o.pompaCalisiyor || o.doluluk < o.azalanYuzde)) return 'kritik';
  if (o.doluluk < o.azalanYuzde && (o.netCekis ?? 0) > 0) return 'azaliyor';
  return 'normal';
}

// ── Terfi hattı kaçağı
export const hatHacmiM3 = (uzunlukM: number, icCapMm: number) => Math.PI * (icCapMm / 2000) ** 2 * uzunlukM;
/** Pompa kalktıktan sonra hattın dolma süresi (dk): bu sürede kuyu–depo farkı doğaldır */
export const dolumDk = (hatM3: number, debiM3h: number) => (debiM3h > 0 ? (hatM3 / debiM3h) * 60 : 0);
/** İki debimetrenin katalog doğruluğundan birleşik ölçüm hatası (m³/h) */
export const olcumHatasi = (q: number, a1: number, a2: number) => Math.abs(q) * Math.sqrt(a1 * a1 + a2 * a2);
export interface KacakSonuc { durum: 'yok' | 'suphe' | 'kacak' | 'hesaplanamaz'; neden?: string; farkM3h: number | null; esikM3h: number | null; sureDk: number; farkYuzde: number | null }
/**
 * Kuyu çıkışı ile depo girişini karşılaştırır. Pompa duruyorsa ve dolum süresi içinde karar verilmez.
 * Fark, k × birleşik ölçüm hatasını ve en küçük farkı ayarlanan süre boyunca aşarsa "kaçak".
 */
export function kacakDegerlendir(o: { qKuyu?: Nokta[]; qDepo?: Nokta[]; pompa?: Nokta[]; a1: number | null; a2: number | null; k: number; enKucuk: number; beklemeDk: number; dolumDk: number; simdi: number; pencereDk?: number }): KacakSonuc {
  if (o.a1 == null || o.a2 == null) return { durum: 'hesaplanamaz', neden: 'Debimetrelerden birinin katalog doğruluğu girilmemiş.', farkM3h: null, esikM3h: null, sureDk: 0, farkYuzde: null };
  if (!o.qKuyu?.length || !o.qDepo?.length) return { durum: 'hesaplanamaz', neden: 'Kuyu çıkış veya depo giriş debisi gelmiyor.', farkM3h: null, esikM3h: null, sureDk: 0, farkYuzde: null };
  const bas = o.simdi - (o.pencereDk ?? 72 * 60) * 60_000;
  const qk = aralikta(o.qKuyu, bas, o.simdi);
  const depoAt = (t: number) => { let b: Nokta | null = null; for (const n of o.qDepo!) { if (n[0] > t) break; b = n; } return b && t - b[0] <= 20 * 60_000 ? b[1] : null; };
  const pompaAt = (t: number) => { let b: Nokta | null = null; for (const n of o.pompa || []) { if (n[0] > t) break; b = n; } return b ? b[1] >= 0.5 : true; };
  // pompanın son kalkış anı (dolum süresi bundan sayılır)
  const kalkis = (t: number) => { let k: number | null = null, onceki = false; for (const n of o.pompa || []) { if (n[0] > t) break; const c = n[1] >= 0.5; if (c && !onceki) k = n[0]; onceki = c; } return k; };
  // Her pompa çalışması ayrı değerlendirilir; sonuç, verisi olan EN SON çalışmadan çıkar (pompa şimdi duruyor olsa da)
  type Kosu = { sure: number; enUzun: number; fark: number | null; esik: number | null; q: number; gecerli: number; sonT: number | null };
  const bos = (): Kosu => ({ sure: 0, enUzun: 0, fark: null, esik: null, q: 0, gecerli: 0, sonT: null });
  let k = bos(), sonKosu: Kosu | null = null;
  for (const [t, q] of qk) {
    if (!pompaAt(t) || q <= 0) { if (k.gecerli) sonKosu = k; k = bos(); continue; }
    const kk = kalkis(t); if (kk != null && (t - kk) / 60_000 < o.dolumDk) continue;
    const d = depoAt(t); if (d == null) continue;
    k.gecerli++;
    const fark = q - d, esik = Math.max(o.k * olcumHatasi(q, o.a1, o.a2), o.enKucuk);
    k.fark = fark; k.esik = esik; k.q = q;
    if (fark > esik) { k.sure += k.sonT == null ? 0 : (t - k.sonT) / 60_000; k.sonT = t; k.enUzun = Math.max(k.enUzun, k.sure); } else { k.sure = 0; k.sonT = null; }
  }
  const r = k.gecerli ? k : sonKosu;
  if (!r) return { durum: 'hesaplanamaz', neden: 'İncelenen sürede pompa kararlı çalışmadı.', farkM3h: null, esikM3h: null, sureDk: 0, farkYuzde: null };
  const enSonFark = r.fark, enSonEsik = r.esik, enSonQ = r.q;
  const farkYuzde = enSonFark != null && enSonQ > 0 ? (100 * enSonFark) / enSonQ : null;
  if (r.enUzun >= o.beklemeDk) return { durum: 'kacak', farkM3h: enSonFark, esikM3h: enSonEsik, sureDk: Math.round(r.enUzun), farkYuzde };
  if (enSonFark != null && enSonEsik != null && enSonFark > enSonEsik) return { durum: 'suphe', farkM3h: enSonFark, esikM3h: enSonEsik, sureDk: Math.round(r.sure), farkYuzde };
  return { durum: 'yok', farkM3h: enSonFark, esikM3h: enSonEsik, sureDk: 0, farkYuzde };
}
/** Hat patlaması: çıkış basıncı ani düşerken kuyu debisi artıyor */
export function patlamaSuphesi(basinc: Nokta[] | undefined, debi: Nokta[] | undefined, dusus = 0.3, artis = 0.2): boolean {
  const b = (basinc || []).slice(-2), q = (debi || []).slice(-2);
  if (b.length < 2 || q.length < 2 || b[0][1] <= 0 || q[0][1] <= 0) return false;
  return (b[0][1] - b[1][1]) / b[0][1] >= dusus && (q[1][1] - q[0][1]) / q[0][1] >= artis;
}

// ── Günlük denge ve gece minimumu
const GUN = 86_400_000;
export const gunBasi = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export interface GunDenge { gun: number; kuyuM3: number; girisM3: number; cikisM3: number; farkM3: number; farkYuzde: number | null; geceMin: number | null; tamlik: number }
/** Bir günün su dengesi. Toplayıcı (hacim) varsa o, yoksa debinin entegrali kullanılır. */
export function gunlukDenge(s: Record<string, Nokta[]>, gun: number, beklenenDk: number): GunDenge {
  const b = gun, e = gun + GUN;
  // Değişince gönderilen (raporlu) veride iki kayıt arası uzayabilir; boşluk sınırı beklenen aralığın 4 katı
  const bosluk = Math.max(30, 4 * beklenenDk);
  const m3 = (h: string, q: string) => { const H = aralikta(s[h], b, e); return H.length >= 2 ? sayacFarki(H) : entegre(aralikta(s[q], b, e), bosluk); };
  const kuyuM3 = m3('hacim_kuyu', 'debi_kuyu'), girisM3 = m3('hacim_depo_giris', 'debi_depo_giris'), cikisM3 = m3('hacim_depo_cikis', 'debi_depo_cikis');
  const n = aralikta(s.seviye_depo, b, e).length;
  return { gun, kuyuM3, girisM3, cikisM3, farkM3: kuyuM3 - girisM3, farkYuzde: kuyuM3 > 0 ? (100 * (kuyuM3 - girisM3)) / kuyuM3 : null, geceMin: geceMinimum(s.debi_depo_cikis, gun), tamlik: Math.min(1, n / (1440 / beklenenDk)) };
}
/** Gece 02.00–04.00 arasındaki en düşük depo çıkış debisi (m³/h) */
export function geceMinimum(s: Nokta[] | undefined, gun: number): number | null {
  const p = aralikta(s, gun + 2 * 3_600_000, gun + 4 * 3_600_000); return p.length ? Math.min(...p.map(n => n[1])) : null;
}
/** Gece minimumu son 3 günde, önceki 7 günün ortalamasının (1 + oran) katını aşıyorsa şebeke kaçağı şüphesi */
export function geceMinArtisi(gunler: (number | null)[], oran = 0.3): boolean {
  const v = gunler.filter((x): x is number => x != null); if (v.length < 6) return false;
  const son3 = v.slice(-3), onceki = v.slice(0, -3).slice(-7); const ort = onceki.reduce((a, x) => a + x, 0) / onceki.length;
  return ort > 0 && son3.every(x => x > ort * (1 + oran));
}

// ── Sensör sağlığı (NAMUR NE 43: 4–20 mA'da 3,6 mA altı ve 21 mA üstü arıza)
export function ne43(mA: number): 'normal' | 'alt_ariza' | 'ust_ariza' { return mA < 3.6 ? 'alt_ariza' : mA > 21 ? 'ust_ariza' : 'normal'; }
/** Mühendislik birimiyle gelen değer, ölçüm aralığının dışındaysa sensör şüpheli (%2 pay) */
export function aralikDisi(v: number, alt: number | null, ust: number | null): boolean {
  if (alt == null || ust == null) return false; const pay = (ust - alt) * 0.02; return v < alt - pay || v > ust + pay;
}

// ── RF + şamandıra tutarlılığı (mevcut düzen korunur, telemetri denetler)
export type RfDurum = 'uyumlu' | 'dolu_ama_rf_yok' | 'rf_dolu_ama_depo_dolu_degil' | 'bilinmiyor';
export function rfTutarlilik(rfDolu: number | null, doluluk: number | null, pompa: number | null): RfDurum {
  if (rfDolu == null || doluluk == null) return 'bilinmiyor';
  if (doluluk >= 98 && rfDolu < 0.5 && (pompa ?? 0) >= 0.5) return 'dolu_ama_rf_yok';
  if (rfDolu >= 0.5 && doluluk < 70) return 'rf_dolu_ama_depo_dolu_degil';
  return 'uyumlu';
}

// ── Muhtemel neden (köy durumu satırında gösterilir)
export function muhtemelNeden(o: { durum: KoyDurum; pompa: number | null; pompaAriza: number | null; sebeke: number | null; kacak: KacakSonuc; qDepoGiris: number | null; cikis: number | null; cikisOrt: number | null; kuyuDerinlik: number | null; kuyuDerinlikOrt: number | null }): string[] {
  if (o.durum === 'normal') return [];
  if (o.durum === 'veri_yok') return ['Tesisten veri gelmiyor: enerji, 4G hattı veya cihaz kontrol edilmeli.'];
  const n: string[] = [];
  if (o.sebeke != null && o.sebeke < 0.5) n.push('Tesiste şebeke elektriği yok.');
  if (o.pompaAriza != null && o.pompaAriza >= 0.5) n.push('Pompa sürücüsü arızada.');
  else if (o.pompa != null && o.pompa < 0.5) n.push('Kuyu pompası çalışmıyor.');
  if (o.pompa != null && o.pompa >= 0.5 && (o.qDepoGiris ?? 0) < 0.1) n.push('Pompa çalışıyor ama depoya su gelmiyor: terfi hattı veya giriş vanası.');
  if (o.kacak.durum === 'kacak' || o.kacak.durum === 'suphe') n.push('Terfi hattında kaçak olabilir.');
  if (o.cikis != null && o.cikisOrt != null && o.cikisOrt > 0 && o.cikis > o.cikisOrt * 1.5) n.push('Köye giden su olağandan fazla: şebekede patlak veya sulama.');
  if (o.kuyuDerinlik != null && o.kuyuDerinlikOrt != null && o.kuyuDerinlik > o.kuyuDerinlikOrt * 1.15) n.push('Kuyu su seviyesi olağandan derin: kuyu verimi yetmiyor olabilir.');
  return n.length ? n : ['Tüketim, kuyunun verdiğinden fazla.'];
}

// ── İstasyonun anlık özeti (ekranların ortak girdisi)
export interface IstasyonOzet {
  id: number; doluluk: number | null; kullanilabilirM3: number | null; netCekis: number | null; kalanSaat: number | null; durum: KoyDurum;
  sonVeri: number | null; sonVeriDk: number | null; pompa: number | null; kacak: KacakSonuc; rf: RfDurum; neden: string[]; bugunCikisM3: number;
  klor: number | null; sebeke: number | null;
}
export function istasyonOzeti(i: Istasyon, s: Record<string, Nokta[]>, dogruluk: { kuyu: number | null; depo: number | null }, simdi: number): IstasyonOzet {
  const sv = son(s.seviye_depo); const sonVeri = Math.max(...Object.values(s).map(x => son(x)?.[0] ?? 0)) || null;
  const sonVeriDk = sonVeri ? (simdi - sonVeri) / 60_000 : null;
  const doluluk = sv ? dolulukYuzde(i.geometri, sv[1]) : null;
  const kul = sv ? kullanilabilir(i.geometri, sv[1]) : null;
  // Uzun pencere tepe saatleri yumuşatır; ama depo ŞU AN doluyorsa (son 1 saat) kalan süre hesaplanmaz
  const nc1 = netCekis(i.geometri, s.seviye_depo, simdi, 1);
  const nc = nc1 != null && nc1 <= 0 ? nc1 : netCekis(i.geometri, s.seviye_depo, simdi);
  const ks = kul != null ? kalanSaat(kul, nc) : null;
  const durum = koyDurumu({ doluluk, kalanSaat: ks, netCekis: nc, sonVeriDk, beklenenDk: i.beklenenDk, azalanYuzde: i.azalanYuzde, kritikSaat: i.kritikSaat, pompaCalisiyor: (son(s.pompa_calisiyor)?.[1] ?? 0) >= 0.5 });
  // Pompanın olağan debisi: son 3 günde çalışırkenki ortalama (pompa şu an dursa da dolum süresi bununla hesaplanır)
  const calisan = aralikta(s.debi_kuyu, simdi - 3 * GUN, simdi).filter(n => n[1] > 0).map(n => n[1]);
  const qOrt = calisan.length ? calisan.reduce((a, b) => a + b, 0) / calisan.length : 0;
  const hatM3 = i.hatUzunlukM && i.hatIcCapMm ? hatHacmiM3(i.hatUzunlukM, i.hatIcCapMm) : 0;
  const kacak = kacakDegerlendir({ qKuyu: s.debi_kuyu, qDepo: s.debi_depo_giris, pompa: s.pompa_calisiyor, a1: dogruluk.kuyu, a2: dogruluk.depo, k: i.kacakK, enKucuk: i.enKucukFarkM3h, beklemeDk: i.beklemeDk, dolumDk: dolumDk(hatM3, qOrt || 1), simdi });
  const pompa = son(s.pompa_calisiyor)?.[1] ?? null;
  // Pompa ne zamandır çalışıyor: hat dolmadan "depoya su gelmiyor" denmez
  let kalkis: number | null = null; for (const n of s.pompa_calisiyor || []) { if (n[1] >= 0.5) { if (kalkis == null) kalkis = n[0]; } else kalkis = null; }
  const pompaDk = pompa != null && pompa >= 0.5 && kalkis != null ? (simdi - kalkis) / 60_000 : 0;
  const hatDolum = dolumDk(hatM3, qOrt || 1);
  // Köye giden suyun karşılaştırması: önceki günlerin AYNI SAATİ (sabah tepesi olağan sayılsın)
  const cikis24 = Array.from({ length: 7 }, (_, k) => aralikta(s.debi_depo_cikis, simdi - (k + 1) * GUN - 30 * 60_000, simdi - (k + 1) * GUN + 30 * 60_000)).flat().map(n => n[1]);
  const kd24 = aralikta(s.seviye_kuyu, simdi - 7 * GUN, simdi).map(n => n[1]);
  const ort = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const neden = muhtemelNeden({ durum, pompa: pompa != null && pompa >= 0.5 && pompaDk < Math.max(30, hatDolum * 1.5) ? null : pompa, pompaAriza: son(s.pompa_ariza)?.[1] ?? null, sebeke: son(s.sebeke_var)?.[1] ?? null, kacak, qDepoGiris: son(s.debi_depo_giris)?.[1] ?? null, cikis: son(s.debi_depo_cikis)?.[1] ?? null, cikisOrt: ort(cikis24), kuyuDerinlik: son(s.seviye_kuyu)?.[1] ?? null, kuyuDerinlikOrt: ort(kd24) });
  return { id: i.id, doluluk, kullanilabilirM3: kul, netCekis: nc, kalanSaat: ks, durum, sonVeri, sonVeriDk, pompa, kacak, rf: rfTutarlilik(son(s.rf_dolu)?.[1] ?? null, doluluk, pompa), neden,
    bugunCikisM3: entegre(aralikta(s.debi_depo_cikis, gunBasi(simdi), simdi)), klor: son(s.klor)?.[1] ?? null, sebeke: son(s.sebeke_var)?.[1] ?? null };
}
export const saatMetni = (h: number | null) => (h == null ? '—' : h >= 48 ? `${Math.round(h / 24)} gün` : h >= 1 ? `${Math.floor(h)} sa ${Math.round((h % 1) * 60)} dk` : `${Math.round(h * 60)} dk`);
