<!-- choice 展示位：控制样式（勾选/单选/开关）、芯片连排（单选互斥 + 多选各自切换）、
     tabs 横排纯文字、侧边列表竖排（图标左文字右）。
     芯片连排间距 3（m3e-canvas 同值），首尾药丸角由组件的 :first-child/:last-child 规则认。 -->
<script setup lang="ts">
import { ref } from "vue";
import KimaChoice from "../components/choice.ce.vue";
import KimaIcon from "../components/icon.ce.vue";

const agreed = ref(false);
const radioOne = ref(false);
const radioTwo = ref(true);
const notified = ref(true);
const runOne = ref(false);
const runTwo = ref(true);
const runThree = ref(false);
const tagA = ref(true);
const tagB = ref(false);
const tagC = ref(true);
const segOne = ref(true);
const segTwo = ref(false);
const segThree = ref(false);
const fillChipOne = ref(true);
const fillChipTwo = ref(false);
const narrowAutoOne = ref(true);
const narrowAutoTwo = ref(false);
const narrowAutoThree = ref(false);
const narrowFillOne = ref(false);
const narrowFillTwo = ref(true);
const narrowFillThree = ref(false);
const fillSegOne = ref(true);
const fillSegTwo = ref(false);
const drawerInbox = ref(true);
const drawerDrafts = ref(false);
const drawerSent = ref(false);
const drawerArchive = ref(false);
const drawerAutoInbox = ref(true);
const drawerAutoDrafts = ref(false);
const drawerAutoSent = ref(false);
const drawerAutoArchive = ref(false);
</script>

<template>
  <div class="choice-demo">
    <section class="choice-demo__group">
      <h4>控制样式</h4>
      <div class="choice-demo__row">
        <KimaChoice v-model="agreed">我同意</KimaChoice>
        <KimaChoice type="radio" name="demo-a" v-model="radioOne">选项一</KimaChoice>
        <KimaChoice type="radio" name="demo-a" v-model="radioTwo">选项二</KimaChoice>
        <KimaChoice type="switch" v-model="notified">通知</KimaChoice>
      </div>
    </section>

    <section class="choice-demo__group">
      <h4>芯片 · 单选行</h4>
      <div class="choice-demo__run">
        <KimaChoice variant="chip" type="radio" name="demo-b" v-model="runOne">选项一</KimaChoice>
        <KimaChoice variant="chip" type="radio" name="demo-b" v-model="runTwo">选项二</KimaChoice>
        <KimaChoice variant="chip" type="radio" name="demo-b" v-model="runThree">选项三</KimaChoice>
      </div>
    </section>

    <section class="choice-demo__group">
      <h4>芯片 · 多选行</h4>
      <div class="choice-demo__run">
        <KimaChoice variant="chip" v-model="tagA">标签甲</KimaChoice>
        <KimaChoice variant="chip" v-model="tagB">标签乙</KimaChoice>
        <KimaChoice variant="chip" v-model="tagC">标签丙</KimaChoice>
      </div>
    </section>

    <section class="choice-demo__group">
      <h4>芯片 · fill（均分铺满行）</h4>
      <div class="choice-demo__run choice-demo__run--fill">
        <KimaChoice variant="chip" width="fill" type="radio" name="demo-fill-chip" v-model="fillChipOne">选项甲</KimaChoice>
        <KimaChoice variant="chip" width="fill" type="radio" name="demo-fill-chip" v-model="fillChipTwo">选项乙</KimaChoice>
      </div>
    </section>

    <section class="choice-demo__group">
      <h4>芯片 · 窄容器 75px 带底（auto 溢底 / fill 均分压窄裁字）</h4>
      <div class="choice-demo__narrow">
        <div class="choice-demo__run">
          <KimaChoice variant="chip" type="radio" name="demo-narrow-auto" v-model="narrowAutoOne">标签甲</KimaChoice>
          <KimaChoice variant="chip" type="radio" name="demo-narrow-auto" v-model="narrowAutoTwo">标签乙</KimaChoice>
          <KimaChoice variant="chip" type="radio" name="demo-narrow-auto" v-model="narrowAutoThree">标签丙</KimaChoice>
        </div>
        <div class="choice-demo__run choice-demo__run--fill">
          <KimaChoice variant="chip" width="fill" type="radio" name="demo-narrow-fill" v-model="narrowFillOne">标签甲</KimaChoice>
          <KimaChoice variant="chip" width="fill" type="radio" name="demo-narrow-fill" v-model="narrowFillTwo">标签乙</KimaChoice>
          <KimaChoice variant="chip" width="fill" type="radio" name="demo-narrow-fill" v-model="narrowFillThree">标签丙</KimaChoice>
        </div>
      </div>
    </section>

    <section class="choice-demo__group">
      <h4>tabs · 横排纯文字</h4>
      <div class="choice-demo__segments">
        <KimaChoice variant="tabs" type="radio" name="demo-c" v-model="segOne">配置</KimaChoice>
        <KimaChoice variant="tabs" type="radio" name="demo-c" v-model="segTwo">模型</KimaChoice>
        <KimaChoice variant="tabs" type="radio" name="demo-c" v-model="segThree">高级设置</KimaChoice>
      </div>
    </section>

    <section class="choice-demo__group">
      <h4>tabs 横排 · fill（整条铺满、段均分）</h4>
      <div class="choice-demo__segments">
        <KimaChoice variant="tabs" type="radio" name="demo-fill-seg" width="fill" v-model="fillSegOne">配置</KimaChoice>
        <KimaChoice variant="tabs" type="radio" name="demo-fill-seg" width="fill" v-model="fillSegTwo">模型</KimaChoice>
      </div>
    </section>

    <section class="choice-demo__group">
      <h4>侧边列表 · 竖排 fill（行铺满轨道）</h4>
      <div class="choice-demo__drawer">
        <KimaChoice variant="tabs" direction="vertical" type="radio" name="demo-drawer" width="fill" v-model="drawerInbox">
          <template #icon><KimaIcon icon="hugeicons:mail-01" :size="24" /></template>
          收件箱
        </KimaChoice>
        <KimaChoice variant="tabs" direction="vertical" type="radio" name="demo-drawer" width="fill" v-model="drawerDrafts">
          <template #icon><KimaIcon icon="hugeicons:task-01" :size="24" /></template>
          草稿箱
        </KimaChoice>
        <KimaChoice variant="tabs" direction="vertical" type="radio" name="demo-drawer" width="fill" v-model="drawerSent">
          <template #icon><KimaIcon icon="hugeicons:chart" :size="24" /></template>
          已发送
        </KimaChoice>
        <KimaChoice variant="tabs" direction="vertical" type="radio" name="demo-drawer" width="fill" v-model="drawerArchive">
          <template #icon><KimaIcon icon="hugeicons:settings-01" :size="24" /></template>
          归档
        </KimaChoice>
      </div>
    </section>

    <section class="choice-demo__group">
      <h4>tabs 竖排 · auto（整列贴最宽行）</h4>
      <div class="choice-demo__drawer">
        <KimaChoice variant="tabs" direction="vertical" type="radio" name="demo-drawer-auto" v-model="drawerAutoInbox">
          <template #icon><KimaIcon icon="hugeicons:mail-01" :size="24" /></template>
          收件箱
        </KimaChoice>
        <KimaChoice variant="tabs" direction="vertical" type="radio" name="demo-drawer-auto" v-model="drawerAutoDrafts">
          <template #icon><KimaIcon icon="hugeicons:task-01" :size="24" /></template>
          草稿箱
        </KimaChoice>
        <KimaChoice variant="tabs" direction="vertical" type="radio" name="demo-drawer-auto" v-model="drawerAutoSent">
          <template #icon><KimaIcon icon="hugeicons:chart" :size="24" /></template>
          已发送
        </KimaChoice>
        <KimaChoice variant="tabs" direction="vertical" type="radio" name="demo-drawer-auto" v-model="drawerAutoArchive">
          <template #icon><KimaIcon icon="hugeicons:settings-01" :size="24" /></template>
          归档
        </KimaChoice>
      </div>
    </section>
  </div>
</template>

<style scoped lang="scss">
.choice-demo {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
}

.choice-demo__group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.choice-demo__group h4 {
  margin: 0;
  color: var(--kima-on-surface-variant);
  font-size: 12px;
  font-weight: 600;
}

.choice-demo__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

/* 连排：间距 3，首尾药丸角归组件管；竖向 flex 父会把容器拉满行宽，贴内容宽。 */
.choice-demo__run {
  display: flex;
  gap: 3px;
  align-self: flex-start;
}

/* fill 行：容器铺满行宽，芯片均分。 */
.choice-demo__run--fill {
  width: 100%;
}

/* 窄容器示例：75px 带底，比芯片还窄——auto 行溢出底色、fill 行均分压窄裁字。 */
.choice-demo__narrow {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 75px;
  padding: 8px;
  border-radius: 12px;
  background: var(--kima-primary-container);
}

/* tabs（横排）：零间距铺成一条壳；壳底色与圆角归组件的 track 类，wrapper 只管宽度。
 * 宽度贴内容（n × 最宽段），容器比内容窄时组件自动横向滑动查看。 */
.choice-demo__segments {
  align-self: flex-start;
}

/* 侧边列表（竖排 tabs）：行撑满轨道宽、透明无圆角；壳底色与上下圆角归组件 track 类，
 * wrapper 只管宽，行接缝不留方耳、条身一整块。 */
.choice-demo__drawer {
  align-self: flex-start;
  width: 260px;
}
</style>