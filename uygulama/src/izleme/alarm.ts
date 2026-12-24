// İzleme uyarıları: istasyon özetinden ve son ölçümlerden hesaplanır (sunucuda aynı kurallar zamanlanmış görevle çalışır).
import { aralikta, geceMinArtisi, gunBasi, gunlukDenge, istasyonOzeti, patlamaSuphesi, son, type IstasyonOzet } from './hesap';
import type { Istasyon, IzlemeVeri, Nokta } from './tipler';
import { YONETMELIK_SINIR, type KaliteSinir } from './kalite';

export interface IzlemeAlarm { anahtar: string; /** uyarı türü (ayar.ts UYARI_TUR) */ tur: string; istasyonId: number; onem: 'kritik' | 'uyari' | 'bilgi'; baslik: string; ayrinti: string; zaman: number | null; devreyeAlma: boolean }
const saat = 3_600_000;
export function alarmlar(i: Istasyon, o: IstasyonOzet, s: Record<string, Nokta[]>, simdi: number, sinir: KaliteSinir = YONETMELIK_SINIR): IzlemeAlarm[] {
  const a: IzlemeAlarm[] = [];
  const devreyeAlma = !!i.devreyeAlmaBitis && Date.parse(i.devreyeAlmaBitis) > simdi;
  const ekle = (anahtar: string, onem: IzlemeAlarm['onem'], baslik: string, ayrinti: string, zaman: number | null = o.sonVeri) => a.push({ anahtar: `${i.id}-${anahtar}`, tur: anahtar, istasyonId: i.id, onem, baslik, ayrinti, zaman, devreyeAlma });
  if (o.durum === 'veri_yok') ekle('veri', 'uyari', 'Tesisten veri gelmiyor', `Son veri ${o.sonVeriDk != null ? Math.round(o.sonVeriDk) + ' dk' : 'hiç'} önce geldi; beklenen aralık ${i.beklenenDk} dk.`);
  if (o.durum === 'bos') ekle('bos', 'kritik', 'Depo boş', 'Köye su verilemiyor.');
  if (o.durum === 'kritik') ekle('kritik', 'kritik', 'Su bitmek üzere', `Bu tüketimle depo yaklaşık ${o.kalanSaat != null ? o.kalanSaat.toFixed(1) : '?'} saatte boşalır.`);
  if (o.durum === 'azaliyor') ekle('azaliyor', 'uyari', 'Depo azalıyor', `Doluluk %${Math.round(o.doluluk || 0)} ve düşüyor.`);
  if (o.kacak.durum === 'kacak') ekle('kacak', 'kritik', 'Terfi hattında kaçak', `Kuyu çıkışı ile depo girişi arasında ${o.kacak.farkM3h?.toFixed(1)} m³/h fark (%${o.kacak.farkYuzde?.toFixed(0)}), ${o.kacak.sureDk} dakikadır; ölçüm hatası sınırı ${o.kacak.esikM3h?.toFixed(1)} m³/h.`);
  else if (o.kacak.durum === 'suphe') ekle('kacak', 'uyari', 'Terfi hattında kaçak şüphesi', `Fark ${o.kacak.farkM3h?.toFixed(1)} m³/h, henüz ${o.kacak.sureDk} dakikadır sürüyor.`);
  if (patlamaSuphesi(s.basinc_cikis, s.debi_kuyu)) ekle('patlama', 'kritik', 'Hat patlaması şüphesi', 'Pompa çıkış basıncı ani düştü, kuyu debisi arttı.');
  if (o.rf === 'dolu_ama_rf_yok') ekle('rf', 'kritik', 'RF "depo dolu" sinyali gelmiyor', 'Depo dolu ama RF sinyali yok, pompa çalışıyor: şamandıra veya RF alıcı-verici kontrol edilmeli.');
  if (o.rf === 'rf_dolu_ama_depo_dolu_degil') ekle('rf', 'uyari', 'RF sinyali şüpheli', 'RF "dolu" diyor ama depo seviyesi düşük: şamandıra takılı kalmış olabilir, pompa gereksiz duruyor.');
  if ((son(s.tasma)?.[1] ?? 0) >= 0.5) ekle('tasma', 'kritik', 'Depo taşıyor', 'Taşma anahtarı aktif.');
  if ((son(s.pompa_ariza)?.[1] ?? 0) >= 0.5) ekle('surucu', 'kritik', 'Pompa sürücüsü arızada', 'Arıza kodu sürücü ekranından okunmalı.');
  if (o.sebeke != null && o.sebeke < 0.5) ekle('sebeke', 'uyari', 'Şebeke elektriği yok', 'Tesis akü ile izleniyor, pompa çalışamaz.');
  if (o.klor != null && o.durum !== 'veri_yok') {
    const sm = (x: number) => x.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
    if (o.klor < sinir.klorAlt) ekle('klor', 'kritik', 'Klor düşük', `Depo çıkışında serbest klor ${o.klor.toFixed(2)} mg/L; sınır ${sm(sinir.klorAlt)}–${sm(sinir.klorUst)} mg/L.`);
    else if (o.klor > sinir.klorUst) ekle('klor', 'uyari', 'Klor yüksek', `Depo çıkışında serbest klor ${o.klor.toFixed(2)} mg/L; sınır ${sm(sinir.klorAlt)}–${sm(sinir.klorUst)} mg/L.`);
  }
  if (o.durum !== 'veri_yok') {
    const ph = son(s.ph)?.[1], il = son(s.iletkenlik)?.[1], bu = son(s.bulaniklik)?.[1];
    if (ph != null && (ph < sinir.phAlt || ph > sinir.phUst)) ekle('ph', 'uyari', 'pH sınır dışında', `pH ${ph.toFixed(2)}; sınır ${sinir.phAlt}–${sinir.phUst}.`);
    if (il != null && il > sinir.iletkenlikUst) ekle('iletkenlik', 'uyari', 'İletkenlik sınırın üstünde', `${Math.round(il)} µS/cm; sınır ${sinir.iletkenlikUst} µS/cm.`);
    if (bu != null && sinir.bulaniklikUst != null && bu > sinir.bulaniklikUst) ekle('bulaniklik', 'uyari', 'Bulanıklık sınırın üstünde', `${bu.toFixed(2)} NTU; kurumun sınırı ${sinir.bulaniklikUst} NTU.`);
  }
  const kapi = aralikta(s.kapi, simdi - 24 * saat, simdi).find(n => n[1] >= 0.5);
  if (kapi) ekle('kapi', 'uyari', 'Kapı veya kapak açıldı', 'Son 24 saatte açıldı; yetkili ziyaret değilse kontrol edilmeli.', kapi[0]);
  const gunler = Array.from({ length: 8 }, (_, k) => gunBasi(simdi) - (7 - k) * 24 * saat).map(g => gunlukDenge(s, g, i.beklenenDk).geceMin);
  if (geceMinArtisi(gunler)) ekle('gece', 'uyari', 'Şebekede yeni kaçak olabilir', 'Gece 02.00–04.00 en düşük çıkış debisi son 3 gecedir belirgin yüksek.');
  return a;
}
const SIRA = { kritik: 0, uyari: 1, bilgi: 2 };
export const alarmSirala = (a: IzlemeAlarm[]) => [...a].sort((x, y) => SIRA[x.onem] - SIRA[y.onem] || (y.zaman ?? 0) - (x.zaman ?? 0));
/** Bütün istasyonların özeti ve uyarıları (Harita, bildirim önizlemesi ve raporlar için) */
export function tumOzetler(v: IzlemeVeri, simdi: number, sinir: KaliteSinir = YONETMELIK_SINIR): { oz: Map<number, IstasyonOzet>; alarm: IzlemeAlarm[] } {
  const oz = new Map<number, IstasyonOzet>(); const a: IzlemeAlarm[] = [];
  for (const i of v.istasyonlar) {
    const d = (k: string) => v.noktalar.find(n => n.istasyonId === i.id && n.kanal === k)?.dogruluk ?? null;
    const o = istasyonOzeti(i, v.seriler[i.id] || {}, { kuyu: d('debi_kuyu'), depo: d('debi_depo_giris') }, simdi);
    oz.set(i.id, o); a.push(...alarmlar(i, o, v.seriler[i.id] || {}, simdi, sinir));
  }
  return { oz, alarm: alarmSirala(a) };
}
