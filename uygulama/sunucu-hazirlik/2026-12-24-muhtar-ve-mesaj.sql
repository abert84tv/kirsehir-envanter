-- UYGULANMADI. Canlıya almadan önce deneme ortamında çalıştırılacak hazırlık dosyası
-- (yeni arayüz: muhtar hesabı ve talep sahibine bilgi mesajı).
-- Geri almak için: 2026-12-24-muhtar-ve-mesaj-GERI.sql
-- 1) "muhtar" rolü: yalnız kendi köyü için talep açar, kendi taleplerini görür. Envanter, iş, ambar okuyamaz.
alter type rol add value if not exists 'muhtar';

-- 2) Muhtar kapısı. Bütün okuma ve yazma işlevleri oturum_sahibi'nden geçer; muhtar orada durdurulur,
--    böylece tek tek her işleve denetim eklemek gerekmez (sonradan eklenen işlevler de kapalı doğar).
--    Muhtarın kullanabildikleri: giriş, çıkış, oturum açma, şifre değiştirme ve aşağıdaki iki talep işlevi.
--    oturum_sahibi_ham = bugünkü oturum_sahibi'nin aynısı; dışarıdan çağrılamaz.
create or replace function oturum_sahibi_ham(p_token uuid)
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
revoke all on function oturum_sahibi_ham(uuid) from public, anon, authenticated;

create or replace function oturum_sahibi(p_token uuid)
returns kullanicilar language plpgsql security definer set search_path = public as $$
declare k kullanicilar;
begin
  k := oturum_sahibi_ham(p_token);
  if k.rol::text = 'muhtar' then raise exception 'Muhtar hesabı yalnız talep ekranını kullanabilir.'; end if;
  return k;
end; $$;

create or replace function oturum_ac(p_token uuid)
returns table(id bigint, kullanici_ad text, ad text, rol rol, unvan text, tel text, bolge text, ekip text, ilk_giris boolean)
language plpgsql security definer set search_path = public as $$
declare k kullanicilar;
begin
  k := oturum_sahibi_ham(p_token);
  return query select k.id, k.kullanici_ad, k.ad, k.rol,
                      k.unvan, k.tel, k.bolge, k.ekip, k.ilk_giris;
end; $$;

create or replace function sifre_degistir(p_token uuid, p_yeni text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare k kullanicilar;
begin
  if length(p_yeni) < 4 then raise exception 'Şifre en az 4 karakter olmalı.'; end if;
  k := oturum_sahibi_ham(p_token);
  update kullanicilar ku
     set sifre_ozet = crypt(p_yeni, gen_salt('bf')), ilk_giris = false
   where ku.id = k.id;
  return true;
end; $$;

-- 3) Muhtarın iki işlevi. Muhtar talep listesini doğrudan yazamaz (bütün listeyi ezmesin); yalnız ekler.
create or replace function muhtar_talep_ekle(p_token uuid, p_konu text, p_aciklama text, p_oncelik text, p_tip text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare k kullanicilar; v_koy text; v_ilce text; v_no text; y integer; n integer; kayit jsonb; ayar jsonb; mesaj jsonb;
begin
  k := oturum_sahibi_ham(p_token);
  if k.rol::text <> 'muhtar' then raise exception 'Bu işlem yalnız muhtar hesabıyla yapılır.'; end if;
  if length(trim(coalesce(p_aciklama,''))) < 10 then raise exception 'Sorunu bir iki cümleyle anlatın.'; end if;
  if length(p_aciklama) > 2000 or length(coalesce(p_konu,'')) > 120 then raise exception 'Metin çok uzun.'; end if;
  v_koy := trim(split_part(coalesce(k.bolge,''), '/', 1)); v_ilce := trim(split_part(coalesce(k.bolge,''), '/', 2));
  if v_koy = '' then raise exception 'Hesabınıza köy tanımlanmamış; kurumla görüşün.'; end if;

  -- numara_al ile aynı sayaç (numara_al muhtara kapalı olduğu için burada)
  y := extract(year from now())::integer;
  insert into numara_sayaci (tur, yil, deger) values ('talep', y, 1)
  on conflict (tur, yil) do update set deger = numara_sayaci.deger + 1
  returning deger into n;
  v_no := 'TLP-' || y || '-' || case when n < 1000 then lpad(n::text, 3, '0') else n::text end;

  kayit := jsonb_build_object('id', 'tl' || extract(epoch from now())::bigint || substr(md5(random()::text),1,4), 'no', v_no,
    'acilis', now(), 'tarih', now(), 'guncelleme', now(), 'hesap', k.id, 'ad', k.ad, 'tel', k.tel, 'sifat', 'muhtar', 'kanal', 'muhtar', 'tip', coalesce(p_tip,'ariza'),
    'ilce', v_ilce, 'koy', v_koy, 'konu', p_konu, 'oncelik', coalesce(p_oncelik,'Normal'), 'aciklama', trim(p_aciklama), 'durum', 'yeni', 'sonuc', '',
    'kvkkOnay', true, 'alan', k.ad, 'mesajIzni', coalesce(k.tel,'') <> '', 'mesajKanal', 'sms', 'mesajlar', '[]'::jsonb);
  -- "Talep alındı" mesajı ayarda açıksa sıraya girer
  select veri into ayar from kurum_veri where anahtar = 'modul';
  if coalesce(k.tel,'') <> '' and coalesce((ayar->'mesaj'->>'alindi')::boolean, true) then
    mesaj := jsonb_build_object('tur','alindi','kanal','sms','tel',k.tel,'durum','kuyrukta','zaman',now(),
      'metin', format('Sayın %s, %s için "%s" talebiniz %s numarasıyla alındı.', k.ad, v_koy, p_konu, v_no));
    kayit := jsonb_set(kayit, '{mesajlar}', jsonb_build_array(mesaj));
  end if;

  insert into kurum_veri (anahtar, veri) values ('talep', '[]'::jsonb) on conflict (anahtar) do nothing;
  update kurum_veri o
     set veri = jsonb_build_array(kayit) || case when jsonb_typeof(o.veri) = 'array' then o.veri else '[]'::jsonb end,
         surum = coalesce(o.surum,0) + 1, guncelleyen = k.ad, guncelleme = now()
   where o.anahtar = 'talep';
  return kayit;
end; $$;

-- Kendi açtığı talepler ile kurumun onun köyü adına "muhtar" sıfatıyla açtıkları.
-- Bağlı arızanın yalnız durumu ve ekibi eklenir (muhtar arıza listesini okuyamaz).
create or replace function muhtar_talepleri(p_token uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare k kullanicilar; v_koy text; v_ilce text;
begin
  k := oturum_sahibi_ham(p_token);
  if k.rol::text <> 'muhtar' then raise exception 'Bu işlem yalnız muhtar hesabıyla yapılır.'; end if;
  v_koy := trim(split_part(coalesce(k.bolge,''), '/', 1)); v_ilce := trim(split_part(coalesce(k.bolge,''), '/', 2));
  return coalesce((
    select jsonb_agg(e || coalesce((select jsonb_build_object('arizaDurum', a.durum::text, 'arizaEkip', a.ekip)
                                      from ariza a where a.no = e->>'arizaNo'), '{}'::jsonb))
      from kurum_veri o, jsonb_array_elements(case when jsonb_typeof(o.veri) = 'array' then o.veri else '[]'::jsonb end) e
     where o.anahtar = 'talep'
       and (e->>'hesap' = k.id::text
            or (v_koy <> '' and e->>'sifat' = 'muhtar' and e->>'koy' = v_koy and coalesce(e->>'ilce','') = v_ilce))
  ), '[]'::jsonb);
end; $$;

grant execute on function muhtar_talep_ekle(uuid, text, text, text, text) to anon, authenticated;
grant execute on function muhtar_talepleri(uuid) to anon, authenticated;

-- 4) Bilgi mesajları: talep kaydının "mesajlar" dizisinde durum = 'kuyrukta' olanları "mesaj-gonder" sunucu işlevi gönderir
--    (bu klasördeki mesaj-gonder/index.ts). Sağlayıcı anahtarları Supabase gizli değişkenlerine yazılır, depoya yazılmaz.
--    Zamanlama: Supabase Cron ile dakikada bir çağrılır (sağlayıcı seçilip kurum onay verince kurulacak).
