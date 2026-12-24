-- 2026-12-24-deneme-temizligi.sql geri alma. Tesisler 30 gün içinde geri alınmalıdır (sonra çöp kutusu kalıcı siler).
-- Silinen oturumlar geri gelmez; deneme hesapları yeniden giriş yapar.
begin;

update tesis set silindi = null, silen_k = null
 where silindi is not null
   and koy like 'Deneme%'
   and olusturan_k in (select id from kullanicilar where ad like '%(deneme)');

update ariza set durum = 'atandi', kapandi = null
 where no in ('DENEME-SZG-1-682061', 'DENEME-SZG-2-682061', 'DENEME-SZG-1-041392',
              'DENEME-SZG-2-041392', 'DENEME-SZG-1-699584', 'DENEME-SZG-2-699584')
   and durum = 'iptal';

insert into yerlesim_ek (id, ad, ilce, lat, lon, eklendi, ekleyen_k)
values (1, 'DenemeKöy2', 'Merkez', 39.1, 34.1, '2026-10-10 16:19:49.95524+00', 10)
on conflict (id) do nothing;

update kullanicilar set aktif = true where ad like '%(deneme)';

commit;
