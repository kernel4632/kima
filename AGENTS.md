# KIMA 协作规则

项目说明、目录结构、组件写法见 [README.md](README.md)。本文件只写协作规则。

## 分支与发布

- `dev`：开发与验证，不触发发版。
- `main` / `master`：正式版来源，推送后自动发版。
- 推送目标：当前在 `dev` 时推 `origin dev`。

## 协作方式

- 逐个组件设计，做完停下来给用户看截图和说明，用户点头再下一步。
- 不引入历史包袱或兼容写法；发现旧东西直接删。
- 不引入带视觉意见的组件库；不凭空增加抽象层。

## 改完必跑

`pnpm typecheck`、`pnpm build`、`pnpm build:lib`、`pnpm verify:lib`、`pnpm test`、`pnpm verify:install`。

## 提交

- 中文 Conventional Commits：`type(scope): 中文描述`。
- 提交后若 dev 服务器在跑，需重启以免旧缓存。
