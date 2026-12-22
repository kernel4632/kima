<!-- 列表项：本体根容器包一行 5 槽 + 底部槽；空槽 v-if 不渲染、不占 gap。
     槽位 doc：
       #left   左槽，通用（默认图标，可塞任意内容）
       #head   标题（主文本）
       #body   标题下方补充内容：url、chips、混排都行，随数据变
       #right  右槽：小控件、图标、箭头（右对齐）
       #bottom 底部槽：占满整行宽，独立于上面一行
     属性 doc：background 背景色（默认 var(--kima-surface-container)）。 -->
<script setup lang="ts">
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
/* ---- 本体容器：竖排（上行 + 底部槽），内边距 8/16、内圆角 4、上下间距 12 ---- */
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

/* ---- 上容器：左/中/右横排、垂直居中、间距 16 ---- */
.kima-list__top {
  display: flex;
  align-items: center;
  width: 100%;
  height: auto;
  gap: 16px;
}

/* ---- 左槽：居中包内容 ---- */
.kima-list__left {
  display: flex;
  align-items: center;
}

/* ---- 中容器：竖排堆头/身 ---- */
.kima-list__center {
  display: flex;
  flex-direction: column;
}

/* ---- 右槽：吃剩余宽、内容右对齐 ---- */
.kima-list__right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex: 1 1 auto;
}

/* ---- 底部容器：占满宽、居中 ---- */
.kima-list__bottom {
  display: flex;
  align-items: center;
  width: 100%;
  height: auto;
}
</style>