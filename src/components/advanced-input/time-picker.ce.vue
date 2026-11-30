<!-- Time Picker 时间选择器：M3E 官方复刻（input 形态）。
     官方几何（TimepickerInputElement + TimepickerElement）：
     双输入字段 96×80、分隔冒号 24px 宽、字段字 display.medium；
     表盘 256px（dial 形态留接口）；12/24 制，AM/PM 可选。
     Web 精简形态：input 双字段 + 冒号分隔，键盘上下调值。
     调用示例：<kima-time-picker v-model="time" label="闹钟" />（time = { hour, minute }） -->
<script setup>
import { computed, ref } from "vue";

const props = defineProps({
  label: {
    type: String,
    default: "",
  },
  // 12 小时制给 AM/PM 切换；24 制只留时/分。
  clock24: Boolean,
  // 最小/最大可选值（{ hour, minute }），缺省不限。
  minTime: {
    type: Object,
    default: null,
  },
  maxTime: {
    type: Object,
    default: null,
  },
});

const model = defineModel({ type: Object, default: () => ({ hour: 8, minute: 30 }) });
const hourField = ref(null);
const minuteField = ref(null);

const hourText = computed({
  get: () => String(model.value.hour ?? 0).padStart(2, "0"),
  set: (raw) => {
    const value = Number.parseInt(raw, 10);
    if (Number.isNaN(value)) return;
    model.value = { ...model.value, hour: Math.max(0, Math.min(props.clock24 ? 23 : 12, value)) };
  },
});
const minuteText = computed({
  get: () => String(model.value.minute ?? 0).padStart(2, "0"),
  set: (raw) => {
    const value = Number.parseInt(raw, 10);
    if (Number.isNaN(value)) return;
    model.value = { ...model.value, minute: Math.max(0, Math.min(59, value)) };
  },
});

const period = computed(() => (model.value.hour ?? 0) >= 12 ? "pm" : "am");
function setPeriod(next) {
  const current = model.value.hour ?? 0;
  const h12 = current % 12 || 12;
  const hour = next === "pm" ? (h12 === 12 ? 12 : h12 + 12) : (h12 === 12 ? 0 : h12);
  model.value = { ...model.value, hour };
}

function bump(field, delta) {
  if (field === "hour") {
    const max = props.clock24 ? 23 : 12;
    const base = model.value.hour ?? 0;
    model.value = { ...model.value, hour: (base + delta + max + 1) % (max + 1) };
  } else {
    const base = model.value.minute ?? 0;
    model.value = { ...model.value, minute: (base + delta + 60) % 60 };
  }
}

function onKey(field, event) {
  if (event.key === "ArrowUp") {
    event.preventDefault();
    bump(field, 1);
  } else if (event.key === "ArrowDown") {
    event.preventDefault();
    bump(field, -1);
  }
}
</script>

<template>
  <div class="kima-time-picker" role="group" :aria-label="label || '时间选择'">
    <input
      ref="hourField"
      v-model="hourText"
      class="kima-time-picker__field"
      type="text"
      inputmode="numeric"
      aria-label="小时"
      @keydown="onKey('hour', $event)"
    />
    <span class="kima-time-picker__separator" aria-hidden="true">:</span>
    <input
      ref="minuteField"
      v-model="minuteText"
      class="kima-time-picker__field"
      type="text"
      inputmode="numeric"
      aria-label="分钟"
      @keydown="onKey('minute', $event)"
    />
    <div v-if="!clock24" class="kima-time-picker__period">
      <button type="button" class="kima-time-picker__period-btn" :class="{ 'kima-time-picker__period-btn--active': period === 'am' }" aria-label="上午" @click="setPeriod('am')">AM</button>
      <button type="button" class="kima-time-picker__period-btn" :class="{ 'kima-time-picker__period-btn--active': period === 'pm' }" aria-label="下午" @click="setPeriod('pm')">PM</button>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

.kima-time-picker {
  display: inline-flex;
  align-items: center;
  gap: var(--kima-space-2);
}

/* 官方 input 字段：96×80、display.medium 字号、圆角 extraSmall→md 档。 */
.kima-time-picker__field {
  box-sizing: border-box;
  width: 96px;
  height: 80px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: var(--kima-outline-width) solid var(--kima-color-input-border);
  border-radius: var(--kima-radius-md);
  background: var(--kima-color-input-bg);
  color: var(--kima-color-on-surface);
  font-family: var(--kima-font-family);
  font-size: var(--kima-font-size-display);
  font-weight: var(--kima-font-weight-medium);
  text-align: center;
  @include kima-state-layer;
  @include kima-focus-ring;

  &:focus-visible {
    border-color: var(--kima-color-input-border-focus, var(--kima-color-outline));
  }
}

/* 官方分隔冒号 24px 宽、与字段同高。 */
.kima-time-picker__separator {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 80px;
  color: var(--kima-color-on-surface);
  font-size: var(--kima-font-size-display);
  font-weight: var(--kima-font-weight-medium);
}

.kima-time-picker__period {
  display: flex;
  flex-direction: column;
  gap: var(--kima-space-1);
  margin-left: var(--kima-space-2);
}

.kima-time-picker__period-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 44px;
  min-height: 36px;
  padding: 0 var(--kima-space-2);
  border: var(--kima-outline-width) solid var(--kima-color-input-border);
  border-radius: var(--kima-radius-md);
  background: transparent;
  color: var(--kima-color-on-surface-variant);
  font-family: var(--kima-font-family);
  font-size: var(--kima-font-size-label-medium);
  font-weight: var(--kima-font-weight-medium);
  cursor: pointer;
  @include kima-focus-ring;

  &.kima-time-picker__period-btn--active {
    background: var(--kima-color-accent-secondary);
    border-color: transparent;
    color: var(--kima-color-on-accent-secondary);
  }
}
</style>
