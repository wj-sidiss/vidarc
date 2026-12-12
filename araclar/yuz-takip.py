#!/usr/bin/env python3
"""
araclar/yuz-takip.py — Videonun her karesinde yuz bulur, normalize merkez koordinatlarini yazar.
Kullanim: python araclar/yuz-takip.py <video> [--bas 0] [--sure 60] [--adet 2] [--cikti stdout]
  --adet: saniyede kac kare taranir (varsayilan 2)
Cikti (stdout JSON): {"W":1920,"H":1080,"fps":30,"merkezler":[{"t":0.0,"cx":0.5,"cy":0.5},...],"durum":"ok"}
Cikis kodu: 0 basarili, 1 video hatasi, 2 mediapipe yok, 3 baska hata
"""
import sys, json, os

try:
    import mediapipe as mp
    import cv2
except ImportError as e:
    sys.stderr.write("mediapipe veya opencv-python yuklu degil: " + str(e) + "\n")
    sys.exit(2)

def ana():
    import argparse
    p = argparse.ArgumentParser()
    p.add_argument("video")
    p.add_argument("--bas", type=float, default=0)
    p.add_argument("--sure", type=float, default=None)
    p.add_argument("--adet", type=float, default=2)
    a = p.parse_args()

    cap = cv2.VideoCapture(a.video)
    if not cap.isOpened():
        sys.stderr.write("Video acilamadi: " + a.video + "\n"); sys.exit(1)

    fps = cap.get(cv2.CAP_PROP_FPS) or 25
    W = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    H = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    toplam_kare = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    toplam_sn = toplam_kare / fps if fps > 0 else 0

    bas_kare = int(a.bas * fps)
    bitis_kare = toplam_kare if a.sure is None else min(toplam_kare, int((a.bas + a.sure) * fps))
    adim = max(1, int(fps / a.adet))

    cap.set(cv2.CAP_PROP_POS_FRAMES, bas_kare)
    detector = mp.solutions.face_detection.FaceDetection(min_detection_confidence=0.4, model_selection=1)

    merkezler = []
    kare_no = bas_kare
    while kare_no < bitis_kare:
        cap.set(cv2.CAP_PROP_POS_FRAMES, kare_no)
        ok, frame = cap.read()
        if not ok: break
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        res = detector.process(rgb)
        t = kare_no / fps
        if res.detections:
            bb = res.detections[0].location_data.relative_bounding_box
            cx = max(0.0, min(1.0, bb.xmin + bb.width / 2))
            cy = max(0.0, min(1.0, bb.ymin + bb.height / 2))
        else:
            cx = 0.5; cy = 0.5  # yuz yoksa merkez
        merkezler.append({"t": round(t - a.bas, 3), "cx": round(cx, 4), "cy": round(cy, 4)})
        kare_no += adim

    cap.release()
    detector.close()

    if not merkezler:
        merkezler = [{"t": 0.0, "cx": 0.5, "cy": 0.5}]

    # Gaussian yumusatma: ani atlamalari gider
    if len(merkezler) > 2:
        cx_v = [m["cx"] for m in merkezler]
        cy_v = [m["cy"] for m in merkezler]
        from math import exp
        def gavg(v, sigma=3.0):
            n = len(v); r = []
            for i in range(n):
                s = w = 0.0
                for j in range(max(0,i-6), min(n,i+7)):
                    g = exp(-0.5*((i-j)/sigma)**2); s += v[j]*g; w += g
                r.append(round(s/w, 4))
            return r
        cx_s = gavg(cx_v); cy_s = gavg(cy_v)
        for i, m in enumerate(merkezler):
            m["cx"] = cx_s[i]; m["cy"] = cy_s[i]

    print(json.dumps({"W": W, "H": H, "fps": fps, "merkezler": merkezler, "durum": "ok"}))

if __name__ == "__main__":
    try: ana()
    except Exception as e:
        sys.stderr.write("hata: " + str(e) + "\n"); sys.exit(3)
