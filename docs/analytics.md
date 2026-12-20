# Analytics (GA4)

- Ölçüm kimliği: `G-K7HYYT7SYM`, mülk `p252432555` ("Lanista yeni mülk").
- Panel: https://analytics.google.com/analytics/web/#/a182648914p252432555/reports/intelligenthome
- Yükleme: `src/components/CookieConsent.astro`, yalnızca çerez onayından sonra (KVKK). Reddeden ziyaretçi sayılmaz.

## Sitenin gönderdiği olaylar

| Olay | Ne zaman | Parametreler |
|------|----------|--------------|
| `generate_lead` | Form başarıyla gönderildi | `form_type` (contact / demo / quote / waitlist), `product` (e-Dönüşüm formu: `e-donusum`) |
| `plan_click` | Paket kartındaki "Satın al" / "Panelden alın" / "Satın almak için yazın" | `product`, `plan_name`, `billing`, `destination` (checkout / panel / contact) |
| `cta_click` | Ana butonlar | `cta_name`, ürün sayfasında `product` |
| `contact_click` | Telefon, e-posta, WhatsApp linki | `method` (phone / email / whatsapp) |
| `faq_toggled` | SSS sorusu açıldı/kapandı | `faq_title` |
| `language_changed` | Dil seçici | `language` |
| `section_viewed` | Ana sayfada bölüm göründü | `section_id` |

Ürün slug'ları 2026-11-25'te değişti: `hesap-takip` → `yedek-parca`, `nalbur-takip` → `nalbur` (raporlarda eski değerler eski tarihlerde kalır). Yeni `cta_name` değerleri: `menu_product`, `menu_featured` (header menüsü), `product_early_access` (erken erişim butonu).

`cta_name` değerleri: `hero_primary`, `hero_secondary`, `header_contact`, `header_login` (panel girişi), `header_signup` (panel kaydı, 14 gün deneme), `home_services`, `home_process`, `local_contact`, `cta_block`, `product_demo`, `product_waitlist`, `product_prices`, `see_live_project`, `solution_form` (e-Dönüşüm sayfasındaki "maliyet analizi" butonu, `product=e-donusum`), `guide_card` (rehber kartı, `product`=rehber slug'ı), `guide_cta` (rehber sonundaki maliyet analizi butonu), `guide_cta_top` (rehber özetinin altındaki maliyet analizi butonu, 2026-12-01), `guide_product` (rehberden Lanista e-Fatura ürün sayfasına link), `product_guide` (ürün sayfasındaki rehber kartı, `product`=rehber slug'ı).

Her sayfa görüntülemede ayrıca:
- `content_group`: home, product, service, works, process, contact, legal, local, solution (/e-donusum/), guide (/rehber/), company, not_found
- `site_language`: tr / en

GA'nın kendi ölçtükleri (geliştirilmiş ölçüm): sayfa görüntüleme, kaydırma, giden tıklama, site içi arama, dosya indirme.

## Panel ayarları

Durum (2026-11-29): 1–3 numaralı adımlar Admin API ile yapıldı (önemli etkinlikler, 11 özel boyut, 14 ay saklama); 4 (Search Console bağlantısı) kullanıcı tarafından panelden yapıldı. 5 isteğe bağlı, yapılmadı.

API erişimi (2026-12-08'den beri): veriyi `Lanista/.internal/scripts/analytics-rapor.mjs` çeker. Repo dışında duran, bağımlılıksız bir Node script'i; ayrı bir servis hesabının anahtarıyla token alır, gcloud oturumu ya da tarayıcı girişi gerekmez. Anahtar ve ayarlar `.internal` altında durur; repoya girmez, sohbete yazdırılmaz.

Servis hesabı GA4 mülkünde "Görüntüleyen", Search Console'da (`sc-domain:lanista.com.tr`) "Kısıtlı" kullanıcıdır; yalnızca okur (`analytics.readonly`, `webmasters.readonly`). Panel ayarı değiştirmek (özel boyut, önemli etkinlik) bu hesapla yapılamaz, panelden elle yapılır.

Eski yol kaldırıldı: `ga-admin@lanista-parca-katalog` servis hesabı, proje silindiği için yok; `scripts/rapor.sh` bu yüzden silindi.

### Hızlı durum raporu

`Lanista` klasöründen:

```sh
node .internal/scripts/analytics-rapor.mjs            # son 7 gün, Markdown özet
node .internal/scripts/analytics-rapor.mjs --days 28  # başka dönem
node .internal/scripts/analytics-rapor.mjs --json     # ham veri
```

Çıktı: GA4 (oturum, kullanıcı, etkileşim, önemli etkinlik; günlük, kanal, kaynak, sayfa, olay) ve Search Console (toplam ve önceki dönem, günlük, sorgu, sayfa). Search Console verisi 2–3 gün gecikmeli geldiği için dönem otomatik geri kaydırılır. Sorgu ve sayfa listeleri tıklamaya göre ilk 15 satırdır; gösterime göre daha uzun liste gerekirse script'teki `rowLimit` geçici olarak artırılır.

GA yalnızca çerez onayı veren ziyaretçileri sayar; Search Console organik tıklamaları GA'daki organik oturumlardan yüksek görünür, bu beklenen durumdur.

### Yapılacaklar listesi

1. **Önemli etkinlikler** (Yönetici → Veri görünümü → Etkinlikler): `generate_lead` ve `plan_click` önemli etkinlik olarak işaretlenir. `generate_lead` henüz listede yoksa ilk form gönderiminden sonra çıkar ya da Yönetici → Önemli etkinlikler → "Yeni önemli etkinlik" ile adı yazılarak eklenir.
2. **Özel boyutlar** (Yönetici → Veri görünümü → Özel tanımlar → Özel boyut oluştur). Kapsam: Etkinlik.

   | Boyut adı | Etkinlik parametresi |
   |-----------|----------------------|
   | Buton | `cta_name` |
   | Ürün | `product` |
   | Paket | `plan_name` |
   | Paket yönü | `destination` |
   | Form türü | `form_type` |
   | İletişim yolu | `method` |
   | SSS sorusu | `faq_title` |
   | Bölüm | `section_id` |
   | Site dili | `site_language` |
   | Ödeme tipi | `billing` |
   | Seçilen dil | `language` |

   Boyutlar oluşturulduktan sonraki verilere uygulanır; geriye dönük çalışmaz.
3. **Veri saklama** (Yönetici → Veri toplama ve değişiklik → Veri saklama): 14 ay.
4. **Search Console bağlantısı** (Yönetici → Ürün bağlantıları → Search Console): arama sorguları GA raporlarında görünür.
5. **Dahili trafik:** Sabit IP olmadığı için IP kuralı yok. Ekip cihazlarında herhangi bir sayfa bir kez `?dahili=1` ile açılır (geri almak: `?dahili=0`); o tarayıcının GA isabetleri `traffic_type=internal` alır. Panelde Yönetici → Veri filtreleri → "Internal Traffic" filtresi **Etkin** yapılır (2026-12-01).

## Okunacak raporlar

- **Kaç talep geldi, nereden:** Raporlar → Etkileşim → Önemli etkinlikler → `generate_lead`, ikincil boyut "Oturum kaynağı/aracı".
- **Hangi sayfa grubu ilgi görüyor:** Raporlar → Etkileşim → Sayfalar ve ekranlar, birincil boyut "İçerik grubu".
- **Hangi buton tıklanıyor:** Raporlar → Etkileşim → Etkinlikler → `cta_click`, "Buton" boyutu.
- **Paket ilgisi:** Etkinlikler → `plan_click`, "Ürün" ve "Paket" boyutları.
- **Huni:** Keşfet → Dönüşüm hunisi keşfi: `page_view` (content_group = product) → `cta_click` / `plan_click` → `generate_lead`.
