# KIMA

**K**inetic · **I**nteraction · **M**otion · **A**live。

KIMA 是面向 Web 应用的 UI 设计系统与组件库，一套 Vue + TypeScript 组件源码同时产出 **Vue 组件**、**React 包装**与**原生自定义元素**，并自带类型声明。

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

其余全部自动生成：Vue 导出、原生自定义元素、React 包装、类型声明、首页卡片与属性表。样式随组件自动注入，不需要单独引入 CSS。

分类暂未固定，显示名与排序在 `src/site/groups.ts`；未登记的文件夹直接显示文件夹名。

## 组件写法

全部用 TypeScript 写。组件是普通 Vue 单文件组件，`<script setup lang="ts">`，不写任何兼容代码：

```vue
<script setup lang="ts">
const model = defineModel<string>({ default: "" });
const props = withDefaults(defineProps<{
  /** 属性说明会出现在宿主编辑器的提示里。 */
  size?: number;
  disabled?: boolean;
}>(), { size: 20, disabled: false });
const emit = defineEmits<{ clear: [] }>();
</script>
```

- 组件文件名用小写短横线，自动得到 `KimaInput` / `<kima-input>` / `KimaInput`(React)。
- `<style scoped>`，颜色和尺寸走 `--kima-*` 变量，不硬编码颜色。
- 文件开头第一行注释是卡片说明；「调用示例：」里的 HTML 会显示在首页。
- 事件用 `defineEmits` 声明；原生端派发同名 CustomEvent（`detail` 是参数数组），React 端自动映射成 `onXxx`。
- 顶部注释可写「效果：」JSON，首页按清单自动渲染全部效果。
- 发布包自带类型声明：Vue 和 React 宿主都能拿到每个组件的属性、事件类型和说明。

## 图标

图标基于 [Iconify](https://icon-sets.iconify.design/)，可使用 200 多个图标库。名字写成「图标库:图标名」，用到哪个才请求哪个；描边类图标线宽 KIMA 统一为 2，用图标组件的 `strokeWidth` 修改，传 0 用图标自己的线宽。

```html
<kima-input icon="hugeicons:search-01" placeholder="搜索"></kima-input>
<kima-icon icon="mdi:home"></kima-icon>
```

图标默认从 Iconify 服务器按需下载，需要联网。

想用自己的图标，用组件的图标插槽：

```vue
<KimaInput>
  <template #icon><MyIcon /></template>
</KimaInput>
```

## 表面反馈

任何元素带上 `ripple` 属性就自带涟漪：按下时从触点扩开一圈光，颜色取表面文字色，松开淡出；
`kima-*` 组件的层会注入组件渲染根里，裁出组件本身的圆角。按钮默认自带涟漪。

```html
<kima-button ripple>添加</kima-button>
<kima-input ripple placeholder="搜索"></kima-input>
```

另一个属性 `press-scale`：按下时每轴固定缩小 1.2 像素（40px 的按钮上正好是 m3e-canvas 的 0.97；
更大的组件只缩同样的像素量，比例自动算），松开带一点过冲弹回正常大小；两个属性可以叠着用。

## 目录结构

```
src/
  components/<name>.ce.vue           组件源码（唯一手写处；可建分类文件夹）
  demos/<name>.vue                   首页示例（可选）
  site/                              首页：lab.vue / catalog.ts / groups.ts / theme-transition
  styles/_tokens.scss                设计变量（唯一来源）
  styles/index.scss                  首页外壳样式
  utils/register-elements.ts         自定义元素注册（light DOM，样式注入一次）
  utils/react-adapter.ts             React 适配逻辑（props / 事件 / 插槽，类型取自 Vue 组件）
  utils/theme.ts                     种子色自动生成配色
  index.ts / elements.ts / react.ts  入口（index / react 自动生成）
scripts/                             自动生成、构建、校验脚本（TypeScript，Node 直接运行）
tests/                               冒烟测试（自动覆盖全部组件）
```

## 使用

**Vue**

```ts
import { KimaInput } from "@kernel4632/kima";
```

**React**

```ts
import { KimaInput } from "@kernel4632/kima/react";
```

**原生网页**

```ts
import "@kernel4632/kima/elements";
```

```html
<kima-input placeholder="搜索"></kima-input>
```

## 命令

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | 启动本地首页 |
| `pnpm typecheck` | 类型检查（组件、首页、脚本、测试） |
| `pnpm build` | 构建首页站点 |
| `pnpm build:lib` | 构建库产物和类型声明 |
| `pnpm verify:lib` | 校验库产物 |
| `pnpm verify:install` | 真实 tarball 安装验证（Vue / 原生 / React / TypeScript） |
| `pnpm test` | 冒烟测试 |

## 许可证

MIT。独立浏览器包包含的第三方代码授权见 `dist/THIRD_PARTY_NOTICES.txt`。
