<!-- 输入框：填充胶囊样式，单行/多行、前置图标、尾簇、清除按钮都在一个组件里。纯文本字段，不带下拉。
     骨架平铺：容器（flex 横排顶部对齐）里 KimaIcon → input/textarea → 尾簇 KimaButton 纯图标平铺。
     尾簇 = 眼睛 / 清除 / #action 插槽；多行有 action 内容时尾簇沉到容器右下成胶囊。
     值语义：模型值就是文字，null 为空；v-model  suffice，不发 change。
     原生表单：字段自身就是提交件（name / maxlength / required 直接绑字段）。
     表单字段形态（标签画在字段上方）归宿主排：外层 flex 纵排 + 小字标签 + KimaInput。
     多行自动增高平滑补间：field-sizing: content 瞬跟内容，容器 motion-v 补间高度并裁剪溢出。
效果：
{
  "默认": { "placeholder": "输入内容" },
  "带图标": { "placeholder": "搜索", "icon": "hugeicons:search-01", "height": 40 },
  "有内容可清除": { "modelValue": "已输入的内容", "clearable": true },
  "密码": { "type": "password", "placeholder": "密码", "icon": "hugeicons:lock-password" },
  "密码显隐": { "type": "password", "modelValue": "secret-pass", "placeholder": "点眼睛切换显隐" },
  "多行": { "multiline": true, "rows": 2, "modelValue": "固定两行高度，超出内部滚动", "placeholder": "写点什么…" },
  "自动增高": { "multiline": true, "grow": true, "rows": 2, "placeholder": "随内容自动增高" },
  "自动增高限高": { "multiline": true, "grow": true, "rows": 2, "maxHeight": 120, "placeholder": "超过高度内部滚动" },
  "聚焦高亮": { "placeholder": "聚焦时外圈高亮", "focusRing": true },
  "错误": { "modelValue": "不接受的输入", "invalid": true },
  "禁用": { "modelValue": "禁用状态", "disabled": true }
}
-->
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import { useRadius } from "../utils/radius.ts";
import { animate } from "motion-v";
import { readStandardMotion } from "../utils/motion.ts";
import KimaIcon from "./icon.ce.vue";
import KimaButton from "./button.ce.vue";

defineOptions({ inheritAttrs: false });

const model = defineModel<string | number | boolean | null>({ default: null });

const props = withDefaults(defineProps<{
  /** 原生 input 类型，如 text / password / email。 */
  type?: string;
  /** 字段盒圆角：数字 px / full 药丸 / none 直角；不传走归一公式（0.3 × 短边）。 */
  radius?: string | number | null;
  placeholder?: string;
  /** 左侧图标名：「图标库:图标名」。 */
  icon?: string;
  /** 多行文本框。 */
  multiline?: boolean;
  /** 多行时显示的行数。 */
  rows?: number;
  /** 多行时随内容自动增高。 */
  grow?: boolean;
  /** 自动增高的最大高度（像素），0 为不限。 */
  maxHeight?: number;
  /** 单行高度（像素）。 */
  height?: number;
  /** 有内容时显示清除按钮。 */
  clearable?: boolean;
  /** 聚焦时外圈高亮。 */
  focusRing?: boolean;
  disabled?: boolean;
  readonly?: boolean;
  /** 错误状态。 */
  invalid?: boolean;
  describedBy?: string;
  name?: string;
  maxlength?: number;
  required?: boolean;
  autocomplete?: string;
  /** type=password 时尾部加显隐切换眼睛按钮（M3 web 惯例）；可关。 */
  passwordToggle?: boolean;
}>(), {
  type: "text",
  placeholder: "",
  icon: "",
  multiline: false,
  rows: 3,
  grow: false,
  maxHeight: 0,
  height: 44,
  clearable: false,
  focusRing: false,
  disabled: false,
  readonly: false,
  invalid: false,
  describedBy: "",
  name: "",
  maxlength: 0,
  required: false,
  autocomplete: "",
  passwordToggle: true,
});

/* 密码显隐：内部切换 type（明文态浏览器原生眼睛自动消失，KIMA 眼睛保留）。 */
const revealed = ref(false);
const effectiveType = computed(() => (props.type === "password" && revealed.value ? "text" : props.type));

const emit = defineEmits<{
  focus: [event: FocusEvent];
  blur: [event: FocusEvent];
  clear: [];
  enter: [event: KeyboardEvent];
}>();

const rootRef = ref<HTMLElement | null>(null);
const fieldRef = ref<HTMLInputElement | HTMLTextAreaElement | null>(null);
const { radiusStyle } = useRadius(() => props.radius);

/* 单行高度直接给（--kima-input-h 供侧项光学居中 calc）；多行把行数和限高交给 CSS 变量，几何归 CSS 管。 */
const rootStyle = computed(() => (props.multiline
  ? {
      "--kima-input-rows": props.rows,
      "--kima-input-max": props.maxHeight ? `${props.maxHeight}px` : "none",
    }
  : { height: `${props.height}px`, "--kima-input-h": `${props.height}px` }));

/* 自动增高：field-sizing: content 让输入框高度瞬间跟内容走（min-height 按行数保底、max-height 限高），
 * 外层容器用 motion-v 过渡高度并裁剪溢出，视觉上就是内容从旧高度平滑长到新高度。
 * 起点 = 上次记录的高度；若上次动画还没跑完（容器带内联高度），起点 = 当前过渡中的高度。 */
let heightAnimation: ReturnType<typeof animate> | null = null;
let lastHeight = 0;
function animateGrow() {
  const el = fieldRef.value;
  const root = rootRef.value;
  if (!el || !root || !props.multiline || !props.grow) return;
  const from = root.style.height ? root.getBoundingClientRect().height : lastHeight;
  heightAnimation?.stop();
  root.style.height = "";
  root.style.overflow = "";
  const target = el.getBoundingClientRect().height;
  lastHeight = target;
  if (!from || Math.abs(from - target) < 0.5) return;
  root.style.overflow = "clip";
  root.style.height = `${from}px`;
  const motion = readStandardMotion();
  heightAnimation = animate(root, { height: `${target}px` }, {
    duration: motion.duration,
    ease: motion.ease,
    onComplete: () => {
      root.style.height = "";
      root.style.overflow = "";
    },
  });
}
watch(
  () => [model.value, props.multiline, props.grow, props.rows, props.maxHeight],
  () => nextTick(animateGrow),
  { immediate: true },
);
onBeforeUnmount(() => heightAnimation?.stop());

const textOf = (value: string | number | boolean | null) => (value === null || value === undefined ? "" : String(value));
const canClear = computed(() => props.clearable && !props.disabled && !props.readonly && textOf(model.value).length > 0);

/* 字段显示的文字：模型值直接。 */
const fieldValue = computed(() => textOf(model.value));

const onInput = (event: Event) => { model.value = (event.target as HTMLInputElement | HTMLTextAreaElement).value; };
const onFocus = (event: FocusEvent) => emit("focus", event);
const onBlur = (event: FocusEvent) => emit("blur", event);
const onClear = () => { model.value = ""; emit("clear"); fieldRef.value?.focus(); };
// 单行回车是提交；多行回车是换行，不发 enter。
const onKeydown = (event: KeyboardEvent) => { if (event.key === "Enter" && !props.multiline) emit("enter", event); };

const focus = () => fieldRef.value?.focus();
const blur = () => fieldRef.value?.blur();
defineExpose({ focus, blur });

/* 单行多行共用一份字段属性与事件，两个元素只差 rows / type / autocomplete。 */
const fieldBindings = computed(() => ({
  class: "kima-input__field",
  value: fieldValue.value,
  placeholder: props.placeholder,
  disabled: props.disabled,
  readonly: props.readonly,
  name: props.name || undefined,
  maxlength: props.maxlength || undefined,
  required: props.required || undefined,
  "aria-invalid": props.invalid || undefined,
  "aria-describedby": props.describedBy || undefined,
  onInput,
  onFocus,
  onBlur,
  onKeydown,
}));
</script>

<template>
  <div ref="rootRef" v-bind="$attrs" class="kima-input"
    :class="[multiline ? 'kima-input--multiline' : 'kima-input--single', { 'kima-input--grow': grow, 'kima-input--disabled': disabled, 'kima-input--invalid': invalid, 'kima-input--focus-ring': focusRing }]"
    :style="[radiusStyle, rootStyle]">
    <slot name="icon">
      <KimaIcon v-if="icon" :icon="icon" :size="20" />
    </slot>
    <input v-if="!multiline" ref="fieldRef" v-bind="fieldBindings" :type="effectiveType"
      :autocomplete="autocomplete || undefined" />
    <textarea v-else ref="fieldRef" v-bind="fieldBindings" :rows="rows" />
    <slot name="leading" />
    <span class="kima-input__end">
      <KimaButton v-if="type === 'password' && passwordToggle" class="kima-input__pass" variant="text" :padding="0"
        :icon="revealed ? 'hugeicons:view' : 'hugeicons:view-off'" :aria-label="revealed ? '隐藏密码' : '显示密码'"
        @click="revealed = !revealed" />
      <Transition name="kima-input-clear">
        <KimaButton v-if="canClear" class="kima-input__clear" variant="text" :padding="0"
          icon="hugeicons:multiplication-sign" aria-label="清除" @click="onClear" />
      </Transition>
      <slot name="action" />
    </span>
  </div>
</template>

<style scoped lang="scss">
/* 缓动 token 收在一处，组件里只写过渡哪个属性。 */
$motion: var(--kima-duration-standard) var(--kima-ease-standard);
$motion-fast: var(--kima-duration-fast) var(--kima-ease-standard);

/* 容器：flex 横排顶部对齐；图标、字段、尾簇平铺，间距全靠 gap。 */
.kima-input {
  position: relative;
  width: 100%;
  box-sizing: border-box;
  overflow: hidden;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 0 12px;
  border-radius: 18px;
  /* 控件档 highest：M3 filled 字段容器同款；放进 high 的卡片/面板里差一档才浮得出来。 */
  background: var(--kima-surface-container-highest);
  color: var(--kima-on-surface);
  --accent: var(--kima-on-surface-variant);
  transition:
    background-color $motion-fast,
    box-shadow $motion,
    outline-color $motion-fast,
    opacity $motion;

  /* 悬停是轻洗（M3 填充字段同款）。 */
  &:hover {
    background: color-mix(in srgb, var(--kima-on-surface) 8%, var(--kima-surface-container-highest));
  }

  &--single {
    border-radius: 999px;

    .kima-input__field {
      height: 100%;
    }

    /* 容器顶部对齐，侧项光学居中挂高度变量：margin-top = (盒高 − 自身高) / 2。
     * 前置图标 20；尾簇纯图标钮自动贴合图标 = 20。 */
    .kima-icon {
      margin-top: calc((var(--kima-input-h, 44px) - 20px) / 2);
    }

    .kima-input__end {
      margin-top: calc((var(--kima-input-h, 44px) - 20px) / 2);
    }
  }

  &--focus-ring {
    outline: 2px solid transparent;
    outline-offset: 1px;

    /* 强调色一个变量管两处：聚焦环外圈和图标颜色，状态切换只改 --accent。 */
    &:focus-within {
      --accent: var(--kima-primary);
      outline-color: var(--accent);
    }
  }

  &--invalid {
    box-shadow: inset 0 0 0 1.5px var(--kima-error);

    &.kima-input--focus-ring:focus-within {
      --accent: var(--kima-error);
    }
  }

  &--disabled {
    opacity: 0.5;
    pointer-events: none;
  }

  /* 多行：侧项对齐第一行——文字顶 12、行高 1.55em ≈ 22px；
   * 图标贴 line 顶，32px 控件相对 line 居中。间距全靠容器 gap 8。 */
  &--multiline {
    --kima-input-pad: 12px;
    --kima-input-bottom: var(--kima-input-pad);

    .kima-icon {
      margin-top: var(--kima-input-pad);
    }

    .kima-input__end {
      margin-top: 15px;
    }

    .kima-input__field {
      padding: var(--kima-input-pad) 0;
    }

    /* 多行有 action 插槽时，尾簇沉到右下成胶囊。 */
    &:has(> .kima-input__end > .kima-button, > .kima-input__end > button) {
      --kima-input-bottom: 40px;

      .kima-input__end {
        position: absolute;
        right: 6px;
        bottom: 6px;
        margin-top: 0;
        background: var(--kima-surface-container-highest);
        border-radius: 15px;
      }

      .kima-input__field {
        padding-bottom: var(--kima-input-bottom);
      }
    }
  }

  /* 自动增高：高度跟内容走，min-height 按行数保底（行高 × 行数 + 上下内边距），max-height 限高。 */
  &--grow .kima-input__field {
    field-sizing: content;
    min-height: calc(var(--kima-input-rows, 3) * var(--kima-input-line, 1.55) * 1em + var(--kima-input-pad, 12px) + var(--kima-input-bottom, 12px));
    max-height: var(--kima-input-max, none);
  }

  &__field {
    flex: 1;
    min-width: 0;
    box-sizing: border-box;
    margin: 0;
    padding: 0;
    border: none;
    outline: none;
    background: transparent;
    color: inherit;
    font: inherit;
    font-size: 14px;
    --kima-input-line: 1.55;
    line-height: var(--kima-input-line);
    resize: none;
    appearance: none;
    transition: color $motion;

    &::placeholder {
      color: var(--kima-on-surface-variant);
      opacity: 0.72;
    }

    /* Edge 老版密码框原生露出钮藏掉，KIMA 眼睛接管（Chrome/Safari 原生眼睛无退出开关，并存）。 */
    &::-ms-reveal {
      display: none;
    }

    &:disabled {
      color: var(--kima-on-surface-variant);
    }
  }

  /* 前置图标（KimaIcon 根继承本 scope id）：强调色跟聚焦环走。 */
  .kima-icon {
    flex: 0 0 auto;
    color: var(--accent);
    transition: color $motion;
  }

  /* 尾簇默认隐藏，有眼睛 / 清除 / action 任一项才出现。 */
  &__end {
    flex: 0 0 auto;
    display: none;
    align-items: center;
    gap: 2px;

    &:has(.kima-button),
    &:has(button) {
      display: inline-flex;
    }
  }

  /* 清除钮进出：Vue Transition 播缩放淡入淡出。 */
  .kima-input-clear-enter-active,
  .kima-input-clear-leave-active {
    transition:
      opacity $motion-fast,
      transform $motion-fast;
  }

  .kima-input-clear-enter-from,
  .kima-input-clear-leave-to {
    opacity: 0;
    transform: scale(0.6);
  }
}

@media (prefers-reduced-motion: reduce) {
  .kima-input,
  .kima-input__field,
  .kima-input-clear-enter-active,
  .kima-input-clear-leave-active {
    transition: none;
  }
}
</style>