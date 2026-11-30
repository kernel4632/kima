// 纯函数单测：Vaul 拖拽物理与 snap 判定。node --test tests/drawer.ssr.test.js
// 锁的是 vaul constants.ts 的行为边界：速度 0.4、关闭阈值 0.25、snap 就近吸附。
// 语义基准（vaul index.tsx 行 364-367）：draggedDistance > 0 = 朝展开方向（bottom 抽屉向上拖）。
import test from "node:test";
import assert from "node:assert/strict";
import {
  VAUL_VELOCITY_THRESHOLD, VAUL_CLOSE_THRESHOLD, VAUL_BORDER_RADIUS,
  VAUL_WINDOW_TOP_OFFSET, VAUL_NESTED_DISPLACEMENT, VAUL_SCROLL_LOCK_TIMEOUT, VAUL_DURATION,
} from "../src/utils/drawer-constants.js";
import {
  dampenValue, dragVelocity, isVelocityClose, isDistanceClose, snapPointsToOffsets,
  closestSnapOffset, directionMultiplier, overDragTranslate, dismissTranslate,
} from "../src/utils/drawer-physics.js";
import {
  dragWithinSnap, resolveSnapRelease, snapDragPercentage, activeSnapIndex,
} from "../src/utils/drawer-snap.js";

/* ---- 常量表逐值锁死（vaul constants.ts，臆想禁令的测试面）---- */
test("vaul constants are verbatim", () => {
  assert.equal(VAUL_VELOCITY_THRESHOLD, 0.4);
  assert.equal(VAUL_CLOSE_THRESHOLD, 0.25);
  assert.equal(VAUL_BORDER_RADIUS, 8);
  assert.equal(VAUL_WINDOW_TOP_OFFSET, 26);
  assert.equal(VAUL_NESTED_DISPLACEMENT, 16);
  assert.equal(VAUL_SCROLL_LOCK_TIMEOUT, 100);
  assert.equal(VAUL_DURATION, 0.5);
});

/* ---- 速度判定：0.4 边界（vaul index.tsx onRelease 行 645，严格大于）---- */
test("velocity close boundary at 0.4", () => {
  assert.equal(isVelocityClose(0.4), false);      // 恰好阈值：不关（vaul 严格 >）
  assert.equal(isVelocityClose(0.4001), true);    // 略过阈值：关
  assert.equal(isVelocityClose(0.39), false);
  assert.equal(dragVelocity(-300, 500), 0.6);      // |位移|/时长，方向无关
  assert.equal(dragVelocity(100, 0), 0);          // 除零护栏
});

/* ---- 关闭阈值：25% 边界（vaul index.tsx onRelease 行 655，>= 判定）---- */
test("distance close boundary at 25%", () => {
  assert.equal(isDistanceClose(250, 1000), true);   // 恰好 25%：关
  assert.equal(isDistanceClose(249.9, 1000), false);
  assert.equal(isDistanceClose(-250, 1000), true);  // |swipeAmount|
  assert.equal(isDistanceClose(300, 1000), true);
  assert.equal(isDistanceClose(250, 1000, 0.25), true); // 显式传参等价
});

/* ---- snap 偏移计算（vaul use-snap-points.ts 行 75-109）---- */
test("snap offsets from viewport ratios", () => {
  const offsets = snapPointsToOffsets([0.4, 0.6, 0.9], { height: 800, width: 480 }, "bottom");
  assert.deepEqual(offsets, [800 - 320, 800 - 480, 800 - 720]);
  const side = snapPointsToOffsets([0.5], { height: 800, width: 480 }, "right");
  assert.deepEqual(side, [480 - 240]);
});

/* ---- snap 就近吸附（vaul use-snap-points.ts onRelease 行 198-224）---- */
test("snap to closest offset on slow release", () => {
  const snapPoints = [0.4, 0.6, 0.9];
  const offsets = snapPointsToOffsets(snapPoints, { height: 800, width: 480 }, "bottom");
  // 活动档 0.6（offset 320），朝关拖 60（draggedDistance=-60）→ 当前 380，最近 0.6 档
  const hold = resolveSnapRelease({
    snapPoints, offsets, activeIndex: 1, draggedDistance: -60, velocity: 0.1, dismissible: true, dim: 800,
  });
  assert.deepEqual(hold, { offset: 320, index: 1 });
  // 朝关拖 150 → 当前 470，越过中点 420，最近 0.4 档（480）
  const down = resolveSnapRelease({
    snapPoints, offsets, activeIndex: 1, draggedDistance: -150, velocity: 0.1, dismissible: true, dim: 800,
  });
  assert.deepEqual(down, { offset: 480, index: 0 });
  // 朝展开拖 80 → 当前 320−80=240，离 0.6 档（320）80px、离 0.9 档（80）160px → 吸 0.6
  const up = resolveSnapRelease({
    snapPoints, offsets, activeIndex: 1, draggedDistance: 80, velocity: 0.1, dismissible: true, dim: 800,
  });
  assert.deepEqual(up, { offset: 320, index: 1 });
});

test("snap velocity jump and close", () => {
  const snapPoints = [0.4, 0.6, 0.9];
  const offsets = snapPointsToOffsets(snapPoints, { height: 800, width: 480 }, "bottom");
  // 快甩展开（velocity>2，hasDraggedUp）→ 直奔最高档（vaul 行 192-195）
  const up = resolveSnapRelease({
    snapPoints, offsets, activeIndex: 0, draggedDistance: 30, velocity: 2.5, dismissible: true, dim: 800,
  });
  assert.deepEqual(up, { offset: 80, index: 2 });
  // 快甩关闭（velocity>2 且 !hasDraggedUp）且可关 → close（vaul 行 186-190）
  const close = resolveSnapRelease({
    snapPoints, offsets, activeIndex: 0, draggedDistance: -30, velocity: 2.5, dismissible: true, dim: 800,
  });
  assert.deepEqual(close, { close: true });
  // 不可关时快甩关闭 → 吸最矮档
  const hold = resolveSnapRelease({
    snapPoints, offsets, activeIndex: 1, draggedDistance: -30, velocity: 2.5, dismissible: false, dim: 800,
  });
  assert.deepEqual(hold, { offset: 480, index: 0 });
});

/* ---- snap 中速跳档（vaul 行 205-221：>0.4 且拖距 <40% 屏）---- */
test("medium velocity steps one snap point", () => {
  const snapPoints = [0.4, 0.6, 0.9];
  const offsets = snapPointsToOffsets(snapPoints, { height: 800, width: 480 }, "bottom");
  // 中速朝展开 → 跳上一档（vaul 行 220）
  const step = resolveSnapRelease({
    snapPoints, offsets, activeIndex: 1, draggedDistance: 40, velocity: 0.5, dismissible: true, dim: 800,
  });
  assert.deepEqual(step, { offset: 80, index: 2 });
  // 首档中速朝关 → close（vaul 行 214-216）
  const first = resolveSnapRelease({
    snapPoints, offsets, activeIndex: 0, draggedDistance: -40, velocity: 0.5, dismissible: true, dim: 800,
  });
  assert.deepEqual(first, { close: true });
  // 末档中速朝展开 → 留末档（vaul 行 209-212）
  const last = resolveSnapRelease({
    snapPoints, offsets, activeIndex: 2, draggedDistance: 40, velocity: 0.5, dismissible: true, dim: 800,
  });
  assert.deepEqual(last, { offset: 80, index: 2 });
});

/* ---- 拖动 clamp（vaul use-snap-points.ts onDrag 行 227-245）---- */
test("drag clamps at highest snap point", () => {
  const offsets = snapPointsToOffsets([0.4, 0.9], { height: 800, width: 480 }, "bottom");
  // 朝关（负）：80+30=110 跟手
  assert.equal(dragWithinSnap(80, -30, offsets, "bottom"), 110);
  // 朝展开越顶（80−30=50 < 顶档 80）：不跟，null（vaul 行 235-237）
  assert.equal(dragWithinSnap(80, 30, offsets, "bottom"), null);
  // 低档朝展开：480−60=420 正常跟
  assert.equal(dragWithinSnap(480, 60, offsets, "bottom"), 420);
});

/* ---- 遮罩渐隐插值（vaul getPercentageDragged 行 247-278，传参 towardOpen 对齐行 383）---- */
test("overlay fade interpolation across fadeFromIndex", () => {
  const offsets = snapPointsToOffsets([0.4, 0.6, 0.9], { height: 800, width: 480 }, "bottom");
  const fadeFromIndex = 2; // 默认末档；档距 = |320−80| = 240（0.6 档 ↔ 0.9 档）
  // fadeFromIndex 前一档（0.6，index 1）朝展开拖 120/240 → 遮罩渐显 p=0.5
  const rising = snapDragPercentage({
    offsets, activeIndex: 1, fadeFromIndex, absDraggedDistance: 120, towardOpen: true,
  });
  assert.equal(rising, 120 / 240);
  // 同档朝关拖 → 遮罩已隐，保持 1（vaul 行 260：!isDraggingDown）
  assert.equal(snapDragPercentage({
    offsets, activeIndex: 1, fadeFromIndex, absDraggedDistance: 50, towardOpen: false,
  }), 1);
  // fadeFromIndex 档（index 2）朝关拖 120/240 → 1−p=0.5 渐隐（vaul 行 273-274）
  const fading = snapDragPercentage({
    offsets, activeIndex: 2, fadeFromIndex, absDraggedDistance: 120, towardOpen: false,
  });
  assert.equal(fading, 1 - 120 / 240);
  // fadeFromIndex 档朝展开拖 → 遮罩本就 0（vaul 行 255-257）
  assert.equal(snapDragPercentage({
    offsets, activeIndex: 2, fadeFromIndex, absDraggedDistance: 50, towardOpen: true,
  }), 0);
});

/* ---- 阻尼与方向（vaul helpers.ts dampenValue + index.tsx multiplier）---- */
test("dampen and direction math", () => {
  assert.equal(directionMultiplier("bottom"), 1);
  assert.equal(directionMultiplier("left"), -1);
  // dampenValue：vaul 原公式 8*(ln(v+1)-2)
  assert.equal(dampenValue(100), 8 * (Math.log(101) - 2));
  // 朝展开过冲：负值钳 0（抽屉不跟出屏）
  assert.equal(overDragTranslate(dampenValue(50), 1), Math.min(dampenValue(50) * -1, 0) * 1);
  assert.equal(dismissTranslate(120, 1), 120);
});

/* ---- 活动档索引 ---- */
test("active snap index lookup", () => {
  assert.equal(activeSnapIndex([0.4, 0.6], 0.6), 1);
  assert.equal(activeSnapIndex([0.4, 0.6], null), -1);
});
