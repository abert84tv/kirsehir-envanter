// Telemetri cihaz raporları: cihaz durumu ve son ölçümler, dönem ölçüm özeti, alarmlar.
// Saf işlevler; Raporlar sayfasının "Telemetri" grubunda kullanılır (ekran, Excel, Word, PDF, CSV aynı sonucu verir).
import { aralikMetni, aralikta, type Aralik, type Rapor } from '@/lib/rapor';
import type { TelemetriAlarm, TelemetriCihaz } from '@/lib/tipler';

/** Kanal adı ve birimi */
export const KANAL: Record<string, [string, string]> = { seviye: ['Seviye', '%'], klor: ['Klor', 'mg/L'], debi: ['Debi', 'L/s'], basinc: ['Basınç', 'bar'], akim: ['Akım', 'A'], gerilim: ['Gerilim', 'V'] };
const kanalAd = (k: string) => (KANAL[k] || [k])[0];
const birim = (k: string) => (KANAL[k] || ['', ''])[1];

export interface TeleVeri {
  cihaz: TelemetriCihaz[]; alarm: TelemetriAlarm[];
  /** `${cihazId}:${kanal}` → [zaman ms, değer] (sunucunun zaman dilimi ortalamaları) */
  gecmis: Record<string, [number, number][]>;
  ornek?: boolean;
}
export interface TeleSecim { aralik: Aralik; ilce: string; koy: string }

const ALT = 'Kırşehir İl Özel İdaresi · Telemetri cihazları';
export const cevrimdisiMi = (son: string | null, simdi = Date.now()) => !son || simdi - new Date(son).getTime() > 6 * 3600_000;
const zaman = (iso: string | null) => (iso ? new Date(iso).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
const yuv = (x: number) => Math.round(x * 100) / 100;
const suz = (v: TeleVeri, s: TeleSecim) => v.cihaz.filter(c => (!s.ilce || c.ilce === s.ilce) && (!s.koy || c.koy.toLocaleLowerCase('tr').includes(s.koy.toLocaleLowerCase('tr'))));
const filtre = (s: TeleSecim) => [s.ilce && `İlçe: ${s.ilce}`, s.koy && `Köy: ${s.koy}`].filter(Boolean) as string[];
const dipnot = (v: TeleVeri, ...ek: string[]) => [v.ornek ? 'ÖRNEK VERİ: deneme kipinde üretildi, gerçek ölçüm değildir.' : '', ...ek].filter(Boolean).join(' ') || undefined;

export function cihazDurumRaporu(v: TeleVeri, s: TeleSecim): Rapor {
  const l = suz(v, s), kapali = l.filter(c => cevrimdisiMi(c.sonGorulme)).length;
  const satirlar = l.flatMap(c => {
    const ortak = [c.ad, c.tesisKod, c.ilce, c.koy, cevrimdisiMi(c.sonGorulme) ? 'Çevrimdışı' : 'Çevrimiçi', zaman(c.sonGorulme)];
    const kanallar = Object.entries(c.degerler);
    return kanallar.length ? kanallar.map(([k, d]) => [...ortak, kanalAd(k), d, birim(k)]) : [[...ortak, '', null, '']];
  });
  return { baslik: 'Cihaz durumu ve son ölçümler', altBaslik: ALT, aralik: `${new Date().toLocaleString('tr-TR')} itibarıyla`, filtre: filtre(s), dosya: 'telemetri-cihaz-durumu',
    dipnot: dipnot(v, 'Son 6 saatte veri göndermeyen cihaz çevrimdışı sayılır.'),
    ozet: [{ ad: 'Cihaz', deger: l.length }, { ad: 'Çevrimiçi', deger: l.length - kapali }, { ad: 'Çevrimdışı', deger: kapali }, { ad: 'Açık alarm', deger: l.reduce((a, c) => a + c.acikAlarm, 0) }],
    tablolar: [{ sutunlar: [{ ad: 'Cihaz' }, { ad: 'Tesis' }, { ad: 'İlçe' }, { ad: 'Köy' }, { ad: 'Durum' }, { ad: 'Son veri' }, { ad: 'Ölçüm' }, { ad: 'Son değer', tur: 'sayi', kesir: 2 }, { ad: 'Birim' }], satirlar }] };
}

export function olcumOzetRaporu(v: TeleVeri, s: TeleSecim): Rapor {
  const satirlar: (string | number | null)[][] = [];
  const kanalOrt = new Map<string, [string, number][]>();
  for (const c of suz(v, s)) {
    for (const k of Object.keys(c.degerler)) {
      const l = (v.gecmis[`${c.id}:${k}`] || []).filter(([t]) => aralikta(new Date(t).toISOString(), s.aralik)).map(x => x[1]);
      if (!l.length) continue;
      const ort = yuv(l.reduce((a, b) => a + b, 0) / l.length);
      satirlar.push([c.ad, c.tesisKod, c.koy, kanalAd(k), birim(k), yuv(Math.min(...l)), ort, yuv(Math.max(...l)), l.length]);
      (kanalOrt.get(k) ?? kanalOrt.set(k, []).get(k)!).push([c.ad, ort]);
    }
  }
  return { baslik: 'Telemetri ölçüm özeti', altBaslik: ALT, aralik: aralikMetni(s.aralik), filtre: filtre(s), dosya: 'telemetri-olcum-ozeti',
    dipnot: dipnot(v, 'Geçmiş en çok son 30 gün için, zaman dilimi ortalamaları olarak tutulur; en düşük ve en yüksek bu ortalamalardan hesaplanır.'),
    grafikler: [...kanalOrt].slice(0, 6).map(([k, l]) => ({ baslik: `Ortalama ${kanalAd(k).toLocaleLowerCase('tr')}${birim(k) ? ` (${birim(k)})` : ''}`, tur: 'yatay' as const, etiketler: l.slice(0, 20).map(x => x[0]), seriler: [{ ad: kanalAd(k), degerler: l.slice(0, 20).map(x => x[1]) }], birim: birim(k) })),
    tablolar: [{ sutunlar: [{ ad: 'Cihaz' }, { ad: 'Tesis' }, { ad: 'Köy' }, { ad: 'Ölçüm' }, { ad: 'Birim' }, { ad: 'En düşük', tur: 'sayi', kesir: 2 }, { ad: 'Ortalama', tur: 'sayi', kesir: 2 }, { ad: 'En yüksek', tur: 'sayi', kesir: 2 }, { ad: 'Kayıt', tur: 'sayi' }], satirlar }] };
}

export function alarmRaporu(v: TeleVeri, s: TeleSecim): Rapor {
  const kodlar = new Set(suz(v, s).map(c => c.tesisKod));
  const l = v.alarm.filter(a => aralikta(a.acildi, s.aralik) && ((!s.ilce && !s.koy) || kodlar.has(a.tesisKod)));
  const sure = (a: TelemetriAlarm) => Math.round(((a.kapandi ? new Date(a.kapandi).getTime() : Date.now()) - new Date(a.acildi).getTime()) / 360_000) / 10;
  return { baslik: 'Telemetri alarmları', altBaslik: ALT, aralik: aralikMetni(s.aralik), filtre: filtre(s), dosya: 'telemetri-alarmlari',
    dipnot: dipnot(v, 'Açık alarmlar ve son 30 günde açılanlar listelenir. Açık alarmda süre şu ana kadardır.'),
    ozet: [{ ad: 'Alarm', deger: l.length }, { ad: 'Hâlâ açık', deger: l.filter(a => !a.kapandi).length }, { ad: 'Kritik', deger: l.filter(a => a.onem === 'kritik').length }],
    tablolar: [{ sutunlar: [{ ad: 'Açıldı' }, { ad: 'Kapandı' }, { ad: 'Süre (saat)', tur: 'sayi', kesir: 1 }, { ad: 'Cihaz' }, { ad: 'Tesis' }, { ad: 'Ölçüm' }, { ad: 'Ölçülen', tur: 'sayi', kesir: 2 }, { ad: 'Sınır', tur: 'sayi', kesir: 2 }, { ad: 'Önem' }, { ad: 'Mesaj' }],
      satirlar: l.map(a => [zaman(a.acildi), a.kapandi ? zaman(a.kapandi) : 'Açık', sure(a), a.cihazAd, a.tesisKod, kanalAd(a.kanal), a.deger, a.esik, a.onem === 'kritik' ? 'Kritik' : 'Uyarı', a.mesaj]) }] };
}
