#!/usr/bin/env node
// Belgeyi Markdown'a cevirir (PDF, Word, Excel, PowerPoint, HTML, CSV, JSON, XML, EPUB, ZIP...): ajan sponsor brief'ini,
// sozlesmeyi ya da tabloyu okuyabilsin diye. Motor: MarkItDown (Microsoft, MIT). Bu depoya paketlenmez, kalici kurulum yapmaz:
//   1) `markitdown` komutu varsa onu, 2) yoksa `uvx markitdown` (uv'nin gecici ortami), 3) ikisi de yoksa kurulum komutunu yazar.
//   node araclar/belge-oku.js <dosya> [--cikti cikti.md]   cikti verilmezse ekrana basar
// .md/.txt dosyalari dogrudan okunur. Cikis: 0 tamam, 1 donusturme hatasi, 2 girdi yok / motor yok.
// Ayni dosya Otopilot'ta araclar/, AgentRoom'da kaynaklar/ altinda; birinde degistirirsen digerine de kopyala (yalniz yol adlari farkli).
"use strict";
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const DUZ_METIN = new Set([".md", ".markdown", ".txt"]);
const DESTEK = new Set([".pdf", ".docx", ".doc", ".pptx", ".xlsx", ".xls", ".html", ".htm", ".csv", ".json", ".xml", ".epub", ".zip", ".msg", ".rtf"]);

// Denenecek komutlar, sirayla. Windows'ta uv/markitdown .exe oldugu icin shell gerekmez.
function komutAdaylari(dosya) {
  return [
    { komut: "markitdown", args: [dosya] },
    { komut: "uvx", args: ["--from", "markitdown[all]", "markitdown", dosya] },
  ];
}

function desteklenir(dosya) {
  const u = path.extname(dosya).toLowerCase();
  return DUZ_METIN.has(u) ? "duz" : DESTEK.has(u) ? "donustur" : null;
}

function calistir(dosya, calistirici = spawnSync) {
  for (const a of komutAdaylari(dosya)) {
    const r = calistirici(a.komut, a.args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, windowsHide: true, timeout: 300000 });
    if (r.error && r.error.code === "ENOENT") continue; // bu komut yok, siradakini dene
    if (r.status === 0 && r.stdout) return { ok: true, md: r.stdout, motor: a.komut };
    return { ok: false, hata: (r.stderr || (r.error && r.error.message) || "bilinmeyen hata").trim().slice(-800), motor: a.komut };
  }
  return { ok: false, motorYok: true };
}

function ana(args, calistirici) {
  const i = args.indexOf("--cikti");
  const cikti = i >= 0 ? args[i + 1] : "";
  const dosya = args.find((a, j) => !a.startsWith("--") && args[j - 1] !== "--cikti");
  if (!dosya) { console.error("Kullanım: node araclar/belge-oku.js <dosya> [--cikti cikti.md]"); return 2; }
  if (!fs.existsSync(dosya)) { console.error("✗ Dosya yok: " + dosya); return 2; }
  const tur = desteklenir(dosya);
  if (!tur) { console.error("✗ Desteklenmeyen uzantı: " + path.extname(dosya) + " (desteklenen: " + [...DESTEK, ...DUZ_METIN].join(" ") + ")"); return 2; }

  let md;
  if (tur === "duz") md = fs.readFileSync(dosya, "utf8");
  else {
    const r = calistir(path.resolve(dosya), calistirici);
    if (r.motorYok) {
      console.error("✗ MarkItDown bulunamadı. Bir kez kur (kullanıcı onayıyla):\n" +
        "    pip install \"markitdown[all]\"      ya da   uv tool install \"markitdown[all]\"\n" +
        "  uv kuruluysa kurulumsuz da çalışır: uvx --from \"markitdown[all]\" markitdown <dosya>");
      return 2;
    }
    if (!r.ok) { console.error(`✗ Dönüştürülemedi (${r.motor}): ${r.hata}`); return 1; }
    md = r.md;
  }
  if (cikti) { fs.writeFileSync(cikti, md); console.log(`✓ ${dosya} → ${cikti} (${md.length} karakter)`); }
  else process.stdout.write(md);
  return 0;
}

if (require.main === module) process.exitCode = ana(process.argv.slice(2));
module.exports = { ana, komutAdaylari, desteklenir, calistir };
