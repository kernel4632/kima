<!-- Top App Bar 顶部应用栏：M3E 官方复刻。
     官方几何（AppBarSize + TOP_BAR_SIZES + AppBarToken）：
     small 64 / medium 112 / large 152；标题字号 22/24/28；
     small 档标题与图标同行，medium+ 档标题落底部独占一行；
     容器色 surface（滚动后 surfaceContainer），左右 padding 4px（space50）。
     调用示例：<kima-top-app-bar size="small" title="标题" subtitle="副标题"><template #leading>…</template><template #trailing>…</template></kima-top-app-bar> -->
<script setup>
import { computed, useSlots } from "vue";

const props = defineProps({
  // M3E AppBarSize: small(64) | medium(112) | large(152)。
  size: {
    type: String,
    default: "small",
  },
  title: {
    type: String,
    default: "",
  },
  subtitle: {
    type: String,
    default: "",
  },
});

const slots = useSlots();
const barSize = computed(() => ["small", "medium", "large"].includes(props.size) ? props.size : "small");
const hasLeading = computed(() => !!slots.leading);
const hasTrailing = computed(() => !!slots.trailing);
</script>

<template>
  <header class="kima-top-app-bar" :class="`kima-top-app-bar--${barSize}`">
    <div class="kima-top-app-bar__row">
      <div class="kima-top-app-bar__leading"><slot name="leading" /></div>
      <div v-if="barSize === 'small'" class="kima-top-app-bar__heading kima-top-app-bar__heading--inline">
        <span class="kima-top-app-bar__title">{{ title }}</span>
        <span v-if="subtitle" class="kima-top-app-bar__subtitle">{{ subtitle }}</span>
      </div>
      <div class="kima-top-app-bar__spacer" />
      <div class="kima-top-app-bar__trailing"><slot name="trailing" /></div>
    </div>
    <div v-if="barSize !== 'small'" class="kima-top-app-bar__heading kima-top-app-bar__heading--stacked">
      <span class="kima-top-app-bar__title">{{ title }}</span>
      <span v-if="subtitle" class="kima-top-app-bar__subtitle">{{ subtitle }}</span>
    </div>
  </header>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

.kima-top-app-bar {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  padding: 0 var(--kima-space-1);
  background: var(--kima-color-surface);
  color: var(--kima-color-on-surface);
  border-radius: 0;
  @include kima-block-host;
}

.kima-top-app-bar__row {
  display: flex;
  align-items: center;
  gap: var(--kima-space-1);
  min-height: 64px;
}

.kima-top-app-bar__leading,
.kima-top-app-bar__trailing {
  display: flex;
  align-items: center;
  flex: none;
  min-width: 48px;
}

.kima-top-app-bar__spacer {
  flex: 1 1 auto;
}

.kima-top-app-bar__heading {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.kima-top-app-bar__heading--inline {
  flex: 1 1 auto;
  gap: 0;
}

.kima-top-app-bar__heading--stacked {
  padding: 0 var(--kima-space-4) var(--kima-space-4);
  margin-top: calc(-1 * var(--kima-space-2));
}

.kima-top-app-bar__title {
  font-size: var(--kima-font-size-title-medium);
  font-weight: var(--kima-font-weight-medium);
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.kima-top-app-bar__subtitle {
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-chrome);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.kima-top-app-bar--medium {
  .kima-top-app-bar__row { min-height: 64px; }
  .kima-top-app-bar__heading--stacked {
    padding-bottom: var(--kima-space-6);
    .kima-top-app-bar__title { font-size: var(--kima-font-size-title-medium); }
  }
}

.kima-top-app-bar--large {
  .kima-top-app-bar__row { min-height: 64px; }
  .kima-top-app-bar__heading--stacked {
    padding-bottom: var(--kima-space-8);
    .kima-top-app-bar__title { font-size: var(--kima-font-size-display); }
  }
}
</style>
