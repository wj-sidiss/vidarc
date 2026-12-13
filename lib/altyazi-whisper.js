// lib/altyazi-whisper.js — Whisper ile ses dosyasından kelime zamanlaması çıkarır.
//
// Kullanim: node altyazi-whisper.js <is-klasoru> [--model small] [--dil tr]
//   Mevcut Voice/parts/NNN.mp3 dosyalarından kelimeler.json'ı yeniden üretir.
//   Seslendir.js --kelime-zamani seçeneği olmayan motorlarda (Piper, Qwen3-TTS, VoxCPM)
//   kelime-kelime altyazı için kullanılır.
//
// Kurulum (bir kez): pip install faster-whisper
// .env: WHISPER_MODEL=small  (tiny/base/small/medium/large-v3; small önerilen; türkçe için medium)
//       WHISPER_PYTHON=      (boş = PATH'ta python3/python)
//
// Cikis: Voice/kelimeler-whisper.json  (mevcut kelimeler.json'ı ezmez; video-yap --whisper-altyazi ile kullanilir)
"use strict";
const fs = require("fs");
const path = require("path");
const { spawn, execFileSync } = require("child_process");
const ortak = require("./ortak.js");

const SYNTH_PY = path.join(__dirname, "whisper_altyazi.py");

function pythonYolu(env) {
  const e = env || ortak.envOku;
  const ozel = String(e("WHISPER_PYTHON") || "").trim();
  if (ozel) return ozel;
  for (const p of ["python3", "python"]) {
    try { execFileSync(p, ["--version"], { timeout: 5000, stdio: "ignore" }); return p; }
    catch (e) { /* devam */ }
  }
  return null;
}

function kurulumDenetle(env) {
  const e = env || ortak.envOku;
  if (!fs.existsSync(SYNTH_PY)) return { ok: false, neden: "lib/whisper_altyazi.py bulunamadı" };
  const py = pythonYolu(env);
  if (!py) return { ok: false, neden: "Python bulunamadı" };
  return { ok: true };
}

async function calistir(py, istek, zamanAsimiMs) {
  return new Promise((coz, red) => {
    let c;
    const argv = /\.(?:js|cjs|mjs)$/i.test(py) ? [py, SYNTH_PY] : [SYNTH_PY];
    const komut = /\.(?:js|cjs|mjs)$/i.test(py) ? process.execPath : py;
    try { c = spawn(komut, argv, { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] }); }
    catch (e) { return red(e); }
    let stdout = "", stderr = "";
    const zaman = setTimeout(() => { try { c.kill(); } catch (e) {} }, zamanAsimiMs || 300000);
    c.stdout.on("data", d => { stdout += d; });
    c.stderr.on("data", d => { stderr = (stderr + d).slice(-2000); });
    c.on("error", e => { clearTimeout(zaman); red(e); });
    c.on("close", kod => { clearTimeout(zaman); coz({ stdout, stderr, kod }); });
    c.stdin.on("error", () => {});
    c.stdin.end(istek);
  });
}

async function sesDenParsa(mp3Yolu, o) {
  const env = o.env || ortak.envOku;
  const model = o.model || env("WHISPER_MODEL") || "small";
  const dil = o.dil || null;
  const py = pythonYolu(o.env);
  if (!py) throw new Error("Python bulunamadı; WHISPER_PYTHON .env'e ekle");

  const istek = JSON.stringify({ ses: mp3Yolu, dil, model, output: "" });
  const r = await calistir(py, istek, 600000);
  let parsed;
  try { parsed = JSON.parse(r.stdout.trim().split("\n").pop()); }
  catch (e) { throw new Error("whisper_altyazi.py geçersiz çıktı: " + r.stdout.slice(0, 200)); }
  if (!parsed.ok) throw new Error("Whisper hata: " + parsed.error);
  return parsed.kelimeler || [];
}

// Komut satiri
if (require.main === module) {
  const args = process.argv.slice(2);
  const isKlasoru = args.find(a => !a.startsWith("--"));
  const model = (args.find(a => a.startsWith("--model=")) || "").replace("--model=", "") ||
    (args[args.indexOf("--model") + 1]) || null;
  const dil = (args.find(a => a.startsWith("--dil=")) || "").replace("--dil=", "") ||
    (args[args.indexOf("--dil") + 1]) || null;

  if (!isKlasoru) {
    process.stderr.write("Kullanım: node altyazi-whisper.js <is-klasoru> [--model small] [--dil tr]\n");
    process.exit(2);
  }

  const partsDir = path.join(isKlasoru, "Voice", "parts");
  if (!fs.existsSync(partsDir)) {
    process.stderr.write("Voice/parts klasörü bulunamadı: " + partsDir + "\n"); process.exit(4);
  }

  const env = ortak.envOku;
  const k = kurulumDenetle();
  if (!k.ok) { process.stderr.write("Whisper kullanılamıyor: " + k.neden + "\nKurulum: pip install faster-whisper\n"); process.exit(2); }

  const mp3ler = fs.readdirSync(partsDir).filter(f => f.endsWith(".mp3")).sort();
  if (!mp3ler.length) { process.stderr.write("Voice/parts içinde MP3 bulunamadı\n"); process.exit(4); }

  (async () => {
    const tumKelimeler = {};
    for (const mp3 of mp3ler) {
      const idx = parseInt(mp3, 10);
      process.stdout.write("Whisper: " + mp3 + " işleniyor...\n");
      try {
        const kelimeler = await sesDenParsa(path.join(partsDir, mp3), { model: model || env("WHISPER_MODEL") || "small", dil });
        tumKelimeler[idx] = kelimeler;
        process.stdout.write("  " + kelimeler.length + " kelime bulundu\n");
      } catch (e) {
        process.stderr.write("  HATA: " + e.message + "\n");
        tumKelimeler[idx] = [];
      }
    }
    const cikti = path.join(isKlasoru, "Voice", "kelimeler-whisper.json");
    fs.writeFileSync(cikti, JSON.stringify(tumKelimeler, null, 2), "utf8");
    process.stdout.write("Kelimeler kaydedildi: " + cikti + "\n");
    process.stdout.write("Not: video-yap.js --whisper-altyazi ile bu dosyayı kullanabilirsin\n");
  })().catch(e => { process.stderr.write(e.message + "\n"); process.exit(3); });
}

module.exports = { kurulumDenetle, sesDenParsa };
