-- Yeni tesis türü: cazibeli kaynak (memba). Kod ön eki KS-MEM-.
-- 2026-12-24 canlıya uygulandı. Enum'a eklenen değer geri alınamaz; o türde kayıt kalmaması yeterlidir.
alter type tesis_turu add value if not exists 'memba';

-- Sıradaki kod: yeni tür GES'e düşmesin; AG ön eki de diğer işlevlerle aynı (AGP) olsun.
-- tesis_kaydet ve tesis_degisiklik_karar ön eki türün ilk üç harfinden ürettiği için değişmez.
create or replace function tesis_kod_siradaki(p_token uuid, p_tur tesis_turu)
returns text language plpgsql security definer set search_path = public as $$
declare on_ek text; n int;
begin
  perform oturum_sahibi(p_token);
  on_ek := 'KS-' || case p_tur::text
             when 'kuyu' then 'KUY' when 'depo' then 'DEP'
             when 'ag'   then 'AGP' when 'baca' then 'BAC'
             when 'vana' then 'VAN' when 'memba' then 'MEM' else 'GES' end || '-';
  select coalesce(min(s.sira), 1) into n
    from (select generate_series(1, 1 + (select count(*) from tesis where tur = p_tur)) as sira) s
   where not exists (
     select 1 from tesis t
      where t.tur = p_tur
        and t.kod = on_ek || lpad(s.sira::text, 4, '0'));
  return on_ek || lpad(n::text, 4, '0');
end;
$$;
