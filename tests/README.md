# Tests

默认只有一条冒烟，`pnpm test` 总时长控制在 10 秒内。

## 冒烟（`pnpm test`）

[`smoke.spec.js`](smoke.spec.js:1) 验证四件事：入口注册、按钮只发一次真实点击、原生 dialog 能打开并 Escape 关闭、选择器写入一个原生表单值。只加载 `button`、`dialog`、`select` 三个组件，不编译全库。

```powershell
pnpm test
```

## 截图与视觉审查

测试不判断“好不好看”。视觉与交互中间帧用截图看：

```powershell
pnpm shots
node scripts/audit-visual.mjs http://127.0.0.1:5188
node scripts/audit-montage.mjs
```

方法和检查顺序见 [`docs/visual-audit.md`](../docs/visual-audit.md:1)。

## SSR（可选）

`pnpm test:ssr` 保留给发布前检查；它不属于默认冒烟，耗时约 30 秒。

## 点选控件禁选文字（`noselect-*`）

`breadcrumb-item` current 项、`menu` / `select` / `combobox` 选项行的行级
`user-select: none` 回归。四组件 × 四种手势（单点 / 双击 / 拖 5px / 拖 30px），
判据是 `document.getSelection().toString()` 全程为空、且手势落点经
`elementFromPoint` + `caretRangeFromPoint` 确认压在该行文字节点上。

```powershell
node tests/noselect-measure.mjs artifacts/noselect-after.json   # 手势矩阵 + 交互/键盘录迹
node tests/noselect-report.mjs artifacts/noselect-after.json artifacts/after.txt  # 压成表格
node tests/noselect-optin.mjs artifacts/optin.json               # 继承链 + 行内 opt-in + 空态/表格豁免
node tests/noselect-geometry.mjs artifacts/geom-after.json       # 几何快照（与改前快照比对）
node tests/noselect-diff.mjs artifacts/geom-before.json artifacts/geom-after.json
node tests/noselect-shots.mjs 5218                               # 独立 dev（5218）实拍 shots/noselect-*.png
```

`noselect-measure` 的 `held` 组在捕获阶段掐断弹层内的鼠标事件，弹层不关，
排除「行已卸载所以选不中」的假绿；`natural` 组是真实交互，双击时弹层会在第一击
关闭、第二击落到页面上，那种行外选区在表里标 `(行外)`，不算行级结论。
阳性对照 `#prose` 必须选得出字——证明探针本身没失灵。
