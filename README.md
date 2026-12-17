# KIMA

**K**inetic · **I**nteraction · **M**otion · **A**live。

KIMA 是面向 Web 应用的 UI 设计系统与组件库，提供 **Vue 组件**、**React 包装**与可在原生网页中使用的 **Web Components**。

当前分支 `dev` 为完全重构版本，组件正在逐个设计。

## 添加组件

把组件文件放进 `src/components/<分类文件夹>/<名字>.ce.vue`：

```
src/components/
  actions/button.ce.vue      → 首页自动出现在“操作”组
  inputs/text-field.ce.vue   → 首页自动出现在“输入”组
```

可选：在 `src/demos/<名字>.vue` 放一个示例，首页会自动显示。

其余全部自动生成：Vue 导出、原生自定义元素、React 包装、单组件 CSS、首页卡片与属性表。

## 命令

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | 启动本地首页 |
| `pnpm build` | 构建首页站点 |
| `pnpm build:lib` | 构建库产物 |
| `pnpm verify:lib` | 校验库产物 |
| `pnpm verify:install` | 真实 tarball 安装验证 |
| `pnpm test` | 冒烟测试 |

## 许可证

MIT。独立浏览器包包含的第三方代码授权见 `dist/THIRD_PARTY_NOTICES.txt`。
