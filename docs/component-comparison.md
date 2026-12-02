# KIMA 组件能力对照矩阵

本表按 [组件目录](../src/components/)逐项核对 **35 个入口**（`git ls-files "src/components/*.ce.vue"` 同数），每行只写源码里成立的能力与边界。标签、Vue 导出与档位见[入口索引](component-index.md)（由 `scripts/components.js` 生成），剩余能力缺口见[路线图](component-roadmap.md)，删除记录见[删减与迁移](component-pruning.md)。

口径：**以源码为准**。API 默认值不在这里抄写，直接读组件 `defineProps`；本页不做 API 等价断言，也不把文件存在写成验收通过。七库快照（E/N/R/U/A/M/S）是裁库前的对照来源，编号与逐项外部对照已退役，不再逐行标注，避免把历史目录名当成当前能力证据。

## 35 个入口逐项实现与边界

| slug / 源码 | 能力 | 实际边界 |
| --- | --- | --- |
| [badge](../src/components/core/badge.ce.vue:1) | 短状态 / 数量 / 圆点徽章 | 8 个语义变体（neutral・primary・secondary・warning・success・accent・danger・outline）、`max` 计数上限、leading/trailing 插槽；不是可移除的筛选芯片（`chip` 已删） |
| [breadcrumb](../src/components/navigation/breadcrumb.ce.vue:1) | 面包屑容器 | M3E 双元素结构、末项自动写 `current="page"`、`separator` 插槽克隆分发、`wrap` 折行；官方无溢出折叠，不接菜单做收纳 |
| [breadcrumb-item](../src/components/navigation/breadcrumb-item.ce.vue:1) | 面包屑项 | role 三态（link / button / 无）、current 项摘除交互与分隔符、伪链接铺层、icon-only 判定（单元素 ≤28×28）、单行省略、空格/Enter 合成点击、禁用移出 tab 序 |
| [button](../src/components/core/button.ce.vue:1) | 操作按钮（最小交互原语） | 5 变体 `filled・tonal・outlined・text・standard`；`shape="round|square"`、`icon-only` + `label` 表达纯图标钮、`loading`/`disabled`、leading/trailing 插槽；无独立 `size` 档（40 高基准，`icon-only` 按 `aspect-ratio: 1` 收缩成方形）；按下用指针捕获，缩放不丢命中区 |
| [checkbox](../src/components/core/checkbox.ce.vue:1) | 单个复选框 | 原生 checkbox 表单提交、`indeterminate` 半选、必填；三态是 Hugeicons 整图标（空框 / 勾 / 半选）；label 由组件渲染在方框右侧，与文本框约定不同 |
| [collapsible](../src/components/navigation/collapsible.ce.vue:1) | 单块折叠 | 受控 `open`、`disabled`、关闭后内容仍保留挂载；不承担多项联动（手风琴已删） |
| [combobox](../src/components/core/combobox.ce.vue:1) | 可输入单选 / 自动补全 | 本地过滤、`freeSolo` 自由文本、`clearable`、`loader` + `debounce` + `retry` 与 loading/empty/error 事件；不是多选（`multi-select` 已删） |
| [dialog](../src/components/core/dialog.ce.vue:1) | 模态对话框 | 原生 `dialog`（背景隔离、焦点、多层弹窗由浏览器管）、`title` 走原生属性、`description`、`size`（small/medium/large）、`closeOnEscape`/`closeOnBackdrop`；确认业务由宿主组合 |
| [divider](../src/components/core/divider.ce.vue:1) | 语义分隔线 | 横/竖、`inset` 内缩、`label` 或插槽文字；无圆角造型，不参与圆角传参 |
| [fab](../src/components/core/fab.ce.vue:1) | 悬浮操作按钮 | M3E 三档 small/medium/large = 40/56/96、7 个官方变体、`lowered`；`label` 只作可访问名，不带文字排版（extended-fab 已删） |
| [fab-menu](../src/components/core/fab-menu.ce.vue:1) | FAB 展开菜单 | 条目绝对定位叠在触发钮上方，展开前后容器尺寸不变；按序号 40ms 错峰；`select` 事件带回条目；不做批量动作管理 |
| [icon](../src/components/core/icon.ce.vue:1) | 统一图标 | Hugeicons 数据包装，线宽在 24 画布坐标系随尺寸等比缩放；只此一处控制 strokeWidth |
| [image](../src/components/display/image.ce.vue:1) | 响应式图片框 | `figure` 决定几何、`--kima-image-aspect` 回退比例、`size` 方形预设；加载中 / 无 src / 失败共用同一盒子，失败换破损斜线图标；无灯箱、缩放、画廊 |
| [list-item](../src/components/containment/list-item.ce.vue:1) | 列表项 | M3E 单/双/三行（56/72/88）、leading/trailing 48 列、`selectable` 选中态；只是条目，不是列表容器（`list` 已删） |
| [loading-indicator](../src/components/core/loading-indicator.ce.vue:1) | 加载指示器 | M3E 全源码：七形 clip-path 形变、contained/uncontained 互斥、`pull-progress` 生命周期；无语义进度值，确定进度用 `progress` |
| [menu](../src/components/core/menu.ce.vue:1) | 动作 / 选择菜单 | 搜索、单值选择、递归子菜单、checkbox/radio、`items[].icon`（四种条目通用，无图标不占位）；触发器支持 `icon-only` / `variant="icon"`、`size` small/default；不是路由或 Mega Menu |
| [morph-field](../src/components/core/morph-field.ce.vue:1) | 图标钮 → 搜索框形变 | 静息宽由 padding + 图标派生、激活宽由 `width` 决定、`submit`/`focus`/`blur` 事件；宽度过渡靠变量端点配对 |
| [morph-composer](../src/components/containment/morph-composer.ce.vue:1) | 随排版形变的聊天输入区外壳 | 宿主插默认插槽放原生编辑器、`leading`/`actions`/`attachments` 放操作区；单行横排 ↔ 多行堆叠由 `v-model:expanded` 控制或按实际排版自动切换；尺寸全由内容与 `ResizeObserver` 实测撑出，过渡期间不移动插槽节点，焦点/选区/输入法不中断；`prefers-reduced-motion` 直接到位 |
| [nav-item](../src/components/navigation/nav-item.ce.vue:1) | 竖向导航条目 | 图标胶囊 56×32 在上、文字在下；选中走 accent-secondary 胶囊；涟漪/回弹/状态层/焦点环只落胶囊，外框负责 ≥44 命中；`show-label` 收起文字 |
| [popover](../src/components/interaction/popover.ce.vue:1) | 非模态锚定面板 | 自动翻转、焦点进入/返回、Escape 与外点关闭、`placement` 四向 + start/end；传送门关闭以兼容原生 dialog 顶层；触发器固定为按钮（`label` 文案），交互内容放默认插槽 |
| [progress](../src/components/core/progress.ce.vue:1) | 线性 / 环形进度 | linear 四模式（determinate/indeterminate/buffer/query）+ `mode="circular"`；`flat`/`wavy` 两造型；确定值切换带 260ms 平滑过渡（初值不播）；不做任务调度，也不代替 spinner |
| [radio-group](../src/components/input/radio-group.ce.vue:1) | 原生单选组 | M3E 40px 圆形场地、方向键跳过禁用、必填与原生提交；`options` 支持 `description`/`icon` 并可 `#option` 整行自定义；不是分段按钮外观（`button-group` 已按裁库删除） |
| [select](../src/components/core/select.ce.vue:1) | 自绘单选选择器 | 搜索、`clearable`、`loader` + `debounce` + `retry`、隐藏原生 `select` 保证表单提交；弹层传送 body、按视口上下空间翻转并限制高度；非虚拟化 |
| [shape](../src/components/core/shape.ce.vue:1) | 形状容器（图标外壳） | 35 形状 × 300 点 clip-path 构建期固化、切换走 0.3s 慢弹簧 morph、任意插槽内容居中裁形；host a11y 中性（无 role），焦点环与命中区由宿主叠加，不得挂进 shape 根（会被裁掉） |
| [skeleton](../src/components/display/skeleton.ce.vue:1) | 骨架屏 | `rows`/`avatar`/`animated`，`loading=false` 恢复默认插槽，减少动效下静止；不是按真实 DOM 自动测量的骨架生成器 |
| [slider](../src/components/core/slider.ce.vue:1) | 单值 / 双值滑块 | M3E 全源码：`modelValue` 数组为双 thumb、5 尺寸档（extra-small…extra-large）、`discrete` 刻度、`labelled` 数值气泡、横/竖、原生 input 提交；双手柄不交换身份 |
| [snackbar](../src/components/containment/snackbar.ce.vue:1) | 底部提示条 | 四语义变体（info/success/warning/error）+ 无变体纯文字、`action` 单动作、`dismissible`、`duration`、`fab` 抬高 88px、`offset` 自定义；同屏最多 3 条堆叠（第 4 条挤掉最旧），悬停/聚焦暂停计时；浮层实色底，不自动改变路由或焦点 |
| [split-button](../src/components/core/split-button.ce.vue:1) | 主操作 + 下拉 | 4 变体 `filled・tonal・outlined・elevated`、两段 2px 发丝缝、悬停内角展开、箭头随展开旋转 180°；菜单项由 `items` 提供 |
| [switch](../src/components/core/switch.ce.vue:1) | 即时状态开关 | 行为 Reka（键盘/表单/aria）、结构 M3E 全源码（轨道 52×32、球未选 16/选中 24/按压 28、48 命中区）、皮肤取 Grok 语义色；`label` 只落 `aria-label`，可见文字用默认插槽或宿主排版 |
| [table](../src/components/data/table.ce.vue:1) | 数据表格 | 三态排序（默认 → 升 → 降 → 默认，默认回到传入数组原始顺序）、受控/本地排序、`filterable` 列筛选、选择/展开/编辑、指针与键盘列宽、`hidden` 列、`summary` 汇总、`rowKey`；无固定列、分组表头/行分组、自动分页与虚拟化，服务端查询由宿主负责 |
| [tabs](../src/components/core/tabs.ce.vue:1) | 标签页与面板 | 横/竖、方向键、滑动指示条、关联面板插槽；不是路由导航 |
| [text-field](../src/components/core/text-field.ce.vue:1) | 单行输入 | 1px 描边 + 输入底色、密码显隐按钮、`hint`/`error`、输入法与原生表单；无清除按钮（已删）、无可见标签、无校验规则引擎 |
| [textarea](../src/components/input/textarea.ce.vue:1) | 多行文本输入 | **默认自动增高**（`autoResize` 默认 true，`--kima-textarea-max-height` 176px 封顶后内部滚动），增长瞬时、收缩 150ms 过渡；`resize` 给 `vertical`/`horizontal`/`both` 时自动增高让位给原生手柄。原生标签上写 `auto-resize="false"` 是字符串真值，关不掉（Vue 里用 `:auto-resize="false"`）；字数、错误/说明、输入法 |
| [tooltip](../src/components/core/tooltip.ce.vue:1) | 非交互提示 | Reka 行为（悬停/聚焦触发、Esc、延迟、aria 描述、碰撞翻转）+ Motion 进出场；`text`/`content`，`position`、`delay`；不承载需操作的表单 |
| [tree](../src/components/core/tree.ce.vue:1) | 层级树浏览 / 选择 | Reka 行为（roving 焦点、展开状态、选择传播）、单/多选、`expanded` 受控、行高过渡；全量节点渲染，无虚拟化、拖拽、勾选级联与异步加载 |

## 全库共通约束

- **圆角传参**：30 个有圆角造型的组件带 `radius` prop，走 [`useNormalizedRadius`](../src/utils/radius.js:1) 按自身短边归一（`full`/`round` 药丸，`0` 直角，语义名走比例 token）。`divider`、`icon`、`shape`、`breadcrumb` 没有圆角造型，不传参；明细见[圆角归一](radius-normalization.md)。
- **受控状态**：所有带开合 / 选中状态的组件走同一套判定（[`utils/model.js`](../src/utils/model.js:1)）。Vue 宿主上「显式传入该 prop」即受控——`:open="false"` 也算传了（Boolean prop 缺省会被 cast 成 false，所以按 vnode props 里有没有这个键判，不按值真假）；受控时组件只发 `update:*` 请求，内部视觉完全跟 prop，外部值不变就绝不收起。父级中途补传也能接管。自定义元素按 [README](../README.md) 的原生契约（`el.open = true` / 移除 attribute）继续自管并回写公开 property——`<details open>` 同款语义；受控语义只属于 Vue 宿主。
- **弹层**：菜单、下拉、组合框、锚定气泡、拆分按钮菜单共用 `_tokens.scss` 的「高度伸缩」通道（`scaleY` 0.2→1、origin 钉锚点边、进场 240ms 弹簧采样、退场 160ms）；提示条用自己的一条常驻 transition。
- **表单**：原生 `input`/`select`/`textarea`/`dialog` 承担提交、校验与焦点；隐藏原生控件保证 `FormData` 与 `reset` 语义。
- **宿主边界**：路由、数据请求、服务端校验、鉴权、存储、时区/DST 策略、商业模板都不在组件范围内，不能因同名入口宣传支持。

独立或专项用例的存在不能替代最终构建、全量浏览器与 SSR、真实 tarball 安装和人工读屏验收；本页只记录源码事实。
