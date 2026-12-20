<!-- 输入框：填充胶囊样式，单行/多行、前置图标、左侧控件、右侧操作、清除按钮都在一个组件里。
     单行多行共用一套 flex 布局：图标、控件、清除、操作全在普通流里，间距全靠 gap；
     字段属性只有一份绑定，清除按钮全组件只有一个。
     带 items 就是下拉字段（main 的 select/combobox 吞并进来了）：字段旁出箭头、弹层列表，
     点字段或点箭头切换展开收起、打字即时过滤、回车挑选、Escape 还原关闭；freeSolo 让打的字直接成为值。
     值语义：不带 items 时是纯文本；带 items 时是选中项的 value（或 freeSolo 的自由文本），null 为空。
     弹层定位交给 reka-ui Popper（锚定/翻转/碰撞），进场 @starting-style 自播、退场播完再卸载。
     键盘（下拉模式）：方向键/Home/End 移高亮、Enter 挑选、Escape 关闭、Tab 关闭并提交；空格是打字不抢。
     原生表单：下拉模式用隐藏 input 提交 String(value)；change 只在值确认后发一次，input 每键发文字。
     caption 属性（或 #caption 插槽）在字段上方画小字号字段名——表单字段形态，成组字段用。
效果：
{
  "默认": { "placeholder": "输入内容" },
  "带顶部标签": { "caption": "模型 ID", "modelValue": "gpt-4o-mini", "placeholder": "字段名画在上方" },
  "带图标": { "placeholder": "搜索", "icon": "hugeicons:search-01", "height": 40 },
  "有内容可清除": { "modelValue": "已输入的内容", "clearable": true },
  "密码": { "type": "password", "placeholder": "密码", "icon": "hugeicons:lock-password" },
  "密码显隐": { "type": "password", "modelValue": "secret-pass", "placeholder": "点眼睛切换显隐" },
  "多行": { "multiline": true, "rows": 2, "modelValue": "固定两行高度，超出内部滚动", "placeholder": "写点什么…" },
  "自动增高": { "multiline": true, "grow": true, "rows": 2, "placeholder": "随内容自动增高" },
  "自动增高限高": { "multiline": true, "grow": true, "rows": 2, "maxHeight": 120, "placeholder": "超过高度内部滚动" },
  "聚焦高亮": { "placeholder": "聚焦时外圈高亮", "focusRing": true },
  "错误": { "modelValue": "不接受的输入", "invalid": true },
  "禁用": { "modelValue": "禁用状态", "disabled": true },
  "下拉选择": { "modelValue": "hz", "clearable": true, "items": [ { "value": "hz", "label": "杭州", "description": "浙江省" }, { "value": "sh", "label": "上海" }, { "value": "bj", "label": "北京", "description": "直辖市" } ] },
  "下拉可过滤": { "placeholder": "输入或选择", "items": [ { "value": "cn", "label": "中国" }, { "value": "jp", "label": "日本" }, { "value": "fr", "label": "法国" } ] },
  "自由文本下拉": { "placeholder": "输入新标签", "freeSolo": true, "items": [ { "value": "cn", "label": "中国" }, { "value": "jp", "label": "日本" } ] }
}
-->
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from "vue";
import { useRadius } from "../utils/radius.ts";
import { AnimatePresence, animate, motion } from "motion-v";
import { readStandardMotion } from "../utils/motion.ts";
import { PopoverRoot, PopoverAnchor, PopoverPortal, PopoverContent } from "reka-ui";
import KimaIcon from "./icon.ce.vue";

/* Portal 在 SSR 渲染期不触碰 document：模块加载即求值一次。 */
const isBrowser = typeof document !== "undefined";
/* 弹层退场时长与 CSS 过渡（fast 档）对齐，播完再卸载。 */
const LEAVE_MS = 160;

type SelectItem = { value: string | number | boolean; label: string; disabled?: boolean; description?: string };

defineOptions({ inheritAttrs: false });

const model = defineModel<string | number | boolean | null>({ default: null });
const openModel = defineModel<boolean>("open", { default: false });

const props = withDefaults(defineProps<{
  /** 原生 input 类型，如 text / password / email。 */
  type?: string;
  /** 字段盒圆角：数字 px / full 药丸 / none 直角；不传走归一公式（0.3 × 短边）。 */
  radius?: string | number | null;
  placeholder?: string;
  /** 顶部标签：字段名画在字段上方、小字号 on-surface-variant；#caption 插槽可自定义内容。 */
  caption?: string;
  /** 左侧图标名：「图标库:图标名」。 */
  icon?: string;
  /** 多行文本框。 */
  multiline?: boolean;
  /** 多行时显示的行数。 */
  rows?: number;
  /** 多行时随内容自动增高。 */
  grow?: boolean;
  /** 自动增高的最大高度（像素），0 为不限。 */
  maxHeight?: number;
  /** 单行高度（像素）。 */
  height?: number;
  /** 有内容时显示清除按钮。 */
  clearable?: boolean;
  /** 聚焦时外圈高亮。 */
  focusRing?: boolean;
  disabled?: boolean;
  readonly?: boolean;
  /** 错误状态。 */
  invalid?: boolean;
  describedBy?: string;
  name?: string;
  maxlength?: number;
  autocomplete?: string;
  /** 下拉选项：{ value, label, disabled, description }；给了就是下拉字段。 */
  items?: SelectItem[];
  /** 下拉模式下打的字直接成为值（不受列表限制）。 */
  freeSolo?: boolean;
  required?: boolean;
  /** type=password 时尾部加显隐切换眼睛按钮（M3 web 惯例）；可关。 */
  passwordToggle?: boolean;
}>(), {
  type: "text",
  placeholder: "",
  caption: "",
  icon: "",
  multiline: false,
  rows: 3,
  grow: false,
  maxHeight: 0,
  height: 44,
  clearable: false,
  focusRing: false,
  disabled: false,
  readonly: false,
  invalid: false,
  describedBy: "",
  name: "",
  maxlength: 0,
  autocomplete: "",
  items: undefined,
  freeSolo: false,
  required: false,
  passwordToggle: true,
});

/* 密码显隐：内部切换 type（明文态浏览器原生眼睛自动消失，KIMA 眼睛保留）。 */
const revealed = ref(false);
const effectiveType = computed(() => (props.type === "password" && revealed.value ? "text" : props.type));

const emit = defineEmits<{
  focus: [event: FocusEvent];
  blur: [event: FocusEvent];
  clear: [];
  enter: [event: KeyboardEvent];
  /** 下拉模式：值确认后发一次（选中选项、freeSolo 文本确认、清除）。 */
  change: [value: string | number | boolean | null];
  /** 下拉模式：每敲一键发当前文字。 */
  input: [text: string];
}>();

const rootRef = ref<HTMLElement | null>(null);
const fieldRef = ref<HTMLInputElement | HTMLTextAreaElement | null>(null);
const { radiusStyle } = useRadius(() => props.radius);

/* 单行高度直接给；多行把行数和限高交给 CSS 变量，几何归 CSS 管。 */
const rootStyle = computed(() => (props.multiline
  ? {
      "--kima-input-rows": props.rows,
      "--kima-input-max": props.maxHeight ? `${props.maxHeight}px` : "none",
    }
  : { height: `${props.height}px` }));

/* 自动增高：field-sizing: content 让输入框高度瞬间跟内容走（min-height 按行数保底、max-height 限高），
 * 输入框始终全高、内容贴顶不滚动；外层容器用 motion-v 过渡高度并裁剪溢出，
 * 视觉上就是内容从旧高度平滑长到新高度。高度跳变是瞬间的，旧高度由 JS 记录：
 * 起点 = 上次记录的高度；若上次动画还没跑完（容器带内联高度），起点 = 当前过渡中的高度。 */
let heightAnimation: ReturnType<typeof animate> | null = null;
let lastHeight = 0;
function animateGrow() {
  const el = fieldRef.value;
  const root = rootRef.value;
  if (!el || !root || !props.multiline || !props.grow) return;
  const from = root.style.height ? root.getBoundingClientRect().height : lastHeight;
  heightAnimation?.stop();
  root.style.height = "";
  root.style.overflow = "";
  const target = el.getBoundingClientRect().height;
  lastHeight = target;
  if (!from || Math.abs(from - target) < 0.5) return;
  root.style.overflow = "clip";
  root.style.height = `${from}px`;
  const motion = readStandardMotion();
  heightAnimation = animate(root, { height: `${target}px` }, {
    duration: motion.duration,
    ease: motion.ease,
    onComplete: () => {
      root.style.height = "";
      root.style.overflow = "";
    },
  });
}
watch(
  () => [model.value, props.multiline, props.grow, props.rows, props.maxHeight],
  () => nextTick(animateGrow),
  { immediate: true },
);
onBeforeUnmount(() => heightAnimation?.stop());

const standardMotion = readStandardMotion();
const clearMotion = {
  initial: { opacity: 0, scale: 0.6 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.6 },
  transition: { duration: standardMotion.duration, ease: standardMotion.ease },
} as const;

/* --- 下拉机器（带 items 才活） --- */
const hasItems = computed(() => Array.isArray(props.items) && !props.multiline);
/* 原生元素的 items 只能以字符串属性进来；不是数组就当空列表，不让渲染崩。 */
const itemList = computed<SelectItem[]>(() => (Array.isArray(props.items) ? props.items : []));
const open = computed(() => openModel.value && !props.disabled && hasItems.value);
const selectedItem = computed(() => itemList.value.find((item) => Object.is(item.value, model.value)) ?? null);
const visibleItems = computed(() => {
  const text = typed.value ? query.value.trim().toLocaleLowerCase() : "";
  if (!text) return itemList.value;
  return itemList.value.filter((item) => `${item.label} ${item.description ?? ""}`.toLocaleLowerCase().includes(text));
});
const enabledIndexes = computed(() => visibleItems.value.flatMap((item, index) => (item.disabled ? [] : [index])));
const activeId = computed(() => (open.value && activeIndex.value >= 0 ? `${listboxId}-option-${activeIndex.value}` : undefined));
const nativeValue = computed(() => textOf(model.value));

const baseId = `kima-input-${useId()}`;
const listboxId = `${baseId}-listbox`;
const popupId = `${baseId}-popup`;
const query = ref("");
/* 展开时字段文字是选中项的标签，不能当过滤条件；用户真打过字才开始过滤。 */
const typed = ref(false);
const activeIndex = ref(-1);
/* change 的去重基准：打字（update）不算确认，确认过才发 change。 */
const committed = ref(model.value);
const leaving = ref(false);
let leaveTimer = 0;
let restoreFocus = true;

function isSelected(item: SelectItem) {
  return Object.is(item.value, model.value);
}

function textOf(value: string | number | boolean | null) {
  return value === null || value === undefined ? "" : String(value);
}

const canClear = computed(() => props.clearable && !props.disabled && !props.readonly
  && (textOf(model.value).length > 0 || (hasItems.value && query.value.length > 0)));

/* 字段显示的文字：纯模式就是模型值；下拉模式开着时是用户打的字，关着时是选中项的文字。 */
const fieldValue = computed(() => (hasItems.value ? query.value : textOf(model.value)));

/* 高亮移动：aria-activedescendant 指选项，焦点留在字段上；滚进可视区。 */
function highlight(index: number) {
  activeIndex.value = index;
  nextTick(() => document.getElementById(`${listboxId}-option-${index}`)?.scrollIntoView({ block: "nearest" }));
}

function firstEnabled() {
  return enabledIndexes.value[0] ?? -1;
}

function lastEnabled() {
  const indexes = enabledIndexes.value;
  return indexes[indexes.length - 1] ?? -1;
}

function selectedVisibleIndex() {
  const index = visibleItems.value.findIndex((item) => isSelected(item) && !item.disabled);
  return index >= 0 ? index : firstEnabled();
}

function moveActive(step: number) {
  const indexes = enabledIndexes.value;
  if (!indexes.length) return;
  const current = indexes.indexOf(activeIndex.value);
  const next = current < 0 ? (step > 0 ? 0 : indexes.length - 1) : (current + step + indexes.length) % indexes.length;
  highlight(indexes[next]);
}

function selectedText() {
  return selectedItem.value?.label ?? "";
}

/* 字段文字的基准：选中项的标签；freeSolo 没命中列表时退回值本身。 */
function restoredQuery() {
  return selectedText() || (props.freeSolo && model.value != null ? String(model.value) : "");
}

/* 字段文字复位到基准并停止过滤：展开、提交收尾、外部改值、挂载共用这一个入口。 */
function syncFieldText() {
  query.value = restoredQuery();
  typed.value = false;
}

/* 关弹层时把焦点还给字段，而字段聚焦即展开——还原焦点那一下要压住展开，否则清完值弹层又弹开。 */
let suppressFocusOpen = false;
function focusField() {
  suppressFocusOpen = true;
  fieldRef.value?.focus();
  suppressFocusOpen = false;
}

function openSelect() {
  if (props.disabled || open.value) return;
  syncFieldText();
  openModel.value = true;
}

function closeSelect(returnToField = true) {
  if (!open.value) return;
  restoreFocus = returnToField;
  openModel.value = false;
}

function toggleSelect() {
  if (open.value) closeSelect(true);
  else openSelect();
}

function setModelValue(value: string | number | boolean | null, commit = false) {
  if (!Object.is(value, model.value)) model.value = value;
  if (commit) emitCommitted(value);
}

function emitCommitted(value: string | number | boolean | null) {
  if (Object.is(value, committed.value)) return;
  committed.value = value;
  emit("change", value);
}

/* 关闭前收尾输入文字：freeSolo 把打的字定为值；否则字段文字复位到选中项。 */
function commitInput() {
  if (props.freeSolo) setModelValue(query.value === "" ? null : query.value, true);
  else syncFieldText();
}

function selectItem(item: SelectItem) {
  if (props.disabled || item.disabled) return;
  query.value = item.label;
  setModelValue(item.value, true);
  closeSelect(true);
}

function onInput(event: Event) {
  const text = (event.target as HTMLInputElement | HTMLTextAreaElement).value;
  if (hasItems.value) {
    query.value = text;
    typed.value = true;
    emit("input", text);
    if (!open.value) openModel.value = true;
    if (props.freeSolo) setModelValue(text === "" ? null : text);
    return;
  }
  model.value = text;
}

function onFocus(event: FocusEvent) {
  emit("focus", event);
  /* 下拉模式聚焦即展开（combobox 同款）；纯模式聚焦只管光标。 */
  if (hasItems.value && !open.value && !suppressFocusOpen) openSelect();
}

function onBlur(event: FocusEvent) {
  emit("blur", event);
}

function onClear() {
  query.value = "";
  if (hasItems.value) {
    setModelValue(null, true);
    closeSelect(true);
  } else {
    model.value = "";
  }
  emit("clear");
  focusField();
}

/* 下拉模式键盘：方向键/Home/End 移高亮、Enter 挑选、Escape 还原关闭、Tab 关闭并提交。 */
function dropdownKeydown(event: KeyboardEvent) {
  if (props.disabled || event.isComposing) return;
  if (event.key === "Tab") {
    commitInput();
    closeSelect(false);
    return;
  }
  if (event.key === "Escape") {
    query.value = selectedText();
    typed.value = false;
    closeSelect(true);
    return;
  }
  /* 空格是打字，不抢。 */
  if (event.key === " ") return;
  if (!["ArrowDown", "ArrowUp", "Home", "End", "Enter"].includes(event.key)) return;
  event.preventDefault();

  if (!open.value) {
    openSelect();
    if (event.key === "ArrowUp" || event.key === "End") highlight(lastEnabled());
    else if (event.key === "Home") highlight(firstEnabled());
    return;
  }
  if (event.key === "ArrowDown") moveActive(1);
  else if (event.key === "ArrowUp") moveActive(-1);
  else if (event.key === "Home") highlight(firstEnabled());
  else if (event.key === "End") highlight(lastEnabled());
  else {
    const item = visibleItems.value[activeIndex.value];
    if (item) selectItem(item);
    else if (props.freeSolo) {
      commitInput();
      closeSelect(true);
    }
  }
}

function onKeydown(event: KeyboardEvent) {
  if (hasItems.value) {
    dropdownKeydown(event);
    return;
  }
  // 单行回车是提交；多行回车是换行，不发 enter。
  if (event.key === "Enter" && !props.multiline) emit("enter", event);
}

/* 点字段切换展开收起：关着时按下即展开，开着时按下提交收尾并收起。
 * 用 mousedown 不用 click：click 在聚焦展开之后才到，一次点击会开了又关。 */
function onFieldMouseDown() {
  if (!hasItems.value) return;
  if (open.value) {
    commitInput();
    closeSelect(true);
  } else {
    openSelect();
  }
}

/* 外点关闭：弹层经 Portal 送到 body，root 覆盖不到，按 id 一并豁免。 */
function onPointerDown(event: PointerEvent) {
  if (!open.value) return;
  const path = event.composedPath();
  if (rootRef.value && path.includes(rootRef.value)) return;
  const popupEl = document.getElementById(popupId);
  if (popupEl && path.includes(popupEl)) return;
  commitInput();
  closeSelect(false);
}

watch(open, (isOpen, wasOpen) => {
  window.clearTimeout(leaveTimer);
  if (isOpen) {
    leaving.value = false;
    highlight(selectedVisibleIndex());
    /* 展开即全选文字：接着打字直接替换（combobox 同款）。
     * 用宏任务等点击序列（mousedown 的默认聚焦/落光标）走完再全选，否则会被光标位置盖掉。 */
    nextTick(() => {
      focusField();
      window.setTimeout(() => (fieldRef.value as HTMLInputElement | null)?.select?.(), 0);
    });
    return;
  }
  if (wasOpen && restoreFocus) nextTick(focusField);
  restoreFocus = true;
  /* 退场同步置位：放 nextTick 里的话 v-if 同一帧已把弹层卸掉。 */
  if (!document.getElementById(popupId)) return;
  leaving.value = true;
  leaveTimer = window.setTimeout(() => { leaving.value = false; }, LEAVE_MS);
});

/* 过滤结果变了，高亮不能指着另一条过期结果。 */
watch(visibleItems, () => {
  if (open.value) highlight(selectedVisibleIndex());
});

/* 外部改值（含表单回填）：确认基准跟上；下拉模式关着时字段文字跟着选中项走。 */
watch(model, (value) => {
  committed.value = value;
});
watch(selectedItem, () => {
  if (hasItems.value && !open.value) syncFieldText();
});
watch(() => props.disabled, (disabled) => {
  if (disabled && openModel.value) {
    restoreFocus = false;
    openModel.value = false;
  }
});

onMounted(() => {
  if (hasItems.value) syncFieldText();
  document.addEventListener("pointerdown", onPointerDown);
});

onBeforeUnmount(() => {
  window.clearTimeout(leaveTimer);
  document.removeEventListener("pointerdown", onPointerDown);
});

function focus() {
  fieldRef.value?.focus();
}

function blur() {
  fieldRef.value?.blur();
}

defineExpose({ focus, blur });

/* 单行多行共用一份字段属性与事件，两个元素只差 rows / type / autocomplete。 */
const fieldBindings = computed(() => ({
  class: "kima-input__field",
  value: fieldValue.value,
  placeholder: props.placeholder,
  disabled: props.disabled,
  readonly: props.readonly,
  name: hasItems.value ? undefined : props.name || undefined,
  maxlength: props.maxlength || undefined,
  "aria-invalid": props.invalid || undefined,
  "aria-describedby": props.describedBy || undefined,
  role: hasItems.value ? "combobox" : undefined,
  "aria-expanded": hasItems.value ? open.value : undefined,
  "aria-controls": hasItems.value ? listboxId : undefined,
  "aria-haspopup": hasItems.value ? ("listbox" as const) : undefined,
  "aria-autocomplete": hasItems.value ? ("list" as const) : undefined,
  "aria-activedescendant": hasItems.value ? activeId.value : undefined,
  onInput,
  onFocus,
  onBlur,
  onKeydown,
}));
</script>

<template>
  <PopoverRoot :open="open" :modal="false">
    <PopoverAnchor as-child>
      <!-- 外层 wrapper：caption 画在胶囊上方，弹层锚的是「标签+胶囊」整体。 -->
      <div class="kima-input-wrap">
        <span v-if="caption" class="kima-input__caption">{{ caption }}</span>
        <slot name="caption" />
        <div
          ref="rootRef"
          v-bind="$attrs"
          class="kima-input"
          :class="[
            multiline ? 'kima-input--multiline' : 'kima-input--single',
            {
              'kima-input--grow': grow,
              'kima-input--disabled': disabled,
              'kima-input--invalid': invalid,
              'kima-input--focus-ring': focusRing,
              'kima-input--dropdown': hasItems,
              'kima-input--open': open,
            },
          ]"
          :style="[radiusStyle, rootStyle]"
        >
          <span class="kima-input__icon" aria-hidden="true">
            <slot name="icon">
              <KimaIcon v-if="icon" :icon="icon" :size="20" />
            </slot>
          </span>
          <span class="kima-input__leading">
            <slot name="leading" />
          </span>

          <textarea v-if="multiline" ref="fieldRef" v-bind="fieldBindings" :rows="rows" />
          <input v-else ref="fieldRef" v-bind="fieldBindings" :type="effectiveType" :autocomplete="autocomplete || undefined" @mousedown="onFieldMouseDown" />

          <div class="kima-input__fade" aria-hidden="true" />

          <span class="kima-input__end">
            <span class="kima-input__trailing">
              <slot name="trailing" />
            </span>
            <button
              v-if="type === 'password' && passwordToggle"
              type="button"
              class="kima-input__clear kima-input__pass"
              :aria-label="revealed ? '隐藏密码' : '显示密码'"
              :title="revealed ? '隐藏密码' : '显示密码'"
              @click="revealed = !revealed"
            >
              <!-- hugeicons 眼对（用户挑的）：view-off 闭眼带斜杠=藏着、view 睁眼=露出；无游离眼皮弧。 -->
            <KimaIcon :icon="revealed ? 'hugeicons:view' : 'hugeicons:view-off'" :size="18" />
            </button>
            <AnimatePresence>
              <motion.button
                v-if="canClear"
                key="clear"
                type="button"
                class="kima-input__clear"
                aria-label="清除"
                title="清除"
                v-bind="clearMotion"
                @click="onClear"
              >
                <KimaIcon icon="hugeicons:multiplication-sign" :size="16" />
              </motion.button>
            </AnimatePresence>
            <span class="kima-input__action">
              <slot name="action" />
            </span>
          </span>

          <!-- 下拉模式的开关钮：字段自己打字过滤，展开收起交给箭头。 -->
          <button
            v-if="hasItems"
            class="kima-input__toggle"
            type="button"
            :disabled="disabled"
            aria-label="显示选项"
            @mousedown.prevent
            @click="toggleSelect"
          >
            <KimaIcon class="kima-input__arrow" icon="hugeicons:arrow-down-01" :size="20" />
          </button>
        </div>
      </div>
    </PopoverAnchor>

    <!-- 原生提交件：下拉模式字段显示的是文字，提交的是 value，故另藏一个。 -->
    <input
      v-if="hasItems"
      class="kima-input__native"
      type="text"
      :name="name || undefined"
      :value="nativeValue"
      :required="required"
      :disabled="disabled"
      tabindex="-1"
      aria-hidden="true"
      @invalid.prevent="focus()"
    />

    <!-- 弹层定位全交给 reka Popper：翻转/碰撞自动处理。进场 @starting-style 自播，
         退场挂 leaving 类播完再卸载。 -->
    <PopoverPortal :disabled="!isBrowser">
      <PopoverContent
        v-if="open || leaving"
        as-child
        align="start"
        :side-offset="8"
        :collision-padding="12"
        position-strategy="fixed"
        avoid-collisions
        hide-when-detached
        force-mount
      >
        <div :id="popupId" class="kima-input__popup" :class="{ 'kima-input__popup--leaving': leaving }">
          <div :id="listboxId" class="kima-input__options" role="listbox">
            <div
              v-for="(item, index) in visibleItems"
              :id="`${listboxId}-option-${index}`"
              :key="index"
              class="kima-input__option"
              :class="{
                'kima-input__option--active': index === activeIndex,
                'kima-input__option--selected': isSelected(item),
              }"
              role="option"
              :aria-selected="isSelected(item)"
              :aria-disabled="item.disabled || undefined"
              @pointerdown.prevent
              @click="selectItem(item)"
            >
              <span class="kima-input__option-label">{{ item.label }}</span>
              <span v-if="item.description" class="kima-input__option-description">{{ item.description }}</span>
            </div>
            <div v-if="visibleItems.length === 0" class="kima-input__empty" role="status">没有匹配选项</div>
          </div>
        </div>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>

<style scoped lang="scss">
/* 缓动 token 收在一处，组件里只写过渡哪个属性。 */
$motion: var(--kima-duration-standard) var(--kima-ease-standard);
$motion-fast: var(--kima-duration-fast) var(--kima-ease-standard);

/* 表单字段形态的外层：caption 在上、胶囊在下，纵排小间距。 */
.kima-input-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
}

.kima-input__caption {
  font-size: 12px;
  line-height: 16px;
  color: var(--kima-on-surface-variant);
}

.kima-input {
  position: relative;
  width: 100%;
  box-sizing: border-box;
  overflow: hidden;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  border-radius: 18px;
  /* 控件档 highest：M3 filled 字段容器同款；放进 high 的卡片/面板里差一档才浮得出来。 */
  background: var(--kima-surface-container-highest);
  color: var(--kima-on-surface);
  --accent: var(--kima-on-surface-variant);
  /* 只过渡真正会变的属性：悬停/打开的底色、错误盒阴影、聚焦环、禁用透明度。 */
  transition:
    background-color $motion-fast,
    box-shadow $motion,
    outline-color $motion-fast,
    opacity $motion;

  /* 悬停是轻洗（M3 填充字段同款）；下拉展开的字段是激活态，同一档底色。 */
  &:hover,
  &--open {
    background: color-mix(in srgb, var(--kima-on-surface) 8%, var(--kima-surface-container-highest));
  }

  &--single {
    border-radius: 999px;

    .kima-input__field {
      height: 100%;
    }
  }

  &--focus-ring {
    outline: 2px solid transparent;
    outline-offset: 1px;

    /* 强调色一个变量管两处：聚焦环外圈和图标颜色，状态切换只改 --accent。 */
    &:focus-within {
      --accent: var(--kima-primary);
      outline-color: var(--accent);
    }
  }

  /* 下拉模式键盘聚焦给环：鼠标点按不出环（:has 认 :focus-visible）。 */
  &--dropdown:has(:focus-visible) {
    outline: 2px solid var(--kima-primary);
    outline-offset: 2px;
  }

  &--invalid {
    box-shadow: inset 0 0 0 1.5px var(--kima-error);

    &.kima-input--focus-ring:focus-within {
      --accent: var(--kima-error);
    }
  }

  &--disabled {
    opacity: 0.5;
    pointer-events: none;
  }

  /* 多行：侧项对齐第一行——文字顶 12、行高 1.55em ≈ 22px；
   * 图标贴 line 顶，32px 控件和 16px 清除相对 line 居中。间距全靠容器 gap 8。 */
  &--multiline {
    align-items: flex-start;
    --kima-input-pad: 12px;
    --kima-input-bottom: var(--kima-input-pad);

    .kima-input__icon {
      margin-top: var(--kima-input-pad);
    }

    .kima-input__leading {
      margin-top: 6px;
    }

    .kima-input__end {
      margin-top: 15px;
    }

    .kima-input__field {
      padding: var(--kima-input-pad) 0;
    }

    /* 多行有 action 插槽时，尾簇沉到右下成胶囊：清除和操作同处一个胶囊。 */
    &:has(> .kima-input__end > .kima-input__action:not(:empty)) {
      --kima-input-bottom: 40px;

      .kima-input__end {
        position: absolute;
        right: 6px;
        bottom: 6px;
        margin-top: 0;
        background: var(--kima-surface-container-highest);
        border-radius: 15px;
      }

      .kima-input__fade {
        display: block;
      }

      .kima-input__field {
        padding-bottom: var(--kima-input-bottom);
      }
    }
  }

  /* 自动增高：高度跟内容走，min-height 按行数保底（行高 × 行数 + 上下内边距），max-height 限高。 */
  &--grow .kima-input__field {
    field-sizing: content;
    min-height: calc(var(--kima-input-rows, 3) * var(--kima-input-line, 1.55) * 1em + var(--kima-input-pad, 12px) + var(--kima-input-bottom, 12px));
    max-height: var(--kima-input-max, none);
  }

  &__field {
    flex: 1;
    min-width: 0;
    box-sizing: border-box;
    margin: 0;
    padding: 0;
    border: none;
    outline: none;
    background: transparent;
    color: inherit;
    font: inherit;
    font-size: 14px;
    --kima-input-line: 1.55;
    line-height: var(--kima-input-line);
    resize: none;
    appearance: none;
    transition: color $motion;

    &::placeholder {
      color: var(--kima-on-surface-variant);
      opacity: 0.72;
    }

    /* Edge 老版密码框原生露出钮藏掉，KIMA 眼睛接管（Chrome/Safari 原生眼睛无退出开关，并存）。 */
    &::-ms-reveal {
      display: none;
    }

    &:disabled {
      color: var(--kima-on-surface-variant);
    }
  }

  &__icon {
    flex: 0 0 auto;
    display: inline-flex;
    color: var(--accent);
    transition: color $motion;
  }

  &__leading {
    flex: 0 0 auto;
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
  }

  &__icon:empty,
  &__leading:empty,
  &__trailing:empty,
  &__action:empty {
    display: none;
  }

  /* 尾簇默认隐藏，有 trailing / 清除 / action 任一项才出现。 */
  &__end {
    flex: 0 0 auto;
    display: none;
    align-items: center;
    gap: 2px;

    &:has(.kima-input__clear),
    &:has(> .kima-input__trailing:not(:empty)),
    &:has(> .kima-input__action:not(:empty)) {
      display: inline-flex;
    }
  }

  &__trailing {
    display: inline-flex;
    align-items: center;
  }

  &__action {
    display: inline-flex;
    align-items: center;
  }

  /* 清除钮与密码显隐钮同规格：圆 icon 钮。 */
  &__clear,
  &__pass {
    display: inline-grid;
    place-items: center;
    padding: 0;
    border: none;
    border-radius: 999px;
    background: transparent;
    color: var(--kima-on-surface-variant);
    cursor: pointer;
    transition:
      background-color $motion-fast,
      color $motion-fast,
      transform $motion-fast;

    &:hover {
      background: var(--kima-surface-container-highest);
      color: var(--kima-on-surface);
    }

    &:active {
      transform: scale(0.9);
    }

    &:focus-visible {
      outline: 2px solid var(--kima-primary);
      outline-offset: 1px;
    }
  }

  &__fade {
    display: none;
    position: absolute;
    left: 2px;
    right: 2px;
    bottom: 2px;
    height: 40px;
    border-radius: 0 0 16px 16px;
    background: linear-gradient(to top, var(--kima-surface-container-highest), transparent);
    pointer-events: none;
  }

  /* 下拉模式的箭头开关钮：28px 圆格，与清除按钮同规格。 */
  &__toggle {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    padding: 0;
    border: 0;
    border-radius: 999px;
    background: transparent;
    color: var(--kima-on-surface-variant);
    cursor: pointer;
    transition: background-color $motion-fast;

    &:hover {
      background: color-mix(in srgb, var(--kima-on-surface) 8%, transparent);
    }

    &:focus-visible {
      outline: 2px solid var(--kima-primary);
      outline-offset: 1px;
    }
  }

  &__arrow {
    flex: 0 0 auto;
    color: var(--kima-on-surface-variant);
    transition: transform $motion-fast;
  }

  &--open &__arrow {
    transform: rotate(180deg);
  }

  /* 原生提交件：视觉隐藏但留在表单里。 */
  &__native {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    border: 0;
    clip: rect(0 0 0 0);
    clip-path: inset(50%);
    white-space: nowrap;
  }
}

/* 弹面：锚宽是下限（描述文字更长时随内容撑开），圆角 12、实色底 + 投影。
   进场 @starting-style 自播，退场挂 leaving 类反向播。 */
.kima-input__popup {
  box-sizing: border-box;
  width: max-content;
  min-width: max(var(--reka-popper-anchor-width, 0px), 180px);
  max-width: calc(100vw - 24px);
  max-height: min(320px, var(--reka-popper-available-height, 50vh));
  overflow: auto;
  padding: 8px;
  border-radius: 12px;
  background: var(--kima-surface-container-low);
  box-shadow: 0 4px 16px rgb(0 0 0 / 0.18);
  opacity: 1;
  transform: translateY(0);
  transition:
    opacity $motion-fast,
    transform $motion-fast;

  @starting-style {
    opacity: 0;
    transform: translateY(-4px);
  }
}

.kima-input__popup--leaving {
  opacity: 0;
  transform: translateY(-4px);
}

.kima-input__options {
  display: grid;
  gap: 4px;
}

/* 选项行：40 触达、悬停/键盘高亮混色 8%、选中容器底色（M3 菜单同款）。 */
.kima-input__option {
  display: grid;
  gap: 2px;
  align-content: center;
  box-sizing: border-box;
  min-height: 40px;
  padding: 6px 12px;
  border-radius: 8px;
  font-size: 14px;
  color: var(--kima-on-surface);
  cursor: pointer;
  /* 选项是点选控件不是正文：拖选文字不该把「杭州」拖成选区。 */
  user-select: none;
  transition:
    background-color $motion-fast,
    color $motion-fast;

  &:hover,
  &--active {
    background: color-mix(in srgb, var(--kima-on-surface) 8%, transparent);
  }

  &--selected {
    background: var(--kima-secondary-container);
    color: var(--kima-on-secondary-container);
    font-weight: 600;
  }

  /* 选中项再被悬停/高亮：底色从容器色派生，不落回通用混色。 */
  &--selected:hover,
  &--selected.kima-input__option--active {
    background: color-mix(in srgb, var(--kima-on-secondary-container) 12%, var(--kima-secondary-container));
  }

  &[aria-disabled="true"] {
    cursor: not-allowed;
    opacity: 0.5;
  }
}

.kima-input__option-label,
.kima-input__option-description {
  overflow-wrap: anywhere;
}

.kima-input__option-description {
  font-size: 12px;
  color: var(--kima-on-surface-variant);
}

.kima-input__empty {
  padding: 12px;
  text-align: center;
  font-size: 14px;
  color: var(--kima-on-surface-variant);
}

@media (prefers-reduced-motion: reduce) {
  .kima-input,
  .kima-input__field,
  .kima-input__icon,
  .kima-input__clear,
  .kima-input__toggle,
  .kima-input__arrow,
  .kima-input__option,
  .kima-input__popup {
    transition: none;
  }
}
</style>
