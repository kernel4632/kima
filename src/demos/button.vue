<!-- 按钮全属性展示：每个属性一行摆完全部取值。
     variant 五变体 / type 三类型（submit、reset 要表单里才真生效）/ height 三档 /
     radius 四档 / danger、disabled、loading 开关 / icon 有无 + trailing 槽。 -->
<script setup lang="ts">
import KimaButton from "../components/button.ce.vue";
</script>

<template>
  <h4>variant</h4>
  <div>
    <KimaButton>填充</KimaButton>
    <KimaButton variant="tonal">色调</KimaButton>
    <KimaButton variant="elevated">浮起</KimaButton>
    <KimaButton variant="outlined">描边</KimaButton>
    <KimaButton variant="text">文字</KimaButton>
  </div>

  <h4>type</h4>
  <form>
    <KimaButton type="submit">submit</KimaButton>
    <KimaButton type="reset">reset</KimaButton>
    <KimaButton type="button">button</KimaButton>
  </form>

  <h4>height</h4>
  <div>
    <KimaButton :height="32">32</KimaButton>
    <KimaButton :height="40">40</KimaButton>
    <KimaButton :height="56">56</KimaButton>
  </div>

  <h4>radius</h4>
  <div>
    <KimaButton>默认药丸</KimaButton>
    <KimaButton :radius="8">8</KimaButton>
    <KimaButton :radius="0">0 直角</KimaButton>
    <KimaButton radius="full">full</KimaButton>
  </div>

  <h4>danger</h4>
  <div>
    <KimaButton>关</KimaButton>
    <KimaButton danger>开</KimaButton>
  </div>

  <h4>disabled</h4>
  <div>
    <KimaButton>关</KimaButton>
    <KimaButton disabled>开</KimaButton>
  </div>

  <h4>loading</h4>
  <div>
    <KimaButton>关</KimaButton>
    <KimaButton loading>开</KimaButton>
  </div>

  <h4>icon</h4>
  <div>
    <KimaButton icon="hugeicons:add-01">带前置图标</KimaButton>
    <KimaButton>
      带后置槽
      <template #trailing><span aria-hidden="true">→</span></template>
    </KimaButton>
  </div>
</template>