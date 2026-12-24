-- UYGULANMADI. Canlıya almadan önce gözden geçirilecek hazırlık dosyası (yeni arayüz: muhtar hesabı ve talep sahibine bilgi mesajı).
-- Geri almak için: 2026-12-24-muhtar-ve-mesaj-GERI.sql
-- 1) "muhtar" rolü: yalnız kendi köyü için talep açar, kendi taleplerini görür. Envanter, iş, ambar okuyamaz.
alter type rol add value if not exists 'muhtar';

-- 2) Muhtar talep listesini doğrudan yazamaz (bütün listeyi ezmesin); yalnız aşağıdaki işlevle ekler.
--    veri_yaz_surumlu'nun başına eklenecek denetim (işlevin geri kalanı aynen kalır):
--      if k.rol = 'muhtar' then raise exception 'Muhtar hesabı yalnız kendi talebini açabilir.'; end if;
--    Not: veri_hepsi / veri_hepsi_surumlu da muhtar için boş dönmeli (kurum verisini görmesin):
--      if k.rol = 'muhtar' then return '{}'::jsonb; end if;

create or replace function muhtar_talep_ekle(p_token uuid, p_konu text, p_aciklama text, p_oncelik text, p_tip text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare k kullanicilar; v_koy text; v_ilce text; v_no text; kayit jsonb; liste jsonb; ayar jsonb; mesaj jsonb;
begin
  k := oturum_sahibi(p_token);
  if k.id is null or k.rol::text <> 'muhtar' then raise exception 'Bu işlem yalnız muhtar hesabıyla yapılır.'; end if;
  if length(trim(coalesce(p_aciklama,''))) < 10 then raise exception 'Sorunu bir iki cümleyle anlatın.'; end if;
  v_koy := trim(split_part(coalesce(k.bolge,''), '/', 1)); v_ilce := trim(split_part(coalesce(k.bolge,''), '/', 2));
  if v_koy = '' then raise exception 'Hesabınıza köy tanımlanmamış; kurumla görüşün.'; end if;
  v_no := numara_al_ic('talep');  -- mevcut numara_al'ın oturumsuz iç sürümü (yoksa numara_al mantığı buraya taşınır)
  kayit := jsonb_build_object('id', 'tl' || extract(epoch from now())::bigint || substr(md5(random()::text),1,4), 'no', v_no,
    'acilis', now(), 'tarih', now(), 'guncelleme', now(), 'ad', k.ad, 'tel', k.tel, 'sifat', 'muhtar', 'kanal', 'muhtar', 'tip', coalesce(p_tip,'ariza'),
    'ilce', v_ilce, 'koy', v_koy, 'konu', p_konu, 'oncelik', coalesce(p_oncelik,'Normal'), 'aciklama', trim(p_aciklama), 'durum', 'yeni', 'sonuc', '',
    'kvkkOnay', true, 'alan', k.ad, 'mesajIzni', coalesce(k.tel,'') <> '', 'mesajKanal', 'sms', 'mesajlar', '[]'::jsonb);
  -- "Talep alındı" mesajı ayarda açıksa sıraya girer
  select veri into ayar from kurum_veri where anahtar = 'modul';
  if coalesce(k.tel,'') <> '' and coalesce((ayar->'mesaj'->>'alindi')::boolean, true) then
    mesaj := jsonb_build_object('tur','alindi','kanal','sms','tel',k.tel,'durum','kuyrukta','zaman',now(),
      'metin', format('Sayın %s, %s için "%s" talebiniz %s numarasıyla alındı.', k.ad, v_koy, p_konu, v_no));
    kayit := jsonb_set(kayit, '{mesajlar}', jsonb_build_array(mesaj));
  end if;
  select veri into liste from kurum_veri where anahtar = 'talep' for update;
  update kurum_veri set veri = jsonb_build_array(kayit) || coalesce(case when jsonb_typeof(liste) = 'array' then liste end, '[]'::jsonb), surum = coalesce(surum,0) + 1 where anahtar = 'talep';
  return kayit;
end; $$;

create or replace function muhtar_talepleri(p_token uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare k kullanicilar; v_koy text;
begin
  k := oturum_sahibi(p_token);
  if k.id is null or k.rol::text <> 'muhtar' then raise exception 'Bu işlem yalnız muhtar hesabıyla yapılır.'; end if;
  v_koy := trim(split_part(coalesce(k.bolge,''), '/', 1));
  return coalesce((select jsonb_agg(e) from kurum_veri o, jsonb_array_elements(case when jsonb_typeof(o.veri) = 'array' then o.veri else '[]'::jsonb end) e
    where o.anahtar = 'talep' and ((e->>'koy' = v_koy and e->>'sifat' = 'muhtar') or e->>'alan' = k.ad)), '[]'::jsonb);
end; $$;

grant execute on function muhtar_talep_ekle(uuid, text, text, text, text) to anon, authenticated;
grant execute on function muhtar_talepleri(uuid) to anon, authenticated;

-- 3) Bilgi mesajları: talep kaydının "mesajlar" dizisinde durum = 'kuyrukta' olanları "mesaj-gonder" sunucu işlevi gönderir
--    (bu klasördeki mesaj-gonder/index.ts). Sağlayıcı anahtarları Supabase gizli değişkenlerine yazılır, depoya yazılmaz.
--    Zamanlama: Supabase Cron ile dakikada bir çağrılır (sağlayıcı seçilip kurum onay verince kurulacak).
