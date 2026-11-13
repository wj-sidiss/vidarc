# Otopilot — de um tema a um vídeo pronto

> Tradução resumida do [README principal](README.md) (turco/inglês). O README principal é a fonte de referência; se esta página divergir dele, vale o README principal. Tradução feita com auxílio de IA: correções de falantes nativos são bem-vindas.

**Otopilot** transforma um tema em um vídeo pronto: roteiro → imagens de banco gratuitas / arte de museus (CC0) / vídeo de banco → narração → edição → MP4 + legendas + thumbnail + um pacote de publicação para o YouTube. Também cria séries curtas com personagens, diálogos e clipes de IA (`film.js`) e um estúdio de influenciadores de IA (Ai Infapp).

- **Roda no seu próprio computador.** O painel escuta apenas em `localhost`. Sem conta, sem rastreamento.
- **Não precisa de chave de API** no caminho gratuito: imagens da Wikimedia, Openverse, NASA e de museus, a voz gratuita do Edge (não oficial, pode quebrar) com fallback automático para a voz do seu sistema operacional, e ffmpeg.
- **Chaves opcionais** adicionam mais recursos: Pexels / Pixabay / Unsplash / Smithsonian / Europeana (mais imagens, vídeo de banco), Azure / Piper / VoxCPM2 (vozes), vidIQ (clipes de IA pagos).
- **A interface fala 15 idiomas** (caixa de idioma no canto inferior direito). As mensagens da linha de comando, as seções detalhadas do README e os PDFs de treinamento estão em turco; seu agente de IA pode traduzi-los para você.

## Início rápido

```bash
node -v                      # requer Node 22+
npm ci --ignore-scripts      # instalar
node ff-yol.js               # verifica o ffmpeg (instalar: winget install Gyan.FFmpeg | brew install ffmpeg | apt install ffmpeg)
node panel.js                # painel em http://localhost:4173
```

**macOS:** o `ffmpeg` do núcleo do Homebrew pode não ter o filtro `drawtext`, que escreve títulos e legendas. Solução: `brew uninstall ffmpeg`, `brew tap homebrew-ffmpeg/ffmpeg`, `brew install homebrew-ffmpeg/ffmpeg/ffmpeg`.

## Com Claude Code ou Codex

Abra a pasta do repositório, inicie o agente e escreva seu pedido, por exemplo: "faça um Short de 40 segundos sobre por que a Lua sempre mostra a mesma face". O agente lê o [`AGENTS.md`](AGENTS.md) sozinho e conhece a instalação, os comandos e o fluxo de trabalho.

`node kaynak-dene.js` testa ao vivo todas as fontes de imagem. Atualize com `npm run guncelle`.

**Isto não é um serviço.** O Otopilot é uma ferramenta de código aberto que você mesmo executa; aqui não se produzem nem se encomendam vídeos. Você é responsável pelo conteúdo que publica e pelos direitos sobre os rostos, vozes e imagens que usa.

Licença: MIT · [Changelog](CHANGELOG.md) · [Como contribuir](CONTRIBUTING.md) · [Segurança](SECURITY.md)
