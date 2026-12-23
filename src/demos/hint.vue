<!-- hint 展示位：前四个 text 属性给纯文字悬停气泡（只读 tooltip 手感），最后点击触发
     弹菜单面（原 popover 手感：外点/Esc 关、radio 选中即收）。 -->
<script setup lang="ts">
import { ref, watch } from "vue";
import KimaHint from "../components/hint.ce.vue";
import KimaButton from "../components/button.ce.vue";
import KimaListGroup from "../components/list-group.ce.vue";
import KimaList from "../components/list.ce.vue";
import KimaChoice from "../components/choice.ce.vue";
import KimaIcon from "../components/icon.ce.vue";

const menuOpen = ref(false);
const modelA = ref(true);
const modelB = ref(false);
const keepHistory = ref(true);
const deleteRow = ref(false);

/* 激活语义归宿主：radio 选中即收面板（多选 checkbox 不收）。 */
watch([modelA, modelB], () => (menuOpen.value = false));
</script>

<template>
  <div class="hint-demo">
    <KimaHint text="保存当前修改">
      <KimaButton variant="filled">保存</KimaButton>
    </KimaHint>
    <KimaHint text="上方" placement="top">
      <KimaButton variant="tonal">上方</KimaButton>
    </KimaHint>
    <KimaHint text="左侧" placement="left">
      <KimaButton variant="outlined">左侧</KimaButton>
    </KimaHint>
    <KimaHint text="右侧" placement="right">
      <KimaButton variant="text">右侧</KimaButton>
    </KimaHint>
    <KimaHint
      trigger="click"
      v-model:open="menuOpen"
      radius="18"
      padding="6"
      background="var(--kima-surface-container-low)"
    >
      <KimaButton variant="text">
        <template #icon><KimaIcon icon="hugeicons:more" :size="20" /></template>
        更多操作
      </KimaButton>
      <template #content>
        <KimaListGroup title="模型">
          <KimaChoice variant="tabs" direction="vertical" type="radio" name="demo-hint" width="fill" background="transparent" v-model="modelA"><template #icon><KimaIcon icon="hugeicons:chart" :size="24" /></template>模型 A</KimaChoice>
          <KimaChoice variant="tabs" direction="vertical" type="radio" name="demo-hint" width="fill" background="transparent" v-model="modelB"><template #icon><KimaIcon icon="hugeicons:chart" :size="24" /></template>模型 B</KimaChoice>
        </KimaListGroup>

        <KimaListGroup title="操作">
          <KimaChoice variant="tabs" direction="vertical" type="checkbox" width="fill" background="transparent" v-model="keepHistory"><template #icon><KimaIcon icon="hugeicons:archive-01" :size="24" /></template>保留历史</KimaChoice>
          <KimaChoice variant="tabs" direction="vertical" type="checkbox" width="fill" background="transparent" class="hint-demo__danger" v-model="deleteRow"><template #icon><KimaIcon icon="hugeicons:multiplication-sign" :size="24" /></template>删除服务</KimaChoice>
        </KimaListGroup>

        <KimaListGroup title="动作">
          <KimaList background="transparent">
            <template #head>
              <KimaButton variant="text" class="hint-demo__action" @click="menuOpen = false">重复</KimaButton>
            </template>
          </KimaList>
          <KimaList background="transparent">
            <template #head>
              <KimaButton variant="text" class="hint-demo__action" @click="menuOpen = false">移动</KimaButton>
            </template>
          </KimaList>
        </KimaListGroup>
      </template>
    </KimaHint>
  </div>
</template>

<style scoped>
.hint-demo {
  display: flex;
  align-items: center;
  gap: 12px;
}

/* 破坏性行：红字语义，与 button 的 danger 同源；挂在 choice 根上，未选标签继承。 */
.hint-demo__danger {
  color: var(--kima-error);
}

/* 动作行：按钮条目独占一行，文字左对齐跟菜单行观感一致。 */
.hint-demo__action {
  width: 100%;
  justify-content: flex-start;
}
</style>
