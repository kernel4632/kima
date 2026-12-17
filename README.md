# KIMA

**K**inetic · **I**nteraction · **M**otion · **A**live。

KIMA 是面向 Web 应用的 UI 设计系统与组件库，一套 Vue 组件源码同时产出 **Vue 组件**、**React 包装**与**原生自定义元素**。

当前分支 `dev` 为全新重构版本。

## 添加组件

把组件文件放进 `src/components/<名字>.ce.vue`，可选在 `src/demos/<名字>.vue` 放示例：

```
src/components/
  input.ce.vue               → 首页自动出现在“未分类”组
```

以后组件多了再建分类文件夹，文件夹名就是分类名：

```
src/components/
  inputs/input.ce.vue        → 首页自动出现在“inputs”组
```

其余全部自动生成：Vue 导出、原生自定义元素、React 包装、首页卡片与属性表。样式随组件自动注入，不需要单独引入 CSS。

分类暂未固定，显示名与排序在 `src/site/groups.js`；未登记的文件夹直接显示文件夹名。

## 组件写法

- 普通 Vue 单文件组件，`defineProps` / `defineEmits` / `<slot>`，不写任何兼容代码。
- 组件文件名用小写短横线，自动得到 `KimaButton` / `<kima-button>` / `KimaButton`(React)。
- `<style scoped>`，颜色和尺寸走 `--kima-*` 变量，不硬编码颜色。
- 文件开头第一行注释是卡片说明；「调用示例：」里的 HTML 会显示在首页。
- 事件用 `defineEmits` 声明；原生端派发同名 CustomEvent（`detail` 是参数数组），React 端自动映射成 `onXxx`。
- 顶部注释可写「效果：」JSON，首页按清单自动渲染全部效果；图标属性写 Hugeicons 导出名（如 `"Search01Icon"`）。

## 图标

组件库不写死图标名单。带图标的属性收两种值，线宽统一为 2：

| 传什么 | 写法 | 加载方式 |
|---|---|---|
| 图标名 | `icon="Search01Icon"`（原生 HTML 也能直接写） | 用到才下载这一个图标 |
| 图标对象 | `:icon="Search01Icon"`（先 `import { Search01Icon } from "@hugeicons/core-free-icons"`） | 随代码一起打包 |

图标名就是 [Hugeicons](https://hugeicons.com/icons) 的导出名。

```html
<kima-input icon="Search01Icon" placeholder="搜索"></kima-input>
```

想用别的图标库，用组件的图标插槽放自己的图标：

```vue
<KimaInput>
  <template #icon><MyIcon /></template>
</KimaInput>
```

## 目录结构

```
src/
  components/<name>.ce.vue           组件源码（唯一手写处；可建分类文件夹）
  demos/<name>.vue                   首页示例（可选）
  site/                              首页：lab.vue / catalog.js / groups.js / theme-transition
  styles/_tokens.scss                设计变量（唯一来源）
  styles/index.scss                  首页外壳样式
  utils/register-elements.js         自定义元素注册（light DOM，样式注入一次）
  utils/react-adapter.js             React 适配逻辑（props / 事件 / 插槽）
  index.js / elements.js / react.js  自动生成的入口
scripts/                             自动生成、构建、校验脚本
tests/                               冒烟测试（自动覆盖全部组件）
```

## 使用

**Vue**

```js
import { KimaButton } from "@kernel4632/kima";
```

**React**

```js
import { KimaButton } from "@kernel4632/kima/react";
```

**原生网页**

```js
import "@kernel4632/kima/elements";
```

```html
<kima-button>保存</kima-button>
```

## 命令

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | 启动本地首页 |
| `pnpm build` | 构建首页站点 |
| `pnpm build:lib` | 构建库产物 |
| `pnpm verify:lib` | 校验库产物 |
| `pnpm verify:install` | 真实 tarball 安装验证（Vue / 原生 / React） |
| `pnpm test` | 冒烟测试 |

## 许可证

MIT。独立浏览器包包含的第三方代码授权见 `dist/THIRD_PARTY_NOTICES.txt`。
