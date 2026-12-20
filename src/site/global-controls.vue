<!-- 全局母体值面板（lab 站 chrome）：种子色 / 错误种子色 / 动效基准时长。
     控件直接改 :root 母体变量：种子触发 theme.ts 重算配色；
     基准时长走 calc 派生子变量连续跟随，全组件实时跟。 -->
<script setup lang="ts">
import { ref } from "vue";
import { applyKimaTheme } from "../utils/theme.ts";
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
/* m3e 滑杆是 thumb 独立元素：input 时读原生 range 的值喂标签与母体变量。 */
function onDurationInput(event: Event) {
  const value = (event.target as HTMLInputElement).valueAsNumber;
  if (!Number.isNaN(value)) durationBase.value = value;
}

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
        <!-- 原生 range 画 m3e extra-small 外观：16 粗圆角轨道（活动段 primary /
             未选段 secondary-container，--gc-pos 分界）、4px 竖条拇指、44 高命中区。
             m3e 组件本体在弹层里指针缓存是脏的（值与坐标映射非单调），原生壳最稳。 -->
        <input
          class="gc-range"
          type="range"
          min="100"
          max="400"
          step="10"
          .value="String(durationBase)"
          :style="{ '--gc-pos': `${(durationBase - 100) / 3}%` }"
          @input="onDurationInput"
          @change="applyDuration"
        />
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

/* 原生 range 画 m3e extra-small 外观：全局基线重置给所有 input 剥了 appearance:none，
   轨道拇指自绘；配色跟 KIMA 主题。 */
.gc-range {
  appearance: none;
  width: 100%;
  height: 44px;
  background: transparent;
  accent-color: var(--kima-primary);
}

.gc-range::-webkit-slider-runnable-track {
  height: 16px;
  border-radius: 8px;
  background: linear-gradient(
    to right,
    var(--kima-primary) var(--gc-pos, 33%),
    var(--kima-secondary-container) var(--gc-pos, 33%)
  );
}

.gc-range::-webkit-slider-thumb {
  appearance: none;
  width: 4px;
  height: 44px;
  margin-top: -14px;
  border-radius: 999px;
  background: var(--kima-primary);
}

.gc-range::-moz-range-track {
  height: 16px;
  border-radius: 8px;
  background: var(--kima-secondary-container);
}

.gc-range::-moz-range-progress {
  height: 16px;
  border-radius: 8px;
  background: var(--kima-primary);
}

.gc-range::-moz-range-thumb {
  width: 4px;
  height: 44px;
  border: none;
  border-radius: 999px;
  background: var(--kima-primary);
}
</style>
