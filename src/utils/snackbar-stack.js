/* Snackbar 堆叠登记表：同屏最多 3 条，超出的从最旧的开始挤掉。
 *
 * 为什么需要一张共享表：<kima-snackbar> 是「一个元素 = 一条提示」的独立组件，
 * 页面里放几个，各自 position: fixed 就会全部叠在同一点。Sonner 把这件事做在一个
 * toaster 容器里（li 列表 + 逐条量高度写 --offset + CSS 补间 transform）；
 * 本库的调用形态是分散的宿主元素，所以只搬它的**架构决策**：
 *
 *   1. 每条只认两个数字：离底部多远（lift）、比组内最大底距少多少（anchor）。
 *   2. 高度用 ResizeObserver 量真实值（换行、窄屏折行、字体加载都不用特判）。
 *   3. 结果落进 CSS 变量，位移交给 transition——抬升/回落都是补间，
 *      没有 requestAnimationFrame 逐帧（那是上一版的病根）。
 *
 * 顺序：数组尾 = 最新 = 最贴底（lift 0），越旧的抬得越高。
 * 关闭时立刻出表（Sonner 同款）：它的 lift 已经被内联变量冻住、自己淡出，
 * 剩下的条当场落位补空——不等淡出播完再收，否则中间会空一拍。
 *
 * 对齐基准取组内最大的底距：任何一条带 fab / 自定义 offset，整组一起让开。
 * 两条提示条部分重叠比整体上移更难解释，而且 FAB 一定不能被挡住。
 *
 * 上限与 Ant Design message 的 maxCount 同规则（超了挤掉最旧的）。
 * 挤掉走和自动关闭同一条路径（emit update:open / close），宿主拿得到事件。
 *
 * 只在浏览器登记：SSR 里 typeof window === "undefined" 直接返回 null，
 * 不碰 DOM、不占位、不留跨请求状态。 */

const MAX_VISIBLE = 3;
/* 与 snackbar.ce.vue 的堆叠间距同步（--kima-space-3）。布局在 CSS、抬升量在 JS，
 * 跨语言没有单一来源可取：改一处必须改另一处。 */
const STACK_GAP = 12;

const entries = [];
let seq = 0;

/* 从新到旧累加：最新的贴底，每往上一层加上一条的高度 + 间距。
 * 离开的条已出表，不参与——它自己还在淡出，位置由冻住的内联变量决定。 */
function relayout() {
  let anchor = 0;
  for (const entry of entries) {
    const offset = entry.offset?.() ?? 0;
    if (offset > anchor) anchor = offset;
  }
  let lift = 0;
  for (let i = entries.length - 1; i >= 0; i -= 1) {
    const entry = entries[i];
    entry.apply(lift, Math.max(0, anchor - (entry.offset?.() ?? 0)));
    lift += entry.height() + STACK_GAP;
  }
}

/**
 * 登记一条正在显示的提示。
 * @param {{
 *   height: () => number,
 *   offset?: () => number,
 *   apply: (lift: number, anchor: number) => void,
 *   evict: () => void,
 * }} entry
 * @returns {number|null} 登记号；服务端渲染返回 null。
 */
export function joinSnackbar(entry) {
  if (typeof window === "undefined" || !entry) return null;
  const record = { ...entry, id: ++seq };
  entries.push(record);
  /* 超出上限：从最旧往新挤。出表由它自己的关闭路径完成（watcher 里调 leaveSnackbar），
   * 这里只请它退场。 */
  while (entries.length > MAX_VISIBLE) {
    const oldest = entries[0];
    try { oldest.evict(); } catch { /* 单条挤不掉不拖累整表 */ }
    // evict 是同步关开关，但出表在 watcher 里；先摘掉保证本轮循环能收敛。
    entries.shift();
  }
  relayout();
  return record.id;
}

/** 注销一条（关闭开始时调用：它自己淡出，空位当场让给上面的条）。 */
export function leaveSnackbar(id) {
  const index = entries.findIndex((entry) => entry.id === id);
  if (index === -1) return;
  entries.splice(index, 1);
  if (entries.length) relayout();
}

/** 高度变了（内容换行、窗口变窄）时重排；高度没变时是空转。 */
export function relayoutSnackbars() {
  if (entries.length) relayout();
}

/** 是不是最贴底、最新的一条：Esc 只关这一条，不一次清屏。 */
export function isFrontSnackbar(id) {
  return entries.length > 0 && entries[entries.length - 1].id === id;
}

/** 仅测试用：读当前同屏条数。 */
export function snackbarStackSize() {
  return entries.length;
}

/* ---- 读屏播报 ----
 * 直接在提示条自己身上写 aria-live 行不通：live region 必须**先存在**，
 * 之后往里加内容才会被播报；元素带着内容一起插入时，屏幕阅读器普遍不出声。
 * Radix 与 Sonner 都把播报放在一个常驻的空容器里，本库照抄这个结构：
 * 两个隐藏容器（polite / assertive），每次提示把纯文本写进去。
 *
 * 容器只在第一次播报时创建（一次页面生命周期一个），不参与布局（clip 收成 1px），
 * 不进 tab 序，也不给视障用户造成视觉噪音。 */
const announcers = { polite: null, assertive: null };

function announcer(assertive) {
  if (typeof document === "undefined") return null;
  const key = assertive ? "assertive" : "polite";
  if (announcers[key]) return announcers[key];
  const node = document.createElement("div");
  node.setAttribute("role", assertive ? "alert" : "status");
  node.setAttribute("aria-live", assertive ? "assertive" : "polite");
  node.setAttribute("aria-atomic", "true");
  node.setAttribute("data-kima-snackbar-announcer", key);
  node.style.cssText = [
    "position: fixed",
    "width: 1px",
    "height: 1px",
    "margin: -1px",
    "padding: 0",
    "border: 0",
    "overflow: hidden",
    "clip-path: inset(50%)",
    "white-space: nowrap",
    "pointer-events: none",
  ].join(";");
  document.body.append(node);
  announcers[key] = node;
  return node;
}

/** 把一条提示的纯文本交给读屏。assertive 只给 error 档（出错要打断）。 */
export function announceSnackbar(text, assertive = false) {
  const node = announcer(assertive);
  if (!node) return;
  /* 同一句话连发两次时，先清空再写，读屏才会重新播。
   * 清空与写入分两帧：同一帧内清完又写，部分读屏会把两次合并不播。 */
  node.textContent = "";
  setTimeout(() => { node.textContent = text; }, 40);
}
