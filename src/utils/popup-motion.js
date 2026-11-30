/* 小浮层退场编排（menu / select / combobox / split-button 用）。
 *
 * 进场不需要这个文件：弹层插入 DOM 的那一帧由 _tokens.scss 的
 * @starting-style 提供起始相位，常驻 transition 自己把 0.2 播到 1，
 * 不需要挂类、不需要等 nextTick，也就没有"插入到挂类之间闪一帧终态"的窗口。
 *
 * 这里只处理退场三件事：
 *   1) 挂 leave 类（触发反向 transition，缩回 + 淡出）
 *   2) 等 transition 真正结束再卸载（leaving 标志由组件自己管）
 *   3) 退场途中被重新打开时，cancelPopupLeave 立刻摘掉 leave 相位——
 *      浏览器把当前计算值当新起点反向，不会跳回某一端。
 *
 * 中断（进场未完成就关）不需要任何特殊处理：把 enter 相位摘掉、
 * 挂上 leave 相位，浏览器会把当前计算值当作新起点平滑反向——
 * 这正是 transition 相对 animation 的关键差别（基线 animation 会跳帧）。
 */

const LEAVE_CLASS = "kima-popup-leave-active";
const LEAVE_TO_CLASS = "kima-popup-leave-to";

/* node → finish()；同一节点只允许一段进行中的退场。 */
const activeLeaves = new WeakMap();

/* 播放退场，结束后回调 done（组件用它清 leaving 标志）。
 * transform 160ms / opacity 120ms + 40ms 延迟，两者都在 160ms 收尾；
 * 监听 opacity（它一定最后结束）作为 transitionend 信号。 */
export function playPopupLeave(node, done) {
  if (!node) {
    done?.();
    return () => {};
  }
  cancelPopupLeave(node);
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    activeLeaves.delete(node);
    node.removeEventListener("transitionend", onEnd);
    clearTimeout(timer);
    node.classList.remove(LEAVE_CLASS, LEAVE_TO_CLASS);
    done?.();
  };
  const onEnd = (event) => {
    if (event.target !== node) return; // 子元素（选项行 / 涟漪）的过渡会冒泡
    if (event.propertyName !== "opacity") return;
    finish();
  };
  node.classList.add(LEAVE_CLASS, LEAVE_TO_CLASS);
  node.addEventListener("transitionend", onEnd);
  /* 兜底：160ms 收尾，留 100ms 余量。减速动效下 transition 被压到 1ms，
   * transitionend 仍会触发；真丢了也不会卡住。 */
  const timer = setTimeout(finish, 260);
  activeLeaves.set(node, finish);
  return finish;
}

/* 退场途中重新打开：立刻摘掉 leave 相位，把当前帧交回常驻 transition。 */
export function cancelPopupLeave(node) {
  if (!node) return;
  activeLeaves.get(node)?.();
}
