// ============================================================
// 当前激活的 Tab
// ============================================================
let _currentTab = 'a';


// 同步顶部标签到指定容器
function syncTopLabel(targetId) {
  const src = document.getElementById('input-toplabel');
  const dst = document.getElementById(targetId);
  if (dst && src) dst.textContent = src.value || getWeekday();
}

// 更新 Tab B 的日期和天气
function updateDateWeather() {
  const dateEl = document.getElementById('cvDate');
  if (dateEl) {
    const now = new Date();
    const month = now.getMonth() + 1;
    const day = now.getDate();
    const monthNames = ['一','二','三','四','五','六','七','八','九','十','十一','十二'];
    dateEl.textContent = monthNames[month-1] + '月·' + day + '日';
  }
  const weatherEl = document.getElementById('cvWeather');
  if (weatherEl) weatherEl.textContent = '（晴）';
}

function switchTab(tab) {
  _currentTab = tab;
  const isA = tab === 'a';

  // 切换画布
  document.getElementById('canvas-a').style.display = isA ? 'flex' : 'none';
  document.getElementById('canvas-b').style.display = isA ? 'none' : 'flex';

  // 两个 Tab 共用 panel-a
  document.getElementById('panel-a').style.display = 'block';
  document.getElementById('panel-b').style.display = 'none';

  document.getElementById('tab-btn-a').classList.toggle('tab-active', isA);
  document.getElementById('tab-btn-b').classList.toggle('tab-active', !isA);

  stopRainEngine();

  const txt = document.getElementById('input-quote').value;

  if (isA) {
    scaleCard();
    syncTopLabel('display-toplabel');
    // 每次切回 A 都重新渲染，确保 _allCharSpans 指向 A 的容器
    renderQuoteTextTo('display-quote', txt, false);
    requestAnimationFrame(() => startRainEngine());
  } else {
    scaleCvCard();
    updateDateWeather();
    // 每次切到 B 都重新渲染，确保 _allCharSpans 指向 B 的容器
    renderQuoteTextTo('display-quote-b', txt, true);
    requestAnimationFrame(() => startRainEngine());
  }
}

// ============================================================
// Tab B (demo7b) 的照片处理
// ============================================================
let _photoSrcB = null;

function onPhotoB(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    _photoSrcB = e.target.result;
    const prev = document.getElementById('prev');
    if (prev) { prev.src = _photoSrcB; prev.style.display = 'block'; }
    const cvImg = document.getElementById('cvImg');
    if (cvImg) { cvImg.src = _photoSrcB; cvImg.style.display = 'block'; }
    const ph = document.getElementById('cvPH');
    if (ph) ph.style.display = 'none';
    renderB();
  };
  reader.readAsDataURL(file);
}

// Tab A 清除照片
function clearPhotoA() {
  clearPhoto();
}

// ============================================================
// Tab B (demo7b) 缩放画布
// ============================================================
function scaleCvCard() {
  const wrapper = document.getElementById('canvas-b');
  const cvWrap = document.getElementById('cvWrapper');
  const cv = document.getElementById('cv');
  if (!wrapper || !cv) return;
  const wW = wrapper.clientWidth - 64;
  const wH = wrapper.clientHeight - 64;
  const scale = Math.min(wW / 1080, wH / 1440);
  cv.style.transform = `scale(${scale})`;
  cvWrap.style.width = (1080 * scale) + 'px';
  cvWrap.style.height = (1440 * scale) + 'px';
}

// ============================================================
// Tab B (demo7b) 渲染（日期、天气）
// ============================================================

// ============================================================
// Tab B - 风动文字引擎
// ============================================================

// 风动动画状态
let _windRafId = null;
let _windChars = []; // [{el, baseX, baseY, phase, ampX, ampY, ampRot, speed}]

// 停止风动
function stopWindEngine() {
  if (_windRafId) { cancelAnimationFrame(_windRafId); _windRafId = null; }
}

// 启动风动
function startWindEngine() {
  stopWindEngine();
  if (_windChars.length === 0) return;
  const start = performance.now();
  function tick(now) {
    const t = (now - start) / 1000;
    for (const c of _windChars) {
      const dx = Math.sin(t * c.speed + c.phase) * c.ampX
               + Math.sin(t * c.speed * 0.7 + c.phase + 1.3) * c.ampX * 0.4;
      const dy = Math.cos(t * c.speed * 0.8 + c.phase + 0.5) * c.ampY
               + Math.cos(t * c.speed * 1.1 + c.phase + 2.1) * c.ampY * 0.35;
      const rot = Math.sin(t * c.speed * 0.6 + c.phase + 0.8) * c.ampRot;
      c.el.style.transform = `translate(${dx}px, ${dy}px) rotate(${rot}deg)`;
    }
    _windRafId = requestAnimationFrame(tick);
  }
  _windRafId = requestAnimationFrame(tick);
}

// 渲染风动文字（横排，分行居中，每字独立 span）
function renderWindText(text, container) {
  container.innerHTML = '';
  _windChars = [];
  stopWindEngine();

  const lines = autoBreak3Lines(text);
  const lineArr = lines.split('\n').filter(l => l.length > 0);

  // 画布宽度 1080，文字区域从顶部约 200px 到照片框顶部约 720px
  // 横排居中，字号约 55px，行高约 90px
  const FONT_SIZE = 55;
  const LINE_HEIGHT = 88;
  const CARD_W = 1080;
  const TEXT_TOP = 200; // 文字区顶部 Y（在画布坐标系里）

  // 计算总文字高度
  const totalH = lineArr.length * LINE_HEIGHT;
  // 让文字块垂直居中在 200~700 区间
  const areaH = 500;
  const startY = TEXT_TOP + (areaH - totalH) / 2 + FONT_SIZE * 0.8;

  lineArr.forEach((line, li) => {
    const chars = [...line];
    const lineW = chars.length * FONT_SIZE;
    const startX = (CARD_W - lineW) / 2;
    const baseY = startY + li * LINE_HEIGHT;

    chars.forEach((ch, ci) => {
      const span = document.createElement('span');
      span.textContent = ch;
      span.style.cssText = `
        position: absolute;
        font-family: 'ShuTiaoShaoNian', serif;
        font-size: ${FONT_SIZE}px;
        color: rgba(255,255,255,0.93);
        left: ${startX + ci * FONT_SIZE}px;
        top: ${baseY}px;
        display: inline-block;
        width: ${FONT_SIZE}px;
        height: ${FONT_SIZE}px;
        text-align: center;
        line-height: ${FONT_SIZE}px;
        will-change: transform;
        transform-origin: center center;
      `;
      container.appendChild(span);

      // 每个字的随机风动参数
      const seed = ci * 7 + li * 13;
      const rng = (s) => Math.sin(s * 127.1 + 311.7) * 0.5 + 0.5;
      _windChars.push({
        el: span,
        phase: rng(seed) * Math.PI * 2,
        ampX: 3 + rng(seed + 1) * 4,     // x 位移幅度 3~7px
        ampY: 2 + rng(seed + 2) * 5,     // y 位移幅度 2~7px
        ampRot: 0.8 + rng(seed + 3) * 2, // 旋转幅度 0.8~2.8deg
        speed: 0.6 + rng(seed + 4) * 0.8 // 速度差异
      });
    });
  });

  startWindEngine();
}

function renderB() {
  // 日期
  const dateEl = document.getElementById('cvDate');
  if (dateEl) {
    const rawDate = document.getElementById('dateTxt').value.trim();
    if (rawDate) {
      dateEl.textContent = rawDate;
    } else {
      const now = new Date();
      const month = now.getMonth() + 1;
      const day = now.getDate();
      const monthNames = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
      dateEl.textContent = monthNames[month-1] + '月·' + day + '日';
    }
  }

  // 风动主文字
  const mainTxt = document.getElementById('mainTxt');
  const cvMain = document.getElementById('cvMain');
  if (mainTxt && cvMain) {
    renderWindText(mainTxt.value.trim(), cvMain);
  }
}

// ===== 加载字体 & 背景图 =====
(function initAssets() {
  // 字体已通过 style.css 的 @font-face 加载（ShuTiaoShaoNian.otf）
  const bgImg = document.getElementById('default-bg');
  bgImg.src = 'bg_preview.png';
  bgImg.onerror = function () {
    document.getElementById('card').style.background = '#464A18';
    this.style.display = 'none';
  };
})();

// ===== 智能断行算法 =====
const MAX_LINE_LEN = 14;

function autoBreak3Lines(text) {
  const raw = text.replace(/\n/g, '').trim();
  if (!raw) return text;
  const n = raw.length;
  if (n < 4) return raw;

  const PUNC_HIGH = /[。！？…]/;
  const PUNC_MED  = /[，；：、]/;
  const BAD_HEAD  = /[，。！？；：、…的地得了起着了]/;
  const JOINTS    = ['不过','然而','虽然','因为','所以','但是','而且','还是','或者','而是','但','却','而','与','或','不'];

  function getBreakScore(pos) {
    if (pos <= 0 || pos >= n) return -99999;
    const prev = raw[pos - 1];
    const next = raw[pos];
    if (BAD_HEAD.test(next)) return -99999;
    if (PUNC_HIGH.test(prev)) return 50000;
    if (PUNC_MED.test(prev))  return 20000;
    for (const j of JOINTS) {
      if (raw.startsWith(j, pos)) return 8000;
    }
    return 0;
  }

  const minLen = Math.max(2, Math.floor(n / 6));
  const maxLen = Math.min(MAX_LINE_LEN, Math.ceil(n * 0.62));
  let best = { score: -Infinity, b1: Math.round(n / 3), b2: Math.round(n * 2 / 3) };

  for (let b1 = minLen; b1 < n - minLen; b1++) {
    const s1 = getBreakScore(b1);
    if (s1 < -9999) continue;
    for (let b2 = b1 + minLen; b2 < n - minLen + 1; b2++) {
      const s2 = getBreakScore(b2);
      if (s2 < -9999) continue;
      const l1 = b1, l2 = b2 - b1, l3 = n - b2;
      if (l1 > maxLen || l2 > maxLen || l3 > maxLen) continue;
      if (l1 < minLen || l2 < minLen || l3 < minLen) continue;
      if ((s1 + s2) > best.score) best = { score: s1 + s2, b1, b2 };
    }
  }

  return raw.slice(0, best.b1) + '\n' + raw.slice(best.b1, best.b2) + '\n' + raw.slice(best.b2);
}

// ===== 卡片缩放 =====
function scaleCard() {
  if (_currentTab === 'b') { scaleCvCard(); return; }
  const wrapper = document.getElementById('canvas-wrapper');
  const root = document.getElementById('card-scale-root');
  const ww = wrapper.clientWidth - 64;
  const wh = wrapper.clientHeight - 64;
  const cardW = 1080, cardH = 1440;
  const scale = Math.min(ww / cardW, wh / cardH, 1);
  root.style.transform = `scale(${scale})`;
  root.style.marginBottom = `${(scale - 1) * cardH}px`;
  root.style.marginRight = `${(scale - 1) * cardW}px`;
  const renderedH = cardH * scale;
  wrapper.style.alignItems = renderedH < wrapper.clientHeight ? 'center' : 'flex-start';
  positionPhotoOverlay(scale);
}

window.addEventListener('resize', scaleCard);
window.addEventListener('load', scaleCard);

// ===== 星期几 =====
function getWeekday() {
  const days = ['SUNDAY','MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'];
  return days[new Date().getDay()];
}

// ===== 顶部标签 spans =====
let _topLabelSpans = [];
let _topLabelDropStates = [];

function renderTopLabel(text) {
  const display = document.getElementById('display-toplabel');
  display.innerHTML = '';
  _topLabelSpans = [];
  Array.from(text).forEach(ch => {
    const span = document.createElement('span');
    span.textContent = ch;
    span.style.display = 'inline-block';
    span.style.position = 'relative';
    display.appendChild(span);
    _topLabelSpans.push(span);
  });
}

function buildTopLabelDropStates() {
  const n = _topLabelSpans.length;
  if (n === 0) { _topLabelDropStates = []; return; }
  _topLabelDropStates = _topLabelSpans.map((_, i) => ({
    hitTime:     150 + i * 300 + Math.random() * 200,
    peakBlur:    1.2 + Math.random() * 1.2,
    peakScale:   1.04 + Math.random() * 0.06,
    peakOpacity: 0.45 + Math.random() * 0.25,
    duration:    RAIN_CHAR_DUR * (0.7 + Math.random() * 0.4)
  }));
}

function applyTopLabelStates(tMs) {
  _topLabelSpans.forEach((sp, i) => {
    if (!_topLabelDropStates[i]) return;
    const st = getCharStateAtTime(_topLabelDropStates[i], tMs);
    applyCharState(sp, st);
  });
}

function clearTopLabel() {
  _topLabelSpans.forEach(sp => {
    sp.style.filter = '';
    sp.style.transform = '';
    sp.style.opacity = '';
    sp.style.textShadow = '';
  });
}

function initWeekday() {
  const weekday = getWeekday();
  document.getElementById('input-toplabel').value = weekday;
  renderTopLabel(weekday);
}

document.getElementById('input-toplabel').addEventListener('input', function () {
  renderTopLabel(this.value);
  const b = document.getElementById('display-toplabel-b');
  if (b) b.textContent = this.value || getWeekday();
});

// ===== 雨滴溅墨动画引擎 =====
let _allCharSpans = [];
let _allCharSpansA = [];   // Tab A 专用
let _allCharSpansB = [];   // Tab B 专用
let _blurTimeouts = [];
let _rainDropStates = [];
let _prevBlurred = new Set();

const RAIN_TOTAL_MS   = 5000;
const RAIN_HIT_WINDOW = 3200;
const RAIN_CHAR_DUR   = 1100;
const RAIN_FADE_BACK  = 600;
const RAIN_HIT_RATIO  = 0.42;

function easeOutQuad(t)     { return 1 - (1 - t) * (1 - t); }
function easeInOutCubic(t)  { return t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t+2,3)/2; }

function getCharStateAtTime(state, tMs) {
  const { hitTime, peakBlur, peakScale, peakOpacity, duration } = state;
  const elapsed = tMs - hitTime;
  if (elapsed < 0) return { blur: 0, scale: 1, opacity: 1 };
  if (elapsed <= duration) {
    const e = easeOutQuad(elapsed / duration);
    return { blur: e * peakBlur, scale: 1 + e * (peakScale - 1), opacity: 1 - e * (1 - peakOpacity) };
  }
  const p2 = (elapsed - duration) / RAIN_FADE_BACK;
  if (p2 >= 1) return { blur: 0, scale: 1, opacity: 1 };
  const e2 = easeInOutCubic(p2);
  return {
    blur:    (1 - e2) * peakBlur,
    scale:   1 + (1 - e2) * (peakScale - 1),
    opacity: 1 - (1 - e2) * (1 - peakOpacity)
  };
}

function spawnRipple(span) {
  const ripple = document.createElement('div');
  ripple.className = 'rain-ripple';
  const fs = parseFloat(window.getComputedStyle(span).fontSize) || 48;
  const size = fs * 1.1;
  ripple.style.width  = size + 'px';
  ripple.style.height = size + 'px';
  ripple.style.left   = '50%';
  ripple.style.top    = '50%';
  span.appendChild(ripple);
  setTimeout(() => ripple.remove(), 1200);
}

function applyCharState(span, state) {
  const { blur, scale, opacity } = state;
  span.style.filter    = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : '';
  span.style.transform = scale > 1.001 ? `scale(${scale.toFixed(3)})` : '';
  span.style.opacity   = opacity < 0.999 ? opacity.toFixed(3) : '';
  if (blur > 0.1) {
    const spread = (blur * 1.8).toFixed(1);
    const alpha  = (opacity * 0.35).toFixed(2);
    span.style.textShadow = [
      `0 0 ${spread}px rgba(255,255,255,${alpha})`,
      `0 ${(blur*0.6).toFixed(1)}px ${(blur*2).toFixed(1)}px rgba(255,255,255,${(opacity*0.2).toFixed(2)})`,
      `0 ${(-blur*0.4).toFixed(1)}px ${(blur*1.5).toFixed(1)}px rgba(255,255,255,${(opacity*0.15).toFixed(2)})`
    ].join(',');
  } else {
    span.style.textShadow = '';
  }
}

function clearAllRain() {
  _allCharSpans.forEach(s => {
    s.style.filter = '';
    s.style.transform = '';
    s.style.opacity = '';
    s.style.textShadow = '';
  });
}

let _rainRafId = null;
let _rainStartTime = null;

function startRainEngine() {
  stopRainEngine();
  if (_currentTab === 'a') {
    stopStarRainEngine();
    startStarRainEngine();
    buildTopLabelDropStates();
  }
  if (_allCharSpans.length === 0) return;

  const n = _allCharSpans.length;
  const indices = Array.from({ length: n }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  const hitCount = Math.max(2, Math.round(n * RAIN_HIT_RATIO));
  const hitIndices = new Set(indices.slice(0, hitCount));

  _rainDropStates = new Array(n);
  let baseTime = 80, hitSeq = 0;
  for (let k = 0; k < n; k++) {
    const idx = indices[k];
    if (!hitIndices.has(idx)) { _rainDropStates[idx] = null; continue; }
    const gap = 300 + Math.random() * 350 + (Math.random() < 0.25 ? 300 : 0);
    if (hitSeq > 0) baseTime += gap;
    baseTime = Math.min(baseTime, RAIN_HIT_WINDOW);
    hitSeq++;
    _rainDropStates[idx] = {
      hitTime:     baseTime,
      peakBlur:    2.5 + Math.random() * 2.5,
      peakScale:   1.08 + Math.random() * 0.12,
      peakOpacity: 0.35 + Math.random() * 0.25,
      duration:    RAIN_CHAR_DUR * (0.85 + Math.random() * 0.3),
      isChar:      true
    };
  }

  _allCharSpans.forEach((span, i) => {
    if (!_rainDropStates[i]) return;
    const t = setTimeout(() => spawnRipple(span), _rainDropStates[i].hitTime);
    _blurTimeouts.push(t);
  });
  _topLabelSpans.forEach((span, i) => {
    if (!_topLabelDropStates[i]) return;
    const t = setTimeout(() => spawnRipple(span), _topLabelDropStates[i].hitTime);
    _blurTimeouts.push(t);
  });

  _rainStartTime = performance.now();
  function loop(now) {
    const tMs = now - _rainStartTime;
    if (tMs > RAIN_TOTAL_MS + 200) {
      clearAllRain();
      if (_currentTab === 'a') clearTopLabel();
      _rainRafId = null;
      return;
    }
    _allCharSpans.forEach((span, i) => {
      if (!_rainDropStates[i]) return;
      applyCharState(span, getCharStateAtTime(_rainDropStates[i], tMs));
    });
    if (_currentTab === 'a') applyTopLabelStates(tMs);
    _rainRafId = requestAnimationFrame(loop);
  }
  _rainRafId = requestAnimationFrame(loop);
}

function stopRainEngine() {
  _blurTimeouts.forEach(t => clearTimeout(t));
  _blurTimeouts = [];
  if (_rainRafId) { cancelAnimationFrame(_rainRafId); _rainRafId = null; }
  clearAllRain();
  clearTopLabel();
  stopStarRainEngine();
}

function startBlurEngine() { startRainEngine(); }
function stopBlurEngine()  { stopRainEngine(); }

// ===== 星点雨滴引擎 =====
const STAR_BASE_R     = 4.197;
const STAR_HIT_OFFSET = 600;
const STAR_HIT_WINDOW = 2400;
const STAR_BLEED_DUR  = 550;
const STAR_FADE_BACK  = 450;

let _starDropStates = [];
let _starRafId      = null;
let _starTimeouts   = [];
let _starStartTime  = null;

function getStarStateAtTime(state, tMs) {
  const { hitTime, peakR, peakBlur, peakOpacity, duration } = state;
  const elapsed = tMs - hitTime;
  if (elapsed < 0) return { r: STAR_BASE_R, blur: 0, opacity: 1 };
  if (elapsed <= duration) {
    const e = easeOutQuad(elapsed / duration);
    return { r: STAR_BASE_R + e * (peakR - STAR_BASE_R), blur: e * peakBlur, opacity: 1 - e * (1 - peakOpacity) };
  }
  const p2 = (elapsed - duration) / STAR_FADE_BACK;
  if (p2 >= 1) return { r: STAR_BASE_R, blur: 0, opacity: 1 };
  const e2 = easeInOutCubic(p2);
  return {
    r:       STAR_BASE_R + (1 - e2) * (state.peakR - STAR_BASE_R),
    blur:    (1 - e2) * state.peakBlur,
    opacity: 1 - (1 - e2) * (1 - state.peakOpacity)
  };
}

function applyStarState(el, state) {
  el.setAttribute('r', state.r.toFixed(3));
  el.style.filter  = state.blur > 0.05 ? `blur(${state.blur.toFixed(2)}px)` : '';
  el.style.opacity = state.opacity < 0.999 ? state.opacity.toFixed(3) : '';
}

function clearAllStars() {
  _starDropStates.forEach(s => {
    s.el.setAttribute('r', STAR_BASE_R);
    s.el.style.filter = '';
    s.el.style.opacity = '';
  });
  const rippleG = document.getElementById('star-ripples');
  if (rippleG) rippleG.innerHTML = '';
}

function buildStarDropStates() {
  const allDots   = Array.from(document.querySelectorAll('.star-dot'));
  const leftDots  = allDots.filter(c => !c.classList.contains('star-dot-right'));
  const rightDots = allDots.filter(c =>  c.classList.contains('star-dot-right'));

  function pickN(arr, n) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a.slice(0, Math.min(n, a.length));
  }

  const chosen = [...pickN(leftDots, 4), ...pickN(rightDots, 2)];
  _starDropStates = chosen.map((el, k) => ({
    el,
    cx: parseFloat(el.getAttribute('cx')),
    cy: parseFloat(el.getAttribute('cy')),
    hitTime:     STAR_HIT_OFFSET + k * (STAR_HIT_WINDOW / chosen.length) + Math.random() * 180,
    peakR:       STAR_BASE_R * (1.4 + Math.random() * 0.6),
    peakBlur:    1.0 + Math.random() * 1.0,
    peakOpacity: 0.35 + Math.random() * 0.3,
    duration:    STAR_BLEED_DUR * (0.8 + Math.random() * 0.5)
  }));
}

function startStarRainEngine() {
  stopStarRainEngine();
  buildStarDropStates();
  if (_starDropStates.length === 0) return;
  _starStartTime = performance.now();
  function loop(now) {
    const tMs = now - _starStartTime;
    if (tMs > RAIN_TOTAL_MS + 300) { clearAllStars(); _starRafId = null; return; }
    _starDropStates.forEach(s => applyStarState(s.el, getStarStateAtTime(s, tMs)));
    _starRafId = requestAnimationFrame(loop);
  }
  _starRafId = requestAnimationFrame(loop);
}

function stopStarRainEngine() {
  _starTimeouts.forEach(t => clearTimeout(t));
  _starTimeouts = [];
  if (_starRafId) { cancelAnimationFrame(_starRafId); _starRafId = null; }
  clearAllStars();
  _starDropStates = [];
}

// ===== 引用文字渲染 =====
const DEFAULT_QUOTE = "想探索配更多的可能性\n和急于确定此后\n人生的唯一性之间的矛盾";


// ── Tab B 顶部装饰圆点（demo7b-52.svg）坐标（1080×1440 画布坐标系）──
const DEMO7B_DOTS = [
  {x:451.8,y:303.3,r:5.0},
  {x:451.8,y:315.1,r:5.0},
  {x:451.8,y:327.0,r:5.0},
  {x:463.7,y:315.1,r:5.0},
  {x:440.0,y:315.1,r:5.0},
  {x:495.9,y:303.3,r:5.0},
  {x:495.9,y:315.1,r:5.0},
  {x:495.9,y:327.0,r:5.0},
  {x:507.8,y:315.1,r:5.0},
  {x:484.1,y:315.1,r:5.0},
  {x:540.0,y:303.3,r:5.0},
  {x:540.0,y:315.1,r:5.0},
  {x:540.0,y:327.0,r:5.0},
  {x:551.9,y:315.1,r:5.0},
  {x:528.2,y:315.1,r:5.0},
  {x:584.1,y:303.3,r:5.0},
  {x:584.1,y:315.1,r:5.0},
  {x:584.1,y:327.0,r:5.0},
  {x:595.9,y:315.1,r:5.0},
  {x:572.2,y:315.1,r:5.0},
  {x:628.2,y:303.3,r:5.0},
  {x:628.2,y:315.1,r:5.0},
  {x:628.2,y:327.0,r:5.0},
  {x:640.0,y:315.1,r:5.0},
  {x:616.3,y:315.1,r:5.0}
];

function buildDotSpans(container) {
  const dotSpans = [];
  DEMO7B_DOTS.forEach(dot => {
    const span = document.createElement('span');
    span.style.cssText = `
      position: absolute;
      left: ${dot.x - dot.r}px;
      top:  ${dot.y - dot.r}px;
      width:  ${dot.r * 2}px;
      height: ${dot.r * 2}px;
      border-radius: 50%;
      background: rgba(255,255,255,0.93);
      display: inline-block;
      will-change: transform, opacity, filter;
    `;
    container.appendChild(span);
    dotSpans.push(span);
  });
  return dotSpans;
}
function renderQuoteTextTo(containerId, text, isTabB) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = '';
  _prevBlurred = new Set();
  const spans = [];

  // Tab B：先添加顶部装饰圆点（放在 .texts 的绝对定位容器里）
  let dotSpans = [];
  if (isTabB) {
    const dotsLayer = document.getElementById('cvDotsLayer');
    if (dotsLayer) {
      dotsLayer.innerHTML = '';
      dotSpans = buildDotSpans(dotsLayer);
    }
  }

  text.split('\n').forEach(line => {
    const lineDiv = document.createElement('div');
    lineDiv.style.display = 'block';
    Array.from(line).forEach(char => {
      const span = document.createElement('span');
      span.textContent = char;
      lineDiv.appendChild(span);
      spans.push(span);
    });
    container.appendChild(lineDiv);
  });

  // 圆点 span 排在文字 span 前面（先被雨滴击中）
  const allSpans = [...dotSpans, ...spans];

  // 始终更新 _allCharSpans（调用方负责保证只在激活的 Tab 里调用）
  _allCharSpans = allSpans;
  _prevBlurred = new Set();
  if (isTabB) {
    _allCharSpansB = allSpans;
  } else {
    _allCharSpansA = spans;
  }
}

function renderQuoteText(text) {
  renderQuoteTextTo('display-quote', text, false);
  startBlurEngine();
}

document.getElementById('input-quote').addEventListener('input', function () {
  const val = this.value;
  let text = val;
  if (val.trim() && !val.includes('\n')) {
    text = autoBreak3Lines(val);
    this.value = text;
  }
  stopRainEngine();
  if (_currentTab === 'a') {
    renderQuoteTextTo('display-quote', text, false);
  } else {
    renderQuoteTextTo('display-quote-b', text, true);
  }
  startRainEngine();
});

const sliderFontsize = document.getElementById('slider-fontsize');
if (sliderFontsize) {
  sliderFontsize.addEventListener('input', function () {
    const v = this.value;
    const lbl = document.getElementById('lbl-fontsize');
    if (lbl) lbl.textContent = v + 'px';
    document.getElementById('display-quote').style.fontSize = v + 'px';
  });
}

// ===== 照片上传 =====
var _photoSrc = '';

function readImageFile(file, cb) {
  const r = new FileReader();
  r.onload = e => cb(e.target.result);
  r.readAsDataURL(file);
}

function applyPhoto(file) {
  if (!file) return;
  readImageFile(file, function (src) {
    _photoSrc = src;
    // Tab A 照片
    const cardPhoto = document.getElementById('card-photo');
    cardPhoto.src = src; cardPhoto.style.display = 'block';
    const thumb = document.getElementById('photo-thumb');
    if (thumb) { thumb.src = src; thumb.style.display = 'block'; }
    // Tab B 照片（同步）
    const cvImg = document.getElementById('cvImg');
    const cvPH  = document.getElementById('cvPH');
    if (cvImg) { cvImg.src = src; cvImg.style.display = 'block'; }
    if (cvPH)  { cvPH.style.display = 'none'; }
  });
}

document.getElementById('photo-file').addEventListener('change', function () {
  if (this.files[0]) applyPhoto(this.files[0]);
});
document.getElementById('photo-upload-overlay').addEventListener('change', function () {
  if (this.files[0]) applyPhoto(this.files[0]);
});

function clearPhoto() {
  _photoSrc = '';
  const cardPhoto = document.getElementById('card-photo');
  cardPhoto.src = ''; cardPhoto.style.display = 'none';
  document.getElementById('photo-file').value = '';
  const overlay = document.getElementById('photo-upload-overlay');
  if (overlay) overlay.value = '';
  const thumb = document.getElementById('photo-thumb');
  if (thumb) { thumb.src = ''; thumb.style.display = 'none'; }
  // 同时清除 Tab B 照片
  const cvImg = document.getElementById('cvImg');
  const cvPH  = document.getElementById('cvPH');
  if (cvImg) { cvImg.src = ''; cvImg.style.display = 'none'; }
  if (cvPH)  { cvPH.style.display = ''; }
}

function positionPhotoOverlay(scale) {
  const overlay = document.getElementById('photo-upload-overlay');
  const root    = document.getElementById('card-scale-root');
  const wrapper = document.getElementById('canvas-wrapper');
  if (!overlay || !root) return;
  const rootRect    = root.getBoundingClientRect();
  const wrapperRect = wrapper.getBoundingClientRect();
  if (_currentTab === 'b') return; // Tab B 不需要 overlay
  const left = 72, top = 670, w = 936, h = 684;
  overlay.style.left   = (rootRect.left - wrapperRect.left + left * scale) + 'px';
  overlay.style.top    = (rootRect.top  - wrapperRect.top  + top  * scale) + 'px';
  overlay.style.width  = (w * scale) + 'px';
  overlay.style.height = (h * scale) + 'px';
}

// ===== Canvas 辅助函数 =====
function drawImageCover(ctx, img, dx, dy, dw, dh) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.max(dw / iw, dh / ih);
  const sw = dw / scale, sh = dh / scale;
  const sx = (iw - sw) / 2, sy = (ih - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function loadImage(src) {
  return new Promise(resolve => {
    if (!src) { resolve(null); return; }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload  = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

let _bgImageEl = null;
async function ensureBgLoaded() {
  if (_bgImageEl && _bgImageEl.complete && _bgImageEl.naturalWidth) return _bgImageEl;
  const userBg = document.getElementById('user-bg');
  if (userBg.style.display !== 'none' && userBg.src && !userBg.src.endsWith('/')) {
    const img = await loadImage(userBg.src);
    if (img) { _bgImageEl = img; return img; }
  }
  const defBg = document.getElementById('default-bg');
  if (defBg.complete && defBg.naturalWidth) {
    try {
      const tmp = document.createElement('canvas');
      tmp.width = defBg.naturalWidth; tmp.height = defBg.naturalHeight;
      tmp.getContext('2d').drawImage(defBg, 0, 0);
      const img = await loadImage(tmp.toDataURL());
      if (img) { _bgImageEl = img; return img; }
    } catch (e) {}
    _bgImageEl = defBg;
    return defBg;
  }
  return null;
}

// ===== Canvas 渲染卡片 =====
async function renderCardToCanvas(ctx, W, H) {
  const CARD_W = 1080, CARD_H = 1440;
  const scaleX = W / CARD_W, scaleY = H / CARD_H;

  const bgEl = await ensureBgLoaded();
  if (bgEl && bgEl.naturalWidth) {
    drawImageCover(ctx, bgEl, 0, 0, W, H);
  } else {
    ctx.fillStyle = '#464A18';
    ctx.fillRect(0, 0, W, H);
  }

  ctx.save();
  ctx.scale(scaleX, scaleY);
  ctx.fillStyle = 'white';
  ctx.fillRect(57.08, 654, 965.42, 715);
  ctx.restore();

  if (_photoSrc) {
    const photoImg = await loadImage(_photoSrc);
    if (photoImg) {
      ctx.save();
      ctx.scale(scaleX, scaleY);
      const PX = 72, PY = 670, PW = 936, PH = 684;
      const ratio = photoImg.naturalWidth / photoImg.naturalHeight;
      ctx.beginPath();
      ctx.rect(PX, PY, PW, PH);
      ctx.clip();
      ctx.drawImage(photoImg, PX, PY, PW, PW / ratio);
      ctx.restore();
    }
  }

  ctx.save();
  ctx.scale(scaleX, scaleY);
  document.querySelectorAll('.stars-layer circle').forEach(c => {
    ctx.beginPath();
    ctx.arc(parseFloat(c.getAttribute('cx')), parseFloat(c.getAttribute('cy')), parseFloat(c.getAttribute('r')), 0, Math.PI * 2);
    ctx.fillStyle = 'white';
    ctx.fill();
  });
  ctx.restore();

  ctx.save();
  ctx.scale(scaleX, scaleY);
  {
    const LABEL_FS = 32, LABEL_LS = 2, LABEL_X = 58, LABEL_Y = 72 + 32;
    let lx = LABEL_X;
    ctx.font = `${LABEL_FS}px ShuTiaoShaoNian, sans-serif`;
    (_topLabelSpans.length > 0 ? _topLabelSpans : []).forEach(sp => {
      const opacity = sp.style.opacity !== '' ? parseFloat(sp.style.opacity) : 1;
      const blurPx  = ((sp.style.filter || '').match(/blur\(([\d.]+)px\)/) || [])[1];
      const scaleV  = ((sp.style.transform || '').match(/scale\(([\d.]+)\)/) || [])[1];
      const bpx = blurPx ? parseFloat(blurPx) : 0;
      const sv  = scaleV ? parseFloat(scaleV) : 1;
      const charW = ctx.measureText(sp.textContent).width;
      ctx.save();
      ctx.globalAlpha = opacity * 0.95;
      if (bpx > 0 || sv > 1.001) {
        ctx.translate(lx + charW / 2, LABEL_Y - LABEL_FS * 0.5);
        ctx.scale(sv, sv);
        if (bpx > 0) { ctx.filter = `blur(${bpx.toFixed(1)}px)`; ctx.shadowColor = `rgba(255,255,255,${(opacity*0.3).toFixed(2)})`; ctx.shadowBlur = bpx * 1.6 * sv; }
        ctx.fillStyle = 'white';
        ctx.fillText(sp.textContent, -charW / 2, LABEL_FS * 0.5);
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.fillText(sp.textContent, lx, LABEL_Y);
      }
      ctx.restore();
      lx += charW + LABEL_LS;
    });
  }
  ctx.restore();

  const quoteEl = document.getElementById('display-quote');
  const fontSize = parseFloat(window.getComputedStyle(quoteEl).fontSize) || 48;
  const lineHeight = fontSize * 1.35;
  const letterSpacing = 8;
  ctx.save();
  ctx.scale(scaleX, scaleY);
  Array.from(quoteEl.querySelectorAll('div')).forEach((lineDiv, lineIdx) => {
    const spans = Array.from(lineDiv.querySelectorAll('span'));
    const y = 360 + lineIdx * lineHeight + fontSize;
    ctx.font = `${fontSize}px ShuTiaoShaoNian, sans-serif`;
    let lineW = 0;
    spans.forEach((sp, si) => { lineW += ctx.measureText(sp.textContent).width + (si < spans.length - 1 ? letterSpacing : 0); });
    let x = (1080 - 58) - lineW;
    spans.forEach((sp, si) => {
      const opacity = sp.style.opacity !== '' ? parseFloat(sp.style.opacity) : 1;
      const blurPx  = ((sp.style.filter || '').match(/blur\(([\d.]+)px\)/) || [])[1];
      const scaleV  = ((sp.style.transform || '').match(/scale\(([\d.]+)\)/) || [])[1];
      const bpx = blurPx ? parseFloat(blurPx) : 0;
      const sv  = scaleV ? parseFloat(scaleV) : 1;
      const charW = ctx.measureText(sp.textContent).width;
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.font = `${fontSize}px ShuTiaoShaoNian, sans-serif`;
      if (bpx > 0 || sv > 1.001) {
        ctx.translate(x + charW / 2, y - fontSize * 0.5);
        ctx.scale(sv, sv);
        if (bpx > 0) { ctx.filter = `blur(${bpx.toFixed(1)}px)`; ctx.shadowColor = `rgba(255,255,255,${(opacity*0.35).toFixed(2)})`; ctx.shadowBlur = bpx * 1.8 * sv; }
        ctx.fillStyle = 'white';
        ctx.fillText(sp.textContent, -charW / 2, fontSize * 0.5);
      } else {
        ctx.fillStyle = 'white';
        ctx.fillText(sp.textContent, x, y);
      }
      ctx.restore();
      x += charW + (si < spans.length - 1 ? letterSpacing : 0);
    });
  });
  ctx.restore();
}

// ===== 下载 PNG =====
function downloadCard() {
  if (typeof html2canvas === 'undefined') {
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
    s.onload = doCapture;
    document.head.appendChild(s);
  } else {
    doCapture();
  }
}

function doCapture() {
  const card = document.getElementById('card');
  const scaleRoot = document.getElementById('card-scale-root');
  const origTransform = scaleRoot.style.transform;
  scaleRoot.style.transform = 'none';
  html2canvas(card, { width: 1080, height: 1440, scale: 1, useCORS: true, allowTaint: true, backgroundColor: null, logging: false })
    .then(canvas => {
      scaleRoot.style.transform = origTransform;
      const link = document.createElement('a');
      link.download = 'card_1080x1440.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    })
    .catch(err => {
      scaleRoot.style.transform = origTransform;
      alert('下载失败: ' + err.message);
    });
}

// ===== 下载 MP4 =====
async function downloadMP4() {
  const btn      = document.getElementById('download-mp4-btn');
  const progress = document.getElementById('mp4-progress');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ 录制中...'; }
  if (progress) { progress.style.display = 'block'; progress.textContent = '准备中...'; }

  const W = 1080, H = 1440;
  const recCanvas = document.createElement('canvas');
  recCanvas.width = W; recCanvas.height = H;
  const recCtx = recCanvas.getContext('2d');

  const mimeType = MediaRecorder.isTypeSupported('video/mp4;codecs=avc1') ? 'video/mp4;codecs=avc1'
    : MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
  const ext = mimeType.startsWith('video/mp4') ? 'mp4' : 'webm';

  const chunks = [];
  const recorder = new MediaRecorder(recCanvas.captureStream(30), { mimeType, videoBitsPerSecond: 12000000 });
  recorder.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data); };

  const TOTAL_MS = 5000, FPS = 30, TOTAL_FRAMES = TOTAL_MS / 1000 * FPS;
  stopRainEngine();

  const n = _allCharSpans.length;
  const indices = Array.from({ length: n }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [indices[i], indices[j]] = [indices[j], indices[i]]; }
  const hitCount = Math.max(2, Math.round(n * RAIN_HIT_RATIO));
  const hitIndicesSet = new Set(indices.slice(0, hitCount));
  _rainDropStates = new Array(n);
  let baseTime = 80, hitSeq = 0;
  for (let k = 0; k < n; k++) {
    const idx = indices[k];
    if (!hitIndicesSet.has(idx)) { _rainDropStates[idx] = null; continue; }
    const gap = 300 + Math.random() * 350 + (Math.random() < 0.25 ? 300 : 0);
    if (hitSeq > 0) baseTime += gap;
    baseTime = Math.min(baseTime, RAIN_HIT_WINDOW);
    hitSeq++;
    _rainDropStates[idx] = { hitTime: baseTime, peakBlur: 2.5 + Math.random() * 2.5, peakScale: 1.08 + Math.random() * 0.12, peakOpacity: 0.35 + Math.random() * 0.25, duration: RAIN_CHAR_DUR * (0.85 + Math.random() * 0.3), isChar: true };
  }
  buildStarDropStates();
  buildTopLabelDropStates();

  recorder.start();
  let frame = 0;

  async function renderFrame() {
    if (frame >= TOTAL_FRAMES) { recorder.stop(); return; }
    const tMs = (frame / FPS) * 1000;
    if (progress) progress.textContent = `录制中 ${Math.round(tMs / TOTAL_MS * 100)}%...`;
    _allCharSpans.forEach((sp, i) => { if (!_rainDropStates[i]) return; applyCharState(sp, getCharStateAtTime(_rainDropStates[i], tMs)); });
    _starDropStates.forEach(s => applyStarState(s.el, getStarStateAtTime(s, tMs)));
    if (_currentTab === 'a') applyTopLabelStates(tMs);
    await renderCardToCanvas(recCtx, W, H);
    frame++;
    requestAnimationFrame(renderFrame);
  }
  await renderFrame();

  recorder.onstop = () => {
    startBlurEngine();
    const blob = new Blob(chunks, { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `card_animation.${ext}`; a.click();
    URL.revokeObjectURL(url);
    if (btn) { btn.disabled = false; btn.textContent = '🎬 下载 MP4 (5s)'; }
    if (progress) { progress.textContent = '✅ 下载完成！'; setTimeout(() => { progress.style.display = 'none'; }, 3000); }
  };
}

// ===== 初始化 =====
initWeekday();
renderQuoteText(DEFAULT_QUOTE);
document.getElementById('input-quote').value = DEFAULT_QUOTE;

// Tab B 预渲染（字体加载后，把 A 的文字内容同步渲染到 B 容器）
// 注意：此时 _currentTab === 'a'，所以 _allCharSpans 不会被覆盖
document.fonts.ready.then(() => {
  const txt = document.getElementById('input-quote').value;
  renderQuoteTextTo('display-quote-b', txt, true);
  // _allCharSpans 仍指向 A 的 spans（因为 _currentTab==='a'）
  // 引擎由 switchTab 控制
});

// 窗口缩放时也缩放 Tab B 的画布
window.addEventListener('resize', scaleCvCard);
