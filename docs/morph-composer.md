# Morph Composer：随排版形变的聊天输入区

Issue #21 的落点。`morph-field` 保持单行搜索语义（图标钮 ↔ 单行 `<input>`），
多行聊天输入区单独出一个外壳组件 `morph-composer`：不内建编辑器，
宿主把自己的 `<textarea>`、附件区和按钮放进来，组件只协调布局过渡。

## 为什么不是扩展 morph-field

`morph-field` 的形变目标是「图标 ↔ 单行输入」：它自己渲染 `<input>`，
`width` 决定展开宽度，开合语义等于“进入搜索”。聊天输入区要的是另一种形变：
**同一个编辑器**从单行横排变成多行堆叠，正文的宽度和位置都跟着排版走。
把两套语义塞进一个组件，搜索用法会被迫接受多行/附件这些它不需要的入口，
多行用法又得绕开它内建的 `<input>`。所以拆成独立组件，搜索用法零改动。

## 用法

```html
<kima-morph-composer label="消息输入">
  <textarea rows="1" placeholder="输入消息"></textarea>
  <template #attachments><span class="file">设计稿.pdf</span></template>
  <template #leading><button type="button">附件</button></template>
  <template #actions><button type="button">发送</button></template>
</kima-morph-composer>
```

Vue 中同样可用，并可受控：

```vue
<kima-morph-composer v-model:expanded="stacked">
  <textarea v-model="draft" rows="1"></textarea>
  <template #leading>…</template>
  <template #actions>…</template>
</kima-morph-composer>
```

- 默认插槽：编辑器。组件只监听 `input` / `compositionend` 判断排版，不改写它的值。
- `leading`：单行时在正文左侧，展开后落到下方左侧。
- `actions`：单行时在正文右侧，展开后落到下方右侧。
- `attachments`：内容出现即视为“有附件”，强制展开；移除后按正文是否为空决定是否收起。
- `expanded`（`v-model:expanded`）：传了就完全受控，`null` 时按实际排版自动切换。
- `radius`：作用在外壳，不传保持输入岛的 22px。

## 尺寸由排版决定

组件不接收两态宽高，也不写死正文高度：

| 量 | 来源 |
| --- | --- |
| 外壳高度 | 正文自撑 + 底部内衬；底部内衬 = `padding + 操作区实测高 + gap` |
| 正文宽度 | 外壳宽度 − 操作区实测宽（横排）或整行（堆叠），由 `margin` 让位 |
| 操作区位置 | 横排时锚在正文首行中线，堆叠时 `100% + gap`，`inset-block-start` 插值 |
| 操作区宽高 | `ResizeObserver` 实测后写成 `--kima-morph-composer-*` 变量 |

宿主把编辑器的高度交给内容（本库示例用原生 `field-sizing: content`），
正文换行、`Shift+Enter` 空行、附件出现都直接改变自然高度，组件只跟随。

## 动画纪律

- **零 JS 帧机**：正文让位、操作区移动、外壳内衬都是 CSS `transition`，
  统一走 `--kima-spring-spatial-m3-close` 弹簧，三个通道一个时钟。
- **高度通道**用一次性 WAAPI：只有收缩（清空、删附件）需要从旧自然高度接续，
  增长瞬时（光标跟字）。这里没有 rAF 轮询，`ResizeObserver` 只负责写变量。
- 过渡期间**不移动、不重建插槽节点**：焦点、选区、composition 全程保持。
- `prefers-reduced-motion: reduce` 下过渡时长归零，直接到位。
- 颜色只走 token；圆角只由 `radius` 决定，不参与状态变化。

## 自动开合的两条规则

1. 正文实际超过一行（有 `\n`，或 `scrollHeight` 超过单行高度）→ 展开；
2. 正文清空且无附件 → 收起。

展开后**不按新宽度回算行数**：变宽可能让文字回到一行，如果据此再收起，
就会形成“展开 → 变宽 → 一行 → 收起 → 变窄 → 两行”的循环。
需要“展开后即使只有一行也保持”的宿主行为，这正是默认行为；
需要别的手感时传 `expanded` 自己控制。
