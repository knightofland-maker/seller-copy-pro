/**
 * UI 스모크 테스트 — 실제 브라우저에서 주요 흐름을 검증합니다.
 * 실행: node test/ui.test.mjs
 * 필요: playwright (npm install), Chromium
 */
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = {
  '.html': 'text/html;charset=utf-8', '.js': 'text/javascript;charset=utf-8',
  '.css': 'text/css;charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml'
};
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const file = path.join(root, p);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); res.end('not found'); return;
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  res.end(fs.readFileSync(file));
});
const PORT = 4180;
await new Promise((r) => server.listen(PORT, r));
const base = `http://127.0.0.1:${PORT}/`;

const results = [];
let failures = 0;
function check(name, cond, detail = '') {
  const ok = !!cond;
  if (!ok) failures++;
  results.push({ ok, name, detail });
  console.log(`${ok ? '✅' : '❌'} ${name}${detail ? ` — ${detail}` : ''}`);
}

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  permissions: ['clipboard-read', 'clipboard-write']
});
const page = await context.newPage();
const consoleErrors = [];
page.on('pageerror', (e) => consoleErrors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });

const clipboard = () => page.evaluate(() => navigator.clipboard.readText());

/* 스티키 헤더에 가려지지 않도록 요소를 화면 중앙으로 옮긴 뒤 클릭합니다. */
async function clickSafe(locator) {
  await locator.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'nearest' }));
  await page.waitForTimeout(120);
  await locator.click();
}

/* 1. 첫 로드 */
await page.goto(base, { waitUntil: 'networkidle' });
await page.waitForTimeout(300);
check('페이지가 로드되고 한국어 제목이 보인다', (await page.title()).includes('셀러카피'));
check('히어로 헤드라인이 렌더된다', (await page.locator('.hero h1').innerText()).includes('상품명'));
check('JS 콘솔 에러가 없다', consoleErrors.length === 0, consoleErrors.join(' | '));

/* 2. 데모 결과 */
check('첫 방문 데모 결과가 자동 생성된다', (await page.locator('.name-item').count()) === 10);
check('카테고리 칩 8개가 렌더된다', (await page.locator('#category-chips .chip').count()) === 8);
check('예시 버튼 6개가 렌더된다', (await page.locator('#presets .preset').count()) === 6);
check('API 키가 없으면 AI 생성 버튼이 숨겨진다', (await page.locator('#btn-ai').isVisible()) === false);

/* 3. 예시 → 생성 */
await clickSafe(page.locator('[data-preset="dogstair"]'));
await page.waitForTimeout(300);
const firstNaver = await page.locator('[data-market-block="naver"] .name-input').first().inputValue();
check('예시 클릭 시 해당 상품으로 생성된다', firstNaver.includes('강아지 계단'), firstNaver);
check('네이버 5종 · 쿠팡 5종이 모두 나온다',
  (await page.locator('[data-market-block="naver"] .name-item').count()) === 5 &&
  (await page.locator('[data-market-block="coupang"] .name-item').count()) === 5);
check('모든 상품명이 검사 통과 상태다',
  (await page.locator('[data-market-block] .badge-ok, [data-market-block] .badge-warn').evaluateAll(
    (els) => els.every((e) => !e.classList.contains('badge-warn'))
  )) === true);

/* 4. 이름 수정 → 실시간 검사 */
const input = page.locator('[data-market-block="naver"] .name-input').first();
await input.fill('강아지 계단 최고 1위 무료배송');
await page.waitForTimeout(150);
const issueText = await page.locator('[data-market-block="naver"] .name-item').first().innerText();
check('상품명에 금지어를 넣으면 경고가 표시된다',
  issueText.includes('금지 표현 “최고”') && issueText.includes('무료배송'), issueText.split('\n').slice(-3).join(' / '));

/* 5. 검사기 */
await page.locator('#checker-input').fill('차량용 맥세이프 거치대 최고 1위 무료배송!!');
await page.waitForTimeout(200);
const score = Number((await page.locator('#checker-score').innerText()).replace(/[^0-9]/g, ''));
check('검사기 점수가 위험 구간으로 떨어진다', score > 0 && score < 60, `${score}점`);
check('검사기가 금지어 3건 이상을 나열한다', (await page.locator('.checker-issues .issue.block').count()) >= 3);
await page.locator('#checker-input').fill('맥세이프 거치대 N52 자석 20개 360도 회전');
await page.waitForTimeout(200);
const goodScore = Number((await page.locator('#checker-score').innerText()).replace(/[^0-9]/g, ''));
check('정상 상품명은 높은 점수를 받는다', goodScore >= 85, `${goodScore}점`);

/* 6. 썸네일 */
await clickSafe(page.locator('.tab[data-tab="thumbs"]'));
await page.waitForTimeout(250);
check('썸네일 카피 5종이 렌더된다', (await page.locator('.thumb').count()) === 5);
check('썸네일마다 배지·헤드라인·서브가 있다',
  (await page.locator('.thumb-canvas .thumb-badge').count()) === 5 &&
  (await page.locator('.thumb-canvas .thumb-headline').count()) === 5);
await clickSafe(page.locator('.thumb [data-role="copy-thumb"]').first());
await page.waitForTimeout(200);
check('썸네일 카피 복사가 클립보드에 들어간다', (await clipboard()).length > 5, (await clipboard()).slice(0, 30));

/* 7. 상세페이지 */
await clickSafe(page.locator('.tab[data-tab="detail"]'));
await page.waitForTimeout(250);
check('미리보기에 6단 섹션이 모두 있다',
  (await page.locator('#detail-sheet h2').count()) === 5 &&
  (await page.locator('#detail-sheet h1').count()) === 1);
check('스펙 표가 미리보기에 렌더된다', (await page.locator('#detail-sheet table').count()) === 2);
await clickSafe(page.locator('[data-view="markdown"]'));
await page.waitForTimeout(200);
check('마크다운 보기로 전환된다', (await page.locator('#detail-sheet').innerText()).includes('## 2. 핵심 강점 3가지'));
await clickSafe(page.locator('#btn-copy-detail'));
await page.waitForTimeout(200);
check('마크다운 복사가 동작한다', (await clipboard()).startsWith('# '));
await clickSafe(page.locator('[data-view="html"]'));
await page.waitForTimeout(200);
const htmlText = await page.locator('#detail-sheet').innerText();
check('HTML 보기로 전환되고 인라인 스타일이 들어 있다', htmlText.includes('<div style=') && htmlText.includes('<table style='));

/* 8. 내보내기 */
await clickSafe(page.locator('.tab[data-tab="export"]'));
await page.waitForTimeout(200);
check('내보내기 옵션 4개가 보인다', (await page.locator('.export-item').count()) === 4);
await clickSafe(page.locator('[data-role="export"][data-kind="names"]'));
await page.waitForTimeout(200);
check('상품명 전체 복사가 두 채널을 포함한다',
  (await clipboard()).includes('[네이버') && (await clipboard()).includes('[쿠팡'));

/* 9. 상품명 복사 */
await clickSafe(page.locator('.tab[data-tab="names"]'));
await page.waitForTimeout(150);
const val = await page.locator('[data-market-block="coupang"] .name-input').first().inputValue();
await clickSafe(page.locator('[data-market-block="coupang"] [data-role="copy-name"]').first());
await page.waitForTimeout(200);
check('개별 상품명 복사가 정확하다', (await clipboard()) === val);

/* 10. 기록 */
const historyLen = await page.evaluate(() => JSON.parse(localStorage.getItem('scp.history.v1') || '[]').length);
check('생성 기록이 localStorage에 저장된다', historyLen >= 1, `${historyLen}건`);
await clickSafe(page.locator('#btn-history'));
await page.waitForTimeout(300);
check('기록 드로어가 열린다', (await page.locator('#history-panel').getAttribute('aria-hidden')) === 'false');
await clickSafe(page.locator('#history-body .hist-item [data-role="star"]').first());
await page.waitForTimeout(200);
check('즐겨찾기 토글이 저장된다',
  (await page.evaluate(() => JSON.parse(localStorage.getItem('scp.history.v1'))[0].fav)) === true);
await clickSafe(page.locator('[data-filter="fav"]'));
await page.waitForTimeout(150);
check('즐겨찾기 필터에 1건이 보인다', (await page.locator('#history-body .hist-item').count()) === 1);
await clickSafe(page.locator('#btn-close-history'));
await page.waitForTimeout(250);

/* 11. 설정 */
await clickSafe(page.locator('#btn-settings'));
await page.waitForTimeout(200);
check('설정 모달에서 키 입력란은 제공자를 고르기 전엔 숨겨져 있다', (await page.locator('#ai-key-field').isVisible()) === false);
await clickSafe(page.locator('.segmented[data-field="provider"] [data-value="openai"]'));
await page.waitForTimeout(150);
check('제공자를 고르면 키 입력란이 나타난다', (await page.locator('#ai-key-field').isVisible()) === true);
await page.locator('#ai-key').fill('sk-test-1234567890');
await clickSafe(page.locator('#btn-save-settings'));
await page.waitForTimeout(250);
check('API 키가 localStorage에만 저장된다',
  (await page.evaluate(() => JSON.parse(localStorage.getItem('scp.settings.v1')).key)) === 'sk-test-1234567890');
check('AI 생성 버튼이 노출된다', (await page.locator('#btn-ai').isVisible()) === true);
await clickSafe(page.locator('#btn-settings'));
await clickSafe(page.locator('#btn-delete-key'));
await page.waitForTimeout(200);
check('키 삭제가 동작한다', (await page.evaluate(() => localStorage.getItem('scp.settings.v1').includes('sk-test'))) === false);
await page.keyboard.press('Escape');

/* 12. 반응형 */
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(250);
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check('모바일에서 가로 스크롤이 생기지 않는다', overflow <= 0, `초과 ${overflow}px`);
const formVisible = await page.locator('#copy-form').isVisible();
check('모바일에서 입력 폼이 보인다', formVisible);
await page.screenshot({ path: path.join(root, 'docs/screenshots/_ui-test-mobile.png') });

check('실행 중 콘솔 에러가 없다 (최종)', consoleErrors.length === 0, consoleErrors.join(' | '));

await context.close();
await browser.close();
server.close();

const pass = results.filter((r) => r.ok).length;
console.log(`\n${pass}/${results.length} 통과${failures ? ` · 실패 ${failures}` : ''}`);
process.exit(failures ? 1 : 0);
