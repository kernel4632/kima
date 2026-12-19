<!-- choice：选择控制三合一——勾选框、单选框、开关，type 属性切换形态。
     三者说的都是同一件事「选没选上」，结构共享一份：隐藏的原生 input 管状态、键盘和单选互斥，
     自定义控件管外观，标签走插槽。规格值跟 m3e-canvas：勾选框 18 圆角 3、单选圈 20 内点 10、
     开关轨道 52×32 滑块 16→24、触点 40、标签 16 号。
效果：
{
  "勾选框": { "slots": { "default": "我同意" } },
  "勾选框已选": { "modelValue": true, "slots": { "default": "已同意" } },
  "单选框": { "type": "radio", "name": "demo", "slots": { "default": "选项一" } },
  "单选框已选": { "type": "radio", "name": "demo", "modelValue": true, "slots": { "default": "选项二" } },
  "开关": { "type": "switch", "slots": { "default": "通知" } },
  "开关打开": { "type": "switch", "modelValue": true, "slots": { "default": "通知" } },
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
  disabled?: boolean;
}>(), {
  type: "checkbox",
  name: "",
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
      { 'kima-choice--checked': model, 'kima-choice--disabled': disabled },
    ]"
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
    <span class="kima-choice__control" ripple press-scale aria-hidden="true">
      <span v-if="type === 'switch'" class="kima-choice__thumb">
        <KimaIcon v-if="model" icon="hugeicons:check-line" :size="16" />
      </span>
      <span v-else class="kima-choice__box">
        <template v-if="type === 'checkbox'">
          <KimaIcon class="kima-choice__mark kima-choice__mark--empty" icon="hugeicons:square" :size="24" />
          <KimaIcon class="kima-choice__mark kima-choice__mark--tick" icon="hugeicons:checkmark-square-02" :size="24" />
        </template>
        <span v-else-if="model" class="kima-choice__dot" />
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

  /* 开关行标签在左、控件在右（m3e）：DOM 里控件在前，用 order 把标签换到前面。 */
  &--switch {
    gap: 14px;
  }

  &--switch &__label {
    order: -1;
  }

  &--disabled {
    opacity: 0.5;
    cursor: default;
  }

  /* 原生 input 隐藏但保留可聚焦、可键盘操作、单选互斥；点击由 label 转发。 */
  &__input {
    position: absolute;
    margin: 0;
    opacity: 0;
    pointer-events: none;
  }

  &__input:focus-visible ~ .kima-choice__control {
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

  &--switch &__control {
    width: 52px;
    height: 32px;
    border: 2px solid var(--kima-outline);
    border-radius: 16px;
    background: var(--kima-surface-container-highest);
    transition: background $motion-fast, border-color $motion-fast;
  }

  &--switch.kima-choice--checked &__control {
    background: var(--kima-primary);
    border-color: transparent;
  }

  /* 滑块：关 16 贴左（left 4），开 24 贴右（left 22），颜色随状态换。 */
  &__thumb {
    position: absolute;
    top: 50%;
    left: 4px;
    display: grid;
    place-items: center;
    width: 16px;
    height: 16px;
    transform: translateY(-50%);
    border-radius: 12px;
    background: var(--kima-outline);
    color: var(--kima-on-primary-container);
    transition:
      left $motion-fast,
      width $motion-fast,
      height $motion-fast,
      background $motion-fast;
  }

  &--checked &__thumb {
    left: 22px;
    width: 24px;
    height: 24px;
    background: var(--kima-on-primary);
  }

  &__box {
    display: grid;
    place-items: center;
    box-sizing: border-box;
    transition: background $motion-fast, border-color $motion-fast;
  }

  /* 勾选框方框是整图标（main 同款视觉）：空框线稿与实心勾叠在同一格，scale 弹出切换，
   * 图标自带造型，不再手绘边框填色。未选 on-surface-variant、选中 primary、悬停提亮 on-surface。 */
  &--checkbox &__box {
    position: relative;
    display: block;
    width: 24px;
    height: 24px;
    color: var(--kima-on-surface-variant);
    transition: color $motion-fast;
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

  &__dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--kima-primary);
  }
}

@media (prefers-reduced-motion: reduce) {
  .kima-choice__control,
  .kima-choice__thumb,
  .kima-choice__box,
  .kima-choice__mark {
    transition: none;
  }
}
</style>
