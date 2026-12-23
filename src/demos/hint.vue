<!-- hint 展示位：前四个 text 属性给纯文字（只读 tooltip 手感），最后五个 content 插槽
     塞操作组件（hovercard 手感：鼠标移进气泡不收面板）。 -->
<script setup lang="ts">
import KimaHint from "../components/hint.ce.vue";
import KimaButton from "../components/button.ce.vue";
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
    <KimaHint placement="bottom">
      <KimaButton variant="filled">批量</KimaButton>
      <template #content>
        <div class="hint-demo__actions">
          <KimaButton variant="text">全选</KimaButton>
          <KimaButton variant="text">删除</KimaButton>
        </div>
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

/* 可交互气泡里的动作按钮：深色底上文字按钮换浅色字，跟气泡底色配。 */
.hint-demo__actions {
  display: flex;
  gap: 4px;
}

.hint-demo__actions :deep(.kima-button) {
  color: var(--kima-inverse-on-surface);
}
</style>
