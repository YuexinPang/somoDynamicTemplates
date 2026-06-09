// ════════════════════════════════════════════════
// Tab 系统配置
// ════════════════════════════════════════════════
const TABS = [
  {
    id: 'tab1',
    label: '🌿 条纹',
    textColor: '#1a1a1a',
    defaultImages: { mask: './mask1.png' },
  },
  {
    id: 'tab2',
    label: '🦋 牛仔',
    textColor: '#ffffff',
    defaultImages: { mask: './mask2.png' },
  },
  {
    id: 'tab3',
    label: '🌸 条纹B',
    textColor: '#05adb3',
    defaultImages: {},  // stripe 由 decor 层处理
  }
];

let activeTabIdx = 0;
let userImages = {};

function buildTabBar() {
  const bar = document.getElementById('tab-bar');
  TABS.forEach((tab, i) => {
    const btn = document.createElement('button');
    btn.className = 'tab-btn' + (i === 0 ? ' active' : '');
    btn.textContent = tab.label;
    btn.onclick = () => switchTab(i);
    bar.appendChild(btn);
  });
}

function switchTab(idx) {
  if (idx === activeTabIdx) return;
  activeTabIdx = idx;
  document.querySelectorAll('.tab-btn').forEach((b, i) =>
    b.classList.toggle('active', i === idx));
  // tab3 激活时给 canvas-wrap 加 class，使 layer-user 只覆盖图片区
  const wrap = document.querySelector('.canvas-wrap');
  if (wrap) wrap.classList.toggle('tab3-active', idx === 2);
  applyTabLayers(idx);
  const tab = TABS[idx];
  const userImg = userImages[tab.id] && userImages[tab.id].user;
  applyLayer(userImg || '', 'user');
  window._sc = TABS[idx].textColor;
  const wsvg = document.getElementById('writing-svg');
  if (wsvg) {
    wsvg.style.filter = (idx === 1)
      ? 'drop-shadow(0 0 1.5px rgba(255,255,255,0.6))'
      : '';
  }
  replayWriting();
}

function getTabImages(idx) {
  const tab = TABS[idx];
  return Object.assign({}, tab.defaultImages);  // 只返回默认 mask，user 层单独管理
}

function applyTabLayers(idx) {
  applyLayer('', 'mask');
  const imgs = getTabImages(idx);
  if (imgs.mask) applyLayer(imgs.mask, 'mask');
  startDecorAnim(idx);
}

document.getElementById('up-gallery').addEventListener('change', function (e) {
  const tab = TABS[activeTabIdx];
  if (!userImages[tab.id]) userImages[tab.id] = {};
  const files = Array.from(e.target.files);
  if (!files.length) return;
  const f = files[files.length - 1];  // 只取最后一张
  const url = URL.createObjectURL(f);
  userImages[tab.id].user = url;
  applyLayer(url, 'user');  // 只改最底层 user，其余层完全不动
  // 不调 replayWriting，避免字体未就绪时文字/decor 消失
});

function applyLayer(url, name) {
  const sel = { user: '.layer-user', mask: '.layer-mask' }[name];
  if (!sel) return;
  const el = document.querySelector(sel);
  if (!el) return;
  el.style.background = url ? 'url("' + url + '") center/cover no-repeat' : 'none';
}

// ════════════════════════════════════════════════
// Decor 编程绘制 — 1:1 复刻 decor1.png / decor2.png
// 原图尺寸 1125×1500，画布 1080×1440，scale S = 1080/1125 = 0.96
// 所有坐标均来自 ImageMagick 逐像素精确分析的 bbox 中心
// ════════════════════════════════════════════════

/**
 * decor1.png 1:1 复刻
 * ─ 14 个 #A0E8F9 蓝绿色圆/椭圆，边缘软模糊（radialGradient）
 * ─ 原图本身是高斯模糊效果：中心不透明，边缘渐变到透明
 * ─ 用 radialGradient 填充代替 filter，实现真正的软边缘
 */
function buildDecor1SVG() {
  const dots = [
    // [cx,     cy,      rx,    ry  ]
    [606.2,  103.2,  12.0, 10.1],  // 顶部偏右（轻微椭圆）
    [288.5,  145.0,  11.8, 11.8],  // 左上
    [881.3,  150.7,  11.5, 11.5],  // 右上
    [791.5,  263.0,  11.8, 11.8],  // 右中上
    [439.7,  291.8,  11.5, 11.5],  // 中上
    [197.3,  301.0,  11.5, 11.5],  // 左中上
    [145.4,  513.1,   3.4, 10.1],  // 左侧竖椭圆（细长）
    [183.8,  735.4,  11.8, 11.8],  // 左中
    [904.3,  905.3,  11.5, 11.5],  // 右中
    [613.9, 1111.2,  11.5, 11.5],  // 中下
    [933.6, 1212.0,   6.2, 11.0],  // 右下竖椭圆
    [193.4, 1254.2,  11.5, 11.5],  // 左下
    [793.0, 1272.0,  11.5, 11.5],  // 右下
    [439.7, 1303.7,  11.5, 11.5],  // 中下底
  ];

  // radialGradient：中心 opacity=0.72，50% 处 opacity=0.45，边缘 opacity=0
  // 渲染半径取 bbox 半径的 1.6 倍，让模糊羽化区域足够宽
  let defs = '<defs>';
  let shapes = '';

  dots.forEach(([cx, cy, rx, ry], i) => {
    const gid = `rg${i}`;
    const isEllipse = Math.abs(rx - ry) >= 1.5;
    // 渲染用的半径（放大给渐变晕开空间）
    const drawRx = (rx * 1.6).toFixed(1);
    const drawRy = (ry * 1.6).toFixed(1);

    // radialGradient 坐标系：fx/fy/cx/cy/r 在 0–1 比例空间
    defs += `<radialGradient id="${gid}" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">`
          + `<stop offset="0%"   stop-color="#A0E8F9" stop-opacity="0.72"/>`
          + `<stop offset="45%"  stop-color="#A0E8F9" stop-opacity="0.50"/>`
          + `<stop offset="75%"  stop-color="#A0E8F9" stop-opacity="0.18"/>`
          + `<stop offset="100%" stop-color="#A0E8F9" stop-opacity="0"/>`
          + `</radialGradient>`;

    if (isEllipse) {
      shapes += `<ellipse cx="${cx}" cy="${cy}" rx="${drawRx}" ry="${drawRy}" fill="url(#${gid})"/>`;
    } else {
      const drawR = ((rx + ry) / 2 * 1.6).toFixed(1);
      shapes += `<circle cx="${cx}" cy="${cy}" r="${drawR}" fill="url(#${gid})"/>`;
    }
  });

  defs += '</defs>';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1440" `
    + `width="100%" height="100%" style="position:absolute;top:0;left:0;pointer-events:none">`
    + defs + shapes + `</svg>`;
}

/**
 * decor2.png 1:1 复刻（精确像素分析最终版）
 * ─ 顶部 3 行错位白色小圆点阵（共 36 个，r≈4.8px）
 * ─ 中部：两组各 4 个小点排成菱形 + 9 个散点群
 * ─ 底部两角：各 3 个"2×2 点阵"纵向叠放（每侧共 12 个小点，r≈2.4）
 *   点阵之间有水平错位，形成括号状外观
 */
function buildDecor2SVG() {
  let shapes = '';

  // ── 顶部 3 行小圆点阵 ──
  const row1 = [156.5,222.7,289.9,357.1,423.4,490.6,557.8,624.5,691.2,758.4,825.1,891.8];
  const row2 = [188.6,255.4,322.6,389.3,456.0,523.2,589.9,656.6,723.8,790.6,857.3,924.5];
  const row3 = [156.5,223.2,289.9,357.1,423.8,490.6,557.8,624.5,691.2,758.4,825.1,891.8];
  const dotR = 4.8;
  row1.forEach(cx => { shapes += `<circle cx="${cx}" cy="118.1" r="${dotR}" fill="#ffffff" opacity="0.9"/>`; });
  row2.forEach(cx => { shapes += `<circle cx="${cx}" cy="151.7" r="${dotR}" fill="#ffffff" opacity="0.87"/>`; });
  row3.forEach(cx => { shapes += `<circle cx="${cx}" cy="185.3" r="${dotR}" fill="#ffffff" opacity="0.9"/>`; });

  // ── 中部装饰区 ──
  // 菱形点群1（右上角，4个小点）
  [[807.4,233.3,3.8],[793.0,243.8,3.8],[817.9,247.2,4.1],[803.5,258.2,3.8]].forEach(([cx,cy,r]) => {
    shapes += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffffff" opacity="0.9"/>`;
  });
  // 9个散点群
  [[778.1,317.8,4.0],[753.6,324.5,3.8],[800.2,331.2,4.0],
   [740.2,346.6,3.8],[773.3,351.4,4.0],[806.4,355.7,3.8],
   [746.9,371.5,3.8],[793.9,377.8,3.8],[769.0,384.5,3.8]].forEach(([cx,cy,r]) => {
    shapes += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffffff" opacity="0.9"/>`;
  });
  // 菱形点群2（左下，4个小点）
  [[669.6,386.9,4.1],[655.7,397.4,3.8],[680.2,401.3,4.1],[666.2,411.8,3.8]].forEach(([cx,cy,r]) => {
    shapes += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffffff" opacity="0.9"/>`;
  });

  // ── 底部两角：各 3 个"2×2 点阵"纵向叠放 ──
  // 每个2×2点阵=4个小点（r≈2.4），3个点阵间有水平错位
  const sr = 2.4; // 小点半径

  // 左角：点阵1（右上）→ 点阵2（左中）→ 点阵3（右下）
  // 点阵1: cols=225.1/233.8, rows=1161.6/1170.7
  [225.1,233.8].forEach(cx => [1161.6,1170.7].forEach(cy => {
    shapes += `<circle cx="${cx}" cy="${cy}" r="${sr}" fill="#ffffff" opacity="0.9"/>`;
  }));
  // 点阵2: cols=207.4/216.5, rows=1186.1/1194.7
  [207.4,216.5].forEach(cx => [1186.1,1194.7].forEach(cy => {
    shapes += `<circle cx="${cx}" cy="${cy}" r="${sr}" fill="#ffffff" opacity="0.9"/>`;
  }));
  // 点阵3: cols=225.1/233.8, rows=1210.1/1218.7
  [225.1,233.8].forEach(cx => [1210.1,1218.7].forEach(cy => {
    shapes += `<circle cx="${cx}" cy="${cy}" r="${sr}" fill="#ffffff" opacity="0.9"/>`;
  }));

  // 右角：点阵1（左上）→ 点阵2（右中）→ 点阵3（左下）
  // 点阵1: cols=847.2/855.8, rows=1162.1/1170.7
  [847.2,855.8].forEach(cx => [1162.1,1170.7].forEach(cy => {
    shapes += `<circle cx="${cx}" cy="${cy}" r="${sr}" fill="#ffffff" opacity="0.9"/>`;
  }));
  // 点阵2: cols=864.5/873.1, rows=1186.1/1194.7
  [864.5,873.1].forEach(cx => [1186.1,1194.7].forEach(cy => {
    shapes += `<circle cx="${cx}" cy="${cy}" r="${sr}" fill="#ffffff" opacity="0.9"/>`;
  }));
  // 点阵3: cols=847.2/855.8, rows=1210.1/1218.7
  [847.2,855.8].forEach(cx => [1210.1,1218.7].forEach(cy => {
    shapes += `<circle cx="${cx}" cy="${cy}" r="${sr}" fill="#ffffff" opacity="0.9"/>`;
  }));

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1440" `
    + `width="100%" height="100%" style="position:absolute;top:0;left:0;pointer-events:none">`
    + shapes + `</svg>`;
}

// ════════════════════════════════════════════════
// Decor 层管理 + 动画
// ════════════════════════════════════════════════
let decorTimers = [];
let decorRafId  = null;
let decorRafId2 = null;
let decor1RafId = null;

function stopDecorAnim() {
  decorTimers.forEach(clearTimeout);
  decorTimers = [];
  if (decorRafId)  { cancelAnimationFrame(decorRafId);  decorRafId  = null; }
  if (decorRafId2) { cancelAnimationFrame(decorRafId2); decorRafId2 = null; }
  if (decor1RafId) { cancelAnimationFrame(decor1RafId); decor1RafId = null; }
  const el = document.querySelector('.layer-decor');
  if (el) {
    el.innerHTML = '';
    el.style.backgroundImage = 'none';
    el.style.opacity = '0';
    el.style.transform = 'none';
  }
}

// ── Decor1 动画：修改 radialGradient stop-opacity 驱动虚实对比 ──
// 直接操控每个 gradient 的 stop，让"实"时中心完全不透明、边缘清晰
// "虚"时整体降到很低，对比极强，过渡缓慢呼吸
function startDecor1Anim(el) {
  el.innerHTML = buildDecor1SVG();
  const svg = el.querySelector('svg');
  const circles = Array.from(svg.querySelectorAll('circle, ellipse'));

  // 每个点找到对应的 radialGradient stops
  const gradStops = circles.map((c) => {
    const fillAttr = c.getAttribute('fill') || '';
    const gid = fillAttr.replace('url(#', '').replace(')', '');
    const grad = gid ? svg.querySelector('#' + gid) : null;
    const stops = grad ? Array.from(grad.querySelectorAll('stop')) : [];
    return stops; // [stop0%, stop45%, stop75%, stop100%]
  });

  // 每个点的呼吸参数
  // "实"态: stop[0] opacity=0.95, stop[1]=0.70, stop[2]=0.25, stop[3]=0
  // "虚"态: stop[0] opacity=0.08, stop[1]=0.05, stop[2]=0.02, stop[3]=0
  const HIGH = [0.95, 0.70, 0.25, 0.0];
  const LOW  = [0.08, 0.05, 0.02, 0.0];

  const states = circles.map(() => ({
    period: 2500 + Math.random() * 4500,   // 2.5–7秒
    phase:  Math.random() * Math.PI * 2,
  }));

  function tick(now) {
    states.forEach((s, i) => {
      const stops = gradStops[i];
      if (!stops.length) return;
      const t  = now / s.period * Math.PI * 2 + s.phase;
      const p  = (Math.sin(t) + 1) / 2;  // 0→1 缓慢震荡
      stops.forEach((stop, j) => {
        if (j >= HIGH.length) return;
        const op = LOW[j] + (HIGH[j] - LOW[j]) * p;
        stop.setAttribute('stop-opacity', op.toFixed(3));
      });
    });
    decor1RafId = requestAnimationFrame(tick);
  }
  decor1RafId = requestAnimationFrame(tick);
}

// ── Decor2 动画：逐层淡入 → 烟花四散（随机不规则顺序）────────
// 顶部36点按"离爆心距离"分组，奇偶组交替，每组内随机打散顺序
function startDecor2Anim(el) {
  el.innerHTML = buildDecor2SVG();
  const svg  = el.querySelector('svg');
  const allC = Array.from(svg.querySelectorAll('circle'));

  const topRow1  = allC.slice(0, 12);
  const topRow2  = allC.slice(12, 24);
  const topRow3  = allC.slice(24, 36);
  const topAll   = allC.slice(0, 36);
  const diamond1 = allC.slice(36, 40);
  const scatter  = allC.slice(40, 49);
  const diamond2 = allC.slice(49, 53);

  [...topAll,...diamond1,...scatter,...diamond2]
    .forEach(c => { c.style.opacity = '0'; });

  function sleep(ms) {
    return new Promise(res => decorTimers.push(setTimeout(res, ms)));
  }
  function fadeInGroup(dots, dur, finalOp) {
    return new Promise(res => {
      const start = performance.now();
      function f(now) {
        const p = Math.min((now - start) / dur, 1);
        dots.forEach(c => { c.style.opacity = (p * finalOp).toFixed(2); });
        if (p < 1) requestAnimationFrame(f); else res();
      }
      requestAnimationFrame(f);
    });
  }

  // 烟花弹出单个点（easeOutBack 弹簧感）
  function popDot(c, finalOp) {
    return new Promise(res => {
      const cx = parseFloat(c.getAttribute('cx'));
      const cy = parseFloat(c.getAttribute('cy'));
      const dur = 180 + Math.random() * 120; // 每个点持续时间略不同
      const t0  = performance.now();
      function anim(now) {
        let p = Math.min((now - t0) / dur, 1);
        // easeOutBack
        const eo = p === 1 ? 1 : 1 - Math.pow(2, -10 * p) * Math.cos(p * Math.PI * 3.5);
        c.setAttribute('transform',
          `translate(${cx},${cy}) scale(${Math.max(0.01, eo).toFixed(3)}) translate(${-cx},${-cy})`);
        c.style.opacity = Math.min(p * 1.5, finalOp).toFixed(2);
        if (p < 1) requestAnimationFrame(anim);
        else { c.removeAttribute('transform'); c.style.opacity = finalOp; res(); }
      }
      requestAnimationFrame(anim);
    });
  }

  async function firework() {
    // 爆心：顶部三行中心位置
    const boomX = 540, boomY = 152;

    // 计算每个顶部点到爆心的距离，并打上索引
    const allTop = topAll.map((c, i) => ({
      c, i,
      dist: Math.hypot(
        parseFloat(c.getAttribute('cx')) - boomX,
        parseFloat(c.getAttribute('cy')) - boomY
      ),
      finalOp: i < 12 ? 0.9 : i < 24 ? 0.87 : 0.9,
    }));

    // 按距离排序后分成奇偶两组（交错），每组内随机打散
    allTop.sort((a, b) => a.dist - b.dist);
    const evenGroup = allTop.filter((_, i) => i % 2 === 0).sort(() => Math.random() - 0.5);
    const oddGroup  = allTop.filter((_, i) => i % 2 === 1).sort(() => Math.random() - 0.5);

    // 奇偶交替展开：每组每个点间隔 55ms，组间偏移 28ms（半个间隔）
    const interval = 55;
    const offset   = 28;

    let maxDelay = 0;
    evenGroup.forEach((item, seq) => {
      const delay = seq * interval;
      maxDelay = Math.max(maxDelay, delay + 300);
      decorTimers.push(setTimeout(() => popDot(item.c, item.finalOp), delay));
    });
    oddGroup.forEach((item, seq) => {
      const delay = offset + seq * interval;
      maxDelay = Math.max(maxDelay, delay + 300);
      decorTimers.push(setTimeout(() => popDot(item.c, item.finalOp), delay));
    });

    await sleep(maxDelay);
  }

  async function runSequence() {
    await fadeInGroup(diamond2, 350, 0.9);
    await sleep(100);
    await fadeInGroup(scatter,  420, 0.9);
    await sleep(80);
    await fadeInGroup(diamond1, 350, 0.9);
    await sleep(500);
    // 烟花散开
    await firework();
    // 停留
    await sleep(2000);
    // 重置
    [...topAll,...diamond1,...scatter,...diamond2]
      .forEach(c => { c.style.opacity = '0'; c.removeAttribute('transform'); });
    await sleep(250);
    runSequence();
  }

  runSequence();
}

// ════════════════════════════════════════════════
// Decor3 — Tab3 (🌸 条纹B)
// 布局（画布 1080×1440）：
//   · 下部条纹底图：demo6b_stripe.jpg 原始宽度 2251px，
//     按原比例缩放到画布宽 1080px，高 = 1080 * (904/2251) ≈ 433px，
//     贴在画布底部（top = 1440 - 433 = 1007px）
//   · 上部图片区（0~1007px）：由 layer-user 承载，用户上传图片
//   · 彩色实心星星：散布在图片区，6种颜色随机分布
//   · starline.svg：手绘路径动画，铅笔抖动质感
//   · flagline.svg：手绘路径动画，铅笔抖动质感
// ════════════════════════════════════════════════

const STAR_COLORS = ['#ff87be','#0391e5','#05adb3','#ff9a76','#ffe56a','#d0bcde'];

// star 五角形路径（viewBox 0 0 54.11 51.47 的多边形，缩放后绘制）
const STAR_POLY_POINTS = [
  [27.06,0],[36.61,15.3],[54.11,19.66],[42.52,33.47],
  [43.78,51.47],[27.06,44.7],[10.34,51.47],[11.6,33.47],
  [0,19.66],[17.5,15.3]
];

function starPath(cx, cy, size, rotate) {
  // size = 半径（外接圆），rotate = 旋转度数
  const VW = 54.11, VH = 51.47;
  const scale = size * 2 / Math.max(VW, VH);
  const ox = cx - VW * scale / 2;
  const oy = cy - VH * scale / 2;
  const pts = STAR_POLY_POINTS.map(([px, py]) =>
    [(ox + px * scale).toFixed(2), (oy + py * scale).toFixed(2)].join(',')
  ).join(' ');
  return `<polygon points="${pts}"
    transform="rotate(${rotate.toFixed(1)},${cx},${cy})"
    fill="COLOR" style="opacity:0"/>`;
}

// 星星分布（8个）：散落在图片区
// 格式：[cx_ratio(0~1), cy_ratio(0~1，相对STRIPE_Y高度), size, rotate]
const STAR_DEFS_ABS = [
  [0.07, 0.10, 16,  -5],
  [0.88, 0.07, 14,   8],
  [0.30, 0.22, 15,  -3],
  [0.72, 0.18, 17,  12],
  [0.12, 0.45, 14,   6],
  [0.82, 0.40, 15,  -8],
  [0.48, 0.60, 16,   4],
  [0.63, 0.75, 14,  -6],
];

// stripeY: 条纹图原始尺寸 2251×904，缩到画布宽1080后高度
const STRIPE_H = Math.round(1080 * 904 / 2251);  // ≈433
const STRIPE_Y = 1440 - STRIPE_H;                 // ≈1007

function buildDecor3SVG() {
  let defs = '';
  let shapes = '';

  // ── 条纹底图（用 image 元素，贴底部）──
  shapes += `<image href="./demo6b_stripe.jpg"
    x="0" y="${STRIPE_Y}" width="1080" height="${STRIPE_H}"
    preserveAspectRatio="none"/>`;

  // ── 彩色实心星星（散落在图片区）──
  STAR_DEFS_ABS.forEach(([cxr, cyr, size, rot], i) => {
    const cx = Math.round(cxr * 1080);
    const cy = Math.round(cyr * STRIPE_Y);
    const color = STAR_COLORS[i % STAR_COLORS.length];
    shapes += starPath(cx, cy, size, rot).replace('COLOR', color)
              .replace('style="opacity:0"', `style="opacity:0" id="star3-${i}"`);
  });

  // ── starline（大轮廓星，画线动画，id=starline3）──
  // 底部对齐交界线（STRIPE_Y），右边缘对齐 flagline 右边缘（940px）
  const slW = 200, slH = Math.round(200 * 381.24 / 396.42);
  const slX = 940 - slW;          // 右边缘=940（对齐 flagline）
  const slY = STRIPE_Y - slH / 2; // 中心点在交界线
  shapes += `<g id="starline3" transform="translate(${slX},${slY}) scale(${(slW/396.42).toFixed(4)})">
    <path d="M194.02.77l-62.86,116.53C90.16,116.64-.55,146.63.51,146.05c2.21-1.21,91.32,66.32,100.29,89.2,0,0-31.08,145.49-24.72,145.49s91.81-73.28,104.53-73.72,104.53,57.47,122.89,61l18.36,3.53-12.71-136.31,86.16-96.76s-105.23,0-115.83-7.06c-10.59-7.06-63.11-112.18-85.46-130.66Z"
      fill="none" stroke="#ff9a76" stroke-width="4" stroke-miterlimit="10" stroke-linecap="round"
      pathLength="1000" stroke-dasharray="1000" stroke-dashoffset="1000" style="opacity:0"/>
  </g>`;

  // ── flagline（小旗，画线动画，id=flagline3）──
  // 底部与文字底部对齐，横向在右侧 1/3 区域（720~1080）居中
  const flW = 80, flH = Math.round(80 * 81.16 / 84.71);
  const flX = Math.round((720 + 1080) / 2 - flW / 2);
  const flY = Math.round(TEXT_BOTTOM_Y3 - flH);
  shapes += `<g id="flagline3" transform="translate(${flX},${flY}) scale(${(flW/84.71).toFixed(4)})">
    <path d="M25.13,1.4s-1.34,11.64-1.34,13.14-.75,12.39-.75,13.44v27.92s-1.34,12.99-1.34,14.18v6.27s2.54,2.84,0,2.84-17.17-3.88-19.41-5.08-2.54-3.73,0-3.73,14.03.3,14.03.3c0,0,9.26.3,14.03,0s10.45-.3,12.84-.3,12.69,6.12,12.69,6.12c0,0-4.03,4.18-8.06,4.18s-19.85,0-22.99-.75-3.73-24.63-3.73-24.63c0,0-.3-9.85,4.63-9.85s11.2-1.19,11.2-1.19l18.06-6.87s10.6-6.72,12.24-7.61,11.49-11.05,11.49-11.05c0,0,6.42-2.09,5.37-4.33s-7.76-2.39-7.76-2.39c0,0-14.03-4.18-19.26-4.18s-21.05-5.22-21.05-5.22c0,0-4.03-2.09-4.48-2.09s-2.84,2.24-2.84,2.24c0,0-5.37,10.3-3.58,13.14s8.94-10.66,12.39-11.2,14.78,3.28,12.09,3.73-23.14,12.24-24.03,14.33-.75,4.63-.75,4.63c0,0,32.69-16.57,37.62-15.97s-14.93,10.6-14.93,10.6c0,0-22.24,7.02-22.54,11.2s-1.04,5.67-.3,5.67,45.98-20,48.37-19.7-9.11,11.94-14.93,11.94-27.32,8.21-27.32,8.21l-6.42,3.28s3.88-.15,8.21.75"
      fill="none" stroke="#0391e5" stroke-width="3" stroke-miterlimit="10" stroke-linecap="round"
      pathLength="1000" stroke-dasharray="1000" stroke-dashoffset="1000" style="opacity:0"/>
  </g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1440"
    width="100%" height="100%" style="position:absolute;top:0;left:0;pointer-events:none">
    ${defs}${shapes}
  </svg>`;
}

// 手绘抖动感：在路径上叠加多条微偏移的短线模拟铅笔质感
// 通过 requestAnimationFrame 驱动 stroke-dashoffset 从1000→0
// 同时用 feTurbulence filter 给线条加手绘噪声
function buildPencilFilter(id, freq, numOctaves, scale) {
  return `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="${numOctaves}" result="noise"/>
    <feDisplacementMap in="SourceGraphic" in2="noise" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/>
  </filter>`;
}

function startDecor3Anim(el) {
  // 先注入 SVG（含 pencil filter defs）
  const pencilFilterDefs = `<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0">
    <defs>
      ${buildPencilFilter('pencil-star','0.04',4,2.8)}
      ${buildPencilFilter('pencil-flag','0.035',3,2.2)}
    </defs>
  </svg>`;
  el.innerHTML = pencilFilterDefs + buildDecor3SVG();

  const svg = el.querySelector('svg:not([style*="width:0"])');

  // 给路径加铅笔 filter
  const starlinePath = svg.querySelector('#starline3 path');
  const flaglinePath = svg.querySelector('#flagline3 path');
  if (starlinePath) starlinePath.setAttribute('filter','url(#pencil-star)');
  if (flaglinePath) flaglinePath.setAttribute('filter','url(#pencil-flag)');

  // 星星淡入动画（简单 fade，无弹动）
  function popStar(el3, delay) {
    return new Promise(res => {
      decorTimers.push(setTimeout(() => {
        const dur = 280 + Math.random() * 120;
        const t0 = performance.now();
        function frame(now) {
          const p = Math.min((now - t0) / dur, 1);
          el3.style.opacity = (p * 0.92).toFixed(2);
          if (p < 1) requestAnimationFrame(frame);
          else { el3.style.opacity = '0.92'; res(); }
        }
        requestAnimationFrame(frame);
      }, delay));
    });
  }

  // 路径手绘动画（dashoffset 1000→0，带抖动回调）
  function drawPath(pathEl, dur, delay) {
    return new Promise(res => {
      decorTimers.push(setTimeout(() => {
        pathEl.style.opacity = '1';
        pathEl.style.transition = 'none';
        pathEl.style.strokeDashoffset = '1000';

        // 手绘抖动：每隔一小段随机微调 stroke-width（铅笔轻重感）
        let jitterTimer = null;
        const sw = parseFloat(pathEl.getAttribute('stroke-width')) || 2;
        function jitterLoop() {
          const jw = sw + (Math.random() - 0.5) * sw * 0.4;
          pathEl.setAttribute('stroke-width', jw.toFixed(2));
          jitterTimer = decorTimers[decorTimers.push(setTimeout(jitterLoop, 60 + Math.random() * 60)) - 1];
        }
        jitterLoop();

        const t0 = performance.now();
        function frame(now) {
          const p = Math.min((now - t0) / dur, 1);
          // easeInOut + 末端稍快（手绘加速感）
          const ease = p < 0.5
            ? 2 * p * p
            : 1 - Math.pow(-2 * p + 2, 2) / 2;
          pathEl.style.strokeDashoffset = (1000 * (1 - ease)).toFixed(1);
          if (p < 1) decorRafId2 = requestAnimationFrame(frame);
          else {
            clearTimeout(jitterTimer);
            pathEl.setAttribute('stroke-width', sw);
            pathEl.style.strokeDashoffset = '0';
            res();
          }
        }
        decorRafId2 = requestAnimationFrame(frame);
      }, delay));
    });
  }

  // 执行序列 — 全部动画在 3.5 秒内完成后保持最终状态，不循环
  // 时间线（ms）：
  //   0        → 星星开始依次淡入（8颗 × 75ms = ~600ms）
  //   0        → starline 同时开始手绘（2000ms）
  //   2100     → flagline 开始手绘（1400ms，结束于 3500ms）
  async function runSequence() {
    const stars = Array.from(svg.querySelectorAll('[id^="star3-"]'));
    const shuffled = stars.slice().sort(() => Math.random() - 0.5);

    // 星星淡入（0~600ms，间隔75ms）
    shuffled.forEach((s, i) => popStar(s, i * 75));

    // starline 与星星同时开始（0ms，持续2000ms）
    drawPath(starlinePath, 2000, 0);

    // flagline 在 2100ms 开始（持续1400ms，结束于 3500ms）
    await new Promise(res => decorTimers.push(setTimeout(res, 2100)));
    await drawPath(flaglinePath, 1400, 0);
    // 动画播完后保持最终状态，不重置不循环
  }

  runSequence();
}

function startDecorAnim(idx) {
  stopDecorAnim();
  const el = document.querySelector('.layer-decor');
  el.style.opacity = '1';
  el.style.transition = 'none';
  el.style.transform = 'none';
  el.style.backgroundImage = 'none';

  if (idx === 0) {
    startDecor1Anim(el);
  } else if (idx === 1) {
    startDecor2Anim(el);
  } else if (idx === 2) {
    startDecor3Anim(el);
  }
}

function replayDecor() { startDecorAnim(activeTabIdx); }

// ════════════════════════════════════════════════
// 手写动画引擎
// ════════════════════════════════════════════════
const SCALE = 0.42, LH = 130, LISP = -4, BY = 80, LSP = 16, FS = 100;
const CW = 1080, CH = 1440, TT = CH * 0.745 + 35;
// Tab3 文字布局：主文字在条纹区纵向居中
// 文字块高 = 3行 × (LH+LISP)*SCALE + BY*SCALE ≈ 192px
const TEXT_BLOCK_H3 = 3 * (LH + LISP) * SCALE + BY * SCALE;
const STRIPE_MID_Y  = STRIPE_Y + STRIPE_H / 2;
const TT3           = Math.round(STRIPE_MID_Y - TEXT_BLOCK_H3 / 2);
// 文字底部 Y（用于 flagline 对齐）
const TEXT_BOTTOM_Y3 = TT3 + 2 * (LH + LISP) * SCALE + BY * SCALE + FS * SCALE * 0.3;
// Tab3 tag 文字：放在主文字底部到条纹底部之间，偏下，居中于左侧2/3
const TAG3_Y = Math.round(TEXT_BOTTOM_Y3 + (1440 - TEXT_BOTTOM_Y3) * 0.6);
const TAG_SCALE = 0.42, TAG_X = 188, TAG_Y = 295, TAG_LSP = -2;
const SW_MAIN = 2.88, SW_TAG = 5.0;
const TOTAL_DUR = 5000, JITTER_T = 2.5, JITTER_R = 0.8;
function rnd(r) { return (Math.random() * 2 - 1) * r; }

let otFont = null;
const fontStatus = document.getElementById('font-status');

opentype.load('./(造字工房薯条少年体-平面设计使用（含商用）)MFShuTiaoShaoNian-Regular.otf', function(err, font) {
  if (err) {
    fontStatus.textContent = '⚠️ 字体加载失败: ' + err.message;
    console.error(err);
    return;
  }
  otFont = font;
  fontStatus.textContent = '✓ 字体就绪';
  fontStatus.className = 'font-status ready';
  applyTabLayers(0);
  window._sc = TABS[0].textColor;
  applyText();
});

function splitSubs(d) { return d.split(/(?=M)/).filter(s => s.trim()); }

let curChars = [];
let curLines = null, curTag = null;

function getGlyph(ch) {
  return { font: otFont, g: otFont.charToGlyph(ch) };
}

function buildSVG(lines, tagText, color, textTop, layoutZone, tagConfig) {
  // layoutZone: { x, w } 定义主文字的可用横向区域，默认全宽居中
  // tagConfig: { y, x } 覆盖 tag 文字的 baseline Y 和起始 X
  if (!otFont) return null;
  color = color || window._sc || '#1a1a1a';
  const baseTop = (textTop !== undefined) ? textTop : TT;
  const zoneX = layoutZone ? layoutZone.x : 0;
  const zoneW = layoutZone ? layoutZone.w : CW;
  let parts = [], chars = [], ci = 0;

  function addChar(ch, canvasX, canvasY, scale, sw) {
    const { font, g } = getGlyph(ch);
    const adv = g.advanceWidth * (FS / font.unitsPerEm);
    const fullD = g.getPath(0, 0, FS).toPathData(3);
    const subs = splitSubs(fullD);
    subs.forEach((subD, si) => {
      parts.push(
        '<path id="ch' + ci + '-s' + si + '" d="' + subD + '"' +
        ' transform="translate(' + canvasX.toFixed(2) + ',' + canvasY.toFixed(2) + ') scale(' + scale + ')"' +
        ' fill="none" stroke="' + color + '" stroke-width="' + sw + '"' +
        ' stroke-linecap="round" stroke-linejoin="round"' +
        ' pathLength="1000" stroke-dasharray="1000" stroke-dashoffset="1000"/>'
      );
    });
    const origTr = 'translate(' + canvasX.toFixed(2) + ',' + canvasY.toFixed(2) + ') scale(' + scale + ')';
    parts.push(
      '<path id="ch' + ci + '-fill" d="' + fullD + '"' +
      ' transform="' + origTr + '" data-orig-transform="' + origTr + '"' +
      ' fill="' + color + '" fill-rule="evenodd" stroke="none" style="visibility:hidden"/>'
    );
    chars.push({ id: 'ch' + ci, n: subs.length, sw });
    ci++;
    return adv * scale;
  }

  // tag 文字：Tab3 时纵向移到条纹区底部，横向居中于左侧2/3；其余 tab 保持原位
  const useTagY = tagConfig ? tagConfig.y : TAG_Y;
  const useTagZoneX = tagConfig ? tagConfig.zoneX : 0;
  const useTagZoneW = tagConfig ? tagConfig.zoneW : CW;
  // 计算 tag 整体宽度，用于居中
  const tagTotalW = [...tagText].reduce((sum, ch) => {
    const { font, g } = getGlyph(ch);
    return sum + (g.advanceWidth * (FS / font.unitsPerEm) + TAG_LSP) * TAG_SCALE;
  }, 0);
  let tx = tagConfig ? useTagZoneX + (useTagZoneW - tagTotalW) / 2 : TAG_X;
  for (const ch of tagText) {
    const { font, g } = getGlyph(ch);
    const adv = g.advanceWidth * (FS / font.unitsPerEm);
    addChar(ch, tx, useTagY, TAG_SCALE, SW_TAG);
    tx += (adv + TAG_LSP) * TAG_SCALE;
  }

  lines.forEach((line, li) => {
    const lc = [...line].map(c => {
      const { font, g } = getGlyph(c);
      return { c, adv: g.advanceWidth * (FS / font.unitsPerEm) };
    });
    const lw = (lc.reduce((s, c) => s + c.adv, 0) + LSP * (lc.length - 1)) * SCALE;
    const sx = zoneX + (zoneW - lw) / 2;
    const baseY = baseTop + li * (LH + LISP) * SCALE + BY * SCALE;
    let x = sx;
    lc.forEach(({ c, adv }) => {
      addChar(c, x, baseY, SCALE, SW_MAIN);
      x += (adv + LSP) * SCALE;
    });
  });

  return { html: parts.join('\n'), chars };
}

/**
 * 将一段连续文字（无换行）按自然语义拆分成 3 行。
 * 策略：
 *   1. 优先在标点后断行（绝不破坏标点停顿）
 *   2. 无标点时，用"安全切点"：检测切点前后是否可能断开词组，
 *      优先选"安全结尾字"之后、"安全起始字"之前的位置
 */
function autoSplit3Lines(text) {
  const n = text.length;
  if (n === 0) return ['', '', ''];

  // ── 标点断点 ──
  const breakChars = new Set(['，', '。', '！', '？', '；', '…', '、', ' ', '\u3000', ',', '.', '!', '?', ';']);
  const bps = [];
  for (let i = 0; i < n - 1; i++) {
    if (breakChars.has(text[i])) bps.push(i + 1);
  }

  // 找离 idealPos 最近的断点
  function nearestBP(list, idealPos) {
    let best = -1, bestDist = Infinity;
    for (const p of list) {
      const d = Math.abs(p - idealPos);
      if (d < bestDist) { bestDist = d; best = p; }
    }
    return best;
  }

  // 安全切点：在 idealPos 附近选词组边界最友好的位置
  function safeCut(idealPos, from, to) {
    // 切在这些字"之后"比较自然（常见词尾字）
    const safeEnds   = new Set('的地得了着过来去把被以而且但和与或就也都是有没在先步里外上下前后间');
    // 切在这些字"之前"比较自然（常见词头字）
    const safeStarts = new Set('是有在就会能想让与和但而且当那这它他她我你一每各种所些');
    const isCJK = c => c && c >= '\u4e00' && c <= '\u9fff';
    const win = Math.max(2, Math.round((to - from) * 0.3));
    let bestPos = idealPos, bestScore = Infinity;
    for (let p = Math.max(from + 1, idealPos - win);
             p <= Math.min(to - 1, idealPos + win); p++) {
      let score = Math.abs(p - idealPos);
      const lc = text[p - 1] || '';
      const rc = text[p]     || '';
      if (safeEnds.has(lc))    score -= 2.0;
      if (safeStarts.has(rc))  score -= 1.5;
      if (isCJK(lc) && isCJK(rc)) score += 0.5;
      if (score < bestScore) { bestScore = score; bestPos = p; }
    }
    return bestPos;
  }

  let cut1 = -1, cut2 = -1;

  if (bps.length >= 2) {
    // ── 有 ≥2 个标点断点：两刀都走标点 ──
    cut1 = nearestBP(bps, Math.round(n / 3));
    const bps2 = bps.filter(p => p > cut1);
    if (bps2.length > 0) cut2 = nearestBP(bps2, cut1 + Math.round((n - cut1) / 2));

  } else if (bps.length === 1) {
    // ── 只有 1 个标点断点 ──
    const bp = bps[0];
    if (bp <= Math.round(n * 2 / 3)) {
      // 断点靠前 2/3：用作 cut1，cut2 用安全切点
      cut1 = bp;
      cut2 = safeCut(cut1 + Math.round((n - cut1) / 2), cut1, n);
    } else {
      // 断点靠后：用作 cut2，cut1 用安全切点
      cut2 = bp;
      cut1 = safeCut(Math.round(n / 3), 0, cut2);
    }

  } else {
    // ── 无标点：两刀都用安全切点 ──
    cut1 = safeCut(Math.round(n / 3), 0, n);
    cut2 = safeCut(Math.round(n * 2 / 3), cut1, n);
  }

  // 兜底边界
  if (!cut1 || cut1 <= 0) cut1 = Math.round(n / 3);
  if (!cut2 || cut2 <= cut1) cut2 = cut1 + Math.round((n - cut1) / 2);
  cut1 = Math.max(1, Math.min(cut1, n - 2));
  cut2 = Math.max(cut1 + 1, Math.min(cut2, n - 1));

  return [
    text.slice(0, cut1).trim(),
    text.slice(cut1, cut2).trim(),
    text.slice(cut2).trim(),
  ].filter(l => l.length > 0);
}

function applyText() {
  if (!otFont) { alert('字体尚未加载'); return; }
  const rawValue = document.getElementById('big-text').value;
  const rawLines = rawValue.split('\n').map(l => l.trim()).filter(Boolean);

  // 如果用户只输入了一行（不含换行），自动拆成 3 行
  let lines;
  if (rawLines.length === 1) {
    lines = autoSplit3Lines(rawLines[0]);
  } else {
    lines = rawLines;
  }
  const tagText = (document.getElementById('tag-text').value || '').trim();
  const color = window._sc || TABS[activeTabIdx].textColor;
  const tab3Zone = activeTabIdx === 2 ? { x: 0, w: Math.round(CW * 2/3) } : undefined;
  const tab3Tag  = activeTabIdx === 2 ? { y: TAG3_Y, zoneX: 0, zoneW: Math.round(CW * 2/3) } : undefined;
  const res = buildSVG(lines, tagText, color, activeTabIdx === 2 ? TT3 : undefined, tab3Zone, tab3Tag);
  if (!res) return;
  curLines = lines; curTag = tagText; curChars = res.chars;
  document.getElementById('writing-svg').innerHTML = res.html;
  resetWriting();
  setTimeout(runWriting, 60);
}

let wTimers = [];

function resetWriting() {
  wTimers.forEach(clearTimeout);
  wTimers = [];
  const color = window._sc || TABS[activeTabIdx].textColor;
  curChars.forEach(c => {
    for (let si = 0; si < c.n; si++) {
      const p = document.getElementById(c.id + '-s' + si);
      if (p) {
        p.style.transition = 'none';
        p.style.opacity = '1';
        p.style.strokeDashoffset = '1000';
        p.setAttribute('stroke', color);
      }
    }
    const fp = document.getElementById(c.id + '-fill');
    if (fp) {
      fp.style.visibility = 'hidden';
      const d = fp.getAttribute('data-orig-transform');
      if (d) fp.setAttribute('transform', d);
    }
  });
}

function runWriting() {
  resetWriting();
  const totalStrokes = curChars.reduce((s, c) => s + c.n, 0);
  if (!totalStrokes) return;
  const perStroke = TOTAL_DUR / totalStrokes;
  const animDur = perStroke * 0.85;
  const color = window._sc || TABS[activeTabIdx].textColor;
  let t = 80;
  curChars.forEach(c => {
    const charStart = t;
    for (let si = 0; si < c.n; si++) {
      const pid = c.id + '-s' + si;
      const delay = t;
      const tid = setTimeout(() => {
        const p = document.getElementById(pid);
        if (!p) return;
        p.setAttribute('stroke', color);
        p.style.transition = 'none';
        p.style.strokeDashoffset = '1000';
        requestAnimationFrame(() => requestAnimationFrame(() => {
          p.style.transition = 'stroke-dashoffset ' + animDur.toFixed(0) + 'ms cubic-bezier(0.4,0,0.2,1)';
          p.style.strokeDashoffset = '0';
        }));
      }, delay);
      wTimers.push(tid);
      t += perStroke;
    }
    const fillDelay = charStart + c.n * perStroke + 20;
    const jx = rnd(JITTER_T), jy = rnd(JITTER_T), jr = rnd(JITTER_R);
    const tid2 = setTimeout(() => {
      const fp = document.getElementById(c.id + '-fill');
      if (fp) {
        fp.setAttribute('fill', color);
        fp.style.visibility = 'visible';
        const orig = fp.getAttribute('transform') || '';
        fp.setAttribute('transform', orig + ' translate(' + jx.toFixed(2) + ',' + jy.toFixed(2) + ') rotate(' + jr.toFixed(2) + ')');
      }
      for (let si = 0; si < c.n; si++) {
        const p = document.getElementById(c.id + '-s' + si);
        if (p) { p.style.transition = 'opacity 80ms ease-out'; p.style.opacity = '0'; }
      }
    }, fillDelay);
    wTimers.push(tid2);
  });
}

function replayWriting() {
  const lines = curLines || document.getElementById('big-text').value.split('\n').map(l => l.trim()).filter(Boolean);
  const tagText = curTag || (document.getElementById('tag-text').value || '').trim();
  const color = window._sc || TABS[activeTabIdx].textColor;
  if (otFont) {
    const tab3Zone = activeTabIdx === 2 ? { x: 0, w: Math.round(CW * 2/3) } : undefined;
    const tab3Tag  = activeTabIdx === 2 ? { y: TAG3_Y, zoneX: 0, zoneW: Math.round(CW * 2/3) } : undefined;
    const res = buildSVG(lines, tagText, color, activeTabIdx === 2 ? TT3 : undefined, tab3Zone, tab3Tag);
    if (res) { curChars = res.chars; document.getElementById('writing-svg').innerHTML = res.html; }
  }
  resetWriting();
  setTimeout(runWriting, 80);
  replayDecor();
}

// ════════════════════════════════════════════════
// 初始化
// ════════════════════════════════════════════════
// module 脚本是 deferred，DOMContentLoaded 已触发，直接初始化
buildTabBar();
applyTabLayers(0);
document.getElementById('btn-apply').addEventListener('click', applyText);
document.getElementById('btn-replay').addEventListener('click', replayWriting);


