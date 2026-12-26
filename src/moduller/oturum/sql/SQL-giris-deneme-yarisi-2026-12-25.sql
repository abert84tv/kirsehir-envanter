-- Giriş deneme sınırında eşzamanlılık açığı (2026-12-25) — CANLIYA UYGULANDI 2026-12-26 (kullanıcı onayıyla, migration giris_deneme_yarisi).
-- Sorun: hatalı deneme sayılıp sonra kaydedildiği için aynı anda gönderilen çok sayıda istek sayımı birlikte
-- geçip 5 sınırını aşabiliyor. Düzeltme: aynı kullanıcı adının denemeleri işlem kilidiyle sıraya alınır.
-- İmza ve dönüş değişmez. Ön koşul: SQL-giris-deneme-siniri-2026-12-23.sql (uygulandı).
-- Geri alma: 2026-12-23 dosyasını yeniden çalıştırmak yeterlidir.

create or replace function public.giris(p_ad text, p_sifre text, p_cihaz text default null::text)
 returns table(token uuid, id bigint, kullanici_ad text, ad text, rol rol, unvan text, tel text, bolge text, ekip text, ilk_giris boolean)
 language plpgsql
 security definer
 set search_path to 'public', 'extensions'
as $function$
declare k kullanicilar; t uuid; v_ad text := lower(trim(p_ad)); v_hata int;
begin
  -- aynı ada gelen eşzamanlı denemeler sıraya girer: sayım ile kayıt arasından ikinci bir deneme geçemez
  perform pg_advisory_xact_lock(hashtext('giris:' || v_ad));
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
