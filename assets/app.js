/* 셀러카피 프로 — UI 로직 */
import { generateAll, checkSeoName, toMarkdown, toText, toHtml, allNamesText } from './engine.js';
import { CATEGORIES, PRESETS, POINT_CHIPS, TONES, MARKETS } from './data.js';

const LS = {
  history: 'scp.history.v1',
  settings: 'scp.settings.v1'
};

const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥'];
const TONE_HINTS = {
  trust: '스펙과 수치 중심으로, 실사용 근거를 앞세웁니다.',
  emotion: '장면과 감정으로 시작해 공감을 만듭니다.',
  value: '가격 대비 구성과 실용성을 강조합니다.'
};
const MARKET_HINTS = {
  naver: '네이버 스마트스토어 문법에 맞춰 50자·키워드 순서로 생성합니다.',
  coupang: '쿠팡 권장 구조(브랜드+제품+스펙+단위)로 생성합니다.',
  both: '네이버(50자·키워드 순서)와 쿠팡(브랜드+제품+스펙) 문법에 맞춰 각각 생성합니다.'
};
const MODEL_HINT = { openai: 'gpt-4o-mini', gemini: 'gemini-2.0-flash' };

const state = {
  form: { market: 'both', category: 'living', tone: 'trust', brand: '', keywords: '', points: '', audience: '' },
  result: null,
  currentId: null,
  history: [],
  settings: { provider: 'none', key: '', model: '' },
  detailView: 'preview',
  filter: 'all'
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ── 저장소 ─────────────────────────────────────── */
function loadLS() {
  try {
    const h = JSON.parse(localStorage.getItem(LS.history) || '[]');
    if (Array.isArray(h)) state.history = h;
  } catch { /* ignore */ }
  try {
    const s = JSON.parse(localStorage.getItem(LS.settings) || 'null');
    if (s && typeof s === 'object') state.settings = { provider: 'none', key: '', model: '', ...s };
  } catch { /* ignore */ }
}
function saveHistory() {
  try { localStorage.setItem(LS.history, JSON.stringify(state.history.slice(0, 20))); } catch { /* quota */ }
  renderHistory();
}
function saveSettings() {
  try { localStorage.setItem(LS.settings, JSON.stringify(state.settings)); } catch { /* ignore */ }
}

/* ── 토스트 ─────────────────────────────────────── */
function toast(msg, kind = '') {
  const host = $('#toast-host');
  const el = document.createElement('div');
  el.className = `toast ${kind}`.trim();
  el.textContent = msg;
  host.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .2s'; }, 2200);
  setTimeout(() => el.remove(), 2500);
}

async function copyText(text, okMsg = '클립보드에 복사했습니다') {
  if (!text) { toast('복사할 내용이 없습니다', 'err'); return; }
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    toast(okMsg, 'ok');
  } catch {
    toast('복사에 실패했습니다. 내용을 직접 선택해 주세요.', 'err');
  }
}

function download(filename, content, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast(`${filename} 저장했습니다`, 'ok');
}

/* ── 초기 렌더 ─────────────────────────────────── */
function renderChips() {
  $('#category-chips').innerHTML = CATEGORIES.map((c) => `
    <button type="button" class="chip${c.id === state.form.category ? ' is-active' : ''}" data-category="${c.id}">
      <span class="emoji">${c.emoji}</span>${esc(c.label)}
    </button>`).join('');

  $('#point-chips').innerHTML = POINT_CHIPS.map((p) => `
    <button type="button" class="chip mini" data-point="${esc(p)}">+ ${esc(p)}</button>`).join('');

  $('#presets').innerHTML = PRESETS.map((p) => `
    <button type="button" class="preset" data-preset="${p.id}">${p.emoji} ${esc(p.title)}</button>`).join('');
}

function setSegmented(field, value) {
  $$(`.segmented[data-field="${field}"] .seg`).forEach((b) => {
    b.classList.toggle('is-active', b.dataset.value === value);
  });
}

function applyFormToDOM() {
  setSegmented('market', state.form.market);
  setSegmented('tone', state.form.tone);
  $$('#category-chips .chip').forEach((b) => b.classList.toggle('is-active', b.dataset.category === state.form.category));
  $('#brand').value = state.form.brand || '';
  $('#keywords').value = state.form.keywords || '';
  $('#points').value = state.form.points || '';
  $('#audience').value = state.form.audience || '';
  $('#market-hint').textContent = MARKET_HINTS[state.form.market];
  $('#tone-hint').textContent = TONE_HINTS[state.form.tone];
}

function readForm() {
  state.form.brand = $('#brand').value.trim();
  state.form.keywords = $('#keywords').value.trim();
  state.form.points = $('#points').value.trim();
  state.form.audience = $('#audience').value.trim();
  return { ...state.form };
}

/* ── 생성 ───────────────────────────────────────── */
function generate() {
  const input = readForm();
  const result = generateAll(input);
  state.result = result;
  state.currentId = null;
  renderResult(result);
  saveCurrentToHistory(input, result);
  $('#btn-copy-all').hidden = false;
  $('#btn-fav').hidden = false;
  updateFavButton();
  if (result.warnings.length) toast(result.warnings[0]);
  return result;
}

function saveCurrentToHistory(input, result) {
  const id = `h${Date.now()}`;
  state.currentId = id;
  state.history.unshift({
    id,
    ts: Date.now(),
    title: result.resolved.head || '상품 카피',
    inputs: input,
    result,
    fav: false
  });
  state.history = state.history.slice(0, 20);
  saveHistory();
}

function updateFavButton() {
  const btn = $('#btn-fav');
  if (!btn) return;
  const entry = state.history.find((h) => h.id === state.currentId);
  btn.textContent = entry && entry.fav ? '★ 즐겨찾기됨' : '☆ 즐겨찾기';
  btn.classList.toggle('soft', !!(entry && entry.fav));
}

/* ── 결과 렌더 ─────────────────────────────────── */
function renderResult(result) {
  renderNames(result);
  renderThumbs(result);
  renderDetail(result);
  renderExport(result);
}

function nameItemHtml(name, idx) {
  const c = name.check;
  const okBadge = c.ok
    ? `<span class="badge-ok" data-role="badge">검사 통과</span>`
    : `<span class="badge-warn" data-role="badge">확인 ${c.issues.length}건</span>`;
  const issues = c.issues.slice(0, 3).map((i) => `
    <div class="issue ${i.severity === 'block' ? 'block' : 'warn'}">
      <span><b>${esc(i.message)}</b>${i.detail ? ` — ${esc(i.detail)}` : ''}</span>
    </div>`).join('');
  return `
  <div class="name-item" data-name-id="${name.id}" data-market="${name.market}">
    <div class="name-top">
      <span class="name-label">${CIRCLED[idx] || idx + 1} ${esc(name.label)}</span>
      <span class="name-desc">${esc(name.desc)}</span>
    </div>
    <div class="name-row">
      <input class="name-input" type="text" value="${esc(name.text)}" aria-label="${esc(name.label)} 상품명" data-role="name-input" />
      <button class="btn ghost sm" type="button" data-role="copy-name">복사</button>
    </div>
    <div class="name-meta">
      <span class="len${c.length > c.limit ? ' over' : ''}" data-role="len">${c.length}자 / ${c.limit}자</span>
      ${okBadge}
      <button class="btn ghost sm" type="button" data-role="recheck" style="margin-left:auto">다시 검사</button>
    </div>
    <div class="name-issues" data-role="issues">${issues}</div>
  </div>`;
}

function renderNames(result) {
  const body = $('#names-body');
  const groups = [];
  const marketLabel = (m) => (m === 'naver' ? '네이버 스마트스토어' : '쿠팡');
  const guide = (m) => (m === 'naver' ? '50자 이내 · 대표 키워드 선두' : '브랜드 + 제품 + 스펙 + 단위');

  if (result.names.naver.length) {
    groups.push(`
      <div class="market-block" data-market-block="naver">
        <div class="market-head">
          <h3>${marketLabel('naver')}</h3><span class="tag">SEO</span>
          <span class="guide">${guide('naver')}</span>
        </div>
        ${result.names.naver.map((n, i) => nameItemHtml(n, i)).join('')}
      </div>`);
  }
  if (result.names.coupang.length) {
    groups.push(`
      <div class="market-block" data-market-block="coupang">
        <div class="market-head">
          <h3>${marketLabel('coupang')}</h3><span class="tag">SEO</span>
          <span class="guide">${guide('coupang')}</span>
        </div>
        ${result.names.coupang.map((n, i) => nameItemHtml(n, i)).join('')}
      </div>`);
  }
  body.innerHTML = groups.join('') || `<div class="empty"><div class="big-emoji">🤔</div><h3>상품명을 만들지 못했습니다</h3><p>키워드를 조금 더 구체적으로 입력해 주세요.</p></div>`;
}

function renderThumbs(result) {
  const body = $('#thumbs-body');
  if (!result.thumbs.length) {
    body.innerHTML = `<div class="empty"><div class="big-emoji">🖼️</div><h3>썸네일 카피가 없습니다</h3><p>키워드를 입력하고 다시 생성해 주세요.</p></div>`;
    return;
  }
  const emoji = CATEGORIES.find((c) => c.label === result.doc.meta.category)?.emoji || '🛍️';
  body.innerHTML = `
    <div class="thumbs">
      ${result.thumbs.map((t, i) => `
        <figure class="thumb" data-thumb-id="${t.id}" data-tone="${i % 5}">
          <div class="thumb-canvas">
            <span class="thumb-badge">${esc(t.badge)}</span>
            <span class="thumb-emoji" aria-hidden="true">${emoji}</span>
            <div>
              <p class="thumb-headline">${esc(t.headline)}</p>
              <p class="thumb-sub">${esc(t.sub)}</p>
            </div>
          </div>
          <figcaption class="thumb-foot">
            <span class="thumb-kind">${CIRCLED[i] || i + 1} ${esc(t.label)}</span>
            <button class="btn ghost sm" type="button" data-role="copy-thumb" data-index="${i}">복사</button>
          </figcaption>
        </figure>`).join('')}
    </div>
    <p class="hint" style="margin-top:14px">썸네일 문구는 20자 내외로 다듬었습니다. 이미지 편집기에서 줄바꿈만 조정하면 바로 쓸 수 있어요.</p>`;
}

function detailContent(result) {
  if (state.detailView === 'markdown') return toMarkdown(result.doc);
  if (state.detailView === 'html') return toHtml(result.doc);
  return null;
}

function renderDetail(result) {
  const body = $('#detail-body');
  if (!result) {
    body.innerHTML = `<div class="empty"><div class="big-emoji">📄</div><h3>6단 상세페이지가 여기에 나옵니다</h3><p>후킹 헤드라인 · 문제 공감 · 핵심 강점 3 · 스펙표 · FAQ · 배송·CS</p></div>`;
    $('#btn-copy-detail').disabled = true;
    $('#btn-download-detail').disabled = true;
    return;
  }
  $('#btn-copy-detail').disabled = false;
  $('#btn-download-detail').disabled = false;
  if (state.detailView === 'preview') {
    body.innerHTML = `<div class="sheet" id="detail-sheet">${toHtml(result.doc)}</div>`;
  } else if (state.detailView === 'markdown') {
    body.innerHTML = `<pre class="code-view" id="detail-sheet">${esc(toMarkdown(result.doc))}</pre>`;
  } else {
    body.innerHTML = `<pre class="code-view" id="detail-sheet">${esc(toHtml(result.doc))}</pre>`;
  }
}

function renderExport(result) {
  const body = $('#export-body');
  if (!result) {
    body.innerHTML = `<div class="empty"><div class="big-emoji">📦</div><h3>내보낼 결과가 없습니다</h3><p>카피를 먼저 생성해 주세요.</p></div>`;
    return;
  }
  const items = [
    { k: 'names', h: '상품명 전체 복사', p: '네이버·쿠팡 상품명과 썸네일 카피를 한 번에', b: '복사' },
    { k: 'md', h: '상세페이지 마크다운', p: '노션·블로그·위키에 붙여 넣기 좋은 형식', b: '.md 저장' },
    { k: 'html', h: '상세페이지 HTML', p: '스마트스토어·쿠팡 에디터에 붙여 넣는 코드', b: '복사' },
    { k: 'txt', h: '전체 텍스트', p: '상품명 + 썸네일 + 상세페이지 통합본', b: '.txt 저장' }
  ];
  body.innerHTML = `
    <div class="export-grid">
      ${items.map((it) => `
        <div class="export-item">
          <h4>${it.h}</h4>
          <p>${it.p}</p>
          <button class="btn soft sm" type="button" data-role="export" data-kind="${it.k}">${it.b}</button>
        </div>`).join('')}
    </div>`;
}

/* ── 이벤트: 폼 ─────────────────────────────────── */
function bindForm() {
  $$('.segmented[data-field="market"] .seg').forEach((b) => b.addEventListener('click', () => {
    state.form.market = b.dataset.value;
    setSegmented('market', state.form.market);
    $('#market-hint').textContent = MARKET_HINTS[state.form.market];
  }));
  $$('.segmented[data-field="tone"] .seg').forEach((b) => b.addEventListener('click', () => {
    state.form.tone = b.dataset.value;
    setSegmented('tone', state.form.tone);
    $('#tone-hint').textContent = TONE_HINTS[state.form.tone];
  }));
  $('#category-chips').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-category]');
    if (!btn) return;
    state.form.category = btn.dataset.category;
    $$('#category-chips .chip').forEach((c) => c.classList.toggle('is-active', c.dataset.category === state.form.category));
  });
  $('#point-chips').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-point]');
    if (!btn) return;
    const add = btn.dataset.point;
    const ta = $('#points');
    const cur = ta.value.trim();
    if (cur.includes(add)) return;
    ta.value = cur ? `${cur}, ${add}` : add;
    ta.focus();
  });
  $('#presets').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-preset]');
    if (!btn) return;
    applyPreset(btn.dataset.preset);
  });
  $('#copy-form').addEventListener('submit', (e) => {
    e.preventDefault();
    generate();
  });
  $('#copy-form').addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); generate(); }
  });
}

function applyPreset(id) {
  const p = PRESETS.find((x) => x.id === id);
  if (!p) return;
  state.form = { market: p.market, category: p.category, tone: p.tone, brand: p.brand, keywords: p.keywords, points: p.points, audience: p.audience };
  applyFormToDOM();
  const result = generate();
  switchTab('names');
  toast(`“${p.title}” 예시로 생성했습니다`, 'ok');
  return result;
}

/* ── 이벤트: 결과 탭 ─────────────────────────────── */
function switchTab(tab) {
  $$('.tab').forEach((t) => {
    const on = t.dataset.tab === tab;
    t.classList.toggle('is-active', on);
    t.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  $$('.pane').forEach((p) => p.classList.toggle('is-active', p.dataset.pane === tab));
}

function bindResult() {
  $('.tabs').addEventListener('click', (e) => {
    const tab = e.target.closest('.tab');
    if (tab) switchTab(tab.dataset.tab);
  });

  // 상품명 실시간 검사 + 복사
  $('#names-body').addEventListener('input', (e) => {
    const input = e.target.closest('[data-role="name-input"]');
    if (!input) return;
    const item = input.closest('.name-item');
    recheckItem(item, input.value, item.dataset.market);
  });
  $('#names-body').addEventListener('click', (e) => {
    const copyBtn = e.target.closest('[data-role="copy-name"]');
    if (copyBtn) {
      const item = copyBtn.closest('.name-item');
      copyText(item.querySelector('[data-role="name-input"]').value, '상품명을 복사했습니다');
      return;
    }
    const recheck = e.target.closest('[data-role="recheck"]');
    if (recheck) {
      const item = recheck.closest('.name-item');
      const val = item.querySelector('[data-role="name-input"]').value;
      recheckItem(item, val, item.dataset.market);
      toast('검사 결과를 갱신했습니다');
    }
  });

  // 썸네일 복사
  $('#thumbs-body').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-role="copy-thumb"]');
    if (!btn || !state.result) return;
    const t = state.result.thumbs[Number(btn.dataset.index)];
    copyText(`${t.headline}\n${t.sub}\n#${t.badge}`, '썸네일 카피를 복사했습니다');
  });

  // 상세 보기 전환 · 복사 · 저장
  $('.detail-toolbar').addEventListener('click', (e) => {
    const viewBtn = e.target.closest('[data-view]');
    if (viewBtn) {
      state.detailView = viewBtn.dataset.view;
      $$('.view-switch button').forEach((b) => b.classList.toggle('is-active', b.dataset.view === state.detailView));
      if (state.result) renderDetail(state.result);
    }
  });
  $('#btn-copy-detail').addEventListener('click', () => {
    if (!state.result) return;
    const text = state.detailView === 'markdown' ? toMarkdown(state.result.doc)
      : state.detailView === 'html' ? toHtml(state.result.doc)
        : toText(state.result.doc);
    const label = state.detailView === 'markdown' ? '마크다운' : state.detailView === 'html' ? 'HTML 코드' : '텍스트';
    copyText(text, `상세페이지 ${label}를 복사했습니다`);
  });
  $('#btn-download-detail').addEventListener('click', () => {
    if (!state.result) return;
    if (state.detailView === 'html') download('셀러카피-상세페이지.html', toHtml(state.result.doc), 'text/html;charset=utf-8');
    else if (state.detailView === 'markdown') download('셀러카피-상세페이지.md', toMarkdown(state.result.doc), 'text/markdown;charset=utf-8');
    else download('셀러카피-상세페이지.txt', toText(state.result.doc), 'text/plain;charset=utf-8');
  });

  // 내보내기
  $('#export-body').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-role="export"]');
    if (!btn || !state.result) return;
    const r = state.result;
    if (btn.dataset.kind === 'names') copyText(allNamesText(r), '상품명·썸네일 카피를 복사했습니다');
    if (btn.dataset.kind === 'md') download('셀러카피-상세페이지.md', toMarkdown(r.doc), 'text/markdown;charset=utf-8');
    if (btn.dataset.kind === 'html') copyText(toHtml(r.doc), 'HTML 코드를 복사했습니다');
    if (btn.dataset.kind === 'txt') {
      download('셀러카피-전체.txt', `${allNamesText(r)}\n\n${'─'.repeat(40)}\n\n${toText(r.doc)}`, 'text/plain;charset=utf-8');
    }
  });

  // 전체 복사 · 즐겨찾기
  $('#btn-copy-all').addEventListener('click', () => {
    if (!state.result) return;
    copyText(`${allNamesText(state.result)}\n\n${'─'.repeat(40)}\n\n${toMarkdown(state.result.doc)}`, '전체 결과를 복사했습니다');
  });
  $('#btn-fav').addEventListener('click', () => {
    const entry = state.history.find((h) => h.id === state.currentId);
    if (!entry) { toast('기록에서 다시 불러온 뒤 표시할 수 있습니다'); return; }
    entry.fav = !entry.fav;
    saveHistory();
    updateFavButton();
    toast(entry.fav ? '즐겨찾기에 추가했습니다' : '즐겨찾기를 해제했습니다', 'ok');
  });
}

function recheckItem(item, value, market) {
  const c = checkSeoName(value, market);
  const len = item.querySelector('[data-role="len"]');
  len.textContent = `${c.length}자 / ${c.limit}자`;
  len.classList.toggle('over', c.length > c.limit);
  const badge = item.querySelector('[data-role="badge"]');
  badge.className = c.ok ? 'badge-ok' : 'badge-warn';
  badge.textContent = c.ok ? (c.issues.length ? `주의 ${c.issues.length}건` : '검사 통과') : `확인 ${c.issues.length}건`;
  const box = item.querySelector('[data-role="issues"]');
  box.innerHTML = c.issues.slice(0, 3).map((i) => `
    <div class="issue ${i.severity === 'block' ? 'block' : 'warn'}">
      <span><b>${esc(i.message)}</b>${i.detail ? ` — ${esc(i.detail)}` : ''}</span>
    </div>`).join('');
}

/* ── 이벤트: 검사기 ─────────────────────────────── */
function bindChecker() {
  const input = $('#checker-input');
  const run = () => {
    const val = input.value.trim();
    const market = state.form.market === 'coupang' ? 'coupang' : 'naver';
    const c = checkSeoName(val, market);
    const gauge = $('#checker-gauge');
    const score = $('#checker-score');
    const box = $('#checker-issues');
    if (!val) {
      gauge.style.width = '0';
      score.textContent = '—';
      score.style.color = 'var(--muted)';
      box.innerHTML = '';
      return;
    }
    gauge.style.width = `${c.score}%`;
    gauge.style.background = c.score >= 85 ? 'var(--ok)' : c.score >= 55 ? '#e8a33d' : 'var(--bad)';
    score.textContent = `${c.score}점`;
    score.style.color = c.score >= 85 ? 'var(--ok)' : c.score >= 55 ? 'var(--warn)' : 'var(--bad)';
    const rows = [];
    rows.push(`<div class="issue ${c.ok ? 'pass' : 'block'}"><span><b>${c.ok ? '등록 가능' : '수정 필요'}</b> — ${c.length}자 / ${c.limit}자 기준</span></div>`);
    c.issues.forEach((i) => {
      rows.push(`<div class="issue ${i.severity === 'block' ? 'block' : 'warn'}"><span><b>${esc(i.message)}</b>${i.detail ? ` — ${esc(i.detail)}` : ''}</span></div>`);
    });
    if (c.ok && !c.issues.length) rows.push(`<div class="issue pass"><span>금지어·중복단어·특수문자 모두 통과했습니다 🎉</span></div>`);
    box.innerHTML = rows.join('');
  };
  input.addEventListener('input', run);
  run();
}

/* ── 기록 드로어 ────────────────────────────────── */
function openHistory() {
  $('#history-panel').classList.add('is-open');
  $('#history-panel').setAttribute('aria-hidden', 'false');
  $('#backdrop').classList.add('is-open');
  renderHistory();
}
function closeHistory() {
  $('#history-panel').classList.remove('is-open');
  $('#history-panel').setAttribute('aria-hidden', 'true');
  $('#backdrop').classList.remove('is-open');
}

function fmtDate(ts) {
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function renderHistory() {
  const body = $('#history-body');
  const count = $('#history-count');
  if (count) count.textContent = String(state.history.length);
  if (!body) return;
  const list = state.filter === 'fav' ? state.history.filter((h) => h.fav) : state.history;
  if (!list.length) {
    body.innerHTML = `<div class="empty"><div class="big-emoji">🗂️</div><h3>${state.filter === 'fav' ? '즐겨찾기가 없습니다' : '기록이 없습니다'}</h3><p>카피를 생성하면 자동으로 저장됩니다.</p></div>`;
    return;
  }
  body.innerHTML = list.map((h) => `
    <div class="hist-item" data-id="${h.id}">
      <div class="hist-top">
        <span class="hist-title">${esc(h.title)}</span>
        <button class="star${h.fav ? ' on' : ''}" type="button" data-role="star" aria-label="즐겨찾기">${h.fav ? '★' : '☆'}</button>
      </div>
      <div class="hist-meta">${fmtDate(h.ts)} · ${esc(h.result?.inputs?.category || '')} · ${esc(TONES.find((t) => t.id === h.result?.inputs?.tone)?.label || '')}</div>
      <div class="hist-actions">
        <button class="btn ghost sm" type="button" data-role="restore">불러오기</button>
        <button class="btn ghost sm" type="button" data-role="delete">삭제</button>
      </div>
    </div>`).join('');
}

function bindHistory() {
  $('#btn-history').addEventListener('click', openHistory);
  $('#btn-close-history').addEventListener('click', closeHistory);
  $('#backdrop').addEventListener('click', closeHistory);
  $$('.drawer-filter [data-filter]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.filter === 'clear') {
      if (!state.history.length) return;
      state.history = [];
      saveHistory();
      toast('기록을 모두 지웠습니다', 'ok');
      return;
    }
    state.filter = b.dataset.filter;
    $$('.drawer-filter [data-filter]').forEach((x) => x.classList.toggle('is-active', x.dataset.filter === state.filter));
    renderHistory();
  }));
  $('#history-body').addEventListener('click', (e) => {
    const item = e.target.closest('.hist-item');
    if (!item) return;
    const entry = state.history.find((h) => h.id === item.dataset.id);
    if (!entry) return;
    const role = e.target.closest('[data-role]')?.dataset.role;
    if (role === 'star') {
      entry.fav = !entry.fav;
      saveHistory();
      return;
    }
    if (role === 'delete') {
      state.history = state.history.filter((h) => h.id !== entry.id);
      saveHistory();
      toast('기록을 삭제했습니다');
      return;
    }
    if (role === 'restore') {
      state.form = { market: 'both', category: 'living', tone: 'trust', brand: '', keywords: '', points: '', audience: '', ...entry.inputs };
      applyFormToDOM();
      state.result = entry.result;
      state.currentId = entry.id;
      renderResult(entry.result);
      $('#btn-copy-all').hidden = false;
      $('#btn-fav').hidden = false;
      updateFavButton();
      closeHistory();
      switchTab('names');
      document.getElementById('tool').scrollIntoView({ behavior: 'smooth', block: 'start' });
      toast('기록을 불러왔습니다', 'ok');
    }
  });
}

/* ── 설정 · AI ─────────────────────────────────── */
function openSettings() {
  const s = state.settings;
  $('#settings-modal').hidden = false;
  setSegmented('provider', s.provider || 'none');
  $('#ai-key').value = s.key || '';
  $('#ai-model').value = s.model || '';
  syncAiFields();
}
function closeSettings() { $('#settings-modal').hidden = true; }

function syncAiFields() {
  const provider = $('.segmented[data-field="provider"] .seg.is-active')?.dataset.value || 'none';
  const on = provider !== 'none';
  $('#ai-key-field').hidden = !on;
  $('#ai-model-field').hidden = !on;
  $('#ai-model').placeholder = MODEL_HINT[provider] || '';
  $('#ai-key').placeholder = provider === 'gemini' ? 'AIza...' : 'sk-...';
}

function bindSettings() {
  $('#btn-settings').addEventListener('click', openSettings);
  $('#settings-modal').addEventListener('click', (e) => {
    if (e.target.id === 'settings-modal') closeSettings();
  });
  $$('.segmented[data-field="provider"] .seg').forEach((b) => b.addEventListener('click', () => {
    setSegmented('provider', b.dataset.value);
    syncAiFields();
  }));
  $('#btn-save-settings').addEventListener('click', () => {
    const provider = $('.segmented[data-field="provider"] .seg.is-active')?.dataset.value || 'none';
    const key = $('#ai-key').value.trim();
    const model = $('#ai-model').value.trim();
    if (provider !== 'none' && !key) { toast('API 키를 입력해 주세요', 'err'); return; }
    state.settings = { provider, key, model };
    saveSettings();
    syncAiUi();
    closeSettings();
    toast(provider === 'none' ? '기본 엔진으로 설정했습니다' : `${provider === 'openai' ? 'OpenAI' : 'Gemini'} 키를 저장했습니다`, 'ok');
  });
  $('#btn-delete-key').addEventListener('click', () => {
    state.settings = { provider: 'none', key: '', model: '' };
    saveSettings();
    setSegmented('provider', 'none');
    $('#ai-key').value = '';
    $('#ai-model').value = '';
    syncAiFields();
    syncAiUi();
    toast('저장된 키를 삭제했습니다', 'ok');
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeSettings(); closeHistory(); }
  });
}

function syncAiUi() {
  const s = state.settings;
  const on = s.provider !== 'none' && !!s.key;
  $('#btn-ai').hidden = !on;
  $('#ai-status').textContent = on
    ? `${s.provider === 'openai' ? 'OpenAI' : 'Gemini'} 키 사용 중 · AI 생성 가능`
    : '기본 엔진 사용 중 · API 키 없이 동작';
}

function buildPrompt(input) {
  const cat = CATEGORIES.find((c) => c.id === input.category)?.label || '';
  return `당신은 한국 이커머스(네이버 스마트스토어·쿠팡) 상품 카피라이터입니다. 아래 상품 정보로 판매용 카피를 만드세요.

[상품 정보]
- 판매 채널: ${input.market === 'both' ? '네이버 스마트스토어 + 쿠팡' : input.market === 'naver' ? '네이버 스마트스토어' : '쿠팡'}
- 카테고리: ${cat}
- 브랜드명: ${input.brand || '(없음)'}
- 핵심 키워드: ${input.keywords}
- 셀링포인트·스펙: ${input.points}
- 타깃 고객: ${input.audience || '(미입력)'}
- 톤앤매너: ${TONES.find((t) => t.id === input.tone)?.label}

[규칙]
- 네이버 상품명: 50자 이내, 대표 키워드를 맨 앞, 금지어(최고/최상/1위/최저가/정품/공식/무료배송/특가/할인/100%/완벽/유일) 사용 금지, 같은 단어 반복 금지, 특수문자 최소화.
- 쿠팡 상품명: 브랜드 + 제품 + 핵심 스펙 + 수량/단위 구조.
- 상세페이지는 6단(후킹 헤드라인 / 문제 공감 / 핵심 강점 3 / 스펙·구성표 / FAQ / 배송·CS)으로 작성하고 과장 없이 구체적으로.
- 모든 문장은 한국어로, 실제 판매자가 바로 쓸 수 있는 수준으로.

[출력 형식] 반드시 아래 JSON만 출력하세요. 설명이나 코드블록 표시 없이 JSON 객체만.
{"names":{"naver":["","","","",""],"coupang":["","","","",""]},"thumbs":[{"label":"","headline":"","sub":"","badge":""},{"label":"","headline":"","sub":"","badge":""},{"label":"","headline":"","sub":"","badge":""},{"label":"","headline":"","sub":"","badge":""},{"label":"","headline":"","sub":"","badge":""}],"doc":{"headline":{"title":"","sub":""},"pain":{"lead":"","items":[{"title":"","body":""},{"title":"","body":""},{"title":"","body":""}]},"strengths":[{"title":"","body":""},{"title":"","body":""},{"title":"","body":""}],"spec":{"rows":[["항목","내용"]]},"faq":{"items":[{"q":"","a":""}]},"shipping":{"rows":[["항목","내용"]]}}}`;
}

async function callOpenAI(settings, prompt) {
  const model = settings.model || MODEL_HINT.openai;
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${settings.key}` },
    body: JSON.stringify({
      model,
      temperature: 0.8,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: '한국 이커머스 카피라이터. JSON만 출력합니다.' },
        { role: 'user', content: prompt }
      ]
    })
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}`);
  const data = await res.json();
  return JSON.parse(data.choices?.[0]?.message?.content || '{}');
}

async function callGemini(settings, prompt) {
  const model = settings.model || MODEL_HINT.gemini;
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(settings.key)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.9, responseMimeType: 'application/json' }
    })
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}`);
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '{}';
  return JSON.parse(text.replace(/^```json\s*|```$/g, '').trim());
}

function mergeAi(base, ai, input) {
  const merged = JSON.parse(JSON.stringify(base));
  const toNames = (arr, market) => (Array.isArray(arr) ? arr : [])
    .filter((t) => typeof t === 'string' && t.trim())
    .slice(0, 5)
    .map((text, i) => ({
      id: `${market}-${i + 1}`,
      label: base.names[market][i]?.label || `AI 추천 ${i + 1}`,
      desc: 'AI가 생성한 문장입니다',
      market,
      text: text.trim(),
      check: checkSeoName(text.trim(), market)
    }));

  if (ai.names?.naver?.length && (input.market !== 'coupang')) merged.names.naver = toNames(ai.names.naver, 'naver');
  if (ai.names?.coupang?.length && (input.market !== 'naver')) merged.names.coupang = toNames(ai.names.coupang, 'coupang');

  if (Array.isArray(ai.thumbs) && ai.thumbs.length) {
    merged.thumbs = ai.thumbs.slice(0, 5).map((t, i) => ({
      id: `thumb-${i + 1}`,
      label: t.label || base.thumbs[i]?.label || `후킹 ${i + 1}`,
      headline: String(t.headline || '').slice(0, 26),
      sub: String(t.sub || '').slice(0, 34),
      badge: String(t.badge || '').slice(0, 12)
    })).filter((t) => t.headline);
  }

  const d = ai.doc;
  if (d && d.headline?.title) {
    merged.doc = {
      headline: { title: d.headline.title, sub: d.headline.sub || base.doc.headline.sub },
      pain: {
        lead: d.pain?.lead || base.doc.pain.lead,
        items: (d.pain?.items?.length ? d.pain.items : base.doc.pain.items).slice(0, 3).map((x) => ({ title: x.title || '', body: x.body || '' }))
      },
      strengths: (d.strengths?.length ? d.strengths : base.doc.strengths).slice(0, 3).map((x) => ({ title: x.title || '', body: x.body || '' })),
      spec: { title: '스펙 · 구성', rows: (d.spec?.rows?.length ? d.spec.rows : base.doc.spec.rows).map((r) => [String(r[0] ?? ''), String(r[1] ?? '')]) },
      faq: { title: '자주 묻는 질문', items: (d.faq?.items?.length ? d.faq.items : base.doc.faq.items).map((x) => ({ q: x.q || '', a: x.a || '' })) },
      shipping: { title: '배송 · CS 안내', rows: (d.shipping?.rows?.length ? d.shipping.rows : base.doc.shipping.rows).map((r) => [String(r[0] ?? ''), String(r[1] ?? '')]) },
      meta: base.doc.meta
    };
  }
  merged.source = 'ai';
  return merged;
}

async function aiGenerate() {
  const s = state.settings;
  if (s.provider === 'none' || !s.key) { openSettings(); toast('AI 기능을 쓰려면 API 키를 등록해 주세요'); return; }
  const btn = $('#btn-ai');
  const original = btn.textContent;
  btn.disabled = true;
  btn.textContent = '생성 중…';
  const input = readForm();
  const base = generateAll(input);
  try {
    const ai = s.provider === 'openai' ? await callOpenAI(s, buildPrompt(input)) : await callGemini(s, buildPrompt(input));
    const merged = mergeAi(base, ai, input);
    state.result = merged;
    state.currentId = null;
    renderResult(merged);
    saveCurrentToHistory(input, merged);
    $('#btn-copy-all').hidden = false;
    $('#btn-fav').hidden = false;
    updateFavButton();
    switchTab('names');
    toast('AI로 카피를 생성했습니다', 'ok');
  } catch (err) {
    console.warn(err);
    toast('AI 생성에 실패해 기본 엔진 결과로 대체했습니다', 'err');
    generate();
  } finally {
    btn.disabled = false;
    btn.textContent = original;
  }
}

/* ── 부트 ───────────────────────────────────────── */
function boot() {
  loadLS();
  renderChips();
  applyFormToDOM();
  bindForm();
  bindResult();
  bindChecker();
  bindHistory();
  bindSettings();
  $('#btn-ai').addEventListener('click', aiGenerate);
  syncAiUi();
  renderHistory();

  // 첫 방문자에게는 예시 하나를 보여줍니다
  if (!state.history.length) {
    applyPreset('mount');
    state.history = [];
    state.currentId = null;
    saveHistory();
    $('#btn-fav').hidden = true;
  }

  // 테스트/자동화에서 쓰는 최소 인터페이스
  window.__SCP__ = {
    state,
    generate,
    applyPreset,
    checkSeoName,
    generateAll,
    toHtml,
    toMarkdown,
    toText,
    switchTab
  };
}

boot();
