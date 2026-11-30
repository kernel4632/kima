# 感知圆角（radius normalization）

宿主只传一个圆角，组件按自身短边自动归一：**同一观感在任何尺寸上成立**，不会出现
「小控件圆角糊成一坨、大面板圆角细得像没切」。

## 1. 为什么不用 CSS 容器查询（三案实测）

测试页：1000 个盒子 + 两种容器类型 + 一个共享 ResizeObserver，Edge（Chromium 158）
实测，数据来自 `agent-browser eval`。

### 方案 A：`container-type: inline-size` + `cqmin`

| 盒子 | 100cqw | 100cqh | 100cqmin | `border-radius: min(30cqmin, 999px)` |
|---|---|---|---|---|
| 100×40 | 100.00px | **586.00px** | 100.00px | **175.80px** |
| 100×200 | 100.00px | **586.00px** | 100.00px | **175.80px** |
| 64×32 | 64.00px | **586.00px** | 64.00px | **175.80px** |

结论：

- `container-type: inline-size` 只建立**行向**容器，`cqh` / `cqmin` 在**最近的容器查询祖先**
  （测试里是视口，586px 高）上解析，不是元素自身高度。`cqmin` 因此退化成 `cqw`。
  **拿不到短边，方案 A 直接出局**——它连最核心的「短边」都测不到。
- 代价实测（同一台机器，1000 盒）：
  - `inline-size` 容器：自动宽内联控件**忽略内容宽度**——64px 宽按钮缩成 32px；
    `container-type: size` 则让内容高度归零（80px 文案容器高 0）。
  - `position: sticky` 在 `inline-size` 容器内仍正常（顶到 0），`position: absolute; inset: 0`
    子元素尺寸也正常；`position: fixed` 后代**被容器包含**（被裁到容器坐标系）。
  - 1000 盒布局：普通 2.0ms → `inline-size` 4.7ms（+135%）。
  - KIMA 的容器纪律是「内容撑高、禁止写死宽高」，`inline-size` 不影响块高，但
    **会让自动宽的内联控件塌成 0 宽**（按钮 / 徽章 / 图标钮全是 `inline-flex`），
    需要每个组件额外 `width: fit-content` 兜底——组合性风险高。

### 方案 B：`ResizeObserver` 注入 `--kima-radius-short`

- 一个共享 ResizeObserver，1000 个目标首轮回调 1.4ms（单帧预算 16.7ms 的 8%）；
  日常一屏几十个控件可忽略。
- 只写两个自定义属性（`--kima-radius-short` 等），不触发样式重算风暴；
  圆角改的是 paint-only 属性，布局零抖动。
- 读取 `borderBoxSize`（不是 `contentRect`），不受按下缩放 `transform` 影响；
  隐藏 / `display:none` 时给 0，代码保留上一帧值或回落到参考 40px。
- 缺点：需要 JS；SSR 首屏在脚本执行前按参考短边 40px 渲染（`radius="12"` 即 12px），
  水合后一帧内归位。

### 方案 C：按 `size` prop 查表

- 零 JS、零观察器，但**只认组件声明的档位**，不认宿主实际尺寸：
  同一 `size` 下内容把高度撑大（多行文字、大图标）就失真；
  跨组件要维护 N 张表，新增档位就漏。违背「传一个圆角、按实际大小归一」的初衷。

### 选定：B（ResizeObserver）

理由只有一条：**只有它能拿到元素自身的真实短边**。A 拿不到高度，C 拿不到实际尺寸。
Cost 用共享观察器摊平，且只在宿主显式传 `radius` 时启用（零传参 = 零观察器）。

## 2. 数学模型

```
S0    = 40px                     参考短边（库内控件基准高 --kima-button-height-s）
r     = 宿主传的参考圆角
ratio = r / S0
short = min(border-box width, border-box height)
实际圆角 = clamp(MIN, ratio × short, MAX)
```

- `MIN = 2px`：小控件不糊成直角（6px 圆点徽章 → 1.8px → 2px）。
- `MAX = 22px`：大面板不出现夸张大圆角（800px 卡片不会变 240px）；
  上限对齐库内 panel/card 档（16–22px）。
- 归一在短边 ≤ 73px（22 / 0.3）时严格成立；超过 73px 由 MAX 接管。

示例：`radius="12"`（ratio 0.3）

| 短边 | ratio × short | 实际 | 备注 |
|---|---|---|---|
| 20（徽章） | 6.0 | 6.0 | 同比 |
| 32（小按钮） | 9.6 | 9.6 | 同比 |
| 40（基准） | 12.0 | 12.0 | 参考点 |
| 64 | 19.2 | 19.2 | 同比 |
| 200 | 60.0 | **22.0** | 撞 MAX |

## 3. 参数表

### 3.1 CSS 变量（`_tokens.scss`，唯一来源）

| 变量 | 值 | 作用 |
|---|---|---|
| `--kima-radius-ref` | `40px` | 参考短边 S0 / 无 JS 时的回落短边 |
| `--kima-radius-min` | `2px` | 归一下限 |
| `--kima-radius-max` | `22px` | 归一上限 |
| `--kima-radius-short` | 运行时写入 | 元素当前短边（border-box） |
| `--kima-radius-ratio` | 运行时写入 | `r / 40`，数字传参折算结果 |
| `--kima-radius-ratio-<name>` | 见下表 | 语义名 → 比例 |

### 3.2 语义名 → 比例（ratio = 参考像素 / 40）

| 名字 | 参考像素 | ratio | 名字 | 参考像素 | ratio |
|---|---|---|---|---|---|
| `xs` | 4 | 0.10 | `alert` | 14 | 0.35 |
| `sm` / `s` | 6 | 0.15 | `panel` | 16 | 0.40 |
| `md` / `m` | 8 | 0.20 | `card` | 18 | 0.45 |
| `control` | 10 | 0.25 | `overlay` / `xl` | 20 | 0.50 |
| `lg` / `l` | 12 | 0.30 | `island` | 22 | 0.55 |

`full` / `round`：药丸档，直接 `--kima-radius-full`，不参与归一。
`0`：明确直角，不参与 clamp 下限（`data-kima-radius="square"`）。
未识别的字符串：忽略，组件保持默认圆角。

数字传参：`radius="12"`（或 `:radius="12"`、`radius="12px"`）→ ratio 0.3。
数字是**参考短边 40px 上的观感**，不是任何具体元素的像素值。

### 3.3 局部覆盖

上下限是变量，可在组件或宿主上局部改写：

```html
<kima-dialog radius="24" style="--kima-radius-max: 32px">…</kima-dialog>
```

## 4. 用法

```html
<!-- 不传：组件现有默认圆角，行为与旧版完全一致，零观察器 -->
<kima-button>保存</kima-button>

<!-- 数字：40px 参考短边上 12px 的观感 -->
<kima-button radius="12">保存</kima-button>

<!-- 语义名：面板档比例（短边 40 → 16px） -->
<kima-dialog radius="panel" title="设置">…</kima-dialog>

<!-- 药丸 -->
<kima-badge radius="full" value="8" />

<!-- 组件内部默认圆角仍在（dialog 20 / menu 12 / button 12 / badge 药丸） -->
```

已经接入的组件（2026-11 全库覆盖）——完整清单见下面第 4.2 节。

`icon-button` 已在「原语合并」批次并入 `button`（`icon-only`），圆角走 button；
KIMA 没有独立 `chip` 组件（菜单触发器即 chip 位），小尺寸组以 `badge` 覆盖。
`drawer` / `card` / `link` / `box` / `calendar` / `time-picker` / `typography` / `carousel` /
`camera` / `map` / `toolbar` / `avatar` / `spinner` / `bottom-nav` / `nav-rail` / `top-app-bar`
已从库中移除，不在接入范围。

## 4.2 覆盖清单（全库 30 件）

圆角传参不是某个组件的卖点，而是**每个有圆角的组件都直接有的属性**；
页面照常展示各组件，传 `radius` 即生效。下面的「归一对象」是该组件真正画圆角的那块造型件。

| # | 组件 | 归一对象（探针） | 不传时（回退 token） |
|---|---|---|---|
| 1 | `button` | 根 `<button>` | 药丸 / `--kima-radius-lg` |
| 2 | `badge` | 根 `<span>` | `--kima-radius-full` |
| 3 | `list-item` | 条目自身（悬停/选中块） | `--kima-radius-md` |
| 4 | `snackbar` | 提示条面板 | `--kima-radius-alert` |
| 5 | `checkbox` | `.kima-checkbox__control` 外圈场地 | `--kima-radius-full` |
| 6 | `combobox` | `.kima-combobox__popup` 弹面 | `--kima-radius-lg` |
| 7 | `fab` | 按钮自身 | `--kima-radius-overlay` / `island` |
| 8 | `fab-menu` | 触发钮 | `--kima-radius-overlay` |
| 9 | `loading-indicator` | `__container` 圆形承载容器 | `--kima-radius-full` |
| 10 | `morph-field` | 字段壳（静息/激活同一条） | `--kima-radius-full` |
| 11 | `progress` | 线形轨道（圆环由 SVG stroke 成圆） | `--kima-radius-xs` |
| 12 | `select` | `.kima-select__popup` 弹面 | `--kima-radius-lg` |
| 13 | `slider` | 拇指 `.kima-slider-thumb` | `--kima-radius-full` |
| 14 | `split-button` | 组合体外端角（内端保持 4px 发丝缝） | `20px` / `--kima-radius-xs` |
| 15 | `switch` | 轨道（球保持圆形造型件） | `--kima-radius-full` |
| 16 | `tabs` | `.kima-tabs__list` 承载条 | `--kima-radius-m` |
| 17 | `text-field` | `__control` 字段壳 | `--kima-radius-input` |
| 18 | `tooltip` | `.kima-tooltip__content` 气泡 | `--kima-radius-md` |
| 19 | `tree` | 每个树行自身的悬停/选中块 | `--kima-radius-s` |
| 20 | `table` | `__scroll` 容器 + 首尾单元格 | `--kima-radius-m` / `--kima-radius-s` |
| 21 | `image` | 图片框 | `--kima-radius-card` |
| 22 | `skeleton` | 骨架条与头像块 | `--kima-radius-m` |
| 23 | `radio-group` | `.kima-radio-group__base` 圆形场地 | `50%` |
| 24 | `textarea` | `__surface` 字段壳 | `--kima-radius-input` |
| 25 | `popover` | `.kima-popover__popup` 弹面 | `--kima-radius-l` |
| 26 | `breadcrumb-item` | `__base` 悬停/点击块 | `--kima-radius-full` |
| 27 | `collapsible` | 折叠块外框 | `--kima-radius-m` |
| 28 | `nav-item` | `__indicator` 图标胶囊（唯一反馈场地） | `--kima-radius-full` |
| 29 | `dialog` | `.kima-dialog__panel` 面板 | `--kima-radius-xl` |
| 30 | `menu` | `.kima-menu__popup` 弹层 | `--kima-radius-l` |

**两种接线形态**（同一个 composable，数据落点不同）：

- **就地**：造型件就是观察对象——`useNormalizedRadius(el, () => props.radius)`。
- **宿主 + 造型件**：一条数据要给多个子件用，或测量对象不是属性载体——
  `useNormalizedRadius(probe, () => props.radius, { writeTo: host })`。
  用于 `slider`（观察拇指、变量挂根）、`tree` / `radio-group` / `skeleton`
  （观察第一行/第一项，变量挂根，其余子件继承）、`tooltip`（气泡由 motion 每帧重写内联样式，
  数据只能落在视觉层自己的内联 style 上）、`split-button`（观察组合体、两个分段共享）。

**样式侧**：`@include kima-radius(回退值)` 一次给齐「回退 + 传参覆盖」；
数据在宿主、造型件在子件时用 `@include kima-radius-vars`（只写变量）+
子件 `border-radius: var(--kima-radius-resolved, 回退值)`。
`kima-radius` 会先给 `--kima-radius-resolved` 置 `initial`，把外层组件的归一值挡在组件外，
所以嵌套组件不会莫名跟着外层变角。

### 不传参零变化的证据（2026-11-30 实测）

同一套探针脚本（`tests/radius-coverage.js`）分别跑在基线提交 `2ff9140` 与改动后的工作上，
逐组件比对「不传 `radius` 时的 computed `border-radius`」与元素尺寸：

| 指标 | 结果 |
|---|---|
| 圆角逐项相同 | **31 / 31** |
| 尺寸漂移 | 0 件（短边逐项相同） |
| 默认带 `data-kima-radius` | 0 件 |
| 默认写内联 `--kima-radius-*` | 0 件 |

> 上表是 2026-11-30 在 31 件覆盖集上的实测记录；此后 `extended-fab` 已按用户裁决删除
> （与 `fab` 加文字重复），当前覆盖集为 30 件，`fab` 自身圆角未变。

复现：`node tests/radius-coverage.mjs`（基线用 `KIMA_RADIUS_BASELINE_ONLY=1` 出 before.json），
再 `node tests/radius-regression.mjs before.json after.json`。

### 传参实测（同一轮，`radius="12"`）

31 件里 22 件落在「圆角 ÷ 短边 = 0.300」的精确档；9 件命中 clamp（同一轮 31 件记录，含已删除的 `extended-fab`）：

| 命中档 | 组件（实测圆角） |
|---|---|
| MAX 22px（大面板，短边 > 73） | dialog 22、menu 22、combobox 22、select 22、table 22、image 22、textarea 22、collapsible 22 |
| MIN 2px（细轨道，短边 4） | progress 2 |

### 状态恒定性

对 button / list-item / checkbox / switch / text-field / nav-item / tree / tabs 实测
rest / active（pointerdown）/ focus 三态 computed 圆角：**三份值完全相同**（8/8）。
圆角规则里没有任何 `:hover` / `:active` / `:focus` 分支。

## 4.1 实测记录（Edge / Chromium 158，`/tests/radius-fixture.html`）

同一 `radius="12"`（ratio 0.3）在四个短边盒子上：

| 盒子短边 | 实测宽×高 | 实测圆角 | 圆角 ÷ 短边 | clamp |
|---|---|---|---|---|
| 32 | 120×32 | 9.6px | 0.300 | 未命中 |
| 40 | 120×40 | 12.0px | 0.300 | 未命中 |
| 64 | 160×64 | 19.2px | 0.300 | 未命中 |
| 200 | 260×200 | 22.0px | 0.110 | **命中 MAX** |

组件 computed 圆角（`radius` 不传 / `"12"` / `"panel"`）：

| 组件 | 实测短边 | 不传 | `12` | `panel` |
|---|---|---|---|---|
| button | 40 | 999px（药丸） | 12.0px | 16.0px |
| button（icon-only） | 40 | 999px | 12.0px | 16.0px |
| button（高 32） | 32 | — | 9.6px | — |
| button（高 44） | 44 | — | 13.2px | — |
| badge | 20 | 999px | 6.0px | 8.0px |
| badge（dot） | 6 | 999px | 2.0px（MIN） | — |
| dialog 面板 | ≈128 | 20.0px | 22.0px（MAX） | 22.0px（MAX） |
| menu 弹层 | ≈48 | 12.0px | 14.4px | 19.2px |

归一性：短边 ≤ 73px 时「圆角 ÷ 短边」严格等于 ratio（误差 0）；超过后由 MAX 接管。

## 5. 与 `corner-shape`（squircle）共存

`corner-shape` 描述角**曲线**，`border-radius` 描述角**大小**，两者正交：
dialog / drawer 面板照旧 `corner-shape: var(--kima-shape-mode)`，圆角由本体系给出，
squircle 会按新半径重算曲线，不冲突。药丸档（`full`）仍走 `--kima-shape-mode-full`。

## 6. 纪律

- 圆角**永不参与状态变化**：hover / active / focus 不改半径。
- 不传 `radius` 时零成本：没有 `data-kima-radius`、没有观察器、没有内联变量。
- 颜色仍只走 token；本体系只消费长度变量。
- 只观察「画圆角的那一个元素」（dialog 面板、menu 弹层），不观察整个宿主。
