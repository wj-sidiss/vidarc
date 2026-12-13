#!/usr/bin/env node
/**
 * youtube-yukle.js — YouTube'a video yükler (OAuth2 refresh token).
 * .env'de YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REFRESH_TOKEN olmalı.
 * OAuth izni almak için: node araclar/youtube-izin.js
 *
 * Kullanım:
 *   node youtube-yukle.js <is>
 *   node youtube-yukle.js <is> --tarih "2026-12-20T15:00:00Z"   # zamanlanmış yayın
 *   node youtube-yukle.js <is> --gizli                          # unlisted
 *   node youtube-yukle.js <is> --baslik "Özel Başlık"
 *   node youtube-yukle.js <is> --etiket "bilim,uzay,shorts"
 *   node youtube-yukle.js <is> --kapaksiz                       # kapak yükleme
 */
"use strict";
const ortak = require("./lib/ortak");
const YT = require("./lib/youtube-yukle");

async function main() {
  const { konum, bayrak } = ortak.argumanCoz(process.argv.slice(2),
    { deger: ["tarih", "baslik", "aciklama", "etiket"] });
  const is = konum[0];
  if (!is) throw new ortak.OrtakHata("girdi", "Kullanım: node youtube-yukle.js <iş> [--tarih ISO] [--gizli] [--baslik ...] [--etiket tag1,tag2]",
    { cikis: ortak.CIKIS.GIRDI });

  const ayar = {
    tarih: bayrak.tarih || null,
    gizli: !!bayrak.gizli,
    baslik: bayrak.baslik || null,
    aciklama: bayrak.aciklama || null,
    etiketler: bayrak.etiket ? String(bayrak.etiket).split(/[,;]+/).map(s => s.trim()).filter(Boolean) : [],
    kapakDahil: !bayrak.kapaksiz,
  };

  if (ayar.tarih) {
    const yt = new Date(ayar.tarih);
    if (isNaN(yt.getTime())) throw new ortak.OrtakHata("tarih", "--tarih ISO 8601 formatında olmalı: 2026-12-20T15:00:00Z", { cikis: ortak.CIKIS.GIRDI });
    if (yt <= new Date()) console.log("UYARI: Verilen tarih geçmişte; YouTube bunu hemen yayınlar.");
    console.log("Zamanlanmış yayın: " + yt.toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" }) + " (İstanbul)");
  }

  await YT.yukle(is, ayar);
}

if (require.main === module) main().catch(ortak.bitir);
module.exports = { main };
