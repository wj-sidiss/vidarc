// lib/ses-motor-kokoro.js — Kokoro TTS ses motoru (Apache-2.0, hexgrad/Kokoro-82M).
//
// Desteklenen diller: en/en-us/en-gb, fr, ja, ko, zh/cmn, pt/pt-br, hi, it, es (Türkçe YOK)
// Kurulum (bir kez): pip install kokoro soundfile   (~350 MB model ilk çalışmada indirilir)
// .env: KOKORO_PYTHON=   (boş = PATH'ta python3/python)
//
// Kullanim: node seslendir.js <is> --motor kokoro --dil en
"use strict";
const fs = require("fs");
const path = require("path");
const { spawn, execFileSync } = require("child_process");
const ortak = require("./ortak.js");

const SYNTH_PY = path.join(__dirname, "kokoro_synth.py");

const DIL_ADI = {
  "en": "English (US)", "en-us": "English (US)", "en-gb": "English (UK)",
  "fr": "French", "ja": "Japanese", "ko": "Korean",
  "zh": "Chinese", "cmn": "Chinese", "pt": "Portuguese", "pt-br": "Portuguese (BR)",
  "hi": "Hindi", "it": "Italian", "es": "Spanish",
};

const DESTEKLENEN_DILLER = Object.keys(DIL_ADI);

const VARSAYILAN_SES = {
  "en": "af_heart", "en-us": "af_heart", "en-gb": "bm_lewis",
  "fr": "ff_siwis", "ja": "jf_alpha", "ko": "kf_a",
  "zh": "zf_xiaobei", "cmn": "zf_xiaobei", "pt": "pf_dora", "pt-br": "pf_dora",
  "hi": "hf_alpha", "it": "if_sara", "es": "ef_dora",
};

function pythonYolu(env) {
  const e = env || ortak.envOku;
  const ozel = String(e("KOKORO_PYTHON") || "").trim();
  if (ozel) return ozel;
  for (const p of ["python3", "python"]) {
    try { execFileSync(p, ["--version"], { timeout: 5000, stdio: "ignore" }); return p; }
    catch (e) { /* devam */ }
  }
  return null;
}

function kurulumDenetle(env) {
  if (!fs.existsSync(SYNTH_PY)) return { ok: false, neden: "lib/kokoro_synth.py bulunamadı" };
  const py = pythonYolu(env);
  if (!py) return { ok: false, neden: "Python bulunamadı; KOKORO_PYTHON .env'e ekle" };
  return { ok: true };
}

function kurulumCozumu() {
  return "Kokoro kurul: pip install kokoro soundfile\nAyrıntı: https://github.com/hexgrad/kokoro";
}

async function sentez(metin, cikti, dil, ses, hiz, env) {
  const py = pythonYolu(env);
  if (!py) throw new Error("Python bulunamadı");

  const istek = JSON.stringify({ text: metin, language: dil || "en", voice: ses || null, speed: hiz || 1.0, output: cikti });

  return new Promise((coz, red) => {
    const argv = [SYNTH_PY];
    let c;
    try { c = spawn(py, argv, { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] }); }
    catch (e) { return red(e); }
    let stdout = "", stderr = "";
    const zaman = setTimeout(() => { try { c.kill(); } catch (e) {} }, 300000);
    c.stdout.on("data", d => { stdout += d; });
    c.stderr.on("data", d => { stderr = (stderr + d).slice(-2000); });
    c.on("error", e => { clearTimeout(zaman); red(e); });
    c.on("close", kod => {
      clearTimeout(zaman);
      try {
        const parsed = JSON.parse(stdout.trim().split("\n").pop());
        if (parsed.ok) coz(parsed);
        else red(new Error(parsed.error || "Kokoro sentez hatası"));
      } catch (e) { red(new Error("kokoro_synth.py geçersiz çıktı: " + stdout.slice(0, 200))); }
    });
    c.stdin.on("error", () => {});
    c.stdin.end(istek);
  });
}

// ses-motor.js arayuzu: { ad, kelimeZamani, denemeAyari, sentez(metin,{sinyal,araDizin}) -> {buf (mp3), kelimeler:[]} }
// (eski surum {sentezle} donduruyordu; ses-motor.js motor.sentez() cagirdigi icin "--motor kokoro" hic calismiyordu)
function olustur(ayar) {
  const env = ayar.env || ortak.envOku;
  const dil = (ayar.dil || "en").toLowerCase();
  const ses = (ayar.ses && !/^(voxcpm:|[a-z]{2}-[A-Z]{2}-)/.test(ayar.ses)) ? ayar.ses : (VARSAYILAN_SES[dil] || VARSAYILAN_SES[dil.slice(0, 2)] || "af_heart");
  const hiz = typeof ayar.hiz === "number" ? ayar.hiz : 1.0;
  const ffmpeg = (ayar.ffmpeg && ayar.ffmpeg.ffmpeg) || require("../ff-yol.js").ffmpeg;
  const calistir = ayar.calistir || ((metin, wav) => sentez(metin, wav, dil, ses, hiz, env));
  return {
    ad: "kokoro",
    kelimeZamani: false,
    denemeAyari: DENEME,
    zamanAsimiHesapla: metin => Math.max(120000, Math.min(600000, (metin.match(/\S+/g) || []).length * 2000)),
    async sentez(metin, ek) {
      const os = require("os");
      const wav = path.join((ek && ek.araDizin) || os.tmpdir(), "_kokoro_" + process.pid + "_" + Date.now() + ".wav");
      const mp3 = wav.replace(/\.wav$/, ".mp3");
      await calistir(metin, wav);
      if (!fs.existsSync(wav)) throw new Error("Kokoro WAV çıktısı oluşturulamadı");
      try {
        execFileSync(ffmpeg, ["-y", "-hide_banner", "-loglevel", "error", "-i", wav, "-ar", "24000", "-ac", "1", "-b:a", "128k", mp3],
          { timeout: 60000, stdio: ["ignore", "ignore", "pipe"] });
      } finally { try { fs.unlinkSync(wav); } catch (e) { /* yoksay */ } }
      const buf = fs.readFileSync(mp3);
      try { fs.unlinkSync(mp3); } catch (e) { /* yoksay */ }
      return { buf, kelimeler: [] };
    },
    sifirla: async () => {},
    kapat: async () => {},
    dil, ses,
  };
}

const DENEME = { denemeSayisi: 2, bekleme: [10000], maksKarakter: 4000 };

module.exports = { kurulumDenetle, kurulumCozumu, olustur, DIL_ADI, DESTEKLENEN_DILLER, VARSAYILAN_SES, DENEME };
