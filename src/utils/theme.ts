/* KIMA 配色自动生成：只给一个种子色，用 culori 算出亮暗两套角色色，写进 CSS 变量。
 * 宿主想换主题色只需覆盖 --kima-seed，无需维护一堆变量。 */
import { clampChroma, formatHex, lch } from "culori";

export const DEFAULT_KIMA_SEED = "#6750a4";
const ERROR_SEED = "#b3261e";
const STYLE_ID = "kima-tokens";

type Tones = Record<string, number>;

/* 每个角色在亮/暗下的明度（CIE L*），色相和彩度都来自种子色。
 * accent-blue/green 是种子的色相派生角色（列表图标块等强调色用）：色相从种子旋转，
 * 明度照 M3 强调色档（亮 45 / 暗 80），彩度跟 primary 同档。 */
const LIGHT_TONES = {
  primary: 40, onPrimary: 100, primaryContainer: 90, onPrimaryContainer: 10,
  secondaryContainer: 90, onSecondaryContainer: 10,
  tertiaryContainer: 90, onTertiaryContainer: 10,
  accentBlue: 45, accentGreen: 45,
  /* 明度档差拉宽（M3 基线相邻档只差 2 tone、卡片和控件糊成一片）：亮色 100/97/94/90/84。 */
  surface: 100, surfaceContainerLow: 97, surfaceContainer: 94, surfaceContainerHigh: 90, surfaceContainerHighest: 84,
  onSurface: 10, onSurfaceVariant: 30, outline: 50, outlineVariant: 80,
} satisfies Tones;
const DARK_TONES: typeof LIGHT_TONES = {
  primary: 80, onPrimary: 20, primaryContainer: 30, onPrimaryContainer: 90,
  secondaryContainer: 30, onSecondaryContainer: 90,
  tertiaryContainer: 30, onTertiaryContainer: 90,
  accentBlue: 80, accentGreen: 80,
  /* 暗色同宽：4/9/14/19/26。 */
  surface: 4, surfaceContainerLow: 9, surfaceContainer: 14, surfaceContainerHigh: 19, surfaceContainerHighest: 26,
  onSurface: 90, onSurfaceVariant: 80, outline: 60, outlineVariant: 30,
};
const ERROR_LIGHT = { error: 40, onError: 100, errorContainer: 90, onErrorContainer: 10 } satisfies Tones;
const ERROR_DARK: typeof ERROR_LIGHT = { error: 80, onError: 20, errorContainer: 30, onErrorContainer: 90 };

const tone = (L: number, C: number, h: number) => formatHex(clampChroma({ mode: "lch", l: L, c: C, h }, "lch"));

function buildScheme(seed: string, dark: boolean): Record<string, string> {
  const base = lch(seed) ?? lch(DEFAULT_KIMA_SEED)!;
  const hue = base.h ?? 0;
  const primaryC = Math.min(base.c, 60);
  const t = dark ? DARK_TONES : LIGHT_TONES;
  const P = (L: number) => tone(L, primaryC, hue);
  const S = (L: number) => tone(L, primaryC / 3, hue);
  const T = (L: number) => tone(L, primaryC / 2, (hue + 60) % 360);
  /* 强调色：色相从种子旋转（蓝 -70°、绿 -155°），彩度跟 primary。 */
  const B = (L: number) => tone(L, primaryC, (hue - 70 + 360) % 360);
  const G = (L: number) => tone(L, primaryC, (hue - 155 + 360) % 360);
  /* 表面家族染色阶梯（M3 Expressive 同款）：五档表面带种子色相的彩度而非纯中性灰——
   * 亮 8 / 暗 12，档与档之间除明度还有 hue/saturation 身份差，灰白不再糊成一片。 */
  const N = (L: number) => tone(L, dark ? 12 : 8, hue);
  const NV = (L: number) => tone(L, 7, hue);
  const errBase = lch(ERROR_SEED)!;
  const E = (L: number) => tone(L, Math.min(errBase.c, 60), errBase.h ?? 0);
  const et = dark ? ERROR_DARK : ERROR_LIGHT;
  return {
    primary: P(t.primary),
    "on-primary": P(t.onPrimary),
    "primary-container": P(t.primaryContainer),
    "on-primary-container": P(t.onPrimaryContainer),
    "secondary-container": S(t.secondaryContainer),
    "on-secondary-container": S(t.onSecondaryContainer),
    "tertiary-container": T(t.tertiaryContainer),
    "on-tertiary-container": T(t.onTertiaryContainer),
    "accent-blue": B(t.accentBlue),
    "accent-green": G(t.accentGreen),
    surface: N(t.surface),
    "surface-container-low": N(t.surfaceContainerLow),
    "surface-container": N(t.surfaceContainer),
    "surface-container-high": N(t.surfaceContainerHigh),
    "surface-container-highest": N(t.surfaceContainerHighest),
    "on-surface": N(t.onSurface),
    "on-surface-variant": NV(t.onSurfaceVariant),
    outline: NV(t.outline),
    "outline-variant": NV(t.outlineVariant),
    error: E(et.error),
    "on-error": E(et.onError),
    "error-container": E(et.errorContainer),
    "on-error-container": E(et.onErrorContainer),
  };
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
  const light = buildScheme(value, false);
  const dark = buildScheme(value, true);
  const vars = Object.keys(light).map((role) => `  --kima-${role}: light-dark(${light[role]}, ${dark[role]});`).join("\n");
  let node = document.getElementById(STYLE_ID);
  if (!node) {
    node = document.createElement("style");
    node.id = STYLE_ID;
    document.head.append(node);
  }
  node.textContent = `:root {\n  color-scheme: light dark;\n${vars}\n}`;
}
