/* 小弹层单点管理：全局互斥 + 点击外部收起。
 *
 * 背景：menu / select / combobox / popover / split-button / fab-menu 各自管开关时，
 * 点页面空白不一定会收（只有部分组件自己挂了 document 监听），而且能同时挂起多个。
 * 这里把「登记 → 互斥 → 外点」收敛成一份：
 *
 *   register(id, { close, isInside })  打开时登记（登记即互斥，其他弹层收到广播自行 close）
 *   unregister(id)                     关闭 / 卸载时注销
 *
 * isInside(path) 由组件提供：composedPath 里命中自己的浮层或触发钮 → true。
 * 只认 composedPath，不用 contains()——Shadow DOM 内的事件跨边界 contains 会失准。
 *
 * 模块顶层不碰 document：SSR/Node 直接 import 不报错；监听在第一次登记时才挂，
 * 最后一个弹层注销后立刻摘掉，不留僵尸。 */

const OPEN_EVENT = "kima:popup-open";

/* id → { id, close, isInside }；同一时刻通常只有一条（互斥）。 */
const entries = new Map();
let boundDocument = null;

function bindDocument(doc) {
  if (!doc || doc === boundDocument) return;
  if (boundDocument) boundDocument.removeEventListener("pointerdown", handlePointerDown, true);
  boundDocument = doc;
  boundDocument.addEventListener("pointerdown", handlePointerDown, true);
}

function unbindDocument() {
  if (!boundDocument) return;
  boundDocument.removeEventListener("pointerdown", handlePointerDown, true);
  boundDocument = null;
}

/* 只摘登记、不调 close：外点与互斥两条路径共用。 */
function forget(entry) {
  if (entries.get(entry.id) === entry) entries.delete(entry.id);
  if (entries.size) return;
  unbindDocument();
}

function safeClose(entry) {
  try { entry.close(); } catch { /* 单个弹层关闭失败不拖累其他登记项 */ }
}

function handlePointerDown(event) {
  if (!entries.size) return;
  const path = typeof event.composedPath === "function" ? event.composedPath() : [];
  /* 快照：close() 通常同步注销自己（watcher / 直接调用），不能边遍历边删 Map。
   * 每个条目落笔前再确认一次是否还登记着——A 的 close 顺手关了 B 时不重复动手。 */
  for (const entry of [...entries.values()]) {
    if (!entries.has(entry.id)) continue;
    let inside = false;
    if (typeof entry.isInside === "function") {
      try { inside = entry.isInside(path); } catch { inside = false; }
    }
    if (inside) continue;
    forget(entry);
    safeClose(entry);
  }
}

/* 广播：其他弹层收到后自行 close()。先注销再关，close 抛错也不会留下半条登记。 */
function announce(id) {
  for (const entry of [...entries.values()]) {
    if (entry.id === id) continue;
    forget(entry);
    safeClose(entry);
  }
}

export function register(id, { close, isInside } = {}) {
  if (!id || typeof close !== "function") return;
  const existing = entries.get(id);
  if (existing) {
    /* 同一 id 重复登记只刷新闭包，不再广播（重渲染 / 重复 onMounted 走这里）。 */
    existing.close = close;
    existing.isInside = isInside;
    return;
  }
  const entry = { id, close, isInside };
  entries.set(id, entry);
  if (typeof document !== "undefined") bindDocument(document);
  /* 互斥在登记内完成：新弹层一出现，其他登记项全部先收。 */
  announce(id);
  if (typeof document !== "undefined" && document.dispatchEvent && typeof CustomEvent === "function") {
    /* 只作观测口（宿主可监听 kima:popup-open 收自己的浮层），不依赖它做互斥。 */
    document.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: { id } }));
  }
}

export function unregister(id) {
  const entry = entries.get(id);
  if (!entry) return;
  forget(entry);
}
