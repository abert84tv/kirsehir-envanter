-- 25 Aralık 2026: 24 Aralık temizliğinde çöpe atılan Netcad şebeke kayıtlarını geri getirir (Eşrefli, Gülveren, Çelebiuşağı).
-- Kullanıcı onayıyla canlıya UYGULANDI 2026-12-25 (sürüm 233): 59 baca+vana, 53 hat.
-- Baca ve vanalar çöp kutusundan geri alınır; 53 hat yedekten geri eklenir.
-- Netcad'in eski depo simgeleri (KS-DEP-0025 Gülveren, KS-DEP-0026 Çelebiuşağı) ISU aktarımındaki depoların kopyası olduğundan
-- geri getirilmez; hatları o depolara bağlanır (KS-DEP-0264, 7 m; KS-DEP-0112, 206 m, Netcad konumu yaklaşıktı). Eşrefli hatları KS-DEP-0013'e döner.
begin;
update tesis set silindi = null, silen = null, silen_k = null
 where id in (select id from yedek.tesis_20261224 where kaynak like 'Netcad%' and tur::text in ('baca','vana'));
insert into hat
select h.id,
       case when h.tesis_id = (select id from yedek.tesis_20261224 where kod = 'KS-DEP-0025') then (select id from tesis where kod = 'KS-DEP-0264')
            when h.tesis_id = (select id from yedek.tesis_20261224 where kod = 'KS-DEP-0026') then (select id from tesis where kod = 'KS-DEP-0112')
            else h.tesis_id end,
       h.tur, h.noktalar, h.aciklama, h.olusturan_k, h.olusturuldu, h.guncelleyen_k, h.guncellendi, h.grup
  from yedek.hat_20261224 h where not exists (select 1 from hat x where x.id = h.id);
do $$ begin
  if (select count(*) from tesis where id in (select id from yedek.tesis_20261224 where kaynak like 'Netcad%') and silindi is null) <> 59
     or (select count(*) from hat where id in (select id from yedek.hat_20261224)) <> 53 then
    raise exception 'Beklenmeyen sayı, işlem iptal';
  end if;
end $$;
commit;
