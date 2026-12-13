// lib/comfyui.js — kullanicinin KENDI bilgisayarindaki ComfyUI'ye (GPL-3.0, ayri program) gorsel urettirir.
// Ucretsiz ve sinirsiz; ekran karti ister. Vidarc yalniz yerel HTTP API'sini kullanir (/prompt, /history, /view).
//
// .env:
//   COMFYUI_URL=http://127.0.0.1:8188        (bos = servis kapali; ComfyUI Desktop varsayilani 8000 olabilir)
//   COMFYUI_MODEL=sd_xl_base_1.0.safetensors  (models/checkpoints icindeki dosya adi; hazir is akisi icin)
//   COMFYUI_IS_AKISI=                         (istege bagli: kendi is akisin, API formatinda JSON dosya yolu;
//                                              icine {{prompt}} {{negative}} {{seed}} {{width}} {{height}} yaz)
//   COMFYUI_ADIM=25   COMFYUI_CFG=6.5
// Guvenlik: yalniz yerel adres (127.0.0.1 / localhost / ::1) kabul edilir; Vidarc disari istek atmaz.
"use strict";
const fs = require("fs");
const ortak = require("./ortak.js");

const VARSAYILAN_NEGATIF = "text, watermark, logo, signature, lowres, blurry, deformed, extra fingers";

function adresCoz(url) {
  let u;
  try { u = new URL(String(url || "").trim()); } catch (e) { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  if (!["127.0.0.1", "localhost", "[::1]", "::1"].includes(u.hostname)) return null;
  return u.origin;
}

function ayarOku(env) {
  const e = env || ortak.envOku;
  const taban = adresCoz(e("COMFYUI_URL"));
  return {
    taban,
    model: String(e("COMFYUI_MODEL") || "").trim(),
    isAkisi: String(e("COMFYUI_IS_AKISI") || "").trim(),
    adim: Math.max(4, Math.min(80, Number(e("COMFYUI_ADIM")) || 25)),
    cfg: Math.max(1, Math.min(20, Number(String(e("COMFYUI_CFG") || "").replace(",", ".")) || 6.5)),
  };
}

function hazirMi(env) {
  const a = ayarOku(env);
  if (!a.taban) return false;
  return !!(a.isAkisi || a.model);
}

// Hazir metinden-gorsele is akisi (ComfyUI'nin standart dugumleri; her SD1.5/SDXL checkpoint'iyle calisir)
function varsayilanAkis(a, o) {
  return {
    "4": { class_type: "CheckpointLoaderSimple", inputs: { ckpt_name: a.model } },
    "5": { class_type: "EmptyLatentImage", inputs: { width: o.en, height: o.boy, batch_size: 1 } },
    "6": { class_type: "CLIPTextEncode", inputs: { text: o.istem, clip: ["4", 1] } },
    "7": { class_type: "CLIPTextEncode", inputs: { text: o.negatif, clip: ["4", 1] } },
    "3": { class_type: "KSampler", inputs: { seed: o.tohum, steps: a.adim, cfg: a.cfg, sampler_name: "dpmpp_2m", scheduler: "karras",
      denoise: 1, model: ["4", 0], positive: ["6", 0], negative: ["7", 0], latent_image: ["5", 0] } },
    "8": { class_type: "VAEDecode", inputs: { samples: ["3", 0], vae: ["4", 2] } },
    "9": { class_type: "SaveImage", inputs: { filename_prefix: "vidarc", images: ["8", 0] } },
  };
}

// {{ad}} yer tutucularini doldurur; deger tek basina bir metin alaniysa sayiya cevrilir (seed/width/height)
function doldur(dugum, d) {
  if (Array.isArray(dugum)) return dugum.map(x => doldur(x, d));
  if (dugum && typeof dugum === "object") { const y = {}; for (const k of Object.keys(dugum)) y[k] = doldur(dugum[k], d); return y; }
  if (typeof dugum === "string") {
    const tam = /^\{\{\s*(\w+)\s*\}\}$/.exec(dugum);
    if (tam && d[tam[1]] !== undefined) return d[tam[1]];
    return dugum.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => (d[k] !== undefined ? String(d[k]) : m));
  }
  return dugum;
}

function akisKur(a, o) {
  if (!a.isAkisi) return varsayilanAkis(a, o);
  let ham;
  try { ham = JSON.parse(fs.readFileSync(a.isAkisi, "utf8")); }
  catch (e) { throw new Error("COMFYUI_IS_AKISI okunamadı: " + e.message); }
  if (ham && ham.nodes && ham.links) throw new Error("COMFYUI_IS_AKISI arayüz formatında; ComfyUI'de 'Export (API)' ile kaydet");
  return doldur(ham, { prompt: o.istem, negative: o.negatif, seed: o.tohum, width: o.en, height: o.boy });
}

const bekle = ms => new Promise(r => setTimeout(r, ms));

// -> Buffer (PNG). ek: {fetch, env, zamanAsimiMs, bekleMs}
async function uret(istem, en, boy, tohum, ek) {
  const o = ek || {};
  const getir = o.fetch || globalThis.fetch;
  const a = ayarOku(o.env);
  if (!a.taban) throw new Error("COMFYUI_URL tanımlı değil ya da yerel adres değil");
  const yuvarla = v => Math.max(256, Math.round((Number(v) || 1024) / 64) * 64);
  const akis = akisKur(a, { istem, negatif: o.negatif || VARSAYILAN_NEGATIF, tohum: Number(tohum) || 0, en: yuvarla(en), boy: yuvarla(boy) });
  const istemci = "vidarc_" + Date.now().toString(36);
  let r;
  try {
    r = await getir(a.taban + "/prompt", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt: akis, client_id: istemci }) });
  } catch (e) { throw new Error("ComfyUI'ye bağlanılamadı (" + a.taban + "). Açık mı?"); }
  if (!r.ok) {
    const g = await r.text().catch(() => "");
    const e = new Error("ComfyUI iş akışını reddetti: HTTP " + r.status + " " + g.replace(/\s+/g, " ").slice(0, 200)); e.kod = r.status; throw e;
  }
  const { prompt_id: id } = await r.json();
  if (!id) throw new Error("ComfyUI prompt_id döndürmedi");
  const son = Date.now() + (o.zamanAsimiMs || 300000);
  while (Date.now() < son) {
    await bekle(o.bekleMs !== undefined ? o.bekleMs : 1500);
    let h;
    try { h = await (await getir(a.taban + "/history/" + encodeURIComponent(id))).json(); } catch (e) { continue; }
    const kayit = h && h[id];
    if (!kayit) continue;
    const durum = kayit.status || {};
    if (durum.status_str === "error") {
      const m = (durum.messages || []).find(x => x[0] === "execution_error");
      throw new Error("ComfyUI hata verdi: " + ((m && m[1] && m[1].exception_message) || "bilinmiyor").slice(0, 200));
    }
    for (const cikti of Object.values(kayit.outputs || {})) {
      const g = (cikti.images || []).find(x => x.type === "output") || (cikti.images || [])[0];
      if (!g) continue;
      const q = new URLSearchParams({ filename: g.filename, subfolder: g.subfolder || "", type: g.type || "output" });
      const v = await getir(a.taban + "/view?" + q.toString());
      if (!v.ok) throw new Error("ComfyUI görseli veremedi: HTTP " + v.status);
      return Buffer.from(await v.arrayBuffer());
    }
  }
  throw new Error("ComfyUI zaman aşımı (" + Math.round((o.zamanAsimiMs || 300000) / 1000) + " sn)");
}

function kurulumCozumu() {
  return "ComfyUI'yi kur (NVIDIA GPU önerilir): Windows'ta 'winget install Comfy.ComfyUI-Desktop' ya da github.com/Comfy-Org/ComfyUI. " +
    "Bir checkpoint'i models/checkpoints'e koy, ComfyUI açıkken .env'e COMFYUI_URL=http://127.0.0.1:8188 ve COMFYUI_MODEL=<dosya adı> yaz.";
}

module.exports = { uret, hazirMi, ayarOku, adresCoz, doldur, varsayilanAkis, kurulumCozumu };
