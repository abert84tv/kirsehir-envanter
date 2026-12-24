# Sunucu hazırlıkları (UYGULANMADI)
Bu klasördeki dosyalar canlı veritabanına **uygulanmadı** ve sunucuya **yayınlanmadı**. Yeni arayüz canlıya alınırken birlikte gözden geçirilecek.

| Dosya | Ne yapar |
|---|---|
| `2026-12-24-muhtar-ve-mesaj.sql` | "muhtar" rolü; muhtar hesabı bütün kurum işlevlerine kapalı (oturum_sahibi), yalnız kendi talebini açar ve görür. **Hiçbir yerde çalıştırılıp denenmedi** — önce deneme veritabanında denenmeli |
| `2026-12-24-muhtar-ve-mesaj-GERI.sql` | Yukarıdakini geri alır |
| `2026-12-24-izleme-3-bolum.sql` | 3. bölüm (kuyu-depo uzaktan izleme): istasyon, ölçüm noktası, vana, uzak komut (yalnız operatör), saatlik/günlük özet tabloları ve işlevleri |
| `2026-12-24-izleme-3-bolum-GERI.sql` | Yukarıdakini geri alır; mevcut telemetri verisine dokunmaz |
| `2026-12-24-izleme-eksikler.sql` | Su izleme ayarları (kalite sınırı, klor hedefi, SMS kuralları, uyarı → arıza), tesis tanımı kaydı, abone, sayaç okuma, tarife ve fatura; yetkiler `izleme_yetkisi` ile |
| `2026-12-24-izleme-eksikler-GERI.sql` | Yukarıdakini geri alır |
| `mesaj-gonder/index.ts` | Talep sahibine bekleyen bilgi mesajlarını SMS (Netgsm) ya da WhatsApp Business ile gönderen sunucu işlevi |

Bugün canlıda değişiklik gerekmeden çalışanlar: talep kanal/tip/mesaj izni kaydı (talep listesi JSON), muhtar rehberi (`muhtar` anahtarı zaten var),
herkese açık bildirim formu (`basvuru_ekle`, `basvuru_durum` zaten var), bilgi mesajı ayarları (`modul.mesaj`).
Mesajların gerçekten gitmesi için kurumun bir SMS/WhatsApp sağlayıcısıyla sözleşmesi ve gizli anahtarların Supabase'e girilmesi gerekir (ücretli hizmet).
