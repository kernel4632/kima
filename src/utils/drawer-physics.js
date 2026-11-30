/* Vaul 拖拽物理的纯函数层——vaul src/index.tsx + src/helpers.ts 的数学部分逐行翻译。
 * 全部纯函数：只做数值进数值出，无 DOM、无 Vue 响应式，可独立单测（tests/drawer.ssr.test.js）。
 * React 的 useEffect 清理 / ref 传递样板在 Vue 里天然消失，只剩公式。
 * 变量语义照抄 vaul：draggedDistance 为「按 directionMultiplier 校正后的指针位移」，
 * bottom/right 抽屉里向上拖为正（朝展开方向）。 */

import { VAUL_VELOCITY_THRESHOLD, VAUL_CLOSE_THRESHOLD } from "./drawer-constants.js";

/* vaul helpers.ts isVertical：方向 → 纵向轴。 */
export function isVerticalDirection(direction) {
  return direction === "bottom" || direction === "top";
}

/* vaul index.tsx：bottom/right 抽屉拖距乘 +1，top/left 乘 -1。 */
export function directionMultiplier(direction) {
  return direction === "bottom" || direction === "right" ? 1 : -1;
}

/* vaul helpers.ts dampenValue：对数阻尼。用于无 snap 抽屉朝展开方向的过冲橡皮筋。 */
export function dampenValue(v) {
  return 8 * (Math.log(v + 1) - 2);
}

/* vaul index.tsx onRelease：松手速度 = |总位移| / 总时长（px/ms）。
 * 注意时长是整段拖拽的时长，不是末帧采样——vaul 原样。 */
export function dragVelocity(distanceMoved, timeTaken) {
  if (timeTaken <= 0) return 0;
  return Math.abs(distanceMoved) / timeTaken;
}

/* vaul index.tsx onRelease 行 645：速度越过 VELOCITY_THRESHOLD（0.4）即关，不看位置。
 * 严格大于：0.4 本身不触发（供单测锁边界）。 */
export function isVelocityClose(velocity) {
  return velocity > VAUL_VELOCITY_THRESHOLD;
}

/* vaul index.tsx onRelease 行 655：速度不够看位置——拖过可视尺寸的 closeThreshold（25%）即关。
 * >= 判定：恰好 25% 触发（供单测锁边界）。 */
export function isDistanceClose(swipeAmount, visibleSize, closeThreshold = VAUL_CLOSE_THRESHOLD) {
  return Math.abs(swipeAmount) >= visibleSize * closeThreshold;
}

/* vaul index.tsx onDrag 行 414：朝展开方向过冲的阻尼平移（负值钳 0 再乘方向）。 */
export function overDragTranslate(dampenedDraggedDistance, multiplier) {
  return Math.min(dampenedDraggedDistance * -1, 0) * multiplier;
}

/* vaul index.tsx onDrag 行 459：无 snap 时关闭方向的平移 = |拖距| × 方向系数。 */
export function dismissTranslate(absDraggedDistance, multiplier) {
  return absDraggedDistance * multiplier;
}

/* vaul use-snap-points.ts snapPointsOffset（行 75-109）：snap 比例 → 相对视口的偏移。
 * snap 0.4 = 面板露出视口高度的 40%，偏移 = 容器高 − 露出高。px 字符串值不乘视口。 */
export function snapPointsToOffsets(snapPoints, containerSize, direction) {
  return snapPoints.map((snapPoint) => {
    const isPx = typeof snapPoint === "string";
    const parsed = isPx ? parseInt(snapPoint, 10) : snapPoint;
    if (isVerticalDirection(direction)) {
      const height = isPx ? parsed : parsed * containerSize.height;
      return direction === "bottom" ? containerSize.height - height : -containerSize.height + height;
    }
    const width = isPx ? parsed : parsed * containerSize.width;
    return direction === "right" ? containerSize.width - width : -containerSize.width + width;
  });
}

/* vaul use-snap-points.ts onRelease 行 198-202：就近吸附（reduce 取距当前位置最近的偏移）。 */
export function closestSnapOffset(snapPointsOffset, currentPosition) {
  return snapPointsOffset.reduce((prev, curr) =>
    Math.abs(curr - currentPosition) < Math.abs(prev - currentPosition) ? curr : prev,
  );
}

/* vaul helpers.ts getTranslate：从 computed transform 矩阵里读当前位移（px）。
 * 拖拽跟手写的是 inline transform，松手判定读的就是它。DOM 只读，不写。 */
export function getTranslate(element, direction) {
  if (!element) return null;
  const style = window.getComputedStyle(element);
  // 兜底 "none"：Edge/Chromium 下 webkitTransform 在无 transform 时返 undefined，
  // vaul 原式在 React 下不走这条路径——undefined 直穿 .match() 是移植环境差异。
  const transform = style.transform || style.webkitTransform || style.mozTransform || "none";
  let mat = transform.match(/^matrix3d\((.+)\)$/);
  if (mat) {
    // https://developer.mozilla.org/en-US/docs/Web/CSS/transform-function/matrix3d
    return parseFloat(mat[1].split(", ")[isVerticalDirection(direction) ? 13 : 12]);
  }
  // https://developer.mozilla.org/en-US/docs/Web/CSS/transform-function/matrix
  mat = transform.match(/^matrix\((.+)\)$/);
  return mat ? parseFloat(mat[1].split(", ")[isVerticalDirection(direction) ? 5 : 4]) : null;
}
