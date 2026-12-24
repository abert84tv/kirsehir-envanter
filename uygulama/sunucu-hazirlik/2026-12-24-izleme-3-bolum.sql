-- 2026-12-24 canlıya uygulandı. Programın 3. bölümü (kuyu ve depo uzaktan izleme) için veritabanı hazırlığı.
-- Geri almak için: 2026-12-24-izleme-3-bolum-GERI.sql
-- Önkoşul: mevcut telemetri modülü (telemetri_cihaz, telemetri_olcum, telemetri_son, telemetri_yaz, oturum_sahibi).
-- İlke: program CİHAZI değil ÖLÇÜM NOKTASINI tanır. PLC/router/sensör değişince nokta ve geçmişi kalır (uygulama/src/izleme/profil.ts: saha profili).
-- Bütün tablolarda RLS açık; tablolara GRANT verilmez, erişim yalnız aşağıdaki işlevlerle.

-- 0) Su izleme işlem yetkileri: kişiye özel istisna (kullanicilar.yetki_istisna) rolün varsayılanını ezer; programdaki YETKI tablosuyla aynı.
create or replace function izleme_yetkisi(k kullanicilar, p_yetki text)
returns boolean language sql stable set search_path = public as $$
  select coalesce(
    case when k.rol::text = 'yonetici' then (case when (k.yetki_istisna ->> p_yetki)::boolean is true then true end) else (k.yetki_istisna ->> p_yetki)::boolean end,
    case p_yetki
      when 'vanaKomut' then k.rol::text = 'operator'
      when 'klorAyar' then k.rol::text in ('yonetici', 'mudur', 'muhendis')
      when 'izlemeTanim' then k.rol::text in ('yonetici', 'mudur', 'muhendis')
      when 'izlemeBildirim' then k.rol::text in ('yonetici', 'mudur')
      when 'aboneYonet' then k.rol::text = 'operator'
      when 'faturaKes' then k.rol::text in ('yonetici', 'mudur')
      when 'tahsilat' then k.rol::text = 'operator'
      when 'arizaAc' then k.rol::text in ('yonetici', 'mudur', 'muhendis', 'operator', 'sef')
      else false end)
$$;
-- Yalnız aşağıdaki işlevlerin içinden çağrılır
revoke execute on function izleme_yetkisi(kullanicilar, text) from public, anon, authenticated;

-- 1) Kuyu–terfi hattı–depo zinciri ("istasyon"): bir köyün su sistemi
create table if not exists izleme_istasyon (
  id bigint generated always as identity primary key,
  ad text not null, ilce text not null, koy text not null,
  kuyu_tesis_id bigint references tesis(id), depo_tesis_id bigint references tesis(id),
  hat_id bigint references hat(id),                        -- terfi hattı (uzunluk ve çap envanterdeki çizimden)
  hat_uzunluk_m double precision, hat_ic_cap_mm double precision,
  geometri jsonb not null,                                 -- {tip, en, boy, cap, yukseklik, oluSeviye, goz, tablo}
  kacak_k double precision not null default 2, en_kucuk_fark_m3h double precision not null default 0.5, bekleme_dk int not null default 30,
  azalan_yuzde double precision not null default 40, kritik_saat double precision not null default 6,
  dolu_sinyali text not null default 'rf' check (dolu_sinyali in ('rf','4g','yok')),  -- mevcut RF + şamandıra korunur
  devreye_alma_bitis timestamptz,                          -- kurulumdan sonraki 30 gün: uyarılar yalnız mühendise
  beklenen_dk int not null default 15, nufus int,
  faturalayan text check (faturalayan in ('muhtarlik','kaymakamlik','khgb','ioi')),
  aktif boolean not null default true, olusma timestamptz not null default now()
);
alter table izleme_istasyon enable row level security;

-- 2) Ölçüm noktası: "Eşrefli kuyu çıkış debisi". Katalog doğruluğu kaçak eşiğinde kullanılır; boşsa kaçak hesaplanmaz (tahmin yok).
create table if not exists olcum_noktasi (
  id bigint generated always as identity primary key,
  istasyon_id bigint not null references izleme_istasyon(id) on delete cascade,
  kanal text not null,                                     -- saha profili standart kanal adı (debi_kuyu, seviye_depo, …)
  yer text not null check (yer in ('kuyu','depo')),
  cihaz_id bigint references telemetri_cihaz(id),          -- şu an bu noktayı gönderen PLC/router
  gelen_kanal text,                                        -- cihaz başka adla gönderiyorsa (ör. FT101)
  marka_model text not null default '', seri_no text not null default '',
  dogruluk double precision check (dogruluk is null or (dogruluk > 0 and dogruluk < 0.2)),
  olcum_alt double precision, olcum_ust double precision,
  kalibrasyon date, sonraki_kalibrasyon date,
  unique (istasyon_id, kanal)
);
alter table olcum_noktasi enable row level security;
create table if not exists olcum_noktasi_gecmis (
  id bigint generated always as identity primary key,
  nokta_id bigint not null references olcum_noktasi(id) on delete cascade,
  tarih timestamptz not null default now(), eski text, yeni text, kim text, notu text
);
alter table olcum_noktasi_gecmis enable row level security;

-- 3) Vanalar ve uzak komutlar. Kullanıcı kararı: komutu YALNIZ OPERATÖR verir; saha ekiplerine verilmez.
create table if not exists izleme_vana (
  id bigint generated always as identity primary key,
  istasyon_id bigint not null references izleme_istasyon(id) on delete cascade,
  rol text not null check (rol in ('giris','cikis','tahliye')), ad text not null,
  uzaktan boolean not null default false, cihaz_id bigint references telemetri_cihaz(id),
  konum_kanal text,                                        -- limit şalterinin geldiği kanal (1 açık, 0 kapalı)
  en_cok_acik_dk int
);
alter table izleme_vana enable row level security;
create table if not exists uzak_komut (
  id bigint generated always as identity primary key,
  vana_id bigint not null references izleme_vana(id), istasyon_id bigint not null references izleme_istasyon(id),
  komut text not null check (komut in ('ac','kapat')), gerekce text not null,
  isteyen_k bigint, isteyen text not null, istendi timestamptz not null default now(),
  durum text not null default 'bekliyor' check (durum in ('bekliyor','gonderildi','uygulandi','reddedildi','zaman_asimi')),
  sonuc text not null default '', gecerlilik_sn int not null default 120, uygulandi timestamptz
);
alter table uzak_komut enable row level security;
create index if not exists uzak_komut_bekleyen on uzak_komut (vana_id) where durum in ('bekliyor','gonderildi');

-- 4) Saatlik / günlük özet: grafikler ve raporlar bundan çizilir; ham veri 25 ay sonra arşive alınabilir, özet silinmez.
create table if not exists telemetri_ozet (
  nokta_id bigint not null references olcum_noktasi(id) on delete cascade,
  periyot text not null check (periyot in ('saat','gun')), baslangic timestamptz not null,
  en_dusuk double precision, en_yuksek double precision, ortalama double precision, son double precision, sayi int not null,
  primary key (nokta_id, periyot, baslangic)
);
alter table telemetri_ozet enable row level security;

-- 5) Okuma: istasyonlar, noktalar, vanalar, son komutlar ve son p_saat saatin ölçümleri (yalnız izlenen noktalar).
--    İl geneli yükte liste ekranı için ileride telemetri_ozet + telemetri_son'a geçilir; ayrıntı paneli tek istasyonu ister.
create or replace function izleme_veri(p_token uuid, p_saat int default 168, p_istasyon_id bigint default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_bas timestamptz := now() - make_interval(hours => least(greatest(coalesce(p_saat, 168), 1), 24 * 31));
begin
  perform oturum_sahibi(p_token);
  return jsonb_build_object(
    'istasyonlar', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'ad', i.ad, 'ilce', i.ilce, 'koy', i.koy,
        'kuyuKod', (select kod from tesis where id = i.kuyu_tesis_id), 'depoKod', (select kod from tesis where id = i.depo_tesis_id),
        'kuyuTesisDbId', i.kuyu_tesis_id, 'depoTesisDbId', i.depo_tesis_id, 'geometri', i.geometri, 'hatUzunlukM', i.hat_uzunluk_m, 'hatIcCapMm', i.hat_ic_cap_mm,
        'kacakK', i.kacak_k, 'enKucukFarkM3h', i.en_kucuk_fark_m3h, 'beklemeDk', i.bekleme_dk, 'azalanYuzde', i.azalan_yuzde, 'kritikSaat', i.kritik_saat,
        'doluSinyali', i.dolu_sinyali, 'devreyeAlmaBitis', i.devreye_alma_bitis, 'beklenenDk', i.beklenen_dk, 'nufus', i.nufus, 'faturalayan', i.faturalayan) order by i.koy)
      from izleme_istasyon i where i.aktif and (p_istasyon_id is null or i.id = p_istasyon_id)), '[]'::jsonb),
    'noktalar', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'istasyonId', n.istasyon_id, 'kanal', n.kanal, 'yer', n.yer,
        'cihazKod', (select kod from telemetri_cihaz where id = n.cihaz_id), 'markaModel', n.marka_model, 'seriNo', n.seri_no, 'dogruluk', n.dogruluk,
        'olcumAlt', n.olcum_alt, 'olcumUst', n.olcum_ust, 'kalibrasyon', n.kalibrasyon, 'sonrakiKalibrasyon', n.sonraki_kalibrasyon, 'gelenKanal', n.gelen_kanal,
        'gecmis', coalesce((select jsonb_agg(jsonb_build_object('tarih', g.tarih, 'eski', g.eski, 'yeni', g.yeni, 'kim', g.kim, 'not', g.notu) order by g.tarih desc) from olcum_noktasi_gecmis g where g.nokta_id = n.id), '[]'::jsonb)))
      from olcum_noktasi n where p_istasyon_id is null or n.istasyon_id = p_istasyon_id), '[]'::jsonb),
    'vanalar', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'istasyonId', w.istasyon_id, 'rol', w.rol, 'ad', w.ad, 'uzaktan', w.uzaktan, 'enCokAcikDk', w.en_cok_acik_dk,
        'konum', case when exists (select 1 from uzak_komut u where u.vana_id = w.id and u.durum in ('bekliyor','gonderildi')) then 'arada'
                      else coalesce((select case when s.deger >= 0.5 then 'acik' else 'kapali' end from telemetri_son s where s.cihaz_id = w.cihaz_id and s.kanal = w.konum_kanal), 'bilinmiyor') end))
      from izleme_vana w where p_istasyon_id is null or w.istasyon_id = p_istasyon_id), '[]'::jsonb),
    'komutlar', coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'vanaId', u.vana_id, 'istasyonId', u.istasyon_id, 'komut', u.komut, 'gerekce', u.gerekce,
        'isteyen', u.isteyen, 'istendi', u.istendi, 'durum', u.durum, 'sonuc', u.sonuc, 'gecerlilikSn', u.gecerlilik_sn) order by u.istendi desc)
      from (select * from uzak_komut where istendi > now() - interval '30 days' and (p_istasyon_id is null or istasyon_id = p_istasyon_id) order by istendi desc limit 500) u), '[]'::jsonb),
    'olcumler', coalesce((select jsonb_agg(jsonb_build_object('istasyon_id', n.istasyon_id, 'kanal', n.kanal, 'zaman', o.zaman, 'deger', o.deger) order by o.zaman)
      from olcum_noktasi n join telemetri_olcum o on o.cihaz_id = n.cihaz_id and o.kanal = coalesce(n.gelen_kanal, n.kanal)
      where o.zaman >= v_bas and (p_istasyon_id is null or n.istasyon_id = p_istasyon_id)), '[]'::jsonb)
  );
end; $$;

-- 6) Cihaz değişimi: nokta ve geçmiş verisi kalır; değişim geçmişe yazılır. Yönetici, müdür, mühendis, operatör.
create or replace function izleme_nokta_kaydet(p_token uuid, p_id bigint, p_marka_model text, p_seri_no text, p_dogruluk double precision,
  p_olcum_alt double precision, p_olcum_ust double precision, p_kalibrasyon date, p_gelen_kanal text, p_not text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare k kullanicilar; n olcum_noktasi;
begin
  k := oturum_sahibi(p_token);
  if k.rol::text not in ('yonetici','mudur','muhendis','operator') then raise exception 'Ölçüm noktasını yalnız yönetici, müdür, mühendis veya operatör değiştirir.'; end if;
  select * into n from olcum_noktasi where id = p_id for update; if not found then raise exception 'Ölçüm noktası bulunamadı.'; end if;
  insert into olcum_noktasi_gecmis (nokta_id, eski, yeni, kim, notu) values (n.id, trim(n.marka_model || ' ' || n.seri_no), trim(coalesce(p_marka_model,'') || ' ' || coalesce(p_seri_no,'')), k.ad, p_not);
  update olcum_noktasi set marka_model = coalesce(p_marka_model, marka_model), seri_no = coalesce(p_seri_no, seri_no), dogruluk = p_dogruluk,
    olcum_alt = p_olcum_alt, olcum_ust = p_olcum_ust, kalibrasyon = p_kalibrasyon, gelen_kanal = nullif(trim(coalesce(p_gelen_kanal,'')), '') where id = n.id;
  return jsonb_build_object('ok', true);
end; $$;

-- 7) Uzak komut: YALNIZ OPERATÖR. Gerekçe zorunlu; aynı vanada bekleyen komut varken yenisi verilmez.
create or replace function izleme_komut_iste(p_token uuid, p_vana_id bigint, p_komut text, p_gerekce text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare k kullanicilar; w izleme_vana; u uzak_komut;
begin
  k := oturum_sahibi(p_token);
  if not izleme_yetkisi(k, 'vanaKomut') then raise exception 'Vana komutu yetkiniz yok (varsayılan: yalnız operatör).'; end if;
  if p_komut not in ('ac','kapat') then raise exception 'Geçersiz komut.'; end if;
  if length(trim(coalesce(p_gerekce,''))) < 5 then raise exception 'Gerekçe yazın.'; end if;
  select * into w from izleme_vana where id = p_vana_id; if not found or not w.uzaktan then raise exception 'Bu vana uzaktan kumandalı değil.'; end if;
  update uzak_komut set durum = 'zaman_asimi' where vana_id = w.id and durum in ('bekliyor','gonderildi') and istendi + make_interval(secs => gecerlilik_sn) < now();
  if exists (select 1 from uzak_komut where vana_id = w.id and durum in ('bekliyor','gonderildi')) then raise exception 'Bu vanada sonucu beklenen bir komut var.'; end if;
  insert into uzak_komut (vana_id, istasyon_id, komut, gerekce, isteyen_k, isteyen) values (w.id, w.istasyon_id, p_komut, trim(p_gerekce), k.id, k.ad) returning * into u;
  return to_jsonb(u);
end; $$;

-- 8) Sahadaki PLC/router (HTTPS kipinde) bekleyen komutlarını alır ve sonucu bildirir. MQTT kipinde aynı işi köprü yapar.
--    Süresi dolan komut verilmez; aynı komut iki kez verilmez (durum 'gonderildi' olur).
create or replace function izleme_komut_al(p_kod text, p_anahtar text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c telemetri_cihaz; r jsonb;
begin
  select * into c from telemetri_cihaz where kod = p_kod and aktif;
  if not found or c.anahtar_ozet <> encode(extensions.digest(coalesce(p_anahtar,''),'sha256'),'hex') then raise exception 'Cihaz kodu ya da anahtarı geçersiz.'; end if;
  update uzak_komut u set durum = 'zaman_asimi' from izleme_vana w where w.id = u.vana_id and w.cihaz_id = c.id and u.durum in ('bekliyor','gonderildi') and u.istendi + make_interval(secs => u.gecerlilik_sn) < now();
  with secilen as (update uzak_komut u set durum = 'gonderildi' from izleme_vana w where w.id = u.vana_id and w.cihaz_id = c.id and u.durum = 'bekliyor'
      returning u.id, u.komut, w.rol, w.konum_kanal)
    select coalesce(jsonb_agg(jsonb_build_object('id', id, 'vana', rol, 'komut', komut, 'kanal', konum_kanal)), '[]'::jsonb) into r from secilen;
  return r;
end; $$;
create or replace function izleme_komut_sonuc(p_kod text, p_anahtar text, p_komut_id bigint, p_basarili boolean, p_sonuc text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c telemetri_cihaz;
begin
  select * into c from telemetri_cihaz where kod = p_kod and aktif;
  if not found or c.anahtar_ozet <> encode(extensions.digest(coalesce(p_anahtar,''),'sha256'),'hex') then raise exception 'Cihaz kodu ya da anahtarı geçersiz.'; end if;
  update uzak_komut u set durum = case when p_basarili then 'uygulandi' else 'reddedildi' end, sonuc = left(coalesce(p_sonuc,''), 200), uygulandi = now()
    from izleme_vana w where u.id = p_komut_id and w.id = u.vana_id and w.cihaz_id = c.id and u.durum = 'gonderildi';
  return jsonb_build_object('ok', found);
end; $$;

-- 9) Özet üretimi (zamanlanmış görev): bir önceki saatin ve günün özetleri. pg_cron ile:
--    select cron.schedule('izleme-ozet', '5 * * * *', $$select izleme_ozet_uret()$$);   -- UYGULANMADI
create or replace function izleme_ozet_uret()
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into telemetri_ozet (nokta_id, periyot, baslangic, en_dusuk, en_yuksek, ortalama, son, sayi)
  select n.id, 'saat', date_trunc('hour', o.zaman), min(o.deger), max(o.deger), avg(o.deger), (array_agg(o.deger order by o.zaman desc))[1], count(*)
  from olcum_noktasi n join telemetri_olcum o on o.cihaz_id = n.cihaz_id and o.kanal = coalesce(n.gelen_kanal, n.kanal)
  where o.zaman >= date_trunc('hour', now()) - interval '1 hour' and o.zaman < date_trunc('hour', now())
  group by n.id, date_trunc('hour', o.zaman)
  on conflict (nokta_id, periyot, baslangic) do update set en_dusuk = excluded.en_dusuk, en_yuksek = excluded.en_yuksek, ortalama = excluded.ortalama, son = excluded.son, sayi = excluded.sayi;
  insert into telemetri_ozet (nokta_id, periyot, baslangic, en_dusuk, en_yuksek, ortalama, son, sayi)
  select n.id, 'gun', date_trunc('day', o.zaman), min(o.deger), max(o.deger), avg(o.deger), (array_agg(o.deger order by o.zaman desc))[1], count(*)
  from olcum_noktasi n join telemetri_olcum o on o.cihaz_id = n.cihaz_id and o.kanal = coalesce(n.gelen_kanal, n.kanal)
  where o.zaman >= date_trunc('day', now()) - interval '1 day' and o.zaman < date_trunc('day', now())
  group by n.id, date_trunc('day', o.zaman)
  on conflict (nokta_id, periyot, baslangic) do update set en_dusuk = excluded.en_dusuk, en_yuksek = excluded.en_yuksek, ortalama = excluded.ortalama, son = excluded.son, sayi = excluded.sayi;
end; $$;

-- 10) Ham veri saklama (öneri: 25 ay çevrimiçi). Silme BURADA YOK: önce aylık arşiv dosyası kurum sunucusuna alınır ve
--     doğrulanır, sonra o ayın ham satırları silinir. Bu adım kurum sunucusuna geçişte ayrıca yazılacak.

grant execute on function izleme_veri(uuid, int, bigint) to anon, authenticated;
grant execute on function izleme_nokta_kaydet(uuid, bigint, text, text, double precision, double precision, double precision, date, text, text) to anon, authenticated;
grant execute on function izleme_komut_iste(uuid, bigint, text, text) to anon, authenticated;
grant execute on function izleme_komut_al(text, text) to anon, authenticated;
grant execute on function izleme_komut_sonuc(text, text, bigint, boolean, text) to anon, authenticated;
revoke execute on function izleme_ozet_uret() from public, anon, authenticated;
