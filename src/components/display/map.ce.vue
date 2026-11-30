<!-- Map 地图：M3E 视觉复刻（占位地图卡，注明推导）。
     官方几何（m3e-canvas KIND_SPEC.map）：3:4 画幅（width×(3/4)）、圆角 20。
     Web 无原生地图件：按 M3E 视觉做占位卡——路网纹理 + 定位钮演示态。
     调用示例：<kima-map /> -->
<script setup>
import { Location01Icon, MapIcon } from "@hugeicons/core-free-icons";
import KimaIcon from "../core/icon.ce.vue";

defineProps({
  label: {
    type: String,
    default: "地图",
  },
});
</script>

<template>
  <div class="kima-map" role="img" :aria-label="`${label}占位`">
    <div class="kima-map__canvas" aria-hidden="true">
      <span class="kima-map__roads kima-map__roads--h" style="--map-y: 18%" />
      <span class="kima-map__roads kima-map__roads--h" style="--map-y: 46%" />
      <span class="kima-map__roads kima-map__roads--h" style="--map-y: 74%" />
      <span class="kima-map__roads kima-map__roads--v" style="--map-x: 22%" />
      <span class="kima-map__roads kima-map__roads--v" style="--map-x: 58%" />
      <span class="kima-map__roads kima-map__roads--v" style="--map-x: 84%" />
    </div>
    <div class="kima-map__pin">
      <kima-icon :icon="Location01Icon" :size="28" />
    </div>
    <div class="kima-map__badge">
      <kima-icon :icon="MapIcon" :size="16" />
      <span>占位地图（M3E 视觉推导）</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

.kima-map {
  @include kima-block-host;
  position: relative;
  /* 官方 3:4 画幅、圆角 20。 */
  aspect-ratio: 3 / 4;
  max-width: 420px;
  border-radius: var(--kima-radius-card);
  overflow: hidden;
  @include kima-layer(1);
}

.kima-map__canvas {
  position: absolute;
  inset: 0;
}

/* 路网纹理：发丝线横竖交织（官方视觉是渲染的路网，Web 推导为几何线条）。 */
.kima-map__roads {
  position: absolute;
  background: var(--kima-color-outline-variant);

  &--h {
    left: 0;
    right: 0;
    top: var(--map-y);
    height: 1px;
  }

  &--v {
    top: 0;
    bottom: 0;
    left: var(--map-x);
    width: 1px;
  }
}

.kima-map__pin {
  position: absolute;
  top: 46%;
  left: 58%;
  transform: translate(-50%, -100%);
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: var(--kima-radius-full);
  background: var(--kima-color-accent-secondary);
  color: var(--kima-color-on-accent-secondary);
}

.kima-map__badge {
  position: absolute;
  left: var(--kima-space-3);
  bottom: var(--kima-space-3);
  display: inline-flex;
  align-items: center;
  gap: var(--kima-space-1);
  padding: var(--kima-space-1) var(--kima-space-2);
  border-radius: var(--kima-radius-full);
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-hint);
  background: color-mix(in srgb, var(--kima-color-surface) 80%, transparent);
  backdrop-filter: blur(4px);
}
</style>
