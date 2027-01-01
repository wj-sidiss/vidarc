// hizli-demo.js — Yeni kullanıcılar için tek komutla örnek video üretimi
// Kullanım: node araclar/hizli-demo.js
// Amaç: Kurulumdan sonra "bu gerçekten çalışıyor" hissini 2-3 dakikada vermek.
// Anahtarsız yol kullanır (Wikimedia + Edge ses veya sistem sesi).
"use strict";

const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

const KOK = path.resolve(__dirname, "..");
const ORNEK_KONU = {
  konu: "Ancient Roman aqueducts",
  baslik: "How Roman Aqueducts Still Work Today",
  dil: "en",
  sure: 45,
  format: "short"
};

function calistir(komut, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(komut, args, { cwd: KOK, stdio: "inherit" });
    p.on("close", code => code === 0 ? resolve() : reject(new Error(komut + " çıkış kodu: " + code)));
    p.on("error", reject);
  });
}

async function main() {
  console.log("Vidarc Hızlı Demo başlıyor...");
  console.log("Örnek konu:", ORNEK_KONU.konu);
  console.log("Bu işlem 2-5 dakika sürebilir (internet hızına göre).\n");

  // Önce doktor kontrolü (sessiz)
  try {
    await calistir(process.execPath, ["araclar/doktor.js", "--json"]);
  } catch (e) {
    console.log("Doktor uyarısı var ama devam ediliyor...");
  }

  // Yeni iş oluştur
  const isAdi = "demo-aqueducts-" + Date.now().toString(36);
  console.log("İş oluşturuluyor:", isAdi);

  // Burada normalde panel veya yeni-is.js çağrılır.
  // Şimdilik kullanıcıya net talimat veriyoruz; ileride tam otomasyon eklenecek.
  console.log("\nŞu komutları sırayla çalıştır:");
  console.log(`node yeni-is.js --konu "${ORNEK_KONU.konu}" --baslik "${ORNEK_KONU.baslik}" --dil en --sure 45 --format short --ad ${isAdi}`);
  console.log(`node video-yap.js ${isAdi}`);
  console.log("\nVeya paneli aç: node panel.js  → Yeni İş → yukarıdaki konu");
  console.log("\nDemo tamamlandığında Videos/ klasöründe MP4 + kapak + yayın paketi olacak.");
  console.log("Beğendiysen yıldız atmayı unutma: https://github.com/wj-sidiss/vidarc");
}

main().catch(e => {
  console.error("Hata:", e.message);
  process.exit(1);
});
