# Morph 形变布局原语

同一个节点树，在「收起态布局」与「展开态布局」之间连续过渡。
原语只负责状态、测量与通道变量；两态长什么样由宿主用 CSS 声明。

- 组件标签：`<kima-morph>`
- Vue 导出：`KimaMorph`（从包根 `@kernel4632/kima` 具名导入）
- 档位：**extras**（`/elements/core` 不含它，原生用法请用 `/elements` 全量入口）
- 同源引擎：`src/utils/morph.js` 的 `useMorphLayout()`；组件外壳只负责状态与测量，场景差异全在宿主

---

## 1. 它解决什么

布局切换最常见的实现是「换一套 DOM」：收起态渲染 A，展开态渲染 B。
代价是节点重建——焦点、光标、选区、输入法、视频播放位置、滚动位置全部丢失，
而且两态之间没有中间帧，只能靠淡入淡出遮丑。

`<kima-morph>` 要求**两态共用同一棵节点树**，把差异压成四个通道：

| 通道 | 宿主怎么声明 | 谁驱动 |
|---|---|---|
| 位移 | 元素位置在两态之间不同（`inset` / `translate` / `margin`） | CSS `transition` + 实测变量 |
| 宽度 | 元素的 `width` 在两态之间不同 | CSS `transition` + 实测变量 |
| 高度 | 容器内容撑开或被裁切 | 高度宿主的一次性补间 |
| 显隐 | `data-morph-when="expanded"` + `data-morph-hidden` | 契约 CSS（tokens）|

尺寸**全部来自实际排版**：原语把每个部件实测的宽高、位置、首行中线写成 CSS 变量，
宿主不写两态宽高，也就不会出现「容器写死 320px，换字号就错位」。

---

## 2. 最小用法

```vue
<script setup>
import { ref } from "vue";
import { KimaMorph } from "@kernel4632/kima";

const open = ref(false);
</script>

<template>
  <KimaMorph v-model:expanded="open" label="详情">
    <div class="panel">
      <!-- 部件：原语实测它的宽高/位置并写变量 -->
      <div class="panel__head" data-morph-part="head">
        <span>标题</span>
        <!-- 触发器：点击切换 + aria-expanded 由原语接管 -->
        <button type="button" data-morph-toggle aria-label="展开">⌄</button>
      </div>

      <!-- 高度通道：内容长出来；收缩时补一段高度动画 -->
      <div class="panel__body" data-morph-height data-morph-grow="animate">
        <p>展开后才完整露出的正文。</p>
      </div>

      <!-- 显隐通道：收起时高度收敛到 0，展开时回到内容高度 -->
      <div data-morph-when="expanded" data-morph-hidden="block">页脚</div>
    </div>
  </KimaMorph>
</template>
```

原生 HTML：

```html
<script type="module" src="./node_modules/@kernel4632/kima/dist/kima-elements.js"></script>

<kima-morph label="详情">
  <div class="panel">
    <div class="panel__head" data-morph-part="head">
      <span>标题</span>
      <button type="button" data-morph-toggle aria-label="展开">⌄</button>
    </div>
    <div class="panel__body" data-morph-height data-morph-grow="animate">正文</div>
    <div data-morph-when="expanded" data-morph-hidden="block">页脚</div>
  </div>
</kima-morph>
```

两态差异只写在自己的 CSS 里：

```css
/* 收起态 = 基础规则 */
.panel { padding: 16px; }
.panel__body { max-height: 40px; overflow: clip; }

/* 展开态 = 目标值；原语只负责把 [data-morph-expanded="true"] 挂上根节点 */
kima-morph[data-morph-expanded="true"] .panel__body { max-height: none; }
```

---

## 3. API

### Props

| 名称 | 类型 | 默认 | 说明 |
|---|---|---|---|
| `expanded` | `Boolean \| null` | `null` | 受控状态。显式传 `true/false` 后宿主是唯一权威；不传（或 `null`）时自管 |
| `auto` | `Function` | `null` | 自动规则。仅在非受控时、每次测量后调用；返回 `true/false` 请求切换，`null/undefined` 不动 |
| `grow` | `String` | `"instant"` | 高度通道增长策略：`instant` 立即跟随（打字不等）/ `animate` 补间 |
| `label` | `String` | `""` | 提供时根节点声明 `role="group"` + `aria-label` |

### Events

| 事件 | 载荷 | 说明 |
|---|---|---|
| `update:expanded` | `boolean` | 请求切换；受控时父级决定是否采纳 |
| `change` | `boolean` | 状态实际改变时触发 |

### 方法（模板 ref）

| 方法 | 说明 |
|---|---|
| `setExpanded(value)` | 走同一条受控判定路径 |
| `toggle()` | 反转当前状态 |
| `measure()` | 立即重测一次（内容变化不改变 DOM 尺寸时，宿主主动调用） |

### `auto` 回调的载荷

```js
auto({ root, expanded, parts, setExpanded, syncHeight }) {
  // parts: Map<name, { width, height, x, y, lineCenter, visible }>
  if (draft.value.includes("\n")) return true;
  if (draft.value === "" && files.value.length === 0) return false;
  return null; // 不改
}
```

原语**不知道任何业务语义**：多行、空行、附件、搜索词长度都是宿主的事。
聊天输入区那类规则就是这样注入的（见 §10）。

---

## 4. DOM 契约

| 属性 | 作用 |
|---|---|
| `data-morph-part="name"` | 被测量的部件。原语写 `--kima-morph-<name>-width/height/x/y/visible` 到根节点，同时写同名局部变量到部件自身 |
| `data-morph-anchor` | 该部件按内部文本控件（`textarea` / `input` / `contenteditable`）的首行中线测量，输出 `--kima-morph-<name>-line-center` |
| `data-morph-when="expanded" \| "collapsed"` | 显隐通道成员；原语写 `data-morph-visible` 与 `--kima-morph-visible`，并同步 `inert` |
| `data-morph-hidden="inline" \| "block" \| "fade"` | 收起时收敛哪个轴（见下） |
| `data-morph-height` | 高度宿主：自身高度做一次性补间，内容取第一个元素子节点 |
| `data-morph-height-source` | 指定自然高度来源（默认第一个元素子节点） |
| `data-morph-grow="instant" \| "animate"` | 覆盖组件级 `grow` |
| `data-morph-reflow="ignore"` | 宽度变化时仍保留高度补间（宽度与高度同属设计通道时用） |
| `data-morph-toggle` | 触发器。原语接管点击切换与 `aria-expanded`；`aria-controls` 由宿主自己写 |

`data-morph-hidden` 三档：

| 值 | 收起时 | 适合 |
|---|---|---|
| `inline` | 宽度 → 0，`margin/padding-inline` 归零，常驻单行 | 按钮文字、标签、侧边操作 |
| `block` | 高度 → 0，`margin/padding-block` 归零 | 页脚、筛选栏、整行内容 |
| `fade` | 只淡出，占位保留 | 固定尺寸图标位 |

三个通道都带过渡：显隐不是 `display: none` 一帧消失，而是宽度/高度真的在收敛。
`0 ↔ max-content` 的插值由 tokens 顶部的 `interpolate-size: allow-keywords` 接管。

---

## 5. CSS 变量契约

根节点（`name` 是部件的 `data-morph-part` 值）：

| 变量 | 内容 |
|---|---|
| `--kima-morph-<name>-width` | 实测外框宽 |
| `--kima-morph-<name>-height` | 实测外框高 |
| `--kima-morph-<name>-x` / `-y` | 相对根节点 border box 左上角的偏移 |
| `--kima-morph-<name>-line-center` | 首行中线（相对根节点顶边），配 `data-morph-anchor` 才有 |
| `--kima-morph-<name>-visible` | `1` / `0` |

部件自身也写一份无前缀版本：`--kima-morph-width`、`--kima-morph-height`、`--kima-morph-x`、`--kima-morph-y`、`--kima-morph-line-center`、`--kima-morph-visible`。

跨部件排版直接用根节点变量。例如「正文两侧让出操作区」：

```css
.editor {
  transition: margin-inline var(--kima-morph-spring, var(--kima-spring-spatial-m3-close));
}
kima-morph[data-morph-expanded="false"] .editor {
  margin-inline-start: calc(var(--kima-morph-leading-width, 0px) + 8px);
  margin-inline-end: calc(var(--kima-morph-actions-width, 0px) + 8px);
}
```

想换弹簧：在根节点写 `--kima-morph-spring: 450ms linear(...)`。
CSS 通道和高度通道（WAAPI）读的是同一个 token，换一处就同钟同轨。

---

## 6. 无障碍

| 项 | 谁负责 |
|---|---|
| 触发器 `aria-expanded` | 原语（标 `data-morph-toggle` 后自动写） |
| 触发器 `aria-controls` | 宿主（原语不知道目标 id） |
| 隐藏内容的 `inert` | 原语（隐藏即不可聚焦、不被读屏） |
| 根节点 `role="group"` + `aria-label` | 原语（只在给了 `label` 时声明） |
| 内容本身的语义（heading、list…） | 宿主 |

为什么 `inert` 由原语写：`data-morph-hidden="inline"` 的元素宽度是 0，
但默认仍可 Tab 聚焦——那会让键盘用户在空气里打转。

---

## 7. 四个真实场景

演示在 `src/site/base-examples.vue` 的「Morph 原语」展示群，各自独立一张卡。

| 场景 | 通道 | 关键声明 |
|---|---|---|
| 工具栏紧凑 ↔ 宽松 | 宽度 + 高度 + 显隐 | 文字标签 `data-morph-when` + `data-morph-hidden="inline"`；工具栏 `min-height` 44 → 56 |
| 卡片摘要 ↔ 详情 | 高度 + 位移 | 正文 `data-morph-height data-morph-grow="animate"`；同一个箭头钮在 `inset-block-start` 两态间插值 |
| 搜索框 ↔ 筛选面板 | 宽度 + 高度 + 位移 | 容器 320px → 100%；筛选栏 `data-morph-when` + `block` + `--kima-morph-hide-shift` 滑入；输入框全程同一节点 |
| 聊天输入区 | 全部四通道 | 宿主用原语包住原生 textarea：附件条走显隐、正文走高度、按钮走位移；聊天语义写在 `auto` 回调（见 §10） |

这四张卡没有为原语源码写一行场景代码——场景差异全在宿主 CSS 和回调里。

---

## 8. 实现要点

| 机制 | 做法 |
|---|---|
| 测量 | `ResizeObserver` + `requestAnimationFrame` 合并；根节点只关心宽度变化（高度动画自己会改高度） |
| 写变量 | 每个部件一份缓存，值没变就不写 `setProperty`；不在测量回调里轮询 |
| 首帧门控 | 挂载后两帧才加 `data-morph-ready`；此前所有部件 `transition: none` |
| 高度增长 | 默认瞬时（打字不能延迟）；`data-morph-grow="animate"` 改成 WAAPI 补间 |
| 高度收缩 | 总是补一段 WAAPI；`fill: both`，动画结束交给 `auto` |
| 换宽重排 | 内容宽度变了就放弃高度补间（否则宽度与高度互相打架）；`data-morph-reflow="ignore"` 可关 |
| 中断 | 状态是 CSS 过渡的当前计算值，反向时浏览器自动从当前帧接上，不需要脚本记账 |
| 减少动态效果 | CSS 通道 `transition-duration: 0s`；WAAPI 通道由 `prefersReducedMotion()` 跳过 |
| 节点同一性 | 原语不移动、不重建任何插槽节点；只改 class / attribute / CSS 变量 |

**零 JS 帧机**：JS 只在「测量」和「状态翻转」两个时刻跑，中间帧全部由浏览器驱动。

---

## 9. 什么时候不该用它

| 场景 | 该用什么 |
|---|---|
| 两态内容完全不同（列表 → 详情页） | View Transition |
| 元素数量增减、需要进出场编排 | FLIP（`useLayoutFlip`） |
| 元素跨容器移动 | 不适用（节点必须重建，失去同一性） |
| 单行搜索框 ↔ 图标按钮（含图标淡出/旋转编排） | `kima-morph-field` |
| 纯聊天输入区（要附件语义、多行规则） | 仍用本原语 + 宿主 `auto` 回调（见 §10） |

判据：**两态能不能共用同一棵节点树**。能，就用原语；不能，换工具。

---

## 10. 用它组合聊天输入区

聊天输入区不需要专用组件：把正文、附件条、操作区的排版写进宿主 CSS，
把「多行 / 空行 / 有附件就展开」写进 `auto` 回调即可。

```vue
<KimaMorph :auto="autoComposer" label="消息输入">
  <div class="composer" data-morph-part="field">
    <div data-morph-when="expanded" data-morph-hidden="block"><!-- 附件条 --></div>
    <div data-morph-height>
      <textarea v-model="draft" rows="1" class="composer__input"></textarea>
    </div>
    <div data-morph-part="row">
      <button type="button" data-morph-part="leading">附件</button>
      <button type="button" data-morph-part="actions">发送</button>
    </div>
  </div>
</KimaMorph>
```

```js
function autoComposer() {
  if (attachments.value.length) return true;      // 有附件强制展开
  if (draft.value === "") return false;           // 清空就收起
  if (draft.value.includes("\n")) return true;    // 空行 / 多行即展开
  return null;                                    // 其余交给实际排版
}
```

正文两侧让位、按钮落到下方、附件条出现，全部是宿主 CSS 读
`--kima-morph-leading-width`、`--kima-morph-actions-width`、`--kima-morph-row-height`
的结果；聊天语义、编辑器类型、附件规则都留在宿主，原语一行不改。

---

## 11. 测试与验收

| 文件 | 覆盖 |
|---|---|
| `tests/morph-primitive.spec.js` | 三场景逐帧、四通道、节点同一性、受控/非受控、中断、reduced-motion、自定义元素 |
| `tests/morph-primitive.ssr.test.js` | SSR 渲染结构、无 label 不声明 group |

逐帧数据在测试输出里直接打印（`console.log("... frames", ...)`），
断言不只看首尾，还统计中间帧数量（`moving().middle > 2`）。
