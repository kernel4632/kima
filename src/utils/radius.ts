/* radius 属性 → 根元素内联 border-radius。
 * 数字 → Npx；full/round → 999px；none → 0px；auto → clamp(2px, 30%, 24px)
 * （百分比对元素自身宽高解析，跟尺寸缩放不需要量测）。
 * 不传属性返回空对象：SCSS 死值兜底 = 组件设计常量。 */
import { computed } from "vue";

export function radiusStyleValue(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const raw = String(value).trim().toLowerCase();
  if (!raw) return null;
  if (raw === "full" || raw === "round") return "999px";
  if (raw === "none") return "0px";
  if (raw === "auto") return "clamp(2px, 30%, 24px)";
  const matched = raw.match(/^(\d+(?:\.\d+)?)(?:px)?$/);
  return matched ? `${matched[1]}px` : null;
}

/** 组件接线：radius 属性存在时根内联 border-radius，不存在什么都不写。 */
export function useRadius(radiusRef: () => string | number | null | undefined) {
  const radiusStyle = computed(() => {
    const value = radiusStyleValue(radiusRef());
    return value ? { borderRadius: value } : {};
  });
  return { radiusStyle };
}

