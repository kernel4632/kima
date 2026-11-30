/* 最小回归：入口注册、真实点击、弹层关闭、表单值。
 * 视觉、间距、排版和中间帧由人工截图审查，不在这里堆自动化用例。 */
import { test, expect } from "@playwright/test";

test("core smoke: entries, real click, dialog escape, select value", async ({ page }) => {
  await page.goto("/tests/smoke-fixture.html");
  await expect(page.locator("html")).toHaveAttribute("data-ready", "true");

  const missing = await page.evaluate(() =>
    ["button", "dialog", "radio-group", "select"].filter((name) => !customElements.get(`kima-${name}`))
  );
  expect(missing).toEqual([]);

  await page.evaluate(() => window.smoke.mount('<kima-button id="b">Save</kima-button>'));
  await page.getByRole("button", { name: "Save" }).click();
  const events = await page.evaluate(() => window.smoke.events);
  expect(events).toHaveLength(1);
  expect(events[0]).toMatchObject({ id: "b", type: "click", mouseEvent: true });

  await page.evaluate(() => window.smoke.mount('<kima-dialog id="d" title="Confirm"><p>Body</p></kima-dialog>'));
  await page.evaluate(() => { document.getElementById("d").open = true; });
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);

  await page.evaluate(() =>
    window.smoke.mount('<form id="f"><kima-select id="s" name="v"></kima-select></form>', {
      s: { modelValue: "a", items: [{ value: "a", label: "Alpha" }, { value: "b", label: "Beta" }] },
    })
  );
  await page.locator("#s .kima-select__trigger").click();
  // 弹层进场是 350ms bounce 动画（M3E 官方复刻），等动画稳定后再点选项，
  // 否则点击会命中 scaleY 动画中的移动目标。
  await page.waitForTimeout(450);
  await page.getByRole("option", { name: "Beta" }).click();
  expect(await page.evaluate(() => [...new FormData(document.getElementById("f"))])).toEqual([["v", "b"]]);

  /* 触发钮是 toggle：开→再点→关，连做三次都要稳定。
   * 回归点：Reka PopoverContent 的 dismiss 层在 pointerdown 就把「点在锚点上」当外部点击，
   * 挂 @update:open 会先关后被 click 重开，表现成「再点不关」。 */
  const trigger = page.locator("#s .kima-select__trigger");
  for (let round = 1; round <= 3; round += 1) {
    await trigger.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await trigger.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator(".kima-select__popup")).toHaveCount(0);
  }

  /* 单选组：M3E 复刻后结构、四态、表单值、宿主 hover 一起回归。 */
  await page.evaluate(() =>
    window.smoke.mount('<form id="rf"><kima-radio-group id="r" name="size" label="Size" orientation="horizontal"></kima-radio-group></form>', {
      r: {
        modelValue: "s",
        options: [
          { value: "s", label: "Small" },
          { value: "m", label: "Medium" },
          { value: "l", label: "Large" },
          { value: "x", label: "Extra", disabled: true },
        ],
      },
    })
  );
  const radio = page.locator("#r .kima-radio-group__item").nth(1);
  await expect(radio).toBeVisible();
  const geometry = await page.evaluate(() => {
    const group = document.getElementById("r");
    const items = [...group.querySelectorAll(".kima-radio-group__item")];
    const base = items[0].querySelector(".kima-radio-group__base");
    const inner = items[0].querySelector(".kima-radio-group__inner");
    return {
      bases: items.map((x) => x.querySelector(".kima-radio-group__base").getBoundingClientRect().width),
      touch: items[0].querySelector(".kima-radio-group__touch").getBoundingClientRect().width,
      icon: items[0].querySelector(".kima-radio-group__wrapper").getBoundingClientRect().width,
      inner: inner.getBoundingClientRect().width,
      unselected: getComputedStyle(items[1].querySelector(".kima-radio-group__base")).color,
      selected: getComputedStyle(base).color,
      disabled: getComputedStyle(items[3].querySelector(".kima-radio-group__base")).color,
      innerOpacity: getComputedStyle(inner).opacity,
    };
  });
  expect(geometry.bases).toEqual([40, 40, 40, 40]);
  expect(geometry.touch).toBe(48);
  expect(geometry.icon).toBe(20);
  expect(geometry.inner).toBe(10);
  expect(geometry.innerOpacity).toBe("1");
  expect(geometry.selected).not.toBe(geometry.unselected);
  expect(geometry.disabled).toContain("0.38");

  /* hover 由宿主 label 驱动：鼠标停在文字上，40px 光圈也要亮。
   * 输入框盖满整行（原生语义层），Playwright 的可操作性检查会拒绝停在文字上，
   * 所以按坐标移动真实鼠标——与人工操作一致。 */
  const text = await radio.locator(".kima-radio-group__label").boundingBox();
  await page.mouse.move(text.x + text.width / 2, text.y + text.height / 2);
  /* 状态层换色是官方 medium1 = 250ms，等过渡落定再读。 */
  await page.waitForTimeout(320);
  const hoverLayer = await page.evaluate(() => {
    const items = [...document.querySelectorAll("#r .kima-radio-group__item")];
    return items.map((x) => getComputedStyle(x.querySelector(".kima-radio-group__state-layer")).backgroundColor);
  });
  expect(hoverLayer[0]).toBe("rgba(0, 0, 0, 0)");
  expect(hoverLayer[1]).toContain("0.08");

  /* 真实点击换选 + 表单值跟随。 */
  await radio.click();
  expect(await page.evaluate(() => [...new FormData(document.getElementById("rf"))])).toEqual([["size", "m"]]);

  /* 键盘：ArrowDown 从 m 到 l，并跳过禁用项。 */
  await page.evaluate(() => document.querySelector('#r input[tabindex="0"]').focus());
  await page.keyboard.press("ArrowDown");
  expect(await page.evaluate(() => [...new FormData(document.getElementById("rf"))])).toEqual([["size", "l"]]);

  /* 提示条 v2：参照 Sonner / Radix / Geist 重做。
   * 断言：弹层实色同族、底部定距、居中、单行 52、四变体图标、堆叠上限 3、
   * Esc 只关最前一条、悬停暂停、FAB 避让。 */
  await page.evaluate(() => {
    window.smoke.mount('<kima-snackbar id="sn" action="Undo" dismissible>Saved</kima-snackbar>');
    const el = document.getElementById("sn");
    el.duration = 900;
    el.open = true;
  });
  const bar = page.locator(".kima-snackbar");
  await expect(bar).toHaveCount(1);
  /* 进场是 translate 的 y 分量 16 → 0（@starting-style 起播），等动画落定再量几何。 */
  await page.waitForTimeout(320);
  const look = await page.evaluate(() => {
    const el = document.querySelector(".kima-snackbar");
    const style = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    return {
      bg: style.backgroundColor,
      radius: style.borderRadius,
      position: style.position,
      zIndex: style.zIndex,
      bottomGap: Math.round(innerHeight - box.bottom),
      centerOffset: Math.round(box.left + box.width / 2 - innerWidth / 2),
      minHeight: Math.round(box.height),
      popup: getComputedStyle(document.documentElement).getPropertyValue("--kima-color-popup").trim(),
      transition: style.transitionProperty,
    };
  });
  expect(look.position).toBe("fixed");
  expect(look.zIndex).toBe("70");
  expect(look.radius).toBe("14px");
  expect(look.bottomGap).toBe(24);
  expect(look.centerOffset).toBe(0);
  /* 单行 52 = 32 控件行 + 上下 10；纯文字条同高，堆叠不散架。 */
  expect(look.minHeight).toBe(52);
  /* 底色 = 弹层实色 token（与 dialog / menu 同族），不再是 inverseSurface。 */
  const popupBg = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.background = getComputedStyle(document.documentElement).getPropertyValue("--kima-color-popup");
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  });
  expect(look.bg).toBe(popupBg);
  /* 动效是 transition（不是 animation）：中断能从当前帧接上。 */
  expect(look.transition).toContain("opacity");
  expect(look.transition).toContain("translate");

  /* 进场是 translate 的 y 分量浮起，不是 M3 的 scaleY 压扁：中间帧 scale 保持 none。 */
  await page.evaluate(() => { document.getElementById("sn").open = false; });
  await page.waitForTimeout(250);
  await page.evaluate(() => { document.getElementById("sn").open = true; });
  await page.waitForTimeout(40);
  const entry = await page.evaluate(() => {
    const style = getComputedStyle(document.querySelector(".kima-snackbar"));
    return { scale: style.scale, translate: style.translate };
  });
  expect(entry.scale).toBe("none");
  expect(entry.translate).toContain("-50%");
  await page.waitForTimeout(300);

  /* 四个语义变体各有自己的图标颜色；语义色不跟主题翻（交通灯原则），
   * info 走双主题 accent。 */
  const variants = await page.evaluate(async () => {
    const host = document.getElementById("sn");
    const read = () => {
      const el = document.querySelector(".kima-snackbar");
      const svg = el?.querySelector("svg.kima-snackbar__icon");
      return svg ? getComputedStyle(svg).color : null;
    };
    const out = {};
    for (const variant of ["info", "success", "warning", "error", ""]) {
      host.open = false;
      await new Promise((r) => setTimeout(r, 220));
      host.variant = variant;
      host.open = true;
      await new Promise((r) => setTimeout(r, 320));
      out[variant || "plain"] = read();
    }
    return out;
  });
  expect(variants.plain).toBe(null);
  expect(new Set([variants.info, variants.success, variants.warning, variants.error]).size).toBe(4);

  /* 堆叠：同屏最多 3 条，第 4 条挤掉最旧（Ant message maxCount 同规则）。
   * 每条都是独立元素，靠 utils/snackbar-stack.js 的共享登记表排层。 */
  await page.evaluate(() => {
    document.getElementById("sn").open = false;
    window.smoke.mount(`
      <kima-snackbar id="s1" duration="0">一</kima-snackbar>
      <kima-snackbar id="s2" duration="0">二</kima-snackbar>
      <kima-snackbar id="s3" duration="0">三</kima-snackbar>
      <kima-snackbar id="s4" duration="0">四</kima-snackbar>
      <kima-snackbar id="s5" duration="0">五</kima-snackbar>
    `);
    for (const id of ["s1", "s2", "s3", "s4", "s5"]) {
      document.getElementById(id).open = true;
    }
  });
  await page.waitForTimeout(500);
  const stack = await page.evaluate(() => {
    const bars = [...document.querySelectorAll(".kima-snackbar")];
    return {
      count: bars.length,
      texts: bars.map((el) => el.textContent.trim()).sort(),
      bottomGaps: bars.map((el) => Math.round(innerHeight - el.getBoundingClientRect().bottom)).sort((a, b) => a - b),
      lifts: bars.map((el) => Number.parseFloat(el.style.getPropertyValue("--kima-snackbar-lift") || "0")).sort((a, b) => a - b),
    };
  });
  expect(stack.count).toBe(3);
  /* 挤掉的是最旧的两条。 */
  expect(stack.texts).toEqual(["三", "五", "四"].sort());
  /* 最贴底的一条 24，往上每条 +64（52 高 + 12 间距）。 */
  expect(stack.bottomGaps).toEqual([24, 88, 152]);

  /* Esc 只关最贴底、最新的那条，不清屏。 */
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  expect(await page.locator(".kima-snackbar").count()).toBe(2);

  /* 悬停 / 焦点暂停：duration 900ms，悬停 1200ms 后仍在。 */
  await page.evaluate(() => {
    window.smoke.mount('<kima-snackbar id="sn" action="Undo" dismissible>Saved</kima-snackbar>');
    const el = document.getElementById("sn");
    el.duration = 900;
    el.open = true;
  });
  await expect(bar).toHaveCount(1);
  await page.waitForTimeout(320);
  await bar.hover();
  await page.waitForTimeout(1200);
  await expect(bar).toHaveCount(1);
  await page.mouse.move(0, 0);
  await page.waitForTimeout(1200);
  await expect(bar).toHaveCount(0);

  /* Esc 关闭 + FAB 场景偏移。
   * 自动关闭后宿主 open 属性仍是 true（自定义元素没有 v-model 回写，与 dialog 同模式），
   * 重开要先复位再置真，才会触发受控同步。 */
  await page.evaluate(() => { document.getElementById("sn").open = false; });
  await page.waitForTimeout(50);
  await page.evaluate(() => { document.getElementById("sn").open = true; });
  await expect(bar).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(bar).toHaveCount(0);

  await page.evaluate(() => {
    const el = document.getElementById("sn");
    el.fab = true;
    el.open = false;
  });
  await page.waitForTimeout(60);
  await page.evaluate(() => { document.getElementById("sn").open = true; });
  await page.waitForTimeout(320);
  const fabGap = await page.evaluate(() => Math.round(innerHeight - document.querySelector(".kima-snackbar").getBoundingClientRect().bottom));
  expect(fabGap).toBe(88);
  await page.keyboard.press("Escape");
  await expect(bar).toHaveCount(0);

  /* 进度条：M3E 线形合计态几何 + 不定态两段相位 + wavy 波幅形变。
   * 官方值：thickness 4px、track 满宽、gap 4px、stop 4×4；两段 2.1s 相位差 1.15s；
   * wavy 振幅 3px / 波长 40px（不定态 24px），100% 时先收平再换完成条（官方 500ms morph）。 */
  await page.evaluate(() => window.smoke.mount(`
    <kima-progress id="pg" value="25" aria-label="下载"></kima-progress>
    <kima-progress id="pgi" mode="indeterminate" aria-label="连接"></kima-progress>
    <kima-progress id="pgw" variant="wavy" value="50" aria-label="波动"></kima-progress>
    <kima-progress id="pgwi" variant="wavy" mode="indeterminate" aria-label="波动连接"></kima-progress>
    <kima-progress id="pgq" mode="query" aria-label="查询"></kima-progress>
  `));
  const progress = await page.evaluate(() => {
    const box = (el) => el.getBoundingClientRect();
    const d = document.getElementById("pg");
    const root = d.firstElementChild;
    const host = box(d);
    const primary = root.querySelector(".primary");
    const stop = root.querySelector(".stop");
    return {
      hostHeight: Math.round(host.height),
      trackBg: getComputedStyle(root.querySelector(".secondary")).backgroundColor,
      primaryWidth: Math.round(box(primary).width),
      hostWidth: Math.round(host.width),
      stop: [Math.round(box(stop).width), Math.round(box(stop).height)],
      /* CE 宿主只带 aria-label，progressbar 语义落在组件根元素上（属性转发）。 */
      aria: { now: root.getAttribute("aria-valuenow"), max: root.getAttribute("aria-valuemax"), role: root.getAttribute("role") },
    };
  });
  expect(progress.hostHeight).toBe(4);
  expect(progress.primaryWidth).toBe(Math.round(progress.hostWidth * 0.25));
  expect(progress.stop).toEqual([4, 4]);
  expect(progress.aria).toEqual({ now: "25", max: "100", role: "progressbar" });

  const indeterminate = await page.evaluate(() => {
    const read = (id) => {
      const el = document.getElementById(id);
      const root = el.firstElementChild;
      return {
        cls: root.className,
        primary: root.querySelector(".primary"),
        secondary: root.querySelector(".secondary"),
        wave: root.querySelector(".wave-path"),
      };
    };
    const flat = read("pgi");
    const wavy = read("pgwi");
    const animOf = (el) => {
      const a = el.getAnimations()[0];
      return a ? { name: a.animationName, dur: a.effect.getTiming().duration, delay: a.effect.getTiming().delay } : null;
    };
    return {
      flatPrimary: animOf(flat.primary),
      flatSecondary: animOf(flat.secondary),
      wavyPrimary: animOf(wavy.primary),
      wavySecondary: animOf(wavy.secondary),
      flatMirror: getComputedStyle(flat.primary.closest(".progress")).transform,
      queryCls: read("pgq").cls,
      waveSlide: animOf(wavy.wave),
      wavyHeight: Math.round(document.getElementById("pgwi").getBoundingClientRect().height),
    };
  });
  expect(indeterminate.flatPrimary).toMatchObject({ name: expect.stringContaining("indeterminate-primary"), dur: 2100, delay: 0 });
  expect(indeterminate.flatSecondary).toMatchObject({ name: expect.stringContaining("indeterminate-secondary"), dur: 2100, delay: 1150 });
  expect(indeterminate.wavyPrimary).toMatchObject({ name: expect.stringContaining("wavy-indeterminate-primary"), dur: 2100, delay: 0 });
  expect(indeterminate.wavySecondary).toMatchObject({ name: expect.stringContaining("wavy-indeterminate-secondary"), dur: 2100, delay: 1150 });
  expect(indeterminate.waveSlide).toMatchObject({ name: expect.stringContaining("wave-slide"), dur: 1000 });
  /* 高度 = 厚度 4 + 波幅 3×2 = 10px。 */
  expect(indeterminate.wavyHeight).toBe(10);
  /* query 是镜像的不定态，不能同时挂着 indeterminate 状态类。 */
  expect(indeterminate.queryCls).toContain("kima-progress--query");
  expect(indeterminate.queryCls).not.toContain("kima-progress--indeterminate");

  /* wavy 波形路径：半波长 20px（λ=40），振幅 3px 围绕中线 5。 */
  const wavePath = await page.evaluate(() => {
    const path = document.getElementById("pgw").firstElementChild.querySelector(".wave-path").getAttribute("d");
    const head = path.slice(0, 40);
    return { head, hasQuadratic: /Q 10,8 20,5/.test(head) };
  });
  expect(wavePath.hasQuadratic).toBe(true);

  /* 100% 收平：跳到 max 后振幅在 500ms 内归零，之后才换成完成条。 */
  const flatten = await page.evaluate(async () => {
    const el = document.getElementById("pgw");
    const root = el.firstElementChild;
    el.value = 100;
    const amps = [];
    const complete = [];
    for (let i = 0; i < 14; i += 1) {
      await new Promise((r) => setTimeout(r, 60));
      const path = root.querySelector(".wave-path");
      const match = path?.getAttribute("d")?.match(/Q [\d.]+,([\d.]+)/);
      amps.push(match ? Math.abs(parseFloat(match[1]) - 5) : 0);
      complete.push(Boolean(root.querySelector(".complete")));
      if (complete.at(-1)) break;
    }
    el.value = 50;
    return { amps, complete };
  });
  expect(flatten.amps[0]).toBeGreaterThan(2);
  expect(flatten.amps.at(-1)).toBeLessThan(0.5);
  /* morph 完成前不能提前换成完成条。 */
  expect(flatten.complete.slice(0, -1).every((x) => x === false)).toBe(true);

  /* 值过渡（KIMA 适配）：起止都在，量测窗口压到 300ms 内看中间帧。
   * 初值 25% 已有宽度，改到 75% 后 120ms 必须停在两值之间——一帧到位就不是这个结果。 */
  const valueTransition = await page.evaluate(async () => {
    const el = document.getElementById("pg");
    const root = el.firstElementChild;
    const primary = () => root.querySelector(".primary");
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));

    el.value = 25;
    await wait(320);
    const hostWidth = el.getBoundingClientRect().width;
    const start = primary().getBoundingClientRect().width;

    el.value = 75;
    await wait(120);
    const mid = primary().getBoundingClientRect().width;
    await wait(320);
    const end = primary().getBoundingClientRect().width;

    /* 0 → 20：节点不能重建（重建就没有插值起点），中间帧同样要在两端之间。 */
    el.value = 0;
    await wait(320);
    el.value = 20;
    await wait(110);
    const fromZeroMid = primary()?.getBoundingClientRect().width ?? null;
    await wait(320);
    const fromZeroEnd = primary()?.getBoundingClientRect().width ?? null;

    return { hostWidth, start, mid, end, fromZeroMid, fromZeroEnd };
  });
  expect(Math.round(valueTransition.start)).toBe(Math.round(valueTransition.hostWidth * 0.25));
  expect(Math.round(valueTransition.end)).toBe(Math.round(valueTransition.hostWidth * 0.75));
  /* 中间帧严格落在两端之间（不是 25% 也不是 75%）。 */
  expect(valueTransition.mid).toBeGreaterThan(valueTransition.start + 1);
  expect(valueTransition.mid).toBeLessThan(valueTransition.end - 1);
  /* 从 0 长出来也有过渡，且终点仍是 20%。 */
  expect(valueTransition.fromZeroMid).toBeGreaterThan(0.5);
  expect(valueTransition.fromZeroMid).toBeLessThan(valueTransition.fromZeroEnd - 1);
  expect(Math.round(valueTransition.fromZeroEnd)).toBe(Math.round(valueTransition.hostWidth * 0.2));

  /* 初值不播：重新挂一个 value=60 的进度条，挂载后两帧内应已是 60%（不从 0 爬升）。 */
  const mountSettled = await page.evaluate(async () => {
    window.smoke.mount('<kima-progress id="pgm" value="60" aria-label="挂载"></kima-progress>');
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const el = document.getElementById("pgm");
    const width = el.firstElementChild.querySelector(".primary").getBoundingClientRect().width;
    const transitions = [...el.firstElementChild.querySelectorAll("*")]
      .flatMap((n) => n.getAnimations())
      .filter((a) => a.constructor.name === "CSSTransition");
    return { width, hostWidth: el.getBoundingClientRect().width, transitions: transitions.length };
  });
  expect(Math.round(mountSettled.width)).toBe(Math.round(mountSettled.hostWidth * 0.6));
  expect(mountSettled.transitions).toBe(0);
});
