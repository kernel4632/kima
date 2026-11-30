/* Vaul snap 判定纯函数——vaul src/use-snap-points.ts 逐行翻译。
 * 松手后去哪一档：快甩跳档（velocity>2）、速度跳一档（>0.4 且拖距 <40% 屏）、就近吸附。
 * DOM 写入由组件承担，这里只出决策值；fadeFromIndex 遮罩渐隐插值也在此。
 * 行号注释全部对应 vaul use-snap-points.ts。
 * 语义勘误（对表 vaul index.tsx 行 364-367）：draggedDistance = (pointerStart − pointer)
 * × directionMultiplier，bottom 抽屉向上拖为正 = 朝展开方向。vaul 的 hasDraggedUp /
 * isDraggingInDirection 都是「朝展开」。下文统一 towardOpen，禁止读成「朝关闭」。 */

import { VAUL_VELOCITY_THRESHOLD } from "./drawer-constants.js";

/* vaul 行 57-65：活动档索引；找不到 = -1。 */
export function activeSnapIndex(snapPoints, activeSnapPoint) {
  return snapPoints.findIndex((point) => point === activeSnapPoint);
}

/* vaul 行 67-73 shouldFade：活动档正是 fadeFromIndex 档（遮罩全显的那档）。 */
export function shouldFadeOverlay(snapPoints, fadeFromIndex, activeSnapPoint) {
  return snapPoints.length > 0 && fadeFromIndex !== undefined && !Number.isNaN(fadeFromIndex)
    && snapPoints[fadeFromIndex] === activeSnapPoint;
}

/* vaul 行 227-245 onDrag：snap 拖动中的实时偏移。bottom/right：offset − drag；
 * 越过最高档（offset 最小）→ null，不跟出屏。 */
export function dragWithinSnap(activeOffset, draggedDistance, offsets, direction) {
  const bottomOrRight = direction === "bottom" || direction === "right";
  const newValue = bottomOrRight ? activeOffset - draggedDistance : activeOffset + draggedDistance;
  const lastOffset = offsets[offsets.length - 1];
  if (bottomOrRight && newValue < lastOffset) return null;
  if (!bottomOrRight && newValue > lastOffset) return null;
  return newValue;
}

/* vaul 行 159-225 onRelease 判定核心。draggedDistance > 0 = 朝展开（hasDraggedUp）。
 * 返回 { close: true } 或 { offset, index }。dim = 视口相关边（vaul 行 204）。 */
export function resolveSnapRelease({
  snapPoints, offsets, activeIndex, draggedDistance, velocity, dismissible, dim,
}) {
  const towardOpen = draggedDistance > 0;
  // vaul 行 186-190：快甩朝关（velocity>2 且 !hasDraggedUp）→ 可关就关，不可关吸最矮档
  if (velocity > 2 && !towardOpen) {
    return dismissible ? { close: true } : { offset: offsets[0], index: 0 };
  }
  // vaul 行 192-195：快甩朝展开 → 直奔最高档
  if (velocity > 2 && towardOpen) {
    return { offset: offsets[snapPoints.length - 1], index: snapPoints.length - 1 };
  }
  // vaul 行 172-175：当前位置 = 活动档偏移 − 拖距（bottom/right），top/left 为 +
  const currentPosition = (offsets[activeIndex] ?? 0) - draggedDistance;
  // vaul 行 205-221：中速（>0.4）且拖距 < 40% 屏 → 按拖向跳一档
  if (velocity > VAUL_VELOCITY_THRESHOLD && Math.abs(draggedDistance) < dim * 0.4) {
    const dragDirection = towardOpen ? 1 : -1; // vaul 行 206
    const lastIndex = snapPoints.length - 1;
    // vaul 行 209-212：末档向上拖 → 留在末档
    if (dragDirection > 0 && activeIndex === lastIndex) {
      return { offset: offsets[lastIndex], index: lastIndex };
    }
    // vaul 行 214-216：首档向下拖且可关 → close
    if (dragDirection < 0 && activeIndex === 0) {
      if (dismissible) return { close: true };
      return { offset: offsets[0], index: 0 };
    }
    const target = activeIndex + dragDirection;
    if (target < 0) return { offset: offsets[0], index: 0 };
    if (target > lastIndex) return { offset: offsets[lastIndex], index: lastIndex };
    return { offset: offsets[target], index: target };
  }
  // vaul 行 224：就近吸附
  const closest = offsets.reduce((prev, curr) =>
    Math.abs(curr - currentPosition) < Math.abs(prev - currentPosition) ? curr : prev);
  return { offset: closest, index: offsets.indexOf(closest) };
}

/* vaul 行 247-278 getPercentageDragged：拖动中遮罩透明度插值（0-1，1 = 遮罩全显）。
 * 传参对齐 vaul index.tsx 行 383：getSnapPointsPercentageDragged(abs, isDraggingInDirection)
 * ——第二参是 towardOpen（朝展开）。vaul 原文形参名 isDraggingDown 有误导性，
 * 实际传入值是 isDraggingInDirection（draggedDistance > 0，bottom 抽屉向上拖）。
 * 故行 255「overlay 档或更高 && isDraggingDown」语义 = 在遮罩档朝展开拖 → 0（遮罩本就隐藏）；
 * 行 260「overlay 前一档 && !isDraggingDown」= 朝关拖时遮罩已隐 → 1。
 * 本函数保持 vaul 原判断结构，参数命名 towardOpen 对齐真实传参。 */
export function snapDragPercentage({ offsets, activeIndex, fadeFromIndex, absDraggedDistance, towardOpen }) {
  if (activeIndex === null || activeIndex < 0 || fadeFromIndex === undefined) return null;
  const isOverlaySnapPoint = activeIndex === fadeFromIndex - 1;
  const isOverlayOrHigher = activeIndex >= fadeFromIndex;
  if (isOverlayOrHigher && towardOpen) return 0;
  if (isOverlaySnapPoint && !towardOpen) return 1;
  const targetIndex = isOverlaySnapPoint ? activeIndex + 1 : activeIndex - 1;
  if (targetIndex < 0 || targetIndex >= offsets.length) return null;
  const distance = isOverlaySnapPoint
    ? offsets[targetIndex] - offsets[targetIndex - 1]
    : offsets[targetIndex + 1] - offsets[targetIndex];
  if (!Number.isFinite(distance) || distance === 0) return null;
  const percentage = absDraggedDistance / Math.abs(distance);
  // vaul 行 273-277：从 fadeFromIndex 前一档朝它拖 → p；从它朝关拖 → 1−p
  return isOverlaySnapPoint ? percentage : 1 - percentage;
}
