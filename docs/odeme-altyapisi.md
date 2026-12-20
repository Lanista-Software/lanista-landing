# Ödeme altyapısı: devir dokümanı

_Son güncelleme: 19 Kasım 2026. Ödeme işine başlayan her oturum önce bu dosyayı, sonra `docs/CHECKLIST.md` dosyasını okur. Bu dosyayı güncel tutun._

## 0. Önce okunacaklar
| Dosya | Neden |
|---|---|
| `CLAUDE.md` | Mimari (Astro, Contentrain, sabit metin yasağı, erişilebilirlik kuralları) |
| `docs/CHECKLIST.md` | Açık işler; her adımda işaretlenir |
| `docs/iyzico-gereksinimleri.md` | iyzico başvuru şartları ve mevzuat (MSY, ETHS, Abonelik Yön., KVKK) |
| `docs/urunler-ve-iyzico-brief.md` §2–4 | İş modeli, fiyatlandırma, Aşama A/B |
| `docs/kararlar-arama-verisi.md` §B | Fiyat kararı ve rakip fiyatları |
| `docs/illustration-style.md` | Yeni sayfa ya da görsel eklenecekse stil |

**Kurallar**
- Kullanıcıya görünen hiçbir metin kodda yazılmaz. Metinler Contentrain'de durur: `ui` sözlüğü (TR + EN) ya da ilgili model.
- `.contentrain/` dosyaları yalnız Contentrain MCP araçlarıyla değiştirilir. Kurallar `.claude/rules/contentrain-essentials.md` dosyasında.
- **Landing'de ödeme kodu yoktur (karar, 2026-11-19).** Sözleşme onayları, ödeme, abonelik, fatura ve kurulum talebi her ürünün kendi backend'inde kurgulanır. Landing yalnız ürünü tanıtır ve "Satın al" ile ürünün satın alma sayfasına yönlendirir.
- **Tek istisna: kontör sayfası `/kontor/` (2026-12-15, iş 225).**
  - Panel hesabı olmayan alıcı Turkcell e-Şirket kontörünü buradan alır. Sayfa yalnız formu barındırır: paketler `GET https://api.lanista.com.tr/public/kontor/packages` ile canlı okunur, sipariş `POST …/public/kontor/checkout` ile açılır.
  - Fiyat, indirim, Turnstile, hız sınırı, onay sürümleri ve "VKN panelde kayıtlı" (`use_panel`) denetimini Lanista Merkezi yapar. Fatura da merkezde kesilir.
  - **Ödeme iyzico'nun kendi sayfasında:** merkez `paymentPageUrl` döndürür (yalnız `https://*.iyzipay.com`), sayfa oraya yönlendirir. Kart verisi ve iyzico betiği landing'e değmez (PCI SAQ A); landing'de iyzico HTML'i gömülmez.
  - **Dönüş:** `/kontor/?durum=…&siparis=kd-…`. `durum` parametresine güvenilmez; sonuç `GET /public/kontor/orders/:id` ile merkezden okunur (yalnız `{status, loaded}`, hız sınırlı). Okunamazsa "sonucu e-postayla bildireceğiz" yazar.
  - **Onaylar** (dördü de zorunlu, işaretsiz başlar):
    - Ön Bilgilendirme Formu ve Mesafeli Satış Sözleşmesi (sürüm: `mesafeli-satis` `last_updated`);
    - ticari/mesleki amaç beyanı;
    - cayma hakkı istisnası (MSY md. 15/1-ğ);
    - KVKK aydınlatma (sürüm: `kvkk` `last_updated`).
  - **Onayların tutulduğu yer:** KVKK sürümü ve zamanı `kontor_customers.kvkk_version`/`kvkk_at`'te. Sipariş başına `kontor_customer_orders`'ta (merkez göçü 0050, lanista-platform #565): mesafeli satış ve ön bilgilendirme sürümleri (`contract_version`, `preinfo_version`), üç onayın zamanı (`contract_at`, `business_purpose_at`, `waiver_at`), KVKK onayı (`kvkk_version`, `kvkk_at`) ve alıcının anlık görüntüsü (`buyer_json`). Müşteri kaydı (`kontor_customers`) yalnız ödeme alınınca güncellenir; fatura alıcısı siparişten okunur.
  - **Sözleşme sürümü merkezde sabittir** (`hub/src/kontorSales.ts › KONTOR_DOCUMENT_VERSIONS`): `mesafeli-satis` ya da `on-bilgilendirme` metni değişince (`last_updated`) bu değerler aynı yayında güncellenir. Uyuşmazsa merkez `documents_changed` (409) döner ve satış durur.
  - VKN/TCKN denetim haneleri hem formda hem merkezde denetlenir (`src/lib/kontor.ts › isValidTaxIdChecksum`, merkezdeki kopyası `app/utils/validation.ts`).
  - Merkezde Turkcell dağıtıcı anahtarı (`TURKCELL_DISTRIBUTOR_API_KEY`) yoksa satış kapalıdır: otomatik yükleme olmadan sözleşmedeki "en geç 1 saat" tutulamaz. Kontöre özgü hükümler: mesafeli satış sözleşmesi Madde 14, ön bilgilendirme §14.
  - **CORS:** yalnız merkezin `KONTOR_LANDING_ORIGINS` listesindeki adreslere açık; önizleme adresinden form çalışmaz.
  - **Kontör kartları:** Türkçe kartların `checkout_url` değeri `https://lanista.com.tr/kontor/?paket=K…`. İngilizce kartlarda bağlantı yok (sayfa yalnız Türkçe; "bize yazın"). "100.000 kontörün üzeri" kartı "bize yazın" olarak kalır.
  - **GA:** kontör sayfasında yüklenmez (`data-no-analytics`; sipariş parametresi).
  - **Ortam:**
    - `PUBLIC_LANISTA_API` (varsayılan api.lanista.com.tr);
    - `PUBLIC_KONTOR_TURNSTILE_SITE_KEY` (merkezin `TURNSTILE_SECRET` çiftinin site anahtarı). **Geri düşüş yok:** anahtar yoksa sayfa "satış kapalı" gösterir.

## 1. Mimari
| Katman | Görev |
|---|---|
| **Landing (bu repo)** | Ürün ve fiyat vitrini, yasal metinler, iyzico logo bandı, iletişim ve demo formları. Paket kartındaki "Satın al" → `plans.checkout_url` |
| **Ürün backend'i** (ör. Hesap Takip) | ÖBF + MSS gösterimi ve işaretsiz onay kutuları, iyzico ödeme / abonelik, ödeme doğrulama ve webhook, e-Arşiv fatura, sipariş teyit e-postası, kurulum ve yenileme |

`plans.checkout_url` boşsa kartta "Satın almak için yazın" görünür ve ürün sayfasındaki forma gider.

## 2. Landing'de durum
- **Satıcı:** LANİSTA YAZILIM SAN. VE TİC. LTD. ŞTİ. (VKN 6081185221, MERSİS 0608118522100001). Bilgiler Contentrain `company` singleton'ında.
- **iyzico hesabı:** contentrain.io için açılmış bir üye işyeri hesabı var. Hesabın **Lanista Ltd. Şti.** unvanına kayıtlı olduğu panelden teyit edilmeli; değilse Lanista adına başvuru gerekir. Başvuruda bildirilecek site ve ürünlerin satın alma sayfalarının alan adları birlikte değerlendirilmeli.
- **Sitede hazır olanlar (iyzico kontrol listesi)**

| Şart | Nerede |
|---|---|
| Ürünler ve TL fiyatları | `/urunler/hesap-takip/#paketler` |
| İletişim başlığı (unvan, MERSİS, adres, telefon, e-posta, meslek odası) | `/iletisim/`, footer |
| Gizlilik politikası | `/yasal/gizlilik/` |
| Mesafeli satış sözleşmesi | `/yasal/mesafeli-satis/` |
| Ön bilgilendirme formu | `/yasal/on-bilgilendirme/` |
| Teslimat, iade ve iptal | `/yasal/teslimat-ve-iade/` |
| KVKK aydınlatma metni | `/yasal/kvkk/` |
| Çerez politikası + onay bandı | `/yasal/cerez-politikasi/`; GA yalnız onayla yüklenir |
| İşlem rehberi | `/yasal/islem-rehberi/` |
| Hakkımızda | `/hakkimizda/` |
| iyzico ile Öde + kart logoları | Footer (resmi paket, `company.payment_logo_band`) |
| SSL | Netlify, HTTPS |

- **Açık işler**
  - **Yasal metinler eski akışı anlatıyor:** "sitedeki onay sayfası", "iyzico ödeme linki" ve "kendiliğinden yenilenmez, otomatik çekim yok" ifadeleri. Ürün backend'indeki akış ve abonelik koşulları netleşince güncellenip hukukçuya onaylatılacak (MSS 4.x, 6.4, 7.2, son bölüm; ÖBF; teslimat-iade; işlem rehberi; çerez; KVKK; hakkımızda; `plans.note`).
  - **KEP adresi** (`company.kep`): yok.
  - **ETBİS kaydı:** satışa başlamadan önce.
  - **`plans.checkout_url`:** ürün backend'indeki satın alma sayfası hazır olunca girilecek.
  - **SMS paketi fiyatı:** yok.

## 3. Veri modelleri (Contentrain)
**`plans`** (koleksiyon, TR + EN)

| Alan | Tip | Not |
|---|---|---|
| `name` | string | Paket adı |
| `product` | relation → products | |
| `billing` | one_time / yearly / monthly | |
| `price_try` | decimal | **KDV dahil** (5 Ara 2026'dan beri) |
| `vat_rate` | percent | Varsayılan 20 |
| `includes` | string[] | |
| `note` | text | Yenileme / güncelleme notu |
| `checkout_url` | url | Ürünün kendi satın alma sayfası; boşsa forma gider |
| `featured` | boolean | |
| `order` | integer | |

Mevcut kayıtlar: fiyatların tek kaynağı Lanista `.internal/urun-matrisi.md` (KDV dahil); başka belgedeki rakam kullanılmaz. Özet (8 Ara 2026):

| Ürün | Temel | e-Faturalı | Not |
|---|---|---|---|
| e-Fatura portalı | — | Abonelik yok | Portal dahil kontör paketleri (aşağıda), 2 kullanıcı |
| Ön Muhasebe | 6.300 TL / yıl | 9.900 TL / yıl | 300 kontör, 5 kullanıcı |
| Yedek Parça | 8.700 TL / yıl | 12.300 TL / yıl | Kendi sunucusunda: 30.000 TL + 9.000 TL / yıl |
| Nalbur | 9.900 TL / yıl | 13.500 TL / yıl | |
| Oto Servis | 10.800 TL / yıl | 14.400 TL / yıl | Usta kullanıcı sayısına girmez |

Eklentiler (yıllık, kurulum başına): Ön Muhasebe 3.600 · Şube ve Depo 3.600 · Stok 1.800 · Tezgâh 1.800 · Ek kullanıcı 720. Eklentiler ve SMS fiyatsız `plans` satırı olarak (kartların altında "Ad: not") gösterilir.
Kontör (12 ay geçerli): 100 = 480 · 250 = 1.100 · 500 = 1.900 · 1.000 = 3.000 · 2.500 = 6.500 · 5.000 = 11.500 · 10.000 = 21.000 · 20.000 = 34.000 · 50.000 = 70.000 · 100.000 = 120.000; üzeri teklifle.
Portal dahil kontör (e-Fatura portalı, 12 ay geçerli; "Satın al" → `app.lanista.com.tr/panel/kayit?urun=efatura&paket=P<kontör>`): 100 = 1.000 · 250 = 2.000 · 500 = 3.400 · 1.000 = 4.900 · 2.500 = 9.000 · 5.000 = 14.000 · 10.000 = 24.000 · 20.000 = 37.000. Portal müşterisi kontörü panelden alır; landing'in kimliksiz kontör satışı yalnız sadece-kontör listesidir.
SMS: modül 1.800 TL tek seferlik (1.000 SMS hediye); 1.000 = 420 · 3.000 = 1.050 · 5.000 = 1.260 · 10.000 = 2.300.

**`legal-pages`** (doküman, markdown): `{{kep}}`, `{{kurulum_suresi}}` build sırasında doldurulur. `{{urun}}`, `{{paket}}`, `{{tutar}}` landing'de genel ifadeyle gösterilir; siparişe özel değerleri ürün backend'i kendi ÖBF/MSS ekranında doldurur.

## 4. Ürün backend'i için notlar (landing dışı)
Bu maddeler ürün backend'ini kuracak oturumlar içindir.
- **Sipariş öncesi (MSY md.5–8):** ÖBF ve MSS siparişe özel (ürün, paket, KDV dahil tutar) gösterilir; işaretsiz ayrı onay kutuları; buton metni "Onayla ve ödemeye geç" ya da eşdeğeri; hizmetin hemen başlatılması için ayrı onay (md.15/1-h).
- **Ödeme:** iyzico Checkout Form ya da Abonelik API. Sepet sunucuda kurulur, fiyat istemciden alınmaz; sonuç iyzico'dan sorgulanarak doğrulanır; webhook imzası doğrulanır ve işlem kimliğiyle idempotent çalışılır.
- **Abonelik (hukuki kısıt):** Belirli süreli tüketici sözleşmesi kendiliğinden uzatılamaz (Abonelik Yön. md.13). Otomatik çekim, belirsiz süreli ve her an iptal edilebilir abonelik olarak kurulmalı; iptal eden ödediği dönemin sonuna kadar kullanır. Metinler hukukçuya onaylatılmalı.
- **Sonrası:** e-Arşiv fatura, sipariş teyit e-postası (ÖBF + MSS ekli; ETHS Yön. md.9), `company.setup_days` iş günü içinde kurulum, ödenmeyen abonelikte askıya alma.
- **Gizli anahtarlar** yalnız ürün backend'inde durur; landing'e iyzico anahtarı konmaz.

## 5. Dosya haritası (landing)
| Dosya | Görev |
|---|---|
| `src/components/PlanCard.astro` | Paket kartı; `checkout_url` varsa "Satın al" oraya gider |
| `src/scripts/studio-forms.ts` | Studio public forms istemcisi (`leads`: contact, demo, quote, waitlist) |
| `src/lib/legal.ts` | Yasal markdown render ve token doldurma |
| `src/lib/money.ts` | TL biçimi |
| `src/lib/company.ts` | `company` singleton'ı |

**Ortam değişkenleri:** `PUBLIC_CONTENTRAIN_PROJECT_ID`, `PUBLIC_CONTENTRAIN_STUDIO_URL` (formlar), `STUDIO_CDN_KEY` (yalnız build).

_Not: Landing'deki `/odeme/` ön onay sayfası 2026-11-19'da kaldırıldı (git geçmişinde `src/views/CheckoutPage.astro`, `src/scripts/checkout.ts`); ürün backend'i kendi onay ekranını kurarken referans alınabilir. `leads.type` içindeki `order` seçeneği eski kayıtlar için duruyor._

## 6. Kaynaklar
- iyzico başvuru koşulları: https://www.iyzico.com/destek/yardim-merkezi/basvuru/basvuru-olusturma
- iyzico geliştirici dokümanları: https://docs.iyzico.com (Checkout Form, Abonelik, Webhook, Sandbox)
- iyzico logo paketi: https://docs.iyzico.com/ek-bilgiler/iyzico-logo-paketi
- Contentrain Studio formları: https://docs.contentrain.io/guide/forms
