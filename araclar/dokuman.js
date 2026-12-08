#!/usr/bin/env node
// Bir kutuphanenin GUNCEL dokumanindan, soruya uyan parcalari getirir: ajan eski/uydurma API yazmasin diye
// (Remotion, three.js, ffmpeg, Next.js, Expo...). Kaynak: Context7 (Upstash, MIT) acik REST API'si. Kurulum ve anahtar gerekmez;
// .env'de CONTEXT7_API_KEY varsa daha yuksek limit icin gonderilir (ucretsiz anahtar: context7.com/dashboard).
//   node araclar/dokuman.js <kutuphane> "<soru>" [--token 5000]   en iyi eslesen kutuphanenin ilgili dokumani
//   node araclar/dokuman.js --ara <kutuphane> ["<soru>"]          aday kutuphaneler (kimlik, yildiz, guven puani)
//   node araclar/dokuman.js /sahip/depo "<soru>"                   kimlik biliniyorsa aramayi atlar
// Cikis: 0 tamam, 1 ag/servis hatasi, 2 girdi yok / kutuphane bulunamadi.
// Ayni dosya Otopilot'ta araclar/, AgentRoom'da kaynaklar/ altinda; birinde degistirirsen digerine de kopyala (yalniz yol adlari farkli).
"use strict";

const KOK = "https://context7.com/api/v2";
const ZAMAN_ASIMI = 30000;

function aramaUrl(ad, soru) {
  const q = new URLSearchParams({ libraryName: String(ad || ""), query: String(soru || ad || "") });
  return `${KOK}/libs/search?${q}`;
}
function baglamUrl(kimlik, soru, token) {
  const q = new URLSearchParams({ libraryId: kimlik, query: String(soru || ""), type: "txt" });
  if (token) q.set("tokens", String(token));
  return `${KOK}/context?${q}`;
}
const kimlikMi = (s) => /^\/[\w.-]+\/[\w.-]+(\/[\w.-]+)?$/.test(String(s || ""));

// En iyi aday: once tam ad/baslik eslesmesi, sonra guven puani ve yildiz.
function enIyi(sonuclar, ad) {
  const n = String(ad || "").toLowerCase();
  const puan = (r) => ((r.title || "").toLowerCase() === n || (r.id || "").toLowerCase().endsWith("/" + n) ? 1000 : 0) + (r.trustScore || 0) * 10 + Math.log10((r.stars || 0) + 1);
  return [...(sonuclar || [])].filter((r) => r && r.id).sort((a, b) => puan(b) - puan(a))[0] || null;
}

// Anahtar: ortam degiskeni, yoksa deponun kokundeki .env (bu klasorun bir ustu). Yoksa anahtarsiz.
function anahtar() {
  if (process.env.CONTEXT7_API_KEY) return process.env.CONTEXT7_API_KEY.trim();
  try {
    const s = require("fs").readFileSync(require("path").join(__dirname, "..", ".env"), "utf8");
    const m = s.match(/^\s*CONTEXT7_API_KEY\s*=\s*["']?([^"'\s#]+)/m);
    return m ? m[1] : "";
  } catch { return ""; }
}

async function getir(url, json) {
  const h = { "User-Agent": "otopilot-dokuman" };
  const k = anahtar();
  if (k) h.Authorization = "Bearer " + k;
  const r = await fetch(url, { headers: h, signal: AbortSignal.timeout(ZAMAN_ASIMI) });
  if (!r.ok) {
    const e = new Error(r.status === 429 ? "istek sınırı doldu (429); biraz bekle ya da CONTEXT7_API_KEY ekle" : `HTTP ${r.status}`);
    e.durum = r.status; throw e;
  }
  return json ? r.json() : r.text();
}

async function ana(args) {
  const ti = args.indexOf("--token");
  const token = ti >= 0 ? Number(args[ti + 1]) || 0 : 0;
  const ara = args[0] === "--ara";
  const kalan = args.filter((a, j) => !a.startsWith("--") && args[j - 1] !== "--token");
  const [ad, soru] = kalan;
  if (!ad || (!ara && !soru)) {
    console.error('Kullanım: node araclar/dokuman.js <kütüphane> "<soru>" [--token 5000]  |  --ara <kütüphane>');
    return 2;
  }
  try {
    let kimlik = kimlikMi(ad) ? ad : null;
    if (!kimlik) {
      const v = await getir(aramaUrl(ad, soru), true);
      const sonuclar = (v && v.results) || [];
      if (ara) {
        if (!sonuclar.length) { console.error("✗ Aday yok: " + ad); return 2; }
        for (const r of sonuclar.slice(0, 10)) console.log(`${r.id}  ⭐${r.stars ?? "?"}  güven ${r.trustScore ?? "?"}  — ${r.title}: ${(r.description || "").slice(0, 90)}`);
        return 0;
      }
      const s = enIyi(sonuclar, ad);
      if (!s) { console.error(`✗ "${ad}" için kütüphane bulunamadı. Adayları gör: --ara ${ad}`); return 2; }
      kimlik = s.id;
      console.error(`ℹ ${s.title} (${kimlik}) kullanılıyor; başka sürüm/depo için --ara ${ad}`);
    }
    const metin = await getir(baglamUrl(kimlik, soru, token), false);
    if (!metin.trim()) { console.error("✗ Bu soruya uyan doküman parçası yok; soruyu değiştir."); return 2; }
    process.stdout.write(metin.endsWith("\n") ? metin : metin + "\n");
    return 0;
  } catch (e) {
    console.error("✗ Context7: " + e.message);
    return 1;
  }
}

if (require.main === module) ana(process.argv.slice(2)).then((k) => { process.exitCode = k; });
module.exports = { ana, aramaUrl, baglamUrl, kimlikMi, enIyi };
