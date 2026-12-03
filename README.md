# KIMA

**K**inetic · **I**nteraction · **M**otion · **A**live。

KIMA 是面向 Web 应用的 UI 设计系统与组件库，提供 **Vue 组件**与可在原生网页中使用的 **Web Components**。

KIMA 以 Grok 官方视觉为复刻目标（`docs/grok-theme-spec.md`、`docs/grok-component-reference.md`），采用紧凑行高与大命中区：视觉行 32–40px，命中靠伪元素外扩到 44px，不抬行高。

KIMA 适合希望控件密度统一、交互反馈准确、深浅主题跟随系统的 Web 应用。默认不提供紧凑密度预设；若界面必须覆盖内部样式才能挤进小字号密集表单，应先评估设计方向是否匹配。文本框的可见标签由应用排版，组件只负责可访问名与输入交互。

## 特性

- **两种接入方式**：Vue 中按需导入，或使用自定义元素接入其他 Web 项目。
- **深浅主题零 JS**：`color-scheme: light dark` + `light-dark()` 跟随系统；成功、警告、危险色语义固定，不跟主题漂移。
- **交互反馈**：状态层、焦点环、涟漪与按下回弹，兼顾鼠标、触屏和键盘；控件命中区 ≥44×44。
- **原语而非模板**：36 个入口覆盖操作、导航、容器、输入、内容与进度，组合用法在文档站演示。
- **统一视觉**：颜色、字体、形状、间距全部由 `--kima-*` CSS 变量控制。

## 安装

使用 npm、pnpm 或其他兼容 npm 的包管理器：

```sh
npm install @kernel4632/kima vue
```

```sh
pnpm add @kernel4632/kima vue
```

Vue 组件需要宿主提供 Vue 3 运行时，版本要求见 [peerDependencies](https://github.com/kernel4632/kima/blob/main/package.json)。自定义元素入口已内置运行时，页面代码无需调用 Vue API。

## 在 Vue 中使用

按需导入组件及对应样式。每个组件样式入口已包含共享 token 和内部依赖组件的样式，无需手工补齐子组件：

```vue
<script setup>
import { ref } from 'vue';
import { KimaButton, KimaTextField } from '@kernel4632/kima';
import '@kernel4632/kima/styles/button.css';
import '@kernel4632/kima/styles/text-field.css';

const name = ref('');
const savedName = ref('');
</script>

<template>
  <form @submit.prevent="savedName = name">
    <p>名称</p>
    <KimaTextField
      v-model="name"
      label="名称"
      placeholder="输入名称"
    />
    <KimaButton type="submit">保存</KimaButton>
    <p v-if="savedName">已保存：{{ savedName }}</p>
  </form>
</template>
```

文本框的可访问名不会渲染为可见标签，标签文字由应用自行排版。具名导入支持构建工具移除未使用的组件与内容引擎。

带开合状态的组件（`KimaCollapsible`、`KimaPopover`、`KimaMenu`、`KimaSplitButton`、`KimaFabMenu`、`KimaMorphField`、`KimaSelect`、`KimaCombobox`、`KimaDialog`）传了 `open` 就是受控：组件只发 `update:open` 表达意图，开合完全跟随 `open`——父级值不变就绝不收起。不传 `open` 时组件自管，`v-model:open` 两边写法都可用：

```vue
<!-- 受控：点触发钮只发请求，父级三态切换时 open 不变，内容不会被误收 -->
<KimaCollapsible :open="mode !== 'closed'" @update:open="mode = $event ? 'preview' : 'closed'">…</KimaCollapsible>

<!-- 非受控 / 双向：不传 open 就是自管，v-model 让父级跟着走 -->
<KimaCollapsible v-model:open="open">…</KimaCollapsible>
```

同一个组件的不同状态量（例如 `KimaMenu` 的 `open` 与 `modelValue`）分别判定，互不影响。

样式入口使用组件的短横线名称，例如按钮与文本框分别对应：

```js
import '@kernel4632/kima/styles/button.css';
import '@kernel4632/kima/styles/text-field.css';
import '@kernel4632/kima/styles/textarea.css';
```

也可以选择核心组合或全量样式，适合使用较多组件的应用：

```js
// 核心档组件与它们的内部依赖。
import '@kernel4632/kima/styles/core.css';

// 全量样式，兼容已有接入；不会随 Vue 具名导入自动裁剪。
import '@kernel4632/kima/style.css';
```

按组件入口通过标准 CSS 导入引用共享文件，构建工具可合并、去重；无须额外安装样式插件。样式裁剪是显式选择入口，不是根据模板自动分析。

## 在原生网页中使用

### 使用构建工具

在页面的 JavaScript 入口注册核心组件：

```js
import '@kernel4632/kima/elements/core';
```

然后在 HTML 中使用：

```html
<kima-button variant="filled">保存</kima-button>
<kima-text-field label="名称" placeholder="输入名称"></kima-text-field>
```

需要其余组件时，改用全量入口：

```js
import '@kernel4632/kima/elements';
```

两种注册入口均自带运行时、设计 token 和组件样式，无需额外导入样式文件。通常选择一个入口即可；全量入口包含全部 35 个组件，不会根据页面使用的标签自动裁剪。

### 不使用构建工具

将安装包内的核心独立文件 [`dist/kima-elements-core.js`](https://www.npmjs.com/package/@kernel4632/kima?activeTab=code) 复制到网站，并通过 HTTP 服务加载：

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>KIMA 示例</title>
    <script type="module" src="./kima-elements-core.js"></script>
  </head>
  <body>
    <kima-button variant="filled">保存</kima-button>
  </body>
</html>
```

需要全量组件时换用 [`dist/kima-elements.js`](https://www.npmjs.com/package/@kernel4632/kima?activeTab=code)。复制部署时应一并保留包内的第三方许可证声明。

### 属性与事件

字符串和布尔值可通过 HTML 属性传入；布尔属性存在即表示启用，关闭时移除属性或通过 JavaScript 赋值。数组与对象使用 JavaScript 属性赋值，并在元素完成注册后设置。

自定义元素没有 `v-model` 闭环：`open` 这类开关按原生惯例当初始值 / 可写属性（`<details open>` 同款），`el.open = true`、移除 `open` 属性都会立即生效，组件自己也能继续开合，同时派发 `update:open` 供宿主观察。两条路都不会分叉——组件写回的公开属性与视觉始终同向。要「父级独占决定权」的受控语义，用 Vue 宿主写法传 `:open`。

Select 的选项弹层会传送到 `body`，并根据视口上下空间自动翻转和限制高度，因此放在滚动容器底部时不会被容器裁切。原生表单用的隐藏 `select` 仍会保留，但不会显示为第二个控件。

菜单触发器支持图标按钮模式，适合行尾的更多操作：

```vue
<KimaMenu icon-only label="更多操作" :items="actions" />
<KimaMenu variant="icon" size="small" label="更多操作" :items="actions" />
```

`icon-only` 与 `variant="icon"` 等价（`iconTrigger = iconOnly || variant === 'icon'`），默认使用更多操作图标，也可以通过 `icon` 传入 Hugeicons 图标。图标模式仍保留 `aria-label`、键盘打开、Escape 关闭和菜单焦点管理。

菜单条目也可以带图标——`items[].icon` 收 Hugeicons 图标数据，普通 / 复选 / 单选 / 子菜单四种条目通用，不传则不占位：

```vue
<KimaMenu
  label="操作"
  :items="[{ value: 'file', label: '文件', icon: Folder01Icon, children: [{ value: 'save', label: '保存' }] }]"
/>
```

`RadioGroup` 的选项支持 `description`、`icon`，并可用 `#option` 插槽完全自定义内容；组件仍负责选中状态、键盘导航、ARIA 和原生表单值：

```vue
<KimaRadioGroup v-model="mode" label="配送方式" name="delivery" :options="modes">
  <template #option="{ item, selected }">
    <strong>{{ item.label }}</strong>
    <small>{{ selected ? '当前模式' : item.description }}</small>
  </template>
</KimaRadioGroup>
```

多行输入默认随内容增高，176px 封顶后改为内部滚动。要给回原生缩放手柄，用 `resize`：

```vue
<KimaTextarea v-model="draft" label="备注" :rows="3" show-count />
<KimaTextarea v-model="draft" label="备注" resize="vertical" />
```

`resize` 取 `vertical` / `horizontal` / `both` 时自动增高让位给原生手柄。`autoResize` 只适合在 Vue 里用 `:auto-resize="false"` 关闭——原生标签上写 `auto-resize="false"` 是字符串真值，关不掉。

组件事件的参数放在事件的参数数组中；按钮点击仍使用普通 DOM 点击事件。例如，读取文本框的值：

```html
<kima-text-field id="name" label="名称"></kima-text-field>
<output id="value"></output>

<script type="module">
  import '@kernel4632/kima/elements/core';

  const field = document.getElementById('name');
  const output = document.getElementById('value');

  field.addEventListener('update:modelValue', (event) => {
    const [value] = event.detail;
    output.textContent = value;
  });
</script>
```

## 主题与样式

深浅主题完全跟随操作系统，零 JS 切换：`_tokens.scss` 在 `:root` 声明 `color-scheme: light dark`，所有颜色用 `light-dark(浅, 深)` 给出，深色为默认档。系统切到浅色时 `prefers-color-scheme` 一并接管毛玻璃饱和度等媒体查询项。

需要强制单套配色时，直接在同层作用域覆盖 `color-scheme` 或对应 token，不需要额外的主题属性：

```css
/* 在希望的容器上锁定浅色 */
.my-app {
  color-scheme: light;
}
```

成功、警告、危险三种语义色的含义固定，不跟主题互换。KIMA 不提供运行时种子色生成——运行时换色会绕过 token 唯一来源，需自行覆盖 `--kima-*` 变量。

KIMA 样式使用自身命名空间，不附带页面 reset 或背景。应用可自行组合页面样式，例如：

```css
body {
  background: var(--kima-color-surface);
  color: var(--kima-color-on-surface);
  font-family: var(--kima-font-family);
}
```

默认字体栈是 `"Inter", system-ui, -apple-system, "Segoe UI", sans-serif`；代码用 `"IBM Plex Mono", ui-monospace, monospace`，字号 0.9em。字体文件不包含在组件包中，可由应用自行加载；中文由系统字体接管。

自定义元素采用 light DOM，**不提供 Shadow DOM 样式隔离**，宿主页面的全局样式可能影响组件。

## 入口选择

| 入口 | 用途 |
| --- | --- |
| 主入口 | 36 个 Vue 组件的具名导出与 `componentNames` |
| [Vue 样式](https://www.npmjs.com/package/@kernel4632/kima?activeTab=code) | 按组件、`styles/core.css` 核心组合或 `style.css` 全量样式，包含设计 token |
| [核心元素入口](https://github.com/kernel4632/kima/blob/main/src/elements-core.js) | 34 个 core 档组件（`morph-composer` 是 extras 档，只进全量入口），自带运行时和样式 |
| [全量元素入口](https://github.com/kernel4632/kima/blob/main/src/elements.js) | 全部 36 个自定义元素，自带运行时和样式 |

对应导入路径：

```js
import { KimaButton, componentNames } from '@kernel4632/kima';
import '@kernel4632/kima/styles/button.css';
import '@kernel4632/kima/elements/core';
import '@kernel4632/kima/elements';
```

以上是各入口的路径对照，不需要同时导入。Vue 项目通常选择具名组件与样式；原生网页通常选择核心或全量元素入口。

## 文档

- [组件索引](https://github.com/kernel4632/kima/blob/main/docs/component-index.md)：36 个入口的标签、Vue 导出与档位。
- [Morph 形变原语](https://github.com/kernel4632/kima/blob/main/docs/morph.md)：同一节点树在两种布局之间过渡的通用能力、DOM 契约与四场景。
- [能力与边界](https://github.com/kernel4632/kima/blob/main/docs/component-comparison.md)：逐组件源码事实与限制。
- [路线图](https://github.com/kernel4632/kima/blob/main/docs/component-roadmap.md)：能力缺口与验证状态。
- [删减与迁移](https://github.com/kernel4632/kima/blob/main/docs/component-pruning.md)：已删组件的能力去向。
- [问题反馈](https://github.com/kernel4632/kima/issues)：提交缺陷或功能建议。

KIMA 提供 ESM 格式的 JavaScript，不提供 CommonJS 或 TypeScript 类型声明。面向支持自定义元素、原生对话框、ResizeObserver、Web Animations 和现代 CSS 的浏览器。

## 本地开发

克隆仓库后，在项目根目录运行：

```sh
pnpm install
pnpm dev
```

本地文档站提供组件预览、用法示例和属性参考。

## 许可证

KIMA 使用 [MIT 许可证](https://github.com/kernel4632/kima/blob/main/LICENSE)。

独立浏览器包包含第三方代码，其授权文本随包提供于 [`dist/THIRD_PARTY_NOTICES.txt`](https://www.npmjs.com/package/@kernel4632/kima?activeTab=code)。复制或再分发时须保留相应许可证与版权声明。
