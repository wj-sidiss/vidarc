# Vidarc — テーマから完成動画まで

> [メイン README](README.md)（トルコ語/英語）の簡易翻訳です。メイン README が正となり、このページと内容が異なる場合はメイン README が優先されます。AI 支援による翻訳です。ネイティブスピーカーの方からの修正を歓迎します。

**Vidarc** は、テーマを完成した動画に変えます。台本 → 無料のストック画像 / 美術館のアート（CC0）/ ストック動画 → ナレーション → 編集 → MP4 + 字幕 + サムネイル + YouTube 公開パック。キャラクター、セリフ、AI クリップを使ったショートシリーズ（`film.js`）や、AI インフルエンサースタジオ（Ai Infapp）も作れます。

- **自分のパソコンで動作します。** パネルは `localhost` のみで待ち受けます。アカウント不要、トラッキングなし。
- **無料ルートでは API キーは不要です。** Wikimedia、Openverse、NASA、美術館の画像、無料の Edge 音声（非公式のため動かなくなる場合あり。その際は OS の音声に自動でフォールバック）、そして ffmpeg を使います。
- **オプションのキー**で機能を追加できます。Pexels / Pixabay / Unsplash / Smithsonian / Europeana（画像やストック動画を拡充）、Azure / Piper / VoxCPM2（音声）、vidIQ（有料の AI クリップ）。
- **UI は 15 言語に対応**しています（右下の言語ボックス）。コマンドラインのメッセージ、詳細な README のセクション、トレーニング用 PDF はトルコ語です。AI エージェントに翻訳してもらえます。

## クイックスタート

```bash
node -v                      # Node 22 以上が必要
npm ci --ignore-scripts      # インストール
node ff-yol.js               # ffmpeg を確認（インストール: winget install Gyan.FFmpeg | brew install ffmpeg | apt install ffmpeg）
node panel.js                # パネルは http://localhost:4173 で起動
```

**macOS:** Homebrew 標準の `ffmpeg` には、タイトルや字幕を描画する `drawtext` フィルターが含まれていない場合があります。対処法: `brew uninstall ffmpeg`、`brew tap homebrew-ffmpeg/ffmpeg`、`brew install homebrew-ffmpeg/ffmpeg/ffmpeg`。

## Claude Code または Codex で使う

リポジトリのフォルダーを開き、エージェントを起動して、リクエストを書きます。例：「月がいつも同じ面を向けている理由についての 40 秒の Short を作って」。エージェントは [`AGENTS.md`](AGENTS.md) を自動的に読み込み、セットアップ、コマンド、ワークフローを把握します。

`node kaynak-dene.js` はすべての画像ソースをライブでテストします。更新は `npm run guncelle` で行います。

**これはサービスではありません。** Vidarc はご自身で実行するオープンソースのツールであり、ここで動画の制作や受注は行いません。公開するコンテンツ、および使用する顔・声・画像の権利については、ご自身が責任を負います。

ライセンス: MIT · [変更履歴](CHANGELOG.md) · [コントリビュート](CONTRIBUTING.md) · [セキュリティ](SECURITY.md)

## 新機能

- **単語ごとのハイライト字幕** (`"altyaziVurgu": true`): 音声に合わせて1単語ずつ字幕を強調表示します。
- **フックテキスト + A/Bサムネイル** (`"kancaYazi": true`, `"kapakVaryant": 2|3`): 最初の3秒にテキストオーバーレイ、複数のサムネイルバリアントを自動生成します。
- **ハイライト部分の自動クリップ** (`kesit-bul.cjs --ilgi`): 長い動画から最も魅力的な瞬間を自動選択します（`--ai`でAI採点も可能）。
- **顔追跡による縦型クロップ** (`"yuzTakip": true`): MediaPipeで顔を検出し、ffmpegがリアルタイムで顔を中央に保った9:16クロップを行います（`pip install mediapipe opencv-python`が必要）。
- **YouTubeへのスケジュール投稿** (`node youtube-yukle.js <is> --tarih 2027-01-01T12:00:00Z`): OAuth2リフレッシュトークンで直接アップロード。googleapisパッケージ不要。
