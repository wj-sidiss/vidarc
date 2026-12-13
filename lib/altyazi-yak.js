// lib/altyazi-yak.js — Whisper/Edge kelime zamanlamalarından karaoke tarzı altyazı yakar.
//
// Aktif kelime sarı/beyaz, arka plan yarı-saydam siyah kutu. ffmpeg drawtext ile tamamen ücretsiz.
//
// Kullanim (komut satiri):
//   node lib/altyazi-yak.js <video.mp4> <kelimeler.json> [--cikis <cikti.mp4>] [--stil tiktok|shorts|minimal]
//   kelimeler.json: {"0":[{t:ms,d:ms,w:"kelime"},...], "1":[...]}  (ses-uret/altyazi-whisper formatı)
//
// Kullanim (require):
//   const { yak } = require('./lib/altyazi-yak');
//   await yak({ video: "v.mp4", kelimeler: {...}, cikis: "v-alt.mp4", stil: "tiktok" });
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync, spawnSync } = require("child_process");

function ffmpegYolu() {
  try { return require("../ff-yol.js").ffmpeg; }
  catch (e) { return "ffmpeg"; }
}

const STILLER = {
  tiktok:  { font: "Arial", boyut: 72, renk: "white", vurgu: "yellow", arkaplan: "black@0.6", konum: "h*0.80", satirKelime: 5 },
  shorts:  { font: "Arial", boyut: 60, renk: "white", vurgu: "yellow", arkaplan: "black@0.55", konum: "h*0.78", satirKelime: 6 },
  minimal: { font: "Arial", boyut: 48, renk: "white@0.9", vurgu: "00FFFF", arkaplan: "black@0.4", konum: "h*0.85", satirKelime: 8 },
};

function escapeDrawtext(s) {
  return String(s || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/:/g, "\\:").replace(/%/g, "\\%");
}

/**
 * kelimeler JSON'dan ffmpeg drawtext filtreleri üret.
 * @param {object} kelimeler  {paragrafIdx: [{t,d,w},...]} (ms cinsinden)
 * @param {object} zamanlama  {paragrafIdx: {bas,sure}} (ms cinsinden; kelimeler.json'da ms, zamanlama.json'da sn olabilir)
 * @param {object} stil
 * @returns {string[]} drawtext filter dizisi
 */
function filtrelerUret(kelimeler, zamanlama, stil) {
  const s = Object.assign({}, STILLER.tiktok, stil || {});
  const filtreler = [];

  for (const [idx, kelimeListesi] of Object.entries(kelimeler)) {
    if (!Array.isArray(kelimeListesi) || !kelimeListesi.length) continue;

    const pasBas = zamanlama && zamanlama[idx] ? (zamanlama[idx].bas || 0) : (kelimeListesi[0].t / 1000);
    const pasBitis = zamanlama && zamanlama[idx]
      ? ((zamanlama[idx].bas || 0) + (zamanlama[idx].sure || 0))
      : ((kelimeListesi[kelimeListesi.length - 1].t + kelimeListesi[kelimeListesi.length - 1].d) / 1000);

    // Kelimeleri satırlara böl
    const satirlar = [];
    let satir = [];
    for (const kw of kelimeListesi) {
      satir.push(kw);
      if (satir.length >= s.satirKelime) { satirlar.push(satir); satir = []; }
    }
    if (satir.length) satirlar.push(satir);

    for (let si = 0; si < satirlar.length; si++) {
      const satirKelimeler = satirlar[si];
      const satirBas = satirKelimeler[0].t / 1000;
      const satirBitis = (satirKelimeler[si === satirlar.length - 1 ? satirlar.length - 1 : si + 1]
        ? (satirKelimeler[satirKelimeler.length - 1].t + satirKelimeler[satirKelimeler.length - 1].d) / 1000
        : pasBitis);

      // Tüm satır metni (normal renk)
      const satirMetin = satirKelimeler.map(k => k.w).join(" ");
      const y = `${s.konum}+${si * (parseInt(s.boyut) + 10)}`;

      // Arka plan kutusu
      filtreler.push(
        `drawbox=x=iw*0.05:y=${s.konum}-${Math.round(parseInt(s.boyut) * 0.2)}:` +
        `w=iw*0.90:h=${Math.round(parseInt(s.boyut) * 1.6)}:color=${s.arkaplan}:t=fill:` +
        `enable='between(t,${satirBas.toFixed(3)},${satirBitis.toFixed(3)})'`
      );

      // Satır metni (beyaz)
      filtreler.push(
        `drawtext=font=${s.font}:fontsize=${s.boyut}:fontcolor=${s.renk}:` +
        `text='${escapeDrawtext(satirMetin)}':` +
        `x=(w-text_w)/2:y=${y}:` +
        `enable='between(t,${satirBas.toFixed(3)},${satirBitis.toFixed(3)})'`
      );

      // Her kelime için vurgu (sarı)
      for (const kw of satirKelimeler) {
        const kwBas = (kw.t / 1000).toFixed(3);
        const kwBitis = ((kw.t + kw.d) / 1000).toFixed(3);
        const onceki = satirKelimeler.slice(0, satirKelimeler.indexOf(kw)).map(k => k.w).join(" ");
        // Yaklaşık x konumu: onceki kelimeler + boşluk
        const xOffset = onceki ? `(w-text_w)/2+${onceki.length * Math.round(parseInt(s.boyut) * 0.55)}` : "(w-text_w)/2";
        filtreler.push(
          `drawtext=font=${s.font}:fontsize=${s.boyut}:fontcolor=${s.vurgu}:` +
          `text='${escapeDrawtext(kw.w)}':` +
          `x=${xOffset}:y=${y}:` +
          `enable='between(t,${kwBas},${kwBitis})'`
        );
      }
    }
  }

  return filtreler;
}

/**
 * Karaoke altyazı yak.
 * @param {object} o  {video, kelimeler, zamanlama, cikis, stil, ffmpeg, log}
 */
async function yak(o) {
  const ff = o.ffmpeg || ffmpegYolu();
  const log = o.log || (() => {});
  const video = o.video;
  const cikis = o.cikis || video.replace(/(\.\w+)$/, "-altyazi$1");

  if (!fs.existsSync(video)) throw new Error("Video bulunamadı: " + video);

  const kelimeler = typeof o.kelimeler === "string" ? JSON.parse(fs.readFileSync(o.kelimeler, "utf8")) : o.kelimeler;
  const zamanlama = o.zamanlama ? (typeof o.zamanlama === "string" ? JSON.parse(fs.readFileSync(o.zamanlama, "utf8")) : o.zamanlama) : null;
  const stil = typeof o.stil === "string" ? STILLER[o.stil] : (o.stil || {});

  const filtreler = filtrelerUret(kelimeler, zamanlama, stil);
  if (!filtreler.length) throw new Error("Hiç kelime bulunamadı");

  log(filtreler.length + " drawtext filtresi üretildi");

  // Filtre zinciri birleştir
  const vf = filtreler.join(",");
  const gecici = cikis + ".part";

  try {
    const r = spawnSync(ff, [
      "-y", "-hide_banner", "-loglevel", "error",
      "-i", video,
      "-vf", vf,
      "-c:v", "libx264", "-crf", "18", "-preset", "fast",
      "-c:a", "copy",
      gecici
    ], { timeout: 600000, stdio: ["ignore", "ignore", "pipe"] });

    if (r.status !== 0) throw new Error("ffmpeg hata: " + (r.stderr || "").toString().slice(0, 500));
    fs.renameSync(gecici, cikis);
    log("Altyazı yakıldı: " + path.basename(cikis));
  } finally {
    try { fs.unlinkSync(gecici); } catch (e) {}
  }
  return cikis;
}

// Komut satiri
if (require.main === module) {
  const args = process.argv.slice(2);
  const dosyalar = args.filter(a => !a.startsWith("--"));
  const video = dosyalar[0];
  const kelimelerDosya = dosyalar[1];
  const cikis = (args.find(a => a.startsWith("--cikis=")) || "").replace("--cikis=", "") ||
    (args[args.indexOf("--cikis") + 1] && !args[args.indexOf("--cikis") + 1].startsWith("--") ? args[args.indexOf("--cikis") + 1] : null);
  const stil = (args.find(a => a.startsWith("--stil=")) || "").replace("--stil=", "") ||
    (args[args.indexOf("--stil") + 1] && !args[args.indexOf("--stil") + 1].startsWith("--") ? args[args.indexOf("--stil") + 1] : "tiktok");

  if (!video || !kelimelerDosya) {
    process.stderr.write("Kullanım: node lib/altyazi-yak.js <video.mp4> <kelimeler.json> [--cikis cikti.mp4] [--stil tiktok|shorts|minimal]\n");
    process.exit(2);
  }

  if (!fs.existsSync(kelimelerDosya)) { process.stderr.write("kelimeler.json bulunamadı: " + kelimelerDosya + "\n"); process.exit(4); }

  yak({ video, kelimeler: kelimelerDosya, cikis: cikis || undefined, stil, log: s => process.stdout.write(s + "\n") })
    .then(c => process.stdout.write("Tamamlandı: " + c + "\n"))
    .catch(e => { process.stderr.write("HATA: " + e.message + "\n"); process.exit(3); });
}

module.exports = { yak, filtrelerUret, STILLER };
