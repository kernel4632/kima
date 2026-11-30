/* 站点外壳的亮暗切换：主题状态仍然只写 documentElement 的 color-scheme，
 * 全部颜色继续由 light-dark() 解析，View Transition 只负责把这次变化包成一层圆形揭示。
 * 不支持 View Transition 时退回全局颜色过渡（见 theme-transition.scss 的 .kima-theme-fade），
 * 用户要求减少动效时两套过渡都不启用，直接切换。
 */

export const THEME_CYCLE = { auto: 'light', light: 'dark', dark: 'auto' };

let activeTransition = null;
let fadeTimer = 0;

/** 只改 color-scheme：这是主题的唯一状态，不写 class/data-theme。 */
export function applyThemeMode(mode) {
  document.documentElement.style.colorScheme = mode === 'auto' ? '' : mode;
}

/** 不支持 View Transition 的降级：让站点 DOM 的颜色在 260ms 内渐变。 */
function beginColorFade() {
  const root = document.documentElement;
  root.classList.add('kima-theme-fade');
  window.clearTimeout(fadeTimer);
  fadeTimer = window.setTimeout(() => root.classList.remove('kima-theme-fade'), 320);
}

/**
 * 执行一次主题切换。
 * @param {() => void | Promise<void>} commit 真正改主题的函数（改 Vue 状态 + color-scheme），
 *   View Transition 会等它完成后再截取新画面。
 * @param {Element | null} origin 点击的切换按钮，揭示圆心取它的中心。
 */
export function switchTheme(commit, origin) {
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const startViewTransition = document.startViewTransition?.bind(document);

  if (reduceMotion || !startViewTransition) {
    if (!reduceMotion) beginColorFade();
    commit();
    return null;
  }

  const rect = origin?.getBoundingClientRect();
  const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
  const y = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
  // 圆心到最远视口角的距离：保证圆最终覆盖整屏。
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

  const root = document.documentElement;
  root.style.setProperty('--kima-theme-reveal-x', `${x}px`);
  root.style.setProperty('--kima-theme-reveal-y', `${y}px`);
  root.style.setProperty('--kima-theme-reveal-r', `${radius}px`);

  let transition;
  try {
    transition = startViewTransition(commit);
  } catch {
    beginColorFade();
    commit();
    return null;
  }
  activeTransition = transition;

  const cleanup = () => {
    if (activeTransition !== transition) return;
    activeTransition = null;
    root.style.removeProperty('--kima-theme-reveal-x');
    root.style.removeProperty('--kima-theme-reveal-y');
    root.style.removeProperty('--kima-theme-reveal-r');
  };
  // 连点会跳过上一段过渡，finished 以 AbortError 拒绝；两态都清理即可。
  transition.finished.then(cleanup, cleanup);
  return transition;
}
