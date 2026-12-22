<!-- list 演示（真实设置页式）：塞 KIMA 自家控件。
     音量=身里滑杆 / 亮度=底部滑杆 / 通知=右开关 / 设备名=身里输入框 / 版本=右按钮。 -->
<script setup lang="ts">
import { ref } from "vue";
import KimaList from "../components/list.ce.vue";
import KimaListGroup from "../components/list-group.ce.vue";
import KimaIcon from "../components/icon.ce.vue";
import KimaSlider from "../components/slider.ce.vue";
import KimaChoice from "../components/choice.ce.vue";
import KimaInput from "../components/input.ce.vue";
import KimaButton from "../components/button.ce.vue";

const vol = ref(70);
const bright = ref(50);
const notify = ref(true);
const alias = ref("我的设备");
</script>

<template>
  <div class="list-demo">
    <KimaListGroup title="供应商">
      <KimaList background="var(--kima-surface-container-high)">
        <template #left>
          <span class="list-demo__icon"><KimaIcon icon="mdi:web" :size="22" /></span>
        </template>
        <template #head><span class="list-demo__title">qwen</span></template>
        <template #body><span class="list-demo__url">https://qwen.lingloft.cn/v1</span></template>
        <template #right><KimaIcon icon="mdi:chevron-right" :size="20" /></template>
      </KimaList>
      <KimaList background="var(--kima-surface-container-high)">
        <template #left>
          <span class="list-demo__icon"><KimaIcon icon="mdi:web" :size="22" /></span>
        </template>
        <template #head><span class="list-demo__title">aker-gemini</span></template>
        <template #body><span class="list-demo__url">https://182.255.94.167/v1</span></template>
        <template #right><KimaIcon icon="mdi:chevron-right" :size="20" /></template>
      </KimaList>
      <KimaList background="var(--kima-surface-container-high)">
        <template #left>
          <span class="list-demo__icon"><KimaIcon icon="mdi:web" :size="22" /></span>
        </template>
        <template #head><span class="list-demo__title">aker-other</span></template>
        <template #body><span class="list-demo__url">https://182.255.94.167/v1</span></template>
        <template #right><KimaIcon icon="mdi:chevron-right" :size="20" /></template>
      </KimaList>
    </KimaListGroup>

    <KimaList background="var(--kima-surface-container-high)">
      <template #left>
        <span class="list-demo__icon"><KimaIcon icon="mdi:volume-high" :size="22" /></span>
      </template>
      <template #head><span class="list-demo__title">音量</span></template>
      <template #body>
        <div class="list-demo__sliderbox">
          <KimaSlider v-model="vol" />
        </div>
      </template>
    </KimaList>

    <KimaList background="var(--kima-surface-container-high)">
      <template #left>
        <span class="list-demo__icon"><KimaIcon icon="mdi:white-balance-sunny" :size="22" /></span>
      </template>
      <template #head><span class="list-demo__title">亮度</span></template>
      <template #bottom>
        <KimaSlider v-model="bright" />
      </template>
    </KimaList>

    <KimaList background="var(--kima-surface-container-high)">
      <template #left>
        <span class="list-demo__icon"><KimaIcon icon="mdi:bell-outline" :size="22" /></span>
      </template>
      <template #head><span class="list-demo__title">通知</span></template>
      <template #right>
        <KimaChoice type="switch" v-model="notify" />
      </template>
    </KimaList>

    <KimaList background="var(--kima-surface-container-high)">
      <template #left>
        <span class="list-demo__icon"><KimaIcon icon="mdi:cellphone" :size="22" /></span>
      </template>
      <template #head><span class="list-demo__title">设备名</span></template>
      <template #body>
        <KimaInput v-model="alias" placeholder="给设备起个名" />
      </template>
    </KimaList>

    <KimaList background="var(--kima-surface-container-high)">
      <template #head><span class="list-demo__title">KIMA 版本</span></template>
      <template #body><span class="list-demo__url">1.4.0</span></template>
      <template #right>
        <KimaButton>检查更新</KimaButton>
      </template>
    </KimaList>
  </div>
</template>

<style scoped>
.list-demo {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
}

.list-demo__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--kima-primary);
  color: var(--kima-on-primary);
}

.list-demo__title {
  font-size: 16px;
  font-weight: 600;
  color: var(--kima-on-surface);
}

.list-demo__url {
  font-size: 13px;
  color: var(--kima-on-surface-variant);
}

.list-demo__sliderbox {
  width: 320px;
}
</style>