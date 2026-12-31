# Crypto Desk v3 · Vercel 배포

BTC/ETH의 **1분봉·5분봉**과 **기사·이슈 업데이트** 버튼을 추가했습니다.
기사 버튼은 `/api/crypto-news`를 호출합니다. API 키, 환경변수, 데이터베이스 및 추가 npm 의존성이 필요하지 않습니다.

## 새 Vercel 프로젝트에 배포

1. 압축을 풀고 **`vercel.json`, `package.json`, `api/`, `lib/`, `public/`이 모두 있는 폴더**를 Git 저장소 루트로 사용합니다.
2. Vercel에서 저장소를 가져옵니다. Framework Preset은 **Other**, Build Command는 설정하지 않습니다. 출력 폴더는 `vercel.json`에서 `public`으로 지정합니다.
3. 배포 주소의 `/` 또는 `/crypto`를 열고 **1분 / 5분**과 **기사·이슈 업데이트**를 눌러 봅니다.
4. 뉴스 버튼에 오류가 나면 배포 주소의 `/api/crypto-news`에 접속하세요. 성공 시 `items`, `checkedAt`, `failedSources`가 담긴 JSON이 표시됩니다.
   - `404`: `public/`만 올리지 않았는지, `api/crypto-news.mjs`와 `lib/crypto-news.mjs`도 배포했는지 확인하세요.
   - `503`: 현재 설정한 모든 RSS 출처를 읽지 못한 상태입니다. 잠시 후 다시 시도하세요. 성공한 출처가 하나라도 있으면 부분 응답으로 표시합니다.

## 기존 `/markets`에 추가 — 기존 설정을 덮어쓰지 마세요

- 공통: `public/crypto.html`을 기존 프로젝트의 `public/`에 복사하거나 덮어씁니다.
- **Next.js App Router:** `integration/next-app/route.js`를 `app/api/crypto-news/route.js`에,
  `lib/crypto-news.mjs`를 `app/`과 나란한 `lib/`에 복사합니다.
  `src/app` 구성이면 경로는 각각 `src/app/api/crypto-news/route.js`, `src/lib/crypto-news.mjs`입니다.
- **Next.js Pages Router:** `integration/next-pages/crypto-news.js`를 `pages/api/crypto-news.js`에,
  `lib/crypto-news.mjs`를 `pages/`와 나란한 `lib/`에 복사합니다. `src/pages`면 두 파일 모두 `src/` 아래에 같은 방식으로 넣으세요.
- **프레임워크 없는 Vercel:** `api/crypto-news.mjs`, `lib/crypto-news.mjs`를 루트 아래 같은 경로에 복사합니다.
- 이전 버전의 iframe이나 링크를 이미 추가했다면 그대로 둬도 됩니다. 처음이라면 `integration/CryptoDeskEmbed.tsx` 또는 `integration/embed-snippet.html`을 사용하세요. 단순 링크는 `<a href="/crypto.html">BTC·ETH 상세 분석</a>`입니다.
- Next.js의 **정적 내보내기 전용(`output: 'export'`)** 환경에서는 JSON API를 제공하지 못합니다. 그 경우에는 서버 함수를 쓰는 배포 구성이 필요합니다.
- Vercel에서 `cleanUrls`를 사용 중이라면 기존 링크·iframe의 `/crypto.html`을 배포 설정에 맞는 `/crypto`로 바꾸세요. `basePath`를 쓰는 구성은 iframe과 뉴스 API 경로에 해당 접두사를 함께 적용해야 합니다.

## 뉴스 갱신 범위

- CoinDesk, The Block, Cointelegraph의 최근 7일 BTC 관련 RSS 제목과 미 연준의 최근 14일 통화정책 발표 제목을 보여줍니다. 목록에는 원문 링크, 출처, 발행 시각(KST)이 포함됩니다.
- 같은 기사와 제목을 중복 제거합니다. 제목은 원문 언어로 표시하며 자동 번역, 기사 본문 복제, AI 요약은 하지 않습니다.
- 버튼은 뉴스 목록만 갱신합니다. 기존 편집 리서치와 시나리오 조건은 자동으로 덮어쓰지 않습니다. 시나리오 환산 가격대는 기존처럼 공개 현물 시세와 일봉을 사용합니다.
- Vercel CDN에서 정상 응답을 최대 2분 재사용할 수 있습니다. 마지막 확인 시각은 서버가 응답을 만든 때입니다. 모든 출처 연결 실패 시 브라우저는 이미 받은 뉴스 목록을 유지합니다.
- 공개적으로 재배포할 경우 각 출처의 RSS 이용 조건을 확인하세요.

## 테스트

- `npm test`로 RSS 필터·중복 제거·부분/전체 실패·리디렉션 허용 범위를 테스트할 수 있습니다.
- Chromium 360px·1280px에서 모의 응답으로 1분·5분봉 요청, 뉴스 갱신, 오류 시 목록 유지와 레이아웃을 확인했습니다.
- 로컬 HTML은 화면 확인용입니다. 실제 RSS 연결과 Vercel 배포는 이 환경에서 실행하지 않았습니다.

## 공식 문서

- Binance Spot: https://developers.binance.com/en/docs/catalog/core-trading-spot-trading/api/rest-api/market
- Vercel Functions: https://vercel.com/docs/functions/configuring-functions/runtime
- Vercel CDN 캐시 헤더: https://vercel.com/docs/caching/cache-control-headers
- 연준 RSS: https://www.federalreserve.gov/feeds/feeds.htm
- CoinDesk RSS: https://www.coindesk.com/coindesk-news/2021/09/17/coindesk-rss
