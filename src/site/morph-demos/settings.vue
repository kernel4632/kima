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
/* 每次保存换一个 key：反馈文字重新进场并重新计时，
 * 上次的停留计时不会把这次刚出现的「已保存」提前收走。 */
const savedTick = ref(0);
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
  savedTick.value += 1;
}

/* 停留时长交给 CSS 动画，不在 JS 里挂 timer。动画结束（animationend）时才撤下反馈；
 * 用户中途改选项则直接 saved=false，走 <Transition> 的淡出，不会硬切。
 * 这里只认事件源：scoped 样式会给 keyframes 改名，按名字判断会漏掉。 */
function finishSaved(event) {
  if (event.target !== event.currentTarget) return;
  saved.value = false;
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
          <!-- 当前值三态叠在同一格里交叉淡入淡出：宽度取最长标签，切换时箭头不被推着走。
               可见层对读屏隐藏，由后面稳定存在的 live region 播报当前值。 -->
          <span class="morph-demo__value" aria-hidden="true">
            <span
              v-for="option in options"
              :key="option.value"
              class="morph-demo__value-label"
              :class="{ 'morph-demo__value-label--current': option.value === choice }"
            >{{ option.label }}</span>
          </span>
          <span class="morph-demo__value-live" aria-live="polite" aria-atomic="true">{{ currentLabel }}</span>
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
                 0 ↔ 内容高度由显隐契约的 height 过渡连续插值。
                 内容必须收在单一容器里：block 通道默认拿第一个元素子节点当自然高来源，
                 直接摊开的话第一项（提示文字）会被误当成整块高度，涟漪/状态文字一插节点
                 就会把明细错误地收一下。 -->
            <div class="morph-demo__detail-inner">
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
                <span class="morph-demo__status" role="status">
                  <Transition name="morph-demo-status" mode="out-in">
                    <span v-if="saved" :key="savedTick" class="morph-demo__status-text">已保存</span>
                  </Transition>
                  <!-- 停留计时器：零尺寸、不可见，只负责在停留结束时派发 animationend。
                       用 CSS 动画当时钟，不引入 setTimeout。 -->
                  <span
                    v-if="saved"
                    :key="`hold-${savedTick}`"
                    class="morph-demo__status-hold"
                    aria-hidden="true"
                    @animationend="finishSaved"
                  ></span>
                </span>
              </div>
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
  position: relative;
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
  display: inline-grid;
  justify-items: end;
  margin-inline-start: auto;
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-chrome);
  line-height: var(--kima-line-height-tight);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* 三态常驻同一格：容器宽度取最长标签，透明度在这一格内交叉。
 * 不重建节点、不改宽度，所以右侧箭头不会被文案切换推着走。 */
.morph-demo__value-label {
  grid-area: 1 / 1;
  opacity: 0;
  transition: opacity var(--kima-duration-base) var(--kima-curve-standard);
}

.morph-demo__value-label--current {
  opacity: 1;
}

/* live region 留在无障碍树里，视觉上不占位。 */
.morph-demo__value-live {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  border: 0;
  clip-path: inset(50%);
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
  padding: 0 var(--kima-space-4);
}

/* block 通道的自然高来源只能有一个：明细的全部内容收进这里，
 * 内部涟漪/状态文字增删不会改变这块容器的高度，也就不会触发多余的高度补间。
 * 上下内衬也放在这里：外层 padding 会在 0 ↔ auto 展开途中从 0 开始过渡，
 * 若把自然高算在外层的过渡值上，展开后的第一次内容变更会先缩一下再长回来。 */
.morph-demo__detail-inner {
  display: block;
  min-width: 0;
  padding-block: 4px var(--kima-space-4);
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
  position: relative;
  display: inline-flex;
  align-items: center;
  min-height: 18px;
  overflow: clip;
  color: var(--kima-color-fg-success);
  font-size: var(--kima-font-size-label-small);
  line-height: var(--kima-line-height-normal);
  white-space: nowrap;
}

.morph-demo__status-text {
  display: inline-block;
}

/* 反馈进场 180ms、退场 120ms；停留本身由下面零尺寸的时钟动画决定。
 * 两个方向都从当前透明度接上，选项中途变化也不会硬切。 */
.morph-demo-status-enter-active {
  transition:
    opacity var(--kima-duration-base) var(--kima-curve-standard),
    translate var(--kima-duration-base) var(--kima-curve-standard);
}

.morph-demo-status-leave-active {
  transition:
    opacity var(--kima-duration-fast) var(--kima-curve-standard),
    translate var(--kima-duration-fast) var(--kima-curve-standard);
}

.morph-demo-status-enter-from {
  opacity: 0;
  translate: 0 3px;
}

.morph-demo-status-leave-to {
  opacity: 0;
  translate: 0 -2px;
}

/* 停留计时器：不占排版、不可见；动画结束事件就是「停留结束」。
 * 1800ms 含进场时间，视觉上停留约 1.6s。 */
.morph-demo__status-hold {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
  animation: kima-saved-hold 1800ms linear both;
}

@keyframes kima-saved-hold {
  from,
  to {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .morph-demo__row,
  .morph-demo__arrow,
  .morph-demo__value-label,
  .morph-demo-status-enter-active,
  .morph-demo-status-leave-active {
    transition-duration: 0s;
  }

  /* 无位移也要留出可读的停留时间；时钟仍由动画结束事件负责。 */
  .morph-demo__status-hold {
    animation-duration: 1200ms;
  }
}
</style>
