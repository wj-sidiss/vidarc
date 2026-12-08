// Yazim/tasarim/belge/dokuman kaynaklari: tasarim-md (awesome-design-md), belge-oku (MarkItDown), dokuman (Context7), humanizer skill'i.
// Ag yok: yalniz saf fonksiyonlar, sahte calistirici ve girdi hatalari denenir.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const T = require("../araclar/tasarim-md.js");
const B = require("../araclar/belge-oku.js");
const D = require("../araclar/dokuman.js");

const LISTE = ["airbnb", "apple", "claude", "linear.app", "mistral.ai", "notion", "nike", "nintendo-2001", "opencode.ai", "stripe"];

test("tasarim-md: ad normalize ve eslesme (tam, noktasiz, on ek, belirsiz)", () => {
  assert.equal(T.adNormalize("  Mistral AI "), "mistral-ai");
  assert.equal(T.adNormalize("Linear_App"), "linear-app");
  assert.equal(T.eslestir("Stripe", LISTE).ad, "stripe");
  assert.equal(T.eslestir("linear app", LISTE).ad, "linear.app");
  assert.equal(T.eslestir("Mistral AI", LISTE).ad, "mistral.ai");
  assert.equal(T.eslestir("linear", LISTE).ad, "linear.app");
  const belirsiz = T.eslestir("ni", LISTE);
  assert.equal(belirsiz.ad, null);
  assert.deepEqual(belirsiz.adaylar.sort(), ["nike", "nintendo-2001"]);
  assert.equal(T.eslestir("", LISTE).ad, null);
  assert.equal(T.eslestir("yokboylemarka", LISTE).ad, null);
});

test("tasarim-md: ham adres ve atif basligi", () => {
  assert.equal(T.hamUrl("linear.app"), "https://raw.githubusercontent.com/VoltAgent/awesome-design-md/main/design-md/linear.app/DESIGN.md");
  const b = T.baslik("stripe");
  assert.match(b, /MIT/); assert.match(b, /VoltAgent/); assert.match(b, /design-md\/stripe/); assert.match(b, /taklidi/);
});

test("tasarim-md: argumansiz cagri 2 doner (ag yok)", async () => {
  const eski = console.log; console.log = () => {};
  try { assert.equal(await T.ana([]), 2); } finally { console.log = eski; }
});

test("belge-oku: uzanti destegi ve komut sirasi", () => {
  assert.equal(B.desteklenir("a.PDF"), "donustur");
  assert.equal(B.desteklenir("brief.docx"), "donustur");
  assert.equal(B.desteklenir("not.md"), "duz");
  assert.equal(B.desteklenir("resim.png"), null);
  const k = B.komutAdaylari("x.pdf");
  assert.equal(k[0].komut, "markitdown");
  assert.equal(k[1].komut, "uvx");
  assert.ok(k[1].args.includes("markitdown[all]"));
});

test("belge-oku: ilk komut yoksa uvx'e duser, ikisi de yoksa motorYok", () => {
  const yok = () => ({ error: Object.assign(new Error("yok"), { code: "ENOENT" }) });
  const cagrilar = [];
  const sahte = (komut) => { cagrilar.push(komut); return komut === "uvx" ? { status: 0, stdout: "# Baslik\n" } : yok(); };
  const r = B.calistir("x.pdf", sahte);
  assert.equal(r.ok, true); assert.equal(r.motor, "uvx"); assert.equal(r.md, "# Baslik\n");
  assert.deepEqual(cagrilar, ["markitdown", "uvx"]);
  assert.equal(B.calistir("x.pdf", yok).motorYok, true);
  const hatali = B.calistir("x.pdf", () => ({ status: 1, stderr: "bozuk dosya" }));
  assert.equal(hatali.ok, false); assert.match(hatali.hata, /bozuk/);
});

test("belge-oku: ana() girdi hatalari, duz metin ve cikti dosyasi", () => {
  const k = fs.mkdtempSync(path.join(os.tmpdir(), "belge-oku-"));
  const eskiE = console.error, eskiL = console.log; console.error = () => {}; console.log = () => {};
  try {
    assert.equal(B.ana([]), 2);
    assert.equal(B.ana([path.join(k, "yok.pdf")]), 2);
    const png = path.join(k, "a.png"); fs.writeFileSync(png, "x");
    assert.equal(B.ana([png]), 2);
    const md = path.join(k, "a.md"); fs.writeFileSync(md, "merhaba");
    const cikti = path.join(k, "c.md");
    assert.equal(B.ana([md, "--cikti", cikti]), 0);
    assert.equal(fs.readFileSync(cikti, "utf8"), "merhaba");
    const pdf = path.join(k, "b.pdf"); fs.writeFileSync(pdf, "%PDF");
    const yok = () => ({ error: Object.assign(new Error("yok"), { code: "ENOENT" }) });
    assert.equal(B.ana([pdf], yok), 2);
    assert.equal(B.ana([pdf, "--cikti", cikti], () => ({ status: 0, stdout: "PDF METNI" })), 0);
    assert.equal(fs.readFileSync(cikti, "utf8"), "PDF METNI");
  } finally { console.error = eskiE; console.log = eskiL; fs.rmSync(k, { recursive: true, force: true }); }
});

test("dokuman: adresler, kimlik bicimi ve en iyi aday", () => {
  const a = new URL(D.aramaUrl("remotion", "render video"));
  assert.equal(a.origin + a.pathname, "https://context7.com/api/v2/libs/search");
  assert.equal(a.searchParams.get("libraryName"), "remotion");
  assert.equal(a.searchParams.get("query"), "render video");
  const b = new URL(D.baglamUrl("/remotion-dev/remotion", "renderMedia", 3000));
  assert.equal(b.searchParams.get("libraryId"), "/remotion-dev/remotion");
  assert.equal(b.searchParams.get("type"), "txt");
  assert.equal(b.searchParams.get("tokens"), "3000");
  assert.equal(new URL(D.baglamUrl("/a/b", "q")).searchParams.has("tokens"), false);
  assert.ok(D.kimlikMi("/vercel/next.js"));
  assert.ok(D.kimlikMi("/mrdoob/three.js/r170"));
  assert.ok(!D.kimlikMi("remotion"));
  const s = D.enIyi([
    { id: "/x/remotion-fork", title: "Remotion fork", trustScore: 3, stars: 10 },
    { id: "/remotion-dev/remotion", title: "Remotion", trustScore: 9.5, stars: 22000 },
    { title: "kimliksiz" },
  ], "remotion");
  assert.equal(s.id, "/remotion-dev/remotion");
  assert.equal(D.enIyi([], "x"), null);
});

test("dokuman: eksik arguman 2 doner (ag yok)", async () => {
  const eski = console.error; console.error = () => {};
  try { assert.equal(await D.ana([]), 2); assert.equal(await D.ana(["remotion"]), 2); } finally { console.error = eski; }
});

test("humanizer skill'i: SKILL.md, MIT lisansi ve kaynak notu depoda", () => {
  const k = path.join(__dirname, "..", ".claude", "skills", "humanizer");
  const skill = fs.readFileSync(path.join(k, "SKILL.md"), "utf8");
  assert.match(skill, /^---\s*\nname: humanizer/);
  assert.match(fs.readFileSync(path.join(k, "LICENSE"), "utf8"), /MIT License/);
  assert.match(fs.readFileSync(path.join(k, "KAYNAK.txt"), "utf8"), /blader\/humanizer/);
});
