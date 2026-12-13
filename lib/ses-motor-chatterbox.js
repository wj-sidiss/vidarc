// lib/ses-motor-chatterbox.js — Chatterbox TTS: yerel, anahtarsiz, ucretsiz ses motoru (MIT, resemble-ai/chatterbox).
//
// TURKCE DESTEKLER (Chatterbox Multilingual, 23 dil): ar da de el en es fi fr he hi it ja ko ms nl no pl pt ru sv sw tr zh.
// Duygu/vurgu ayari var (exaggeration), cikti Resemble'in Perth filigranini tasir (sentetik ses beyani icin iyi).
//
// Kurulum (bir kez, Python 3.10-3.12; NVIDIA GPU onerilir, CPU'da cok yavas):
//   python -m venv chatterbox-venv
//   chatterbox-venv\Scripts\python -m pip install chatterbox-tts
//   chatterbox-venv\Scripts\python -m pip install torch==2.7.1 torchaudio==2.7.1 --index-url https://download.pytorch.org/whl/cu128
//   (chatterbox-tts torch'u CPU 2.6'ya sabitler; ekran kartı için CUDA'lı torch'u SONRA kur, pip'in uyarısını yok say.
//    RTX 50 serisi cu128 ister; 13 Ara 2026'da RTX 5060'ta torch 2.7.1+cu128 ile Türkçe denendi.)
// .env:
//   CHATTERBOX_PYTHON=C:\...\chatterbox-venv\Scripts\python.exe   (bos = PATH'taki python3/python)
//   CHATTERBOX_REFERANS_WAV=                (istege bagli: 5-15 sn temiz konusma; o sesin tonunu taklit eder)
//   CHATTERBOX_VURGU=0.5                    (exaggeration 0.25-2.0; 0.5 dogal, 0.7+ heyecanli)
//
// ⚠ REFERANS SES: yalniz KENDI sesin ya da sahibinin acik izni olan ses. Baskasinin sesini izinsiz taklit etme.
//
// Kullanim:  node seslendir.js <is> --motor chatterbox   (dil konu.json'dan; --dil tr|en|...)
// Kelime zamani VERMEZ (altyazi cumle cumle oturur; kelime kelime icin lib/altyazi-whisper.js).
// {calistir} enjekte edilebilir (testte sahte).
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn, execFileSync } = require("child_process");
const ortak = require("./ortak.js");

const SYNTH_PY = path.join(__dirname, "chatterbox_synth.py");
const MP3 = ["-ar", "24000", "-ac", "1", "-b:a", "128k"];
const DENEME = Object.freeze({ denemeSayisi: 2, bekleme: [10000], maksKarakter: 3000 });
const DILLER = Object.freeze(["ar", "da", "de", "el", "en", "es", "fi", "fr", "he", "hi", "it", "ja", "ko", "ms", "nl",
  "no", "pl", "pt", "ru", "sv", "sw", "tr", "zh"]);

function hata(mesaj, secenek) { const e = new Error(mesaj); Object.assign(e, secenek || {}); return e; }
const dosyaMi = f => { try { return fs.statSync(f).isFile(); } catch (e) { return false; } };
const dilKodu = dil => String(dil || "en").toLowerCase().slice(0, 2);

function pythonYolu(env) {
  const e = env || ortak.envOku;
  const ozel = String(e("CHATTERBOX_PYTHON") || "").trim();
  if (ozel) return ozel;
  for (const p of ["python3", "python"]) {
    try { execFileSync(p, ["--version"], { timeout: 5000, stdio: "ignore" }); return p; } catch (er) { /* devam */ }
  }
  return null;
}

// Hizli kontrol (Python'u import ettirmez; o 10+ sn surer). Paketin varligini sentezde ilk hata soyler.
function kurulumDenetle(env) {
  const e = env || ortak.envOku;
  if (!dosyaMi(SYNTH_PY)) return { ok: false, neden: "lib/chatterbox_synth.py bulunamadı" };
  const ozel = String(e("CHATTERBOX_PYTHON") || "").trim();
  if (!ozel) return { ok: false, neden: "CHATTERBOX_PYTHON tanımlı değil (Chatterbox'ı kurduğun Python'un yolu)" };
  if (/[\\/]/.test(ozel) && !dosyaMi(ozel)) return { ok: false, neden: "CHATTERBOX_PYTHON yolu yok: " + ozel };
  const ref = String(e("CHATTERBOX_REFERANS_WAV") || "").trim();
  if (ref && !dosyaMi(ref)) return { ok: false, neden: "CHATTERBOX_REFERANS_WAV dosyası yok: " + ref };
  return { ok: true };
}

function kurulumCozumu() {
  return "Chatterbox'ı kur (Python 3.10-3.12, NVIDIA GPU önerilir): " +
    "1) python -m venv chatterbox-venv  " +
    "2) chatterbox-venv\\Scripts\\python -m pip install chatterbox-tts  " +
    "3) ekran kartı için: chatterbox-venv\\Scripts\\python -m pip install torch==2.7.1 torchaudio==2.7.1 --index-url https://download.pytorch.org/whl/cu128  " +
    "4) .env'e CHATTERBOX_PYTHON=<o venv'deki python.exe yolu> yaz. İlk çalışmada model (~3 GB) indirilir. Türkçe destekler.";
}

function vurguOku(env) {
  const v = Number(String(env("CHATTERBOX_VURGU") || "").replace(",", "."));
  return Number.isFinite(v) && v >= 0.25 && v <= 2 ? v : 0.5;
}

function olustur(ayar) {
  const env = ayar.env || ortak.envOku;
  const dil = dilKodu(ayar.dil);
  if (!DILLER.includes(dil)) throw hata("Chatterbox '" + dil + "' dilini desteklemiyor. Desteklenen: " + DILLER.join(", "), { kalici: true });
  const py = pythonYolu(env);
  if (!py) throw hata("Python bulunamadı (CHATTERBOX_PYTHON)", { kalici: true });
  const referans = String(env("CHATTERBOX_REFERANS_WAV") || "").trim() || null;
  const vurgu = vurguOku(env);
  const calistir = ayar.calistir || varsayilanCalistir;
  const ffmpeg = (ayar.ffmpeg && ayar.ffmpeg.ffmpeg) || require("../ff-yol.js").ffmpeg;

  return {
    ad: "chatterbox",
    kelimeZamani: false,
    denemeAyari: DENEME,
    // ilk cagrida model yuklenir (~20-60 sn), sonra GPU'da ~1 sn ses ~ 0.5-2 sn
    zamanAsimiHesapla: metin => {
      const kelime = (metin.match(/\S+/g) || []).length;
      return Math.max(180000, Math.min(900000, Math.round(kelime * 0.5 * 8 * 1000) + 120000));
    },
    sentez: (metin, ek) => sentezEt({ metin, dil, referans, vurgu, py, ffmpeg, calistir,
      sinyal: ek && ek.sinyal, araDizin: ek && ek.araDizin, zamanAsimiMs: ek && ek.zamanAsimiMs }),
    sifirla: async () => {},
    kapat: async () => {},
  };
}

function varsayilanCalistir(o) {
  return new Promise((coz, red) => {
    let py = o.py;
    const argv = /\.(?:js|cjs|mjs)$/i.test(py) ? [py, o.betik] : [o.betik];
    if (/\.(?:js|cjs|mjs)$/i.test(py)) py = process.execPath;
    let c;
    try { c = spawn(py, argv, { windowsHide: true, stdio: ["pipe", "pipe", "pipe"], env: Object.assign({}, process.env, { PYTHONIOENCODING: "utf-8" }) }); }
    catch (e) { return red(e); }
    let stdout = "", stderr = "";
    const zaman = setTimeout(() => { try { c.kill(); } catch (e) { /* yoksay */ } }, o.zamanAsimiMs || 900000);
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
  const tmpWav = path.join(o.araDizin || os.tmpdir(), "_chatterbox_" + process.pid + "_" + Date.now() + ".wav");
  const tmpMp3 = tmpWav.replace(/\.wav$/, ".mp3");
  const istek = JSON.stringify({ text: o.metin, language: o.dil, reference: o.referans, exaggeration: o.vurgu, output: tmpWav });
  const sonuc = await o.calistir({ py: o.py, betik: SYNTH_PY, girdi: istek, zamanAsimiMs: o.zamanAsimiMs || 900000, sinyal: o.sinyal });

  let parsed;
  try { parsed = JSON.parse(String(sonuc.stdout || "").trim().split("\n").pop()); }
  catch (e) { throw hata("chatterbox_synth.py geçersiz çıktı: " + String(sonuc.stdout || "").slice(0, 200) + " | " + String(sonuc.stderr || "").slice(-300)); }
  if (!parsed.ok) {
    const e = hata("Chatterbox hatası: " + parsed.error);
    if (/kurul|ImportError|No module/i.test(String(parsed.error))) e.kalici = true;
    throw e;
  }
  if (!dosyaMi(tmpWav)) throw hata("Chatterbox WAV çıktısı oluşturulamadı");
  try {
    execFileSync(o.ffmpeg, ["-y", "-hide_banner", "-loglevel", "error", "-i", tmpWav, ...MP3, tmpMp3],
      { timeout: 60000, stdio: ["ignore", "ignore", "pipe"] });
  } finally { try { fs.unlinkSync(tmpWav); } catch (e) { /* yoksay */ } }
  if (!dosyaMi(tmpMp3)) throw hata("Chatterbox MP3 dönüşümü başarısız");
  const buf = fs.readFileSync(tmpMp3);
  try { fs.unlinkSync(tmpMp3); } catch (e) { /* yoksay */ }
  return { buf, kelimeler: [] };
}

module.exports = { kurulumDenetle, kurulumCozumu, olustur, DILLER, DENEME, vurguOku, _sentezEt: sentezEt };
