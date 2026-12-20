<!-- popover 展示位：弹层只弹出/开关/外点关闭，面板内容全归宿主——
     分组标题 + radio 条目行（宿主 watch 模型收面板、方向键漫游、选中行垫胶囊）+ 分隔线 +
     多选 checkbox 条目（宿主不接关闭语义、保持展开）+ 破坏性红字行 + 动作按钮行（宿主 @click 收）。 -->
<script setup lang="ts">
import { ref, watch } from "vue";
import KimaPopover from "../components/popover.ce.vue";
import KimaChoice from "../components/choice.ce.vue";
import KimaButton from "../components/button.ce.vue";

const open = ref(false);
const modelA = ref(true);
const modelB = ref(false);
const keepHistory = ref(true);
const deleteRow = ref(false);

/* 激活语义归宿主：radio 选中即收面板（多选 checkbox 不收）。 */
watch([modelA, modelB], () => (open.value = false));
</script>

<template>
  <div class="popover-demo">
    <KimaPopover v-model:open="open" label="更多操作">
      <div class="popover-demo__group">模型</div>
      <KimaChoice variant="tabs" direction="vertical" type="radio" name="demo-popover" icon="hugeicons:chart" v-model="modelA">模型 A</KimaChoice>
      <KimaChoice variant="tabs" direction="vertical" type="radio" name="demo-popover" icon="hugeicons:chart" v-model="modelB">模型 B</KimaChoice>
      <div class="popover-demo__divider" />
      <div class="popover-demo__group">操作</div>
      <KimaChoice variant="tabs" direction="vertical" type="checkbox" icon="hugeicons:archive-01" v-model="keepHistory">保留历史</KimaChoice>
      <KimaChoice variant="tabs" direction="vertical" type="checkbox" icon="hugeicons:multiplication-sign" class="popover-demo__danger" v-model="deleteRow">删除服务</KimaChoice>
      <div class="popover-demo__divider" />
      <div class="popover-demo__group">动作</div>
      <KimaButton variant="text" class="popover-demo__action" @click="open = false">重复</KimaButton>
      <KimaButton variant="text" class="popover-demo__action" @click="open = false">移动</KimaButton>
    </KimaPopover>
  </div>
</template>

<style scoped lang="scss">
.popover-demo {
  display: flex;
}

/* 分组标题行：小字加重，与条目行拉开层级。 */
.popover-demo__group {
  padding: 6px 12px 2px;
  font-size: 12px;
  font-weight: 600;
  color: var(--kima-on-surface-variant);
}

.popover-demo__divider {
  height: 1px;
  margin: 6px 8px;
  background: color-mix(in srgb, var(--kima-on-surface) 12%, transparent);
}

/* 破坏性行：红字语义，与 button 的 danger 同源。 */
.popover-demo__danger {
  color: var(--kima-error);
}

/* 动作行：按钮条目独占一行，文字左对齐跟菜单行观感一致。 */
.popover-demo__action {
  width: 100%;
  justify-content: flex-start;
}
</style>
