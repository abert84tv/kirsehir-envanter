-- 2026-12-24 aktarımını geri alır. Aktarım SQL'i koordinat listesi içerdiği için depoya konmadı
-- (kaynak: kurumdaki ISU_ISUDEPO.kml ve ISU_MEMBA.kml dosyaları).
-- Aktarılan tesis kayıtları `kaynak` alanından tanınır; sonradan üzerinde çalışılan (güncellenen,
-- fotoğraf, arıza, hat ya da not eklenen) kayıtlar silinmez.
update tesis t set silindi = now(), surum = t.surum + 1
 where t.kaynak = 'ISU aktarımı · 2026-12-24' and t.silindi is null
   and t.guncelleyen_k is null
   and not exists (select 1 from ariza a where a.tesis_id = t.id)
   and not exists (select 1 from hat h where h.tesis_id = t.id)
   and not exists (select 1 from foto f where f.tesis_id = t.id)
   and not exists (select 1 from saha_notu n where n.tesis_id = t.id)
   and not exists (select 1 from deneme d where d.tesis_id = t.id)
   and not exists (select 1 from is_emirleri i where i.tesis_id = t.id)
   and not exists (select 1 from telemetri_cihaz c where c.tesis_id = t.id);

-- Deneme malzemesi ve stoğu: katalog anahtarı aktarımdan önce yoktu, ambar eski hâline döner
-- (aktarımdan sonra gerçek ambar hareketi girildiyse bu iki satır çalıştırılmamalı).
-- delete from kurum_veri where anahtar = 'malzeme';
-- update kurum_veri k set veri = y.veri, surum = k.surum + 1 from yedek.kurum_veri_20261224 y where k.anahtar = 'ambar' and y.anahtar = 'ambar';
