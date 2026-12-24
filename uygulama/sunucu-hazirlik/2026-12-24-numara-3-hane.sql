-- Talep / arıza / iş emri numarası yılda 999'u geçince kesiliyordu:
-- lpad('1000', 3, '0') = '100' olduğu için 1000. kayıt, 100. kayıtla aynı numarayı alıyordu.
-- Yalnız dönüş satırı değişir; yetkiler ve sayaç aynen kalır.
CREATE OR REPLACE FUNCTION public.numara_al(p_token uuid, p_tur text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  k kullanicilar; y integer; n integer; onek text;
begin
  k := oturum_sahibi(p_token);
  if k.id is null then
    raise exception 'Oturum geçersiz — çıkıp yeniden girin.';
  end if;
  onek := case p_tur when 'talep' then 'TLP' when 'ariza' then 'ARZ' when 'isemri' then 'IEM' else null end;
  if onek is null then
    raise exception 'Tanımsız numara türü: %', p_tur;
  end if;
  y := extract(year from now())::integer;
  insert into numara_sayaci (tur, yil, deger) values (p_tur, y, 1)
  on conflict (tur, yil) do update set deger = numara_sayaci.deger + 1
  returning deger into n;
  return onek || '-' || y || '-' || lpad(n::text, greatest(3, length(n::text)), '0');
end;
$function$;
