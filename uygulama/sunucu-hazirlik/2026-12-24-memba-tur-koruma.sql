-- 2026-12-24 canlıya uygulandı.
-- 224'ten eski sürümler "memba" türünü tanımaz, kaydı kuyu sayıp "kod şemasını onarma" sırasında
-- KS-KUY-… koduyla sunucuya yazar. Bu tetikleyici o dönüşümü reddeder.
-- Geri almak için: drop trigger tesis_tur_koru on public.tesis; drop function public.tesis_tur_koru();
create or replace function public.tesis_tur_koru() returns trigger language plpgsql set search_path = public as $$
begin
  if old.tur = 'memba' and new.tur = 'kuyu' then
    raise exception 'Bu cihazdaki program eski kalmış: sayfayı yenileyin. Cazibeli kaynak kaydı kuyuya çevrilemez.';
  end if;
  return new;
end $$;
revoke execute on function public.tesis_tur_koru() from public, anon, authenticated;
drop trigger if exists tesis_tur_koru on public.tesis;
create trigger tesis_tur_koru before update of tur on public.tesis for each row execute function public.tesis_tur_koru();
