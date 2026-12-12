// Kelime kelime vurgulu altyazi (konu.json altyaziVurgu): yalniz videoya gomulen kopya; kullaniciya giden SRT duz kalir.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const AY = require("../lib/render-altyazi");
const ortak = require("../lib/ortak");

test("kelimeVurgu: satir kelime sayisi kadar ardisik satira bolunur, okunan kelime renkli", () => {
  const c = AY.kelimeVurgu([{ bas: 1, son: 3, metin: "Ay hep aynı", par: 0 }], "6fd8ff");
  assert.equal(c.length, 3);
  assert.equal(c[0].bas, 1); assert.equal(c[2].son, 3);
  for (let i = 0; i < c.length - 1; i++) assert.equal(c[i].son, c[i + 1].bas, "bosluk/ust uste binme yok");
  assert.equal(c[0].metin, '<font color="#6FD8FF">Ay</font> hep aynı');
  assert.equal(c[2].metin, 'Ay hep <font color="#6FD8FF">aynı</font>');
  assert.ok(c[1].son - c[1].bas < c[2].son - c[2].bas, "kisa kelime daha kisa sure");
});

test("kelimeVurgu: tek kelime ya da cok kisa satir bolunmez; gecersiz renk varsayilana duser; libass kacisi korunur", () => {
  assert.deepEqual(AY.kelimeVurgu([{ bas: 0, son: 1, metin: "Merhaba" }], "FFD400").map(x => x.metin), ["Merhaba"]);
  assert.equal(AY.kelimeVurgu([{ bas: 0, son: 0.1, metin: "a b" }]).length, 1);
  const c = AY.kelimeVurgu([{ bas: 0, son: 2, metin: "C:\\yol <i>x</i>" }], "zz;'");
  assert.match(c[0].metin, /#FFD400/);
  assert.ok(!c.some(x => /\\(?!\u200b)/.test(x.metin)), "ters egik cizgi kacirilmis");
});

test("konu.json: altyaziVurgu mantiksal; birlestirmede varsayilan false", () => {
  assert.equal(ortak.konuDogrula({ baslik_en: "x", altyaziVurgu: true }).hatalar.length, 0);
  assert.ok(ortak.konuDogrula({ baslik_en: "x", altyaziVurgu: "evet" }).hatalar.length > 0);
  assert.equal(ortak.konuBirlestir({ baslik_en: "x" }, {}, "x").altyaziVurgu, false);
  assert.equal(ortak.konuBirlestir({ baslik_en: "x", altyaziVurgu: true }, {}, "x").altyaziVurgu, true);
});
