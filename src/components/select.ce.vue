<!-- select：单选下拉器，把 main 的 combobox 吞了进来——「从列表选一个值」和「打字的下拉」说的是同一件事。
     字段与 input 同族：44 高胶囊、surface-container-high 底、右侧箭头展开时转 180°。
     两种模式：默认纯选择，字段是按钮，点一下展开选项；filterable 把字段变成输入框，
     打字即时过滤选项、聚焦即展开；freeSolo 再进一层，打的字直接成为值（不受列表限制）。
     选项行 40 触达、选中 secondary-container 底 + on-secondary-container 字（M3 菜单同款）；
     弹层定位交给 reka-ui Popper（锚定/翻转/碰撞），进场 @starting-style 自播、退场播完再卸载。
     键盘：方向键/Home/End 移高亮（跳过禁用项）、Enter/Space 选中、Escape 关闭（filterable 文本还原）、
     Tab 关闭并提交。原生表单：隐藏 input 提交 String(value)；change 只在值确认后发一次。 -->
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from "vue";
import { PopoverRoot, PopoverAnchor, PopoverPortal, PopoverContent } from "reka-ui";
import { AnimatePresence, motion } from "motion-v";
import KimaIcon from "./icon.ce.vue";

/* Portal 在 SSR 渲染期不触碰 document：模块加载即求值一次。 */
const isBrowser = typeof document !== "undefined";
/* 退场时长与弹层 CSS 过渡（fast 档）对齐，播完再卸载。 */
const LEAVE_MS = 160;

type SelectItem = { value: string | number | boolean; label: string; disabled?: boolean; description?: string };

defineOptions({ inheritAttrs: false });

const model = defineModel<string | number | boolean | null>({ default: null });
const openModel = defineModel<boolean>("open", { default: false });

const props = withDefaults(defineProps<{
  /** 选项列表：{ value, label, disabled, description }。 */
  items?: SelectItem[];
  /** 可访问名：组件不画可见标签，可见文字由调用方写在自己的布局里。 */
  label?: string;
  placeholder?: string;
  /** 可输入过滤：字段变输入框，打字过滤选项、聚焦展开。 */
  filterable?: boolean;
  /** filterable 时打的字可直接成为值（不受列表限制）。 */
  freeSolo?: boolean;
  /** 有值时显示清除按钮。 */
  clearable?: boolean;
  disabled?: boolean;
  required?: boolean;
  /** 原生表单字段名。 */
  name?: string;
}>(), {
  items: () => [],
  label: "",
  placeholder: "请选择",
  filterable: false,
  freeSolo: false,
  clearable: false,
  disabled: false,
  required: false,
  name: "",
});

const emit = defineEmits<{
  /** 值确认后发一次：选中选项、freeSolo 文本确认、清除。 */
  change: [value: string | number | boolean | null];
  /** filterable 每敲一键发当前文字。 */
  input: [text: string];
}>();

const rootRef = ref<HTMLElement | null>(null);
const fieldRef = ref<HTMLInputElement | HTMLButtonElement | null>(null);
const query = ref("");
const activeIndex = ref(-1);
/* change 的去重基准：打字（update）不算确认，确认过才发 change。 */
const committed = ref(model.value);
const leaving = ref(false);
let leaveTimer = 0;
let restoreFocus = true;
const baseId = `kima-select-${useId()}`;
const fieldId = `${baseId}-field`;
const listboxId = `${baseId}-listbox`;
const popupId = `${baseId}-popup`;

const open = computed(() => openModel.value && !props.disabled);
/* 原生元素的 items 只能以字符串属性进来；不是数组就当空列表，不让渲染崩。 */
const itemList = computed<SelectItem[]>(() => (Array.isArray(props.items) ? props.items : []));
const selectedItem = computed(() => itemList.value.find((item) => Object.is(item.value, model.value)) ?? null);
const visibleItems = computed(() => {
  const text = props.filterable ? query.value.trim().toLocaleLowerCase() : "";
  if (!text) return itemList.value;
  return itemList.value.filter((item) => `${item.label} ${item.description ?? ""}`.toLocaleLowerCase().includes(text));
});
const enabledIndexes = computed(() => visibleItems.value.flatMap((item, index) => (item.disabled ? [] : [index])));
const activeId = computed(() => (open.value && activeIndex.value >= 0 ? `${listboxId}-option-${activeIndex.value}` : undefined));
const canClear = computed(() => props.clearable && !props.disabled
  && ((model.value !== null && model.value !== "") || (props.filterable && query.value.length > 0)));
const nativeValue = computed(() => (model.value === null || model.value === undefined ? "" : String(model.value)));

function isSelected(item: SelectItem) {
  return Object.is(item.value, model.value);
}

/* --- 高亮移动：aria-activedescendant 指选项，焦点留在字段上；滚进可视区。 --- */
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

/* --- 开关 --- */
function openSelect() {
  if (props.disabled || open.value) return;
  if (props.filterable) query.value = selectedText() || (props.freeSolo && model.value != null ? String(model.value) : "");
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

/* --- 值 --- */
function setModelValue(value: string | number | boolean | null, commit = false) {
  if (!Object.is(value, model.value)) model.value = value;
  if (commit) emitCommitted(value);
}

function emitCommitted(value: string | number | boolean | null) {
  if (Object.is(value, committed.value)) return;
  committed.value = value;
  emit("change", value);
}

/* 关闭前收尾输入文字：freeSolo 把打的字定为值；否则还原成选中项的文字。 */
function commitInput() {
  if (props.freeSolo) {
    const value = query.value === "" ? null : query.value;
    setModelValue(value, true);
  } else {
    query.value = selectedText();
  }
}

function selectItem(item: SelectItem) {
  if (props.disabled || item.disabled) return;
  if (props.filterable) query.value = item.label;
  setModelValue(item.value, true);
  closeSelect(true);
}

function clearValue() {
  query.value = "";
  setModelValue(null, true);
  closeSelect(true);
}

/* --- 字段事件 --- */
function onFieldFocus() {
  if (props.filterable && !open.value) openSelect();
}

function onInput(event: Event) {
  query.value = (event.target as HTMLInputElement).value;
  emit("input", query.value);
  if (!open.value) openModel.value = true;
  if (props.freeSolo) setModelValue(query.value === "" ? null : query.value);
}

function handleKeydown(event: KeyboardEvent) {
  if (props.disabled || event.isComposing) return;
  if (event.key === "Tab") {
    if (props.filterable) commitInput();
    closeSelect(false);
    return;
  }
  if (event.key === "Escape") {
    if (props.filterable) query.value = selectedText();
    closeSelect(true);
    return;
  }
  /* filterable 时空格是打字，不抢。 */
  if (props.filterable && event.key === " ") return;
  if (!["ArrowDown", "ArrowUp", "Home", "End", "Enter", " "].includes(event.key)) return;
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

/* 外点关闭：弹层经 Portal 送到 body，root 覆盖不到，按 id 一并豁免。 */
function onPointerDown(event: PointerEvent) {
  if (!open.value) return;
  const path = event.composedPath();
  if (rootRef.value && path.includes(rootRef.value)) return;
  const popupEl = document.getElementById(popupId);
  if (popupEl && path.includes(popupEl)) return;
  if (props.filterable) commitInput();
  closeSelect(false);
}

/* --- 同步 --- */
watch(open, (isOpen, wasOpen) => {
  window.clearTimeout(leaveTimer);
  if (isOpen) {
    leaving.value = false;
    highlight(selectedVisibleIndex());
    nextTick(() => fieldRef.value?.focus());
    return;
  }
  if (wasOpen && restoreFocus) nextTick(() => fieldRef.value?.focus());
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

/* 外部改值（含表单回填）：确认基准跟上；filterable 且关着时字段文字跟着选中项走。 */
watch(model, (value) => {
  committed.value = value;
});
watch(selectedItem, () => {
  if (props.filterable && !open.value) query.value = selectedText() || (props.freeSolo && model.value != null ? String(model.value) : "");
});
watch(() => props.disabled, (disabled) => {
  if (disabled && openModel.value) {
    restoreFocus = false;
    openModel.value = false;
  }
});

onMounted(() => {
  if (props.filterable) query.value = selectedText() || (props.freeSolo && model.value != null ? String(model.value) : "");
  document.addEventListener("pointerdown", onPointerDown);
});

onBeforeUnmount(() => {
  window.clearTimeout(leaveTimer);
  document.removeEventListener("pointerdown", onPointerDown);
});

const clearMotion = {
  initial: { opacity: 0, scale: 0.6 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.6 },
  transition: { duration: 0.22, ease: [0.2, 0, 0, 1] },
} as const;

function focus() {
  fieldRef.value?.focus();
}

function blur() {
  fieldRef.value?.blur();
}

defineExpose({ focus, blur });
</script>

<template>
  <div
    ref="rootRef"
    class="kima-select"
    :class="{ 'kima-select--open': open, 'kima-select--disabled': disabled }"
  >
    <PopoverRoot :open="open" :modal="false">
      <PopoverAnchor as-child>
        <!-- 整块场地是涟漪面（main 同款：状态层 + 涟漪，不接按下回弹——点它是展开面板，
             弹簧缩回跟展开方向拧着）。Vue 的条件属性不成立要给 null，false 会渲染成字符串。 -->
        <div class="kima-select__control" ripple>
          <input
            v-if="filterable"
            :id="fieldId"
            ref="fieldRef"
            class="kima-select__field"
            type="text"
            role="combobox"
            :value="query"
            :placeholder="placeholder"
            :disabled="disabled"
            :aria-expanded="open"
            :aria-controls="listboxId"
            aria-haspopup="listbox"
            aria-autocomplete="list"
            :aria-label="label || undefined"
            :aria-required="required || undefined"
            :aria-activedescendant="activeId"
            @focus="onFieldFocus"
            @input="onInput"
            @keydown="handleKeydown"
          />
          <button
            v-else
            :id="fieldId"
            ref="fieldRef"
            class="kima-select__field kima-select__field--toggle"
            type="button"
            role="combobox"
            :disabled="disabled"
            :aria-expanded="open"
            :aria-controls="listboxId"
            aria-haspopup="listbox"
            :aria-label="label || undefined"
            :aria-required="required || undefined"
            :aria-activedescendant="activeId"
            @click="toggleSelect"
            @keydown="handleKeydown"
          >
            <span class="kima-select__value" :class="{ 'kima-select__value--placeholder': !selectedItem }">
              {{ selectedItem ? selectedItem.label : placeholder }}
            </span>
          </button>
          <AnimatePresence>
            <motion.button
              v-if="canClear"
              key="clear"
              type="button"
              class="kima-select__clear"
              aria-label="清除"
              title="清除"
              v-bind="clearMotion"
              @click="clearValue"
            >
              <KimaIcon icon="hugeicons:multiplication-sign" :size="16" />
            </motion.button>
          </AnimatePresence>
          <!-- filterable 时字段是输入框（点它不放弹层），开关交给右侧箭头钮；纯选择时箭头只是场地里的装饰项。 -->
          <button
            v-if="filterable"
            class="kima-select__toggle"
            type="button"
            :disabled="disabled"
            aria-label="显示选项"
            @mousedown.prevent
            @click="toggleSelect"
          >
            <KimaIcon class="kima-select__arrow" icon="hugeicons:arrow-down-01" :size="20" />
          </button>
          <KimaIcon v-else class="kima-select__arrow" icon="hugeicons:arrow-down-01" :size="20" />
        </div>
      </PopoverAnchor>

      <!-- 原生提交件：隐藏但保留在表单里，值按 String(value) 提交。 -->
      <input
        class="kima-select__native"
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
           退场挂 leaving 类播完再卸载（force-mount + v-if 同 main）。 -->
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
          <div :id="popupId" class="kima-select__popup" :class="{ 'kima-select__popup--leaving': leaving }">
            <div :id="listboxId" class="kima-select__options" role="listbox" :aria-labelledby="fieldId">
              <div
                v-for="(item, index) in visibleItems"
                :id="`${listboxId}-option-${index}`"
                :key="index"
                class="kima-select__option"
                :class="{
                  'kima-select__option--active': index === activeIndex,
                  'kima-select__option--selected': isSelected(item),
                }"
                role="option"
                :aria-selected="isSelected(item)"
                :aria-disabled="item.disabled || undefined"
                @pointerdown.prevent
                @click="selectItem(item)"
              >
                <span class="kima-select__option-label">{{ item.label }}</span>
                <span v-if="item.description" class="kima-select__option-description">{{ item.description }}</span>
              </div>
              <div v-if="visibleItems.length === 0" class="kima-select__empty" role="status">没有匹配选项</div>
            </div>
          </div>
        </PopoverContent>
      </PopoverPortal>
    </PopoverRoot>
  </div>
</template>

<style scoped lang="scss">
/* 缓动 token 收在一处，组件里只写过渡哪个属性（与 input/choice 同款约定）。 */
$motion-fast: var(--kima-duration-fast) var(--kima-ease-standard);

.kima-select {
  position: relative;
  width: 100%;
  color: var(--kima-on-surface);
}

/* 场地与 input 单行同族：44 高胶囊、同底色、同内边距；悬停/打开升一档混色。 */
.kima-select__control {
  display: flex;
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  height: 44px;
  padding: 0 12px;
  border-radius: 999px;
  background: var(--kima-surface-container-high);
  transition: background-color $motion-fast;

  &:hover {
    background: color-mix(in srgb, var(--kima-on-surface) 8%, var(--kima-surface-container-high));
  }

  .kima-select--open & {
    background: color-mix(in srgb, var(--kima-on-surface) 8%, var(--kima-surface-container-high));
  }

  /* 键盘聚焦才给环：鼠标点按不出环（:has 认 :focus-visible）。 */
  &:has(:focus-visible) {
    outline: 2px solid var(--kima-primary);
    outline-offset: 2px;
  }

  .kima-select--disabled & {
    opacity: 0.5;
    pointer-events: none;
  }
}

/* 字段占满剩余宽度：纯选择是按钮（文字左、省略号兜底），filterable 是输入框。 */
.kima-select__field {
  flex: 1;
  min-width: 0;
  height: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 14px;
  text-align: left;
  outline: none;

  &--toggle {
    cursor: pointer;
  }

  &::placeholder {
    color: var(--kima-on-surface-variant);
    opacity: 0.72;
  }
}

.kima-select__value {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.kima-select__value--placeholder {
  color: var(--kima-on-surface-variant);
}

/* 清除按钮与 input 的清除同规格：圆格、悬停升底、按下滑一点。 */
.kima-select__clear {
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

/* filterable 的箭头是独立开关钮：28px 圆格，与清除按钮同规格。 */
.kima-select__toggle {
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

.kima-select__arrow {
  flex: 0 0 auto;
  color: var(--kima-on-surface-variant);
  transition: transform $motion-fast;

  .kima-select--open & {
    transform: rotate(180deg);
  }
}

/* 原生提交件：视觉隐藏但留在表单里。 */
.kima-select__native {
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

/* 弹面：锚宽是下限（描述文字更长时随内容撑开），圆角 12、实色底 + 投影。
   进场 @starting-style 自播，退场挂 leaving 类反向播。 */
.kima-select__popup {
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

.kima-select__popup--leaving {
  opacity: 0;
  transform: translateY(-4px);
}

.kima-select__options {
  display: grid;
  gap: 4px;
}

/* 选项行：40 触达、悬停/键盘高亮混色 8%、选中容器底色（M3 菜单同款）。 */
.kima-select__option {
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
  &--selected.kima-select__option--active {
    background: color-mix(in srgb, var(--kima-on-secondary-container) 12%, var(--kima-secondary-container));
  }

  &[aria-disabled="true"] {
    cursor: not-allowed;
    opacity: 0.5;
  }
}

.kima-select__option-label,
.kima-select__option-description {
  overflow-wrap: anywhere;
}

.kima-select__option-description {
  font-size: 12px;
  color: var(--kima-on-surface-variant);
}

.kima-select__empty {
  padding: 12px;
  text-align: center;
  font-size: 14px;
  color: var(--kima-on-surface-variant);
}

@media (prefers-reduced-motion: reduce) {
  .kima-select__control,
  .kima-select__clear,
  .kima-select__toggle,
  .kima-select__arrow,
  .kima-select__option,
  .kima-select__popup {
    transition: none;
  }
}
</style>
