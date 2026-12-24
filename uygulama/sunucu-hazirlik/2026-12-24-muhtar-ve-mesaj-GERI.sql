-- Geri alma: muhtar kapısını ve işlevlerini kaldırır. Enum'a eklenen 'muhtar' değeri Postgres'te silinemez;
-- muhtar hesapları pasife alınır. (oturum_sahibi, oturum_ac, sifre_degistir önceki hâline döner.)
update kullanicilar set aktif = false where rol::text = 'muhtar';

create or replace function oturum_sahibi(p_token uuid)
returns kullanicilar language plpgsql security definer set search_path = public as $$
declare k kullanicilar;
begin
  select ku.* into k from oturum o join kullanicilar ku on ku.id = o.kullanici_id
   where o.token = p_token and ku.aktif
     and o.son_kullanim > now() - interval '90 days';
  if not found then raise exception 'Oturum geçersiz — yeniden giriş yapın.'; end if;
  update oturum o set son_kullanim = now() where o.token = p_token;
  return k;
end; $$;

create or replace function oturum_ac(p_token uuid)
returns table(id bigint, kullanici_ad text, ad text, rol rol, unvan text, tel text, bolge text, ekip text, ilk_giris boolean)
language plpgsql security definer set search_path = public as $$
declare k kullanicilar;
begin
  k := oturum_sahibi(p_token);
  return query select k.id, k.kullanici_ad, k.ad, k.rol,
                      k.unvan, k.tel, k.bolge, k.ekip, k.ilk_giris;
end; $$;

create or replace function sifre_degistir(p_token uuid, p_yeni text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare k kullanicilar;
begin
  if length(p_yeni) < 4 then raise exception 'Şifre en az 4 karakter olmalı.'; end if;
  k := oturum_sahibi(p_token);
  update kullanicilar ku
     set sifre_ozet = crypt(p_yeni, gen_salt('bf')), ilk_giris = false
   where ku.id = k.id;
  return true;
end; $$;

drop function if exists muhtar_talep_ekle(uuid, text, text, text, text);
drop function if exists muhtar_talepleri(uuid);
drop function if exists oturum_sahibi_ham(uuid);
