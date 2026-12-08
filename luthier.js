/* ============================================================================
 *  Acoustic Fretboard Studio · Luthier Edition 交互增强控制器
 *
 *  非侵入式挂接在 window.__gft / boardSvg / homeIntro 之上：
 *    1) 主页真实扫弦试弹（划过琴弦触发真实木吉他 .mp3 采样 + 音孔声波）
 *    2) 入场 E 大调轻琶音 + 「↺ 收镜回主页」平滑倒放收镜动画
 *    3) 顶栏四模式直切导航 + 暖纸/暗夜录音棚主题切换 + 滑出式数据抽屉
 *    4) 真实五环音孔 HUD 同步（活倒计时弧环 / 点击音孔重播 / X-Ray 掌握度环）
 *    5) 拨弦即起振（包裹 audio.play / playChord 自动触发 60fps 阻尼驻波弦颤）
 *    6) 推轨镜头芯片（0-5 特写 / 0-12+音孔 / 高把位）+ 可拖黄铜音量旋钮
 *    7) 按住 Tab 或点击拨杆开启「暗黑录音棚 × 指板 X-Ray 记忆光谱透视」
 * ========================================================================== */

(function initLuthierUI() {
  'use strict';

  const OPEN_MIDI = { 6: 40, 5: 45, 4: 50, 3: 55, 2: 59, 1: 64 };
  const OPEN_NAME = { 6: 'E2', 5: 'A2', 4: 'D3', 3: 'G3', 2: 'B3', 1: 'e4' };
  const MODE_BOARD_ID = {
    note: 'fretboard',
    pos: 'posFretboard',
    chord: 'chordFretboard',
    interval: 'intervalFretboard',
  };

  let xrayLatched = false;
  let xrayTabHeld = false;
  let xrayDemoMode = false;
  let camBeforeXRay = 'stage';

  function gft() { return window.__gft || null; }
  function curMode() {
    const g = gft();
    return (g && g.store && g.store.settings && g.store.settings.mode) || 'note';
  }
  function activeBoardId() { return MODE_BOARD_ID[curMode()] || 'fretboard'; }
  function isModalOpen() {
    return !!document.querySelector('.modal:not([hidden])');
  }

  /* ------------------------------------------------------------------
   *  1) 主题切换（暗夜聚光舞台 <-> 暖纸工坊）+ GPU View Transitions 双层编排
   *     · 暗夜 → 暖纸（方案 2「破云丁达尔 · 多向棱镜交叉光束 + 光学顶层特效」）：
   *       从高空 3 处云隙源头多角度发散交错，6 批真实光束 100% 射穿全屏残暗，
   *       叠加独立无遮罩 60fps 顶层光学 Canvas：
   *         (1) 劈落光刃锋面 + 焦糖琥珀/光学青蓝棱镜色散彩边
   *         (2) 交叉光束真实数学交点星爆十字闪 + 宽银幕光学眩光条 + 六边形光斑
   *         (3) 残暗黑菱块「碎界黑金碎晶 + 焦糖铜箔」高反差汽化微粒
   *         (5) 660ms 对称呼吸节奏（与入夜 680ms 呼应）
   *     · 暖纸 → 暗夜：「动态流变液态弧线」64 点反向旋转多谐波浪弧，扩张全程峰谷交替变幻，
   *       高对比清晰边界 + 夜幕内部星芒点缀
   *     · 底层按需懒换肤：切帧瞬间只更新当前可见的 1 个视图，其余隐藏模式空闲静默补齐
   * ------------------------------------------------------------------ */
  let activeThemeVT = null;
  let themeFxSeq = 0;
  let dawnPatternIdx = 0;
  let dawnVfxRaf = 0;
  let themeSwitchBusy = false;
  let themeSwitchCooldownUntil = 0;
  let themeCooldownReleaseTimer = 0;
  let themeLockWatchdog = 0;
  let themeBgSyncTimer = 0;
  let themeAudioTimers = [];
  let cachedDawnCanvas = null;

  function setThemeToggleCooling(cooling) {
    ['btnNightToggle', 'homeNightPill'].forEach((id) => {
      const btn = document.getElementById(id);
      if (!btn) return;
      btn.classList.toggle('is-theme-cooling', !!cooling);
      if (cooling) btn.setAttribute('aria-busy', 'true');
      else btn.removeAttribute('aria-busy');
    });
  }

  function clearThemeAudioTimers() {
    while (themeAudioTimers.length) {
      clearTimeout(themeAudioTimers.pop());
    }
  }

  /* 3 套非对称破云丁达尔多源放射编排（仅 3 层 conic-gradient，零全屏淡入偷懒）：
     · 源 A（右上）与源 B（左上）各自发出 10+9 道互不重叠的交叉扇形光锥（覆盖第 1–5 批）
     · 源 C（天顶）把 92°–268° 全视场无缝切分为 18 道宽窄不一的扇形光束，分配至第 3/4/5/6 批，
       保证每一寸残暗都被真实扇形光束逐一射穿至 100% 满屏覆盖！ */
  const DAWN_TYNDALL_PRESETS = [
    {
      a: '78% -34%',
      b: '19% -38%',
      c: '48% -46%',
      /* 每条为 [startDeg, endDeg, batchIndex(1..6)]，同源内角度互不重叠 */
      raysA: [
        [124, 134, 4], [140, 149, 3], [151, 156.8, 2], [161, 171, 3],
        [176, 179.4, 2], [184, 193, 4], [197, 200.4, 1], [206, 216, 3],
        [221, 226.2, 2], [231, 241, 4], [244, 255, 5],
      ],
      raysB: [
        [108, 118, 5], [120, 126, 4], [128, 133.5, 2], [137, 143, 3],
        [145, 147.8, 1], [153, 163, 3], [168, 177, 4], [181, 190, 3],
        [195, 199.6, 2], [204, 214, 4],
      ],
      /* 源 C 连续无缝覆盖 92°..268°（18 个不规则扇形光束，按第 3/4/5/6 批分批射满全部残暗） */
      cSplits: [92, 105, 116, 125, 135, 144, 154, 163, 172, 180, 189, 199, 208, 217, 227, 236, 246, 256, 268],
      cBatches: [5,  4,   6,   3,   5,   4,   6,   3,   5,   4,   6,   3,   5,   4,   6,   4,   5,   6],
    },
    {
      a: '71% -36%',
      b: '27% -34%',
      c: '53% -48%',
      raysA: [
        [118, 128, 5], [132, 141, 4], [146, 155, 3], [157, 161.2, 2],
        [168, 178, 3], [185, 189.6, 2], [195, 204, 4], [210, 213.2, 1],
        [218, 227, 3], [230, 234.8, 2], [239, 251, 4],
      ],
      raysB: [
        [112, 122, 4], [126, 136, 3], [142, 145.2, 1], [150, 159, 4],
        [162, 171, 3], [175, 179.5, 2], [184, 193, 3], [197, 204, 5],
        [206, 211.2, 2], [216, 228, 4],
      ],
      cSplits: [92, 104, 114, 124, 134, 143, 152, 162, 171, 181, 190, 199, 209, 219, 228, 238, 248, 258, 268],
      cBatches: [6,  5,   4,   6,   3,   5,   4,   6,   3,   5,   4,   6,   3,   4,   5,   6,   4,   5],
    },
    {
      a: '81% -32%',
      b: '17% -40%',
      c: '46% -44%',
      raysA: [
        [126, 136, 4], [141, 146.8, 2], [152, 161, 3], [167, 171.2, 2],
        [176, 186, 3], [191, 194.2, 1], [199, 208, 4], [213, 218.2, 2],
        [222, 232, 3], [236, 246, 4], [248, 258, 5],
      ],
      raysB: [
        [106, 116, 5], [118, 124, 4], [126, 131.6, 2], [135, 144, 3],
        [147, 150.0, 1], [155, 164, 3], [169, 179, 4], [185, 189.4, 2],
        [194, 203, 3], [208, 219, 4],
      ],
      cSplits: [92, 106, 117, 127, 137, 146, 155, 165, 174, 183, 193, 202, 211, 221, 231, 241, 250, 259, 268],
      cBatches: [5,  6,   4,   5,   3,   6,   4,   5,   3,   6,   4,   3,   5,   6,   4,   5,   4,   6],
    },
  ];

  /* 离散单源多批扇形光束：同一源头所有批次合并为 1 条 conic-gradient，GPU 仅需 1 次采样 */
  function buildDiscreteConicLayer(origin, rays, feather = 0.72) {
    const sorted = rays.slice().sort((x, y) => x[0] - y[0]);
    const stops = ['transparent 0deg'];
    sorted.forEach(([a0, a1, batch]) => {
      const f = Math.min(feather, (a1 - a0) * 0.25);
      const col = `rgba(0,0,0,var(--dawn-b${batch}))`;
      stops.push(
        `transparent ${(a0 - f).toFixed(2)}deg`,
        `${col} ${(a0 + f * 0.35).toFixed(2)}deg`,
        `${col} ${(a1 - f * 0.35).toFixed(2)}deg`,
        `transparent ${(a1 + f).toFixed(2)}deg`
      );
    });
    stops.push('transparent 360deg');
    return `conic-gradient(from 0deg at ${origin}, ${stops.join(', ')})`;
  }

  /* 无缝分区天顶光束：相邻扇区直接按各自批次色值羽化衔接，全部批次就绪时自然合为 100% 零缝实心 */
  function buildPartitionConicLayer(origin, splits, batches, feather = 0.65) {
    const stops = ['transparent 0deg', `transparent ${(splits[0] - feather).toFixed(2)}deg`];
    for (let i = 0; i < batches.length; i++) {
      const a0 = splits[i];
      const a1 = splits[i + 1];
      const col = `rgba(0,0,0,var(--dawn-b${batches[i]}))`;
      const f0 = i === 0 ? feather * 0.4 : feather;
      const f1 = i === batches.length - 1 ? feather * 0.4 : feather;
      stops.push(
        `${col} ${(a0 + f0).toFixed(2)}deg`,
        `${col} ${(a1 - f1).toFixed(2)}deg`
      );
    }
    stops.push(`transparent ${(splits[splits.length - 1] + feather).toFixed(2)}deg`, 'transparent 360deg');
    return `conic-gradient(from 0deg at ${origin}, ${stops.join(', ')})`;
  }

  function applyDawnTyndallMaskCSS(presetIdx) {
    let st = document.getElementById('dawnVtMaskStyle');
    if (!st) {
      st = document.createElement('style');
      st.id = 'dawnVtMaskStyle';
      document.head.appendChild(st);
    }
    const p = DAWN_TYNDALL_PRESETS[presetIdx % DAWN_TYNDALL_PRESETS.length];
    const layers = [
      buildDiscreteConicLayer(p.a, p.raysA, 0.72),
      buildDiscreteConicLayer(p.b, p.raysB, 0.72),
      buildPartitionConicLayer(p.c, p.cSplits, p.cBatches, 0.62),
    ];

    st.textContent = `
html.theme-vt-dawn::view-transition-new(root) {
  mask-image:
    ${layers.join(',\n    ')};
  mask-composite: add, add;
  mask-repeat: no-repeat;
  mask-size: 100% 100%;
}`;
    return p;
  }

  /* 6 批光束与顶层光学 Canvas 共享的严格同步节奏表（总长 660ms，b1 双光 X 留足 ~110ms 呼吸给交点星爆） */
  const DAWN_BATCH_SPEC = [
    null,
    { start: 0.00, full: 0.075 },
    { start: 0.17, full: 0.245 },
    { start: 0.30, full: 0.380 },
    { start: 0.43, full: 0.510 },
    { start: 0.55, full: 0.630 },
    { start: 0.66, full: 0.750 },
  ];

  function parsePresetOrigin(originStr, vw, vh) {
    const parts = originStr.trim().split(/\s+/);
    const px = parseFloat(parts[0]) || 50;
    const py = parseFloat(parts[1]) || -35;
    return { x: (px / 100) * vw, y: (py / 100) * vh };
  }

  /* 解析射线与视口矩形 [0, vw] × [0, vh] 的精确进出距离区间，保证光刃第 1 毫秒即从屏幕上沿劈下 */
  function rayViewportSpan(ox, oy, ux, uy, vw, vh) {
    let tMin = 0;
    let tMax = 1e9;
    if (Math.abs(ux) < 1e-6) {
      if (ox < 0 || ox > vw) return null;
    } else {
      let tx1 = (0 - ox) / ux;
      let tx2 = (vw - ox) / ux;
      if (tx1 > tx2) { const tmp = tx1; tx1 = tx2; tx2 = tmp; }
      tMin = Math.max(tMin, tx1);
      tMax = Math.min(tMax, tx2);
    }
    if (Math.abs(uy) < 1e-6) {
      if (oy < 0 || oy > vh) return null;
    } else {
      let ty1 = (0 - oy) / uy;
      let ty2 = (vh - oy) / uy;
      if (ty1 > ty2) { const tmp = ty1; ty1 = ty2; ty2 = tmp; }
      tMin = Math.max(tMin, ty1);
      tMax = Math.min(tMax, ty2);
    }
    if (tMax <= tMin + 12) return null;
    return { dMin: Math.max(0, tMin - 18), dMax: tMax + 36 };
  }

  function intersectRays2D(o1, u1, o2, u2) {
    const det = u1.x * u2.y - u1.y * u2.x;
    if (Math.abs(det) < 1e-4) return null;
    const dx = o2.x - o1.x;
    const dy = o2.y - o1.y;
    const t1 = (dx * u2.y - dy * u2.x) / det;
    const t2 = (dx * u1.y - dy * u1.x) / det;
    if (t1 <= 0 || t2 <= 0) return null;
    return { x: o1.x + u1.x * t1, y: o1.y + u1.y * t1, d1: t1, d2: t2 };
  }

  function makeSeededRng(seed) {
    let s = (seed >>> 0) || 1;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  /* 预构建单次破晓转场的全部光学几何：劈落光刃 + 棱镜彩边 + 精确交点星爆 + 残暗黑金碎晶 */
  function buildDawnVfxScene(preset, vw, vh, patternSeed) {
    const oA = parsePresetOrigin(preset.a, vw, vh);
    const oB = parsePresetOrigin(preset.b, vw, vh);
    const oC = parsePresetOrigin(preset.c, vw, vh);
    const rng = makeSeededRng(104729 + (patternSeed || 0) * 7919);

    const makeRayObj = (origin, a0, a1, batch, sourceTag, flipPrism) => {
      const mid = (a0 + a1) * 0.5;
      const r0 = (a0 * Math.PI) / 180;
      const r1 = (a1 * Math.PI) / 180;
      const rm = (mid * Math.PI) / 180;
      const u0 = { x: Math.sin(r0), y: -Math.cos(r0) };
      const u1 = { x: Math.sin(r1), y: -Math.cos(r1) };
      const um = { x: Math.sin(rm), y: -Math.cos(rm) };
      const span = rayViewportSpan(origin.x, origin.y, um.x, um.y, vw, vh);
      if (!span) return null;
      const spec = DAWN_BATCH_SPEC[batch] || DAWN_BATCH_SPEC[3];
      const shootDur = batch === 1 ? 0.135 : (batch === 2 ? 0.125 : (batch === 3 ? 0.115 : 0.10));
      const life = batch === 1 ? 0.44 : (batch === 2 ? 0.34 : (batch === 3 ? 0.27 : 0.21));
      const intensity = batch === 1 ? 1.0 : (batch === 2 ? 0.80 : (batch === 3 ? 0.58 : (batch === 4 ? 0.42 : 0.32)));
      return {
        origin, a0, a1, mid, batch, sourceTag, flipPrism,
        u0, u1, um, dMin: span.dMin, dMax: span.dMax,
        startT: spec.start, shootDur, life, intensity,
      };
    };

    const raysA = preset.raysA.map(([a0, a1, b]) => makeRayObj(oA, a0, a1, b, 'A', false)).filter(Boolean);
    const raysB = preset.raysB.map(([a0, a1, b]) => makeRayObj(oB, a0, a1, b, 'B', true)).filter(Boolean);
    const raysC = [];
    for (let i = 0; i < preset.cBatches.length; i++) {
      const b = preset.cBatches[i];
      if (b <= 5) {
        const obj = makeRayObj(oC, preset.cSplits[i], preset.cSplits[i + 1], b, 'C', i % 2 === 0);
        if (obj) raysC.push(obj);
      }
    }
    const allBeams = [...raysA, ...raysB, ...raysC];

    /* 2) 数学精确求解 A × B 光束交点：首轮大 X 为主星爆，其余筛选 3 个均衡次级星爆 */
    const arriveAt = (ray, dist) => {
      const frac = Math.max(0, Math.min(1, (dist - ray.dMin) / Math.max(1, ray.dMax - ray.dMin)));
      const invEase = 1 - Math.cbrt(1 - frac);
      return ray.startT + invEase * ray.shootDur;
    };

    const starbursts = [];
    const padX = vw * 0.08;
    const padY = vh * 0.07;

    /* 优先找出 Batch 1 × Batch 1 英雄 X 交点 */
    const heroA = raysA.find((r) => r.batch === 1);
    const heroB = raysB.find((r) => r.batch === 1);
    if (heroA && heroB) {
      const hit = intersectRays2D(heroA.origin, heroA.um, heroB.origin, heroB.um);
      if (hit && hit.x > padX * 0.5 && hit.x < vw - padX * 0.5 && hit.y > padY * 0.5 && hit.y < vh - padY * 0.5) {
        const trig = Math.max(arriveAt(heroA, hit.d1), arriveAt(heroB, hit.d2));
        starbursts.push({
          x: hit.x, y: hit.y, triggerT: Math.max(0.035, trig),
          life: 0.44, scale: 1.08, isHero: true, rot0: (rng() - 0.5) * 0.14,
        });
      }
    }

    /* 筛选 Batch 1×2 / 2×2 / 2×3 清晰分布的 3 个次级交叉星爆 */
    const cand = [];
    for (const rA of raysA) {
      if (rA.batch > 3) continue;
      for (const rB of raysB) {
        if (rB.batch > 3) continue;
        if (rA.batch === 1 && rB.batch === 1) continue;
        const maxB = Math.max(rA.batch, rB.batch);
        if (maxB > 3) continue;
        const hit = intersectRays2D(rA.origin, rA.um, rB.origin, rB.um);
        if (!hit || hit.x < padX || hit.x > vw - padX || hit.y < padY || hit.y > vh - padY) continue;
        const trig = Math.max(arriveAt(rA, hit.d1), arriveAt(rB, hit.d2));
        cand.push({
          x: hit.x, y: hit.y, triggerT: trig, maxB,
          score: (maxB === 2 ? 2.0 : 1.0) - Math.hypot((hit.x - vw * 0.5) / vw, (hit.y - vh * 0.48) / vh) * 0.6,
        });
      }
    }
    cand.sort((a, b) => b.score - a.score);
    const minStarSep = Math.min(vw, vh) * 0.23;
    for (const c of cand) {
      if (starbursts.length >= 4) break;
      if (starbursts.some((s) => Math.hypot(s.x - c.x, s.y - c.y) < minStarSep)) continue;
      starbursts.push({
        x: c.x, y: c.y, triggerT: c.triggerT,
        life: c.maxB === 2 ? 0.34 : 0.28,
        scale: c.maxB === 2 ? 0.68 : 0.54,
        isHero: false,
        rot0: (rng() - 0.5) * 0.35,
      });
    }

    /* 3) 残暗黑菱「碎界黑金碎晶 + 焦糖铜箔 + 棱镜星屑」微粒群（高对比，在亮暖纸上 100% 清晰） */
    const shards = [];
    const pushShard = (x, y, vx, vy, spawnT, life, size, kind) => {
      shards.push({
        x0: x, y0: y, vx, vy, spawnT, life, size, kind,
        aspect: kind === 0 ? (0.68 + rng() * 0.62) : (0.55 + rng() * 0.72),
        r0: rng() * Math.PI * 2,
        vr: (rng() - 0.5) * 5.2,
        f0: rng() * Math.PI,
        vf: 3.6 + rng() * 4.8,
        shade: rng(),
      });
    };

    /* 沿第 2–5 批光束两侧边缘剥落黑曜金边碎晶与焦糖铜箔 */
    const edgeRays = [...raysA, ...raysB, ...raysC.filter((_, i) => i % 2 === 0)];
    for (const ray of edgeRays) {
      if (ray.batch < 2) continue;
      const count = ray.batch <= 3 ? 2 : (ray.batch === 4 ? 3 : 2);
      for (let k = 0; k < count; k++) {
        const edgeU = (k % 2 === 0) ? ray.u0 : ray.u1;
        const frac = 0.08 + rng() * 0.84;
        const dist = ray.dMin + (ray.dMax - ray.dMin) * frac;
        const sx = ray.origin.x + edgeU.x * dist + (rng() - 0.5) * 22;
        const sy = ray.origin.y + edgeU.y * dist + (rng() - 0.5) * 18;
        if (sx < 16 || sx > vw - 16 || sy < 16 || sy > vh - 16) continue;
        const perpSign = k % 2 === 0 ? -1 : 1;
        const drift = 36 + rng() * 72;
        const vx = edgeU.x * drift * 0.58 + (-edgeU.y * perpSign) * (20 + rng() * 42);
        const vy = edgeU.y * drift * 0.36 + (edgeU.x * perpSign) * (14 + rng() * 26) - (18 + rng() * 26);
        const rPick = rng();
        const kind = rPick < 0.48 ? 0 : (rPick < 0.84 ? 1 : 2);
        const spawnT = Math.min(0.72, arriveAt(ray, dist) + rng() * 0.05);
        const life = Math.min(0.985 - spawnT, 0.28 + rng() * 0.16);
        const size = kind === 0 ? (7.5 + rng() * 7.2) : (kind === 1 ? (5.4 + rng() * 5.2) : (5.0 + rng() * 4.0));
        if (life > 0.14) pushShard(sx, sy, vx, vy, spawnT, life, size, kind);
      }
    }

    /* 尾段第 5–6 批收割最后残暗黑菱：在全屏补撒 24 颗高反差黑金碎晶与铜箔火星，确保亮暖纸段清晰飘舞 */
    for (let i = 0; i < 24; i++) {
      const sx = vw * (0.07 + rng() * 0.86);
      const sy = vh * (0.09 + rng() * 0.80);
      const ang = -Math.PI * 0.5 + (rng() - 0.5) * 2.1;
      const spd = 38 + rng() * 68;
      const kind = i % 5 < 2 ? 0 : (i % 5 < 4 ? 1 : 2);
      const spawnT = 0.54 + rng() * 0.16;
      const life = Math.min(0.985 - spawnT, 0.25 + rng() * 0.14);
      const size = kind === 0 ? (8.0 + rng() * 6.8) : (kind === 1 ? (5.6 + rng() * 4.8) : (5.2 + rng() * 3.8));
      pushShard(sx, sy, Math.cos(ang) * spd, Math.sin(ang) * spd - 16, spawnT, life, size, kind);
    }

    /* 英雄 X 交点处迸射 16 颗高能星爆微晶 */
    const heroStar = starbursts[0];
    if (heroStar) {
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2 + (rng() - 0.5) * 0.30;
        const spd = 68 + rng() * 138;
        const kind = i % 3 === 0 ? 2 : (i % 2 === 0 ? 1 : 0);
        const spawnT = heroStar.triggerT + 0.008 + rng() * 0.03;
        const life = 0.30 + rng() * 0.16;
        pushShard(heroStar.x, heroStar.y, Math.cos(ang) * spd, Math.sin(ang) * spd, spawnT, life, kind === 0 ? (6.4 + rng() * 5.0) : (5.0 + rng() * 4.2), kind);
      }
    }

    return { allBeams, starbursts, shards };
  }

  /* 1) 绘制单道劈落光刃锋面 + 羽化光学棱镜彩带（仅主光束 b1/b2 带双侧柔光棱镜，b3/b4 为纯粹疾射光箭，杜绝硬线网格感） */
  function drawDawnPrismaticBeam(ctx, ray, t) {
    const age = t - ray.startT;
    if (age <= 0 || age >= ray.life) return;
    const p = age / ray.life;
    const shoot = Math.min(1, age / ray.shootDur);
    const shootEase = 1 - Math.pow(1 - shoot, 3);
    const dCur = ray.dMin + (ray.dMax - ray.dMin) * shootEase;
    if (dCur <= ray.dMin + 6) return;

    const envIn = Math.min(1, age / 0.025);
    const envOut = p < 0.36 ? 1 : Math.max(0, 1 - (p - 0.36) / 0.64);
    const alpha = envIn * envOut * envOut * ray.intensity;
    if (alpha <= 0.008) return;

    const ox = ray.origin.x;
    const oy = ray.origin.y;
    const x0a = ox + ray.u0.x * ray.dMin;
    const y0a = oy + ray.u0.y * ray.dMin;
    const x1a = ox + ray.u1.x * ray.dMin;
    const y1a = oy + ray.u1.y * ray.dMin;
    const x0b = ox + ray.u0.x * dCur;
    const y0b = oy + ray.u0.y * dCur;
    const x1b = ox + ray.u1.x * dCur;
    const y1b = oy + ray.u1.y * dCur;

    /* 1a) 光柱主体琥珀金疾射锋面（顶端通透、箭锋处炽亮） */
    const mxA = ox + ray.um.x * ray.dMin;
    const myA = oy + ray.um.y * ray.dMin;
    const mxB = ox + ray.um.x * dCur;
    const myB = oy + ray.um.y * dCur;
    const spearBoost = shoot < 1 ? (1 - shoot * 0.28) : Math.max(0, 1 - (age - ray.shootDur) / 0.13);

    if (ray.batch <= 4 && alpha > 0.025) {
      const grad = ctx.createLinearGradient(mxA, myA, mxB, myB);
      grad.addColorStop(0, `rgba(224, 102, 20, ${(0.03 * alpha).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(242, 144, 34, ${(0.20 * alpha).toFixed(3)})`);
      grad.addColorStop(0.86, `rgba(255, 204, 88, ${(0.44 * alpha * (0.35 + 0.65 * spearBoost)).toFixed(3)})`);
      grad.addColorStop(1, `rgba(255, 252, 236, ${(0.68 * alpha * spearBoost).toFixed(3)})`);
      ctx.beginPath();
      ctx.moveTo(x0a, y0a);
      ctx.lineTo(x1a, y1a);
      ctx.lineTo(x1b, y1b);
      ctx.lineTo(x0b, y0b);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    }

    /* 1b) 高速向下劈落的光学箭锋（b1..b4 均有明确由天劈落感，落地即收） */
    if (spearBoost > 0.03 && ray.batch <= 4) {
      const tailLen = ray.batch === 1 ? 300 : (ray.batch === 2 ? 230 : 175);
      const dTail = Math.max(ray.dMin, dCur - tailLen);
      const tx = ox + ray.um.x * dTail;
      const ty = oy + ray.um.y * dTail;
      const sGrad = ctx.createLinearGradient(tx, ty, mxB, myB);
      sGrad.addColorStop(0, 'rgba(232, 108, 20, 0)');
      sGrad.addColorStop(0.50, `rgba(244, 142, 32, ${(0.64 * spearBoost * ray.intensity).toFixed(3)})`);
      sGrad.addColorStop(0.85, `rgba(255, 218, 122, ${(0.90 * spearBoost * ray.intensity).toFixed(3)})`);
      sGrad.addColorStop(1, `rgba(255, 253, 246, ${(0.98 * spearBoost * ray.intensity).toFixed(3)})`);
      ctx.strokeStyle = sGrad;
      ctx.lineWidth = ray.batch === 1 ? 5.6 : (ray.batch === 2 ? 3.8 : 2.6);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(mxB, myB);
      ctx.stroke();
    }

    /* 1c) 仅主光束 b1/b2 绘制羽化光学棱镜分光彩带（无硬实描边，柔和光学色散质感） */
    if (ray.batch <= 2) {
      const n0x = -ray.u0.y;
      const n0y = ray.u0.x;
      const n1x = -ray.u1.y;
      const n1y = ray.u1.x;
      const bandW = ray.batch === 1 ? 11.5 : 7.5;
      const edgeFade = ray.batch === 1 ? alpha : (alpha * 0.72);

      const fillPrismRibbon = (xa, ya, xb, yb, nx, ny, outSign, outerRGB, peakRGB, aPeak) => {
        const mx = (xa + xb) * 0.5;
        const my = (ya + yb) * 0.5;
        const g = ctx.createLinearGradient(
          mx - nx * outSign * (bandW * 0.35), my - ny * outSign * (bandW * 0.35),
          mx + nx * outSign * bandW, my + ny * outSign * bandW
        );
        g.addColorStop(0.00, `rgba(${peakRGB}, 0)`);
        g.addColorStop(0.24, `rgba(${peakRGB}, ${(aPeak * 0.92).toFixed(3)})`);
        g.addColorStop(0.56, `rgba(${outerRGB}, ${(aPeak * 0.74).toFixed(3)})`);
        g.addColorStop(1.00, `rgba(${outerRGB}, 0)`);

        const inOff = -outSign * bandW * 0.35;
        const outOff = outSign * bandW;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(xa + nx * inOff, ya + ny * inOff);
        ctx.lineTo(xa + nx * outOff, ya + ny * outOff);
        ctx.lineTo(xb + nx * outOff, yb + ny * outOff);
        ctx.lineTo(xb + nx * inOff, yb + ny * inOff);
        ctx.closePath();
        ctx.fill();
      };

      const warmOnLeft = !!ray.flipPrism;
      const wX0 = warmOnLeft ? x0a : x1a;
      const wY0 = warmOnLeft ? y0a : y1a;
      const wX1 = warmOnLeft ? x0b : x1b;
      const wY1 = warmOnLeft ? y0b : y1b;
      const wNx = warmOnLeft ? n0x : n1x;
      const wNy = warmOnLeft ? n0y : n1y;
      const wSign = warmOnLeft ? 1 : -1;

      const cX0 = warmOnLeft ? x1a : x0a;
      const cY0 = warmOnLeft ? y1a : y0a;
      const cX1 = warmOnLeft ? x1b : x0b;
      const cY1 = warmOnLeft ? y1b : y0b;
      const cNx = warmOnLeft ? n1x : n0x;
      const cNy = warmOnLeft ? n1y : n0y;
      const cSign = warmOnLeft ? -1 : 1;

      /* 热色散彩带：琥珀金内锋 → 焦糖橘柔雾外晕 */
      fillPrismRibbon(wX0, wY0, wX1, wY1, wNx, wNy, wSign, '218, 82, 16', '255, 198, 82', 0.84 * edgeFade);
      /* 冷色散彩带：清透棱镜青内锋 → 光学天青外晕 */
      fillPrismRibbon(cX0, cY0, cX1, cY1, cNx, cNy, cSign, '28, 144, 186', '134, 232, 248', 0.74 * edgeFade);
    }
  }

  /* 2) 绘制电影级光学交点星爆（径向渐隐细锐针芒 + 宽银幕拉丝眩光 + 镀膜光圈环 + 柔焦六边形光斑） */
  function drawDawnStarburst(ctx, star, t, vw, vh) {
    const age = t - star.triggerT;
    if (age <= 0 || age >= star.life) return;
    const p = age / star.life;
    const rise = p < 0.15 ? (p / 0.15) : 1;
    const riseEase = 1 - Math.pow(1 - rise, 3);
    const fade = p < 0.44 ? 1 : Math.max(0, 1 - (p - 0.44) / 0.56);
    const alpha = riseEase * fade * fade;
    if (alpha <= 0.008) return;

    const sc = star.scale * (0.28 + 0.84 * riseEase + 0.16 * p);
    const cx = star.x;
    const cy = star.y;

    ctx.save();

    /* 2a) 高反差焦糖琥珀镜头辉光核（保证在暖纸亮底上中心白炽星芒依旧立体通透） */
    const haloR = (star.isHero ? 124 : 74) * sc;
    const hGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, haloR);
    hGrad.addColorStop(0.00, `rgba(255, 253, 246, ${(0.98 * alpha).toFixed(3)})`);
    hGrad.addColorStop(0.18, `rgba(255, 206, 94, ${(0.78 * alpha).toFixed(3)})`);
    hGrad.addColorStop(0.42, `rgba(222, 92, 18, ${(0.40 * alpha).toFixed(3)})`);
    hGrad.addColorStop(0.72, `rgba(176, 56, 12, ${(0.11 * alpha).toFixed(3)})`);
    hGrad.addColorStop(1.00, 'rgba(176, 56, 12, 0)');
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
    ctx.fill();

    /* 2b) 柔润双色光学扩散环（焦糖金内环 + 棱镜青外衍射环） */
    const ringEase = 1 - Math.pow(1 - p, 4);
    const ringAlpha = Math.max(0, 1 - p * 1.18) * riseEase;
    if (ringAlpha > 0.02) {
      const r1 = (14 + (star.isHero ? 92 : 56) * ringEase) * star.scale;
      ctx.strokeStyle = `rgba(218, 86, 18, ${(0.62 * ringAlpha).toFixed(3)})`;
      ctx.lineWidth = star.isHero ? 1.8 : 1.3;
      ctx.beginPath();
      ctx.arc(cx, cy, r1, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(38, 154, 192, ${(0.48 * ringAlpha).toFixed(3)})`;
      ctx.lineWidth = star.isHero ? 1.15 : 0.9;
      ctx.beginPath();
      ctx.arc(cx, cy, r1 * 1.14, 0, Math.PI * 2);
      ctx.stroke();
    }

    /* 2c) 宽银幕拉丝光学眩光条（丝滑棱镜青翼 → 焦糖琥珀 → 白炽芯） */
    const streakW = (star.isHero ? 360 : 165) * star.scale * (0.34 + 0.66 * Math.min(1, p * 2.5));
    const sGrad = ctx.createLinearGradient(cx - streakW, cy, cx + streakW, cy);
    sGrad.addColorStop(0.00, 'rgba(34, 148, 188, 0)');
    sGrad.addColorStop(0.16, `rgba(34, 152, 192, ${(0.52 * alpha).toFixed(3)})`);
    sGrad.addColorStop(0.35, `rgba(226, 98, 22, ${(0.78 * alpha).toFixed(3)})`);
    sGrad.addColorStop(0.50, `rgba(255, 253, 246, ${(0.98 * alpha).toFixed(3)})`);
    sGrad.addColorStop(0.65, `rgba(226, 98, 22, ${(0.78 * alpha).toFixed(3)})`);
    sGrad.addColorStop(0.84, `rgba(34, 152, 192, ${(0.52 * alpha).toFixed(3)})`);
    sGrad.addColorStop(1.00, 'rgba(34, 148, 188, 0)');
    ctx.fillStyle = sGrad;
    const ribbonH = star.isHero ? 5.4 : 3.6;
    ctx.beginPath();
    ctx.moveTo(cx - streakW, cy);
    ctx.quadraticCurveTo(cx, cy - ribbonH, cx + streakW, cy);
    ctx.quadraticCurveTo(cx, cy + ribbonH, cx - streakW, cy);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = `rgba(255, 253, 244, ${(0.92 * alpha).toFixed(3)})`;
    ctx.lineWidth = star.isHero ? 1.35 : 0.95;
    ctx.beginPath();
    ctx.moveTo(cx - streakW * 0.54, cy);
    ctx.lineTo(cx + streakW * 0.54, cy);
    ctx.stroke();

    /* 2d) 真正细锐的光学衍射十字针芒（长针细腰 + 径向渐隐，45° 棱镜青在后、炽白钻芯置顶） */
    const drawOpticalStar = (rad, waist, rot, stops) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, rad);
      for (let i = 0; i < stops.length; i++) rg.addColorStop(stops[i][0], stops[i][1]);
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(0, -rad);
      ctx.lineTo(waist, -waist);
      ctx.lineTo(rad, 0);
      ctx.lineTo(waist, waist);
      ctx.lineTo(0, rad);
      ctx.lineTo(-waist, waist);
      ctx.lineTo(-rad, 0);
      ctx.lineTo(-waist, -waist);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const mainR = (star.isHero ? 148 : 82) * sc;
    const rot = star.rot0 + p * 0.20;
    /* 底层 45° 细锐光学棱镜青副芒（退居白芯之下，绝不发灰遮心） */
    drawOpticalStar(mainR * 0.58, mainR * 0.022, rot + Math.PI / 4, [
      [0.00, `rgba(255, 252, 240, ${(0.72 * alpha).toFixed(3)})`],
      [0.32, `rgba(42, 168, 206, ${(0.62 * alpha).toFixed(3)})`],
      [0.72, `rgba(26, 134, 174, ${(0.28 * alpha).toFixed(3)})`],
      [1.00, 'rgba(26, 134, 174, 0)'],
    ]);
    /* 中层焦糖琥珀柔光外针芒 */
    drawOpticalStar(mainR * 1.06, mainR * 0.044, rot, [
      [0.00, `rgba(255, 246, 218, ${(0.92 * alpha).toFixed(3)})`],
      [0.24, `rgba(246, 146, 32, ${(0.84 * alpha).toFixed(3)})`],
      [0.62, `rgba(206, 74, 14, ${(0.52 * alpha).toFixed(3)})`],
      [1.00, 'rgba(186, 56, 10, 0)'],
    ]);
    /* 顶层极细锐白炽钻石主针芒 */
    drawOpticalStar(mainR * 0.92, mainR * 0.021, rot, [
      [0.00, `rgba(255, 255, 254, ${(0.99 * alpha).toFixed(3)})`],
      [0.44, `rgba(255, 242, 198, ${(0.90 * alpha).toFixed(3)})`],
      [0.84, `rgba(255, 192, 76, ${(0.34 * alpha).toFixed(3)})`],
      [1.00, 'rgba(255, 192, 76, 0)'],
    ]);
    /* 顶层针尖白炽核心亮点 */
    const coreR = (star.isHero ? 16 : 9) * sc;
    const cGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR);
    cGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.98 * alpha).toFixed(3)})`);
    cGrad.addColorStop(0.45, `rgba(255, 244, 210, ${(0.75 * alpha).toFixed(3)})`);
    cGrad.addColorStop(1, 'rgba(255, 224, 140, 0)');
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
    ctx.fill();

    /* 2e) 主交点专属：沿光轴排布的 2 枚镀膜柔焦六边形光斑（Hexagonal Bokeh） */
    if (star.isHero) {
      const dx = vw * 0.5 - cx;
      const dy = vh * 0.5 - cy;
      const drawHex = (hx, hy, hr, fill, stroke) => {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
          const px = hx + Math.cos(a) * hr;
          const py = hy + Math.sin(a) * hr;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.05;
        ctx.stroke();
      };
      const shift = 1 + p * 0.18;
      drawHex(
        cx + dx * 0.62 * shift + 42, cy + dy * 0.62 * shift + 24,
        24 * star.scale,
        `rgba(228, 114, 24, ${(0.14 * alpha).toFixed(3)})`,
        `rgba(208, 82, 16, ${(0.38 * alpha).toFixed(3)})`
      );
      drawHex(
        cx + dx * 1.18 * shift - 36, cy + dy * 1.18 * shift + 48,
        16 * star.scale,
        `rgba(36, 152, 188, ${(0.12 * alpha).toFixed(3)})`,
        `rgba(32, 142, 180, ${(0.36 * alpha).toFixed(3)})`
      );
    }

    ctx.restore();
  }

  /* 3) 绘制残暗黑菱汽化微粒（黑曜金边碎晶 + 焦糖铜箔 + 棱镜星屑 + 轻盈拖尾微光） */
  function drawDawnShadowShards(ctx, shards, t) {
    for (let i = 0; i < shards.length; i++) {
      const s = shards[i];
      const age = t - s.spawnT;
      if (age <= 0 || age >= s.life) continue;
      const p = age / s.life;
      const easeMove = 1 - (1 - p) * (1 - p);
      const x = s.x0 + s.vx * easeMove;
      const y = s.y0 + s.vy * easeMove - 18 * p * p;

      const scPop = p < 0.13 ? (p / 0.13) * 1.14 : (p < 0.64 ? 1.14 - (p - 0.13) * 0.24 : Math.max(0, 1.02 * (1 - (p - 0.64) / 0.36)));
      const alpha = p < 0.09 ? (p / 0.09) : (p < 0.68 ? 1 : Math.max(0, 1 - (p - 0.68) / 0.32));
      if (alpha <= 0.015 || scPop <= 0.03) continue;

      /* 极轻盈运动尾迹（仅黑金碎晶与焦糖铜箔，高速播放时显著增强肉眼追踪清晰度） */
      if (s.kind <= 1 && p > 0.06 && p < 0.84) {
        const prevP = Math.max(0, p - 0.12);
        const prevEase = 1 - (1 - prevP) * (1 - prevP);
        const px = s.x0 + s.vx * prevEase;
        const py = s.y0 + s.vy * prevEase - 18 * prevP * prevP;
        const tGrad = ctx.createLinearGradient(px, py, x, y);
        tGrad.addColorStop(0, 'rgba(226, 108, 22, 0)');
        tGrad.addColorStop(1, `rgba(232, 118, 24, ${(0.42 * alpha).toFixed(3)})`);
        ctx.strokeStyle = tGrad;
        ctx.lineWidth = s.kind === 0 ? 1.8 : 1.3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(x, y);
        ctx.stroke();
      }

      const rot = s.r0 + s.vr * p;
      const flip = 0.28 + 0.72 * Math.abs(Math.cos(s.f0 + s.vf * p));
      const sz = s.size * scPop;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(flip, 1);

      if (s.kind === 0) {
        /* 黑曜金边几何碎晶（深炭黑内芯 + 熔金焦糖灼边，在亮暖纸上高反差呼应碎界方块） */
        const hw = sz * 0.54;
        const hh = sz * 0.54 * s.aspect;
        ctx.fillStyle = `rgba(22, 17, 28, ${(0.92 * alpha).toFixed(3)})`;
        ctx.strokeStyle = `rgba(236, 118, 24, ${(0.96 * alpha).toFixed(3)})`;
        ctx.lineWidth = 1.55;
        ctx.beginPath();
        ctx.moveTo(0, -hh * 1.28);
        ctx.lineTo(hw * 1.15, 0);
        ctx.lineTo(0, hh * 1.28);
        ctx.lineTo(-hw * 1.15, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = `rgba(255, 232, 148, ${(0.90 * alpha).toFixed(3)})`;
        ctx.fillRect(-hw * 0.26, -hh * 0.80, hw * 0.52, hh * 0.30);
      } else if (s.kind === 1) {
        /* 焦糖铜箔翻滚碎方片 */
        const hw = sz * 0.52;
        const hh = sz * 0.52 * s.aspect;
        ctx.fillStyle = s.shade > 0.48
          ? `rgba(216, 84, 16, ${(0.92 * alpha).toFixed(3)})`
          : `rgba(244, 150, 34, ${(0.92 * alpha).toFixed(3)})`;
        ctx.strokeStyle = `rgba(138, 40, 8, ${(0.72 * alpha).toFixed(3)})`;
        ctx.lineWidth = 0.95;
        ctx.fillRect(-hw, -hh, hw * 2, hh * 2);
        ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
      } else {
        /* 光学棱镜星屑（青蓝 / 炽橘四芒小星 + 亮白星心） */
        const R = sz * 1.10;
        const r = R * 0.22;
        ctx.fillStyle = s.shade > 0.42
          ? `rgba(28, 146, 188, ${(0.92 * alpha).toFixed(3)})`
          : `rgba(218, 84, 16, ${(0.92 * alpha).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(0, -R);
        ctx.lineTo(r, -r);
        ctx.lineTo(R, 0);
        ctx.lineTo(r, r);
        ctx.lineTo(0, R);
        ctx.lineTo(-r, r);
        ctx.lineTo(-R, 0);
        ctx.lineTo(-r, -r);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = `rgba(255, 253, 246, ${(0.94 * alpha).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(1.1, R * 0.20), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  /* 挂载破晓独立 60fps 光学顶层 Canvas（复用单一持久画布，避免高频切换反复分配 GPU 显存纹理） */
  function setupDawnVfxCanvas(overlay, preset, vw, vh) {
    if (preset) {
      overlay.style.setProperty('--vt-fa-x', preset.a.split(' ')[0]);
      overlay.style.setProperty('--vt-fb-x', preset.b.split(' ')[0]);
      overlay.style.setProperty('--vt-fc-x', preset.c.split(' ')[0]);
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const targetW = Math.max(1, Math.round(vw * dpr));
    const targetH = Math.max(1, Math.round(vh * dpr));
    if (!cachedDawnCanvas) {
      cachedDawnCanvas = document.createElement('canvas');
      cachedDawnCanvas.className = 'dawn-vfx-canvas';
    }
    if (cachedDawnCanvas.width !== targetW) cachedDawnCanvas.width = targetW;
    if (cachedDawnCanvas.height !== targetH) cachedDawnCanvas.height = targetH;
    cachedDawnCanvas.style.width = vw + 'px';
    cachedDawnCanvas.style.height = vh + 'px';
    const ctx = cachedDawnCanvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, targetW, targetH);
    }
    overlay.textContent = '';
    overlay.appendChild(cachedDawnCanvas);
    return { canvas: cachedDawnCanvas, dpr };
  }

  function startDawnCanvasVfx(canvas, dpr, preset, vw, vh, durationMs, mySeq, patternSeed, syncAnim) {
    if (dawnVfxRaf) {
      cancelAnimationFrame(dawnVfxRaf);
      dawnVfxRaf = 0;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const scene = buildDawnVfxScene(preset, vw, vh, patternSeed);
    const t0 = performance.now();

    const renderFrame = (tNorm) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);
      for (let i = 0; i < scene.allBeams.length; i++) {
        drawDawnPrismaticBeam(ctx, scene.allBeams[i], tNorm);
      }
      for (let i = 0; i < scene.starbursts.length; i++) {
        drawDawnStarburst(ctx, scene.starbursts[i], tNorm, vw, vh);
      }
      drawDawnShadowShards(ctx, scene.shards, tNorm);
    };

    /* 同步绘制首帧，避免启动瞬间 1 帧空屏 */
    renderFrame(0.012);

    const tick = (now) => {
      if (mySeq !== themeFxSeq) {
        dawnVfxRaf = 0;
        return;
      }
      const elapsed = (syncAnim && typeof syncAnim.currentTime === 'number' && !Number.isNaN(syncAnim.currentTime))
        ? syncAnim.currentTime
        : (now - t0);
      const tNorm = Math.min(1, Math.max(0.012, elapsed / durationMs));
      renderFrame(tNorm);
      if (tNorm < 1 && (!syncAnim || syncAnim.playState !== 'finished')) {
        dawnVfxRaf = requestAnimationFrame(tick);
      } else {
        dawnVfxRaf = 0;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, vw, vh);
      }
    };
    dawnVfxRaf = requestAnimationFrame(tick);
  }

  function ensureThemeFxOverlay() {
    let el = document.getElementById('themeFxOverlay');
    if (!el) {
      el = document.createElement('div');
      el.id = 'themeFxOverlay';
      el.className = 'theme-fx-overlay';
      el.setAttribute('aria-hidden', 'true');
      document.body.appendChild(el);
    }
    return el;
  }

  function ensureThemeOriginFlare() {
    let el = document.getElementById('themeOriginFlare');
    if (!el) {
      el = document.createElement('div');
      el.id = 'themeOriginFlare';
      el.className = 'theme-origin-flare';
      el.setAttribute('aria-hidden', 'true');
      document.body.appendChild(el);
    }
    return el;
  }

  /* 日食天体仪局部钻戒十字星芒瞬闪 SVG（破晓为径向渐隐焦糖琥珀+棱镜青光学钻戒，入夜保留银紫月蚀微芒） */
  function populateOriginFlare(flareEl, wantNight) {
    const core = wantNight ? '#F4ECFF' : '#FFFDF5';
    const mid = wantNight ? '#B794FF' : '#EE8D24';
    const outer = wantNight ? '#B794FF' : '#C84E12';
    const ring = wantNight ? 'rgba(196, 170, 255, 0.72)' : 'rgba(214, 86, 18, 0.68)';
    const ring2 = wantNight ? '' : `<circle cx="130" cy="130" r="66" fill="none" stroke="rgba(34, 148, 186, 0.46)" stroke-width="1.05"/>`;
    const gid = wantNight ? 'ofG_ec' : 'ofG_dn';
    const sid = wantNight ? 'ofS_ec' : 'ofS_dn';
    flareEl.innerHTML =
      `<svg viewBox="0 0 260 260" aria-hidden="true">` +
      `<defs>` +
        `<radialGradient id="${gid}" cx="50%" cy="50%" r="50%">` +
          `<stop offset="0%" stop-color="${core}" stop-opacity="0.96"/>` +
          `<stop offset="28%" stop-color="${mid}" stop-opacity="${wantNight ? '0.55' : '0.64'}"/>` +
          `<stop offset="64%" stop-color="${outer}" stop-opacity="${wantNight ? '0.10' : '0.20'}"/>` +
          `<stop offset="100%" stop-color="${outer}" stop-opacity="0"/>` +
        `</radialGradient>` +
        `<radialGradient id="${sid}" cx="50%" cy="50%" r="50%">` +
          `<stop offset="0%" stop-color="${core}" stop-opacity="0.98"/>` +
          `<stop offset="36%" stop-color="${mid}" stop-opacity="0.82"/>` +
          `<stop offset="76%" stop-color="${outer}" stop-opacity="0.34"/>` +
          `<stop offset="100%" stop-color="${outer}" stop-opacity="0"/>` +
        `</radialGradient>` +
      `</defs>` +
      `<circle cx="130" cy="130" r="106" fill="url(#${gid})"/>` +
      `<circle cx="130" cy="130" r="54" fill="none" stroke="${ring}" stroke-width="${wantNight ? '1.35' : '1.45'}"/>` +
      ring2 +
      (wantNight ? '' : `<path d="M130,2 L136,123 L258,130 L136,137 L130,258 L124,137 L2,130 L124,123 Z" fill="url(#${sid})"/>`) +
      `<path d="M130,10 L134,125 L250,130 L134,135 L130,250 L126,135 L10,130 L126,125 Z" fill="${core}" opacity="0.95"/>` +
      `<path d="M130,54 L132.5,127 L206,130 L132.5,133 L130,206 L127.5,133 L54,130 L127.5,127 Z" transform="rotate(45 130 130)" fill="${wantNight ? mid : 'rgba(42, 166, 202, 0.72)'}" opacity="${wantNight ? '0.72' : '0.82'}"/>` +
      `</svg>`;
  }

  /* 4a) 暖纸 -> 暗夜：分 3 组交错苏醒的活星尘（被液态暗夜弧线扫过陆续点亮并轻盈飘动） */
  function populateEclipseStars(overlay) {
    const g1 = [[1120, 155, 8.6], [1260, 290, 6.2], [930, 235, 7.2], [1040, 455, 6.8], [1190, 590, 5.4], [860, 120, 2.4, 1]];
    const g2 = [[760, 210, 6.6], [620, 360, 7.6], [890, 490, 7.4], [520, 180, 5.6], [710, 650, 6.4], [990, 690, 2.4, 1]];
    const g3 = [[260, 200, 7.8], [390, 420, 6.4], [220, 670, 7.2], [580, 760, 6.2], [440, 580, 5.4], [180, 460, 2.4, 1]];
    const buildGrp = (arr, fill) => arr.map(([x, y, r, isDot]) => {
      if (isDot) return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" opacity="0.82"/>`;
      const i = (r * 0.22).toFixed(2);
      const R = r.toFixed(2);
      return `<path d="M0,${-R} L${i},${-i} L${R},0 L${i},${i} L0,${R} L${-i},${i} L${-R},0 L${-i},${-i} Z" transform="translate(${x},${y})" fill="${fill}"/>`;
    }).join('');

    overlay.innerHTML =
      `<svg class="eclipse-stars-svg" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">` +
      `<g class="ec-twinkle-1">${buildGrp(g1, '#FFF9E8')}</g>` +
      `<g class="ec-twinkle-2">${buildGrp(g2, '#F6E6FF')}</g>` +
      `<g class="ec-twinkle-3">${buildGrp(g3, '#FFE9C2')}</g>` +
      `</svg>`;
  }

  /* 4b) 静音感知的轻柔真实木吉他声景联动（破晓高音 Eadd9 轻拂 / 入夜 Em9 低音微鸣） */
  function isCurrentModeMuted() {
    const g = gft();
    if (!g || !g.store || !g.store.settings) return true;
    const s = g.store.settings;
    const m = curMode();
    if (s.modeSound && s.modeSound[m] && typeof s.modeSound[m].muted === 'boolean') {
      return !!s.modeSound[m].muted;
    }
    return !!s.muted;
  }

  function playThemeAcousticCue(wantNight) {
    clearThemeAudioTimers();
    const g = gft();
    if (!g || !g.audio || !g.audio.ready || isCurrentModeMuted()) return;
    if (g.audio.master && g.audio.master.gain && g.audio.master.gain.value <= 0.002) return;
    const notes = wantNight
      ? [{ m: 59, v: 0.14, d: 0 }, { m: 55, v: 0.15, d: 78 }, { m: 40, v: 0.18, d: 165 }]
      : [{ m: 64, v: 0.14, d: 0 }, { m: 68, v: 0.16, d: 52 }, { m: 71, v: 0.17, d: 108 }, { m: 76, v: 0.19, d: 168 }];
    notes.forEach(({ m, v, d }) => {
      const tid = setTimeout(() => {
        if (isCurrentModeMuted()) return;
        try { g.audio.play(m, v, { poly: true, skipVisual: true }); } catch (e) {}
      }, d);
      themeAudioTimers.push(tid);
    });
  }

  /* 暖纸 -> 暗夜：动态流变液态有机弧线（64 点反向旋转多谐波 + 振幅呼吸交替，扩张全程形态鲜活变幻） */
  function buildEclipseClipFrames(vw, vh, ox, oy) {
    const maxR = Math.hypot(Math.max(ox, vw - ox), Math.max(oy, vh - oy));
    const N = 64;
    const STEPS = 26;
    const frames = [];

    for (let s = 0; s <= STEPS; s++) {
      const t = s / STEPS;
      const ease = t < 0.5
        ? 2.0 * t * t
        : 1 - Math.pow(-2 * t + 2, 2.2) / 2;

      const baseR = t === 0 ? 8 : (8 + (maxR * 1.66 - 8) * ease);
      /* 反向大相位流转 + 呼吸振幅：原有弧峰逐渐回缩、新弧浪从侧翼涌出，绝不单一形状走到底 */
      const amp = t < 0.85 ? 1.0 : Math.max(0.32, 1.0 - ((t - 0.85) / 0.15) * 0.68);
      const p2 = 0.45 + t * 3.25;
      const p3 = -1.20 - t * 4.55;
      const p4 = 2.05 + t * 5.75;
      const p5 = -0.55 - t * 3.90;
      const a2 = 0.145 + 0.058 * Math.sin(t * Math.PI * 2.4);
      const a3 = 0.135 + 0.068 * Math.cos(t * Math.PI * 2.8 - 0.85);
      const a4 = 0.075 + 0.048 * Math.sin(t * Math.PI * 3.2 + 1.15);
      const a5 = 0.038 + 0.024 * Math.cos(t * Math.PI * 2.6 + 0.4);

      const pts = [];
      for (let k = 0; k < N; k++) {
        const th = (k / N) * Math.PI * 2;
        const wave =
          a2 * Math.sin(2 * th + p2)
          + a3 * Math.sin(3 * th + p3)
          + a4 * Math.sin(4 * th + p4)
          + a5 * Math.cos(5 * th + p5);
        const r = Math.max(3, baseR * (1 + amp * wave));
        const px = ox + Math.cos(th) * r;
        const py = oy + Math.sin(th) * r;
        pts.push(`${px.toFixed(1)}px ${py.toFixed(1)}px`);
      }
      frames.push({ offset: t, clipPath: `polygon(${pts.join(',')})` });
    }
    return frames;
  }

  function applyThemeDom(on, persist = true, lazyHidden = false) {
    document.body.classList.toggle('theme-night', !!on);
    if (persist) {
      try { localStorage.setItem('luthier25d-theme', on ? 'night' : 'warm'); } catch (e) {}
    }
    const b1 = document.getElementById('btnNightToggle');
    const b2 = document.getElementById('homeNightPill');
    if (b1 && !b1.classList.contains('eclipse-dial')) b1.textContent = on ? '☀ 暖纸' : '☾ 暗夜';
    if (b2 && !b2.classList.contains('eclipse-pill')) b2.textContent = on ? '☀ 暖纸工坊' : '☾ 暗夜舞台';
    window.dispatchEvent(new CustomEvent('luthier:theme-sync', { detail: { night: !!on } }));

    const onHome = document.body.classList.contains('on-home');
    if (window.homeIntro && typeof window.homeIntro.syncTheme === 'function') {
      window.homeIntro.syncTheme(false, { lazy: lazyHidden && !onHome });
    }
    if (typeof boardSvg !== 'undefined' && boardSvg.syncThemeFilter) {
      if (lazyHidden) {
        if (!onHome) boardSvg.syncThemeFilter([activeBoardId()]);
      } else {
        boardSvg.syncThemeFilter();
      }
    }
    if (window.luthierFx && typeof window.luthierFx.wake === 'function') window.luthierFx.wake();
  }

  function setNightTheme(on, persist = true) {
    applyThemeDom(on, persist, false);
  }

  function switchNightTheme(nextOn, triggerEl = null) {
    const wantNight = !!nextOn;
    if (document.body.classList.contains('theme-night') === wantNight) return;
    if (window.homeIntro && window.homeIntro.running) return;

    /* 严格限频与并发锁：禁止在转场进行中或冷却期内重复触发 View Transitions，彻底杜绝高频连点导致的 GPU 崩溃 */
    const now = performance.now();
    if (themeSwitchBusy || activeThemeVT || now < themeSwitchCooldownUntil) return;

    const reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const canVT = typeof document.startViewTransition === 'function' && !reduced;
    const minCooldownMs = canVT ? (wantNight ? 860 : 840) : (reduced ? 320 : 520);

    themeSwitchBusy = true;
    themeSwitchCooldownUntil = now + minCooldownMs;
    setThemeToggleCooling(true);
    if (themeCooldownReleaseTimer) clearTimeout(themeCooldownReleaseTimer);
    themeCooldownReleaseTimer = setTimeout(() => {
      themeCooldownReleaseTimer = 0;
      if (!themeSwitchBusy && !activeThemeVT && performance.now() >= themeSwitchCooldownUntil - 4) {
        setThemeToggleCooling(false);
      }
    }, minCooldownMs);

    const overlay = ensureThemeFxOverlay();
    const flareEl = ensureThemeOriginFlare();
    const mySeq = ++themeFxSeq;
    const vw = window.innerWidth || 1440;
    const vh = window.innerHeight || 900;
    let ox = vw - 64;
    let oy = 48;
    if (triggerEl && typeof triggerEl.getBoundingClientRect === 'function') {
      const r = triggerEl.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        ox = r.left + r.width / 2;
        oy = r.top + r.height / 2;
      }
    }

    const scheduleBackgroundSync = () => {
      const onHome = document.body.classList.contains('on-home');
      if (typeof boardSvg !== 'undefined' && boardSvg.syncRemainingThemesIdle) {
        boardSvg.syncRemainingThemesIdle(onHome ? [] : [activeBoardId()]);
      }
      if (!onHome && window.homeIntro && typeof window.homeIntro.syncTheme === 'function') {
        if (themeBgSyncTimer) clearTimeout(themeBgSyncTimer);
        themeBgSyncTimer = setTimeout(() => {
          themeBgSyncTimer = 0;
          window.homeIntro.syncTheme(false, { lazy: true });
        }, 260);
      }
    };

    const cleanupOverlay = () => {
      if (mySeq !== themeFxSeq) return;
      if (themeLockWatchdog) {
        clearTimeout(themeLockWatchdog);
        themeLockWatchdog = 0;
      }
      if (dawnVfxRaf) {
        cancelAnimationFrame(dawnVfxRaf);
        dawnVfxRaf = 0;
      }
      themeSwitchBusy = false;
      activeThemeVT = null;
      document.documentElement.classList.remove('theme-vt-snap', 'theme-vt-dawn');
      document.body.classList.remove('theme-transitioning');
      overlay.style.display = 'none';
      overlay.style.visibility = '';
      overlay.style.opacity = '';
      overlay.style.viewTransitionName = '';
      overlay.className = 'theme-fx-overlay';
      overlay.textContent = '';
      flareEl.style.display = 'none';
      flareEl.style.visibility = '';
      flareEl.style.opacity = '';
      flareEl.style.viewTransitionName = '';
      flareEl.textContent = '';
      if (performance.now() >= themeSwitchCooldownUntil - 4) {
        setThemeToggleCooling(false);
      }
      if (window.luthierFx && typeof window.luthierFx.wake === 'function') window.luthierFx.wake();
      scheduleBackgroundSync();
    };

    /* 兜底看门狗：即使标签页切后台导致浏览器丢弃 View Transition Promise，也不会永久锁死按钮 */
    if (themeLockWatchdog) clearTimeout(themeLockWatchdog);
    themeLockWatchdog = setTimeout(() => {
      themeLockWatchdog = 0;
      if (mySeq === themeFxSeq) {
        if (activeThemeVT) {
          try { activeThemeVT.skipTransition(); } catch (e) {}
          activeThemeVT = null;
        }
        cleanupOverlay();
        setThemeToggleCooling(false);
      }
    }, minCooldownMs + 550);

    if (!canVT) {
      applyThemeDom(wantNight, true, true);
      if (!reduced) {
        overlay.className = 'theme-fx-overlay mode-fallback ' + (wantNight ? 'mode-eclipse' : 'mode-dawn');
        overlay.style.setProperty('--vt-ox', ox.toFixed(1) + 'px');
        overlay.style.setProperty('--vt-oy', oy.toFixed(1) + 'px');
        overlay.textContent = '';
        overlay.style.display = 'block';
        overlay.style.opacity = '0.78';
        requestAnimationFrame(() => { overlay.style.opacity = '0'; });
        setTimeout(cleanupOverlay, 380);
      } else {
        cleanupOverlay();
      }
      return;
    }

    if (dawnVfxRaf) {
      cancelAnimationFrame(dawnVfxRaf);
      dawnVfxRaf = 0;
    }

    document.body.classList.add('theme-transitioning');
    playThemeAcousticCue(wantNight);
    let activePreset = null;
    let activePatternSeed = 0;
    let dawnCanvasMeta = null;
    if (!wantNight) {
      activePatternSeed = dawnPatternIdx++;
      activePreset = applyDawnTyndallMaskCSS(activePatternSeed);
      document.documentElement.classList.add('theme-vt-dawn');
    } else {
      document.documentElement.classList.remove('theme-vt-dawn');
    }
    let vt = null;
    try {
      vt = document.startViewTransition(() => {
        document.documentElement.classList.add('theme-vt-snap');
        applyThemeDom(wantNight, true, true);

        overlay.className = 'theme-fx-overlay ' + (wantNight ? 'mode-eclipse' : 'mode-dawn');
        overlay.style.setProperty('--vt-ox', ox.toFixed(1) + 'px');
        overlay.style.setProperty('--vt-oy', oy.toFixed(1) + 'px');
        if (!wantNight) dawnCanvasMeta = setupDawnVfxCanvas(overlay, activePreset, vw, vh);
        else populateEclipseStars(overlay);
        overlay.style.visibility = 'visible';
        overlay.style.opacity = '1';
        overlay.style.display = 'block';
        overlay.style.viewTransitionName = 'theme-fx-overlay';

        populateOriginFlare(flareEl, wantNight);
        flareEl.style.left = ox.toFixed(1) + 'px';
        flareEl.style.top = oy.toFixed(1) + 'px';
        flareEl.style.visibility = 'visible';
        flareEl.style.opacity = '1';
        flareEl.style.display = 'block';
        flareEl.style.viewTransitionName = 'theme-origin-flare';
      });
    } catch (err) {
      applyThemeDom(wantNight, true, true);
      cleanupOverlay();
      return;
    }
    activeThemeVT = vt;

    vt.ready.then(() => {
      if (mySeq !== themeFxSeq) return;
      document.documentElement.classList.remove('theme-vt-snap');

      const rootDur = wantNight ? 680 : 660;

      /* 日食天体仪局部钻戒星芒瞬闪（独立顶层合成，破晓高反差焦糖金 + 棱镜青，入夜保持银紫月蚀） */
      const flareFrames = wantNight
        ? [
            { offset: 0.00, transform: 'scale(0.20) rotate(16deg)', opacity: 0.00 },
            { offset: 0.22, transform: 'scale(1.06) rotate(-4deg)', opacity: 0.96 },
            { offset: 0.56, transform: 'scale(1.18) rotate(-12deg)', opacity: 0.62 },
            { offset: 1.00, transform: 'scale(1.30) rotate(-20deg)', opacity: 0.00 },
          ]
        : [
            { offset: 0.00, transform: 'scale(0.18) rotate(-20deg)', opacity: 0.00 },
            { offset: 0.16, transform: 'scale(1.14) rotate(6deg)', opacity: 1.00 },
            { offset: 0.48, transform: 'scale(1.26) rotate(15deg)', opacity: 0.74 },
            { offset: 1.00, transform: 'scale(1.42) rotate(24deg)', opacity: 0.00 },
          ];
      const flareAnim = document.documentElement.animate(flareFrames, {
        duration: wantNight ? 430 : 440,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        fill: 'forwards',
        pseudoElement: '::view-transition-new(theme-origin-flare)',
      });
      flareAnim.onfinish = () => {
        if (mySeq === themeFxSeq) flareEl.style.visibility = 'hidden';
      };

      if (!wantNight) {
        /* 1+2+3+5) 暗夜 -> 暖纸：6 批纯真实光束（660ms 对称节奏）+ 独立无遮罩 60fps 光学 Canvas */
        const rootFrames = [
          { offset: 0.000, '--dawn-b1': 0, '--dawn-b2': 0, '--dawn-b3': 0, '--dawn-b4': 0, '--dawn-b5': 0, '--dawn-b6': 0, filter: 'brightness(1.22) saturate(1.14)' },
          { offset: 0.075, '--dawn-b1': 1, '--dawn-b2': 0, '--dawn-b3': 0, '--dawn-b4': 0, '--dawn-b5': 0, '--dawn-b6': 0, filter: 'brightness(1.22) saturate(1.14)' },
          { offset: 0.170, '--dawn-b1': 1, '--dawn-b2': 0, '--dawn-b3': 0, '--dawn-b4': 0, '--dawn-b5': 0, '--dawn-b6': 0, filter: 'brightness(1.19) saturate(1.12)' },
          { offset: 0.245, '--dawn-b1': 1, '--dawn-b2': 1, '--dawn-b3': 0, '--dawn-b4': 0, '--dawn-b5': 0, '--dawn-b6': 0, filter: 'brightness(1.20) saturate(1.13)' },
          { offset: 0.300, '--dawn-b1': 1, '--dawn-b2': 1, '--dawn-b3': 0, '--dawn-b4': 0, '--dawn-b5': 0, '--dawn-b6': 0, filter: 'brightness(1.17) saturate(1.10)' },
          { offset: 0.380, '--dawn-b1': 1, '--dawn-b2': 1, '--dawn-b3': 1, '--dawn-b4': 0, '--dawn-b5': 0, '--dawn-b6': 0, filter: 'brightness(1.17) saturate(1.10)' },
          { offset: 0.430, '--dawn-b1': 1, '--dawn-b2': 1, '--dawn-b3': 1, '--dawn-b4': 0, '--dawn-b5': 0, '--dawn-b6': 0, filter: 'brightness(1.14) saturate(1.08)' },
          { offset: 0.510, '--dawn-b1': 1, '--dawn-b2': 1, '--dawn-b3': 1, '--dawn-b4': 1, '--dawn-b5': 0, '--dawn-b6': 0, filter: 'brightness(1.14) saturate(1.08)' },
          { offset: 0.550, '--dawn-b1': 1, '--dawn-b2': 1, '--dawn-b3': 1, '--dawn-b4': 1, '--dawn-b5': 0, '--dawn-b6': 0, filter: 'brightness(1.10) saturate(1.06)' },
          { offset: 0.630, '--dawn-b1': 1, '--dawn-b2': 1, '--dawn-b3': 1, '--dawn-b4': 1, '--dawn-b5': 1, '--dawn-b6': 0, filter: 'brightness(1.10) saturate(1.06)' },
          { offset: 0.660, '--dawn-b1': 1, '--dawn-b2': 1, '--dawn-b3': 1, '--dawn-b4': 1, '--dawn-b5': 1, '--dawn-b6': 0, filter: 'brightness(1.07) saturate(1.04)' },
          { offset: 0.750, '--dawn-b1': 1, '--dawn-b2': 1, '--dawn-b3': 1, '--dawn-b4': 1, '--dawn-b5': 1, '--dawn-b6': 1, filter: 'brightness(1.06) saturate(1.04)' },
          { offset: 1.000, '--dawn-b1': 1, '--dawn-b2': 1, '--dawn-b3': 1, '--dawn-b4': 1, '--dawn-b5': 1, '--dawn-b6': 1, filter: 'brightness(1) saturate(1)' },
        ];

        const rootAnim = document.documentElement.animate(rootFrames, {
          duration: rootDur,
          easing: 'linear',
          fill: 'both',
          pseudoElement: '::view-transition-new(root)',
        });

        const fxAnim = document.documentElement.animate([
          { offset: 0.00, opacity: 1 },
          { offset: 0.96, opacity: 1 },
          { offset: 1.00, opacity: 0 },
        ], {
          duration: rootDur,
          easing: 'linear',
          fill: 'forwards',
          pseudoElement: '::view-transition-new(theme-fx-overlay)',
        });
        fxAnim.onfinish = () => {
          if (mySeq === themeFxSeq) overlay.style.visibility = 'hidden';
        };

        if (dawnCanvasMeta && dawnCanvasMeta.canvas && activePreset) {
          startDawnCanvasVfx(dawnCanvasMeta.canvas, dawnCanvasMeta.dpr, activePreset, vw, vh, rootDur, mySeq, activePatternSeed, rootAnim);
        }
      } else {
        /* 4a) 暖纸 -> 暗夜：动态流变液态弧线 + 暗调渐显 + 分组苏醒活星尘 */
        const umbraFrames = buildEclipseClipFrames(vw, vh, ox, oy);
        const rootEclipseFrames = umbraFrames.map((f) => {
          const t = f.offset;
          const br = t < 0.72 ? (0.90 + (t / 0.72) * 0.06) : (0.96 + ((t - 0.72) / 0.28) * 0.04);
          return { offset: t, clipPath: f.clipPath, filter: `brightness(${br.toFixed(3)})` };
        });
        const starFrames = umbraFrames.map((f) => {
          const t = f.offset;
          const op = t < 0.14 ? (t / 0.14) * 0.96
            : (t < 0.74 ? 0.96
              : (t < 0.95 ? Math.max(0, 0.96 * (1 - (t - 0.74) / 0.21)) : 0));
          return { offset: t, clipPath: f.clipPath, opacity: Number(op.toFixed(3)) };
        });

        document.documentElement.animate(rootEclipseFrames, {
          duration: rootDur,
          easing: 'linear',
          fill: 'both',
          pseudoElement: '::view-transition-new(root)',
        });
        const fxAnim = document.documentElement.animate(starFrames, {
          duration: rootDur,
          easing: 'linear',
          fill: 'forwards',
          pseudoElement: '::view-transition-new(theme-fx-overlay)',
        });
        fxAnim.onfinish = () => {
          if (mySeq === themeFxSeq) overlay.style.visibility = 'hidden';
        };
      }
    }).catch(() => {
      cleanupOverlay();
    });

    if (vt.updateCallbackDone && typeof vt.updateCallbackDone.catch === 'function') {
      vt.updateCallbackDone.catch(() => {});
    }

    vt.finished.catch(() => {}).finally(() => {
      if (activeThemeVT === vt) activeThemeVT = null;
      cleanupOverlay();
    });
  }

  function getActiveBoardScroll() {
    const bid = activeBoardId();
    const el = document.getElementById(bid);
    return el ? el.closest('.fretboard-scroll') : null;
  }

  function applyStageTilt(rx, ry) {
    const sc = getActiveBoardScroll();
    if (!sc) return;
    const isMob = (window.innerWidth || 1280) <= 760;
    if (document.body.classList.contains('xray-active') || isMob) {
      sc.style.transform = 'rotateX(0deg) rotateY(0deg)';
    } else {
      sc.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    }
  }

  function bindThemeToggles() {
    let savedTheme = 'night';
    try {
      const t = localStorage.getItem('luthier25d-theme');
      if (t === 'warm' || t === 'night') savedTheme = t;
    } catch (e) {}
    setNightTheme(savedTheme === 'night', false);
    const isMob = (window.innerWidth || 1280) <= 760;
    document.querySelectorAll('.fretboard-scroll').forEach((sc) => {
      sc.style.transform = isMob ? 'rotateX(0deg) rotateY(0deg)' : 'rotateX(6.2deg) rotateY(0deg)';
    });

    ['btnNightToggle', 'homeNightPill'].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) btn.addEventListener('click', () => switchNightTheme(!document.body.classList.contains('theme-night'), btn));
    });
  }

  /* 动态舞台聚光灯 + 首页/舞台 2.5D 视差（直接写合成层 transform，零全页 CSS 变量重算） */
  function bind25dParallaxAndSpotlight() {
    const spot = document.getElementById('stageSpotlight');
    let mouseRaf = 0;
    let lastX = window.innerWidth / 2;
    let lastY = window.innerHeight / 2;

    window.addEventListener('mousemove', (e) => {
      if (document.body.classList.contains('modal-open')) return;
      lastX = e.clientX;
      lastY = e.clientY;
      if (mouseRaf) return;
      mouseRaf = requestAnimationFrame(() => {
        mouseRaf = 0;
        const vw = window.innerWidth || 1440;
        const vh = window.innerHeight || 900;
        const nx = lastX / vw;
        const ny = lastY / vh;
        if (spot) {
          spot.style.transform = `translate3d(${lastX.toFixed(1)}px, ${lastY.toFixed(1)}px, 0)`;
        }
        if ((window.homeIntro && window.homeIntro.running)
          || document.body.classList.contains('theme-transitioning')) return;

        if (document.body.classList.contains('on-home')) {
          if (window.homeIntro && typeof window.homeIntro.setIdleTilt === 'function') {
            window.homeIntro.setIdleTilt((0.5 - ny) * 4.5, (nx - 0.5) * 6.0);
          }
        } else if (!document.body.classList.contains('xray-active')) {
          applyStageTilt(6.2 + (0.5 - ny) * 2.0, (nx - 0.5) * 2.0);
        }
      });
    }, { passive: true });
  }

  /* ------------------------------------------------------------------
   *  2) 顶栏四模式直切 + 滑出式数据抽屉 + 倒放收镜回主页
   * ------------------------------------------------------------------ */
  function syncNavTabs() {
    const m = curMode();
    document.querySelectorAll('#luthierNav .lnav-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === m);
    });
  }

  function bindTopNavAndDrawer() {
    document.querySelectorAll('#luthierNav .lnav-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (window.homeIntro && window.homeIntro.running) return;
        if (activeThemeVT) {
          try { activeThemeVT.skipTransition(); } catch (e) {}
          activeThemeVT = null;
        }
        const g = gft();
        const mode = btn.dataset.mode;
        if (!g || !mode) return;
        if (document.body.classList.contains('xray-active')) setXRayActive(false);
        const targetBoardId = MODE_BOARD_ID[mode];
        if (targetBoardId && typeof boardSvg !== 'undefined' && boardSvg.syncThemeFilter) {
          boardSvg.syncThemeFilter([targetBoardId]);
        }
        g.enterMode(mode);
        syncNavTabs();
        if (typeof boardSvg !== 'undefined' && boardSvg.resize) {
          requestAnimationFrame(() => boardSvg.resize());
        }
        syncAllTelemetry();
      });
    });

    /* 数据抽屉背景、顶部收起栏与开关 */
    let backdrop = document.getElementById('sideDrawerBackdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'sideDrawerBackdrop';
      backdrop.className = 'side-drawer-backdrop';
      document.body.appendChild(backdrop);
    }
    const drawerBtn = document.getElementById('btnSideDrawer');
    const toggleDrawer = (force) => {
      const open = typeof force === 'boolean' ? force : !document.body.classList.contains('side-drawer-open');
      document.body.classList.toggle('side-drawer-open', open);
      if (drawerBtn) drawerBtn.classList.toggle('active', open);
    };
    const sideEl = document.querySelector('.layout > aside.side');
    if (sideEl && !sideEl.querySelector('.luthier-drawer-head')) {
      const head = document.createElement('div');
      head.className = 'luthier-drawer-head';
      head.innerHTML = '<strong>详细练习数据</strong><button type="button" class="luthier-drawer-close">✕ 收起</button>';
      head.querySelector('.luthier-drawer-close').addEventListener('click', () => toggleDrawer(false));
      sideEl.insertBefore(head, sideEl.firstChild);
    }
    if (drawerBtn) drawerBtn.addEventListener('click', () => toggleDrawer());
    backdrop.addEventListener('click', () => toggleDrawer(false));

    /* 拦截 #btnHome 点击，播放优雅的零裁切倒放收镜动画再回主页 */
    const btnHome = document.getElementById('btnHome');
    if (btnHome) {
      btnHome.addEventListener('click', (e) => {
        const g = gft();
        if (!g || !window.homeIntro || typeof window.homeIntro.playReverse !== 'function') return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (window.homeIntro.running || themeSwitchBusy || activeThemeVT) return;
        if (g.audio && typeof g.audio.stopChord === 'function') g.audio.stopChord();
        toggleDrawer(false);
        if (document.body.classList.contains('xray-active')) setXRayActive(false);
        window.homeIntro.playReverse(() => {
          g.showHome();
          refreshHomeMastery();
        }, curMode());
      }, true);
    }
  }

  /* ------------------------------------------------------------------
   *  3) 入场柔和 E 大调琶音（主页已保持极简纯净，不显示试拨弦控件）
   * ------------------------------------------------------------------ */
  function bindHomeStrum() {
    window.addEventListener('luthier:intro-strum', () => {
      const g = gft();
      if (!g || !g.audio) return;
      if (g.store && g.store.settings && g.store.settings.muted) return;
      const run = () => {
        const arp = [40, 47, 52, 56, 59, 64];
        arp.forEach((midi, idx) => {
          setTimeout(() => {
            try { g.audio.play(midi, 0.34, { poly: true }); } catch (e) {}
          }, idx * 38);
        });
      };
      if (!g.audio.ready && typeof g.audio.init === 'function') {
        Promise.resolve(g.audio.init()).then(run).catch(() => {});
      } else {
        run();
      }
    });
  }

  /* ------------------------------------------------------------------
   *  4) 舞台推轨芯片 + 行内遥测 + 硬件控制条 + 黄铜音量旋钮
   * ------------------------------------------------------------------ */
  function enhancePracticeDeskUI() {
    /* A) 为四个模式的 .fb-bar 注入平滑推轨芯片 + 底部物理弦颤说明 + X-Ray 薄弱区浮标 */
    const specs = [
      { mode: 'note',     viewId: 'noteView',     boardId: 'fretboard' },
      { mode: 'pos',      viewId: 'posView',      boardId: 'posFretboard' },
      { mode: 'chord',    viewId: 'chordView',    boardId: 'chordFretboard' },
      { mode: 'interval', viewId: 'intervalView', boardId: 'intervalFretboard' },
    ];
    const CHIP_DEFS = {
      note: [
        { cam: 'open',      range: '1-5',   label: '1–5' },
        { cam: 'stage',     range: '0-12',  label: '0–12' },
        { cam: 'mid',       range: '5-12',  label: '5–12' },
        { cam: 'highFocus', range: '12-21', label: '12–21' },
        { cam: 'high',      range: '0-21',  label: '全琴' },
      ],
      pos: [
        { cam: 'open',      range: '1-5',   label: '1–5' },
        { cam: 'stage',     range: '0-12',  label: '0–12' },
        { cam: 'mid',       range: '5-12',  label: '5–12' },
        { cam: 'highFocus', range: '12-21', label: '12–21' },
        { cam: 'high',      range: '0-21',  label: '全琴' },
      ],
      chord: [
        { cam: 'open',  range: '0-5',  label: '0–5' },
        { cam: 'stage', range: '0-12', label: '0–12' },
        { cam: 'mid',   range: '5-12', label: '5–12' },
        { cam: 'high',  range: '0-12', label: '全琴' },
      ],
      interval: [
        { cam: 'stage',     range: '0-12',  label: '0–12' },
        { cam: 'mid',       range: '5-12',  label: '5–12' },
        { cam: 'highFocus', range: '12-21', label: '12–21' },
        { cam: 'high',      range: '0-21',  label: '全琴' },
      ],
    };
    specs.forEach(({ mode, viewId, boardId }) => {
      const view = document.getElementById(viewId);
      if (!view) return;
      const wrap = view.querySelector('.fretboard-wrap');
      const bar = wrap && wrap.querySelector('.fb-bar');
      if (bar && !bar.querySelector('.luthier-cam-chips')) {
        const chips = document.createElement('div');
        chips.className = 'luthier-cam-chips';
        chips.dataset.mode = mode;
        const defs = CHIP_DEFS[mode] || CHIP_DEFS.note;
        chips.innerHTML = defs.map((d) =>
          `<button type="button" class="lcam-chip${d.cam === 'stage' ? ' active' : ''}" data-cam="${d.cam}" data-range="${d.range}">${d.label}</button>`
        ).join('');
        chips.querySelectorAll('.lcam-chip').forEach((btn) => {
          btn.addEventListener('click', () => {
            const g = gft();
            if (g && typeof g.isModeAnswering === 'function' && g.isModeAnswering(mode)) {
              return;
            }
            if (g && typeof g.switchQuickRange === 'function') {
              g.switchQuickRange(mode, btn.dataset.range, btn.dataset.cam);
            } else if (typeof boardSvg !== 'undefined' && boardSvg.setCamera) {
              boardSvg.setCamera(btn.dataset.cam, [boardId], true);
            }
            syncCameraChipsState();
          });
        });
        bar.appendChild(chips);
        if (typeof boardSvg !== 'undefined' && boardSvg.views && boardSvg.views[boardId]) {
          const curP = boardSvg.views[boardId].camPreset || 'stage';
          chips.querySelectorAll('.lcam-chip').forEach((b) => {
            b.classList.toggle('active', b.dataset.cam === curP);
          });
        }
      }
      if (wrap && !wrap.querySelector('.luthier-stage-caption')) {
        const cap = document.createElement('div');
        cap.className = 'luthier-stage-caption';
        cap.textContent = '延音流光槽实时指示剩余时间 · 拨弦触发指板共振';
        wrap.appendChild(cap);
      }
      if (wrap && !wrap.querySelector('.xray-weak-callout')) {
        const badge = document.createElement('div');
        badge.className = 'xray-weak-callout';
        badge.dataset.forBoard = boardId;
        wrap.appendChild(badge);
      }
    });

    /* B) 音名模式题头：插入掌握等级胶囊 + 右侧行内遥测条 */
    const noteLabel = document.querySelector('#noteView .prompt-label');
    if (noteLabel && !document.getElementById('luthierLevelPill')) {
      const pill = document.createElement('span');
      pill.id = 'luthierLevelPill';
      pill.className = 'luthier-level-pill neutral';
      pill.textContent = '未接触';
      noteLabel.appendChild(pill);
    }

    const buildChronoHtml = (miniId, valId) =>
      `<span class="luthier-mini-timer sg-chrono visible" id="${miniId}">` +
        '<svg class="chrono-dial" viewBox="0 0 38 38" width="38" height="38" aria-hidden="true">' +
          '<circle class="chrono-face" cx="19" cy="19" r="17.5"/>' +
          '<circle class="chrono-ticks" cx="19" cy="19" r="16"/>' +
          '<circle class="chrono-track" cx="19" cy="19" r="13.2"/>' +
          '<circle class="chrono-arc" cx="19" cy="19" r="13.2" pathLength="100" stroke-dasharray="100" stroke-dashoffset="0"/>' +
          '<rect class="chrono-core-dot" x="17.5" y="17.5" width="3" height="3" transform="rotate(45 19 19)"/>' +
        '</svg>' +
        '<span class="chrono-read">' +
          `<i class="chrono-val" id="${valId}">--</i>` +
          '<span class="chrono-lbl">倒计时</span>' +
        '</span>' +
      '</span>';

    const noteSide = document.querySelector('#noteView .prompt-side');
    if (noteSide && !document.getElementById('luthierTelemetry')) {
      const tel = document.createElement('div');
      tel.id = 'luthierTelemetry';
      tel.className = 'luthier-telemetry';
      tel.innerHTML =
        '<div class="lt-metrics">' +
          '<span class="lt-item amber"><b id="ltCombo">0</b>连对</span>' +
          '<span class="lt-item"><b id="ltRound">0/10</b>本轮</span>' +
          '<span class="lt-item green"><b id="ltRate">—</b>正确率</span>' +
          '<span class="lt-item"><b id="ltDue">—</b>下次复习</span>' +
          '<span class="sg-tel-sep" aria-hidden="true"></span>' +
          buildChronoHtml('ltMiniTimer', 'ltMiniTimerVal') +
        '</div>' +
        '<div class="lt-dots" id="ltDots"></div>';
      noteSide.appendChild(tel);
    }

    /* 为找位置 / 和弦 / 音程模式注入统一的天文计秒大仪表 */
    [
      { sideSel: '#posView .pos-head-side', miniId: 'posMiniTimer', valId: 'posMiniTimerVal' },
      { sideSel: '#chordView .chord-head-side', miniId: 'chordMiniTimer', valId: 'chordMiniTimerVal' },
      { sideSel: '#intervalView .interval-head-side', miniId: 'intervalMiniTimer', valId: 'intervalMiniTimerVal' },
    ].forEach(({ sideSel, miniId, valId }) => {
      const side = document.querySelector(sideSel);
      if (side && !document.getElementById(miniId)) {
        const tmp = document.createElement('div');
        tmp.innerHTML = buildChronoHtml(miniId, valId);
        side.appendChild(tmp.firstElementChild);
      }
    });

    /* 监听镜头切换，同步芯片激活态与音孔/迷你计时显隐（由 boardSvg 按真实视口可见性统一判定） */
    window.addEventListener('luthier:camera-change', (ev) => {
      const { id, preset } = (ev && ev.detail) || {};
      const viewMap = { fretboard: 'noteView', posFretboard: 'posView', chordFretboard: 'chordView', intervalFretboard: 'intervalView' };
      const vid = viewMap[id];
      const v = (typeof boardSvg !== 'undefined' && boardSvg.views) ? boardSvg.views[id] : null;
      if (v && typeof boardSvg._syncSoundholeVisibility === 'function') {
        boardSvg._syncSoundholeVisibility(id, v);
      }
      const shVis = v && typeof v.soundholeVisible === 'boolean' ? v.soundholeVisible : (preset === 'high');
      if (vid) {
        const view = document.getElementById(vid);
        if (view) {
          view.querySelectorAll('.lcam-chip').forEach((b) => {
            b.classList.toggle('active', b.dataset.cam === preset);
          });
          view.classList.toggle('cam-soundhole', shVis);
          const wrap = view.querySelector('.fretboard-wrap');
          const focused = preset === 'mid' || preset === 'highFocus';
          if (wrap) {
            wrap.classList.toggle('cam-open', preset === 'open' || focused);
            wrap.classList.toggle('cam-focused', focused);
          }
        }
      }
      const mini = document.getElementById('ltMiniTimer');
      if (mini && id === 'fretboard') {
        mini.classList.toggle('visible', !shVis);
      }
    });

    /* C) 音名模式硬件控制条：加入黄铜 X-Ray 开关 + 快捷键提示 */
    const listenBar = document.querySelector('#noteView .listen-bar');
    if (listenBar && !document.getElementById('btnXRayToggle')) {
      const xrayBtn = document.createElement('button');
      xrayBtn.type = 'button';
      xrayBtn.id = 'btnXRayToggle';
      xrayBtn.className = 'luthier-hw-btn';
      xrayBtn.title = '长按 Tab 或点击开启指板记忆光谱透视';
      xrayBtn.innerHTML =
        '<svg class="sp-prism-ico" viewBox="0 0 18 18" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<polygon points="9,1.8 16.2,9 9,16.2 1.8,9"/>' +
          '<circle cx="9" cy="9" r="2.2"/>' +
        '</svg>' +
        '<span class="sp-lbl">指板透视</span>' +
        '<kbd class="sp-kbd">Tab</kbd>' +
        '<span class="hw-slot"><span class="hw-brass"></span></span>';
      xrayBtn.addEventListener('click', () => {
        xrayLatched = !xrayLatched;
        setXRayActive(xrayLatched);
      });
      listenBar.appendChild(xrayBtn);
    }

    const noteView = document.getElementById('noteView');
    if (noteView && !noteView.querySelector('.luthier-shortcut-hint')) {
      const hint = document.createElement('div');
      hint.className = 'luthier-shortcut-hint';
      hint.textContent = '快捷键：1–7 选音名 · Space 重听 · 长按 Tab 指板透视 · 点击音孔重听 · Esc 返回主页';
      noteView.appendChild(hint);
    }

    /* D) X-Ray 顶部图例横幅与底部诊断特训 Dock（挂载到 .layout 内，所有模式共享） */
    const layout = document.querySelector('.layout');
    if (layout && !document.getElementById('xrayBanner')) {
      const banner = document.createElement('div');
      banner.id = 'xrayBanner';
      banner.className = 'xray-banner';
      banner.innerHTML =
        '<div>' +
          '<div class="xray-pill-tag"><i style="width:6px;height:6px;border-radius:50%;background:#F5B461;display:inline-block"></i>X-RAY MASTERY OVERLAY · 按住 TAB 透视中</div>' +
          '<h2>全指板记忆光谱透视</h2>' +
        '</div>' +
        '<div class="xray-legend">' +
          '<span class="xl-item"><i class="xl-dot" style="background:#34D399"></i>稳固掌握</span>' +
          '<span class="xl-item"><i class="xl-dot" style="background:#F59E0B"></i>熟悉巩固</span>' +
          '<span class="xl-item"><i class="xl-dot" style="background:#F87171"></i>薄弱重学</span>' +
          '<span class="xl-item"><i class="xl-dot" style="background:#64748B"></i>尚未接触</span>' +
        '</div>';
      layout.insertBefore(banner, layout.firstChild);
    }

    if (layout && !document.getElementById('xrayDock')) {
      const dock = document.createElement('div');
      dock.id = 'xrayDock';
      dock.className = 'xray-dock';
      dock.innerHTML =
        '<div>' +
          '<div class="xd-title" id="xdTitle">全指板记忆光谱诊断</div>' +
          '<div class="xd-sub" id="xdSub">正在汇总你的真实练习记录…</div>' +
        '</div>' +
        '<div class="xd-actions">' +
          '<button type="button" class="btn-dark-ghost" id="xdDemoBtn">预览示例光谱</button>' +
          '<button type="button" class="btn-amber-solid" id="xdCloseBtn">退出透视</button>' +
        '</div>';
      layout.appendChild(dock);

      dock.querySelector('#xdCloseBtn').addEventListener('click', () => {
        xrayLatched = false;
        xrayTabHeld = false;
        setXRayActive(false);
      });
      dock.querySelector('#xdDemoBtn').addEventListener('click', () => {
        xrayDemoMode = !xrayDemoMode;
        dock.querySelector('#xdDemoBtn').textContent = xrayDemoMode ? '切回真实记录' : '预览示例光谱';
        refreshXRayOverlay();
      });
    }
  }

  /* ------------------------------------------------------------------
   *  5) 物理阻尼弦颤自动挂接 + 音孔点击重听
   * ------------------------------------------------------------------ */
  function hookAudioVibration() {
    const g = gft();
    if (!g || !g.audio || g.audio.__luthierHooked) return;
    g.audio.__luthierHooked = true;

    const origPlay = g.audio.play.bind(g.audio);
    g.audio.play = function wrappedPlay(midi, ...rest) {
      const res = origPlay(midi, ...rest);
      try {
        const playOpts = rest[1];
        if (playOpts && playOpts.skipVisual) {
          if (!document.body.classList.contains('on-home') && typeof boardSvg !== 'undefined' && boardSvg.pulseSoundhole) {
            boardSvg.pulseSoundhole(activeBoardId());
          }
          return res;
        }
        /* file:// 本地降级模式里 playChord 会用 { poly: true } 逐个回调 play，
           此时 wrappedChord 已经调度了完整顺序的和弦星座，避免重复触发乱序单音 */
        if (playOpts && playOpts.poly) return res;
        if (!document.body.classList.contains('on-home') && typeof boardSvg !== 'undefined' && boardSvg.pluck) {
          const mode = curMode();
          const bid = activeBoardId();
          if (playOpts && playOpts.cell && playOpts.cell.s >= 1 && playOpts.cell.s <= 6 && playOpts.cell.f >= 0) {
            boardSvg.pluck(Number(playOpts.cell.s), Number(playOpts.cell.f), bid);
          } else if (mode === 'note' && g.round && g.round.current) {
            boardSvg.pluck(g.round.current.s, g.round.current.f, bid);
          } else if (mode === 'pos' && g.round && g.round.state === 'asking' && !(g.store && g.store.settings && g.store.settings.posFreeClick)) {
            /* 找位置答题中播放目标音（无显式用户点击格）：只做音孔声波脉动，绝不反推品格闪出光环或震弦透题 */
            if (boardSvg.pulseSoundhole) boardSvg.pulseSoundhole(bid);
          } else {
            /* 优先在当前指板已显示的 marks / picks / question 中匹配同音高真实按位（如音程起点 A、找位置刚点格） */
            let picked = null;
            const targetMidi = Number(midi);
            const v = boardSvg.views && boardSvg.views[bid];
            const lp = v && v.lastPaint;
            if (lp) {
              const cand = []
                .concat(lp.marks || [])
                .concat(lp.picks || [])
                .concat(lp.question ? [lp.question] : []);
              for (const item of cand) {
                if (item && item.s >= 1 && item.s <= 6 && item.f >= 0) {
                  if ((OPEN_MIDI[item.s] + Number(item.f)) === targetMidi) {
                    picked = { s: Number(item.s), f: Number(item.f) };
                    break;
                  }
                }
              }
            }
            if (!picked) {
              const minF = (typeof boardSvg.minFretOf === 'function') ? boardSvg.minFretOf(bid) : 0;
              const maxF = boardSvg.maxFretOf(bid);
              for (let s = 1; s <= 6; s++) {
                const f = targetMidi - OPEN_MIDI[s];
                if (f >= minF && f <= maxF) { picked = { s, f }; break; }
              }
              if (!picked) {
                for (let s = 1; s <= 6; s++) {
                  const f = targetMidi - OPEN_MIDI[s];
                  if (f >= 0 && f <= 21) { picked = { s, f }; break; }
                }
              }
            }
            if (picked) boardSvg.pluck(picked.s, picked.f, bid);
          }
        }
      } catch (e) {}
      return res;
    };

    if (typeof g.audio.playChord === 'function') {
      const origChord = g.audio.playChord.bind(g.audio);
      g.audio.playChord = function wrappedChord(notes, opts) {
        const res = origChord.apply(this, arguments);
        try {
          if (!document.body.classList.contains('on-home') && typeof boardSvg !== 'undefined' && boardSvg.pluckChord && Array.isArray(notes)) {
            const mode = curMode();
            const bid = activeBoardId();
            const v = boardSvg.views && boardSvg.views[bid];
            const lp = v && v.lastPaint;
            const strumType = (opts && opts.strum) || 'strum';
            const rawMs = (opts && typeof opts.msPerString === 'number') ? opts.msPerString : 18;
            const visibleCells = [];
            if (lp) {
              const kindRank = (k) => (k === 'answer' ? 0 : (k === 'iroot' || k === 'itarget' ? 1 : (k === 'ifaint' ? 5 : 2)));
              []
                .concat(lp.marks || [])
                .concat(lp.picks || [])
                .forEach((p) => {
                  if (p && p.s >= 1 && p.s <= 6 && p.f >= 0 && p.kind !== 'wrong' && p.kind !== 'bad') {
                    visibleCells.push({ s: Number(p.s), f: Number(p.f), kind: p.kind || 'picked', rank: kindRank(p.kind) });
                  }
                });
              visibleCells.sort((a, b) => a.rank - b.rank);
            }

            /* 把 { midi, stringNumber } / { s, f } / 纯 midi 数组全部精准还原为 { s, f } */
            let list = notes.map((n) => {
              if (typeof n === 'object' && n) {
                if (typeof n.s === 'number' && typeof n.f === 'number') {
                  return { s: n.s, f: n.f };
                }
                if (typeof n.stringNumber === 'number' && typeof n.midi === 'number') {
                  const s = Number(n.stringNumber);
                  const f = Math.round(Number(n.midi) - (OPEN_MIDI[s] || 40));
                  if (s >= 1 && s <= 6 && f >= 0 && f <= 21) return { s, f };
                }
                if (typeof n.midi === 'number') {
                  const hit = visibleCells.find((c) => (OPEN_MIDI[c.s] + c.f) === Number(n.midi));
                  if (hit) return { s: hit.s, f: hit.f };
                }
              }
              const mNum = Number(n);
              if (isFinite(mNum)) {
                const hit = visibleCells.find((c) => (OPEN_MIDI[c.s] + c.f) === mNum);
                if (hit) return { s: hit.s, f: hit.f };
                const minF = (typeof boardSvg.minFretOf === 'function') ? boardSvg.minFretOf(bid) : 0;
                const maxF = boardSvg.maxFretOf(bid);
                for (let s = 6; s >= 1; s--) {
                  const f = mNum - OPEN_MIDI[s];
                  if (f >= minF && f <= maxF) return { s, f };
                }
                for (let s = 6; s >= 1; s--) {
                  const f = mNum - OPEN_MIDI[s];
                  if (f >= 0 && f <= 21) return { s, f };
                }
              }
              return null;
            }).filter(Boolean);

            /* 防泄题守卫：和弦 A 玩法答题中若播放的是「参考答案音」（并未摆在指板上），只播音孔脉动不剧透星位 */
            if (mode === 'chord' && g.chord && g.chord.play === 'a' && g.chord.state === 'asking' && !g.chord.revealAnswer) {
              const visSet = new Set(visibleCells.map((c) => `${c.s}-${c.f}`));
              const allVisible = list.length > 0 && list.every((c) => visSet.has(`${c.s}-${c.f}`));
              if (!allVisible) {
                boardSvg.pulseSoundhole(bid);
                return res;
              }
            }

            /* 和弦 A 玩法答错诊断态（第一拍）：播用户摆的错音时只触发物理震弦与音孔脉动，
               不叠加持久星座连线，避免把红/黄/绿诊断星盖住或错连在一起。 */
            if (mode === 'chord' && g.chord && g.chord.play === 'a'
                && g.chord.state === 'answered' && g.chord.lastOk === false && !g.chord.revealAnswer) {
              list.forEach((n) => {
                if (window.luthierFx && typeof window.luthierFx.pluck === 'function') {
                  window.luthierFx.pluck(bid, n.s, n.f, { strength: 0.85, glow: 0.35, ripple: false });
                }
              });
              boardSvg.pulseSoundhole(bid);
              return res;
            }

            if (list.length) {
              const isInterval = mode === 'interval';
              if (isInterval) {
                /* 音程揭晓：只按 450ms 间隔逐弦物理震弦 + 音孔脉动，
                   持久连线统一交由 boardSvg.paint 的 intervalLinks（A → B / A → 正解）绘制，
                   避免额外生成蓝色 chordStars 星座盖住绿星或错连到次要同音位 ifaint。 */
                const stepMs = Math.max(120, Math.min(600, rawMs));
                list.forEach((n, idx) => {
                  const fire = () => {
                    if (window.luthierFx && typeof window.luthierFx.pluck === 'function') {
                      window.luthierFx.pluck(bid, n.s, n.f, { strength: 0.94, glow: 0.55, ripple: true });
                    }
                    if (idx === 0) boardSvg.pulseSoundhole(bid);
                  };
                  if (idx === 0) fire();
                  else setTimeout(fire, idx * stepMs);
                });
                return res;
              }
              const direction = strumType === 'strumUp' ? 'up' : 'down';
              const stepMs = strumType === 'block' ? 18 : 52;
              boardSvg.pluckChord(list, bid, { direction, stepMs, persist: mode === 'chord' });
            }
          }
        } catch (e) {}
        return res;
      };
    }

    /* 点击真实五环音孔直接触发当前模式的重听按钮 */
    window.addEventListener('luthier:soundhole-click', () => {
      const m = curMode();
      const map = { note: '#btnListen', pos: '#posListen', chord: '#chordListen', interval: '#intervalListen' };
      const btn = document.querySelector(map[m] || '#btnListen');
      if (btn && !btn.disabled) btn.click();
    });
  }

  /* ------------------------------------------------------------------
   *  6) 音孔共振 HUD & 行内遥测 & 主页掌握度 实时同步
   * ------------------------------------------------------------------ */
  function readRingFrac(ringId) {
    const ring = document.getElementById(ringId);
    if (!ring) return { frac: 1, tone: 'amber' };
    const off = parseFloat(ring.style.strokeDashoffset || '0');
    const frac = isFinite(off) ? Math.max(0, Math.min(1, 1 - off / 213.6)) : 1;
    let tone = 'amber';
    if (ring.classList.contains('idle-ring')) tone = 'idle';
    else if (ring.classList.contains('danger')) tone = 'danger';
    else if (ring.classList.contains('warn')) tone = 'warn';
    return { frac, tone };
  }

  function syncSoundholeHud() {
    if (typeof boardSvg === 'undefined' || !boardSvg.loaded) return;
    if (document.body.classList.contains('xray-active')) return;
    const pairs = [
      { boardId: 'fretboard',         numId: 'timerNum',         ringId: 'ringFg',         miniId: 'ltMiniTimer',       valId: 'ltMiniTimerVal' },
      { boardId: 'posFretboard',      numId: 'posTimerNum',      ringId: 'posRingFg',      miniId: 'posMiniTimer',      valId: 'posMiniTimerVal' },
      { boardId: 'chordFretboard',    numId: 'chordTimerNum',    ringId: 'chordRingFg',    miniId: 'chordMiniTimer',    valId: 'chordMiniTimerVal' },
      { boardId: 'intervalFretboard', numId: 'intervalTimerNum', ringId: 'intervalRingFg', miniId: 'intervalMiniTimer', valId: 'intervalMiniTimerVal' },
    ];
    let anyTimingActive = false;
    pairs.forEach(({ boardId, numId, ringId, miniId, valId }) => {
      const numEl = document.getElementById(numId);
      if (!numEl) return;
      const txt = (numEl.textContent || '--').trim();
      const { frac, tone } = readRingFrac(ringId);
      let sub = '音孔共振计时';
      if (txt === '∞') sub = '自由不限时';
      else if (tone === 'idle' || txt === '--' || txt === '–') sub = '点击开始计时';
      else if (frac > 0.001) anyTimingActive = true;

      boardSvg.updateSoundhole({ frac, text: txt, sub, tone, ids: [boardId] });

      const mv = document.getElementById(valId);
      const pill = document.getElementById(miniId);
      const formatted = (txt !== '--' && txt !== '–' && txt !== '∞') ? (txt + 's') : txt;
      if (mv && mv.textContent !== formatted) mv.textContent = formatted;
      if (pill) {
        const isIdle = (tone === 'idle' || txt === '--' || txt === '–');
        const isInf = (txt === '∞');
        pill.classList.toggle('is-idle', isIdle);
        pill.classList.toggle('is-danger', tone === 'danger' || (!isIdle && !isInf && frac <= 0.28));
        pill.classList.toggle('is-warn', tone === 'warn');
        const arc = pill.querySelector('.chrono-arc');
        if (arc) {
          const arcFrac = isInf ? 1 : (isIdle ? 1 : Math.max(0, Math.min(1, frac)));
          const off = (100 * (1 - arcFrac)).toFixed(1);
          if (arc.style.strokeDashoffset !== off) arc.style.strokeDashoffset = off;
        }
        const lbl = pill.querySelector('.chrono-lbl');
        if (lbl) {
          const wantLbl = isInf ? '不限时' : (isIdle ? '待计时' : '倒计时');
          if (lbl.textContent !== wantLbl) lbl.textContent = wantLbl;
        }
      }
    });
    if (anyTimingActive && window.luthierFx && typeof window.luthierFx.wake === 'function') {
      window.luthierFx.wake();
    }
  }

  function syncCameraChipsState() {
    const g = gft();
    const map = [
      { mode: 'note',     viewId: 'noteView',     boardId: 'fretboard' },
      { mode: 'pos',      viewId: 'posView',      boardId: 'posFretboard' },
      { mode: 'chord',    viewId: 'chordView',    boardId: 'chordFretboard' },
      { mode: 'interval', viewId: 'intervalView', boardId: 'intervalFretboard' },
    ];
    map.forEach(({ mode, viewId, boardId }) => {
      const view = document.getElementById(viewId);
      if (!view) return;
      const chips = view.querySelector('.luthier-cam-chips');
      if (!chips) return;
      const locked = !!(g && typeof g.isModeAnswering === 'function' && g.isModeAnswering(mode));
      const v = (typeof boardSvg !== 'undefined' && boardSvg.views) ? boardSvg.views[boardId] : null;
      const curPreset = (v && v.camPreset) || 'stage';
      chips.classList.toggle('is-locked', locked);
      chips.title = locked ? '本题作答中已锁定把位范围，提交或本轮结束后可切换' : '切换把位范围与聚焦视角（仅出可视区内题目）';
      chips.querySelectorAll('.lcam-chip').forEach((b) => {
        b.disabled = locked;
        b.classList.toggle('active', b.dataset.cam === curPreset);
      });
    });
  }

  let meteorUid = 0;

  function ensureMeteorRange(inp) {
    if (!inp || inp.type !== 'range') return null;
    if (inp.parentElement && inp.parentElement.classList.contains('sg-meteor-range')) {
      return inp.parentElement;
    }
    const gid = 'sgMGlow_' + (inp.id || (++meteorUid));
    const wrap = document.createElement('div');
    wrap.className = 'sg-meteor-range';
    inp.parentNode.insertBefore(wrap, inp);
    wrap.appendChild(inp);

    const visual = document.createElement('div');
    visual.className = 'sg-meteor-visual';
    visual.setAttribute('aria-hidden', 'true');
    visual.innerHTML =
      '<div class="sg-meteor-rail"></div>' +
      '<div class="sg-meteor-ticks"></div>' +
      '<div class="sg-meteor-tail-clip">' +
        '<div class="sg-meteor-tail"></div>' +
        '<div class="sg-meteor-coreline"></div>' +
        '<div class="sg-meteor-dust"></div>' +
      '</div>' +
      '<div class="sg-meteor-head">' +
        '<svg class="sg-meteor-star" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">' +
          '<defs>' +
            `<radialGradient id="${gid}" cx="50%" cy="50%" r="50%">` +
              '<stop offset="0%" stop-color="currentColor" stop-opacity="0.82"/>' +
              '<stop offset="44%" stop-color="currentColor" stop-opacity="0.28"/>' +
              '<stop offset="100%" stop-color="currentColor" stop-opacity="0"/>' +
            '</radialGradient>' +
          '</defs>' +
          `<circle cx="16" cy="16" r="15" fill="url(#${gid})"/>` +
          '<path class="sg-m-cross-diag" d="M16 9.5 L17.3 14.7 L22.5 16 L17.3 17.3 L16 22.5 L14.7 17.3 L9.5 16 L14.7 14.7 Z" transform="rotate(45 16 16)"/>' +
          '<path class="sg-m-star-main" d="M16 2.5 L18 13.7 L30 16 L18 18.3 L16 29.5 L14 18.3 L3.2 16 L14 13.7 Z"/>' +
          '<circle class="sg-m-core" cx="16" cy="16" r="2.8"/>' +
        '</svg>' +
      '</div>' +
      '<div class="sg-meteor-sparks"></div>';
    wrap.insertBefore(visual, inp);
    return wrap;
  }

  function spawnMeteorSparks(wrap, dir, count) {
    if (!wrap || wrap.classList.contains('is-off')) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = wrap.querySelector('.sg-meteor-sparks');
    if (!box) return;
    const ratio = parseFloat(wrap.style.getPropertyValue('--range-ratio')) || 0;
    const now = performance.now();
    if (wrap._lastSparkAt && now - wrap._lastSparkAt < 55) return;
    wrap._lastSparkAt = now;
    const n = count || 3;
    for (let i = 0; i < n; i++) {
      const sp = document.createElement('i');
      sp.className = 'sg-meteor-spark' + (i === 0 ? ' star' : '');
      const dx = (dir >= 0 ? -1 : 1) * (10 + Math.random() * 24) + (Math.random() - 0.5) * 8;
      const dy = (Math.random() - 0.5) * 20;
      sp.style.left = `calc(10px + (100% - 20px) * ${ratio.toFixed(4)})`;
      sp.style.setProperty('--dx', dx.toFixed(1) + 'px');
      sp.style.setProperty('--dy', dy.toFixed(1) + 'px');
      box.appendChild(sp);
      setTimeout(() => sp.remove(), 460);
    }
  }

  function syncSettingsRangeFills(burstInp) {
    const modal = document.getElementById('settingsModal');
    if (!modal || modal.hidden) return;
    modal.querySelectorAll('input[type="range"]').forEach((inp) => {
      const wrap = ensureMeteorRange(inp);
      const min = Number(inp.min);
      const max = Number(inp.max);
      const val = Number(inp.value);
      const isOff = inp.classList.contains('off');
      let ratio = 0;
      if (!isOff && isFinite(min) && isFinite(max) && max > min && isFinite(val)) {
        ratio = Math.max(0, Math.min(1, (val - min) / (max - min)));
      }
      const prevRatio = typeof inp._meteorPrevRatio === 'number' ? inp._meteorPrevRatio : ratio;
      const pctStr = (ratio * 100).toFixed(2) + '%';
      const ratioStr = ratio.toFixed(4);
      if (inp.style.getPropertyValue('--range-pct') !== pctStr) {
        inp.style.setProperty('--range-pct', pctStr);
      }
      if (wrap) {
        if (wrap.style.getPropertyValue('--range-pct') !== pctStr) {
          wrap.style.setProperty('--range-pct', pctStr);
          wrap.style.setProperty('--range-ratio', ratioStr);
        }
        if (wrap.classList.contains('is-off') !== isOff) {
          wrap.classList.toggle('is-off', isOff);
        }
        if (Math.abs(ratio - prevRatio) > 0.008 && !isOff && (burstInp === inp || burstInp === 'click')) {
          spawnMeteorSparks(wrap, ratio >= prevRatio ? 1 : -1, burstInp === inp ? 2 : 4);
        }
      }
      inp._meteorPrevRatio = ratio;
    });
  }

  function bindSettingsRangeFills() {
    const syncModalOpenState = () => {
      const open = isModalOpen();
      const wasOpen = document.body.classList.contains('modal-open');
      if (open !== wasOpen) {
        document.body.classList.toggle('modal-open', open);
        if (!open) {
          if (window.luthierFx && typeof window.luthierFx.wake === 'function') window.luthierFx.wake();
          requestAnimationFrame(syncAllTelemetry);
        }
      }
    };
    ['settingsModal', 'statsModal', 'helpModal'].forEach((id) => {
      const m = document.getElementById(id);
      if (!m || m.dataset.modalOpenObs) return;
      m.dataset.modalOpenObs = '1';
      new MutationObserver(syncModalOpenState).observe(m, { attributes: true, attributeFilter: ['hidden'] });
    });
    syncModalOpenState();

    const modal = document.getElementById('settingsModal');
    if (!modal || modal.dataset.rangeFillBound) return;
    modal.dataset.rangeFillBound = '1';
    /* 预先把设置弹窗内全部 9 个滑块升级为流星滑轨容器 */
    modal.querySelectorAll('input[type="range"]').forEach(ensureMeteorRange);
    const queueSync = (burst) => requestAnimationFrame(() => syncSettingsRangeFills(burst));
    modal.addEventListener('input', (e) => {
      if (e.target && e.target.type === 'range') syncSettingsRangeFills(e.target);
    });
    modal.addEventListener('pointerdown', (e) => {
      const wrap = e.target && e.target.closest ? e.target.closest('.sg-meteor-range') : null;
      if (wrap) wrap.classList.add('is-dragging');
    }, { passive: true });
    window.addEventListener('pointerup', () => {
      modal.querySelectorAll('.sg-meteor-range.is-dragging').forEach((w) => w.classList.remove('is-dragging'));
    }, { passive: true });
    modal.addEventListener('change', () => queueSync());
    modal.addEventListener('click', (e) => {
      const isPreset = e.target && e.target.closest && e.target.closest('.time-quick .btn');
      queueSync(isPreset ? 'click' : undefined);
    });
    const btnSettings = document.getElementById('btnSettings');
    if (btnSettings) btnSettings.addEventListener('click', () => queueSync());
    const obs = new MutationObserver(() => {
      if (!modal.hidden) queueSync();
    });
    obs.observe(modal, { attributes: true, attributeFilter: ['hidden'] });
  }

  function syncAllTelemetry() {
    const g = gft();
    syncNavTabs();
    syncCameraChipsState();
    syncSettingsRangeFills();
    /* 音名模式行内遥测镜像自侧栏真源 */
    const comboText = (document.getElementById('combo') || {}).textContent || '0';
    const comboNum = (comboText.match(/\d+/) || ['0'])[0];
    const done = parseInt(((document.getElementById('snDone') || {}).textContent || '0').trim(), 10) || 0;
    const total = parseInt(((document.getElementById('snTotal') || {}).textContent || '10').trim(), 10) || 10;
    const rate = ((document.getElementById('snRate') || {}).textContent || '—').trim();
    const probState = ((document.getElementById('snProbState') || {}).textContent || '').trim();
    const probBadge = ((document.getElementById('snProbBadge') || {}).textContent || '').trim();
    let due = '—';
    if (probState && probState !== '本题尚未进入复习') {
      const m = probState.match(/(\d+\s*(?:分钟|小时|天)|已到期|即将复习)/);
      due = m ? m[1].replace(/\s+/g, '') : (probBadge || '—');
    } else if (probBadge && probBadge !== '—') {
      due = probBadge.replace(/^出现概率\s*/, '');
    }
    const snLevel = document.getElementById('snLevel');

    const elCombo = document.getElementById('ltCombo');
    const elRound = document.getElementById('ltRound');
    const elRate = document.getElementById('ltRate');
    const elDue = document.getElementById('ltDue');
    if (elCombo && elCombo.textContent !== comboNum) {
      elCombo.textContent = comboNum;
      const spot = document.getElementById('stageSpotlight');
      if (spot && document.body.classList.contains('theme-night')) {
        const comboVal = Number(comboNum) || 0;
        spot.style.opacity = Math.min(1, 0.72 + comboVal * 0.04).toFixed(2);
      }
    }
    if (elRound) elRound.textContent = `${done}/${total}`;
    if (elRate) elRate.textContent = rate;
    if (elDue) elDue.textContent = due;

    const pill = document.getElementById('luthierLevelPill');
    if (pill && snLevel) {
      pill.textContent = snLevel.textContent || '未接触';
      pill.className = 'luthier-level-pill ' + (
        (snLevel.classList.contains('ok') || snLevel.classList.contains('good')) ? '' :
        snLevel.classList.contains('warn') ? 'warn' :
        snLevel.classList.contains('bad') ? 'danger' : 'neutral'
      );
    }

    const dots = document.getElementById('ltDots');
    if (dots) {
      const n = Math.min(12, Math.max(5, total));
      if (dots.children.length !== n) {
        dots.innerHTML = Array.from({ length: n }, () => '<span class="lt-seg"></span>').join('');
      }
      const resList = (g && g.round && Array.isArray(g.round.results)) ? g.round.results : [];
      const isRoundIdle = !!(g && g.round && g.round.state === 'idle');
      const offset = total > n ? Math.max(0, Math.min(done - n + 1, total - n)) : 0;
      Array.from(dots.children).forEach((seg, i) => {
        const idx = offset + i;
        let cls = 'lt-seg';
        if (idx < resList.length) {
          cls += (resList[idx] && resList[idx].correct) ? ' ok' : ' bad';
        } else if (idx < done) {
          cls += ' ok';
        } else if (idx === done && !isRoundIdle) {
          cls += ' cur';
        }
        seg.className = cls;
      });
    }

    /* 采样就绪状态同步 */
    const listenNote = document.getElementById('listenNote');
    const homeSampleText = document.getElementById('homeSampleText');
    if (listenNote && homeSampleText && listenNote.textContent) {
      const m = listenNote.textContent.match(/\d+\s*\/\s*\d+/);
      if (m) homeSampleText.textContent = `${m[0].replace(/\s+/g, '')} 木吉他采样就绪`;
    }

    syncSoundholeHud();
  }

  /* ------------------------------------------------------------------
   *  7) 实时指板 X-Ray 掌握度光谱透视（按住 Tab / 黄铜开关）
   * ------------------------------------------------------------------ */
  function computeMasteryStats(useDemo = false) {
    const g = gft();
    const mode = curMode();
    const cardMap = (g && g.store) ? (mode === 'pos' ? (g.store.posCards || {}) : (g.store.cards || {})) : {};
    const MAX_XRAY_FRET = 21;
    const TOTAL_CELLS = 6 * (MAX_XRAY_FRET + 1); // 132 格（0–21 品全指板）

    const cells = [];
    let mastered = 0, consolidating = 0, weak = 0, untouched = 0;

    if (useDemo) {
      const demo = [
        ['mastered','mastered','mastered','mastered','mastered','mastered','consolidating','consolidating','consolidating','consolidating','consolidating','consolidating','mastered','consolidating','consolidating','consolidating','untouched','untouched','untouched','untouched','untouched','untouched'],
        ['mastered','mastered','mastered','consolidating','consolidating','consolidating','consolidating','weak','weak','weak','consolidating','consolidating','mastered','consolidating','consolidating','weak','weak','consolidating','untouched','untouched','untouched','untouched'],
        ['mastered','mastered','consolidating','consolidating','consolidating','consolidating','consolidating','weak','weak','weak','consolidating','mastered','mastered','consolidating','consolidating','weak','consolidating','untouched','untouched','untouched','untouched','untouched'],
        ['mastered','mastered','mastered','consolidating','consolidating','consolidating','consolidating','weak','weak','weak','consolidating','consolidating','consolidating','consolidating','untouched','untouched','untouched','untouched','untouched','untouched','untouched','untouched'],
        ['mastered','mastered','mastered','mastered','mastered','consolidating','consolidating','consolidating','consolidating','consolidating','consolidating','consolidating','mastered','consolidating','consolidating','untouched','untouched','untouched','untouched','untouched','untouched','untouched'],
        ['mastered','mastered','mastered','mastered','mastered','mastered','consolidating','consolidating','consolidating','consolidating','consolidating','consolidating','mastered','consolidating','consolidating','consolidating','untouched','untouched','untouched','untouched','untouched','untouched'],
      ];
      for (let s = 1; s <= 6; s++) {
        for (let f = 0; f <= MAX_XRAY_FRET; f++) {
          const st = demo[s - 1][f] || 'untouched';
          cells.push({ s, f, status: st, errRate: st === 'weak' ? 0.34 : 0.06 });
          if (st === 'mastered') mastered++;
          else if (st === 'consolidating') consolidating++;
          else if (st === 'weak') weak++;
          else untouched++;
        }
      }
      const demoPracticed = mastered + consolidating + weak;
      return {
        cells,
        total: TOTAL_CELLS,
        mastered,
        consolidating,
        weak,
        untouched,
        pct: Math.round(((mastered + consolidating * 0.5) / TOTAL_CELLS) * 100),
        practiced: demoPracticed,
        weakBox: { f1: 7, f2: 9, s1: 2, s2: 4, errPct: 34 },
        isDemo: true,
      };
    }

    const fretErrors = new Array(MAX_XRAY_FRET + 1).fill(0);
    const fretTotal = new Array(MAX_XRAY_FRET + 1).fill(0);

    for (let s = 1; s <= 6; s++) {
      for (let f = 0; f <= MAX_XRAY_FRET; f++) {
        /* app.src.js 真实卡片键为 posKey(s, f) = 's' + s + 'f' + f（兼容单音与找位置两套卡片） */
        const key = 's' + s + 'f' + f;
        const c = cardMap[key] || (g && g.store && g.store.cards && g.store.cards[key]) || (g && g.store && g.store.posCards && g.store.posCards[key]) || null;
        const a = (c && c.a) || 0;
        const e = (c && c.e) || 0;
        const tot = a > 0 ? a : ((c && c.right) || 0) + ((c && c.wrong) || 0);
        const err = e > 0 ? e : ((c && c.wrong) || 0);
        const lvl = (c && typeof c.lvl === 'number') ? c.lvl : 0;
        const touched = (tot + err) > 0;
        const errRate = tot > 0 ? err / tot : (err > 0 ? 1 : 0);

        let status = 'untouched';
        if (touched) {
          if (lvl >= 2 && errRate < 0.25) { status = 'mastered'; mastered++; }
          else if (lvl === 0 || errRate >= 0.35) { status = 'weak'; weak++; }
          else { status = 'consolidating'; consolidating++; }
          fretErrors[f] += err;
          fretTotal[f] += Math.max(tot, err);
        } else {
          untouched++;
        }
        cells.push({ s, f, status, errRate });
      }
    }

    const practiced = mastered + consolidating + weak;
    const pct = Math.round(((mastered + consolidating * 0.5) / TOTAL_CELLS) * 100);

    /* 自动找 0–21 品内最薄弱的 3 品连续区 */
    let bestBand = null;
    let bestScore = 0;
    for (let f1 = 1; f1 <= MAX_XRAY_FRET - 2; f1++) {
      let errs = 0, tot = 0;
      for (let k = f1; k <= f1 + 2; k++) { errs += fretErrors[k]; tot += fretTotal[k]; }
      if (tot >= 2 && errs > 0) {
        const rate = errs / tot;
        if (rate > bestScore) { bestScore = rate; bestBand = { f1, f2: f1 + 2, s1: 2, s2: 5, errPct: Math.round(rate * 100) }; }
      }
    }

    return { cells, total: TOTAL_CELLS, mastered, consolidating, weak, untouched, pct, practiced, weakBox: bestBand, isDemo: false };
  }

  function refreshHomeMastery() {
    const st = computeMasteryStats(false);
    const pctEl = document.getElementById('homeMasteryPct');
    const fillEl = document.getElementById('homeMasteryFill');
    if (pctEl) pctEl.textContent = st.pct + '%';
    if (fillEl) fillEl.style.width = Math.max(4, st.pct) + '%';
  }

  let lastXRaySig = '';

  function refreshXRayOverlay() {
    const st = computeMasteryStats(xrayDemoMode);
    const bid = activeBoardId();

    if (typeof boardSvg !== 'undefined' && boardSvg.loaded) {
      const wb = st.weakBox;
      const wbSig = wb ? `${wb.f1}-${wb.f2}-${wb.errPct}` : 'none';
      const sig = bid + '|' + st.pct + '|' + (st.isDemo ? 1 : 0) + '|' + wbSig + '|' +
        st.cells.map((c) => `${c.s}:${c.f}:${c.status}`).join(',');
      if (sig !== lastXRaySig) {
        lastXRaySig = sig;
        boardSvg.renderXRay(st.cells, st.weakBox, [bid]);
      }
      boardSvg.updateSoundhole({
        frac: st.pct / 100,
        text: st.pct + '%',
        sub: st.isDemo ? '示例掌握度' : '全指板掌握度',
        tone: 'xray',
        ids: [bid],
      });
    }

    /* 更新薄弱区气泡与底部诊断 Dock 文案 */
    const callouts = document.querySelectorAll('.xray-weak-callout');
    callouts.forEach((el) => {
      if (st.weakBox) {
        el.textContent = `薄弱区 · 第 ${st.weakBox.f1}–${st.weakBox.f2} 品 · 错误率 ${st.weakBox.errPct}%`;
        el.classList.add('visible');
      } else {
        el.classList.remove('visible');
      }
    });

    const xdTitle = document.getElementById('xdTitle');
    const xdSub = document.getElementById('xdSub');
    if (xdTitle && xdSub) {
      if (st.isDemo) {
        xdTitle.textContent = '示例光谱预览 · 第 7–9 品中音弦（2/3/4 弦）最易混淆';
        xdSub.textContent = '当前为演示数据（不改动你的真实存档）· 点「切回真实记录」随时查看个人真实进度';
      } else if (st.practiced === 0) {
        xdTitle.textContent = '尚未产生练习光谱 · 完成任意几道题即可点亮真实热图';
        xdSub.textContent = `已掌握 0 / ${st.total} 格（0–21 品全指板）· 点右侧「预览示例光谱」可先体验完整 X-Ray 视觉效果`;
      } else if (st.weakBox) {
        xdTitle.textContent = `薄弱把位诊断 · 第 ${st.weakBox.f1}–${st.weakBox.f2} 品最易混淆（错误率 ${st.weakBox.errPct}%）`;
        xdSub.textContent = `已稳固 ${st.mastered} 格 · 巩固中 ${st.consolidating} 格 · 待强化重学 ${st.weak} 格（共 ${st.total} 格）`;
      } else {
        xdTitle.textContent = `整体表现稳健 · 已练习 ${st.practiced} / ${st.total} 个指板格`;
        xdSub.textContent = `稳固掌握 ${st.mastered} 格 · 巩固中 ${st.consolidating} 格 · 暂未发现显著薄弱区`;
      }
    }
  }

  function setXRayActive(active) {
    if (document.body.classList.contains('on-home')) active = false;
    const wasActive = document.body.classList.contains('xray-active');
    if (!!active === wasActive) return;
    const bid = activeBoardId();
    const hostEl = document.getElementById(bid);
    const beforeRect = hostEl ? hostEl.getBoundingClientRect() : null;

    if (active) {
      if (typeof boardSvg !== 'undefined' && boardSvg.views && boardSvg.views[bid]) {
        const curPreset = boardSvg.views[bid].camPreset || 'stage';
        if (curPreset !== 'high' || !camBeforeXRay) camBeforeXRay = curPreset;
      }
      refreshXRayOverlay();
      document.body.classList.add('xray-active');
      const btn = document.getElementById('btnXRayToggle');
      if (btn) btn.classList.add('on');
      document.querySelectorAll('.fretboard-scroll').forEach((sc) => {
        sc.style.transform = 'rotateX(0deg) rotateY(0deg)';
      });
      /* 同一帧同步启动带容器纵移补偿的 GPU FLIP 推镜，零瞬移跳帧 */
      if (typeof boardSvg !== 'undefined' && boardSvg.setCamera) {
        boardSvg.setCamera('high', [bid], true, { beforeRect });
      }
    } else {
      document.body.classList.remove('xray-active');
      const btn = document.getElementById('btnXRayToggle');
      if (btn) btn.classList.remove('on');
      applyStageTilt(6.2, 0);
      syncSoundholeHud();
      const targetCam = camBeforeXRay || 'stage';
      if (typeof boardSvg !== 'undefined' && boardSvg.setCamera) {
        boardSvg.setCamera(targetCam, [bid], true, { beforeRect });
      }
      if (window.luthierFx && typeof window.luthierFx.wake === 'function') window.luthierFx.wake();
    }
  }

  function bindGlobalKeys() {
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Tab' && !document.body.classList.contains('on-home') && !isModalOpen()) {
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        e.preventDefault();
        if (!xrayTabHeld) {
          xrayTabHeld = true;
          setXRayActive(true);
        }
      } else if (e.key === 'Escape') {
        if (document.body.classList.contains('xray-active')) {
          xrayLatched = false;
          xrayTabHeld = false;
          setXRayActive(false);
          e.stopPropagation();
        } else if (document.body.classList.contains('side-drawer-open')) {
          document.body.classList.remove('side-drawer-open');
          const db = document.getElementById('btnSideDrawer');
          if (db) db.classList.remove('active');
          e.stopPropagation();
        } else if (!document.body.classList.contains('on-home') && !isModalOpen()) {
          if ((window.homeIntro && window.homeIntro.running)
          || document.body.classList.contains('theme-transitioning')) return;
          const btnHome = document.getElementById('btnHome');
          if (btnHome) btnHome.click();
        }
      }
    }, true);

    window.addEventListener('keyup', (e) => {
      if (e.key === 'Tab' && xrayTabHeld) {
        xrayTabHeld = false;
        if (!xrayLatched) setXRayActive(false);
      }
    });

    window.addEventListener('blur', () => {
      if (xrayTabHeld && !xrayLatched) {
        xrayTabHeld = false;
        setXRayActive(false);
      }
    });
  }

  /* ------------------------------------------------------------------
   *  启动：等待 app.js 与 boardSvg 就绪后挂接全部增强功能
   * ------------------------------------------------------------------ */
  function start() {
    /* 首次打开主页时不让自动玩法弹窗遮挡 2.5D 聚光木吉他开场（用户随时可点顶栏「玩法」查看） */
    const helpModal = document.getElementById('helpModal');
    if (helpModal && !helpModal.hidden && document.body.classList.contains('on-home')) {
      helpModal.hidden = true;
    }

    bindThemeToggles();
    bind25dParallaxAndSpotlight();
    bindTopNavAndDrawer();
    bindHomeStrum();
    enhancePracticeDeskUI();
    bindSettingsRangeFills();
    bindGlobalKeys();
    hookAudioVibration();
    refreshHomeMastery();
    syncAllTelemetry();

    /* 轻量同步心跳：仅在非过渡、非弹窗打开的练习页运行，且底层全带脏检查，零无意义重绘 */
    setInterval(() => {
      if (document.body.classList.contains('on-home')
        || document.body.classList.contains('modal-open')) return;
      if ((window.homeIntro && window.homeIntro.running)
        || document.body.classList.contains('theme-transitioning')) return;
      hookAudioVibration();
      syncAllTelemetry();
    }, 180);

    /* 仅在真正切换主页 ⇄ 练习台时触发（避免 xray-active / intro-blocks 等无关类变动误触发重排） */
    let prevOnHome = document.body.classList.contains('on-home');
    const bodyObs = new MutationObserver(() => {
      const nowOnHome = document.body.classList.contains('on-home');
      if (nowOnHome === prevOnHome) return;
      prevOnHome = nowOnHome;
      if (nowOnHome) {
        if (document.body.classList.contains('xray-active')) setXRayActive(false);
        refreshHomeMastery();
      } else {
        syncAllTelemetry();
        if (!(window.homeIntro && window.homeIntro.running) && typeof boardSvg !== 'undefined' && boardSvg.resize) {
          requestAnimationFrame(() => boardSvg.resize());
        }
      }
    });
    bodyObs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
