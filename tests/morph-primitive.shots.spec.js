import { test } from "@playwright/test";

const base = "http://localhost:5229";
const viewport = { width: 1280, height: 1000 };

test("morph 原语四张卡截图", async ({ browser }) => {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  await page.goto(base + "/");
  await page.waitForTimeout(1200);
  await page.locator("#demo-morph-toolbar").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.locator("#demo-morph-toolbar").screenshot({ path: "shots/morph-primitive-toolbar-collapsed.png" });
  await page.locator("#demo-morph-toolbar [data-morph-toggle]").click();
  await page.waitForTimeout(600);
  await page.locator("#demo-morph-toolbar").screenshot({ path: "shots/morph-primitive-toolbar-expanded.png" });

  await page.locator("#demo-morph-card").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.locator("#demo-morph-card").screenshot({ path: "shots/morph-primitive-card-summary.png" });
  await page.locator("#demo-morph-card [data-morph-toggle]").click();
  await page.waitForTimeout(600);
  await page.locator("#demo-morph-card").screenshot({ path: "shots/morph-primitive-card-detail.png" });

  await page.locator("#demo-morph-search").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.locator("#demo-morph-search").screenshot({ path: "shots/morph-primitive-search-collapsed.png" });
  await page.locator("#demo-morph-search [data-morph-toggle]").click();
  await page.waitForTimeout(600);
  await page.fill("#demo-morph-search input", "形变");
  await page.waitForTimeout(200);
  await page.locator("#demo-morph-search").screenshot({ path: "shots/morph-primitive-search-expanded.png" });

  await page.locator("#demo-morph-engine").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.locator("#demo-morph-engine").screenshot({ path: "shots/morph-primitive-state.png" });
  await page.close();
});

test("morph 原语中间帧", async ({ browser }) => {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  await page.goto(base + "/");
  await page.waitForTimeout(1000);
  await page.locator("#demo-morph-search").scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await page.locator("#demo-morph-search [data-morph-toggle]").click();
  await page.waitForTimeout(120);
  await page.locator("#demo-morph-search").screenshot({ path: "shots/morph-primitive-search-midframe.png" });
  await page.close();
});

test("morph composer 八卡未退化", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1200 }, deviceScaleFactor: 1 });
  await page.goto(base + "/");
  await page.waitForTimeout(1000);
  await page.locator("#morph-composer-gallery").scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.locator("#demo-morph-composer").screenshot({ path: "shots/morph-primitive-composer-card.png" });
  await page.close();
});
