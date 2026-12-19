<!-- select 展示位：纯选择（含未选占位与清除）、可输入过滤（含 freeSolo 自创值）、禁用。
     可见标签由展示位自己写（组件不画标签，可访问名走 label 属性）。 -->
<script setup lang="ts">
import { ref } from "vue";
import KimaSelect from "../components/select.ce.vue";

const cities = [
  { value: "hz", label: "杭州", description: "浙江省" },
  { value: "sh", label: "上海" },
  { value: "bj", label: "北京", description: "直辖市" },
];
const countries = [
  { value: "cn", label: "中国" },
  { value: "jp", label: "日本" },
  { value: "fr", label: "法国" },
  { value: "de", label: "德国" },
];

const city = ref<string | null>("hz");
const emptyCity = ref<string | null>(null);
const country = ref<string | null>(null);
const tag = ref<string | null>(null);
const locked = ref<string | null>("sh");
</script>

<template>
  <div class="select-demo">
    <section class="select-demo__group">
      <h4>纯选择</h4>
      <div class="select-demo__row">
        <KimaSelect v-model="city" :items="cities" label="城市" clearable />
        <KimaSelect v-model="emptyCity" :items="cities" label="城市（未选）" placeholder="请选择城市" clearable />
      </div>
    </section>

    <section class="select-demo__group">
      <h4>可输入过滤</h4>
      <div class="select-demo__row">
        <KimaSelect v-model="country" :items="countries" filterable label="国家" placeholder="输入或选择" />
        <KimaSelect v-model="tag" :items="countries" filterable free-solo label="标签（可自创）" placeholder="输入新标签" />
      </div>
    </section>

    <section class="select-demo__group">
      <h4>禁用</h4>
      <div class="select-demo__row">
        <KimaSelect v-model="locked" :items="cities" disabled label="城市（禁用）" />
      </div>
    </section>
  </div>
</template>

<style scoped lang="scss">
.select-demo {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
}

.select-demo__group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.select-demo__group h4 {
  margin: 0;
  color: var(--kima-on-surface-variant);
  font-size: 12px;
  font-weight: 600;
}

.select-demo__row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

/* 字段定宽展示；弹层走 Portal 不受此限。 */
.select-demo__row > * {
  width: 240px;
}
</style>
