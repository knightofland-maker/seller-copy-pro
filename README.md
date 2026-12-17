# 셀러카피 프로 (SellerCopy Pro)

스마트스토어·쿠팡 셀러를 위한 **상품 카피 생성 웹앱**입니다.
키워드와 셀링포인트만 넣으면 **SEO 상품명 5종**, **썸네일 후킹 카피 5종**, **6단 상세페이지**가 바로 나옵니다.
서버·빌드·API 키가 필요 없습니다. 정적 파일만으로 동작합니다.

- **라이브:** https://knightofland-maker.github.io/seller-copy-pro/
- **저장소:** https://github.com/knightofland-maker/seller-copy-pro

## 기능

| 기능 | 설명 |
| --- | --- |
| SEO 상품명 5종 | 네이버(대표 키워드 선두·50자) / 쿠팡(브랜드+제품+스펙+단위) 문법으로 각 5종 |
| 금지어 검사기 | 최상급·가격혜택·권리 표시 금지어, 중복 단어, 특수문자, 길이를 실시간 검사 |
| 썸네일 카피 5종 | 헤드라인 · 서브카피 · 배지 3줄 구성, 스펙/수치/타깃/문제해결/브랜드 후킹 |
| 상세페이지 6단 | 후킹 헤드라인 → 문제 공감 → 핵심 강점 3 → 스펙·구성표 → FAQ → 배송·CS |
| 내보내기 | 미리보기 · 마크다운 · HTML(인라인 스타일) · 텍스트 복사/저장 |
| 기록·즐겨찾기 | 최근 20건을 브라우저에 저장, 즐겨찾기로 다시 불러오기 |
| AI 고도화(선택) | OpenAI/Gemini 키를 넣으면 LLM이 문장을 생성. 키는 localStorage에만 저장 |

모든 처리는 브라우저에서만 일어나며 서버로 전송되는 데이터가 없습니다.

## 구조

```
index.html               화면 (한 페이지)
assets/
  engine.js              카피 생성 엔진 · 검사기 · 내보내기 (순수 함수)
  data.js                카테고리 8종 · 톤 3종 · 예시 6종 지식 베이스
  app.js                 UI 로직 (폼 · 결과 · 기록 · 설정)
  styles.css             디자인 (Pretendard, 반응형)
  fonts/                 Pretendard Variable (SIL OFL)
test/
  engine.test.mjs        단위 테스트 23개 (node:test)
  ui.test.mjs            UI 스모크 테스트 37개 (Playwright)
tools/
  screenshots.mjs        데스크톱·모바일 스크린샷 생성
  gumroad-assets.mjs     판매용 커버/썸네일 생성
  verify-live.mjs        배포된 URL을 브라우저로 열어 검증
docs/
  screenshots/           데스크톱(1280×800) · 모바일(390×844) · live-* (배포본 검증)
  gumroad-cover-1280x720.png, gumroad-thumb-600x600.png
GUMROAD_COPY.md          판매 페이지 문구 (상품명·설명·FAQ·가격안)
```

## 로컬 실행

ES 모듈을 쓰기 때문에 `file://`로 열면 동작하지 않습니다. 정적 서버로 열어 주세요.

```bash
npx serve .          # 또는
python3 -m http.server 8000
```

## 테스트

```bash
npm install                      # playwright
npx playwright install chromium  # 최초 1회

node --test test/*.test.mjs      # 단위 테스트 (의존성 없음)
node test/ui.test.mjs            # UI 스모크 테스트 (브라우저 필요)
node tools/verify-live.mjs       # 배포된 라이브 URL 검증
```

테스트가 검증하는 것:

- 금지어(최고·1위·무료배송·정품·할인 등) 탐지, 50/100자 길이 규칙, 중복 단어, 특수문자, 빈 값
- 8개 카테고리 × 3개 톤 × 3개 채널 조합에서 상품명 5종씩 생성되고 모두 검사를 통과하는지
- 썸네일 5종의 필드 완결성, 상세페이지 6단 구성, 마크다운·HTML·텍스트 내보내기
- HTML 내보내기의 스크립트 이스케이프, 동일 입력의 결정적 결과
- 실제 브라우저에서: 예시 생성, 이름 수정 시 실시간 검사, 검사기 점수, 탭 전환, 클립보드 복사,
  기록 저장·즐겨찾기, API 키 저장/삭제, 모바일 가로 스크롤 없음, 콘솔 에러 없음

## 스크린샷 · 판매 이미지 재생성

```bash
node tools/screenshots.mjs      # docs/screenshots/*.png
node tools/gumroad-assets.mjs   # docs/gumroad-cover-1280x720.png, docs/gumroad-thumb-600x600.png
node tools/verify-live.mjs      # 라이브 URL 검증 + docs/screenshots/live-*.png
```

## 배포

정적 사이트입니다. `main` 브랜치 루트를 GitHub Pages로 올리면 그대로 동작합니다(`.nojekyll` 포함).

## 참고

- 스펙·구성표 값은 카테고리 기본 템플릿입니다. 게시 전 실제 상품 정보로 반드시 수정하세요.
- 금지어 사전은 표시광고법·플랫폼 정책에서 자주 문제되는 항목을 정리한 것이며, 법률 자문이 아닙니다.

## 라이선스

- 코드: © 2026 셀러카피 프로. 무단 재판매 금지.
- 폰트: Pretendard — SIL Open Font License 1.1 (`assets/fonts/OFL.txt`).
