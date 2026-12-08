#!/usr/bin/env node
// Marka tasarim dili (DESIGN.md) indirici. Kaynak: awesome-design-md (VoltAgent, MIT), 130+ marka.
// Ajan bu dosyayi okuyup kapak, marka karti, site ya da uygulama arayuzunu o markanin gercek renk/font/aralik diline gore kurar.
//   node araclar/tasarim-md.js --liste                 tum markalar
//   node araclar/tasarim-md.js <marka> [hedef-klasor]   <hedef>/DESIGN.md yazar (varsayilan: bulunulan klasor)
//   node araclar/tasarim-md.js <marka> --yazdir         dosya yazmadan ekrana basar
// Kurulum yok; yalniz internet (GitHub). Cikis: 0 tamam, 1 ag hatasi, 2 girdi/marka bulunamadi.
// Ayni dosya Otopilot'ta araclar/, AgentRoom'da kaynaklar/ altinda; birinde degistirirsen digerine de kopyala (yalniz yol adlari farkli).
"use strict";
const fs = require("fs");
const path = require("path");

const DEPO = "VoltAgent/awesome-design-md";
const DAL = "main";
const LISTE_URL = `https://api.github.com/repos/${DEPO}/contents/design-md?ref=${DAL}`;
const hamUrl = (ad) => `https://raw.githubusercontent.com/${DEPO}/${DAL}/design-md/${encodeURIComponent(ad)}/DESIGN.md`;
const ZAMAN_ASIMI = 20000;

// "Linear", "linear app", "Mistral AI" -> "linear", "linear-app", "mistral-ai"
function adNormalize(s) {
  return String(s || "").trim().toLocaleLowerCase("en").replace(/[ı]/g, "i").replace(/[\s_]+/g, "-").replace(/[^a-z0-9.-]/g, "");
}

// Listeden en iyi eslesme: tam ad > noktasiz/tiresiz ayni > on ek. Birden cok on ek eslesmesi belirsizdir.
function eslestir(istek, liste) {
  const n = adNormalize(istek);
  if (!n) return { ad: null, adaylar: [] };
  const sade = (x) => x.replace(/[.-]/g, "");
  if (liste.includes(n)) return { ad: n, adaylar: [n] };
  const ayni = liste.filter((a) => sade(a) === sade(n));
  if (ayni.length === 1) return { ad: ayni[0], adaylar: ayni };
  const onek = liste.filter((a) => a.startsWith(n) || sade(a).startsWith(sade(n)));
  if (onek.length === 1) return { ad: onek[0], adaylar: onek };
  const icerir = onek.length ? onek : liste.filter((a) => sade(a).includes(sade(n)));
  return { ad: null, adaylar: icerir.slice(0, 12) };
}

function baslik(ad) {
  return `<!-- Kaynak: https://github.com/${DEPO}/tree/${DAL}/design-md/${ad} — awesome-design-md, MIT (c) 2026 VoltAgent.\n` +
    `     Marka adlari ve gorunumu ilgili sirketlere aittir; bu dosya yalniz stil referansidir, logo/marka taklidi icin kullanma. -->\n\n`;
}

async function getir(url, json) {
  const r = await fetch(url, { headers: { "User-Agent": "otopilot-tasarim-md", Accept: json ? "application/vnd.github+json" : "text/plain" }, signal: AbortSignal.timeout(ZAMAN_ASIMI) });
  if (!r.ok) { const e = new Error(`HTTP ${r.status}: ${url}`); e.durum = r.status; throw e; }
  return json ? r.json() : r.text();
}

async function markaListesi() {
  const v = await getir(LISTE_URL, true);
  return v.filter((x) => x.type === "dir").map((x) => x.name).sort();
}

async function ana(args) {
  if (!args.length || args.includes("-h") || args.includes("--yardim")) {
    console.log("Kullanım: node araclar/tasarim-md.js --liste | <marka> [hedef-klasör] [--yazdir]");
    return args.length ? 0 : 2;
  }
  let liste;
  try { liste = await markaListesi(); } catch (e) { console.error("✗ Marka listesi alınamadı: " + e.message); return 1; }
  if (args[0] === "--liste") { console.log(liste.length + " marka:\n" + liste.join("  ")); return 0; }

  const yazdir = args.includes("--yazdir");
  const kalan = args.filter((a) => !a.startsWith("--"));
  const { ad, adaylar } = eslestir(kalan[0], liste);
  if (!ad) {
    console.error(`✗ "${kalan[0]}" bulunamadı.` + (adaylar.length ? " Bunlardan biri mi: " + adaylar.join(", ") : " Tüm liste: --liste"));
    return 2;
  }
  let md;
  try { md = await getir(hamUrl(ad), false); } catch (e) { console.error("✗ İndirilemedi: " + e.message); return 1; }
  const metin = baslik(ad) + md;
  if (yazdir) { process.stdout.write(metin); return 0; }
  const hedef = path.resolve(kalan[1] || ".");
  if (!fs.existsSync(hedef) || !fs.statSync(hedef).isDirectory()) { console.error("✗ Hedef klasör yok: " + hedef); return 2; }
  const dosya = path.join(hedef, "DESIGN.md");
  if (fs.existsSync(dosya) && !args.includes("--uzerine")) {
    console.error("✗ " + dosya + " zaten var; üzerine yazmak için --uzerine ekle."); return 2;
  }
  fs.writeFileSync(dosya, metin);
  console.log(`✓ ${ad} tasarım dili → ${dosya} (${Math.round(metin.length / 1024)} KB). Arayüzü/kapak stilini bu dosyaya göre kur; logo ve marka adını kopyalama.`);
  return 0;
}

if (require.main === module) ana(process.argv.slice(2)).then((k) => { process.exitCode = k; });
module.exports = { ana, adNormalize, eslestir, hamUrl, baslik };
