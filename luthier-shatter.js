/* ============================================================================
 *  Acoustic Fretboard Studio · 碎界星尘 × 特化乐器控件控制器（luthier-shatter.js）
 *
 *  非侵入式挂载于 index.html / luthier.js / app.js 之上：
 *    1) Family A（碎界星尘毛玻璃方块 .sg-btn）：
 *       主页 4 模式入口卡 / 答题选项键 / 开始·提交·下一题核心决策主控
 *    2) Family B（特化功能仪器控件 .sp-*）：
 *       钻戒日食主题仪 / 音孔声波胶囊 / 声波静音圆钮 / 琴颈返航徽章 /
 *       精密玻璃滑轨分段器 / 光学棱镜透视 / 6 弦横按夹拨片
 *    3) Family C（极简磨砂精工键 .sp-key）：
 *       顶栏工具与次级辅助动作，统一 1.6px 极简矢量线稿图标，彻底清零系统 Emoji
 *    4) 动态文案净化器：app.js 刷新按钮 textContent 时自动剥离 Emoji 并复原精炼文案、图标与特效层
 * ========================================================================== */

(function initLuthierShatter() {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const REDUCED_MOTION = () =>
    !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const NO_HOVER = () =>
    !!(window.matchMedia && window.matchMedia('(hover: none)').matches);

  /* ------------------------------------------------------------------
   *  极简统一线宽 SVG 图标库（1.6px stroke · currentColor · 零 Emoji）
   * ------------------------------------------------------------------ */
  const ICONS = {
    play: '<svg class="sp-ico" viewBox="0 0 16 16" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M4.2 2.8a.9.9 0 0 1 1.35-.78l7.9 4.7a.9.9 0 0 1 0 1.56l-7.9 4.7a.9.9 0 0 1-1.35-.78V2.8z"/></svg>',
    check: '<svg class="sp-ico" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.4l3.3 3.4L13.2 4.6"/></svg>',
    next: '<svg class="sp-ico" viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h9.5M8.8 4l4 4-4 4"/></svg>',
    home: '<svg class="sp-ico" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.4 4.2L2.8 7.8l3.6 3.6"/><path d="M3.2 7.8h6.4a3.6 3.6 0 0 1 0 7.2H8.5" opacity="0.9"/></svg>',
    soundOrb: '<svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="6.5" cy="10" r="2.2" fill="currentColor" stroke="none"/><path d="M10.6 7.3a3.8 3.8 0 0 1 0 5.4"/><path d="M13.4 4.8a7.4 7.4 0 0 1 0 10.4"/></svg>',
    iceCrystal: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" aria-hidden="true"><path d="M12 2.6v18.8M3.9 7.3l16.2 9.4M20.1 7.3L3.9 16.7"/><path d="M9.6 5.2L12 7.4l2.4-2.2M9.6 18.8L12 16.6l2.4 2.2M5.7 10.7l2.5-1.1-.3-2.6M18.3 13.3l-2.5 1.1.3 2.6"/></svg>',
    oceanWaves: '<svg class="sp-wave-svg w1" viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0,24 C38,10 62,38 100,24 C138,10 162,38 200,24 C238,10 262,38 300,24 L300,60 L0,60 Z"/></svg><svg class="sp-wave-svg w2" viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0,30 C40,42 68,14 100,30 C138,42 168,14 200,30 C238,42 268,14 300,30 L300,60 L0,60 Z"/></svg>',
    barre: '<svg class="sp-ico" viewBox="0 0 20 16" width="18" height="14" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" aria-hidden="true"><line x1="3" y1="2" x2="3" y2="14" opacity="0.45"/><line x1="6.5" y1="2" x2="6.5" y2="14" opacity="0.5"/><line x1="10" y1="2" x2="10" y2="14" opacity="0.55"/><line x1="13.5" y1="2" x2="13.5" y2="14" opacity="0.6"/><line x1="17" y1="2" x2="17" y2="14" opacity="0.65"/><rect class="barre-bar-rect" x="1.5" y="6.2" width="17" height="3.6" rx="1.8" stroke="none"/></svg>',
    undo: '<svg class="sp-ico" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 6.5h6.2a3.3 3.3 0 1 1 0 6.6H7.2"/><path d="M6 4L3.2 6.5 6 9"/></svg>',
    headphones: '<svg class="sp-ico" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.6 9.5V8a5.4 5.4 0 0 1 10.8 0v1.5"/><rect x="2" y="9.2" width="2.7" height="4.2" rx="1.2"/><rect x="11.3" y="9.2" width="2.7" height="4.2" rx="1.2"/></svg>',
    eye: '<svg class="sp-ico" viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.6 8s2.4-4.2 6.4-4.2S14.4 8 14.4 8s-2.4 4.2-6.4 4.2S1.6 8 1.6 8z"/><circle cx="8" cy="8" r="1.9"/></svg>',
    panel: '<svg class="sp-ico" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2.5" width="12" height="11" rx="2"/><line x1="9.8" y1="2.5" x2="9.8" y2="13.5"/></svg>',
    chart: '<svg class="sp-ico" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><line x1="3.2" y1="13" x2="3.2" y2="8.6"/><line x1="8" y1="13" x2="8" y2="3.6"/><line x1="12.8" y1="13" x2="12.8" y2="6.2"/></svg>',
    sliders: '<svg class="sp-ico" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><line x1="2.5" y1="4.5" x2="13.5" y2="4.5"/><circle cx="6" cy="4.5" r="1.6" fill="currentColor" stroke="none"/><line x1="2.5" y1="11.5" x2="13.5" y2="11.5"/><circle cx="10.2" cy="11.5" r="1.6" fill="currentColor" stroke="none"/></svg>',
    book: '<svg class="sp-ico" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.4 3.4h4.2A1.8 1.8 0 0 1 8 5.2v8a1.4 1.4 0 0 0-1.4-1.4H2.4z"/><path d="M13.6 3.4H9.4A1.8 1.8 0 0 0 8 5.2v8a1.4 1.4 0 0 1 1.4-1.4h4.2z"/></svg>',
    close: '<svg class="sp-ico" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6"/></svg>',
    spark: '<svg class="sp-ico" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2l1.4 4.6L14 8l-4.6 1.4L8 14l-1.4-4.6L2 8l4.6-1.4z"/></svg>',
    fbOk: '<svg class="sg-fb-svg" viewBox="0 0 16 16" width="12.5" height="12.5" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.2 8.4l3.1 3.2L12.8 4.8"/></svg>',
    fbBad: '<svg class="sg-fb-svg" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6"/></svg>',
    fbTimeout: '<svg class="sg-fb-svg" viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8.8" r="5.1"/><path d="M8 6.1v2.9l1.9 1.1M6.2 1.8h3.6"/></svg>',
    fbInfo: '<svg class="sg-fb-svg" viewBox="0 0 16 16" width="12.5" height="12.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="5.6"/><path d="M8 7.4v3.4"/><circle cx="8" cy="5.1" r="0.7" fill="currentColor" stroke="none"/></svg>',
    fbReveal: '<svg class="sg-fb-svg" viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.8 8s2.3-4 6.2-4 6.2 4 6.2 4-2.3 4-6.2 4-6.2-4-6.2-4z"/><circle cx="8" cy="8" r="1.8"/></svg>',
  };

  let seedCounter = 1;
  let arcOverlaySvg = null;
  let resizeObs = null;
  let mutatingSelf = false;

  function addCls(el, cls) {
    if (el && !el.classList.contains(cls)) el.classList.add(cls);
  }
  function setCls(el, cls, on) {
    if (el && el.classList.contains(cls) !== !!on) el.classList.toggle(cls, !!on);
  }

  /* ------------------------------------------------------------------
   *  1. 全屏跨按钮纠偏光弧 SVG 浮层
   * ------------------------------------------------------------------ */
  function ensureArcOverlay() {
    if (arcOverlaySvg && document.body.contains(arcOverlaySvg)) return arcOverlaySvg;
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.id = 'sgArcOverlay';
    svg.setAttribute('class', 'sg-arc-overlay');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML =
      '<defs>' +
        '<linearGradient id="sgArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">' +
          '<stop offset="0%" stop-color="#FF6B68"/>' +
          '<stop offset="50%" stop-color="#F4C478"/>' +
          '<stop offset="100%" stop-color="#44DF9E"/>' +
        '</linearGradient>' +
      '</defs>';
    document.body.appendChild(svg);
    arcOverlaySvg = svg;
    return svg;
  }

  function shootCorrectionArc(fromBtn, toBtn) {
    if (REDUCED_MOTION() || !fromBtn || !toBtn || fromBtn === toBtn) return;
    const a = fromBtn.getBoundingClientRect();
    const b = toBtn.getBoundingClientRect();
    if (!a.width || !b.width) return;
    const svg = ensureArcOverlay();
    const x1 = a.left + a.width / 2;
    const y1 = a.top + a.height * 0.35;
    const x2 = b.left + b.width / 2;
    const y2 = b.top + b.height * 0.35;
    const mx = (x1 + x2) / 2;
    const my = Math.min(y1, y2) - Math.min(76, Math.abs(x2 - x1) * 0.22 + 28);

    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('class', 'fx-arc-beam');
    path.setAttribute('d', `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`);
    svg.appendChild(path);
    const len = path.getTotalLength();
    path.style.strokeDasharray = `${len.toFixed(1)} ${len.toFixed(1)}`;
    path.style.setProperty('--len', len.toFixed(1));
    setTimeout(() => path.remove(), 780);
  }

  /* ------------------------------------------------------------------
   *  2. Family A：碎界星尘方块装饰器 (.sg-btn)
   * ------------------------------------------------------------------ */
  function syncRimPath(btn) {
    if (!btn || !btn.classList.contains('sg-btn')) return;
    if (document.body.classList.contains('intro-running') || document.body.classList.contains('theme-transitioning')) return;
    const svg = btn.querySelector(':scope > .sg-rim-svg');
    if (!svg) return;
    const w = btn.offsetWidth;
    const h = btn.offsetHeight;
    if (w < 24 || h < 20) return;
    const szKey = w + 'x' + h;
    if (btn._sgRimSize === szKey) return;
    btn._sgRimSize = szKey;

    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const d =
      `M 0.8 0.8 L ${w - 18} 0.8 L ${w - 18} 6.2 L ${w - 10} 6.2 L ${w - 10} 13.2 ` +
      `L ${w - 0.8} 13.2 L ${w - 0.8} ${h - 0.8} L 12.2 ${h - 0.8} ` +
      `L 12.2 ${h - 5.2} L 5.2 ${h - 5.2} L 5.2 ${h - 11.2} L 0.8 ${h - 11.2} Z`;
    const p = svg.querySelector('.sg-rim-comet');
    if (p) {
      p.setAttribute('d', d);
      const len = Math.round((w + h) * 2.1);
      p.style.setProperty('--perim', -len);
    }
  }

  function ensureResizeObserver() {
    if (resizeObs || typeof ResizeObserver === 'undefined') return;
    resizeObs = new ResizeObserver((entries) => {
      if (document.body.classList.contains('intro-running') || document.body.classList.contains('theme-transitioning')) return;
      for (const entry of entries) {
        if (entry.target && entry.target.classList.contains('sg-btn')) {
          syncRimPath(entry.target);
        }
      }
    });
  }

  function buildPlateHtml(seed, withCrack) {
    const layout = [
      { cls: 'spark',    top: '15%', left: '78%', d: ((seed * 0.4) % 3).toFixed(1) },
      { cls: 'dot c2',   top: '28%', left: '86%', d: ((seed * 0.7 + 1.1) % 3).toFixed(1) },
      { cls: 'dot',      top: '74%', left: '14%', d: ((seed * 0.5 + 1.8) % 3).toFixed(1) },
      { cls: 'spark c3', top: '68%', left: '82%', d: ((seed * 0.9 + 0.6) % 3).toFixed(1) },
      { cls: 'dot c2',   top: '21%', left: '22%', d: ((seed * 0.3 + 2.2) % 3).toFixed(1) },
      { cls: 'dot c3',   top: '80%', left: '46%', d: ((seed * 0.6 + 0.9) % 3).toFixed(1) },
    ];
    const starsHtml = '<span class="sg-stars">' +
      layout.map((s) => `<i class="sg-star ${s.cls}" style="top:${s.top};left:${s.left};animation-delay:-${s.d}s"></i>`).join('') +
      '</span>';
    const crackHtml = withCrack
      ? ('<svg class="sg-crack-svg" viewBox="0 0 120 84" preserveAspectRatio="none">' +
         '<path class="sg-crack-path" d="M 102 10 L 82 28 L 88 38 L 62 50 L 34 62 L 10 78"/>' +
         '<path class="sg-crack-path" d="M 82 28 L 58 22 M 62 50 L 76 68"/>' +
         '</svg>')
      : '';
    return starsHtml + '<span class="sg-aurora"></span>' + crackHtml;
  }

  function decorateShatter(btn, opts = {}) {
    if (!btn || btn.nodeType !== 1) return;
    const firstTime = !btn.dataset.sgSeed;
    if (firstTime) btn.dataset.sgSeed = String(seedCounter++);
    const seed = Number(btn.dataset.sgSeed) || 1;

    addCls(btn, 'sg-btn');
    if (opts.primary || btn.dataset.sgPrimary === '1') { addCls(btn, 'sg-primary'); btn.dataset.sgPrimary = '1'; }
    if (opts.next || btn.dataset.sgNext === '1') { addCls(btn, 'sg-next'); btn.dataset.sgNext = '1'; }
    if (opts.submit || btn.dataset.sgSubmit === '1') { addCls(btn, 'sg-submit'); btn.dataset.sgSubmit = '1'; }
    if (opts.danger || btn.dataset.sgDanger === '1') { addCls(btn, 'sg-danger'); btn.dataset.sgDanger = '1'; }
    const withCrack = !!(opts.crack || btn.dataset.sgCrack === '1');
    if (withCrack) btn.dataset.sgCrack = '1';

    if (!btn.querySelector(':scope > .sg-plate')) {
      const plate = document.createElement('span');
      plate.className = 'sg-plate';
      plate.setAttribute('aria-hidden', 'true');
      plate.innerHTML = buildPlateHtml(seed, withCrack);
      btn.insertBefore(plate, btn.firstChild);
    }
    if (!btn.querySelector(':scope > .sg-rim-svg')) {
      const rim = document.createElementNS(SVG_NS, 'svg');
      rim.setAttribute('class', 'sg-rim-svg');
      rim.setAttribute('aria-hidden', 'true');
      rim.innerHTML = '<path class="sg-rim-comet"/>';
      btn.appendChild(rim);
    }
    if (!btn.querySelector(':scope > .sg-shards')) {
      const shards = document.createElement('span');
      shards.className = 'sg-shards';
      shards.setAttribute('aria-hidden', 'true');
      shards.innerHTML =
        '<i class="sh-sq tr1"></i><i class="sh-sq tr2"></i><i class="sh-sq tr3"></i>' +
        '<i class="sh-sq tr4"></i><i class="sh-sq bl1"></i><i class="sh-sq bl2"></i>';
      btn.appendChild(shards);
    }

    if (firstTime) {
      ensureResizeObserver();
      if (resizeObs) resizeObs.observe(btn);

      btn.addEventListener('mouseenter', () => {
        if (btn.disabled || REDUCED_MOTION() || NO_HOVER()) return;
        for (let i = 0; i < 2; i++) {
          setTimeout(() => {
            if (!btn.isConnected || btn.disabled) return;
            const m = document.createElement('i');
            m.className = 'corner-mote';
            m.style.right = (2 + Math.random() * 14).toFixed(0) + 'px';
            m.style.top = (0 + Math.random() * 8).toFixed(0) + 'px';
            m.style.setProperty('--mx-d', (6 + Math.random() * 12).toFixed(0) + 'px');
            m.style.setProperty('--my-d', (-14 - Math.random() * 16).toFixed(0) + 'px');
            btn.appendChild(m);
            setTimeout(() => m.remove(), 880);
          }, i * 110);
        }
      });
    }

    requestAnimationFrame(() => syncRimPath(btn));
  }

  /* 为核心决策碎界按钮装配极简 SVG 图标与键帽（兼容 app.js 改写 textContent） */
  function setShatterButtonFace(btn, iconKey, label, kbdText) {
    if (!btn) return;
    const curLbl = btn.querySelector(':scope > .sp-lbl');
    if (curLbl && btn.querySelector(':scope > .sg-plate') && btn.querySelector(':scope > .sg-shards')) {
      if (curLbl.textContent !== label) curLbl.textContent = label;
      return;
    }
    const ico = iconKey && ICONS[iconKey] ? ICONS[iconKey] : '';
    const kbd = kbdText ? `<kbd class="sp-kbd">${kbdText}</kbd>` : '';
    btn.innerHTML = `${ico}<span class="sp-lbl">${label}</span>${kbd}`;
    decorateShatter(btn);
  }

  /* ------------------------------------------------------------------
   *  3. Family B & C：特化功能控件与极简磨砂精工键装配器
   * ------------------------------------------------------------------ */

  /* 3.1 钻戒日食天体仪（主题切换动效已升级至 luthier.js GPU View Transitions 双层编排） */
  function renderEclipseButtons() {
    const isNight = document.body.classList.contains('theme-night');
    const b1 = document.getElementById('btnNightToggle');
    if (b1) {
      addCls(b1, 'eclipse-dial');
      const aria = isNight ? '切换为暖纸工坊主题' : '切换为暗夜舞台主题';
      const title = isNight ? '当前暗夜舞台 · 点击切换暖纸工坊' : '当前暖纸工坊 · 点击切换暗夜舞台';
      if (b1.getAttribute('aria-label') !== aria) b1.setAttribute('aria-label', aria);
      if (b1.title !== title) b1.title = title;
      const srWant = isNight ? '暖纸' : '暗夜';
      if (!b1.querySelector('.eclipse-core')) {
        b1.innerHTML =
          '<span class="eclipse-core" aria-hidden="true">' +
            '<span class="eclipse-moon"></span>' +
            '<span class="eclipse-diamond"></span>' +
          '</span>' +
          `<span class="sr-only">${srWant}</span>`;
      } else {
        const sr = b1.querySelector('.sr-only');
        if (sr && sr.textContent !== srWant) sr.textContent = srWant;
      }
    }

    const b2 = document.getElementById('homeNightPill');
    if (b2) {
      addCls(b2, 'eclipse-pill');
      const txt = isNight ? '暗夜舞台' : '暖纸工坊';
      const title = isNight ? '点击切换至暖纸工坊主题' : '点击切换至暗夜舞台主题';
      if (b2.title !== title) b2.title = title;
      if (!b2.querySelector('.eclipse-mini-orb')) {
        b2.innerHTML =
          '<span class="eclipse-mini-orb" aria-hidden="true">' +
            '<span class="eclipse-core">' +
              '<span class="eclipse-moon"></span>' +
              '<span class="eclipse-diamond"></span>' +
            '</span>' +
          '</span>' +
          `<span class="eclipse-pill-txt">${txt}</span>`;
      } else {
        const lbl = b2.querySelector('.eclipse-pill-txt');
        if (lbl && lbl.textContent !== txt) lbl.textContent = txt;
      }
    }
  }

  /* 3.2 音孔声波胶囊（各模式发声主控） */
  function renderSoundCta(btn, label) {
    if (!btn) return;
    addCls(btn, 'sp-sound-cta');
    btn.dataset.spKind = 'sound-cta';
    const curOrb = btn.querySelector('.sp-sound-orb');
    const curLbl = btn.querySelector('.sp-lbl');
    if (curOrb && curLbl) {
      if (curLbl.textContent !== label) curLbl.textContent = label;
    } else {
      btn.innerHTML =
        `<span class="sp-sound-orb" aria-hidden="true">${ICONS.soundOrb}</span>` +
        `<span class="sp-lbl">${label}</span>` +
        '<kbd class="sp-kbd">Space</kbd>' +
        '<span class="cta-eq" aria-hidden="true">' +
          '<i style="--d:0s;--h:7px"></i><i style="--d:0.08s;--h:11px"></i><i style="--d:0.16s;--h:8px"></i>' +
          '<i style="--d:0.04s;--h:10px"></i><i style="--d:0.20s;--h:6px"></i><i style="--d:0.12s;--h:11px"></i>' +
          '<i style="--d:0.18s;--h:8px"></i><i style="--d:0.06s;--h:9px"></i><i style="--d:0.14s;--h:6px"></i>' +
        '</span>';
    }
    if (!btn.dataset.sgEqClick) {
      btn.dataset.sgEqClick = '1';
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        addCls(btn, 'ringing');
        clearTimeout(btn._sgEqTimer);
        btn._sgEqTimer = setTimeout(() => setCls(btn, 'ringing', false), 1450);
      });
    }
  }

  /* 3.3 声浪琉璃球 ⇄ 冰封静音（完全幂等，绝不触发属性死循环） */
  function renderMuteControl(btn) {
    if (!btn) return;
    addCls(btn, 'sp-mute');
    btn.dataset.spKind = 'mute';
    const muted = btn.classList.contains('muted');
    const txt = muted ? '已静音' : '声音';
    const orb = btn.querySelector('.sp-mute-orb');
    const lbl = btn.querySelector('.sp-lbl');
    if (orb && lbl) {
      if (lbl.textContent !== txt) lbl.textContent = txt;
      return;
    }
    btn.innerHTML =
      '<span class="sp-mute-orb" aria-hidden="true">' +
        ICONS.oceanWaves +
        `<span class="sp-mute-ice">${ICONS.iceCrystal}</span>` +
      '</span>' +
      `<span class="sp-lbl">${txt}</span>`;
  }

  /* 3.4 琴颈返航徽章 */
  function renderHomeButton() {
    const btn = document.getElementById('btnHome');
    if (!btn) return;
    addCls(btn, 'sp-home');
    btn.dataset.spKind = 'home';
    if (!btn.querySelector('.sp-ico')) {
      btn.innerHTML = `${ICONS.home}<span class="sp-lbl">返回主页</span>`;
    }
  }

  /* 3.5 星轨发丝 + 阻尼滑行碎星钻（顶栏四模式 + 玩法 A/B） */
  const orbitNavs = new Set();
  let orbitResizeObs = null;

  function syncOrbitBead(nav, instant) {
    if (!nav) return;
    const bead = nav.querySelector(':scope > .sp-orbit-bead');
    const act = nav.querySelector('button.active') || nav.querySelector('button');
    if (!bead || !act) return;
    const nr = nav.getBoundingClientRect();
    const br = act.getBoundingClientRect();
    if (!nr.width || !br.width) return;
    const half = (bead.offsetWidth || 7) / 2;
    const x = br.left - nr.left + br.width / 2 - half;
    const firstPlace = bead.dataset.placed !== '1';
    if (instant || firstPlace) addCls(bead, 'no-anim');
    bead.style.setProperty('--bead-x', x.toFixed(1) + 'px');
    bead.style.opacity = '1';
    bead.dataset.placed = '1';
    if (instant || firstPlace) {
      requestAnimationFrame(() => setCls(bead, 'no-anim', false));
    }
  }

  function decorateOrbitNav(containerSel, compact) {
    const nav = document.querySelector(containerSel);
    if (!nav) return;
    addCls(nav, 'sp-orbit-nav');
    if (compact) addCls(nav, 'sp-orbit-sm');
    nav.querySelectorAll('button').forEach((b) => addCls(b, 'sp-orbit-tab'));

    if (!nav.querySelector(':scope > .sp-orbit-bead')) {
      const bead = document.createElement('span');
      bead.className = 'sp-orbit-bead';
      bead.setAttribute('aria-hidden', 'true');
      bead.style.opacity = '0';
      nav.insertBefore(bead, nav.firstChild);
    }

    if (!nav.dataset.sgOrbitBound) {
      nav.dataset.sgOrbitBound = '1';
      orbitNavs.add(nav);

      if (!orbitResizeObs && typeof ResizeObserver !== 'undefined') {
        orbitResizeObs = new ResizeObserver((entries) => {
          for (const entry of entries) {
            if (entry.contentRect && entry.contentRect.width > 0) {
              syncOrbitBead(entry.target, false);
            }
          }
        });
      }
      if (orbitResizeObs) orbitResizeObs.observe(nav);

      nav.addEventListener('click', () => {
        requestAnimationFrame(() => syncOrbitBead(nav, false));
      });
      new MutationObserver(() => {
        requestAnimationFrame(() => syncOrbitBead(nav, false));
      }).observe(nav, { subtree: true, attributes: true, attributeFilter: ['class'] });
    }

    requestAnimationFrame(() => syncOrbitBead(nav, true));
  }

  /* 3.5b 和弦/音程状态栏连对遥测格式化（幂等：连对 N -> N + 连对） */
  function renderTelemetryCombo(el) {
    if (!el || el.nodeType !== 1) return;
    addCls(el, 'sg-tel-combo');
    if (el.querySelector('.sg-combo-n')) return;
    const raw = (el.textContent || '').trim();
    const m = raw.match(/(\d+)/);
    const num = m ? m[1] : '0';
    mutatingSelf = true;
    try {
      el.innerHTML = `<b class="sg-combo-n">${num}</b><span class="sg-combo-l">连对</span>`;
    } finally {
      mutatingSelf = false;
    }
  }

  /* 3.6 光学棱镜透视拨片 */
  function renderPrismToggle() {
    const btn = document.getElementById('btnXRayToggle');
    if (!btn) return;
    addCls(btn, 'sp-prism');
    btn.dataset.spKind = 'prism';
  }

  /* 3.7 6 弦横按夹拨片 */
  function renderBarreControl() {
    const btn = document.getElementById('chordBarre');
    if (!btn) return;
    addCls(btn, 'sp-barre');
    btn.dataset.spKind = 'barre';
    if (!btn.querySelector('.sp-ico')) {
      btn.innerHTML = `${ICONS.barre}<span class="sp-lbl">横按模式</span>`;
    }
  }

  /* 3.8 极简磨砂精工键 */
  function renderMinimalKey(btn, iconKey, label, kbdText) {
    if (!btn) return;
    addCls(btn, 'sp-key');
    btn.dataset.spKind = 'key';
    if (iconKey) btn.dataset.spIcon = iconKey;
    if (kbdText) btn.dataset.spKbd = kbdText;
    const curLbl = btn.querySelector('.sp-lbl');
    if (curLbl && (!iconKey || btn.querySelector('.sp-ico'))) {
      if (curLbl.textContent !== label) curLbl.textContent = label;
      return;
    }
    const ico = iconKey && ICONS[iconKey] ? ICONS[iconKey] : '';
    const kbd = kbdText ? `<kbd class="sp-kbd">${kbdText}</kbd>` : '';
    btn.innerHTML = `${ico}<span class="sp-lbl">${label}</span>${kbd}`;
  }

  /* ------------------------------------------------------------------
   *  4. 动态文案净化器：拦截 app.js 改写的 raw textContent 并自动升级
   * ------------------------------------------------------------------ */
  function cleanRawText(raw) {
    return String(raw || '')
      .replace(/[🔊🔇🎧👁🛠🎲🔁⏭👆🔤🎯🎼📊⬇⬆⏱⚠☀☾▶✔↺▭∿›]/g, '')
      .replace(/\s*\(Space\)\s*/gi, '')
      .replace(/\s*\(Enter\)\s*/gi, '')
      .replace(/\s*\(Backspace\)\s*/gi, '')
      .trim();
  }

  function normalizeMutatedButton(btn) {
    if (!btn || btn.nodeType !== 1) return;
    const id = btn.id;

    if (id === 'btnNightToggle' || id === 'homeNightPill') {
      if (!btn.querySelector('.eclipse-core')) renderEclipseButtons();
      return;
    }

    if (id === 'btnMute' || id === 'posMute' || id === 'chordMute' || id === 'intervalMute') {
      if (!btn.querySelector('.sp-mute-orb')) renderMuteControl(btn);
      return;
    }

    if (id === 'chordListen') {
      if (!btn.querySelector('.sp-sound-orb')) {
        const raw = btn.textContent || '';
        const label = /试听我摆的/.test(raw) ? '扫弦试听' : (/^[\s🔊]*听/.test(raw) ? '试听和弦' : (cleanRawText(raw) || '扫弦试听'));
        renderSoundCta(btn, label);
      }
      return;
    }
    if (id === 'btnListen' || id === 'posListen' || id === 'intervalListen') {
      if (!btn.querySelector('.sp-sound-orb')) {
        const map = { btnListen: '重听此音', posListen: '重听目标音', intervalListen: '听起点音' };
        renderSoundCta(btn, map[id] || cleanRawText(btn.textContent));
      }
      return;
    }

    if (id === 'chordListenAnswer') {
      if (!btn.querySelector('.sp-ico')) renderMinimalKey(btn, 'headphones', '听示范音');
      return;
    }

    if (id === 'posNext' || id === 'chordNext' || id === 'intervalNext') {
      if (!btn.querySelector(':scope > .sg-plate')) {
        const raw = cleanRawText(btn.textContent);
        const label = /新一轮/.test(raw) ? '开启新一轮' : (/看懂/.test(raw) ? '继续下一题' : (raw || '下一题'));
        setShatterButtonFace(btn, 'next', label, 'Enter');
      }
      return;
    }

    if (id === 'nextHint') {
      if (!btn.querySelector(':scope > .sg-plate')) {
        const main = btn.querySelector('.nx-main');
        if (main) main.textContent = cleanRawText(main.textContent).replace(/已听懂了，/, '继续') || '下一题';
        decorateShatter(btn, { next: true });
      }
      return;
    }

    if (id === 'xdDemoBtn') {
      if (!btn.querySelector('.sp-ico')) {
        renderMinimalKey(btn, 'spark', cleanRawText(btn.textContent) || '预览示例光谱');
      }
      return;
    }

    if (btn.classList.contains('sg-btn') && (!btn.querySelector(':scope > .sg-plate') || !btn.querySelector(':scope > .sg-shards'))) {
      decorateShatter(btn);
    }
  }

  /* ------------------------------------------------------------------
   *  5. 点击碎星爆裂 + 邻键多米诺涟漪（仅用于碎界方块，克制不喧宾夺主）
   * ------------------------------------------------------------------ */
  function spawnClickBurst(btn, e, palette) {
    if (!btn || btn.disabled || REDUCED_MOTION()) return;
    const plate = btn.querySelector(':scope > .sg-plate');
    const r = btn.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const hasPoint = e && typeof e.clientX === 'number' && (e.clientX !== 0 || e.clientY !== 0);
    const cx = hasPoint ? e.clientX : (r.left + r.width / 2);
    const cy = hasPoint ? e.clientY : (r.top + r.height / 2);

    if (plate) {
      const shock = document.createElement('span');
      shock.className = 'click-shock';
      const sz = Math.max(r.width, r.height) * 0.68;
      shock.style.width = sz + 'px';
      shock.style.height = sz + 'px';
      shock.style.left = (cx - r.left) + 'px';
      shock.style.top = (cy - r.top) + 'px';
      plate.appendChild(shock);
      setTimeout(() => shock.remove(), 600);
    }

    const isNight = document.body.classList.contains('theme-night');
    const colors = palette || (isNight
      ? ['#F4C478', '#B896FF', '#78ECE4', '#FFF9EE']
      : ['#D66C2A', '#E2A63E', '#229C70', '#FFF8E6']);

    for (let i = 0; i < 8; i++) {
      const sq = document.createElement('i');
      sq.className = 'burst-sq';
      const ang = (Math.PI * 2 * i) / 8 + (Math.random() - 0.5) * 0.5;
      const dist = 24 + Math.random() * 32;
      const sz = (3 + Math.random() * 3.2).toFixed(1);
      const clr = colors[i % colors.length];
      sq.style.left = cx + 'px';
      sq.style.top = cy + 'px';
      sq.style.width = sz + 'px';
      sq.style.height = sz + 'px';
      sq.style.background = clr;
      sq.style.boxShadow = `0 0 8px ${clr}`;
      sq.style.setProperty('--bx', (Math.cos(ang) * dist).toFixed(1) + 'px');
      sq.style.setProperty('--by', (Math.sin(ang) * dist - 8).toFixed(1) + 'px');
      sq.style.setProperty('--br', ((Math.random() - 0.5) * 220).toFixed(0) + 'deg');
      document.body.appendChild(sq);
      setTimeout(() => sq.remove(), 700);
    }
  }

  function triggerDominoRipple(container, originBtn) {
    if (REDUCED_MOTION() || !container || !originBtn) return;
    const btns = Array.from(container.querySelectorAll('.opt, .chord-opt'));
    const originIdx = btns.indexOf(originBtn);
    if (originIdx < 0) return;
    btns.forEach((b, i) => {
      if (i === originIdx) return;
      const delay = Math.abs(i - originIdx) * 62;
      setTimeout(() => {
        if (!b.isConnected) return;
        b.classList.remove('domino-pulse');
        void b.offsetWidth;
        b.classList.add('domino-pulse');
        setTimeout(() => b.classList.remove('domino-pulse'), 500);
      }, delay);
    });
  }

  /* ------------------------------------------------------------------
   *  6. 底部操作舱分隔符 + 提交按钮翡翠就绪同步 + 全量按钮装配
   * ------------------------------------------------------------------ */
  function ensureDockSpacers() {
    [
      '#noteView .listen-bar',
      '#posView .pos-actions',
      '#chordView .chord-actions',
      '#intervalView .interval-actions',
    ].forEach((sel) => {
      const dock = document.querySelector(sel);
      if (dock && !dock.querySelector(':scope > .sg-dock-spacer')) {
        const sp = document.createElement('span');
        sp.className = 'sg-dock-spacer';
        sp.setAttribute('aria-hidden', 'true');
        dock.appendChild(sp);
      }
    });
  }

  function syncSubmitReadyStates() {
    const posSub = document.getElementById('posSubmit');
    if (posSub) setCls(posSub, 'sg-ready', !posSub.disabled && posSub.classList.contains('ready'));
    const chordSub = document.getElementById('chordSubmit');
    if (chordSub) setCls(chordSub, 'sg-ready', !chordSub.disabled && chordSub.classList.contains('ready'));
    const intSub = document.getElementById('intervalSubmit');
    if (intSub) setCls(intSub, 'sg-ready', !intSub.disabled);
  }

  function polishOptionHintText() {
    const hint = document.getElementById('optionHint');
    if (!hint) return;
    const t = hint.textContent || '';
    const next = t.replace(/\s*·\s*点选项右侧小喇叭可试听/, '');
    if (next !== t) hint.textContent = next;
  }

  /* 剥离标题与警告行中的 🎉 / ⚠ Emoji（保持文案语义不变） */
  function stripTitleEmoji(el) {
    if (!el || el.nodeType !== 1) return;
    const raw = el.textContent || '';
    if (!/[🎉⚠]/.test(raw)) return;
    const clean = raw.replace(/\s*[🎉⚠]\s*/g, ' ').trim();
    if (clean !== raw) {
      mutatingSelf = true;
      try { el.textContent = clean; } finally { mutatingSelf = false; }
    }
  }

  /* 零挤压磨砂判分胶囊升级器：彻底消除 .feedback 中的 ⏰ / ❌ / ✔ / ✘ / 👁 Emoji */
  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function decorateFeedbackElement(fb) {
    if (!fb || fb.nodeType !== 1) return;
    const rawText = (fb.textContent || '').trim();
    if (!rawText) {
      if (fb.hasAttribute('data-sg-fb-active')) fb.removeAttribute('data-sg-fb-active');
      return;
    }
    if (fb.querySelector(':scope > .sg-fb-card')) {
      if (fb.getAttribute('data-sg-fb-active') !== '1') fb.setAttribute('data-sg-fb-active', '1');
      return;
    }

    const isOk = fb.classList.contains('ok') || fb.classList.contains('good');
    const isBad = fb.classList.contains('bad');
    const hasTimeout = /[⏰]/.test(rawText) || /(?:^|\s)(?:时间到|超时)/.test(rawText);
    const hasReveal = /👁/.test(rawText) || /答案已经画在指板上/.test(rawText);
    let kind = 'info';
    if (isOk && !hasTimeout) kind = 'ok';
    else if (hasTimeout) kind = 'timeout';
    else if (isBad) kind = 'bad';
    else if (hasReveal) kind = 'reveal';
    else if (isOk) kind = 'ok';

    const iconMap = {
      ok: ICONS.fbOk,
      bad: ICONS.fbBad,
      timeout: ICONS.fbTimeout,
      reveal: ICONS.fbReveal,
      info: ICONS.fbInfo,
    };
    const icoHtml = `<span class="sg-fb-ico" aria-hidden="true">${iconMap[kind] || ICONS.fbInfo}</span>`;

    /* 音程模式两列结构 (.ifb-col) */
    const cols = fb.querySelectorAll(':scope > .ifb-col');
    mutatingSelf = true;
    try {
      if (cols.length >= 2) {
        const cleanCol = (col) => Array.from(col.children).map((div) => {
          const orig = (div.textContent || '').trim();
          const isReason = /^[❌⏰]/.test(orig);
          const clean = orig.replace(/^[❌⏰✔✘👁⚠\s]+/, '').trim();
          return `<div${isReason ? ' class="ifb-reason"' : ''}>${escapeHtml(clean)}</div>`;
        }).join('');
        fb.innerHTML =
          `<div class="sg-fb-card sg-fb-2col" data-kind="${kind}">` +
            icoHtml +
            `<div class="sg-fb-cols">` +
              `<div class="ifb-col ifb-left">${cleanCol(cols[0])}</div>` +
              `<div class="ifb-col ifb-right">${cleanCol(cols[1])}</div>` +
            `</div>` +
          `</div>`;
      } else {
        const cleaned = rawText
          .replace(/^[⏰✔✘❌👁⚠🎉\s]+/, '')
          .replace(/\s*[⏰✔✘❌👁⚠🎉]\s*/g, ' ')
          .trim();

        /* 拆出前导结论标签（如「时间到」「正确」「答错了」「全部找对」「没找全」「对了」），让视觉主次一目了然 */
        const leadRe = /^(时间到|全部找对|正确|答错了|没找全|对了)(?:[！!：:，,。·\s]+(.*))?$/;
        const m = cleaned.match(leadRe);
        let bodyHtml;
        if (m && m[2]) {
          bodyHtml =
            `<span class="sg-fb-body">` +
              `<span class="sg-fb-tag">${escapeHtml(m[1])}</span>` +
              `<span class="sg-fb-sep" aria-hidden="true">·</span>` +
              `<span class="sg-fb-msg">${escapeHtml(m[2].trim())}</span>` +
            `</span>`;
        } else if (m) {
          bodyHtml = `<span class="sg-fb-body"><span class="sg-fb-tag">${escapeHtml(m[1])}</span></span>`;
        } else {
          bodyHtml = `<span class="sg-fb-body"><span class="sg-fb-msg">${escapeHtml(cleaned)}</span></span>`;
        }

        const wrapCls = cleaned.length > 48 ? ' sg-fb-wrap' : '';
        fb.innerHTML = `<div class="sg-fb-card${wrapCls}" data-kind="${kind}">${icoHtml}${bodyHtml}</div>`;
      }
      fb.setAttribute('data-sg-fb-active', '1');
    } finally {
      mutatingSelf = false;
    }
  }

  function polishChordHintText() {
    const hint = document.getElementById('chordBoardHint');
    if (!hint) return;
    const t = hint.textContent || '';
    if (t.includes('按住拖动摆位')) {
      hint.textContent = '拖拽定位 · 右键画横按 · 点击已设横按移除';
    } else if (t.includes('这是题目给出的指法')) {
      hint.textContent = '题目指法只读展示 · 请在下方选择和弦名';
    }
  }

  function decorateAllStaticButtons() {
    ensureDockSpacers();

    /* —— Family B：特化功能控件 —— */
    renderEclipseButtons();
    renderHomeButton();
    decorateOrbitNav('#luthierNav', false);
    decorateOrbitNav('#posPlaySeg', true);
    decorateOrbitNav('#chordPlaySeg', true);
    decorateOrbitNav('#intervalPlaySeg', true);
    renderTelemetryCombo(document.getElementById('chordCombo'));
    renderTelemetryCombo(document.getElementById('intervalCombo'));
    renderPrismToggle();
    renderBarreControl();

    renderSoundCta(document.getElementById('btnListen'), '重听此音');
    renderSoundCta(document.getElementById('posListen'), '重听目标音');
    const cListen = document.getElementById('chordListen');
    if (cListen) {
      const raw = cListen.textContent || '';
      renderSoundCta(cListen, /试听和弦|^[\s🔊]*听/.test(raw) ? '试听和弦' : '扫弦试听');
    }
    renderSoundCta(document.getElementById('intervalListen'), '听起点音');

    ['btnMute', 'posMute', 'chordMute', 'intervalMute'].forEach((id) => {
      renderMuteControl(document.getElementById(id));
    });

    /* —— Family C：极简磨砂精工键 —— */
    renderMinimalKey(document.getElementById('btnSideDrawer'), 'panel', '数据');
    renderMinimalKey(document.getElementById('btnStats'), 'chart', '统计');
    renderMinimalKey(document.getElementById('btnSettings'), 'sliders', '设置');
    renderMinimalKey(document.getElementById('btnHelp'), 'book', '说明');

    renderMinimalKey(document.getElementById('homeResetAll'), 'undo', '重置记录');
    renderMinimalKey(document.getElementById('homeStats'), 'chart', '练习统计');
    renderMinimalKey(document.getElementById('homeResetCancel'), null, '取消');

    renderMinimalKey(document.getElementById('posClear'), 'undo', '清空重选', '⌫');
    renderMinimalKey(document.getElementById('chordClear'), 'undo', '清空指板', '⌫');
    renderMinimalKey(document.getElementById('intervalClear'), 'undo', '取消标记', '⌫');
    renderMinimalKey(document.getElementById('chordListenAnswer'), 'headphones', '听示范音');
    renderMinimalKey(document.getElementById('chordReveal'), 'eye', '揭晓指法');
    renderMinimalKey(document.getElementById('xdDemoBtn'), 'spark', '预览示例光谱');

    document.querySelectorAll('.modal-foot .btn:not(.primary)').forEach((b) => {
      renderMinimalKey(b, null, cleanRawText(b.textContent));
    });

    /* —— Family A：碎界星尘毛玻璃方块（主页模式卡 + 核心决策 CTA） —— */
    document.querySelectorAll('#homeView .home-opt').forEach((b) => decorateShatter(b));

    const startConfigs = [
      ['btnStartBig', '开始练习'],
      ['btnPosStart', '开始答题'],
      ['btnChordStart', '开始答题'],
      ['btnIntervalStart', '开始答题'],
    ];
    startConfigs.forEach(([id, lbl]) => {
      const b = document.getElementById(id);
      if (!b) return;
      b.dataset.sgPrimary = '1';
      setShatterButtonFace(b, 'play', lbl);
    });

    const submitConfigs = [
      ['posSubmit', '提交答案'],
      ['chordSubmit', '确认指法'],
      ['intervalSubmit', '提交答案'],
    ];
    submitConfigs.forEach(([id, lbl]) => {
      const b = document.getElementById(id);
      if (!b) return;
      b.dataset.sgSubmit = '1';
      setShatterButtonFace(b, 'check', lbl, 'Enter');
    });

    ['posNext', 'chordNext', 'intervalNext'].forEach((id) => {
      const b = document.getElementById(id);
      if (!b) return;
      b.dataset.sgNext = '1';
      setShatterButtonFace(b, 'next', cleanRawText(b.textContent) || '下一题', 'Enter');
    });
    const nextHint = document.getElementById('nextHint');
    if (nextHint) {
      decorateShatter(nextHint, { next: true });
    }

    const closeBtn = document.getElementById('xdCloseBtn');
    if (closeBtn) {
      closeBtn.dataset.sgPrimary = '1';
      setShatterButtonFace(closeBtn, 'close', '退出透视');
    }

    const resetConfirm = document.getElementById('homeResetConfirm');
    if (resetConfirm) decorateShatter(resetConfirm, { danger: true });

    document.querySelectorAll('.modal-foot .btn.primary').forEach((b) => {
      decorateShatter(b, { primary: true });
    });

    syncSubmitReadyStates();
    polishOptionHintText();
    polishChordHintText();
    ['feedback', 'posFeedback', 'chordFeedback', 'intervalFeedback'].forEach((id) => {
      decorateFeedbackElement(document.getElementById(id));
    });
    ['promptText', 'posNote', 'chordName', 'intervalTitle', 'chordPoolNote'].forEach((id) => {
      stripTitleEmoji(document.getElementById(id));
    });
  }

  /* ------------------------------------------------------------------
   *  7. 动态选项观测 + 全局自愈监听
   * ------------------------------------------------------------------ */
  const containerFxStamp = new WeakMap();

  function evaluateOptionOutcomeFX(container) {
    if (!container) return;
    const opts = Array.from(container.querySelectorAll('.opt, .chord-opt'));
    if (!opts.length) return;
    const okBtn = opts.find((b) => b.classList.contains('correct'));
    const badBtn = opts.find((b) => b.classList.contains('wrong'));
    if (!okBtn && !badBtn) {
      containerFxStamp.set(container, '');
      return;
    }

    const sig = (badBtn ? (badBtn.textContent || 'bad') : '') + '|' + (okBtn ? (okBtn.textContent || 'ok') : '');
    if (containerFxStamp.get(container) === sig) return;
    containerFxStamp.set(container, sig);

    if (badBtn && okBtn) {
      spawnClickBurst(badBtn, null, ['#FF6B68', '#FFB4B0', '#F4C478']);
      requestAnimationFrame(() => {
        shootCorrectionArc(badBtn, okBtn);
        setTimeout(() => {
          if (okBtn.isConnected) spawnClickBurst(okBtn, null, ['#44DF9E', '#B8FFE4', '#F4C478']);
        }, 230);
      });
    } else if (okBtn && !badBtn) {
      spawnClickBurst(okBtn, null, ['#44DF9E', '#B8FFE4', '#F4C478']);
      triggerDominoRipple(container, okBtn);
    } else if (badBtn && !okBtn) {
      spawnClickBurst(badBtn, null, ['#FF6B68', '#FFB4B0', '#F4C478']);
    }
  }

  function bindDynamicObservers() {
    /* 1) 日食主题按钮与 luthier.js View Transitions 同步（确保新快照截取前按钮态已刷新） */
    window.addEventListener('luthier:theme-sync', () => {
      renderEclipseButtons();
    });
    let prevNightState = document.body.classList.contains('theme-night');
    new MutationObserver(() => {
      const nowNight = document.body.classList.contains('theme-night');
      if (nowNight !== prevNightState) {
        prevNightState = nowNight;
        renderEclipseButtons();
      }
    }).observe(document.body, {
      attributes: true,
      attributeFilter: ['class'],
    });

    /* 2) 三大选项容器 */
    ['options', 'chordOptions', 'intervalOptions'].forEach((id) => {
      const box = document.getElementById(id);
      if (!box) return;
      box.querySelectorAll('.opt, .chord-opt').forEach((b) => decorateShatter(b, { crack: true }));
      evaluateOptionOutcomeFX(box);

      const obs = new MutationObserver((mutations) => {
        if (mutatingSelf) return;
        let needDecorate = false;
        let needOutcome = false;
        for (const m of mutations) {
          if (m.type === 'childList') {
            for (const n of m.addedNodes) {
              if (n.nodeType === 1 && (n.classList.contains('opt') || n.classList.contains('chord-opt'))) {
                needDecorate = true;
                needOutcome = true;
              }
            }
          } else if (m.type === 'attributes' && m.attributeName === 'class') {
            const t = m.target;
            if (t && t.nodeType === 1 && (t.classList.contains('opt') || t.classList.contains('chord-opt'))) {
              if (t.classList.contains('correct') || t.classList.contains('wrong')) needOutcome = true;
              if (!t.querySelector(':scope > .sg-plate')) needDecorate = true;
            }
          }
        }
        if (needDecorate) box.querySelectorAll('.opt, .chord-opt').forEach((b) => decorateShatter(b, { crack: true }));
        if (needOutcome) evaluateOptionOutcomeFX(box);
      });
      obs.observe(box, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    });

    /* 3) 提交按钮翡翠就绪态同步 */
    ['posSubmit', 'chordSubmit', 'intervalSubmit'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      new MutationObserver(syncSubmitReadyStates).observe(el, {
        attributes: true,
        attributeFilter: ['disabled', 'class'],
      });
    });

    /* 4) 静音按钮 class.muted 变化同步 */
    ['btnMute', 'posMute', 'chordMute', 'intervalMute'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      new MutationObserver(() => {
        if (mutatingSelf) return;
        renderMuteControl(el);
      }).observe(el, { attributes: true, attributeFilter: ['class'] });
    });

    /* 5) 全局自愈：捕获 app.js 对任意按钮的 textContent 改写与 luthier.js 延迟注入节点 */
    const appRoot = document.querySelector('.app');
    if (appRoot) {
      const rehydrateObs = new MutationObserver((mutations) => {
        if (mutatingSelf) return;
        for (const m of mutations) {
          if (m.type !== 'childList') continue;
          const t = m.target;
          /* O(1) 跳过全部指板 SVG 内部节点变动（X-Ray 格、星芒、音孔环等），绝不拖累帧率 */
          if (!t || t.nodeType !== 1 || t instanceof SVGElement) continue;
          if (t.id === 'feedback' || t.id === 'posFeedback' || t.id === 'chordFeedback' || t.id === 'intervalFeedback') {
            decorateFeedbackElement(t);
            continue;
          }
          if (t.id === 'promptText' || t.id === 'posNote' || t.id === 'chordName' || t.id === 'intervalTitle' || t.id === 'chordPoolNote') {
            stripTitleEmoji(t);
            continue;
          }
          if (t.id === 'chordCombo' || t.id === 'intervalCombo') {
            renderTelemetryCombo(t);
            continue;
          }
          if (t.id === 'optionHint') {
            polishOptionHintText();
            continue;
          }
          if (t.id === 'chordBoardHint') {
            polishChordHintText();
            continue;
          }
          if (t.tagName === 'BUTTON') normalizeMutatedButton(t);
          for (const n of m.addedNodes) {
            if (n.nodeType !== 1 || n instanceof SVGElement) continue;
            if (n.id === 'btnXRayToggle') renderPrismToggle();
            if (n.id === 'xrayDock') {
              const cb = n.querySelector('#xdCloseBtn');
              if (cb) { cb.dataset.sgPrimary = '1'; setShatterButtonFace(cb, 'close', '退出透视'); }
              renderMinimalKey(n.querySelector('#xdDemoBtn'), 'spark', '预览示例光谱');
            }
          }
        }
      });
      rehydrateObs.observe(appRoot, { childList: true, subtree: true });
    }

    window.addEventListener('luthier:intro-settled', () => {
      requestAnimationFrame(() => {
        document.querySelectorAll('.sg-btn').forEach(syncRimPath);
        orbitNavs.forEach((nav) => syncOrbitBead(nav, true));
      });
    });

    const poolNote = document.getElementById('chordPoolNote');
    if (poolNote) {
      new MutationObserver(() => {
        if (!mutatingSelf) stripTitleEmoji(poolNote);
      }).observe(poolNote, { childList: true, subtree: true });
    }
  }

  /* ------------------------------------------------------------------
   *  8. 全局单委托：碎界方块 3D 微倾 + 星海视差 + 点击爆裂
   * ------------------------------------------------------------------ */
  function bindGlobalPointerFX() {
    let lastTilted = null;
    let lastRect = null;
    let moveRaf = 0;
    let pendingTarget = null;
    let pendingX = 0;
    let pendingY = 0;

    const clearTilt = (el) => {
      if (!el) return;
      el.style.removeProperty('--rx');
      el.style.removeProperty('--ry');
      el.style.removeProperty('--px');
      el.style.removeProperty('--py');
    };

    const flushPointerTilt = () => {
      moveRaf = 0;
      const btn = pendingTarget && pendingTarget.closest ? pendingTarget.closest('.sg-btn') : null;
      const valid = btn && !btn.disabled ? btn : null;
      if (lastTilted && lastTilted !== valid) {
        clearTilt(lastTilted);
        lastTilted = null;
        lastRect = null;
      }
      if (!valid) return;
      if (lastTilted !== valid || !lastRect) {
        lastTilted = valid;
        lastRect = valid.getBoundingClientRect();
      }
      const r = lastRect;
      if (!r || !r.width || !r.height) return;
      const nx = Math.max(0, Math.min(1, (pendingX - r.left) / r.width));
      const ny = Math.max(0, Math.min(1, (pendingY - r.top) / r.height));
      valid.style.setProperty('--rx', ((0.5 - ny) * 7.5).toFixed(2) + 'deg');
      valid.style.setProperty('--ry', ((nx - 0.5) * 8.5).toFixed(2) + 'deg');
      valid.style.setProperty('--px', ((0.5 - nx) * 7.5).toFixed(1) + 'px');
      valid.style.setProperty('--py', ((0.5 - ny) * 5.5).toFixed(1) + 'px');
    };

    document.addEventListener('pointermove', (e) => {
      if (REDUCED_MOTION() || NO_HOVER()
        || document.body.classList.contains('intro-running')
        || document.body.classList.contains('theme-transitioning')) return;
      if (document.body.classList.contains('modal-open')
        && !(e.target && e.target.closest && e.target.closest('.modal-foot'))) {
        if (lastTilted) { clearTilt(lastTilted); lastTilted = null; lastRect = null; }
        return;
      }
      pendingTarget = e.target;
      pendingX = e.clientX;
      pendingY = e.clientY;
      if (!moveRaf) moveRaf = requestAnimationFrame(flushPointerTilt);
    }, { passive: true });

    document.addEventListener('pointerleave', () => {
      if (moveRaf) { cancelAnimationFrame(moveRaf); moveRaf = 0; }
      if (lastTilted) { clearTilt(lastTilted); lastTilted = null; lastRect = null; }
    });

    window.addEventListener('scroll', () => { lastRect = null; }, { passive: true });

    document.addEventListener('click', (e) => {
      const btn = e.target && e.target.closest ? e.target.closest('.sg-btn') : null;
      if (!btn || btn.disabled) return;
      const isOption = btn.classList.contains('opt') || btn.classList.contains('chord-opt');
      if (isOption) return;
      const palette = btn.classList.contains('sg-ready')
        ? ['#44DF9E', '#B8FFE4', '#F4C478']
        : (btn.classList.contains('sg-danger') ? ['#FF6B68', '#FFB4B0', '#F4C478'] : null);
      spawnClickBurst(btn, e, palette);
    }, { passive: true });

    window.addEventListener('resize', () => {
      lastRect = null;
      document.querySelectorAll('.sg-btn').forEach(syncRimPath);
      orbitNavs.forEach((nav) => syncOrbitBead(nav, true));
    }, { passive: true });
  }

  /* ------------------------------------------------------------------
   *  9. 启动入口
   * ------------------------------------------------------------------ */
  function boot() {
    ensureArcOverlay();
    decorateAllStaticButtons();
    bindDynamicObservers();
    bindGlobalPointerFX();

    document.querySelectorAll('.sg-btn').forEach(syncRimPath);
    requestAnimationFrame(() => {
      document.querySelectorAll('.sg-btn').forEach(syncRimPath);
      if (typeof window.__revealAppFromBoot === 'function') window.__revealAppFromBoot();
    });

    setTimeout(() => {
      decorateAllStaticButtons();
      document.querySelectorAll('.sg-btn').forEach(syncRimPath);
    }, 180);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
