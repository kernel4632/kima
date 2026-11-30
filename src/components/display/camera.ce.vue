<!-- Camera 相机：M3E 视觉复刻 + Web getUserMedia（平台件，功能降级为演示态）。
     官方几何（m3e-canvas KIND_SPEC.camera）：4:3 画幅（width×(4/3)）、圆角 20。
     Web 无原生相机件：getUserMedia 取景；无权限/无摄像头/SSR 都落到占位态。
     调用示例：<kima-camera /> -->
<script setup>
import { onBeforeUnmount, ref } from "vue";
import { CameraOffIcon, CameraVideoIcon } from "@hugeicons/core-free-icons";
import KimaIcon from "../core/icon.ce.vue";

const props = defineProps({
  label: {
    type: String,
    default: "相机",
  },
});

const video = ref(null);
const state = ref("idle"); // idle | live | denied
let stream = null;

async function start() {
  if (state.value === "live" || stream) return;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    if (video.value) {
      video.value.srcObject = stream;
      await video.value.play();
      state.value = "live";
    }
  } catch {
    state.value = "denied";
  }
}

function stop() {
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  state.value = "idle";
}

onBeforeUnmount(stop);
</script>

<template>
  <div class="kima-camera" :aria-label="label">
    <video v-show="state === 'live'" ref="video" class="kima-camera__view" muted playsinline />
    <div v-if="state !== 'live'" class="kima-camera__placeholder" role="img" :aria-label="`${label}占位`">
      <kima-icon :icon="CameraOffIcon" :size="32" />
      <span class="kima-camera__hint">{{ state === "denied" ? "无法访问摄像头" : "相机预览占位（M3E 视觉复刻，推导）" }}</span>
    </div>
    <div class="kima-camera__bar">
      <button type="button" class="kima-camera__toggle" @click="state === 'live' ? stop() : start()">
        <kima-icon :icon="CameraVideoIcon" :size="20" />
        <span>{{ state === "live" ? "停止" : "开启摄像头" }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

.kima-camera {
  @include kima-block-host;
  display: flex;
  flex-direction: column;
  gap: var(--kima-space-2);
  /* 官方 4:3 画幅、圆角 20。 */
  aspect-ratio: 4 / 3;
  border-radius: var(--kima-radius-card);
  overflow: hidden;
  @include kima-layer(1);
}

.kima-camera__view {
  flex: 1;
  width: 100%;
  object-fit: cover;
  min-height: 0;
}

.kima-camera__placeholder {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--kima-space-2);
  color: var(--kima-color-on-surface-variant);
  @include kima-layer(2);
}

.kima-camera__hint {
  font-size: var(--kima-font-size-label-medium);
}

.kima-camera__bar {
  display: flex;
  justify-content: center;
  padding: var(--kima-space-2);
}

.kima-camera__toggle {
  display: inline-flex;
  align-items: center;
  gap: var(--kima-space-2);
  min-height: 40px;
  padding: 0 var(--kima-space-4);
  border: 0;
  border-radius: var(--kima-radius-full);
  background: var(--kima-color-accent-secondary);
  color: var(--kima-color-on-accent-secondary);
  font-family: var(--kima-font-family);
  font-size: var(--kima-font-size-label-medium);
  cursor: pointer;
  @include kima-state-layer;
  @include kima-focus-ring;
}
</style>
