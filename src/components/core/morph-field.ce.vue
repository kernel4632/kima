<!--
morph 搜索字段：图标钮 → 搜索框的原地形变（LAB 三态验收形态，正式组件化）。
时序编排引用 _tokens.scss 的 --kima-morph-* 通道 token（flclash opens/closes
时间窗逐行，prism-vue search.js 采样弹簧），组件内零魔法数。
宽度纪律（AGENTS.md 容器纪律，本组件是首个执行案例）：
  静息宽 = 内容派生式 calc(padding 12×2 + 图标 20)——实数端点保过渡配对，
  改内衬或图标自动跟随，不是死数；高度纯 auto（padding-block 撑）。
  激活宽由 width prop 落 --kima-morph-field-open（默认 320px，允许宿主定目标宽）。
调用示例：
  <kima-morph-field v-model="query" placeholder="搜索…" />
  <kima-morph-field v-model:open="open" v-model="query" label="搜索" :width="360px" />
  受控 open（v-model:open）时开合同步发出 update:open 与 change，载荷都是布尔值。
-->
<script setup>
import { computed, nextTick, ref, watch } from "vue";
import KimaIcon from "./icon.ce.vue";
import { Search01Icon } from "@hugeicons/core-free-icons";
import { useNavigationModel, useNavigationRoot } from "../../utils/navigation.js";
import { useNativeSlots } from "../../utils/native-slots.js";
import { useNormalizedRadius } from "../../utils/radius.js";

defineOptions({ inheritAttrs: false });

const props = defineProps({
  // 输入值（v-model）。
  modelValue: {
    type: String,
    default: "",
  },
  placeholder: {
    type: String,
    default: "",
  },
  // 可访问名：不渲染可见文字，落到 input 的 aria-label。
  label: {
    type: String,
    default: "",
  },
  // 受控开合（v-model:open）；不传则内部自管。
  open: {
    type: Boolean,
    default: null,
  },
  // 激活态目标宽：任何 CSS 宽度值；数值按 px。
  width: {
    type: [String, Number],
    default: "320px",
  },
  disabled: Boolean,
  // 触发图标（Hugeicons icon 对象）。
  icon: {
    type: [Object, Array],
    default: () => Search01Icon,
  },
  // 感知圆角：作用在字段壳上（静息与激活同一条）；不传时保持药丸。
  radius: {
    type: [String, Number],
    default: null,
  },
});

const emit = defineEmits(["update:modelValue", "update:open", "change", "submit", "focus", "blur"]);

const { root, forwardedAttrs, hasNativeSlot } = useNavigationRoot();
const { radiusAttrs, radiusStyle } = useNormalizedRadius(root, () => props.radius);
const [localOpen, updateOpen] = useNavigationModel(props, "open", emit);
const internalOpen = ref(false);
// open prop 传了（含显式 false）就走受控；没传内部自管。
const controlled = computed(() => props.open !== null && props.open !== undefined);
const isOpen = computed(() => (controlled.value ? localOpen.value : internalOpen.value));
// 宽度 prop：裸数值按 px（cssSize 同规则），其余原样落 CSS 变量。
const openWidth = computed(() =>
  typeof props.width === "number" || /^\d+(\.\d+)?$/.test(String(props.width).trim())
    ? `${Math.max(0, Number(props.width))}px`
    : props.width,
);

const input = ref(null);
const localValue = ref(props.modelValue);
let composing = false;

watch(
  () => props.modelValue,
  (value) => {
    if (value !== localValue.value) localValue.value = value;
  },
);

function setOpen(value) {
  if (controlled.value) {
    updateOpen(value);
  } else {
    internalOpen.value = value;
    emit("update:open", value);
  }
}

function activate() {
  if (props.disabled || isOpen.value) return;
  setOpen(true);
  // 展开后聚焦输入框：等 DOM 类翻转落定再抢焦点。
  nextTick(() => input.value?.focus());
}

function deactivate() {
  if (!isOpen.value) return;
  setOpen(false);
  input.value?.blur();
}

function toggle() {
  isOpen.value ? deactivate() : activate();
}

watch(isOpen, (open) => {
  if (!open) input.value?.blur();
});

function handleInput(event) {
  if (composing || event.isComposing || event.target.value === localValue.value) return;
  localValue.value = event.target.value;
  emit("update:modelValue", localValue.value);
}

function handleKeydown(event) {
  if (event.key === "Escape") {
    event.preventDefault();
    deactivate();
  } else if (event.key === "Enter") {
    emit("submit", localValue.value);
  } else {
    // 其余按键（输入字符、方向键、退格…）不冒泡到根按钮：根是 button，
    // 空格/回车会触发它自己的 click 造成误关。
    event.stopPropagation();
  }
}

function handleFocus(event) {
  emit("focus", event);
}

function handleBlur(event) {
  emit("blur", event);
}
</script>

<template>
  <button
    ref="root"
    v-bind="{ ...forwardedAttrs, ...radiusAttrs }"
    type="button"
    class="kima-morph-field"
    :class="{ 'kima-morph-field--active': isOpen }"
    :style="[{ '--kima-morph-field-open': openWidth }, radiusStyle]"
    :disabled="disabled"
    :aria-expanded="isOpen ? 'true' : 'false'"
    @click="toggle"
  >
    <span class="kima-morph-field__icon" aria-hidden="true"><KimaIcon :icon="icon" :size="20" /></span>
    <span class="kima-morph-field__field">
      <!-- 点击输入区不冒泡到根按钮：激活态下点 input 是聚焦输入，不是收回。 -->
      <input
        ref="input"
        type="text"
        :value="localValue"
        :placeholder="placeholder"
        :tabindex="isOpen ? 0 : -1"
        :aria-label="label || placeholder || undefined"
        @click.stop
        @input.stop="handleInput"
        @compositionstart="composing = true"
        @compositionend="composing = false; handleInput($event)"
        @keydown="handleKeydown"
        @focus="handleFocus"
        @blur="handleBlur"
      />
    </span>
    <span v-if="$slots.action || hasNativeSlot('action')" class="kima-morph-field__action">
      <slot name="action" :close="deactivate" />
    </span>
    <span v-else class="kima-morph-field__action kima-morph-field__cancel" role="button" tabindex="-1" aria-hidden="true" @click.stop="deactivate">取消</span>
  </button>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

/* ---- 纯 CSS morph：图标按钮 → 搜索框（LAB 演示原样迁移，class 改 kima-morph-field）----
 * 通道编排全部引用 token（弹簧串 + 错峰 delay），组件内零魔法数。
 * 每个 transition 简写内嵌各通道自己的 delay——两个方向（打开/关闭）
 * 各声明完整 transition，不写 transition-delay 覆盖链。
 * flclash scaffold_search.dart 时间窗（prism-vue search.js:73-93 opens / 106-155 closes）：
 *   opens : growth k390 弹簧 + 50ms delay；glyph 淡出 0-30ms；content 淡入 150ms@70ms；flank 120ms@80ms
 *   closes: growth k600 关闭弹簧 + 40ms delay；content 淡出 40ms@0ms；glyph 回归 160ms@300ms；flank 淡出 90ms@110ms
 * 宽度定档（用户裁决回退两端定长）：44px ↔ width prop（默认 320px）。
 * auto 基态三路障碍（Edge 158 实测，2026-11-30，详见 base-examples 历史注释与 AGENTS.md）：
 *   auto 起点被内容重排污染 / min() 目标零动画 / field basis 变相死宽。
 * 容器纪律：静息 44×44 由 padding(12)×2 + 图标(20) 双轴自然形成，
 * 高度零声明纯 auto（padding-block 撑）；宽度是内容派生式实数（calc）。 */
.kima-morph-field {
  /* 打开态目标宽（导航基准，裸 px：min() 包裹会破坏插值配对）。 */
  --morph-open: var(--kima-morph-field-open, 320px);
  /* 静息宽 = 内容派生式：padding 12 × 2 + 图标 20（图标是展示件，20 是造型值）。 */
  --morph-rest: calc(var(--kima-space-3) + var(--kima-morph-field-icon-size, 20px) + var(--kima-space-3));

  display: inline-flex;
  align-items: center;
  /* 未激活态 44px 里内容恰好撑满（icon 20 + padding 24 双轴同源），无剩余空间；
   * center 保证亚像素余量也归心。激活态由 field flex:1 吃满。 */
  justify-content: center;
  gap: var(--kima-space-2);
  box-sizing: border-box;
  /* 容器纪律：宽度实数但内容派生（calc 见 --morph-rest），高度纯 auto
   * （padding-block 撑，input 行高 20 与 icon 同值不顶高）。宽度是唯一过渡通道。 */
  width: var(--morph-rest);
  padding: var(--kima-space-3);
  overflow: hidden;
  border: 0;
  border-radius: var(--kima-radius-full);
  /* 圆角归一到字段壳自身；静息与激活共用同一条，状态变化不动圆角。 */
  @include kima-radius;
  color: var(--kima-color-on-surface);
  background: var(--kima-color-layer-2);
  font-family: var(--kima-font-family);
  cursor: pointer;
  /* 关闭方向缺省：k600 关闭弹簧 + 40ms delay（closes group delay = 0.04s）。
   * 按下回弹与 kima-press 同一套时序（按下 60ms accelerate、松开 400ms ease-spring），
   * 但不走 mixin 的 transition 简写——那会清掉本组件的 width 编排通道。
   * scale 是独立通道，并入既有列表，宽/透明度编排不受影响。 */
  transition:
    width var(--kima-spring-spatial-m3-close) var(--kima-morph-delay-close),
    scale var(--kima-duration-spring) var(--kima-ease-spring);

  &:active:not(:disabled) {
    scale: var(--kima-press-scale-sm);
    /* 按下方向只换 scale 段：60ms + accelerate（kima-press 同值）。 */
    transition:
      width var(--kima-spring-spatial-m3-close) var(--kima-morph-delay-close),
      scale 60ms var(--kima-curve-accelerate);
  }

  &:focus-visible {
    outline: var(--kima-focus-ring-width) solid var(--kima-color-focus-ring);
    outline-offset: var(--kima-focus-ring-offset);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: var(--kima-opacity-disabled);
  }
}

.kima-morph-field__icon {
  display: grid;
  /* 图标是展示件：20 是造型值（kima-icon size=20），挂变量供容器派生式引用。 */
  width: var(--kima-morph-field-icon-size, 20px);
  /* flex 纪律：morph 通道内的固定件必须退出空间分配——不写 none 会被 flex:1 的
   * field 卷入拉宽（实测淡出中 20→28 膨胀抖动，input 起点漂移）。 */
  flex: none;
  overflow: hidden;
  place-items: center;
  /* 打开态：宽度 160ms 让位归零（FlClash slotCollapse 同语义——图标淡出后
   * 立即腾位，让位由 flex 流接管，不用偏移）。关闭方向缺省：立即回 20px。 */
  transition:
    opacity var(--kima-morph-duration-glyph-return) linear var(--kima-morph-delay-glyph-return),
    rotate var(--kima-duration-morph) var(--kima-curve-standard) var(--kima-morph-delay-glyph-return),
    width 160ms var(--kima-curve-standard) 0s,
    margin 160ms var(--kima-curve-standard) 0s;
}

.kima-morph-field__field {
  /* grow 永远 1：切换 grow 是瞬断（关闭时塌零跳变，cancel 被推中轴）。
   * 基态显式 width 0 + 过渡；激活态 width auto（allow-keywords 下可插值）。 */
  flex: 1;
  width: 0;
  min-width: 0;
  opacity: 0;
  /* 未激活态：宽度由 flex 压到 0，但两道 gap（icon/field、field/cancel）不消失——
   * margin 负值双侧对冲，布局彻底归零。action 基态自身不挂对冲（field 的
   * margin-right 已消掉两者之间的 gap，action 再挂会漏 8px——auto 容器下
   * 这 8px 直接撑进按钮宽，44 就不成立了）。 */
  margin-inline: calc(-1 * var(--kima-space-2));
  /* 关闭方向：content 0-0.04 淡出（40ms，无 delay）；宽度与对冲走 160ms
   * 让位过渡——field 收缩与 cancel 淡出同步进行，取消不会被推到中轴。 */
  transition:
    opacity var(--kima-morph-duration-content-exit) linear 0s,
    width 160ms var(--kima-curve-standard) 0s,
    margin 160ms var(--kima-curve-standard) 0s;

  input {
    /* 未激活态随 field 一起归零：width 100% 在 flex 压缩下仍保内容最小宽（placeholder 撑 24px）。
     * 双归零纪律：视觉（opacity 0）+ 布局（width 0）同时消失。 */
    width: 0;
    padding: 0;
    transition: width 160ms var(--kima-curve-standard) 0s;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    outline: none;

    .kima-morph-field--active & {
      width: 100%;
    }
  }
}

/* 激活态右侧操作区：默认渲染「取消」文字钮，宿主可用 #action 插槽换内容。
 * 布局归零/展开的纪律与 LAB 演示的 cancel 一致（宽度 0 ↔ auto + 错峰淡入淡出）。 */
.kima-morph-field__action {
  display: block;
  flex: none;
  width: 0;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  opacity: 0;
  transition:
    opacity var(--kima-morph-duration-flank-exit) var(--kima-curve-standard) var(--kima-morph-delay-flank-exit),
    width 160ms var(--kima-curve-standard) var(--kima-morph-delay-flank-exit);
}

.kima-morph-field__cancel {
  color: var(--kima-color-fg-accent);
  font-size: var(--kima-font-size-chrome);
  cursor: pointer;
}

/* ---- 激活态（打开方向）---- */
.kima-morph-field--active {
  width: var(--morph-open);
  cursor: default;
  /* 打开方向：k390 弹簧 + 50ms delay（opens settled delay = 0.05s）。
   * scale 通道与基态同值：激活态下松手也要有回弹，不能被 width 单通道覆盖掉。 */
  transition:
    width var(--kima-spring-spatial-m3) var(--kima-morph-delay-growth),
    scale var(--kima-duration-spring) var(--kima-ease-spring);

  .kima-morph-field__icon {
    opacity: 0;
    rotate: 90deg;
    /* 让位：宽度归零 + margin 同步归零（残留 -8px 会把 field 拽到 x=2 贴边）。 */
    width: 0;
    margin-inline: 0;
    /* 打开方向：glyph 0-30ms 立即淡出，宽度同步让位，rotate 200ms。 */
    transition:
      opacity var(--kima-morph-duration-glyph) linear 0s,
      width 160ms var(--kima-curve-standard) 0s,
      margin 160ms var(--kima-curve-standard) 0s,
      rotate var(--kima-duration-morph) var(--kima-curve-standard) 0s;
  }

  .kima-morph-field__field {
    opacity: 1;
    width: auto;
    /* 激活态：对冲归零，gap 恢复收费。 */
    margin-inline: 0;

    input {
      width: 100%;
    }
    /* 打开方向：content 0.07-0.22 淡入（delay 70ms + 150ms）；宽度让位同窗。 */
    transition:
      opacity var(--kima-morph-duration-content) linear var(--kima-morph-delay-content),
      width 160ms var(--kima-curve-standard) 0s,
      margin 160ms var(--kima-curve-standard) 0s;
  }

  .kima-morph-field__action {
    opacity: 1;
    /* 激活态：展开为内容宽。 */
    width: auto;
    /* 打开方向：flank 0.08-0.2（delay 80ms + 120ms），宽度让位同窗。 */
    transition:
      opacity var(--kima-morph-duration-flank) var(--kima-curve-standard) var(--kima-morph-delay-flank),
      width 160ms var(--kima-curve-standard) var(--kima-morph-delay-flank);
  }
}
</style>
