<!--
组合框：用 items { value, label, disabled, description } 提供可输入、可过滤的单选框。
modelValue 保存选中 value；freeSolo 为 true 时，输入的自由文本也会成为 modelValue。
原生表单提交 modelValue；对象会按 String(value) 提交。input 表示当前文字，change 只在确认值变化后发送一次。
Vue 用 v-model 和 v-model:open 同步状态；调用示例：
  <kima-combobox v-model="country" name="country" label="国家" :items="countries" searchable clearable />
  <kima-combobox v-model="tag" :items="tags" free-solo searchable @input="onText" />
-->
<script setup>
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useAttrs, useHost, useId, watch } from "vue";
import { PopoverRoot, PopoverAnchor, PopoverPortal, PopoverContent } from "reka-ui";
import KimaIcon from "./icon.ce.vue";
import { useRemoteOptions } from "../../utils/remote-options.js";
import { ArrowDown01Icon, Cancel01Icon, Search01Icon } from "@hugeicons/core-free-icons";
import { useNormalizedRadius } from "../../utils/radius.js";
import { useRipple } from "../../utils/ripple.js";
import { register, unregister } from "../../utils/popup-manager.js";
import { useModelState } from "../../utils/model.js";
import { cancelPopupLeave, playPopupLeave } from "../../utils/popup-motion.js";

/* 模块加载即求值一次：Portal 在 SSR 渲染期不触碰 document。 */
const isBrowser = typeof document !== "undefined";

defineOptions({ inheritAttrs: false });

const props = defineProps({
  modelValue: {
    type: [String, Number, Boolean],
    default: null,
  },
  items: {
    type: Array,
    default: () => [],
  },
  label: {
    type: String,
    default: "",
  },
  placeholder: {
    type: String,
    default: "请选择或输入",
  },
  name: String,
  required: Boolean,
  disabled: Boolean,
  clearable: Boolean,
  searchable: {
    type: Boolean,
    default: true,
  },
  open: Boolean,
  freeSolo: Boolean,
  loader: { type: Function, default: undefined },
  debounce: { type: Number, default: 200 },
  retry: { type: Number, default: 0 },
  // 感知圆角：作用在下拉弹面上；不传时保持 12px 原值。
  radius: {
    type: [String, Number],
    default: null,
  },
});

const emit = defineEmits(["input", "update:modelValue", "change", "update:open", "options-loading", "options-load", "options-error"]);
const attrs = useAttrs();
const host = getCurrentInstance()?.ce ? useHost() : null;
const forwardedAttrs = computed(() => host ? { ...attrs, id: undefined } : attrs);

const root = ref(null);
const control = ref(null);
useRipple(control);
const input = ref(null);
const popup = ref(null);
const { radiusAttrs, radiusStyle } = useNormalizedRadius(popup, () => props.radius);
const nativeInput = ref(null);
const optionElements = ref([]);
const query = ref("");
const activeIndex = ref(-1);
const localValue = shallowRef(props.modelValue);
const committedValue = shallowRef(props.modelValue);
// 显式传入 open 即受控：只发请求，内部视觉跟着 prop 走（见 utils/model.js）。
// disabled 叠加在模型值之上：禁用时任何来源的 open 都不展开。
const [modelOpen, setOpen] = useModelState(props, "open", emit);
const localOpen = computed(() => modelOpen.value && !props.disabled);
const baseId = `kima-combobox-${useId()}`;
const inputId = `${baseId}-input`;
const listboxId = `${baseId}-listbox`;
const popupId = `${baseId}-popup`;
let ownerDocument;
let form;
let initialValue;
let restoreFocus = true;

const remoteLoader = computed(() => props.loader);
const remoteQuery = computed(() => query.value);
const { items: remoteItems, loading: remoteLoading, error: remoteError, retry: retryRemote } = useRemoteOptions(remoteLoader, remoteQuery, computed(() => props.debounce), computed(() => props.retry), emit);
const optionItems = computed(() => typeof props.loader === "function" ? remoteItems.value : props.items);
const selectedItem = computed(() => optionItems.value.find((item) => Object.is(item?.value, localValue.value)) || null);
const visibleItems = computed(() => {
  const text = props.searchable ? query.value.trim().toLocaleLowerCase() : "";
  if (typeof props.loader === "function" || !text) return optionItems.value;
  return optionItems.value.filter((item) => `${item?.label || ""} ${item?.description || ""}`.toLocaleLowerCase().includes(text));
});
const nativeValue = computed(() => localValue.value === null || localValue.value === undefined ? "" : String(localValue.value));
const activeId = computed(() => localOpen.value && activeIndex.value >= 0 ? `${listboxId}-option-${activeIndex.value}` : undefined);
const canClear = computed(() => props.clearable && (localValue.value !== null && localValue.value !== undefined && localValue.value !== "" || query.value.length > 0));

function setOptionRef(element, index) {
  if (element) optionElements.value[index] = element;
  else delete optionElements.value[index];
}

function enabledIndexes() {
  return visibleItems.value.flatMap((item, index) => item?.disabled ? [] : [index]);
}

function firstEnabledIndex() {
  return enabledIndexes()[0] ?? -1;
}

function lastEnabledIndex() {
  const indexes = enabledIndexes();
  return indexes[indexes.length - 1] ?? -1;
}

function selectedVisibleIndex() {
  const index = visibleItems.value.findIndex((item) => Object.is(item?.value, localValue.value) && !item.disabled);
  return index >= 0 ? index : firstEnabledIndex();
}

function setActive(index, focus = false) {
  if (index < 0 || !visibleItems.value[index] || visibleItems.value[index].disabled) return;
  activeIndex.value = index;
  nextTick(() => {
    if (focus) optionElements.value[index]?.focus();
    optionElements.value[index]?.scrollIntoView({ block: "nearest" });
  });
}

function moveActive(step) {
  const indexes = enabledIndexes();
  if (!indexes.length) return;
  const current = indexes.indexOf(activeIndex.value);
  const next = current < 0 ? (step > 0 ? 0 : indexes.length - 1) : (current + step + indexes.length) % indexes.length;
  setActive(indexes[next]);
}

function emitCommittedChange(value) {
  if (Object.is(value, committedValue.value)) return;
  committedValue.value = value;
  emit("change", value);
}

function setModelValue(value, commit = false) {
  if (!Object.is(value, localValue.value)) {
    localValue.value = value;
    emit("update:modelValue", value);
  }
  if (commit) emitCommittedChange(value);
}

function selectedText() {
  return selectedItem.value ? selectedItem.value.label : "";
}

function openCombobox() {
  if (props.disabled || localOpen.value) return;
  setOpen(true);
  activeIndex.value = selectedVisibleIndex();
}

function closeCombobox(returnFocus = true) {
  if (!localOpen.value) return;
  restoreFocus = returnFocus;
  setOpen(false);
}

/* 小弹层登记：打开进全局互斥表，关闭/卸载注销；外点由 popup-manager 统一判。
 * 弹层经 Portal 送到 body，root 覆盖不到，用 data-kima-popup-owner 标记认领
 * （class 查询在多实例/退场残留时会指错节点）。 */
function popupInside(path) {
  if (path.includes(root.value)) return true;
  return path.some((node) => node?.dataset?.kimaPopupOwner === popupId);
}
function syncPopup(open) {
  if (!popupMounted) return;
  if (open) register(popupId, { close: () => { commitInput(); closeCombobox(false); }, isInside: popupInside });
  else unregister(popupId);
}
let popupMounted = false;
watch(localOpen, syncPopup);
onMounted(() => { popupMounted = true; syncPopup(localOpen.value); });

/* 小浮层进出（实现见 utils/popup-motion.js）：
 * 弹层只在打开 / 退场期间挂载——包装层每次打开都是新的，上一轮定位留下的
 * --reka-popper-available-height 不会先把高度夹住，flip 才能按自然高度
 * 决定往上还是往下开。进场由 @starting-style 自播，退场类由 watcher 手动挂。
 * leaving 必须同步置位：放 nextTick 里的话 v-if 同一帧已把弹层卸掉。 */
const leaving = ref(false);
let leaveSeq = 0;
watch(localOpen, (open) => {
  if (open) {
    leaveSeq += 1;
    leaving.value = false;
    const node = popupElement();
    if (node) {
      cancelPopupLeave(node);
      node.inert = false;
      node.removeAttribute("aria-hidden");
    }
    return;
  }
  if (!popupElement()) return;
  leaving.value = true; // 同步置位：渲染前保住弹层
  nextTick(() => {
    const node = popupElement();
    if (!node || localOpen.value) return;
    node.inert = true;
    node.setAttribute("aria-hidden", "true");
    const seq = ++leaveSeq;
    playPopupLeave(node, () => {
      if (seq !== leaveSeq) return;
      leaving.value = false;
    });
  });
});

function commitInput() {
  if (props.freeSolo) {
    const value = query.value === "" ? null : query.value;
    setModelValue(value);
    emitCommittedChange(value);
  } else {
    query.value = selectedText();
  }
}

function selectItem(item) {
  if (props.disabled || item?.disabled) return;
  query.value = item.label;
  setModelValue(item.value, true);
  closeCombobox(true);
}

function selectActive() {
  const item = visibleItems.value[activeIndex.value];
  if (item) selectItem(item);
  else if (props.freeSolo) {
    commitInput();
    closeCombobox(true);
  }
}

function clearValue() {
  query.value = "";
  setModelValue(null, true);
  closeCombobox(true);
  nextTick(() => input.value?.focus());
}

function handleInput(event) {
  if (props.disabled) return;
  query.value = event.target.value;
  emit("input", query.value);
  if (!localOpen.value) openCombobox();
  if (props.freeSolo) setModelValue(query.value === "" ? null : query.value);
}

function handleKeydown(event) {
  if (props.disabled || event.isComposing) return;
  if (event.key === "Tab") {
    commitInput();
    closeCombobox(false);
    return;
  }
  if (!["ArrowDown", "ArrowUp", "Home", "End", "Enter", " ", "Escape"].includes(event.key)) return;
  event.preventDefault();
  event.stopPropagation();

  if (event.key === "Escape") {
    query.value = selectedText();
    closeCombobox(true);
    return;
  }
  if (!localOpen.value) {
    openCombobox();
    if (event.key === "ArrowUp" || event.key === "End") nextTick(() => setActive(lastEnabledIndex()));
    else if (event.key === "Home") nextTick(() => setActive(firstEnabledIndex()));
    return;
  }
  if (event.key === "ArrowDown") moveActive(1);
  else if (event.key === "ArrowUp") moveActive(-1);
  else if (event.key === "Home") setActive(firstEnabledIndex());
  else if (event.key === "End") setActive(lastEnabledIndex());
  else selectActive();
}

/* 焦点落到别的小弹层（触发钮 / 浮层）时不是"外部操作"：
 * 互斥关闭时 Reka 的 FocusScope 会把焦点还原给邻座触发钮，不能因此再关一次。 */
function focusLeftToAnotherPopup(path) {
  return path.some((node) => {
    if (!node || typeof node.getAttribute !== "function") return false;
    if (node.getAttribute("aria-haspopup") !== null) return true;
    const owner = node.dataset?.kimaPopupOwner;
    return typeof owner === "string" && owner !== popupId;
  });
}

function popupElement() {
  return ownerDocument?.querySelector(`[data-kima-popup-owner="${popupId}"]`) || popup.value || null;
}

function handleOutside(event) {
  const path = event.composedPath();
  /* 弹层被 Portal 送到 body：点它不算"外部"（root 判定覆盖不了），要一并豁免。
   * 外点由 popup-manager 统一接；这里只在焦点离开时收尾。 */
  if (!localOpen.value || path.includes(root.value) || path.includes(popupElement())) return;
  if (focusLeftToAnotherPopup(path)) return;
  commitInput();
  closeCombobox(false);
}

function handleInvalid(event) {
  event.preventDefault();
  nextTick(() => input.value?.focus());
}

function handleReset(event) {
  queueMicrotask(() => {
    if (event.defaultPrevented) return;
    const changed = !Object.is(localValue.value, initialValue);
    localValue.value = initialValue;
    committedValue.value = initialValue;
    query.value = optionItems.value.find((item) => Object.is(item?.value, initialValue))?.label || (props.freeSolo && initialValue != null ? String(initialValue) : "");
    closeCombobox(false);
    if (nativeInput.value) nativeInput.value.value = initialValue == null ? "" : String(initialValue);
    if (changed) emit("update:modelValue", initialValue);
  });
}

watch(() => props.modelValue, (value) => {
  localValue.value = value;
  committedValue.value = value;
  query.value = optionItems.value.find((item) => Object.is(item?.value, value))?.label || (props.freeSolo && value != null ? String(value) : "");
});
watch(() => props.items, () => {
  if (!localOpen.value) query.value = selectedText();
}, { deep: true });
watch(() => props.disabled, (disabled) => { if (disabled) closeCombobox(false); });
watch(visibleItems, () => {
  activeIndex.value = selectedVisibleIndex();
});
watch(localOpen, (open, wasOpen) => {
  if (open) nextTick(() => input.value?.focus());
  else if (wasOpen && restoreFocus) nextTick(() => input.value?.focus());
  restoreFocus = true;
}, { immediate: true });

onMounted(() => {
  initialValue = localValue.value;
  query.value = selectedText() || (props.freeSolo && initialValue != null ? String(initialValue) : "");
  form = nativeInput.value?.form;
  form?.addEventListener("reset", handleReset);
  ownerDocument = root.value.ownerDocument;
  ownerDocument.addEventListener("focusin", handleOutside);
});

onBeforeUnmount(() => {
  popupMounted = false;
  unregister(popupId);
  form?.removeEventListener("reset", handleReset);
  ownerDocument?.removeEventListener("focusin", handleOutside);
});
</script>

<template>
  <div
    ref="root"
    v-bind="forwardedAttrs"
    class="kima-combobox"
    :class="{ 'kima-combobox--open': localOpen, 'kima-combobox--disabled': disabled }"
  >
    <!-- PopoverRoot 只借 Popper 定位（锚定/翻转/碰撞），开关由组件自己的 localOpen 管理。 -->
    <PopoverRoot :open="localOpen" :modal="false">
      <PopoverAnchor as-child>
    <div ref="control" class="kima-combobox__control" :aria-disabled="disabled || undefined">
      <KimaIcon v-if="searchable" class="kima-combobox__search-icon" :icon="Search01Icon" :size="18" aria-hidden="true" />
      <input
        :id="inputId"
        ref="input"
        class="kima-combobox__input"
        type="text"
        role="combobox"
        :value="query"
        :placeholder="placeholder"
        :readonly="!searchable"
        :disabled="disabled"
        :aria-expanded="localOpen"
        :aria-controls="listboxId"
        aria-haspopup="listbox"
        aria-autocomplete="list"
        :aria-label="attrs['aria-label'] || attrs.ariaLabel || label || undefined"
        :aria-required="required || undefined"
        :aria-activedescendant="activeId"
        @focus="openCombobox"
        @click="openCombobox"
        @input.stop="handleInput"
        @change.stop="commitInput"
        @keydown="handleKeydown"
      >
      <Transition name="kima-fade"><button
        v-if="canClear"
        class="kima-combobox__clear"
        type="button"
        aria-label="清除输入"
        title="清除输入"
        :disabled="disabled"
        @click="clearValue"
      >
        <KimaIcon :icon="Cancel01Icon" :size="18" aria-hidden="true" />
      </button></Transition>
      <button class="kima-combobox__toggle" type="button" :disabled="disabled" aria-label="显示选项" @mousedown.prevent @click="localOpen ? closeCombobox(true) : openCombobox()">
        <KimaIcon class="kima-combobox__arrow" :icon="ArrowDown01Icon" :size="20" aria-hidden="true" />
      </button>
    </div>
      </PopoverAnchor>

    <input
      ref="nativeInput"
      class="kima-combobox__native"
      type="text"
      :name="name"
      :value="nativeValue"
      :required="required"
      :disabled="disabled"
      tabindex="-1"
      aria-hidden="true"
      @input.stop
      @change.stop
      @invalid="handleInvalid"
    >

    <!-- 弹层定位交给 Reka Popper：碰撞翻转自动处理，零手算坐标。
         弹层只在打开 / 退场期间挂载：包装层每次都是新的，flip 才能按自然高度
         决定上下（先挂载会让它按旧可用高度把弹面压扁，导致永不翻转）。
         进场由 _tokens.scss 的 @starting-style 自播，退场由 script 播放。 -->
      <PopoverPortal :disabled="!isBrowser">
        <PopoverContent v-if="localOpen || leaving" as-child align="start" :side-offset="8" :collision-padding="12" position-strategy="fixed" avoid-collisions hide-when-detached force-mount>
<div ref="popup" v-bind="radiusAttrs" :style="radiusStyle" class="kima-combobox__popup" :data-kima-popup-owner="popupId">
        <div :id="listboxId" class="kima-combobox__options" role="listbox" :aria-labelledby="inputId" :aria-busy="remoteLoading || undefined">
          <div v-if="remoteLoading" class="kima-combobox__status" role="status">加载中…</div>
          <div v-else-if="remoteError" class="kima-combobox__status kima-combobox__status--error" role="alert">{{ remoteError }} <button type="button" @click="retryRemote">重试</button></div>
          <div
            v-for="(item, index) in visibleItems"
            :id="`${listboxId}-option-${index}`"
            :key="index"
            :ref="(element) => setOptionRef(element, index)"
            class="kima-combobox__option"
            :class="{ 'kima-combobox__option--active': index === activeIndex, 'kima-combobox__option--selected': Object.is(item.value, localValue) }"
            role="option"
            :aria-selected="Object.is(item.value, localValue)"
            :aria-disabled="item.disabled || undefined"
            tabindex="-1"
            @pointerdown.prevent
            @click="selectItem(item)"
          >
            <span class="kima-combobox__option-copy">
              <span class="kima-combobox__option-label">{{ item.label }}</span>
              <span v-if="item.description" class="kima-combobox__option-description">{{ item.description }}</span>
            </span>
          </div>
          <div v-if="!remoteLoading && !remoteError && visibleItems.length === 0" class="kima-combobox__empty" role="status">没有匹配选项</div>
        </div>
      </div>
        </PopoverContent>
      </PopoverPortal>
    </PopoverRoot>
  </div>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;
.kima-combobox {
  position: relative;
  display: inline-flex;
  width: 100%;
  max-width: 360px;
  min-width: 0;
  flex-direction: column;
  gap: var(--kima-space-1);
  color: var(--kima-color-on-surface);
  font-family: var(--kima-font-family);
}

/* 控件是一块完整的场地：搜索图标、输入框、清除按钮、下拉按钮都是场地里的排布项。
 * 谁在谁就占自己那一格，多一个少一个由 flex 自动重排——
 * 不用绝对定位去猜坐标，也就不会出现图标叠在一起的情况。 */
.kima-combobox__control {
  @include kima-state-layer;
  @include kima-ripple-host;
  position: relative;
  display: flex;
  height: var(--kima-field-height);
  align-items: center;
  gap: var(--kima-space-1);
  box-sizing: border-box;
  padding-right: var(--kima-space-2);
  /* combobox 是输入族：官方背景突出模式（--input 底），描边为辅助。 */
  border: var(--kima-outline-width) solid var(--kima-color-input-border);
  border-radius: var(--kima-radius-input);
  background: var(--kima-color-input-bg);
  transition:
    background-color var(--kima-duration-effects) var(--kima-curve-standard),
    box-shadow var(--kima-duration-effects) var(--kima-curve-standard);

  /* 聚焦时底色升一档，再叠一圈主色。和文本框用同一种提示。 */
  &:focus-within,
  .kima-combobox--open & {
    background: var(--kima-color-wash-hover);
  }

  &:focus-within {
    border-color: var(--kima-color-input-border-focus);
  }
}

/* 输入框铺满剩下的宽度，左右都是并排项，不用留白给绝对定位的图标。 */
.kima-combobox__input {
  box-sizing: border-box;
  flex: 1 1 auto;
  min-width: 0;
  height: 100%;
  padding: 0 var(--kima-space-2) 0 var(--kima-field-padding);
  font-size: var(--kima-font-size-chrome);
  border: 0;
  border-radius: inherit;
  color: var(--kima-color-on-surface);
  background: transparent;
  font: inherit;
  outline: none;

  &:disabled {
    cursor: not-allowed;
    opacity: var(--kima-opacity-disabled);
  }

  &::placeholder {
    color: var(--kima-color-on-surface-variant);
  }
}

.kima-combobox__search-icon {
  flex: 0 0 auto;
  margin-left: var(--kima-space-3);
  color: var(--kima-color-on-surface-variant);
  pointer-events: none;
}

/* 有搜索图标时，输入框左边的留白交给图标占位，文字挨着图标起步。 */
.kima-combobox__search-icon + .kima-combobox__input {
  padding-left: var(--kima-space-1);
}

/* 清除和下拉按钮都是场地里 28px 的圆角格，各占各的位置，谁也不压着谁。 */
.kima-combobox__clear,
.kima-combobox__toggle {
  flex: 0 0 auto;
  display: inline-flex;
  width: 28px;
  height: 28px;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: var(--kima-radius-full);
  color: var(--kima-color-on-surface-variant);
  background: transparent;
  cursor: pointer;
  @include kima-motion-colors;

  &:hover:not(:disabled),
  &:focus-visible {
    background: var(--kima-color-wash-hover);
  }

  &:focus-visible {
    outline: 2px solid var(--kima-color-focus-ring);
    outline-offset: 1px;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: var(--kima-opacity-disabled);
  }
}

.kima-combobox__arrow {
  transition: transform var(--kima-duration-fast) var(--kima-curve-standard);
}

.kima-combobox--open .kima-combobox__arrow {
  transform: rotate(180deg);
}

.kima-combobox__native {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  border: 0;
  clip: rect(0 0 0 0);
  clip-path: inset(50%);
  white-space: nowrap;
}

.kima-combobox__popup {
  box-sizing: border-box;
  /* 锚宽是下限不是精确值：选项内容更长时弹层能撑开（max-content 随内容）。
   * 定位由 Reka Popper 内联接管。 */
  z-index: 20;
  width: max-content;
  min-width: var(--reka-popper-anchor-width, 100%);
  max-width: calc(100vw - 24px);
  max-height: min(360px, var(--reka-popper-available-height, 50vh));
  overflow: auto;
  padding: var(--kima-space-2);
  border: 0;
  /* 圆角落在弹面自身；不传 radius 时就是这一档。 */
  @include kima-radius(var(--kima-radius-lg));
  /* 弹层是实色：它是浮在内容之上的一层，必须挡住背后，不能透。 */
  background: var(--kima-color-popup);
  box-shadow: var(--kima-elevation-3);
}

/* transform-origin / 高度伸缩由 _tokens.scss 的小浮层选择器组统一管。 */

.kima-combobox__options {
  display: grid;
  gap: var(--kima-space-1);
}

.kima-combobox__option {
  display: flex;
  min-height: 44px;
  align-items: center;
  justify-content: space-between;
  gap: var(--kima-space-3);
  padding: var(--kima-space-2) var(--kima-space-3);
  border-radius: var(--kima-radius-s);
  color: var(--kima-color-on-surface);
  cursor: pointer;
  /* 选项行是点选控件，不是正文：双击或拖动时不该把"Vue""描述"拖成选区。
   * 与 select 同族同规则；加在行上、不加在弹层上，弹层内可复制详情仍能 opt-in。
   * 空态行（没有匹配选项）不在此列：那是解释性文案，保留可选。 */
  user-select: none;
  /* 悬停/高亮是"亮起来"，得看得见过程：底色和文字色都过渡，不瞬切。 */
  transition:
    background-color var(--kima-duration-effects) var(--kima-curve-standard),
    color var(--kima-duration-effects) var(--kima-curve-standard);

  /* 选项行的悬停/键盘高亮：官方一律 wash 5-6%，不亮化。 */
  &:hover,
  &--active {
    background: var(--kima-color-wash-hover);
  }

  &:focus-visible {
    outline: 2px solid var(--kima-color-focus-ring);
    outline-offset: -2px;
  }

  /* 选中项是"容器色底"，文字必须配 on-primary-container：
   * 容器色在浅色主题下本身就是浅底，用 primary 当文字色就成了浅字浅底，看不清。 */
  &--selected {
    color: var(--kima-color-on-accent-secondary);
    background: var(--kima-color-accent-secondary);
  }

  /* 选中项被悬停或键盘高亮时，底色从容器色派生，不落回通用悬停色：
   * 换回 layer-3 会让"容器文字 + 深灰底"配成一对，对比度就掉了。 */
  &--selected:hover,
  &--selected.kima-combobox__option--active {
    background: var(--kima-color-accent-secondary-hover);
  }

  &[aria-disabled="true"] {
    cursor: not-allowed;
    opacity: var(--kima-opacity-disabled);
  }
}

.kima-combobox__option-copy {
  min-width: 0;
  display: grid;
  gap: var(--kima-space-1);
}

.kima-combobox__option-label,
.kima-combobox__option-description {
  overflow-wrap: anywhere;
}

.kima-combobox__option-description,
.kima-combobox__empty {
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-label-medium);
}

.kima-combobox__empty,
.kima-combobox__status {
  padding: var(--kima-space-3);
  text-align: center;
}
.kima-combobox__status--error { color: var(--kima-color-error); }
.kima-combobox__status button { margin-inline-start: var(--kima-space-2); color: var(--kima-color-accent); background: transparent; border: 0; font: inherit; text-decoration: underline; cursor: pointer; }

@media (prefers-reduced-motion: reduce) {
  .kima-combobox__arrow,
  .kima-combobox__option {
    transition: none;
  }
}
</style>
