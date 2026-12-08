/* ============================================================================
 *  Acoustic Fretboard Studio · Mobile Cosmos & Glass Planets Homepage Enhancer
 *
 *  设计铁律：
 *    1. 仅负责在移动端主页（≤ 760px）为真实 #homeView 挂载星空底幕、3 颗景深小卫星、
 *       以及 4 颗真实模式按钮（#homePickNote/Pos/Chord/Interval）的玻璃星云光学层；
 *    2. 桌面端（> 760px）所有注入元素均通过 CSS 彻底 display:none !important，零视觉干扰；
 *    3. 零改动 home-intro.js 与吉他坐标，完全复用原生点击事件、音频引擎与旋转推镜动画。
 * ========================================================================== */
(function () {
  'use strict';

  const PLANETS = [
    { id: 'homePickNote',     tag: '0–12品听音', color: '#F2B857', shard: 'note' },
    { id: 'homePickPos',      tag: '全指板寻位', color: '#67ECFF', shard: 'pos' },
    { id: 'homePickChord',    tag: '8,437指法',  color: '#D99BF8', shard: 'chord' },
    { id: 'homePickInterval', tag: '跨弦辨音程', color: '#4DF0A5', shard: 'interval', intervalSvg: true },
  ];

  const STARS = [
    [6,8,1.8,3.2,-0.4],[14,17,1.4,4.4,-1.8],[21,7,2.1,3.6,-2.2],[31,13,1.3,4.8,-0.9],
    [41,6,1.7,3.9,-1.3],[52,15,1.5,4.5,-2.7],[63,8,2.2,3.4,-0.6],[74,14,1.6,4.2,-1.9],
    [85,7,1.9,3.7,-2.4],[93,15,1.5,4.1,-1.1],[10,29,1.4,4.9,-1.1],[27,25,1.5,3.5,-2.0],
    [47,22,1.6,3.3,-0.5],[68,24,1.4,4.6,-0.7],[87,28,1.8,3.8,-1.5],[5,43,1.3,5.0,-2.6],
    [18,46,1.2,4.6,-1.6],[38,39,1.3,4.2,-2.1],[59,38,1.2,4.5,-1.4],[81,42,1.5,4.1,-0.8],
    [94,45,1.6,3.7,-2.0],[11,61,1.5,4.4,-0.9],[26,67,1.4,3.9,-1.7],[44,63,1.2,4.8,-2.3],
    [66,64,1.4,4.7,-2.3],[83,59,1.7,3.6,-1.2],[92,69,1.4,4.2,-2.5],[7,78,1.6,3.8,-0.6],
    [19,84,1.8,4.1,-1.9],[35,79,1.3,4.9,-2.5],[48,86,1.5,3.7,-1.8],[57,76,1.3,4.3,-0.6],
    [71,83,1.7,3.5,-1.2],[84,79,1.5,4.5,-2.1],[95,85,1.9,3.9,-0.8],[15,93,1.4,4.4,-1.4],
    [39,92,1.2,5.1,-2.8],[62,93,1.5,3.8,-0.5],[79,91,1.6,4.2,-1.7],[29,53,1.1,5.2,-2.9],
    [75,51,1.2,4.8,-1.0],[49,49,1.3,4.3,-1.6],
  ];

  function isMobileViewport() {
    return window.matchMedia && window.matchMedia('(max-width: 760px)').matches;
  }

  function spawnStarShock(btn, color) {
    if (!isMobileViewport() || !btn) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = btn.getBoundingClientRect();
    if (!rect.width) return;
    const ring = document.createElement('span');
    ring.className = 'mob-star-shock';
    ring.setAttribute('aria-hidden', 'true');
    ring.style.left = (rect.left + rect.width / 2) + 'px';
    ring.style.top = (rect.top + rect.height / 2) + 'px';
    ring.style.setProperty('--shock-col', color || '#67ECFF');
    document.body.appendChild(ring);
    setTimeout(() => ring.remove(), 700);
  }

  function mountCosmosBackdrop() {
    if (document.querySelector('.mob-home-cosmos')) return;
    const wrap = document.createElement('div');
    wrap.className = 'mob-home-cosmos';
    wrap.setAttribute('aria-hidden', 'true');

    const sky = document.createElement('div');
    sky.className = 'mob-cosmos-sky';

    const milkyway = document.createElement('div');
    milkyway.className = 'mob-milkyway';

    const clouds = document.createElement('div');
    clouds.className = 'mob-nebula-clouds';

    const starfield = document.createElement('div');
    starfield.className = 'mob-starfield';

    // 4 颗边角十字衍射星芒（主页与模式内避开指板与按钮，均保持璀璨）
    [
      { left: '22%', top: '16%',   s: '36px', d: '4.2s', cls: 'f-top f-top-l' },
      { left: '86%', top: '15%',   s: '24px', d: '5.4s', cls: 'f-top f-top-r' },
      { left: '14%', top: '84%',   s: '28px', d: '4.8s', cls: 'f-bot' },
      { left: '84%', top: '86%',   s: '22px', d: '5.1s', cls: 'f-bot' },
    ].forEach((f) => {
      const sp = document.createElement('span');
      sp.className = 'mob-star-flare ' + f.cls;
      sp.style.cssText = `left:${f.left};top:${f.top};--s:${f.s};--d:${f.d};`;
      sp.innerHTML = '<b></b>';
      starfield.appendChild(sp);
    });

    STARS.forEach(([x, y, sz, d, dl]) => {
      const i = document.createElement('i');
      i.style.cssText = `left:${x}%;top:${y}%;width:${sz}px;height:${sz}px;--d:${d}s;--dl:${dl}s;`;
      starfield.appendChild(i);
    });

    wrap.appendChild(sky);
    wrap.appendChild(milkyway);
    wrap.appendChild(clouds);
    wrap.appendChild(starfield);

    document.body.prepend(wrap);
  }

  function mountMicroMoons(homeView) {
    if (homeView.querySelector('.mob-micro-moons')) return;
    const box = document.createElement('div');
    box.className = 'mob-micro-moons';
    box.setAttribute('aria-hidden', 'true');
    box.innerHTML =
      '<span class="mob-micro-moon m1"></span>' +
      '<span class="mob-micro-moon m2"></span>' +
      '<span class="mob-micro-moon m3"></span>';
    const rings = homeView.querySelector('.luthier-home-rings');
    if (rings && rings.nextSibling) {
      homeView.insertBefore(box, rings.nextSibling);
    } else {
      homeView.prepend(box);
    }
  }

  function enhancePlanetButton(cfg) {
    const btn = document.getElementById(cfg.id);
    if (!btn || btn.dataset.mobPlanetMounted === '1') return;
    btn.dataset.mobPlanetMounted = '1';

    // 1. 球体光学裁剪层（内部动态星云、左上玻璃月牙高光、右下焦散光、球内微星尘）
    const clip = document.createElement('span');
    clip.className = 'mob-planet-fx mp-clip';
    clip.setAttribute('aria-hidden', 'true');
    clip.innerHTML =
      '<span class="mp-nebula"></span>' +
      '<span class="mp-specular"></span>' +
      '<span class="mp-caustic"></span>' +
      '<span class="mp-spark s1"></span>' +
      '<span class="mp-spark s2"></span>';
    btn.prepend(clip);

    // 2. 倾斜星环 + 绕轨晶粒
    const orbit = document.createElement('span');
    orbit.className = 'mob-planet-fx mp-orbit';
    orbit.setAttribute('aria-hidden', 'true');
    btn.appendChild(orbit);

    const shard = document.createElement('span');
    shard.className = 'mob-planet-fx mp-shard mp-shard-' + cfg.shard;
    shard.setAttribute('aria-hidden', 'true');
    btn.appendChild(shard);

    // 3. 音程模式专属精致双点弧线 SVG（替代较单薄的字符 ⌒）
    if (cfg.intervalSvg) {
      const ico = document.createElement('span');
      ico.className = 'mob-planet-fx mp-interval-svg';
      ico.setAttribute('aria-hidden', 'true');
      ico.innerHTML =
        '<svg width="22" height="14" viewBox="0 0 24 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">' +
          '<path d="M4 11 Q12 1 20 7"/>' +
          '<circle cx="4" cy="11" r="2" fill="currentColor" stroke="none"/>' +
          '<circle cx="20" cy="7" r="2" fill="currentColor" stroke="none"/>' +
        '</svg>';
      btn.appendChild(ico);
    }

    // 4. 球内精炼短标胶囊
    const tag = document.createElement('span');
    tag.className = 'mob-planet-fx mp-tag';
    tag.textContent = cfg.tag;
    btn.appendChild(tag);

    // 5. 点击时触发专属色星环冲击波（原生点击与旋转推镜照常执行）
    btn.addEventListener('click', () => {
      spawnStarShock(btn, cfg.color);
    });
  }

  function init() {
    const homeView = document.getElementById('homeView');
    if (!homeView) return;
    mountCosmosBackdrop();
    mountMicroMoons(homeView);
    PLANETS.forEach(enhancePlanetButton);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
