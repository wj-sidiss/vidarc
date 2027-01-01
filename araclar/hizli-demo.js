// hizli-demo.js — Yeni kullanıcılar için tek komutla örnek iş oluşturur
// Kullanım: node araclar/hizli-demo.js   veya   npm run demo
// Amaç: Kurulumdan sonra "bu gerçekten çalışıyor" hissini vermek.
// Anahtarsız yol: Wikimedia + Edge ses (veya sistem sesi).
"use strict";

const { spawn } = require("child_process");
const path = require("path");

const KOK = path.resolve(__dirname, "..");

const ORNEK = {
  ad: "demo-aqueducts",
  baslik: "How Roman Aqueducts Still Work Today",
  nis: "Ancient Roman aqueducts: engineering that still functions after 2000 years. Focus on gravity, arches, and the Aqua Appia / Aqua Claudia examples. Keep it visual and under 45 seconds.",
  format: "short",
  sure: "0.75",
  dil: "en"
};

function calistir(komut, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(komut, args, { cwd: KOK, stdio: "inherit" });
    p.on("close", code => code === 0 ? resolve() : reject(new Error(`${komut} çıkış kodu ${code}`)));
    p.on("error", reject);
  });
}

async function main() {
  console.log("🎬 Vidarc Hızlı Demo");
  console.log("Örnek konu:", ORNEK.nis.split(".")[0]);
  console.log("Biçim: Shorts · Dil: İngilizce · Hedef: ~45 sn\n");

  // Doktor (sessiz devam)
  try {
    await calistir(process.execPath, ["araclar/doktor.js", "--json"]);
  } catch (_) {
    console.log("(Doktor uyarısı oldu, devam ediliyor)\n");
  }

  // İş oluştur
  console.log("İş oluşturuluyor...");
  const args = [
    "yeni-is.js",
    ORNEK.ad,
    "--baslik", ORNEK.baslik,
    "--nis", ORNEK.nis,
    "--format", ORNEK.format,
    "--sure", ORNEK.sure,
    "--dil", ORNEK.dil
  ];
  await calistir(process.execPath, args);

  console.log("\n✅ İş hazır: uretim/" + ORNEK.ad);
  console.log("\nŞimdi videoyu üretmek için şu adımları çalıştır (anahtarsız yol):");
  console.log("  node senaryo-yaz.js " + ORNEK.ad + "          # veya senaryoyu kendin yaz");
  console.log("  node gorsel-bul.js " + ORNEK.ad);
  console.log("  node seslendir.js " + ORNEK.ad);
  console.log("  node video-yap.js " + ORNEK.ad);
  console.log("\nVeya paneli aç: node panel.js  → İşler → " + ORNEK.ad);
  console.log("\nBeğendiysen yıldız at: https://github.com/wj-sidiss/vidarc");
}

main().catch(e => {
  console.error("\nHata:", e.message);
  process.exit(1);
});
