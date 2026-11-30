<!-- Snackbar 底部提示条：M3E 官方复刻。
     官方几何（SnackbarElement）：
     min-width 344 / max-width min(672px, 100% - 48px)；底色 inverseSurface、字 inverseOnSurface；
     圆角 extraSmall(4)；padding 左右 16；动作钮 inversePrimary；
     duration 默认 3000ms；popover 定位底部 + scaleY(0.8)→1 进出场。
     调用示例：<kima-snackbar v-model:open="open" action="撤销" dismissible>文件已保存</kima-snackbar> -->
<script setup>
import { onBeforeUnmount, watch } from "vue";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import KimaIcon from "../core/icon.ce.vue";

const props = defineProps({
  // 自动关闭毫秒数；0 = 不自动关。
  duration: {
    type: Number,
    default: 3000,
  },
  // 动作钮文案（空 = 无动作钮）。
  action: {
    type: String,
    default: "",
  },
  // 是否给关闭钮。
  dismissible: Boolean,
  // 关闭钮可访问名。
  closeLabel: {
    type: String,
    default: "关闭",
  },
});

const emit = defineEmits(["action", "close"]);
const open = defineModel("open", { type: Boolean, default: false });
let timer = null;

watch(open, (value) => {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (value && props.duration > 0) {
    timer = setTimeout(() => {
      open.value = false;
      emit("close");
    }, props.duration);
  }
}, { immediate: true });

onBeforeUnmount(() => clearTimeout(timer.value));

function takeAction() {
  emit("action");
  open.value = false;
}

function dismiss() {
  open.value = false;
  emit("close");
}
</script>

<template>
  <Transition name="kima-snackbar">
    <div v-if="open" class="kima-snackbar" role="status" aria-live="polite">
      <span class="kima-snackbar__text"><slot /></span>
      <button v-if="action" class="kima-snackbar__action" type="button" @click="takeAction">{{ action }}</button>
      <button v-if="dismissible" class="kima-snackbar__close" type="button" :aria-label="closeLabel" @click="dismiss">
        <kima-icon :icon="Cancel01Icon" :size="20" />
      </button>
    </div>
  </Transition>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

.kima-snackbar {
  position: fixed;
  left: 50%;
  bottom: var(--kima-space-4);
  z-index: 70;
  display: inline-flex;
  align-items: center;
  gap: var(--kima-space-2);
  box-sizing: border-box;
  min-width: 344px;
  max-width: min(672px, calc(100vw - 48px));
  margin: 0 auto;
  padding: 0 var(--kima-space-4);
  border-radius: var(--kima-radius-xs);
  /* 官方 inverse 配对：inverseSurface 底 + inverseOnSurface 字（token 唯一来源）。 */
  background: var(--kima-color-inverse-surface);
  color: var(--kima-color-inverse-on-surface);
  transform: translateX(-50%);
  transform-origin: bottom;
  box-shadow: var(--kima-elevation-3);
}

.kima-snackbar__text {
  flex: 1 1 auto;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-clamp: 2;
  margin-block: var(--kima-space-3);
  font-size: var(--kima-font-size-label-large);
  line-height: 1.45;
}

.kima-snackbar__action,
.kima-snackbar__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  min-height: 40px;
  padding: 0 var(--kima-space-2);
  border: 0;
  border-radius: var(--kima-radius-md);
  background: transparent;
  color: var(--kima-color-accent);
  cursor: pointer;
  font-size: var(--kima-font-size-label-large);
  font-weight: var(--kima-font-weight-medium);
  @include kima-state-layer;
  @include kima-focus-ring;
}

/* 官方进出场：scaleY 0.8→1 + 透明度。 */
.kima-snackbar-enter-active,
.kima-snackbar-leave-active {
  transition:
    transform var(--kima-duration-base) var(--kima-curve-standard),
    opacity var(--kima-duration-fast) var(--kima-curve-standard);
}

.kima-snackbar-enter-from,
.kima-snackbar-leave-to {
  opacity: 0;
  transform: translateX(-50%) scaleY(0.8);
}
</style>
