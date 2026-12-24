-- UYGULANMADI. 2026-12-24-izleme-eksikler.sql'i geri alır (izleme istasyonlarına ve ölçümlere dokunmaz).
drop function if exists abone_islem(uuid, text, jsonb);
drop function if exists abone_veri(uuid);
drop function if exists izleme_istasyon_kaydet(uuid, jsonb);
drop function if exists izleme_ayar_kaydet(uuid, text, jsonb);
drop function if exists izleme_ayar_oku(uuid);
drop table if exists fatura;
drop table if exists tarife;
drop table if exists sayac_okuma;
drop table if exists abone;
drop table if exists izleme_ayar;
