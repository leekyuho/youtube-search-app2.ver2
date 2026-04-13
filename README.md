# 📊 YouTube Search Analyzer (유튜브 검색 & 성과 분석기)

YouTube Search Analyzer는 YouTube의 동영상 검색 결과와 주요 성과 지표(조회수, 평점 등)를 한눈에 분석할 수 있도록 도와주는 웹 애플리케이션입니다. YouTube Data API와 `yt-dlp`를 결합하여 세부적이고 풍부한 데이터를 제공합니다.

## ✨ 주요 기능 (Features)

- **스마트 검색**: 입력한 검색어 기반의 빠르고 정확한 YouTube 동영상 검색
- **세분화된 필터링 옵션**:
  - **영상 길이**: 60초 이하(Shorts) 또는 롱폼 영상 필터 지원
  - **업로드 기간**: 최근 1일, 1주, 1개월, 1년 기간별 검색
  - **정렬 기준**: 관련도 추출, 업로드 날짜, 조회수, 평점 기준 정렬
- **상세 분석**: 동영상 제목 및 채널 정보뿐만 아니라, 채널 구독자 수 및 세부 성과 데이터를 백엔드 서비스를 통해 동기화
- **최적화된 사용성**: 비동기 데이터 렌더링, 페이지네이션(더보기), 로딩 애니메이션 등 직관적인 UI/UX 제공

## 🛠 기술 스택 (Tech Stack)

**Backend**
- Node.js & Express
- 데이터 추출 도구: 외부 의존성 패키지를 활용한 채널 분석 (`yt-dlp`)
- API 보안 및 최적화: `helmet`, `cors`, `express-rate-limit`, `node-cache` 

**Frontend**
- HTML5, CSS3, Vanilla JavaScript
- 비동기 API 통신(Fetch API)을 활용한 동적 UI 구성

## 🚀 로컬 실행 방법 (Getting Started)

### 요구 사항
- Node.js (버전 14.x 이상)
- [YouTube Data API Key](https://console.cloud.google.com/)

### 설치 및 실행

1. **저장소 클론 및 종속성 설치**
   ```bash
   git clone <repository-url>
   cd youtube-search-app2.ver2
   npm install
   ```

2. **환경 변수 구성 (`.env`)**
   경로 최상단에 `.env` 파일을 생성하고 아래의 변수값을 채웁니다.
   ```ini
   PORT=3000
   NODE_ENV=development
   
   # API 키 세팅
   YOUTUBE_API_KEY=당신의_유튜브_API_키
   
   # yt-dlp 로컬 바이너리 경로 설정
   # 윈도우 환경 예시: ./yt-dlp.exe
   YTDLP_PATH=./yt-dlp.exe
   ```

3. **서버 구동하기**
   ```bash
   # 기능 개발 서버 실행 (Nodemon 기반)
   npm run dev

   # 로컬 운영 서버 실행
   npm start
   ```

4. **접속**
   - 브라우저를 열고 `http://localhost:3000` 로 이동하여 분석기를 체험합니다.

## ☁️ 배포 안내 (Render Deployment)
이 프로젝트는 Render.com 클라우드 서비스에 배포할 수 있도록 구성되었습니다. 플랫폼 환경 내에서 외부 실행 파일(`yt-dlp`)과 Node.js 구성 요소를 안정적으로 연동하려면 커스텀 빌드 명령 스크립트 작성 등 특수한 과정이 포함됩니다.
해당 배포 절차 트러블슈팅과 세부 실행 방법은 [Render.com 배포 가이드 문서](./Render.com.md)를 참조해주세요.
