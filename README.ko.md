# Vidarc — 주제 하나로 완성된 영상까지

> [메인 README](README.md)(터키어/영어)의 짧은 번역본입니다. 메인 README가 기준이며, 이 문서와 내용이 다르면 메인 README를 따르세요. AI 지원 번역이므로 원어민의 수정 제안을 환영합니다.

**Vidarc**은 주제 하나를 완성된 영상으로 만들어 줍니다: 스크립트 → 무료 스톡 이미지 / 박물관 미술 작품(CC0) / 스톡 영상 → 내레이션 → 편집 → MP4 + 자막 + 썸네일 + YouTube 게시 패키지. 캐릭터, 대사, AI 클립이 들어간 짧은 시리즈(`film.js`)와 AI 인플루언서 스튜디오(Ai Infapp)도 만들 수 있습니다.

- **내 컴퓨터에서 실행됩니다.** 패널은 `localhost`에서만 열립니다. 계정도, 추적도 없습니다.
- 무료 경로에는 **API 키가 필요 없습니다**: Wikimedia, Openverse, NASA, 박물관 이미지, 무료 Edge 음성(비공식이라 중단될 수 있음, 운영 체제 음성으로 자동 대체), ffmpeg.
- **선택 키**로 기능을 넓힐 수 있습니다: Pexels / Pixabay / Unsplash / Smithsonian / Europeana(더 많은 이미지, 스톡 영상), Azure / Piper / VoxCPM2(음성), vidIQ(유료 AI 클립).
- **인터페이스는 15개 언어를 지원합니다**(오른쪽 아래 언어 상자). 명령줄 메시지, 상세 README 섹션, 교육용 PDF는 터키어이며, AI 에이전트가 번역해 줄 수 있습니다.

## 빠른 시작

```bash
node -v                      # Node 22+ 필요
npm ci --ignore-scripts      # 설치
node ff-yol.js               # ffmpeg 확인 (설치: winget install Gyan.FFmpeg | brew install ffmpeg | apt install ffmpeg)
node panel.js                # http://localhost:4173 에서 패널 실행
```

**macOS:** Homebrew 기본 `ffmpeg`에는 제목과 자막을 넣는 `drawtext` 필터가 없을 수 있습니다. 해결 방법: `brew uninstall ffmpeg`, `brew tap homebrew-ffmpeg/ffmpeg`, `brew install homebrew-ffmpeg/ffmpeg/ffmpeg`.

## Claude Code 또는 Codex와 함께 사용하기

저장소 폴더를 열고 에이전트를 실행한 뒤 요청을 입력하세요. 예: "달은 왜 항상 같은 면만 보여 주는지 40초짜리 Short를 만들어 줘". 에이전트가 [`AGENTS.md`](AGENTS.md)를 스스로 읽고 설정, 명령어, 작업 흐름을 파악합니다.

`node kaynak-dene.js`는 모든 이미지 소스를 실시간으로 테스트합니다. 업데이트는 `npm run guncelle`로 합니다.

**이것은 서비스가 아닙니다.** Vidarc은 직접 실행하는 오픈 소스 도구이며, 여기서 영상을 제작하거나 주문받지 않습니다. 게시하는 콘텐츠와 사용하는 얼굴, 음성, 이미지에 대한 권리는 사용자 본인의 책임입니다.

## 새 기능

- **단어별 자막 강조** (`"altyaziVurgu": true`): 음성에 맞춰 단어 하나씩 자막을 강조 표시합니다.
- **후크 텍스트 + A/B 썸네일** (`"kancaYazi": true`, `"kapakVaryant": 2|3`): 처음 3초에 오프닝 텍스트를 표시하고 여러 썸네일 변형을 자동 생성합니다.
- **자동 하이라이트 클립** (`kesit-bul.cjs --ilgi`): 긴 영상에서 가장 흥미로운 순간을 자동으로 선택합니다 (`--ai`로 AI 점수 추가 가능).
- **얼굴 추적 세로 크롭** (`"yuzTakip": true`): MediaPipe로 얼굴을 감지하고 ffmpeg로 9:16 화면에서 얼굴을 중앙에 유지합니다 (`pip install mediapipe opencv-python` 필요).
- **YouTube 예약 업로드** (`node youtube-yukle.js <is> --tarih 2027-01-01T12:00:00Z`): googleapis 패키지 없이 OAuth2 리프레시 토큰으로 직접 업로드합니다.

라이선스: MIT · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)
