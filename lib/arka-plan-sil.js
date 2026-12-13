// lib/arka-plan-sil.js — rembg ile görsel arka planını sil (MIT, danielgatis/rembg).
//
// Kullanim:
//   const { sil } = require('./lib/arka-plan-sil');
//   await sil({ giris: "foto.jpg", cikis: "foto-seffaf.png" });
//
// Komut satiri:
//   node lib/arka-plan-sil.js <giris.jpg> [--cikis <cikti.png>] [--model u2net]
//
// Kurulum (bir kez): pip install rembg Pillow   (GPU için: pip install "rembg[gpu]")
// .env: REMBG_PYTHON=   (boş = PATH'ta python3/python)
//       REMBG_MODEL=    (boş = u2net; alternatif: u2netp, isnet-general-use, birefnet-general)
"use strict";
const fs = require("fs");
const path = require("path");
const { spawn, execFileSync } = require("child_process");
const ortak = require("./ortak.js");

const SYNTH_PY = path.join(__dirname, "rembg_sil.py");

function pythonYolu(env) {
  const e = env || ortak.envOku;
  const ozel = String(e("REMBG_PYTHON") || "").trim();
  if (ozel) return ozel;
  for (const p of ["python3", "python"]) {
    try { execFileSync(p, ["--version"], { timeout: 5000, stdio: "ignore" }); return p; }
    catch (e) { /* devam */ }
  }
  return null;
}

function kurulumDenetle(env) {
  if (!fs.existsSync(SYNTH_PY)) return { ok: false, neden: "lib/rembg_sil.py bulunamadı" };
  const py = pythonYolu(env);
  if (!py) return { ok: false, neden: "Python bulunamadı" };
  return { ok: true };
}

/**
 * Görsel arka planını sil.
 * @param {object} o  {giris, cikis, model, python, log}
 * @returns {Promise<string>} çıktı dosya yolu
 */
async function sil(o) {
  const giris = o.giris;
  const cikis = o.cikis || giris.replace(/(\.\w+)$/, "-seffaf.png");
  const model = o.model || (ortak.envOku)("REMBG_MODEL") || "u2net";
  const log = o.log || (() => {});

  if (!fs.existsSync(giris)) throw new Error("Girdi dosyası bulunamadı: " + giris);

  const py = pythonYolu(o.env);
  if (!py) throw new Error("Python bulunamadı; REMBG_PYTHON .env'e ekle");

  log("Arka plan siliniyor: " + path.basename(giris));

  return new Promise((coz, red) => {
    const istek = JSON.stringify({ giris, cikis, model });
    let c;
    try { c = spawn(py, [SYNTH_PY], { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] }); }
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
        if (parsed.ok) { log("Tamamlandı: " + path.basename(cikis)); coz(cikis); }
        else red(new Error("rembg hata: " + parsed.error));
      } catch (e) { red(new Error("rembg_sil.py geçersiz çıktı: " + stdout.slice(0, 200))); }
    });
    c.stdin.on("error", () => {});
    c.stdin.end(istek);
  });
}

// Komut satiri
if (require.main === module) {
  const args = process.argv.slice(2);
  const giris = args.find(a => !a.startsWith("--"));
  const cikis = (args.find(a => a.startsWith("--cikis=")) || "").replace("--cikis=", "") ||
    (args[args.indexOf("--cikis") + 1] && !args[args.indexOf("--cikis") + 1].startsWith("--") ? args[args.indexOf("--cikis") + 1] : null);
  const model = (args.find(a => a.startsWith("--model=")) || "").replace("--model=", "") ||
    (args[args.indexOf("--model") + 1] && !args[args.indexOf("--model") + 1].startsWith("--") ? args[args.indexOf("--model") + 1] : null);

  if (!giris) {
    process.stderr.write("Kullanım: node lib/arka-plan-sil.js <giris.jpg> [--cikis seffaf.png] [--model u2net]\n");
    process.stderr.write("Modeller: u2net (varsayilan), u2netp (hizli), isnet-general-use (kaliteli), birefnet-general (en iyi)\n");
    process.exit(2);
  }

  const k = kurulumDenetle();
  if (!k.ok) {
    process.stderr.write("rembg kullanılamıyor: " + k.neden + "\nKurulum: pip install rembg Pillow\n");
    process.exit(2);
  }

  sil({ giris, cikis: cikis || undefined, model: model || undefined, log: s => process.stdout.write(s + "\n") })
    .then(c => process.stdout.write("Çıktı: " + c + "\n"))
    .catch(e => { process.stderr.write("HATA: " + e.message + "\n"); process.exit(3); });
}

module.exports = { sil, kurulumDenetle };
