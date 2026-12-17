# KIMA

**K**inetic · **I**nteraction · **M**otion · **A**live。

KIMA 是面向 Web 应用的 UI 设计系统与组件库，一套 Vue 源码同时产出 **Vue 组件**、**React 包装**与**原生自定义元素**。

当前分支 `dev` 是全新重构版（与旧版不兼容）。正式发版由 `main` / `master` 触发；`dev` 只做开发与验证。设计风格由用户逐组件给出参考后确定，不沿用旧版任何设计结论。

## 技术栈（固定）

- Vue 3（`<script setup>`，JavaScript，不是 TypeScript）
- Vite + SCSS + pnpm
- 组件输出三种形态：Vue、原生 Web Components、React

## 一条规则：放文件即完成

```
src/components/<分类文件夹>/<名字>.ce.vue   → 组件（文件夹名就是首页分类）
src/demos/<名字>.vue                        → 可选示例
```

其余全部自动生成：

| 自动产物 | 说明 |
| --- | --- |
| `src/index.js` | Vue 命名导出 `KimaXxx` |
| `src/elements.js` | 注册 `<kima-xxx>` 自定义元素 |
| `src/react.js` | React 包装 `KimaXxx` |
| `dist/kima.js` / `kima-elements.js` / `kima-react.js` | 三个库入口 |
| 样式注入 | 组件样式与 token 内联进组件模块，引入组件即带样式，不发布独立 CSS 文件 |
| 首页卡片 | 分类、属性表、事件表、示例自动出现 |

## 目录结构

```
src/
  components/<group>/<name>.ce.vue   组件源码（唯一手写处）
  demos/<name>.vue                   首页示例（可选）
  site/                              首页：lab.vue / catalog.js / groups.js / theme-transition
  styles/_tokens.scss                设计 token（唯一来源）
  styles/index.scss                  首页外壳样式
  utils/register-elements.js         自定义元素注册（light DOM，样式注入一次）
  utils/react-adapter.js             React 适配逻辑（props / 事件 / 插槽）
  index.js / elements.js / react.js  自动生成的入口
scripts/
  parse-component.js                 读取组件 props / emits / slots / 说明
  components.js                      生成入口
  docs.js                            首页元数据（virtual:kima-docs）
  build-lib.js                       三个库入口构建 + 样式内联
  verify-package.js                  产物校验
  verify-install.js                  真实 tarball 三端消费者验证
  third-party-notices.js             第三方许可证
tests/                               冒烟测试（自动覆盖全部组件）
```

## 命名规则

- 包名 `@kernel4632/kima`；CSS 变量 `--kima-*`；标签 `<kima-*>`；class 前缀 `kima-`。
- 组件文件名小写短横线，自动得到 `KimaButton` / `<kima-button>` / `KimaButton`(React)。
- 分类文件夹默认：`actions` `navigation` `containment` `inputs` `content` `progress`，显示名在 `src/site/groups.js`；未登记文件夹直接用文件夹名。

## 组件写法约定

- 普通 Vue 单文件组件，`defineProps` / `defineEmits` / `<slot>`，不写任何兼容代码。
- `<style scoped>`，颜色与尺寸走 `--kima-*` token，不硬编码颜色。
- 文件开头第一行注释是卡片说明；「调用示例：」里的 HTML 会显示在首页。
- 组件事件用 `defineEmits` 声明；原生端会派发同名 CustomEvent（`detail` 为参数数组），React 端自动映射为 `onXxx`。

## 命令

```bash
pnpm dev             # 本地首页
pnpm build           # 构建首页站点
pnpm build:lib       # 构建库（Vue / elements / react）
pnpm verify:lib      # 校验产物
pnpm verify:install  # 真实 tarball 安装到隔离目录，验证三端
pnpm test            # 冒烟测试
```

改完必须跑：`pnpm build`、`pnpm build:lib`、`pnpm verify:lib`、`pnpm test`、`pnpm verify:install`。

## 协作约定

- 逐个组件设计，做完停下来给用户看截图和说明，用户点头再下一步。
- 不引入历史包袱或兼容写法；发现旧东西直接删。
- 不引入带视觉意见的组件库；不凭空增加抽象层。
- commit 用中文 Conventional Commits：`type(scope): 中文描述`。
- 推送目标：`origin dev`。提交后若 dev 服务器在跑，需重启以免旧缓存。
