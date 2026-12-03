# Morph Composer 形变输入区

同一个编辑器在「单行横排」与「多行堆叠」之间连续形变。
外壳、正文宽度、操作按钮位置在同一条弹簧曲线上一起走，正文不会先跳到终点。

- 组件标签：`<kima-morph-composer>`
- Vue 导出：`KimaMorphComposer`（从包根 `@kernel4632/kima` 具名导入）
- 档位：**extras**（`/elements/core` 不含它，原生用法请用 `/elements` 全量入口）

---

## 1. 最小用法（自动排版）

不传 `expanded` 时组件自己判断：文本超过一行、出现空行、或有附件 → 展开；
清空且无附件 → 收起。

### Vue 3

```vue
<script setup>
import { ref } from "vue";
import { KimaMorphComposer, KimaButton, KimaIcon } from "@kernel4632/kima";
import "@kernel4632/kima/style.css";
import { ArrowUp02Icon } from "@hugeicons/core-free-icons";

const draft = ref("");

function send() {
  if (!draft.value.trim()) return;
  console.log("send:", draft.value);
  draft.value = "";
}
</script>

<template>
  <KimaMorphComposer label="消息输入">
    <textarea
      v-model="draft"
      rows="1"
      placeholder="说点什么，Shift + Enter 换行"
      style="width: 100%; resize: none; border: 0; background: transparent; font: inherit"
      @keydown.enter.exact.prevent="send"
    />
    <template #actions>
      <KimaButton icon-only label="发送" :disabled="!draft.trim()" @click="send">
        <KimaIcon :icon="ArrowUp02Icon" :size="20" />
      </KimaButton>
    </template>
  </KimaMorphComposer>
</template>
```

### 原生 HTML（Web Components）

```html
<script type="module" src="./node_modules/@kernel4632/kima/dist/kima-elements.js"></script>

<kima-morph-composer label="消息输入">
  <textarea rows="1" placeholder="说点什么"></textarea>
  <button slot="actions" type="button" aria-label="发送">发送</button>
</kima-morph-composer>
```

命名插槽用 `slot="leading" / "actions" / "attachments"` 属性；默认插槽是你的编辑器。

### React

```jsx
import { useEffect, useRef, useState } from "react";

export function Composer() {
  const ref = useRef(null);
  const [draft, setDraft] = useState("");
  const [sent, setSent] = useState("");

  // 下单行/多行的自动开合由组件自己处理；这里只监听它发来的状态
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onChange = (e) => console.log("expanded:", e.detail);
    el.addEventListener("update:expanded", onChange);
    return () => el.removeEventListener("update:expanded", onChange);
  }, []);

  return (
    <kima-morph-composer ref={ref} label="消息输入">
      <textarea
        rows={1}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      <button slot="actions" onClick={() => { setSent(draft); setDraft(""); }}>
        发送
      </button>
    </kima-morph-composer>
  );
}
```

React 18 对自定义元素会把未知 prop 写成 attribute；布尔值 `true/false` 会被正确转成「有属性 / 无属性」。

---

## 2. 受控开合（外部决定）

传了 `expanded` 就是完全受控：组件只发请求，不改内部状态。

### Vue 3

```vue
<script setup>
import { ref } from "vue";

const stacked = ref(false);
</script>

<template>
  <div>
    <button @click="stacked = !stacked">{{ stacked ? "收起" : "展开" }}</button>

    <KimaMorphComposer v-model:expanded="stacked" label="受控输入">
      <textarea rows="1" />
      <template #actions>
        <button type="button">发送</button>
      </template>
    </KimaMorphComposer>
  </div>
</template>
```

### 原生 / React（属性或 property）

```js
// 属性：存在即展开，移除即收起
el.setAttribute("expanded", "");
el.removeAttribute("expanded");

// 或直接写 property（CE 会同步到 attribute）
el.expanded = true;
```

```jsx
<kima-morph-composer expanded={stacked} ... />
```

**回到自动模式**：把属性移除（`removeAttribute("expanded")`）后 prop 回到 `null`，
组件立刻恢复「按排版自动开合」。已实测：移除后再输入两行 → 自动展开。

---

## 3. 附件区

`attachments` 插槽一旦有内容（高度 > 0），组件**强制展开**，哪怕正文是空的。
移除最后一个附件后自动收起。

```vue
<KimaMorphComposer label="带附件的输入">
  <textarea rows="1" v-model="draft" />
  <template #attachments>
    <ul v-if="files.length">
      <li v-for="f in files" :key="f.id">
        {{ f.name }} <button @click="remove(f)">移除</button>
      </li>
    </ul>
  </template>
  <template #leading>
    <button type="button" @click="pick">添加附件</button>
  </template>
  <template #actions>
    <button type="button" :disabled="!draft && !files.length">发送</button>
  </template>
</KimaMorphComposer>
```

---

## 4. 自己的编辑器（不限 textarea）

默认插槽里放什么，组件就观察什么。三种都验证过：

| 编辑器 | 注意 |
|---|---|
| `<textarea>` | 最常用；`rows="1"` + `resize: none` |
| `<input>` | 单行；适合「先输入关键词再升级成多行」 |
| `<div contenteditable>` | 富文本；组件读 `innerText` 判断行数与空值 |

**组件不重建节点**：焦点、光标、选区、中文输入法组合过程全程保持。

---

## 5. API

### Props

| 名称 | 类型 | 默认 | 说明 |
|---|---|---|---|
| `expanded` | `Boolean \| null` | `null` | `null` = 按排版自动开合；传 `true/false` = 完全受控 |
| `label` | `String` | `""` | 根节点 `aria-label`（`role="group"`） |
| `radius` | `String \| Number` | `null` | 感知圆角；不传用组件默认 |

### Slots

| 名称 | 作用 |
|---|---|
| 默认 | 编辑器本体（`textarea` / `input` / `contenteditable`） |
| `leading` | 正文左侧（收起时在左，展开后落到下方左侧） |
| `actions` | 正文右侧（收起时在右，展开后落到下方右侧） |
| `attachments` | 附件区；有内容即强制展开 |

### Events

| 事件 | 载荷 | 说明 |
|---|---|---|
| `update:expanded` | `boolean` | 请求改变开合；受控时由父级决定是否采纳 |
| `change` | `boolean` | 开合实际变化时触发 |

---

## 6. 什么时候不该用它

| 场景 | 该用什么 |
|---|---|
| 内容完全不同（列表 → 详情页） | View Transition |
| 元素数量变化、需要进出场编排 | FLIP（`useLayoutFlip`） |
| 单行搜索框 ↔ 图标按钮 | `kima-morph-field` |
| 元素跨容器移动 | 不适用（节点必须重建，失去同一性） |

---

## 7. 实现要点（给维护者）

| 通道 | 属性 | 驱动 |
|---|---|---|
| 正文让位 | `margin-inline-start/end` | `--kima-morph-composer-leading/actions`（实测宽度） |
| 按钮落位 | `inset-block-start` | `--kima-morph-composer-inline-center`（首行中心） |
| 外壳高度 | `padding-block-end` | `--kima-morph-composer-row-height`（实测行高） |

三者都用 `--kima-spring-spatial-m3-close`（450ms `linear()` 弹簧采样串），因此同钟同轨。

两处例外：编辑器**增长**瞬时（打字不能延迟）、**收缩**补 WAAPI 高度过渡；宽度变化（重新折行）时放弃高度动画。
