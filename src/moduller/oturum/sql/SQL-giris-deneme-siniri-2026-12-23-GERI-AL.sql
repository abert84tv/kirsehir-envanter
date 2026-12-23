-- Geri alma: giriş deneme sınırını kaldırır, giris() fonksiyonunu 2026-12-23 öncesi hâline döndürür.
create or replace function public.giris(p_ad text, p_sifre text, p_cihaz text default null::text)
 returns table(token uuid, id bigint, kullanici_ad text, ad text, rol rol, unvan text, tel text, bolge text, ekip text, ilk_giris boolean)
 language plpgsql
 security definer
 set search_path to 'public', 'extensions'
as $function$
declare k kullanicilar; t uuid;
begin
  select ku.* into k from kullanicilar ku
   where ku.kullanici_ad = lower(trim(p_ad)) and ku.aktif;
  if not found then return; end if;
  if k.sifre_ozet <> crypt(p_sifre, k.sifre_ozet) then return; end if;
  delete from oturum o where o.son_kullanim < now() - interval '90 days';
  delete from oturum o where o.kullanici_id = k.id and o.token not in (select o2.token from oturum o2 where o2.kullanici_id = k.id order by o2.son_kullanim desc limit 19);
  insert into oturum (kullanici_id, cihaz) values (k.id, p_cihaz)
    returning oturum.token into t;
  update kullanicilar ku set son_giris = now() where ku.id = k.id;
  return query select t, k.id, k.kullanici_ad, k.ad, k.rol,
                      k.unvan, k.tel, k.bolge, k.ekip, k.ilk_giris;
end;
$function$;
drop table if exists public.giris_deneme;
