import type { ArizaDurum, Oncelik, Rol, TesisDurum, TesisTuru } from './sabitler';

export interface Kullanici {
  dbId: number; kullaniciAd: string; ad: string; rol: Rol; unvan: string; tel: string; bolge: string; ekip: string | null;
  ilkGiris: boolean; aktif?: boolean; eklendi?: string | null; sonGiris?: string | null;
  istisna?: Record<string, boolean | null>; sayfalar?: Record<string, string> | null;
}
export interface Tesis {
  id: string; dbId: number | null; surum: number | null; tur: TesisTuru; kod: string; durum: TesisDurum;
  ilce: string; koy: string; lat: number | null; lon: number | null; konumYaklasik: boolean; kaynak: string;
  yil: string; barkod: string; foto: number; d: Record<string, unknown>; yazilabilir: boolean;
  olusturan?: string | null; olusturuldu?: string | null; guncelleyen?: string | null; guncellendi?: string | null;
}
export interface Ariza {
  id: string; dbId: number | null; no: string; tesisDbId: number | null; tesisKod: string | null; ilce: string;
  tur: string; grup: string | null; koy: string | null; tesisKoy: string | null;
  nokta: { lat: number; lon: number } | null; noktaDogruluk?: number | null; oncelik: Oncelik; durum: ArizaDurum; ekip: string; aciklama: string;
  malzeme: { ad: string; adet: number; birim?: string }[]; maliyet: number | null;
  acan: string; acildi: string | null; kapatan: string | null; kapandi: string | null; yazilabilir: boolean;
  ek?: { slaGun: number | null; planli: string | null; beklemeNeden: string; anaId: number | null } | null;
}
export interface IsEmri {
  id: string; dbId: number; no: string; talepId: string | null; arizaDbId: number | null; tesisDbId: number | null; tesisKod: string | null;
  ilce: string; koy: string; tur: string; altSistem: string | null; oncelik: string; aciklama: string; ekip: string;
  araclar: string[]; durum: string; acan: string; acildi: string | null; kapatan: string | null; kapandi: string | null; surum: number;
}
export interface Deneme { id: number; tesisDbId: number; tarih: string; statik: number | null; dinamik: number | null; debi: number | null; ozgulDebi: number | null; sure: number | null; not: string; giren: string }
export interface SahaNotu { id: number; tesisDbId: number; metin: string; yazan: string; yazildi: string }
export interface Hat { id: number; tesisDbId: number | null; tur: string; noktalar: [number, number][]; aciklama: string; grup: string | null }
export interface Foto { id: number; tesisDbId: number | null; arizaDbId: number | null; adres: string; aciklama: string; yukleyen: string; yuklendi: string; url?: string }
export interface Denetim { id: number; sinif: string; ne: string; detay: string; kapsam: string; kim: string; rol: string; nereden: string; olusma: string }
export interface CopOge { tur: 'tesis' | 'foto'; dbId: number; kod: string; tip: string; ilce: string; koy: string; silindi: string; silen: string; kalanGun: number }
export interface Basvuru { id: number; takip: string; ad: string; sifat: string; ilce: string; koy: string; konu: string; aciklama: string; durum: string; sonuc: string; olusma: string; tel?: string; lat?: number | null; lon?: number | null; talepNo?: string; kanal?: string }
export interface Muhtar { id: string; ad: string; koy: string; ilce: string; tel: string }
export interface TalepMesaj { tur: 'alindi' | 'basladi' | 'bitti' | 'elle'; kanal: string; tel: string; metin: string; durum: 'deneme' | 'kuyrukta' | 'gonderildi' | 'hata'; zaman: string; kim?: string }
export interface Talep { tip?: string; mesajIzni?: boolean; mesajKanal?: string; mesajlar?: TalepMesaj[]; takip?: string; nokta?: { lat: number; lon: number } | null; tesisKod?: string; id: string; no: string; ad: string; koy: string; ilce: string; konu: string; durum: string; kanal: string; aciklama: string; arizaNo?: string; tarih?: string; acilis?: string; guncelleme?: string; /** Yalnız muhtar listesinde: bağlı arızanın durumu ve ekibi */ arizaDurum?: string; arizaEkip?: string; tel?: string; sifat?: string; oncelik?: string; sonuc?: string; kvkkOnay?: boolean; alan?: string; noGecici?: boolean }
export interface Ekip { ad: string; tel?: string; sefTel?: string; vardiya?: string; bolgeler?: string[]; uyeIdler?: string[]; sefId?: string; not?: string; yetkinlik?: string[] }
export interface Personel { id: string; ad: string; meslek?: string; durum?: string; tel?: string; kullanici?: string; not?: string; donus?: string; araclar?: string[]; gunler?: unknown[] }
export interface Arac { id: string; ad: string; tur?: string; plaka?: string; yil?: string | number; sayac?: string | number; muayene?: string; sigorta?: string; marka?: string; model?: string; durum?: string; ekip?: string; surucu?: string; is?: string }
export interface Malzeme { kod?: string; ad: string; kat?: string; birim: string; fiyat?: number; esik?: number; pasif?: boolean }
export interface StokSatiri { malzeme: string; birim: string; miktar: number; kritik?: number; kategori?: string }
export interface AmbarHareket { id: string; tur: string; malzeme: string; adet: number; birim: string; ekip?: string; ambar?: string; kim?: string; damga?: string; not?: string }
export interface TelemetriCihaz { id: number; kod: string; ad: string; tesisDbId: number | null; tesisKod: string | null; ilce: string; koy: string; tur: string; aktif: boolean; sonGorulme: string | null; degerler: Record<string, number>; acikAlarm: number }
export interface TelemetriAlarm { id: number; cihazAd: string; tesisKod: string | null; kanal: string; deger: number; esik: number; op: string; onem: string; mesaj: string; acildi: string; kapandi: string | null }

export interface KurumVeri {
  ekip: Ekip[]; personel: Personel[]; talep: Talep[]; arac: { list: Arac[]; hareket: unknown[] };
  ambar: { stok: Record<string, Record<string, number>>; zimmet: Record<string, Record<string, number>>; hareket: AmbarHareket[] }; modul: Record<string, boolean>;
  malzeme?: Malzeme[];
  muhtar?: Muhtar[];
  siparis?: import('@/ortak/ambar').Siparis[];
}
export type Sonuc<T> = { ok: true; data: T } | { ok: false; err: string; cevrimdisi?: boolean; salt?: boolean };
