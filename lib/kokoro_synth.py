#!/usr/bin/env python3
# lib/kokoro_synth.py — Kokoro TTS Python sentez scripti.
# Giris: stdin JSON {"text":"...", "language":"en-us", "voice":"af_heart", "speed":1.0, "output":"out.wav"}
# Cikis: stdout JSON {"ok":true} veya {"ok":false, "error":"..."}
# Kurulum: pip install kokoro soundfile  (ilk calismada model indirilir ~350 MB)
# Lisans: Apache-2.0 (hexgrad/Kokoro-82M)
import sys, json

DESTEKLENEN_DILLER = {
    "en": "a",   # en-us
    "en-us": "a",
    "en-gb": "b",
    "fr": "f",
    "ja": "j",
    "ko": "k",
    "zh": "z",
    "cmn": "z",
    "pt": "p",
    "pt-br": "p",
    "hi": "h",
    "it": "i",
    "es": "e",
}

VARSAYILAN_SES = {
    "a": "af_heart",    # en-us kadin
    "b": "bm_lewis",    # en-gb erkek
    "f": "ff_siwis",    # fr kadin
    "j": "jf_alpha",    # ja kadin
    "k": "kf_a",        # ko kadin
    "z": "zf_xiaobei",  # zh kadin
    "p": "pf_dora",     # pt kadin
    "h": "hf_alpha",    # hi kadin
    "i": "if_sara",     # it kadin
    "e": "ef_dora",     # es kadin
}

def run():
    try:
        req = json.loads(sys.stdin.read())
    except Exception as e:
        print(json.dumps({"ok": False, "error": "JSON: " + str(e)}), flush=True)
        sys.exit(1)

    text = req.get("text", "")
    lang = req.get("language", "en-us").lower()
    voice = req.get("voice") or None
    speed = float(req.get("speed", 1.0))
    output = req.get("output", "")

    if not text or not output:
        print(json.dumps({"ok": False, "error": "text ve output zorunlu"}), flush=True)
        sys.exit(1)

    lang_code = DESTEKLENEN_DILLER.get(lang)
    if not lang_code:
        # lang kodundan prefix al (en-us -> en)
        prefix = lang.split("-")[0]
        lang_code = DESTEKLENEN_DILLER.get(prefix)
    if not lang_code:
        lang_code = "a"  # varsayilan en-us

    if not voice:
        voice = VARSAYILAN_SES.get(lang_code, "af_heart")

    try:
        from kokoro import KPipeline
        import soundfile as sf
        import numpy as np
    except ImportError as e:
        print(json.dumps({"ok": False, "error": "Kokoro kurul: pip install kokoro soundfile — " + str(e)}), flush=True)
        sys.exit(1)

    try:
        pipeline = KPipeline(lang_code=lang_code)
        generator = pipeline(text, voice=voice, speed=speed, split_pattern=r'\n+')
        chunks = []
        sr = 24000
        for _, _, audio in generator:
            chunks.append(audio)
        if not chunks:
            raise ValueError("Ses üretilemedi")
        import numpy as np
        combined = np.concatenate(chunks)
        sf.write(output, combined, sr)
        print(json.dumps({"ok": True, "sr": sr}), flush=True)
    except Exception as e:
        print(json.dumps({"ok": False, "error": str(e)}), flush=True)
        sys.exit(1)

run()
