/* 站点外壳的亮暗切换：主题状态写 documentElement 的 color-scheme；
 * 统一计算下根上挂当前模式纯 hex（lab 切模式时重跑 applyKimaTheme 重写），
 * View Transition 只负责把这次变化包成一层圆形揭示。 */
export type ThemeMode = "auto" | "light" | "dark";
export const THEME_CYCLE: Record<ThemeMode, ThemeMode> = { auto: "light", light: "dark", dark: "auto" };

let activeTransition: ViewTransition | null = null;
let fadeTimer = 0;

export function applyThemeMode(mode: ThemeMode): void {
  document.documentElement.style.colorScheme = mode === "auto" ? "" : mode;
}

function beginColorFade() {
  const root = document.documentElement;
  root.classList.add("kima-theme-fade");
  window.clearTimeout(fadeTimer);
  fadeTimer = window.setTimeout(() => root.classList.remove("kima-theme-fade"), 320);
}

export function switchTheme(commit: () => void | Promise<void>, origin?: Element | null): ViewTransition | null {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion) {
    void commit();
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

  let transition: ViewTransition;
  try {
    transition = document.startViewTransition(commit);
  } catch {
    beginColorFade();
    void commit();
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
