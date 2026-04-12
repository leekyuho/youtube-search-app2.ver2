# Node.js 프로젝트 Render 배포 가이드

이 문서는 Node.js와 외부 실행 파일(`yt-dlp`)을 포함하는 프로젝트를 Render.com에 성공적으로 배포한 과정을 정리한 문서입니다.

## 최종 배포 설정 요약

배포에 성공한 최종 설정값은 다음과 같습니다.

- **Service Type**: `Web Service`
- **Runtime**: `Node`
- **Root Directory**: (공란 - 비워둠)
- **Build Command**:
  ```bash
  npm install && mkdir -p ./bin && curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o ./bin/yt-dlp && chmod a+rx ./bin/yt-dlp
  ```
- **Start Command**: `node server.js`
- **Environment Variables**:
  - `YOUTUBE_API_KEY`: (사용자의 YouTube API 키)
  - `NODE_ENV`: `production`
  - `YTDLP_PATH`: `./bin/yt-dlp`

---

## 배포 과정에서 발생한 문제 및 해결 과정

배포 과정에서 여러 문제가 발생했으며, 각 문제의 원인과 해결 방법은 다음과 같습니다.

### 1. `package.json` 파일을 찾을 수 없음 (ENOENT)

- **문제 현상**: `npm install` 실행 시, `/opt/render/project/src/package.json` 경로에 파일이 없다는 오류 발생.
- **원인 분석**: Render가 프로젝트의 루트 디렉터리를 `src`로 잘못 인식함. `Root Directory` 설정을 비워도 문제가 해결되지 않아, GitHub 저장소의 폴더 구조가 예상과 다를 것으로 추측했으나 이 또한 아니었음.
- **최종 원인**: Render의 자동 감지 기능의 오류 또는 초기 설정의 꼬임으로 추정.

### 2. `Read-only file system` 오류

- **문제 현상**: `npm install`은 성공했으나, `curl` 명령어로 `yt-dlp`를 `/usr/local/bin/`에 저장하려 할 때, 파일 시스템이 읽기 전용이라는 오류와 함께 빌드 실패.
- **원인**: Render의 실행 환경(컨테이너)에서는 보안상의 이유로 시스템 레벨의 디렉터리(`usr/local/bin` 등)에 파일을 쓰거나 수정할 수 있는 권한을 제공하지 않음.
- **해결**: `yt-dlp`의 저장 위치를 시스템 폴더가 아닌, **프로젝트 내부의 폴더**로 변경.

## 최종 해결 방법 상세 설명

위 문제들을 해결한 최종적인 빌드 명령어와 환경 변수 설정의 원리는 다음과 같습니다.

1.  **`mkdir -p ./bin`**:
    - 프로젝트 내부에 `bin`이라는 새로운 폴더를 생성합니다. 이 폴더는 우리가 소유한 공간이므로 자유롭게 파일을 쓸 수 있습니다.

2.  **`curl ... -o ./bin/yt-dlp`**:
    - `yt-dlp`를 다운로드하여, 시스템 폴더가 아닌 방금 만든 `./bin/yt-dlp` 경로에 저장합니다.

3.  **`chmod a+rx ./bin/yt-dlp`**:
    - 다운로드한 `yt-dlp` 파일에 모든 사용자가 읽고 실행할 수 있는 권한(`a+rx`)을 부여합니다.

4.  **`YTDLP_PATH` 환경 변수 수정**:
    - 코드(`ytdlpService.js`)가 `yt-dlp`를 찾을 수 있도록, 환경 변수 `YTDLP_PATH`의 값을 시스템 명령어(`yt-dlp`)가 아닌, 실제 파일이 위치한 새로운 경로(`./bin/yt-dlp`)로 정확하게 지정해줍니다.

이 과정을 통해 외부 바이너리 의존성이 있는 Node.js 프로젝트를 Render에 성공적으로 배포할 수 있었습니다.
