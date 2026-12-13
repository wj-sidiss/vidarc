// lib/blender.js — Blender'i arka planda (pencere acmadan) calistirip 3B modelden video uretir.
// Blender: GPL-3.0, ayri bir program; Vidarc onu yalniz komut satirindan cagirir (kodunu icermez).
//   blenderBul(env)         -> yol | null   (.env BLENDER_YOL > PATH > Windows/macOS/Linux bilinen yerler)
//   kurulumCozumu()         -> kurulum komutu (isletim sistemine gore)
//   modelVideo({model, cikti, en, boy, fps, sure, tur, arka, motor, ornek, zemin}, {calistir, ffmpeg, log}) -> {cikti, kare}
// Kare dizisi gecici klasore basilir, ffmpeg ile H.264 MP4'e (yuv420p, +faststart) cevrilir, klasor silinir.
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn, spawnSync } = require("child_process");
const ortak = require("./ortak.js");

const BETIK = path.join(__dirname, "blender_sahne.py");
const UZANTILAR = [".glb", ".gltf", ".obj", ".fbx", ".stl", ".ply"];
const FORMAT = Object.freeze({ dikey: [1080, 1920], yatay: [1920, 1080], kare: [1080, 1080] });

const dosyaMi = f => { try { return fs.statSync(f).isFile(); } catch (e) { return false; } };

function blenderBul(env, ek) {
  const e = env || ortak.envOku;
  const o = ek || {};
  const platform = o.platform || process.platform;
  const var_ = o.dosyaMi || dosyaMi;
  const ozel = String(e("BLENDER_YOL") || "").trim();
  if (ozel) return var_(ozel) ? ozel : null;
  const pathDene = o.pathDene || (ad => { try { const r = spawnSync(ad, ["--version"], { timeout: 20000, windowsHide: true, encoding: "utf8" }); return r.status === 0 && /Blender/i.test(r.stdout || "") ? ad : null; } catch (er) { return null; } });
  const yerler = [];
  if (platform === "win32") {
    const kok = o.programFiles || process.env.ProgramFiles || "C:\\Program Files";
    const bf = path.join(kok, "Blender Foundation");
    let alt = [];
    try { alt = (o.dizinOku || fs.readdirSync)(bf).filter(d => /^Blender/i.test(d)).sort().reverse(); } catch (er) { /* yok */ }
    for (const d of alt) yerler.push(path.join(bf, d, "blender.exe"));
  } else if (platform === "darwin") yerler.push("/Applications/Blender.app/Contents/MacOS/Blender");
  else yerler.push("/usr/bin/blender", "/snap/bin/blender", "/usr/local/bin/blender");
  for (const y of yerler) if (var_(y)) return y;
  return pathDene("blender");
}

function kurulumCozumu(platform) {
  const p = platform || process.platform;
  return p === "win32" ? "winget install BlenderFoundation.Blender   (ya da .env'e BLENDER_YOL=<blender.exe yolu>)"
    : p === "darwin" ? "brew install --cask blender"
    : "sudo snap install blender --classic   (ya da sudo apt install blender)";
}

function varsayilanCalistir(blender, argv, o) {
  return new Promise((coz, red) => {
    let c;
    try { c = spawn(blender, argv, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return red(e); }
    let son = "", sonuc = null;
    const satir = d => {
      son = (son + d).slice(-4000);
      for (const l of String(d).split(/\r?\n/)) {
        const m = /@@BLENDER (\{.*\})/.exec(l);
        if (m) { try { sonuc = JSON.parse(m[1]); } catch (e) { /* yoksay */ } }
        const f = /Fra:(\d+)/.exec(l);
        if (f && o.ilerleme) o.ilerleme(Number(f[1]));
      }
    };
    const zaman = setTimeout(() => { try { c.kill(); } catch (e) { /* yoksay */ } }, o.zamanAsimiMs || 3600000);
    c.stdout.on("data", satir); c.stderr.on("data", satir);
    c.on("error", e => { clearTimeout(zaman); red(e); });
    c.on("close", kod => { clearTimeout(zaman); coz({ kod, sonuc, son }); });
  });
}

async function modelVideo(ayar, ek) {
  const o = ek || {};
  const log = o.log || (() => {});
  const model = path.resolve(ayar.model || "");
  if (!dosyaMi(model)) throw new ortak.OrtakHata("model_yok", "Model dosyası yok: " + model, { cikis: 2 });
  if (!UZANTILAR.includes(path.extname(model).toLowerCase()))
    throw new ortak.OrtakHata("model_uzanti", "Desteklenmeyen model: " + path.extname(model) + " (" + UZANTILAR.join(" ") + ")", { cikis: 2 });
  const blender = o.blender || blenderBul(o.env);
  if (!blender) throw new ortak.OrtakHata("blender_yok", "Blender bulunamadı.", { cikis: 2, cozum: kurulumCozumu() });
  const ffmpeg = (o.ffmpeg && o.ffmpeg.ffmpeg) || require("../ff-yol.js").ffmpeg;
  const fps = Math.max(12, Math.min(60, Number(ayar.fps) || 30));
  const sure = Math.max(1, Math.min(120, Number(ayar.sure) || 8));
  const cikti = path.resolve(ayar.cikti || model.replace(/\.[^.]+$/, "") + "-tanitim.mp4");
  const klasor = fs.mkdtempSync(path.join(os.tmpdir(), "vidarc-blender-"));
  const ayarDosya = path.join(klasor, "ayar.json");
  fs.writeFileSync(ayarDosya, JSON.stringify({
    model, cikti_klasor: klasor, en: ayar.en || 1080, boy: ayar.boy || 1920, fps, sure,
    tur: ayar.tur != null ? Number(ayar.tur) : 1, arka: ayar.arka || "#0b0b10",
    motor: ayar.motor || "EEVEE", ornek: ayar.ornek || 64, zemin: ayar.zemin !== false, yukseklik: ayar.yukseklik,
  }));
  const toplam = Math.round(sure * fps);
  try {
    const calistir = o.calistir || varsayilanCalistir;
    const r = await calistir(blender, ["-b", "--factory-startup", "-P", BETIK, "--", ayarDosya], {
      zamanAsimiMs: o.zamanAsimiMs, ilerleme: n => ortak.ilerleme && ortak.ilerleme("model-video", Math.min(99, n / toplam * 100), { n, toplam }) });
    if (!r.sonuc || !r.sonuc.ok)
      throw new ortak.OrtakHata("blender_hata", "Blender render başarısız: " + ((r.sonuc && r.sonuc.error) || ("çıkış " + r.kod + " — " + String(r.son || "").slice(-300))), { cikis: 1 });
    const kareler = fs.readdirSync(klasor).filter(f => /^k_\d+\.png$/.test(f));
    if (!kareler.length) throw new ortak.OrtakHata("blender_kare_yok", "Blender kare üretmedi", { cikis: 1 });
    log("  " + kareler.length + " kare basıldı (" + r.sonuc.motor + "), MP4'e çevriliyor…");
    fs.mkdirSync(path.dirname(cikti), { recursive: true });
    const ilk = Math.min(...kareler.map(f => Number(/\d+/.exec(f)[0])));
    const hane = /k_(\d+)\.png/.exec(kareler[0])[1].length;
    const ff = spawnSync(ffmpeg, ["-y", "-hide_banner", "-loglevel", "error", "-framerate", String(fps), "-start_number", String(ilk),
      "-i", path.join(klasor, "k_%0" + hane + "d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-movflags", "+faststart", cikti],
      { encoding: "utf8", windowsHide: true, timeout: 600000 });
    if (ff.status !== 0) throw new ortak.OrtakHata("ffmpeg_hata", "ffmpeg kare birleştirme hatası: " + String(ff.stderr || "").slice(-300), { cikis: 1 });
    return { cikti, kare: kareler.length, motor: r.sonuc.motor };
  } finally {
    try { fs.rmSync(klasor, { recursive: true, force: true }); } catch (e) { /* yoksay */ }
  }
}

module.exports = { blenderBul, kurulumCozumu, modelVideo, FORMAT, UZANTILAR, BETIK };
