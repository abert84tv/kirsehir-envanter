-- UYGULANMADI. 2026-12-24-izleme-3-bolum.sql'i geri alır (mevcut telemetri tablolarına ve ölçümlere dokunmaz).
drop function if exists izleme_ozet_uret();
drop function if exists izleme_komut_sonuc(text, text, bigint, boolean, text);
drop function if exists izleme_komut_al(text, text);
drop function if exists izleme_komut_iste(uuid, bigint, text, text);
drop function if exists izleme_nokta_kaydet(uuid, bigint, text, text, double precision, double precision, double precision, date, text, text);
drop function if exists izleme_veri(uuid, int, bigint);
drop table if exists telemetri_ozet;
drop table if exists uzak_komut;
drop table if exists izleme_vana;
drop table if exists olcum_noktasi_gecmis;
drop table if exists olcum_noktasi;
drop table if exists izleme_istasyon;
drop function if exists izleme_yetkisi(kullanicilar, text);
