# 吉他指板记忆训练

纯前端静态网页版的吉他指板记忆练习工具，打开就能练，不需要安装或登录。

在线地址：<https://akifeath.github.io/guitar-fretboard/>

![主页入场与指板切换](screenshots/demo-intro.gif)

## 四个练习模式

| 模式 | 练什么 |
|---|---|
| **音名** | 指板标出弦和品位，选出对应的音名（支持 2–12 个选项或全部允许音级） |
| **找位置** | 给定一个音名，在指板上点出它在当前范围内的全部位置（分「单弦寻音」和「全板寻音」） |
| **和弦** | 收录 8,437 条真人可按指法。支持「按名摆指」（拖动选弦位、右键或触屏「横按模式」画横按）和「看指辨名」 |
| **音程** | 分「两点辨音程」和「起点寻目标」，可设上下行方向、跨八度匹配与启用音程范围 |

![和弦摆指、错音碎裂与自动复现](screenshots/demo-chord.gif)

<details>
<summary>查看各模式静态高清截图</summary>

![音名模式](screenshots/mode-note.jpg)

![找位置模式](screenshots/mode-pos.jpg)

![和弦模式](screenshots/mode-chord.jpg)

![音程模式](screenshots/mode-interval.jpg)

</details>

## 界面与功能

- **双主题切换**：提供「暗夜舞台」与「暖纸工坊」两套配色和木吉他 SVG 图形。
- **把位切换与镜头跟随**：指板上方可直接切换 `1–5`、`0–12`、`5–12`、`12–21` 或 `全琴（0–21）`（和弦模式为 `0–5`、`0–12`、`5–12`、`全琴`），指板视野和出题范围会同步切换。
- **指板掌握度透视**：长按 `Tab`（或点击音名模式底部控制栏的「指板透视」开关），可在 0–21 品全指板上查看各格的掌握状态，并标出当前错误率较高的品位区间。
- **真实采样与音孔交互**：内置 125 个分弦木吉他采样（E2–C6，6 弦逐弦独立音色），支持出题自动发声、和弦上下扫弦试听；推入全琴视野看到音孔时，点击音孔可直接重听当前题目。
- **本地记录与迁移**：四个模式的练习记录、卡片熟练度、限时、音量和筛选条件相互独立，保存在浏览器的 `localStorage` 中。换设备或换域名时，可在「设置 → 数据与重置」中导出或导入 JSON 备份。

![双主题切换（暗夜舞台 / 暖纸工坊）](screenshots/demo-theme.gif)

![全琴镜头切换与 X-Ray 掌握度透视](screenshots/demo-xray.gif)

## 移动端页面

针对 `760px` 以下竖屏单独重做了移动端布局：主页改为木吉他居中、四模式入口环绕排布；练习页精简了顶栏与计秒信息，切到「全琴」视角时会自动将当前题目品位居入 1:1 全景视野，并可通过指板下方的迷你把位标尺左右拖曳查看 0–21 品。

<p align="center">
  <img src="screenshots/mobile-home.jpg" width="200" alt="移动端主页" />
  <img src="screenshots/mobile-note.jpg" width="200" alt="移动端音名模式" />
  <img src="screenshots/mobile-fullcam.jpg" width="200" alt="移动端全琴追焦与把位标尺" />
  <img src="screenshots/mobile-chord.jpg" width="200" alt="移动端和弦模式" />
</p>

<details>
<summary>查看主页与透视高清截图</summary>

![主页（暗夜舞台）](screenshots/home-night.jpg)

![暖纸工坊主题](screenshots/home-warm.jpg)

![全指板掌握度透视](screenshots/xray-mode.jpg)

</details>

## 快捷键

- `Space`：开始练习 / 重听当前题目
- `Enter`：开始 / 提交答案 / 下一题
- `1`–`9`：快速选择选项（和弦摆指玩法中 `1`–`6` 用于将对应弦切回静音）
- `Tab`（长按）：开启指板掌握度透视
- `M`：静音 / 取消静音
- `Esc`：退出透视 / 关闭弹窗 / 返回主页

## 本地运行

直接双击 `index.html`（`file://` 协议）也可使用，但由于浏览器对本地 `fetch` 的限制，音频会退回到 `<audio>` 降级通道。如果希望使用完整的 Web Audio 混响和采样加载，请在当前目录起一个静态服务器后打开：

```powershell
# 任选其一，然后在浏览器打开 http://127.0.0.1:8080/
npx serve .
python -m http.server 8080
```

## 仓库说明

本仓库为 GitHub Pages 发布副本，只包含站点运行所需的静态文件，源码、构建脚本与测试套件在本地开发目录维护（请勿直接手改 `app.js` 等构建产物）。

```text
index.html              入口页面
style.css               基础样式
luthier.css             双主题与 2.5D 舞台样式
luthier-shatter.css     按钮与控件样式
app.js                  主程序（构建产物）
board-svg.js            SVG 指板坐标、命中与标注
board-svg-source.js     双主题指板 SVG 内联源（构建产物）
guitar-data.js          双主题整琴 SVG 内联源（构建产物）
chord-theory.js         和弦理论层（构建产物）
chord-bank-data.js      8,437 条和弦题库（构建产物）
interval-theory.js      音程理论层（构建产物）
home-intro.js           主页与转场动画
luthier.js              主题切换、导航、抽屉、透视与 HUD 控制
luthier-fx.js           Canvas 星点连线与弦颤动效
luthier-shatter.js      控件增强与矢量图标装配
mobile.css              移动端（≤ 760px）专属样式
mobile-home.js          移动端主页星空与环绕卡片增强
mobile-cam.js           移动端全琴 1:1 智能追焦与迷你标尺
assets/guitar/          指板与整琴源 SVG
assets/favicon.png      木吉他标签页图标（64×64）
assets/apple-touch-icon.png  主屏幕应用图标（180×180）
favicon.ico             多分辨率站点图标
samples/acoustic/       125 个分弦木吉他采样（E2–C6）
screenshots/            文档截图与动图
.nojekyll               让 GitHub Pages 原样发布，跳过 Jekyll
```

## 兼容性

推荐使用较新版本的 Chrome、Edge、Safari 或 Firefox。移动端触屏可用，和弦摆指可通过操作栏的「横按模式」开关配合拖动设置大横按。

## 更新记录

### 2026-12-08（音色升级与移动端修复）
- 音频采样从 35 个全局单音升级为 125 个分弦独立木吉他采样（`E2–C6`），并采用首秒 12 锚点音骨架加载 + 后台并发补齐，兼顾首屏响应与真实弦别音色。
- 修复移动端和弦横按交互：为指板补充 `touch-action: none` 与 `user-select: none`，防止竖向跨弦拖拽被滚屏劫持触发 `pointercancel`；修正带「钉子弦」题目的横按起手与跨钉判定，以及指板边缘与静音弦的拖拽夹逼截齐。
- 修复从和弦模式切出或返回主页时漏清错题延迟复现定时器（`pendingReveal`）导致的音频泄露。
- 放宽自定义一轮题量读取范围至 `1–30`，并为按钮与把位芯片的 `:hover` 样式补全 `:not(:disabled)` 守卫。

### 2026-12-08（移动端 UI 改版）
- 新增移动端（`≤ 760px`）专属 UI 与交互模块（`mobile.css`、`mobile-home.js`、`mobile-cam.js`），桌面端布局保持不变。
- 重构移动端主页为星空背景与环绕式玻璃入口，精简了练习页的单行顶栏、抬头计秒条、选项按键排布与底部声音控制栏。
- 新增移动端「全琴」1:1 全景镜头与题目自动追焦，指板下方提供 `0–21` 品迷你把位标尺可自由拖曳；音程跨度超出单屏时支持边缘快捷跳转及「同屏看 A–B」缩览。

### 2026-12-06
- 界面改版为「暗夜舞台 / 暖纸工坊」双主题木吉他舞台，加入入场旋转推镜与返回倒放收镜动画。
- 指板标点改为同透视 Canvas 星芒与星座连线，加入拨弦弦颤动效、音名答错纠偏光束以及音孔共振计时 HUD。
- 顶栏支持四模式直接切换，原右侧统计面板收进「数据」抽屉，并统一了矢量线稿图标。
- 指板上方新增把位镜头芯片（扩展支持 `5–12` 中把位与 `12–21` 高把位聚焦），长按 `Tab` 可开启 0–21 品 X-Ray 掌握度透视。
- 和弦模式新增按名摆指答错后自动碎裂红星并复现正确答案的功能。
- 将浏览器标签页图标从系统 Emoji 替换为透明背景的木吉他图标。

### 2026-11-10
- 初始发布版上线，包含音名、找位置、和弦（8,437 条指法）、音程四个练习模式与 35 个木吉他采样。
