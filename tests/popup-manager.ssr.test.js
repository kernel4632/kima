// 小弹层管理器回归（Node/SSR 无 DOM）：node --test tests/popup-manager.ssr.test.js
// popup-manager 顶层不碰 document，这里用最小假 document 验证三条契约：
// 互斥（后登记关掉先登记）、外点（composedPath 全不命中才关）、注销后不留监听。
import test from "node:test";
import assert from "node:assert/strict";

function fakeDocument() {
  const listeners = new Map();
  const doc = {
    addEventListener(type, listener, capture) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(listener);
    },
    removeEventListener(type, listener) {
      const list = listeners.get(type) || [];
      const index = list.indexOf(listener);
      if (index >= 0) list.splice(index, 1);
    },
    dispatch(type, event) {
      for (const listener of [...(listeners.get(type) || [])]) listener(event);
    },
    count(type) { return (listeners.get(type) || []).length; },
  };
  return doc;
}

function pointerDown(path) {
  return { composedPath: () => path };
}

test("popup manager: registry, exclusivity, outside click, cleanup", async () => {
  const doc = fakeDocument();
  globalThis.document = doc;
  const { register, unregister } = await import("../src/utils/popup-manager.js");

  const log = [];
  const element = { id: "trigger" };
  const popup = { id: "popup" };
  const insidePopupOrTrigger = (path) => path.includes(element) || path.includes(popup);

  register("a", { close: () => log.push("close:a"), isInside: insidePopupOrTrigger });
  register("b", { close: () => log.push("close:b"), isInside: insidePopupOrTrigger });
  assert.deepEqual(log, ["close:a"], "登记 b 时互斥关掉 a");
  assert.equal(doc.count("pointerdown"), 1, "全局只挂一份 pointerdown");

  // 点在触发钮/弹层内：不关
  doc.dispatch("pointerdown", pointerDown([element]));
  doc.dispatch("pointerdown", pointerDown([popup]));
  assert.deepEqual(log, ["close:a"]);

  // 点在外部：关当前登记项，并摘掉监听
  doc.dispatch("pointerdown", pointerDown([{ id: "body" }]));
  assert.deepEqual(log, ["close:a", "close:b"]);
  assert.equal(doc.count("pointerdown"), 0, "最后一个弹层关闭后不留监听");

  // 关闭后再登记：重新挂监听，重复登记只刷新闭包、不重复广播
  register("c", { close: () => log.push("close:c"), isInside: insidePopupOrTrigger });
  register("c", { close: () => log.push("close:c2"), isInside: insidePopupOrTrigger });
  assert.deepEqual(log, ["close:a", "close:b"], "同一 id 重复登记不广播");
  assert.equal(doc.count("pointerdown"), 1, "重复登记不重复挂监听");

  unregister("c");
  assert.equal(doc.count("pointerdown"), 0, "注销即摘监听");

  // close() 抛错不能拖累其他登记项
  const throwing = () => { throw new Error("boom"); };
  register("d", { close: throwing, isInside: insidePopupOrTrigger });
  register("e", { close: () => log.push("close:e"), isInside: insidePopupOrTrigger });
  assert.deepEqual(log, ["close:a", "close:b"], "广播时 d 抛错被吞掉、e 不受影响");
  doc.dispatch("pointerdown", pointerDown([{ id: "body" }]));
  assert.deepEqual(log, ["close:a", "close:b", "close:e"], "外点逐个关，抛错不中断队列");
  assert.equal(doc.count("pointerdown"), 0);

  unregister("d");
  unregister("e");
  assert.equal(doc.count("pointerdown"), 0);

  delete globalThis.document;
});
