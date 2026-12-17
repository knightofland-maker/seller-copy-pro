/**
 * Gumroad 커버(1280×720) · 썸네일(600×600) 생성
 * 실행: node tools/gumroad-assets.mjs
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'docs');
const fontB64 = fs.readFileSync(path.join(root, 'assets/fonts/PretendardVariable.woff2')).toString('base64');

const baseCss = `
@font-face { font-family: 'Pretendard'; src: url(data:font/woff2;base64,${fontB64}) format('woff2'); font-weight: 45 920; }
* { margin:0; padding:0; box-sizing:border-box; }
body { font-family:'Pretendard', sans-serif; -webkit-font-smoothing:antialiased; letter-spacing:-0.02em; word-break:keep-all; }
.canvas { position:relative; overflow:hidden; }
`;

const cover = `
<div class="canvas" id="cover" style="width:1280px;height:720px;background:linear-gradient(135deg,#0b0e1b 0%,#171c3a 46%,#2f3ec9 100%);color:#fff;padding:70px 72px;">
  <div style="position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.045) 1px,transparent 1px);background-size:64px 64px;"></div>
  <div style="position:absolute;width:760px;height:760px;right:-220px;top:-260px;background:radial-gradient(circle,rgba(120,140,255,.5),transparent 62%);"></div>
  <div style="position:absolute;width:520px;height:520px;left:-160px;bottom:-260px;background:radial-gradient(circle,rgba(255,111,60,.32),transparent 65%);"></div>

  <div style="position:relative;display:flex;align-items:center;gap:12px;">
    <div style="width:46px;height:46px;border-radius:14px;background:linear-gradient(145deg,#4d5cff,#7a6bff);display:grid;place-items:center;font-weight:800;font-size:17px;">SC</div>
    <div style="font-size:23px;font-weight:800;letter-spacing:-0.03em;">셀러카피 <span style="font-size:13px;font-weight:800;color:#b9c2ff;background:rgba(185,194,255,.15);padding:3px 9px;border-radius:7px;vertical-align:4px;">PRO</span></div>
  </div>

  <div style="position:relative;margin-top:52px;max-width:660px;">
    <div style="display:inline-flex;align-items:center;gap:9px;font-size:15px;font-weight:700;color:#dfe3ff;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.16);padding:8px 16px;border-radius:999px;">
      <span style="width:7px;height:7px;border-radius:50%;background:#ff8a5c;"></span>스마트스토어 · 쿠팡 셀러를 위한 카피 도구
    </div>
    <h1 style="font-size:60px;line-height:1.2;font-weight:800;letter-spacing:-0.05em;margin-top:24px;">
      상품명부터 상세페이지까지<br><span style="color:#a8b6ff;">카피는 5분이면 끝</span>
    </h1>
    <p style="font-size:19px;line-height:1.62;color:#c3c9e4;margin-top:20px;font-weight:500;">
      키워드만 넣으면 SEO 상품명 5종, 썸네일 후킹 카피 5종,<br>6단 상세페이지가 바로 나옵니다.
    </p>
    <div style="display:flex;gap:9px;margin-top:30px;flex-wrap:wrap;">
      ${['SEO 상품명 5종', '썸네일 카피 5종', '6단 상세페이지', '금지어 자동 검사'].map((t) => `<span style="font-size:14px;font-weight:700;color:#fff;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.2);padding:8px 15px;border-radius:999px;">${t}</span>`).join('')}
    </div>
  </div>

  <div style="position:absolute;right:64px;top:132px;width:404px;">
    <div style="background:#fff;border-radius:22px;padding:20px;box-shadow:0 40px 80px -30px rgba(0,0,0,.7);color:#14161c;">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:14px;">
        <div style="font-size:11px;font-weight:800;color:#3b4ee8;background:#eef0ff;padding:3px 8px;border-radius:6px;">네이버</div>
        <div style="font-size:11px;font-weight:800;color:#3b4ee8;background:#eef0ff;padding:3px 8px;border-radius:6px;">쿠팡</div>
        <div style="margin-left:auto;font-size:11px;font-weight:700;color:#12805c;background:#e6f6ef;padding:3px 8px;border-radius:6px;">검사 통과</div>
      </div>
      ${[
        ['맥세이프 거치대 N52 자석 20개 360도 회전', '36자'],
        ['카핏 맥세이프 거치대 송풍구 3중 고정 클립', '28자'],
        ['강아지 계단 경사 15도 논슬립 3단 접이식', '31자']
      ].map(([t, n]) => `
        <div style="background:#f7f8fd;border-radius:11px;padding:11px 13px;margin-bottom:8px;">
          <div style="font-size:13.5px;font-weight:700;letter-spacing:-0.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${t}</div>
          <div style="font-size:10.5px;font-weight:700;color:#8b93a8;margin-top:4px;">${n} / 50자 · 금지어 0건</div>
        </div>`).join('')}
      <div style="display:flex;gap:6px;margin-top:12px;">
        <div style="flex:1;background:#111527;border-radius:10px;padding:12px;color:#fff;">
          <div style="font-size:9.5px;font-weight:800;color:#9aa4ff;">후킹 카피</div>
          <div style="font-size:11.5px;font-weight:800;margin-top:4px;line-height:1.35;">고온과 진동을<br>견디는 고정력</div>
        </div>
        <div style="flex:1;background:#f2efe7;border-radius:10px;padding:12px;color:#22202a;">
          <div style="font-size:9.5px;font-weight:800;color:#8a8478;">상세페이지</div>
          <div style="font-size:11.5px;font-weight:800;margin-top:4px;line-height:1.35;">6단 구성<br>HTML 복사</div>
        </div>
      </div>
    </div>
    <div style="text-align:right;margin-top:16px;font-size:13px;font-weight:700;color:#aab2d6;">API 키 없이 · 회원가입 없이 바로 사용</div>
  </div>

  <div style="position:absolute;left:72px;bottom:56px;font-size:14px;font-weight:700;color:#8f98bd;letter-spacing:0.01em;">knightland1.gumroad.com &nbsp;·&nbsp; 셀러카피 프로 v1.0
  </div>
</div>`;

const thumb = `
<div class="canvas" id="thumb" style="width:600px;height:600px;background:linear-gradient(160deg,#0b0e1b 0%,#1a2044 52%,#2f3ec9 100%);color:#fff;padding:48px 44px;">
  <div style="position:absolute;width:520px;height:520px;right:-180px;top:-200px;background:radial-gradient(circle,rgba(120,140,255,.55),transparent 62%);"></div>
  <div style="position:relative;display:flex;align-items:center;gap:10px;">
    <div style="width:40px;height:40px;border-radius:12px;background:linear-gradient(145deg,#4d5cff,#7a6bff);display:grid;place-items:center;font-weight:800;font-size:15px;">SC</div>
    <div style="font-size:19px;font-weight:800;letter-spacing:-0.03em;">셀러카피 <span style="font-size:11px;font-weight:800;color:#b9c2ff;background:rgba(185,194,255,.15);padding:2px 7px;border-radius:6px;vertical-align:3px;">PRO</span></div>
  </div>
  <div style="position:relative;margin-top:96px;">
    <div style="font-size:15px;font-weight:800;color:#9fabff;letter-spacing:0.02em;">국내 셀러 필수 카피 도구</div>
    <div style="font-size:52px;line-height:1.16;font-weight:800;letter-spacing:-0.05em;margin-top:14px;">
      상품명 · 썸네일<br>상세페이지까지
    </div>
    <div style="font-size:19px;font-weight:700;color:#c8cdea;margin-top:18px;line-height:1.5;">
      키워드만 넣으면 <span style="color:#fff;">3초</span>에 완성
    </div>
  </div>
  <div style="position:absolute;left:44px;right:44px;bottom:104px;font-size:14px;font-weight:700;color:#98a2cc;border-top:1px solid rgba(255,255,255,.14);padding-top:16px;">API 키 없이 · 회원가입 없이</div>
  <div style="position:absolute;left:44px;bottom:44px;display:flex;gap:7px;">
    ${['네이버', '쿠팡', '금지어 검사'].map((t) => `<span style="font-size:12.5px;font-weight:800;color:#fff;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.22);padding:7px 13px;border-radius:999px;">${t}</span>`).join('')}
  </div>
</div>`;

const browser = await chromium.launch({ args: ['--no-sandbox'] });

async function render(html, id, w, h, file, scale = 1) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale });
  await page.setContent(`<!DOCTYPE html><html><head><meta charset="utf-8"><style>${baseCss}</style></head><body style="margin:0">${html}</body></html>`);
  await page.waitForTimeout(500);
  await page.locator(`#${id}`).screenshot({ path: path.join(outDir, file) });
  const size = fs.statSync(path.join(outDir, file)).size;
  await page.close();
  return { file, bytes: size };
}

const out = [];
out.push(await render(cover, 'cover', 1280, 720, 'gumroad-cover-1280x720.png'));
out.push(await render(cover, 'cover', 1280, 720, 'gumroad-cover-1280x720@2x.png', 2));
out.push(await render(thumb, 'thumb', 600, 600, 'gumroad-thumb-600x600.png'));
out.push(await render(thumb, 'thumb', 600, 600, 'gumroad-thumb-600x600@2x.png', 2));
await browser.close();
console.log(JSON.stringify(out, null, 2));
