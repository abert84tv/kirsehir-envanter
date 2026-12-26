// DENEME KİPİ VERİSİ — yalnız bu tarayıcıda, sunucuya hiç gitmez.
// Kuyu noktaları gerçek KML konumlarıdır (kuyular.js); diğer bütün kayıtlar ekranları denemek için üretilmiş ÖRNEKTİR.
import { KUYULAR } from '@kok/kuyular.js';
import { YERLESIM } from '@kok/koyler.js';
import type { Ariza, Deneme, Denetim, Hat, IsEmri, KurumVeri, Kullanici, SahaNotu, TelemetriAlarm, TelemetriCihaz, Tesis, Basvuru, CopOge } from '@/lib/tipler';
import { ARIZA_GRUP, TESIS_GRUP, type ArizaDurum, type Oncelik, type TesisTuru } from '@/lib/sabitler';

function rng(seed: number) { let s = seed; return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; }
const r = rng(40);
const sec = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
// Bugünün saati henüz gelmediyse (ör. sabah 5'te 'bugün 9:00') kayıt geleceğe düşmesin: birkaç dakika önceye çekilir
const gunOnce = (g: number, saat = 9) => { const d = new Date(); d.setDate(d.getDate() - g); d.setHours(saat, Math.floor(r() * 60), 0, 0); const simdi = Date.now(); return (d.getTime() > simdi ? new Date(simdi - (5 + Math.floor(r() * 50)) * 60000) : d).toISOString(); };
const koyler = YERLESIM.filter(y => y[3] === 'YKOY');
function enYakinKoy(lat: number, lon: number) {
  let en = koyler[0], m = Infinity;
  for (const k of koyler) { const d = (k[1] - lat) ** 2 + (k[2] - lon) ** 2; if (d < m) { m = d; en = k; } }
  return en[0].replace(/_.*$/, '');
}
const ILCE = ['Merkez', 'Kaman', 'Mucur', 'Çiçekdağı', 'Akpınar', 'Akçakent', 'Boztepe'];

export function denemeVerisiUret() {
  const tesisler: Tesis[] = [];
  let id = 1;
  for (const k of KUYULAR) {
    const dolu = r() < .55;
    tesisler.push({
      id: 't' + id, dbId: id, surum: 1, tur: 'kuyu', kod: `KS-KUY-${String(k.no).padStart(4, '0')}`,
      durum: r() < .06 ? 'ariza' : r() < .05 ? 'pasif' : 'aktif', ilce: k.district, koy: enYakinKoy(k.lat, k.lon),
      lat: k.lat, lon: k.lon, konumYaklasik: false, kaynak: 'KML aktarımı', yil: dolu ? String(1995 + Math.floor(r() * 30)) : '', barkod: '', foto: Math.floor(r() * 4),
      d: dolu ? { derinlik: String(80 + Math.floor(r() * 220)), debi: (2 + r() * 14).toFixed(1), motor: String(sec([5.5, 7.5, 11, 15, 18.5, 22, 30])), statik: String(20 + Math.floor(r() * 80)), dinamik: String(40 + Math.floor(r() * 100)), pompaD: String(60 + Math.floor(r() * 150)), pompaMarka: sec(['Nempa', 'Sumak', 'Grundfos', 'Impo']), kalkis: sec(['Sürücü', 'Yıldız-üçgen', 'Soft starter']), bakim: gunOnce(Math.floor(r() * 400)).slice(0, 10) } : {},
      yazilabilir: true, olusturan: 'Deneme', olusturuldu: gunOnce(300), guncelleyen: 'Deneme', guncellendi: gunOnce(Math.floor(r() * 60))
    });
    id++;
  }
  const ekTur: [TesisTuru, number][] = [['depo', 48], ['ag', 36], ['ges', 14], ['baca', 10], ['vana', 12]];
  const on: Record<string, string> = { depo: 'DEP', ag: 'AGP', ges: 'GES', baca: 'BAC', vana: 'VAN' };
  for (const [tur, n] of ekTur) for (let i = 1; i <= n; i++) {
    const k = sec(KUYULAR);
    const lat = k.lat + (r() - .5) * .02, lon = k.lon + (r() - .5) * .02;
    const d: Record<string, unknown> = tur === 'depo' ? { hacim: String(sec([50, 100, 150, 200, 300, 500])), malzeme: sec(['Betonarme', 'Prefabrik', 'Paslanmaz']), nufus: String(100 + Math.floor(r() * 1500)) }
      : tur === 'ag' ? { pano: sec(['Dış tip', 'İç tip']), trafo: String(sec([50, 100, 160, 250])), sigorta: String(sec([63, 100, 160])), kalkis: 'Sürücü' }
      : tur === 'ges' ? { guc: String(sec([30, 50, 75, 100])), panelAdet: String(60 + Math.floor(r() * 140)), inverter: sec(['Huawei', 'SMA', 'Fronius']) } : {};
    tesisler.push({ id: 't' + id, dbId: id, surum: 1, tur, kod: `KS-${on[tur]}-${String(i).padStart(4, '0')}`, durum: r() < .07 ? 'ariza' : 'aktif', ilce: k.district, koy: enYakinKoy(lat, lon), lat, lon, konumYaklasik: r() < .2, kaynak: 'Program girişi', yil: String(2000 + Math.floor(r() * 25)), barkod: '', foto: Math.floor(r() * 3), d, yazilabilir: true, olusturan: 'Deneme', olusturuldu: gunOnce(200), guncelleyen: 'Deneme', guncellendi: gunOnce(Math.floor(r() * 90)) });
    id++;
  }

  const ekipler = ['Merkez Ekibi', 'Kaman Ekibi', 'Mucur Ekibi', 'Elektrik Ekibi'];
  const durumlar: ArizaDurum[] = ['acik', 'acik', 'acik', 'atandi', 'atandi', 'sahada', 'sahada', 'bekleme', 'kontrol', 'mudur_onayi', 'cozuldu', 'cozuldu', 'cozuldu', 'cozuldu', 'iptal'];
  const arizalar: Ariza[] = [];
  for (let i = 1; i <= 34; i++) {
    const t = sec(tesisler.filter(x => x.tur !== 'baca' && x.tur !== 'vana'));
    const grup = TESIS_GRUP[t.tur];
    const durum = sec(durumlar); const kapali0 = durum === 'cozuldu' || durum === 'iptal'; const g = kapali0 ? Math.floor(r() * 60) : Math.floor(r() * 9);
    const kapali = durum === 'cozuldu' || durum === 'iptal';
    arizalar.push({
      id: 'f' + i, dbId: i, no: `ARZ-2026-${String(i).padStart(4, '0')}`, tesisDbId: t.dbId, tesisKod: t.kod, ilce: t.ilce, tur: sec(ARIZA_GRUP[grup].turler.slice(0, -1)),
      grup, koy: t.koy, tesisKoy: t.koy, nokta: null, oncelik: sec<Oncelik>(['Acil', 'Yüksek', 'Normal', 'Normal', 'Normal', 'Düşük']), durum,
      ekip: durum === 'acik' ? '' : sec(ekipler), aciklama: sec(['Muhtar telefonla bildirdi.', 'Köyde su yok, pompa çalışmıyor görünüyor.', 'Sabah kontrolünde fark edildi.', 'Vatandaş başvurusu.', '']),
      malzeme: [], maliyet: kapali ? Math.round(500 + r() * 8000) : null, acan: sec(['Operatör Ayşe', 'Operatör Mehmet']), acildi: gunOnce(g, 8 + Math.floor(r() * 9)),
      kapatan: kapali ? 'Müdür Hasan' : null, kapandi: kapali ? gunOnce(Math.max(0, g - 1 - Math.floor(r() * 5))) : null, yazilabilir: true,
      ek: { slaGun: sec([2, 3, 5, 7, 10]), planli: null, beklemeNeden: durum === 'bekleme' ? 'Malzeme bekleniyor' : '', anaId: null }
    });
  }
  for (const f of arizalar) if (f.durum !== 'cozuldu' && f.durum !== 'iptal') { const t = tesisler.find(x => x.dbId === f.tesisDbId); if (t && r() < .5) t.durum = 'ariza'; }

  const isEmirleri: IsEmri[] = arizalar.filter(f => f.ekip).slice(0, 14).map((f, i) => ({
    id: 'i' + (i + 1), dbId: i + 1, no: `IE-2026-${String(i + 1).padStart(4, '0')}`, talepId: null, arizaDbId: f.dbId, tesisDbId: f.tesisDbId, tesisKod: f.tesisKod,
    ilce: f.ilce, koy: f.koy || '', tur: f.grup === 'elektrik' || f.grup === 'ag' || f.grup === 'ges' ? 'elektrik' : 'su', altSistem: null, oncelik: f.oncelik, aciklama: f.tur, ekip: f.ekip, araclar: [], durum: f.durum === 'cozuldu' ? 'kapatildi' : f.durum === 'sahada' ? 'sahada' : 'atandi',
    acan: 'Operatör Ayşe', acildi: f.acildi, kapatan: f.kapatan, kapandi: f.kapandi, surum: 1
  }));

  const denemeler: Deneme[] = tesisler.filter(t => t.tur === 'kuyu' && t.d.debi).slice(0, 40).flatMap((t, i) => [0, 1, 2].map(j => {
    const st = 20 + r() * 60, dn = st + 10 + r() * 40, db = 2 + r() * 12;
    return { id: i * 3 + j + 1, tesisDbId: t.dbId!, tarih: gunOnce(30 + j * 120).slice(0, 10), statik: +st.toFixed(1), dinamik: +dn.toFixed(1), debi: +db.toFixed(1), ozgulDebi: +(db / (dn - st)).toFixed(2), sure: 24, not: '', giren: 'Mühendis Ali' };
  }));
  const notlar: SahaNotu[] = tesisler.slice(0, 30).map((t, i) => ({ id: i + 1, tesisDbId: t.dbId!, metin: sec(['Pano kapağı kilitli değil, kilit takıldı.', 'Çevre teli onarıldı.', 'Sayaç okundu.', 'Klor seviyesi kontrol edildi.']), yazan: sec(['Şef Kemal', 'Mühendis Ali']), yazildi: gunOnce(Math.floor(r() * 90)) }));
  // Örnek terfi hatları; ilk dört depoda iki kuyudan gelen iki hat (Hat 1, Hat 2) vardır
  let hatNo = 0;
  const hatlar: Hat[] = tesisler.filter(t => t.tur === 'depo').slice(0, 10).flatMap((t, i) => {
    const kuyular = tesisler.filter(x => x.tur === 'kuyu' && x.ilce === t.ilce && x.lat != null);
    return kuyular.slice(0, i < 4 ? 2 : 1).map((k, j) => ({ id: ++hatNo, tesisDbId: t.dbId, tur: 'terfi', noktalar: [[k.lat!, k.lon!], [(k.lat! + t.lat!) / 2 + .002 * (j ? -1 : 1), (k.lon! + t.lon!) / 2], [t.lat!, t.lon!]] as [number, number][], aciklama: `Terfi hattı (örnek) · Ø${j ? 90 : 110} mm`, grup: i < 4 ? `Hat ${j + 1}` : null }));
  });

  // Örnek su ağı (Köy 3B benzetim): terfi hatlı kuyular beslediği depoya bağlanır; iki köye cazibeli kaynak, birine ikinci depo eklenir
  const depoOrnek = tesisler.filter(t => t.tur === 'depo').slice(0, 4);
  for (const h of hatlar) {
    const depo = tesisler.find(t => t.dbId === h.tesisDbId), kuyu = tesisler.find(t => t.tur === 'kuyu' && t.lat === h.noktalar[0][0] && t.lon === h.noktalar[0][1]);
    if (depo && kuyu && depoOrnek.includes(depo)) kuyu.d = { ...kuyu.d, baglanti: [...((kuyu.d.baglanti as unknown[]) || []), { hedef: depo.kod, tur: 'terfi' }] };
  }
  let ekId = 9500;
  const ornekTesis = (tur: 'memba' | 'depo' | 'baca' | 'vana', yanina: Tesis, dLat: number, dLon: number, d: Record<string, unknown>): Tesis => {
    const id = ++ekId, t: Tesis = { ...yanina, id: 't' + id, dbId: id, surum: 1, tur, kod: `KS-${({ memba: 'MEM', depo: 'DEP', baca: 'BAC', vana: 'VAN' } as const)[tur]}-${String(id).padStart(4, '0')}`, durum: 'aktif', lat: yanina.lat! + dLat, lon: yanina.lon! + dLon, konumYaklasik: false, foto: 0, d, kaynak: 'Örnek' };
    tesisler.push(t); return t;
  };
  // Örnek köy şebekesi (projeden yüklenmiş gibi): depodan 250 m güneyde başlayan ana hat ve dalları; birinde kollektör (atık su) de var
  const sebekeEkle = (depo: Tesis, kollektor: boolean) => {
    const [a, b] = [depo.lat! - .0024, depo.lon! + .0004], P = (dy: number, dx: number): [number, number] => [a + dy, b + dx];
    const parca: [string, [number, number][]][] = [['Şebeke', [P(0, 0), P(-.0016, .0002), P(-.0032, .0001), P(-.0046, -.0003)]], ['Şebeke', [P(-.0016, .0002), P(-.0018, .0022), P(-.0021, .0038)]],
      ['Şebeke', [P(-.0032, .0001), P(-.0033, -.0019), P(-.0036, -.0034)]], ['Şebeke', [P(-.0046, -.0003), P(-.0058, .0012)]]];
    for (const [g, n] of parca) hatlar.push({ id: ++hatNo, tesisDbId: depo.dbId, tur: 'sebeke', noktalar: n, aciklama: 'İçme suyu şebekesi (örnek) · PE100 Ø90', grup: g });
    if (kollektor) hatlar.push({ id: ++hatNo, tesisDbId: depo.dbId, tur: 'sebeke', noktalar: [P(-.0012, -.0012), P(-.0030, -.0014), P(-.0050, -.0020), P(-.0068, -.0016)], aciklama: 'Kollektör hattı (örnek) · Ø200 koruge', grup: 'Kollektör' });
    // projeden yüklenmiş gibi baca ve vanalar (hat üstünde)
    if (kollektor) for (const [dy, dx] of [[-.0012, -.0012], [-.0030, -.0014], [-.0050, -.0020]]) ornekTesis('baca', depo, dy - .0024, dx + .0004, { ad: 'Baca', hat: 'Kollektör', bagliTesis: depo.kod });
    ornekTesis('vana', depo, -.0016 - .0024, .0002 + .0004, { ad: 'Vana', hat: 'Şebeke', bagliTesis: depo.kod });
  };
  depoOrnek.forEach((depo, i) => {
    depo.d = { ...depo.d, yapiTip: i === 1 ? 'gomulu' : 'prefabrik', gozSayisi: 2, gozHacim: 25, hacim: '50' };
    if (i === 1 || i === 2) ornekTesis('memba', depo, .006, -.004, { debi: String(1.5 + i), kaptaj: 'Taş tahkimatlı kaptaj', baglanti: [{ hedef: depo.kod, tur: 'cazibe' }] });
    if (i === 0) { const ikinci = ornekTesis('depo', depo, -.004, .005, { hacim: '50', gozSayisi: 2, gozHacim: 25, yapiTip: 'prefabrik', nufus: '420' }); depo.d = { ...depo.d, baglanti: [{ hedef: ikinci.kod, tur: 'isale' }] }; sebekeEkle(ikinci, true); }
    if (i === 1) sebekeEkle(depo, false);
  });

  const kullanicilar: Kullanici[] = [
    { dbId: 1, kullaniciAd: 'mudur', ad: 'Hasan Yılmaz', rol: 'mudur', unvan: 'Şube Müdürü', tel: '', bolge: '', ekip: null, ilkGiris: false, aktif: true, sonGiris: gunOnce(0) },
    { dbId: 2, kullaniciAd: 'operator', ad: 'Ayşe Demir', rol: 'operator', unvan: 'Operatör', tel: '', bolge: '', ekip: null, ilkGiris: false, aktif: true, sonGiris: gunOnce(1) },
    { dbId: 3, kullaniciAd: 'muhendis', ad: 'Ali Kaya', rol: 'muhendis', unvan: 'Elektrik Mühendisi', tel: '', bolge: 'Merkez', ekip: null, ilkGiris: false, aktif: true, sonGiris: gunOnce(2) },
    { dbId: 4, kullaniciAd: 'sef', ad: 'Kemal Arslan', rol: 'sef', unvan: 'Saha Şefi', tel: '', bolge: '', ekip: 'Merkez Ekibi', ilkGiris: false, aktif: true, sonGiris: gunOnce(0) },
    { dbId: 5, kullaniciAd: 'yonetici', ad: 'Sistem Yöneticisi', rol: 'yonetici', unvan: '', tel: '', bolge: '', ekip: null, ilkGiris: false, aktif: true, sonGiris: gunOnce(5) },
    { dbId: 6, kullaniciAd: 'izleyici', ad: 'Zeynep Çelik', rol: 'izleyici', unvan: 'Raportör', tel: '', bolge: '', ekip: null, ilkGiris: false, aktif: false, sonGiris: gunOnce(40) }
  ];
  const personel = ['Kemal Arslan', 'Murat Şahin', 'Emre Koç', 'Osman Kurt', 'Serkan Aydın', 'Hakan Öztürk', 'Burak Yıldız', 'Cem Polat', 'Fatih Ateş', 'İsmail Er'].map((ad, i) => ({ id: 'p' + (i + 1), ad, meslek: sec(['Elektrik teknisyeni', 'Su tesisatçısı', 'Şoför', 'Makine teknisyeni']), durum: r() < .15 ? 'izin' : 'aktif', tel: '0555 000 00 ' + String(10 + i) }));
  const kurum: KurumVeri = {
    ekip: ekipler.map((ad, i) => ({ ad, vardiya: 'Gündüz', bolgeler: [ILCE[i] || 'Merkez'], uyeIdler: personel.slice(i * 2, i * 2 + 3).map(p => p.id), sefId: personel[i * 2].id })),
    personel,
    talep: Array.from({ length: 9 }, (_, i) => ({ id: 'tl' + (i + 1), no: `TLP-2026-${String(i + 1).padStart(4, '0')}`, ad: sec(['Muhtar', 'Vatandaş']), koy: enYakinKoy(sec(KUYULAR).lat, sec(KUYULAR).lon), ilce: sec(ILCE), konu: sec(['Su kesintisi', 'Basınç düşük', 'Bulanık su', 'Vana kaçağı', 'Çeşme arızası']), durum: sec(['yeni', 'yeni', 'incelemede', 'arizaya', 'cozuldu']), kanal: sec(['telefon', 'telefon', 'whatsapp', 'sms', 'dilekce', 'web', 'muhtar']), tip: sec(['ariza', 'ariza', 'istek', 'sikayet']), tel: '0532 000 00 ' + String(10 + i), mesajIzni: i % 2 === 0, aciklama: 'Muhtar telefonla bildirdi.', tarih: gunOnce(Math.floor(r() * 20)) })),
    arac: { list: [['34 KR 101', 'Kamyonet'], ['40 AB 220', 'Panelvan'], ['40 KS 330', 'Vinçli kamyon'], ['40 KS 441', 'Pikap'], ['40 AD 552', 'Binek'], ['40 KS 663', 'Kazıcı yükleyici']].map(([plaka, tur], i) => ({ id: 'a' + (i + 1), ad: tur, tur, plaka, yil: 2012 + i * 2, sayac: 40000 + Math.floor(r() * 150000), muayene: gunOnce(-Math.floor(r() * 300 - 30)).slice(0, 10) })), hareket: [] },
    ambar: {
      stok: {
        'Merkez ambar': { 'Dalgıç motor': 2, 'Kolon borusu Ø75 (6 m)': 18, 'Kolon borusu Ø90 (6 m)': 3, 'Motor kablosu 4×6 mm²': 240, 'Motor kablosu 4×10 mm²': 35, 'Termik röle': 6, 'Kontaktör': 1, 'Pano sigortası': 40, 'Çekvalf': 5, 'Küresel vana Ø75': 12, 'Klor tableti (10 kg)': 1, 'Şamandıra': 7 },
        'Kaman ambarı': { 'Kolon borusu Ø75 (6 m)': 6, 'Termik röle': 2, 'Pano sigortası': 15, 'Klor tableti (10 kg)': 4 },
        'Mucur ambarı': { 'Motor kablosu 4×6 mm²': 80, 'Kontaktör': 3, 'Çekvalf': 1 }
      },
      zimmet: { 'Merkez Ekibi': { 'Termik röle': 2, 'Pano sigortası': 6 }, 'Kaman Ekibi': { 'Kolon borusu Ø75 (6 m)': 4 } }, hareket: Array.from({ length: 18 }, (_, i) => ({ id: 'h' + i, tur: sec(['giris', 'zimmet', 'sarf', 'iade']), ambar: 'Merkez ambar', malzeme: sec(['Kolon borusu Ø75 (6 m)', 'Küresel vana Ø75', 'Kontaktör', 'Motor kablosu 4×6 mm²', 'Klor tableti (10 kg)', 'Termik röle']), adet: 1 + Math.floor(r() * 20), birim: 'adet', ekip: sec(ekipler), kim: 'Operatör Ayşe', damga: gunOnce(Math.floor(r() * 40)) }))
    },
    modul: { ariza: true, ambar: true, arac: true, bakim: true, talep: true, telemetri: true, abone: true } as Record<string, boolean>,
    muhtar: [{ id: 'mh1', ad: 'DENEME Muhtar Ali Kaya', koy: 'Eşrefli', ilce: 'Akpınar', tel: '0532 000 00 01' }, { id: 'mh2', ad: 'DENEME Muhtar Ayşe Demir', koy: 'Kervansaray', ilce: 'Merkez', tel: '0532 000 00 02' }],
    siparis: [{ id: 's1', tur: 'zimmet', malzeme: 'Kolon borusu Ø75 (6 m)', adet: 4, birim: 'boy', ekip: 'Mucur Ekibi', ambar: 'Merkez ambar', not: 'Kuyu kolon değişimi', ekleyen: 'Operatör Ayşe', damga: gunOnce(0, 3), durum: 'istek' }]
  };
  const telemetriCihaz: TelemetriCihaz[] = tesisler.filter(t => t.tur === 'depo').slice(0, 6).map((t, i) => ({ id: i + 1, kod: `TLM-${i + 1}`, ad: `${t.koy} deposu seviye`, tesisDbId: t.dbId, tesisKod: t.kod, ilce: t.ilce, koy: t.koy, tur: 'Seviye', aktif: true, sonGorulme: gunOnce(i === 4 ? 2 : 0), degerler: { seviye: i === 2 ? 12 : Math.round(25 + r() * 70), klor: +(r() * .8).toFixed(2) }, acikAlarm: i === 2 ? 1 : 0 }));
  const telemetriAlarm: TelemetriAlarm[] = [{ id: 1, cihazAd: telemetriCihaz[2]?.ad || '', tesisKod: telemetriCihaz[2]?.tesisKod || null, kanal: 'seviye', deger: 12, esik: 20, op: '<', onem: 'kritik', mesaj: 'Depo seviyesi düşük', acildi: gunOnce(0, 7), kapandi: null }];
  const denetim: Denetim[] = Array.from({ length: 40 }, (_, i) => ({ id: i + 1, sinif: sec(['kayit', 'oturum', 'ariza', 'veri']), ne: sec(['Kayıt güncellendi', 'Giriş yapıldı', 'Arıza açıldı', 'Fotoğraf eklendi', 'Arıza kapatıldı']), detay: '', kapsam: sec(tesisler).kod, kim: sec(kullanicilar).ad, rol: '', nereden: sec(['Telefon', 'Bilgisayar']), olusma: gunOnce(Math.floor(i / 3)) }));
  const basvurular: Basvuru[] = Array.from({ length: 5 }, (_, i) => ({ id: i + 1, takip: 'B' + (1000 + i), ad: 'Vatandaş', sifat: sec(['Muhtar', 'Vatandaş']), ilce: sec(ILCE), koy: koyler[Math.floor(r() * koyler.length)][0], konu: sec(['Su gelmiyor', 'Bulanık su', 'Boru patlağı']), aciklama: '', durum: sec(['yeni', 'incelendi']), sonuc: '', olusma: gunOnce(i) }));
  const cop: CopOge[] = [{ tur: 'tesis', dbId: 9001, kod: 'KS-DEP-0099', tip: 'depo', ilce: 'Merkez', koy: 'Kervansaray', silindi: gunOnce(12), silen: 'Hasan Yılmaz', kalanGun: 18 }];
  return { tesisler, arizalar, isEmirleri, denemeler, notlar, hatlar, kullanicilar, kurum, telemetriCihaz, telemetriAlarm, denetim, basvurular, cop };
}
export type DenemeVerisi = ReturnType<typeof denemeVerisiUret>;
