// Panel + ucretsiz metin katmani: Claude anahtari yokken senaryo/ceviri Ollama ya da ucretsiz anahtarla calisir,
// $0 sayilir ve ucret onayi istemez; Claude anahtari varsa yine Claude onde. Ag yok: anahtarlar ve fetch enjekte edilir.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");

const d = fs.mkdtempSync(path.join(os.tmpdir(), "panel-ucretsiz-"));
const onceki = ["OTOMASYON_URETIM", "OTOMASYON_AYAR_DOSYASI", "OTOMASYON_ENV_DOSYASI", "OLLAMA_MODEL", "METIN_SIRA"].map(k => [k, process.env[k]]);
process.env.OTOMASYON_URETIM = path.join(d, "uretim");
process.env.OTOMASYON_AYAR_DOSYASI = path.join(d, "panel-ayar.json");
process.env.OTOMASYON_ENV_DOSYASI = path.join(d, ".env");
delete process.env.OLLAMA_MODEL; delete process.env.METIN_SIRA;
fs.mkdirSync(process.env.OTOMASYON_URETIM, { recursive: true });
fs.writeFileSync(process.env.OTOMASYON_ENV_DOSYASI, "");
test.after(() => {
  for (const [k, v] of onceki) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  try { fs.rmSync(d, { recursive: true, force: true }); } catch (e) { /* gecici */ }
});

const komutlar = require("../lib/panel-komutlar");
const maliyet = require("../lib/panel-maliyet");
const M = require("../lib/metin-saglayici");
const anahtar = require("../lib/panel-anahtar");

const UCRETSIZ = ad => ad === komutlar.UCRETSIZ;
const CLAUDE_VE_UCRETSIZ = ad => ad === "ANTHROPIC_API_KEY" || ad === komutlar.UCRETSIZ;
const HICBIRI = () => false;

test("senaryoMotoru: Claude yok + ucretsiz yol var → senaryo-claude.js --ucretsiz, ucretli degil", () => {
  const m = komutlar.senaryoMotoru({}, UCRETSIZ, "tr");
  assert.equal(m.betik, "senaryo-claude.js");
  assert.deepEqual(m.argv, ["--ucretsiz"]);
  assert.equal(m.ucretli, false);
});

test("senaryoMotoru: Claude anahtari varsa yine Claude onde (ucretli)", () => {
  const m = komutlar.senaryoMotoru({}, CLAUDE_VE_UCRETSIZ, "tr");
  assert.equal(m.etiket, "Senaryo yazımı (Claude)");
  assert.equal(m.ucretli, true);
  assert.deepEqual(m.argv, []);
});

test("senaryoMotoru: 'ucretsiz' secimi Claude anahtari olsa bile ucretsiz yolu secer; yol yoksa null", () => {
  assert.deepEqual(komutlar.senaryoMotoru({ senaryoMotoru: "ucretsiz" }, CLAUDE_VE_UCRETSIZ, "tr").argv, ["--ucretsiz"]);
  assert.equal(komutlar.senaryoMotoru({ senaryoMotoru: "ucretsiz" }, ad => ad === "ANTHROPIC_API_KEY", "tr"), null);
});

test("ceviriMotoru: Claude yoksa ucretsiz; hicbiri yoksa null; 'ucretsiz' seciminde --ucretsiz", () => {
  assert.equal(komutlar.ceviriMotoru({}, UCRETSIZ).ucretli, false);
  assert.equal(komutlar.ceviriMotoru({}, CLAUDE_VE_UCRETSIZ).ucretli, true);
  assert.deepEqual(komutlar.ceviriMotoru({ senaryoMotoru: "ucretsiz" }, CLAUDE_VE_UCRETSIZ).argv, ["--ucretsiz"]);
  assert.equal(komutlar.ceviriMotoru({}, HICBIRI), null);
});

test("tekTur senaryo + ceviri: ucretsiz yolda adimlar ucretli degil ve --ucretsiz/argv dogru", () => {
  const ctx = { ayar: {}, anahtarVar: UCRETSIZ, konuHam: () => null };
  const s = komutlar.tekTur("senaryo", { is: "deneme-is" }, ctx);
  assert.equal(s[0].ucretli, false);
  assert.deepEqual(s[0].komutlar[0].argv, ["deneme-is", "--ucretsiz"]);
  const c = komutlar.tekTur("ceviri", { is: "deneme-is" }, ctx);
  assert.equal(c[0].ucretli, false);
});

test("onkontrol: yalniz ucretsiz yol + altyazi dili farkli → anahtar_yok YOK, maliyet $0, ucretli adim listesi bos", () => {
  const r = maliyet.onkontrol({ tur: "hepsi", is: null, b: { dil: "tr", altyaziDili: "en" }, anahtarVar: UCRETSIZ });
  assert.equal(r.sorunlar.filter(s => s.kod === "anahtar_yok").length, 0, JSON.stringify(r.sorunlar));
  assert.equal(r.maliyetTahmin.usd, 0);
  assert.deepEqual(r.ucretliAdimlar, []);
  assert.equal(r.metinMotoru.senaryoUcretsiz, true);
  assert.equal(r.metinMotoru.ceviriUcretsiz, true);
  assert.equal(r.anahtarlar.ucretsizMetin, true);
});

test("onkontrol: hicbir yol yoksa senaryo anahtar_yok mesaji ucretsiz secenekleri anar", () => {
  const r = maliyet.onkontrol({ tur: "senaryo", is: null, anahtarVar: HICBIRI });
  const s = r.sorunlar.find(x => x.kod === "anahtar_yok");
  assert.ok(s, JSON.stringify(r.sorunlar));
  assert.match(s.mesaj, /Ollama/);
  assert.equal(r.ok, false);
});

test("ollamaModelSec: kodlama modeli metin yoluna secilmez; OLLAMA_MODEL verilmisse o", () => {
  assert.deepEqual(M.ollamaModelSec([{ name: "qwen2.5-coder:7b" }], ""), { model: "", kurulu: false, yalnizKod: true });
  assert.equal(M.ollamaModelSec([{ name: "qwen2.5-coder:7b" }, { name: "qwen3:8b" }], "").model, "qwen3:8b");
  assert.deepEqual(M.ollamaModelSec([{ name: "qwen3:8b" }], "qwen3:8b"), { model: "qwen3:8b", kurulu: true });
  assert.equal(M.ollamaModelSec([{ name: "llama3.1:latest" }], "llama3.1").kurulu, true);
});

test("ollamaYokla (sahte fetch): genel model varsa ucretsizHazir; yalniz coder varsa hazir degil; Ollama kapaliysa hazir degil", async () => {
  const tags = modeller => async () => ({ ok: true, status: 200, json: async () => ({ models: modeller.map(name => ({ name })) }) });
  const sira = M.siraOku;
  let r = await M.ollamaYokla({ fetch: tags(["qwen2.5-coder:7b", "qwen3:8b"]) });
  assert.equal(r.calisiyor, true); assert.equal(r.model, "qwen3:8b"); assert.equal(r.kurulu, true);
  assert.equal(M.ucretsizEtiket(), "Ollama (qwen3:8b)");
  assert.equal(M.ucretsizHazir(), true);
  r = await M.ollamaYokla({ fetch: tags(["qwen2.5-coder:7b"]) });
  assert.equal(r.kurulu, false); assert.match(r.neden, /kodlama/);
  assert.equal(M.ucretsizHazir(), false);
  r = await M.ollamaYokla({ fetch: async () => { throw new Error("ECONNREFUSED"); } });
  assert.equal(r.calisiyor, false); assert.match(r.neden, /çalışmıyor/);
  assert.equal(M.ucretsizHazir(), false);
  assert.equal(M.siraOku, sira);
});

test("ollamaYokla: test ortaminda sahte fetch yoksa gercek Ollama'ya gidilmez", async () => {
  const r = await M.ollamaYokla();
  assert.equal(r.calisiyor, false);
  assert.match(r.neden, /test/);
});

test("panel-anahtar: ucretsiz metin anahtarlari izinli, model/adres dogrulanir", () => {
  for (const ad of ["OLLAMA_MODEL", "OLLAMA_URL", "GROQ_API_KEY", "GEMINI_API_KEY", "OPENROUTER_MODEL", "METIN_SIRA"]) assert.ok(anahtar.IZINLI.includes(ad), ad);
  assert.ok(anahtar.ACIK.has("OLLAMA_MODEL")); assert.ok(!anahtar.ACIK.has("GROQ_API_KEY"));
  assert.doesNotThrow(() => anahtar.degerDogrula("OLLAMA_MODEL", "qwen3:8b"));
  assert.throws(() => anahtar.degerDogrula("OLLAMA_MODEL", "qwen3 8b; rm"), /model adı/);
  assert.throws(() => anahtar.degerDogrula("OPENROUTER_MODEL", "meta-llama/llama-3.3-70b-instruct"), /:free/);
  assert.doesNotThrow(() => anahtar.degerDogrula("OLLAMA_URL", "http://127.0.0.1:11434"));
  assert.throws(() => anahtar.degerDogrula("OLLAMA_URL", "http://ornek.com:11434"), /yerel/);
  assert.doesNotThrow(() => anahtar.degerDogrula("METIN_SIRA", "ollama,groq"));
  assert.throws(() => anahtar.degerDogrula("METIN_SIRA", "ollama,bilinmeyen"), /sağlayıcı/);
});

test("ayar dogrulama: senaryoMotoru 'ucretsiz' kabul edilir", () => {
  const ortak = require("../lib/ortak");
  const t = ortak.ayarDogrula ? ortak.ayarDogrula({ senaryoMotoru: "ucretsiz" }) : null;
  if (t === null) return;              // dogrulayici disa acik degilse atla
  assert.ok(!t || !t.length || !t.some(h => /senaryoMotoru/.test(JSON.stringify(h))), JSON.stringify(t));
});
