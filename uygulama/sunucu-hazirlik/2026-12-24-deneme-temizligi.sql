-- 10 ve 13 Ekim 2026 denemelerinden canlıda kalan kayıtların temizliği.
-- ÇALIŞTIRMADAN ÖNCE kullanıcı onayı gerekir. Geri alma: 2026-12-24-deneme-temizligi-GERI.sql
--
--  * 48 su kuyusu + 4 AG panosu ("Deneme…" köylü, deneme hesabı açmış) → çöp kutusu (30 gün geri alınabilir)
--  * açık kalmış 6 deneme arızası → iptal
--  * "DenemeKöy2" köy kaydı → silinir
--  * adı "(deneme)" ile biten hesaplar → pasif, oturumları kapatılır
begin;

update tesis set silindi = now()
 where silindi is null
   and koy like 'Deneme%'
   and olusturan_k in (select id from kullanicilar where ad like '%(deneme)');

update ariza set durum = 'iptal', kapandi = now()
 where no in ('DENEME-SZG-1-682061', 'DENEME-SZG-2-682061', 'DENEME-SZG-1-041392',
              'DENEME-SZG-2-041392', 'DENEME-SZG-1-699584', 'DENEME-SZG-2-699584')
   and durum = 'atandi';

delete from yerlesim_ek where ad = 'DenemeKöy2';

delete from oturum where kullanici_id in (select id from kullanicilar where ad like '%(deneme)');
update kullanicilar set aktif = false where ad like '%(deneme)';

-- Beklenen: kuyu 267, depo 30, ag 1
select tur::text, count(*) from tesis where silindi is null group by 1 order by 1;

commit;
