# Vidarc — de un tema a un vídeo terminado

> Traducción breve del [README principal](README.md) (turco/inglés). El README principal es la fuente de referencia; si esta página no coincide con él, prevalece el README principal. Traducción asistida por IA: se agradecen las correcciones de hablantes nativos.

**Vidarc** convierte un tema en un vídeo terminado: guion → imágenes de archivo gratuitas / arte de museos (CC0) / vídeo de archivo → locución → edición → MP4 + subtítulos + miniatura + un paquete de publicación para YouTube. También crea series cortas con personajes, diálogos y clips de IA (`film.js`) y un estudio de influencers de IA (Ai Infapp).

- **Funciona en tu propio ordenador.** El panel solo escucha en `localhost`. Sin cuenta, sin rastreo.
- **No necesita clave de API** para la vía gratuita: imágenes de Wikimedia, Openverse, NASA y museos, la voz gratuita de Edge (no oficial, puede dejar de funcionar) con respaldo automático a la voz de tu sistema operativo, y ffmpeg.
- **Las claves opcionales** añaden más: Pexels / Pixabay / Unsplash / Smithsonian / Europeana (más imágenes, vídeo de archivo), Azure / Piper / VoxCPM2 (voces), vidIQ (clips de IA de pago).
- **La interfaz habla 15 idiomas** (selector de idioma abajo a la derecha). Los mensajes de la línea de comandos, las secciones detalladas del README y los PDF de formación están en turco; tu agente de IA puede traducirlos por ti.

## Inicio rápido

```bash
node -v                      # se requiere Node 22+
npm ci --ignore-scripts      # instalar
node ff-yol.js               # comprueba ffmpeg (instalar: winget install Gyan.FFmpeg | brew install ffmpeg | apt install ffmpeg)
node panel.js                # panel en http://localhost:4173
```

**macOS:** el `ffmpeg` del núcleo de Homebrew puede carecer del filtro `drawtext`, que escribe los títulos y subtítulos. Solución: `brew uninstall ffmpeg`, `brew tap homebrew-ffmpeg/ffmpeg`, `brew install homebrew-ffmpeg/ffmpeg/ffmpeg`.

## Con Claude Code o Codex

Abre la carpeta del repositorio, inicia el agente y escribe tu petición, por ejemplo: «haz un Short de 40 segundos sobre por qué la Luna siempre muestra la misma cara». El agente lee [`AGENTS.md`](AGENTS.md) por sí solo y conoce la instalación, los comandos y el flujo de trabajo.

`node kaynak-dene.js` prueba en vivo todas las fuentes de imágenes. Actualiza con `npm run guncelle`.

**Esto no es un servicio.** Vidarc es una herramienta de código abierto que ejecutas tú mismo; aquí no se hacen ni se encargan vídeos. Eres responsable del contenido que publiques y de los derechos sobre los rostros, voces e imágenes que uses.

## Novedades

- **Subtítulos con resaltado palabra a palabra** (`"altyaziVurgu": true`): las palabras se resaltan al ritmo de la voz.
- **Texto gancho + variantes A/B de portada** (`"kancaYazi": true`, `"kapakVaryant": 2|3`): texto de apertura en los primeros 3 segundos y varias portadas para pruebas comparativas.
- **Selección automática de momentos destacados** (`kesit-bul.cjs --ilgi`): elige los fragmentos más atractivos de un vídeo largo (puntuación IA con `--ai`).
- **Recorte vertical con seguimiento facial** (`"yuzTakip": true`): MediaPipe detecta la cara y ffmpeg la mantiene centrada en formato 9:16 (requiere `pip install mediapipe opencv-python`).
- **Publicación programada en YouTube** (`node youtube-yukle.js <is> --tarih 2027-01-01T12:00:00Z`): sube directamente con OAuth2 refresh token, sin el paquete googleapis.

Licencia: MIT · [Registro de cambios](CHANGELOG.md) · [Contribuir](CONTRIBUTING.md) · [Seguridad](SECURITY.md)
