/* README 示例校验：圆角传参 / 菜单 icon / Snackbar 变体 / textarea 自动增高。
 * 直接跑在 Vite dev 的 tests/fixture.html 上，用 window.fixture.mount 挂原生元素。
 * 注意：light DOM 自定义元素的宿主是 <kima-x>，组件的根元素在宿主内部——
 * 探针必须落到内部根节点，读宿主只会拿到 inline 的 display/auto 值。
 */
import { test, expect } from "@playwright/test";

const icon = [["path", { d: "M4 12h16", stroke: "currentColor", strokeLinecap: "round", strokeWidth: 1.5, key: "0" }]];

test("README: 圆角传参按短边归一", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(() =>
    window.fixture.mount(
      `<div id="wrap">
         <kima-button id="plain">保存</kima-button>
         <kima-button id="r12" radius="12">保存</kima-button>
         <kima-button id="rfull" radius="full">保存</kima-button>
         <kima-badge id="b0" value="8" radius="0"></kima-badge>
       </div>`
    )
  );
  const rows = await page.evaluate(() =>
    [["plain", ".kima-button"], ["r12", ".kima-button"], ["rfull", ".kima-button"], ["b0", ".kima-badge"]].map(([id, selector]) => {
      const el = document.querySelector(`#${id} ${selector}`);
      if (!el) return { id, missing: true };
      return {
        id,
        radius: getComputedStyle(el).borderRadius,
        dataRadius: el.getAttribute("data-kima-radius"),
        ratio: el.style.getPropertyValue("--kima-radius-ratio"),
        short: el.style.getPropertyValue("--kima-radius-short"),
        h: Math.round(el.getBoundingClientRect().height),
      };
    })
  );
  console.log("radius rows", JSON.stringify(rows));
  const byId = Object.fromEntries(rows.map((row) => [row.id, row]));

  // 不传 = 默认圆角，零内联变量
  expect(byId.plain.dataRadius).toBeNull();
  expect(byId.plain.short).toBe("");
  expect(byId.plain.radius).toBe("999px"); // 默认 shape="round"

  // 数字 12 → ratio 0.3，短边实测写入
  expect(byId.r12.dataRadius).toBe("normalized");
  expect(byId.r12.ratio).toBe("0.3");
  expect(byId.r12.short).not.toBe("");
  const short = Number.parseFloat(byId.r12.short);
  const expected = Math.min(22, Math.max(2, 0.3 * short));
  expect(Math.abs(Number.parseFloat(byId.r12.radius) - expected)).toBeLessThan(0.6);

  // full = 药丸，square(0) = 直角
  expect(byId.rfull.dataRadius).toBe("full");
  expect(Number.parseFloat(byId.rfull.radius)).toBeGreaterThan(100);
  expect(byId.b0.dataRadius).toBe("square");
  expect(Number.parseFloat(byId.b0.radius)).toBe(0);
});

test("README: 菜单 items[].icon 四种条目 + 无图标不占位", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(
    ({ icon }) =>
      window.fixture.mount('<kima-menu id="m" label="文件操作"></kima-menu>', {
        m: {
          items: [
            { value: "file", label: "文件", icon, children: [{ value: "save", label: "保存" }] },
            { value: "plain", label: "无图条目" },
            { value: "notify", label: "通知", type: "checkbox", icon, checked: true },
            { value: "auto", label: "自动排序", type: "radio", group: "sort", icon },
          ],
          checked: { notify: true, sort: "auto" },
        },
      }),
    { icon }
  );
  await page.locator("#m .kima-menu__trigger").click();
  await page.waitForTimeout(450);

  const rows = await page.evaluate(() =>
    [...document.querySelectorAll("#m .kima-menu__popup .kima-shell-menu__item")].map((row) => {
      const iconNode = row.querySelector(".kima-shell-menu__icon");
      const content = row.querySelector(".kima-shell-menu__content");
      // 普通条目是 content > span(label)，带描述条目是 content > copy > 多行
      const labelNode = content?.querySelector(".kima-shell-menu__copy") || content?.lastElementChild;
      return {
        text: row.textContent.trim().replace(/\s+/g, " "),
        hasIcon: Boolean(iconNode),
        iconBox: iconNode ? Math.round(iconNode.getBoundingClientRect().width) : 0,
        labelLeft: labelNode ? Math.round(labelNode.getBoundingClientRect().left) : null,
        contentLeft: content ? Math.round(content.getBoundingClientRect().left) : null,
      };
    })
  );
  console.log("menu rows", JSON.stringify(rows));

  const plain = rows.find((row) => row.text === "无图条目");
  const withIcons = rows.filter((row) => row.text !== "无图条目");
  expect(rows).toHaveLength(4);
  expect(plain.hasIcon).toBe(false);
  for (const row of withIcons) {
    expect(row.hasIcon, row.text).toBe(true);
    expect(row.iconBox, row.text).toBe(16);
  }
  // 无图标不占位：文字左缘对齐行内容起点，有图标的行向右让出 16+6
  expect(plain.labelLeft).toBe(plain.contentLeft);
  expect(withIcons[0].labelLeft).toBe(plain.labelLeft + 22);
});

test("README: Snackbar 四变体 + action + fab + offset", async ({ page }) => {
  await page.goto("/tests/fixture.html");

  // 逐条挂：同屏上限 3 条，一次开 7 条会把最旧的挤掉（见下一个用例）。
  const read = (id) =>
    page.evaluate((id) => {
      const el = document.querySelector(`#${id} .kima-snackbar`);
      if (!el) return { missing: true };
      const style = getComputedStyle(el);
      return {
        cls: [...el.classList].find((c) => c.startsWith("kima-snackbar--") && !c.endsWith("--fab") && !c.endsWith("--leaving")) || "",
        bottom: style.bottom,
        radius: style.borderRadius,
        action: Boolean(el.querySelector(".kima-snackbar__action")),
        close: Boolean(el.querySelector(".kima-snackbar__close, [aria-label='关闭提示']")),
        minHeight: style.minHeight,
      };
    }, id);

  const cases = [
    ["plain", `<kima-snackbar id="s" open duration="0">已归档</kima-snackbar>`, "kima-snackbar--plain"],
    ["info", `<kima-snackbar id="s" open duration="0" variant="info">同步中</kima-snackbar>`, "kima-snackbar--info"],
    ["success", `<kima-snackbar id="s" open duration="0" variant="success" action="撤销" dismissible>文件已保存</kima-snackbar>`, "kima-snackbar--success"],
    ["warning", `<kima-snackbar id="s" open duration="0" variant="warning">配额接近上限</kima-snackbar>`, "kima-snackbar--warning"],
    ["error", `<kima-snackbar id="s" open duration="0" variant="error">上传失败</kima-snackbar>`, "kima-snackbar--error"],
    ["fab", `<kima-snackbar id="s" open duration="0" fab>已归档</kima-snackbar>`, "kima-snackbar--plain"],
    ["offset", `<kima-snackbar id="s" open duration="0" offset="120px">自定义底距</kima-snackbar>`, "kima-snackbar--plain"],
  ];
  const rows = {};
  for (const [name, html, expected] of cases) {
    await page.evaluate((html) => window.fixture.mount(html), html);
    await page.waitForTimeout(120);
    const row = await read("s");
    rows[name] = row;
    expect(row.missing, name).toBeFalsy();
    expect(row.cls, name).toBe(expected);
    expect(row.radius, name).toBe("14px");
    expect(row.minHeight, name).toBe("52px");
  }
  console.log("snackbar rows", JSON.stringify(rows));
  expect(rows.success.action).toBe(true);
  expect(rows.success.close).toBe(true);
  expect(rows.fab.bottom).toBe("88px");
  expect(rows.plain.bottom).toBe("24px");
  expect(rows.offset.bottom).toBe("120px");

  // action 事件（fixture 的事件白名单不含 action，这里直接挂监听）
  await page.evaluate(() => {
    window.__actionHits = 0;
    window.fixture.mount(`<kima-snackbar id="act" open duration="0" variant="success" action="撤销">文件已保存</kima-snackbar>`);
    document.getElementById("act").addEventListener("action", () => { window.__actionHits += 1; });
  });
  await page.waitForTimeout(150);
  await page.getByRole("button", { name: "撤销" }).click();
  expect(await page.evaluate(() => window.__actionHits)).toBe(1);
});

test("README: Snackbar 同屏上限 3 条，第 4 条挤掉最旧", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(() =>
    window.fixture.mount(
      `<div>
         <kima-snackbar id="one" open duration="0">第一条</kima-snackbar>
         <kima-snackbar id="two" open duration="0">第二条</kima-snackbar>
         <kima-snackbar id="three" open duration="0">第三条</kima-snackbar>
         <kima-snackbar id="four" open duration="0">第四条</kima-snackbar>
       </div>`
    )
  );
  await page.waitForTimeout(500);
  const present = await page.evaluate(() =>
    ["one", "two", "three", "four"].filter((id) => document.querySelector(`#${id} .kima-snackbar`))
  );
  console.log("snackbar stack", JSON.stringify(present));
  expect(present).toEqual(["two", "three", "four"]);
});

test("README: textarea 默认自动增高、176 封顶、resize 退回原生手柄", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(() =>
    window.fixture.mount(
      `<div>
         <kima-textarea id="auto" label="备注" rows="3"></kima-textarea>
         <kima-textarea id="manual" label="备注" resize="vertical"></kima-textarea>
       </div>`
    )
  );
  const initial = await page.evaluate(() =>
    ["auto", "manual"].map((id) => {
      const input = document.querySelector(`#${id} textarea`);
      const style = getComputedStyle(input);
      return { id, height: Math.round(input.getBoundingClientRect().height), resize: style.resize, rows: input.rows };
    })
  );
  console.log("textarea initial", JSON.stringify(initial));
  const auto = initial.find((row) => row.id === "auto");
  const manual = initial.find((row) => row.id === "manual");
  expect(auto.resize).toBe("none");
  expect(manual.resize).toBe("vertical");

  // 灌入 40 行：自动增高封顶 176，内部滚动
  await page.evaluate(() => {
    document.getElementById("auto").modelValue = Array.from({ length: 40 }, (_, i) => `第 ${i + 1} 行`).join("\n");
  });
  await page.waitForTimeout(350);
  const grown = await page.evaluate(() => {
    const input = document.querySelector("#auto textarea");
    return { height: Math.round(input.getBoundingClientRect().height), scroll: input.scrollHeight > input.clientHeight };
  });
  console.log("textarea grown", JSON.stringify(grown));
  expect(grown.height).toBe(176);
  expect(grown.scroll).toBe(true);
});
