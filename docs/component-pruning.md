# 组件删减与迁移

当前公开入口 **34 个**，全部为 `core` 档（见 [`src/component-tiers.js`](../src/component-tiers.js:1)）。下面是按批次记录的删除，每条只写源码与提交里能确认的事实；删除都不提供同名兼容空壳，历史提交可用于追溯旧实现。

## 数量轨迹（`git ls-tree` 实测）

| 批次 | 提交 | 入口数 | 说明 |
| --- | --- | ---: | --- |
| 七库对标期 | `8c72963` | 145 | 补齐 145 个入口并整合文档站 |
| 第一批 | `3e3b48b` | 136 | 移除 9 个薄包装入口 |
| — | `5ab2840` | 130 | 删除 6 个纯功能型组件 |
| 第二批 | `264b476` | 30 | 130 → 30 官方原语 |
| 合并 | `d201be2` | 29 | `icon-button` 并入 `button` |
| 回补 | `4bcc43e`–`db4e61b` | 34 | 新增 loading-indicator、shape、breadcrumb×2、morph-field |
| 扩展 | `367cbb7`–`943921c` | 46 | 新增 FAB 族、顶/底/侧导航、工具栏、列表项、盒子、snackbar、图片族等 |
| 收缩 | `278c777`→`f10895f` | 45 | 删 `top-app-bar`；`bottom-nav`/`nav-rail` 由 `nav-item` 替代，删 `avatar`/`spinner`/`toolbar` |
| 第三批 A | `960f4cc` | 39 | 删 `calendar`/`time-picker`/`typography`/`carousel`/`camera`/`map` |
| 第三批 B | `4f30b8f` | 36 | 删 `link`/`card`/`box` |
| 第四批 | `1d7a1a7` | 35 | 删 `drawer`（含 Vaul 拖拽工具） |
| 第五批 | `6bb4404` | 34 | 删 `extended-fab` |

## 保留组件的标准

公开组件必须承担值得复用的交互、状态管理、无障碍或设计系统约束。组合其他组件不等于低价值，使用原生 HTML 语义也不等于低价值；只有换名包装、重复接口或纯页面排版，不为了数量继续维护。

## 第一批：薄包装与纯装饰（9 个）

| 旧 slug | 处置与替代 |
| --- | --- |
| `mark` | 使用原生语义标记与宿主局部样式 |
| `kbd` | 使用原生键盘语义标签排版 |
| `aspect-ratio` | 原生 CSS 宽高比与媒体填充 |
| `gradient-text` | 纯装饰退出，由宿主局部样式实现 |
| `stack` | 并入 `flex`（`direction` + `wrap`），KIMA 现已无 `flex` 入口，纵向排布直接用 CSS |
| `time-select` | 用 `select` 的时间选项数据（KIMA 现已无 `select` 之外的时间组件） |
| `native-select` | 用 `select`，或宿主直接使用系统控件 |
| `datetime-picker` | 不再以原生日期时间输入薄包装交付"完整选择器"，由宿主组合字段与校验 |
| `datetime-range-picker` | 起止日期时间是组合表单，顺序校验留在宿主规则 |

## 第二批：裁到 30 个官方原语

判据：Grok 官方有独立组件实锤（[官方参考](grok-component-reference.md)）且不可由其他原语组合替代。可组合件（级联 = 菜单嵌套、通知 = dialog 定制、评分 = 图标组合等）与官方无对应的扩展件全部移除，组合用法改由文档站演示。依赖同步裁剪：codemirror / tiptap / highlight.js / katex / qrcode 系全部移除。

保留的 30 个（`264b476` 当时的集合）：
button icon-button checkbox radio-group switch slider text-field textarea select combobox menu dialog drawer popover tooltip progress spinner skeleton avatar badge divider icon link card typography tabs table tree calendar collapsible

## 第三批：`icon-button` 并入 `button`（30 → 29）

用户裁决：有共同特征的原语应提取合并，组件靠组合表达。`button` 本身可以承载空内容 / 纯文字 / 纯图标 / 图文。

- 删除 `icon-button`；`KimaButton` 吸收其能力：`variant="standard"`（透明底 + hover wash）、`icon-only`（方形几何、图标居中）、`label`（可访问名落 `aria-label`）。
- 纯图标按钮的组合表达：`<kima-button icon-only label="设置"><KimaIcon :icon="…" /></kima-button>`。

## 回补：`breadcrumb`（+2）

第二批把 breadcrumb 按"link 组合件"删除。重审 M3E 源码后确认它有不可组合的行为面，按原语标准回补为两个入口（官方 `index.ts` 同样导出两个元素）：

- `breadcrumb`：末项 current 追踪（item 增删/移动后自动改写 `aria-current`）、分隔符克隆分发、`wrap` 折行——容器级状态机，link 排一排表达不出。
- `breadcrumb-item`：role 三态、current 项摘除交互反馈、伪链接全铺层、icon-only 判定（单元素 ≤28×28）、空格/Enter 合成 click、禁用移出 tab 序、单行省略。
- 官方无溢出折叠/overflow 菜单（只有 `wrap` 与单项 `text-overflow`），因此不接菜单做收纳。

## 第三批：`extended-fab`（35 → 34，2026-12）

用户裁决：Extended FAB 只是「FAB + 一行文字」，与 `fab` 相比没有独立行为面。`fab.ce.vue` 已具备 `label` / `size`（small・medium・large）/ `variant`（官方七态）/ `lowered` / `disabled` / `radius` 全套接口。

- 删除源码、具名导出、自定义元素注册、分档条目、演示卡、圆角覆盖探针与 SSR 用例，不留空壳。
- 迁移：带文字的悬浮主操作用 `button`，或 `fab` + 宿主旁排文字；图标钮的可访问名走 `fab` 的 `label`。

## 已删除组件的能力去向（据本次源码核对）

| 已删 | 现在的表达 |
| --- | --- |
| `drawer`（`1d7a1a7`） | 遮罩 + 面板用 `dialog` + 宿主布局组合；库内不再有拖拽关闭与吸附点 |
| `chip` | `badge` 承担状态展示；可移除筛选由宿主用 `badge` + `button(icon-only)` 组合 |
| `copy-button` | 用 `button` + 宿主 `navigator.clipboard`（组件不代管权限与失败提示） |
| `notification-queue` | `snackbar` 自带同屏 3 条堆叠与挤旧，队列语义由 `snackbar-stack.js` 在组件内实现 |
| `list` / `listbox` | `list-item` 负责条目，容器与选中集合由宿主排版；`radio-group` 覆盖单选组语义 |
| `avatar` / `spinner` | `spinner` 由 `loading-indicator` 取代；头像用 `image` + `size` 方形预设 + 宿主圆形裁剪 |
| `toolbar` / `menubar` | `menu` 与原生聚焦顺序组合；库内不再有独立工具条焦点管理 |
| `link` | 原生 `<a>` + 库内排版；`breadcrumb-item` 保留真链接的伪链接铺层 |
| `card` / `box` | 宿主用普通元素 + `--kima-color-layer-*` 与圆角 token 排版 |
| `calendar` / `date-picker` 系 / `time-picker` 系 | 原生 `input[type=date|time|month]` 与宿主校验；库内已无日期时间选择器入口 |
| `typography` / `mark` / `kbd` | 普通排版与原生语义标签，token 放在 `_tokens.scss` |
| `code-editor` / `rich-text-editor` / `chart` 等引擎件 | 退出核心包，宿主自行引入对应引擎 |
| `virtual-scroll` / `virtual-table` / `virtual-tree` / `virtual-select` | 库内不再提供虚拟化；`table` / `tree` / `select` 都是全量渲染 |

## 维护档位

档位只是投入优先级，不是验收证明；数量下降也不等于剩余组件已经通过读屏、跨浏览器或视觉验收。
