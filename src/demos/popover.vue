<!-- popover 展示位：弹层只弹出/开关/外点关闭，面板内容全归宿主——
      分组壳用 list-group（title 组头 + 连排卡）；选择行用 choice tabs 竖排（整行胶囊、
      图标在胶囊里、选中换底）；radio 选中即收面板（宿主 watch 模型），checkbox 多选不收；
      动作行用 list（background=transparent 去底）包文字按钮，点了收。 -->
<script setup lang="ts">
import { ref, watch } from "vue";
import KimaPopover from "../components/popover.ce.vue";
import KimaListGroup from "../components/list-group.ce.vue";
import KimaList from "../components/list.ce.vue";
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
      <KimaListGroup title="模型">
        <KimaChoice variant="tabs" direction="vertical" type="radio" name="demo-popover" width="fill" background="transparent" v-model="modelA"><template #icon><KimaIcon icon="hugeicons:chart" :size="24" /></template>模型 A</KimaChoice>
        <KimaChoice variant="tabs" direction="vertical" type="radio" name="demo-popover" width="fill" background="transparent" v-model="modelB"><template #icon><KimaIcon icon="hugeicons:chart" :size="24" /></template>模型 B</KimaChoice>
      </KimaListGroup>

      <KimaListGroup title="操作">
        <KimaChoice variant="tabs" direction="vertical" type="checkbox" width="fill" background="transparent" v-model="keepHistory"><template #icon><KimaIcon icon="hugeicons:archive-01" :size="24" /></template>保留历史</KimaChoice>
        <KimaChoice variant="tabs" direction="vertical" type="checkbox" width="fill" background="transparent" class="popover-demo__danger" v-model="deleteRow"><template #icon><KimaIcon icon="hugeicons:multiplication-sign" :size="24" /></template>删除服务</KimaChoice>
      </KimaListGroup>

      <KimaListGroup title="动作">
        <KimaList background="transparent">
          <template #head>
            <KimaButton variant="text" class="popover-demo__action" @click="open = false">重复</KimaButton>
          </template>
        </KimaList>
        <KimaList background="transparent">
          <template #head>
            <KimaButton variant="text" class="popover-demo__action" @click="open = false">移动</KimaButton>
          </template>
        </KimaList>
      </KimaListGroup>
    </KimaPopover>
  </div>
</template>

<style scoped>
.popover-demo {
  display: flex;
}

/* 破坏性行：红字语义，与 button 的 danger 同源；挂在 choice 根上，未选标签继承。 */
.popover-demo__danger {
  color: var(--kima-error);
}

/* 动作行：按钮条目独占一行，文字左对齐跟菜单行观感一致。 */
.popover-demo__action {
  width: 100%;
  justify-content: flex-start;
}
</style>