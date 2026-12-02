# Grok 官方组件样式参考（KIMA 复刻圣经）

> 来源：grok.com 生产环境编译产物逐规则提取。
> - CSS：`cdn.grok.com/_next/static/chunks/*.css`（5 个 chunk，1MB）——Turbopack CSS Modules（`.grok-*` 混淆类），**规则体是明文**，token 引用完整
> - JS：`cdn.grok.com/_next/static/chunks/*.js`（160 个，经 web.archive.org 镜像下载）——组件库为 Base UI（React）+ Tailwind v4 runtime JIT；Tailwind 类字符串是明文
> - token 总表：`grok-tokens.txt`（499 个官方 token）
>
> **提取方法**：CSS 侧按 `var(--grok-*)` 消费者聚类（1292 条含 token 的规则全量索引）；JS 侧按邻近 role/aria 语义抽取类汤字符串。类名混淆（`grok-3v7k71`），但**选择器结构、状态限定、声明体全部可读**。
>
> 本文是后续所有复刻轮次的唯一官方事实来源。标 ⚠️ 的是官方与 KIMA 现值的冲突点。

## 一、官方状态体系（全库通用，最高优先级）

所有可点元素的状态色全部走 token，无一处手写：

| 状态 | 官方 token | 值（深/浅） | KIMA token | 状态 |
|---|---|---|---|---|
| 悬停 | `--grok-bg-hover` | 白5% / 白6% | `--kima-color-wash-hover` | ✅ 已对齐 |
| 次级填充 | `--grok-bg-secondary` | 白8% | `--kima-color-wash-secondary` | ✅ 已对齐 |
| 按下(active) | `--grok-bg-active` | 白10% / 白7% | `--kima-color-wash-active` | ✅ 已对齐 |
| 选中(强) | `--grok-bg-secondary-active` | 白16% | `--kima-color-wash-selected` | ✅ 已对齐 |
| 主按钮 hover | `--grok-bg-primary-hover` | #F8F8F7 / #40403E | `--kima-color-primary-hover` | ✅ 已对齐 |
| 主按钮 active | `--grok-bg-primary-active` | #D4D3CF / #1B1B1B | `--kima-color-primary-active` | ✅ 已对齐 |
| 菜单高亮 | `--grok-bg-hover`（data-highlighted 同 hover） | 同上 | 菜单项 `wash-hover` | ✅ 已对齐 |
| accent 选中底 | `--grok-bg-accent-secondary` | accent 14% | `--kima-color-accent-secondary` | ✅ 已对齐 |
| accent hover/active | `--grok-bg-accent-secondary-hover/active` | 18% / 24% | `--kima-color-accent-secondary-hover/active` | ✅ 已对齐 |
| danger/warn/success 同构 | `--grok-bg-danger-secondary` 等 | danger mix 14/18/24% | `--kima-color-error-secondary` 等 | ✅ 已对齐 |
| focus 环 | `--grok-border-focus-primary` | accent 80%(浅)/90%(深) | `--kima-color-focus-ring` | ✅ 已对齐 |

**按压形变（官方 active scale 档）**：官方 CSS 实测 `active:scale-95`、`active:scale-[0.92]`、`active:scale-[0.98]`、`active:scale-[0.99]` 四档。主按钮 `:active` 走 `--grok-bg-primary-active`（背景变档，不缩放）；小控件走 scale。KIMA `kima-press` 分档（0.96/0.97/0.98）在官方区间内。

**焦点环几何**：`--grok-focus-ring-width: 2px`（另有 1px 变体上下文）、`--grok-focus-ring-offset: 2px`。输入类 focus 用 `box-shadow: inset 0 0 0 var(--grok-focus-ring-width) var(--grok-border-focus-primary)`（内描边不占位）。

## 二、官方几何体系

### 控件高度六档（官方触摸优先的实现方式）
`xs 20 / sm 24 / md 28 / lg 32 / xl 36 / 2xl 44`（`--grok-control-height-*`）。

**官方触摸模式（关键发现）**：官方不把行高抬到 44，而是 **`data-touch-target` 属性 + 伪元素外扩命中区**：
```css
.grok-y20jty { --grok-touch-target-outset-inline-start: min(0px, (100% - 40px) / 2) }
/* before 伪元素按 outset 变量外扩，视觉 40 行获得 ±2px 命中扩展 */
```
即：**视觉行 40（row-height）或更小，命中区用伪元素补到 ≥44**。这是"官方触摸优先但视觉紧凑"的机制。

### 行几何公式（官方的行内垂直居中法）
```css
padding-block: calc((var(--grok-row-height) - var(--grok-line-height-compact)) / 2)
/* 例：菜单/列表行 = (40 - 20) / 2 = 10px 上下 */
padding-block: calc((var(--grok-control-height-lg) - var(--grok-line-height-compact)) / 2)  /* 控件行 */
```
官方不用固定 padding，全部「高度 token − 行高 token」对半分。⚠️ KIMA 组件普遍写死 padding，复刻时逐个换公式。

### 图标六档
`--grok-icon-size-xs 14 / sm 16 / md 16 / lg 18 / xl 20 / 2xl 24`；icon-button 尺寸 `--grok-icon-button-xs 14 / sm 16 / md 20 / lg 20 / xl 22`（按钮内图标比独立图标大一档）。

### 圆角消费实况（哪些组件用哪档）
| 档 | 消费者（实测规则） |
|---|---|
| control 10 | 菜单面板内项 `[data-menu-panel] *`、按钮、输入框、行内控件 |
| md 8 / lg 12 | 弹层内小块、次级面板（大量 `calc(±space)` 微调变体） |
| panel 16 | 设置行、侧栏分组卡（`calc(panel - 1px)` 用于 focus 内描边） |
| card 18 / alert 14 / island 22 / overlay 20 / composer 28 | 同规格表 |
| full | 药丸（触发器等） |
| highlight 2 | 微型高亮标记 |

## 三、Switch（官方 web 版）

### 证据
1. **组件层**：Base UI Switch（JS chunk `304v8ig9c0k8p.js`：`useRenderElement` + `SwitchRootContext` + `role="switch"` + `aria-checked`），与 KIMA 的 Reka Switch 同为无头库
2. **全站唯一 switch 皮肤类（cookie-consent 场景，`1eqhhq8j5i595.js` 明文，强证据）**：
   ```
   轨道: peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors
          focus-visible:ring-2 ring-offset-2 ring-primary/30；disabled:opacity-50
   底色: c ? "bg-primary hover:opacity-90" : "bg-primary/20 hover:opacity-90"
         （bg-primary 编译为 var(--fg-primary)；bg-primary/20 = fg-primary 混 20% 透明）
   拇指: pointer-events-none block size-5 rounded-full bg-[var(--cookie-consent-surface)] shadow-lg ring-0 transition-transform duration-150 ease-out
   位移: c ? "translate-x-5" : "translate-x-0"（=20px）
   ```
   `--cookie-consent-surface: var(--background)` → 拇指 = 页面底色（深色近黑/浅色近白，与 primary 反色）。
   `shadow-lg` 编译值：`0 0 30px -5px #0000001a, 0 0 6px -4px #0000001a`（大柔焦）。
   `transition-colors` 默认 150ms cubic-bezier(.4,0,.2,1)。
3. **`--toggle-border` / `--toggle-selected` 的真相（重要纠错）**：官方 CSS 定义了这两个 token，
   但全站 **无任何 switch 消费**。JS 唯一引用 `border-toggle-border` 的字符串是
   `"bg-surface-base border-b border-toggle-border"`——设置行的**底部分隔线**（border-b），
   与开关无关；`--toggle-selected` 无消费者。此前把它当「设置页 switch 边框轨道」属误读，产物已废弃。
4. **iOS 版**：UISwitch 64×28（第三方提取，弱证据；web 实测与它不同——手机 app 与网页端确实不一样）

### 官方 web 版结论（证据强度标注）
- 几何 **44×24 胶囊**（w-11/h-6，强证据）；thumb **20px**（size-5）；行程 **20px**（translate-x-5；44 − 2×2 border − 20 = 20 精确成立）
- 过渡 **thumb 150ms ease-out**、**轨道色 150ms cubic-bezier(.4,0,.2,1)**（强证据）
- 轨道色：**未选 primary 20% 透明底 → 选中 primary 实色**（强证据）；hover 轨道整体 opacity-90；disabled opacity-50
- 拇指色 = **页面底色**（--background，与 primary 反色）+ shadow-lg 大柔焦（强证据）
- focus：ring-2 ring-offset-2 ring-primary/30（强证据）

### KIMA 复刻（结构与多态取自 M3E，皮肤色取 Grok 语义）
> 2026-11 起 switch 按 M3E Switch 全源码重构：轨道 52×32、球 16/24/28 三态。下表是上一轮「纯 Grok 皮肤」的复刻记录，轨道几何与行程已被 M3E 结构取代，仅皮肤色映射仍然成立。现行值以 [`_tokens.scss`](../src/styles/_tokens.scss:117) 的 `--kima-switch-*` 为准。

| 维度 | 官方 Grok 皮肤类 | 现行 KIMA |
|---|---|---|
| 轨道尺寸 | 44×24（w-11/h-6） | `--kima-switch-width: 52px / height: 32px`（M3E） |
| 轨道边框 | border-2 透明占位（无边框视觉） | `border: 2px solid transparent` |
| 未选底 | bg-primary/20 | `color-mix(primary 20%, transparent)` |
| 选中底 | bg-primary 实色 | `var(--kima-color-primary)` |
| hover | opacity-90（轨道整体） | `opacity: 0.9` |
| 拇指 | 20px 页面底色 + shadow-lg | 未选 16 / 选中 24 / 按压 28，`var(--kima-color-surface)` + 官方 shadow-lg 编译值 |
| 行程 | 20px（translate-x-5） | `--kima-switch-travel`（52 − 24 − 4×2 = 20） |
| 过渡 | thumb duration-150 ease-out | M3E `--_switch-handle-position-effect` / `spring.fastEffects` |
| focus | ring-2 offset-2 primary/30 | 双层 box-shadow 等价实现 |

## 四、Menu / MenuItem（官方 web 版，实锤）

### 证据（全部来自编译 CSS 明文规则）
```
菜单面板：--grok-menu-min-width: 240px；min-width:var(--grok-menu-min-width)
面板圆角：data-menu-panel 场景 —— 项 radius-control(10)，面板 radius-lg(12)
带描述行：.grok-cgyb79:has([data-menu-item-description]) { grid-template-rows: minmax(control-height-lg,auto) auto }
项行高：min-height: var(--grok-control-height-lg) = 32px（含描述时主行 32）
列表行：.grok-6gajdt { min-height: var(--grok-row-height) } = 40px
行 padding 公式：padding-block: calc((row-height − line-height-compact)/2) = 10px
高亮：data-highlighted → --grok-bg-hover（wash 5-6%）
focus：grok-1ltdkro[data-highlighted] { box-shadow: var(--grok-elevation-menu) }
触摸：data-touch-target 伪元素外扩（见几何体系）
```

### KIMA 复刻（本轮执行）
| 维度 | 官方 | KIMA 现值 | 复刻值 |
|---|---|---|---|
| 项高 | 32（带描述 minmax 32+auto） | 44 | `--kima-control-height-lg` 32 |
| 项圆角 | radius-control 10 | radius-s 6 | radius-control |
| 行内边距 | 公式 (40−20)/2=10 / 控件公式 | space-2 8px | 官方公式 |
| 高亮 | wash-hover | wash-hover ✅ | 保持 |
| 触摸 | 伪元素外扩 | 行本体 44 | 视觉 32 + `::before` 外扩至 44 |

## 五、其余组件官方证据索引（下轮队列）

| 组件 | 官方证据位置 | 状态 |
|---|---|---|
| Button | `1f9fkh09ggx10.js` CVA 全量定义（下方专节） | **本轮复刻** |
| IconButton | 同 Button primitive（shape:square/circle 档） | **本轮复刻** |
| Modal/Dialog | `--grok-elevation-modal` + `radius-overlay` 20 + scrim #050505 50%/20% | token 齐（KIMA 已对齐，核对即可） |
| Popover | `--grok-elevation-menu`、radius-lg、`grok-1ltdkro[data-highlighted] box-shadow:elevation-menu` | token 齐 |
| Tooltip | 未挖到专属规则（推断用 radius-md 8 + popup 底 + elevation-raised） | 下轮 |
| Input | `--input/--input-border/--input-border-focus` token 组 + `.grok-15kpf4v:focus-visible { box-shadow: inset .5px border-secondary-translucent + 0 0 0 2px focus }`（双层：发丝内描+焦点外环） | 本轮对齐 |
| Checkbox | `.grok-3v7k71[data-checked] { border-color: bg-primary }` + `.grok-81daob [data-checked] { background: bg-primary }`——**实色 base 填充** | 本轮核对 |
| Radio | 官方 radio：`.grok-1mbvzu3[data-checked] { color: text-inverted }` 等 | 下轮 |
| Sidebar 行 | `grok-1bqitbp:hover` → bg-hover；40 行 + 公式 padding | 下轮 |
| Composer | `--grok-radius-composer: 28px`、`--grok-composer-max-input-height: 176px`、glass 三件套 | 下轮 |
| Chat 气泡 | `--grok-conversation-gutter/-inset`、message-actions-opacity 行 | 下轮 |
| Avatar | `.grok-*` rounded-full + `--grok-icon-size-2xl * 2` 容器 | 下轮 |
| Badge/Chip | JS 类汤：`shrink-0 gap-1.5 px-2 py-0.5 text-xs font-medium leading-4`（badge）；`gap-1 px-2.5 py-1 text-sm font-medium leading-5`（chip 行）；chip token `--chip: hsl(neutral-200/5-20%)` | 类汤已挖到 |
| Progress | `--grok-elevation-raised` 轨道 + bg-primary 填充 | 下轮 |
| Spinner | 未挖到专属 | 下轮 |
| CodeBlock | `--grok-terminal-bg` 深 #111、radius-lg、IBM Plex Mono 0.9em | 已对齐 |
| Toast | `data-sonner-toast`（官方用 sonner）`grok-x4j1wy:has([data-close-button]) padding-inline-end: calc(control-xs + space-2)`；radius-alert | 已对齐（snackbar v2） |
| Pagination | 未挖到专属 | 下轮 |
| Tabs | `--active-tab-*` clip-path inset 变量组（官方 tab 指示器用 clip-path 动画） | 下轮 |

### 已挖到的 JS 类汤（Button/Badge 族，待逐档映射）
```
badge:    shrink-0 gap-1.5 px-2 py-0.5 text-xs font-medium leading-4
chip 行:  gap-1 px-2.5 py-1 text-sm font-medium leading-5
avatar 行: h-5 shrink-0 gap-0.5 px-1 align-top text-sm leading-5
卡片内联按钮: bg-button-secondary-fill font-normal text-fg-secondary
描边输入:  border border-border-l3 bg-transparent text-fg-primary
侧栏行:   relative flex w-full min-w-0 flex-col cursor-default + before 外扩
文件输入:  file:border-0 file:bg-transparent file:text-sm file:font-medium
链接:    whitespace-nowrap align-baseline text-fg-accent transition-colors duration-150
```

## 七、Button / IconButton（官方 CVA 全量，实锤）

来源：`1f9fkh09ggx10.js`（class-variance-authority 明文）。

### 基础类（所有变体共享）
```
leading-[1.4] tracking-[-0.2px] cursor-pointer
outline-hidden focus:outline-hidden focus-visible:ring-1
disabled:opacity-50 disabled:pointer-events-none
transition-colors duration-100        ← 官方按钮过渡 100ms（颜色）
[&_svg]:shrink-0  select-none
```

### 变体
```
primary:           bg-button-filled text-fg-invert border border-border-invert-l1
                   hover:bg-button-filled-hover active:bg-button-filled-active
muted:             bg-button-secondary-fill text-fg-primary hover:bg-…-hover active:bg-…-active
brand-muted:       bg-fg-accent/10 text-fg-accent hover:bg-fg-accent/15 active:bg-fg-accent/20
ghost:             text-fg-secondary hover:bg-button-secondary-fill-hover active:bg-…-active
                   hover:text-fg-primary border border-transparent
outline:           border border-border-l2 text-fg-primary hover:bg-button-secondary-fill-hover active:…
destructive:       bg-button-danger-fill text-fg-danger hover/active 档
destructive-fill:  bg-fg-danger text-fg-invert border border-border-invert-l1 hover:bg-fg-danger/90 active:bg-fg-danger/80
```

### 尺寸档（height + radius + padding + 字号）
```
xs:  h-5  (20) rounded-md(6)  gap-1 px-1.5 text-xs(12)
sm:  h-6  (24) rounded-lg(8)  px-2.5       text-xs
md:  h-7  (28) rounded-lg(8)  gap-1 px-2.5 text-xs
lg:  h-8  (32) rounded-xl(12) gap-1 px-2.5
xl:  h-10 (40) rounded-xl(12) px-4 py-2
2xl: h-11 (44) rounded-xl(12) px-5
```

### 形状复合（icon button = square/circle）
```
square/circle + xs:  w-5 p-0.5     (20px 方/圆)
square/circle + sm:  w-6 p-1       (24)
square/circle + md:  w-7 p-1.5     (28)
square/circle + lg:  w-8 px-1.5 py-1.5 (32)
square/circle + xl:  h-10 w-10 p-2     (40)
square/circle + 2xl: h-11 w-11 p-2.5   (44)
pill: rounded-full（药丸）
```

### KIMA 映射
- 官方 `--grok-control-height-*` = KIMA 同名 token（已对齐）
- 官方 h-10(40)/h-11(44) 是按钮主力档——KIMA 按钮 `min-height` 取 `--kima-button-height-s` = 40（`_tokens.scss`），落在官方 xl 档
- rounded-lg(8)=radius-md、rounded-xl(12)=radius-lg、rounded-md(6)=radius-sm——按钮圆角是 **md/lg 档**，不是 radius-control(10)！⚠️ 前两轮把按钮改到 radius-control 是**误对齐**（10px 是菜单项/输入框档），官方按钮 rounded-lg/xl = 8/12。现行代码：基座 `--kima-radius-lg`，默认 `shape="round"` 覆盖为药丸，`shape="square"` 回到 12
- transition-colors duration-100——KIMA 按钮 hover 过渡对齐 100ms
- ghost hover = wash-secondary 档（官方 button-secondary-fill-hover）、文字 fg-secondary→fg-primary

## 八、官方挖不到、需要推导的组件

| 组件 | 推导依据 |
|---|---|
| Tooltip | 规格 12px 字；弹层底/阴影用 popup+raised 档（token 推导）。官方 chunk 无 tooltip 皮肤类（设置页 chunk 未下载全） |
| Spinner | 官方 loading 用 accent 点动画（chat 场景旁证）；无专属类汤 |
| Progress | 官方 chunk 无 h-1/rounded-full 进度条类汤（官方可能内建在图表库）；KIMA 维持 token 推导（track layer 档 + fill primary） |
| Breadcrumb | 官方 `ChevronRightSmIcon`（chunk 3rfjzjz5imsjd 明文图标名）→ KIMA 分隔图标对齐 |
| Avatar | 官方 `size-10(40) place-items-center rounded-full bg-surface-l3`（chunk 0lugeiyrj6vdx）——KIMA 40 档 ✓ |

### 本轮审计补充（运行时实测口径）
- **测量污染警示**：真鼠标 hover/active 测量在长页面（lab 平铺）会被 sticky 顶栏与滚动锚定干扰，读到 `oklab(0.999…)` 近白假象——静态验证用 `getComputedStyle(el, ':hover')` 伪类读法复核，全库 hover 反馈实为齐全。
- Badge 官方类汤 `shrink-0 gap-1.5 px-2 py-0.5 text-xs font-medium leading-4` 与 KIMA 实测（min-h 20/px 8/药丸/12px 字）几何一致，无需改动。

## 九、官方「伪元素外扩命中区」模式（KIMA 落地）

官方：`[data-touch-target]` 标记 + `--grok-touch-target-outset-*` + `::before` 扩展。
KIMA 落地：菜单项视觉 32px，`::before` 只用 `inset-block` 纵向补到 `--kima-touch-target`（48px），横向 `inset-inline: 0`——行本身已远超 44 下限，横向外扩只会让滚动容器的 `scrollWidth` 溢出；与 `kima-state-layer` 的 `::after` 结构同栖（一个管命中一个管高亮）。

## 十、浮层伸缩与提示条（2026-12 现行实现）

小浮层（menu / select / combobox / popover / split-button 菜单）的进出场在 `_tokens.scss` 末尾统一：`scaleY` 从 `--kima-popup-stretch-from`（0.2）到 1，`transform-origin` 由 Reka 写入的 `data-side` 钉住锚点边（`bottom`→`top`，`top`→`bottom`，左右同理），左右开时改走 `scaleX`；进场 `--kima-popup-enter`（240ms，ζ=0.65 欠阻尼弹簧的 `linear()` 采样，峰值 6.8%），退场 `--kima-popup-exit`（160ms 加速）。全部走 `transition` + `@starting-style`，无动画库，中途改主意从当前帧反向。旧的 `scale(.96)` 整块淡入放大与 `translateY ±8px` 位移都已删除——位移会让起点离开锚点边，把方向感搞反。

Snackbar 不走这条通道：它有自己的常驻 `transition`（进场 240ms / 退场 160ms），底距由 `--kima-snackbar-offset` 驱动（桌面 24、窄屏 16、`fab` 88、`offset` 覆盖），同屏最多 3 条由 [`snackbar-stack.js`](../src/utils/snackbar-stack.js:1) 分配槽位。视觉是「弹层实色 + `radius-alert` 14 + menu 阴影」，不是 M3 反色条。详见 [Snackbar v2](snackbar-v2.md)。
