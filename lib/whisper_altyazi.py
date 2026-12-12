#!/usr/bin/env python3
# lib/whisper_altyazi.py — Whisper ile ses dosyasından kelime zamanlaması çıkarır.
# Giris: stdin JSON {"ses":"NNN.mp3", "dil":"tr", "output":"kelimeler.json"}
# Cikis: stdout JSON {"ok":true, "kelimeler":[{"t":ms,"d":ms,"w":"kelime"},...]}
# Kurulum: pip install faster-whisper  (ya da: pip install openai-whisper)
# Model: ilk calistirildiginda once ~/.cache/huggingface veya ~/.cache/whisper indirilir.
import sys, json

def run():
    try:
        req = json.loads(sys.stdin.read())
    except Exception as e:
        print(json.dumps({"ok": False, "error": "JSON: " + str(e)}), flush=True)
        sys.exit(1)

    ses = req.get("ses", "")
    dil = req.get("dil") or None   # None = otomatik tespit
    output = req.get("output", "")
    model_size = req.get("model", "small")

    if not ses:
        print(json.dumps({"ok": False, "error": "ses yolu zorunlu"}), flush=True)
        sys.exit(1)

    # faster-whisper (tercih edilen, daha hizli)
    try:
        from faster_whisper import WhisperModel
        model = WhisperModel(model_size, device="auto", compute_type="auto")
        segs, info = model.transcribe(ses, language=dil, word_timestamps=True)
        kelimeler = []
        for seg in segs:
            if seg.words:
                for w in seg.words:
                    kelimeler.append({
                        "t": int(w.start * 1000),
                        "d": int((w.end - w.start) * 1000),
                        "w": w.word.strip()
                    })
        if output:
            import json as _j
            with open(output, "w", encoding="utf-8") as f:
                _j.dump(kelimeler, f, ensure_ascii=False, indent=2)
        print(json.dumps({"ok": True, "kelimeler": kelimeler, "dil": info.language}), flush=True)
        return
    except ImportError:
        pass  # faster-whisper yok, openai-whisper dene

    # openai-whisper (yedek)
    try:
        import whisper
        model = whisper.load_model(model_size)
        result = model.transcribe(ses, language=dil, word_timestamps=True)
        kelimeler = []
        for seg in result.get("segments", []):
            for w in seg.get("words", []):
                kelimeler.append({
                    "t": int(w["start"] * 1000),
                    "d": int((w["end"] - w["start"]) * 1000),
                    "w": w["word"].strip()
                })
        if output:
            import json as _j
            with open(output, "w", encoding="utf-8") as f:
                _j.dump(kelimeler, f, ensure_ascii=False, indent=2)
        print(json.dumps({"ok": True, "kelimeler": kelimeler}), flush=True)
        return
    except ImportError:
        pass

    print(json.dumps({"ok": False, "error": "Whisper kurul: pip install faster-whisper"}), flush=True)
    sys.exit(1)

run()
