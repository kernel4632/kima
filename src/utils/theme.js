/* KIMA 配色自动生成：只给一个种子色，用 culori 算出亮暗两套角色色，写进 CSS 变量。
 * 宿主想换主题色只需覆盖 --kima-seed 或给 <html data-kima-seed="#xxxxxx">，无需维护一堆变量。 */
import { clampChroma, formatHex, lch } from "culori";

export const DEFAULT_KIMA_SEED = "#6750a4";
const ERROR_SEED = "#b3261e";
const STYLE_ID = "kima-tokens";

/* 每个角色在亮/暗下的明度（CIE L*），色相和彩度都来自种子色。 */
const LIGHT_TONES = {
  primary: 40, onPrimary: 100, primaryContainer: 90, onPrimaryContainer: 10,
  secondaryContainer: 90, onSecondaryContainer: 10,
  tertiaryContainer: 90, onTertiaryContainer: 10,
  surface: 98, surfaceContainerLow: 96, surfaceContainer: 94, surfaceContainerHigh: 92, surfaceContainerHighest: 90,
  onSurface: 10, onSurfaceVariant: 30, outline: 50, outlineVariant: 80,
};
const DARK_TONES = {
  primary: 80, onPrimary: 20, primaryContainer: 30, onPrimaryContainer: 90,
  secondaryContainer: 30, onSecondaryContainer: 90,
  tertiaryContainer: 30, onTertiaryContainer: 90,
  surface: 6, surfaceContainerLow: 10, surfaceContainer: 12, surfaceContainerHigh: 17, surfaceContainerHighest: 22,
  onSurface: 90, onSurfaceVariant: 80, outline: 60, outlineVariant: 30,
};
const ERROR_LIGHT = { error: 40, onError: 100, errorContainer: 90, onErrorContainer: 10 };
const ERROR_DARK = { error: 80, onError: 20, errorContainer: 30, onErrorContainer: 90 };

function tone(L, C, h) {
  return formatHex(clampChroma({ mode: "lch", l: L, c: C, h }, "lch"));
}

function buildScheme(seed, dark) {
  const base = lch(seed) || lch(DEFAULT_KIMA_SEED);
  const primaryC = Math.min(base.c, 60);
  const secondaryC = primaryC / 3;
  const tertiaryH = (base.h + 60) % 360;
  const tertiaryC = primaryC / 2;
  const neutralC = 3;
  const neutralVarC = 7;
  const t = dark ? DARK_TONES : LIGHT_TONES;
  const P = (L) => tone(L, primaryC, base.h);
  const S = (L) => tone(L, secondaryC, base.h);
  const T = (L) => tone(L, tertiaryC, tertiaryH);
  const N = (L) => tone(L, neutralC, base.h);
  const NV = (L) => tone(L, neutralVarC, base.h);
  const errBase = lch(ERROR_SEED) || base;
  const errC = Math.min(errBase.c, 60);
  const E = (L) => tone(L, errC, errBase.h);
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

/** 读取种子色：显式传入 > <html data-kima-seed> > CSS --kima-seed > 默认紫色。 */
export function resolveKimaSeed() {
  if (typeof document === "undefined") return DEFAULT_KIMA_SEED;
  try {
    const root = document.documentElement;
    const attr = root.getAttribute?.("data-kima-seed")?.trim();
    if (attr) return attr;
    const lab = document.querySelector?.("[data-kima-seed]")?.getAttribute?.("data-kima-seed")?.trim();
    if (lab) return lab;
    const css = typeof getComputedStyle === "function" ? getComputedStyle(root).getPropertyValue("--kima-seed").trim() : "";
    return css || DEFAULT_KIMA_SEED;
  } catch {
    return DEFAULT_KIMA_SEED;
  }
}

/** 生成并写入全部 --kima-* 颜色变量；重复调用只会更新同一个 <style>。 */
export function applyKimaTheme(seed) {
  if (typeof document === "undefined" || typeof document.createElement !== "function") return;
  const value = seed || resolveKimaSeed();
  const light = buildScheme(value, false);
  const dark = buildScheme(value, true);
  const vars = Object.keys(light)
    .map((role) => `  --kima-${role}: light-dark(${light[role]}, ${dark[role]});`)
    .join("\n");
  const css = `:root {\n  color-scheme: light dark;\n${vars}\n}`;
  let node = document.getElementById(STYLE_ID);
  if (!node) {
    node = document.createElement("style");
    node.id = STYLE_ID;
    document.head.append(node);
  }
  if (node.textContent !== css) node.textContent = css;
}
