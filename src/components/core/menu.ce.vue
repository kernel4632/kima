<!-- 菜单：保留搜索/单选，children 递归子菜单；type=checkbox/radio，checked 按 value / radio group 存储。
items 条目：{ value, label, icon?, description?, shortcut?, disabled?, checked?, group?, children? }
  icon = Hugeicons 图标数据对象（与 KimaIcon 的 :icon 同格式），渲染在文字前；不传则不占位。
  四种条目（普通 / 复选 / 单选 / 子菜单触发器）都吃 icon。
#item 插槽可整体替换条目内容（拿到 { item, index, selected }），子菜单递归沿用。
调用示例：<kima-menu :items="[{value:'file',label:'文件',icon:Folder01Icon,children:[{value:'save',label:'保存'}]}]" label="操作" />
-->
<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';
import { DropdownMenuRoot, DropdownMenuTrigger, DropdownMenuContent } from 'reka-ui';
import KimaIcon from './icon.ce.vue';
import MenuItems from '../../internal/menu-items.vue';
import { ArrowDown01Icon, MoreHorizontalIcon, Search01Icon } from '@hugeicons/core-free-icons';
import { useInteractionRoot, usePlacement, dismissInteraction, flattenChoices } from '../../utils/interaction.js';
import { useShellModel, useMenuChecks } from '../../utils/shell.js';
import { useNormalizedRadius } from '../../utils/radius.js';
import { useRipple } from '../../utils/ripple.js';
import { register, unregister } from '../../utils/popup-manager.js';
import { cancelPopupLeave, playPopupLeave } from '../../utils/popup-motion.js';
defineOptions({ inheritAttrs: false });
const props = defineProps({ open: Boolean, modelValue: { type: [String, Number, Boolean, Object, Array], default: null }, items: { type: Array, default: () => [] }, label: { type: String, default: '选择项目' }, disabled: Boolean, placement: { type: String, default: 'bottom-start' }, searchable: Boolean, checked: { type: Object, default: () => ({}) }, variant: { type: String, default: 'default' }, iconOnly: Boolean, icon: { type: Object, default: undefined }, size: { type: String, default: 'default' }, radius: { type: [String, Number], default: null } });
const emit = defineEmits(['update:open', 'update:modelValue', 'change', 'select', 'update:checked', 'check']);
const { root, forwardedAttrs } = useInteractionRoot();
const [localOpen, updateOpen] = useShellModel(props, 'open', emit);
const [localValue, updateValue] = useShellModel(props, 'modelValue', emit);
const { checked, check } = useMenuChecks(props, emit);
const trigger = ref(null); const searchInput = ref(null); const query = ref('');
const popup = ref(null);
/* 感知圆角只作用在弹层（大面板），触发器保持输入场地原圆角。 */
const { radiusAttrs, radiusStyle } = useNormalizedRadius(popup, () => props.radius);
useRipple(trigger);
const menuId = `kima-menu-${useId()}`; const position = usePlacement(props);
/* 弹层与锚点间距：官方 M3E MenuElement.ts positionAnchor offset: 4
 * （顶级菜单 4，子菜单 undefined 贴边）。实测 matraic.github.io/m3e menu：
 * 触发钮 bottom 322、弹层 top 326 → gap 4px，与源码同值。
 * kima 全组默认 sideOffset 8，菜单覆盖为官方 4（= --kima-space-1）。 */
const menuPosition = computed(() => ({ ...position.value, sideOffset: 4 }));
const selectedItem = computed(() => flattenChoices(props.items).find((item) => Object.is(item.value, localValue.value)) || null);
const iconTrigger = computed(() => props.iconOnly || props.variant === 'icon');
const triggerIcon = computed(() => props.icon || MoreHorizontalIcon);
const triggerSize = computed(() => ['small', 'default'].includes(props.size) ? props.size : 'default');
function filter(items, text) { return items.flatMap((item) => { const children = item.children ? filter(item.children, text) : []; return `${item.label} ${item.description || ''}`.toLocaleLowerCase().includes(text) ? [item] : children.length ? [{ ...item, children }] : []; }); }
const visibleItems = computed(() => filter(props.items, query.value.trim().toLocaleLowerCase()));
function setOpen(value) { if (value && props.disabled) return; if (value) query.value = ''; updateOpen(value); }
function select(item) { if (props.disabled || item.disabled) return; if (!Object.is(localValue.value, item.value)) { updateValue(item.value); emit('change', item.value); } emit('select', item.value, item); setOpen(false); }
function searchKey(event) {
  if (event.key === 'Escape') { event.preventDefault(); setOpen(false); trigger.value?.focus(); }
  else if (event.key === 'Tab') setOpen(false);
  else if (['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key)) { event.preventDefault(); const items = root.value.querySelectorAll('[role^="menuitem"]:not([data-disabled])'); const item = event.key === 'ArrowUp' ? items[items.length - 1] : items[0]; if (event.key === 'Enter') item?.click(); else item?.focus(); }
}
watch(() => props.disabled, (value) => { if (value) setOpen(false); });
watch(localOpen, (value) => { if (value && props.searchable) nextTick(() => searchInput.value?.focus()); });

/* 小弹层登记：打开进全局互斥表，关闭/卸载注销；外点由 popup-manager 统一判。
 * 弹层不 Portal（子菜单也在 root 内），composedPath 命中 root 就是内部。 */
let popupMounted = false;
function popupInside(path) { return path.includes(root.value); }
function syncPopup(open) {
  if (!popupMounted) return;
  if (open) register(menuId, { close: () => setOpen(false), isInside: popupInside });
  else unregister(menuId);
}
watch(localOpen, syncPopup);
onMounted(() => { popupMounted = true; syncPopup(localOpen.value); });
onBeforeUnmount(() => { popupMounted = false; unregister(menuId); });

/* 小浮层进出（实现见 utils/popup-motion.js）：
 * 弹层由 Reka Portal + force-mount 渲染，Vue <Transition> 的类不出现（实测），
 * 所以退场类由 watcher 手动挂；进场由 _tokens.scss 的 @starting-style +
 * 常驻 transition 自播，插入 DOM 当帧起跑，不需要 watcher 参与。
 * 基线是 animation：进场中途关闭会单帧从 1.0713 跳到 0.8000（跳 27%）。
 * 换成 transition 后浏览器把当前值当起点反向，中断从当前帧接上。
 * leaving 必须同步置位：放 nextTick 里的话 v-if 同一帧已把弹层卸掉。 */
const leaving = ref(false);
/* 退场代次：快速「关→开→关」时，上一轮的回调不能打到新一轮上。 */
let leaveSeq = 0;
watch(localOpen, (open) => {
  if (open) {
    leaveSeq += 1;
    leaving.value = false;
    /* 退场途中重新打开：立刻摘掉 leave 相位，从当前帧反向。 */
    cancelPopupLeave(root.value?.querySelector('.kima-menu__popup'));
    return;
  }
  if (!root.value?.querySelector('.kima-menu__popup')) return;
  leaving.value = true; // 同步置位：渲染前保住弹层，退场播完再卸
  /* 退场类同步挂：watcher 跑在渲染前，此刻弹层还停在「当前帧」的计算值上，
   * 加类后浏览器直接从这里反向——不用等下一个微任务，少一帧继续上涨。 */
  const node = root.value?.querySelector('.kima-menu__popup');
  const seq = ++leaveSeq;
  playPopupLeave(node, () => {
    if (seq !== leaveSeq) return;
    leaving.value = false;
  });
});
</script>
<template>
  <div ref="root" v-bind="forwardedAttrs" class="kima-menu" :class="{'kima-menu--open': localOpen, 'kima-menu--icon': iconTrigger, [`kima-menu--${triggerSize}`]: true}">
    <DropdownMenuRoot :open="localOpen && !disabled" :modal="false" @update:open="setOpen">
      <DropdownMenuTrigger as-child><button ref="trigger" type="button" class="kima-menu__trigger" :disabled="disabled" :aria-label="iconTrigger ? label : undefined" :title="iconTrigger ? label : undefined"><slot name="trigger" :open="localOpen" :selected-item="selectedItem" :value="localValue"><KimaIcon v-if="iconTrigger" :icon="triggerIcon" :size="20" aria-hidden="true" /><span v-else>{{ selectedItem?.label || label }}</span></slot><KimaIcon v-if="!iconTrigger" :icon="ArrowDown01Icon" :size="20" aria-hidden="true" /></button></DropdownMenuTrigger>
      <!-- 弹层动效走全库共用的「高度伸缩」（_tokens.scss 末尾）：scaleY 0.2→1、
           弹性曲线、origin 钉住锚点边，进场由 @starting-style 自播，退场由
           script 里的 localOpen watcher 手动挂 leave 类。纯 transition，无动画库。 -->
      <DropdownMenuContent v-if="localOpen && !disabled || leaving" :id="menuId" force-mount v-bind="menuPosition" as-child>
        <div
          ref="popup"
          v-bind="radiusAttrs"
          :style="radiusStyle"
          class="kima-menu__popup"
          :aria-label="label"
          @escape-key-down="(e) => dismissInteraction(e, () => setOpen(false))"
          @open-auto-focus="(e) => { if (searchable) { e.preventDefault(); nextTick(() => searchInput?.focus()); } }"
        >
            <div v-if="searchable" class="kima-menu__search-wrap"><KimaIcon :icon="Search01Icon" :size="18" aria-hidden="true" /><input ref="searchInput" v-model="query" type="search" class="kima-menu__search" role="searchbox" aria-label="搜索菜单项" @input.stop @change.stop @keydown.stop="searchKey"></div>
            <MenuItems :items="visibleItems" :checked="checked" :model-value="localValue" selection :disabled="disabled" @select="select" @check="check"><template v-if="$slots.item" #item="scope"><slot name="item" v-bind="scope" /></template></MenuItems><div v-if="!visibleItems.length" role="status">没有匹配项目</div>
          </div>
        </DropdownMenuContent>
    </DropdownMenuRoot>
  </div>
</template>
<style scoped lang="scss">
@use "../../styles/mixins" as *;
/* 子菜单内容会被 Reka 传送到 body：那里没有本组件的 data-v 祖先，
 * :deep 的世代选择器命中不了，弹层就会连底色都没有。按类名全局命中。
 * menu / context-menu / menubar 三个组件共用 menu-items.vue 渲染这套类名，
 * 全局规则在这里注入一份即可（重复注入只会写出重复样式）。 */
:global(.kima-shell-menu__popup) {
  min-width: 0; color: var(--kima-color-on-surface); font-family: var(--kima-font-family); font-size: var(--kima-font-size-body-medium); line-height: 1.5;
  @include kima-popup;
  box-sizing: border-box; z-index: 60; width: min(260px, calc(100vw - 24px));
  max-height: min(70vh, var(--reka-popper-available-height, 70vh)); overflow: auto;
  padding: var(--kima-space-2); border-radius: var(--kima-radius-l); outline: none;
}
:deep(.kima-shell-menu__item) {
  @include kima-focus-ring; @include kima-disabled;
  /* Grok 官方菜单项一比一（证据：docs/grok-component-reference.md 四）：
   * 视觉行 32（--grok-control-height-lg 档）、radius-control 10。
   * 触摸靠 ::before 纵向补到 --kima-touch-target（官方 data-touch-target 模式）。 */
  display: flex;
  box-sizing: border-box;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: var(--kima-space-3);
  position: relative;
  min-height: var(--kima-control-height-lg);
  padding: 0 var(--kima-space-3);
  border: 0;
  border-radius: var(--kima-radius-control);
  background: transparent; color: var(--kima-color-on-surface);
  font: inherit; text-align: start; cursor: pointer;
  /* 选项行是点选控件，不是正文：双击或拖动时不该拖出"新建"/"保存"这种残句。
   * 加在行上、不加在弹层上——弹层里若嵌了可复制的说明/详情仍能自己 opt-in 回来。
   * 行会继承给标签、快捷键、嵌套子菜单触发器（同一个类名，子菜单也吃这条）。 */
  user-select: none;
  /* 触摸外扩：视觉 32，纵向补到 --kima-touch-target，横轴与行等宽。
   * ::after 是状态层（z1），::before 管命中不画东西。
   * 横向那 -8px 的收益为零：行本身就有 300+ 宽，远超 44 触达下限；它只会让
   * 行的可滚动溢出区比自身宽 16px（issue #15 量到的 scrollWidth 328 > clientWidth 320），
   * 在滚动容器里是纯粹的风险。弹层的 8px padding 恰好接住这 16px，所以现在
   * 还没真出横向滚动条——但这条依赖是隐式的：padding 一旦变小（宿主覆写
   * --kima-space-2），溢出的那截就会变成真滚动条，把行推出可视区。
   * 官方证据（docs/grok-component-reference.md 二）：
   *   --grok-touch-target-outset-inline-start: min(0px, (100% - 40px) / 2)
   * 全宽行代入得 0——官方的横向 outset 只在控件本身窄于触摸下限时才为负；
   * 菜单行天生全宽，官方横向外扩就是 0，命中靠纵向外扩补足。 */
  &::before {
    content: "";
    position: absolute;
    inset-block: calc((var(--kima-touch-target) - var(--kima-control-height-lg)) / -2);
    inset-inline: 0;
    z-index: 0;
  }
  transition: background-color var(--kima-duration-effects) var(--kima-curve-standard), color var(--kima-duration-effects) var(--kima-curve-standard);
  &:hover:not([aria-disabled="true"]):not([data-disabled]), &[data-highlighted], &[data-active="true"] { background: var(--kima-color-wash-hover); }
  &[aria-selected="true"] { color: var(--kima-color-on-accent-secondary); background: var(--kima-color-accent-secondary); }
  &[aria-selected="true"]:hover, &[aria-selected="true"][data-active="true"] { background: var(--kima-color-accent-secondary-hover); }
  &[aria-checked='true'] { color: var(--kima-color-on-accent-secondary); background: var(--kima-color-accent-secondary); &:hover, &[data-highlighted] { background: var(--kima-color-accent-secondary-hover); } }
  &[data-disabled] { opacity: var(--kima-opacity-disabled); cursor: not-allowed; }
}
/* 条目图标位（Issue #17）：官方 Grok 菜单项图标证据（grok 生产 CSS/JS 明文）：
 * 项类 `--grok-icon-size: 16px`（.grok-xtiftr）、`column-gap: var(--grok-space-1-5)` = 6px
 * （.grok-g6j77e）；选中标记 selectionIndicator 同为 16×16、flex-shrink 0、居中。
 * 故图标取 16、图标-文字间距取 6（不用 18/8：18 是官方 icon-size-lg 档，菜单项未消费，
 * 官方项只把 --grok-icon-size 收到 16）。
 * 图标是 currentColor（KimaIcon 默认），随行文字颜色走，选中态自动跟 on-accent-secondary。
 * 无 icon 时整颗节点不渲染，content 只有文字，不产生空白缩进（实测 text left 恒等）。
 * 带 description 时官方是 grid：图标在 row1/第 1 列，描述在 row2/第 2 列——
 * 所以 described 行改为顶对齐，图标按首行行高居中，不跟两行整体居中。 */
:deep(.kima-shell-menu__content) {
  display: inline-flex;
  align-items: center;
  gap: var(--kima-space-1-5);
  min-width: 0;
  /* 超长不可断词（Issue #19）：无空格标识符 / URL 没有断点，以 min-content 撑开整行，
   * 弹层量出 1735/360 的横向溢出（item 435/344）。
   * 断行策略必须放在内容级、不能放行级：行级会连快捷键 <small> 一起继承，
   * ⌘⇧K 被断成两行（实测 32.5 → 22 宽）。content 是快捷键/子菜单箭头的兄弟节点，
   * 只命中图标与文字，快捷键与箭头天然免疫。
   * 用 anywhere 而不是 break-word：Chrome 只有 anywhere 把断点计入 min-content，
   * flex 才肯收缩；break-word 不影响 min-content，加上后溢出一分不少（实测 1735）。
   * word-break: break-word 在 Chrome 里等同 anywhere，但该值已废弃，不用。
   * 只在空间不足时断行：正常中英文标签仍单行 32（实测）。 */
  overflow-wrap: anywhere;
}
:deep(.kima-shell-menu__content--described) {
  align-items: flex-start;
}
:deep(.kima-shell-menu__content--described .kima-shell-menu__icon) {
  margin-block-start: calc((1lh - 16px) / 2);
}
:deep(.kima-shell-menu__icon) { color: currentColor; }
:deep(.kima-shell-menu__copy) { display: grid; gap: var(--kima-space-1); }
:deep(.kima-shell-menu__item) small { font-size: var(--kima-font-size-label-medium); opacity: .8; }
:deep(.kima-shell-menu__separator) { height: 1px; margin-block: var(--kima-space-2); background: var(--kima-color-outline-variant); }
@media (prefers-reduced-motion: reduce) { .kima-shell-menu__item { transition: none; } }
.kima-menu { min-width: 0;
  color: var(--kima-color-on-surface);
  font-family: var(--kima-font-family);
  font-size: var(--kima-font-size-body-medium);
  line-height: 1.5; position: relative; display: inline-flex; min-width: 180px; &--open { z-index: 60; } &--icon { min-width: 0; } }
.kima-menu__trigger  {
  @include kima-state-layer;
  @include kima-state-layer;
  @include kima-ripple-host;
  @include kima-focus-ring;
  @include kima-motion-colors;
  display: flex;
  width: 100%;
  min-height: 56px;
  align-items: center;
  justify-content: space-between;
  gap: var(--kima-space-3);
  padding: 0 var(--kima-space-4);
  border: 0;
  border-radius: var(--kima-radius-m);
  color: var(--kima-color-on-surface);
  background: var(--kima-color-layer-2);
  font: inherit;
  cursor: pointer;
  /* 官方 hover 模式：触发器轻洗 5%（状态层 ::after 之外，行级 wash 更直观）。 */
  &:hover:not(:disabled) {
    background: var(--kima-color-wash-hover);
  }
  &:disabled  {
    opacity: var(--kima-opacity-disabled);
    cursor: not-allowed;

  }

}
.kima-menu--small .kima-menu__trigger { min-height: 40px; padding-inline: var(--kima-space-3); }
.kima-menu--icon .kima-menu__trigger { width: var(--kima-touch-target); min-width: var(--kima-touch-target); height: var(--kima-touch-target); padding: 0; justify-content: center; aspect-ratio: 1; }
/* 菜单内容由 Reka 渲染（本组件不走 Portal，弹层在 root 内），
 * data-v 标记在弹层 div 上，:global 按类名命中最稳。
 * transform-origin / 高度伸缩由 _tokens.scss 的小浮层选择器组统一管，
 * 这里只保留皮肤。 */
:global(.kima-menu__popup) { min-width: 0;
  color: var(--kima-color-on-surface);
  font-family: var(--kima-font-family);
  font-size: var(--kima-font-size-body-medium);
  line-height: 1.5;
  @include kima-popup;
  box-sizing: border-box;
  z-index: 60;
  width: min(360px, calc(100vw - 24px));
  /* 官方 --grok-menu-min-width: 240px 保底。 */
  min-width: 240px;
  max-height: min(70vh, var(--reka-popper-available-height, 70vh));
  overflow: auto;
  padding: var(--kima-space-2);
  border-radius: var(--kima-radius-lg);
  outline: none; }
/* 归一圆角只写在 scoped 块：:global() 里展开 mixin 的 &[data-*] 分支会被
 * Vue 的 scoped 后处理吃掉属性选择器，生成一条裸 .kima-menu__popup 覆盖成
 * radius-full（实测）。scoped 块特异性更高，稳定压过上面的默认 12px。 */
.kima-menu__popup {
  @include kima-radius;
}
.kima-menu__search-wrap { position: relative; display: flex; align-items: center; margin-bottom: var(--kima-space-2); }
.kima-menu__search-wrap > .kima-icon { position: absolute; left: var(--kima-space-3); color: var(--kima-color-on-surface-variant); pointer-events: none; }
.kima-menu__search { box-sizing: border-box;
  width: 100%;
  min-height: 48px;
  margin-bottom: var(--kima-space-2);
  padding: 0 var(--kima-space-3) 0 40px;
  border: 0;
  border-radius: var(--kima-radius-m);
  background: var(--kima-color-layer-2);
  color: var(--kima-color-on-surface);
  font: inherit;
  &:focus { outline: var(--kima-focus-ring-width) solid var(--kima-color-focus-ring); outline-offset: -2px; } }
</style>
