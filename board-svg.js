/* ============================================================================
 *  SVG 真实木吉他指板舞台（Luthier 版）
 *
 *  画面来自 assets/guitar/board.svg —— 由用户原图
 *  guitar-build/guitar-3000-coloured.svg 完整横置 (-90°) 生成：
 *  保留真实木纹箱体、三层包边、14 品琴肩、背带钉、21 品乌木指板、五环玫瑰音孔、
 *  泪滴护板与贯通六弦。
 *
 *  坐标契约与原版严格同源（实测最大偏差 0.12px），
 *  额外提供：
 *    1) 实琴推轨镜头（0-5 特写 / 0-12+音孔全景 / 高把位特写）平滑 viewBox 过渡
 *    2) 真实五环音孔内嵌声腔 HUD（活倒计时弧环 / X-Ray 掌握度环 / 点击重播声波）
 *    3) 物理阻尼驻波弦颤（60fps 真实高频起振并渐隐入音孔）
 *    4) 指板 X-Ray 记忆光谱层（贴合实测品格与斜弦，渲染于真实六弦之下）
 * ========================================================================== */

const BOARD = {
  url: 'assets/guitar/board.svg',
  /* 黄金大指板默认 viewBox：0–12 品铺满 81% 屏宽，指板高度放大至 ~195px，
     左右琴头、木纹琴肩与音孔仍作为无框活背景自然向外延展 */
  viewBox: { x: 945, y: 1320, w: 2220, h: 580 },
  /* 桌面五档全宽无框推轨镜头（整琴始终 overflow: visible 自然延展至视口边缘，绝不拦腰截断）：
       mid (5-12) 与 highFocus (12-21) 的 viewBox 纵向完整包容品号 y=1862，杜绝品号落入下方选项栏 */
  cameras: {
    open:      { x: 945,  y: 1385, w: 1480, h: 387 }, // 0–5 开放把位特写
    stage:     { x: 945,  y: 1320, w: 2220, h: 580 }, // 0–12 黄金大指板（默认）
    mid:       { x: 1510, y: 1438, w: 1680, h: 440 }, // 5–12 中把位全宽特写（与全琴同纵横比，品号稳落指板下缘）
    highFocus: { x: 2475, y: 1434, w: 1700, h: 446 }, // 12–21 高把位特写 + 完整五环音孔计时（同纵横比零跳动）
    high:      { x: 950,  y: 1190, w: 3180, h: 831 }, // 全琴 + 完整五环音孔 + 0–21 全景
  },
  /* 移动端（<= 760px）紧凑焦段：全宽自然延展至手机屏边缘，消除拉扁畸变并包容品号 */
  mobileCameras: {
    open:      { x: 950,  y: 1418, w: 1020, h: 460 },
    stage:     { x: 950,  y: 1365, w: 1920, h: 530 },
    mid:       { x: 1625, y: 1418, w: 1220, h: 468 },
    highFocus: { x: 2585, y: 1418, w: 990,  h: 468 },
    high:      { x: 950,  y: 1250, w: 2660, h: 695 },
  },
  soundhole: { cx: 3799.12, cy: 1610.95, rOuter: 367, rInner: 267, rArc: 216 },
  contentRatio: 1.0,

  /* 品丝线 viewBox x（逐像素实测值，与 guitar-3000-coloured.svg 严格对齐） */
  fretX: [
    967.0, 1159.1, 1356.6, 1528.5, 1696.4, 1865.7, 2014.8,
    2158.5, 2291.5, 2420.4, 2538.7, 2655.5, 2757.6, 2862.4,
    2956.4, 3049.1, 3135.1, 3217.0, 3292.2, 3363.4, 3429.3,
    3487.0, 3537.5,
  ],
  maxFretSupported: 21,
  stringY: { 1: 1502.6, 2: 1549.2, 3: 1590.4, 4: 1631.2, 5: 1672.7, 6: 1719.1 },

  /* 六弦中心线最小二乘拟合：y = a + b·x（残差 < 0.2） */
  stringLine: {
    1: { a: 1518.049, b: -0.015939 },
    2: { a: 1559.409, b: -0.010575 },
    3: { a: 1594.610, b: -0.004377 },
    4: { a: 1626.685, b: 0.004674 },
    5: { a: 1662.376, b: 0.010640 },
    6: { a: 1703.542, b: 0.016092 },
  },
  strings: [1, 2, 3, 4, 5, 6],

  faceX0: 958.5,
  faceY0: 1486,
  faceY1: 1736,
  nutW: 30,
  minFret: 0,
  maxFret: 12,
  minH: 210,
  mobileMinH: 148,
};

const boardView = { minFret: 0, maxFret: 12 };

function stringYAt(s, x) {
  const L = BOARD.stringLine[s];
  if (!L) return BOARD.stringY[s] || 0;
  return L.a + L.b * x;
}

const boardSource = { dark: null, warm: null, error: null };

const STAGE_DEF_IDS = [
  'bodyWood', 'spruceGrain', 'bodySheen', 'rosewoodBoard', 'rosewoodGrain',
  'metalFret', 'boneNut', 'pearlInlay', 'soundholeDeep', 'tortoiseGuard',
  'ebonyBridge', 'chromeTuner', 'tunerStem', 'tunerPost', 'strapChrome', 'strapStem', 'strapFelt', 'strapShadow',
];

const boardSvg = {
  loaded: false,
  degraded: false,
  error: null,
  views: {},
  _vibRaf: null,
  _activeVibs: [],
  _camAnims: {},

  _desiredTheme() {
    /* 仅由暗夜/暖木主题决定挂载哪套整琴 SVG；临时 X-Ray 透视由纯 GPU 样式压暗，绝不重建 200KB SVG DOM */
    return document.body.classList.contains('theme-night') ? 'dark' : 'warm';
  },

  async _ensureSources() {
    if (boardSource.dark === null) {
      if (typeof BOARD_SVG_SOURCE === 'string' && BOARD_SVG_SOURCE) {
        boardSource.dark = BOARD_SVG_SOURCE;
      } else {
        const res = await fetch(BOARD.url, { cache: 'force-cache' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        boardSource.dark = await res.text();
      }
    }
    if (boardSource.warm === null) {
      if (typeof BOARD_SVG_SOURCE_WARM === 'string' && BOARD_SVG_SOURCE_WARM) {
        boardSource.warm = BOARD_SVG_SOURCE_WARM;
      } else {
        try {
          const res = await fetch('assets/guitar/board-warm.svg', { cache: 'force-cache' });
          boardSource.warm = res.ok ? await res.text() : boardSource.dark;
        } catch (e) {
          boardSource.warm = boardSource.dark;
        }
      }
    }
  },

  /** 构建某个主题下的 <defs> 与 <g class="board-guitar-root">（含 2.5D 侧壁、悬空弦影、X-Ray 挂载槽） */
  _buildThemedGuitar(theme, id, existingXRay) {
    const ns = 'http://www.w3.org/2000/svg';
    const raw = (theme === 'warm' && boardSource.warm) ? boardSource.warm : boardSource.dark;
    const doc = new DOMParser().parseFromString(raw, 'image/svg+xml');
    if (doc.querySelector('parsererror')) throw new Error('SVG 解析失败');
    const tmpSvg = document.importNode(doc.documentElement, true);

    const isWarm = theme === 'warm';
    this._setupDefs(tmpSvg, id, isWarm);

    const horiz = tmpSvg.querySelector('#horiz');
    let stringsWrap = null;
    let stringNodes = [];
    if (horiz) {
      const depthGroup = this._buildExtrudedDepth(horiz, id, isWarm);
      if (depthGroup) horiz.insertBefore(depthGroup, horiz.firstChild);

      /* 材质写实精修：有机玫瑰木纤维+指板弧面受光+象牙包边立体倒角+品丝/琴枕羽化柔影 */
      this._enhanceRealismMaterials(horiz, id, isWarm);

      /* 用纤细柱面金属真弦替换原 SVG 里的粗扁双影色带，并生成贴合弦高的单层悬空柔影 */
      const builtStrings = this._buildRealisticStrings(horiz, id, isWarm);
      stringsWrap = builtStrings.stringsWrap;
      stringNodes = builtStrings.stringNodes;
      if (builtStrings.shadowGroup) horiz.appendChild(builtStrings.shadowGroup);
      horiz.appendChild(stringsWrap);
    }

    /* 清理多余重复 id，防止 4 个 SVG 在同文档里冲突 */
    tmpSvg.querySelectorAll('[id]').forEach((el) => {
      const eid = el.getAttribute('id');
      if (!eid) return;
      if (eid.endsWith('_' + id)) return;
      if (eid === 'horiz' || eid === 'guitarRoot' || eid === 'boardDefs') {
        el.setAttribute('data-role', eid);
        el.removeAttribute('id');
      } else {
        el.removeAttribute('id');
      }
    });

    const guitarRoot = tmpSvg.querySelector('[data-role="guitarRoot"]');
    if (guitarRoot) guitarRoot.setAttribute('class', 'board-guitar-root');

    /* 在六弦正下方插入：2.5D 琴颈下侧实木斜棱 + X-Ray 光谱层（保留精修 SVG 原生牛骨琴枕与金属品丝投影） */
    const xrayLayer = existingXRay === false
      ? null
      : (existingXRay || document.createElementNS(ns, 'g'));
    if (xrayLayer && !existingXRay) xrayLayer.setAttribute('class', 'board-xray-layer');
    let xrayWrap = null;
    if (horiz && stringsWrap) {
      const neckBevel = this._buildNeckSideBevel(id);
      xrayWrap = document.createElementNS(ns, 'g');
      xrayWrap.setAttribute('transform', 'rotate(90 1491.72 1611.5)');
      if (xrayLayer) xrayWrap.appendChild(xrayLayer);
      const beforeStrings = horiz.querySelector('.board-string-shadows') || stringsWrap;
      horiz.insertBefore(neckBevel, beforeStrings);
      horiz.insertBefore(xrayWrap, beforeStrings);
    }

    const defs = tmpSvg.querySelector('defs');
    return { defs, guitarRoot, xrayLayer, xrayWrap, stringNodes };
  },

  /* ---------------------------------------------------------------- */
  /* 载入：给四个容器各装一份双主题大师写实横置整琴 SVG + 2.5D 叠加系统      */
  /* ---------------------------------------------------------------- */
  async load(ids = ['fretboard', 'posFretboard', 'chordFretboard', 'intervalFretboard']) {
    try {
      await this._ensureSources();
      const ns = 'http://www.w3.org/2000/svg';
      const theme = this._desiredTheme();

      ids.forEach((id) => {
        const host = document.getElementById(id);
        if (!host) return;
        host.textContent = '';

        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('preserveAspectRatio', 'none');
        svg.setAttribute('class', 'board-svg');
        svg.setAttribute('viewBox', `${BOARD.viewBox.x} ${BOARD.viewBox.y} ${BOARD.viewBox.w} ${BOARD.viewBox.h}`);

        const built = this._buildThemedGuitar(theme, id, null);
        if (built.defs) svg.appendChild(built.defs);
        if (built.guitarRoot) svg.appendChild(built.guitarRoot);

        /* 品格数字标尺 (0, 3, 5, 7, 9, 12) */
        const fretNumLayer = this._buildFretNums();
        svg.appendChild(fretNumLayer);

        /* 真实五环音孔声腔 HUD */
        const shHud = this._buildSoundholeHud(id);
        svg.appendChild(shHud.group);

        /* 物理弦颤后备层（默认由 luthierFx 2.5D Canvas 接管） */
        const vibLayer = document.createElementNS(ns, 'g');
        vibLayer.setAttribute('class', 'board-vib-layer');
        svg.appendChild(vibLayer);

        /* 交互叠加层（marks / picks / hover / question 始终置顶） */
        const layer = document.createElementNS(ns, 'g');
        layer.setAttribute('class', 'board-overlay');
        svg.appendChild(layer);

        host.appendChild(svg);

        /* 同坐标 2.5D Canvas 星阵、物理行波与延音流光倒计时层 */
        const fxCanvas = document.createElement('canvas');
        fxCanvas.className = 'board-fx-canvas';
        fxCanvas.setAttribute('aria-hidden', 'true');
        host.appendChild(fxCanvas);

        const gutter = this._ensureStringGutter(host);

        this.views[id] = {
          host,
          svg,
          fxCanvas,
          overlay: layer,
          xrayLayer: built.xrayLayer,
          xrayWrap: built.xrayWrap,
          vibLayer,
          fretNumLayer,
          shHud,
          gutter,
          defsNode: built.defs,
          guitarRoot: built.guitarRoot,
          stringNodes: built.stringNodes || [],
          mountedTheme: theme,
          _themeCache: {
            [theme]: {
              defs: built.defs,
              guitarRoot: built.guitarRoot,
              xrayWrap: built.xrayWrap,
              stringNodes: built.stringNodes || [],
            },
          },
          minFret: boardView.minFret || 0,
          maxFret: boardView.maxFret,
          camPreset: 'stage',
          vb: Object.assign({}, BOARD.viewBox),
        };
        this._syncGutterPositions(this.views[id]);
      });

      this.loaded = true;
      this.degraded = false;
      this._scheduleIdlePrewarm(ids);
      return true;
    } catch (e) {
      this.error = (e && e.message) || String(e);
      this.degraded = true;
      ids.forEach((id) => {
        const host = document.getElementById(id);
        if (!host) return;
        host.textContent = '';
        const img = document.createElement('img');
        img.src = BOARD.url;
        img.alt = '吉他指板';
        img.className = 'board-img';
        host.appendChild(img);
      });
      this.loaded = true;
      return true;
    }
  },

  /* 取消 SVG filter 高斯模糊；批量去重全部 12 项大师写实材质 ID，并按暗夜/暖木特化 2.5D 实木侧壁色板 */
  _setupDefs(svg, id, isWarm = false) {
    const ns = 'http://www.w3.org/2000/svg';
    let defs = svg.querySelector('defs');
    if (!defs) {
      defs = document.createElementNS(ns, 'defs');
      svg.insertBefore(defs, svg.firstChild);
    }

    /* 1) 把精修 SVG 中全部 12 个材质 ID 按当前 SVG 实例去重，杜绝隐藏视图间渐变/木纹引用冲突 */
    STAGE_DEF_IDS.forEach((did) => {
      const node = defs.querySelector('#' + did);
      if (node) node.setAttribute('id', `${did}_${id}`);
    });
    const urlRe = new RegExp(`url\\(#(${STAGE_DEF_IDS.join('|')})\\)`, 'g');
    svg.querySelectorAll('[style*="url(#"], [fill*="url(#"]').forEach((el) => {
      const st = el.getAttribute('style');
      if (st && st.indexOf('url(#') >= 0) {
        el.setAttribute('style', st.replace(urlRe, (_, name) => `url(#${name}_${id})`));
      }
      const fl = el.getAttribute('fill');
      if (fl && fl.indexOf('url(#') >= 0) {
        el.setAttribute('fill', fl.replace(urlRe, (_, name) => `url(#${name}_${id})`));
      }
    });

    /* 1.5) 用有机玫瑰木曲线纤维 + 细密木导管纹理升级 rosewoodGrain，放大到 0–12 品依然具备实拍木纹质感 */
    const rwPat = defs.querySelector(`#rosewoodGrain_${id}`);
    if (rwPat) {
      rwPat.setAttribute('width', '128');
      rwPat.setAttribute('height', '320');
      rwPat.textContent = '';
      let seed = 42;
      const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
      let patHtml = '';
      for (let i = 0; i < 20; i++) {
        const x = (rand() * 128).toFixed(1);
        const cp1 = (+x + (rand() - 0.5) * 9).toFixed(1);
        const cp2 = (+x + (rand() - 0.5) * 9).toFixed(1);
        const a = (0.07 + rand() * 0.14).toFixed(3);
        const darkFiber = rand() > 0.42;
        const col = darkFiber
          ? (isWarm ? '#241007' : '#090402')
          : (isWarm ? '#b97b4c' : '#85522f');
        const sw = (0.85 + rand() * 2.0).toFixed(2);
        patHtml += `<path d="M ${x},0 C ${cp1},106 ${cp2},214 ${x},320" fill="none" stroke="${col}" stroke-opacity="${a}" stroke-width="${sw}"/>`;
      }
      for (let i = 0; i < 32; i++) {
        const px = (rand() * 126).toFixed(1);
        const py = (rand() * 300).toFixed(1);
        const ph = (12 + rand() * 28).toFixed(1);
        const pa = (0.14 + rand() * 0.20).toFixed(3);
        patHtml += `<rect x="${px}" y="${py}" width="1.45" height="${ph}" fill="${isWarm ? '#200e06' : '#060301'}" fill-opacity="${pa}"/>`;
      }
      const pTmp = new DOMParser().parseFromString(`<svg xmlns="${ns}">${patHtml}</svg>`, 'image/svg+xml');
      Array.from(pTmp.documentElement.childNodes).forEach((n) => {
        if (n.nodeType === 1) rwPat.appendChild(document.importNode(n, true));
      });
    }

    const neckStops = isWarm
      ? '<stop offset="0%" stop-color="#9A653E"/><stop offset="45%" stop-color="#6B4124"/><stop offset="100%" stop-color="#3E2212"/>'
      : '<stop offset="0%" stop-color="#5A3720"/><stop offset="45%" stop-color="#311C10"/><stop offset="100%" stop-color="#140A04"/>';
    const bodyStops = isWarm
      ? '<stop offset="0%" stop-color="#A36638"/><stop offset="52%" stop-color="#7B4823"/><stop offset="100%" stop-color="#4F2C14"/>'
      : '<stop offset="0%" stop-color="#4D2C16"/><stop offset="52%" stop-color="#2D180A"/><stop offset="100%" stop-color="#140A04"/>';
    const radiusStops = isWarm
      ? '<stop offset="0%" stop-color="#241006" stop-opacity="0.34"/><stop offset="22%" stop-color="#241006" stop-opacity="0.06"/><stop offset="52%" stop-color="#FFF2D6" stop-opacity="0.14"/><stop offset="76%" stop-color="#241006" stop-opacity="0.06"/><stop offset="100%" stop-color="#241006" stop-opacity="0.28"/>'
      : '<stop offset="0%" stop-color="#000000" stop-opacity="0.54"/><stop offset="22%" stop-color="#000000" stop-opacity="0.10"/><stop offset="52%" stop-color="#FFE4BE" stop-opacity="0.08"/><stop offset="76%" stop-color="#000000" stop-opacity="0.08"/><stop offset="100%" stop-color="#000000" stop-opacity="0.44"/>';
    const bindStops = isWarm
      ? '<stop offset="0%" stop-color="#C8AE86"/><stop offset="16%" stop-color="#F8ECDA"/><stop offset="50%" stop-color="#EAD8B8"/><stop offset="84%" stop-color="#FBF3E4"/><stop offset="100%" stop-color="#B3956C"/>'
      : '<stop offset="0%" stop-color="#9D8563"/><stop offset="16%" stop-color="#E8D7BA"/><stop offset="50%" stop-color="#D6C29F"/><stop offset="84%" stop-color="#EFE0C6"/><stop offset="100%" stop-color="#8A7352"/>';
    const fretShCol = isWarm ? '#2A1408' : '#000000';
    const fretShOp = isWarm ? '0.44' : '0.62';
    const nutShOp = isWarm ? '0.50' : '0.72';

    const extra = `
      <linearGradient id="targetGrad_${id}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#F2994A"/>
        <stop offset="100%" stop-color="#C9591E"/>
      </linearGradient>
      <linearGradient id="waveGrad_${id}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#FAD49B" stop-opacity="0.08"/>
        <stop offset="14%" stop-color="#FCE0AF" stop-opacity="0.96"/>
        <stop offset="76%" stop-color="#E8943F" stop-opacity="0.72"/>
        <stop offset="100%" stop-color="#E8943F" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="cavityWarm_${id}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#281A12" stop-opacity="0.92"/>
        <stop offset="68%" stop-color="#302016" stop-opacity="0.84"/>
        <stop offset="92%" stop-color="#3A271B" stop-opacity="0.42"/>
        <stop offset="100%" stop-color="#3A271B" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="cavityNight_${id}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#0D1310" stop-opacity="0.94"/>
        <stop offset="68%" stop-color="#111714" stop-opacity="0.88"/>
        <stop offset="92%" stop-color="#161B18" stop-opacity="0.48"/>
        <stop offset="100%" stop-color="#161B18" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="rosewoodRadius_${id}" x1="0%" y1="0%" x2="100%" y2="0%">${radiusStops}</linearGradient>
      <linearGradient id="bindingBevel_${id}" x1="0%" y1="0%" x2="100%" y2="0%">${bindStops}</linearGradient>
      <linearGradient id="fretShadowGrad_${id}" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="${fretShCol}" stop-opacity="${fretShOp}"/>
        <stop offset="45%" stop-color="${fretShCol}" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="${fretShCol}" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="nutShadowGrad_${id}" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="${fretShCol}" stop-opacity="${nutShOp}"/>
        <stop offset="48%" stop-color="${fretShCol}" stop-opacity="0.26"/>
        <stop offset="100%" stop-color="${fretShCol}" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="bodyStudioShade_${id}" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#090503" stop-opacity="${isWarm ? '0.06' : '0.34'}"/>
        <stop offset="28%" stop-color="#090503" stop-opacity="${isWarm ? '0.02' : '0.16'}"/>
        <stop offset="68%" stop-color="#000000" stop-opacity="0"/>
        <stop offset="100%" stop-color="#090503" stop-opacity="${isWarm ? '0.05' : '0.26'}"/>
      </linearGradient>
      <linearGradient id="neckSideGrad_${id}" x1="0" y1="0" x2="0" y2="1">${neckStops}</linearGradient>
      <linearGradient id="bodySideGrad_${id}" x1="0" y1="0" x2="1" y2="1">${bodyStops}</linearGradient>
      <mask id="stringMask_${id}">
        <rect x="-600" y="-600" width="4200" height="7200" fill="white"/>
        <circle cx="1504.8" cy="3918.9" r="218" fill="rgb(68,68,68)"/>
      </mask>
    `;
    const tmp = new DOMParser().parseFromString(`<svg xmlns="${ns}"><defs>${extra}</defs></svg>`, 'image/svg+xml');
    Array.from(tmp.documentElement.firstChild.childNodes).forEach((node) => {
      if (node.nodeType === 1) defs.appendChild(document.importNode(node, true));
    });
  },

  /* 2.5D 实体木器侧壁厚度：双主题特化色板（暗夜深胡桃 vs 暖木印度红棕） */
  _buildExtrudedDepth(horiz, id, isWarm = false) {
    const ns = 'http://www.w3.org/2000/svg';
    const bodyP = horiz.querySelector('#path17');
    const neckP = horiz.querySelector('#path3');
    const headP = horiz.querySelector('#path2');
    if (!bodyP && !neckP) return null;

    const wrap = document.createElementNS(ns, 'g');
    wrap.setAttribute('class', 'board-depth-extrusion');

    const clonePath = (src, fill, opacity) => {
      if (!src) return null;
      const g = document.createElementNS(ns, 'g');
      const pTf = src.parentElement && src.parentElement.getAttribute('transform');
      if (pTf) g.setAttribute('transform', pTf);
      const c = src.cloneNode(false);
      c.removeAttribute('id');
      c.removeAttribute('style');
      c.setAttribute('fill', fill);
      if (opacity !== undefined) c.setAttribute('opacity', String(opacity));
      c.setAttribute('stroke', 'none');
      g.appendChild(c);
      return g;
    };

    const shadowG = document.createElementNS(ns, 'g');
    shadowG.setAttribute('class', 'board-contact-shadow');
    shadowG.setAttribute('transform', 'translate(-56, 10)');
    [bodyP, neckP, headP].forEach((p) => {
      const n = clonePath(p, isWarm ? '#4A2B12' : '#000000', isWarm ? 0.16 : 0.44);
      if (n) shadowG.appendChild(n);
    });
    wrap.appendChild(shadowG);

    if (bodyP) {
      const bodyLayers = isWarm
        ? [
            { dy: 38, dx: 6, fill: '#573117' },
            { dy: 25, dx: 4, fill: '#7B4823' },
            { dy: 12, dx: 2, fill: `url(#bodySideGrad_${id})` },
          ]
        : [
            { dy: 38, dx: 6, fill: '#190C05' },
            { dy: 25, dx: 4, fill: '#331B0C' },
            { dy: 12, dx: 2, fill: `url(#bodySideGrad_${id})` },
          ];
      bodyLayers.forEach((layer) => {
        const lg = document.createElementNS(ns, 'g');
        lg.setAttribute('transform', `translate(${-layer.dy}, ${layer.dx})`);
        const n = clonePath(bodyP, layer.fill, 1);
        if (n) { lg.appendChild(n); wrap.appendChild(lg); }
      });
    }

    if (neckP || headP) {
      const neckLayers = isWarm
        ? [
            { dy: 24, dx: 3, fill: '#4A2914' },
            { dy: 13, dx: 1.5, fill: '#7C4B2A' },
          ]
        : [
            { dy: 24, dx: 3, fill: '#1A0E06' },
            { dy: 13, dx: 1.5, fill: '#472A16' },
          ];
      neckLayers.forEach((layer) => {
        const lg = document.createElementNS(ns, 'g');
        lg.setAttribute('transform', `translate(${-layer.dy}, ${layer.dx})`);
        [neckP, headP].forEach((p) => {
          const n = clonePath(p, layer.fill, 1);
          if (n) lg.appendChild(n);
        });
        wrap.appendChild(lg);
      });
    }

    return wrap;
  },

  /* 2.5D 琴颈下缘实木斜边棱线（紧贴乌木/玫瑰木指板下包边，比例克制如实琴侧壁） */
  _buildNeckSideBevel(id) {
    const ns = 'http://www.w3.org/2000/svg';
    const wrap = document.createElementNS(ns, 'g');
    wrap.setAttribute('class', 'board-neck-bevel');
    wrap.setAttribute('transform', 'rotate(90 1491.72 1611.5)');

    const side = document.createElementNS(ns, 'polygon');
    side.setAttribute('points', '958,1737 2986,1767 3512,1776 3512,1794 2986,1786 958,1756');
    side.setAttribute('fill', `url(#neckSideGrad_${id})`);
    wrap.appendChild(side);

    const ridge = document.createElementNS(ns, 'polyline');
    ridge.setAttribute('points', '958,1755 2986,1785 3512,1793');
    ridge.setAttribute('fill', 'none');
    ridge.setAttribute('stroke', 'rgba(14, 6, 2, 0.62)');
    ridge.setAttribute('stroke-width', '3.2');
    wrap.appendChild(ridge);
    return wrap;
  },

  /* 材质写实精修：指板弧面 3D 柔光 + 象牙包边立体倒角 + 羽化品丝/琴枕投影 + 暗夜箱体聚光衰减 */
  _enhanceRealismMaterials(horiz, id, isWarm = false) {
    const ns = 'http://www.w3.org/2000/svg';

    /* 1) 指板 12" 柱面弧度受光（让指板产生真实的微凸立体感） */
    const g3 = horiz.querySelector('#g3');
    const path3 = horiz.querySelector('#path3');
    const bindingBoard = horiz.querySelector('#binding-board');
    if (g3 && path3) {
      const radiusPath = path3.cloneNode(false);
      radiusPath.removeAttribute('id');
      radiusPath.setAttribute('class', 'board-radius-sheen');
      radiusPath.setAttribute('style', `display:inline;fill:url(#rosewoodRadius_${id});fill-opacity:1;stroke:none`);
      if (bindingBoard) g3.insertBefore(radiusPath, bindingBoard);
      else g3.appendChild(radiusPath);
    }

    /* 2) 象牙包边立体高光与木缝阴影线 */
    const bindBoard = horiz.querySelector('#bind-board-1');
    if (bindBoard) {
      bindBoard.setAttribute(
        'style',
        `display:inline;fill:url(#bindingBevel_${id});fill-opacity:1;fill-rule:evenodd;stroke:${isWarm ? 'rgba(54,28,12,0.42)' : 'rgba(12,6,2,0.58)'};stroke-width:2.0`
      );
    }

    /* 3) 金属品丝与牛骨琴枕投影：由死黑硬块升级为羽化柔光梯度阴影 */
    const g15 = horiz.querySelector('#g15');
    if (g15) {
      const polys = Array.from(g15.querySelectorAll('polygon'));
      polys.forEach((poly, idx) => {
        const fl = (poly.getAttribute('fill') || '').toLowerCase();
        if (fl !== '#000000') return;
        const isNut = idx === 0;
        const extraLen = isNut ? 8 : 5;
        const rawPts = (poly.getAttribute('points') || '').trim().split(/\s+/);
        if (rawPts.length === 4) {
          const parsed = rawPts.map((pair) => pair.split(',').map(Number));
          if (parsed.every((q) => q.length === 2 && isFinite(q[0]) && isFinite(q[1]))) {
            /* 后两个点为琴枕/品丝右侧投影尾端，适当拉宽以便柔和羽化 */
            parsed[2][1] += extraLen;
            parsed[3][1] += extraLen;
            poly.setAttribute('points', parsed.map((q) => `${q[0].toFixed(2)},${q[1].toFixed(2)}`).join(' '));
          }
        }
        poly.setAttribute('fill', isNut ? `url(#nutShadowGrad_${id})` : `url(#fretShadowGrad_${id})`);
        poly.setAttribute('fill-opacity', '1');
      });
    }

    /* 4) 暗夜舞台下给右侧大云杉箱体增加聚光衰减，避免强橙色墙体喧宾夺主 */
    const g20 = horiz.querySelector('#g20');
    const path17 = horiz.querySelector('#path17');
    const path17Sheen = horiz.querySelector('#path17-sheen');
    if (g20 && path17) {
      const shade = path17.cloneNode(false);
      shade.removeAttribute('id');
      shade.setAttribute('class', 'board-body-studio-shade');
      shade.setAttribute('style', `display:inline;fill:url(#bodyStudioShade_${id});fill-opacity:1;stroke:none`);
      if (path17Sheen && path17Sheen.nextSibling) g20.insertBefore(shade, path17Sheen.nextSibling);
      else g20.appendChild(shade);
    }
  },

  /* 重建高写实纤细柱面金属真弦（3 根拉丝钢丝高音弦 + 3 根磷铜缠绕低音弦）与贴合弦高的单层悬空柔影 */
  _buildRealisticStrings(horiz, id, isWarm = false) {
    const ns = 'http://www.w3.org/2000/svg';
    const stringsWrap = document.createElementNS(ns, 'g');
    stringsWrap.setAttribute('class', 'board-strings');
    stringsWrap.setAttribute('mask', `url(#stringMask_${id})`);

    const shadowGroup = document.createElementNS(ns, 'g');
    shadowGroup.setAttribute('class', 'board-string-shadows');
    shadowGroup.setAttribute('mask', `url(#stringMask_${id})`);

    const defs = [
      { lid: 'layer21', s: 6, w: 6.1, wound: true },
      { lid: 'layer23', s: 5, w: 5.2, wound: true },
      { lid: 'layer24', s: 4, w: 4.3, wound: true },
      { lid: 'layer25', s: 3, w: 3.4, wound: false },
      { lid: 'layer26', s: 2, w: 2.7, wound: false },
      { lid: 'layer27', s: 1, w: 2.1, wound: false },
    ];

    const stringNodes = new Array(6).fill(null);

    const parsePts = (str) => (str || '').trim().split(/\s+/).map((p) => p.split(',').map(Number)).filter((q) => q.length === 2 && isFinite(q[0]) && isFinite(q[1]));
    const fmtPts = (arr, dx = 0, dy = 0) => arr.map((q) => `${(q[0] + dx).toFixed(2)},${(q[1] + dy).toFixed(2)}`).join(' ');

    const shCol = isWarm ? '#241006' : '#050301';

    defs.forEach((cfg) => {
      const src = horiz.querySelector('#' + cfg.lid);
      if (!src) return;
      const tf = src.getAttribute('transform') || 'rotate(0.32596,1491.72,1611.5)';
      const lines = Array.from(src.querySelectorAll('polyline'));
      /* 原图第 2 根 polyline 是从弦钮→琴枕→琴桥的完整中心轨迹 */
      const centerLine = lines[1] || lines[0];
      const fullPts = centerLine ? parsePts(centerLine.getAttribute('points')) : [];
      src.remove();
      if (fullPts.length < 2) return;

      const boardPts = fullPts.length >= 3 ? fullPts.slice(1) : fullPts;

      /* A) 单层双阶羽化悬空弦影（垂直向下仅偏移 4.8 SVG 单位 ≈ 3px，精准还原真实弦高） */
      const shG = document.createElementNS(ns, 'g');
      shG.setAttribute('transform', tf);
      shG.setAttribute('data-string-shadow', String(cfg.s));
      const shPtsStr = fmtPts(boardPts, -4.8, 0.8);

      const penumbra = document.createElementNS(ns, 'polyline');
      penumbra.setAttribute('points', shPtsStr);
      penumbra.setAttribute('fill', 'none');
      penumbra.setAttribute('stroke', shCol);
      penumbra.setAttribute('stroke-opacity', isWarm ? '0.17' : '0.24');
      penumbra.setAttribute('stroke-width', (cfg.w + 4.4).toFixed(2));
      penumbra.setAttribute('stroke-linecap', 'round');
      shG.appendChild(penumbra);

      const umbra = document.createElementNS(ns, 'polyline');
      umbra.setAttribute('points', shPtsStr);
      umbra.setAttribute('fill', 'none');
      umbra.setAttribute('stroke', shCol);
      umbra.setAttribute('stroke-opacity', isWarm ? '0.36' : '0.48');
      umbra.setAttribute('stroke-width', (cfg.w + 1.0).toFixed(2));
      umbra.setAttribute('stroke-linecap', 'round');
      shG.appendChild(umbra);

      shadowGroup.appendChild(shG);

      /* B) 纤细柱面金属真弦：底层金属暗面 + 主体金属柱面 + 顶部极细高光 + 低音缠弦斜纹 */
      const stG = document.createElementNS(ns, 'g');
      stG.setAttribute('transform', tf);
      stG.setAttribute('data-string', String(cfg.s));

      const mkPoly = (pts, stroke, width, opacity = 1, dash = null) => {
        const pl = document.createElementNS(ns, 'polyline');
        pl.setAttribute('points', pts);
        pl.setAttribute('fill', 'none');
        pl.setAttribute('stroke', stroke);
        pl.setAttribute('stroke-width', width.toFixed(2));
        pl.setAttribute('stroke-linecap', 'round');
        pl.setAttribute('stroke-linejoin', 'round');
        if (opacity < 1) pl.setAttribute('stroke-opacity', String(opacity));
        if (dash) pl.setAttribute('stroke-dasharray', dash);
        return pl;
      };

      if (cfg.wound) {
        /* 磷铜缠绕弦（4D / 5A / 6E） */
        stG.appendChild(mkPoly(fmtPts(fullPts, -cfg.w * 0.08, 0), '#4E2E10', cfg.w, 1));
        stG.appendChild(mkPoly(fmtPts(fullPts, cfg.w * 0.08, 0), '#C68841', cfg.w * 0.78, 1));
        stG.appendChild(mkPoly(fmtPts(fullPts, cfg.w * 0.24, 0), '#FFE6BA', Math.max(0.85, cfg.w * 0.27), 0.86));
        stG.appendChild(mkPoly(fmtPts(boardPts, cfg.w * 0.06, 0), '#FFF0CC', cfg.w * 0.68, 0.26, '2.4 3.4'));
      } else {
        /* 高音拉丝钢丝弦（1e / 2B / 3G） */
        stG.appendChild(mkPoly(fmtPts(fullPts, -cfg.w * 0.08, 0), '#4C545E', cfg.w, 1));
        stG.appendChild(mkPoly(fmtPts(fullPts, cfg.w * 0.08, 0), '#BCC5D1', cfg.w * 0.76, 1));
        stG.appendChild(mkPoly(fmtPts(fullPts, cfg.w * 0.24, 0), '#FFFFFF', Math.max(0.75, cfg.w * 0.30), 0.90));
      }

      stringsWrap.appendChild(stG);
      stringNodes[cfg.s - 1] = stG;
    });

    return { stringsWrap, shadowGroup, stringNodes };
  },

  _buildFretNums() {
    const ns = 'http://www.w3.org/2000/svg';
    const g = document.createElementNS(ns, 'g');
    g.setAttribute('class', 'board-fret-nums');
    const F = BOARD.fretX;
    [0, 3, 5, 7, 9, 12, 15, 17, 19, 21].forEach((f) => {
      const x = f === 0 ? F[0] + BOARD.nutW * 0.4 : (F[f - 1] + F[f]) / 2;
      const t = document.createElementNS(ns, 'text');
      t.setAttribute('x', x.toFixed(1));
      t.setAttribute('y', '1862');
      t.setAttribute('text-anchor', 'middle');
      t.setAttribute('class', f >= 15 ? 'bf-num bf-num-hi' : 'bf-num');
      t.setAttribute('data-fret', String(f));
      t.textContent = String(f);
      g.appendChild(t);
    });
    return g;
  },

  _buildSoundholeHud(id) {
    const ns = 'http://www.w3.org/2000/svg';
    const sh = BOARD.soundhole;
    const circ = 2 * Math.PI * sh.rArc;

    const group = document.createElementNS(ns, 'g');
    group.setAttribute('class', 'board-soundhole-hud');

    const portal = document.createElementNS(ns, 'circle');
    portal.setAttribute('cx', sh.cx);
    portal.setAttribute('cy', sh.cy);
    portal.setAttribute('r', '264');
    portal.setAttribute('class', 'sh-portal');
    portal.setAttribute('fill', `url(#cavityWarm_${id})`);
    group.appendChild(portal);

    const ripple = document.createElementNS(ns, 'circle');
    ripple.setAttribute('cx', sh.cx);
    ripple.setAttribute('cy', sh.cy);
    ripple.setAttribute('r', String(sh.rArc));
    ripple.setAttribute('class', 'sh-ripple');
    group.appendChild(ripple);

    const track = document.createElementNS(ns, 'circle');
    track.setAttribute('cx', sh.cx);
    track.setAttribute('cy', sh.cy);
    track.setAttribute('r', String(sh.rArc));
    track.setAttribute('class', 'sh-track');
    group.appendChild(track);

    const arc = document.createElementNS(ns, 'circle');
    arc.setAttribute('cx', sh.cx);
    arc.setAttribute('cy', sh.cy);
    arc.setAttribute('r', String(sh.rArc));
    arc.setAttribute('class', 'sh-arc');
    arc.setAttribute('stroke-dasharray', circ.toFixed(1));
    arc.setAttribute('stroke-dashoffset', '0');
    arc.setAttribute('transform', `rotate(-90 ${sh.cx} ${sh.cy})`);
    group.appendChild(arc);

    const num = document.createElementNS(ns, 'text');
    num.setAttribute('x', sh.cx);
    num.setAttribute('y', (sh.cy + 30).toFixed(1));
    num.setAttribute('text-anchor', 'middle');
    num.setAttribute('class', 'sh-num');
    num.textContent = '--';
    group.appendChild(num);

    const sub = document.createElementNS(ns, 'text');
    sub.setAttribute('x', sh.cx);
    sub.setAttribute('y', (sh.cy + 94).toFixed(1));
    sub.setAttribute('text-anchor', 'middle');
    sub.setAttribute('class', 'sh-sub');
    sub.textContent = '音孔共振计时';
    group.appendChild(sub);

    const hit = document.createElementNS(ns, 'circle');
    hit.setAttribute('cx', sh.cx);
    hit.setAttribute('cy', sh.cy);
    hit.setAttribute('r', '264');
    hit.setAttribute('class', 'sh-hit');
    hit.setAttribute('fill', 'transparent');
    hit.addEventListener('click', (e) => {
      e.stopPropagation();
      this.pulseSoundhole(id);
      window.dispatchEvent(new CustomEvent('luthier:soundhole-click', { detail: { id } }));
    });
    group.appendChild(hit);

    return { group, portal, ripple, arc, num, sub, circ, id };
  },

  _ensureStringGutter(host) {
    const parent = host.parentElement;
    if (!parent) return null;
    let gutter = parent.querySelector('.luthier-string-gutter');
    if (!gutter) {
      gutter = document.createElement('div');
      gutter.className = 'luthier-string-gutter';
      gutter.setAttribute('aria-hidden', 'true');
      const names = ['e', 'B', 'G', 'D', 'A', 'E'];
      names.forEach((nm, i) => {
        const sp = document.createElement('span');
        sp.className = 'str-lbl';
        sp.dataset.string = String(i + 1);
        sp.textContent = nm;
        gutter.appendChild(sp);
      });
      parent.insertBefore(gutter, host);
    }
    return gutter;
  },

  _syncGutterPositions(v) {
    if (!v || !v.gutter || !v.vb) return;
    const { x: vbX, y: vbY, h: vbH } = v.vb;
    /* 六弦从琴枕向右扇形张开，左标尺必须按当前可视左缘 x 计算纵坐标，
       否则右移到 5–12 / 12–21 时 1 弦与 6 弦标尺会明显偏离弦线。 */
    const refX = Math.max(BOARD.fretX[0], Math.min(BOARD.fretX[BOARD.fretX.length - 1], vbX));
    const labels = v.gutter.querySelectorAll('.str-lbl');
    labels.forEach((el) => {
      const s = Number(el.dataset.string);
      const y = stringYAt(s, refX);
      const pct = ((y - vbY) / vbH) * 100;
      el.style.top = pct.toFixed(2) + '%';
    });
  },

  view(id) {
    return this.views[id] || this.views.fretboard || Object.values(this.views)[0] || null;
  },

  /** 更新音孔声腔 HUD（带脏检查：数值无变化时零 DOM 重绘，杜绝周期性掉帧） */
  updateSoundhole(opts = {}) {
    const { frac, text, sub, tone = 'amber', ids } = opts;
    const targets = Array.isArray(ids) && ids.length ? ids : Object.keys(this.views);
    const dark = document.body.classList.contains('theme-night');
    targets.forEach((id) => {
      const v = this.views[id];
      if (!v || !v.shHud) return;
      const h = v.shHud;
      const clamped = (typeof frac === 'number' && isFinite(frac)) ? Math.max(0, Math.min(1, frac)) : null;
      const offStr = clamped !== null ? (h.circ * (1 - clamped)).toFixed(1) : null;
      const sig = `${text}|${sub}|${tone}|${offStr}|${dark ? 1 : 0}`;
      if (h._lastSig === sig) return;
      h._lastSig = sig;
      if (text !== undefined) h.num.textContent = String(text);
      if (sub !== undefined) h.sub.textContent = String(sub);
      if (offStr !== null) h.arc.setAttribute('stroke-dashoffset', offStr);
      h.group.classList.remove('tone-amber', 'tone-warn', 'tone-danger', 'tone-xray', 'tone-idle');
      h.group.classList.add('tone-' + tone);
      h.portal.setAttribute('fill', dark ? `url(#cavityNight_${id})` : `url(#cavityWarm_${id})`);
    });
  },

  /** 空闲时错峰预构建另一套主题的指板子树缓存，实现主题切换 < 1ms 零解析热切换 */
  _scheduleIdlePrewarm(ids) {
    if (this._prewarmScheduled || !boardSource.dark || !boardSource.warm) return;
    this._prewarmScheduled = true;
    const queue = (Array.isArray(ids) && ids.length ? ids : Object.keys(this.views)).slice();
    const step = () => {
      if (!queue.length) return;
      if ((window.homeIntro && window.homeIntro.running) || document.body.classList.contains('theme-transitioning')) {
        setTimeout(step, 350);
        return;
      }
      const id = queue.shift();
      const v = this.views[id];
      if (v) {
        const other = v.mountedTheme === 'warm' ? 'dark' : 'warm';
        if (!v._themeCache) v._themeCache = {};
        if (!v._themeCache[other]) {
          try {
            const built = this._buildThemedGuitar(other, id, false);
            v._themeCache[other] = {
              defs: built.defs,
              guitarRoot: built.guitarRoot,
              xrayWrap: built.xrayWrap,
              stringNodes: built.stringNodes || [],
            };
          } catch (e) {}
        }
      }
      if (queue.length) {
        if (typeof requestIdleCallback === 'function') {
          setTimeout(() => requestIdleCallback(step, { timeout: 1400 }), 140);
        } else {
          setTimeout(step, 260);
        }
      }
    };
    setTimeout(() => {
      if (typeof requestIdleCallback === 'function') {
        requestIdleCallback(step, { timeout: 1800 });
      } else {
        setTimeout(step, 420);
      }
    }, 850);
  },

  /** 主题动画结束后，空闲时静默补齐其余隐藏模式指板的主题状态 */
  syncRemainingThemesIdle(excludeIds = []) {
    if (!this.loaded || this.degraded) return;
    const skip = new Set(excludeIds || []);
    const pending = Object.keys(this.views).filter((id) => !skip.has(id));
    const step = () => {
      if (!pending.length) return;
      if ((window.homeIntro && window.homeIntro.running) || document.body.classList.contains('theme-transitioning')) {
        setTimeout(step, 320);
        return;
      }
      const id = pending.shift();
      this.syncThemeFilter([id]);
      if (pending.length) {
        if (typeof requestIdleCallback === 'function') {
          requestIdleCallback(step, { timeout: 1000 });
        } else {
          setTimeout(step, 90);
        }
      }
    };
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(step, { timeout: 1000 });
    } else {
      setTimeout(step, 120);
    }
  },

  /** 双主题大师写实整琴热换肤：优先命中子树缓存（< 1ms），无缓存时按需构建并入池 */
  syncThemeFilter(onlyIds = null) {
    if (!this.loaded || this.degraded || !boardSource.dark) return;
    const theme = this._desiredTheme();
    const dark = theme === 'dark';
    const entries = Array.isArray(onlyIds)
      ? onlyIds.map((id) => [id, this.views[id]]).filter(([, v]) => !!v)
      : Object.entries(this.views);
    entries.forEach(([id, v]) => {
      if (!v || !v.svg) return;
      if (v.mountedTheme !== theme) {
        try {
          if (!v._themeCache) v._themeCache = {};
          let built = v._themeCache[theme];
          if (!built) {
            const fresh = this._buildThemedGuitar(theme, id, false);
            built = {
              defs: fresh.defs,
              guitarRoot: fresh.guitarRoot,
              xrayWrap: fresh.xrayWrap,
              stringNodes: fresh.stringNodes || [],
            };
            v._themeCache[theme] = built;
          }
          /* 把持久 X-Ray 节点池平滑移入目标主题的 xrayWrap，零节点重建 */
          if (built.xrayWrap && v.xrayLayer && v.xrayLayer.parentNode !== built.xrayWrap) {
            built.xrayWrap.appendChild(v.xrayLayer);
          }
          const oldDefs = v.defsNode || v.svg.querySelector('defs');
          if (built.defs) {
            if (oldDefs && oldDefs !== built.defs) oldDefs.replaceWith(built.defs);
            else if (!oldDefs) v.svg.insertBefore(built.defs, v.svg.firstChild);
            v.defsNode = built.defs;
          }
          if (built.guitarRoot) {
            if (v.guitarRoot && v.guitarRoot !== built.guitarRoot) v.guitarRoot.replaceWith(built.guitarRoot);
            else if (!v.guitarRoot) v.svg.insertBefore(built.guitarRoot, v.fretNumLayer || v.svg.firstChild);
            v.guitarRoot = built.guitarRoot;
          }
          v.xrayWrap = built.xrayWrap;
          v.stringNodes = built.stringNodes || [];
          v.mountedTheme = theme;
        } catch (e) { /* 保留旧实例不中断 */ }
      }
      if (v.shHud && v.shHud.portal) {
        v.shHud.portal.setAttribute('fill', dark ? `url(#cavityNight_${id})` : `url(#cavityWarm_${id})`);
        v.shHud._lastSig = '';
      }
    });
  },

  /** 音孔声波脉动 */
  pulseSoundhole(id = 'fretboard') {
    const v = this.view(id);
    if (!v || !v.shHud || !v.shHud.ripple) return;
    const el = v.shHud.ripple;
    el.classList.remove('rippling');
    void el.getBoundingClientRect();
    el.classList.add('rippling');
  },

  _isMobileViewport() {
    return typeof window !== 'undefined' && (window.innerWidth || 1280) <= 760;
  },

  _resolveCamera(preset) {
    const key = BOARD.cameras[preset] ? preset : 'stage';
    const isXRay = typeof document !== 'undefined' && document.body && document.body.classList.contains('xray-active');
    /* X-Ray 开启时即使在窄屏也用全琴+音孔 viewBox，让音孔掌握度环完整可读 */
    if (this._isMobileViewport() && !(isXRay && key === 'high') && BOARD.mobileCameras && BOARD.mobileCameras[key]) {
      return Object.assign({}, BOARD.mobileCameras[key]);
    }
    return Object.assign({}, BOARD.cameras[key]);
  },

  _presetForRange(minF, maxF) {
    if (minF >= 12) return 'highFocus';
    if (minF >= 5 && maxF <= 12) return 'mid';
    if (maxF <= 5) return 'open';
    if (maxF > 12) return 'high';
    return 'stage';
  },

  _syncHostCameraClasses(v, preset) {
    if (!v || !v.host) return;
    const wrap = v.host.closest('.fretboard-wrap');
    const focused = preset === 'mid' || preset === 'highFocus';
    const closeup = preset === 'open' || focused;
    v.host.classList.toggle('cam-focused', focused);
    v.host.dataset.cam = preset;
    if (wrap) {
      wrap.classList.toggle('cam-focused', focused);
      wrap.classList.toggle('cam-open', closeup);
      wrap.dataset.cam = preset;
    }
  },

  /** 按音孔圆环实际屏幕投影动态决定是否显示音孔共振 HUD：
   *  只要完整落在当前视口内（如桌面 12–21 与全琴）就点亮，仅当被窄屏右缘裁断时才隐藏并交回迷你计时器 */
  _syncSoundholeVisibility(id, v, refVb = null) {
    if (!v || !v.svg || !v.shHud || !v.shHud.group) return;
    const isXRay = typeof document !== 'undefined' && document.body && document.body.classList.contains('xray-active');
    let fits = false;
    if (isXRay) {
      fits = true;
    } else {
      const sh = BOARD.soundhole;
      const vw = (typeof window !== 'undefined' && window.innerWidth) || 1440;
      const hostRect = v.host ? v.host.getBoundingClientRect() : null;
      const vb = refVb || v.targetVb || v.vb || BOARD.viewBox;
      if (hostRect && hostRect.width > 20 && vb && vb.w > 0) {
        const sx = hostRect.width / vb.w;
        const leftPx = hostRect.left + (sh.cx - sh.rArc - vb.x) * sx;
        const rightPx = hostRect.left + (sh.cx + sh.rArc - vb.x) * sx;
        fits = leftPx >= 4 && rightPx <= vw - 6;
      } else {
        fits = v.camPreset === 'high';
      }
    }
    v.soundholeVisible = fits;
    v.shHud.group.style.opacity = fits ? '1' : '0';
    v.shHud.group.style.pointerEvents = fits ? '' : 'none';
    const viewMap = { fretboard: 'noteView', posFretboard: 'posView', chordFretboard: 'chordView', intervalFretboard: 'intervalView' };
    const view = typeof document !== 'undefined' ? document.getElementById(viewMap[id]) : null;
    if (view) view.classList.toggle('cam-soundhole', fits);
    if (id === 'fretboard' && typeof document !== 'undefined') {
      const mini = document.getElementById('ltMiniTimer');
      if (mini) mini.classList.toggle('visible', !fits);
    }
  },

  /** 设定答题品位区间：兼容 setRange(maxFret, ids) 与 setRange(minFret, maxFret, ids, opts) */
  setRange(a, b, ids, opts = null) {
    const maxSupported = BOARD.maxFretSupported || 21;
    let minN = 0;
    let maxN = 12;
    let targetIds = null;
    let options = opts;
    if (typeof b === 'number') {
      maxN = Math.max(1, Math.min(maxSupported, Math.round(b) || 12));
      minN = Math.max(0, Math.min(maxN, Math.round(Number(a) || 0)));
      targetIds = Array.isArray(ids) && ids.length ? ids : null;
    } else {
      maxN = Math.max(1, Math.min(maxSupported, Math.round(Number(a) || 12)));
      targetIds = Array.isArray(b) && b.length ? b : null;
      options = ids || null;
    }
    const animate = !!(options && options.animate);
    const forcedCam = options && options.camPreset && BOARD.cameras[options.camPreset] ? options.camPreset : null;
    const targets = targetIds || Object.keys(this.views);
    let anyImmediate = false;
    targets.forEach((id) => {
      const v = this.views[id];
      if (!v || !v.svg) return;
      const changedRange = v.minFret !== minN || v.maxFret !== maxN;
      v.minFret = minN;
      v.maxFret = maxN;
      if (changedRange || forcedCam) v.userCamPreset = forcedCam || null;
      const preset = forcedCam || v.userCamPreset || this._presetForRange(minN, maxN);
      const changedCam = v.camPreset !== preset || changedRange;
      if (animate) {
        this.setCamera(preset, [id], true);
      } else {
        anyImmediate = true;
        this._applyCameraImmediate(id, preset);
        if (changedCam && typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('luthier:camera-change', { detail: { id, preset } }));
        }
      }
    });
    boardView.minFret = minN;
    boardView.maxFret = maxN;
    if (anyImmediate) this.resize();
  },

  _applyCameraImmediate(id, preset) {
    const v = this.views[id];
    if (!v || !v.svg) return;
    this._cancelCamAnim(id);
    const key = BOARD.cameras[preset] ? preset : 'stage';
    const cam = this._resolveCamera(key);
    v.camPreset = key;
    v.vb = Object.assign({}, cam);
    v.targetVb = Object.assign({}, cam);
    v.svg.setAttribute('viewBox', `${cam.x} ${cam.y} ${cam.w} ${cam.h}`);
    this._syncHostCameraClasses(v, key);
    this._syncGutterPositions(v);
    this._syncSoundholeVisibility(id, v);
  },

  _syncCamTransitionClass() {
    if (document.body) {
      document.body.classList.toggle('cam-transitioning', Object.keys(this._camAnims).length > 0);
    }
  },

  /** 取消正在进行的 GPU FLIP 镜头动画并安全落位 */
  _cancelCamAnim(id) {
    const a = this._camAnims[id];
    if (!a) return;
    delete this._camAnims[id];
    if (a.safetyTimer) clearTimeout(a.safetyTimer);
    if (a.svgAnim) { try { a.svgAnim.cancel(); } catch (e) {} }
    if (a.fxAnim) { try { a.fxAnim.cancel(); } catch (e) {} }
    if (a.gutterAnim) { try { a.gutterAnim.cancel(); } catch (e) {} }
    const v = this.views[id];
    if (v && v.svg) {
      v.svg.style.transform = '';
      v.svg.style.transformOrigin = '';
      v.svg.style.willChange = '';
      if (v.fxCanvas) {
        v.fxCanvas.style.transform = '';
        v.fxCanvas.style.transformOrigin = '';
        v.fxCanvas.style.willChange = '';
      }
      if (v.gutter) {
        v.gutter.style.transform = '';
        v.gutter.style.willChange = '';
      }
      if (a.commitVb) {
        v.vb = Object.assign({}, a.commitVb);
        v.svg.setAttribute('viewBox', `${a.commitVb.x} ${a.commitVb.y} ${a.commitVb.w} ${a.commitVb.h}`);
        this._resizeView(id, v);
        this._syncGutterPositions(v);
      }
    }
    this._syncCamTransitionClass();
  },

  /** 纯 GPU 合成层 FLIP 平滑推轨切换镜头预设：
   *  'open' (0-5) | 'stage' (0-12) | 'mid' (5-12) | 'highFocus' (12-21) | 'high' (全琴+音孔)
   *  支持非嵌套跨区间平移（并集 viewBox 零白边裁切）与容器尺寸变化补偿。 */
  setCamera(preset, ids, animate = true, opts = null) {
    const key = BOARD.cameras[preset] ? preset : 'stage';
    const cam = this._resolveCamera(key);
    const targets = Array.isArray(ids) && ids.length ? ids : Object.keys(this.views);
    const extBeforeRect = opts && opts.beforeRect ? opts.beforeRect : null;
    targets.forEach((id) => {
      const v = this.views[id];
      if (!v || !v.svg) return;
      this._cancelCamAnim(id);
      const from = Object.assign({}, v.vb || BOARD.viewBox);
      const prevRect = extBeforeRect || (v.host ? v.host.getBoundingClientRect() : null);
      const prevLocalW = extBeforeRect ? extBeforeRect.width : (v.host ? (v.host.clientWidth || (prevRect && prevRect.width) || 0) : 0);
      const prevLocalH = extBeforeRect ? extBeforeRect.height : (v.host ? (v.host.clientHeight || (prevRect && prevRect.height) || 0) : 0);

      v.userCamPreset = key;
      v.camPreset = key;
      v.targetVb = Object.assign({}, cam);
      this._syncHostCameraClasses(v, key);

      /* 先以目标 viewBox 计算最终容器尺寸，再读取 afterRect 与本地 CSS 尺寸 */
      v.vb = Object.assign({}, cam);
      v.svg.setAttribute('viewBox', `${cam.x} ${cam.y} ${cam.w} ${cam.h}`);
      this._resizeView(id, v);
      const afterRect = v.host ? v.host.getBoundingClientRect() : null;
      const afterLocalW = v.host ? (v.host.clientWidth || (afterRect && afterRect.width) || 0) : 0;
      const afterLocalH = v.host ? (v.host.clientHeight || (afterRect && afterRect.height) || 0) : 0;

      const sameVb = Math.abs(from.x - cam.x) < 1 && Math.abs(from.y - cam.y) < 1 &&
        Math.abs(from.w - cam.w) < 1 && Math.abs(from.h - cam.h) < 1;
      const sameRect = !prevRect || !afterRect || (
        Math.abs(prevRect.left - afterRect.left) < 1 &&
        Math.abs(prevRect.top - afterRect.top) < 1 &&
        Math.abs(prevRect.width - afterRect.width) < 1 &&
        Math.abs(prevRect.height - afterRect.height) < 1
      );

      if ((sameVb && sameRect) || !animate || typeof v.svg.animate !== 'function' ||
          !prevRect || !afterRect || prevRect.width < 10 || afterRect.width < 10 ||
          (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
        this._applyCameraImmediate(id, key);
        if (window.luthierFx && typeof window.luthierFx.resizeView === 'function') window.luthierFx.resizeView(id);
        window.dispatchEvent(new CustomEvent('luthier:camera-change', { detail: { id, preset: key } }));
        return;
      }

      /* 选择动画期工作 viewBox u：
         - cam 包含 from：u = cam（拉远，一次光栅化）
         - from 包含 cam：u = from（推近，保留清晰旧光栅）
         - 互不包含（如 0-5 ↔ 5-12 ↔ 12-21）：u = 并集框，确保平移全程零空白裁切！ */
      const eps = 2;
      const camContainsFrom = cam.x <= from.x + eps && cam.y <= from.y + eps &&
        (cam.x + cam.w) >= (from.x + from.w) - eps && (cam.y + cam.h) >= (from.y + from.h) - eps;
      const fromContainsCam = from.x <= cam.x + eps && from.y <= cam.y + eps &&
        (from.x + from.w) >= (cam.x + cam.w) - eps && (from.y + from.h) >= (cam.y + cam.h) - eps;

      let workVb;
      let commitAtEnd = false;
      if (camContainsFrom) {
        workVb = Object.assign({}, cam);
      } else if (fromContainsCam) {
        workVb = Object.assign({}, from);
        commitAtEnd = true;
      } else {
        const ux = Math.min(from.x, cam.x);
        const uy = Math.min(from.y, cam.y);
        const ur = Math.max(from.x + from.w, cam.x + cam.w);
        const ub = Math.max(from.y + from.h, cam.y + cam.h);
        workVb = { x: ux, y: uy, w: ur - ux, h: ub - uy };
        commitAtEnd = true;
      }

      /* 令动画期工作框 workVb 严格保持目标镜头的高宽比（围绕中心等比扩边）：
         这样过渡全程 svg 与 fxCanvas 都是纯等比缩放（sx === sy），
         既杜绝吉他/音孔/圆点被上下压扁左右拉长，也让 280ms 推轨期星阵与弦颤零畸变。 */
      const targetAsp = cam.w / Math.max(1, cam.h);
      const workAsp = workVb.w / Math.max(1, workVb.h);
      if (Math.abs(workAsp - targetAsp) / targetAsp > 0.02) {
        const cx = workVb.x + workVb.w / 2;
        const cy = workVb.y + workVb.h / 2;
        if (workAsp > targetAsp) {
          workVb.h = workVb.w / targetAsp;
        } else {
          workVb.w = workVb.h * targetAsp;
        }
        workVb.x = cx - workVb.w / 2;
        workVb.y = cy - workVb.h / 2;
        commitAtEnd = true;
      }

      v.vb = Object.assign({}, workVb);
      v.svg.setAttribute('viewBox', `${workVb.x} ${workVb.y} ${workVb.w} ${workVb.h}`);
      this._syncGutterPositions({ gutter: v.gutter, vb: cam });

      const dur = 280;
      const easing = 'cubic-bezier(0.22, 1, 0.36, 1)';
      const fx = v.fxCanvas;
      if (window.luthierFx && typeof window.luthierFx.resizeView === 'function') window.luthierFx.resizeView(id);

      v.svg.style.transformOrigin = '0 0';
      v.svg.style.willChange = 'transform';
      if (fx) {
        fx.style.transformOrigin = '0 0';
        fx.style.willChange = 'transform';
      }

      /* 精确本地像素空间 FLIP：在 2.5D 俯角平面内使用 clientWidth/clientHeight 避免透视投影偏差，首尾两帧 0px 对齐 */
      const bL = prevRect.left, bT = prevRect.top, bW = prevLocalW || prevRect.width, bH = prevLocalH || prevRect.height;
      const aL = afterRect.left, aT = afterRect.top, aW = afterLocalW || afterRect.width, aH = afterLocalH || afterRect.height;

      const sx0 = (bW / aW) * (workVb.w / from.w);
      const sy0 = (bH / aH) * (workVb.h / from.h);
      const tx0 = (bL - aL) + (workVb.x - from.x) * (bW / from.w);
      const ty0 = (bT - aT) + (workVb.y - from.y) * (bH / from.h);

      const sx1 = workVb.w / cam.w;
      const sy1 = workVb.h / cam.h;
      const tx1 = (workVb.x - cam.x) * (aW / cam.w);
      const ty1 = (workVb.y - cam.y) * (aH / cam.h);

      const kf = [
        { transform: `translate3d(${tx0.toFixed(2)}px, ${ty0.toFixed(2)}px, 0) scale(${sx0.toFixed(5)}, ${sy0.toFixed(5)})` },
        { transform: `translate3d(${tx1.toFixed(2)}px, ${ty1.toFixed(2)}px, 0) scale(${sx1.toFixed(5)}, ${sy1.toFixed(5)})` },
      ];

      let gutterAnim = null;
      const shiftX = bL - aL;
      const shiftY = bT - aT;
      if ((Math.abs(shiftX) > 1 || Math.abs(shiftY) > 1) && v.gutter && typeof v.gutter.animate === 'function') {
        v.gutter.style.willChange = 'transform';
        gutterAnim = v.gutter.animate(
          [
            { transform: `translate3d(${shiftX.toFixed(1)}px, ${shiftY.toFixed(1)}px, 0)` },
            { transform: 'translate3d(0px, 0px, 0)' },
          ],
          { duration: dur, easing, fill: 'forwards' }
        );
      }

      const svgAnim = v.svg.animate(kf, { duration: dur, easing, fill: 'forwards' });
      const fxAnim = fx ? fx.animate(kf, { duration: dur, easing, fill: 'forwards' }) : null;
      const entry = { svgAnim, fxAnim, gutterAnim, commitVb: commitAtEnd ? Object.assign({}, cam) : null, safetyTimer: null };
      this._camAnims[id] = entry;
      this._syncCamTransitionClass();

      const finishCam = () => {
        if (this._camAnims[id] !== entry) return;
        delete this._camAnims[id];
        if (entry.safetyTimer) { clearTimeout(entry.safetyTimer); entry.safetyTimer = null; }
        if (commitAtEnd) {
          v.vb = Object.assign({}, cam);
          v.svg.setAttribute('viewBox', `${cam.x} ${cam.y} ${cam.w} ${cam.h}`);
          this._resizeView(id, v);
          this._syncGutterPositions(v);
        }
        this._syncSoundholeVisibility(id, v);
        try { svgAnim.cancel(); } catch (e) {}
        if (fxAnim) { try { fxAnim.cancel(); } catch (e) {} }
        if (gutterAnim) { try { gutterAnim.cancel(); } catch (e) {} }
        v.svg.style.transform = '';
        v.svg.style.transformOrigin = '';
        v.svg.style.willChange = '';
        if (fx) {
          fx.style.transform = '';
          fx.style.transformOrigin = '';
          fx.style.willChange = '';
        }
        if (v.gutter) {
          v.gutter.style.transform = '';
          v.gutter.style.willChange = '';
        }
        this._syncCamTransitionClass();
        if (v.lastPaint && Math.abs(this._aspectRatio(id) - (v.lastAspect || 1)) > 0.04) {
          this.paint(v.lastPaint, id);
        }
        if (window.luthierFx && typeof window.luthierFx.resizeView === 'function') window.luthierFx.resizeView(id);
        if (window.luthierFx && typeof window.luthierFx.wake === 'function') window.luthierFx.wake();
      };

      svgAnim.onfinish = finishCam;
      entry.safetyTimer = setTimeout(finishCam, dur + 380);

      window.dispatchEvent(new CustomEvent('luthier:camera-change', { detail: { id, preset: key } }));
    });
  },

  minFretOf(id) {
    const v = this.views[id];
    if (v && typeof v.minFret === 'number') return v.minFret;
    return boardView.minFret || 0;
  },

  maxFretOf(id) {
    const v = this.views[id];
    if (v && typeof v.maxFret === 'number') return v.maxFret;
    return boardView.maxFret;
  },

  _resizeView(id, v) {
    const { host, svg } = v;
    if (!host || !svg) return;
    const scrollEl = host.closest('.fretboard-scroll');
    const isMob = this._isMobileViewport();
    /* 推轨动画期间 v.vb 会暂存并集工作框 workVb，容器尺寸必须始终按最终目标镜头 v.targetVb 计算，
       杜绝 fitCanvas()/resize() 误拿超宽 workVb 把容器压扁导致非等比拉伸。 */
    const vb = v.targetVb || v.vb || (svg.viewBox ? svg.viewBox.baseVal : null) || BOARD.viewBox;
    const vbW = vb.w || vb.width || BOARD.viewBox.w;
    const vbH = vb.h || vb.height || BOARD.viewBox.h;
    const ratio = vbH / vbW;
    const aspect = vbW / vbH;

    if (scrollEl) {
      scrollEl.style.setProperty('--board-aspect', aspect.toFixed(3));
      scrollEl.style.maxWidth = '';
      scrollEl.style.marginLeft = '';
      scrollEl.style.marginRight = '';
    }

    const w = host.clientWidth || host.getBoundingClientRect().width;
    if (!w || w < 10) return;
    const fitOverview = isMob && !!(host.closest('.fretboard-wrap') && host.closest('.fretboard-wrap').classList.contains('mob-fit-overview'));
    const minH = fitOverview ? 64 : (isMob ? (BOARD.mobileMinH || 148) : BOARD.minH);
    const h = Math.max(minH, Math.round(w * ratio));
    host.style.height = h + 'px';
  },

  resize() {
    Object.entries(this.views).forEach(([id, v]) => {
      /* 跨桌面/移动端断点缩放窗口时，自动把当前预设切到对应端最舒适的 viewBox */
      if (v.camPreset && !this._camAnims[id]) {
        const want = this._resolveCamera(v.camPreset);
        if (!v.vb || Math.abs(v.vb.w - want.w) > 1 || Math.abs(v.vb.x - want.x) > 1) {
          this._applyCameraImmediate(id, v.camPreset);
        }
      }
      this._resizeView(id, v);
      this._syncSoundholeVisibility(id, v);
      if (v.lastPaint && Math.abs(this._aspectRatio(id) - (v.lastAspect || 1)) > 0.04) {
        this.paint(v.lastPaint, id);
      }
    });
    if (window.luthierFx && typeof window.luthierFx.resizeAll === 'function') {
      window.luthierFx.resizeAll();
    }
  },

  _aspectRatio(id = 'fretboard') {
    const v = this.view(id);
    if (!v || !v.host || !v.svg) return 1;
    const rect = v.host.getBoundingClientRect();
    if (!rect || rect.width < 10 || rect.height < 10) return 1;
    /* 动画期 CSS scale 会把 workVb 精确映射回 targetVb，圆点等比补偿必须参照 targetVb */
    const vb = v.targetVb || v.vb || (v.svg.viewBox && v.svg.viewBox.baseVal);
    const vbW = (vb && (vb.w || vb.width)) || BOARD.viewBox.w;
    const vbH = (vb && (vb.h || vb.height)) || BOARD.viewBox.h;
    if (!vbW || !vbH) return 1;
    const sx = rect.width / vbW;
    const sy = rect.height / vbH;
    return sx > 0 ? sy / sx : 1;
  },

  _circleScale(id, r, f) {
    const k = this._aspectRatio(id);
    if (!isFinite(k) || Math.abs(k - 1) <= 0.08) return null;
    const baseR = r == null ? 24 : r;
    if (!(baseR > 0)) return null;
    let maxRx = Infinity;
    if (f != null) {
      const sp = this.cellSpan(f);
      maxRx = Math.max(8, (sp[1] - sp[0]) / 2 - 2);
    }
    let rx, ry;
    if (k > 1) {
      rx = Math.min(baseR * Math.sqrt(k), maxRx);
      ry = rx / k;
    } else {
      ry = baseR * Math.sqrt(1 / k);
      rx = ry * k;
    }
    return { fx: rx / baseR, fy: ry / baseR, k };
  },

  _applyCenterScale(el, v, sc) {
    if (!sc) return;
    const cx = v.x.toFixed(1);
    const cy = v.y.toFixed(1);
    el.setAttribute('transform',
      'translate(' + cx + ' ' + cy + ') scale(' + sc.fx.toFixed(4) + ' ' + sc.fy.toFixed(4) + ') translate(' + (-v.x).toFixed(1) + ' ' + (-v.y).toFixed(1) + ')');
  },

  /* 2.5D 透视安全坐标反算：优先用 SVG 原生 getScreenCTM().inverse()，
     即使在 CSS perspective + rotateX/rotateY 俯视倾转状态下依然 100% 像素级精准 */
  _toView(rect, clientX, clientY, id = 'fretboard') {
    const v = this.view(id);
    if (v && v.svg && typeof v.svg.getScreenCTM === 'function') {
      try {
        const ctm = v.svg.getScreenCTM();
        if (ctm && typeof ctm.inverse === 'function') {
          const inv = ctm.inverse();
          if (typeof v.svg.createSVGPoint === 'function') {
            const pt = v.svg.createSVGPoint();
            pt.x = clientX;
            pt.y = clientY;
            const res = pt.matrixTransform(inv);
            if (isFinite(res.x) && isFinite(res.y)) return { x: res.x, y: res.y };
          }
        }
      } catch (e) { /* 矩阵不可逆时安全退回线性反算 */ }
    }
    const vb = (v && v.svg) ? v.svg.viewBox.baseVal : null;
    const vbW = (vb && vb.width) || BOARD.viewBox.w;
    const vbH = (vb && vb.height) || BOARD.viewBox.h;
    const vbX = (vb && vb.x) || BOARD.viewBox.x;
    const vbY = (vb && vb.y) || BOARD.viewBox.y;
    const sx = (rect.width || 1) / vbW;
    const sy = (rect.height || 1) / vbH;
    return {
      x: (clientX - rect.left) / sx + vbX,
      y: (clientY - rect.top) / sy + vbY,
    };
  },

  hitTest(clientX, clientY, id = 'fretboard', opts = null) {
    const v = this.view(id);
    if (!v || this.degraded) return null;
    const rect = v.host.getBoundingClientRect();
    if (!rect || rect.width < 10 || rect.height < 10) return null;
    if (clientX < rect.left - 18 || clientX > rect.right + 18 || clientY < rect.top - 18 || clientY > rect.bottom + 18) return null;

    const p = this._toView(rect, clientX, clientY, id);

    let s = null;
    let bestDy = Infinity;
    const ysHere = BOARD.strings.map((k) => stringYAt(k, p.x));
    for (let i = 0; i < BOARD.strings.length; i++) {
      const dy = Math.abs(ysHere[i] - p.y);
      if (dy < bestDy) { bestDy = dy; s = BOARD.strings[i]; }
    }
    if (s === null) return null;
    const si = BOARD.strings.indexOf(s);
    const gapUp = si > 0 ? Math.abs(ysHere[si] - ysHere[si - 1]) : Infinity;
    const gapDown = si < ysHere.length - 1 ? Math.abs(ysHere[si + 1] - ysHere[si]) : Infinity;
    const pitch = Math.min(gapUp, gapDown);
    if (bestDy > pitch * 0.78) return null;

    const allowAll = !!(opts && opts.allowOutOfRange);
    const minFret = allowAll ? 0 : this.minFretOf(id);
    const maxFret = allowAll ? (BOARD.maxFretSupported || 21) : this.maxFretOf(id);
    for (let f = minFret; f <= maxFret; f++) {
      const sp = this.cellSpan(f);
      if (p.x >= sp[0] && p.x < sp[1]) return { s, f };
    }
    return null;
  },

  cellSpan(f) {
    const F = BOARD.fretX;
    const k = Math.max(0, Math.min(Number(f) || 0, F.length - 1));
    if (k === 0) return [F[0], F[0] + BOARD.nutW];
    if (k === 1) return [F[0] + BOARD.nutW, F[1]];
    return [F[k - 1], F[k]];
  },

  cellCenter(s, f) {
    const sp = this.cellSpan(f);
    const x = (sp[0] + sp[1]) / 2;
    return { x: x, y: stringYAt(s, x) };
  },

  /* ---------------------------------------------------------------- */
  /* 物理阻尼弦颤引擎（优先桥接 2.5D 同坐标 Canvas 行波星阵引擎）          */
  /* ---------------------------------------------------------------- */
  pluck(s, f = 0, id = 'fretboard', opts = {}) {
    const v = this.view(id);
    if (!v || !v.vibLayer) return;
    const strNum = Number(s);
    if (!(strNum >= 1 && strNum <= 6)) return;
    const fret = Math.max(0, Math.min(21, Number(f) || 0));

    this.pulseSoundhole(id);
    if (window.luthierFx && typeof window.luthierFx.pluck === 'function') {
      window.luthierFx.pluck(id, strNum, fret, opts);
      return;
    }

    const xStart = fret === 0 ? BOARD.fretX[0] + BOARD.nutW : BOARD.fretX[fret];
    const xEnd = 3595;
    if (xEnd - xStart < 40) return;

    const now = performance.now();
    const dur = opts.duration || 1150;
    const baseAmp = (opts.amp || 24) * (0.78 + strNum * 0.08); // 低音弦振幅略宽
    const freq = 0.036 + (7 - strNum) * 0.008;                // 高音弦振动更快
    const cycles = 2.0 + (7 - strNum) * 0.25;

    /* 同一容器同一根弦只保留最新一次拨弦 */
    this._activeVibs = this._activeVibs.filter((item) => !(item.id === id && item.s === strNum));
    this._activeVibs.push({ id, s: strNum, xStart, xEnd, t0: now, dur, baseAmp, freq, cycles });
    if (!this._vibRaf) this._vibRaf = requestAnimationFrame((ts) => this._stepVibs(ts));
  },

  pluckChord(notes, id = 'chordFretboard', opts = {}) {
    if (window.luthierFx && typeof window.luthierFx.strumChord === 'function') {
      window.luthierFx.strumChord(id, notes || [], opts);
      this.pulseSoundhole(id);
      return;
    }
    (notes || []).forEach((n, idx) => {
      if (!n || n.f < 0) return;
      setTimeout(() => this.pluck(n.s, n.f, id, { amp: 19, duration: 1050 }), idx * 28);
    });
  },

  _makeWaveD(s, xStart, xEnd, amp, cycles, phase) {
    const steps = 44;
    let d = '';
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = xStart + (xEnd - xStart) * t;
      const baseY = stringYAt(s, x);
      const env = Math.sin(Math.PI * t) * Math.pow(1 - t * 0.22, 0.7);
      const y = baseY + Math.sin(t * Math.PI * 2 * cycles + phase) * amp * env;
      d += (i === 0 ? 'M ' : ' L ') + x.toFixed(1) + ' ' + y.toFixed(1);
    }
    return d;
  },

  _stepVibs(now) {
    const ns = 'http://www.w3.org/2000/svg';
    const byView = {};
    this._activeVibs = this._activeVibs.filter((item) => now - item.t0 < item.dur);

    this._activeVibs.forEach((item) => {
      if (!byView[item.id]) byView[item.id] = [];
      byView[item.id].push(item);
    });

    Object.entries(this.views).forEach(([id, v]) => {
      if (!v || !v.vibLayer) return;
      const list = byView[id];
      if (!list || !list.length) {
        if (v.vibLayer.childNodes.length) v.vibLayer.textContent = '';
        return;
      }
      v.vibLayer.textContent = '';
      list.forEach((it) => {
        const dt = now - it.t0;
        const decay = Math.exp(-dt / (it.dur * 0.34));
        const amp = it.baseAmp * decay;
        const phase = dt * it.freq;
        [
          { mult: 1.0, ph: phase, w: 5.5, op: 0.92 * decay },
          { mult: 0.68, ph: phase + Math.PI, w: 3.2, op: 0.55 * decay },
          { mult: 0.42, ph: phase * 1.7 + 0.8, w: 2.0, op: 0.36 * decay },
        ].forEach((curve) => {
          const path = document.createElementNS(ns, 'path');
          path.setAttribute('d', this._makeWaveD(it.s, it.xStart, it.xEnd, amp * curve.mult, it.cycles, curve.ph));
          path.setAttribute('fill', 'none');
          path.setAttribute('stroke', `url(#waveGrad_${id})`);
          path.setAttribute('stroke-width', String(curve.w));
          path.setAttribute('stroke-linecap', 'round');
          path.setAttribute('opacity', Math.max(0.05, curve.op).toFixed(3));
          v.vibLayer.appendChild(path);
        });
      });
    });

    if (this._activeVibs.length) {
      this._vibRaf = requestAnimationFrame((ts) => this._stepVibs(ts));
    } else {
      this._vibRaf = null;
    }
  },

  /* ---------------------------------------------------------------- */
  /* X-Ray 记忆光谱层（复用 0–21 品 132 格 DOM 节点池，零重建、零 GC 卡顿） */
  /* ---------------------------------------------------------------- */
  _ensureXRayPool(v) {
    if (v._xrayPool && v._xrayPool.parent === v.xrayLayer) return v._xrayPool;
    const ns = 'http://www.w3.org/2000/svg';
    const F = BOARD.fretX;
    const maxF = BOARD.maxFretSupported || 21;
    v.xrayLayer.textContent = '';
    const map = {};
    const frag = document.createDocumentFragment();
    for (let s = 1; s <= 6; s++) {
      const ang = Math.atan((BOARD.stringLine[s] || { b: 0 }).b) * 180 / Math.PI;
      for (let f = 0; f <= maxF; f++) {
        const pad = f >= 15 ? 5 : (f >= 11 ? 8 : 12);
        const x0 = f === 0 ? (F[0] + 10) : (F[f - 1] + pad);
        const x1 = f === 0 ? (F[0] + 54) : (F[f] - pad);
        const xm = (x0 + x1) / 2;
        const ym = stringYAt(s, xm);
        const w = Math.max(18, x1 - x0);
        const h = 34;
        const r = document.createElementNS(ns, 'rect');
        r.setAttribute('x', (xm - w / 2).toFixed(1));
        r.setAttribute('y', (ym - h / 2).toFixed(1));
        r.setAttribute('width', w.toFixed(1));
        r.setAttribute('height', String(h));
        r.setAttribute('rx', f >= 15 ? '8' : '11');
        r.setAttribute('stroke-width', f >= 15 ? '2' : '2.5');
        r.setAttribute('transform', `rotate(${ang.toFixed(2)} ${xm.toFixed(1)} ${ym.toFixed(1)})`);
        frag.appendChild(r);
        map[`${s}-${f}`] = { el: r, status: '' };
      }
    }
    const weakEl = document.createElementNS(ns, 'rect');
    weakEl.setAttribute('rx', '16');
    weakEl.setAttribute('fill', 'rgba(248, 113, 113, 0.08)');
    weakEl.setAttribute('stroke', '#F87171');
    weakEl.setAttribute('stroke-width', '4');
    weakEl.setAttribute('stroke-dasharray', '14 10');
    weakEl.setAttribute('visibility', 'hidden');
    frag.appendChild(weakEl);
    v.xrayLayer.appendChild(frag);
    v._xrayPool = { parent: v.xrayLayer, map, weakEl };
    return v._xrayPool;
  },

  renderXRay(cells = [], weakBox = null, ids = null) {
    const pal = {
      mastered:      { fill: 'rgba(52, 211, 153, 0.34)', stroke: 'rgba(52, 211, 153, 0.74)' },
      consolidating: { fill: 'rgba(245, 158, 11, 0.32)', stroke: 'rgba(245, 158, 11, 0.70)' },
      weak:          { fill: 'rgba(248, 113, 113, 0.44)', stroke: 'rgba(248, 113, 113, 0.92)' },
      untouched:     { fill: 'rgba(148, 163, 184, 0.14)', stroke: 'rgba(148, 163, 184, 0.32)' },
    };
    const F = BOARD.fretX;
    const targets = Array.isArray(ids) && ids.length ? ids : Object.keys(this.views);

    targets.forEach((id) => {
      const v = this.views[id];
      if (!v || !v.xrayLayer) return;
      const pool = this._ensureXRayPool(v);

      cells.forEach((c) => {
        const entry = pool.map[`${c.s}-${c.f}`];
        if (!entry) return;
        const status = c.status || 'untouched';
        if (entry.status !== status) {
          entry.status = status;
          const st = pal[status] || pal.untouched;
          entry.el.setAttribute('fill', st.fill);
          entry.el.setAttribute('stroke', st.stroke);
        }
      });

      const box = pool.weakEl;
      if (weakBox && weakBox.f1 >= 1 && weakBox.f2 >= weakBox.f1) {
        const wx0 = F[Math.max(0, weakBox.f1 - 1)] + 4;
        const wx1 = F[Math.min(F.length - 1, weakBox.f2)] - 4;
        const midX = (wx0 + wx1) / 2;
        const wy0 = stringYAt(weakBox.s1 || 2, midX) - 26;
        const wy1 = stringYAt(weakBox.s2 || 4, midX) + 26;
        box.setAttribute('x', wx0.toFixed(1));
        box.setAttribute('y', wy0.toFixed(1));
        box.setAttribute('width', Math.max(40, wx1 - wx0).toFixed(1));
        box.setAttribute('height', Math.max(40, wy1 - wy0).toFixed(1));
        box.setAttribute('visibility', 'visible');
      } else {
        box.setAttribute('visibility', 'hidden');
      }

      /* X-Ray 模式下高亮薄弱品号 */
      if (v.fretNumLayer) {
        v.fretNumLayer.querySelectorAll('.bf-num').forEach((el) => {
          const fn = Number(el.dataset.fret);
          const isW = !!(weakBox && fn >= weakBox.f1 && fn <= weakBox.f2);
          el.classList.toggle('is-weak', isW);
        });
      }
    });
  },

  /* ---------------------------------------------------------------- */
  /* 叠加层                                                             */
  /* ---------------------------------------------------------------- */
  _circle(v, cls, r, id, f) {
    const ns = 'http://www.w3.org/2000/svg';
    const c = document.createElementNS(ns, 'circle');
    const radius = r == null ? 24 : r;
    c.setAttribute('cx', v.x.toFixed(1));
    c.setAttribute('cy', v.y.toFixed(1));
    c.setAttribute('r', String(radius));
    c.setAttribute('class', cls);
    if (id) this._applyCenterScale(c, v, this._circleScale(id, radius, f));
    return c;
  },

  _markRadius(f) {
    const sp = this.cellSpan(f);
    const half = (sp[1] - sp[0]) / 2;
    return Math.max(10, Math.min(24, half - 2));
  },

  _label(v, str, cls, id, f, baseR) {
    const ns = 'http://www.w3.org/2000/svg';
    const t = document.createElementNS(ns, 'text');
    t.setAttribute('x', v.x.toFixed(1));
    t.setAttribute('y', v.y.toFixed(1));
    t.setAttribute('class', cls);
    if (cls && (cls.indexOf('bm-label') === 0 || cls.indexOf('q-mark-text') === 0)) {
      t.setAttribute('text-anchor', 'middle');
      t.setAttribute('dominant-baseline', 'central');
    }
    t.textContent = str;
    if (id) this._applyCenterScale(t, v, this._circleScale(id, baseR == null ? 24 : baseR, f));
    return t;
  },

  /* 仅压暗指板乌木/玫瑰木内缘的非目标弦（严格贴合梯形包边内侧，绝不溢出暖纸背景） */
  _boardInnerTop(x) {
    return 1492.0 + ((x - 960.0) / (3512.0 - 960.0)) * (1454.0 - 1492.0);
  },
  _boardInnerBot(x) {
    return 1730.0 + ((x - 960.0) / (3512.0 - 960.0)) * (1769.0 - 1730.0);
  },

  _dimOutOfRange(ov, id, skipLeft) {
    const minF = this.minFretOf(id);
    const maxF = this.maxFretOf(id);
    const maxSup = BOARD.maxFretSupported || 21;
    const ns = 'http://www.w3.org/2000/svg';
    const shade = (x0, x1) => {
      if (!(x1 - x0 > 4)) return;
      const p = document.createElementNS(ns, 'polygon');
      p.setAttribute('points', [
        [x0, this._boardInnerTop(x0)],
        [x1, this._boardInnerTop(x1)],
        [x1, this._boardInnerBot(x1)],
        [x0, this._boardInnerBot(x0)],
      ].map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '));
      p.setAttribute('class', 'board-range-dim');
      ov.appendChild(p);
    };
    const markLine = (x) => {
      const ln = document.createElementNS(ns, 'line');
      ln.setAttribute('x1', x.toFixed(1));
      ln.setAttribute('y1', this._boardInnerTop(x).toFixed(1));
      ln.setAttribute('x2', x.toFixed(1));
      ln.setAttribute('y2', this._boardInnerBot(x).toFixed(1));
      ln.setAttribute('class', 'board-range-edge');
      ov.appendChild(ln);
    };
    if (!skipLeft && minF > 0) {
      const leftX = this.cellSpan(minF)[0];
      shade(BOARD.fretX[0], leftX);
      markLine(leftX);
    }
    if (maxF < maxSup) {
      const rightX = this.cellSpan(maxF)[1];
      const endX = BOARD.fretX[maxSup];
      shade(rightX, endX);
      markLine(rightX);
    }
  },

  _dimStrings(ov, keepS, id) {
    const minF = this.minFretOf(id);
    const maxF = this.maxFretOf(id);
    const x0 = minF === 0 ? BOARD.fretX[0] : this.cellSpan(minF)[0];
    const x1 = BOARD.fretX[Math.min(maxF, BOARD.fretX.length - 1)];
    const idx = BOARD.strings.indexOf(keepS);
    if (idx < 0) return;
    const yAt = (i, x) => stringYAt(BOARD.strings[i], x);
    const mid = (i, j, x) => (yAt(i, x) + yAt(j, x)) / 2;
    const topEdge = (x) => (idx > 0 ? mid(idx, idx - 1, x) : this._boardInnerTop(x));
    const botEdge = (x) => (idx < BOARD.strings.length - 1 ? mid(idx, idx + 1, x) : this._boardInnerBot(x));
    const ns = 'http://www.w3.org/2000/svg';
    const poly = (pts) => {
      const p = document.createElementNS(ns, 'polygon');
      p.setAttribute('points', pts.map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '));
      p.setAttribute('class', 'board-dim');
      ov.appendChild(p);
    };
    if (idx > 0) poly([[x0, this._boardInnerTop(x0)], [x1, this._boardInnerTop(x1)], [x1, topEdge(x1)], [x0, topEdge(x0)]]);
    if (idx < BOARD.strings.length - 1) poly([[x0, botEdge(x0)], [x1, botEdge(x1)], [x1, this._boardInnerBot(x1)], [x0, this._boardInnerBot(x0)]]);

    const line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', x0.toFixed(1));
    line.setAttribute('y1', yAt(idx, x0).toFixed(1));
    line.setAttribute('x2', x1.toFixed(1));
    line.setAttribute('y2', yAt(idx, x1).toFixed(1));
    line.setAttribute('class', 'board-focus-string');
    ov.appendChild(line);
  },

  _dimCols(ov, dimS, id) {
    /* 压暗非发声弦必须盖满整条可见指板（到指板末端），不能停在当前练习范围 maxF（如 12 品），
       否则 12 品右侧的指板会露出来，看起来像遮盖断了一截。 */
    const x0 = BOARD.fretX[0];
    const x1 = BOARD.fretX[BOARD.fretX.length - 1];
    const ns = 'http://www.w3.org/2000/svg';
    const yAt = (i, x) => stringYAt(BOARD.strings[i], x);
    const mid = (i, j, x) => (yAt(i, x) + yAt(j, x)) / 2;
    const all = BOARD.strings;
    (dimS || []).forEach((s) => {
      const idx = all.indexOf(s);
      if (idx < 0) return;
      const topEdge = (x) => (idx > 0 ? mid(idx, idx - 1, x) : this._boardInnerTop(x));
      const botEdge = (x) => (idx < all.length - 1 ? mid(idx, idx + 1, x) : this._boardInnerBot(x));
      const p = document.createElementNS(ns, 'polygon');
      p.setAttribute('points', [[x0, topEdge(x0)], [x1, topEdge(x1)], [x1, botEdge(x1)], [x0, botEdge(x0)]]
        .map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '));
      p.setAttribute('class', 'board-dim');
      ov.appendChild(p);
    });
  },

  _bandRow(ov, fret, id, dimCols) {
    const f = Number(fret);
    if (!(f > 0)) return;
    const svgEl = (this.view(id) || {}).svg;
    if (!svgEl) return;
    const sp = this.cellSpan(f);
    const ns = 'http://www.w3.org/2000/svg';
    /* 蓝框左侧的按品区（1 品到 f-1 品）不可点击：在非静音弦上补齐同色暗遮罩
       左边缘与 _dimCols 一致取 BOARD.fretX[0]（紧贴琴枕），彻底消除琴枕旁的一条漏光缝隙。 */
    if (f > 1) {
      const dimSet = new Set(Array.isArray(dimCols) ? dimCols : []);
      const x0 = BOARD.fretX[0];
      const x1 = sp[0];
      const yAt = (i, x) => stringYAt(BOARD.strings[i], x);
      const mid = (i, j, x) => (yAt(i, x) + yAt(j, x)) / 2;
      const all = BOARD.strings;
      all.forEach((s, idx) => {
        if (dimSet.has(s)) return;
        const topEdge = (x) => (idx > 0 ? mid(idx, idx - 1, x) : this._boardInnerTop(x));
        const botEdge = (x) => (idx < all.length - 1 ? mid(idx, idx + 1, x) : this._boardInnerBot(x));
        const dp = document.createElementNS(ns, 'polygon');
        dp.setAttribute('points', [[x0, topEdge(x0)], [x1, topEdge(x1)], [x1, botEdge(x1)], [x0, botEdge(x0)]]
          .map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '));
        dp.setAttribute('class', 'board-dim');
        ov.appendChild(dp);
      });
    }
    const pad = 2;
    const kx = [
      { x: 960.1, y0: 1486.2, y1: 1736.8 },
      { x: 2985.8, y0: 1455.4, y1: 1767.6 },
      { x: 3511.8, y0: 1446.2, y1: 1776.8 },
    ];
    const edge = (x, key) => {
      if (x <= kx[0].x) return kx[0][key];
      for (let i = 1; i < kx.length; i += 1) {
        if (x <= kx[i].x) {
          const a = kx[i - 1];
          const b = kx[i];
          const t = (x - a.x) / (b.x - a.x);
          return a[key] + (b[key] - a[key]) * t;
        }
      }
      return kx[kx.length - 1][key];
    };
    const xL = sp[0] + pad;
    const xR = sp[1] - pad;
    const pts = [[xL, edge(xL, 'y0')], [xR, edge(xR, 'y0')],
      [xR, edge(xR, 'y1')], [xL, edge(xL, 'y1')]];
    const p = document.createElementNS(ns, 'polygon');
    p.setAttribute('points', pts.map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '));
    p.setAttribute('class', 'board-band');
    ov.appendChild(p);
  },

  _barreRect(ov, b, cls, id) {
    if (!b) return;
    const f = Number(b.f);
    if (!(f > 0)) return;
    const a = BOARD.strings.indexOf(b.s1);
    const c = BOARD.strings.indexOf(b.s2);
    if (a < 0 || c < 0) return;
    const iTop = Math.min(a, c);
    const iBot = Math.max(a, c);
    const sp = this.cellSpan(f);
    const cx = (sp[0] + sp[1]) / 2;
    const yOf = (i, x) => stringYAt(BOARD.strings[i], x);
    const r = this._markRadius(f);
    const sc = id ? this._circleScale(id, r, f) : null;
    const rx = sc ? r * sc.fx : r;
    const ry = sc ? r * sc.fy : r;
    const w = rx * 2;
    const yTop = yOf(iTop, cx) - ry;
    const yBot = yOf(iBot, cx) + ry;
    const ns = 'http://www.w3.org/2000/svg';
    const rect = document.createElementNS(ns, 'rect');
    rect.setAttribute('x', (cx - w / 2).toFixed(1));
    rect.setAttribute('y', yTop.toFixed(1));
    rect.setAttribute('width', w.toFixed(1));
    rect.setAttribute('height', (yBot - yTop).toFixed(1));
    rect.setAttribute('rx', rx.toFixed(1));
    rect.setAttribute('ry', ry.toFixed(1));
    rect.setAttribute('class', cls);
    ov.appendChild(rect);
  },

  paint(o = {}, id = 'fretboard') {
    const v = this.view(id);
    if (!v || !v.overlay) return;
    v.lastPaint = o;
    v.lastAspect = this._aspectRatio(id);
    const ov = v.overlay;
    ov.textContent = '';

    this._dimOutOfRange(ov, id, !!o.band);
    if (o.dimStrings && o.dimStrings.keep) this._dimStrings(ov, o.dimStrings.keep, id);
    if (o.dimCols && o.dimCols.length) this._dimCols(ov, o.dimCols, id);
    if (o.band) this._bandRow(ov, o.band, id, o.dimCols);

    (o.allNames || []).forEach((n) => {
      const p = this.cellCenter(n.s, n.f);
      ov.appendChild(this._circle(p, 'nm', 16, id, n.f));
      ov.appendChild(this._label(p, n.text, 'nm-text', id, n.f, 16));
    });

    (o.links || []).forEach((lk) => {
      if (!lk || !lk.a || !lk.b) return;
      const pa = this.cellCenter(lk.a.s, lk.a.f);
      const pb = this.cellCenter(lk.b.s, lk.b.f);
      /* 音程双点柔和弧线，呼应 Luthier 视觉语言 */
      const midX = (pa.x + pb.x) / 2;
      const midY = (pa.y + pb.y) / 2 - Math.min(90, Math.abs(pb.x - pa.x) * 0.14 + 28);
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', `M ${pa.x.toFixed(1)} ${pa.y.toFixed(1)} Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${pb.x.toFixed(1)} ${pb.y.toFixed(1)}`);
      path.setAttribute('class', 'ilink');
      path.setAttribute('fill', 'none');
      ov.appendChild(path);
    });

    if (o.hover) ov.appendChild(this._circle(this.cellCenter(o.hover.s, o.hover.f), 'bm hover', this._markRadius(o.hover.f), id, o.hover.f));
    if (o.hoverBarre) this._barreRect(ov, o.hoverBarre, 'barre hover', id);
    (o.barres || []).forEach((b) => {
      this._barreRect(ov, b, 'barre ' + (b.kind || 'picked'), id);
    });
    (o.picks || []).forEach((pk) => {
      ov.appendChild(this._circle(this.cellCenter(pk.s, pk.f), 'bm picked', this._markRadius(pk.f), id, pk.f));
    });
    (o.marks || []).forEach((m) => {
      const p = this.cellCenter(m.s, m.f);
      const r = this._markRadius(m.f);
      ov.appendChild(this._circle(p, 'bm ' + (m.kind || 'answer'), r, id, m.f));
      if (m.label) ov.appendChild(this._label(p, String(m.label), 'bm-label ' + (m.kind || 'answer'), id, m.f, r));
    });

    if (o.question) this._paintQuestion(ov, o.question, id);

    /* 高亮当前题目对应的品格标号，同时弱化答题区间外的品号 */
    if (v.fretNumLayer) {
      const activeFret = o.question ? Number(o.question.f) : -1;
      const minF = this.minFretOf(id);
      const maxF = this.maxFretOf(id);
      v.fretNumLayer.querySelectorAll('.bf-num').forEach((el) => {
        const fn = Number(el.dataset.fret);
        el.classList.toggle('is-active', fn === activeFret);
        el.classList.toggle('is-out', fn < minF || fn > maxF);
      });
    }

    /* 同步给 2.5D 同坐标 Canvas 星阵层（音程星轨 / 悬停柔光 / 题目标记微星芒 / 答对爆闪） */
    if (window.luthierFx && typeof window.luthierFx.syncPaint === 'function') {
      window.luthierFx.syncPaint(id, o);
    }
  },

  /* 题目语义锚点（视觉已 100% 升级为 luthierFx 2.5D 同坐标多态星芒，此处仅保留隐藏的语义节点兼容测试） */
  _paintQuestion(ov, q, id = 'fretboard') {
    const p = this.cellCenter(q.s, q.f);
    const isOpen = Number(q.f) === 0;
    const coreR = isOpen ? 20 : 34;
    const core = this._circle(p, 'q-dot', coreR, id, q.f);
    core.setAttribute('fill', `url(#targetGrad_${id})`);
    ov.appendChild(core);
  },
};

async function initBoardSvg() {
  const ok = await boardSvg.load();
  if (ok) boardSvg.resize();
  if (boardSvg.error) console.warn('[board] SVG 载入失败，交互已降级：' + boardSvg.error);
  return ok;
}
