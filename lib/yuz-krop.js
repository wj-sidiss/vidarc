// lib/yuz-krop.js — MediaPipe yuz takibi ile dikey (9:16) krop filtresi uretir.
// Bagimlilik: Python 3 + mediapipe + opencv-python. Yuklu degilse sessizce null doner.
"use strict";

const { spawnSync } = require("child_process");
const path = require("path");

const BETIK = path.join(__dirname, "..", "araclar", "yuz-takip.py");
const PYTHON = (() => { for (const p of ["python", "python3"]) { const r = spawnSync(p, ["--version"], { timeout: 3000, windowsHide: true }); if (r.status === 0) return p; } return null; })();

/** Mediapipe kurulu mu? Cache'li sorgu. null = Python yok, false = paket yok, true = hazir. */
let _hazirCache;
function hazirMi() {
  if (_hazirCache !== undefined) return _hazirCache;
  if (!PYTHON) return (_hazirCache = null);
  const r = spawnSync(PYTHON, ["-c", "import mediapipe, cv2"], { timeout: 5000, windowsHide: true });
  return (_hazirCache = r.status === 0 ? true : false);
}

/**
 * Videodan yuz takip verisini ceker. Basarisiz olursa null doner (hic firlatmaz).
 * @param {string} videoYolu - tam dosya yolu
 * @param {number} [bas=0] - baslangic saniyesi
 * @param {number} [sure] - tarama suresi (yoksa tum video)
 * @returns {{W,H,fps,merkezler:[{t,cx,cy}]}|null}
 */
function takipCalistir(videoYolu, bas, sure) {
  if (!hazirMi()) return null;
  const argv = [BETIK, videoYolu, "--adet", "2"];
  if (bas) argv.push("--bas", String(bas));
  if (sure) argv.push("--sure", String(sure));
  try {
    const r = spawnSync(PYTHON, argv, { timeout: 120000, windowsHide: true });
    if (r.status !== 0) return null;
    const v = JSON.parse(r.stdout.toString().trim());
    return v && v.durum === "ok" && Array.isArray(v.merkezler) ? v : null;
  } catch (e) { return null; }
}

/**
 * Piecewise-linear ffmpeg expr: kaynak goruntuyu portrait crop icin yatayda izler.
 * @param {Array<{t,cx}>} merkezler - normalize merkez (0-1); t = kesit icindeki saniye
 * @param {number} srcW - kaynak genislik (orn. 1920)
 * @param {number} srcH - kaynak yukseklik (orn. 1080)
 * @param {number} cropW - istenen crop genisligi (9:16 icin srcH * 9/16)
 * @returns {string} ffmpeg expr (orn. "'max(0,min(1313, if(lt(t,0.5),800,850)))'")
 */
function cropXFiltre(merkezler, srcW, srcH, cropW) {
  const maxX = srcW - cropW;
  const toX = cx => Math.round(Math.max(0, Math.min(maxX, cx * srcW - cropW / 2)));

  // Noktalar azsa duz merkez krop
  if (!merkezler || merkezler.length < 2) {
    return `'max(0,min(${maxX},${toX(0.5)}))'`;
  }

  // Cok fazla nokta varsa 1 saniyede bir alt ornek al
  let pts = merkezler;
  if (pts.length > 60) {
    const adim = Math.ceil(pts.length / 60);
    pts = pts.filter((_, i) => i % adim === 0 || i === pts.length - 1);
  }

  // Piecewise-linear: if(lt(t,t1), lerp(x0,x1,(t-t0)/(t1-t0)), ...)
  function lerp(x0, x1, t0, t1) {
    if (t1 <= t0 || x0 === x1) return String(toX(x0));
    return `(${toX(x0)}+(${toX(x1)}-${toX(x0)})*(t-${t0.toFixed(3)})/${(t1 - t0).toFixed(3)})`;
  }

  let expr = String(toX(pts[pts.length - 1].cx));
  for (let i = pts.length - 2; i >= 0; i--) {
    const t0 = pts[i].t, t1 = pts[i + 1].t;
    const seg = lerp(pts[i].cx, pts[i + 1].cx, t0, t1);
    expr = `if(lt(t,${t1.toFixed(3)}),${seg},${expr})`;
  }
  return `'max(0,min(${maxX},${expr}))'`;
}

module.exports = { hazirMi, takipCalistir, cropXFiltre };
