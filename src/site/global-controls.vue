<!-- 全局母体值面板（lab 站 chrome）：种子色 / 错误种子色 / 动效基准时长。
     控件直接改 :root 母体变量：种子触发 theme.ts 重算配色；
     基准时长走 calc 派生子变量连续跟随，全组件实时跟。 -->
<script setup lang="ts">
import { ref } from "vue";
import { applyKimaTheme } from "../utils/theme.ts";
import KimaSlider from "../components/slider.ce.vue";
import KimaButton from "../components/button.ce.vue";
import KimaChoice from "../components/choice.ce.vue";

const props = defineProps<{ mode: "auto" | "light" | "dark" }>();
const emit = defineEmits<{ "set-mode": [next: "auto" | "light" | "dark"] }>();

const seed = ref("#6750a4");
const errorSeed = ref("#b3261e");
const durationBase = ref(200);

/* 母体值持久化：改时写 localStorage，加载时读回应用——刷新不丢。 */
const LS_KEY = "kima-global-controls";

interface Stored {
  seed?: string;
  errorSeed?: string;
  durationBase?: number;
}

function save() {
  localStorage.setItem(LS_KEY, JSON.stringify({
    seed: seed.value,
    errorSeed: errorSeed.value,
    durationBase: durationBase.value,
  } satisfies Stored));
}

/* 攒批：拖动取色器一秒几十声喊，只记最新值，每帧（requestAnimationFrame）应用一次。 */
let frame = 0;
function scheduleApply() {
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    document.documentElement.style.setProperty("--kima-seed", seed.value);
    document.documentElement.style.setProperty("--kima-error-seed", errorSeed.value);
    applyKimaTheme();
    save();
  });
}

function applySeed() {
  scheduleApply();
}

function applyErrorSeed() {
  scheduleApply();
}

function applyDuration() {
  document.documentElement.style.setProperty("--kima-duration-base", `${durationBase.value}ms`);
  save();
}

/* 重置：回默认种子/错误种子/基准时长，清掉持久化记录。 */
function resetAll() {
  seed.value = "#6750a4";
  errorSeed.value = "#b3261e";
  durationBase.value = 200;
  localStorage.removeItem(LS_KEY);
  document.documentElement.style.setProperty("--kima-seed", seed.value);
  document.documentElement.style.setProperty("--kima-error-seed", errorSeed.value);
  document.documentElement.style.setProperty("--kima-duration-base", "200ms");
  applyKimaTheme();
}

try {
  const stored: Stored = JSON.parse(localStorage.getItem(LS_KEY) ?? "{}");
  if (stored.seed) {
    seed.value = stored.seed;
    document.documentElement.style.setProperty("--kima-seed", stored.seed);
  }
  if (stored.errorSeed) {
    errorSeed.value = stored.errorSeed;
    document.documentElement.style.setProperty("--kima-error-seed", stored.errorSeed);
  }
  if (stored.durationBase) {
    durationBase.value = stored.durationBase;
    document.documentElement.style.setProperty("--kima-duration-base", `${stored.durationBase}ms`);
  }
  if (stored.seed || stored.errorSeed) applyKimaTheme();
} catch {
  /* 存量坏 JSON：忽略用默认。 */
}
</script>

<template>
  <div class="global-controls">
    <div class="global-controls__head">
      <KimaButton variant="text" @click="resetAll">重置</KimaButton>
    </div>
    <div class="global-controls__body">
      <div class="global-controls__row">
        亮暗
        <KimaChoice
          variant="tabs"
          type="radio"
          direction="horizontal"
          name="global-theme-mode"
          :model-value="props.mode === 'auto'"
          @update:model-value="(v: boolean) => v && emit('set-mode', 'auto')"
        >跟随</KimaChoice>
        <KimaChoice
          variant="tabs"
          type="radio"
          direction="horizontal"
          name="global-theme-mode"
          :model-value="props.mode === 'light'"
          @update:model-value="(v: boolean) => v && emit('set-mode', 'light')"
        >浅色</KimaChoice>
        <KimaChoice
          variant="tabs"
          type="radio"
          direction="horizontal"
          name="global-theme-mode"
          :model-value="props.mode === 'dark'"
          @update:model-value="(v: boolean) => v && emit('set-mode', 'dark')"
        >深色</KimaChoice>
      </div>
      <label>
        种子色
        <input
          type="color"
          :value="seed"
          @input="seed = ($event.target as HTMLInputElement).value; applySeed()"
        />
      </label>
      <label>
        错误种子
        <input
          type="color"
          :value="errorSeed"
          @input="errorSeed = ($event.target as HTMLInputElement).value; applyErrorSeed()"
        />
      </label>
      <label class="global-controls__slider">
        动效基准 {{ durationBase }}ms
        <KimaSlider v-model="durationBase" :min="100" :max="400" :step="10" @change="applyDuration" />
      </label>
    </div>
  </div>
</template>

<style scoped lang="scss">
.global-controls {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 220px;
}

.global-controls__head {
  display: flex;
  gap: 4px;
}

.global-controls__body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
}

.global-controls__row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.global-controls__body label {
  display: flex;
  align-items: center;
  gap: 8px;
}

.global-controls__slider {
  flex-direction: column;
  align-items: stretch;
}

.global-controls__body input[type="color"] {
  width: 32px;
  height: 24px;
  padding: 0;
  border: none;
  background: none;
}
</style>