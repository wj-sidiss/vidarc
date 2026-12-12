// lib/ses-motor-qwen3tts.js — Qwen3-TTS: yerel, anahtarsiz, ucretsiz ses motoru.
//
// Desteklenen diller: Chinese, English, Japanese, Korean, German, French, Russian, Portuguese, Spanish, Italian.
// TURKCE DESTEKLENMEZ — Turkce icin VoxCPM2 kullan (--motor voxcpm).
//
// Kurulum (bir kez):
//   pip install -U qwen-tts        (Python 3.10+, ~3-4 GB model indirme ilk kullanımda)
// .env:
//   QWEN3TTS_MODEL=Qwen/Qwen3-TTS-12Hz-0.6B-Base   (ya da 1.7B-CustomVoice, 1.7B-VoiceDesign)
//   QWEN3TTS_PYTHON=python          (istege bagli; bos = PATH'taki python3/python)
//   QWEN3TTS_SPEAKER=Ryan           (CustomVoice modeli icin; bos = modelin varsayilani)
//
// Kullanim:  node seslendir.js <is> --motor qwen3tts   ya da  --motor qwen3tts --dil en
//
// Mod secimi: CustomVoice modeli speaker + language alir; Base modeli referans sesi klonlar
// (bu entegrasyonda BaseVoice klonlama yok; desteklenecek olursa QWEN3TTS_REFERANS_WAV eklenecek).
//
// Yavastir: CPU'da 1 sn ses ~ 5-15 sn; NVIDIA GPU ile 1-3 sn. Zaman asimi metne gore uzar.
// Kelime zamani VERMEZ (altyazi cumle cumle oturur, bkz. ses-motor-voxcpm.js ayni kural).
//
// {calistir} enjekte edilebilir (testte sahte).
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn, execFileSync } = require("child_process");
const ortak = require("./ortak.js");

const SYNTH_PY = path.join(__dirname, "qwen3tts_synth.py");
const MP3 = ["-ar", "24000", "-ac", "1", "-b:a", "128k"];
const DENEME = Object.freeze({ denemeSayisi: 2, bekleme: [15000], maksKarakter: 3000 });

// Desteklenen dil kodu -> Qwen3-TTS dil adi
const DIL_ADI = {
  en: "English", zh: "Chinese", ja: "Japanese", ko: "Korean",
  de: "German",  fr: "French",  ru: "Russian",  pt: "Portuguese",
  es: "Spanish", it: "Italian",
};
// Varsayilan speaker (CustomVoice modeli icin)
const VARSAYILAN_SPEAKER = {
  en: "Ryan", zh: "Vivian", ja: "Ono_Anna", ko: "Sohee",
  de: "Ryan",  fr: "Ryan",   ru: "Ryan",    pt: "Ryan",
  es: "Ryan",  it: "Ryan",
};

function hata(mesaj, secenek) {
  const e = new Error(mesaj);
  Object.assign(e, secenek || {});
  return e;
}
const dosyaMi = f => { try { return fs.statSync(f).isFile(); } catch (e) { return false; } };
const dilKodu = dil => String(dil || "en").toLowerCase().slice(0, 2);

// ---------------------------------------------------------------------------
// Kurulum kontrolu
// ---------------------------------------------------------------------------
function pythonYolu(env) {
  const e = env || ortak.envOku;
  const ozel = String(e("QWEN3TTS_PYTHON") || "").trim();
  if (ozel) return ozel;
  // PATH'ta python3 ya da python
  for (const p of ["python3", "python"]) {
    try { execFileSync(p, ["--version"], { timeout: 5000, stdio: "ignore" }); return p; }
    catch (e) { /* devam */ }
  }
  return null;
}

function kurulumDenetle(env) {
  const e = env || ortak.envOku;
  const model = String(e("QWEN3TTS_MODEL") || "").trim();
  if (!model) return { ok: false, neden: "QWEN3TTS_MODEL tanımlı değil" };
  if (!dosyaMi(SYNTH_PY)) return { ok: false, neden: "lib/qwen3tts_synth.py bulunamadı" };
  const py = pythonYolu(env);
  if (!py) return { ok: false, neden: "Python bulunamadı; python3 veya python PATH'ta olmalı" };
  return { ok: true };
}

function kurulumCozumu() {
  return "Qwen3-TTS'i kur (Python 3.10+, isteğe bağlı GPU): 1) pip install -U qwen-tts  " +
    "2) bu projenin .env dosyasına QWEN3TTS_MODEL=Qwen/Qwen3-TTS-12Hz-0.6B-Base yaz. " +
    "İlk çalışmada model (~2-3 GB) indirilir. Desteklenen diller: İngilizce, Almanca, Fransızca, " +
    "İspanyolca, Portekizce, Japonca, Korece, Rusça, Çince, İtalyanca. Türkçe için VoxCPM2 kullan.";
}

// ---------------------------------------------------------------------------
// Motor olustur
// ---------------------------------------------------------------------------
function olustur(ayar) {
  const env = ayar.env || ortak.envOku;
  const model = String(env("QWEN3TTS_MODEL") || "").trim();
  const dil = dilKodu(ayar.dil || "en");
  const dilAdi = DIL_ADI[dil];

  if (!model) throw hata("QWEN3TTS_MODEL tanımlı değil", { kalici: true });
  if (!dilAdi) throw hata(
    "Qwen3-TTS '" + dil + "' dilini desteklemiyor. Desteklenen: " + Object.keys(DIL_ADI).join(", "),
    { kalici: true }
  );

  const speaker = String(env("QWEN3TTS_SPEAKER") || VARSAYILAN_SPEAKER[dil] || "Ryan").trim();
  const py = pythonYolu(env);
  if (!py) throw hata("Python bulunamadı", { kalici: true });

  const calistir = ayar.calistir || varsayilanCalistir;
  const ffmpeg = (ayar.ffmpeg && ayar.ffmpeg.ffmpeg) || (require("../ff-yol.js") && require("../ff-yol.js").ffmpeg);

  return {
    ad: "qwen3tts",
    kelimeZamani: false,
    denemeAyari: DENEME,
    zamanAsimiHesapla: metin => {
      // CPU'da ~5-15 sn/sn; GPU'da ~1-3 sn/sn. Metnin kelime sayisina gore 120-600 sn arasi
      const kelime = (metin.match(/\S+/g) || []).length;
      const tahminiSn = kelime * 0.5;      // ortalama konusma suresi
      return Math.max(120000, Math.min(600000, Math.round(tahminiSn * 10 * 1000)));
    },
    sentez: (metin, ek) => sentezEt({ metin, model, speaker, dilAdi, py, ffmpeg, calistir, sinyal: ek && ek.sinyal, araDizin: ek && ek.araDizin }),
    sifirla: async () => { /* durumu yok; her sentez kendi Python processidir */ },
    kapat: async () => {},
  };
}

function varsayilanCalistir(o) {
  return new Promise((coz, red) => {
    let py = o.py;
    // .js ise node ile calistir (test saralayicilari)
    const argv = /\.(?:js|cjs|mjs)$/i.test(py) ? [py, o.betik] : [o.betik];
    if (/\.(?:js|cjs|mjs)$/i.test(py)) py = process.execPath;
    let c;
    try { c = spawn(py, argv, { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] }); }
    catch (e) { return red(e); }

    let stdout = "", stderr = "";
    const zaman = setTimeout(() => { try { c.kill(); } catch (e) { /* yoksay */ } }, o.zamanAsimiMs || 300000);
    if (o.sinyal) {
      const iptal = () => { try { c.kill(); } catch (e) { /* yoksay */ } };
      if (o.sinyal.aborted) iptal(); else o.sinyal.addEventListener("abort", iptal, { once: true });
    }
    c.stdout.on("data", d => { stdout += d; });
    c.stderr.on("data", d => { stderr = (stderr + d).slice(-2000); });
    c.on("error", e => { clearTimeout(zaman); red(e); });
    c.on("close", kod => { clearTimeout(zaman); coz({ stdout, stderr, kod }); });
    c.stdin.on("error", () => {});
    c.stdin.end(o.girdi);
  });
}

async function sentezEt(o) {
  const tmpWav = path.join(o.araDizin || os.tmpdir(), "_qwen3tts_" + process.pid + "_" + Date.now() + ".wav");
  const tmpMp3 = tmpWav.replace(".wav", ".mp3");
  const istek = JSON.stringify({ text: o.metin, language: o.dilAdi, speaker: o.speaker, model_dir: o.model, output: tmpWav });

  let sonuc;
  try {
    sonuc = await o.calistir({ py: o.py, betik: SYNTH_PY, girdi: istek, zamanAsimiMs: 600000, sinyal: o.sinyal });
  } finally {
    // wav bitmesse temizle
  }

  let parsed;
  try { parsed = JSON.parse(sonuc.stdout.trim().split("\n").pop()); }
  catch (e) { throw hata("qwen3tts_synth.py geçersiz çıktı: " + sonuc.stdout.slice(0, 200) + " | " + sonuc.stderr.slice(0, 200)); }

  if (!parsed.ok) {
    const e = hata("Qwen3-TTS hatası: " + parsed.error);
    if (String(parsed.error).includes("ImportError") || String(parsed.error).includes("qwen-tts kurul")) e.kalici = true;
    throw e;
  }

  if (!dosyaMi(tmpWav)) throw hata("Qwen3-TTS WAV çıktısı oluşturulamadı");

  // WAV -> MP3
  try {
    execFileSync(o.ffmpeg, ["-y", "-hide_banner", "-loglevel", "error", "-i", tmpWav, ...MP3, tmpMp3],
      { timeout: 60000, stdio: ["ignore", "ignore", "pipe"] });
  } finally {
    try { fs.unlinkSync(tmpWav); } catch (e) { /* yoksay */ }
  }

  if (!dosyaMi(tmpMp3)) throw hata("Qwen3-TTS MP3 dönüşümü başarısız");
  const buf = fs.readFileSync(tmpMp3);
  try { fs.unlinkSync(tmpMp3); } catch (e) { /* yoksay */ }
  return { buf, kelimeler: [] };
}

module.exports = { kurulumDenetle, kurulumCozumu, olustur, DIL_ADI, VARSAYILAN_SPEAKER };
