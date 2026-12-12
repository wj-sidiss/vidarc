# Vidarc — 从一个主题到成品视频

> 这是[主 README](README.md)（土耳其语/英语）的简短翻译。以主 README 为准；若本页与其不一致，以主 README 为准。本译文由 AI 辅助翻译：欢迎母语者指正。

**Vidarc** 能把一个主题变成成品视频：脚本 → 免费图库图片 / 博物馆艺术品（CC0）/ 图库视频 → 配音 → 剪辑 → MP4 + 字幕 + 缩略图 + YouTube 发布包。它还能制作带角色、对白和 AI 片段的短剧系列（`film.js`），以及 AI 网红工作室（Ai Infapp）。

- **在你自己的电脑上运行。** 面板只监听 `localhost`。无需账号，无任何追踪。
- **免费方案无需 API 密钥**：Wikimedia、Openverse、NASA 和博物馆图片，免费的 Edge 语音（非官方，可能失效）并可自动回退到操作系统自带语音，以及 ffmpeg。
- **可选密钥**能带来更多能力：Pexels / Pixabay / Unsplash / Smithsonian / Europeana（更多图片、图库视频），Azure / Piper / VoxCPM2（语音），vidIQ（付费 AI 片段）。
- **界面支持 15 种语言**（右下角的语言选择框）。命令行消息、详细的 README 章节和培训 PDF 均为土耳其语；你的 AI 助手可以帮你翻译。

## 快速开始

```bash
node -v                      # 需要 Node 22+
npm ci --ignore-scripts      # 安装
node ff-yol.js               # 检查 ffmpeg（安装：winget install Gyan.FFmpeg | brew install ffmpeg | apt install ffmpeg）
node panel.js                # 面板地址 http://localhost:4173
```

**macOS：** Homebrew 官方源的 `ffmpeg` 可能缺少用于写入标题和字幕的 `drawtext` 滤镜。解决方法：`brew uninstall ffmpeg`、`brew tap homebrew-ffmpeg/ffmpeg`、`brew install homebrew-ffmpeg/ffmpeg/ffmpeg`。

## 配合 Claude Code 或 Codex 使用

打开仓库文件夹，启动智能体，然后写下你的需求，例如：“做一个 40 秒的 Short，讲讲为什么月球总是以同一面朝向地球”。智能体会自动读取 [`AGENTS.md`](AGENTS.md)，了解安装方式、命令和工作流程。

`node kaynak-dene.js` 会实时测试每个图片来源。使用 `npm run guncelle` 更新。

**这不是一项服务。** Vidarc 是需要你自己运行的开源工具；这里不制作也不接受视频订单。你需对自己发布的内容，以及所用人脸、声音和图片的权利负责。

## 最新功能

- **逐词高亮字幕** (`konu.json` → `"altyaziVurgu": true`): 字幕随语音逐词高亮。
- **钩子文字 + A/B 封面** (`"kancaYazi": true`, `"kapakVaryant": 2|3`): 前3秒显示开场文字，自动生成多款封面对比测试。
- **自动选取精彩片段** (`kesit-bul.cjs --ilgi`): 从长视频中自动选出最引人入胜的部分，支持 AI 评分（`--ai`）。
- **人脸追踪竖屏裁剪** (`"yuzTakip": true`): 使用 MediaPipe 检测人脸，ffmpeg 实时追踪人脸居中裁剪（需 `pip install mediapipe opencv-python`）。
- **定时上传至 YouTube** (`node youtube-yukle.js <is> --tarih 2027-01-01T12:00:00Z`): 通过 OAuth2 refresh token 直接上传视频，无需 googleapis 包。

许可证：MIT · [更新日志](CHANGELOG.md) · [贡献指南](CONTRIBUTING.md) · [安全政策](SECURITY.md)
