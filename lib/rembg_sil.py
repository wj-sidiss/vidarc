#!/usr/bin/env python3
# lib/rembg_sil.py — rembg ile görsel arka planını sil.
# Giris: stdin JSON {"giris":"in.jpg", "cikis":"out.png", "model":"u2net"}
# Cikis: stdout JSON {"ok":true} veya {"ok":false, "error":"..."}
# Kurulum: pip install rembg[gpu]  (GPU varsa) ya da pip install rembg
# Lisans: MIT (danielgatis/rembg)
# Not: ilk çalışmada model indirilir (~170 MB, ~/.u2net/)
import sys, json

def run():
    try:
        req = json.loads(sys.stdin.read())
    except Exception as e:
        print(json.dumps({"ok": False, "error": "JSON: " + str(e)}), flush=True)
        sys.exit(1)

    giris = req.get("giris", "")
    cikis = req.get("cikis", "")
    model = req.get("model", "u2net")

    if not giris or not cikis:
        print(json.dumps({"ok": False, "error": "giris ve cikis zorunlu"}), flush=True)
        sys.exit(1)

    try:
        from rembg import remove, new_session
        from PIL import Image
        import io
    except ImportError as e:
        print(json.dumps({"ok": False, "error": "rembg kurul: pip install rembg Pillow — " + str(e)}), flush=True)
        sys.exit(1)

    try:
        session = new_session(model)
        with open(giris, "rb") as f:
            data = f.read()
        result = remove(data, session=session)
        img = Image.open(io.BytesIO(result))
        img.save(cikis, format="PNG")
        print(json.dumps({"ok": True, "cikis": cikis}), flush=True)
    except Exception as e:
        print(json.dumps({"ok": False, "error": str(e)}), flush=True)
        sys.exit(1)

run()
