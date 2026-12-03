<!-- 形变演示：设置项「一行 ↔ 展开控件」。
     两态共用同一棵节点树：标题行始终在位，明细内容由显隐契约的 block
     高度通道在行下方连续长出来 / 收回去；只有明细离开排版，标题行不跳位。 -->
<script setup>
import { computed, ref, useId, watch } from "vue";
import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { KimaButton, KimaIcon, KimaMorph, KimaRadioGroup } from "../../index.js";

const expanded = ref(false);
const choice = ref("email");
const saved = ref(false);
const bodyId = useId();
const groupName = `kima-morph-settings-${useId()}`;

const options = [
  { value: "email", label: "邮件" },
  { value: "push", label: "推送" },
  { value: "sms", label: "短信" },
];

const currentLabel = computed(
  () => options.find((option) => option.value === choice.value)?.label ?? "",
);

/* 选项一改，标题行的「当前值」立刻同步；保存态随之失效，
 * 让「保存」始终只对应当前这次选择。 */
watch(choice, () => {
  saved.value = false;
});

function save() {
  saved.value = true;
}
</script>

<template>
  <div class="morph-demo morph-demo--settings">
    <KimaMorph
      v-model:expanded="expanded"
      label="通知方式"
      class="morph-demo__morph"
    >
      <div class="morph-demo__panel">
        <button
          type="button"
          class="morph-demo__row"
          data-morph-toggle
          :aria-controls="bodyId"
        >
          <span class="morph-demo__title">通知方式</span>
          <span class="morph-demo__value" aria-live="polite">{{ currentLabel }}</span>
          <span class="morph-demo__arrow" aria-hidden="true">
            <KimaIcon :icon="ArrowDown01Icon" :size="18" />
          </span>
        </button>

        <div class="morph-demo__body">
          <div
            :id="bodyId"
            class="morph-demo__detail"
            data-morph-when="expanded"
            data-morph-hidden="block"
          >
            <!-- 高度通道：明细内容在行下方原位长出来 / 收回去，
                 0 ↔ 内容高度由显隐契约的 height 过渡连续插值。 -->
            <p class="morph-demo__hint">
              选择通知送达的方式。设备离线时，邮件与短信会暂存到下次上线。
            </p>

            <KimaRadioGroup
              v-model="choice"
              class="morph-demo__options"
              label="通知方式选项"
              :name="groupName"
              :options="options"
            />

            <div class="morph-demo__actions">
              <KimaButton variant="filled" @click="save">保存</KimaButton>
              <span class="morph-demo__status" role="status">{{ saved ? "已保存" : "" }}</span>
            </div>
          </div>
        </div>
      </div>
    </KimaMorph>
  </div>
</template>

<style scoped lang="scss">
.morph-demo--settings {
  /* 设置项是「展开一段表单」，不是弹性控件：高度和箭头必须收在同一点。
   * 默认空间弹簧在 43.75% 处峰值 1.0285，0 ↔ auto 会先长到 220.56 再回落 214；
   * 收起时高度被 0 截断，箭头却继续转到 -5° 才回正，读作「塌到底再回弹」。
   * 换成同族的无过冲曲线，箭头共用 --kima-morph-spring，两条通道逐帧同轨。 */
  --kima-morph-spring: var(--kima-duration-spring) var(--kima-ease-spring);

  width: min(100%, 560px);
  color: var(--kima-color-on-surface);
  font-family: var(--kima-font-family);
}

.morph-demo__morph {
  display: block;
  width: 100%;
}

.morph-demo__panel {
  box-sizing: border-box;
  overflow: clip;
  border-radius: var(--kima-radius-panel);
  background: var(--kima-color-layer-1);
}

/* 标题行：收缩态就是完整的一行；点击整行切换，aria-expanded 由原语写。 */
.morph-demo__row {
  display: flex;
  align-items: center;
  gap: var(--kima-space-2);
  box-sizing: border-box;
  width: 100%;
  min-height: 56px;
  margin: 0;
  padding: var(--kima-space-2-5) var(--kima-space-3) var(--kima-space-2-5) var(--kima-space-4);
  border: 0;
  color: inherit;
  background: transparent;
  font: inherit;
  text-align: start;
  cursor: pointer;
  transition: background-color var(--kima-duration-effects) var(--kima-curve-standard);

  &:hover {
    background: var(--kima-color-wash-hover);
  }

  &:active {
    background: var(--kima-color-wash-active);
  }

  &:focus-visible {
    outline: var(--kima-focus-ring-width) solid var(--kima-color-focus-ring);
    outline-offset: calc(var(--kima-focus-ring-offset) * -1);
  }
}

.morph-demo__title {
  font-size: var(--kima-font-size-body);
  font-weight: var(--kima-font-weight-medium);
  line-height: var(--kima-line-height-tight);
}

.morph-demo__value {
  margin-inline-start: auto;
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-chrome);
  line-height: var(--kima-line-height-tight);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.morph-demo__arrow {
  display: grid;
  flex: none;
  width: var(--kima-control-height-lg);
  height: var(--kima-control-height-lg);
  border-radius: var(--kima-radius-full);
  color: var(--kima-color-on-surface-variant);
  background: var(--kima-color-layer-3);
  place-items: center;
  transition:
    rotate var(--kima-morph-spring),
    color var(--kima-duration-effects) var(--kima-curve-standard),
    background-color var(--kima-duration-effects) var(--kima-curve-standard);
}

.morph-demo__morph[data-morph-expanded="true"] .morph-demo__arrow {
  rotate: 180deg;
  color: var(--kima-color-on-surface);
  background: var(--kima-color-layer-2);
}

/* 卡片裁切层：明细按契约做 0 ←→ auto 的高度过渡，内容不会溢出到卡片外。 */
.morph-demo__body {
  display: block;
  overflow: clip;
}

.morph-demo__detail[data-morph-when] {
  padding: 4px var(--kima-space-4) var(--kima-space-4);
}

.morph-demo__hint {
  margin: 0 0 var(--kima-space-3);
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-label-small);
  line-height: var(--kima-line-height-normal);
}

.morph-demo__options {
  width: 100%;
}

.morph-demo__actions {
  display: flex;
  align-items: center;
  gap: var(--kima-space-3);
  padding-block-start: var(--kima-space-1);
}

.morph-demo__status {
  min-height: 18px;
  color: var(--kima-color-fg-success);
  font-size: var(--kima-font-size-label-small);
  line-height: var(--kima-line-height-normal);
}

@media (prefers-reduced-motion: reduce) {
  .morph-demo__row,
  .morph-demo__arrow {
    transition-duration: 0s;
  }
}
</style>
