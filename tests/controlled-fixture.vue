<script setup>
import { reactive, nextTick } from "vue";
import KimaCollapsible from "../src/components/navigation/collapsible.ce.vue";
import KimaPopover from "../src/components/interaction/popover.ce.vue";
import KimaMenu from "../src/components/core/menu.ce.vue";
import KimaSplitButton from "../src/components/core/split-button.ce.vue";
import KimaFabMenu from "../src/components/core/fab-menu.ce.vue";
import KimaMorphField from "../src/components/core/morph-field.ce.vue";
import KimaSelect from "../src/components/core/select.ce.vue";
import KimaCombobox from "../src/components/core/combobox.ce.vue";
import KimaDialog from "../src/components/core/dialog.ce.vue";

const state = reactive({
  ctlTrue: true,
  ctlFalse: false,
  popover: false,
  menu: false,
  split: false,
  fab: false,
  morph: true,
  select: false,
  combo: false,
  dialog: false,
});
const updates = [];
const menuItems = [
  { value: "a", label: "选项 A" },
  { value: "b", label: "选项 B" },
];

function record(id, value) {
  updates.push({ id, value });
}

window.vueCase = {
  state,
  updates,
  set(key, value) {
    state[key] = value;
  },
  flush: () => nextTick(),
};
</script>

<template>
  <div id="case-ctl-true" class="case">
    <h2>collapsible · 受控 open=true</h2>
    <KimaCollapsible :open="state.ctlTrue" label="受控折叠" @update:open="record('case-ctl-true', $event)">
      <p>受控内容仍然可见</p>
    </KimaCollapsible>
  </div>

  <div id="case-ctl-false" class="case">
    <h2>collapsible · 受控 open=false</h2>
    <KimaCollapsible :open="state.ctlFalse" label="受控折叠" @update:open="record('case-ctl-false', $event)">
      <p>父级要求关闭</p>
    </KimaCollapsible>
  </div>

  <div id="case-free" class="case">
    <h2>collapsible · 非受控</h2>
    <KimaCollapsible label="非受控折叠">
      <p>非受控内容</p>
    </KimaCollapsible>
  </div>

  <div id="case-ctl-pop" class="case">
    <h2>popover · 受控</h2>
    <KimaPopover :open="state.popover" label="受控弹层" content-label="受控弹层内容" @update:open="record('case-ctl-pop', $event)">
      <p>受控弹层内容</p>
    </KimaPopover>
  </div>

  <div id="case-free-pop" class="case">
    <h2>popover · 非受控</h2>
    <KimaPopover label="非受控弹层" content-label="非受控弹层内容">
      <p>非受控弹层内容</p>
    </KimaPopover>
  </div>

  <div id="case-ctl-menu" class="case">
    <h2>menu · 受控</h2>
    <KimaMenu :open="state.menu" :items="menuItems" label="受控菜单" @update:open="record('case-ctl-menu', $event)" />
  </div>

  <div id="case-ctl-split" class="case">
    <h2>split-button · 受控</h2>
    <KimaSplitButton :open="state.split" :items="menuItems" label="受控拆分" @update:open="record('case-ctl-split', $event)" />
  </div>

  <div id="case-free-split" class="case">
    <h2>split-button · 非受控</h2>
    <KimaSplitButton :items="menuItems" label="非受控拆分" />
  </div>

  <div id="case-ctl-fab" class="case">
    <h2>fab-menu · 受控</h2>
    <KimaFabMenu :open="state.fab" :items="menuItems" label="受控菜单" @update:open="record('case-ctl-fab', $event)" />
  </div>

  <div id="case-free-fab" class="case">
    <h2>fab-menu · 非受控</h2>
    <KimaFabMenu :items="menuItems" label="非受控菜单" />
  </div>

  <div id="case-ctl-morph" class="case">
    <h2>morph-field · 受控</h2>
    <KimaMorphField :open="state.morph" label="受控搜索" @update:open="record('case-ctl-morph', $event)" />
  </div>

  <div id="case-ctl-select" class="case">
    <h2>select · 受控</h2>
    <KimaSelect :open="state.select" :items="menuItems" label="受控选择" @update:open="record('case-ctl-select', $event)" />
  </div>

  <div id="case-ctl-combo" class="case">
    <h2>combobox · 受控</h2>
    <KimaCombobox :open="state.combo" :items="menuItems" label="受控组合" @update:open="record('case-ctl-combo', $event)" />
  </div>

  <div id="case-ctl-dialog" class="case">
    <h2>dialog · 受控</h2>
    <KimaDialog :open="state.dialog" title="受控对话框" @update:open="record('case-ctl-dialog', $event)">正文</KimaDialog>
  </div>
</template>
