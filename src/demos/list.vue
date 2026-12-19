<!-- list 展示位：设置页两块分组——单行组与多行组，行叠成卡片、组间留距，右箭头表示可进入下一级。 -->
<script setup lang="ts">
import KimaList from "../components/list.ce.vue";
</script>

<template>
  <div class="list-demo">
    <section class="list-demo__group">
      <h4>通用设置</h4>
      <div class="list-demo__card kima-list-card">
        <KimaList icon="hugeicons:settings-01" label="通用" supporting="主题、强调色、界面偏好和工具过程" arrow />
      </div>
    </section>

    <section class="list-demo__group">
      <h4>模型与服务</h4>
      <div class="list-demo__card kima-list-card">
        <KimaList icon="hugeicons:globe" label="模型供应商" supporting="连接模型服务并管理可用模型" arrow style="--kima-list-icon-bg:color-mix(in srgb, #4f6bed 16%, transparent);--kima-list-icon-color:#4f6bed" />
        <KimaList icon="hugeicons:ai-magic" label="模型" supporting="默认模型和任务分工" arrow style="--kima-list-icon-bg:color-mix(in srgb, #4f6bed 16%, transparent);--kima-list-icon-color:#4f6bed" />
        <KimaList icon="hugeicons:file-link" label="上下文" supporting="自动压缩阈值、保留原文和上下文用量" arrow style="--kima-list-icon-bg:color-mix(in srgb, #2e9e5b 16%, transparent);--kima-list-icon-color:#2e9e5b" />
        <KimaList icon="hugeicons:image-01" label="图片" supporting="工具返回图片的压缩尺寸和大小" arrow style="--kima-list-icon-bg:color-mix(in srgb, #2e9e5b 16%, transparent);--kima-list-icon-color:#2e9e5b" />
        <KimaList icon="hugeicons:file-edit" label="系统提示词" supporting="设置全局助手行为和回复风格" arrow style="--kima-list-icon-bg:color-mix(in srgb, #2e9e5b 16%, transparent);--kima-list-icon-color:#2e9e5b" />
        <KimaList icon="hugeicons:link-01" label="MCP 服务" supporting="连接外部工具和数据服务" arrow style="--kima-list-icon-bg:color-mix(in srgb, #2e9e5b 16%, transparent);--kima-list-icon-color:#2e9e5b" />
      </div>
    </section>
  </div>
</template>

<style scoped lang="scss">
.list-demo {
  display: flex;
  flex-direction: column;
  gap: 24px;
  width: 100%;
}

.list-demo__group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.list-demo__group h4 {
  margin: 0;
  color: var(--kima-on-surface-variant);
  font-size: 12px;
  font-weight: 600;
}

/* 行容器 = 连续卡片：底色与首尾圆角归它（组件的 .kima-list-card 规则）；行之间无缝无分隔线。 */
.list-demo__card {
  display: flex;
  flex-direction: column;
}
</style>