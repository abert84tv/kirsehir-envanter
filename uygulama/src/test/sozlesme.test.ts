// Sunucu sözleşmesi: yeni arayüzün çağırdığı her fonksiyonun adı ve parametre adları canlı veritabanındakiyle aynı mı?
// İmzalar 2026-12-23'te canlı veritabanından salt okunur sorguyla alındı (hiçbir şey yazılmadı).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ARIZA_DURUM, ONCELIK, ROL_AD, TESIS_DURUM, TESIS_TURLERI } from '@/lib/sabitler';

const IMZA: Record<string, string> = {
  ambar_hareket: 'p_token,p_islemler', ariza_ek_listesi: 'p_token', ariza_foto_listesi: 'p_token,p_ariza_id',
  ariza_kaydet: 'p_token,p_id,p_no,p_tesis_id,p_tur,p_oncelik,p_durum,p_ekip,p_aciklama,p_malzeme,p_maliyet,p_grup,p_koy,p_ilce,p_lat,p_lon,p_konum_dogruluk',
  ariza_listesi: 'p_token', basvuru_listesi: 'p_token', cikis: 'p_token', cop_listesi: 'p_token', deneme_listesi: 'p_token',
  denetim_ekle: 'p_token,p_sinif,p_ne,p_detay,p_kapsam,p_nereden,p_cevrimdisi', denetim_listesi: 'p_token,p_limit', foto_cop_listesi: 'p_token',
  foto_ekle: 'p_token,p_tesis_id,p_adres,p_boyut,p_aciklama,p_ariza_id', foto_geri_al: 'p_token,p_id', foto_listesi: 'p_token,p_tesis_id',
  foto_yukleme_iptal: 'p_token,p_adres', giris: 'p_ad,p_sifre,p_cihaz', hat_listesi: 'p_token', hesap_durum: 'p_token,p_id,p_aktif', is_emri_listesi: 'p_token',
  kullanici_ekle: 'p_token,p_ad,p_kullanici_ad,p_rol,p_sifre,p_unvan,p_tel,p_bolge', kullanici_guncelle: 'p_token,p_id,p_ad,p_kullanici_ad,p_rol,p_unvan,p_tel,p_bolge',
  kullanici_listesi: 'p_token', not_ekle: 'p_token,p_tesis_id,p_metin', not_listesi: 'p_token', numara_al: 'p_token,p_tur', oturum_ac: 'p_token',
  sifre_degistir: 'p_token,p_yeni', sifre_sifirla: 'p_token,p_id,p_sifre', telemetri_alarm_listesi: 'p_token,p_gun', telemetri_cihaz_listesi: 'p_token', telemetri_gecmis: 'p_token,p_cihaz_id,p_kanal,p_saat',
  tesis_geri_al: 'p_token,p_id', tesis_kaydet: 'p_token,p_id,p_kod,p_tur,p_durum,p_ilce,p_koy,p_lat,p_lon,p_yapim_yili,p_barkod,p_direk_barkod,p_veri,p_surum',
  tesis_listesi: 'p_token', tesis_sil: 'p_token,p_id',
  ariza_ek_kaydet: 'p_token,p_ariza_id,p_sla_gun,p_sla_iptal,p_sla_not,p_bekleme_bas,p_bekleme_dk,p_bekleme_neden,p_ana_id,p_planli',
  hat_kaydet: 'p_token,p_tesis_id,p_hatlar', is_emri_kapat: 'p_token,p_id,p_kullanilan_malzeme,p_toplam_saat,p_gecmis_detay',
  is_emri_kaydet: 'p_token,p_id,p_no,p_talep_id,p_ariza_id,p_tesis_id,p_tur,p_alt_sistem,p_oncelik,p_aciklama,p_ekip,p_araclar,p_durum,p_planlanan_malzeme,p_surum',
  telemetri_kural_kaydet: 'p_token,p_id,p_cihaz_id,p_kanal,p_op,p_esik,p_onem,p_aciklama,p_aktif', telemetri_kural_listesi: 'p_token', telemetri_kural_sil: 'p_token,p_id',
  yetki_kaydet: 'p_token,p_id,p_sayfa_yetki,p_yetki_istisna', yetki_listesi: 'p_token', veri_hepsi: 'p_token', veri_hepsi_surumlu: 'p_token', veri_yaz_surumlu: 'p_token,p_anahtar,p_veri,p_surum',
  basvuru_ekle: 'p_ad,p_tel,p_sifat,p_ilce,p_koy,p_konu,p_aciklama,p_lat,p_lon,p_kvkk,p_bal', basvuru_durum: 'p_takip', basvuru_guncelle: 'p_token,p_id,p_durum,p_sonuc,p_talep_no',
  // sunucu-hazirlik/2026-12-24-muhtar-ve-mesaj.sql ile gelecek; muhtar rolü de o dosyayla açılır (henüz uygulanmadı)
  muhtar_talepleri: 'p_token', muhtar_talep_ekle: 'p_token,p_konu,p_aciklama,p_oncelik,p_tip'
};
const ENUM = { ariza_durum: 'acik,atandi,sahada,cozuldu,bilgi,bekleme,yonlendirildi,kontrol,yeniden,iptal,mudur_onayi', ariza_oncelik: 'Acil,Yüksek,Normal,Düşük', rol: 'yonetici,mudur,muhendis,sef,personel,operator,izleyici', tesis_durum: 'aktif,ariza,pasif', tesis_turu: 'kuyu,depo,ag,ges,baca,vana,memba' };
const AMBAR_ANAHTAR = ['id', 'tur', 'malzeme', 'adet', 'birim', 'ambar', 'ekip', 'not', 'assetId'];

const kaynak = readFileSync('src/lib/sunucu.ts', 'utf8');
// Her çağrının argüman nesnesini (çok satırlı olsa da) parantezleri sayarak çıkarır
function cagrilar() {
  const out: { ad: string; anahtar: Set<string> }[] = [];
  const re = /(?:cagir|yaz|liste)(?:<[^()]*?>)?\(\s*'([a-z_]+)'/g; let m: RegExpExecArray | null;
  while ((m = re.exec(kaynak))) {
    let i = re.lastIndex, d = 1; const bas = i;
    while (i < kaynak.length && d > 0) { const c = kaynak[i]; if (c === '(') d++; else if (c === ')') d--; i++; }
    const govde = kaynak.slice(bas, i - 1);
    const anahtar = new Set([...govde.matchAll(/\b(p_[a-z_]+)\s*:/g)].map(x => x[1]));
    if (/\btk\(\)/.test(govde) || /^liste/.test(m[0])) anahtar.add('p_token');
    out.push({ ad: m[1], anahtar });
  }
  return out;
}

describe('sunucu sözleşmesi', () => {
  const c = cagrilar();
  it('çağrılan her fonksiyon canlı veritabanında var', () => { for (const x of c) expect(IMZA, x.ad).toHaveProperty(x.ad); });
  it('gönderilen her parametre adı fonksiyonda var', () => {
    for (const x of c) { const izinli = new Set(IMZA[x.ad].split(',')); for (const a of x.anahtar) expect(izinli.has(a), `${x.ad}: ${a}`).toBe(true); }
  });
  it('kayıt fonksiyonları bütün parametreleri gönderiyor', () => {
    for (const ad of ['tesis_kaydet', 'ariza_kaydet', 'kullanici_ekle', 'foto_ekle', 'denetim_ekle', 'veri_yaz_surumlu', 'is_emri_kaydet', 'is_emri_kapat', 'hat_kaydet', 'telemetri_kural_kaydet', 'yetki_kaydet']) {
      const x = c.find(y => y.ad === ad)!; expect([...x.anahtar].sort(), ad).toEqual(IMZA[ad].split(',').sort());
    }
  });
  it('durum, öncelik, rol ve tür değerleri veritabanı listeleriyle aynı', () => {
    expect(Object.keys(ARIZA_DURUM).sort()).toEqual(ENUM.ariza_durum.split(',').sort());
    expect(Object.keys(ONCELIK).sort()).toEqual(ENUM.ariza_oncelik.split(',').sort());
    // 'muhtar' rolü sunucu-hazirlik/2026-12-24-muhtar-ve-mesaj.sql uygulanınca veritabanına eklenir (şimdilik yalnız örnek veride)
    expect(Object.keys(ROL_AD).filter(r => r !== 'muhtar').sort()).toEqual(ENUM.rol.split(',').sort());
    expect(Object.keys(TESIS_DURUM).sort()).toEqual(ENUM.tesis_durum.split(',').sort());
    expect([...TESIS_TURLERI].sort()).toEqual(ENUM.tesis_turu.split(',').sort());
  });
  it('iş emri, hat ve telemetri değerleri tablo kısıtlarıyla aynı (2026-12-23 salt okunur sorgu)', async () => {
    const { IS_EMRI_DURUM, IS_EMRI_TUR } = await import('@/ortak/isemri');
    const { HAT_TURU } = await import('@/lib/sabitler');
    expect(Object.keys(IS_EMRI_DURUM).sort()).toEqual(['acik', 'atandi', 'iptal', 'kapatildi', 'sahada', 'tamamlandi']);
    expect(Object.keys(IS_EMRI_TUR).sort()).toEqual(['elektrik', 'kanal', 'su']);
    expect(Object.keys(HAT_TURU).sort()).toEqual('terfi,isale,sebeke,ag,og,dc'.split(',').sort());
  });
  it('ambar hareketi sunucunun okuduğu alanlarla gönderiliyor', async () => {
    const { hareketKontrol } = await import('@/ortak/ambar');
    const i = hareketKontrol({ ambar: { stok: { A: { 'Termik röle': 5 } }, zimmet: {}, hareket: [] } } as never, { tur: 'cikis', malzeme: 'Termik röle', ambar: 'A', ekip: '', adet: '2', not: '' });
    expect(typeof i).toBe('object');
    for (const k of AMBAR_ANAHTAR) expect(i, k).toHaveProperty(k);
  });
});
