<!-- choice 展示位：控制样式（勾选/单选/开关）、芯片连排（单选互斥 + 多选各自切换）、
     tabs 横排纯文字、导航栏横排/竖排（图标胶囊 + 文字在下）、侧边列表竖排（图标左文字右）。
     芯片连排间距 3（m3e-canvas 同值），首尾药丸角由组件的 :first-child/:last-child 规则认。 -->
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
const navHome = ref(true);
const navStats = ref(false);
const navTask = ref(false);
const navProfile = ref(false);
const railHome = ref(true);
const railStats = ref(false);
const railSettings = ref(false);
const railProfile = ref(false);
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
      <h4>tabs · 横排纯文字</h4>
      <div class="choice-demo__segments">
        <KimaChoice variant="tabs" type="radio" name="demo-c" v-model="segOne">配置</KimaChoice>
        <KimaChoice variant="tabs" type="radio" name="demo-c" v-model="segTwo">模型</KimaChoice>
        <KimaChoice variant="tabs" type="radio" name="demo-c" v-model="segThree">高级设置</KimaChoice>
      </div>
    </section>

    <section class="choice-demo__group">
      <h4>导航栏 · 横排</h4>
      <div class="choice-demo__navbar">
        <KimaChoice variant="nav" type="radio" name="demo-navbar" icon="hugeicons:home-01" v-model="navHome">首页</KimaChoice>
        <KimaChoice variant="nav" type="radio" name="demo-navbar" icon="hugeicons:chart" v-model="navStats">统计</KimaChoice>
        <KimaChoice variant="nav" type="radio" name="demo-navbar" icon="hugeicons:task-01" v-model="navTask">任务</KimaChoice>
        <KimaChoice variant="nav" type="radio" name="demo-navbar" icon="hugeicons:user" v-model="navProfile">我的</KimaChoice>
      </div>
    </section>

    <section class="choice-demo__group">
      <h4>导航栏 · 竖排</h4>
      <div class="choice-demo__navrail">
        <KimaChoice variant="nav" direction="vertical" type="radio" name="demo-navrail" icon="hugeicons:home-01" v-model="railHome">首页</KimaChoice>
        <KimaChoice variant="nav" direction="vertical" type="radio" name="demo-navrail" icon="hugeicons:chart" v-model="railStats">统计</KimaChoice>
        <KimaChoice variant="nav" direction="vertical" type="radio" name="demo-navrail" icon="hugeicons:settings-01" v-model="railSettings">设置</KimaChoice>
        <KimaChoice variant="nav" direction="vertical" type="radio" name="demo-navrail" icon="hugeicons:user" v-model="railProfile">我的</KimaChoice>
      </div>
    </section>

    <section class="choice-demo__group">
      <h4>侧边列表 · 竖排</h4>
      <div class="choice-demo__drawer">
        <KimaChoice variant="tabs" direction="vertical" type="radio" name="demo-drawer" icon="hugeicons:mail-01" v-model="drawerInbox">收件箱</KimaChoice>
        <KimaChoice variant="tabs" direction="vertical" type="radio" name="demo-drawer" icon="hugeicons:task-01" v-model="drawerDrafts">草稿箱</KimaChoice>
        <KimaChoice variant="tabs" direction="vertical" type="radio" name="demo-drawer" icon="hugeicons:chart" v-model="drawerSent">已发送</KimaChoice>
        <KimaChoice variant="tabs" direction="vertical" type="radio" name="demo-drawer" icon="hugeicons:settings-01" v-model="drawerArchive">归档</KimaChoice>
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

/* tabs（横排）：零间距铺成一条壳；壳底色与圆角在最外层容器，行透明无圆角。
 * 宽度贴内容（n × 最宽段），容器比内容窄时组件自动横向滑动查看。 */
.choice-demo__segments {
  display: flex;
  align-self: flex-start;
  background: var(--kima-surface-container-highest);
  border-radius: 999px;
}

/* 导航栏横排：条目均分拼成连续横条；条底色 surfaceContainer 与圆角在最外层容器。 */
.choice-demo__navbar {
  display: flex;
  align-self: stretch;
  gap: 0;
  background: var(--kima-surface-container);
  border-radius: 24px;
}

/* 导航栏竖排：条目拼成连续竖条（m3e rail 窄条）；条底色与圆角在最外层容器。 */
.choice-demo__navrail {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0;
  align-self: flex-start;
  width: 96px;
  background: var(--kima-surface-container);
  border-radius: 24px;
}

/* 侧边列表（竖排 tabs）：行撑满轨道宽、透明无圆角；壳底色 surface-container-highest
 * 与上下圆角 24 在最外层容器，行接缝不留方耳、条身一整块。 */
.choice-demo__drawer {
  display: flex;
  flex-direction: column;
  align-self: flex-start;
  width: 260px;
  background: var(--kima-surface-container-highest);
  border-radius: 24px;
}
</style>