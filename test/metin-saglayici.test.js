// lib/metin-saglayici.js: siralama, yedege gecis, :free korumasi, modelsiz atlama, Ollama model secimi, hata kodlari.
// Ag sahtelenir (o.fetch / o.istemci); gercek Ollama'ya, Groq'a ya da Claude'a GITMEZ.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const M = require("../lib/metin-saglayici.js");

const ADLAR = ["ANTHROPIC_API_KEY", "METIN_SIRA", "OLLAMA_URL", "OLLAMA_MODEL", "GROQ_API_KEY", "GROQ_MODEL", "GROQ_MAKS_TOKEN",
  "OPENROUTER_API_KEY", "OPENROUTER_MODEL", "CF_ACCOUNT_ID", "CF_API_TOKEN", "CF_METIN_MODEL", "MISTRAL_API_KEY", "MISTRAL_MODEL",
  "GEMINI_API_KEY", "GEMINI_MODEL", "METIN_ZAMAN_ASIMI_SN"];
let eski = {};
test.beforeEach(() => { eski = {}; for (const a of ADLAR) { eski[a] = process.env[a]; delete process.env[a]; } });
test.afterEach(() => { for (const a of ADLAR) { if (eski[a] === undefined) delete process.env[a]; else process.env[a] = eski[a]; } });

const yanit = (durum, govde) => ({ ok: durum >= 200 && durum < 300, status: durum,
  text: async () => typeof govde === "string" ? govde : JSON.stringify(govde), json: async () => govde });
const tamam = (metin, ek) => yanit(200, Object.assign({ choices: [{ message: { content: metin }, finish_reason: "stop" }],
  usage: { prompt_tokens: 10, completion_tokens: 5 } }, ek || {}));
function sahteFetch(kurallar) {
  const kayit = [];
  const f = async (url, o) => {
    const govde = o && o.body ? JSON.parse(o.body) : null;
    kayit.push({ url, govde, basliklar: (o && o.headers) || {} });
    for (const [desen, cevap] of kurallar) if (desen.test(url)) return typeof cevap === "function" ? cevap(url, govde) : cevap;
    throw new Error("bağlantı reddedildi");
  };
  f.kayit = kayit;
  return f;
}
const sessiz = { log: () => {} };

test("durum: varsayilan sira Claude -> Ollama -> Groq -> OpenRouter -> Cloudflare -> Mistral -> Gemini; modelsiz/anahtarsiz atlanir", () => {
  assert.deepEqual(M.VARSAYILAN_SIRA, ["claude", "ollama", "groq", "openrouter", "cloudflare", "mistral", "gemini"]);
  process.env.GROQ_API_KEY = "g";                                  // model yok -> hazir degil, nedeni yazar
  const d = M.durum({ sira: M.VARSAYILAN_SIRA });
  assert.deepEqual(d.map(x => x.ad), M.VARSAYILAN_SIRA);
  assert.equal(d.find(x => x.ad === "claude").hazir, false);
  assert.equal(d.find(x => x.ad === "ollama").hazir, true, "Ollama anahtarsiz aday");
  assert.match(d.find(x => x.ad === "groq").neden, /GROQ_MODEL yazılmamış/);
  process.env.METIN_SIRA = "groq, ollama, bilinmeyen";
  assert.deepEqual(M.siraOku(), ["groq", "ollama"]);
});

test("OpenRouter yalniz ':free' modelle acilir (ucretli modele para harcatmaz)", () => {
  process.env.OPENROUTER_API_KEY = "o"; process.env.OPENROUTER_MODEL = "vendor/model";
  const d = () => M.durum({ sira: ["openrouter"] })[0];
  assert.equal(d().hazir, false); assert.match(d().neden, /:free/);
  process.env.OPENROUTER_MODEL = "vendor/model:free";
  assert.equal(d().hazir, true);
});

test("metinIste: Ollama dusunce Groq'a gecer; sistem bloklari duz metne doner; usd 0, saglayici adi doner", async () => {
  process.env.OLLAMA_MODEL = "yerel-model";
  process.env.GROQ_API_KEY = "gk"; process.env.GROQ_MODEL = "groq-model"; process.env.GROQ_MAKS_TOKEN = "500";
  const f = sahteFetch([[/api\.groq\.com/, tamam("Merhaba dünya")]]);       // Ollama'ya giden istek reddedilir
  const uyarilar = [];
  const r = await M.metinIste({ sira: ["ollama", "groq"], fetch: f, log: m => uyarilar.push(m), model: "claude-opus-5",
    sistem: [{ type: "text", text: "Sen bir yazarsın", cache_control: { type: "ephemeral" } }], istek: "yaz", maksToken: 8000 });
  assert.equal(r.metin, "Merhaba dünya"); assert.equal(r.saglayici, "groq"); assert.equal(r.usd, 0); assert.equal(r.model, "groq-model");
  assert.match(uyarilar[0], /Ollama .*olmadı \(Ollama çalışmıyor/);
  const g = f.kayit.find(k => /groq/.test(k.url));
  assert.equal(g.govde.model, "groq-model", "Claude model adi baska saglayiciya gitmez");
  assert.deepEqual(g.govde.messages[0], { role: "system", content: "Sen bir yazarsın" });
  assert.equal(g.govde.max_tokens, 500, "GROQ_MAKS_TOKEN istenen tokeni sinirlar");
  assert.equal(g.basliklar.Authorization, "Bearer gk");
});

test("Ollama: OLLAMA_MODEL bossa kurulu ilk model secilir; model yoksa anlasilir hata", async () => {
  process.env.OLLAMA_URL = "http://127.0.0.1:9/";
  const f = sahteFetch([[/\/api\/tags$/, yanit(200, { models: [{ name: "qwen-yerel" }] })], [/\/v1\/chat\/completions$/, tamam("ok")]]);
  const r = await M.metinIste({ sira: ["ollama"], fetch: f, ...sessiz, istek: "x" });
  assert.equal(r.model, "qwen-yerel"); assert.equal(r.saglayici, "ollama");
  assert.equal(f.kayit[1].url, "http://127.0.0.1:9/v1/chat/completions");
  assert.equal(f.kayit[1].basliklar.Authorization, undefined, "Ollama'ya anahtar gitmez");
  const bos = sahteFetch([[/\/api\/tags$/, yanit(200, { models: [] })]]);
  await assert.rejects(M.metinIste({ sira: ["ollama"], fetch: bos, ...sessiz, istek: "x" }), e => e.kod === "anahtar_yok");
});

test("finish_reason length -> kesik/max_tokens; bos yanit ve HTTP hatasi siradakine gecirir", async () => {
  process.env.MISTRAL_API_KEY = "m"; process.env.MISTRAL_MODEL = "mm";
  process.env.GEMINI_API_KEY = "ge"; process.env.GEMINI_MODEL = "gm";
  const f = sahteFetch([[/mistral/, yanit(429, { error: "rate" })],
    [/generativelanguage/, tamam("uzun", { choices: [{ message: { content: "uzun" }, finish_reason: "length" }] })]]);
  const r = await M.metinIste({ sira: ["mistral", "gemini"], fetch: f, ...sessiz, istek: "x" });
  assert.equal(r.saglayici, "gemini"); assert.equal(r.kesik, true); assert.equal(r.durum, "max_tokens");
  const f2 = sahteFetch([[/mistral/, tamam("   ")]]);
  await assert.rejects(M.metinIste({ sira: ["mistral"], fetch: f2, ...sessiz, istek: "x" }),
    e => e.kod === "metin_saglayici_yok" && e.cikis === 3 && /boş yanıt/.test(e.detay));
});

test("Cloudflare: hesap kimligi adrese girer, OpenAI uyumlu uca gider", async () => {
  process.env.CF_ACCOUNT_ID = "hesap1"; process.env.CF_API_TOKEN = "t"; process.env.CF_METIN_MODEL = "@cf/vendor/model";
  const f = sahteFetch([[/cloudflare/, tamam("cf")]]);
  const r = await M.metinIste({ sira: ["cloudflare"], fetch: f, ...sessiz, istek: "x" });
  assert.equal(r.metin, "cf");
  assert.equal(f.kayit[0].url, "https://api.cloudflare.com/client/v4/accounts/hesap1/ai/v1/chat/completions");
});

test("Claude once: anahtar ya da sahte istemci varsa ilk o; hata verirse yedege gecer; tek gercek hata Claude ise aynen firlatilir", async () => {
  const istemci = (davranis) => ({ messages: { stream: () => ({ on() {}, finalMessage: davranis }) } });
  const iyi = istemci(async () => ({ content: [{ type: "text", text: "claude metni" }], usage: {}, stop_reason: "end_turn" }));
  const r = await M.metinIste({ istemci: iyi, model: "claude-haiku-4-5", istek: "x", sistem: "s", ...sessiz });
  assert.equal(r.saglayici, "claude"); assert.equal(r.metin, "claude metni");
  assert.equal(M.claudeOnce({ istemci: iyi }), true);
  const kotu = istemci(async () => { const e = new Error("invalid x-api-key"); e.status = 401; throw e; });
  await assert.rejects(M.metinIste({ istemci: kotu, model: "claude-haiku-4-5", istek: "x", ...sessiz }), e => e.kod === "claude_anahtar");
  process.env.GROQ_API_KEY = "g"; process.env.GROQ_MODEL = "gm";
  const f = sahteFetch([[/groq/, tamam("yedek")]]);
  const r2 = await M.metinIste({ istemci: kotu, sira: ["claude", "groq"], fetch: f, model: "claude-haiku-4-5", istek: "x", ...sessiz });
  assert.equal(r2.saglayici, "groq"); assert.equal(r2.metin, "yedek");
});

test("hicbir saglayici yoksa 'anahtar_yok' (cikis 2), cozumde ucretsiz yollar yazar", async () => {
  await assert.rejects(M.metinIste({ sira: ["claude", "groq"], ...sessiz, istek: "x" }),
    e => e.kod === "anahtar_yok" && e.cikis === 2 && /ANTHROPIC_API_KEY yok/.test(e.message) && /Ollama/.test(e.cozum) && /:free/.test(e.cozum));
  assert.equal(M.claudeOnce({ sira: ["claude", "ollama"] }), false);
});

test("node --test altinda METIN_SIRA yoksa gercek Ollama'ya kendiliginden gidilmez", () => {
  assert.ok(process.env.NODE_TEST_CONTEXT, "bu test node --test ile calisir");
  assert.ok(!M.durum({}).some(d => d.ad === "ollama"));
  process.env.METIN_SIRA = "ollama";
  assert.deepEqual(M.durum({}).map(d => d.ad), ["ollama"]);
});

test("Ollama: OLLAMA_MODEL bossa onerilen Turkce model (qwen3:8b) secilir, kodlama modeli atlanir", () => {
  const M = require("../lib/metin-saglayici");
  assert.equal(M.ollamaModelSec([{ name: "qwen2.5-coder:7b" }, { name: "llama3.2:3b" }, { name: "qwen3:8b" }], "").model, "qwen3:8b");
  assert.equal(M.ollamaModelSec([{ name: "qwen2.5-coder:7b" }, { name: "llama3.2:3b" }], "").model, "llama3.2:3b");
});

test("dusunceAyikla: <think> bloklari ve kesik dusunce metinden atilir", () => {
  const M = require("../lib/metin-saglayici");
  assert.equal(M.dusunceAyikla("<think>\nplan\n</think>\n\nMerhaba dünya."), "Merhaba dünya.");
  assert.equal(M.dusunceAyikla("<think>yarim kalan"), "");
  assert.equal(M.dusunceAyikla("Düz metin"), "Düz metin");
});

test("openaiIste: qwen3 modelinde /no_think eklenir, yanit <think> icermez", async () => {
  const M = require("../lib/metin-saglayici");
  let govde = null;
  const fetch = async (url, o) => { govde = JSON.parse(o.body); return { ok: true, status: 200, text: async () => JSON.stringify({ choices: [{ message: { content: "<think></think>\n\nÇeviri" }, finish_reason: "stop" }], usage: {} }) }; };
  const r = await M.openaiIste("ollama", { model: "qwen3:8b", url: "http://127.0.0.1:11434/v1/chat/completions", kok: "http://127.0.0.1:11434", yerel: true }, { fetch, sistem: "Çevir.", istek: "Hello" });
  assert.equal(r.metin, "Çeviri");
  assert.match(govde.messages[0].content, /\/no_think$/);
});
