<!--
形变布局原语：同一个节点树在「收起态布局」与「展开态布局」之间连续过渡。
原语只管状态、测量与通道变量；两态布局的差异由宿主用 CSS 按 data-morph-expanded 声明。
  <kima-morph v-model:expanded="open" label="工具栏">
    <div data-morph-part="bar" data-morph-anchor>…</div>
    <span data-morph-when="expanded" data-morph-hidden="inline">文字</span>
    <div data-morph-height>…</div>
  </kima-morph>
尺寸全部来自实际排版：原语把部件宽高/位置/首行中线实测写成 CSS 变量，
不会接收两态宽高；插槽节点只改样式，不移动、不重建，焦点与输入法全程保持。
受控（传 expanded）时只发 update:expanded；不传时自管，自动规则由宿主通过 auto 回调提供。
调用示例：
  <kima-morph v-model:expanded="open"><button data-morph-toggle>展开</button></kima-morph>
-->
<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, onUpdated, ref } from "vue";
import { useModelState } from "../../utils/model.js";
import { useNavigationRoot } from "../../utils/navigation.js";
import { useMorphLayout } from "../../utils/morph.js";

defineOptions({ inheritAttrs: false });

const props = defineProps({
  // 受控状态：显式传 true/false 后由宿主决定；不传（null）时自管。
  expanded: {
    type: Boolean,
    default: null,
  },
  // 自动规则：仅非受控时、每次测量后调用。返回 true/false 请求切换，null/undefined 不动。
  auto: {
    type: Function,
    default: null,
  },
  // 高度通道的增长策略：instant = 内容变高立即跟随（默认，打字不等）；animate = 补间。
  // 只作用于 data-morph-height；block 通道的可见内容增删默认补间，
  // 需要瞬变时在该元素上写 data-morph-grow="instant"。
  grow: {
    type: String,
    default: "instant",
  },
  // 可访问名：仅提供 label 时根节点才声明 role="group"。
  label: {
    type: String,
    default: "",
  },
});

const emit = defineEmits(["update:expanded", "change"]);

const { root, forwardedAttrs } = useNavigationRoot();
const [localExpanded, updateExpanded] = useModelState(props, "expanded", emit, {
  claim: (value, declared) => declared && value !== null && value !== undefined,
});
const controlled = computed(() => props.expanded !== null && props.expanded !== undefined);
const isExpanded = computed(() => (controlled.value ? localExpanded.value : internalExpanded.value));
const internalExpanded = ref(false);

function setExpanded(value, { silent = false } = {}) {
  if (controlled.value) {
    const requested = updateExpanded(value);
    if (requested && !silent) emit("change", value);
    return;
  }
  if (internalExpanded.value === value) return;
  internalExpanded.value = value;
  updateExpanded(value);
  if (!silent) emit("change", value);
}

function toggle() {
  setExpanded(!isExpanded.value);
}

/* 自动规则只在非受控时跑：原语不知道任何业务语义（多行、空行、附件），
 * 宿主通过 auto({ root, parts, expanded }) 返回目标状态。 */
function evaluateAuto(api) {
  if (controlled.value || typeof props.auto !== "function") return;
  const next = props.auto(api);
  if (typeof next !== "boolean" || next === internalExpanded.value) return;
  setExpanded(next);
}

const { ready, measure } = useMorphLayout(root, {
  expanded: () => isExpanded.value,
  setExpanded,
  grow: props.grow,
  onMeasure: evaluateAuto,
});

/* 状态语义输出：宿主给触发器标 data-morph-toggle（通常是 <button>），
 * 原语负责点击切换与 aria-expanded；aria-controls 由宿主自己写。 */
function toggles() {
  return root.value ? [...root.value.querySelectorAll("[data-morph-toggle]")] : [];
}

function writeToggleState() {
  const value = isExpanded.value ? "true" : "false";
  for (const element of toggles()) {
    if (element.getAttribute("aria-expanded") !== value) element.setAttribute("aria-expanded", value);
    if (!element.hasAttribute("data-morph-toggle-bound")) {
      element.setAttribute("data-morph-toggle-bound", "");
    }
  }
}

function handleClick(event) {
  const trigger = event.target?.closest?.("[data-morph-toggle]");
  if (!trigger || !root.value?.contains(trigger)) return;
  event.preventDefault();
  toggle();
}

/* 触发器可能随宿主内容重新渲染（v-if），每次更新补一次语义。 */
onUpdated(writeToggleState);
onMounted(() => {
  writeToggleState();
  nextTick(writeToggleState);
  /* CE 升级时 slot 内容的搬运晚于引擎的 onMounted：简写展开与可见性同步
   * 必须在搬运完成后补一轮，否则 data-morph-when / visible 永远缺失。 */
  nextTick(() => {
    measure();
  });
});

/* 无 DOM 的用法（SSR）下 onMounted 不跑，卸载时没有需要清理的监听。 */
onBeforeUnmount(() => {});

defineExpose({ setExpanded, toggle, measure, ready });
</script>

<template>
  <div
    ref="root"
    v-bind="forwardedAttrs"
    class="kima-morph"
    :class="{ 'kima-morph--ready': ready }"
    :role="label ? 'group' : undefined"
    :aria-label="label || undefined"
    @click="handleClick"
  >
    <slot :expanded="isExpanded" :toggle="toggle" :set-expanded="setExpanded" />
  </div>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

/* 原语外壳只做三件事：承载实测变量、当绝对定位部件的参照、首帧关过渡。
 * display 可被宿主覆盖（工具栏场景用 inline-flex），不写死尺寸。 */
.kima-morph {
  @include kima-block-host;
  position: relative;
}

/* 首帧落位完成前不播放任何过渡：挂载时不从 0 尺寸动画进来。
 * 部件由宿主渲染，这里用 :deep 命中它的子节点。 */
.kima-morph:not(.kima-morph--ready) {
  :deep([data-morph-part]),
  :deep([data-morph-when]),
  :deep([data-morph-height]) {
    transition: none !important;
  }
}

/* 减少动态效果：结构不变，只把过渡与一次性高度补间归零。
 * 高度补间由 utils/morph.js 读 prefersReducedMotion（同时认 data-kima-reduced-motion 作用域）。 */
@media (prefers-reduced-motion: reduce) {
  .kima-morph :deep([data-morph-part]),
  .kima-morph :deep([data-morph-when]),
  .kima-morph :deep([data-morph-height]) {
    transition-duration: 0s !important;
    transition-delay: 0s !important;
  }
}
</style>
