<!-- dialog 展示位：两个触发按钮——确认对话框（图标 + 标题 + 正文 + 取消/确定）与
     添加供应商选择弹窗（标题 + 说明 + 列表正文，右上角 × 关闭、无底部按钮）。 -->
<script setup lang="ts">
import { ref } from "vue";
import KimaDialog from "../components/dialog.ce.vue";
import KimaButton from "../components/button.ce.vue";
import KimaList from "../components/list.ce.vue";

const confirmOpen = ref(false);
const pickerOpen = ref(false);
</script>

<template>
  <div class="dialog-demo">
    <div class="dialog-demo__triggers">
      <KimaButton variant="tonal" @click="confirmOpen = true">确认对话框</KimaButton>
      <KimaButton variant="filled" @click="pickerOpen = true">添加供应商</KimaButton>
    </div>

    <KimaDialog
      v-model:open="confirmOpen"
      :closable="false"
      icon="hugeicons:information-circle"
      label="确认"
      supporting="此操作无法撤销，确定继续吗？"
    />

    <KimaDialog
      v-model:open="pickerOpen"
      label="添加供应商"
      supporting="选择模型服务使用的接口类型"
      :width="440"
    >
      <div class="kima-list-card dialog-demo__list">
        <KimaList icon="hugeicons:globe" label="OpenAI 兼容" supporting="OpenAI、DeepSeek 和兼容服务" arrow tone="var(--kima-accent-blue)" @click="pickerOpen = false" />
        <KimaList icon="hugeicons:globe" label="OpenAI Responses" supporting="使用 Responses 接口的服务" arrow tone="var(--kima-accent-blue)" @click="pickerOpen = false" />
        <KimaList icon="hugeicons:globe" label="Anthropic" supporting="Claude 和兼容服务" arrow tone="var(--kima-accent-green)" @click="pickerOpen = false" />
        <KimaList icon="hugeicons:globe" label="Google Gemini" supporting="Google Gemini 原生接口" arrow tone="var(--kima-accent-green)" @click="pickerOpen = false" />
      </div>
      <template #actions><span /></template>
    </KimaDialog>
  </div>
</template>

<style scoped lang="scss">
.dialog-demo {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 16px;
}

.dialog-demo__triggers {
  display: flex;
  gap: 12px;
}

/* 弹窗里的列表卡片比弹窗底色高一档，行才浮得出来。 */
.dialog-demo__list.kima-list-card {
  background: var(--kima-surface-container-highest);
}
</style>