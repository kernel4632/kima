<!-- popover 展示位：弹层只弹出/开关/外点关闭，面板内容全归宿主——
     分组标题 = 原生 h3 + 配方（小字加重，见样式段）+ radio 条目行（宿主 watch 模型收面板、
     方向键漫游、选中行垫胶囊）+ 分隔线（demo 本地 1px 线，宿主用 m3e-divider） + 多选 checkbox 条目（宿主不接关闭语义、
     保持展开）+ 破坏性红字行 + 动作按钮行（宿主 @click 收）。 -->
<script setup lang="ts">
import { ref, watch } from "vue";
import KimaPopover from "../components/popover.ce.vue";
import KimaChoice from "../components/choice.ce.vue";
import KimaIcon from "../components/icon.ce.vue";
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
      <h3 class="popover-demo__group">模型</h3>
      <KimaChoice variant="tabs" direction="vertical" type="radio" name="demo-popover" width="fill" v-model="modelA"><template #icon><KimaIcon icon="hugeicons:chart" :size="24" /></template>模型 A</KimaChoice>
      <KimaChoice variant="tabs" direction="vertical" type="radio" name="demo-popover" width="fill" v-model="modelB"><template #icon><KimaIcon icon="hugeicons:chart" :size="24" /></template>模型 B</KimaChoice>
      <div class="popover-demo__divider" role="separator"></div>
      <h3 class="popover-demo__group">操作</h3>
      <KimaChoice variant="tabs" direction="vertical" type="checkbox" width="fill" v-model="keepHistory"><template #icon><KimaIcon icon="hugeicons:archive-01" :size="24" /></template>保留历史</KimaChoice>
      <KimaChoice variant="tabs" direction="vertical" type="checkbox" width="fill" class="popover-demo__danger" v-model="deleteRow"><template #icon><KimaIcon icon="hugeicons:multiplication-sign" :size="24" /></template>删除服务</KimaChoice>
      <div class="popover-demo__divider" role="separator"></div>
      <h3 class="popover-demo__group">动作</h3>
      <KimaButton variant="text" class="popover-demo__action" @click="open = false">重复</KimaButton>
      <KimaButton variant="text" class="popover-demo__action" @click="open = false">移动</KimaButton>
    </KimaPopover>
  </div>
</template>

<style scoped lang="scss">
.popover-demo {
  display: flex;
}

/* 分组标题配方：原生 h3 + 小字加重（12/600 on-surface-variant），宿主抄这份 recipe。 */
.popover-demo__group {
  box-sizing: border-box;
  margin: 0;
  padding: 6px 12px 2px;
  font-size: 12px;
  font-weight: 600;
  color: var(--kima-on-surface-variant);
}

/* 分隔线：原 KIMA divider 的配方（1px outline-variant），KIMA 删组件后 demo 本地留一份。 */
.popover-demo__divider {
  height: 1px;
  background: var(--kima-outline-variant);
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
