<!-- list 展示位：设置页三块分组——单行组、多行组、设置行组（行 + 行下全宽控件：
      滑杆 / 芯片组 / textarea）；行容器 kima-list-card 拼连续卡片，
      图标块颜色走主题种子派生角色（primary / accent-blue / accent-green）。 -->
<script setup lang="ts">
import { ref } from "vue";
import KimaList from "../components/list.ce.vue";
import KimaSlider from "../components/slider.ce.vue";
import KimaChoice from "../components/choice.ce.vue";
import KimaInput from "../components/input.ce.vue";

const temp = ref(40);
const fmtJson = ref(true);
const fmtMd = ref(false);
const fmtText = ref(false);
const prompt = ref("");
</script>

<template>
  <div class="list-demo">
    <section class="list-demo__group">
      <h4>通用设置</h4>
      <div class="kima-list-card">
        <KimaList icon="hugeicons:settings-01" label="通用" supporting="主题、强调色、界面偏好和工具过程" arrow tone="var(--kima-primary)" @click="() => {}" />
      </div>
    </section>

    <section class="list-demo__group">
      <h4>模型与服务</h4>
      <div class="kima-list-card">
        <KimaList icon="hugeicons:globe" label="模型供应商" supporting="连接模型服务并管理可用模型" arrow tone="var(--kima-accent-blue)" />
        <KimaList icon="hugeicons:ai-magic" label="模型" supporting="默认模型和任务分工" arrow tone="var(--kima-accent-blue)" />
        <KimaList icon="hugeicons:file-link" label="上下文" supporting="自动压缩阈值、保留原文和上下文用量" arrow tone="var(--kima-accent-green)" />
        <KimaList icon="hugeicons:image-01" label="图片" supporting="工具返回图片的压缩尺寸和大小" arrow tone="var(--kima-accent-green)" />
        <KimaList icon="hugeicons:file-edit" label="系统提示词" supporting="设置全局助手行为和回复风格" arrow tone="var(--kima-accent-green)" />
        <KimaList icon="hugeicons:link-01" label="MCP 服务" supporting="连接外部工具和数据服务" arrow tone="var(--kima-accent-green)" />
      </div>
    </section>

    <section class="list-demo__group">
      <h4>设置行 · 行 + 行下控件</h4>
      <div class="kima-list-card">
        <KimaList icon="hugeicons:chart" label="采样温度" supporting="越低越稳、越高越发散" tone="var(--kima-accent-blue)" static>
          <template #control><KimaSlider v-model="temp" label="温度" /></template>
        </KimaList>
        <KimaList icon="hugeicons:globe" label="回复格式" supporting="模型输出的组织方式" tone="var(--kima-accent-green)" static>
          <template #control>
            <div class="list-demo__chips">
              <KimaChoice variant="chip" type="radio" name="demo-fmt" v-model="fmtJson">JSON</KimaChoice>
              <KimaChoice variant="chip" type="radio" name="demo-fmt" v-model="fmtMd">Markdown</KimaChoice>
              <KimaChoice variant="chip" type="radio" name="demo-fmt" v-model="fmtText">纯文本</KimaChoice>
            </div>
          </template>
        </KimaList>
        <KimaList icon="hugeicons:file-edit" label="系统提示词" supporting="全局助手行为和回复风格" tone="var(--kima-primary)" static>
          <template #control><KimaInput v-model="prompt" multiline :rows="2" placeholder="写点系统提示词…" /></template>
        </KimaList>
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

/* 设置行里的芯片连排：间距 3 跟 choice 连排同值。 */
.list-demo__chips {
  display: flex;
  gap: 3px;
}


</style>