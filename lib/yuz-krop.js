// lib/yuz-krop.js — OpenShorts tarzı dikey kırpma: yatay videoyu 9:16 dikey formata çevirir.
//
// Yöntemler:
//   "merkez" — videonun ortasından 9:16 kırpma (varsayılan, hızlı)
//   "sol"    — soldan kırp (konuşmacı solda oturuyorsa)
//   "sag"    — sağdan kırp
//   "ai"     — Python face_recognition ile yüz konumuna göre otomatik (kurulum gerekir: pip install face_recognition)
//
// Kullanim:
//   const { kirp } = require('./lib/yuz-krop');
//   await kirp({ giris: "video.mp4", cikis: "dikey.mp4", yontem: "merkez" });
//
// Komut satiri:
//   node lib/yuz-krop.js <giris.mp4> [--cikis dikey.mp4] [--yontem merkez|sol|sag|ai]
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync, spawnSync } = require("child_process");

function ffmpegYolu() {
  try { return require("../ff-yol.js").ffmpeg; }
  catch (e) { return "ffmpeg"; }
}

// Video çözünürlüğünü ffprobe ile al → {w, h}
function cozunurlukAl(dosya, ffprobe) {
  const r = spawnSync(ffprobe || ffmpegYolu().replace("ffmpeg", "ffprobe"),
    ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", dosya],
    { timeout: 15000, stdio: ["ignore", "pipe", "pipe"] });
  if (r.status !== 0) throw new Error("ffprobe çalışamadı: " + r.stderr.toString().slice(0, 200));
  const [w, h] = r.stdout.toString().trim().split(",").map(Number);
  if (!w || !h) throw new Error("Video boyutu alınamadı: " + dosya);
  return { w, h };
}

// Hedef 9:16 boyutları: kaynak yüksekliğini koru, genişliği ona göre hesapla
function hedefBoyut(w, h) {
  const hedefW = Math.floor(h * 9 / 16 / 2) * 2;   // çift sayı (codec gereksinimi)
  if (hedefW > w) {
    // yatay video zaten dar: pillarbox yerine ölçekle
    const hedefH = Math.floor(w * 16 / 9 / 2) * 2;
    return { hedefW: w, hedefH };
  }
  return { hedefW, hedefH: h };
}

// Python face_recognition ile yüz konumu (x merkezi, 0..1)
function yuzKonumuAl(dosya, python) {
  const py = python || "python3";
  const skript = `
import sys, json
try:
    import face_recognition, cv2, numpy as np
    cap = cv2.VideoCapture(sys.argv[1])
    total, cx_sum = 0, 0
    for _ in range(30):  # ilk 30 kare
        ret, frame = cap.read()
        if not ret: break
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        locs = face_recognition.face_locations(rgb)
        for top,right,bottom,left in locs:
            cx_sum += (left + right) / 2.0 / frame.shape[1]
            total += 1
    cap.release()
    if total: print(json.dumps({"ok": True, "cx": cx_sum / total}))
    else: print(json.dumps({"ok": False, "error": "yuz_bulunamadi"}))
except ImportError as e:
    print(json.dumps({"ok": False, "error": str(e)}))
`;
  const tmpPy = path.join(require("os").tmpdir(), "_yuz_krop_" + process.pid + ".py");
  fs.writeFileSync(tmpPy, skript);
  try {
    const r = spawnSync(py, [tmpPy, dosya], { timeout: 60000, stdio: ["ignore", "pipe", "pipe"] });
    const parsed = JSON.parse(r.stdout.toString().trim().split("\n").pop());
    return parsed.ok ? parsed.cx : 0.5;
  } catch (e) { return 0.5; }
  finally { try { fs.unlinkSync(tmpPy); } catch (e) {} }
}

/**
 * Yatay videoyu 9:16 dikey formata kırp.
 * @param {object} o  {giris, cikis, yontem, python, ffmpeg, ffprobe, log}
 * @returns {Promise<string>} çıktı dosyası
 */
async function kirp(o) {
  const giris = o.giris, cikis = o.cikis || giris.replace(/(\.\w+)$/, "-dikey$1");
  const yontem = o.yontem || "merkez";
  const ff = o.ffmpeg || ffmpegYolu();
  const log = o.log || (() => {});

  if (!fs.existsSync(giris)) throw new Error("Girdi dosyası bulunamadı: " + giris);

  const { w, h } = cozunurlukAl(giris, o.ffprobe);
  const { hedefW, hedefH } = hedefBoyut(w, h);
  log("Boyut: " + w + "x" + h + " -> " + hedefW + "x" + hedefH + " (" + yontem + ")");

  let cx = 0.5;  // merkez (0=sol, 1=sağ)
  if (yontem === "sol") cx = hedefW / 2 / w;
  else if (yontem === "sag") cx = 1 - hedefW / 2 / w;
  else if (yontem === "ai") {
    log("Yüz konumu algılanıyor...");
    cx = yuzKonumuAl(giris, o.python);
    log("Yüz merkezi: " + (cx * 100).toFixed(0) + "%");
  }

  // Kırpma x başlangıcı (sol kenar)
  const x = Math.max(0, Math.min(w - hedefW, Math.round(cx * w - hedefW / 2)));
  const cropFilter = "crop=" + hedefW + ":" + hedefH + ":" + x + ":0";
  log("ffmpeg crop: " + cropFilter);

  const gecici = cikis + ".part";
  try {
    execFileSync(ff, [
      "-y", "-hide_banner", "-loglevel", "error",
      "-i", giris,
      "-vf", cropFilter,
      "-c:v", "libx264", "-crf", "23", "-preset", "fast",
      "-c:a", "aac", "-b:a", "128k",
      gecici
    ], { timeout: 300000, stdio: ["ignore", "ignore", "pipe"] });
    fs.renameSync(gecici, cikis);
  } finally {
    try { fs.unlinkSync(gecici); } catch (e) {}
  }
  return cikis;
}

// Komut satiri
if (require.main === module) {
  const args = process.argv.slice(2);
  const giris = args.find(a => !a.startsWith("--"));
  const cikis = (args.find(a => a.startsWith("--cikis=")) || "").replace("--cikis=", "") ||
    (args[args.indexOf("--cikis") + 1] && !args[args.indexOf("--cikis") + 1].startsWith("--") ? args[args.indexOf("--cikis") + 1] : null);
  const yontem = (args.find(a => a.startsWith("--yontem=")) || "").replace("--yontem=", "") ||
    (args[args.indexOf("--yontem") + 1] && !args[args.indexOf("--yontem") + 1].startsWith("--") ? args[args.indexOf("--yontem") + 1] : "merkez");

  if (!giris) {
    process.stderr.write("Kullanim: node lib/yuz-krop.js <giris.mp4> [--cikis dikey.mp4] [--yontem merkez|sol|sag|ai]\n");
    process.exit(2);
  }

  kirp({ giris, cikis: cikis || undefined, yontem, log: s => process.stdout.write(s + "\n") })
    .then(c => { process.stdout.write("Tamamlandi: " + c + "\n"); })
    .catch(e => { process.stderr.write("HATA: " + e.message + "\n"); process.exit(3); });
}

/**
 * Zaman-bazlı piecewise-linear ffmpeg crop X filtresi üretir.
 * @param {Array<{t:number,cx:number}>} keyframes saniye ve 0..1 yüz merkezi
 * @param {number} w kaynak genişlik
 * @param {number} h kaynak yükseklik (kullanılmıyor; API tutarlılığı için)
 * @param {number} cropW hedef genişlik
 * @returns {string} ffmpeg expr
 */
function cropXFiltre(keyframes, w, h, cropW) {
  const sinirMax = w - cropW;
  const xDeger = cx => Math.max(0, Math.min(sinirMax, Math.round(cx * w - cropW / 2)));

  if (!keyframes || keyframes.length === 0) {
    return `max(0,min(${sinirMax},${Math.round(w / 2 - cropW / 2)}))`;
  }

  if (keyframes.length === 1) {
    const x = xDeger(keyframes[0].cx);
    return `max(0,min(${sinirMax},${x}))`;
  }

  // Birden fazla keyframe: piecewise-linear ffmpeg expr ile if(lt(t,...))
  const pts = keyframes.map(kf => ({ t: kf.t, x: xDeger(kf.cx) }));

  function lerpExpr(t0, x0, t1, x1) {
    if (t0 === t1 || x0 === x1) return String(x0);
    return `(${x0}+(t-${t0})*(${x1}-${x0})/${t1 - t0})`;
  }

  let expr = String(pts[pts.length - 1].x);
  for (let i = pts.length - 2; i >= 0; i--) {
    const seg = lerpExpr(pts[i].t, pts[i].x, pts[i + 1].t, pts[i + 1].x);
    expr = `if(lt(t,${pts[i + 1].t}),${seg},${expr})`;
  }
  return `max(0,min(${sinirMax},${expr}))`;
}

/** @mediapipe/tasks-vision kurulu mu? */
function hazirMi() {
  try { require.resolve("@mediapipe/tasks-vision"); return true; }
  catch (e) { return false; }
}

/** Yüz takibi; mediapipe kurulu değilse null döner. */
function takipCalistir(video, baslangic, bitis) {
  if (!hazirMi()) return null;
  return null; // mediapipe kuruluysa burada implementasyon genişletilebilir
}

module.exports = { kirp, cozunurlukAl, hedefBoyut, cropXFiltre, hazirMi, takipCalistir };
