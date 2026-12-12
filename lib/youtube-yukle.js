// lib/youtube-yukle.js — YouTube Data API v3 ile video yukler (OAuth2 refresh token).
// Bagimsiz: googleapis paketi gerekmez; Node.js yerlesik https ile calisir.
// Gerekli .env anahtarlari: YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REFRESH_TOKEN
// Istege bagli: YOUTUBE_KANAL_ID (birden fazla kanal varsa)
"use strict";

const https = require("https");
const fs = require("fs");
const path = require("path");
const ortak = require("./ortak");

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API_BASE = "https://www.googleapis.com";
const UPLOAD_BASE = "https://www.googleapis.com/upload/youtube/v3/videos";

function hatali(yer, mesaj, cikis) { throw new ortak.OrtakHata(yer, mesaj, { cikis: cikis || ortak.CIKIS.GIRDI }); }

/** HTTP(S) POST/PUT, JSON govde, JSON yanit. Promise<{durum,govde}>. */
function istek(url, { yontem = "POST", basliklar = {}, govde } = {}) {
  return new Promise((coz, red) => {
    const govdeDize = govde ? JSON.stringify(govde) : undefined;
    const u = new URL(url);
    const opts = {
      hostname: u.hostname, path: u.pathname + u.search,
      method: yontem, port: 443,
      headers: { "Content-Type": "application/json; charset=utf-8",
        ...(govdeDize ? { "Content-Length": Buffer.byteLength(govdeDize) } : {}),
        ...basliklar },
    };
    const r = https.request(opts, res => {
      let txt = ""; res.on("data", d => txt += d); res.on("end", () => {
        try { coz({ durum: res.statusCode, govde: JSON.parse(txt) }); }
        catch (e) { coz({ durum: res.statusCode, govde: txt }); }
      });
    });
    r.on("error", red);
    if (govdeDize) r.write(govdeDize);
    r.end();
  });
}

/** Refresh token ile access token al. */
async function tokenYenile(env) {
  const { govde: g, durum } = await istek(TOKEN_URL, {
    govde: { client_id: env.id, client_secret: env.sir, refresh_token: env.yenile, grant_type: "refresh_token" },
  });
  if (durum !== 200 || !g.access_token) hatali("token", "OAuth token alınamadı: " + JSON.stringify(g).slice(0, 200), ortak.CIKIS.GIRIS);
  return g.access_token;
}

/** Ozet bilgi: baslik, aciklama, etiketler, gizlilik, zamanlanmis yayin. */
function videoKaynagi(konu, ayar) {
  const dil = konu.dil || "tr";
  const _base = ortak.isDizin ? ortak.isDizin(konu.slug || "") : path.join(ortak.URETIM || "uretim", konu.slug || "");
  const pkg = ortak.jsonOku(path.join(_base, "YAYIN-PAKETI.md"), null);
  const baslik = ayar.baslik || (konu["baslik_" + dil]) || (konu.baslik_en) || konu.slug || "Video";
  const aciklama = ayar.aciklama || (pkg ? pkg.toString().split(/\n---/)[1] || "" : "").trim() || "";
  const etiketler = ayar.etiketler || [];
  const gizlilik = ayar.tarih ? "private" : (ayar.gizli ? "unlisted" : "public");
  const govde = {
    snippet: { title: baslik.slice(0, 100), description: aciklama.slice(0, 5000), tags: etiketler.slice(0, 500), defaultLanguage: dil },
    status: { privacyStatus: gizlilik, selfDeclaredMadeForKids: false },
  };
  if (ayar.tarih) govde.status.publishAt = new Date(ayar.tarih).toISOString();
  return govde;
}


/**
 * Resumable multipart upload. govde: metadata JSON, videoYolu: dosya.
 * Donus: videoId.
 */
async function resumableYukle(token, govde, videoYolu, kaynakId) {
  const boyut = fs.statSync(videoYolu).size;
  // 1) Yukle URL'si al
  const initRes = await new Promise((coz, red) => {
    const meta = JSON.stringify(govde);
    const url = new URL(UPLOAD_BASE + "?uploadType=resumable&part=snippet,status");
    if (kaynakId) url.searchParams.set("channelId", kaynakId);
    const opts = {
      hostname: url.hostname, path: url.pathname + url.search,
      method: "POST", port: 443,
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json; charset=utf-8",
        "Content-Length": Buffer.byteLength(meta),
        "X-Upload-Content-Type": "video/mp4",
        "X-Upload-Content-Length": String(boyut),
      },
    };
    const r = https.request(opts, res => coz({ durum: res.statusCode, konum: res.headers.location }));
    r.on("error", red); r.write(meta); r.end();
  });
  if (initRes.durum !== 200 || !initRes.konum)
    hatali("upload_init", "Yükleme başlatılamadı (HTTP " + initRes.durum + ")", ortak.CIKIS.AG);
  const uploadUrl = new URL(initRes.konum);

  // 2) Videoyu aktar
  const videoId = await new Promise((coz, red) => {
    const opts = {
      hostname: uploadUrl.hostname, path: uploadUrl.pathname + uploadUrl.search,
      method: "PUT", port: 443,
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "video/mp4",
        "Content-Length": String(boyut),
      },
    };
    const r = https.request(opts, res => {
      let txt = ""; res.on("data", d => txt += d);
      res.on("end", () => {
        try {
          const g = JSON.parse(txt);
          if (g.id) return coz(g.id);
          red(new Error("Video ID alınamadı: " + txt.slice(0, 300)));
        } catch (e) { red(e); }
      });
    });
    r.on("error", red);
    fs.createReadStream(videoYolu).pipe(r);
  });
  return videoId;
}

/** Kapak resmi yükle. */
async function kapakYukle(token, videoId, kapakYolu) {
  const resim = fs.readFileSync(kapakYolu);
  const boyut = resim.length;
  const url = new URL(API_BASE + "/youtube/v3/thumbnails/set?videoId=" + encodeURIComponent(videoId));
  return new Promise((coz, red) => {
    const opts = {
      hostname: url.hostname, path: url.pathname + url.search,
      method: "POST", port: 443,
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "image/jpeg",
        "Content-Length": String(boyut),
      },
    };
    const r = https.request(opts, res => {
      let txt = ""; res.on("data", d => txt += d);
      res.on("end", () => coz({ durum: res.statusCode, govde: txt }));
    });
    r.on("error", red); r.write(resim); r.end();
  });
}

/**
 * Ana yukle fonksiyonu.
 * @param {string} is - is slug
 * @param {object} [ayar] - {baslik, aciklama, etiketler, tarih, gizli, kapakDahil}
 */
async function yukle(is, ayar) {
  ayar = ayar || {};
  const env = {
    id: ortak.envOku("YOUTUBE_CLIENT_ID"),
    sir: ortak.envOku("YOUTUBE_CLIENT_SECRET"),
    yenile: ortak.envOku("YOUTUBE_REFRESH_TOKEN"),
    kanal: ortak.envOku("YOUTUBE_KANAL_ID"),
  };
  if (!env.id || !env.sir || !env.yenile)
    hatali("anahtar_yok", "YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET ve YOUTUBE_REFRESH_TOKEN .env dosyasına girilmeli.", ortak.CIKIS.GIRIS);

  const konu = ortak.konuEtkin(is) || {};
  konu.slug = is;
  const BASE = ortak.isDizin ? ortak.isDizin(is) : path.join(ortak.URETIM || "uretim", is);
  const videoYolu = ortak.jsonOku(path.join(BASE, "render-sonuc.json"), {}).video;
  const tamYol = videoYolu ? path.join(BASE, videoYolu) : path.join(BASE, "Videos", is + ".mp4");
  if (!fs.existsSync(tamYol)) hatali("video_yok", "Video bulunamadı: " + tamYol);

  const govde = videoKaynagi(konu, ayar);
  console.log("Token alınıyor...");
  const token = await tokenYenile(env);
  console.log("Video yükleniyor: " + path.basename(tamYol) + " (" + (fs.statSync(tamYol).size / 1e6).toFixed(1) + " MB)...");
  const videoId = await resumableYukle(token, govde, tamYol, env.kanal);
  console.log("Video yüklendi: https://youtu.be/" + videoId);

  if (ayar.kapakDahil !== false) {
    const kapakYolu = path.join(BASE, "Videos", is + "-kapak.jpg");
    if (fs.existsSync(kapakYolu)) {
      console.log("Kapak yükleniyor...");
      const kRes = await kapakYukle(token, videoId, kapakYolu);
      if (kRes.durum < 300) console.log("Kapak yüklendi.");
      else console.log("Kapak yüklenemedi (HTTP " + kRes.durum + "). YouTube Studio'dan kendiniz ekleyebilirsiniz.");
    }
  }

  ortak.sonuc({ videoId, url: "https://youtu.be/" + videoId, durum: govde.status.privacyStatus,
    zamanlanmis: govde.status.publishAt || null });
  return videoId;
}

module.exports = { yukle, tokenYenile, videoKaynagi };
