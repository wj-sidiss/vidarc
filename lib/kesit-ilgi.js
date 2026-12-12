// lib/kesit-ilgi.js — uzun videonun EN ILGI CEKICI anlarini secer (kesit-bul.cjs --ilgi).
//
// Puan iki kaynaktan gelir:
//   1) Yerel metin sezgisi (her zaman, ag yok): rakam/sayi, soru, unlem, karsitlik ("ama", "aslinda", "but"), merak kelimeleri
//      ("gizli", "kimse", "ilk", "never", "secret"...), alinti. Kelime basina yogunluk olarak hesaplanir (uzun paragraf avantajli olmasin).
//   2) Istege bagli yapay zeka puani (--ai): metin saglayici katmani (Claude varsa o, yoksa Ollama/Groq/... ucretsiz) her paragrafa
//      0-10 "izleyiciyi tutar mi" puani verir; sezgiyle yari yariya karisir. Saglayici yoksa ya da yanit bozuksa sessizce sezgiye duser.
// Secim: ardisik paragraf gruplari (min-max sn), puan yogunlugu en yuksekten baslayarak ust uste binmeyenler acgozlu secilir,
// sonra videodaki sirasina dizilir. Cikti kesit-bul'un otomatik moduyla ayni bicim (+ puan, neden).
"use strict";

// \b Unicode harfleri (ş, ı, ü) tanimaz: harf olmayan sinirla eslestir
const MERAK = /(?<!\p{L})(gizli|sır|sırrı|kimse|hiç kimse|hiçbir zaman|asla|ilk|tek|en büyük|en küçük|şaşırtıcı|inanılmaz|aslında|meğer|neden|nasıl|yasak|tehlikeli|ölümcül|rekor|secret|nobody|never|first|only|biggest|smallest|shocking|incredible|actually|why|how|forbidden|dangerous|deadly|record|nadie|nunca|secreto|niemand|nie|geheim|personne|jamais)(?!\p{L})/giu;
const KARSITLIK = /(?<!\p{L})(ama|fakat|ancak|oysa|halbuki|but|however|yet|instead|pero|sin embargo|aber|jedoch|mais|pourtant)(?!\p{L})/giu;

/** Tek paragrafin sezgisel puani ve nedenleri. Donus: {puan, nedenler[]} (puan ~0-10) */
function paragrafPuani(metin) {
  const t = String(metin || "");
  const kelime = Math.max(1, t.split(/\s+/).filter(Boolean).length);
  const say = re => (t.match(re) || []).length;
  const sayi = say(/\d+(?:[.,]\d+)?/g), soru = say(/\?/g), unlem = say(/!/g);
  const merak = say(MERAK), karsit = say(KARSITLIK), alinti = say(/["“”«»]/g) >= 2 ? 1 : 0;
  const ham = Math.min(sayi, 4) * 1.5 + Math.min(soru, 3) * 2 + Math.min(unlem, 2) + Math.min(merak, 4) * 1.5 + Math.min(karsit, 3) + alinti * 1.5;
  // yogunluk: 40 kelimelik paragrafa gore olcekle (kisa ve dolu paragraf one ciksin), 0-10'a sikistir
  const puan = Math.min(10, ham * Math.min(2, 40 / kelime));
  const nedenler = [];
  if (sayi) nedenler.push("sayı"); if (soru) nedenler.push("soru"); if (merak) nedenler.push("merak");
  if (karsit) nedenler.push("karşıtlık"); if (unlem) nedenler.push("ünlem"); if (alinti) nedenler.push("alıntı");
  return { puan: Math.round(puan * 10) / 10, nedenler };
}

/** Yapay zeka puanlari (0-10) ya da null. metinIste: lib/metin-saglayici metinIste uyumlu fonksiyon. Hic firlatmaz. */
async function aiPuanlari(paragraflar, metinIste, secenek) {
  if (typeof metinIste !== "function" || !paragraflar.length) return null;
  const liste = paragraflar.map((p, i) => (i + 1) + ". " + String(p).replace(/\s+/g, " ").slice(0, 600)).join("\n");
  try {
    const r = await metinIste(Object.assign({}, secenek || {}, {
      sistem: "You rate narration paragraphs of a video for how well each would hold a short-form (Shorts/Reels/TikTok) viewer on its own: surprise, a concrete fact or number, tension, a clear payoff. Reply ONLY with a JSON array of integers 0-10, one per paragraph, same order.",
      istek: liste, maksToken: 400, not: "kesit-ilgi" }));
    const m = /\[[\s\S]*?\]/.exec(String(r && r.metin || ""));
    const dizi = m ? JSON.parse(m[0]) : null;
    if (!Array.isArray(dizi) || dizi.length !== paragraflar.length) return null;
    return dizi.map(x => Math.max(0, Math.min(10, Number(x) || 0)));
  } catch (e) { return null; }
}

/**
 * Kesit sec. p: [{bas, sure, metin}] (video saniyesi). o: {adet, min, max, videoSn, ai: [puan]|null}
 * Donus: [{a, e, bas, sure, puan, nedenler}] videodaki sirayla.
 */
function kesitSec(p, o) {
  const P = p.length, adet = o.adet || 3, min = o.min || 30, max = o.max || 55;
  const yerel = p.map(x => paragrafPuani(x.metin));
  const puan = p.map((x, i) => o.ai && Number.isFinite(o.ai[i]) ? 0.5 * yerel[i].puan + 0.5 * o.ai[i] : yerel[i].puan);
  const bitis = i => p[i].bas + p[i].sure;
  // aday gruplar: her baslangictan min..max araligina dusen tum ardisik gruplar (videonun sonunda min'in %85'i yeter)
  const adaylar = [];
  for (let a = 0; a < P; a++) {
    for (let e = a; e < P; e++) {
      const sn = bitis(e) - p[a].bas;
      if (sn > max && e > a) break;
      if (sn < min && !(e === P - 1 && sn >= min * 0.85)) continue;
      let toplam = 0, agirlik = 0;
      for (let i = a; i <= e; i++) { toplam += puan[i] * p[i].sure; agirlik += p[i].sure; }
      // grup ortalamasi + acilis paragrafinin kanca gucu (ilk saniyeler izleyiciyi tutar)
      adaylar.push({ a, e, skor: (agirlik ? toplam / agirlik : 0) + 0.5 * puan[a] });
    }
  }
  // Agirlikli aralik secimi (dinamik programlama): once istenen ADET'e ulas, sonra toplam puani en yukselt.
  // en[i][j] = i. paragraftan itibaren j kesitle ulasilabilecek {sayi, puan}; acgozlu secim gibi bosluk birakip eksik kalmaz.
  const bas = Array.from({ length: P + 1 }, () => []);
  for (const c of adaylar) bas[c.a].push(c);
  const iyi = (x, y) => x.sayi !== y.sayi ? x.sayi > y.sayi : x.puan > y.puan + 1e-9;
  const en = Array.from({ length: P + 2 }, () => Array(adet + 1).fill(null));
  for (let i = P; i >= 0; i--) for (let j = 0; j <= adet; j++) {
    let sonuc = { sayi: 0, puan: 0, sec: null, sonraki: null };
    if (i < P && en[i + 1][j]) sonuc = { sayi: en[i + 1][j].sayi, puan: en[i + 1][j].puan, sec: null, sonraki: [i + 1, j] };
    if (j > 0 && i < P) for (const c of bas[i]) {
      const r = en[c.e + 1][j - 1];
      const aday = { sayi: 1 + r.sayi, puan: c.skor + r.puan, sec: c, sonraki: [c.e + 1, j - 1] };
      if (iyi(aday, sonuc)) sonuc = aday;
    }
    en[i][j] = sonuc;
  }
  const secilen = [];
  for (let d = en[0][adet]; d && d.sonraki; d = en[d.sonraki[0]][d.sonraki[1]]) if (d.sec) secilen.push(d.sec);
  secilen.sort((x, y) => x.a - y.a);
  return secilen.map(c => {
    const bs = Math.max(0, p[c.a].bas - 0.25);
    const son = Math.min(bitis(c.e) + 0.45, o.videoSn || Infinity);
    const nedenler = Array.from(new Set([].concat(...yerel.slice(c.a, c.e + 1).map(y => y.nedenler))));
    if (o.ai) nedenler.push("yapay zekâ puanı");
    return { a: c.a, e: c.e, bas: +bs.toFixed(2), sure: +(son - bs).toFixed(2), puan: Math.round(c.skor * 10) / 10, nedenler };
  });
}

module.exports = { paragrafPuani, aiPuanlari, kesitSec };
