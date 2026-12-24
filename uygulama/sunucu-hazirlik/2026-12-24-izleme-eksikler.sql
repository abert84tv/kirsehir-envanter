-- 2026-12-24 canlıya uygulandı. Su izleme eksikleri: ayarlar (su kalitesi sınırları, klor hedefi, SMS bildirim kuralları, uyarı → arıza bağı),
-- tesis tanımı kaydı, abone, sayaç okuma, tarife ve fatura.
-- Önkoşul: 2026-12-24-izleme-3-bolum.sql (izleme_istasyon, izleme_yetkisi, oturum_sahibi). Geri almak için: 2026-12-24-izleme-eksikler-GERI.sql
-- Bütün tablolarda RLS açık; tablolara GRANT verilmez, erişim yalnız aşağıdaki işlevlerle. Yetkiler programdaki YETKI tablosuyla aynıdır.

-- 1) Ayarlar: anahtar başına bir JSON (sinir, klor, bildirim, arizaBag)
create table if not exists izleme_ayar (
  anahtar text primary key check (anahtar in ('sinir', 'klor', 'bildirim', 'arizaBag')),
  deger jsonb not null, degistiren text, degisti timestamptz not null default now()
);
alter table izleme_ayar enable row level security;

create or replace function izleme_ayar_oku(p_token uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform oturum_sahibi(p_token);
  return coalesce((select jsonb_object_agg(anahtar, deger) from izleme_ayar), '{}'::jsonb);
end; $$;

create or replace function izleme_ayar_kaydet(p_token uuid, p_anahtar text, p_deger jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare k kullanicilar;
begin
  k := oturum_sahibi(p_token);
  if p_anahtar in ('sinir', 'klor') and not izleme_yetkisi(k, 'klorAyar') then raise exception 'Klor ve su kalitesi ayarı yetkiniz yok.'; end if;
  if p_anahtar = 'bildirim' and not izleme_yetkisi(k, 'izlemeBildirim') then raise exception 'Bildirim ayarı yetkiniz yok.'; end if;
  if p_anahtar = 'arizaBag' and not izleme_yetkisi(k, 'arizaAc') then raise exception 'Arıza açma yetkiniz yok.'; end if;
  if p_anahtar not in ('sinir', 'klor', 'bildirim', 'arizaBag') then raise exception 'Geçersiz ayar.'; end if;
  insert into izleme_ayar (anahtar, deger, degistiren) values (p_anahtar, p_deger, k.ad)
    on conflict (anahtar) do update set deger = excluded.deger, degistiren = excluded.degistiren, degisti = now();
  return p_deger;
end; $$;

-- 2) Tesis tanımı: yeni istasyon ya da var olanın ölçüleri ve eşikleri
create or replace function izleme_istasyon_kaydet(p_token uuid, p_istasyon jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare k kullanicilar; v_id bigint := nullif(p_istasyon->>'id', '')::bigint;
begin
  k := oturum_sahibi(p_token);
  if not izleme_yetkisi(k, 'izlemeTanim') then raise exception 'Su izleme tanımı yetkiniz yok.'; end if;
  if v_id is not null and v_id > 0 and exists (select 1 from izleme_istasyon where id = v_id) then
    update izleme_istasyon set ad = coalesce(p_istasyon->>'ad', ad), ilce = p_istasyon->>'ilce', koy = p_istasyon->>'koy',
      kuyu_tesis_id = nullif(p_istasyon->>'kuyuTesisDbId', '')::bigint, depo_tesis_id = nullif(p_istasyon->>'depoTesisDbId', '')::bigint,
      geometri = p_istasyon->'geometri', hat_uzunluk_m = nullif(p_istasyon->>'hatUzunlukM', '')::double precision, hat_ic_cap_mm = nullif(p_istasyon->>'hatIcCapMm', '')::double precision,
      kacak_k = (p_istasyon->>'kacakK')::double precision, en_kucuk_fark_m3h = (p_istasyon->>'enKucukFarkM3h')::double precision, bekleme_dk = (p_istasyon->>'beklemeDk')::int,
      azalan_yuzde = (p_istasyon->>'azalanYuzde')::double precision, kritik_saat = (p_istasyon->>'kritikSaat')::double precision, dolu_sinyali = p_istasyon->>'doluSinyali',
      devreye_alma_bitis = nullif(p_istasyon->>'devreyeAlmaBitis', '')::timestamptz, beklenen_dk = (p_istasyon->>'beklenenDk')::int,
      nufus = nullif(p_istasyon->>'nufus', '')::int, faturalayan = nullif(p_istasyon->>'faturalayan', '')
    where id = v_id;
  else
    insert into izleme_istasyon (ad, ilce, koy, kuyu_tesis_id, depo_tesis_id, geometri, hat_uzunluk_m, hat_ic_cap_mm, kacak_k, en_kucuk_fark_m3h, bekleme_dk, azalan_yuzde, kritik_saat, dolu_sinyali, devreye_alma_bitis, beklenen_dk, nufus, faturalayan)
    values (coalesce(nullif(p_istasyon->>'ad', ''), (p_istasyon->>'koy') || ' içme suyu'), p_istasyon->>'ilce', p_istasyon->>'koy', nullif(p_istasyon->>'kuyuTesisDbId', '')::bigint, nullif(p_istasyon->>'depoTesisDbId', '')::bigint,
      p_istasyon->'geometri', nullif(p_istasyon->>'hatUzunlukM', '')::double precision, nullif(p_istasyon->>'hatIcCapMm', '')::double precision,
      coalesce((p_istasyon->>'kacakK')::double precision, 2), coalesce((p_istasyon->>'enKucukFarkM3h')::double precision, 0.5), coalesce((p_istasyon->>'beklemeDk')::int, 30),
      coalesce((p_istasyon->>'azalanYuzde')::double precision, 40), coalesce((p_istasyon->>'kritikSaat')::double precision, 6), coalesce(p_istasyon->>'doluSinyali', 'rf'),
      nullif(p_istasyon->>'devreyeAlmaBitis', '')::timestamptz, coalesce((p_istasyon->>'beklenenDk')::int, 15), nullif(p_istasyon->>'nufus', '')::int, nullif(p_istasyon->>'faturalayan', ''))
    returning id into v_id;
  end if;
  return jsonb_build_object('id', v_id);
end; $$;

-- 3) Abone ve sayaç
create table if not exists abone (
  id bigint generated always as identity primary key,
  abone_no text not null unique, ad text not null, ilce text not null, koy text not null,
  istasyon_id bigint references izleme_istasyon(id),
  tip text not null check (tip in ('konut','ahir','isyeri','kamu','cami')),
  sayac_no text not null, sayac_tur text not null check (sayac_tur in ('mekanik','lorawan','mbus')),
  durum text not null default 'aktif' check (durum in ('aktif','kapali')), acilis date not null default current_date
);
alter table abone enable row level security;
-- Okumalar: uzaktan okumalı sayaçta ağ geçidi (telemetri_yaz ile aynı cihaz anahtarı düzeni), mekanik sayaçta saha ekibi
create table if not exists sayac_okuma (
  id bigint generated always as identity primary key,
  abone_id bigint not null references abone(id) on delete cascade,
  zaman timestamptz not null, endeks double precision not null check (endeks >= 0),
  kaynak text not null check (kaynak in ('uzaktan','el')), okuyan text not null default ''
);
create index if not exists sayac_okuma_abone_zaman on sayac_okuma (abone_id, zaman);
alter table sayac_okuma enable row level security;
-- Tarife: kademeli; tutarlar yetkili kurulun kararıyla girilir
create table if not exists tarife (
  id bigint generated always as identity primary key,
  ad text not null, tip text not null default 'hepsi', kademeler jsonb not null, sabit_bedel numeric not null default 0, kdv_yuzde numeric,
  karar text not null, gecerlilik date not null
);
alter table tarife enable row level security;
create table if not exists fatura (
  id bigint generated always as identity primary key,
  abone_id bigint not null references abone(id), donem text not null check (donem ~ '^\d{4}-\d{2}$'),
  ilk_endeks double precision not null, son_endeks double precision not null, tuketim double precision not null, tutar numeric not null,
  tarife_id bigint references tarife(id), durum text not null default 'kesildi' check (durum in ('kesildi','odendi','iptal')),
  kesen text not null, faturalayan text not null, kesildi timestamptz not null default now(), odendi timestamptz,
  unique (abone_id, donem)
);
alter table fatura enable row level security;

create or replace function abone_veri(p_token uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare k kullanicilar;
begin
  k := oturum_sahibi(p_token);
  -- Abone adları kişisel veridir: sayfayı göremeyen rol listeyi de alamaz (kişiye özel sayfa yetkisi rolü ezer)
  if k.rol::text <> 'yonetici' and coalesce(k.sayfa_yetki ->> 'abone', case when k.rol::text in ('sef', 'izleyici', 'muhtar') then 'yok' else 'tam' end) = 'yok' then
    raise exception 'Abone bilgilerini görme yetkiniz yok.';
  end if;
  return jsonb_build_object(
    'aboneler', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'aboneNo', a.abone_no, 'ad', a.ad, 'ilce', a.ilce, 'koy', a.koy, 'istasyonId', a.istasyon_id, 'tip', a.tip, 'sayacNo', a.sayac_no, 'sayacTur', a.sayac_tur, 'durum', a.durum, 'acilis', a.acilis) order by a.koy, a.abone_no) from abone a), '[]'::jsonb),
    'okumalar', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'aboneId', o.abone_id, 'zaman', o.zaman, 'endeks', o.endeks, 'kaynak', o.kaynak, 'okuyan', o.okuyan) order by o.zaman) from sayac_okuma o where o.zaman > now() - interval '400 days'), '[]'::jsonb),
    'tarifeler', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'ad', t.ad, 'tip', t.tip, 'kademeler', t.kademeler, 'sabitBedel', t.sabit_bedel, 'kdvYuzde', t.kdv_yuzde, 'karar', t.karar, 'gecerlilik', t.gecerlilik, 'deneme', false)) from tarife t), '[]'::jsonb),
    'faturalar', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'aboneId', f.abone_id, 'donem', f.donem, 'ilkEndeks', f.ilk_endeks, 'sonEndeks', f.son_endeks, 'tuketim', f.tuketim, 'tutar', f.tutar, 'tarifeId', f.tarife_id, 'durum', f.durum, 'kesen', f.kesen, 'faturalayan', f.faturalayan, 'kesildi', f.kesildi, 'odendi', f.odendi)) from fatura f where f.kesildi > now() - interval '25 months'), '[]'::jsonb));
end; $$;

-- Tek giriş: abone, okuma, tarifeler, fatura (kesme / ödendi / iptal)
create or replace function abone_islem(p_token uuid, p_islem text, p_veri jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare k kullanicilar; f jsonb; v_istasyon izleme_istasyon;
begin
  k := oturum_sahibi(p_token);
  if p_islem = 'abone' then
    if not izleme_yetkisi(k, 'aboneYonet') then raise exception 'Abone kaydı yetkiniz yok.'; end if;
    insert into abone (abone_no, ad, ilce, koy, istasyon_id, tip, sayac_no, sayac_tur, durum)
      values (p_veri->>'aboneNo', p_veri->>'ad', p_veri->>'ilce', p_veri->>'koy', nullif(p_veri->>'istasyonId', '')::bigint, p_veri->>'tip', p_veri->>'sayacNo', p_veri->>'sayacTur', coalesce(p_veri->>'durum', 'aktif'))
      on conflict (abone_no) do update set ad = excluded.ad, ilce = excluded.ilce, koy = excluded.koy, istasyon_id = excluded.istasyon_id, tip = excluded.tip, sayac_no = excluded.sayac_no, sayac_tur = excluded.sayac_tur, durum = excluded.durum;
  elsif p_islem = 'okuma' then
    if not izleme_yetkisi(k, 'aboneYonet') then raise exception 'Okuma girme yetkiniz yok.'; end if;
    insert into sayac_okuma (abone_id, zaman, endeks, kaynak, okuyan) values ((p_veri->>'aboneId')::bigint, now(), (p_veri->>'endeks')::double precision, 'el', k.ad);
  elsif p_islem = 'tarifeler' then
    if not izleme_yetkisi(k, 'faturaKes') then raise exception 'Tarife yetkiniz yok.'; end if;
    if length(trim(coalesce(p_veri->>'karar', ''))) < 3 then raise exception 'Tarifenin karar bilgisi gerekli.'; end if;
    insert into tarife (ad, tip, kademeler, sabit_bedel, kdv_yuzde, karar, gecerlilik)
      values (p_veri->>'ad', coalesce(p_veri->>'tip', 'hepsi'), p_veri->'kademeler', coalesce((p_veri->>'sabitBedel')::numeric, 0), nullif(p_veri->>'kdvYuzde', '')::numeric, p_veri->>'karar', (p_veri->>'gecerlilik')::date);
  elsif p_islem = 'fatura' and p_veri ? 'faturalar' then
    if not izleme_yetkisi(k, 'faturaKes') then raise exception 'Fatura kesme yetkiniz yok.'; end if;
    for f in select * from jsonb_array_elements(p_veri->'faturalar') loop
      select i.* into v_istasyon from abone a join izleme_istasyon i on i.id = a.istasyon_id where a.id = (f->>'aboneId')::bigint;
      if v_istasyon.faturalayan is null then raise exception 'Faturayı kesen seçilmemiş köy var.'; end if;
      insert into fatura (abone_id, donem, ilk_endeks, son_endeks, tuketim, tutar, tarife_id, kesen, faturalayan)
        values ((f->>'aboneId')::bigint, p_veri->>'donem', (f->>'ilkEndeks')::double precision, (f->>'sonEndeks')::double precision, (f->>'tuketim')::double precision, (f->>'tutar')::numeric, (f->>'tarifeId')::bigint, k.ad, v_istasyon.faturalayan)
        on conflict (abone_id, donem) do nothing;
    end loop;
  elsif p_islem = 'fatura' then
    if p_veri->>'durum' = 'odendi' and not izleme_yetkisi(k, 'tahsilat') then raise exception 'Ödeme işleme yetkiniz yok.'; end if;
    if p_veri->>'durum' = 'iptal' and not izleme_yetkisi(k, 'faturaKes') then raise exception 'Fatura iptal yetkiniz yok.'; end if;
    update fatura set durum = p_veri->>'durum', odendi = case when p_veri->>'durum' = 'odendi' then now() end where id = (p_veri->>'id')::bigint;
  else raise exception 'Geçersiz işlem.'; end if;
  return jsonb_build_object('ok', true);
end; $$;

grant execute on function izleme_ayar_oku(uuid) to anon, authenticated;
grant execute on function izleme_ayar_kaydet(uuid, text, jsonb) to anon, authenticated;
grant execute on function izleme_istasyon_kaydet(uuid, jsonb) to anon, authenticated;
grant execute on function abone_veri(uuid) to anon, authenticated;
grant execute on function abone_islem(uuid, text, jsonb) to anon, authenticated;
