// Yerel yaratici araclar: Chatterbox ses motoru, Kokoro arayuzu, Blender (model-video), ComfyUI istemcisi, .mcp.json.
// Gercek Python/Blender/ComfyUI CAGRILMAZ: calistirici ve fetch sahtelenir; ses gercek ffmpeg (lavfi) ile sentetiktir.
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("./ses-sahte.js");

const testF = S.ffmpegTesti(test);
const CB = require("../lib/ses-motor-chatterbox.js");
const KO = require("../lib/ses-motor-kokoro.js");
const M = require("../lib/ses-motor.js");
const BL = require("../lib/blender.js");
const CF = require("../lib/comfyui.js");

const envYap = o => k => (o && o[k] !== undefined ? o[k] : "");
const ff = () => require("../ff-yol.js");
// sahte Python: istekteki output yoluna 1 sn'lik gercek WAV yazar
const wavYaz = cikti => execFileSync(ff().ffmpeg, ["-y", "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i", "sine=frequency=330:duration=1", "-ar", "24000", cikti]);

// ---------------------------------------------------------------- Chatterbox
test("chatterbox: motor listesinde; CHATTERBOX_PYTHON yoksa hazir degil ve nedeni yazar", () => {
  assert.ok(M.MOTORLAR.includes("chatterbox"));
  assert.ok(!M.OTOMATIK_MOTORLAR.includes("chatterbox"), "otomatik siraya kendiliginden girmez (GPU ister)");
  const k = CB.kurulumDenetle(envYap({}));
  assert.equal(k.ok, false); assert.match(k.neden, /CHATTERBOX_PYTHON/);
  const y = CB.kurulumDenetle(envYap({ CHATTERBOX_PYTHON: path.join(os.tmpdir(), "yok", "python.exe") }));
  assert.equal(y.ok, false); assert.match(y.neden, /yolu yok/);
  assert.match(CB.kurulumCozumu(), /chatterbox-tts/);
});

test("chatterbox: Turkce desteklenir, desteklenmeyen dil kalici hata", () => {
  assert.ok(CB.DILLER.includes("tr"));
  assert.throws(() => CB.olustur({ dil: "xx", env: envYap({ CHATTERBOX_PYTHON: "python" }) }), e => e.kalici === true && /desteklemiyor/.test(e.message));
});

test("chatterbox: vurgu 0.25-2 araliginda, gecersizde 0.5", () => {
  assert.equal(CB.vurguOku(envYap({ CHATTERBOX_VURGU: "0,8" })), 0.8);
  assert.equal(CB.vurguOku(envYap({ CHATTERBOX_VURGU: "9" })), 0.5);
  assert.equal(CB.vurguOku(envYap({})), 0.5);
});

testF("chatterbox: sentez istegi dogru JSON tasir, WAV -> MP3 buf doner, gecici dosya kalmaz", async () => {
  const ara = fs.mkdtempSync(path.join(os.tmpdir(), "cb-test-"));
  let istek = null;
  const calistir = async o => { istek = JSON.parse(o.girdi); wavYaz(istek.output); return { stdout: "yukleniyor\n{\"ok\":true,\"sr\":24000}\n", stderr: "", kod: 0 }; };
  try {
    const m = CB.olustur({ dil: "tr", env: envYap({ CHATTERBOX_PYTHON: "python", CHATTERBOX_VURGU: "0.7" }), calistir, ffmpeg: ff() });
    assert.equal(m.ad, "chatterbox"); assert.equal(m.kelimeZamani, false);
    const r = await m.sentez("Merhaba dünya.", { araDizin: ara });
    assert.equal(istek.language, "tr"); assert.equal(istek.exaggeration, 0.7); assert.equal(istek.reference, null);
    assert.ok(r.buf.length > 1000); assert.deepEqual(r.kelimeler, []);
    assert.deepEqual(fs.readdirSync(ara), [], "wav/mp3 temizlendi");
  } finally { fs.rmSync(ara, { recursive: true, force: true }); }
});

test("chatterbox: Python hata verirse mesaj tasinir; kurulum hatasi kalici", async () => {
  const calistir = async () => ({ stdout: "{\"ok\":false,\"error\":\"Chatterbox kurulu degil: pip install chatterbox-tts\"}", stderr: "", kod: 1 });
  const m = CB.olustur({ dil: "en", env: envYap({ CHATTERBOX_PYTHON: "python" }), calistir, ffmpeg: { ffmpeg: "ffmpeg" } });
  await assert.rejects(() => m.sentez("hi", {}), e => e.kalici === true && /kurulu degil/.test(e.message));
  const bozuk = CB.olustur({ dil: "en", env: envYap({ CHATTERBOX_PYTHON: "python" }), calistir: async () => ({ stdout: "Traceback", stderr: "boom", kod: 1 }), ffmpeg: { ffmpeg: "ffmpeg" } });
  await assert.rejects(() => bozuk.sentez("hi", {}), /geçersiz çıktı/);
});

// ---------------------------------------------------------------- Kokoro (ses-motor arayuzu duzeltmesi)
testF("kokoro: ses-motor arayuzunu verir (sentez -> {buf, kelimeler})", async () => {
  const ara = fs.mkdtempSync(path.join(os.tmpdir(), "ko-test-"));
  try {
    const m = KO.olustur({ dil: "en", env: envYap({}), ffmpeg: ff(), calistir: async (metin, wav) => wavYaz(wav) });
    assert.equal(m.ad, "kokoro"); assert.equal(typeof m.sentez, "function");
    const r = await m.sentez("hello", { araDizin: ara });
    assert.ok(r.buf.length > 1000); assert.deepEqual(r.kelimeler, []);
    assert.equal(KO.olustur({ dil: "en", ses: "tr-TR-AhmetNeural", env: envYap({}), ffmpeg: ff(), calistir: async () => {} }).ses, "af_heart", "Edge ses adi Kokoro'ya gitmez");
  } finally { fs.rmSync(ara, { recursive: true, force: true }); }
});

// ---------------------------------------------------------------- Blender
test("blender: BLENDER_YOL > Program Files arama > PATH; yoksa null", () => {
  const varOlan = new Set(["C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe"]);
  const ek = { platform: "win32", programFiles: "C:\\Program Files", dosyaMi: f => varOlan.has(f), dizinOku: () => ["Blender 4.2", "Blender 5.3"], pathDene: () => null };
  assert.equal(BL.blenderBul(envYap({}), ek), "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe");
  assert.equal(BL.blenderBul(envYap({ BLENDER_YOL: "D:\\yok\\blender.exe" }), ek), null, "verilen yol yoksa tahmin edilmez");
  assert.equal(BL.blenderBul(envYap({}), { platform: "linux", dosyaMi: () => false, pathDene: () => "blender" }), "blender");
  assert.equal(BL.blenderBul(envYap({}), { platform: "darwin", dosyaMi: () => false, pathDene: () => null }), null);
  assert.match(BL.kurulumCozumu("win32"), /winget install BlenderFoundation\.Blender/);
});

test("blender: modelVideo girdi denetimi (dosya yok, uzanti, Blender yok)", async () => {
  await assert.rejects(() => BL.modelVideo({ model: path.join(os.tmpdir(), "yok.glb") }), e => e.kod === "model_yok" && e.cikis === 2);
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "bl-test-"));
  try {
    const txt = path.join(d, "a.txt"); fs.writeFileSync(txt, "x");
    await assert.rejects(() => BL.modelVideo({ model: txt }), e => e.kod === "model_uzanti");
    const glb = path.join(d, "a.glb"); fs.writeFileSync(glb, "glTF");
    await assert.rejects(() => BL.modelVideo({ model: glb }, { env: envYap({ BLENDER_YOL: path.join(d, "yok.exe") }) }), e => e.kod === "blender_yok" && /winget|brew|snap/.test(e.cozum));
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

testF("blender: kareleri MP4'e cevirir, ayar JSON'u betige gider, gecici klasor silinir", async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "bl-test-"));
  try {
    const glb = path.join(d, "urun.glb"); fs.writeFileSync(glb, "glTF");
    let argv = null, ayar = null, klasor = null;
    const calistir = async (blender, a) => {
      argv = a; ayar = JSON.parse(fs.readFileSync(a[a.length - 1], "utf8")); klasor = ayar.cikti_klasor;
      for (let i = 1; i <= 6; i++) execFileSync(ff().ffmpeg, ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "color=c=gray:s=64x112", "-frames:v", "1", path.join(klasor, "k_" + String(i).padStart(4, "0") + ".png")]);
      return { kod: 0, sonuc: { ok: true, kare: 6, motor: "BLENDER_EEVEE_NEXT" }, son: "" };
    };
    const cikti = path.join(d, "out", "urun.mp4");
    const r = await BL.modelVideo({ model: glb, cikti, en: 64, boy: 112, fps: 12, sure: 0.5, arka: "#ffffff" }, { blender: "blender", calistir, ffmpeg: ff() });
    assert.deepEqual(argv.slice(0, 3), ["-b", "--factory-startup", "-P"]);
    assert.equal(ayar.arka, "#ffffff"); assert.equal(ayar.fps, 12); assert.equal(ayar.model, glb);
    assert.equal(r.kare, 6); assert.ok(fs.statSync(cikti).size > 0);
    assert.equal(fs.existsSync(klasor), false, "kare klasoru silindi");
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test("blender: betik basarisizsa hata nedeni tasinir", async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "bl-test-"));
  try {
    const glb = path.join(d, "a.glb"); fs.writeFileSync(glb, "glTF");
    const calistir = async () => ({ kod: 1, sonuc: { ok: false, error: "ValueError: modelde gorunur gövde (mesh) yok" }, son: "" });
    await assert.rejects(() => BL.modelVideo({ model: glb }, { blender: "blender", calistir, ffmpeg: { ffmpeg: "ffmpeg" } }), /mesh\) yok/);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

// ---------------------------------------------------------------- ComfyUI
test("comfyui: yalniz yerel adres; model ya da is akisi olmadan kapali", () => {
  assert.equal(CF.adresCoz("http://127.0.0.1:8188/"), "http://127.0.0.1:8188");
  assert.equal(CF.adresCoz("http://localhost:8000"), "http://localhost:8000");
  assert.equal(CF.adresCoz("http://192.168.1.5:8188"), null);
  assert.equal(CF.adresCoz("https://ornek.com"), null);
  assert.equal(CF.adresCoz("file:///etc/passwd"), null);
  assert.equal(CF.hazirMi(envYap({ COMFYUI_URL: "http://127.0.0.1:8188" })), false);
  assert.equal(CF.hazirMi(envYap({ COMFYUI_URL: "http://127.0.0.1:8188", COMFYUI_MODEL: "sdxl.safetensors" })), true);
  assert.equal(CF.hazirMi(envYap({ COMFYUI_URL: "http://10.0.0.2:8188", COMFYUI_MODEL: "sdxl.safetensors" })), false);
});

test("comfyui: yer tutucular doldurulur, tek basina olanlar sayi kalir", () => {
  const g = CF.doldur({ a: { inputs: { text: "foto: {{prompt}}", seed: "{{seed}}", w: "{{width}}", bilinmeyen: "{{yok}}" } } }, { prompt: "kedi", seed: 42, width: 1024 });
  assert.deepEqual(g.a.inputs, { text: "foto: kedi", seed: 42, w: 1024, bilinmeyen: "{{yok}}" });
});

test("comfyui: kuyruga atar, gecmisi yoklar, gorseli indirir (sahte sunucu)", async () => {
  const istekler = [];
  let gonderilen = null, yoklama = 0;
  const png = Buffer.from("89504e470d0a1a0a", "hex");
  const fetch = async (url, o) => {
    istekler.push(url);
    if (url.endsWith("/prompt")) { gonderilen = JSON.parse(o.body); return { ok: true, json: async () => ({ prompt_id: "p1" }) }; }
    if (url.includes("/history/p1")) {
      yoklama++;
      return { ok: true, json: async () => (yoklama < 2 ? {} : { p1: { status: { status_str: "success" }, outputs: { "9": { images: [{ filename: "vidarc_0001.png", subfolder: "", type: "output" }] } } } }) };
    }
    if (url.includes("/view?")) return { ok: true, arrayBuffer: async () => png };
    throw new Error("beklenmeyen " + url);
  };
  const b = await CF.uret("a red fox", 1000, 1800, 7, { fetch, bekleMs: 0, env: envYap({ COMFYUI_URL: "http://127.0.0.1:8188", COMFYUI_MODEL: "sdxl.safetensors" }) });
  assert.deepEqual(b, png);
  const akis = gonderilen.prompt;
  assert.equal(akis["4"].inputs.ckpt_name, "sdxl.safetensors");
  assert.equal(akis["6"].inputs.text, "a red fox");
  assert.equal(akis["3"].inputs.seed, 7);
  assert.equal(akis["5"].inputs.width % 64, 0); assert.equal(akis["5"].inputs.height % 64, 0);
  assert.match(istekler[istekler.length - 1], /filename=vidarc_0001\.png/);
});

test("comfyui: sunucu kapaliysa anlasilir hata; calisma hatasi mesajla gelir", async () => {
  const env = envYap({ COMFYUI_URL: "http://127.0.0.1:8188", COMFYUI_MODEL: "x.safetensors" });
  await assert.rejects(() => CF.uret("a", 512, 512, 1, { env, fetch: async () => { throw new Error("ECONNREFUSED"); } }), /bağlanılamadı.*Açık mı/);
  const fetch = async url => url.endsWith("/prompt")
    ? { ok: true, json: async () => ({ prompt_id: "p2" }) }
    : { ok: true, json: async () => ({ p2: { status: { status_str: "error", messages: [["execution_error", { exception_message: "ckpt bulunamadi" }]] } } }) };
  await assert.rejects(() => CF.uret("a", 512, 512, 1, { env, fetch, bekleMs: 0 }), /ckpt bulunamadi/);
});

// ---------------------------------------------------------------- .mcp.json + paket betikleri
test(".mcp.json: chrome-devtools ve blender sunuculari tanimli; package.json betikleri var", () => {
  const kok = path.join(__dirname, "..");
  const mcp = JSON.parse(fs.readFileSync(path.join(kok, ".mcp.json"), "utf8"));
  assert.deepEqual(Object.keys(mcp.mcpServers).sort(), ["blender", "chrome-devtools"]);
  assert.ok(mcp.mcpServers["chrome-devtools"].args.some(a => /^chrome-devtools-mcp/.test(a)));
  assert.deepEqual(mcp.mcpServers.blender.args, ["mcp-for-blender"]);
  const p = JSON.parse(fs.readFileSync(path.join(kok, "package.json"), "utf8"));
  assert.match(p.scripts["tasarim-denetle"], /impeccable detect/);
  assert.equal(p.scripts["model-video"], "node model-video.js");
});
