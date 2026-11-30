/* 抽屉拖拽会话状态机——2026-11-30 按第一性原理重设计。
 *
 * 之前的实现把拖拽状态（isDragging/isAllowedToDrag/pointerStart…）放组件级
 * 长寿变量，跨开关会话存活；监听器预挂模板 + ref 重绑两个时序面赛跑——
 * reka Portal 每次开关销毁重建 DOM 后状态泄漏/时序错位，「第一次能拖、
 * 第二次不能」是结构必然。本模块的会话模型：
 *
 *   1. 全部状态生于 pointerdown 的闭包，死于 pointerup——零跨会话状态；
 *   2. move/up 监听挂 document + pointer capture，不依赖元素存活的时序假设；
 *   3. 守卫（文本选择/滚动区/动画窗口）在按下瞬间评估一次，
 *      不在 move 流里用可变旗标反复仲裁；
 *   4. 松手决策走 drawer-physics 的纯函数，输入全部来自会话闭包。
 *
 * vaul 语义保留：0.4 速度阈值、0.25 距离阈值、snap 就近吸附、
 * 打开后 500ms 动画窗口内不拖、滚动区让位（scrollTop≠0 不拖）。
 */

/* 守卫：这次按压该不该变成拖拽会话。评估一次，真值贯穿会话。
 * 返回 { allowed, reason }。 */
export function evaluateDragGuards(target, { openTime, placement, getSwipeAmount, guardsHitPoint = null, scrollLockWindow = 100, now = Date.now() }) {
  let element = target;
  if (element instanceof HTMLSelectElement) return { allowed: false, reason: "select" };
  if (element.closest?.("[data-kima-no-drag]")) return { allowed: false, reason: "no-drag-region" };
  if (openTime && now - openTime < 500) return { allowed: false, reason: "opening-animation" };
  const swipe = getSwipeAmount();
  if (swipe !== null && placement === "bottom" && swipe > 0) return { allowed: true, reason: "already-swiped" };
  // vaul「已选中不拖」的 hit-test 化：仅当按压点落在选区矩形内才视为用户在操作
  // 选字（拖选区边界/复制），不拖；选区外按压与选字无关——焦点展开型选区
  //（reka openAutoFocus 选中 aria-describedby 内容的 Chromium 副作用）不再误拦。
  const selection = window.getSelection();
  if (selection && selection.rangeCount > 0 && selection.toString().length > 0) {
    const range = selection.getRangeAt(0);
    let rects = [];
    try { rects = Array.from(range.getClientRects()); } catch { /* detached */ }
    const x = guardsHitPoint?.x ?? -1;
    const y = guardsHitPoint?.y ?? -1;
    if (x >= 0 && rects.some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)) {
      return { allowed: false, reason: "text-selected" };
    }
  }
  // 滚动仲裁：按压点位于「已滚动的滚动区」内 → 让位原生滚动/选字。
  while (element && element !== document.body) {
    if (element.scrollHeight > element.clientHeight && element.scrollTop !== 0) {
      return { allowed: false, reason: "scrollable-content" };
    }
    if (element.scrollHeight > element.clientHeight && element.getAttribute?.("role") === "dialog") {
      return { allowed: true, reason: "dialog-surface" };
    }
    element = element.parentNode;
  }
  return { allowed: true, reason: "surface" };
}

/* 开启一次拖拽会话。返回会话句柄（含 end()），供外部主动终止。
 * config：
 *   orientation      "vertical" | "horizontal"
 *   sign             方向符号：bottom/right=+1，left/top=-1（同 directionMultiplier）
 *   getVisibleSize() 关闭判定用的可见尺寸（面板高/宽，min 视口）
 *   velocityThreshold / distanceThreshold   vaul 0.4 / 0.25
 *   onMove(px)       每帧位移（会话内部只算原始 delta，单位换算交给回调）
 *   onEnd({ moved, velocity, dragged })  松手：moved 是否显著拖动（≥5px 阈，
 *                                    供 handle 的 click/长按仲裁），dragged 带符号。
 * 决策不在这里做——纯函数在组件层组合，会话只负责生命周期与数据采集。 */
export function beginDrawerDrag(event, config) {
  const { orientation, sign = 1, onMove, onEnd, captureTarget = event.currentTarget } = config;
  const axis = orientation === "vertical" ? "pageY" : "pageX";
  const start = event[axis];
  const startTime = Date.now();
  let moved = 0;
  let ended = false;

  const cleanup = () => {
    if (ended) return;
    ended = true;
    document.removeEventListener("pointermove", onPointerMove, true);
    document.removeEventListener("pointerup", onPointerUp, true);
    document.removeEventListener("pointercancel", onPointerUp, true);
    captureTarget.removeEventListener?.("lostpointercapture", onLostCapture);
  };

  let selectionCleared = false;
  const onPointerMove = (moveEvent) => {
    // 拖拽超 5px 视为拖动意图：清掉按压期划出的文本选择（单击/双击选字不受影响
    //——那类手势位移 <5px，不会走到这里）。CDP 合成点击会划选按钮文字，真用户
    // 偶发微划同理——拖抽屉与选字互斥，vaul 语义「已选中不拖」只挡纯选择场景。
    if (!selectionCleared && Math.abs(moveEvent[axis] - start) >= 5) {
      selectionCleared = true;
      try { window.getSelection()?.removeAllRanges?.(); } catch { /* noop */ }
    }
    // vaul draggedDistance 语义：(start - current) * multiplier——负值朝关闭。
        const delta = (start - moveEvent[axis]) * sign;
    moved = delta;
    onMove?.(delta, moveEvent);
  };

  const onPointerUp = (upEvent) => {
    cleanup();
    const timeTaken = Math.max(1, Date.now() - startTime);
    const dragged = upEvent[axis] !== undefined ? (start - upEvent[axis]) * sign : moved;
    // 会话采集完成，交给决策纯函数。
    onEnd?.({ movedPx: Math.abs(moved), dragged, velocity: Math.abs(dragged) / timeTaken, raw: upEvent });
  };

  try {
    captureTarget.setPointerCapture?.(event.pointerId);
  } catch { /* 合成事件无活动指针，忽略 */ }
  // 双保险：capture 断开（元素移出 hit-test/异常释放）时结束会话，
  // 否则 activeGesture 永不置空，后续按下全部 early-return（实测泄漏路径）。
  // capture 断开与 pointerup 同帧伴生——按正常结束处理（velocity 用会话时长估算），
  // 不置 cancelled：置 true 会让 onEnd 直接 return，快甩关不掉（实测第二轮起必现）。
  const onLostCapture = () => {
    if (ended) return;
    const elapsed = Math.max(1, Date.now() - startTime);
    cleanup();
    onEnd?.({ movedPx: Math.abs(moved), dragged: moved, velocity: Math.abs(moved) / elapsed, raw: null });
  };  captureTarget.addEventListener?.("lostpointercapture", onLostCapture);

  document.addEventListener("pointermove", onPointerMove, true);
  document.addEventListener("pointerup", onPointerUp, true);
  document.addEventListener("pointercancel", onPointerUp, true);

  return {
    end() { cleanup(); onEnd?.({ movedPx: 0, dragged: 0, velocity: 0, raw: null, cancelled: true }); },
    get moved() { return Math.abs(moved) >= 5; },
  };
}
