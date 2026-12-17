# KIMA

**K**inetic · **I**nteraction · **M**otion · **A**live。

KIMA 是面向 Web 应用的 UI 设计系统与组件库，一套 Vue 组件源码同时产出 **Vue 组件**、**React 包装**与**原生自定义元素**。

当前分支 `dev` 为全新重构版本。

## 添加组件

把组件文件放进 `src/components/<分类文件夹>/<名字>.ce.vue`，可选在 `src/demos/<名字>.vue` 放示例：

```
src/components/
  actions/button.ce.vue      → 首页自动出现在“操作”组
  inputs/text-field.ce.vue   → 首页自动出现在“输入”组
```

其余全部自动生成：Vue 导出、原生自定义元素、React 包装、首页卡片与属性表。样式随组件自动注入，不需要单独引入 CSS。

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
