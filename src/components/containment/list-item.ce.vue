<!-- List Item 列表项：M3E 官方复刻。
     官方几何（ListItemElement）：
     单行 56 / 两行 72 / 三行 88（one/two/three-line-height）；上下 padding 4（one/two）、12（three）；
     左右 padding 8；leading/trailing 列 min 48；列间距 8；
     hover 圆角 medium(12)、focus large(16)；字 body.large，副文本 body.medium。
     调用示例：<kima-list-item v-model="sel" value="a" label="标题" supporting="副文本"><template #leading>…</template><template #trailing>…</template></kima-list-item> -->
<script setup>
import { computed, ref, useAttrs } from "vue";
import { useRipple } from "../../utils/ripple.js";

defineOptions({ inheritAttrs: false });

const props = defineProps({
  value: {
    type: [String, Number],
    default: "",
  },
  // 主内容（也用默认插槽）。
  label: {
    type: String,
    default: "",
  },
  supporting: {
    type: String,
    default: "",
  },
  disabled: Boolean,
  // 是否可选中（进入 v-model 单选组）。
  selectable: Boolean,
});

const attrs = useAttrs();
const root = ref(null);
useRipple(root);

const model = defineModel({ type: [String, Number, null], default: null });
const lineCount = computed(() => (props.supporting ? 2 : 1));
const isSelected = computed(() => props.selectable && model.value === props.value);

function activate() {
  if (props.disabled) return;
  if (props.selectable) model.value = props.value;
}
</script>

<template>
  <div
    ref="root"
    role="listitem"
    class="kima-list-item"
    :class="[`kima-list-item--${lineCount}-line`, { 'kima-list-item--selected': isSelected, 'kima-list-item--disabled': disabled }]"
    :aria-selected="isSelected || undefined"
    :aria-disabled="disabled || undefined"
    v-bind="attrs"
    @click="activate"
  >
    <div class="kima-list-item__leading"><slot name="leading" /></div>
    <div class="kima-list-item__content">
      <slot>
        <span class="kima-list-item__headline">{{ label }}</span>
      </slot>
      <span v-if="supporting" class="kima-list-item__supporting">{{ supporting }}</span>
    </div>
    <div class="kima-list-item__trailing"><slot name="trailing" /></div>
  </div>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

.kima-list-item {
  @include kima-block-host;
  display: flex;
  align-items: center;
  column-gap: var(--kima-space-2);
  padding: var(--kima-space-1) var(--kima-space-2);
  box-sizing: border-box;
  min-height: 56px;
  color: var(--kima-color-on-surface);
  background: transparent;
  border-radius: var(--kima-radius-md);
  cursor: pointer;
  user-select: none;
  @include kima-state-layer;
  @include kima-focus-ring;
  @include kima-ripple-host;
  transition: border-radius var(--kima-duration-base) var(--kima-curve-standard);
}

/* 官方两行 72。 */
.kima-list-item--2-line {
  min-height: 72px;
  align-items: center;
}

/* 官方三行 88、上下 padding 12、顶对齐。 */
.kima-list-item--3-line {
  min-height: 88px;
  padding-block: var(--kima-space-3);
  align-items: flex-start;
}

.kima-list-item--disabled {
  opacity: var(--kima-opacity-disabled);
  cursor: not-allowed;
}

.kima-list-item--selected {
  background: var(--kima-color-accent-secondary);
  color: var(--kima-color-on-accent-secondary);
}

.kima-list-item__leading,
.kima-list-item__trailing {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  min-width: 48px;
  color: var(--kima-color-on-surface-variant);
}

.kima-list-item__content {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--kima-space-1);
}

.kima-list-item__headline {
  font-size: var(--kima-font-size-body-large);
  line-height: 1.5;
  overflow: hidden;
  text-overflow: ellipsis;
}

.kima-list-item__supporting {
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-body-medium);
  line-height: 1.45;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
