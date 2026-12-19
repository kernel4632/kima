<!-- choice：选择控制三合一——勾选框、单选框、开关，type 属性切换形态。
     三者说的都是同一件事「选没选上」，结构共享一份：隐藏的原生 input 管状态、键盘和单选互斥，
     自定义控件管外观，标签走插槽。规格：勾选框是 24px Hugeicons 整图标（空框/实心勾叠放弹出，main 同款）、
     单选圈 20 内点 10 弹出、开关轨道 52×32 球 16→24（按压涨 28 贴边，M3E 同款）、触点 40、
     勾选框/单选标签 16 号、开关标签 14 号且行序轨道在前。
     variant 切两种样式：control 控件+文字左右排（默认）；chip 整行色块芯片（m3e-canvas Segmented 同款配色）——
     未选 surface-container-high 底 + on-surface-variant 字、选中 primary 底 + on-primary 字且字重加一档，
     高 40、左右 14、圆角 8、字 14；控件隐藏，开关同规则（打开即填底）。
效果：
{
  "勾选框": { "slots": { "default": "我同意" } },
  "勾选框已选": { "modelValue": true, "slots": { "default": "已同意" } },
  "单选框": { "type": "radio", "name": "demo", "slots": { "default": "选项一" } },
  "单选框已选": { "type": "radio", "name": "demo", "modelValue": true, "slots": { "default": "选项二" } },
  "开关": { "type": "switch", "slots": { "default": "通知" } },
  "开关打开": { "type": "switch", "modelValue": true, "slots": { "default": "通知" } },
  "芯片未选": { "variant": "chip", "slots": { "default": "标签" } },
  "芯片已选": { "variant": "chip", "modelValue": true, "slots": { "default": "标签" } },
  "芯片单选已选": { "variant": "chip", "type": "radio", "name": "chip", "modelValue": true, "slots": { "default": "选项" } },
  "禁用": { "disabled": true, "slots": { "default": "不可用" } }
} -->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import KimaIcon from "./icon.ce.vue";

const model = defineModel<boolean>({ default: false });

const props = withDefaults(defineProps<{
  /** 控件形态：checkbox 勾选框、radio 单选框、switch 开关。 */
  type?: "checkbox" | "radio" | "switch";
  /** 单选组名：同名的单选框互斥，只能选一个。 */
  name?: string;
  /** 样式：control 控件+文字左右排；chip 整行色块芯片（单选多选开关通用）。 */
  variant?: "control" | "chip";
  disabled?: boolean;
}>(), {
  type: "checkbox",
  name: "",
  variant: "control",
  disabled: false,
});

const inputRef = ref<HTMLInputElement | null>(null);

/* 状态同步走 document 上的 change：自己被打勾就跟上；同组单选被队友顶掉时（被顶掉不发 change），
 * 把模型归 false，免得根类还挂着已选。不用 v-model：动态 type 的 input 上它会吞掉单选的首值。 */
function onDocumentChange(event: Event) {
  const target = event.target as HTMLInputElement;
  const input = inputRef.value;
  if (!input) return;
  if (target === input) model.value = target.checked;
  else if (props.type === "radio" && props.name && target.type === "radio" && target.name === props.name) model.value = false;
}

onMounted(() => document.addEventListener("change", onDocumentChange));
onBeforeUnmount(() => document.removeEventListener("change", onDocumentChange));
</script>

<template>
  <label
    class="kima-choice"
    :class="[
      `kima-choice--${type}`,
      { 'kima-choice--checked': model, 'kima-choice--disabled': disabled, 'kima-choice--chip': variant === 'chip' },
    ]"
    :ripple="variant === 'chip'"
    :press-scale="variant === 'chip'"
  >
    <input
      ref="inputRef"
      class="kima-choice__input"
      :checked="model"
      :type="type === 'switch' ? 'checkbox' : type"
      :role="type === 'switch' ? 'switch' : undefined"
      :name="name || undefined"
      :disabled="disabled"
    />
    <span class="kima-choice__control" :ripple="variant !== 'chip'" :press-scale="variant !== 'chip'" aria-hidden="true">
      <template v-if="type === 'switch'">
        <span class="kima-choice__state-layer" />
        <span class="kima-choice__thumb" />
      </template>
      <span v-else class="kima-choice__box">
        <template v-if="type === 'checkbox'">
          <KimaIcon class="kima-choice__mark kima-choice__mark--empty" icon="hugeicons:square" :size="24" />
          <KimaIcon class="kima-choice__mark kima-choice__mark--tick" icon="hugeicons:checkmark-square-02" :size="24" />
        </template>
        <span v-else class="kima-choice__dot" />
      </span>
    </span>
    <span class="kima-choice__label"><slot /></span>
  </label>
</template>

<style scoped lang="scss">
/* 过渡时长收在 token 里：选择控件的状态切换用 fast 档。 */
$motion-fast: var(--kima-duration-fast) var(--kima-ease-standard);

.kima-choice {
  position: relative;
  display: inline-flex;
  align-items: center;
  /* 勾选框/单选：触点到标签 4（m3e）；开关行标签在左、控件在右，间距 14（m3e）。 */
  gap: 4px;
  min-height: 40px;
  white-space: nowrap;
  font-size: 16px;
  color: var(--kima-on-surface);
  cursor: pointer;

  /* 开关行轨道在前、标签在后（main 同款）；标签小一号（body-medium）。 */
  &--switch {
    gap: 8px;
  }

  &--switch &__label {
    font-size: 14px;
  }

  &--disabled {
    opacity: 0.5;
    cursor: default;
  }

  /* 芯片样式：整行变色块芯片，控件藏起来、文字就是芯片的面；
   * 选中换底色的规则三种 type 共用（开关打开即填底）。 */
  &--chip {
    padding: 0 14px;
    border-radius: 8px;
    background: var(--kima-surface-container-high);
    color: var(--kima-on-surface-variant);
    font-size: 14px;
    font-weight: 500;
    transition: background $motion-fast, color $motion-fast;
  }

  &--chip &__control {
    display: none;
  }

  &--chip.kima-choice--checked {
    background: var(--kima-primary);
    color: var(--kima-on-primary);
    font-weight: 600;
  }

  /* 芯片没有控件挂聚焦环，环挂芯片块自身。 */
  &--chip:has(&__input:focus-visible) {
    outline: 2px solid var(--kima-primary);
    outline-offset: 2px;
  }

  /* 原生 input 隐藏但保留可聚焦、可键盘操作、单选互斥；点击由 label 转发。 */
  &__input {
    position: absolute;
    margin: 0;
    opacity: 0;
    pointer-events: none;
  }

  &__input:focus-visible ~ &__control {
    outline: 2px solid var(--kima-primary);
    outline-offset: 2px;
  }

  /* 勾选框/单选触点 40×40，涟漪按圆形扩开；开关的控件就是轨道本身。 */
  &__control {
    flex: 0 0 auto;
    display: grid;
    place-items: center;
    box-sizing: border-box;
    width: 40px;
    height: 40px;
    border-radius: 50%;
  }

  /* 开关轨道：52×32 药丸、2px 边框；关灰面 + outline 边框、开 primary 实色。
   * 球几何由三个变量驱动（main 的 M3E handle 变量同构）：起始位置 / 末端留白 / 球直径。 */
  &--switch &__control {
    width: 52px;
    height: 32px;
    border: 2px solid var(--kima-outline);
    border-radius: 16px;
    background: var(--kima-surface-container-highest);
    --thumb-start: 6px;
    --thumb-end: 26px;
    --thumb-size: 16px;
    --thumb-effect: var(--kima-spring-spatial);
    transition: background $motion-fast, border-color $motion-fast;
  }

  &--switch.kima-choice--checked &__control {
    --thumb-start: 22px;
    --thumb-end: 2px;
    --thumb-size: 24px;
    background: var(--kima-primary);
    border-color: transparent;
  }

  /* 按压（main/M3E .track.pressed）：球涨到 28、位移换更快的弹簧、贴左；选中态把贴边翻到右。 */
  &--switch:active:not(.kima-choice--disabled) &__control {
    --thumb-size: 28px;
    --thumb-effect: var(--kima-spring-effects);
    --thumb-start: 0px;
    --thumb-end: 20px;
  }

  &--switch:active.kima-choice--checked &__control {
    --thumb-start: 20px;
    --thumb-end: 0px;
  }

  /* 球不带图标（main 同款）；色四档：关 outline、开 on-primary、按压 on-surface-variant、悬停提亮。 */
  &__thumb {
    position: absolute;
    top: 50%;
    left: var(--thumb-start);
    width: var(--thumb-size);
    height: var(--thumb-size);
    transform: translateY(-50%);
    border-radius: 999px;
    background: var(--kima-outline);
    transition:
      left var(--thumb-effect),
      width var(--thumb-effect),
      height var(--kima-spring-effects),
      background-color $motion-fast;
  }

  &--checked &__thumb {
    background: var(--kima-on-primary);
  }

  &--switch:hover:not(.kima-choice--disabled) &__thumb,
  &--switch:active:not(.kima-choice--disabled) &__thumb {
    background: var(--kima-on-surface-variant);
  }

  &--switch.kima-choice--checked:hover:not(.kima-choice--disabled) &__thumb {
    background: color-mix(in srgb, var(--kima-on-primary) 82%, var(--kima-primary));
  }

  /* 状态层：40px 圆跟随球心；悬停 8%、聚焦与按压 10%（main 同款）。 */
  &__state-layer {
    position: absolute;
    width: 40px;
    height: 40px;
    border-radius: 999px;
    background: var(--kima-on-surface);
    opacity: 0;
    inset-inline-start: calc(50% + (var(--thumb-start) - var(--thumb-end)) / 2 - 20px);
    top: calc(50% - 20px);
    pointer-events: none;
    transition:
      inset-inline-start var(--kima-spring-effects),
      opacity $motion-fast;
  }

  &--switch &__control:hover &__state-layer {
    opacity: 0.08;
  }

  &--switch:active:not(.kima-choice--disabled) &__state-layer,
  &__input:focus-visible ~ &__control &__state-layer {
    opacity: 0.1;
  }

  /* 方框公共件：相对定位（勾选框的图标要绝对叠放）、内容居中、文字与边框色过渡。 */
  &__box {
    position: relative;
    display: grid;
    place-items: center;
    box-sizing: border-box;
    transition: color $motion-fast, border-color $motion-fast;
  }

  /* 勾选框方框是整图标（main 同款视觉）：空框线稿与实心勾叠在同一格，scale 弹出切换，
   * 图标自带造型，不再手绘边框填色。未选 on-surface-variant、选中 primary、悬停提亮 on-surface。 */
  &--checkbox &__box {
    width: 24px;
    height: 24px;
    color: var(--kima-on-surface-variant);
  }

  &--checkbox.kima-choice--checked &__box {
    color: var(--kima-primary);
  }

  &--checkbox:hover:not(.kima-choice--disabled) &__box {
    color: var(--kima-on-surface);
  }

  /* 两个图标叠在一格：默认空框在、勾缩到 0；选中时空框缩走、勾弹入。 */
  &__mark {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%) scale(0);
    transition: transform var(--kima-duration-standard) var(--kima-ease-spring);
  }

  &__mark--empty {
    transform: translate(-50%, -50%) scale(1);
    transition: transform var(--kima-duration-fast) var(--kima-ease-standard);
  }

  &--checked &__mark--empty {
    transform: translate(-50%, -50%) scale(0);
  }

  &--checked &__mark--tick {
    transform: translate(-50%, -50%) scale(1);
  }

  /* 单选：20 圆圈 2px 边框，选中边框换 primary，内点 10。 */
  &--radio &__box {
    width: 20px;
    height: 20px;
    border: 2px solid var(--kima-on-surface-variant);
    border-radius: 50%;
  }

  &--radio.kima-choice--checked &__box {
    border-color: var(--kima-primary);
  }

  /* 单选内点跟勾选框的勾同一套算法：常在 DOM 里，scale 弹出切换。 */
  &__dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--kima-primary);
    transform: scale(0);
    transition: transform var(--kima-duration-standard) var(--kima-ease-spring);
  }

  &--checked &__dot {
    transform: scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .kima-choice--chip,
  .kima-choice__control,
  .kima-choice__thumb,
  .kima-choice__box,
  .kima-choice__mark,
  .kima-choice__state-layer {
    transition: none;
  }
}
</style>
