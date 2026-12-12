// lib/kesit-ilgi.js: uzun videonun en ilgi cekici anlari (kesit-bul.cjs --ilgi). Ag yok; yapay zeka puani sahte metinIste ile.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const KI = require("../lib/kesit-ilgi");

const SIKICI = "The weather was mild and the town carried on as usual with its daily routine and errands.";
const ILGINC = "Why did 3 ships vanish in 1918? Nobody knows, but the secret record says something shocking!";

test("paragrafPuani: sayi, soru, merak ve karsitlik puan verir; duz metin dusuk; Turkce harfler eslesir", () => {
  const a = KI.paragrafPuani(ILGINC), b = KI.paragrafPuani(SIKICI);
  assert.ok(a.puan > b.puan + 3, a.puan + " vs " + b.puan);
  for (const n of ["sayı", "soru", "merak", "karşıtlık"]) assert.ok(a.nedenler.includes(n), n);
  assert.ok(KI.paragrafPuani("Bu şaşırtıcı bir gerçek, ama kimse bilmiyor.").nedenler.includes("merak"));
});

test("kesitSec: ilginç grubu secer, ust uste binmez, videodaki sirayla doner", () => {
  const metinler = [SIKICI, SIKICI, ILGINC, ILGINC, SIKICI, SIKICI, ILGINC, SIKICI];
  const p = metinler.map((m, i) => ({ bas: i * 20, sure: 19, metin: m }));
  const k = KI.kesitSec(p, { adet: 2, min: 30, max: 45, videoSn: 200 });
  assert.equal(k.length, 2);
  assert.ok(k[0].a <= 3 && k[0].e >= 2, JSON.stringify(k));
  assert.ok(k[0].e < k[1].a, "ust uste binmez");
  assert.ok(k[0].bas < k[1].bas, "sirali");
  for (const x of k) assert.ok(x.sure >= 18 && x.sure <= 46, "sure sinirda: " + x.sure);
});

test("aiPuanlari: gecerli JSON dizisi karisir; bozuk/eksik yanit ya da hata → null (sezgiye duser)", async () => {
  const p = ["a", "b", "c"];
  assert.deepEqual(await KI.aiPuanlari(p, async () => ({ metin: "Scores: [2, 9, 14]" })), [2, 9, 10]);
  assert.equal(await KI.aiPuanlari(p, async () => ({ metin: "[1,2]" })), null);
  assert.equal(await KI.aiPuanlari(p, async () => { throw new Error("yok"); }), null);
  assert.equal(await KI.aiPuanlari(p, null), null);
  const pp = [SIKICI, SIKICI, SIKICI].map((m, i) => ({ bas: i * 40, sure: 39, metin: m }));
  const k = KI.kesitSec(pp, { adet: 1, min: 30, max: 45, ai: [10, 0, 0] });
  assert.equal(k[0].a, 0, "yapay zeka puani secimi degistirebilir");
  assert.ok(k[0].nedenler.includes("yapay zekâ puanı"));
});
