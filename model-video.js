#!/usr/bin/env node
// MODEL VIDEO — 3B modelden (Tripo, Meshy, Sketchfab indirmesi: .glb .gltf .obj .fbx .stl .ply) donen tanitim videosu.
// Blender'i arka planda calistirir (pencere acmaz): model ortalanir, studyo isigi kurulur, kamera etrafinda doner.
//
//   node model-video.js model.glb                         # dikey 1080x1920, 8 sn, tek tur, EEVEE (hizli)
//   node model-video.js model.glb --format yatay --sure 12 --tur 1.5 --arka "#f2efe9" --cikti uretim/x/Visuals/urun.mp4
//   node model-video.js model.glb --motor cycles --ornek 96 # daha gercekci, daha yavas (GPU varsa onu kullanir)
// Secenekler: --format dikey|yatay|kare  --sure <sn>  --fps <12-60>  --tur <tur sayisi>  --arka <#renk>
//             --motor eevee|cycles  --ornek <cycles ornek>  --zeminsiz  --yukseklik <0-1 kamera acisi>
// Kurulum: Blender (node araclar/doktor.js yolunu soyler). Cikis kodlari: 0 tamam, 2 girdi/kurulum, 1 render hatasi.
"use strict";
const ortak = require("./lib/ortak.js");
const blender = require("./lib/blender.js");

function argOku(argv) {
  const a = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i];
    if (x === "--zeminsiz") a.zeminsiz = true;
    else if (x.startsWith("--")) a[x.slice(2)] = argv[++i];
    else a._.push(x);
  }
  return a;
}

async function main(argv) {
  const a = argOku(argv);
  if (!a._[0] || a.yardim !== undefined) {
    console.error("Kullanım: node model-video.js <model.glb|obj|fbx|stl|ply> [--format dikey|yatay|kare] [--sure 8] [--tur 1] [--arka #0b0b10] [--motor eevee|cycles] [--cikti out.mp4]");
    return 2;
  }
  const [en, boy] = blender.FORMAT[a.format || "dikey"] || blender.FORMAT.dikey;
  const r = await blender.modelVideo({
    model: a._[0], cikti: a.cikti, en, boy, fps: a.fps, sure: a.sure, tur: a.tur, arka: a.arka,
    motor: a.motor, ornek: a.ornek, zemin: !a.zeminsiz, yukseklik: a.yukseklik != null ? Number(a.yukseklik) : undefined,
  }, { log: m => console.log(m) });
  console.log("✔ " + r.cikti + "  (" + r.kare + " kare)");
  ortak.sonuc && ortak.sonuc({ cikti: r.cikti, kare: r.kare });
  return 0;
}

if (require.main === module) {
  main(process.argv.slice(2)).then(k => { process.exitCode = k; }).catch(e => {
    console.error("✗ " + e.message + (e.cozum ? "\n  → " + e.cozum : ""));
    process.exitCode = e.cikis || 1;
  });
}
module.exports = { main, argOku };
