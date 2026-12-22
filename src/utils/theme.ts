/* KIMA 配色生成：@material/material-color-utilities（M3 官方库）从种子色算亮暗两套角色色，
 * 写进 CSS 变量。宿主覆盖 --kima-seed 后重跑 applyKimaTheme() 即换整套配色。
 * 角色映射：primary/secondary/错误族 = M3 Scheme 官方角色；
 * 表面阶梯 = M3 neutral palette tonal（亮 97/94/90/84、暗 9/14/19/26，KIMA 既定阶梯）；
 * on-surface-variant/outline/outline-variant = M3 neutralVariant Scheme 角色；
 * accent 蓝绿 = 种子色相旋转 -70°/-155°、彩度同种子、明度 45/80。 */
import {
  argbFromHex,
  hexFromArgb,
  themeFromSourceColor,
  Hct,
  TonalPalette,
} from "@material/material-color-utilities";

export const DEFAULT_KIMA_SEED = "#596fd5";
export const KIMA_ERROR_SEED = "#b3261e";

/** 错误种子：CSS --kima-error-seed > 常量兜底（lab 母体值面板可改）。 */
function resolveErrorSeed(): string {
  if (typeof window === "undefined") return KIMA_ERROR_SEED;
  return getComputedStyle(document.documentElement).getPropertyValue("--kima-error-seed").trim() || KIMA_ERROR_SEED;
}
const STYLE_ID = "kima-tokens";

/* 表面阶梯 tonal：surface 走 Scheme.surface，四档容器走 neutral tonal。 */
const SURFACE_LIGHT = { low: 97, container: 94, high: 90, highest: 84 };
const SURFACE_DARK = { low: 9, container: 14, high: 19, highest: 26 };

/** 当前模式：显式 color-scheme（lab 切换写入）> 系统偏好。 */
function currentScheme(): "light" | "dark" {
  const explicit = document.documentElement.style.colorScheme;
  if (explicit === "light" || explicit === "dark") return explicit;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

let schemeBound = false;
/** 系统亮暗变化（auto 模式）时重算一次重写根。 */
function bindSchemeListener(): void {
  if (schemeBound || typeof window === "undefined") return;
  schemeBound = true;
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => applyKimaTheme());
}

/** 读取种子色：CSS --kima-seed > 默认紫色。 */
export function resolveKimaSeed(): string {
  if (typeof window === "undefined") return DEFAULT_KIMA_SEED;
  return getComputedStyle(document.documentElement).getPropertyValue("--kima-seed").trim() || DEFAULT_KIMA_SEED;
}

/** 生成并写入全部 --kima-* 颜色变量；重复调用只会更新同一个 <style>。 */
export function applyKimaTheme(seed?: string): void {
  if (typeof window === "undefined") return;
  const value = seed || resolveKimaSeed();
  const theme = themeFromSourceColor(argbFromHex(value));
  const light = theme.schemes.light;
  const dark = theme.schemes.dark;
  /* M3 库的 error 调色板不吃传入种子（固定红源），error 族改显式 TonalPalette：
   * 色相/彩度跟错误种子走，明度档照 M3（亮 40/100/90/10、暗 80/20/30/90）。 */
  const errorHct = Hct.fromInt(argbFromHex(resolveErrorSeed()));
  const errorPalette = TonalPalette.fromHueAndChroma(errorHct.hue, Math.min(errorHct.chroma, 60));
  const hct = Hct.fromInt(argbFromHex(value));
  const neutral = theme.palettes.neutral;
  const accentBlue = TonalPalette.fromHueAndChroma((hct.hue - 70 + 360) % 360, hct.chroma);
  const accentGreen = TonalPalette.fromHueAndChroma((hct.hue - 155 + 360) % 360, hct.chroma);

  /* 亮暗成对写 light-dark()：角色名 → [亮值 argb, 暗值 argb]。 */
  const roles: Record<string, [number, number]> = {
    primary: [light.primary, dark.primary],
    "on-primary": [light.onPrimary, dark.onPrimary],
    "primary-container": [light.primaryContainer, dark.primaryContainer],
    "on-primary-container": [light.onPrimaryContainer, dark.onPrimaryContainer],
    secondary: [light.secondary, dark.secondary],
    "secondary-container": [light.secondaryContainer, dark.secondaryContainer],
    "on-secondary-container": [light.onSecondaryContainer, dark.onSecondaryContainer],
    "accent-blue": [accentBlue.tone(45), accentBlue.tone(80)],
    "accent-green": [accentGreen.tone(45), accentGreen.tone(80)],
    surface: [light.surface, dark.surface],
    "surface-container-low": [neutral.tone(SURFACE_LIGHT.low), neutral.tone(SURFACE_DARK.low)],
    "surface-container": [neutral.tone(SURFACE_LIGHT.container), neutral.tone(SURFACE_DARK.container)],
    "surface-container-high": [neutral.tone(SURFACE_LIGHT.high), neutral.tone(SURFACE_DARK.high)],
    "surface-container-highest": [neutral.tone(SURFACE_LIGHT.highest), neutral.tone(SURFACE_DARK.highest)],
    "on-surface": [light.onSurface, dark.onSurface],
    "on-surface-variant": [light.onSurfaceVariant, dark.onSurfaceVariant],
    /* M3 inverse 族：气泡/提示底（gb --value-indicator-color 同源）。 */
    "inverse-surface": [light.inverseSurface, dark.inverseSurface],
    "inverse-on-surface": [light.inverseOnSurface, dark.inverseOnSurface],
    outline: [light.outline, dark.outline],
    "outline-variant": [light.outlineVariant, dark.outlineVariant],
    error: [errorPalette.tone(40), errorPalette.tone(80)],
    "on-error": [errorPalette.tone(100), errorPalette.tone(20)],
    "error-container": [errorPalette.tone(90), errorPalette.tone(30)],
    "on-error-container": [errorPalette.tone(10), errorPalette.tone(90)],
  };

  /* 统一计算：库算亮暗两套 hex（上面 roles 里成对存着），根上只挂当前模式那一套纯 hex。
   * 元素取值只换 token 不解析 light-dark 公式；切模式/系统亮暗变时重算一次重写根。 */
  const scheme = currentScheme();
  const vars = Object.entries(roles)
    .map(([role, [lightArgb, darkArgb]]) => `  --kima-${role}: ${hexFromArgb(scheme === "light" ? lightArgb : darkArgb)};`)
    .join("\n");
  bindSchemeListener();
  let node = document.getElementById(STYLE_ID);
  if (!node) {
    node = document.createElement("style");
    node.id = STYLE_ID;
    document.head.append(node);
  }
  node.textContent = `:root {\n  color-scheme: light dark;\n${vars}\n}`;
}