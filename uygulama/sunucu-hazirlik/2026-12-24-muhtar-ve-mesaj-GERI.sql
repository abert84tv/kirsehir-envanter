-- Geri alma: muhtar işlevlerini kaldırır. Enum'a eklenen 'muhtar' değeri Postgres'te silinemez; muhtar hesapları pasife alınır.
drop function if exists muhtar_talep_ekle(uuid, text, text, text, text);
drop function if exists muhtar_talepleri(uuid);
update kullanicilar set aktif = false where rol::text = 'muhtar';
-- veri_yaz_surumlu / veri_hepsi'ye eklenen muhtar denetimleri kaldırılırsa eski hâline döner (değişiklik yapılmadıysa gerek yok).
