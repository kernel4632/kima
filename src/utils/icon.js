/* KIMA 统一图标入口：Hugeicons 默认线宽 1.5 偏细，组件库统一用 2。 */
import { h } from "vue";
import { HugeiconsIcon } from "@hugeicons/vue";

export const KimaIcon = (props) => h(HugeiconsIcon, {
  icon: props.icon,
  size: props.size,
  strokeWidth: props.strokeWidth,
  "aria-hidden": "true",
});

KimaIcon.props = {
  icon: { type: Array, required: true },
  size: { type: [Number, String], default: 20 },
  strokeWidth: { type: Number, default: 2 },
};
