/* ============================================================================
 *  Acoustic Fretboard Studio · Mobile Smart Panoramic Camera Engine (≤ 760px)
 *
 *  仅在手机竖屏（<= 760px 且非矮横屏）且处于「全琴」视角（camPreset === 'high'）时生效；
 *  桌面端（> 760px）与其它把位镜头下完全静默、零开销、零侵入。
 *
 *  核心能力：
 *    1) 1:1 无畸变全景画布（760px 宽 × ~198px 高，音孔正圆、21 品清晰可点）
 *    2) 题目自动追焦：
 *       - 音名模式：自动居中当前题目品位
 *       - 和弦模式：自动居中当前指法/虚线框把位区间
 *       - 音程玩法 A：跨度能同屏时居中展示 A & B；跨度过大时聚焦 A，并在屏幕边缘浮出
 *         「B · X品 → / ← A · Y品」一键瞬移药丸 + 标尺栏高亮「同屏看 A–B」（1:1 等比缩览，绝不压扁！）
 *       - 音程玩法 B：自动定位起点 A（按上/下行方向预留目标侧视野），随后自由拖动找目标
 *       - 找位置模式 / 不答题时 / 同题内：完全支持手指自由横滑指板或拖曳底部迷你标尺条
 *    3) 底部 26px 迷你把位标尺（0 / 5 / 12 / 17 / 21 真实比例刻度 + 题目光点 + 可拖动视口滑块）
 * ========================================================================== */
(function () {
  'use strict';

  const BOARD_IDS = ['fretboard', 'posFretboard', 'chordFretboard', 'intervalFretboard'];
  const TICKS = [0, 5, 12, 17, 21];

  function isPortraitMobile() {
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 800;
    if (w > 760) return false;
    if (h <= 500 && w > h) return false;
    return true;
  }

  function isXRayOn() {
    return !!(document.body && document.body.classList.contains('xray-active'));
  }

  /* 将品位 f (0..21) 转为当前 SVG viewBox 内的归一化横坐标比例 [0, 1] */
  function fretNormX(v, f) {
    if (!v || typeof boardSvg === 'undefined') return 0.5;
    const vb = v.targetVb || v.vb || { x: 950, w: 2660 };
    const cx = boardSvg.cellCenter(3, Math.max(0, Math.min(21, Number(f) || 0))).x;
    const ratio = (cx - vb.x) / (vb.w || 2660);
    return Math.max(0, Math.min(1, ratio));
  }

  /* 将品位 f 转为 host (.fretboard-svg) 内的像素横坐标（含左侧 gutter 偏移） */
  function fretScrollPx(v, f) {
    if (!v || !v.host) return 0;
    const sc = v.host.closest('.fretboard-scroll');
    const hostW = v.host.clientWidth || v.host.offsetWidth || 760;
    const gutter = sc ? sc.querySelector('.luthier-string-gutter') : null;
    const gutterW = (gutter && getComputedStyle(gutter).display !== 'none') ? (gutter.offsetWidth || 0) : 0;
    return gutterW + fretNormX(v, f) * hostW;
  }

  /* 从 boardSvg.paint(o, id) 的绘制数据里提取当前题目的焦点点位与签名 */
  function extractFocus(id, o) {
    if (!o || typeof o !== 'object') return { sig: '', points: [], mode: id };
    const points = [];

    if (id === 'fretboard') {
      if (o.question && typeof o.question.f === 'number') {
        points.push({ f: o.question.f, s: o.question.s, role: 'q', label: `${o.question.f}品` });
        return { sig: `note:${o.question.s}-${o.question.f}`, points, mode: 'note' };
      }
      return { sig: '', points: [], mode: 'note' };
    }

    if (id === 'chordFretboard') {
      if (o.band && typeof o.band.minFret === 'number') {
        const f1 = o.band.minFret;
        const f2 = typeof o.band.maxFret === 'number' ? o.band.maxFret : Math.min(21, f1 + 4);
        points.push({ f: f1, role: 'band-start', label: `${f1}品` });
        if (f2 !== f1) points.push({ f: f2, role: 'band-end', label: `${f2}品` });
        return { sig: `chord-band:${f1}-${f2}`, points, mode: 'chord' };
      }
      const frets = [];
      (o.marks || []).forEach((m) => { if (typeof m.f === 'number') frets.push(m.f); });
      (o.barres || []).forEach((b) => { if (typeof b.f === 'number') frets.push(b.f); });
      if (frets.length) {
        const f1 = Math.min(...frets);
        const f2 = Math.max(...frets);
        points.push({ f: f1, role: 'chord-a', label: `${f1}品` });
        if (f2 !== f1) points.push({ f: f2, role: 'chord-b', label: `${f2}品` });
        return { sig: `chord-m:${f1}-${f2}`, points, mode: 'chord' };
      }
      return { sig: '', points: [], mode: 'chord' };
    }

    if (id === 'intervalFretboard') {
      const marks = o.marks || [];
      const ptA = marks.find((m) => m.kind === 'iroot' || m.label === 'A');
      const ptB = marks.find((m) => m.kind === 'itarget' || m.label === 'B');
      if (ptA && ptB) {
        points.push({ f: ptA.f, s: ptA.s, role: 'A', label: `A · ${ptA.f}品` });
        points.push({ f: ptB.f, s: ptB.s, role: 'B', label: `B · ${ptB.f}品` });
        return { sig: `intA:${ptA.s}-${ptA.f}:${ptB.s}-${ptB.f}`, points, mode: 'intervalA' };
      }
      if (ptA) {
        const titleTxt = (document.getElementById('intervalTitle')?.textContent || '');
        const dir = /向下/.test(titleTxt) ? 'down' : (/向上/.test(titleTxt) ? 'up' : 'mid');
        points.push({ f: ptA.f, s: ptA.s, role: 'A', label: `A · ${ptA.f}品` });
        return { sig: `intB:${ptA.s}-${ptA.f}:${dir}`, points, mode: 'intervalB', dir };
      }
      return { sig: '', points: [], mode: 'interval' };
    }

    if (id === 'posFretboard') {
      /* 找位置模式：答题期允许用户自由浏览 0–21 全板，揭晓后在标尺上高亮所有结果点 */
      const marks = o.marks || [];
      marks.forEach((m) => {
        if (typeof m.f === 'number') points.push({ f: m.f, s: m.s, role: m.kind || 'answer', label: `${m.f}品` });
      });
      return { sig: '', points, mode: 'pos' };
    }

    return { sig: '', points: [], mode: id };
  }

  const stateByBoard = {};

  function getState(id) {
    if (!stateByBoard[id]) {
      stateByBoard[id] = {
        lastSig: '',
        points: [],
        wideSpan: false,
        focusMode: '',
        barEl: null,
        trackEl: null,
        vpEl: null,
        dotsEl: null,
        fitBtn: null,
        jumpL: null,
        jumpR: null,
        scrubbing: false,
      };
    }
    return stateByBoard[id];
  }

  function scrollToPx(sc, targetLeft, smooth = true) {
    if (!sc) return;
    const maxL = Math.max(0, sc.scrollWidth - sc.clientWidth);
    const clamped = Math.max(0, Math.min(maxL, targetLeft));
    if (smooth && typeof sc.scrollTo === 'function') {
      sc.scrollTo({ left: clamped, behavior: 'smooth' });
    } else {
      sc.scrollLeft = clamped;
    }
  }

  function ensureUI(id) {
    const v = typeof boardSvg !== 'undefined' ? boardSvg.view(id) : null;
    if (!v || !v.host) return null;
    const wrap = v.host.closest('.fretboard-wrap');
    const sc = v.host.closest('.fretboard-scroll');
    if (!wrap || !sc) return null;
    const st = getState(id);

    if (!st.jumpL) {
      const mkJump = (side) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `mob-jump-pill ${side}`;
        b.hidden = true;
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const fret = Number(b.dataset.fret);
          if (!Number.isFinite(fret)) return;
          const vNow = boardSvg.view(id);
          const px = fretScrollPx(vNow, fret);
          scrollToPx(sc, px - sc.clientWidth / 2, true);
        });
        wrap.appendChild(b);
        return b;
      };
      st.jumpL = mkJump('left');
      st.jumpR = mkJump('right');
    }

    if (!st.barEl) {
      const bar = document.createElement('div');
      bar.className = 'mob-neck-bar';
      bar.innerHTML =
        '<div class="mnb-track" role="slider" aria-label="全琴把位滚动标尺">' +
          '<div class="mnb-ticks"></div>' +
          '<div class="mnb-dots"></div>' +
          '<div class="mnb-viewport"></div>' +
        '</div>' +
        '<button type="button" class="mnb-fit-btn" title="切换 1:1 全景缩览 / 大图细节">全景</button>';

      const track = bar.querySelector('.mnb-track');
      const ticksEl = bar.querySelector('.mnb-ticks');
      const dotsEl = bar.querySelector('.mnb-dots');
      const vpEl = bar.querySelector('.mnb-viewport');
      const fitBtn = bar.querySelector('.mnb-fit-btn');

      /* 按真实品丝位置放 0 / 5 / 12 / 17 / 21 刻度 */
      TICKS.forEach((fn) => {
        const t = document.createElement('span');
        t.className = 'mnb-tick';
        t.dataset.fret = String(fn);
        t.textContent = String(fn);
        ticksEl.appendChild(t);
      });

      /* 标尺点击 + 拖拽直接平滑控制指板滚动（不干扰指板点选/和弦拖拽） */
      const scrubToClientX = (clientX, smooth) => {
        if (wrap.classList.contains('mob-fit-overview')) return;
        const r = track.getBoundingClientRect();
        if (r.width < 10) return;
        const maxL = Math.max(0, sc.scrollWidth - sc.clientWidth);
        if (maxL <= 0) return;
        const vpFrac = Math.min(1, sc.clientWidth / Math.max(1, sc.scrollWidth));
        const usable = Math.max(1, r.width * (1 - vpFrac));
        const halfVp = (r.width * vpFrac) / 2;
        const norm = Math.max(0, Math.min(1, (clientX - r.left - halfVp) / usable));
        scrollToPx(sc, norm * maxL, smooth);
      };

      track.addEventListener('pointerdown', (e) => {
        if (wrap.classList.contains('mob-fit-overview')) {
          toggleFitOverview(id, false);
        }
        st.scrubbing = true;
        try { track.setPointerCapture(e.pointerId); } catch (_) {}
        scrubToClientX(e.clientX, false);
        e.preventDefault();
      });
      track.addEventListener('pointermove', (e) => {
        if (!st.scrubbing) return;
        scrubToClientX(e.clientX, false);
      });
      const endScrub = (e) => {
        if (!st.scrubbing) return;
        st.scrubbing = false;
        try { track.releasePointerCapture(e.pointerId); } catch (_) {}
      };
      track.addEventListener('pointerup', endScrub);
      track.addEventListener('pointercancel', endScrub);

      fitBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFitOverview(id);
      });

      /* 插在 .fretboard-scroll 紧下方 */
      sc.insertAdjacentElement('afterend', bar);

      sc.addEventListener('scroll', () => {
        syncBarVisuals(id);
      }, { passive: true });

      st.barEl = bar;
      st.trackEl = track;
      st.dotsEl = dotsEl;
      st.vpEl = vpEl;
      st.fitBtn = fitBtn;
    }

    return { v, wrap, sc, st };
  }

  function toggleFitOverview(id, force) {
    const ctx = ensureUI(id);
    if (!ctx) return;
    const { wrap, st } = ctx;
    const next = typeof force === 'boolean' ? force : !wrap.classList.contains('mob-fit-overview');
    wrap.classList.toggle('mob-fit-overview', next);
    if (st.fitBtn) {
      st.fitBtn.classList.toggle('active', next);
    }
    if (typeof boardSvg !== 'undefined' && typeof boardSvg.resize === 'function') {
      boardSvg.resize();
    }
    requestAnimationFrame(() => syncBarVisuals(id));
  }

  function syncTicksPosition(v, bar) {
    if (!v || !bar) return;
    bar.querySelectorAll('.mnb-tick').forEach((el) => {
      const fn = Number(el.dataset.fret);
      const pct = fretNormX(v, fn) * 100;
      el.style.left = pct.toFixed(1) + '%';
    });
  }

  function syncBarVisuals(id) {
    const ctx = ensureUI(id);
    if (!ctx) return;
    const { v, wrap, sc, st } = ctx;
    const active = isPortraitMobile() && v.camPreset === 'high';

    if (!active) {
      if (wrap.classList.contains('mob-fit-overview')) {
        wrap.classList.remove('mob-fit-overview');
      }
      if (st.jumpL) st.jumpL.hidden = true;
      if (st.jumpR) st.jumpR.hidden = true;
      return;
    }

    syncTicksPosition(v, st.barEl);

    const fitOn = wrap.classList.contains('mob-fit-overview');
    const sw = Math.max(1, sc.scrollWidth);
    const cw = Math.max(1, sc.clientWidth);
    const sl = sc.scrollLeft;

    /* 更新视口指示框 */
    if (st.vpEl) {
      if (fitOn || sw <= cw + 2) {
        st.vpEl.style.left = '0%';
        st.vpEl.style.width = '100%';
      } else {
        const wPct = Math.max(14, (cw / sw) * 100);
        const lPct = (sl / Math.max(1, sw - cw)) * (100 - wPct);
        st.vpEl.style.left = lPct.toFixed(2) + '%';
        st.vpEl.style.width = wPct.toFixed(2) + '%';
      }
    }

    /* 更新题目微光点 */
    if (st.dotsEl) {
      st.dotsEl.innerHTML = st.points.map((pt) => {
        const pct = (fretNormX(v, pt.f) * 100).toFixed(1);
        const cls = pt.role === 'B' ? 'mnb-dot is-b' : (pt.role === 'A' ? 'mnb-dot is-a' : 'mnb-dot');
        return `<i class="${cls}" style="left:${pct}%"></i>`;
      }).join('');
    }

    /* 更新全景/同屏按钮文案 */
    if (st.fitBtn) {
      st.fitBtn.classList.toggle('active', fitOn);
      st.fitBtn.classList.toggle('suggest', !fitOn && st.wideSpan);
      if (fitOn) {
        st.fitBtn.textContent = '放大细节';
      } else if (st.wideSpan && st.focusMode === 'intervalA') {
        st.fitBtn.textContent = '同屏看A–B';
      } else {
        st.fitBtn.textContent = '1:1全景';
      }
    }

    /* 更新左右边缘一键瞬移药丸（仅在大图可横滑且非 X-Ray 且存在出屏题点时显示） */
    if (!st.jumpL || !st.jumpR) return;
    if (fitOn || isXRayOn() || sw <= cw + 6 || !st.points.length) {
      st.jumpL.hidden = true;
      st.jumpR.hidden = true;
      return;
    }

    /* 找最靠近左侧出屏的题点 & 最靠近右侧出屏的题点 */
    let offL = null;
    let offR = null;
    const pad = 20;
    st.points.forEach((pt) => {
      if (pt.role === 'band-start' || pt.role === 'band-end') return;
      const px = fretScrollPx(v, pt.f);
      if (px < sl + pad) {
        if (!offL || px > offL.px) offL = { pt, px };
      } else if (px > sl + cw - pad) {
        if (!offR || px < offR.px) offR = { pt, px };
      }
    });

    if (offL) {
      st.jumpL.hidden = false;
      st.jumpL.dataset.fret = String(offL.pt.f);
      st.jumpL.textContent = `← ${offL.pt.label}`;
    } else {
      st.jumpL.hidden = true;
    }

    if (offR) {
      st.jumpR.hidden = false;
      st.jumpR.dataset.fret = String(offR.pt.f);
      st.jumpR.textContent = `${offR.pt.label} →`;
    } else {
      st.jumpR.hidden = true;
    }
  }

  /* 根据当前题目执行一次丝滑自动追焦（同一题不重复抢用户滚动！） */
  function autoPanForFocus(id, focus, force = false) {
    const ctx = ensureUI(id);
    if (!ctx) return;
    const { v, wrap, sc, st } = ctx;

    st.points = focus.points || [];
    st.focusMode = focus.mode || '';
    st.wideSpan = false;

    if (!isPortraitMobile() || v.camPreset !== 'high' || isXRayOn()) {
      syncBarVisuals(id);
      return;
    }

    /* 切回新题时若之前开着“同屏看 A–B”，且新题本身不大跨度，可平滑回到清晰大图 */
    const isNewTarget = !!focus.sig && (focus.sig !== st.lastSig || force);
    if (!focus.sig) {
      st.lastSig = '';
      syncBarVisuals(id);
      return;
    }

    const cw = sc.clientWidth || window.innerWidth || 390;

    /* 评估音程 A 两点跨度是否超过可视屏宽 */
    if (focus.mode === 'intervalA' && focus.points.length >= 2) {
      const pA = fretScrollPx(v, focus.points[0].f);
      const pB = fretScrollPx(v, focus.points[1].f);
      const spanPx = Math.abs(pB - pA);
      st.wideSpan = spanPx > cw * 0.78;
    }

    if (!isNewTarget) {
      syncBarVisuals(id);
      return;
    }
    st.lastSig = focus.sig;

    /* 若用户当前正处于 1:1 全景缩览态，不需要滚动 */
    if (wrap.classList.contains('mob-fit-overview')) {
      syncBarVisuals(id);
      return;
    }

    /* 延迟一帧等 DOM 与 host 宽度稳定后再平滑追焦 */
    requestAnimationFrame(() => {
      const vNow = boardSvg.view(id);
      if (!vNow || vNow.camPreset !== 'high' || !isPortraitMobile()) return;
      const viewW = sc.clientWidth || 390;

      if (focus.mode === 'note' && focus.points.length) {
        const px = fretScrollPx(vNow, focus.points[0].f);
        scrollToPx(sc, px - viewW * 0.5, true);
      } else if (focus.mode === 'chord' && focus.points.length) {
        const xs = focus.points.map((p) => fretScrollPx(vNow, p.f));
        const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
        scrollToPx(sc, mid - viewW * 0.5, true);
      } else if (focus.mode === 'intervalA' && focus.points.length >= 2) {
        const pA = fretScrollPx(vNow, focus.points[0].f);
        const pB = fretScrollPx(vNow, focus.points[1].f);
        const span = Math.abs(pB - pA);
        if (span <= viewW * 0.78) {
          /* 中小跨度：A 与 B 完美居中同屏呈现！ */
          st.wideSpan = false;
          scrollToPx(sc, (pA + pB) / 2 - viewW * 0.5, true);
        } else {
          /* 超大跨度：让起点 A 靠向远离 B 的一侧（约 26% 处），把最大视野朝 B 方向展开，
             同时边缘立刻弹出「B · X品 →」瞬移徽章与「同屏看A–B」按钮 */
          st.wideSpan = true;
          const anchor = pB > pA ? viewW * 0.26 : viewW * 0.74;
          scrollToPx(sc, pA - anchor, true);
        }
      } else if (focus.mode === 'intervalB' && focus.points.length) {
        const pA = fretScrollPx(vNow, focus.points[0].f);
        const anchor = focus.dir === 'up' ? viewW * 0.30 : (focus.dir === 'down' ? viewW * 0.70 : viewW * 0.50);
        scrollToPx(sc, pA - anchor, true);
      }

      setTimeout(() => syncBarVisuals(id), 80);
      setTimeout(() => syncBarVisuals(id), 380);
    });
  }

  function installHooks() {
    if (typeof boardSvg === 'undefined' || boardSvg.__mobCamHooked) return;
    boardSvg.__mobCamHooked = true;

    const origPaint = boardSvg.paint.bind(boardSvg);
    boardSvg.paint = function (o = {}, id = 'fretboard') {
      const res = origPaint(o, id);
      try {
        const focus = extractFocus(id, o);
        autoPanForFocus(id, focus, false);
      } catch (_) {}
      return res;
    };

    const origResize = boardSvg.resize.bind(boardSvg);
    boardSvg.resize = function () {
      const res = origResize();
      try {
        BOARD_IDS.forEach((id) => syncBarVisuals(id));
      } catch (_) {}
      return res;
    };

    window.addEventListener('luthier:camera-change', (ev) => {
      const { id, preset } = (ev && ev.detail) || {};
      if (!id) return;
      const v = boardSvg.view(id);
      if (preset !== 'high') {
        const st = getState(id);
        st.lastSig = '';
        if (v && v.host) {
          const wrap = v.host.closest('.fretboard-wrap');
          if (wrap) wrap.classList.remove('mob-fit-overview');
        }
        syncBarVisuals(id);
        return;
      }
      /* 刚切换到全琴视角：对当前已在场上的题目立即自动追焦一次 */
      setTimeout(() => {
        if (!v) return;
        const focus = extractFocus(id, v.lastPaint);
        autoPanForFocus(id, focus, true);
      }, 120);
    });

    window.addEventListener('resize', () => {
      BOARD_IDS.forEach((id) => syncBarVisuals(id));
    }, { passive: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(installHooks, 60));
  } else {
    setTimeout(installHooks, 60);
  }
})();
