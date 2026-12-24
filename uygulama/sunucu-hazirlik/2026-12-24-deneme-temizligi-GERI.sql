-- 2026-12-24-deneme-temizligi.sql geri alma (yedek şemasındaki kopyalardan).
-- Çöp kutusu 30 gün sonra tesisi kalıcı siler; o durumda tesis satırı yedek.tesis_20261224'ten eklenir.
begin;
insert into tesis select * from yedek.tesis_20261224 y where not exists (select 1 from tesis t where t.id = y.id);
update tesis set silindi = null, silen_k = null where id in (select id from yedek.tesis_20261224);
insert into hat select * from yedek.hat_20261224 y where not exists (select 1 from hat h where h.id = y.id);
insert into ariza select * from yedek.ariza_20261224 y where not exists (select 1 from ariza a where a.id = y.id);
insert into ariza_ek select * from yedek.ariza_ek_20261224 y where not exists (select 1 from ariza_ek e where e.ariza_id = y.ariza_id);
insert into foto select * from yedek.ariza_foto_20261224 y where not exists (select 1 from foto f where f.id = y.id);
insert into yerlesim_ek select * from yedek.yerlesim_ek_20261224 y where not exists (select 1 from yerlesim_ek e where e.id = y.id);
commit;
