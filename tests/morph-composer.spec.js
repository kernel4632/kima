/* 形变输入区（Issue #21）：开放渲染与操作区的布局过渡。
 *
 * 验收四件事：
 *   1. 展开 / 收起 / 60ms 快速反向的中间帧：外壳高度、正文 top/left/width、
 *      操作区位置逐帧采样；对照组是“宿主只给外壳和按钮做过渡”的旧做法，
 *      用来证明正文不是第一帧就跳到终点。
 *   2. 节点同一性：过渡前后同一个 textarea、焦点、选区、输入法不中断。
 *   3. 四场景：窄屏自然折行 / 空白 Shift+Enter / 加入附件 / 清空收起。
 *   4. prefers-reduced-motion 下直接到位。
 */
import { test, expect } from "@playwright/test";

async function boot(page) {
  await page.goto("/tests/morph-composer.html");
  await expect(page.locator("html")).toHaveAttribute("data-ready", "true");
  await page.waitForSelector("#component .kima-morph-composer");
  await page.waitForFunction(
    () => document.querySelector("#component .kima-morph-composer")?.classList.contains("kima-morph-composer--ready"),
  );
  await page.waitForTimeout(80);
}

const row = (frame) => ({
  t: frame.t,
  h: frame.root.height,
  top: frame.textarea.top,
  left: frame.textarea.left,
  w: frame.textarea.width,
  actionTop: frame.actions.top,
  marginStart: frame.marginStart,
});

test("morph-composer: 外壳、正文、操作区同一段过渡内移动", async ({ page }) => {
  await boot(page);

  const expand = await page.evaluate(() => window.harness.sample("component", { from: false, duration: 520 }));
  const collapse = await page.evaluate(() => window.harness.sample("component", { from: true, duration: 520 }));
  const reverse = await page.evaluate(() =>
    window.harness.sample("component", { from: false, duration: 520, reverseAt: 60 }),
  );

  console.log("expand frames", JSON.stringify(expand.map(row)));
  console.log("collapse frames", JSON.stringify(collapse.map(row)));
  console.log("reverse frames", JSON.stringify(reverse.map(row)));

  // 展开：第一帧还在旧布局附近——正文左边仍在操作区右侧，宽度没跳到整行。
  const first = expand[0];
  const last = expand[expand.length - 1];
  expect(first.expanded).toBe(true);
  expect(first.textarea.left).toBeGreaterThan(last.textarea.left + 1);
  expect(first.textarea.width).toBeLessThan(last.textarea.width - 1);
  expect(first.marginStart).not.toBe("0px");

  // 三个通道在过渡窗口里都有多个中间值，而不是 0→终点 的两帧。
  const moving = (frames, pick) => {
    const values = frames.map(pick);
    const distinct = new Set(values.map((value) => Math.round(value)));
    const firstValue = values[0];
    const lastValue = values[values.length - 1];
    const middle = values.slice(1, -1).filter((value) => Math.abs(value - firstValue) > 0.5 && Math.abs(value - lastValue) > 0.5);
    return { distinct: distinct.size, middle: middle.length };
  };
  expect(moving(expand, (frame) => frame.textarea.width).middle).toBeGreaterThan(3);
  expect(moving(expand, (frame) => frame.root.height).middle).toBeGreaterThan(3);
  expect(moving(expand, (frame) => frame.actions.top).middle).toBeGreaterThan(3);
  // 正文位置也必须在动：左边界从操作区右侧一路走到容器左沿。
  expect(moving(expand, (frame) => frame.textarea.left).middle).toBeGreaterThan(3);

  // 收起：第一帧接近展开态，宽度不是一帧切回窄列。
  expect(collapse[0].expanded).toBe(false);
  expect(collapse[0].textarea.width).toBeGreaterThan(collapse[collapse.length - 1].textarea.width + 1);
  expect(moving(collapse, (frame) => frame.textarea.width).middle).toBeGreaterThan(3);
  expect(moving(collapse, (frame) => frame.textarea.left).middle).toBeGreaterThan(3);

  // 快速反向：60ms 处改向。之前的帧向展开方向走，之后的帧必须回收，
  // 且不能沿原终点继续跑完。
  const pivot = reverse.findIndex((frame) => !frame.expanded);
  expect(pivot).toBeGreaterThan(2);
  const outgoing = reverse.slice(0, pivot);
  const returning = reverse.slice(pivot);
  expect(outgoing[outgoing.length - 1].textarea.width).toBeGreaterThan(outgoing[0].textarea.width + 1);
  expect(returning[0].textarea.width).toBeGreaterThan(returning[returning.length - 1].textarea.width - 1);
  // 反向中间帧仍然连续移动，不是瞬跳。
  expect(moving(returning, (frame) => frame.textarea.width).middle).toBeGreaterThan(1);
  expect(returning[returning.length - 1].expanded).toBe(false);
});

test("morph-composer: 改前对照——宿主自管外壳时正文第一帧跳到终点", async ({ page }) => {
  await boot(page);
  const frames = await page.evaluate(() => window.harness.sample("naive", { from: false, duration: 520 }));
  console.log("naive frames", JSON.stringify(frames.map(row)));
  // 对照组的正文从第一帧就已经是终点宽度与左边界（宿主只补外壳和按钮）。
  const first = frames[0];
  const last = frames[frames.length - 1];
  expect(Math.abs(first.textarea.width - last.textarea.width)).toBeLessThan(1);
  expect(Math.abs(first.textarea.left - last.textarea.left)).toBeLessThan(1);
  // 而外壳/按钮在动——这正是 issue 描述的“外壳在动，里面的输入区先跳了”。
  expect(Math.abs(first.root.height - last.root.height)).toBeGreaterThan(10);
  expect(Math.abs(first.actions.top - last.actions.top)).toBeGreaterThan(10);
});

test("morph-composer: 节点同一性——焦点、选区、输入法不断", async ({ page }) => {
  await boot(page);
  const setup = await page.evaluate(async () => {
    const state = await window.harness.setText("第一行");
    const textarea = document.querySelector("#auto .kima-morph-composer textarea");
    textarea.focus();
    textarea.setSelectionRange(1, 2);
    window.__node = textarea;
    return { active: document.activeElement === textarea, selection: [textarea.selectionStart, textarea.selectionEnd], state };
  });
  expect(setup.active).toBe(true);
  expect(setup.selection).toEqual([1, 2]);

  const composing = await page.evaluate(async () => {
    const textarea = document.querySelector("#auto .kima-morph-composer textarea");
    window.harness.read("auto");
    // 输入法组合中换行：组件不能抢在 compositionend 前改布局。
    textarea.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    textarea.value = "第一行\n第二行";
    textarea.dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true }));
    const during = window.harness.read("auto");
    textarea.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
    await new Promise((resolve) => requestAnimationFrame(() => resolve()));
    await new Promise((resolve) => requestAnimationFrame(() => resolve()));
    const after = window.harness.read("auto");
    return {
      same: window.__node === textarea,
      duringExpanded: during.expanded,
      afterExpanded: after.expanded,
      active: after.active,
      value: after.value,
    };
  });
  expect(composing.same).toBe(true);
  expect(composing.duringExpanded).toBe(false);
  expect(composing.afterExpanded).toBe(true);
  expect(composing.active).toBe(true);
  expect(composing.value).toBe("第一行\n第二行");

  // 再收起一次，节点引用仍是同一个，焦点与选区保持。
  const collapsed = await page.evaluate(async () => {
    const textarea = document.querySelector("#auto .kima-morph-composer textarea");
    textarea.focus();
    textarea.setSelectionRange(0, 0);
    textarea.value = "";
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    await new Promise((resolve) => requestAnimationFrame(() => resolve()));
    const state = window.harness.read("auto");
    return {
      same: window.__node === document.querySelector("#auto .kima-morph-composer textarea"),
      expanded: state.expanded,
      active: state.active,
      selection: state.selection,
    };
  });
  expect(collapsed.same).toBe(true);
  expect(collapsed.expanded).toBe(false);
  expect(collapsed.active).toBe(true);
  expect(collapsed.selection).toEqual([0, 0]);

  // 受控展开/收起的整段过渡里，同一个节点、同一段选区、焦点都不动。
  const acrossTransition = await page.evaluate(async () => {
    const textarea = document.querySelector("#component .kima-morph-composer textarea");
    textarea.focus();
    textarea.value = "选中这段文字";
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    textarea.setSelectionRange(2, 5);
    const node = textarea;
    window.harness.setExpanded(true);
    await new Promise((resolve) => requestAnimationFrame(() => resolve()));
    await new Promise((resolve) => requestAnimationFrame(() => resolve()));
    const during = window.harness.read("component");
    await new Promise((resolve) => setTimeout(resolve, 460));
    const after = window.harness.read("component");
    return {
      same: node === document.querySelector("#component .kima-morph-composer textarea"),
      duringSelection: during.selection,
      afterSelection: after.selection,
      afterActive: after.active,
      afterExpanded: after.expanded,
    };
  });
  expect(acrossTransition.same).toBe(true);
  expect(acrossTransition.duringSelection).toEqual([2, 5]);
  expect(acrossTransition.afterSelection).toEqual([2, 5]);
  expect(acrossTransition.afterActive).toBe(true);
  expect(acrossTransition.afterExpanded).toBe(true);
});

test("morph-composer: 四场景——空白 Shift+Enter / 加附件 / 清空 / 窄屏折行", async ({ page }) => {
  await boot(page);

  // 1. 空白 Shift+Enter：只有换行、没有字符，也要展开。
  const blankLine = await page.evaluate(() => window.harness.setText("第一行\n", { settle: true }));
  expect(blankLine.expanded).toBe(true);
  // 弹簧尾部还有 0.02px 的余量，按视觉值判定。
  expect(Number.parseFloat(blankLine.marginStart)).toBeLessThan(0.5);
  expect(blankLine.textarea.width).toBeGreaterThan(blankLine.root.width - 40);

  // 2. 加入附件：正文为空也展开，正文整行。
  const attachment = await page.evaluate(async () => {
    const before = await window.harness.setText("", { settle: true });
    const added = await window.harness.addAttachment();
    await new Promise((resolve) => setTimeout(resolve, 420));
    return { before, added: window.harness.read("auto") };
  });
  expect(attachment.before.expanded).toBe(false);
  expect(attachment.added.expanded).toBe(true);
  expect(Number.parseFloat(attachment.added.marginStart)).toBeLessThan(0.5);
  expect(attachment.added.attachments).toBe(1);

  // 3. 清空收起：附件移除 + 正文为空。
  const cleared = await page.evaluate(async () => {
    const removed = await window.harness.removeAttachment();
    const after = await window.harness.setText("", { settle: true });
    return { removed, after };
  });
  expect(cleared.removed.expanded).toBe(false);
  expect(cleared.after.expanded).toBe(false);
  expect(cleared.after.marginStart).not.toBe("0px");

  // 4. 窄屏自然折行：640px 里一行，缩到 420px 后同样内容自己折行并展开。
  const wide = await page.evaluate(async () => window.harness.setText("窄屏下这一行会自然折行，按钮应该自己让到下方。", { settle: true }));
  expect(wide.expanded).toBe(false);
  await page.setViewportSize({ width: 420, height: 800 });
  await page.waitForTimeout(700);
  const wrapped = await page.evaluate(() => window.harness.read("auto"));
  expect(wrapped.expanded).toBe(true);
  expect(wrapped.textarea.width).toBeLessThan(wide.textarea.width);
});

test("morph-composer: prefers-reduced-motion 直接到位", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await boot(page);
  const frames = await page.evaluate(() => window.harness.sample("component", { from: false, duration: 140 }));
  console.log("reduced frames", JSON.stringify(frames.map(row)));
  const first = frames[0];
  const last = frames[frames.length - 1];
  expect(Math.abs(first.textarea.left - last.textarea.left)).toBeLessThan(1);
  expect(Math.abs(first.textarea.width - last.textarea.width)).toBeLessThan(1);
  expect(Math.abs(first.root.height - last.root.height)).toBeLessThan(1);
  expect(Math.abs(first.actions.top - last.actions.top)).toBeLessThan(1);
});

test("morph-composer: 自定义元素形态同样跟随排版", async ({ page }) => {
  await boot(page);
  const ce = await page.evaluate(async () => {
    const textarea = document.querySelector("#ce textarea");
    textarea.focus();
    textarea.value = "第一行\n第二行";
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    await new Promise((resolve) => requestAnimationFrame(() => resolve()));
    await new Promise((resolve) => requestAnimationFrame(() => resolve()));
    await new Promise((resolve) => setTimeout(resolve, 420));
    return window.harness.readCe();
  });
  expect(ce.expanded).toBe(true);
  expect(ce.value).toBe("第一行\n第二行");
  expect(ce.active).toBe(true);
  expect(Number.parseFloat(ce.marginStart)).toBeLessThan(0.5);
});

test("morph-composer: 单行搜索用法回归", async ({ page }) => {
  await page.goto("/tests/emit-declarations.html");
  await expect(page.locator("html")).toHaveAttribute("data-ready", "true");
  await page.evaluate(() => window.harness.ready());
  const active = await page.evaluate(async () => {
    const before = document.querySelector("#ce-morph .kima-morph-field").classList.contains("kima-morph-field--active");
    document.querySelector("#ce-morph .kima-morph-field").click();
    await new Promise((resolve) => requestAnimationFrame(() => resolve()));
    const after = document.querySelector("#ce-morph .kima-morph-field").classList.contains("kima-morph-field--active");
    return { before, after };
  });
  expect(active).toEqual({ before: true, after: false });
});
