#!/usr/bin/env python3
# lib/qwen3tts_synth.py — Qwen3-TTS sentez scripti (Node.js tarafından cagirilir).
# Giris: stdin'den JSON  {"text":"...", "language":"English", "speaker":"Ryan", "model_dir":"...", "output":"...wav"}
# Cikis: stdout JSON  {"ok":true, "sr":24000}  ya da {"ok":false, "error":"..."}
# Kurulum: pip install -U qwen-tts   (Python 3.10+, torch, soundfile bagimliliklari getirir)
import sys, json, os

def run():
    try:
        req = json.loads(sys.stdin.read())
    except Exception as e:
        print(json.dumps({"ok": False, "error": "JSON parse: " + str(e)}), flush=True)
        sys.exit(1)

    text = req.get("text", "")
    language = req.get("language", "English")
    speaker = req.get("speaker", "Ryan")
    model_dir = req.get("model_dir", "Qwen/Qwen3-TTS-12Hz-0.6B-Base")
    output = req.get("output", "")

    if not text or not output:
        print(json.dumps({"ok": False, "error": "text ve output zorunlu"}), flush=True)
        sys.exit(1)

    try:
        import torch
        import soundfile as sf
        from qwen_tts import Qwen3TTSModel
    except ImportError as e:
        print(json.dumps({"ok": False, "error": "qwen-tts kurul: pip install -U qwen-tts (" + str(e) + ")"}), flush=True)
        sys.exit(1)

    try:
        device = "cuda:0" if torch.cuda.is_available() else "cpu"
        dtype = torch.bfloat16 if device != "cpu" else torch.float32
        model = Qwen3TTSModel.from_pretrained(model_dir, device_map=device, dtype=dtype)
        wavs, sr = model.generate_custom_voice(
            text=text, language=language, speaker=speaker, instruct=""
        )
        sf.write(output, wavs[0], sr)
        print(json.dumps({"ok": True, "sr": sr}), flush=True)
    except Exception as e:
        print(json.dumps({"ok": False, "error": str(e)}), flush=True)
        sys.exit(1)

run()
