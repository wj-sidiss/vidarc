# Otopilot — d'un sujet à une vidéo terminée

> Courte traduction du [README principal](README.md) (turc/anglais). Le README principal fait foi ; si cette page diverge, c'est lui qui prévaut. Traduction assistée par IA : les corrections de locuteurs natifs sont les bienvenues.

**Otopilot** transforme un sujet en vidéo terminée : script → images libres de droits / art de musée (CC0) / vidéo de stock → voix off → montage → MP4 + sous-titres + miniature + un kit de publication YouTube. Il crée aussi de courtes séries avec personnages, dialogues et clips IA (`film.js`), ainsi qu'un studio d'influenceurs IA (Ai Infapp).

- **Fonctionne sur votre propre ordinateur.** Le panneau n'écoute que sur `localhost`. Aucun compte, aucun suivi.
- **Aucune clé API requise** pour la voie gratuite : Wikimedia, Openverse, NASA et images de musées, la voix Edge gratuite (non officielle, peut cesser de fonctionner) avec repli automatique sur la voix de votre système d'exploitation, et ffmpeg.
- **Des clés optionnelles** ajoutent des options : Pexels / Pixabay / Unsplash / Smithsonian / Europeana (plus d'images, vidéo de stock), Azure / Piper / VoxCPM2 (voix), vidIQ (clips IA payants).
- **L'interface parle 15 langues** (sélecteur de langue en bas à droite). Les messages en ligne de commande, les sections détaillées du README et les PDF de formation sont en turc ; votre agent IA peut les traduire pour vous.

## Démarrage rapide

```bash
node -v                      # Node 22+ requis
npm ci --ignore-scripts      # installation
node ff-yol.js               # vérifie ffmpeg (installation : winget install Gyan.FFmpeg | brew install ffmpeg | apt install ffmpeg)
node panel.js                # panneau sur http://localhost:4173
```

**macOS :** le `ffmpeg` de base de Homebrew peut ne pas inclure le filtre `drawtext`, qui sert à écrire les titres et les sous-titres. Solution : `brew uninstall ffmpeg`, `brew tap homebrew-ffmpeg/ffmpeg`, `brew install homebrew-ffmpeg/ffmpeg/ffmpeg`.

## Avec Claude Code ou Codex

Ouvrez le dossier du dépôt, lancez l'agent et écrivez votre demande, par exemple : « fais un Short de 40 secondes expliquant pourquoi la Lune montre toujours la même face ». L'agent lit [`AGENTS.md`](AGENTS.md) tout seul et connaît l'installation, les commandes et le flux de travail.

`node kaynak-dene.js` teste en direct chaque source d'images. Mise à jour avec `npm run guncelle`.

**Ce n'est pas un service.** Otopilot est un outil open source que vous exécutez vous-même ; aucune vidéo n'est produite ni commandée ici. Vous êtes responsable des contenus que vous publiez et des droits sur les visages, voix et images que vous utilisez.

Licence : MIT · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)
