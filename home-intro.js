/* ============================================================================
 *  Luthier 2.5D 连续镜头编排 —— 60fps 零阻塞预热 + 零双影交接 + 零闪屏收镜
 *
 *  入场（play）：
 *    Pre-Frame : 手动开始模式下直接在首帧前挂载目标视图（opacity: 0 藏于整琴下方），
 *                让 DOM 构建 / 选项装饰 / board.svg GPU 纹理上传全部在静止帧完成，
 *                动画过程中零同步重排、零主线程卡顿
 *    0..150ms  : 轻柔蓄力微沉 + 首页 3D 鼠标倾转平滑归零 + 主页 UI 淡出
 *    90..920ms : 单层 GPU 合成整琴 -90° 逆时针旋转 + 对数平滑推镜对齐实琴 0° 坐标
 *    740..1080ms : 星芒光扫沿琴颈掠向音孔
 *    860..1060ms : 0° 平面纯 GPU opacity 无感交接（实琴此刻保持 0°，零双影分离）
 *    1050..1360ms: 交接完成后再由纯 CSS GPU 过渡将实琴从 0° 立起至 6.2°（与常态完全一致），
 *                  同时答题 UI 面板柔和浮现，零回弹跳变
 *
 *  倒放收镜（playReverse）：
 *    0..170ms  : 答题 UI 淡出 + 2.5D 舞台平滑放平至 0°
 *    Handoff   : 先让 #homeGuitar 在原位绘制 1 帧再隐藏 .layout，彻底消除交接闪黑
 *    170..860ms: 单层 GPU 顺时针 +90° 缩回主页中央
 *    Landing   : 先加 home-returned 并触发 showHome()（保持 intro-running 兜底显示），
 *                屏蔽 guitarFadeIn 的 opacity: 0 重播，下一帧再平滑浮现主页按钮，零闪烁
 * ========================================================================== */

const INTRO = {
  boxScale: 4,
  imgW: 750,
  imgH: 1500,
  shVert: { x: 1505.39 / 4, y: 3918.86 / 4 },
  shHoriz: { x: 3799.12, y: 1610.95 },

  HOME_SCALE: 0.80,
  HOME_CY: 0.50,
  DIP: 0.024,

  DIP_END: 160,
  ROT_START: 90,
  ROT_END: 600,
  ZOOM_START: 420,
  ZOOM_END: 920,
  SWEEP_START: 700,
  SWEEP_END: 1020,
  REVEAL_AT: 840,
  XFADE_END: 1020,
  TILT_AT: 1035,
  BLOCKS_AT: 1095,
  END: 1410,
};

const homeIntro = {
  running: false,
  box: null,
  svg: null,
  bmp: null,
  _bmps: { dark: null, warm: null },
  _bmpReady: { dark: false, warm: false },
  _bmpBaking: { dark: false, warm: false },
  _svgTheme: null,
  idleTiltX: 0,
  idleTiltY: 0,
  _mountedTheme: null,

  init() {
    this.box = document.getElementById('homeGuitar');
    this.svg = document.getElementById('guitarSvg');
    this.syncTheme(true);
    this.layout();
  },

  _getSvgSource(theme) {
    if (theme === 'warm' && typeof GUITAR_SVG_WARM === 'string' && GUITAR_SVG_WARM) {
      return GUITAR_SVG_WARM;
    }
    return (typeof GUITAR_SVG === 'string' && GUITAR_SVG) ? GUITAR_SVG : '';
  },

  _mountInlineSvg(theme) {
    if (!this.svg || this._svgTheme === theme) return;
    const src = this._getSvgSource(theme);
    if (!src) return;
    let inner = src.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
    const defIds = [
      'bodyWood', 'spruceGrain', 'bodySheen', 'rosewoodBoard', 'rosewoodGrain',
      'metalFret', 'boneNut', 'pearlInlay', 'soundholeDeep', 'tortoiseGuard',
      'ebonyBridge', 'chromeTuner', 'tunerStem', 'tunerPost', 'strapChrome', 'strapStem', 'strapFelt', 'strapShadow',
    ];
    defIds.forEach((did) => {
      inner = inner
        .replace(new RegExp(`id="${did}"`, 'g'), `id="${did}_home"`)
        .replace(new RegExp(`url\\(#${did}\\)`, 'g'), `url(#${did}_home)`);
    });
    this.svg.innerHTML = inner;
    this._svgTheme = theme;
  },

  _activateBitmap(theme) {
    const other = theme === 'warm' ? 'dark' : 'warm';
    const cur = this._bmps[theme];
    const oth = this._bmps[other];
    if (oth) oth.style.display = 'none';
    if (cur && this._bmpReady[theme]) {
      cur.style.display = 'block';
      this.bmp = cur;
      if (this.svg) this.svg.style.display = 'none';
      return true;
    }
    if (cur) cur.style.display = 'none';
    return false;
  },

  _scheduleOtherBake(currentTheme) {
    const other = currentTheme === 'warm' ? 'dark' : 'warm';
    if (this._bmpReady[other] || this._bmpBaking[other]) return;
    const run = () => {
      if (this.running || document.body.classList.contains('theme-transitioning')) {
        setTimeout(run, 320);
        return;
      }
      this._ensureBitmap(other, false);
    };
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(run, { timeout: 1600 });
    } else {
      setTimeout(run, 360);
    }
  },

  /* 双主题整琴 GPU 位图纹理预烘焙 (<canvas 1200×2400> × { dark, warm })：
     首次加载异步烘焙当前主题后，空闲时顺带预烘焙另一主题；
     切换主题时 0.05ms 直接切换已就绪的 GPU 位图，零 SVG DOM 重写、零卡顿 */
  _ensureBitmap(theme, scheduleOther = true) {
    if (!this.box || this._bmpReady[theme] || this._bmpBaking[theme]) {
      if (scheduleOther && this._bmpReady[theme]) this._scheduleOtherBake(theme);
      return;
    }
    const src = this._getSvgSource(theme);
    if (!src || typeof Blob === 'undefined' || typeof URL === 'undefined') return;
    this._bmpBaking[theme] = true;
    let cvs = this._bmps[theme];
    if (!cvs) {
      cvs = document.createElement('canvas');
      cvs.className = 'home-guitar-bmp';
      cvs.dataset.theme = theme;
      cvs.width = 1200;
      cvs.height = 2400;
      cvs.setAttribute('aria-hidden', 'true');
      cvs.style.display = 'none';
      this.box.appendChild(cvs);
      this._bmps[theme] = cvs;
    }
    const blob = new Blob([src], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      URL.revokeObjectURL(url);
      this._bmpBaking[theme] = false;
      try {
        const ctx = cvs.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, cvs.width, cvs.height);
        ctx.drawImage(img, 0, 0, cvs.width, cvs.height);
        this._bmpReady[theme] = true;
        if (this._mountedTheme === theme) {
          this._activateBitmap(theme);
        }
        if (scheduleOther) this._scheduleOtherBake(theme);
      } catch (e) {
        if (this._mountedTheme === theme && this.svg) {
          this._mountInlineSvg(theme);
          this.svg.style.display = '';
        }
        cvs.style.display = 'none';
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      this._bmpBaking[theme] = false;
      if (this._mountedTheme === theme && this.svg) {
        this._mountInlineSvg(theme);
        this.svg.style.display = '';
      }
      cvs.style.display = 'none';
    };
    img.src = url;
  },

  /* 按当前暗夜/暖木主题切换主页精修木纹整琴（优先 0.05ms 切换双位图缓存） */
  syncTheme(force = false, opts = {}) {
    if (!this.svg) return;
    const isWarm = !document.body.classList.contains('theme-night');
    const targetTheme = isWarm ? 'warm' : 'dark';
    if (!force && this._mountedTheme === targetTheme && (this._bmpReady[targetTheme] || this._svgTheme === targetTheme)) {
      if (this._bmpReady[targetTheme]) this._activateBitmap(targetTheme);
      return;
    }
    this._mountedTheme = targetTheme;

    /* 极速通道：目标主题 1200×2400 GPU 位图已就绪，零 DOM/SVG 重建 */
    if (this._bmpReady[targetTheme]) {
      this._activateBitmap(targetTheme);
      this._scheduleOtherBake(targetTheme);
      return;
    }

    /* 若当前不在主页且允许懒同步，只静默触发位图烘焙，绝不阻塞主题切帧 */
    if (opts && opts.lazy && !document.body.classList.contains('on-home')) {
      this._ensureBitmap(targetTheme, false);
      return;
    }

    /* 首屏兜底：位图尚未解码完时暂以内联 SVG 显示，解码完成自动无缝接管 */
    const other = targetTheme === 'warm' ? 'dark' : 'warm';
    if (this._bmps[other]) this._bmps[other].style.display = 'none';
    if (this._bmps[targetTheme]) this._bmps[targetTheme].style.display = 'none';
    this._mountInlineSvg(targetTheme);
    this.svg.style.display = '';
    this._ensureBitmap(targetTheme, true);
  },

  _homePose() {
    const mobile = window.innerWidth <= 720;
    return {
      scale: mobile ? 0.64 : INTRO.HOME_SCALE,
      cy: mobile ? 0.46 : INTRO.HOME_CY,
    };
  },

  setIdleTilt(rx, ry) {
    this.idleTiltX = rx || 0;
    this.idleTiltY = ry || 0;
    if (!this.running && document.body.classList.contains('on-home')) {
      this.layout();
    }
  },

  layout() {
    const box = this.box;
    if (!box) return;
    const pose = this._homePose();
    const s0 = (window.innerHeight * pose.scale) / INTRO.imgH;
    box.style.width = INTRO.imgW + 'px';
    box.style.height = INTRO.imgH + 'px';
    box.style.transformOrigin = '0 0';
    box.style.clipPath = 'none';
    box.style.opacity = '';
    const useTilt = !this.running;
    box.style.transform = this._tf(
      s0, 0, window.innerWidth / 2, window.innerHeight * pose.cy,
      useTilt ? this.idleTiltX : 0,
      useTilt ? this.idleTiltY : 0
    );
  },

  _tf(s, rot, cx, cy, tiltX = 0, tiltY = 0) {
    const tiltPart = (tiltX !== 0 || tiltY !== 0)
      ? `perspective(1400px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) `
      : '';
    return `translate3d(${cx.toFixed(2)}px, ${cy.toFixed(2)}px, 0) ` +
      tiltPart +
      `rotate(${rot.toFixed(3)}deg) ` +
      `scale(${s.toFixed(5)}) ` +
      `translate3d(${(-INTRO.imgW / 2).toFixed(2)}px, ${(-INTRO.imgH / 2).toFixed(2)}px, 0)`;
  },

  _poseForBoardRect(info) {
    if (!info || !info.rect || info.rect.w < 40) return null;
    const { rect, vb } = info;
    const pxPerVb = rect.w / vb.w;
    const sEnd = pxPerVb * INTRO.boxScale;
    const sy = rect.h / vb.h;
    const shScreenX = rect.x + (INTRO.shHoriz.x - vb.x) * pxPerVb;
    const shScreenY = rect.y + (INTRO.shHoriz.y - vb.y) * sy;
    const cxEnd = shScreenX - (INTRO.shVert.y - INTRO.imgH / 2) * sEnd;
    const cyEnd = shScreenY + (INTRO.shVert.x - INTRO.imgW / 2) * sEnd;
    return { sEnd, cxEnd, cyEnd, stageRect: info.stageRect || rect, boardRect: rect };
  },

  _canPremount(mode) {
    const g = window.__gft;
    const s = g && g.store && g.store.settings;
    if (!s) return false;
    if (mode === 'pos') return (s.posPlay === 'b') || ((s.posStartMode || 'manual') === 'manual');
    if (mode === 'chord') return (s.chordStartMode || 'manual') === 'manual';
    if (mode === 'interval') return (s.intervalStartMode || 'manual') === 'manual';
    return (s.startMode || 'manual') === 'manual';
  },

  _nextFrame() {
    return new Promise((resolve) => requestAnimationFrame(resolve));
  },

  async play(onReveal, mode) {
    if (!this.box || this.running) { if (onReveal) onReveal(); return; }
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (onReveal) onReveal();
      return;
    }
    this.running = true;

    window.dispatchEvent(new CustomEvent('luthier:intro-strum', { detail: { mode, direction: 'in' } }));

    const prevBlocks = document.querySelectorAll(
      '.layout > .board-panel > *:not(.fretboard-wrap), .layout .fretboard-wrap > .fb-bar'
    );
    for (const el of prevBlocks) {
      if (typeof el.getAnimations === 'function') {
        for (const a of el.getAnimations()) { try { a.cancel(); } catch (e) {} }
      }
      el.style.opacity = '';
      el.style.transform = '';
    }

    document.body.classList.remove('intro-blocks', 'intro-reversing');
    document.body.classList.add('intro-running', 'intro-premount', 'home-returned');

    const box = this.box;
    const sweepEl = document.getElementById('neckSweep');
    const boardId = mode === 'chord' ? 'chordFretboard'
      : (mode === 'pos' ? 'posFretboard'
        : (mode === 'interval' ? 'intervalFretboard' : 'fretboard'));
    this.syncTheme();
    if (typeof boardSvg !== 'undefined' && boardSvg.syncThemeFilter) {
      boardSvg.syncThemeFilter([boardId]);
    }
    const boardSlot = document.getElementById(boardId);
    const boardScroll = boardSlot ? boardSlot.closest('.fretboard-scroll') : null;

    /* 关键性能策略：
       · 手动开始模式（默认）下，在首帧运动之前就同步完成 enterMode() 挂载，
         并保持 .layout / #boardSlot 透明藏在整琴下方预光栅化 2 帧；
         这样整个旋转 + 交接期间 0 次同步重排、0 次 DOM 爆发、0 次 SVG 冷光栅化！
       · 自动开始模式下，仍先用 _measureTarget() 测得精准目标矩形并在动画期间保留
         #boardSlot 的 GPU 图层预热，只在交接点触发一次轻量状态启动。 */
    let revealed = false;
    let info = null;
    if (this._canPremount(mode) && onReveal) {
      if (boardScroll) {
        boardScroll.style.transition = 'none';
        boardScroll.style.transform = 'rotateX(0deg) rotateY(0deg)';
      }
      if (boardSlot) boardSlot.style.opacity = '0.001';
      onReveal();
      revealed = true;
      if (typeof boardSvg !== 'undefined' && boardSvg.resize) boardSvg.resize();
      /* 让浏览器在动画起跑前完成一次干净的布局与 board.svg 纹理上传 */
      await this._nextFrame();
      info = this._readBoardRect(boardId);
      await this._nextFrame();
    } else {
      info = this._measureTarget(mode);
      if (boardScroll) {
        boardScroll.style.transition = 'none';
        boardScroll.style.transform = 'rotateX(0deg) rotateY(0deg)';
      }
      if (boardSlot) boardSlot.style.opacity = '0';
      await this._nextFrame();
    }

    const endPose = this._poseForBoardRect(info);
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const pose = this._homePose();
    const s0 = (vh * pose.scale) / INTRO.imgH;
    const cx0 = vw / 2;
    const cy0 = vh * pose.cy;
    const cyDipEnd = cy0 + vh * INTRO.DIP;
    const startTiltX = this.idleTiltX;
    const startTiltY = this.idleTiltY;

    const sEnd = endPose ? endPose.sEnd : s0 * 1.45;
    const cxEnd = endPose ? endPose.cxEnd : cx0;
    const cyEnd = endPose ? endPose.cyEnd : cyDipEnd;
    const br = endPose ? endPose.boardRect : { x: vw * 0.08, y: vh * 0.35, w: vw * 0.84, h: vh * 0.3 };

    const t0 = performance.now();
    const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
    const seg = (t, a, b) => clamp01((t - a) / (b - a));
    const lerp = (a, b, p) => a + (b - a) * p;
    const easeIO = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    const easeOut = (x) => 1 - Math.pow(1 - x, 3);

    let blocksQueued = false;
    let tiltStarted = false;

    await new Promise((resolve) => {
      const step = () => {
        const t = performance.now() - t0;
        const pDip = easeOut(seg(t, 0, INTRO.DIP_END));
        const pRot = easeIO(seg(t, INTRO.ROT_START, INTRO.ROT_END));
        const pZoom = easeIO(seg(t, INTRO.ZOOM_START, INTRO.ZOOM_END));
        const pHand = easeIO(seg(t, INTRO.REVEAL_AT, INTRO.XFADE_END));
        const pTiltReset = 1 - easeOut(seg(t, 0, 200));

        /* 交接前专注驱动整琴单一 GPU 合成层，交接完不再重复写 transform */
        if (pHand < 1) {
          const rot = -90 * pRot;
          const s = Math.exp(lerp(Math.log(s0), Math.log(Math.max(sEnd, 0.05)), pZoom));
          const cyBase = lerp(cy0, cyDipEnd, pDip);
          const cx = lerp(cx0, cxEnd, pZoom);
          const cy = lerp(cyBase, cyEnd, pZoom);
          box.style.transform = this._tf(s, rot, cx, cy, startTiltX * pTiltReset, startTiltY * pTiltReset);
        }

        /* 琴颈星芒光扫 */
        if (sweepEl) {
          const pSw = seg(t, INTRO.SWEEP_START, INTRO.SWEEP_END);
          if (pSw > 0 && pSw < 1) {
            const sx = br.x - 120 + (br.w + 220) * easeIO(pSw);
            const sy = br.y + br.h * 0.5 - 180;
            const alpha = Math.sin(pSw * Math.PI) * 0.85;
            sweepEl.style.opacity = alpha.toFixed(3);
            sweepEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
          } else if (sweepEl.style.opacity !== '0') {
            sweepEl.style.opacity = '0';
          }
        }

        /* 自动开始模式的兜底揭示点（零 forced reflow） */
        if (!revealed && t >= INTRO.REVEAL_AT) {
          revealed = true;
          if (onReveal) onReveal();
          if (boardScroll) {
            boardScroll.style.transition = 'none';
            boardScroll.style.transform = 'rotateX(0deg) rotateY(0deg)';
          }
        }

        /* 0° 正交平面纯 GPU 交叉淡入淡出：整琴完全稳定后再立起 2.5D，零双影错位 */
        if (pHand > 0) {
          box.style.opacity = (1 - pHand).toFixed(3);
          if (boardSlot && revealed) {
            boardSlot.style.opacity = Math.min(1, pHand * 1.15).toFixed(3);
          }
        }

        /* 交接完成瞬间：一次性通过 CSS GPU transition 将实琴平滑立起至 6.2°（移动端保持 0° 直触） */
        if (!tiltStarted && t >= INTRO.TILT_AT) {
          tiltStarted = true;
          document.body.classList.remove('intro-premount');
          if (boardSlot) boardSlot.style.opacity = '1';
          if (boardScroll) {
            const isMob = (window.innerWidth || 1280) <= 760;
            boardScroll.style.transition = 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)';
            boardScroll.style.transform = isMob ? 'rotateX(0deg) rotateY(0deg)' : 'rotateX(6.2deg) rotateY(0deg)';
          }
        }

        /* 答题 UI 面板通过单一 CSS 过渡柔和浮现（零 forced reflow、零 WAAPI teardown 闪烁） */
        if (!blocksQueued && t >= INTRO.BLOCKS_AT) {
          blocksQueued = true;
          document.body.classList.add('intro-blocks');
        }

        if (t >= INTRO.END) { resolve(); return; }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });

    if (sweepEl) sweepEl.style.opacity = '0';
    if (boardSlot) boardSlot.style.opacity = '';
    if (boardScroll) {
      boardScroll.style.transition = '';
      boardScroll.style.transform = '';
    }
    box.style.opacity = '';
    box.style.clipPath = 'none';
    document.body.classList.remove('intro-blocks', 'intro-premount', 'intro-running');
    this.idleTiltX = 0;
    this.idleTiltY = 0;
    this.layout();
    this.running = false;

    window.dispatchEvent(new CustomEvent('luthier:intro-settled', { detail: { mode } }));
    if (window.luthierFx && typeof window.luthierFx.resizeAll === 'function') {
      window.luthierFx.resizeAll();
      window.luthierFx.wake();
    }
  },

  /* 倒放收镜：先放平至 0° 并淡出答题面板 -> 原位无闪接管 -> 顺时针 +90° 回正 -> 零闪烁展示主页 */
  async playReverse(onDone, mode) {
    if (this.running) return;
    if (!this.box) { if (onDone) onDone(); return; }
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (onDone) onDone();
      return;
    }
    const boardId = mode === 'chord' ? 'chordFretboard'
      : (mode === 'pos' ? 'posFretboard'
        : (mode === 'interval' ? 'intervalFretboard' : 'fretboard'));
    const el = document.getElementById(boardId);
    const svg = el ? el.querySelector('svg') : null;
    if (!el || !svg) { if (onDone) onDone(); return; }

    this.running = true;
    this.syncTheme();
    document.body.classList.remove('xray-active');
    document.body.classList.add('intro-reversing-prep');

    /* 第 1 段：170ms 平缓放平 2.5D 舞台并柔淡出答题 UI，只留纯净 0° 实琴 */
    const boardScroll = el.closest('.fretboard-scroll');
    if (boardScroll) {
      boardScroll.style.transition = 'transform 170ms cubic-bezier(0.22, 1, 0.36, 1)';
      boardScroll.style.transform = 'rotateX(0deg) rotateY(0deg)';
      await new Promise((r) => setTimeout(r, 175));
    }

    const r = el.getBoundingClientRect();
    const vb = svg.viewBox && svg.viewBox.baseVal;
    if (!r || r.width < 40 || !vb || !vb.width) {
      document.body.classList.remove('intro-reversing-prep');
      if (boardScroll) { boardScroll.style.transition = ''; boardScroll.style.transform = ''; }
      this.running = false;
      if (onDone) onDone();
      return;
    }
    const stageCard = el.closest('.fretboard-wrap') || el;
    const sr = stageCard.getBoundingClientRect();
    const startPose = this._poseForBoardRect({
      rect: { x: r.left, y: r.top, w: r.width, h: r.height },
      vb: { x: vb.x, y: vb.y, w: vb.width, h: vb.height },
      stageRect: { x: sr.left, y: sr.top, w: sr.width, h: sr.height },
    });
    if (!startPose) {
      document.body.classList.remove('intro-reversing-prep');
      if (boardScroll) { boardScroll.style.transition = ''; boardScroll.style.transform = ''; }
      this.running = false;
      if (onDone) onDone();
      return;
    }

    const box = this.box;
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const pose = this._homePose();
    const sHome = (vh * pose.scale) / INTRO.imgH;
    const cxHome = vw / 2;
    const cyHome = vh * pose.cy;

    /* 先将 #homeGuitar 精准叠放于实琴正上方并绘制 1 帧，再隐藏 .layout，杜绝 1 帧闪烁 */
    box.style.width = INTRO.imgW + 'px';
    box.style.height = INTRO.imgH + 'px';
    box.style.transformOrigin = '0 0';
    box.style.clipPath = 'none';
    box.style.opacity = '1';
    box.style.transform = this._tf(startPose.sEnd, -90, startPose.cxEnd, startPose.cyEnd);
    document.body.classList.add('intro-running', 'intro-reversing', 'home-returned');
    await this._nextFrame();

    const layout = document.querySelector('.layout');
    if (layout) layout.hidden = true;
    document.body.classList.remove('intro-reversing-prep');
    if (boardScroll) { boardScroll.style.transition = ''; boardScroll.style.transform = ''; }

    const t0 = performance.now();
    const dur = 720;
    const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
    const lerp = (a, b, p) => a + (b - a) * p;
    const easeIO = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

    await new Promise((resolve) => {
      const step = () => {
        const t = performance.now() - t0;
        const p = clamp01(t / dur);
        const e = easeIO(p);
        const pUnzoom = easeIO(clamp01(t / 480));
        const pRot = easeIO(clamp01((t - 130) / 590));

        const s = Math.exp(lerp(Math.log(startPose.sEnd), Math.log(sHome), pUnzoom));
        const cx = lerp(startPose.cxEnd, cxHome, pUnzoom);
        const cy = lerp(startPose.cyEnd, cyHome, e);
        const rot = lerp(-90, 0, pRot);

        box.style.transform = this._tf(s, rot, cx, cy);

        if (p >= 1) { resolve(); return; }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });

    /* 零闪烁落位关键顺序：
       1) 先锁定精确主页姿态（0° 居中）且保持 intro-running 与 home-returned；
       2) 调用 onDone()（showHome() 加上 on-home 并展开 #homeView，但因 intro-running 仍在，
          主页两侧卡片先维持 opacity: 0，且 home-returned 彻底屏蔽 guitarFadeIn 闪黑）；
       3) 下一帧移除 intro-running / intro-reversing，整琴纹丝不动、主页卡片柔滑淡入！ */
    this.idleTiltX = 0;
    this.idleTiltY = 0;
    box.style.transform = this._tf(sHome, 0, cxHome, cyHome);
    box.style.opacity = '1';
    if (onDone) onDone();
    this.layout();
    await this._nextFrame();

    document.body.classList.remove('intro-running', 'intro-reversing');
    box.style.opacity = '';
    box.style.clipPath = 'none';
    this.running = false;
  },

  _readBoardRect(boardId) {
    const el = document.getElementById(boardId);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const stageCard = el.closest('.fretboard-wrap') || el;
    const sr = stageCard.getBoundingClientRect();
    const svg = el.querySelector('svg');
    const vb = svg && svg.viewBox && svg.viewBox.baseVal;
    if (r.width < 40 || r.height < 20) return null;
    return {
      rect: { x: r.left, y: r.top, w: r.width, h: r.height },
      stageRect: { x: sr.left, y: sr.top, w: sr.width, h: sr.height },
      vb: vb && vb.width ? { x: vb.x, y: vb.y, w: vb.width, h: vb.height } : BOARD.viewBox,
    };
  },

  /* 仅自动开始模式使用的兜底测量 */
  _measureTarget(mode) {
    const home = document.getElementById('homeView');
    const layout = document.querySelector('.layout');
    if (!layout) return null;
    const noteView = document.getElementById('noteView');
    const posView = document.getElementById('posView');
    const chordView = document.getElementById('chordView');
    const intervalView = document.getElementById('intervalView');
    const homeWas = home ? home.hidden : true;
    const layoutWas = layout.hidden;
    const noteWas = noteView ? noteView.hidden : true;
    const posWas = posView ? posView.hidden : true;
    const chordWas = chordView ? chordView.hidden : true;
    const intervalWas = intervalView ? intervalView.hidden : true;
    const hadOnHome = document.body.classList.contains('on-home');
    document.body.classList.add('intro-measuring');
    try {
      if (home) home.hidden = true;
      document.body.classList.remove('on-home');
      layout.hidden = false;
      const posMode = mode === 'pos';
      const chordMode = mode === 'chord';
      const intervalMode = mode === 'interval';
      if (noteView) noteView.hidden = posMode || chordMode || intervalMode;
      if (posView) posView.hidden = !posMode;
      if (chordView) chordView.hidden = !chordMode;
      if (intervalView) intervalView.hidden = !intervalMode;

      const boardId = chordMode ? 'chordFretboard'
        : (posMode ? 'posFretboard'
          : (intervalMode ? 'intervalFretboard' : 'fretboard'));
      if (typeof boardSvg !== 'undefined' && boardSvg.resize) boardSvg.resize();
      return this._readBoardRect(boardId);
    } finally {
      document.body.classList.remove('intro-measuring');
      layout.hidden = layoutWas;
      if (home) home.hidden = homeWas;
      if (noteView) noteView.hidden = noteWas;
      if (posView) posView.hidden = posWas;
      if (chordView) chordView.hidden = chordWas;
      if (intervalView) intervalView.hidden = intervalWas;
      if (hadOnHome) document.body.classList.add('on-home');
    }
  },
};

window.addEventListener('resize', () => {
  if (window.homeIntro && !window.homeIntro.running) window.homeIntro.layout();
});

window.homeIntro = homeIntro;
