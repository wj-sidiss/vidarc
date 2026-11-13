// Windows disi platform uyumu (#5): kurulum ipucu, Python adi ve tarayici yollari isletim sistemine gore.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const ortak = require("../lib/ortak.js");

test("ffmpegKurCozumu: Windows'ta winget + PANEL.bat, Mac'te brew, Linux'ta apt; Windows disinda winget/PANEL.bat yok", () => {
  assert.match(ortak.ffmpegKurCozumu("win32"), /winget install Gyan\.FFmpeg.*PANEL\.bat/);
  const mac = ortak.ffmpegKurCozumu("darwin"), linux = ortak.ffmpegKurCozumu("linux");
  assert.match(mac, /brew install ffmpeg/); assert.match(mac, /Mac notu/);
  assert.match(linux, /sudo apt install ffmpeg/);
  for (const s of [mac, linux]) assert.doesNotMatch(s, /winget|PANEL\.bat/);
  assert.equal(ortak.ffmpegKurCozumu(), ortak.ffmpegKurCozumu(process.platform));
});

test("hataCevir: spawn ffmpeg ENOENT cozumu bu isletim sisteminin ipucunu verir", () => {
  const h = ortak.hataCevir(new Error("spawn ffmpeg ENOENT"));
  assert.equal(h.kod, "ffmpeg_yok");
  assert.equal(h.cozum, ortak.ffmpegKurCozumu(process.platform));
});

test("musetalk pythonBul: ortam yoksa Windows'ta python, Mac/Linux'ta python3; venv/bin/python bulunur", () => {
  const { pythonBul } = require("../dudak-musetalk.js");
  const kok = fs.mkdtempSync(path.join(os.tmpdir(), "py-"));
  try {
    const env = () => "";
    assert.equal(pythonBul(kok, env, "win32"), "python");
    assert.equal(pythonBul(kok, env, "linux"), "python3");
    assert.equal(pythonBul(kok, env, "darwin"), "python3");
    const bin = path.join(kok, "venv", "bin"); fs.mkdirSync(bin, { recursive: true }); fs.writeFileSync(path.join(bin, "python"), "");
    assert.equal(pythonBul(kok, env, "linux"), path.join(bin, "python"));
  } finally { fs.rmSync(kok, { recursive: true, force: true }); }
});

test("ai-infapp tarayici adaylari: Linux (stable, snap, Edge) ve Mac (Chrome, Edge, Chromium) yollari listede", () => {
  const { CANDIDATES } = require("../ai-infapp/src/raster.js");
  for (const y of ["/usr/bin/google-chrome-stable", "/snap/bin/chromium", "/usr/bin/microsoft-edge",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "/Applications/Chromium.app/Contents/MacOS/Chromium"]) assert.ok(CANDIDATES.includes(y), y);
});

test("sahne3d chromeBul: Linux/Mac yollari kaynakta (ai-infapp ile ayni liste)", () => {
  const kaynak = fs.readFileSync(path.join(__dirname, "..", "lib", "sahne3d.js"), "utf8");
  for (const y of ["/usr/bin/google-chrome-stable", "/snap/bin/chromium", "/usr/bin/microsoft-edge", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"]) assert.ok(kaynak.includes(y), y);
});
