// Ilk 3 saniyenin kanca yazisi (konu.json kancaYazi) ve A/B kapak varyantlari (kapakVaryant / kapak-yap.js --ab).
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const AY = require("../lib/render-altyazi");
const ortak = require("../lib/ortak");
const fik = require("./render-fikstur");

test("kancaMetni: metin verilirse o; true ise ilk cumle, en cok 7 kelime; false/bos → ''", () => {
  assert.equal(AY.kancaMetni("Bunu kimse bilmiyor", "x"), "Bunu kimse bilmiyor");
  assert.equal(AY.kancaMetni(true, "The Moon is locked. It spins once."), "The Moon is locked.");
  assert.equal(AY.kancaMetni(true, "One two three four five six seven eight nine ten."), "One two three four five six seven…");
  assert.equal(AY.kancaMetni(false, "Metin."), "");
  assert.equal(AY.kancaMetni(true, ""), "");
  assert.equal(AY.kancaMetni("x".repeat(120), "").length, 80);
});

test("konu.json: kancaYazi ve kapakVaryant dogrulanir, birlestirmede varsayilanlar kapali", () => {
  assert.equal(ortak.konuDogrula({ baslik_en: "x", kancaYazi: true, kapakVaryant: 3 }).hatalar.length, 0);
  assert.equal(ortak.konuDogrula({ baslik_en: "x", kancaYazi: "Kısa kanca" }).hatalar.length, 0);
  assert.ok(ortak.konuDogrula({ baslik_en: "x", kancaYazi: "y".repeat(81) }).hatalar.length > 0);
  assert.ok(ortak.konuDogrula({ baslik_en: "x", kapakVaryant: 5 }).hatalar.length > 0);
  const b = ortak.konuBirlestir({ baslik_en: "x" }, {}, "x");
  assert.equal(b.kancaYazi, false); assert.equal(b.kapakVaryant, 0);
});

test("kapakVaryantlari: gercek ffmpeg ile A/B/C kapaklari yazilir, ana kapak ayri kalir", { skip: !fik.ffmpegVarMi() && "ffmpeg yok" }, async () => {
  const kok = fik.ortamKur();
  try {
    fik.isKur(kok, { ad: "kapakab", paragraf: 2, sahneBasina: 1, gorselBasina: 1 });
    const KP = require("../lib/render-kapak");
    const yollar = await KP.kapakVaryantlari("kapakab", 3);
    assert.equal(yollar.length, 3);
    for (const [i, y] of yollar.entries()) {
      assert.ok(y.endsWith("kapakab-kapak-" + "ABC"[i] + ".jpg"), y);
      assert.ok(fs.statSync(y).size > 1000);
    }
    assert.ok(!fs.existsSync(path.join(kok, "kapakab", "Videos", "kapakab-kapak.jpg")), "ana kapak varyant uretiminde yazilmaz");
  } finally { fik.temizle(kok); }
});

test("video-yap: kancaYazi + altyaziVurgu + kapakVaryant ile uctan uca render (dusuk olcek)", { skip: !fik.ffmpegVarMi() && "ffmpeg yok" }, async () => {
  const kok = fik.ortamKur();
  try {
    fik.isKur(kok, { ad: "kancar", paragraf: 2, sahneBasina: 1, gorselBasina: 1, konu: { kancaYazi: true, altyaziVurgu: true, kapakVaryant: 2 } });
    const r = await fik.betikCalistir("video-yap.js", ["kancar"], { env: { RENDER_OLCEK: "0.25" } });
    assert.equal(r.kod, 0, (r.stderr || "") + (r.stdout || "").slice(-1500));
    assert.match(r.stdout, /KANCA YAZISI:/);
    assert.match(r.stdout, /kelime kelime vurgulu/);
    const vid = path.join(kok, "kancar", "Videos");
    assert.ok(fs.existsSync(path.join(vid, "kancar.mp4")));
    assert.ok(fs.existsSync(path.join(vid, "kancar-kapak-A.jpg")) && fs.existsSync(path.join(vid, "kancar-kapak-B.jpg")));
    assert.ok(!/<font/.test(fs.readFileSync(path.join(kok, "kancar", "altyazi.srt"), "utf8")), "kullaniciya giden SRT duz");
  } finally { fik.temizle(kok); }
});
