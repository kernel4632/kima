# Snackbar v2：参考 Sonner / Radix / Geist 的整件重做

第三轮重做。前两轮都在 M3 snackbar 的 `inverseSurface` 反色框架里打补丁，用户仍不满意。
这一轮不从 M3 出发：先量四家成熟实现，再按本库的视觉与动效体系重写。

## 一、调研对照表（浏览器实测 / 官方源码）

| 维度 | Sonner | Radix Toast | shadcn（Base UI Toast） | Geist Toast |
|---|---|---|---|---|
| 位置 | 六方位；demo 用 bottom-center，`--offset-bottom: 24px`；窄屏 16px | Viewport 自定位，无默认位置 | 同 Sonner | 容器 `absolute bottom-0 right-0`，容器外由使用方定位；视口底距实测 24px |
| 宽度上限 | `--width: 356px`；窄屏 `100% - 2*offset` | 无固定，内容定 | 同 Sonner | `w-[420px]`，`max-w-[min(420px, 100vw-2*gap)]` |
| 圆角 | `--border-radius: 8px` | 主题 `radius` | 8px | 实测 `12px` |
| 底色 | 白 `#fff` / 深色 `#000`，`1px` 描边 `--gray4` | 主题 `panel` 变体（solid / translucent） | 同 Sonner | `var(--geist-background)`（浅白 / 深黑） |
| 投影 | `0 4px 12px rgba(0,0,0,.1)` | 主题 elevation | 同 Sonner | 三层：`0 0 0 1px rgba(255,255,255,.14)` + `0 1px 1px` + `0 4px 8px -4px` + `0 16px 24px -8px` |
| 内边距 | 16px | 16px 上下 | 16px | 16px |
| 字号 | 13px / title 500 | 主题 `size` | 13px | 16px / `leading-[21px]` |
| 进场 | `transform .4s, opacity .4s`（transition，可中断），`translateY(100%)` → 0 | CSS transition + 主题 easing | 同 Sonner | `opacity/transform/max-height .35s cubic-bezier(.25,.75,.6,.98)`，实测起点 `translate3d(0, 63px, 150px)` → 0，约 380ms 落定 |
| 退场 | 前条 `translateY(-100%)` + opacity 0，`transition .4s`；非前条 `translateY(40%)`，`transform .5s / opacity .2s` | 同进场反向 | 同 Sonner | 同进场反向（`transition`） |
| 停留时长 | `TOAST_LIFETIME = 4000ms` | `Provider.duration = 5000ms` | Base UI 默认 5000（沿用 Sonner 形态） | 由调用方传 duration |
| 悬停暂停 | 是（`interacting / expanded` 任一成立即停表，记录 `remainingTime`） | 是（hover / focus / window blur） | 是 | 是（`group-hover`） |
| 堆叠上限 | `VISIBLE_TOASTS_AMOUNT = 3`，超出不再可见（不是销毁） | 无上限，靠层叠 | 同 Sonner | CSS `nth-last-[n+4]:opacity-0` = 3 条 |
| 堆叠形态 | 折叠态 `scale(1 - 0.05*n) + translateY(-n*(height+gap))`，内容 `opacity:0`；hover 展开成列表 | 无 | 同 Sonner | 折叠态 `--y/--z` 变量，hover 展开 |
| 动作按钮 | `[data-button]`：高 24、字号 12、圆角 4、底色反转（`bg: normal-text`） | `Toast.Action`（可给 `altText`） | `actionProps` | `Button` size small（高 32、字号 14） |
| 关闭 | 右上角 20×20 圆形钮（`border: 1px`）；swipe 手势（阈值 45px 或速度 > 0.11） | `Toast.Close`；swipe；Esc（焦点在条内时）；`F8` 跳视口 | 同 Sonner | 关闭钮内嵌 |
| 定时/暂停实现 | `setTimeout` + `remainingTime` 记录剩余；`document.hidden` 时暂停 | `setTimeout` + `onPause/onResume` 事件 | 同 Sonner | transition + 使用方 duration |
| 读屏 | 常驻 `<section aria-label>` + 隐藏 live region | `role=status` 在 wrapper、`role=alert` 档；F8 跳转 | 同 Sonner | `aria-atomic="true"` + `aria-labelledby` |

### Ant Design message（只看定时与暂停）

| 维度 | Ant message |
|---|---|
| 位置 | 顶部居中，`top` 默认 8px |
| 停留 | 默认 3s，`duration: 0` 常驻 |
| 暂停 | `pauseOnHover` 默认 true |
| 上限 | `maxCount`（默认不限，超出丢最旧） |
| 堆叠 | 6.4+ 支持 `stack: { threshold }`，折叠态只显示最新一条 |

### Material 3 Snackbar（只看位置与 FAB 避让）

- 规范推荐底部居中、单行或双行；有 FAB 时提示条上移到 FAB 之上（FAB 底距 + 高度 + 间隙）。
- 底色为 `inverseSurface` 反色（深色主题下是浅色条）。**本库不采用**：Grok 复刻里没有反色条这一族，
  它会在弹层体系里成为唯一一个"翻面"的表面。

## 二、设计决策

| 决策 | 取值 | 依据 |
|---|---|---|
| 底色 | `@include kima-popup`（`--kima-color-popup`） | 与 dialog / menu / popover 同族；Grok 官方 Toast 用 Sonner，`radius-alert` 已实锤。放弃 `inverseSurface` |
| 圆角 | `--kima-radius-alert` = 14px | 官方 `radius-alert`（文档已挖到） |
| 投影 | `--kima-elevation-3`（menu 阴影） | 库内弹层档；比 Geist 的三层轻，靠底色区分层次 |
| 单行高 | 52px = 32 控件行 + 上下 10 | 折中：Sonner 53.5 / Geist 63；中文一行放得下，堆叠间距可控 |
| 宽度 | `fit-content`，上限 `min(420px, 100vw - 32px)` | Geist 的 420 档（中文比英文占宽，356 会折行） |
| 底距 | 桌面 24 / 窄屏 16 | Sonner `VIEWPORT_OFFSET` / `MOBILE_VIEWPORT_OFFSET` |
| FAB 避让 | 88px = FAB 56 + 底距 16 + 间隙 16 | M3 规范（位置与避让只看这条）；保留原 `fab` prop |
| 语义色 | 只着色图标：info 走 `--kima-color-fg-accent`，success/warning/error 走三支单值语义 token | 交通灯原则：语义色不跟主题翻。底色保持中性（Radix 的克制做法），不学 Sonner 的 rich colors |
| 动作钮 | 文字钮，accent 文字，最多一个，右贴 | Sonner / Geist 都是纯文字动作；官方 fg-accent 双主题值 |
| 关闭钮 | 32 视觉 + 伪元素外扩到 48 命中 | AGENTS：命中 ≥ 44；视觉不抬行高 |
| 进场 | `@starting-style` + `transition`，`opacity 0→1` + `translateY 16→0`，240ms 减速 | 用 `--kima-popup-enter`（240ms cubic-bezier(.16,1,.3,1)），与库内其他浮层同一档 |
| 退场 | `opacity → 0` + `translateY → 8px`，140ms 加速 | 用 `--kima-popup-exit`；往回收而不是继续上抬 |
| 零 JS 帧机 | 没有 rAF 逐帧写样式；只有 `setTimeout` 收尾与 `ResizeObserver` 量高 | transition 可中断；60ms 处改主意能从当前帧接上 |
| 堆叠 | `utils/snackbar-stack.js`：尾=最新=贴底，往上 + 高 + 12；上限 3；超出挤最旧 | Sonner 的 `VISIBLE_TOASTS_AMOUNT` + Ant `maxCount` |
| 堆叠对齐 | 组内最大底距为基准，差值并进 translate | 混用 `fab` 时整组一起让开，不让两条部分重叠 |
| 定时 | `setTimeout` + `remaining`，hover / focus / `document.hidden` 三源暂停 | Sonner 的 `remainingTime` 结构；三源分开记，全部退出才恢复 |
| Esc | 只关最贴底最新那条；`dialog[open]` 存在时让模态先吃 | 不越层；一次 Esc 清屏不合常理 |
| 读屏 | 常驻 live region（`utils/snackbar-stack.js` 的 announcer），条本身不带 `aria-live` | Radix / Sonner 的同一结构：带着内容插入的 live region 不会被播报 |

## 三、逐帧实测（Edge 158，`localhost:5210`）

### 进场（`success` 变体，rAF 逐帧）

| 时间 | opacity | translateY |
|---|---|---|
| 9.1ms | 0.000 | 16.00px |
| 26.3ms | 0.405 | 9.52px |
| 54.8ms | 0.744 | 4.09px |
| 72.9ms | 0.849 | 2.41px |
| 100.5ms | 0.933 | 1.06px |

单帧最大变化：opacity 0.226 @ 18.3ms（首帧起跑，正常）；240ms 落定，与 `--kima-popup-enter` 一致。

### 退场（稳定态点关闭，rAF 逐帧）

| 时间 | opacity | translateY |
|---|---|---|
| 7.8ms | 1.000 | 0.00px |
| 27.4ms | 0.990 | 0.08px |
| 45.7ms | 0.932 | 0.54px |
| 73.6ms | 0.776 | 1.79px |
| 101.6ms | 0.559 | 3.53px |

单帧最大变化：opacity 0.107 @ 149.5ms（末段收尾）；DOM 摘除 @158.8ms，与 140ms 退场 + 兜底定时器一致。

### 60ms 中断（进场途中关闭）

| 帧 | opacity | translateY |
|---|---|---|
| 59.3ms（最后进场帧） | 0.802 | 3.16px |
| 68.8ms（首个退场帧） | 0.850 | 2.40px |

- 边界单帧跳变：opacity 0.048 / translateY 0.76px（阈值：单帧 opacity > 0.15 或 translateY > 3px 视为硬跳）
- 后续最大单帧：opacity 0.099 / translateY 0.76px（连续，无回跳）
- 说明：进场未播完时改为退场，浏览器把当前计算值当起点继续往退场方向走——这正是用 transition 而非 animation 的原因

### 60ms 中断的反向（退场 60ms 后重开）

| 帧 | opacity | translateY |
|---|---|---|
| 7.8ms（开始退场） | 1.000 | 0.00px |
| 62.7ms（重开前最后一帧） | 0.842 | 1.26px |
| 72.7ms（重开后第一帧） | 0.778 | 1.78px |

- 边界单帧跳变：opacity 0.064 / translateY 0.52px
- 后续最大单帧：opacity 0.171 @ 90.9ms（起速），最终回到 op=1 / ty=0

### 位置

| 场景 | 实测底距 | 中心偏移 |
|---|---|---|
| 默认（1280×900） | 24px | 0px |
| 默认（窄屏 ≤600） | 16px（CSS 媒体查询） | 0px |
| `fab` | 88px | 0px |
| 三条堆叠（普通） | 24 / 88 / 152 | 0px |
| 三条堆叠（含 fab 条） | 88 / 152 / 216 | 0px |

### 暂停

- duration 6000ms 的 `warning`，悬停 8000ms 后仍在（`hovered: true`，条数 1）
- 移开指针后跑完剩余时间，6.6s 内消失

### 堆叠

连开 5 条（info / success / warning / error / fab），实测同屏 3 条；被挤掉的是最旧的两条（info、success）。
普通三条底距 24 / 88 / 152（52 + 12 的节奏），含 fab 条时整组上移到 88 起。

### 四变体图标色（深浅两主题）

| 变体 | 浅色 | 深色 |
|---|---|---|
| info | `rgb(8,144,255)` `--kima-color-fg-accent` | `rgb(41,159,255)` |
| success | `rgb(5,169,95)` | 同值 |
| warning | `rgb(215,127,2)` | 同值 |
| error | `rgb(255,38,60)` | 同值 |

info 跟随主题（accent 是交互色），其余三档不跟主题翻——交通灯含义固定。

## 四、截图

`shots/snackbar-v2-{info,success,warning,error}-{light,dark}.png`
`shots/snackbar-v2-fab-{light,dark}.png`
`shots/snackbar-v2-stack-{light,dark}.png`（含 fab 条的混合堆叠）
`shots/snackbar-v2-stack-plain-{light,dark}.png`（纯普通条堆叠：24 / 88 / 152）

生成脚本：`scripts/snackbar-shots.mjs`（`node scripts/snackbar-shots.mjs 5210`）。

## 五、API

保持原形态，新增 `variant`：

| prop | 类型 | 默认 | 说明 |
|---|---|---|---|
| `open` | Boolean | false | 受控开关（`v-model:open`） |
| `duration` | Number | 4000 | 自动关闭毫秒数；0 = 常驻 |
| `variant` | String | "" | `"" / info / success / warning / error` |
| `action` | String | "" | 动作钮文案，最多一个 |
| `dismissible` | Boolean | false | 给关闭钮 |
| `closeLabel` | String | "关闭提示" | 关闭钮可访问名 |
| `fab` | Boolean | false | 底部有 FAB 时抬到 88px |
| `offset` | String | "" | 自定义底距（优先于默认与 fab） |
| `radius` | String/Number | null | 感知圆角 |

事件：`update:open` / `action` / `close`。
