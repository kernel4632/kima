<!-- 锚定弹层：非模态交互面板，自动翻转、焦点进入/返回、Escape 与点击外部关闭；不传送到 body，兼容原生 dialog 顶层。
trigger 插槽只放文字/图标，不嵌套按钮；需要交互的内容放 default 插槽。placement 支持四方向和 start/end。
调用示例：<kima-popover label="项目详情" content-label="项目信息"><p>当前项目已经同步。</p><a href="#details">查看详情</a></kima-popover>
-->
<script setup>
import { watch, onBeforeUnmount, onMounted, useId, ref } from "vue";
import { presenceTransition } from "../../utils/motion.js";
import { PopoverRoot, PopoverTrigger, PopoverContent } from "reka-ui";
import KimaButton from "../core/button.ce.vue";
import { useNormalizedRadius } from "../../utils/radius.js";
import { useInteractionRoot, useInteractionModel, usePlacement, dismissInteraction } from "../../utils/interaction.js";
import { register, unregister } from "../../utils/popup-manager.js";
defineOptions({ inheritAttrs: false });
const props = defineProps({ open: Boolean, disabled: Boolean, label: { type: String, default: "展开内容" }, contentLabel: { type: String, default: "详情" }, placement: { type: String, default: "bottom-start" }, variant: { type: String, default: "tonal" }, radius: { type: [String, Number], default: null } });
const emit = defineEmits(["update:open", "close"]);
const { root, forwardedAttrs } = useInteractionRoot();
const [localOpen, updateOpen] = useInteractionModel(props, "open", emit);
const position = usePlacement(props);
/* 弹面是 Reka 的 PopoverContent（as-child 渲染到弹出层里）：模板 ref 交给
 * 赋值函数拿真实节点，圆角数据因此落在弹面本身。 */
const popup = ref(null);
const { radiusAttrs, radiusStyle } = useNormalizedRadius(popup, () => props.radius);
function setPopup(el) {
  popup.value = el ?? null;
}
function setOpen(value) { if (value && props.disabled) return; const wasOpen = localOpen.value; updateOpen(value); if (wasOpen && !value) emit("close"); }
watch(() => props.disabled, (disabled) => { if (disabled) setOpen(false); }, { immediate: true });
function escape(event) { dismissInteraction(event, () => setOpen(false)); }

/* 小弹层登记：打开进全局互斥表，关闭/卸载注销；外点由 popup-manager 统一判。
 * 弹层不 Portal，composedPath 命中 root 即内部。 */
const popupId = `kima-popover-${useId()}`;
let popupMounted = false;
const popupInside = (path) => path.includes(root.value);
function syncPopup(open) {
  if (!popupMounted) return;
  if (open) register(popupId, { close: () => setOpen(false), isInside: popupInside });
  else unregister(popupId);
}
watch(localOpen, syncPopup);
onMounted(() => { popupMounted = true; syncPopup(localOpen.value); });
onBeforeUnmount(() => { popupMounted = false; unregister(popupId); });
</script>
<template>
  <div ref="root" v-bind="forwardedAttrs" class="kima-popover">
    <PopoverRoot :open="localOpen && !disabled" :modal="false" @update:open="setOpen">
      <PopoverTrigger as-child><KimaButton :disabled="disabled" :variant="variant"><slot name="trigger">{{ label }}</slot></KimaButton></PopoverTrigger>
      <!-- 显式内容名优先于 Reka 默认关联的触发器名。 -->
      <Transition name="kima-popup" :duration="{ enter: 350, leave: 150 }" v-bind="presenceTransition"><PopoverContent v-if="localOpen && !disabled" as-child force-mount v-bind="position" class="kima-popover__popup" @escape-key-down="escape"><div :ref="setPopup" v-bind="radiusAttrs" :style="radiusStyle" :aria-label="contentLabel" aria-labelledby=""><slot :close="() => setOpen(false)" /></div></PopoverContent></Transition>
    </PopoverRoot>
  </div>
</template>
<style scoped lang="scss">
@use "../../styles/mixins" as *;
.kima-popover { min-width: 0;
  color: var(--kima-color-on-surface);
  font-family: var(--kima-font-family);
  font-size: var(--kima-font-size-body-medium);
  line-height: 1.5; display: inline-block; max-width: 100%; }
/* 弹面由 PopoverContent 渲染，class 落在这个组件的模板里（自带 data-v 作用域），
 * 用普通 scoped 选择器即可；写成 :global 会把 mixin 里的属性选择器拍平。 */
.kima-popover__popup { min-width: 0;
  color: var(--kima-color-on-surface);
  font-family: var(--kima-font-family);
  font-size: var(--kima-font-size-body-medium);
  line-height: 1.5;
  @include kima-popup;
  box-sizing: border-box;
  z-index: 60;
  width: min(360px, calc(100vw - 24px));
  max-height: min(70vh, var(--reka-popper-available-height, 70vh));
  overflow: auto;
  padding: var(--kima-space-4);
  /* 圆角归一到弹面自身；不传 radius 时就是这一档。 */
  @include kima-radius(var(--kima-radius-l));
  outline: none; }
</style>
