<!-- dialog：模态对话框——居中卡片加半透明遮罩，标题、正文、底部操作；可选前置图标与右上角关闭。
     几何与配色照 m3e-canvas 的 M3 dialog：卡片 surface-container-high 底、28 圆角、投影，
     内边距 24、纵排间距 12；标题 24，正文 14/1.5 on-surface-variant，右下取消/确定文字按钮。
     关闭途径：点遮罩、按 Escape、点右上角 ×（closable）、点取消；确定按钮发 ok 后关闭。
     placement 切位置：center 居中卡片（现状）、bottom 底部抽屉（贴底、顶部圆角、自下而上进场）。
     打开时焦点移入卡片、关闭后还给触发元素；正文可用默认插槽换成任意内容（如列表），
     底部操作用 actions 插槽覆盖；不要底部按钮用 :actions="false"——Vue 编译器会把空模板插槽
     直接丢掉，「插槽传空」在 Vue 宿主里不可靠（#26）。
     调用示例：<kima-dialog open label="确认" supporting="此操作无法撤销"></kima-dialog> -->
<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from "vue";
import { useRadius } from "../utils/radius.ts";
import KimaIcon from "./icon.ce.vue";
import KimaButton from "./button.ce.vue";

const openModel = defineModel<boolean>("open", { default: false });

const props = withDefaults(defineProps<{
  /** 前置图标名：「图标库:图标名」，画在标题上方的居中大图标（主色）。 */
  icon?: string;
  /** 标题。 */
  label?: string;
  /** 正文（标题下的说明文字）；有默认插槽时被插槽内容替代。 */
  supporting?: string;
  /** 卡片宽度（像素），M3 默认 312。 */
  width?: number;
  /** 右上角显示关闭按钮。 */
  closable?: boolean;
  /** 位置：center 居中卡片、bottom 底部抽屉（贴底、顶部圆角、自下而上进场）。 */
  placement?: "center" | "bottom";
  /** 底部操作区显隐：false 时取消/确定与 actions 插槽都不渲染（原生宿主用 el.actions = false）。 */
  actions?: boolean;
  /** 圆角：数字 px / full 药丸 / none 直角；不传走归一公式（0.3 × 短边）。 */
  radius?: string | number | null;
}>(), {
  icon: "",
  label: "",
  supporting: "",
  width: 312,
  closable: true,
  actions: true,
  placement: "center",
});

const emit = defineEmits<{
  /** 点遮罩、按 Escape、点 ×、点取消时发。 */
  cancel: [];
  /** 点确定时发。 */
  ok: [];
}>();

const cardRef = ref<HTMLElement | null>(null);
const { radiusStyle } = useRadius(() => props.radius);
/** 打开前的焦点元素：关闭后还回去，键盘焦点不丢。 */
let restoreFocus: HTMLElement | null = null;

function close() {
  openModel.value = false;
  emit("cancel");
}

function confirm() {
  openModel.value = false;
  emit("ok");
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") close();
}

watch(openModel, (isOpen) => {
  if (isOpen) {
    restoreFocus = document.activeElement as HTMLElement | null;
    nextTick(() => cardRef.value?.focus());
    document.addEventListener("keydown", onKeydown);
  } else {
    document.removeEventListener("keydown", onKeydown);
    restoreFocus?.focus();
    restoreFocus = null;
  }
}, { immediate: true });

onBeforeUnmount(() => document.removeEventListener("keydown", onKeydown));
</script>

<template>
  <Transition name="kima-dialog">
    <div
      v-if="open"
      class="kima-dialog"
      :class="{ 'kima-dialog--bottom': placement === 'bottom' }"
      :style="{ '--kima-dialog-w': `${width}px` }"
    >
      <div class="kima-dialog__scrim" @click="close" />

      <div
        ref="cardRef"
        class="kima-dialog__card"
        :class="{ 'kima-dialog__card--with-icon': !!icon }"
        role="dialog"
        aria-modal="true"
        :aria-label="label || undefined"
        tabindex="-1"
        :style="radiusStyle"
      >
        <button
          v-if="closable"
          class="kima-dialog__close"
          type="button"
          aria-label="关闭"
          @click="close"
        >
          <KimaIcon icon="hugeicons:multiplication-sign" :size="18" />
        </button>

        <div v-if="icon" class="kima-dialog__icon" aria-hidden="true">
          <KimaIcon :icon="icon" :size="40" />
        </div>

        <h2 v-if="label" class="kima-dialog__title">
          {{ label }}
        </h2>

        <p v-if="supporting" class="kima-dialog__supporting">{{ supporting }}</p>

        <slot />

        <div v-if="actions" class="kima-dialog__actions">
          <slot name="actions">
            <KimaButton variant="tonal" @click="close">取消</KimaButton>
            <KimaButton variant="filled" @click="confirm">确定</KimaButton>
          </slot>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped lang="scss">
/* 遮罩 + 居中容器：铺满视口，卡片居中。 */
.kima-dialog {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

/* 底部抽屉：容器沉底不留底边距，卡片只留顶部圆角，进场自下而上滑入。 */
.kima-dialog--bottom {
  align-items: flex-end;
  padding: 24px 24px 0;

  .kima-dialog__card {
    border-radius: 28px 28px 0 0;

    @starting-style {
      transform: translateY(calc(100% + 24px));
    }
  }
}

.kima-dialog__scrim {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
}

/* 卡片：M3 dialog 规格——surface-container-high、28 圆角、投影、内边距 24、纵排 gap 12。 */
.kima-dialog__card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-sizing: border-box;
  width: var(--kima-dialog-w, 312px);
  max-width: 100%;
  max-height: 100%;
  padding: 24px;
  border-radius: 28px;
  background: var(--kima-surface-container-high);
  color: var(--kima-on-surface);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18), 0 2px 6px rgba(0, 0, 0, 0.1);

  &:focus {
    outline: none;
  }

  /* 进场自卡片中心微微放大浮现；退场由外层过渡淡出。 */
  @starting-style {
    transform: scale(0.95) translateY(8px);
  }
  transition: transform var(--kima-duration-settle) var(--kima-ease-spring);
}

.kima-dialog__close {
  position: absolute;
  top: 16px;
  right: 16px;
  display: inline-grid;
  place-items: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--kima-on-surface-variant);
  cursor: pointer;
  transition: background-color var(--kima-duration-fast) var(--kima-ease-standard);

  &:hover {
    background: color-mix(in srgb, var(--kima-on-surface) 8%, transparent);
  }

  &:focus-visible {
    outline: 2px solid var(--kima-primary);
    outline-offset: 1px;
  }
}

.kima-dialog__icon {
  display: flex;
  justify-content: center;
  color: var(--kima-primary);
}

.kima-dialog__title {
  margin: 0;
  font-size: 24px;
  font-weight: 400;
  line-height: 32px;
  color: var(--kima-on-surface);
}

/* 有图标时整体居中（M3 规格：icon/headline/supporting 皆居中）；无图标左对齐。 */
.kima-dialog__card--with-icon {
  .kima-dialog__title,
  .kima-dialog__supporting {
    text-align: center;
  }
}

.kima-dialog__supporting {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  color: var(--kima-on-surface-variant);
}

.kima-dialog__actions {
  display: flex;
  gap: 8px;

  /* 拉满：插槽孩子均分整行宽度——容器管自己孩子的布局，不伸进 button 的类。 */
  > * {
    flex: 1;
  }
}

/* 外层容器淡入淡出（遮罩跟着容器一起）；卡片自己的放大浮现见 @starting-style。 */
.kima-dialog-enter-active {
  transition: opacity var(--kima-duration-standard) var(--kima-ease-standard);
}

.kima-dialog-leave-active {
  transition: opacity var(--kima-duration-fast) var(--kima-ease-standard);
}

.kima-dialog-enter-from,
.kima-dialog-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .kima-dialog__card {
    transition: none;
  }

  .kima-dialog-enter-active,
  .kima-dialog-leave-active {
    transition: none;
  }
}
</style>