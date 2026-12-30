# Senden gerekenler — Galactic Archives

**Güncelleme:** 2026-12-30 · **Canlı:** https://galactic-archives.kutluhangil.dev

Yalnız **senin** yapacağın ya da karar vereceğin, henüz yapılmamış işler. Biten madde bu
dosyadan silinir. Kod tarafında açık kalanlar `roadmap.md` içinde.

## Sıra

1. Gerçek ekranda gözle kontrol (bölüm 1).
2. `.dmg` imzalama secret'ları — masaüstü sürümü dağıtacaksan (bölüm 2).
3. Küçük isteğe bağlı kararlar — acelesi yok (bölüm 3).

---

## 1. Gerçek ekranda gözle kontrol (yaklaşık 10 dk)

**Neden:** Grafik değişiklikleri yazılımsal WebGL ile ekran görüntüsü alınarak kontrol edildi;
gerçek GPU'da, Safari'de ve telefonda görülmedi.

**Adres:** https://galactic-archives.kutluhangil.dev (veya yerelde `cd app && npm run dev`):

| Sayfa | Neye bakacaksın |
|---|---|
| `/planet/corellia` | Gece tarafında şehir ışıkları; terminatörde parlayan şerit **olmamalı** |
| `/planet/naboo` | Gece tarafında sıcak tonlu yerleşim ışıkları, okyanuslar karanlık |
| `/planet/geonosis` | Halkanın gezegene, gezegenin halkaya gölgesi |
| `/planet/mustafar` | Atmosferin alttan kızıl parlaması |
| `/planet/tatooine` | Fareyle sürükleyip güneşi kadraja al → lens parlaması; gezegen önüne girince sönmeli |
| `/galaxy` | Altta HoloNet bandı (›, ❚❚ düğmeleri), harita lejantı, etiketlerde ⚔ işaretleri, dönem değişince güncelleniyor mu |
| `/holocron` | 15 savaş kartının tamamının görseli temiz görünüyor mu |
| Araçlar → Sabacc / Ödül Panosu | Fareyle tıklanabiliyor mu, "Dünyaya git" doğru gezegene uçuruyor mu |
| Ayarlar → **Ortam sesi** aç → bir gezegene git | Ses rahatsız edici mi, gezegen değişince geçiş yumuşak mı |
| Telefon (veya tarayıcıda mobil görünüm) | HoloNet bandı başka öğelerle çakışıyor mu |

---

## 2. `.dmg` imzalama + notarization (yalnız masaüstü sürüm dağıtılacaksa)

`app/src-tauri/tauri.conf.json` (`hardenedRuntime`, `Entitlements.plist`) ve
`.github/workflows/desktop.yml` zaten hazır. Eksik olan tek şey GitHub repo secret'ları
(şu an hiçbiri tanımlı değil; bu yüzden alınan `.dmg` imzasız olur).

GitHub → repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**:

| Secret adı | Değeri |
|---|---|
| `APPLE_CERTIFICATE` | Developer ID Application `.p12` dosyasının base64'ü (`base64 -i sertifika.p12 \| pbcopy`) |
| `APPLE_CERTIFICATE_PASSWORD` | `.p12` dışa aktarma parolası |
| `APPLE_ID` | Apple Kimliği e-postan |
| `APPLE_PASSWORD` | Uygulamaya özel parola (`xxxx-xxxx-xxxx-xxxx`) |
| `APPLE_TEAM_ID` | 10 karakterlik Apple Team ID |

**Not:** Secret'ları sohbete, repoya veya `.env` dosyasına yazma. Secret'lar eklendikten sonra
`v*` etiketi atıldığında `desktop.yml` imzalı ve notarized `.dmg` üretir.

Doğrulama (kurulum sonrası):
```bash
codesign -dv --verbose=4 /Applications/Galactic\ Archives.app
spctl -a -vvv -t install /Applications/Galactic\ Archives.app
```

---

## 3. Küçük isteğe bağlı kararlar (acelesi yok)

- **Jedha olayı:** zaman çizelgesine "Jedha Şehri'nin yok edilişi" (0 BBY) eklenmedi; kaynak
  makalenin adı netleşmedi. İstersen doğrulayıp eklerim.
- **Sabacc'a bahis:** şu an yalnız kazanma/kaybetme sayısı tutuluyor. Kredi + bahis istersen söyle.
- **Yeni megayapı:** arşive yeni bir istasyon/megayapı istiyorsan hangisi olduğunu söyle.
- **Üçüncü dil:** istersen hangi dil olduğunu söyle; o zaman `i18next`'e geçişi değerlendiririm.
- **`security.yml`:** `CLAUDE_API_KEY` yoksa otomatik atlıyor ve yalnız PR'da çalışıyor; kullanmayacaksan
  tamamen silinebilir.
- **Kanon nöbeti:** GitHub Actions haftalık kanon nöbeti bir issue açarsa çözüm yönünü sen
  belirlersin (şu an açık issue yok).
