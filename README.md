# Vidarc — konudan bitmiş videoya

[![CI](https://github.com/wj-sidiss/vidarc/actions/workflows/ci.yml/badge.svg)](https://github.com/wj-sidiss/vidarc/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
![Node 22+](https://img.shields.io/badge/node-22%2B-brightgreen)
![15 languages](https://img.shields.io/badge/UI-15%20languages-blue)
![No API key needed](https://img.shields.io/badge/API%20key-not%20required-lightgrey)

<p align="center"><sub>Türkçe · <a href="#english-quick-start">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português (BR)</a> · <a href="README.ru.md">Русский</a> · <a href="README.ja.md">日本語</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.ko.md">한국어</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.ar.md">العربية</a></sub></p>

<p align="center"><img src="docs/demo.gif" alt="Vidarc demo: one topic in, a finished vertical Short out" width="216"></p>
<p align="center"><sub>One sentence in → this Short out (script, museum art, voice-over, subtitles). Images: Rijksmuseum / The Met (CC0) and Wikimedia Commons, credits in <a href="docs/demo-credits.txt">docs/demo-credits.txt</a>.</sub></p>

> **No account, no tracking, no key required: it runs on your own computer.** Hand the repo to Claude Code or Codex and ask for a video. / **Hesap yok, izleme yok, anahtar şart değil: kendi bilgisayarında çalışır.** Depoyu Claude Code ya da Codex'e ver, video iste. · MIT
> ⭐ Useful? A star helps others find it, and **Watch → Releases** tells you about new versions.

<p align="center"><sub><a href="docs/MIMARI.md">Mimari</a> · <a href="docs/KAYNAKLAR.md">Açık kaynak kataloğu</a> · <a href="CONTRIBUTING.md">Katkı</a> · <a href="SECURITY.md">Güvenlik</a> · <a href="CODE_OF_CONDUCT.md">Davranış kuralları</a> · <a href="THIRD-PARTY-NOTICES.md">Üçüncü taraf bildirimleri</a> · <a href="CHANGELOG.md">Değişiklik geçmişi</a></sub></p>

## English (quick start)

**Vidarc** turns a topic into a finished video: script → free stock images / museum art (CC0) / stock video → voice-over → edit → MP4 + subtitles + thumbnail + a YouTube publishing pack. It also builds short **series with characters, dialogue and AI clips** (`film.js`) and an AI-influencer studio (Ai Infapp). Everything runs **locally** (panel on `localhost` only); no account needed for the free path. The interface speaks **15 languages** (language box at the bottom right); command-line messages, this README's detailed sections and the training PDFs are Turkish, and your AI agent can translate them for you.

```bash
node -v                      # Node 22+ required
npm ci --ignore-scripts      # install
node ff-yol.js               # checks ffmpeg (install: winget install Gyan.FFmpeg | brew install ffmpeg | apt install ffmpeg; macOS: see "Mac notu" below)
node panel.js                # panel at http://localhost:4173   (or hand the repo to Claude Code / Codex: see AGENTS.md)
```

**Quick demo (new):** After install, run `node araclar/hizli-demo.js` for a ready-made example topic and exact commands to generate your first Short in a few minutes (no API key needed).

Free path (no keys): Wikimedia, Openverse, NASA and museum images · Edge voice (unofficial, may break) with an automatic fallback to your OS voice (`--motor sistem`) · ffmpeg. Optional keys: Pexels/Pixabay/Unsplash/Smithsonian/Europeana (more images, stock video), Azure (voice, paid above a monthly free quota), Piper/VoxCPM2 (free local voices), vidIQ (paid AI clips via `vidiq-klip.js`, and the **AI Studio** `studyo.js`: turn your own photos/videos into cartoon, anime, 3D or claymation shorts; dry-run by default), fal.ai (paid lip-sync in `film.js kur --dudak`). `node kaynak-dene.js` live-tests every image source. Details below (Turkish).

> ⚠️ **Sıradan bir sohbet penceresi yetmez.** ChatGPT'ye / Claude sohbetine depo bağlantısı yapıştırınca "Vidarc yerel bir araç, burada çalıştıramam" cevabı gelir; haklıdır, çünkü komut çalıştıramaz. **Komut çalıştıran bir ajan** gerekir (Claude Code, Codex uygulaması/komut satırı). Kurulum ve sık sorunlar: [`docs/CODEX.md`](docs/CODEX.md); her şeyi tek komutla denetle: `node araclar/doktor.js`. / A plain chat window cannot run Vidarc; you need an agent that can run commands (Claude Code, Codex app/CLI). See `docs/CODEX.md`.

> **Claude Code ya da Codex ile kullanacaksan:** depoyu klasör olarak aç, ajanı başlat, isteğini yaz ("şu konuda 40 saniyelik Shorts yap", "bir fitness influencer yarat ve 3 foto üret"). [`AGENTS.md`](AGENTS.md) (Claude Code için `CLAUDE.md` üzerinden) kendiliğinden okunur; ajan kurulumu, komutları ve akışı oradan bilir, sana tekrar sormaz.

> **Bu bir hizmet değil / This is not a service.** Vidarc, kendi bilgisayarında çalıştırdığın açık kaynaklı bir araçtır; burada video yapılmaz ve sipariş alınmaz (issue'lar yalnızca hata bildirimi ve özellik isteği içindir). Kendi videonu üretmek için depoyu Claude Code ya da Codex'e ver. / Vidarc is an open-source tool you run on your own computer. Videos are not made or ordered here (issues are for bug reports and feature requests only). To make your own video, give the repo to Claude Code or Codex.

Bir konu yaz, başlık yaz, **ÜRET**'e bas. Senaryoyu yazar, görselleri bulur, seslendirir, videoyu kurar. Bitmiş MP4, altyazı, kapak resmi ve YouTube yayın paketi çıkar.

Kurgu programı yok. Her şey kendi bilgisayarında çalışır (panel yalnızca `localhost`'ta açılır). Ücretli adımlar (senaryo yazımı) için **Claude (Anthropic) veya vidIQ anahtarı gerekir** — ya da senaryoyu kendin yazıp panele yapıştırırsın; geri kalan her şey anahtarsız çalışır.

```
konu + başlık (+ isteğe bağlı: kaynak metni, kişisel katkın)
   ↓
senaryo yazımı      → Claude (Anthropic) ya da vidIQ   ·  ya da kendin yaz
   ↓  ⏸ onay durağı: senaryoyu oku, düzenle, ONAYLA (varsayılan açık)
görsel bulma        → Wikimedia · Openverse · NASA · müzeler (Met, Art Institute of Chicago, Cleveland, Rijksmuseum, Wellcome Collection: CC0 / kamu malı) · Pexels · Pixabay · Unsplash · Smithsonian · Europeana   (+ stok video, isteğe bağlı AI görsel)
seslendirme         → Edge sesli okuma (ücretsiz, resmî değil) · Azure Speech · Piper (yerel) · VoxCPM2 (yerel, 14 hazır doğal ses) · Chatterbox (yerel, Türkçe dahil 23 dil) · işletim sistemi sesi (son çare)
video kurulumu      → ffmpeg   (+ 3B modelden dönen tanıtım klibi: Blender, `model-video.js`)
   ↓
bitmiş MP4 + SRT + kapak (JPG) + YAYIN-PAKETI.md (başlık, açıklama, bölümler, atıflar)
```

---

## How Vidarc compares

| Feature | **Vidarc** | OpusClip / Klap | HeyGen / Synthesia | Descript | CapCut AI |
|---|:---:|:---:|:---:|:---:|:---:|
| Runs fully local (no cloud upload) | ✅ | ❌ | ❌ | ❌ | ❌ |
| No account needed | ✅ | ❌ | ❌ | ❌ | ❌ |
| Free tier (no credit card) | ✅ | limited | ❌ | limited | limited |
| Open source (MIT) | ✅ | ❌ | ❌ | ❌ | ❌ |
| Full pipeline: script → voice → edit → MP4 | ✅ | ❌ | partial | partial | partial |
| Auto-select best moments from long video | ✅ `--ilgi` | ✅ | ❌ | ❌ | ✅ |
| Face-tracking vertical crop | ✅ | ✅ | N/A | ❌ | ✅ |
| Word-by-word highlighted captions | ✅ | ✅ | ✅ | ✅ | ✅ |
| A/B thumbnail variants | ✅ | ❌ | ❌ | ❌ | ❌ |
| Hook overlay (first-3-s text) | ✅ | ❌ | ❌ | ❌ | ❌ |
| Scheduled YouTube upload | ✅ | ❌ | ✅ | ❌ | ❌ |
| AI influencer studio | ✅ Ai Infapp | ❌ | ✅ (paid) | ❌ | ❌ |
| AI clip generation (Seedance/Veo/Kling) | ✅ via vidIQ (paid) | ❌ | ✅ (paid) | ❌ | ✅ |
| 15 UI languages | ✅ | ❌ | partial | ❌ | partial |
| Agent-ready (Claude Code / Codex) | ✅ | ❌ | ❌ | ❌ | ❌ |

> Comparison is best-effort; SaaS offerings change frequently. Vidarc is a local tool, not a service.

---

## Ne yapabilir

- **Herhangi bir konu.** Senaryo şablonu türe göre seçilir: belgesel, reklam, haber/spor, eğitim, hikâye, tanıtım. Kaynak/araştırma metnini ve kendi bakışını (kişisel katkı) verirsen senaryo onlara dayanır.
- **Dört biçim:** YouTube uzun video (16:9) · YouTube Shorts (9:16) · Instagram Reels (9:16) · TikTok (9:16). Panelin teknik üst sınırları: Shorts 180 sn, Reels 1200 sn, TikTok 600 sn. Shorts sınırı Ekim 2024'te 45 sn'den 180 sn'ye çıktı; **platform kurallarını yayın öncesi kendi hesabından doğrula** (Reels/TikTok değerleri de bu şekilde teyit edilmeli). Reels ve TikTok'ta abone-ol kapanışı çıkarılır.
- **Çok dilli.** İngilizce, Türkçe, İspanyolca, Almanca, Fransızca… Dil, ses, konuşma hızı ve altyazı dili panelden seçilir; altyazı dili farklıysa çeviri adımı kendiliğinden eklenir. Kelime hızı: İngilizce 151, Türkçe 113 (ölçüldü), diğer diller 140 (tahmin; ses sonrası gerçek süre esas alınır). **Arayüz 15 dilde** (sağ alttaki dil kutusu; tarayıcı diline göre açılır). Komut satırı mesajları, bu belge ve eğitim PDF'leri Türkçe kalır.
- **Hızlı açılış.** Yeni uzun videoda geri sayım/intro/başlık kartı **kapalı** gelir (kanca 0. saniyede duyulur; kanal adı alt köşede 2 sn kalır). Eski sinematik açılış (5+10+3 sn) panelden seçilebilir — ilk kelime ~18. saniyede gelir ve izleyici kaybı riski uyarısı gösterilir.
- **Gömülü altyazı** (cümle ya da kelime kelime) + ayrı SRT. Kapatılabilir.
- **29 geçiş tipi, 5 hareket efekti, 6 renk tonu**, müzik ruh hali/kendi müzik dosyan/konuşmada kısma (ducking). Hiçbir şey belirtmezsen geçiş/efekt/renk iş adından türetilen bir rotasyonla çeşitlenir (hepsi aynı görünen videolar YouTube'un "tekrarlayan içerik" riskini artırır).
- **Görsel lisans süzgeci.** NC/ND lisanslı görseller elenir; CC BY / CC BY-SA / Pexels için atıf `ATIF.txt` ve yayın paketine otomatik girer.
- **Yayın paketi.** Başlık, açıklama, bölümler (00:00'dan), etiketler/hashtag'ler, atıflar, kapak ve "YouTube Studio'da değiştirilmiş/sentetik içerik kutusunu işaretle" hatırlatması. **Otomatik YouTube yükleme yoktur** (bilerek: Google OAuth kimliği ve API denetimi gerektirir; yayına almak senin kararındır). Yüklediğini panelde "yüklendi" diye işaretlersin; performans verisi vidIQ'dan çekilir.
- **Maliyet görünürlüğü.** Başlamadan önce tahmini maliyet, harcama günlüğü (`uretim/<is>/kullanim.json`), günlük/aylık/iş başına sınırlar.
- **Dayanıklı.** Her çıktı `.part` dosyasına yazılıp bitince yeniden adlandırılır; Durdur/çökme/elektrik kesintisi yarım dosya bırakıp sonraki denemeyi bozmaz. İşler kaldığı yerden devam eder. Başlamadan önce boş disk kontrolü yapılır.
- **GPU hızlandırma.** NVIDIA/AMD kodlayıcı varsa kullanılır; hata verirse CPU'ya otomatik geçilir (`VIDEO_KODEK=cpu` ile GPU hiç denenmez).
- **Ses seviyesi.** Final karışım **−16 LUFS**'a normalleştirilir (YouTube'un konuşma içeriği için uygun düzeyi); fon müziği konuşmanın altında kısılır, kapanışta yükselir.
- **Önizleme ve Shorts.** «Önizleme» adımı ilk saniyeleri düşük çözünürlükte kurar (tam render öncesi görünüm kontrolü); «Videodan Shorts çıkar» bitmiş uzun videodan dikey kesitler üretir. İkisi de iş sayfasının **Üretim → Çıktı** bölümünde oynatılır ve indirilir.
- **Ai Infapp (ayrı yerel panel).** Karakter yaratıp kilitler (kimliği her istemde sabit tutar; yüz tutarlılığı bağlanan sağlayıcıya bağlıdır), fotoroman, Etsy baskı tasarımı ve reklam görseli hazırlar. Videoların kendisinden bağımsızdır; panelden tek düğmeyle açılır (aşağıdaki [Ai Infapp](#ai-infapp) bölümü).

## Kurulum

**Windows:** depoyu indir, **PANEL.bat**'a çift tıkla. Node.js (en az 22), ffmpeg ve paketler eksikse kurulur — **sistem yazılımı kurmadan önce sana sorar** (E/H). Panel aynı pencerede çalışır; beklenmedik kapanırsa 3 sn sonra kendini yeniden başlatır. Tarayıcı, sunucu gerçekten cevap verince bir kez açılır.

```bash
git clone https://github.com/wj-sidiss/vidarc.git
```

**Mac / Linux (deneysel):** kod `process.platform`'a göre font ve klasör açma komutunu seçer, ama Windows dışında yeterince denenmedi.

```bash
cd vidarc
npm ci --ignore-scripts
node panel.js
```

ffmpeg gerekir: `brew install ffmpeg` veya `sudo apt install ffmpeg`.

**Mac notu (drawtext):** Homebrew'un çekirdek `ffmpeg` paketinde videoya yazı basan `drawtext` filtresi olmayabilir; o zaman başlık/altyazı yakan adımlar ve ilgili testler düşer (`No such filter: 'drawtext'`). Kontrol: `ffmpeg -hide_banner -filters | grep drawtext` (çıktı boşsa yok). Çözüm, freetype ile derlenen `homebrew-ffmpeg` deposu:

```bash
brew uninstall ffmpeg                          # çekirdek paketi kaldır (iki ffmpeg çakışır)
brew tap homebrew-ffmpeg/ffmpeg
brew install homebrew-ffmpeg/ffmpeg/ffmpeg
ffmpeg -hide_banner -filters | grep drawtext    # artık "drawtext" satırı görünmeli
```

*macOS note:* Homebrew's core `ffmpeg` may lack the `drawtext` filter (titles/subtitles fail, about 46 tests fail). Use the `homebrew-ffmpeg/ffmpeg` tap as above.

Paketler `package-lock.json` ile sabitlenmiştir (`npm ci` herkese aynı sürümleri kurar).

**Güncelleme / Update:** `npm run guncelle` (git ile klonladıysan; yerel değişikliğin varsa durur, hiçbir şeyi silmez, paket listesi değiştiyse paketleri yeniden kurar). Ajan kullanıyorsan ona "Vidarc'ı güncelle" demen yeter. ZIP ile indirdiysen yeni ZIP'i indirip `uretim/` klasörünü ve `.env` dosyasını taşı.

## Eğitim PDF'leri

`egitim/` klasöründe dört eğitim PDF'i var: YouTube içerik üretimi (seri 1), Instagram büyüme yol haritası, TikTok algoritması rehberi ve büyüme haritası, TikTok AI influencer rehberi. Panel terminalde ilk kez açılınca bunları masaüstünde **Vidarc Eğitim** klasörüne kendisi kopyalar (var olan dosyaya dokunmaz). Elle: `npm run egitim`.

## Anahtarlar

Panelin **Kaynaklar** sekmesinden girilir (kaydedince otomatik test edilir, silinebilir) ya da `.env` dosyasına elle yazılır (şablon: `.env.ornek`).

| Anahtar | Ne için | Zorunlu mu |
|---|---|---|
| **`ANTHROPIC_API_KEY`** (Claude, **ücretli**) | senaryo yazımı (daha iyi kalite), kullandıkça ücretlenir; `ANTHROPIC_MODEL` ile model seçilir | Senaryo için **ikisinden en az biri** — ya da senaryoyu kendin yaz |
| `OLLAMA_MODEL`, `GROQ_API_KEY`+`GROQ_MODEL`, `OPENROUTER_API_KEY`+`OPENROUTER_MODEL` (`:free`), `CF_METIN_MODEL`, `MISTRAL_API_KEY`+`MISTRAL_MODEL`, `GEMINI_API_KEY`+`GEMINI_MODEL` | Claude anahtarı yokken `senaryo-claude.js` ve `altyazi-cevir.js` (betikle ya da panelden) için ücretsiz yedek (`lib/metin-saglayici.js`); yerel Ollama anahtarsızdır; panelde Kaynaklar → «Ücretsiz metin sağlayıcıları» | hayır |
| **`VIDIQ_KEY`** (**ücretli** üyelik) | senaryo yazımı (yedek motor), başlık puanlama, trend/viral analiz, performans; `vidiq-klip.js` ile AI video klibi (**kredi harcar**: kuru çalışma, `--butce` ve `--onay` korumalı) | |
| `PEXELS_KEY`, `PIXABAY_KEY` | görsel kalitesini ve isabetini artırır; ayrıca `video-bul.js` ile **stok video** (ücretsiz) | hayır |
| `UNSPLASH_KEY`, `SMITHSONIAN_KEY`, `EUROPEANA_KEY` | ek görsel kaynakları (ücretsiz kayıt); Smithsonian ve Europeana yalnız sanat/tarih sahnelerinde, yalnız CC0/açık lisanslı eserler | hayır |
| `FAL_KEY` | `film.js kur --dudak`: bulutta dudak senkronu (fal.ai LatentSync, **ücretli**) | hayır |
| `MUSETALK_KOK`, `DUDAK_KOMUT` | yerel dudak senkronu (MuseTalk) ya da kendi komut şablonun | hayır |
| `COMFYUI_URL`+`COMFYUI_MODEL` (ya da `COMFYUI_IS_AKISI`) | kendi bilgisayarındaki ComfyUI ile sınırsız AI görsel (GPU); açıksa ilk denenir, yalnız yerel adres | hayır |
| `CHATTERBOX_PYTHON` | yerel Chatterbox sesi (Türkçe dahil 23 dil, duygu ayarı, GPU önerilir): `--motor chatterbox` | hayır |
| `BLENDER_YOL` | 3B modelden tanıtım videosu (`node model-video.js model.glb`); boşsa Blender kendiliğinden bulunur | hayır |
| `CF_ACCOUNT_ID`+`CF_API_TOKEN`, `TOGETHER_KEY`, `HF_TOKEN` | AI görsel üretimi (sıra: Pollinations → Cloudflare; Together ve Hugging Face **ücretli**, yalnız `GORSEL_TOGETHER_AC=1` / `GORSEL_HF_AC=1` ile denenir) | hayır |
| `AZURE_SPEECH_KEY`+`AZURE_SPEECH_REGION` | resmî Azure Speech sesi (Edge sesi başarısız olursa yedek); ayda 500 bin karakter ücretsiz, üstü **ücretli** | hayır |
| `PIPER_YOL`+`PIPER_MODEL` | yerel, internetsiz ses (Piper) | hayır |
| `VOXCPM_KOK` (isteğe bağlı `VOXCPM_PYTHON`) | yerel VoxCPM2 sesi: `sesler/voxcpm2/` içindeki 14 hazır yapay ses (7 Türkçe + İngilizce, Almanca, İspanyolca, Fransızca, Japonca, Rusça, Çince anlatıcı). NVIDIA ekran kartı (≥4 GB) ister; kurulum ve lisans: [`sesler/voxcpm2/README.md`](sesler/voxcpm2/README.md) | hayır |

**Edge sesi kapanırsa (Ekim 2026'da bir kez oldu):** `otomatik` motor sırası edge → azure → piper → **sistem** (işletim sisteminin sesi: Windows'ta Türkçe için "Microsoft Tolga" gibi kurulu sesler kullanılır; dile uygun ses yoksa yanlış dille OKUNMAZ, açık hata verir; Linux'ta `espeak-ng` gerekir). Daha iyi yerel ses için VoxCPM2.

**Edge sesli okuma hakkında:** varsayılan ses motoru Microsoft Edge tarayıcısının sesli okuma servisidir. Anahtar istemez ve ücretsizdir ama **resmî, sözleşmeli bir API değildir**: servis değişirse çalışmayabilir ve ticari kullanım hakkı belirsizdir. Gelir getiren kanal için resmî Azure Speech'i tanımla; `otomatik` motor modunda Edge hata verirse iş yedek motorla **baştan** seslendirilir.

Senaryo motoru seçimi (`panel-ayar.json › senaryoMotoru`): `otomatik` (Claude anahtarı varsa o; Claude servis hatası verirse vidIQ'ya **yalnız anlatım dili İngilizce ya da boş olan işlerde** düşülür, çünkü vidIQ dil parametresi almaz: Türkçe işte yanlış dilde senaryo çıkmasın diye hata olduğu gibi gösterilir), `claude`, `vidiq`.

**Ses motoru ayrıntıları.** Konuşma hızı **otomatik ayarlanmaz**: `sesHizi` (varsayılan `+7%`) sabittir; 113/151 kelime/dk değerleri yalnızca *süre tahmini* içindir, gerçek süre seslendirme sonrası ölçülür. `PIPER_YOL` bir `.exe`, `.cmd/.bat` ya da `.js` olabilir; panel yalnız var olan, tam yollu ve adında `piper` geçen bir dosyayı kabul eder (anlatım metni programın girdisine verildiği için `cmd.exe` gibi bir programa yönlendirilemez). `node seslendir.js --test ornek.mp3 --ses tr-TR-AhmetNeural` 5 saniyelik örnek üretir; `--motor edge|azure|piper` motoru zorlar, `--yeniden` güncel sesi bile baştan üretir. `video-seslendir.js` yalnızca **kendi ya da izinli** videolara anlatım bindirmek içindir.

### Gelişmiş ayarlar (isteğe bağlı)

Aşağıdakiler `.env` dosyasına (ya da ortam değişkeni olarak) yazılabilir:

| Değişken | Etkisi |
|---|---|
| `VIDEO_KODEK=cpu` | GPU kodlayıcıyı hiç deneme, x264 kullan (sürücü sorunlarında) |
| `RENDER_ONCELIK=normal` | Render önceliğini normal yap (arka planda çalışırken sistem yavaşlamasın) |
