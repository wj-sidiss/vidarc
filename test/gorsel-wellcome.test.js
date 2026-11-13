// Wellcome Collection: anahtarsiz katalog API'si; yalniz CC0 ve kamu mali (PDM) gorseller, IIIF adresi, muze yonlendirmesi.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const kaynak = require("../lib/gorsel-kaynak.js");
const { lisansCoz } = require("../lib/gorsel-lisans.js");

const sahte = yanit => { const g = { cagrilar: [] }; g.json = async u => { g.cagrilar.push(u); return yanit(u); }; return g; };
const konum = (id, lisans) => ({ url: "https://iiif.wellcomecollection.org/image/" + id + "/info.json", license: { id: lisans } });
const kayit = (id, lisanslar, ek) => Object.assign({ id: "img" + id, locations: lisanslar.map(l => konum(id, l)),
  source: { id: "w" + id, title: "Windmill " + id + ". Engraving.", contributors: [
    { agent: { label: "Ikinci Kisi" }, primary: false }, { agent: { label: "Jacques Benard" }, primary: true }] } }, ek || {});

test("wellcome: sorgu sunucuda CC0/PDM suzer; CC BY ve NC konumlu gorsel istemcide de elenir", async () => {
  const g = sahte(() => ({ results: [
    kayit("A1", ["cc-0"]), kayit("B2", ["cc-by"]), kayit("C3", ["pdm"]), kayit("D4", ["pdm", "cc-by-nc"]), kayit("E5", [])] }));
  const r = await kaynak.wellcomeAra("windmill engraving", { limit: 10 }, { getir: g });
  assert.equal(r.length, 2);
  assert.match(g.cagrilar[0], /^https:\/\/api\.wellcomecollection\.org\/catalogue\/v2\/images\?query=windmill%20engraving&locations\.license=cc-0,pdm&/);
  assert.match(g.cagrilar[0], /pageSize=10$/);
  assert.equal(r[0].kaynak, "wellcome"); assert.equal(r[0].lisansKodu, "cc0"); assert.match(r[0].lisans, /CC0/);
  assert.equal(r[1].lisansKodu, "pdm"); assert.match(r[1].lisans, /Kamu malı/);
  for (const a of r) { assert.equal(a.atifGerekli, false); assert.equal(a.atifOnerilen, true); assert.equal(a.lisansSira, 0); }
});

test("wellcome: IIIF adresi, yedek, birincil yazar atfi ve eser sayfasi", async () => {
  const g = sahte(() => ({ results: [kayit("V0024432", ["pdm"])] }));
  const [a] = await kaynak.wellcomeAra("windmill", {}, { getir: g });
  assert.equal(a.url, "https://iiif.wellcomecollection.org/image/V0024432/full/!2048,2048/0/default.jpg");
  assert.equal(a.indirmeUrl, a.url);
  assert.deepEqual(a.yedekUrl, ["https://iiif.wellcomecollection.org/image/V0024432/full/1000,/0/default.jpg"]);
  assert.equal(a.atif, "Jacques Benard — Wellcome Collection");
  assert.equal(a.kaynakUrl, "https://wellcomecollection.org/works/wV0024432");
  assert.equal(a.baslik, "Windmill V0024432. Engraving.");
});

test("wellcome: beklenmeyen gorsel sunucusu ya da bos yanit aday uretmez; yazarsiz kayitta atif yalniz kurum", async () => {
  const yabanci = { id: "x", locations: [{ url: "https://baska.example/image/X/info.json", license: { id: "cc-0" } }], source: { id: "w", title: "X" } };
  const yazarsiz = { id: "y", locations: [konum("Y1", "cc-0")], source: { id: "wy", title: "Y" } };
  const r = await kaynak.wellcomeAra("x", {}, { getir: sahte(() => ({ results: [yabanci, yazarsiz] })) });
  assert.equal(r.length, 1); assert.equal(r[0].atif, "Wellcome Collection");
  assert.deepEqual(await kaynak.wellcomeAra("x", {}, { getir: sahte(() => ({})) }), []);
});

test("wellcome: yoneticide anahtarsiz acik, muze (uzman) kaynagi; lisans tablosunda kayitli", () => {
  const y = new kaynak.KaynakYonetici({ getir: sahte(() => ({})), anahtarlar: {}, etkin: {} });
  assert.ok(y.acikMi("wellcome"));
  assert.ok(kaynak.MUZE.includes("wellcome"));
  assert.equal(kaynak.ADLAR.wellcome, "Wellcome Collection");
  assert.equal(lisansCoz("wellcome").kabul, true);
  assert.equal(lisansCoz("wellcome").lisansKodu, "cc0");
});
