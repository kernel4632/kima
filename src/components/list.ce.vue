<script setup lang="ts">
/* list 容器：本体根节点，5 槽 + 背景色。 */
withDefaults(defineProps<{
  background?: string;
}>(), {
  background: "var(--kima-surface-container)",
});
</script>

<template>
  <div class="kima-list" :style="{ background }">
    <div
      v-if="$slots.left || $slots.head || $slots.body || $slots.right"
      class="kima-list__top"
    >
      <span v-if="$slots.left" class="kima-list__left">
        <slot name="left"></slot>
      </span>
      <span v-if="$slots.head || $slots.body" class="kima-list__center">
        <span v-if="$slots.head" class="kima-list__head">
          <slot name="head"></slot>
        </span>
        <span v-if="$slots.body" class="kima-list__body">
          <slot name="body"></slot>
        </span>
      </span>
      <span v-if="$slots.right" class="kima-list__right">
        <slot name="right"></slot>
      </span>
    </div>
    <div v-if="$slots.bottom" class="kima-list__bottom">
      <slot name="bottom"></slot>
    </div>
  </div>
</template>

<style scoped>
.kima-list {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  height: auto;
  padding: 8px 16px;
  border-radius: 4px;
  gap: 12px;
}

.kima-list__top {
  display: flex;
  align-items: center;
  width: 100%;
  height: auto;
  gap: 16px;
}

.kima-list__left {
  display: flex;
  align-items: center;
}

.kima-list__center {
  display: flex;
  flex-direction: column;
}

.kima-list__right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex: 1 1 auto;
}

.kima-list__bottom {
  display: flex;
  align-items: center;
  width: 100%;
  height: auto;
}
</style>