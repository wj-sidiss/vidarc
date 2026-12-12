# Vidarc — vom Thema zum fertigen Video

> Kurze Übersetzung des [Haupt-READMEs](README.md) (Türkisch/Englisch). Das Haupt-README ist maßgeblich; weicht diese Seite davon ab, gilt das Haupt-README. KI-gestützte Übersetzung: Korrekturen von Muttersprachlern sind willkommen.

**Vidarc** macht aus einem Thema ein fertiges Video: Skript → kostenlose Stockbilder / Museumskunst (CC0) / Stockvideo → Sprecherstimme → Schnitt → MP4 + Untertitel + Thumbnail + ein YouTube-Veröffentlichungspaket. Außerdem erstellt es kurze Serien mit Figuren, Dialogen und KI-Clips (`film.js`) sowie ein KI-Influencer-Studio (Ai Infapp).

- **Läuft auf deinem eigenen Rechner.** Das Panel lauscht nur auf `localhost`. Kein Konto, kein Tracking.
- **Kein API-Key nötig** für den kostenlosen Weg: Wikimedia, Openverse, NASA und Museumsbilder, die kostenlose Edge-Stimme (inoffiziell, kann ausfallen) mit automatischem Fallback auf die Stimme deines Betriebssystems, und ffmpeg.
- **Optionale Keys** erweitern das Angebot: Pexels / Pixabay / Unsplash / Smithsonian / Europeana (mehr Bilder, Stockvideo), Azure / Piper / VoxCPM2 (Stimmen), vidIQ (kostenpflichtige KI-Clips).
- **Die Oberfläche spricht 15 Sprachen** (Sprachauswahl unten rechts). Meldungen auf der Kommandozeile, die ausführlichen README-Abschnitte und die Schulungs-PDFs sind auf Türkisch; dein KI-Agent kann sie dir übersetzen.

## Schnellstart

```bash
node -v                      # Node 22+ erforderlich
npm ci --ignore-scripts      # installieren
node ff-yol.js               # prüft ffmpeg (Installation: winget install Gyan.FFmpeg | brew install ffmpeg | apt install ffmpeg)
node panel.js                # Panel unter http://localhost:4173
```

**macOS:** Dem Core-`ffmpeg` von Homebrew fehlt unter Umständen der `drawtext`-Filter, der Titel und Untertitel einblendet. Lösung: `brew uninstall ffmpeg`, `brew tap homebrew-ffmpeg/ffmpeg`, `brew install homebrew-ffmpeg/ffmpeg/ffmpeg`.

## Mit Claude Code oder Codex

Öffne den Repository-Ordner, starte den Agenten und schreib deine Anfrage, zum Beispiel: „Mach ein 40-sekündiges Short darüber, warum der Mond uns immer dieselbe Seite zeigt". Der Agent liest [`AGENTS.md`](AGENTS.md) selbstständig und kennt Setup, Befehle und Ablauf.

`node kaynak-dene.js` testet jede Bildquelle live. Aktualisieren mit `npm run guncelle`.

**Das ist kein Dienst.** Vidarc ist ein Open-Source-Tool, das du selbst betreibst; hier werden keine Videos produziert oder bestellt. Du bist für die Inhalte, die du veröffentlichst, und für die Rechte an den verwendeten Gesichtern, Stimmen und Bildern selbst verantwortlich.

## Neuigkeiten

- **Wort-für-Wort-Hervorhebung in Untertiteln** (`"altyaziVurgu": true`): Jedes Wort wird synchron mit der Stimme hervorgehoben.
- **Hook-Text + A/B-Thumbnail-Varianten** (`"kancaYazi": true`, `"kapakVaryant": 2|3`): Eröffnungstext in den ersten 3 Sekunden und mehrere Thumbnail-Varianten für A/B-Tests.
- **Automatische Auswahl der besten Momente** (`kesit-bul.cjs --ilgi`): Wählt automatisch die ansprechendsten Ausschnitte aus langen Videos aus (KI-Bewertung mit `--ai`).
- **Vertikaler Zuschnitt mit Gesichtsverfolgung** (`"yuzTakip": true`): MediaPipe erkennt das Gesicht, ffmpeg hält es im 9:16-Format zentriert (benötigt `pip install mediapipe opencv-python`).
- **Geplanter YouTube-Upload** (`node youtube-yukle.js <is> --tarih 2027-01-01T12:00:00Z`): Direkter Upload über OAuth2 Refresh Token, ohne das googleapis-Paket.

Lizenz: MIT · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)
