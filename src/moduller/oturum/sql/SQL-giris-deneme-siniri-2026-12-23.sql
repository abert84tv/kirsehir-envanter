-- Giriş deneme sınırı (2026-12-23) — kullanıcı onayıyla canlıya UYGULANDI 2026-12-24 (sürüm 232).
-- Ne yapar: aynı kullanıcı adına 15 dakikada 5 hatalı şifreden sonra 15 dakika giriş kapanır.
-- Doğru şifreyle giriş o kullanıcı adının sayacını sıfırlar. Kullanıcı adı yoksa da deneme sayılır
-- (var olan / olmayan ad ayırt edilemesin diye).
-- Geri alma: SQL-giris-deneme-siniri-2026-12-23-GERI-AL.sql

create table if not exists public.giris_deneme (
  id bigint generated always as identity primary key,
  kullanici_ad text not null,
  zaman timestamptz not null default now()
);
create index if not exists giris_deneme_ad_zaman on public.giris_deneme (kullanici_ad, zaman desc);
alter table public.giris_deneme enable row level security;
-- anon/authenticated'a GRANT verilmez: tabloya yalnız giris() (SECURITY DEFINER) dokunur.

create or replace function public.giris(p_ad text, p_sifre text, p_cihaz text default null::text)
 returns table(token uuid, id bigint, kullanici_ad text, ad text, rol rol, unvan text, tel text, bolge text, ekip text, ilk_giris boolean)
 language plpgsql
 security definer
 set search_path to 'public', 'extensions'
as $function$
declare k kullanicilar; t uuid; v_ad text := lower(trim(p_ad)); v_hata int;
begin
  -- eski deneme kayıtları temizlenir (tablo büyümesin)
  delete from giris_deneme g where g.zaman < now() - interval '1 day';
  select count(*) into v_hata from giris_deneme g
   where g.kullanici_ad = v_ad and g.zaman > now() - interval '15 minutes';
  if v_hata >= 5 then
    raise exception 'Çok fazla hatalı deneme. Bu hesap için girişi 15 dakika sonra yeniden deneyin.';
  end if;

  select ku.* into k from kullanicilar ku
   where ku.kullanici_ad = v_ad and ku.aktif;
  if not found or k.sifre_ozet <> crypt(p_sifre, k.sifre_ozet) then
    insert into giris_deneme (kullanici_ad) values (v_ad);
    return;
  end if;

  delete from giris_deneme g where g.kullanici_ad = v_ad;
  delete from oturum o where o.son_kullanim < now() - interval '90 days';
  delete from oturum o where o.kullanici_id = k.id and o.token not in (select o2.token from oturum o2 where o2.kullanici_id = k.id order by o2.son_kullanim desc limit 19);
  insert into oturum (kullanici_id, cihaz) values (k.id, p_cihaz)
    returning oturum.token into t;
  update kullanicilar ku set son_giris = now() where ku.id = k.id;
  return query select t, k.id, k.kullanici_ad, k.ad, k.rol,
                      k.unvan, k.tel, k.bolge, k.ekip, k.ilk_giris;
end;
$function$;
