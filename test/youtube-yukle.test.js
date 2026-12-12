"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");

// Gercek HTTP cagrilari yapilmaz; sadece modul API ve i mantigi test edilir.
if (process.env.NODE_TEST_CONTEXT) {
  process.env.YOUTUBE_CLIENT_ID = "test-id";
  process.env.YOUTUBE_CLIENT_SECRET = "test-sir";
  process.env.YOUTUBE_REFRESH_TOKEN = "test-yenile";
}

const YT = require("../lib/youtube-yukle");

test("modul yuklenebilir ve beklenen fonksiyonlari disa acar", () => {
  assert.equal(typeof YT.yukle, "function");
  assert.equal(typeof YT.tokenYenile, "function");
  assert.equal(typeof YT.videoKaynagi, "function");
});

test("videoKaynagi: acik durum gizli degil ve tarih yoksa", () => {
  const konu = { dil: "tr", slug: "test-is", baslik_tr: "Test Baslik" };
  const ayar = { gizli: false, tarih: null, etiketler: ["etiket1"] };
  const g = YT.videoKaynagi(konu, ayar);
  assert.equal(g.status.privacyStatus, "public");
  assert.equal(g.snippet.defaultLanguage, "tr");
  assert.deepEqual(g.snippet.tags, ["etiket1"]);
  assert.equal(g.status.publishAt, undefined, "tarih yoksa publishAt olmamali");
});

test("videoKaynagi: gizli=true -> unlisted", () => {
  const konu = { slug: "x" };
  const ayar = { gizli: true, tarih: null, etiketler: [] };
  const g = YT.videoKaynagi(konu, ayar);
  assert.equal(g.status.privacyStatus, "unlisted");
});

test("videoKaynagi: tarih varsa private ve publishAt dolu", () => {
  const konu = { slug: "x" };
  const tarih = "2027-01-01T12:00:00Z";
  const ayar = { tarih, etiketler: [] };
  const g = YT.videoKaynagi(konu, ayar);
  assert.equal(g.status.privacyStatus, "private");
  assert.ok(g.status.publishAt, "publishAt dolu olmali");
  assert.equal(new Date(g.status.publishAt).toISOString(), new Date(tarih).toISOString());
});

test("videoKaynagi: baslik 100 karakterle sinirlandirilir", () => {
  const konu = { slug: "x", baslik_tr: "A".repeat(200) };
  const g = YT.videoKaynagi(konu, { etiketler: [] });
  assert.ok(g.snippet.title.length <= 100);
});

test("yukle: kimlik bilgileri eksikse OrtakHata firlatir", async () => {
  // Env degiskenlerini gecirel olarak temizle
  const { YOUTUBE_CLIENT_ID: id, YOUTUBE_CLIENT_SECRET: sir, YOUTUBE_REFRESH_TOKEN: tok } = process.env;
  delete process.env.YOUTUBE_CLIENT_ID;
  delete process.env.YOUTUBE_CLIENT_SECRET;
  delete process.env.YOUTUBE_REFRESH_TOKEN;
  try {
    await assert.rejects(() => YT.yukle("test-is"), /YOUTUBE_CLIENT_ID/);
  } finally {
    if (id) process.env.YOUTUBE_CLIENT_ID = id;
    if (sir) process.env.YOUTUBE_CLIENT_SECRET = sir;
    if (tok) process.env.YOUTUBE_REFRESH_TOKEN = tok;
  }
});
