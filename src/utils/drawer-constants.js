/* Vaul 官方常量表——vaul src/constants.ts 逐值照抄（emilkowalski/vaul）。
 * 臆想禁令：任何值不得擅改；新增常量须给 vaul 源文件行号证据。 */

// vaul constants.ts TRANSITIONS
export const VAUL_DURATION = 0.5;                       // 秒
export const VAUL_EASE = [0.32, 0.72, 0, 1];
export const VAUL_TRANSITION = `${VAUL_DURATION}s cubic-bezier(${VAUL_EASE.join(",")})`;

// vaul constants.ts VELOCITY_THRESHOLD：快甩判定（px/ms）
export const VAUL_VELOCITY_THRESHOLD = 0.4;
// vaul constants.ts CLOSE_THRESHOLD：拖过抽屉高度的 25% 即关
export const VAUL_CLOSE_THRESHOLD = 0.25;
// vaul constants.ts BORDER_RADIUS：背景缩放时宿主页面的圆角（px）
export const VAUL_BORDER_RADIUS = 8;
// vaul constants.ts WINDOW_TOP_OFFSET：背景缩放的安全留白（px）
export const VAUL_WINDOW_TOP_OFFSET = 26;
// vaul constants.ts NESTED_DISPLACEMENT：嵌套抽屉的背景位移（px）
export const VAUL_NESTED_DISPLACEMENT = 16;
// vaul constants.ts SCROLL_LOCK_TIMEOUT：内容滚动后多久内禁拖（ms）
export const VAUL_SCROLL_LOCK_TIMEOUT = 100;
// vaul index.tsx DOUBLE_TAP_TIMEOUT：handle 单击到判定为单击的等待窗（ms）
export const VAUL_DOUBLE_TAP_TIMEOUT = 120;
// vaul index.tsx LONG_HANDLE_PRESS_TIMEOUT：handle 长按取消单击循环的阈值（ms）
export const VAUL_LONG_HANDLE_PRESS_TIMEOUT = 250;
// vaul constants.ts DRAG_CLASS：拖拽中标记类名
export const VAUL_DRAG_CLASS = "kima-drawer-dragging";
