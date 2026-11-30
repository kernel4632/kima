<!--
选择器：提供搜索、键盘单选和原生表单提交；items 格式为 { value, label, disabled, description }。
Vue 用 v-model 和 v-model:open 同步状态；原生 HTML 设置元素的 items 属性。
原生表单需要沿用本库的 light DOM 注册方式（shadowRoot: false）。
表单把字符串、数字、布尔值提交为字符串。对象和数组仍可用于 Vue/事件选择，
但原生表单会用 String(value) 提交（对象为 [object Object]）；表单请用唯一的字符串或数字 value。
form.reset() 恢复挂载时的 modelValue；清除选择返回 null，必填时为空值。
调用示例：
  <kima-select v-model="country" name="country" label="国家" :items="countries" searchable clearable />
  <kima-select v-model="choice" v-model:open="selectOpen" :items="items" placeholder="请选择" />
-->
<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useAttrs, useHost, useId, getCurrentInstance, watch } from "vue";
import { PopoverRoot, PopoverAnchor, PopoverPortal, PopoverContent } from "reka-ui";
import KimaIcon from "./icon.ce.vue";
import { useRemoteOptions } from "../../utils/remote-options.js";
import { ArrowDown01Icon, Cancel01Icon, Search01Icon } from "@hugeicons/core-free-icons";
import { useRipple } from "../../utils/ripple.js";
import { register, unregister } from "../../utils/popup-manager.js";

/* 模块加载即求值一次：Teleport 的 disabled 绑定在渲染期读这个常量，
 * 不会像 typeof document 那样在渲染函数里触碰全局对象（SSR 渲染会警告）。 */
const isBrowser = typeof document !== "undefined";

defineOptions({ inheritAttrs: false });
const attrs = useAttrs();
const host = getCurrentInstance().ce ? useHost() : null;

const props = defineProps({
  modelValue: {
    type: [String, Number, Boolean, Object, Array],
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
    default: "请选择",
  },
  disabled: Boolean,
  required: Boolean,
  name: String,
  searchable: Boolean,
  clearable: Boolean,
  open: Boolean,
  loader: { type: Function, default: undefined },
  debounce: { type: Number, default: 200 },
  retry: { type: Number, default: 0 },
});

const emit = defineEmits(["update:modelValue", "change", "update:open", "options-loading", "options-load", "options-error"]);

const root = ref(null);
const trigger = ref(null);
const popup = ref(null);
// 整块场地（__control）是"点得动的东西"，按下时整块亮一下。
// 亮层铺满整块底、由场地自己的圆角裁边，触发器或清除按钮都算在场地上。
const control = ref(null);
useRipple(control);
const searchInput = ref(null);
const nativeSelect = ref(null);
const optionElements = ref([]);
const query = ref("");
const activeIndex = ref(-1);
// 对象值保留调用方的身份，不转换成另一个 Proxy 后导致 Object.is 失配。
const localValue = shallowRef(props.modelValue);
const localOpen = ref(props.open && !props.disabled);
let ownerDocument;
let form;
let initialValue;
let resetTimer;
let restoreFocus = true;
const baseId = useId();
const triggerId = `kima-select-${baseId}-trigger`;
const listboxId = `kima-select-${baseId}-listbox`;
const hiddenSelectId = `kima-select-${baseId}-native`;
const popupId = `kima-select-${baseId}-popup`;

// 跟文本框同一套做法：组件不画标签，可访问名取调用方的 aria-label，其次 label 属性。
// 可见的「国家」两个字由使用者自己用普通排版文字写在自己的布局里。
const ariaLabel = computed(() => attrs["aria-label"] || attrs.ariaLabel || props.label || undefined);
const remoteLoader = computed(() => props.loader);
const remoteQuery = computed(() => query.value);
const { items: remoteItems, loading: remoteLoading, error: remoteError, retry: retryRemote } = useRemoteOptions(remoteLoader, remoteQuery, computed(() => props.debounce), computed(() => props.retry), emit);
const optionItems = computed(() => typeof props.loader === "function" ? remoteItems.value : props.items);
const visibleItems = computed(() => {
  const text = query.value.trim().toLocaleLowerCase();
  if (typeof props.loader === "function") return optionItems.value;
  if (!text) return optionItems.value;
  return optionItems.value.filter((item) => `${item.label} ${item.description || ""}`.toLocaleLowerCase().includes(text));
});
const selectedItem = computed(() => optionItems.value.find((item) => Object.is(item.value, localValue.value)));
const nativeValue = computed({
  get: () => selectedItem.value ? localValue.value : "",
  set: () => {
    const index = nativeSelect.value.selectedIndex;
    updateValue(index > 0 ? optionItems.value[index - 1].value : null);
  },
});
const enabledIndexes = computed(() => visibleItems.value.flatMap((item, index) => item.disabled ? [] : [index]));
const activeId = computed(() => localOpen.value && activeIndex.value >= 0 ? `${listboxId}-option-${activeIndex.value}` : undefined);

// --- 移动高亮，不把键盘焦点从搜索框中移走 ---
function highlight(index) {
  activeIndex.value = index;
  nextTick(() => optionElements.value[index]?.scrollIntoView({ block: "nearest" }));
}

function moveActive(step) {
  const count = enabledIndexes.value.length;
  if (!count) return;
  const current = enabledIndexes.value.indexOf(activeIndex.value);
  const next = current < 0 ? (step > 0 ? 0 : count - 1) : (current + step + count) % count;
  highlight(enabledIndexes.value[next]);
}

// --- 打开和关闭：不要求原生 HTML 的调用方每次都回写属性 ---
function openSelect() {
  if (props.disabled || localOpen.value) return;
  localOpen.value = true;
  emit("update:open", true);
}

function closeSelect(returnToTrigger = true) {
  if (!localOpen.value) return;
  restoreFocus = returnToTrigger;
  localOpen.value = false;
  emit("update:open", false);
}

function toggleSelect() {
  if (localOpen.value) closeSelect();
  else openSelect();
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
  if (open) register(popupId, { close: () => closeSelect(false), isInside: popupInside });
  else unregister(popupId);
}
let popupMounted = false;
watch(localOpen, syncPopup);
onMounted(() => { popupMounted = true; syncPopup(localOpen.value); });

// --- 提交一次选择；重复选择不重复发出 change ---
function updateValue(value) {
  if (props.disabled || Object.is(value, localValue.value)) return;
  localValue.value = value;
  emit("update:modelValue", value);
  emit("change", value);
}

function selectItem(item) {
  if (props.disabled || item.disabled) return;
  updateValue(item.value);
  closeSelect();
}

function clearValue() {
  updateValue(null);
  closeSelect();
  nextTick(() => trigger.value?.focus());
}

function resetValue(event) {
  // 原生 reset 可以被取消；等待默认动作完成后再同步显示与提交值。
  clearTimeout(resetTimer);
  resetTimer = setTimeout(() => {
    if (event.defaultPrevented) return;
    localValue.value = initialValue;
    nativeSelect.value.selectedIndex = optionItems.value.findIndex((item) => Object.is(item.value, initialValue)) + 1;
    closeSelect(false);
    emit("update:modelValue", initialValue);
  }, 0);
}

// --- 键盘：跳过禁用项；搜索时保留空格和输入法组合 ---
function handleKeydown(event) {
  if (props.disabled || event.isComposing) return;
  if (event.key === "Tab") {
    closeSelect(false); // Tab 继续前往下一个控件，不把焦点拉回来。
    return;
  }
  if (event.key === " " && event.target === searchInput.value) return;
  if (!["ArrowDown", "ArrowUp", "Home", "End", "Enter", " ", "Escape"].includes(event.key)) return;
  event.preventDefault();
  event.stopPropagation();

  if (event.key === "Escape") {
    closeSelect();
    return;
  }
  if (!localOpen.value) {
    openSelect();
    if (event.key === "ArrowUp" || event.key === "End") {
      nextTick(() => highlight(enabledIndexes.value.at(-1) ?? -1));
    } else if (event.key === "Home") {
      nextTick(() => highlight(enabledIndexes.value[0] ?? -1));
    }
    return;
  }
  if (event.key === "ArrowDown") moveActive(1);
  else if (event.key === "ArrowUp") moveActive(-1);
  else if (event.key === "Home") highlight(enabledIndexes.value[0] ?? -1);
  else if (event.key === "End") highlight(enabledIndexes.value.at(-1) ?? -1);
  else {
    const item = visibleItems.value[activeIndex.value];
    if (item) selectItem(item);
  }
}

// --- 焦点离开：composedPath 也能识别 Shadow DOM 内部点击；外点由 popup-manager 统一接 ---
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

function handleOutside(event) {
  const path = event.composedPath();
  /* popup 模板 ref 经 PopoverPortal 传送后不解析（实测恒为 null），
   * 弹层按类名查文档；弹层是传送进本文档的，ownerDocument 一致。
   * 外点由 popup-manager 统一接；这里只在焦点离开自己的场地时收尾，
   * 但要先排除"落到了别的弹层上"——互斥关闭会把焦点扔给别人，
   * 那不是外部点击。 */
  const popupEl = document.querySelector(".kima-select__popup");
  if (!localOpen.value || path.includes(root.value) || path.includes(popupEl)) return;
  if (focusLeftToAnotherPopup(path)) return;
  closeSelect(false);
}

watch(() => props.modelValue, (value) => { localValue.value = value; });
watch(() => props.open, (open) => { localOpen.value = open && !props.disabled; });
watch(() => props.disabled, (disabled) => { if (disabled) closeSelect(false); });

watch(localOpen, async (open, wasOpen) => {
  if (open) {
    query.value = "";
    const selected = visibleItems.value.findIndex((item) => Object.is(item.value, localValue.value) && !item.disabled);
    highlight(selected >= 0 ? selected : (enabledIndexes.value[0] ?? -1));
    await nextTick();
    if (localOpen.value) {
      (props.searchable ? searchInput.value : trigger.value)?.focus();
    }
  } else {
    if (wasOpen && restoreFocus) nextTick(() => { if (!localOpen.value) trigger.value?.focus(); });
    restoreFocus = true;
  }
}, { immediate: true });

/* M3E 弹层进出（bounce-open，与 menu.ce.vue 同一套机制）：
 * 官方 MenuElement.ts 306-320 = CSS animation scaleY 0→1 跑 spring-fast-spatial
 * 的 linear() 采样串；opacity 100ms 快进由 _tokens.scss 的 @starting-style 常驻
 * transition 接管，CSS 自己播，不需要挂类。这里只挂进退场的 keyframes 类：
 * Vue <Transition> 在 Reka Portal + force-mount 组合下 enter-active 不出现
 * （实测），watcher 手动挂/移除。leaving 必须同步置位——放 nextTick 里的话
 * v-if 同一帧已把弹层卸掉，退场永远播不出来。 */
const leaving = ref(false);
watch(localOpen, (open) => {
  if (open) {
    leaving.value = false;
    nextTick(() => {
      /* 弹层经 PopoverPortal 传送到 body：popup 模板 ref 在传送目标渲染前
       * 还是 null（实测 watcher 触发时 popup.value=false），nextTick 也追不上。
       * 弹层类名全库唯一，直接按类查文档，和 menu watcher 同一套做法。 */
      const node = document.querySelector(".kima-select__popup");
      if (!node || !localOpen.value) return;
      node.classList.remove("kima-popup-leave-active", "kima-popup-leave-to");
      const attach = () => {
        if (!localOpen.value || node.classList.contains("kima-popup-enter-active")) return;
        node.classList.add("kima-popup-enter-active");
        const clear = (event) => {
          if (event.target !== node) return; // 子元素（涟漪/选项行）的动画会冒泡
          node.classList.remove("kima-popup-enter-active");
          node.removeEventListener("animationend", clear);
        };
        node.addEventListener("animationend", clear);
      };
      /* Reka PopperContent 在定位完成前给弹层内联 animation:none（源码
       * PopperContent.js 275 行），内联样式压过类选择器——挂类必须等定位，
       * 定位完成以 data-side 属性出现为准（placed 事件同一帧写出）。 */
      if (node.hasAttribute("data-side")) attach();
      else {
        const observer = new MutationObserver(() => { if (node.hasAttribute("data-side")) { observer.disconnect(); attach(); } });
        observer.observe(node, { attributes: true, attributeFilter: ["data-side"] });
        setTimeout(() => { observer.disconnect(); attach(); }, 300); // 兜底：极端时定位失败也要进场
      }
    });
  } else {
    /* popup 模板 ref 经 Portal 传送后不解析（进场实测 popup.value=null），
     * 退场判定也按文档查：弹层在场才需要保层播退场。 */
    const node = document.querySelector(".kima-select__popup");
    if (!node) return;
    leaving.value = true; // 同步置位：渲染前保住弹层，退场播完再卸
    nextTick(() => {
      const el = document.querySelector(".kima-select__popup");
      if (!el || localOpen.value) return;
      el.classList.remove("kima-popup-enter-active");
      el.classList.add("kima-popup-leave-active", "kima-popup-leave-to");
      const done = (event) => {
        if (event && event.target !== el) return;
        leaving.value = false;
        el.classList.remove("kima-popup-leave-active", "kima-popup-leave-to");
        el.removeEventListener("transitionend", done);
      };
      el.addEventListener("transitionend", done);
      setTimeout(done, 140); // 官方退场 100ms，+40ms 兜底（transitionend 丢失时）
    });
  }
});

watch(visibleItems, () => {
  // 搜索结果或选项更新后，不让高亮指向另一条过期结果。
  const selected = visibleItems.value.findIndex((item) => Object.is(item.value, localValue.value) && !item.disabled);
  highlight(!query.value && selected >= 0 ? selected : (enabledIndexes.value[0] ?? -1));
});

onMounted(() => {
  initialValue = props.modelValue;
  form = nativeSelect.value.form;
  form?.addEventListener("reset", resetValue);
  ownerDocument = root.value.ownerDocument;
  ownerDocument.addEventListener("focusin", handleOutside);
});
onBeforeUnmount(() => {
  popupMounted = false;
  unregister(popupId);
  clearTimeout(resetTimer);
  form?.removeEventListener("reset", resetValue);
  ownerDocument.removeEventListener("focusin", handleOutside);
});
</script>

<template>
  <div ref="root" v-bind="{ ...attrs, id: host ? undefined : attrs.id }" class="kima-select" :class="{ 'kima-select--open': localOpen, 'kima-select--disabled': disabled }">
    <!-- PopoverRoot 只借 Popper 定位（锚定/翻转/碰撞），开关由组件自己的 localOpen 管理。
         不能挂 @update:open：Reka 的 PopoverContent 在 pointerdown 阶段就把「点在锚点上」
         当成点外部（锚点是 PopoverAnchor，不是 PopoverTrigger，triggerElement 为空，
         豁免不生效），先关后点、再被 @click 重新打开 —— 表现就是「再点不关」。
         外点与 Escape 由组件自己的 handleOutside / handleKeydown 负责，和 combobox 同一架构。 -->
    <PopoverRoot :open="localOpen" :modal="false">
      <PopoverAnchor as-child>
    <div ref="control" class="kima-select__control" :aria-disabled="disabled || undefined">
      <button
        :id="triggerId"
        ref="trigger"
        class="kima-select__trigger"
        type="button"
        role="combobox"
        :disabled="disabled"
        :aria-expanded="localOpen"
        :aria-controls="listboxId"
        aria-haspopup="listbox"
        :aria-label="ariaLabel"
        :aria-required="required || undefined"
        :aria-activedescendant="searchable ? undefined : activeId"
        @click="toggleSelect"
        @keydown="handleKeydown"
      >
        <span class="kima-select__trigger-label" :class="{ 'kima-select__trigger-label--placeholder': !selectedItem }">
          {{ selectedItem ? selectedItem.label : placeholder }}
        </span>
        <KimaIcon class="kima-select__arrow" :icon="ArrowDown01Icon" :size="20" aria-hidden="true" />
      </button>
      <Transition name="kima-fade">
      <button
        v-if="clearable && selectedItem"
        class="kima-select__clear"
        type="button"
        aria-label="清除选择"
        title="清除选择"
        :disabled="disabled"
        @click.stop="clearValue"
      >
        <KimaIcon :icon="Cancel01Icon" :size="18" aria-hidden="true" />
      </button>
      </Transition>
    </div>
      </PopoverAnchor>

    <!-- 原生选项保留真实值；阻止原生事件冒泡，只发出组件自己的 change。 -->
    <select
      ref="nativeSelect"
      v-model="nativeValue"
      :id="hiddenSelectId"
      class="kima-select__native"
      :name="name"
      :required="required"
      :disabled="disabled"
      tabindex="-1"
      aria-hidden="true"
      @input.stop
      @change.stop
      @invalid.prevent="trigger?.focus()"
    >
      <option value=""></option>
      <option
        v-for="(item, index) in optionItems"
        :key="index"
        :value="item.value"
        :disabled="item.disabled"
      >
        {{ item.label }}
      </option>
    </select>

    <!-- 弹层定位全交给 Reka Popper：翻转/碰撞/跟随滚动自动处理，零手算坐标。
         弹层动效按 M3E MenuElement.ts 一比一（纯 CSS，无 JS 动画库）：
         进场 bounce-open scaleY 弹簧 + opacity 100ms 快进（@starting-style）；
         退场 100ms 缩回 scaleY(0.8) + 淡出；origin 按翻转后方向（data-side）。
         force-mount + leaving：进退场类由 watcher 手动挂，播完再卸载。 -->
      <PopoverPortal :disabled="!isBrowser">
          <PopoverContent v-if="localOpen || leaving" as-child :side-offset="8" :collision-padding="12" position-strategy="fixed" avoid-collisions hide-when-detached force-mount>
            <div
              ref="popup"
              class="kima-select__popup"
              :data-kima-popup-owner="popupId"
            >
            <div v-if="searchable" class="kima-select__search-wrap">
              <KimaIcon class="kima-select__search-icon" :icon="Search01Icon" :size="18" aria-hidden="true" />
              <input
                ref="searchInput"
                v-model="query"
                class="kima-select__search"
                type="search"
                role="combobox"
                aria-label="搜索选项"
                aria-expanded="true"
                aria-autocomplete="list"
                :aria-controls="listboxId"
                :aria-activedescendant="activeId"
                @input.stop
                @change.stop
                @keydown="handleKeydown"
              >
            </div>

            <div :id="listboxId" class="kima-select__options" role="listbox" :aria-labelledby="triggerId" :aria-busy="remoteLoading || undefined">
              <div v-if="remoteLoading" class="kima-select__status" role="status">加载中…</div>
              <div v-else-if="remoteError" class="kima-select__status kima-select__status--error" role="alert">{{ remoteError }} <button type="button" @click="retryRemote">重试</button></div>
              <div
                v-for="(item, index) in visibleItems"
                :id="`${listboxId}-option-${index}`"
                :key="index"
                :ref="(element) => { optionElements[index] = element; }"
                class="kima-select__option"
                :class="{ 'kima-select__option--active': index === activeIndex, 'kima-select__option--selected': Object.is(item.value, localValue) }"
                role="option"
                :aria-selected="Object.is(item.value, localValue)"
                :aria-disabled="item.disabled || undefined"
                @pointerdown.prevent
                @click="selectItem(item)"
              >
                <span class="kima-select__option-copy">
                  <span class="kima-select__option-label">{{ item.label }}</span>
                  <span v-if="item.description" class="kima-select__option-description">{{ item.description }}</span>
                </span>
              </div>
            </div>
            <div v-if="!remoteLoading && !remoteError && visibleItems.length === 0" class="kima-select__empty" role="status">没有匹配选项</div>
            </div>
          </PopoverContent>
      </PopoverPortal>
    </PopoverRoot>
  </div>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

.kima-select {
  position: relative;
  display: inline-flex;
  width: 100%;
  min-width: 0;
  flex-direction: column;
  gap: var(--kima-space-1);
  color: var(--kima-color-on-surface);
  font-family: var(--kima-font-family);
}

/* 控件是一块完整的场地：触发器、箭头、清除按钮都是场地里的排布项。
 * 谁在谁就占自己那一格，多一个少一个由 flex 自动重排——
 * 不用绝对定位去猜坐标，也就不会出现图标叠在一起的情况。 */
.kima-select__control {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--kima-space-1);
  height: var(--kima-field-height);
  box-sizing: border-box;
  padding-right: var(--kima-space-2);
  /* 官方 Select 触发器（chunk 0krw1oe1f4-2d 明文）：57px、rounded-md 6、
   * 1px border + shadow-sm + bg-transparent——描边突出是选择器的官方模式
   * （文本输入框才是背景突出，两者不同源，勿混）。 */
  border: var(--kima-outline-width) solid var(--kima-color-input-border);
  border-radius: var(--kima-radius-input);
  background: transparent;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
  transition:
    background-color var(--kima-duration-effects) var(--kima-curve-standard),
    border-color var(--kima-duration-effects) var(--kima-curve-standard),
    opacity var(--kima-duration-effects) var(--kima-curve-standard);

  /* 点得动的东西都要有反馈：状态层、焦点环、涟漪，选择器只给这三样。
   * 不接按下回弹：点它是"展开面板"，触发器要一直停在打开状态，
   * 弹簧缩小再弹回的动势跟面板展开方向拧着，反而像点歪了。 */
  @include kima-state-layer;
  @include kima-ripple-host;

  /* 悬停是轻洗（官方 hover 5%）；打开的触发器是激活态，底更深一档。 */
  &:hover:not([aria-disabled="true"]) {
    background: var(--kima-color-wash-hover);
  }

  .kima-select--open & {
    background: var(--kima-color-wash-active);
  }

  /* 聚焦：官方 input-border-focus 描边加深档。 */
  &:focus-within {
    border-color: var(--kima-color-input-border-focus);
  }

  /* 打开的下拉仍要有"我停在这个框上"的提示，但不用第二圈线：
   * 底色已经升了一档，这就够了。 */
  .kima-select--open &:focus-within {
    border-color: var(--kima-color-input-border);
  }

  .kima-select--disabled & {
    cursor: not-allowed;
    opacity: var(--kima-opacity-disabled);
  }
}

/* 触发器是场地里"占满剩余宽度"的一项：文字在左，箭头在右。
 * 底色和圆角在 __control 上，它自己不再画框。 */
.kima-select__trigger {
  box-sizing: border-box;
  display: flex;
  flex: 1 1 auto;
  min-width: 0;
  height: 100%;
  align-items: center;
  justify-content: space-between;
  gap: var(--kima-space-3);
  padding: 0 0 0 var(--kima-field-padding);
  border: 0;
  color: var(--kima-color-on-surface);
  background: transparent;
  font: inherit;
  font-size: var(--kima-font-size-chrome);
  text-align: left;
  cursor: pointer;

  &:disabled {
    cursor: not-allowed;
  }
}

.kima-select__trigger-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.kima-select__trigger-label--placeholder,
.kima-select__search::placeholder {
  color: var(--kima-color-on-surface-variant);
}

.kima-select__arrow {
  flex: 0 0 auto;
  /* 单独放着时离右边缘 16px（场地 8 + 自己 8），跟旁边的清除按钮留出一个字的空。 */
  margin-right: var(--kima-space-2);
  color: var(--kima-color-on-surface-variant);
  transition: transform var(--kima-duration-fast) var(--kima-curve-standard);
}

.kima-select--open .kima-select__arrow {
  transform: rotate(180deg);
}

/* 清除按钮是场地里的普通一项，占 28px 的圆角格，谁也不压着谁。 */
.kima-select__clear {
  @include kima-motion-colors;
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
  }
}

.kima-select__native {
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

.kima-select__popup {
  box-sizing: border-box;
  /* 锚宽是下限：选项描述文字更长时弹层能撑开（width: max-content 随内容），
   * 保底 = max(锚宽, 180)。定位由 Reka Popper 接管。 */
  width: max-content;
  min-width: max(var(--reka-popper-anchor-width, 0px), 180px);
  max-width: calc(100vw - 24px);
  z-index: 20;
  max-height: min(360px, var(--reka-popper-available-height, 50vh));
  overflow: auto;
  padding: var(--kima-space-2);
  border: 0;
  border-radius: var(--kima-radius-lg);
  /* 弹层是实色：它是浮在内容之上的一层，必须挡住背后，不能透。 */
  background: var(--kima-color-popup);
  box-shadow: var(--kima-elevation-3);
}

/* transform-origin 按 M3E 官方锚点方向（MenuElement.ts 328-333：
 * --bottom 态→top / --top 态→bottom）。Reka 把翻转后的真实方向写在
 * data-side 上（期望方向写 props.placement，翻转后 data-side 才是真相），
 * 弹层从锚点往下开 = 向上生长 = origin top。 */
.kima-select__popup[data-side="bottom"] { transform-origin: top; }
.kima-select__popup[data-side="top"] { transform-origin: bottom; }

.kima-select__search-wrap {
  position: relative;
  display: flex;
  align-items: center;
  margin-bottom: var(--kima-space-2);
}

.kima-select__search-icon {
  position: absolute;
  left: var(--kima-space-3);
  color: var(--kima-color-on-surface-variant);
  pointer-events: none;
}
.kima-select__search {
  box-sizing: border-box;
  width: 100%;
  min-height: var(--kima-touch-target);
  padding: 0 var(--kima-space-3) 0 40px;
  border: 0;
  border-radius: var(--kima-radius-control);
  color: var(--kima-color-on-surface);
  /* 搜索框跟页面里的输入框同一个做法：靠底色认出来，聚焦时叠一圈主色，
   * 不画描边。弹层是实色底，叠一层半透明的 on-surface 就看得出来。 */
  background: var(--kima-color-layer-2);
  font: inherit;
  outline: none;

  &:focus {
    background: var(--kima-color-layer-3);
    box-shadow: inset 0 0 0 var(--kima-outline-width-focused) var(--kima-color-focus-ring);
  }
}

.kima-select__options {
  display: grid;
  gap: var(--kima-space-1);
}

.kima-select__option {
  display: flex;
  min-height: 44px;
  align-items: center;
  justify-content: space-between;
  gap: var(--kima-space-3);
  padding: var(--kima-space-2) var(--kima-space-3);
  border-radius: var(--kima-radius-s);
  color: var(--kima-color-on-surface);
  cursor: pointer;
  /* 悬停/高亮是"亮起来"，得看得见过程：底色和文字色都过渡，不瞬切。 */
  transition:
    background-color var(--kima-duration-effects) var(--kima-curve-standard),
    color var(--kima-duration-effects) var(--kima-curve-standard);

  /* 选项行的悬停/键盘高亮：官方一律 wash 5-6%，不亮化。 */
  &:hover,
  &:focus-visible,
  &--active {
    background: var(--kima-color-wash-hover);
  }

  &:focus-visible {
    outline: 2px solid var(--kima-color-focus-ring);
    outline-offset: -2px;
  }

  &--selected {
    color: var(--kima-color-accent);
  }

  &[aria-disabled="true"] {
    cursor: not-allowed;
    opacity: var(--kima-opacity-disabled);
  }
}

.kima-select__option-copy {
  min-width: 0;
  display: grid;
  gap: var(--kima-space-1);
}

.kima-select__option-label,
.kima-select__option-description {
  overflow-wrap: anywhere;
}

@media (prefers-reduced-motion: reduce) {
  .kima-select__trigger,
  .kima-select__arrow,
  .kima-select__option {
    transition: none;
  }
}

.kima-select__option-description,
.kima-select__empty {
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-label-medium);
}

.kima-select__empty,
.kima-select__status {
  padding: var(--kima-space-3);
  text-align: center;
}
.kima-select__status--error { color: var(--kima-color-error); }
.kima-select__status button { margin-inline-start: var(--kima-space-2); color: var(--kima-color-accent); background: transparent; border: 0; font: inherit; text-decoration: underline; cursor: pointer; }
</style>
