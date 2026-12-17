/* 站点外壳的亮暗切换：主题状态只写 documentElement 的 color-scheme，
 * 全部颜色继续由 light-dark() 解析，View Transition 只负责把这次变化包成一层圆形揭示。 */
export const THEME_CYCLE = { auto: "light", light: "dark", dark: "auto" };

let activeTransition = null;
let fadeTimer = 0;

export function applyThemeMode(mode) {
  document.documentElement.style.colorScheme = mode === "auto" ? "" : mode;
}

function beginColorFade() {
  const root = document.documentElement;
  root.classList.add("kima-theme-fade");
  window.clearTimeout(fadeTimer);
  fadeTimer = window.setTimeout(() => root.classList.remove("kima-theme-fade"), 320);
}

export function switchTheme(commit, origin) {
  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const startViewTransition = document.startViewTransition?.bind(document);

  if (reduceMotion || !startViewTransition) {
    if (!reduceMotion) beginColorFade();
    commit();
    return null;
  }

  const rect = origin?.getBoundingClientRect();
  const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
  const y = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

  const root = document.documentElement;
  root.style.setProperty("--kima-theme-reveal-x", `${x}px`);
  root.style.setProperty("--kima-theme-reveal-y", `${y}px`);
  root.style.setProperty("--kima-theme-reveal-r", `${radius}px`);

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
    root.style.removeProperty("--kima-theme-reveal-x");
    root.style.removeProperty("--kima-theme-reveal-y");
    root.style.removeProperty("--kima-theme-reveal-r");
  };
  transition.finished.then(cleanup, cleanup);
  return transition;
}
