// İzleme raporları: programın ortak dışa aktarma düzenine (Excel, Word, PDF, JPEG, CSV) uyar.
import type { Rapor } from '@/lib/rapor';
import { gunBasi, gunlukDenge, KOY_DURUM, saatMetni, aralikta, type IstasyonOzet } from './hesap';
import type { Istasyon, IzlemeVeri } from './tipler';

const ALT = 'Kırşehir İl Özel İdaresi · İçme suyu tesisleri uzaktan izleme';
const gunAd = (t: number) => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
const ornekNot = (v: IzlemeVeri) => (v.ornek ? 'ÖRNEK VERİ: bu rapor deneme kipindeki benzetimden üretildi, gerçek ölçüm değildir.' : undefined);

export function koyDurumRaporu(v: IzlemeVeri, oz: Map<number, IstasyonOzet>): Rapor {
  const sat = v.istasyonlar.map(i => { const o = oz.get(i.id)!; return [i.ilce, i.koy, KOY_DURUM[o.durum].ad, o.doluluk == null ? null : Math.round(o.doluluk), saatMetni(o.kalanSaat), Math.round(o.bugunCikisM3), o.neden.join(' ')]; });
  return { baslik: 'Köy su durumu', altBaslik: ALT, aralik: new Date().toLocaleString('tr-TR'), dosya: 'koy-su-durumu', dipnot: ornekNot(v),
    ozet: (['bos', 'kritik', 'azaliyor', 'veri_yok'] as const).map(d => ({ ad: KOY_DURUM[d].ad, deger: [...oz.values()].filter(o => o.durum === d).length })),
    tablolar: [{ baslik: 'Köyler', sutunlar: [{ ad: 'İlçe' }, { ad: 'Köy' }, { ad: 'Durum' }, { ad: 'Doluluk %', tur: 'sayi' }, { ad: 'Kalan süre' }, { ad: 'Bugün köye giden m³', tur: 'sayi' }, { ad: 'Muhtemel neden' }], satirlar: sat }] };
}
export function dengeRaporu(v: IzlemeVeri, i: Istasyon, gun: number, simdi: number): Rapor {
  const s = v.seriler[i.id] || {};
  const gunler = Array.from({ length: gun }, (_, k) => gunBasi(simdi) - (gun - 1 - k) * 86_400_000).map(g => gunlukDenge(s, g, i.beklenenDk));
  return { baslik: `${i.koy}: kuyu–depo su dengesi`, altBaslik: ALT, aralik: `Son ${gun} gün`, dosya: `su-dengesi-${i.koy}`, dipnot: ornekNot(v),
    ozet: [{ ad: 'Kuyudan basılan', deger: Math.round(gunler.reduce((a, g) => a + g.kuyuM3, 0)), birim: 'm³' }, { ad: 'Depoya giren', deger: Math.round(gunler.reduce((a, g) => a + g.girisM3, 0)), birim: 'm³' }, { ad: 'Köye giden', deger: Math.round(gunler.reduce((a, g) => a + g.cikisM3, 0)), birim: 'm³' }],
    grafikler: [{ baslik: 'Günlük su dengesi (m³)', tur: 'cubuk', etiketler: gunler.map(g => gunAd(g.gun)), seriler: [{ ad: 'Kuyudan basılan', degerler: gunler.map(g => Math.round(g.kuyuM3)) }, { ad: 'Depoya giren', degerler: gunler.map(g => Math.round(g.girisM3)) }, { ad: 'Köye giden', degerler: gunler.map(g => Math.round(g.cikisM3)) }], birim: 'm³' },
      { baslik: 'Gece en düşük çıkış debisi (m³/h)', tur: 'cizgi', etiketler: gunler.map(g => gunAd(g.gun)), seriler: [{ ad: 'Gece minimumu', degerler: gunler.map(g => +(g.geceMin ?? 0).toFixed(2)) }], birim: 'm³/h' }],
    tablolar: [{ baslik: 'Günlük denge', sutunlar: [{ ad: 'Gün' }, { ad: 'Kuyudan basılan m³', tur: 'sayi' }, { ad: 'Depoya giren m³', tur: 'sayi' }, { ad: 'Fark m³', tur: 'sayi', kesir: 1 }, { ad: 'Fark %', tur: 'sayi', kesir: 1 }, { ad: 'Köye giden m³', tur: 'sayi' }, { ad: 'Gece min. m³/h', tur: 'sayi', kesir: 2 }, { ad: 'Veri tamlığı %', tur: 'sayi' }],
      satirlar: gunler.map(g => [gunAd(g.gun), Math.round(g.kuyuM3), Math.round(g.girisM3), +g.farkM3.toFixed(1), g.farkYuzde == null ? null : +g.farkYuzde.toFixed(1), Math.round(g.cikisM3), g.geceMin == null ? null : +g.geceMin.toFixed(2), Math.round(g.tamlik * 100)]) }] };
}
export function klorRaporu(v: IzlemeVeri, simdi: number, gun: number): Rapor {
  const bas = simdi - gun * 86_400_000;
  const sat = v.istasyonlar.map(i => { const k = aralikta(v.seriler[i.id]?.klor, bas, simdi).map(n => n[1]); if (!k.length) return [i.ilce, i.koy, null, null, null, null];
    const dis = k.filter(x => x < 0.2 || x > 0.5).length; return [i.ilce, i.koy, +Math.min(...k).toFixed(2), +(k.reduce((a, b) => a + b, 0) / k.length).toFixed(2), +Math.max(...k).toFixed(2), Math.round((100 * dis) / k.length)]; });
  return { baslik: 'Klor uyumu (depo çıkışı)', altBaslik: ALT, aralik: `Son ${gun} gün`, dosya: 'klor-uyumu', dipnot: [ornekNot(v), 'Yönetmelik ölçütü uç noktadadır (serbest klor 0,2–0,5 mg/L, İnsani Tüketim Amaçlı Sular Hakkında Yönetmelik md. 10); bu tablo depo çıkışını gösterir.'].filter(Boolean).join(' '),
    tablolar: [{ baslik: 'Köyler', sutunlar: [{ ad: 'İlçe' }, { ad: 'Köy' }, { ad: 'En düşük mg/L', tur: 'sayi', kesir: 2 }, { ad: 'Ortalama mg/L', tur: 'sayi', kesir: 2 }, { ad: 'En yüksek mg/L', tur: 'sayi', kesir: 2 }, { ad: '0,2–0,5 dışında %', tur: 'sayi' }], satirlar: sat }] };
}
