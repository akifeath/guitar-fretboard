/* ============================================================================
 *  Luthier 2.5D 同坐标 Canvas 星芒星座与物理震弦引擎 (luthier-fx.js)
 *
 *  彻底取代指板上的所有平面圆圈，与底层双主题大师写实木吉他 SVG 共享同一
 *  3D 透视容器与实时 viewBox，无论 2.5D 俯角或 3 档推轨镜头如何变化均 0px 对齐：
 *    1) 物理行波震弦（行波前沿 + 高频泛音 + 悬空弦影 + 快门模糊包络带）
 *    2) demo-25d 级「和弦星座」系统：
 *         - 按拨弦顺序（向下 6→1 / 向上 1→6 / 音程 A→B）逐颗爆闪点亮十字衍射星芒
 *         - 发射高能渐变星轨激光光束（宽外辉光 + 星辉能量带 + 纯白纤芯 + 双重流动光粒）
 *         - 双主题色谱实时联动：暗夜用幻紫/冰蓝/薰衣草/极光青/星金；暖纸用鎏金/琥珀/翡翠/晴空蓝/香槟金
 *         - 覆盖和弦 A 实时摆位连线、和弦 B 题面星座、和弦扫弦演出、找位置同音星阵、音程 A→B 星轨
 *    3) 音名模式零歧义对错视觉：
 *         - 答对：翡翠星金超新星 + 菱形星钻 + 清晰「音名 ✓」角标 + 全琴回光扫亮
 *         - 答错：你误选的音位爆发 45° 倾斜绯红 ✕ 碎裂残星（「误选 F」+ 震颤 + 碎屑）
 *                 同时发射「红→绿纠偏星轨光束」指向题位翡翠主星（「正解 G」），绝不会看反！
 *    4) 组合 A 激进倒计时：下包边「延音流光槽」+ 星火光头 + 品丝红晕 + 全屏暗角心跳
 * ========================================================================== */

(function initLuthierFx() {
  'use strict';

  /* 暗夜舞台：幻紫 / 冰蓝 / 薰衣草 / 极光青 / 星金 / 靛蓝 */
  const DARK_STAR_PALETTE = [
    { r: 178, g: 144, b: 255 },
    { r: 122, g: 198, b: 255 },
    { r: 214, g: 166, b: 255 },
    { r: 112, g: 234, b: 226 },
    { r: 255, g: 206, b: 124 },
    { r: 158, g: 172, b: 255 },
  ];

  /* 暖木工作室：鎏金 / 琥珀 / 翡翠 / 晴空蓝 / 香槟金 / 玫瑰金 */
  const WARM_STAR_PALETTE = [
    { r: 255, g: 196, b: 92 },
    { r: 255, g: 146, b: 86 },
    { r: 88,  g: 222, b: 168 },
    { r: 112, g: 192, b: 255 },
    { r: 255, g: 220, b: 140 },
    { r: 245, g: 150, b: 172 },
  ];

  const OPEN_MIDI = { 1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40 };
  const NOTE_SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const NOTE_FLAT  = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
  const BRIDGE_X = 4686;
  const VIB_END_X = 4686;

  const BOARD_TIMER_DOM = {
    fretboard:         { ringId: 'ringFg',         numId: 'timerNum' },
    posFretboard:      { ringId: 'posRingFg',      numId: 'posTimerNum' },
    chordFretboard:    { ringId: 'chordRingFg',    numId: 'chordTimerNum' },
    intervalFretboard: { ringId: 'intervalRingFg', numId: 'intervalTimerNum' },
  };

  function lowerEdgeY(vx) {
    return 1737.0 + ((vx - 960.0) / (3512.0 - 960.0)) * (1777.0 - 1737.0);
  }
  function upperEdgeY(vx) {
    return 1485.0 + ((vx - 960.0) / (3512.0 - 960.0)) * (1446.0 - 1485.0);
  }

  function noteNameAt(s, f) {
    const midi = (OPEN_MIDI[s] || 52) + (Number(f) || 0);
    const pc = ((midi % 12) + 12) % 12;
    const g = window.__gft;
    const sp = (g && g.round && g.round.current && g.round.current.spelling) ||
      (g && g.store && g.store.settings && g.store.settings.accidental) || 'sharp';
    return sp === 'flat' ? NOTE_FLAT[pc] : NOTE_SHARP[pc];
  }

  const states = {};
  let rafId = 0;
  let lastTs = 0;
  let activeUiScale = 1.0;
  let activeCssW = 1000;

  function isDark() {
    return document.body.classList.contains('theme-night');
  }
  function palette() {
    return isDark() ? DARK_STAR_PALETTE : WARM_STAR_PALETTE;
  }

  function ensureState(id) {
    if (!states[id]) {
      states[id] = {
        id,
        strings: Array.from({ length: 6 }, (_, i) => ({
          s: i + 1,
          amp: 0,
          phase: 0,
          age: 99,
          freq: 44 - i * 4.4,
          fret: 0,
          glow: 0,
          glowX: 980,
          color: DARK_STAR_PALETTE[i % DARK_STAR_PALETTE.length],
        })),
        ripples: [],
        embers: [],
        shards: [],
        /* 按拨弦顺序逐颗发射的高能星座演出序列 */
        chordStars: [],
        strumTimers: [],
        /* 持久交互星芒状态（由 boardSvg.paint 实时同步） */
        marks: [],
        picks: [],
        barres: [],
        hoverBarre: null,
        intervalLinks: [],
        question: null,
        hover: null,
        pointer: null,
        /* 持久星轨的平滑发射进度（按连线键记忆，新增星点即从 0 → 1 发射光束！） */
        beamProgs: {},
        starAnims: {},
        prevMarkKeys: new Set(),
        prevPickKeys: new Set(),
        lastGivenSig: '',
        lastChordAnsSig: '',
        lastPosOkSig: '',
        chordPhase: '',
        timer: {
          active: false,
          idle: true,
          infinite: false,
          frac: 1,
          smoothFrac: 1,
          danger: false,
          warn: false,
          zeroFlashed: false,
        },
        victorySweep: 0,
        victoryOriginX: 1400,
        errorFlash: 0,
        timeoutFlash: 0,
        dpr: 1,
        cssW: 0,
        cssH: 0,
      };
    }
    return states[id];
  }

  function clearStrumTimers(st) {
    if (st.strumTimers && st.strumTimers.length) {
      st.strumTimers.forEach((t) => clearTimeout(t));
      st.strumTimers = [];
    }
  }

  function resizeView(id) {
    if (typeof boardSvg === 'undefined' || !boardSvg.views) return;
    const v = boardSvg.views[id];
    if (!v || !v.fxCanvas || !v.host) return;
    const st = ensureState(id);
    const w = v.host.clientWidth || Math.round(v.host.getBoundingClientRect().width);
    const h = v.host.clientHeight || Math.round(v.host.getBoundingClientRect().height);
    if (w < 10 || h < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    /* 整琴 SVG 向右自然延展至浏览器右缘：让 fxCanvas 右缘也延展覆盖至视口最右，
       使所有模式下震弦动画都能贯通到最右侧（或真实琴桥 x=4686），同时保持 left:0 原点与 SVG 0px 对齐 */
    const hostRect = v.host.getBoundingClientRect();
    const vw = (typeof window !== 'undefined' && window.innerWidth) || 1440;
    const extraR = (hostRect && hostRect.width > 10)
      ? Math.max(0, Math.min(760, Math.ceil(vw - hostRect.right) + 48))
      : 0;
    const canvasW = w + extraR;
    if (st.cssW !== w || st.cssH !== h || st.canvasW !== canvasW || st.dpr !== dpr) {
      st.cssW = w;
      st.cssH = h;
      st.canvasW = canvasW;
      st.dpr = dpr;
      v.fxCanvas.style.right = 'auto';
      v.fxCanvas.style.width = canvasW + 'px';
      v.fxCanvas.width = Math.round(canvasW * dpr);
      v.fxCanvas.height = Math.round(h * dpr);
    }
  }

  function resizeAll() {
    if (typeof boardSvg === 'undefined' || !boardSvg.views) return;
    Object.keys(boardSvg.views).forEach(resizeView);
  }

  const boundHosts = new WeakSet();
  function bindPointerForViews() {
    if (typeof boardSvg === 'undefined' || !boardSvg.views) return;
    Object.entries(boardSvg.views).forEach(([id, v]) => {
      if (!v || !v.host || boundHosts.has(v.host)) return;
      boundHosts.add(v.host);
      v.host.addEventListener('pointermove', (e) => {
        const st = ensureState(id);
        const rect = v.host.getBoundingClientRect();
        st.pointer = boardSvg._toView(rect, e.clientX, e.clientY, id);
        wake();
      }, { passive: true });
      v.host.addEventListener('pointerleave', () => {
        const st = ensureState(id);
        st.pointer = null;
        wake();
      });
    });
  }

  function readLiveTimer(id, st) {
    const dom = BOARD_TIMER_DOM[id];
    if (!dom) return st.timer;
    const ring = document.getElementById(dom.ringId);
    const numEl = document.getElementById(dom.numId);
    if (!ring || !numEl) return st.timer;

    const txt = (numEl.textContent || '--').trim();
    const infinite = txt === '∞';
    const idle = ring.classList.contains('idle-ring') || txt === '--' || txt === '–' || txt === '—';
    const off = parseFloat(ring.style.strokeDashoffset || '0');
    const frac = isFinite(off) ? Math.max(0, Math.min(1, 1 - off / 213.6)) : 1;
    const secVal = parseFloat(txt);
    const active = !idle && !infinite && frac > 0.001;
    const danger = active && (ring.classList.contains('danger') || frac <= 0.28 || (isFinite(secVal) && secVal <= 3));
    const warn = active && !danger && (ring.classList.contains('warn') || frac <= 0.55);

    if (!idle && !infinite && frac <= 0.002 && st.timer.smoothFrac > 0.02 && !st.timer.zeroFlashed) {
      st.timer.zeroFlashed = true;
      st.timeoutFlash = 1.0;
    } else if (frac > 0.1 || idle) {
      st.timer.zeroFlashed = false;
    }

    st.timer.active = active;
    st.timer.idle = idle;
    st.timer.infinite = infinite;
    st.timer.frac = frac;
    st.timer.danger = danger;
    st.timer.warn = warn;
    return st.timer;
  }

  function spawnStarParticles(st, vx, vy, type) {
    const count = type === 'wrong' ? 10 : 12;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = type === 'wrong' ? (65 + Math.random() * 115) : (48 + Math.random() * 98);
      const col = type === 'wrong'
        ? (i % 3 === 0 ? { r: 255, g: 168, b: 148 } : { r: 255, g: 64, b: 78 })
        : (i % 2 === 0 ? { r: 82, g: 245, b: 186 } : { r: 255, g: 222, b: 128 });
      st.shards.push({
        vx,
        vy,
        ox: 0,
        oy: 0,
        dx: Math.cos(ang) * spd,
        dy: Math.sin(ang) * spd,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 9,
        size: type === 'wrong' ? (2.6 + Math.random() * 3.0) : (2.2 + Math.random() * 2.6),
        alpha: 0.96,
        col,
        kind: type,
      });
    }
    if (st.shards.length > 72) st.shards.splice(0, st.shards.length - 72);
  }

  function pluck(id, sNum, fret = 0, opts = {}) {
    resizeView(id);
    const st = ensureState(id);
    const idx = Number(sNum) - 1;
    if (idx < 0 || idx > 5) return;
    const f = Math.max(0, Math.min(21, Number(fret) || 0));
    const str = st.strings[idx];
    const strength = opts.strength || 1.0;
    const vibStartX = f === 0 ? BOARD.fretX[0] + BOARD.nutW : BOARD.fretX[f];
    const openLen = BRIDGE_X - (BOARD.fretX[0] + BOARD.nutW);
    const effLen = Math.max(400, BRIDGE_X - vibStartX);
    const lenRatio = Math.max(0.32, Math.min(1.0, effLen / openLen));
    /* 物理比例：把位越高有效弦长越短、弦张力越紧，振幅更收敛、频率更高 */
    const baseAmp = (2.6 + idx * 0.52) * strength * (0.42 + 0.58 * lenRatio);
    str.amp = Math.max(str.amp, baseAmp);
    str.phase = 0;
    str.age = 0;
    str.fret = f;
    str.freq = (46 - idx * 4.4) / Math.pow(lenRatio, 0.58);
    str.glow = opts.glow != null ? opts.glow : 0.95;

    const p = boardSvg.cellCenter(sNum, f);
    str.glowX = p.x;
    const pal = palette();
    const midi = (OPEN_MIDI[sNum] || 52) + f;
    const col = opts.color || pal[midi % pal.length];
    str.color = col;

    if (opts.ripple !== false) {
      st.ripples.push({ vx: p.x, vy: p.y, r: 7, alpha: 0.86, color: col, speed: 1.55 });
      st.ripples.push({ vx: p.x, vy: p.y, r: 2.5, alpha: 0.54, color: { r: 255, g: 245, b: 226 }, speed: 0.98 });
    }
    wake();
  }

  /**
   * 按拨弦顺序逐颗点亮十字衍射星芒 + 发射高能星轨光束连成「和弦星座」+ 流动光粒
   * opts: { direction: 'down'|'up'|'asIs', stepMs: 52, persist: false }
   */
  function strumChord(id, notes = [], opts = {}) {
    resizeView(id);
    const st = ensureState(id);
    clearStrumTimers(st);

    const valid = (notes || [])
      .filter((n) => n && n.s >= 1 && n.s <= 6 && n.f >= 0)
      .map((n) => ({ s: Number(n.s), f: Number(n.f) }));
    if (!valid.length) return;

    const dir = opts.direction || 'down';
    let ordered = valid.slice();
    if (dir === 'down') ordered.sort((a, b) => b.s - a.s || a.f - b.f);
    else if (dir === 'up') ordered.sort((a, b) => a.s - b.s || a.f - b.f);

    const stepMs = typeof opts.stepMs === 'number' ? Math.max(0, opts.stepMs) : 52;
    const persist = !!opts.persist;

    st.chordStars = [];
    ordered.forEach((n, step) => {
      const delayMs = step * stepMs;
      const fire = () => {
        const pal = palette();
        const col = pal[step % pal.length];
        const p = boardSvg.cellCenter(n.s, n.f);
        pluck(id, n.s, n.f, { strength: 1.0, glow: 0.90, ripple: true, color: col });
        st.chordStars.push({
          s: n.s,
          f: n.f,
          vx: p.x,
          vy: p.y,
          colorIdx: step,
          alpha: 1.0,
          burst: 1.12,
          linkProg: 0,
          persist,
        });
        wake();
      };
      if (delayMs === 0) fire();
      else st.strumTimers.push(setTimeout(fire, delayMs));
    });
    wake();
  }

  function triggerVictory(id, originVx = 1400) {
    const st = ensureState(id);
    st.victorySweep = 1.0;
    st.victoryOriginX = originVx || 1400;
    st.timer.smoothFrac = 1.0;
    wake();
  }

  /** 主动清空和弦星座演出层（换题、开新轮、本轮结束时调用，不受新题钉子 pin 干扰） */
  function clearChordStars(id) {
    const st = ensureState(id);
    clearStrumTimers(st);
    st.chordStars = [];
    st.beamProgs = {};
    st.lastGivenSig = '';
    st.lastChordAnsSig = '';
    st.lastPosOkSig = '';
    st.chordPhase = '';
    wake();
  }

  /** 立刻停止指板上的残留物理震弦与发光（切换把位范围 / 重开回合时调用） */
  function stopVibration(id) {
    const st = ensureState(id);
    clearStrumTimers(st);
    st.strings.forEach((str) => {
      str.amp = 0;
      str.glow = 0;
    });
    st.ripples = [];
    wake();
  }

  /** 主动引爆指定格的红色星星：高能绯红晶屑飞散 + 冲击波，并清掉旧星座 */
  function shatterCells(id, cells = []) {
    const st = ensureState(id);
    clearStrumTimers(st);
    st.chordStars = [];
    st.beamProgs = {};
    st.lastChordAnsSig = '';
    const list = Array.isArray(cells) ? cells : [];
    list.forEach((c) => {
      if (!c || !(c.s >= 1 && c.s <= 6) || !(c.f >= 0)) return;
      const p = boardSvg.cellCenter(c.s, c.f);
      st.ripples.push({ vx: p.x, vy: p.y, r: 6, alpha: 0.96, color: { r: 255, g: 72, b: 84 }, speed: 2.35 });
      st.ripples.push({ vx: p.x, vy: p.y, r: 2, alpha: 0.72, color: { r: 255, g: 186, b: 140 }, speed: 1.45 });
      for (let i = 0; i < 18; i++) {
        const ang = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.35;
        const spd = 85 + Math.random() * 145;
        const col = i % 3 === 0
          ? { r: 255, g: 176, b: 146 }
          : (i % 3 === 1 ? { r: 255, g: 68, b: 84 } : { r: 255, g: 112, b: 120 });
        st.shards.push({
          vx: p.x,
          vy: p.y,
          ox: 0,
          oy: 0,
          dx: Math.cos(ang) * spd,
          dy: Math.sin(ang) * spd - 22,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 12,
          size: 3.0 + Math.random() * 3.4,
          alpha: 0.98,
          col,
          kind: 'wrong',
        });
      }
    });
    if (st.shards.length > 110) st.shards.splice(0, st.shards.length - 110);
    wake();
  }

  /** 全对专属：星星保持自身原色，外围各自散发呼吸感翡翠绿光晕 */
  function drawGreenHalo(ctx, x, y, tw, alpha = 1.0) {
    const dark = isDark();
    const rOuter = 30 + tw * 7;
    const rMid = 16 + tw * 3;
    ctx.save();
    ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
    const g = ctx.createRadialGradient(x, y, 2, x, y, rOuter);
    if (dark) {
      g.addColorStop(0, `rgba(96, 255, 194, ${(0.42 * alpha).toFixed(3)})`);
      g.addColorStop(0.45, `rgba(56, 232, 164, ${(0.24 * alpha).toFixed(3)})`);
      g.addColorStop(1, 'rgba(56, 232, 164, 0)');
    } else {
      g.addColorStop(0, `rgba(34, 197, 134, ${(0.34 * alpha).toFixed(3)})`);
      g.addColorStop(0.5, `rgba(34, 197, 134, ${(0.16 * alpha).toFixed(3)})`);
      g.addColorStop(1, 'rgba(34, 197, 134, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rOuter, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = dark
      ? `rgba(110, 255, 200, ${((0.36 + tw * 0.22) * alpha).toFixed(3)})`
      : `rgba(29, 158, 108, ${((0.40 + tw * 0.20) * alpha).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x, y, rMid, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function syncPaint(id, o = {}) {
    const st = ensureState(id);
    st.question = o.question ? { s: o.question.s, f: o.question.f } : null;
    st.hover = o.hover ? { s: o.hover.s, f: o.hover.f } : null;
    st.marks = Array.isArray(o.marks) ? o.marks.slice() : [];
    st.picks = Array.isArray(o.picks) ? o.picks.slice() : [];
    st.barres = Array.isArray(o.barres) ? o.barres.slice() : [];
    st.hoverBarre = o.hoverBarre ? Object.assign({}, o.hoverBarre) : null;
    st.intervalLinks = Array.isArray(o.links) ? o.links.slice() : [];
    const prevPhase = st.chordPhase;
    st.chordPhase = o.chordPhase || '';

    /* 换题或清空指板时，清空上一题滞留的持久和弦星座与未触发的定时器 */
    if (!st.marks.length && !st.picks.length) {
      clearStrumTimers(st);
      st.chordStars = [];
      st.beamProgs = {};
      st.lastGivenSig = '';
      st.lastChordAnsSig = '';
      st.lastPosOkSig = '';
    }
    /* 和弦 A 玩法进入新题作答（含带钉子的题目，st.marks 不为空）或诊断态时，
       必须无条件清掉上一题的持久星座，避免上一题答案残留在新题指板上。 */
    if (id === 'chordFretboard' && (st.chordPhase === 'asking' || st.chordPhase === 'diagnose'
        || (prevPhase && prevPhase !== st.chordPhase && !st.chordPhase))) {
      clearStrumTimers(st);
      st.chordStars = [];
      st.lastChordAnsSig = '';
    }

    const hasWrong = st.marks.some((m) => m && (m.kind === 'wrong' || m.kind === 'bad' || m.kind === 'miss'));
    const hasMissed = st.marks.some((m) => m && m.kind === 'missed');
    const nextMarkKeys = new Set();

    let answerSumX = 0;
    let newAnswerCount = 0;
    let newWrongCount = 0;

    st.marks.forEach((m) => {
      if (!m) return;
      const k = `${m.s}-${m.f}-${m.kind || 'answer'}`;
      nextMarkKeys.add(k);
      if (!st.prevMarkKeys.has(k)) {
        const p = boardSvg.cellCenter(m.s, m.f);
        if (m.kind === 'answer' || m.kind === 'good' || m.kind === 'correct') {
          const pureCorrect = !hasWrong && !hasMissed;
          st.starAnims[k] = { burst: pureCorrect ? 1.38 : 0.82, shake: 0 };
          const col = isDark() ? { r: 78, g: 242, b: 186 } : { r: 42, g: 188, b: 132 };
          st.ripples.push({ vx: p.x, vy: p.y, r: 9, alpha: 0.94, color: col, speed: 1.95 });
          if (pureCorrect) {
            st.ripples.push({ vx: p.x, vy: p.y, r: 3, alpha: 0.72, color: { r: 255, g: 232, b: 158 }, speed: 1.18 });
            spawnStarParticles(st, p.x, p.y, 'answer');
            answerSumX += p.x;
            newAnswerCount++;
          }
        } else if (m.kind === 'wrong' || m.kind === 'bad') {
          st.starAnims[k] = { burst: 1.22, shake: 1.0 };
          st.ripples.push({ vx: p.x, vy: p.y, r: 8, alpha: 0.92, color: { r: 255, g: 64, b: 78 }, speed: 1.85 });
          spawnStarParticles(st, p.x, p.y, 'wrong');
          newWrongCount++;
        } else if (m.kind === 'missed') {
          st.starAnims[k] = { burst: 0.78, shake: 0 };
          st.ripples.push({ vx: p.x, vy: p.y, r: 7, alpha: 0.72, color: { r: 255, g: 208, b: 96 }, speed: 1.35 });
        } else if (m.kind === 'given' || m.kind === 'iroot' || m.kind === 'itarget') {
          st.starAnims[k] = { burst: 0.68, shake: 0 };
        }
      }
    });

    if (newAnswerCount > 0 && !hasWrong && !hasMissed) {
      triggerVictory(id, answerSumX / newAnswerCount);
    }
    if (newWrongCount > 0) {
      st.errorFlash = 1.0;
    }

    /* 自动触发「和弦星座」逐颗扫弦点亮：
       1) 和弦 B 玩法新题出现（given >= 2）立刻按 6→1 逐颗点亮连线 */
    const givens = st.marks.filter((m) => m && m.kind === 'given').sort((a, b) => b.s - a.s);
    const givenSig = givens.map((m) => `${m.s}-${m.f}`).join('|');
    if (givens.length >= 2 && givenSig !== st.lastGivenSig) {
      st.lastGivenSig = givenSig;
      strumChord(id, givens, { direction: 'down', stepMs: 52, persist: true });
    } else if (!givens.length) {
      st.lastGivenSig = '';
    }

    /* 2) 和弦 A 玩法全对 / 揭晓答案（answer + pin >= 2 且非诊断态、无 wrong）→ 逐颗扫亮完整和弦星座！ */
    if (id === 'chordFretboard') {
      const ansChord = st.marks
        .filter((m) => m && (m.kind === 'answer' || m.kind === 'pin'))
        .sort((a, b) => b.s - a.s);
      const ansSig = ansChord.map((m) => `${m.s}-${m.f}`).join('|') + ':' + (st.chordPhase || '');
      if (ansChord.length >= 2 && !hasWrong && st.chordPhase !== 'diagnose' && ansSig !== st.lastChordAnsSig) {
        st.lastChordAnsSig = ansSig;
        strumChord(id, ansChord, { direction: 'down', stepMs: 55, persist: true });
      } else if (!ansChord.length) {
        st.lastChordAnsSig = '';
      }
    }

    /* 3) 找位置模式全对揭晓（answer >= 2 且零漏零错）→ 同音全指板逐弦扫亮成跨品星座！ */
    if (id === 'posFretboard') {
      const posOk = st.marks.filter((m) => m && m.kind === 'answer').sort((a, b) => b.s - a.s);
      const posSig = posOk.map((m) => `${m.s}-${m.f}`).join('|');
      if (posOk.length >= 2 && !hasWrong && !hasMissed && posSig !== st.lastPosOkSig) {
        st.lastPosOkSig = posSig;
        strumChord(id, posOk, { direction: 'down', stepMs: 65, persist: false });
      } else if (!posOk.length) {
        st.lastPosOkSig = '';
      }
    }

    const nextPickKeys = new Set();
    st.picks.forEach((pk) => {
      if (!pk) return;
      const k = `${pk.s}-${pk.f}-picked`;
      nextPickKeys.add(k);
      if (!st.prevPickKeys.has(k)) {
        st.starAnims[k] = { burst: 0.88, shake: 0 };
      }
    });

    Object.keys(st.starAnims).forEach((k) => {
      if (!nextMarkKeys.has(k) && !nextPickKeys.has(k)) delete st.starAnims[k];
    });
    st.prevMarkKeys = nextMarkKeys;
    st.prevPickKeys = nextPickKeys;

    wake();
  }

  /* 步进持久连线的发射进度（新连线从 0 → 1 射出高能激光） */
  function stepBeamProgress(st, key, dtSec) {
    const cur = st.beamProgs[key] || 0;
    if (cur < 1) {
      const next = Math.min(1, cur + 0.115 * (dtSec * 60));
      st.beamProgs[key] = next;
      return next;
    }
    return 1;
  }

  /* =====================================================================
   *  星芒与高能星轨光束绘制原语（0 圆圈，完整继承 demo-25d 电影星阵质感）
   * ===================================================================== */
  function drawDiamondFlare(ctx, x, y, dx, dy, halfGlowW, halfCoreW, col, intensity, alphaGain) {
    const { r, g, b } = col;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    const gg = ctx.createLinearGradient(x - dx, y - dy, x + dx, y + dy);
    gg.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
    gg.addColorStop(0.24, `rgba(${r}, ${g}, ${b}, ${0.22 * intensity * alphaGain})`);
    gg.addColorStop(0.44, `rgba(${r}, ${g}, ${b}, ${0.68 * intensity * alphaGain})`);
    gg.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${0.96 * intensity * alphaGain})`);
    gg.addColorStop(0.56, `rgba(${r}, ${g}, ${b}, ${0.68 * intensity * alphaGain})`);
    gg.addColorStop(0.76, `rgba(${r}, ${g}, ${b}, ${0.22 * intensity * alphaGain})`);
    gg.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.moveTo(x - dx, y - dy);
    ctx.lineTo(x + nx * halfGlowW, y + ny * halfGlowW);
    ctx.lineTo(x + dx, y + dy);
    ctx.lineTo(x - nx * halfGlowW, y - ny * halfGlowW);
    ctx.closePath();
    ctx.fill();

    const cg = ctx.createLinearGradient(x - dx * 0.88, y - dy * 0.88, x + dx * 0.88, y + dy * 0.88);
    cg.addColorStop(0, 'rgba(255, 255, 255, 0)');
    cg.addColorStop(0.32, `rgba(255, 255, 255, ${0.34 * intensity * alphaGain})`);
    cg.addColorStop(0.46, `rgba(255, 255, 255, ${0.86 * intensity * alphaGain})`);
    cg.addColorStop(0.5, `rgba(255, 255, 255, ${1.0 * intensity * alphaGain})`);
    cg.addColorStop(0.54, `rgba(255, 255, 255, ${0.86 * intensity * alphaGain})`);
    cg.addColorStop(0.68, `rgba(255, 255, 255, ${0.34 * intensity * alphaGain})`);
    cg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(x - dx * 0.88, y - dy * 0.88);
    ctx.lineTo(x + nx * halfCoreW, y + ny * halfCoreW);
    ctx.lineTo(x + dx * 0.88, y + dy * 0.88);
    ctx.lineTo(x - nx * halfCoreW, y - ny * halfCoreW);
    ctx.closePath();
    ctx.fill();
  }

  function drawConstellationStar(ctx, x, y, col, intensity = 1.0, twinkle = 0, burst = 0, sizeScale = 1.0, opts = null) {
    if (intensity <= 0.02) return;
    const dark = isDark();
    const { r, g, b } = col;
    const secCol = (opts && opts.secondaryCol) || col;
    const effScale = sizeScale * activeUiScale;
    const sc = (0.92 + twinkle * 0.14 + burst * 0.44) * effScale;
    const alphaGain = dark ? 1.0 : 0.96;

    ctx.save();

    if (!dark) {
      const underR = 20 * sc;
      const under = ctx.createRadialGradient(x, y, 0, x, y, underR);
      under.addColorStop(0, `rgba(22, 10, 4, ${0.34 * intensity})`);
      under.addColorStop(1, 'rgba(22, 10, 4, 0)');
      ctx.fillStyle = under;
      ctx.beginPath();
      ctx.arc(x, y, underR, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalCompositeOperation = 'lighter';

    const outerR = 36 * sc;
    const outer = ctx.createRadialGradient(x, y, 0, x, y, outerR);
    outer.addColorStop(0, `rgba(255, 255, 255, ${0.68 * intensity * alphaGain})`);
    outer.addColorStop(0.22, `rgba(${r}, ${g}, ${b}, ${0.58 * intensity * alphaGain})`);
    outer.addColorStop(0.56, `rgba(${r}, ${g}, ${b}, ${0.19 * intensity * alphaGain})`);
    outer.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.arc(x, y, outerR, 0, Math.PI * 2);
    ctx.fill();

    const hRatio = (opts && opts.hRatio) || 1.0;
    const vRatio = (opts && opts.vRatio) || 1.0;
    const hLen = (150 + twinkle * 24 + burst * 96) * intensity * effScale * hRatio;
    const vLen = (78 + twinkle * 15 + burst * 50) * intensity * effScale * vRatio;

    drawDiamondFlare(ctx, x, y, hLen, 0, 3.3 * effScale, 1.08 * effScale, col, intensity, alphaGain);
    drawDiamondFlare(ctx, x, y, 0, vLen, 2.75 * effScale, 0.96 * effScale, col, intensity, alphaGain);

    const diagMult = (opts && opts.diagMult) || 1.0;
    const diag = (18 + twinkle * 4 + burst * 14) * intensity * effScale * diagMult;
    drawDiamondFlare(ctx, x, y, diag, diag, 1.55 * effScale, 0.58 * effScale, secCol, intensity, alphaGain);
    drawDiamondFlare(ctx, x, y, diag, -diag, 1.55 * effScale, 0.58 * effScale, secCol, intensity, alphaGain);

    if (opts && opts.diamondFrame) {
      const fr = 12.5 * effScale;
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(0.82 * intensity).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y - fr);
      ctx.lineTo(x + fr, y);
      ctx.lineTo(x, y + fr);
      ctx.lineTo(x - fr, y);
      ctx.closePath();
      ctx.stroke();
    }

    const coreR = (7.6 + burst * 3.2) * effScale;
    const core = ctx.createRadialGradient(x, y, 0, x, y, coreR);
    core.addColorStop(0, `rgba(255, 255, 255, ${1.0 * intensity})`);
    core.addColorStop(0.45, `rgba(252, 250, 255, ${0.92 * intensity})`);
    core.addColorStop(0.8, `rgba(${r}, ${g}, ${b}, ${0.46 * intensity})`);
    core.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(x, y, coreR, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawWrongShatteredStar(ctx, x, y, burst = 0, shake = 0, now = 0, sizeScale = 0.94) {
    const effScale = sizeScale * activeUiScale;
    const jitterX = shake > 0.01 ? Math.sin(shake * 38) * shake * 7.5 : 0;
    const jitterY = shake > 0.01 ? Math.cos(shake * 29) * shake * 2.4 : 0;
    const sx = x + jitterX;
    const sy = y + jitterY;
    const flicker = 0.85 + 0.15 * Math.sin(now * 0.022 + x * 0.1);
    const colMain = { r: 255, g: 58, b: 74 };
    const colEmber = { r: 255, g: 124, b: 92 };

    ctx.save();

    const scarR = (26 + burst * 12) * effScale;
    const scar = ctx.createRadialGradient(sx, sy, 0, sx, sy, scarR);
    scar.addColorStop(0, `rgba(68, 6, 12, ${0.65 * flicker})`);
    scar.addColorStop(0.55, `rgba(180, 22, 34, ${0.26 * flicker})`);
    scar.addColorStop(1, 'rgba(180, 22, 34, 0)');
    ctx.fillStyle = scar;
    ctx.beginPath();
    ctx.arc(sx, sy, scarR, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalCompositeOperation = 'lighter';

    const arm = (46 + burst * 28) * effScale * flicker;
    drawDiamondFlare(ctx, sx, sy, arm, arm, 3.8 * effScale, 1.15 * effScale, colMain, 0.96, 1.0);
    drawDiamondFlare(ctx, sx, sy, arm, -arm, 3.8 * effScale, 1.15 * effScale, colMain, 0.96, 1.0);

    const crack = (16 + burst * 10) * effScale;
    drawDiamondFlare(ctx, sx, sy, crack, 0, 1.4 * effScale, 0.45 * effScale, colEmber, 0.52, 1.0);

    const coreR = (6.8 + burst * 2.5) * effScale;
    const core = ctx.createRadialGradient(sx, sy, 0, sx, sy, coreR);
    core.addColorStop(0, `rgba(255, 232, 226, ${0.95 * flicker})`);
    core.addColorStop(0.45, `rgba(255, 86, 92, ${0.88 * flicker})`);
    core.addColorStop(1, 'rgba(255, 42, 60, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(sx, sy, coreR, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawMissedBeaconStar(ctx, x, y, pulse = 0.5, burst = 0, sizeScale = 0.88) {
    const effScale = sizeScale * activeUiScale;
    const col = { r: 255, g: 208, b: 92 };
    const rOut = (19 + pulse * 3 + burst * 7) * effScale;
    const rIn = rOut * 0.30;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    drawDiamondFlare(ctx, x, y, 0, (54 + pulse * 14) * effScale, 2.0 * effScale, 0.65 * effScale, col, 0.68, 1.0);
    drawDiamondFlare(ctx, x, y, (34 + pulse * 8) * effScale, 0, 1.6 * effScale, 0.5 * effScale, col, 0.52, 1.0);

    ctx.beginPath();
    ctx.moveTo(x, y - rOut);
    ctx.quadraticCurveTo(x + rIn * 0.45, y - rIn * 0.45, x + rOut, y);
    ctx.quadraticCurveTo(x + rIn * 0.45, y + rIn * 0.45, x, y + rOut);
    ctx.quadraticCurveTo(x - rIn * 0.45, y + rIn * 0.45, x - rOut, y);
    ctx.quadraticCurveTo(x - rIn * 0.45, y - rIn * 0.45, x, y - rOut);
    ctx.closePath();

    ctx.fillStyle = `rgba(255, 208, 92, ${(0.16 + pulse * 0.12).toFixed(3)})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 234, 168, ${(0.88 + pulse * 0.12).toFixed(3)})`;
    ctx.lineWidth = 2.0 * effScale;
    ctx.stroke();

    const core = ctx.createRadialGradient(x, y, 0, x, y, 4.2 * effScale);
    core.addColorStop(0, `rgba(255, 248, 224, ${(0.80 + pulse * 0.2).toFixed(3)})`);
    core.addColorStop(1, 'rgba(255, 208, 92, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(x, y, 4.2 * effScale, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /* 零圆圈星旁高对比浮雕角标（按实际屏幕坐标自动避开左右与顶底边缘裁切，兼容 5–12 / 12–21 与移动端） */
  function drawStarLabel(ctx, x, y, text, col, opts = null) {
    if (!text) return;
    const s = opts && opts.s;
    const edgePad = Math.max(72, Math.min(96, activeCssW * 0.22));
    const rightSide = x < edgePad ? true : (x > activeCssW - edgePad ? false : true);
    const below = s === 1;
    const offX = Math.round(15 * Math.max(0.75, activeUiScale));
    const lx = rightSide ? x + offX : x - offX;
    const ly = below ? y + Math.round(18 * Math.max(0.8, activeUiScale)) : y - Math.round(11 * Math.max(0.8, activeUiScale));
    const fs = Math.round(13 * Math.max(0.82, activeUiScale));

    ctx.save();
    ctx.font = (opts && opts.font) || `700 ${fs}px "JetBrains Mono", "Noto Sans SC", "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = rightSide ? 'left' : 'right';
    ctx.textBaseline = below ? 'top' : 'bottom';
    ctx.lineWidth = 4.2;
    ctx.strokeStyle = 'rgba(10, 6, 4, 0.92)';
    ctx.lineJoin = 'round';
    ctx.strokeText(text, lx, ly);
    ctx.fillStyle = `rgb(${col.r}, ${col.g}, ${col.b})`;
    ctx.fillText(text, lx, ly);
    ctx.restore();
  }

  /* 高能星轨激光光束（宽外辉光 + 星辉能量带 + 纯白纤芯 + 双重沿轨流动光粒） */
  function drawConstellationBeam(ctx, x1, y1, x2, y2, colA, colB, alpha, progress = 1, time = 0) {
    if (alpha <= 0.02 || progress <= 0.01) return;
    const dist = Math.hypot(x2 - x1, y2 - y1);
    if (dist < 4) return;
    const ex = x1 + (x2 - x1) * progress;
    const ey = y1 + (y2 - y1) * progress;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    const gradGlow = ctx.createLinearGradient(x1, y1, x2, y2);
    gradGlow.addColorStop(0, `rgba(${colA.r}, ${colA.g}, ${colA.b}, ${0.42 * alpha})`);
    gradGlow.addColorStop(1, `rgba(${colB.r}, ${colB.g}, ${colB.b}, ${0.42 * alpha})`);

    const gradMid = ctx.createLinearGradient(x1, y1, x2, y2);
    gradMid.addColorStop(0, `rgba(${colA.r}, ${colA.g}, ${colA.b}, ${0.88 * alpha})`);
    gradMid.addColorStop(1, `rgba(${colB.r}, ${colB.g}, ${colB.b}, ${0.88 * alpha})`);

    /* 1) 宽柔星云光晕带 */
    ctx.strokeStyle = gradGlow;
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    /* 2) 中层高能星辉光束 */
    ctx.strokeStyle = gradMid;
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    /* 3) 锐利纯白激光纤芯 */
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.95 * alpha})`;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    /* 4) 沿星轨持续奔涌的能量光粒（长光束配双光粒接力，视觉更具能量流动感） */
    if (progress >= 0.98) {
      const motes = dist > 160 ? [0, 0.5] : [0];
      motes.forEach((offset) => {
        const t = ((time * 0.00115) + offset) % 1;
        const px = x1 + (x2 - x1) * t;
        const py = y1 + (y2 - y1) * t;
        const mr = Math.round(colA.r + (colB.r - colA.r) * t);
        const mg = Math.round(colA.g + (colB.g - colA.g) * t);
        const mb = Math.round(colA.b + (colB.b - colA.b) * t);
        const pg = ctx.createRadialGradient(px, py, 0, px, py, 7.0);
        pg.addColorStop(0, `rgba(255, 255, 255, ${0.98 * alpha})`);
        pg.addColorStop(0.42, `rgba(${mr}, ${mg}, ${mb}, ${0.72 * alpha})`);
        pg.addColorStop(1, `rgba(${mr}, ${mg}, ${mb}, 0)`);
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(px, py, 7.0, 0, Math.PI * 2);
        ctx.fill();
      });
    } else {
      /* 发射前沿的高能针尖火花 */
      const tipG = ctx.createRadialGradient(ex, ey, 0, ex, ey, 8.5);
      tipG.addColorStop(0, `rgba(255, 255, 255, ${0.98 * alpha})`);
      tipG.addColorStop(0.45, `rgba(${colB.r}, ${colB.g}, ${colB.b}, ${0.75 * alpha})`);
      tipG.addColorStop(1, `rgba(${colB.r}, ${colB.g}, ${colB.b}, 0)`);
      ctx.fillStyle = tipG;
      ctx.beginPath();
      ctx.arc(ex, ey, 8.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawBarreStarBridge(ctx, x, y1, y2, kind, now) {
    const isHover = kind === 'hover';
    const pal = palette();
    const colA = kind === 'answer'
      ? { r: 78, g: 242, b: 186 }
      : kind === 'given'
        ? pal[0]
        : isHover
          ? { r: 124, g: 214, b: 242 }
          : pal[0];
    const colB = kind === 'answer'
      ? { r: 255, g: 218, b: 120 }
      : kind === 'given'
        ? pal[1]
        : isHover
          ? { r: 162, g: 228, b: 255 }
          : pal[4];
    const alpha = isHover ? 0.56 : 0.90;
    drawConstellationBeam(ctx, x, y1, x, y2, colA, colB, alpha, 1, now);
    drawConstellationStar(ctx, x, y1, colA, alpha * 0.92, 0.22, 0, isHover ? 0.44 : 0.58, { hRatio: 0.58, vRatio: 0.72 });
    drawConstellationStar(ctx, x, y2, colB, alpha * 0.92, 0.22, 0, isHover ? 0.44 : 0.58, { hRatio: 0.58, vRatio: 0.72 });
  }

  /* =====================================================================
   *  组合 A 激进倒计时：指板下包边「延音流光槽」
   * ===================================================================== */
  function drawSustainDecayRail(ctx, v, st, pxX, pxY, dtSec, now) {
    const tm = st.timer;
    const dark = isDark();
    const vb = v.vb || BOARD.viewBox;
    const maxSup = BOARD.maxFretSupported || 21;
    const minF = (typeof boardSvg.minFretOf === 'function') ? boardSvg.minFretOf(st.id) : 0;
    const maxF = Math.min(boardSvg.maxFretOf(st.id) || 12, maxSup);
    const rangeX0 = minF === 0 ? BOARD.fretX[0] : boardSvg.cellSpan(minF)[0];
    const rangeX1 = BOARD.fretX[Math.min(maxF, BOARD.fretX.length - 1)];
    /* 钳位到当前可视镜头内，保证 5–12 / 12–21 与手机端都能完整看到延音倒计时流光槽 */
    const visL = Math.max(BOARD.fretX[0], vb.x + 14);
    const visR = Math.min(BOARD.fretX[maxSup], vb.x + vb.w - 14);
    let xStart = Math.max(rangeX0, visL);
    let xEnd = Math.min(rangeX1, visR);
    if (xEnd - xStart < 80) {
      xStart = visL;
      xEnd = Math.max(visL + 80, visR);
    }
    const yStart = lowerEdgeY(xStart) + 3;
    const yEnd = lowerEdgeY(xEnd) + 3;

    const sx0 = pxX(xStart), sy0 = pxY(yStart);
    const sx1 = pxX(xEnd),   sy1 = pxY(yEnd);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = dark ? 'rgba(255, 224, 178, 0.12)' : 'rgba(92, 54, 24, 0.16)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(sx0, sy0);
    ctx.lineTo(sx1, sy1);
    ctx.stroke();

    /* 答错瞬间：下包边流光槽短暂泛出警示绯红脉冲 */
    if (st.errorFlash > 0.02) {
      const ep = st.errorFlash;
      ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
      ctx.strokeStyle = `rgba(255, 70, 82, ${(0.86 * ep).toFixed(3)})`;
      ctx.lineWidth = 7.5 * ep;
      ctx.beginPath();
      ctx.moveTo(sx0, sy0);
      ctx.lineTo(sx1, sy1);
      ctx.stroke();
      ctx.restore();
      return;
    }

    /* 答对瞬间：下包边流光槽冲满翡翠星金光波 */
    if (st.victorySweep > 0.02) {
      const vp = st.victorySweep;
      ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
      const vg = ctx.createLinearGradient(sx0, sy0, sx1, sy1);
      vg.addColorStop(0, `rgba(74, 232, 176, ${(0.85 * vp).toFixed(3)})`);
      vg.addColorStop(0.55, `rgba(255, 224, 138, ${(0.95 * vp).toFixed(3)})`);
      vg.addColorStop(1, `rgba(96, 242, 196, ${(0.85 * vp).toFixed(3)})`);
      ctx.strokeStyle = vg;
      ctx.lineWidth = 8.5 * vp;
      ctx.beginPath();
      ctx.moveTo(sx0, sy0);
      ctx.lineTo(sx1, sy1);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.92 * vp).toFixed(3)})`;
      ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (tm.idle || tm.infinite) {
      ctx.strokeStyle = dark ? 'rgba(242, 169, 75, 0.34)' : 'rgba(196, 112, 34, 0.32)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(sx0, sy0);
      ctx.lineTo(sx1, sy1);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const f = Math.max(0, Math.min(1, tm.smoothFrac));
    if (f <= 0.002) {
      ctx.restore();
      return;
    }

    const vxTip = xStart + (xEnd - xStart) * f;
    const vyTip = lowerEdgeY(vxTip) + 3;
    const tx = pxX(vxTip);
    const ty = pxY(vyTip);
    const pulse = tm.danger ? (0.5 + 0.5 * Math.sin(now * 0.018)) : 0;

    let cGlow, cMid, cTip;
    if (tm.danger) {
      cGlow = { r: 255, g: 76, b: 64 };
      cMid  = { r: 255, g: 112, b: 74 };
      cTip  = { r: 255, g: 138, b: 96 };
    } else if (tm.warn) {
      cGlow = { r: 245, g: 146, b: 54 };
      cMid  = { r: 255, g: 186, b: 92 };
      cTip  = { r: 255, g: 214, b: 128 };
    } else {
      cGlow = dark ? { r: 242, g: 172, b: 78 } : { r: 214, g: 118, b: 32 };
      cMid  = dark ? { r: 255, g: 212, b: 132 } : { r: 242, g: 158, b: 62 };
      cTip  = dark ? { r: 255, g: 234, b: 178 } : { r: 255, g: 204, b: 118 };
    }

    ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';

    const gOut = ctx.createLinearGradient(sx0, sy0, tx, ty);
    gOut.addColorStop(0, `rgba(${cGlow.r}, ${cGlow.g}, ${cGlow.b}, ${dark ? 0.24 : 0.22})`);
    gOut.addColorStop(0.75, `rgba(${cGlow.r}, ${cGlow.g}, ${cGlow.b}, ${(dark ? 0.52 : 0.44) + pulse * 0.22})`);
    gOut.addColorStop(1, `rgba(${cTip.r}, ${cTip.g}, ${cTip.b}, ${(dark ? 0.85 : 0.72) + pulse * 0.15})`);
    ctx.strokeStyle = gOut;
    ctx.lineWidth = (tm.danger ? 9.5 + pulse * 3.5 : 7.5);
    ctx.beginPath();
    ctx.moveTo(sx0, sy0);
    ctx.lineTo(tx, ty);
    ctx.stroke();

    const gMid = ctx.createLinearGradient(sx0, sy0, tx, ty);
    gMid.addColorStop(0, `rgba(${cMid.r}, ${cMid.g}, ${cMid.b}, 0.65)`);
    gMid.addColorStop(0.85, `rgba(${cMid.r}, ${cMid.g}, ${cMid.b}, 0.94)`);
    gMid.addColorStop(1, '#ffffff');
    ctx.strokeStyle = gMid;
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(sx0, sy0);
    ctx.lineTo(tx, ty);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.88 + pulse * 0.12).toFixed(2)})`;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(sx0, sy0);
    ctx.lineTo(tx, ty);
    ctx.stroke();

    drawConstellationStar(ctx, tx, ty, cTip, 0.88 + pulse * 0.12, pulse * 0.6, tm.danger ? 0.22 : 0.06, tm.danger ? 0.58 : 0.44);

    if (tm.danger) {
      for (let fn = Math.max(1, minF); fn <= maxF; fn++) {
        const fx = BOARD.fretX[fn];
        if (fx < xStart - 20) continue;
        if (fx > vxTip + 140) break;
        const distFade = fx <= vxTip ? 1 : Math.max(0, 1 - (fx - vxTip) / 140);
        const fpx = pxX(fx);
        const fpyBot = pxY(lowerEdgeY(fx));
        const fpyTop = pxY(upperEdgeY(fx));
        const fg = ctx.createLinearGradient(fpx, fpyBot, fpx, fpyTop);
        fg.addColorStop(0, `rgba(255, 86, 68, ${(0.52 * distFade * (0.55 + pulse * 0.45)).toFixed(3)})`);
        fg.addColorStop(0.42, `rgba(255, 110, 72, ${(0.18 * distFade * (0.55 + pulse * 0.45)).toFixed(3)})`);
        fg.addColorStop(1, 'rgba(255, 86, 68, 0)');
        ctx.strokeStyle = fg;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(fpx, fpyBot);
        ctx.lineTo(fpx, fpyTop);
        ctx.stroke();
      }
    }

    if (Math.random() < (tm.danger ? 0.55 : 0.28) && st.embers.length < 18) {
      st.embers.push({
        x: tx,
        y: ty,
        vx: 18 + Math.random() * 44,
        vy: -14 + Math.random() * 24,
        r: 1.0 + Math.random() * 1.6,
        alpha: 0.78 + Math.random() * 0.2,
        col: cTip,
      });
    }
    for (let i = st.embers.length - 1; i >= 0; i--) {
      const em = st.embers[i];
      em.x += em.vx * dtSec;
      em.y += em.vy * dtSec;
      em.alpha *= Math.pow(0.92, dtSec * 60);
      if (em.alpha < 0.04) { st.embers.splice(i, 1); continue; }
      ctx.fillStyle = `rgba(${em.col.r}, ${em.col.g}, ${em.col.b}, ${em.alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(em.x, em.y, em.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawVictorySweep(ctx, st, pxX, pxY, cssW, cssH) {
    if (st.victorySweep <= 0.02) return;
    const p = 1 - st.victorySweep;
    const dark = isDark();
    const xStart = pxX(st.victoryOriginX) - 90;
    const curX = xStart + (cssW - xStart + 260) * (1 - Math.pow(1 - p, 2.4));
    const alpha = Math.sin(p * Math.PI) * (dark ? 0.42 : 0.34);

    ctx.save();
    ctx.globalCompositeOperation = dark ? 'lighter' : 'screen';
    ctx.beginPath();
    ctx.moveTo(pxX(940), pxY(1465));
    ctx.lineTo(pxX(3650), pxY(1410));
    ctx.lineTo(pxX(3650), pxY(1815));
    ctx.lineTo(pxX(940), pxY(1765));
    ctx.closePath();
    ctx.clip();

    const bandW = 190;
    const grad = ctx.createLinearGradient(curX - bandW, 0, curX + bandW, 0);
    grad.addColorStop(0, 'rgba(72, 236, 178, 0)');
    grad.addColorStop(0.42, `rgba(72, 236, 178, ${(alpha * 0.85).toFixed(3)})`);
    grad.addColorStop(0.54, `rgba(255, 240, 196, ${alpha.toFixed(3)})`);
    grad.addColorStop(0.70, `rgba(242, 188, 92, ${(alpha * 0.65).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(242, 188, 92, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(curX - bandW + 38, 0);
    ctx.lineTo(curX + bandW + 38, 0);
    ctx.lineTo(curX + bandW - 38, cssH);
    ctx.lineTo(curX - bandW - 38, cssH);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function smooth01(t) {
    const c = t < 0 ? 0 : (t > 1 ? 1 : t);
    return c * c * (3 - 2 * c);
  }

  function computeStringDisplacement(str, vx, vibStartX, drawEndX) {
    if (str.amp <= 0.02 || vx <= vibStartX) return 0;
    const effLen = Math.max(400, BRIDGE_X - vibStartX);
    const u = Math.max(0, Math.min(1, (vx - vibStartX) / effLen));

    const waveSpeed = 28000;
    const waveFrontX = Math.min(BRIDGE_X, drawEndX) - str.age * waveSpeed;
    let arrival = 1;
    if (vx < waveFrontX) {
      arrival = Math.max(0, 1 - (waveFrontX - vx) / 360);
    }

    const h2Decay = Math.exp(-str.age * 4.8);
    const h3Decay = Math.exp(-str.age * 7.5);
    const f1 = Math.sin(Math.PI * u) * Math.sin(str.phase);
    const f2 = 0.26 * h2Decay * Math.sin(2 * Math.PI * u) * Math.sin(str.phase * 2.03 + 0.6);
    const f3 = 0.12 * h3Decay * Math.sin(3 * Math.PI * u) * Math.sin(str.phase * 3.07 + 1.4);

    /* 贴近品丝按压处平稳起振，贴近琴桥端自然收敛 */
    const fretPin = smooth01((vx - vibStartX) / 48);
    const bridgePin = smooth01((BRIDGE_X - vx) / 140);
    return str.amp * activeUiScale * arrival * fretPin * bridgePin * (f1 + f2 + f3);
  }

  function syncStageVignette(tm, now) {
    const vig = document.getElementById('stageVignette');
    if (!vig) return;
    if (!tm || !tm.active || !tm.danger || document.body.classList.contains('on-home') || document.body.classList.contains('xray-active')) {
      if (vig.style.opacity !== '0') vig.style.opacity = '0';
      return;
    }
    const urgency = Math.max(0, Math.min(1, (0.30 - tm.smoothFrac) / 0.30));
    const beat = 0.5 + 0.5 * Math.sin(now * 0.016);
    const op = Math.min(0.88, 0.28 + urgency * 0.42 + beat * 0.16);
    vig.style.opacity = op.toFixed(3);
  }

  /* =====================================================================
   *  主渲染循环
   * ===================================================================== */
  function renderView(v, st, dtSec, now) {
    resizeView(v.host.id);
    const { cssW, cssH, dpr } = st;
    const canvasW = st.canvasW || cssW;
    if (!cssW || !cssH) return false;
    const ctx = v.fxCanvas.getContext('2d');
    if (!ctx) return false;

    const vb = v.vb || BOARD.viewBox;
    const sx = cssW / vb.w;
    const sy = cssH / vb.h;
    const pxX = (vx) => (vx - vb.x) * sx;
    const pxY = (vy) => (vy - vb.y) * sy;
    activeUiScale = Math.max(0.56, Math.min(1.0, cssH / 255));
    activeCssW = cssW;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvasW, cssH);

    if (document.body.classList.contains('on-home') || document.body.classList.contains('xray-active')) {
      syncStageVignette(null, now);
      ctx.restore();
      return false;
    }

    const dark = isDark();
    const pal = palette();
    let keepAlive = false;

    const burstDecay = Math.pow(0.89, dtSec * 60);
    const shakeDecay = Math.pow(0.84, dtSec * 60);
    Object.values(st.starAnims).forEach((an) => {
      if (an.burst > 0.02) { an.burst *= burstDecay; keepAlive = true; } else { an.burst = 0; }
      if (an.shake > 0.02) { an.shake *= shakeDecay; keepAlive = true; } else { an.shake = 0; }
    });

    const tm = readLiveTimer(v.host.id, st);
    if (tm.active) {
      keepAlive = true;
      if (tm.frac > st.timer.smoothFrac + 0.15) {
        st.timer.smoothFrac = tm.frac;
      } else {
        st.timer.smoothFrac += (tm.frac - st.timer.smoothFrac) * Math.min(1, dtSec * 14);
      }
    } else if (tm.idle || tm.infinite) {
      st.timer.smoothFrac = 1;
    } else {
      st.timer.smoothFrac = Math.max(0, st.timer.smoothFrac - dtSec * 6);
    }
    syncStageVignette(tm, now);

    if (st.victorySweep > 0.01) {
      st.victorySweep = Math.max(0, st.victorySweep - dtSec * 1.48);
      keepAlive = true;
    }
    if (st.errorFlash > 0.01) {
      st.errorFlash = Math.max(0, st.errorFlash - dtSec * 1.9);
      keepAlive = true;
    }
    if (st.timeoutFlash > 0.01) {
      st.timeoutFlash = Math.max(0, st.timeoutFlash - dtSec * 2.2);
      keepAlive = true;
    }

    /* 1) 随鼠标滑过玫瑰木指板与金属品丝的柔和聚光反光斑 */
    if (st.pointer) {
      const mx = pxX(st.pointer.x);
      const my = pxY(st.pointer.y);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pxX(960), pxY(1485));
      ctx.lineTo(pxX(3512), pxY(1446));
      ctx.lineTo(pxX(3512), pxY(1777));
      ctx.lineTo(pxX(960), pxY(1737));
      ctx.closePath();
      ctx.clip();
      const spotR = 190;
      const spot = ctx.createRadialGradient(mx, my, 8, mx, my, spotR);
      spot.addColorStop(0, dark ? 'rgba(255, 224, 175, 0.13)' : 'rgba(255, 246, 222, 0.18)');
      spot.addColorStop(1, 'rgba(255, 224, 175, 0)');
      ctx.fillStyle = spot;
      ctx.fillRect(mx - spotR, my - spotR, spotR * 2, spotR * 2);
      ctx.restore();
    }

    /* 2) 答对回光扫亮光幕 */
    drawVictorySweep(ctx, st, pxX, pxY, cssW, cssH);

    /* 3) 双层声波星尘涟漪 */
    for (let i = st.ripples.length - 1; i >= 0; i--) {
      const rp = st.ripples[i];
      rp.r += rp.speed * (dtSec * 60);
      rp.alpha *= Math.pow(0.935, dtSec * 60);
      if (rp.alpha < 0.02) { st.ripples.splice(i, 1); continue; }
      keepAlive = true;
      const { r, g, b } = rp.color;
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${rp.alpha.toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(pxX(rp.vx), pxY(rp.vy), rp.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    /* 4) 物理行波震弦 + 动态悬空弦影 + 快门模糊包络带（完整贯通至视口最右侧或真琴桥 x=4686） */
    const SEGMENTS = 64;
    const stepDecay = Math.pow(0.966, dtSec * 60);
    const glowDecay = Math.pow(0.962, dtSec * 60);
    const svgWidths = [2.1, 2.7, 3.4, 4.3, 5.2, 6.1];
    const canvasMaxVx = vb.x + canvasW / Math.max(0.001, sx);

    for (let idx = 0; idx < 6; idx++) {
      const str = st.strings[idx];
      const sNum = str.s;
      const isWound = sNum >= 4;

      if (str.amp > 0.03) {
        str.age += dtSec;
        str.phase += str.freq * (dtSec * 3.4);
        str.amp *= stepDecay;
        keepAlive = true;
      } else {
        str.amp = 0;
      }
      if (str.glow > 0.02) {
        str.glow *= glowDecay;
        keepAlive = true;
      } else {
        str.glow = 0;
      }

      if (str.amp > 0.05) {
        const vibStartX = str.fret === 0 ? BOARD.fretX[0] + BOARD.nutW : BOARD.fretX[str.fret];
        const drawStartX = Math.max(vibStartX, vb.x);
        const drawEndX = Math.min(VIB_END_X, canvasMaxVx);
        const visSpan = drawEndX - drawStartX;
        const pxW = Math.max(1.1, svgWidths[idx] * sx);
        const shDy = Math.max(2.0, 4.6 * sy);

        if (visSpan > 40) {
          const pts = [];
          const envUp = [];
          const envDn = [];
          const effLen = Math.max(400, BRIDGE_X - vibStartX);
          const clipsLeft = vibStartX < vb.x + 2;
          const reachesBridge = drawEndX >= BRIDGE_X - 24;
          const fadeLPx = Math.min(110, cssW * 0.14);

          for (let k = 0; k <= SEGMENTS; k++) {
            const vx = drawStartX + (visSpan * k) / SEGMENTS;
            const vy = stringYAt(sNum, vx);
            const x = pxX(vx);
            const y = pxY(vy);
            const leftFade = clipsLeft ? smooth01(x / fadeLPx) : 1;
            const dyPx = computeStringDisplacement(str, vx, vibStartX, drawEndX) * leftFade;
            pts.push([x, y + dyPx]);

            const u = Math.max(0, Math.min(1, (vx - vibStartX) / effLen));
            const env = Math.sin(Math.PI * u) * str.amp * activeUiScale * 1.05 * leftFade;
            envUp.push([x, y - env]);
            envDn.push([x, y + env]);
          }

          const x0 = pts[0][0];
          const x1 = pts[pts.length - 1][0];
          const buildFadeGrad = (rgbStr, peakAlpha) => {
            const g = ctx.createLinearGradient(x0, 0, x1, 0);
            if (clipsLeft) {
              g.addColorStop(0, `rgba(${rgbStr}, 0)`);
              g.addColorStop(0.12, `rgba(${rgbStr}, ${peakAlpha.toFixed(3)})`);
            } else {
              g.addColorStop(0, `rgba(${rgbStr}, ${(peakAlpha * 0.28).toFixed(3)})`);
              g.addColorStop(0.05, `rgba(${rgbStr}, ${peakAlpha.toFixed(3)})`);
            }
            if (reachesBridge) {
              g.addColorStop(0.90, `rgba(${rgbStr}, ${(peakAlpha * 0.82).toFixed(3)})`);
              g.addColorStop(1, `rgba(${rgbStr}, 0)`);
            } else {
              /* 弦延伸出屏幕右缘时保持完整振弦亮度贯通到底，绝不在半途消隐 */
              g.addColorStop(1, `rgba(${rgbStr}, ${peakAlpha.toFixed(3)})`);
            }
            return g;
          };

          /* 悬空弦影（柔和且随边缘渐隐） */
          ctx.beginPath();
          ctx.moveTo(pts[0][0], pts[0][1] + shDy);
          for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1] + shDy);
          ctx.strokeStyle = buildFadeGrad(dark ? '5, 3, 1' : '36, 16, 6', dark ? 0.28 : 0.20);
          ctx.lineWidth = pxW + 1.2;
          ctx.stroke();

          /* 快门模糊振弦包络带 */
          if (str.amp > 0.14) {
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(envUp[0][0], envUp[0][1]);
            for (let k = 1; k < envUp.length; k++) ctx.lineTo(envUp[k][0], envUp[k][1]);
            for (let k = envDn.length - 1; k >= 0; k--) ctx.lineTo(envDn[k][0], envDn[k][1]);
            ctx.closePath();
            ctx.fillStyle = buildFadeGrad(
              isWound ? '255, 206, 136' : '220, 238, 255',
              Math.min(0.24, str.amp * 0.062)
            );
            ctx.fill();
            ctx.restore();
          }

          /* 高速行波金属光丝（两端平滑汇入静止真弦，无生硬截断） */
          ctx.strokeStyle = buildFadeGrad(
            isWound ? '250, 214, 152' : '236, 244, 255',
            Math.min(0.74, 0.34 + str.amp * 0.12)
          );
          ctx.lineWidth = pxW * 0.85;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(pts[0][0], pts[0][1]);
          for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
          ctx.stroke();
        }
      }

      if (str.glow > 0.05) {
        const gy = stringYAt(sNum, str.glowX);
        drawConstellationStar(ctx, pxX(str.glowX), pxY(gy), str.color, str.glow * 0.78, 0.2, str.glow * 0.45, 0.80);
      }
    }

    /* 5) 悬停星尘准星 */
    if (st.hover) {
      keepAlive = true;
      const hp = boardSvg.cellCenter(st.hover.s, st.hover.f);
      const hCol = dark ? { r: 162, g: 214, b: 255 } : { r: 235, g: 164, b: 74 };
      drawConstellationStar(ctx, pxX(hp.x), pxY(hp.y), hCol, 0.48, 0.25, 0, 0.50, { hRatio: 0.55, vRatio: 0.55 });
    }

    /* 6) 横按星桥 */
    if (st.hoverBarre && st.hoverBarre.f > 0) {
      keepAlive = true;
      const p1 = boardSvg.cellCenter(st.hoverBarre.s1, st.hoverBarre.f);
      const p2 = boardSvg.cellCenter(st.hoverBarre.s2, st.hoverBarre.f);
      drawBarreStarBridge(ctx, pxX(p1.x), pxY(p1.y), pxY(p2.y), 'hover', now);
    }
    if (st.barres.length > 0) {
      keepAlive = true;
      st.barres.forEach((b) => {
        if (!b || !(b.f > 0)) return;
        const p1 = boardSvg.cellCenter(b.s1, b.f);
        const p2 = boardSvg.cellCenter(b.s2, b.f);
        drawBarreStarBridge(ctx, pxX(p1.x), pxY(p1.y), pxY(p2.y), b.kind || 'picked', now);
      });
    }

    /* 7) 音程高能星轨（无论答题中或答完后，只要 A 与 B / 目标存在即连接流动星轨） */
    const activeBeamKeys = new Set();
    const drawnIntervalPairs = new Set();
    const drawIntervalPair = (a, b, colA, colB, idx = 0) => {
      const pk = `iv:${a.s}-${a.f}->${b.s}-${b.f}`;
      if (drawnIntervalPairs.has(pk)) return;
      drawnIntervalPairs.add(pk);
      activeBeamKeys.add(pk);
      const prog = stepBeamProgress(st, pk, dtSec);
      const pa = boardSvg.cellCenter(a.s, a.f);
      const pb = boardSvg.cellCenter(b.s, b.f);
      drawConstellationBeam(ctx, pxX(pa.x), pxY(pa.y), pxX(pb.x), pxY(pb.y), colA, colB, 0.88, prog, now + idx * 300);
      keepAlive = true;
    };

    const colIvA = dark ? { r: 255, g: 204, b: 120 } : { r: 255, g: 186, b: 74 };
    const colIvB = dark ? { r: 120, g: 202, b: 255 } : { r: 88, g: 214, b: 176 };
    const colIvAns = dark ? { r: 78, g: 245, b: 184 } : { r: 46, g: 204, b: 142 };

    if (st.intervalLinks.length > 0) {
      st.intervalLinks.forEach((lk, i) => {
        if (lk && lk.a && lk.b) {
          const endCol = lk.kind === 'answer' ? colIvAns : colIvB;
          drawIntervalPair(lk.a, lk.b, colIvA, endCol, i);
        }
      });
    }
    const ivRoot = st.marks.find((m) => m && m.kind === 'iroot');
    const ivTarget = st.marks.find((m) => m && m.kind === 'itarget');
    if (ivRoot && ivTarget) {
      drawIntervalPair(ivRoot, ivTarget, colIvA, colIvB, 0);
    }

    /* 8) 音名模式答错纠偏星轨：从「误选绯红残星」流向「正解翡翠主星」，因果一目了然！ */
    const hasWrongMark = st.marks.some((m) => m && (m.kind === 'wrong' || m.kind === 'bad'));
    if (v.host.id === 'fretboard' && hasWrongMark) {
      const mWrong = st.marks.find((m) => m && (m.kind === 'wrong' || m.kind === 'bad'));
      const mAns = st.marks.find((m) => m && (m.kind === 'answer' || m.kind === 'good' || m.kind === 'correct'));
      if (mWrong && mAns) {
        const ck = `corr:${mWrong.s}-${mWrong.f}->${mAns.s}-${mAns.f}`;
        activeBeamKeys.add(ck);
        const prog = stepBeamProgress(st, ck, dtSec);
        const pw = boardSvg.cellCenter(mWrong.s, mWrong.f);
        const pa = boardSvg.cellCenter(mAns.s, mAns.f);
        drawConstellationBeam(
          ctx,
          pxX(pw.x), pxY(pw.y),
          pxX(pa.x), pxY(pa.y),
          { r: 255, g: 76, b: 86 },
          { r: 78, g: 245, b: 184 },
          0.74,
          prog,
          now
        );
        keepAlive = true;
      }
    }

    /* 9) 实时织网星座光束（和弦 A 摆位 / 找位置多选 / 找位置命中群） */
    const hasActiveStrum = st.chordStars.length > 0;
    const drawChainConstellation = (nodes, prefix, colorFn, alpha = 0.86) => {
      if (!nodes || nodes.length < 2) return;
      const ordered = nodes.slice().sort((a, b) => b.s - a.s || a.f - b.f);
      for (let i = 1; i < ordered.length; i++) {
        const a = ordered[i - 1];
        const b = ordered[i];
        const bk = `${prefix}:${a.s}-${a.f}->${b.s}-${b.f}`;
        activeBeamKeys.add(bk);
        const prog = stepBeamProgress(st, bk, dtSec);
        const pa = boardSvg.cellCenter(a.s, a.f);
        const pb = boardSvg.cellCenter(b.s, b.f);
        drawConstellationBeam(
          ctx,
          pxX(pa.x), pxY(pa.y),
          pxX(pb.x), pxY(pb.y),
          colorFn(i - 1),
          colorFn(i),
          alpha,
          prog,
          now + i * 240
        );
      }
      keepAlive = true;
    };

    /* 9a) 答题中已选多颗星（和弦 A 摆位含钉子 / 找位置多点选）实时连成多彩星轨！ */
    if (!hasActiveStrum) {
      if (v.host.id === 'chordFretboard') {
        const pinNodes = st.marks.filter((m) => m && m.kind === 'pin');
        const buildNodes = st.picks.concat(pinNodes);
        if (buildNodes.length >= 2) {
          drawChainConstellation(buildNodes, 'chordPick', (i) => pal[i % pal.length], 0.84);
        }
        /* 若有已揭晓的 answer + pin（但扫弦演出已结束）继续保持多彩星轨连线；诊断态不连线 */
        const ansNodes = st.marks.filter((m) => m && (m.kind === 'answer' || m.kind === 'pin'));
        if (ansNodes.length >= 2 && !st.picks.length && st.chordPhase !== 'diagnose') {
          drawChainConstellation(ansNodes, 'chordAns', (i) => pal[i % pal.length], 0.86);
        }
        /* 若有 given 题面且扫弦演出未激活，保持多彩星座连线 */
        const givenNodes = st.marks.filter((m) => m && m.kind === 'given');
        if (givenNodes.length >= 2) {
          drawChainConstellation(givenNodes, 'chordGiven', (i) => pal[i % pal.length], 0.88);
        }
      } else if (v.host.id === 'posFretboard') {
        if (st.picks.length >= 2) {
          drawChainConstellation(st.picks, 'posPick', (i) => pal[i % pal.length], 0.78);
        }
        const okNodes = st.marks.filter((m) => m && m.kind === 'answer');
        if (okNodes.length >= 2) {
          const emA = { r: 78, g: 245, b: 184 };
          const emB = { r: 255, g: 214, b: 118 };
          drawChainConstellation(okNodes, 'posOk', (i) => (i % 2 === 0 ? emA : emB), 0.84);
        }
      }
    }

    /* 清理失效的连线进度键 */
    Object.keys(st.beamProgs).forEach((k) => {
      if (!activeBeamKeys.has(k)) delete st.beamProgs[k];
    });

    /* 10) 按拨弦顺序逐颗点亮的「和弦星座」高能演出层（demo-25d 原汁原味核心！） */
    const strumCoveredCells = new Set();
    if (st.chordStars.length > 0) {
      let alive = false;
      const starDecay = Math.pow(0.9945, dtSec * 60);
      const csBurstDecay = Math.pow(0.91, dtSec * 60);
      for (const cs of st.chordStars) {
        if (cs.persist) {
          cs.alpha = Math.max(0.92, cs.alpha * Math.pow(0.996, dtSec * 60));
        } else {
          cs.alpha *= starDecay;
        }
        cs.burst *= csBurstDecay;
        if (cs.linkProg < 1) cs.linkProg = Math.min(1, cs.linkProg + 0.115 * (dtSec * 60));
        if (cs.alpha > 0.04) alive = true;
      }
      if (!alive) {
        st.chordStars = [];
      } else {
        keepAlive = true;
        /* 先逐段发射高能渐变星轨激光光束 + 流动光粒 */
        for (let i = 1; i < st.chordStars.length; i++) {
          const prev = st.chordStars[i - 1];
          const cur = st.chordStars[i];
          const colPrev = pal[prev.colorIdx % pal.length];
          const colCur = pal[cur.colorIdx % pal.length];
          drawConstellationBeam(
            ctx,
            pxX(prev.vx), pxY(prev.vy),
            pxX(cur.vx), pxY(cur.vy),
            colPrev, colCur,
            cur.alpha, cur.linkProg, now + i * 240
          );
        }
        /* 再点亮每一颗多色相电影级十字衍射星芒；全对时星星保持原色，各自外围散发绿色光晕 */
        const isChordFullCorrect = v.host.id === 'chordFretboard' && st.chordPhase === 'correct';
        st.chordStars.forEach((cs, i) => {
          const col = pal[cs.colorIdx % pal.length];
          const tw = 0.5 + 0.5 * Math.sin(now * 0.0065 + i * 1.3);
          const sxPos = pxX(cs.vx);
          const syPos = pxY(cs.vy);
          if (isChordFullCorrect) drawGreenHalo(ctx, sxPos, syPos, tw, cs.alpha);
          drawConstellationStar(ctx, sxPos, syPos, col, cs.alpha, tw, cs.burst, 0.94);
          strumCoveredCells.add(`${cs.s}-${cs.f}`);
        });
      }
    }

    /* 11) 用户已选锚星 (picks)：多颗时按弦序赋主题多彩色谱，与星轨浑然一体 */
    if (st.picks.length > 0) {
      keepAlive = true;
      const orderedPicks = st.picks.slice().sort((a, b) => b.s - a.s || a.f - b.f);
      const dense = orderedPicks.length >= 4;
      orderedPicks.forEach((pk, i) => {
        if (strumCoveredCells.has(`${pk.s}-${pk.f}`)) return;
        const p = boardSvg.cellCenter(pk.s, pk.f);
        const an = st.starAnims[`${pk.s}-${pk.f}-picked`] || { burst: 0 };
        const tw = 0.5 + 0.5 * Math.sin(now * 0.0058 + i * 1.15);
        const pickCol = orderedPicks.length >= 2
          ? pal[i % pal.length]
          : (dark ? { r: 252, g: 186, b: 82 } : { r: 245, g: 158, b: 48 });
        drawConstellationStar(ctx, pxX(p.x), pxY(p.y), pickCol, 0.96, tw, an.burst, dense ? 0.72 : 0.82, {
          hRatio: dense ? 0.72 : 0.84,
          vRatio: dense ? 0.76 : 0.86,
        });
      });
    }

    /* 12) 全部持久化状态星芒 (marks) */
    if (st.marks.length > 0) {
      keepAlive = true;
      const dense = st.marks.length >= 4;
      /* 预先为 given 排好 6→1 色序索引，保证静止态与扫弦星座色谱一致 */
      const givenOrder = new Map();
      st.marks
        .filter((m) => m && m.kind === 'given')
        .sort((a, b) => b.s - a.s || a.f - b.f)
        .forEach((m, idx) => givenOrder.set(`${m.s}-${m.f}`, idx));

      st.marks.forEach((m, i) => {
        if (!m) return;
        const cellKey = `${m.s}-${m.f}`;
        const kind = m.kind || 'answer';
        /* 和弦星座演出层正在高亮该格且无额外错/漏语义时，跳过重复叠绘避免过曝 */
        if (strumCoveredCells.has(cellKey) && (kind === 'given' || (v.host.id === 'chordFretboard' && kind === 'answer'))) {
          return;
        }
        const p = boardSvg.cellCenter(m.s, m.f);
        const mx = pxX(p.x);
        const my = pxY(p.y);
        const an = st.starAnims[`${m.s}-${m.f}-${kind}`] || { burst: 0, shake: 0 };
        const tw = 0.5 + 0.5 * Math.sin(now * 0.0058 + i * 1.35);

        if (kind === 'wrong' || kind === 'bad') {
          drawWrongShatteredStar(ctx, mx, my, an.burst, an.shake, now, dense ? 0.82 : 0.98);
          /* 音名模式与音程模式答错：明确标注「误选」，消除歧义 */
          if (v.host.id === 'fretboard') {
            drawStarLabel(ctx, mx, my, `误选 ${noteNameAt(m.s, m.f)}`, { r: 255, g: 132, b: 140 }, { s: m.s, f: m.f });
          } else if (v.host.id === 'intervalFretboard' && m.label) {
            drawStarLabel(ctx, mx, my, String(m.label), { r: 255, g: 132, b: 140 }, { s: m.s, f: m.f });
          }
        } else if (kind === 'missed') {
          drawMissedBeaconStar(ctx, mx, my, tw, an.burst, dense ? 0.80 : 0.92);
        } else if (kind === 'answer' || kind === 'good' || kind === 'correct') {
          if (v.host.id === 'chordFretboard' && st.chordPhase === 'correct') {
            /* 和弦全对兜底（单颗或未走 chordStars 时）：保留原星色 + 绿色光晕 */
            drawGreenHalo(ctx, mx, my, tw, 1.0);
            drawConstellationStar(ctx, mx, my, pal[i % pal.length], 1.0, tw, an.burst, dense ? 0.82 : 0.94);
          } else {
            const emCol = dark ? { r: 78, g: 245, b: 184 } : { r: 46, g: 204, b: 142 };
            const goldCol = { r: 255, g: 218, b: 118 };
            drawConstellationStar(ctx, mx, my, emCol, 1.0, tw, an.burst, dense ? 0.78 : 0.98, {
              secondaryCol: goldCol,
              diagMult: 1.45,
              hRatio: dense ? 0.74 : 1.02,
              vRatio: dense ? 0.78 : 1.02,
            });
          }
          /* 音名与音程模式答完：明确标注「正解」/「正确 ✓」 */
          if (v.host.id === 'fretboard') {
            const nm = noteNameAt(m.s, m.f);
            const tag = hasWrongMark ? `正解 ${nm}` : `${nm} ✓`;
            drawStarLabel(ctx, mx, my, tag, { r: 124, g: 255, b: 208 }, { s: m.s, f: m.f });
          } else if (v.host.id === 'intervalFretboard' && m.label) {
            drawStarLabel(ctx, mx, my, String(m.label), { r: 124, g: 255, b: 208 }, { s: m.s, f: m.f });
          }
        } else if (kind === 'given') {
          const gIdx = givenOrder.has(cellKey) ? givenOrder.get(cellKey) : i;
          drawConstellationStar(ctx, mx, my, pal[gIdx % pal.length], 0.96, tw, an.burst, 0.86);
        } else if (kind === 'pin') {
          const pCol = dark ? { r: 124, g: 186, b: 255 } : { r: 78, g: 162, b: 242 };
          drawConstellationStar(ctx, mx, my, pCol, 0.94, tw * 0.5, an.burst, 0.76, {
            diamondFrame: true,
            hRatio: 0.68,
            vRatio: 0.74,
          });
        } else if (kind === 'iroot') {
          drawConstellationStar(ctx, mx, my, colIvA, 0.98, tw, an.burst, 0.90, { hRatio: 0.90, vRatio: 0.94 });
          if (m.label) drawStarLabel(ctx, mx, my, String(m.label), { r: 255, g: 218, b: 132 }, { s: m.s, f: m.f });
        } else if (kind === 'itarget') {
          drawConstellationStar(ctx, mx, my, colIvB, 0.98, tw, an.burst, 0.90, { hRatio: 0.90, vRatio: 0.94 });
          if (m.label) drawStarLabel(ctx, mx, my, String(m.label), { r: 164, g: 228, b: 255 }, { s: m.s, f: m.f });
        } else if (kind === 'ifaint') {
          const fCol = { r: 154, g: 210, b: 238 };
          drawConstellationStar(ctx, mx, my, fCol, 0.56, tw, 0, 0.46, { hRatio: 0.52, vRatio: 0.58 });
          if (m.label) drawStarLabel(ctx, mx, my, String(m.label), { r: 164, g: 216, b: 244 }, { s: m.s, f: m.f });
        } else {
          drawConstellationStar(ctx, mx, my, pal[i % pal.length], 0.92, tw, an.burst, 0.84);
        }
      });
    }

    /* 13) 单音模式待答主星 */
    if (st.question) {
      keepAlive = true;
      const qp = boardSvg.cellCenter(st.question.s, st.question.f);
      const frac = tm.active ? tm.smoothFrac : 1.0;
      const collapseScale = 0.66 + 0.36 * frac;
      const beat = tm.danger
        ? (0.5 + 0.5 * Math.sin(now * 0.018))
        : (0.5 + 0.5 * Math.sin(now * 0.0055));
      let qCol;
      if (tm.danger) {
        qCol = { r: 255, g: 82, b: 68 };
      } else if (tm.warn) {
        qCol = { r: 255, g: 176, b: 78 };
      } else {
        qCol = dark ? { r: 220, g: 168, b: 255 } : { r: 252, g: 186, b: 68 };
      }
      drawConstellationStar(
        ctx,
        pxX(qp.x),
        pxY(qp.y),
        qCol,
        tm.danger ? (0.88 + beat * 0.12) : 1.0,
        beat,
        tm.danger ? beat * 0.24 : 0.12,
        collapseScale
      );
    }

    /* 14) 飞溅粒子：答错绯红碎裂残片 & 答对翡翠星金钻屑 */
    for (let i = st.shards.length - 1; i >= 0; i--) {
      const sh = st.shards[i];
      sh.ox += sh.dx * dtSec;
      sh.oy += sh.dy * dtSec;
      sh.dx *= Math.pow(0.92, dtSec * 60);
      sh.dy *= Math.pow(0.92, dtSec * 60);
      if (sh.kind === 'wrong') sh.dy += 80 * dtSec;
      sh.rot += sh.vrot * dtSec;
      sh.alpha *= Math.pow(0.935, dtSec * 60);
      if (sh.alpha < 0.03) { st.shards.splice(i, 1); continue; }
      keepAlive = true;

      const x = pxX(sh.vx) + sh.ox;
      const y = pxY(sh.vy) + sh.oy;
      const sz = sh.size * (0.45 + 0.55 * sh.alpha);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(x, y);
      ctx.rotate(sh.rot);
      ctx.fillStyle = `rgba(${sh.col.r}, ${sh.col.g}, ${sh.col.b}, ${sh.alpha.toFixed(3)})`;
      ctx.beginPath();
      if (sh.kind === 'wrong') {
        ctx.moveTo(0, -sz * 1.45);
        ctx.lineTo(sz * 0.85, sz * 0.9);
        ctx.lineTo(-sz * 0.95, sz * 0.5);
      } else {
        ctx.moveTo(0, -sz * 1.5);
        ctx.lineTo(sz * 0.65, 0);
        ctx.lineTo(0, sz * 1.5);
        ctx.lineTo(-sz * 0.65, 0);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    /* 15) 组合 A 核心：指板下包边「延音流光槽」 */
    drawSustainDecayRail(ctx, v, st, pxX, pxY, dtSec, now);

    /* 16) 超时止音瞬间：当前可视左缘 / 牛骨琴枕暗红脉冲 */
    if (st.timeoutFlash > 0.02) {
      const flashVx = Math.max(BOARD.fretX[0], vb.x + 16);
      const nx = pxX(flashVx);
      const nyTop = pxY(upperEdgeY(flashVx));
      const nyBot = pxY(lowerEdgeY(flashVx));
      ctx.save();
      ctx.strokeStyle = `rgba(255, 84, 68, ${(0.82 * st.timeoutFlash).toFixed(3)})`;
      ctx.lineWidth = 6 * st.timeoutFlash;
      ctx.beginPath();
      ctx.moveTo(nx, nyTop);
      ctx.lineTo(nx, nyBot);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
    return keepAlive || st.embers.length > 0 || st.shards.length > 0;
  }

  function isPaused() {
    return document.hidden
      || document.body.classList.contains('modal-open')
      || !!(window.homeIntro && window.homeIntro.running)
      || document.body.classList.contains('xray-active')
      || document.body.classList.contains('theme-transitioning');
  }

  function tick(now) {
    if (isPaused()) {
      rafId = 0;
      lastTs = 0;
      return;
    }
    const dtSec = lastTs ? Math.min(0.05, Math.max(0.004, (now - lastTs) / 1000)) : 0.016;
    lastTs = now;
    let anyActive = false;

    if (typeof boardSvg !== 'undefined' && boardSvg.views) {
      bindPointerForViews();
      Object.entries(boardSvg.views).forEach(([id, v]) => {
        if (!v || !v.fxCanvas || !v.host) return;
        if (v.host.offsetWidth < 20) return;
        const st = ensureState(id);
        if (renderView(v, st, dtSec, now)) anyActive = true;
      });
    }

    if (anyActive && !isPaused()) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = 0;
      lastTs = 0;
    }
  }

  function wake() {
    if (!rafId && !isPaused()) {
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) wake();
  });

  window.luthierFx = {
    pluck,
    strumChord,
    clearChordStars,
    stopVibration,
    shatterCells,
    syncPaint,
    triggerVictory,
    resizeAll,
    wake,
  };

  window.addEventListener('resize', () => {
    resizeAll();
    wake();
  });
})();
