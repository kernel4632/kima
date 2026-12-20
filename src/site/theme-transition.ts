/* 站点外壳的亮暗切换：主题状态写 documentElement 的 color-scheme；
 * 统一计算下根上挂当前模式纯 hex，切模式时 lab 重跑 applyKimaTheme 重写根。 */
export type ThemeMode = "auto" | "light" | "dark";

export function applyThemeMode(mode: ThemeMode): void {
  document.documentElement.style.colorScheme = mode === "auto" ? "" : mode;
}