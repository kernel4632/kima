<!-- choice 展示位：控制样式三形态一组；芯片两组连排——单选行（互斥）与多选行（各自切换）。
     连排间距 3（m3e-canvas Segmented 同值），首尾药丸角由组件的 :first-child/:last-child 规则认。 -->
<script setup lang="ts">
import { ref } from "vue";
import KimaChoice from "../components/choice.ce.vue";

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
const railHome = ref(true);
const railStats = ref(false);
const railSettings = ref(false);
const railProfile = ref(false);
const barHome = ref(true);
const barStats = ref(false);
const barTask = ref(false);
const barProfile = ref(false);
const drawerInbox = ref(true);
const drawerDrafts = ref(false);
const drawerSent = ref(false);
const drawerArchive = ref(false);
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
      <h4>分段 · 单选行</h4>
      <div class="choice-demo__segments">
        <KimaChoice variant="segmented" type="radio" name="demo-c" v-model="segOne">配置</KimaChoice>
        <KimaChoice variant="segmented" type="radio" name="demo-c" v-model="segTwo">模型</KimaChoice>
        <KimaChoice variant="segmented" type="radio" name="demo-c" v-model="segThree">高级设置</KimaChoice>
      </div>
    </section>

    <section class="choice-demo__group">
      <h4>导航栏 · 竖排目的地</h4>
      <div class="choice-demo__rail">
        <KimaChoice variant="rail" type="radio" name="demo-rail" icon="hugeicons:home-01" v-model="railHome">首页</KimaChoice>
        <KimaChoice variant="rail" type="radio" name="demo-rail" icon="hugeicons:chart" v-model="railStats">统计</KimaChoice>
        <KimaChoice variant="rail" type="radio" name="demo-rail" icon="hugeicons:settings-01" v-model="railSettings">设置</KimaChoice>
        <KimaChoice variant="rail" type="radio" name="demo-rail" icon="hugeicons:user" v-model="railProfile">我的</KimaChoice>
      </div>
    </section>

    <section class="choice-demo__group">
      <h4>导航栏 · 横排目的地</h4>
      <div class="choice-demo__bar">
        <KimaChoice variant="bar" type="radio" name="demo-bar" icon="hugeicons:home-01" v-model="barHome">首页</KimaChoice>
        <KimaChoice variant="bar" type="radio" name="demo-bar" icon="hugeicons:chart" v-model="barStats">统计</KimaChoice>
        <KimaChoice variant="bar" type="radio" name="demo-bar" icon="hugeicons:task-01" v-model="barTask">任务</KimaChoice>
        <KimaChoice variant="bar" type="radio" name="demo-bar" icon="hugeicons:user" v-model="barProfile">我的</KimaChoice>
      </div>
    </section>

    <section class="choice-demo__group">
      <h4>侧边列表 · 导航抽屉</h4>
      <div class="choice-demo__drawer">
        <KimaChoice variant="drawer" type="radio" name="demo-drawer" icon="hugeicons:mail-01" v-model="drawerInbox">收件箱</KimaChoice>
        <KimaChoice variant="drawer" type="radio" name="demo-drawer" icon="hugeicons:task-01" v-model="drawerDrafts">草稿箱</KimaChoice>
        <KimaChoice variant="drawer" type="radio" name="demo-drawer" icon="hugeicons:chart" v-model="drawerSent">已发送</KimaChoice>
        <KimaChoice variant="drawer" type="radio" name="demo-drawer" icon="hugeicons:settings-01" v-model="drawerArchive">归档</KimaChoice>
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

/* 分段：零间距铺成一条壳；宽度贴内容（n × 最宽段），刚刚好装下全部选项；
 * 容器比内容窄时组件自动横向滑动查看。 */
.choice-demo__segments {
  display: flex;
  align-self: flex-start;
}

/* 导航栏：竖排一列、整组居中（m3e rail 宽 80、项间距 12）。 */
.choice-demo__rail {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  align-self: flex-start;
}

/* 横排导航栏：目的地均分一行，底栏底色 surface-container、圆角。 */
.choice-demo__bar {
  display: flex;
  align-self: stretch;
  padding: 12px 4px;
  background: var(--kima-surface-container);
  border-radius: 16px;
}

/* 侧边列表：宽面板一竖行行，面板底色高一档、圆角，行间距 4。 */
.choice-demo__drawer {
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-self: flex-start;
  width: 260px;
  padding: 8px;
  background: var(--kima-surface-container-high);
  border-radius: 16px;
}
</style>