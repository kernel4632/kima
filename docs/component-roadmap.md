# KIMA 组件覆盖与能力边界

## 当前事实

当前 [组件目录](../src/components/)实际有 **35 个组件入口**，完整清单见[入口索引](component-index.md)（由 `scripts/components.js` 生成），逐项能力边界见[能力矩阵](component-comparison.md)，删除记录见[删减与迁移](component-pruning.md)。数量是源码事实（`git ls-files "src/components/*.ce.vue"`），不是与任一参考库 API 等价或公开发布的证明。

## 维护分层

档位唯一来源是 [`src/component-tiers.js`](../src/component-tiers.js:1)，判断标准写在文件头：

| 档位 | 数量 | 维护水位 | 注册方式 |
| --- | --- | --- | --- |
| core | 34 | 逐页视觉审查、跨浏览器、键盘与读屏、动画中间帧 | `/elements/core` 默认注册 |
| extras | 1 | 渲染、键盘可达、有交互反馈；不做逐页视觉打磨 | 按需 |
| experimental | 0 | 能渲染、有状态反馈；接口可能调整 | 按需 |

文档站组件页会显示当前组件所属档位。新增 `.ce.vue` 必须在分档表里选一档，`scripts/components.js` 会校验，漏了构建直接失败。

## 口径

**状态标记只描述源码里已经成立的能力**；写了代码不等于通读屏或跨浏览器验收，最终验证结论见下文证据表。E/N/R/U/A/M/S 是裁库前七家公开库的历史目录快照编号，逐项外部对照已退役，不再作为当前能力证据，也不声称重新访问官网。

- **已实现**：源码具备该能力，边界按矩阵所列关闭，不表示支持参考库全部高级模式。
- **宿主边界**：路由、数据请求、服务端校验、鉴权、存储、时区/DST、商业模板由业务层提供，不列为核心组件缺失。
- **已移除**：能力以组合或原生 HTML 表达，见[删减与迁移](component-pruning.md)，不保留同名空壳。

## 已实现能力（按域归并）

| 域 | 入口 | 状态 | 源码事实与边界 |
| --- | --- | --- | --- |
| 操作 | [button](../src/components/core/button.ce.vue:1) | 已实现 | 5 变体、`shape`、`icon-only` + `label`、`loading`；无独立 size 档，纯图标钮由组合表达 |
| 操作 | [fab](../src/components/core/fab.ce.vue:1)、[fab-menu](../src/components/core/fab-menu.ce.vue:1) | 已实现 | M3E 三档 40/56/96、7 变体；展开菜单绝对定位不占流、40ms 错峰；`extended-fab` 已删 |
| 操作 | [split-button](../src/components/core/split-button.ce.vue:1) | 已实现 | 4 变体、2px 发丝缝、内角 hover 展开、箭头旋转 |
| 操作 | [menu](../src/components/core/menu.ce.vue:1) | 已实现 | 搜索、单值、子菜单、checkbox/radio、`items[].icon` 四种条目通用；触发器 `icon-only`/`variant="icon"` |
| 操作 | [shape](../src/components/core/shape.ce.vue:1) | 已实现 | 35 形状构建期固化、0.3s 慢弹簧 morph、容器语义（a11y 中性，焦点环由宿主叠加） |
| 操作 | [morph-field](../src/components/core/morph-field.ce.vue:1) | 已实现 | 图标钮 → 搜索框原地形变，宽度由内容派生与 `width` 端点配对 |
| 输入 | [morph-composer](../src/components/containment/morph-composer.ce.vue:1) | 已实现 | 宿主编辑器 + 操作区的布局过渡；单行横排 ↔ 多行堆叠，尺寸由排版撑出；自动/受控开合；extras 档 |
| 导航 | [nav-item](../src/components/navigation/nav-item.ce.vue:1) | 已实现 | 竖向图标胶囊 56×32、选中 accent-secondary、反馈只落胶囊、外框保 ≥44 命中 |
| 导航 | [tabs](../src/components/core/tabs.ce.vue:1) | 已实现 | 横/竖、方向键、滑动指示条、关联面板 |
| 导航 | [breadcrumb](../src/components/navigation/breadcrumb.ce.vue:1) + [breadcrumb-item](../src/components/navigation/breadcrumb-item.ce.vue:1) | 已实现 | M3E 双元素、末项 current 追踪、分隔符克隆、role 三态、icon-only、单行省略；官方无溢出折叠 |
| 容器 | [list-item](../src/components/containment/list-item.ce.vue:1) | 已实现 | 单/双/三行 56/72/88、leading/trailing 48 列、可选选中 |
| 容器 | [dialog](../src/components/core/dialog.ce.vue:1) | 已实现 | 原生 modal、`size` 三档、Escape/遮罩关闭策略；确认逻辑宿主组合 |
| 容器 | [snackbar](../src/components/containment/snackbar.ce.vue:1) | 已实现 | 四语义变体、动作/关闭、同屏 3 条堆叠、悬停与聚焦暂停、`fab` 抬升 |
| 容器 | [badge](../src/components/core/badge.ce.vue:1) | 已实现 | 8 变体、`max` 上限、圆点、前后插槽 |
| 容器 | [collapsible](../src/components/navigation/collapsible.ce.vue:1) | 已实现 | 单块受控展开、内容保留挂载；多项联动不在范围内 |
| 输入 | [text-field](../src/components/core/text-field.ce.vue:1) | 已实现 | 1px 描边 + 输入底、密码显隐、hint/error；清除按钮已删，无可见标签 |
| 输入 | [textarea](../src/components/input/textarea.ce.vue:1) | 已实现 | `autoResize` 默认开启，176px 封顶后内部滚动，增长瞬时/收缩 150ms；`resize` 一给就交回原生手柄 |
| 输入 | [select](../src/components/core/select.ce.vue:1) | 已实现 | 搜索、清除、可选 loader（防抖/取消/乱序/重试）、弹层传送并按视口翻转限高、隐藏原生 select 保表单 |
| 输入 | [combobox](../src/components/core/combobox.ce.vue:1) | 已实现 | 本地过滤、`freeSolo`、清除、同款 loader；不是多选 |
| 输入 | [switch](../src/components/core/switch.ce.vue:1) | 已实现 | Reka 行为 + M3E 结构（52×32 轨道、16/24/28 球、48 命中区），Grok 语义皮肤 |
| 输入 | [checkbox](../src/components/core/checkbox.ce.vue:1) | 已实现 | 原生提交、半选、必填；三态整图标；标签由组件渲染 |
| 输入 | [radio-group](../src/components/input/radio-group.ce.vue:1) | 已实现 | M3E 40 圆形场地、方向键跳过禁用、`options[].description/icon` 与 `#option` 插槽 |
| 输入 | [slider](../src/components/core/slider.ce.vue:1) | 已实现 | 单/双 thumb、5 尺寸档、discrete 刻度、`labelled` 气泡、横竖与原生提交 |
| 输入 | [popover](../src/components/interaction/popover.ce.vue:1) | 已实现 | 非模态、翻转、焦点进出、Escape/外点关闭；不传送到 body |
| 输入 | [tooltip](../src/components/core/tooltip.ce.vue:1) | 已实现 | Reka 行为 + Motion 进出场、延迟与碰撞翻转 |
| 内容 | [image](../src/components/display/image.ce.vue:1) | 已实现 | 比例回退、方形预设、加载/失败共盒、失败破损图标；无灯箱 |
| 内容 | [divider](../src/components/core/divider.ce.vue:1) | 已实现 | 横/竖、内缩、文字或插槽 |
| 内容 | [icon](../src/components/core/icon.ce.vue:1) | 已实现 | Hugeicons 数据、24 画布线宽等比缩放 |
| 内容 | [skeleton](../src/components/display/skeleton.ce.vue:1) | 已实现 | 行/头像占位、`loading=false` 恢复内容、减少动效静止 |
| 内容 | [tree](../src/components/core/tree.ce.vue:1) | 已实现 | Reka roving 焦点与展开、单/多选、行高过渡；全量渲染，无虚拟化/拖拽/级联 |
| 内容 | [table](../src/components/data/table.ce.vue:1) | 已实现，有限范围 | 三态排序（默认→升→降→默认）、筛选、选择、展开、编辑、列宽、隐藏列、汇总；无固定列、分组表头、自动分页、虚拟化 |
| 进度 | [loading-indicator](../src/components/core/loading-indicator.ce.vue:1) | 已实现 | M3E 七形形变、contained/uncontained、pull-progress；不承载数值语义 |
| 进度 | [progress](../src/components/core/progress.ce.vue:1) | 已实现 | linear 四模式 + circular、flat/wavy、确定值 260ms 平滑、初值不播 |

## 验证状态

以下只在本次任务实际运行过的项目上成立；未运行的项目不因上文"已实现"推断为通过：

| 项 | 本次状态 |
| --- | --- |
| 索引与源码一致 | `node scripts/components.js` 生成 `docs/component-index.md` 无 diff，35 项与 `src/components` 一一对应 |
| 站点构建 | `pnpm build` 通过 |
| 浏览器测试 | `pnpm test` 通过（冒烟、列表项、表格三态排序、禁选、按钮命中、菜单图标） |
| 组件库构建与产物 | 本轮未运行 `pnpm build:lib` / `pnpm verify:lib` / `pnpm verify:install`，不代表这些检查失败或通过 |
| 逐页视觉审查 / 读屏 / 跨浏览器 | 本轮未运行；`docs/visual-audit.md`、`docs/final-regression.md` 是历史证据，不覆盖当前 35 项 |

历史验收记录（145 项时代的全量回归、SSR 计数、tarball 消费者）保留在 [最终回归记录](final-regression.md) 与 [发布产物验收](final-package-verification.md)，口径是当时的入口集合，不能直接套到当前 35 项。
