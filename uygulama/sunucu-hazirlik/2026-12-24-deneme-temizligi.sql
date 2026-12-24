-- 24 Aralık 2026 temizliği (kullanıcı onayıyla): kullanıcının kendi girdikleri ve KML kuyuları dışındaki kayıtlar.
--   * deneme hesaplarının açtığı 48 kuyu + 4 AG panosu; "Deneme Köyü" arızaları (21); "DenemeKöy2" köy kaydı
--   * Netcad çizimlerinden aktarılan 53 hat, 47 baca, 12 vana, 2 depo (Eşrefli, Gülveren, Çelebiuşağı)
-- Tesisler çöp kutusuna taşınır; hat ve arızanın çöp kutusu olmadığından hepsi önce yedek şemasına kopyalanır.
-- Geri alma: 2026-12-24-deneme-temizligi-GERI.sql. Sayılar tutmazsa işlem tümüyle iptal olur.
begin;

create temp table sil_tesis on commit drop as
  select t.id from tesis t left join kullanicilar k on k.id = t.olusturan_k
   where t.silindi is null and (k.kullanici_ad like 'deneme.%' or t.kaynak like 'Netcad%');
create temp table sil_ariza on commit drop as
  select id from ariza where koy like 'Deneme%' and (no like 'DENEME-%' or no = 'ARZ-2026-005');

create table yedek.tesis_20261224 as select * from tesis where id in (select id from sil_tesis);
create table yedek.hat_20261224 as select * from hat where olusturan_k is null and tesis_id in
  (select id from sil_tesis union select id from tesis where kod = 'KS-DEP-0013');
create table yedek.ariza_20261224 as select * from ariza where id in (select id from sil_ariza);
create table yedek.ariza_ek_20261224 as select * from ariza_ek where ariza_id in (select id from sil_ariza);
create table yedek.ariza_foto_20261224 as select * from foto where ariza_id in (select id from sil_ariza);
create table yedek.yerlesim_ek_20261224 as select * from yerlesim_ek where ad = 'DenemeKöy2';
alter table yedek.tesis_20261224 enable row level security;
alter table yedek.hat_20261224 enable row level security;
alter table yedek.ariza_20261224 enable row level security;
alter table yedek.ariza_ek_20261224 enable row level security;
alter table yedek.ariza_foto_20261224 enable row level security;
alter table yedek.yerlesim_ek_20261224 enable row level security;

delete from hat where id in (select id from yedek.hat_20261224);
update tesis set silindi = now() where id in (select id from sil_tesis);
delete from ariza where id in (select id from sil_ariza);
delete from yerlesim_ek where id in (select id from yedek.yerlesim_ek_20261224);

do $$
declare n_t int; n_h int; n_a int; kalan text;
begin
  select count(*) into n_t from yedek.tesis_20261224;
  select count(*) into n_h from yedek.hat_20261224;
  select count(*) into n_a from yedek.ariza_20261224;
  select string_agg(tur || '=' || n, ' ' order by tur) into kalan
    from (select tur::text, count(*) n from tesis where silindi is null group by 1) x;
  if n_t <> 113 or n_h <> 53 or n_a <> 21 or kalan <> 'ag=1 depo=28 ges=2 kuyu=267' or (select count(*) from hat) <> 6 then
    raise exception 'Beklenmeyen sayı: tesis %, hat %, arıza %, kalan %', n_t, n_h, n_a, kalan;
  end if;
end $$;

commit;

select (select string_agg(tur || '=' || n, ' ' order by tur) from (select tur::text, count(*) n from tesis where silindi is null group by 1) x) kalan,
       (select count(*) from hat) hat, (select count(*) from ariza) ariza;
