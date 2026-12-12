// lib/metin-saglayici.js — metin yazdiran tek katman: Claude varsa once Claude, sonra ucretsiz yedekler.
//
// Sira (METIN_SIRA ile degistirilebilir, virgulle: "ollama,groq,claude"):
//   claude      ANTHROPIC_API_KEY                       (ucretli; senaryo-claude-istemci uzerinden)
//   ollama      anahtarsiz, yerel (OLLAMA_URL, varsayilan http://127.0.0.1:11434)
//               OLLAMA_MODEL bossa kurulu ilk model kullanilir (/api/tags)
//   groq        GROQ_API_KEY + GROQ_MODEL
//   openrouter  OPENROUTER_API_KEY + OPENROUTER_MODEL   (yalniz ":free" ile biten model; ucretliye para harcatmaz)
//   cloudflare  CF_ACCOUNT_ID + CF_API_TOKEN + CF_METIN_MODEL
//   mistral     MISTRAL_API_KEY + MISTRAL_MODEL
//   gemini      GEMINI_API_KEY + GEMINI_MODEL
// Model adlari ve sinirlar koda gomulmez: hepsi .env'den gelir. Modeli yazilmamis saglayici atlanir (neden yazilir).
// <AD>_MAKS_TOKEN (orn. GROQ_MAKS_TOKEN) istenen cikis tokenini o saglayicida sinirlar; METIN_ZAMAN_ASIMI_SN istek suresi.
// Claude disindakilerin hepsi OpenAI uyumlu /chat/completions ucu: tek istemci (openaiIste).
// Bir saglayici hata verirse (anahtar, limit, ag, bos yanit) siradakine gecilir; hepsi duserse tek ozet hata.
// Ag ENJEKSIYONLA degisir: o.fetch (testler), o.istemci (Claude sahte istemcisi).
"use strict";
const ortak = require("./ortak");
const kullanim = require("./senaryo-kullanim");
const C = require("./senaryo-claude-istemci");

const { OrtakHata, CIKIS } = ortak;
const env = ad => ortak.envOku(ad);

const VARSAYILAN_SIRA = ["claude", "ollama", "groq", "openrouter", "cloudflare", "mistral", "gemini"];

// Her saglayici: { ad, etiket, yapilandir() -> {tamam:true, url, anahtar, model} | {tamam:false, neden} }
const OPENAI_SAGLAYICILAR = {
  ollama: {
    etiket: "Ollama (yerel)",
    yapilandir: () => {
      const kok = (env("OLLAMA_URL") || "http://127.0.0.1:11434").replace(/\/+$/, "");
      return { tamam: true, kok, url: kok + "/v1/chat/completions", anahtar: "", model: env("OLLAMA_MODEL"), yerel: true };
    },
  },
  groq: {
    etiket: "Groq",
    yapilandir: () => anahtarli("GROQ_API_KEY", "GROQ_MODEL", "https://api.groq.com/openai/v1/chat/completions"),
  },
  openrouter: {
    etiket: "OpenRouter",
    yapilandir: () => {
      const r = anahtarli("OPENROUTER_API_KEY", "OPENROUTER_MODEL", "https://openrouter.ai/api/v1/chat/completions");
      if (r.tamam && !/:free$/i.test(r.model))
        return { tamam: false, neden: "OPENROUTER_MODEL ':free' ile bitmiyor (ücretli model kullanılmaz)" };
      return r;
    },
  },
  cloudflare: {
    etiket: "Cloudflare Workers AI",
    yapilandir: () => {
      const hesap = env("CF_ACCOUNT_ID");
      if (!hesap) return { tamam: false, neden: "CF_ACCOUNT_ID yok" };
      return anahtarli("CF_API_TOKEN", "CF_METIN_MODEL",
        "https://api.cloudflare.com/client/v4/accounts/" + encodeURIComponent(hesap) + "/ai/v1/chat/completions");
    },
  },
  mistral: {
    etiket: "Mistral",
    yapilandir: () => anahtarli("MISTRAL_API_KEY", "MISTRAL_MODEL", "https://api.mistral.ai/v1/chat/completions"),
  },
  gemini: {
    etiket: "Gemini",
    yapilandir: () => anahtarli("GEMINI_API_KEY", "GEMINI_MODEL", "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"),
  },
};

function anahtarli(anahtarAd, modelAd, url) {
  const anahtar = env(anahtarAd);
  if (!anahtar) return { tamam: false, neden: anahtarAd + " yok", anahtarYok: true };
  const model = env(modelAd);
  if (!model) return { tamam: false, neden: modelAd + " yazılmamış (.env)" };
  return { tamam: true, url, anahtar, model };
}

function siraOku() {
  const ham = env("METIN_SIRA");
  if (!ham) return VARSAYILAN_SIRA.slice();
  const s = ham.split(",").map(x => x.trim().toLowerCase()).filter(x => VARSAYILAN_SIRA.includes(x));
  return s.length ? [...new Set(s)] : VARSAYILAN_SIRA.slice();
}

// Claude sistemi blok dizisi olabilir ({type:"text", text, cache_control}); OpenAI tarafi duz metin ister
function sistemMetni(sistem) {
  if (Array.isArray(sistem)) return sistem.map(b => (b && (b.text || "")) || "").join("\n\n");
  return String(sistem || "");
}

const sayiEnv = ad => { const n = Number(env(ad)); return Number.isFinite(n) && n > 0 ? n : 0; };

async function zamanliFetch(f, url, secenek, ms) {
  const ac = new AbortController();
  const z = setTimeout(() => ac.abort(), ms);
  try { return await f(url, Object.assign({}, secenek, { signal: ac.signal })); }
  catch (e) { if (ac.signal.aborted) throw Object.assign(new Error("zaman aşımı (" + Math.round(ms / 1000) + " sn)"), { zamanAsimi: true }); throw e; }
  finally { clearTimeout(z); }
}

// Kodlama/gomme modelleri metin (senaryo, ceviri) yolunda kullanilmaz: Turkce anlatimlari zayif.
const METIN_DISI = /(coder|code|embed|starcoder|codellama|deepseek-coder|nomic|bge|minilm)/i;
const metinModeliMi = ad => !!ad && !METIN_DISI.test(ad);
// OLLAMA_MODEL bos ve bunlardan biri kuruluysa o secilir (Turkcesi iyi, 8 GB ekran kartina sigan genel modeller; Apache-2.0 / acik lisans).
const ONERILEN_OLLAMA = ["qwen3:8b", "qwen3:14b", "qwen3", "qwen2.5:7b", "gemma3:12b", "gemma3", "llama3.1:8b"];
const kokAd = a => String(a).replace(/:latest$/, "");
// Kurulu modellerden metin icin uygun olani sec: once OLLAMA_MODEL (kuruluysa), sonra kodlama/gomme olmayan ilk model
function ollamaModelSec(modeller, istenen) {
  const adlar = (modeller || []).map(m => m && (m.name || m.model)).filter(Boolean);
  if (istenen) return { model: istenen, kurulu: adlar.some(a => a === istenen || a === istenen + ":latest") };
  const m = ONERILEN_OLLAMA.map(o => adlar.find(a => kokAd(a) === o)).find(Boolean) || adlar.find(metinModeliMi);
  return { model: m || "", kurulu: !!m, yalnizKod: !m && adlar.length > 0 };
}

// Ollama'da model yazilmadiysa uygun kurulu modeli sec (hic yoksa anlasilir hata)
async function ollamaModeli(y, f) {
  if (y.model) return y.model;
  const r = await zamanliFetch(f, y.kok + "/api/tags", { method: "GET" }, 4000);
  if (!r.ok) throw new Error("Ollama model listesi alınamadı (HTTP " + r.status + ")");
  const j = await r.json();
  const s = ollamaModelSec(j && j.models, "");
  if (s.yalnizKod) throw new Error("Ollama'da yalnız kodlama modeli kurulu; senaryo/çeviri için genel bir model indir ve OLLAMA_MODEL'e yaz");
  if (!s.model) throw new Error("Ollama çalışıyor ama kurulu model yok (ör. 'ollama pull <model>')");
  return s.model;
}

// ---------------------------------------------------------------- panel icin durum yoklamasi (onbellekli)
let sonYoklama = { zaman: 0, calisiyor: false, model: "", kurulu: false, modeller: [], neden: "henüz yoklanmadı" };
/** Ollama calisiyor mu, metin modeli hangisi? Hic firlatmaz. Sonuc onbellege yazilir (ucretsizHazir bunu okur). */
async function ollamaYokla(o) {
  const s = o || {};
  const f = s.fetch || globalThis.fetch;
  const kok = OPENAI_SAGLAYICILAR.ollama.yapilandir().kok;
  const istenen = env("OLLAMA_MODEL");
  let sonuc;
  // test altinda (sahte fetch verilmediyse) makinedeki gercek Ollama yoklanmaz: siraSec ile ayni kural
  if (!s.fetch && process.env.NODE_TEST_CONTEXT && !env("METIN_SIRA")) {
    sonYoklama = { zaman: Date.now(), calisiyor: false, model: istenen || "", kurulu: false, modeller: [], neden: "test ortamında yoklanmadı" };
    return Object.assign({}, sonYoklama);
  }
  try {
    const r = await zamanliFetch(f, kok + "/api/tags", { method: "GET" }, s.zamanAsimiMs || 1500);
    if (!r.ok) throw new Error("HTTP " + r.status);
    const j = await r.json();
    const adlar = (j && Array.isArray(j.models) ? j.models : []).map(m => m && (m.name || m.model)).filter(Boolean);
    const sec = ollamaModelSec(j && j.models, istenen);
    const neden = !adlar.length ? "kurulu model yok" : sec.yalnizKod ? "yalnız kodlama modeli kurulu (" + adlar.join(", ") + ")"
      : istenen && !sec.kurulu ? "OLLAMA_MODEL (" + istenen + ") kurulu değil" : "";
    sonuc = { zaman: Date.now(), calisiyor: true, model: sec.model, kurulu: sec.kurulu, modeller: adlar, neden };
  } catch (e) {
    sonuc = { zaman: Date.now(), calisiyor: false, model: istenen || "", kurulu: false, modeller: [], neden: "Ollama çalışmıyor (" + kok + ")" };
  }
  sonYoklama = sonuc;
  return Object.assign({}, sonuc);
}
const yoklamaOnbellek = () => Object.assign({}, sonYoklama);

/** Claude disinda (anahtarsiz/ucretsiz) metin yazabilecek bir yol var mi? Ag cagrisi yapmaz: Ollama icin son yoklamaya bakar. */
function ucretsizHazir(o) {
  const s = Object.assign({}, o || {}, { istemci: undefined });
  const liste = durum(Object.assign(s, { sira: siraOku().filter(x => x !== "claude") }));
  if (liste.some(d => d.hazir && d.ad !== "ollama")) return true;
  return liste.some(d => d.ad === "ollama") && sonYoklama.calisiyor && sonYoklama.kurulu;
}
/** Ilk hazir ucretsiz saglayicinin etiketi (panelde gosterilir) ya da "" */
function ucretsizEtiket() {
  const liste = durum({ sira: siraOku().filter(x => x !== "claude") });
  for (const d of liste) {
    if (d.ad === "ollama") { if (sonYoklama.calisiyor && sonYoklama.kurulu) return "Ollama (" + sonYoklama.model + ")"; continue; }
    if (d.hazir) return d.etiket;
  }
  return "";
}

// Dusunen modeller (Qwen3, DeepSeek-R1) yanita <think>...</think> koyabilir: metne girmesin. Kapanmamis blok varsa (kesik) atilir.
function dusunceAyikla(m) {
  return String(m || "").replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/^\s*<think>[\s\S]*$/i, "").replace(/^\s+/, "");
}

// OpenAI uyumlu tek istemci. Donus: claudeIste ile ayni bicim.
async function openaiIste(ad, y, o) {
  const f = o.fetch || globalThis.fetch;
  if (typeof f !== "function") throw new Error("fetch yok (Node 22+ gerekir)");
  const model = ad === "ollama" ? await ollamaModeli(y, f) : y.model;
  const sinir = sayiEnv(ad.toUpperCase() + "_MAKS_TOKEN");
  const maks = sinir ? Math.min(sinir, o.maksToken || sinir) : (o.maksToken || 0);
  const govde = { model, messages: [] };
  // Qwen3 "dusunme" kipini kapat (/no_think): senaryo/ceviride dusunce metni gereksiz ve sureyi uzatir
  const sis = sistemMetni(o.sistem) + (ad === "ollama" && /^qwen3/i.test(model) ? "\n\n/no_think" : "");
  if (sis.trim()) govde.messages.push({ role: "system", content: sis.trim() });
  govde.messages.push({ role: "user", content: String(o.istek || "") });
  if (maks) govde.max_tokens = maks;
  const basliklar = { "Content-Type": "application/json" };
  if (y.anahtar) basliklar.Authorization = "Bearer " + y.anahtar;
  const sure = (sayiEnv("METIN_ZAMAN_ASIMI_SN") * 1000) || o.zamanAsimiMs || 10 * 60 * 1000;
  let r;
  try { r = await zamanliFetch(f, y.url, { method: "POST", headers: basliklar, body: JSON.stringify(govde) }, sure); }
  catch (e) {
    if (y.yerel && !e.zamanAsimi) throw new Error("Ollama çalışmıyor (" + y.kok + "); kuruluysa 'ollama serve'");
    throw e;
  }
  const ham = await r.text();
  if (!r.ok) {
    const e = new Error("HTTP " + r.status + (ham ? " — " + ham.replace(/\s+/g, " ").slice(0, 120) : ""));
    e.status = r.status; throw e;
  }
  let j; try { j = JSON.parse(ham); } catch (e) { throw new Error("yanıt JSON değil"); }
  const sec = j && Array.isArray(j.choices) && j.choices[0];
  const metin = dusunceAyikla(sec && sec.message && typeof sec.message.content === "string" ? sec.message.content : "");
  if (!metin.trim()) throw new Error("boş yanıt");
  const u = (j && j.usage) || {};
  const kesik = sec.finish_reason === "length";
  if (o.onMetin) { try { o.onMetin(metin); } catch (e) { /* ilerleme yazilamadi; isi bozma */ } }
  const giris = u.prompt_tokens || 0, cikis = u.completion_tokens || 0;
  if (o.is) {
    try { kullanim.kullanimEkle(o.is, { betik: o.betik || "", saglayici: ad, model, giris, cikis, kredi: 0, usd: 0, not: o.not || "" }); }
    catch (e) { /* kayit yazilamadi; isi bozma */ }
  }
  return { metin, durum: kesik ? "max_tokens" : "end_turn", giris, cikis, usd: 0, kesik, model, saglayici: ad };
}

/** Hangi saglayicilar denenebilir? [{ad, etiket, hazir, neden}] — ag cagrisi yapmaz. */
// o.sira verilirse o kullanilir; sahte Claude istemcisi (o.istemci) verilip sira verilmezse yalniz Claude denenir
// (testler ve gomulu kullanim yerel Ollama'ya kendiliginden gitmesin).
function siraSec(s) {
  if (Array.isArray(s.sira)) return s.sira.filter(x => VARSAYILAN_SIRA.includes(x));
  if (s.istemci) return ["claude"];
  // node --test altinda (NODE_TEST_CONTEXT; lib/egitim.js ile ayni kural) makinedeki gercek Ollama'ya kendiliginden gidilmez:
  // testler hizli ve tekrarlanabilir kalsin. METIN_SIRA acikca verilirse ona uyulur.
  if (process.env.NODE_TEST_CONTEXT && !env("METIN_SIRA")) return siraOku().filter(x => x !== "ollama");
  return siraOku();
}

function durum(o) {
  const s = o || {};
  return siraSec(s).map(ad => {
    if (ad === "claude") {
      const hazir = !!(s.istemci || C.claudeAnahtari());
      return { ad, etiket: "Claude", hazir, neden: hazir ? "" : "ANTHROPIC_API_KEY yok", ucretli: true };
    }
    const y = OPENAI_SAGLAYICILAR[ad].yapilandir();
    return { ad, etiket: OPENAI_SAGLAYICILAR[ad].etiket, hazir: y.tamam, neden: y.tamam ? "" : y.neden, anahtarYok: !!y.anahtarYok, model: y.model || "" };
  });
}

/** Claude sirada ilk denenecek hazir saglayici mi? (maliyet denetimi yalniz o zaman anlamli) */
function claudeOnce(o) {
  const ilk = durum(o).find(d => d.hazir);
  return !!ilk && ilk.ad === "claude";
}

/**
 * Metin iste: sirayla dener, ilk basarani dondurur.
 * o: claudeIste secenekleri (is, betik, istemci, anahtar, model, sistem, istek, maksToken, effort, onMetin, zamanAsimiMs, not)
 *    + fetch (test), log (uyari satirlari; varsayilan ortak.uyari)
 * Donus: {metin, durum, giris, cikis, usd, kesik, model, saglayici}
 */
async function metinIste(o) {
  const log = o.log || (m => ortak.uyari(m));
  const liste = durum(o);
  const hatalar = [], denenen = [];
  for (const d of liste) {
    if (!d.hazir) continue;
    try {
      if (d.ad === "claude") {
        const r = await C.claudeIste(o);
        return Object.assign(r, { saglayici: "claude" });
      }
      const y = OPENAI_SAGLAYICILAR[d.ad].yapilandir();
      // Claude icin secilen model adi (claude-...) baska saglayiciya gitmesin
      return await openaiIste(d.ad, y, Object.assign({}, o, { model: undefined }));
    } catch (e) {
      const m = String((e && e.message) || e).split("\n")[0].slice(0, 160);
      hatalar.push(d.etiket + ": " + m);
      denenen.push({ d, e });
      log(d.etiket + " olmadı (" + m + "); sıradaki metin sağlayıcısı deneniyor.");
    }
  }
  // Tek gercek hata varsa (Ollama yalniz kurulu degil diye dustuyse) onu oldugu gibi ver: Claude'un anahtar/kredi mesaji kaybolmasin
  const gercek = denenen.filter(x => !(x.d.ad === "ollama" && /^Ollama çalışmıyor/.test(String(x.e && x.e.message))));
  if (gercek.length === 1 && gercek[0].e instanceof OrtakHata) throw gercek[0].e;
  const atlanan = liste.filter(d => !d.hazir && !d.anahtarYok && d.ad !== "claude").map(d => d.etiket + ": " + d.neden);
  const cozum = "Ücretsiz yol: Ollama'yı kur (ollama.com), bir model indir ('ollama pull <model>') ve 'ollama serve' açık kalsın. " +
    "Ya da .env'e bir ücretsiz sağlayıcı yaz (GROQ_API_KEY+GROQ_MODEL, OPENROUTER_API_KEY+OPENROUTER_MODEL (:free), " +
    "CF_METIN_MODEL, MISTRAL_API_KEY+MISTRAL_MODEL, GEMINI_API_KEY+GEMINI_MODEL) veya ANTHROPIC_API_KEY. Metni ajan da yazabilir.";
  const detay = hatalar.concat(atlanan).join(" | ");
  // Hicbir sey yapilandirilmamis ve Ollama da yoksa: girdi/yapilandirma hatasi (eski 'anahtar_yok' ile ayni kod)
  const yapilandirilmis = liste.some(d => d.hazir && d.ad !== "ollama");
  if (!yapilandirilmis)
    throw new OrtakHata("anahtar_yok", "Metin yazacak sağlayıcı yok: ANTHROPIC_API_KEY yok, Ollama çalışmıyor ve ücretsiz sağlayıcı anahtarı girilmemiş.", { cikis: CIKIS.GIRDI, cozum, detay });
  throw new OrtakHata("metin_saglayici_yok", "Hiçbir metin sağlayıcısı yanıt vermedi.", { cikis: CIKIS.SERVIS, cozum, detay });
}

module.exports = { metinIste, durum, claudeOnce, openaiIste, sistemMetni, siraOku, VARSAYILAN_SIRA, OPENAI_SAGLAYICILAR,
  ollamaYokla, yoklamaOnbellek, ucretsizHazir, ucretsizEtiket, ollamaModelSec, metinModeliMi, dusunceAyikla, ONERILEN_OLLAMA };
