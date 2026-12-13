#!/usr/bin/env python3
# lib/chatterbox_synth.py — Chatterbox TTS sentez betigi (lib/ses-motor-chatterbox.js cagirir).
# Giris (stdin JSON): {"text":"...", "language":"tr", "reference":null|"ses.wav", "exaggeration":0.5, "output":"out.wav"}
# Cikis (stdout son satir JSON): {"ok":true,"sr":24000,"parca":N}  ya da  {"ok":false,"error":"..."}
# Kurulum: pip install chatterbox-tts  (torch'u CUDA'li kur; bkz. ses-motor-chatterbox.js)
# Lisans: MIT (resemble-ai/chatterbox). Uzun metni cumlelere boler (model tek seferde ~300 karakteri iyi okur),
# parcalari 180 ms sessizlikle birlestirir.
import sys, json, re, os

MAKS = 280

def parcala(metin):
    cumleler = re.split(r'(?<=[.!?…])\s+|\n+', metin.strip())
    parcalar, simdiki = [], ""
    for c in (x.strip() for x in cumleler):
        if not c:
            continue
        while len(c) > MAKS:  # cok uzun cumle: virgulde, yoksa boslukta bol
            kes = max(c.rfind(",", 0, MAKS), c.rfind(";", 0, MAKS))
            if kes < MAKS // 3:
                kes = c.rfind(" ", 0, MAKS)
            if kes <= 0:
                kes = MAKS
            parcalar.append((simdiki + " " + c[:kes + 1]).strip()); simdiki = ""
            c = c[kes + 1:].strip()
        if len(simdiki) + len(c) + 1 > MAKS and simdiki:
            parcalar.append(simdiki); simdiki = c
        else:
            simdiki = (simdiki + " " + c).strip()
    if simdiki:
        parcalar.append(simdiki)
    return parcalar

def cik(d, kod=0):
    print(json.dumps(d, ensure_ascii=False), flush=True)
    sys.exit(kod)

def main():
    try:
        req = json.loads(sys.stdin.buffer.read().decode("utf-8"))
    except Exception as e:
        cik({"ok": False, "error": "JSON: " + str(e)}, 1)
    text = (req.get("text") or "").strip()
    out = req.get("output") or ""
    lang = (req.get("language") or "en").lower()[:2]
    ref = req.get("reference") or None
    exa = float(req.get("exaggeration") or 0.5)
    if not text or not out:
        cik({"ok": False, "error": "text ve output zorunlu"}, 1)
    if ref and not os.path.isfile(ref):
        cik({"ok": False, "error": "referans ses yok: " + ref}, 1)
    try:
        import torch, torchaudio
        from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    except ImportError as e:
        cik({"ok": False, "error": "Chatterbox kurulu degil: pip install chatterbox-tts (" + str(e) + ")"}, 1)
    try:
        cihaz = "cuda" if torch.cuda.is_available() else ("mps" if getattr(torch.backends, "mps", None) and torch.backends.mps.is_available() else "cpu")
        model = ChatterboxMultilingualTTS.from_pretrained(device=cihaz)
        sr = model.sr
        bosluk = torch.zeros(1, int(sr * 0.18))
        dalgalar = []
        for i, p in enumerate(parcala(text)):
            ek = {"language_id": lang, "exaggeration": exa}
            if ref:
                ek["audio_prompt_path"] = ref
            w = model.generate(p, **ek).detach().cpu()
            if w.dim() == 1:
                w = w.unsqueeze(0)
            if dalgalar:
                dalgalar.append(bosluk)
            dalgalar.append(w)
        if not dalgalar:
            cik({"ok": False, "error": "ses uretilemedi"}, 1)
        torchaudio.save(out, torch.cat(dalgalar, dim=1), sr)
        cik({"ok": True, "sr": sr, "parca": (len(dalgalar) + 1) // 2, "cihaz": cihaz})
    except Exception as e:
        cik({"ok": False, "error": type(e).__name__ + ": " + str(e)[:400]}, 1)

main()
