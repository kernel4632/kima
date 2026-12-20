/* 动效数值单源：CSS 动效 token（_tokens.scss）是源，本模块把变量串解析成数字喂 motion-v。
 * 改 --kima-duration-* / --kima-ease-* 一处，CSS 过渡和 JS 动画下次读同时跟。 */

/** 读时长变量（"220ms" → 220）；读不到用兜底。 */
export function readMotionMs(name: string, fallback: number): number {
  if (typeof window === "undefined") return fallback;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const matched = /^(\d+(?:\.\d+)?)ms$/.exec(raw);
  return matched ? Number.parseFloat(matched[1]) : fallback;
}

/** cubic-bezier 四元组（motion-v 的 Easing 形态）。 */
export type MotionEase = [number, number, number, number];

/** 读缓动变量（"cubic-bezier(…)" → 四元组）；读不到用兜底。 */
export function readMotionEase(name: string, fallback: MotionEase): MotionEase {
  if (typeof window === "undefined") return fallback;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const matched = /^cubic-bezier\(([^)]+)\)$/.exec(raw);
  if (!matched) return fallback;
  const parts = matched[1].split(",").map((part) => Number.parseFloat(part));
  if (parts.length !== 4 || !parts.every(Number.isFinite)) return fallback;
  return [parts[0], parts[1], parts[2], parts[3]];
}

/** 标准动效：base × 1.1 秒（motion-v 的单位）+ 缓动四元组。 */
export function readStandardMotion(): { duration: number; ease: MotionEase } {
  return {
    duration: (readMotionMs("--kima-duration-base", 200) * 1.1) / 1000,
    ease: readMotionEase("--kima-ease-standard", [0.2, 0, 0, 1]),
  };
}

/* 时长子变量派生表：子变量 = base × 系数，系数是这里唯一一处数字。 */
const DURATION_FACTORS: [string, number][] = [
  ["--kima-duration-fast", 0.6],
  ["--kima-duration-standard", 1.1],
  ["--kima-duration-settle", 1.7],
  ["--kima-duration-plate", 1.3],
];
const MOTION_STYLE_ID = "kima-motion-style";

/** 运行时派生四个时长子变量写进 style 节点；宿主改 --kima-duration-base 全动效连续缩放。 */
export function applyMotion(): void {
  if (typeof window === "undefined") return;
  let node = document.getElementById(MOTION_STYLE_ID);
  if (!node) {
    node = document.createElement("style");
    node.id = MOTION_STYLE_ID;
    document.head.append(node);
  }
  node.textContent = `:root {\n${DURATION_FACTORS.map(([name, factor]) => `  ${name}: calc(var(--kima-duration-base) * ${factor});`).join("\n")}\n}`;
}