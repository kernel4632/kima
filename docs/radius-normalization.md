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

已经接入的组件（2026-11 第一批）：

| 组件 | 造型元素 | 默认（不传） | 传参覆盖对象 |
|---|---|---|---|
| `button` | 根 `<button>` | 药丸（`shape="round"`）/ 12 | 根 |
| `badge` | 根 `<span>` | `full`（圆点 6×6 时被下限收在 2px） | 根 |
| `dialog` | `.kima-dialog__panel` | `20` | 面板（不含遮罩/关闭钮） |
| `menu` | `.kima-menu__popup` | `12` | 弹层（不含触发器） |

`icon-button` 已在「原语合并」批次并入 `button`（`icon-only`），圆角走 button；
KIMA 没有独立 `chip` 组件（菜单触发器即 chip 位），小尺寸组以 `badge` 覆盖。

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
