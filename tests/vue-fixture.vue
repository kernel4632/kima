<!-- Real Vue consumers exercise v-model, legacy title attrs, scoped slots and styles. -->
<script setup>
import { ref } from "vue";
import Button from "../src/components/core/button.ce.vue";
import Select from "../src/components/core/select.ce.vue";
import Table from "../src/components/data/table.ce.vue";

const clicks = ref(0);
const choice = ref(null);
const selected = ref([]);
const options = [{ value: 1, label: "One" }, { value: 2, label: "Two" }];
</script>

<template>
  <Button id="vue-button" @click="clicks++">Save</Button>
  <output id="vue-clicks">{{ clicks }}</output>
  <Select id="vue-select" v-model="choice" :items="options" label="Number" />
  <output id="vue-choice">{{ choice }}</output>
  <Table id="vue-table" v-model="selected" :rows="[{ id: 'a', name: 'Alice' }]" :columns="[{ key: 'name', label: 'Name' }]" selectable>
    <template #cell-name="{ value }"><button type="button">{{ value }}</button></template>
  </Table>
  <output id="vue-selected">{{ selected.join(',') }}</output>
</template>
