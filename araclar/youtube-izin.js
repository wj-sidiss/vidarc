#!/usr/bin/env node
/**
 * araclar/youtube-izin.js — YouTube OAuth2 izni almak icin tek seferlik akis.
 * Cikti: .env dosyasina yazilacak YOUTUBE_REFRESH_TOKEN degeri.
 *
 * Kullanim:
 *   node araclar/youtube-izin.js
 *
 * On kosullar (.env ya da ortam):
 *   YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET
 *   (Google Cloud Console -> OAuth 2.0 Credentials -> Desktop uygulama turunde)
 *
 * NOT: Bu betik tarayiciyi acar; bir kez calistirin ve YOUTUBE_REFRESH_TOKEN
 * degerini .env dosyaniza yazip betigi bir daha calistirmaniza gerek kalmaz.
 */
"use strict";
const https = require("https");
const http = require("http");
const { execSync } = require("child_process");
const ortak = require("../lib/ortak");

const REDIRECT_PORT = 42199;
const REDIRECT_URI = "http://127.0.0.1:" + REDIRECT_PORT + "/cb";
const SCOPE = "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube";

async function main() {
  const id = ortak.envOku("YOUTUBE_CLIENT_ID");
  const sir = ortak.envOku("YOUTUBE_CLIENT_SECRET");
  if (!id || !sir)
    throw new ortak.OrtakHata("anahtar_yok", "YOUTUBE_CLIENT_ID ve YOUTUBE_CLIENT_SECRET .env dosyasına girilmeli.", { cikis: ortak.CIKIS.GIRIS });

  const authUrl = "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({
    client_id: id, redirect_uri: REDIRECT_URI, response_type: "code",
    scope: SCOPE, access_type: "offline", prompt: "consent" });

  console.log("\nTarayici aciliyor...");
  console.log("Acilmazsa su URL'yi kendiniz ziyaret edin:\n" + authUrl + "\n");
  try {
    if (process.platform === "win32") execSync("start \"\" \"" + authUrl + "\"", { stdio: "ignore", shell: true });
    else if (process.platform === "darwin") execSync("open \"" + authUrl + "\"", { stdio: "ignore" });
    else execSync("xdg-open \"" + authUrl + "\"", { stdio: "ignore" });
  } catch (e) { /* sessiz */ }

  const code = await new Promise((coz, red) => {
    const srv = http.createServer((req, res) => {
      const u = new URL(req.url, "http://127.0.0.1:" + REDIRECT_PORT);
      const c = u.searchParams.get("code");
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      if (c) {
        res.end("<h1>Basarili!</h1><p>Bu sekmeyi kapatin ve terminale donun.</p>");
        srv.close(); coz(c);
      } else {
        res.end("<h1>Hata</h1><pre>" + req.url + "</pre>");
        srv.close(); red(new Error("code bulunamadi: " + req.url));
      }
    }).listen(REDIRECT_PORT, "127.0.0.1", () => console.log("Yetkilendirme bekleniyor (port " + REDIRECT_PORT + ")..."));
    srv.on("error", red);
    setTimeout(() => { srv.close(); red(new Error("2 dakika icinde yanit gelmedi.")); }, 120000);
  });

  // Code -> refresh token
  const govde = JSON.stringify({ code, client_id: id, client_secret: sir, redirect_uri: REDIRECT_URI, grant_type: "authorization_code" });
  const yanit = await new Promise((coz, red) => {
    const r = https.request({ hostname: "oauth2.googleapis.com", path: "/token", method: "POST", port: 443,
      headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(govde) } }, res => {
      let t = ""; res.on("data", d => t += d); res.on("end", () => coz(JSON.parse(t)));
    });
    r.on("error", red); r.write(govde); r.end();
  });

  if (!yanit.refresh_token) throw new ortak.OrtakHata("token", "Refresh token alinamadi: " + JSON.stringify(yanit).slice(0, 300), { cikis: ortak.CIKIS.GIRIS });
  console.log("\n=== BASARILI ===");
  console.log(".env dosyaniza su satiri ekleyin:\n");
  console.log("YOUTUBE_REFRESH_TOKEN=" + yanit.refresh_token + "\n");
}

main().catch(ortak.bitir);
