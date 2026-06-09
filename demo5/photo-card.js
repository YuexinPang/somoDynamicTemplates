// ── 居中缩放 ──────────────────────────────────────────
const CARD_W = 1080, CARD_H = 1440;
function rescale() {
  const stage  = document.getElementById('stage');
  const scaler = document.getElementById('scaler');
  const s = Math.min((stage.clientWidth - 32) / CARD_W, (stage.clientHeight - 32) / CARD_H);
  const mx = (CARD_W * s - CARD_W) / 2;
  const my = (CARD_H * s - CARD_H) / 2;
  scaler.style.transform = `scale(${s})`;
  scaler.style.margin = `${my}px ${mx}px`;
}
window.addEventListener('resize', rescale);
rescale();

// ── 底图管理 ──────────────────────────────────────────
const textures = [
  { src: '单框纸2.jpg', url: '单框纸2.jpg', name: '蓝色' },
  { src: '单框纸.jpg',  url: '单框纸.jpg',  name: '棕色' },
  { src: '单框纸3.jpg', url: '单框纸3.jpg', name: '墨绿' },
  { src: '单框纸4.jpg', url: '单框纸4.jpg', name: '砖红' },
];
let currentTexIdx = 0;

const texGrid = document.getElementById('texGrid');
const addBtn  = document.querySelector('.tex-add');

function renderTexGrid() {
  // 清空，保留"添加"格子
  texGrid.innerHTML = '';

  textures.forEach((t, i) => {
    const div = document.createElement('div');
    div.className = 'tex-thumb' + (i === currentTexIdx ? ' on' : '');
    div.innerHTML = `<img src="${t.url}" alt="${t.name}">
      <button class="del-btn" data-i="${i}">✕</button>`;
    div.addEventListener('click', () => selectTexture(i));
    div.querySelector('.del-btn').addEventListener('click', e => {
      e.stopPropagation();
      textures.splice(parseInt(e.target.dataset.i), 1);
      if (currentTexIdx >= textures.length) currentTexIdx = Math.max(0, textures.length - 1);
      if (textures.length > 0) applyTexture(currentTexIdx);
      renderTexGrid();
    });
    texGrid.appendChild(div);
  });

  // 添加格子
  const addDiv = document.createElement('div');
  addDiv.className = 'tex-add';
  addDiv.innerHTML = `<input type="file" id="fileTexAdd" accept="image/*" multiple>＋<span>添加</span>`;
  addDiv.querySelector('input').addEventListener('change', onAddTextures);
  texGrid.appendChild(addDiv);
}

function selectTexture(i) {
  currentTexIdx = i;
  applyTexture(i);
  renderTexGrid();
}

function applyTexture(i) {
  if (!textures[i]) return;
  const img = document.getElementById('bgImg');
  img.src = textures[i].url;
  // 图片加载完成后取色
  const src = textures[i].url;
  const probe = new Image();
  probe.crossOrigin = 'anonymous';
  probe.onload = () => extractAndApplyColor(probe);
  probe.onerror = () => {}; // 跨域失败时保持现有颜色
  probe.src = src;
}

/**
 * 从底图下方文字区域取平均色，加深后应用到三行文字
 * 取色区域：图片下 1/3 区域（对应文字所在的纸面）
 */
function extractAndApplyColor(imgEl) {
  try {
    const canvas = document.createElement('canvas');
    // 缩小取色，提升性能
    const SW = 120, SH = 160;
    canvas.width = SW; canvas.height = SH;
    const ctx = canvas.getContext('2d');

    // 只取图片下方 30% 区域（文字区对应的纸面）
    const srcY = imgEl.naturalHeight * 0.58;
    const srcH = imgEl.naturalHeight * 0.30;
    ctx.drawImage(imgEl, 0, srcY, imgEl.naturalWidth, srcH, 0, 0, SW, SH);

    const data = ctx.getImageData(0, 0, SW, SH).data;
    let r = 0, g = 0, b = 0, count = 0;
    for (let i = 0; i < data.length; i += 4) {
      r += data[i]; g += data[i+1]; b += data[i+2]; count++;
    }
    r = Math.round(r / count);
    g = Math.round(g / count);
    b = Math.round(b / count);

    // 加深：把 HSL 的 L 值降低 35%，S 提高一点让颜色更饱和
    const [h, s, l] = rgbToHsl(r, g, b);
    const textL  = Math.max(0, l - 0.22);   // 加深 22%（偏灰）
    const textS  = Math.min(1, s * 1.05);    // 饱和度微提
    const [tr, tg, tb] = hslToRgb(h, textS, textL);

    const textColor = `rgb(${tr},${tg},${tb})`;
    ['dTime','dMain','dSub'].forEach(id => {
      document.getElementById(id).style.color = textColor;
    });
  } catch(e) {
    // canvas 跨域时 getImageData 会抛异常，静默处理
  }
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r,g,b), min = Math.min(r,g,b);
  let h, s, l = (max+min)/2;
  if (max === min) { h = s = 0; }
  else {
    const d = max - min;
    s = l > 0.5 ? d/(2-max-min) : d/(max+min);
    switch(max) {
      case r: h = ((g-b)/d + (g<b?6:0))/6; break;
      case g: h = ((b-r)/d + 2)/6; break;
      case b: h = ((r-g)/d + 4)/6; break;
    }
  }
  return [h, s, l];
}

function hslToRgb(h, s, l) {
  let r, g, b;
  if (s === 0) { r = g = b = l; }
  else {
    const q = l < 0.5 ? l*(1+s) : l+s-l*s;
    const p = 2*l-q;
    const hue2rgb = (p,q,t) => {
      if (t<0) t+=1; if (t>1) t-=1;
      if (t<1/6) return p+(q-p)*6*t;
      if (t<1/2) return q;
      if (t<2/3) return p+(q-p)*(2/3-t)*6;
      return p;
    };
    r = hue2rgb(p,q,h+1/3);
    g = hue2rgb(p,q,h);
    b = hue2rgb(p,q,h-1/3);
  }
  return [Math.round(r*255), Math.round(g*255), Math.round(b*255)];
}

function onAddTextures(e) {
  Array.from(e.target.files).forEach(f => {
    const url = URL.createObjectURL(f);
    textures.push({ src: url, url, name: f.name });
  });
  currentTexIdx = textures.length - 1;
  applyTexture(currentTexIdx);
  renderTexGrid();
}

// 随机切换
document.getElementById('btnRandom').addEventListener('click', () => {
  if (textures.length <= 1) return;
  let next;
  do { next = Math.floor(Math.random() * textures.length); } while (next === currentTexIdx && textures.length > 1);
  selectTexture(next);
});

renderTexGrid();

// 初始取色（页面底图加载完后自动取色）
window.addEventListener('load', () => {
  const initImg = document.getElementById('bgImg');
  const doColor = () => extractAndApplyColor(initImg);
  initImg.complete ? doColor() : initImg.addEventListener('load', doColor, { once: true });
});

// ── 照片上传（两个入口：左侧控件 + 卡片内空框） ────────
function setPhoto(file) {
  if (!file || !file.type.startsWith('image/')) return;
  const url = URL.createObjectURL(file);
  const img  = document.getElementById('photoImg');
  const slot = document.getElementById('photoSlot');

  img.src = url;
  img.style.display = 'block';
  slot.classList.remove('empty');
  slot.querySelector('.slot-hint') && (slot.querySelector('.slot-hint').remove());

  // 左侧控件状态更新
  document.querySelector('#upPhoto .uico').textContent = '✅';
  document.getElementById('photoLabel').textContent = file.name;

  // 点击已有照片可替换
  slot.onclick = () => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = ev => setPhoto(ev.target.files[0]);
    inp.click();
  };
}

document.getElementById('filePhoto').addEventListener('change', e => setPhoto(e.target.files[0]));
document.getElementById('filePhotoSlot').addEventListener('change', e => setPhoto(e.target.files[0]));

// 左侧拖拽
const upz = document.getElementById('upPhoto');
upz.addEventListener('dragover',  e => { e.preventDefault(); upz.style.borderColor = '#3a6e8a'; });
upz.addEventListener('dragleave', () => { upz.style.borderColor = ''; });
upz.addEventListener('drop', e => {
  e.preventDefault(); upz.style.borderColor = '';
  setPhoto(e.dataTransfer.files[0]);
});

// ── 打字机 ────────────────────────────────────────────
var typeSpeed = 120, busy = false;
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function typeInto(el, text, spd) {
  el.innerHTML = '';
  for (const ch of text) {
    el.appendChild(document.createTextNode(ch));
    await sleep(spd);
  }
}

async function runAnim() {
  if (busy) return;
  busy = true;
  ['dTime','dMain','dSub'].forEach(id => { document.getElementById(id).innerHTML = ''; });
  await sleep(400);
  await typeInto(document.getElementById('dTime'), document.getElementById('iTime').value || '', typeSpeed);
  await sleep(250);
  await typeInto(document.getElementById('dMain'), document.getElementById('iMain').value || '', typeSpeed);
  await sleep(200);
  await typeInto(document.getElementById('dSub'),  document.getElementById('iSub').value  || '', typeSpeed);
  busy = false;
}

// 输入框实时同步到卡片
document.getElementById('iTime').addEventListener('input', e => {
  document.getElementById('dTime').textContent = e.target.value;
});
document.getElementById('iMain').addEventListener('input', e => {
  document.getElementById('dMain').textContent = e.target.value;
});
document.getElementById('iSub').addEventListener('input', e => {
  document.getElementById('dSub').textContent = e.target.value;
});

document.getElementById('sSpeed').addEventListener('input', e => {
  const v = parseInt(e.target.value);
  document.getElementById('sNum').textContent = v;
  typeSpeed = Math.round(220 - v);
});
document.getElementById('btnPlay').addEventListener('click', () => { busy = false; runAnim(); });

// ── 导出 ──────────────────────────────────────────────
document.getElementById('btnExport').addEventListener('click', async () => {
  const btn = document.getElementById('btnExport');
  const note = document.getElementById('expNote');
  btn.textContent = '⏳ 渲染中...'; btn.disabled = true;
  note.textContent = '正在生成，请稍候...';
  try {
    if (!window.html2canvas) {
      await new Promise((ok, err) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js';
        s.onload = ok; s.onerror = err;
        document.head.appendChild(s);
      });
    }
    const canvas = await html2canvas(document.getElementById('card'), {
      width: CARD_W, height: CARD_H, scale: 2,
      useCORS: true, allowTaint: true, backgroundColor: null, logging: false,
    });
    const a = document.createElement('a');
    a.download = `photo-card-${Date.now()}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
    note.textContent = '✓ 导出成功';
  } catch { note.textContent = '导出失败，请截图保存'; }
  btn.textContent = '⬇ 导出 PNG'; btn.disabled = false;
});

// ── 自动时间 ──────────────────────────────────────────
function getCurrentTimeStr() {
  const now = new Date();
  let h = now.getHours();
  const m = String(now.getMinutes()).padStart(2, '0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${String(h).padStart(2, '0')}:${m}${ampm}`;
}

function applyAutoTime() {
  document.getElementById('iTime').value = getCurrentTimeStr();
  // 不直接写卡片 DOM，让动画来渲染
}

document.getElementById('btnAutoTime').addEventListener('click', applyAutoTime);

// ── 天气代码映射（Open-Meteo WMO codes） ──────────────
const WMO = {
  0:  'CLEAR SKY',
  1:  'MAINLY CLEAR', 2: 'PARTLY CLOUDY', 3: 'OVERCAST',
  45: 'FOGGY', 48: 'FOGGY',
  51: 'LIGHT DRIZZLE', 53: 'DRIZZLE', 55: 'HEAVY DRIZZLE',
  61: 'LIGHT RAIN', 63: 'RAIN', 65: 'HEAVY RAIN',
  71: 'LIGHT SNOW', 73: 'SNOW', 75: 'HEAVY SNOW',
  77: 'SNOW GRAINS',
  80: 'LIGHT SHOWERS', 81: 'SHOWERS', 82: 'HEAVY SHOWERS',
  85: 'SNOW SHOWERS', 86: 'HEAVY SNOW SHOWERS',
  95: 'THUNDERSTORM', 96: 'THUNDERSTORM', 99: 'THUNDERSTORM',
};

function setWeatherStatus(msg) {
  document.getElementById('weatherStatus').textContent = msg;
}

async function fetchWeather(lat, lon) {
  setWeatherStatus('获取天气中…');
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=weathercode&timezone=auto`;
    const res  = await fetch(url);
    const json = await res.json();
    const code = json?.current?.weathercode ?? 2;
    const desc = WMO[code] ?? 'PARTLY CLOUDY';
    document.getElementById('iSub').value = desc;
    setWeatherStatus(`已获取（代码 ${code}）`);
  } catch {
    document.getElementById('iSub').value = 'PARTLY CLOUDY';
    setWeatherStatus('天气获取失败，请手动输入');
  }
  // 返回 resolved Promise 供调用方 .then()
}

document.getElementById('btnAutoWeather').addEventListener('click', () => {
  if (!navigator.geolocation) {
    setWeatherStatus('浏览器不支持定位');
    return;
  }
  setWeatherStatus('定位中…');
  navigator.geolocation.getCurrentPosition(
    pos => fetchWeather(pos.coords.latitude, pos.coords.longitude),
    err => {
      const msg = err.code === 1 ? '已拒绝定位权限' :
                  err.code === 2 ? '无法获取位置'   : '定位超时';
      setWeatherStatus(msg + '，请手动输入');
    },
    { timeout: 8000 }
  );
  // 手动触发不自动播动画，用户按「重新播放」即可
});

// ── 初始化：先拿时间+天气，全部就绪后再播动画 ────────
window.addEventListener('load', () => {
  // 1. 先清空卡片三行（确保动画前没有文字）
  ['dTime','dMain','dSub'].forEach(id => {
    document.getElementById(id).textContent = '';
  });

  // 2. 填时间 input
  applyAutoTime();

  // 3. 获取天气，完成后播动画
  const startAnim = () => setTimeout(runAnim, 300);

  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      pos => { fetchWeather(pos.coords.latitude, pos.coords.longitude).then(startAnim); },
      () => {
        document.getElementById('iSub').value = 'PARTLY CLOUDY';
        startAnim();
      },
      { timeout: 5000 }
    );
  } else {
    document.getElementById('iSub').value = 'PARTLY CLOUDY';
    startAnim();
  }
});