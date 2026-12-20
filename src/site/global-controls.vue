<!-- 全局母体值面板（lab 站 chrome）：种子色 / 错误种子色 / 动效基准时长。
     控件直接改 :root 母体变量：种子触发 theme.ts 重算配色；
     基准时长走 calc 派生子变量连续跟随，全组件实时跟。 -->
<script setup lang="ts">
import { ref } from "vue";
import { applyKimaTheme } from "../utils/theme.ts";
import KimaButton from "../components/button.ce.vue";
import KimaChoice from "../components/choice.ce.vue";
/* m3e 官方滑杆：随弹层开关联挂（fixed 弹层里锚点缓存脏，重挂载让缓存生于定位完成后）。 */
import "@m3e/web/slider";

const props = defineProps<{ mode: "auto" | "light" | "dark"; open?: boolean }>();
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
  localStorage.setItem(
    LS_KEY,
    JSON.stringify({
      seed: seed.value,
      errorSeed: errorSeed.value,
      durationBase: durationBase.value,
    } satisfies Stored),
  );
}

/* 攒批：拖动取色器一秒几十声喊，只记最新值，每帧（requestAnimationFrame）应用一次。 */
let frame = 0;
function scheduleApply() {
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    document.documentElement.style.setProperty("--kima-seed", seed.value);
    document.documentElement.style.setProperty(
      "--kima-error-seed",
      errorSeed.value,
    );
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
  document.documentElement.style.setProperty(
    "--kima-duration-base",
    `${durationBase.value}ms`,
  );
  save();
}

/* m3e 滑杆是 thumb 独立元素：input 时从 thumb 读回值喂标签与母体变量。 */
/* m3e 滑杆是 thumb 独立元素：弹层里它的指针数学缓存是脏的（值与坐标映射全错），
   故宿主 capture 阶段截下指针事件、stopPropagation 掉 m3e 的 .base 处理器，
   用真实 rect 自算值写进 thumb；外观（气泡/按压变细/聚焦环/轨道分段）仍是 m3e 的。 */
const dragging = ref(false);

function sliderValueFromPoint(e: PointerEvent): number {
  const s = sliderRef.value;
  const thumb = s?.querySelector("m3e-slider-thumb") as HTMLElement | null;
  if (!s || !thumb) return durationBase.value;
  const rect = s.getBoundingClientRect();
  const thumbSize = thumb.clientWidth;
  const ratio = rect.width ? thumbSize / rect.width : 0;
  const pos = e.clientX - rect.left;
  const percentage = (pos / rect.width - ratio / 2) / (1 - ratio || 1);
  const numSteps = Math.floor((400 - 100) / 10);
  const fixed = Math.round(percentage * numSteps) / numSteps;
  const value = fixed * (400 - 100) + 100;
  return Math.min(400, Math.max(100, Math.round(value / 10) * 10));
}

function onSliderDown(e: PointerEvent) {
  e.stopPropagation();
  dragging.value = true;
  sliderRef.value?.setPointerCapture(e.pointerId);
  durationBase.value = sliderValueFromPoint(e);
}

function onSliderMove(e: PointerEvent) {
  if (!dragging.value) return;
  e.stopPropagation();
  durationBase.value = sliderValueFromPoint(e);
}

function onSliderUp(e: PointerEvent) {
  if (!dragging.value) return;
  dragging.value = false;
  sliderRef.value?.releasePointerCapture(e.pointerId);
  applyDuration();
}

const sliderRef = ref<HTMLElement | null>(null);

/* 重置：回默认种子/错误种子/基准时长，清掉持久化记录。 */
function resetAll() {
  seed.value = "#6750a4";
  errorSeed.value = "#b3261e";
  durationBase.value = 200;
  localStorage.removeItem(LS_KEY);
  document.documentElement.style.setProperty("--kima-seed", seed.value);
  document.documentElement.style.setProperty(
    "--kima-error-seed",
    errorSeed.value,
  );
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
    document.documentElement.style.setProperty(
      "--kima-error-seed",
      stored.errorSeed,
    );
  }
  if (stored.durationBase) {
    durationBase.value = stored.durationBase;
    document.documentElement.style.setProperty(
      "--kima-duration-base",
      `${stored.durationBase}ms`,
    );
  }
  if (stored.seed || stored.errorSeed) applyKimaTheme();
} catch {
  /* 存量坏 JSON：忽略用默认。 */
}
</script>

<template>
  <!-- 原 KIMA list 设置行配方本地化（KIMA list 已删，宿主用 m3e-list + list-item 自拼）：
       行 = 标签 + 行下全宽控件块；多行拼一张卡（surface-container-high 底、16 圆角、行间分隔线）。 -->
  <div class="gc-group">
    <div class="gc-row">
      <span class="gc-row__label">亮暗</span>
      <div class="gc-row__control">
        <KimaChoice
          variant="tabs"
          type="radio"
          direction="horizontal"
          name="global-theme-mode"
          :model-value="props.mode === 'auto'"
          @update:model-value="(v: boolean) => v && emit('set-mode', 'auto')"
          >跟随</KimaChoice
        >
        <KimaChoice
          variant="tabs"
          type="radio"
          direction="horizontal"
          name="global-theme-mode"
          :model-value="props.mode === 'light'"
          @update:model-value="(v: boolean) => v && emit('set-mode', 'light')"
          >浅色</KimaChoice
        >
        <KimaChoice
          variant="tabs"
          type="radio"
          direction="horizontal"
          name="global-theme-mode"
          :model-value="props.mode === 'dark'"
          @update:model-value="(v: boolean) => v && emit('set-mode', 'dark')"
          >深色</KimaChoice
        >
      </div>
    </div>
    <div class="gc-row">
      <span class="gc-row__label">种子色</span>
      <div class="gc-row__control">
        <input
          type="color"
          :value="seed"
          @input="
            seed = ($event.target as HTMLInputElement).value;
            applySeed();
          "
        />
      </div>
    </div>
    <div class="gc-row">
      <span class="gc-row__label">错误种子</span>
      <div class="gc-row__control">
        <input
          type="color"
          :value="errorSeed"
          @input="
            errorSeed = ($event.target as HTMLInputElement).value;
            applyErrorSeed();
          "
        />
      </div>
    </div>
    <div class="gc-row">
      <span class="gc-row__label">动效基准 {{ durationBase }}ms</span>
      <div class="gc-row__control">
        <!-- 原生 range：m3e 滑杆在 fixed 弹层里锚点缓存脏（值与拖拽轨迹全错），
             控件面板用原生滑杆最稳，accent-color 跟主题。 -->
        <m3e-slider
          v-if="props.open !== false"
          ref="sliderRef"
          min="100"
          max="400"
          step="10"
          labelled
          @pointerdown.capture="onSliderDown"
          @pointermove.capture="onSliderMove"
          @pointerup.capture="onSliderUp"
        >
          <m3e-slider-thumb
            .value="durationBase"
            aria-label="动效基准"
          ></m3e-slider-thumb>
        </m3e-slider>
      </div>
    </div>
    <div class="gc-row gc-row--trailing">
      <KimaButton variant="text" @click="resetAll">重置</KimaButton>
    </div>
  </div>
</template>

<style scoped>
/* 设置行卡片：原 KIMA list 自动成组配方的本地副本。 */
.gc-group {
  display: flex;
  flex-direction: column;
  background: var(--kima-surface-container-high);
  border-radius: 16px;
  overflow: hidden;
}

.gc-row {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
}

.gc-row + .gc-row {
  border-top: 1px solid var(--kima-outline-variant);
}

.gc-row__label {
  font-size: 14px;
  line-height: 20px;
  font-weight: 600;
  color: var(--kima-on-surface);
}

.gc-row--trailing {
  flex-direction: row;
  justify-content: flex-end;
}

/* m3e 滑杆配色桥到 KIMA 主题：不桥的话改种子色滑杆还是 m3e 默认紫。 */
.gc-row m3e-slider {
  --m3e-slider-active-track-color: var(--kima-primary);
  --m3e-slider-inactive-track-color: var(--kima-secondary-container);
  --m3e-slider-thumb-color: var(--kima-primary);
  --m3e-slider-tick-active-color: var(--kima-on-primary);
  --m3e-slider-tick-inactive-color: var(--kima-on-secondary-container);
  --m3e-slider-label-container-color: var(--kima-inverse-surface);
  --m3e-slider-label-color: var(--kima-inverse-on-surface);
}
</style>
