<!-- choice：选择控制三合一——勾选框、单选框、开关，type 属性切换形态。
     三者说的都是同一件事「选没选上」，结构共享一份：隐藏的原生 input 管状态、键盘和单选互斥，
     自定义控件管外观，标签走插槽。规格：勾选框是 24px Hugeicons 整图标（空框/实心勾叠放弹出，main 同款）、
     单选圈 20 内点 10 弹出、开关轨道 52×32 球 16→24（按压涨 28 贴边，M3E 同款）、触点 40、
     勾选框/单选标签 16 号、开关标签 14 号且行序轨道在前。
     variant 切三种样式：control 控件+文字左右排（默认）；chip 整行色块芯片（m3e-canvas Segmented 同款配色）——
     未选 surface-container-high 底 + on-surface-variant 字、选中 primary 底 + on-primary 字且字重加一档，
     高 40、左右 14、圆角 8、字 14；控件隐藏，开关同规则（打开即填底）。
     segmented 等宽分段（tabs 形态）：分段铺成 surface-container-high 药丸壳（首段左药丸、尾段右药丸、中间直角），
     段内边距 4、字 14/500；每段宽 = 最宽段的 content 宽、整条 = n × 最宽贴内容；容器比内容窄时横滑查看
     （滚轮/拖拽）；选中是行内共享胶囊平移滑动，涟漪在胶囊内扩开。
     rail 竖排导航目的地（m3e Navigation Rail 同款）：图标胶囊（56×32 圆角 16）在上、标签（12）在下，竖排一列；
     bar 横排导航栏（Navigation Bar 同款）：行内同上、目的地横排均分；drawer 侧边列表（Navigation Drawer 同款）：
     宽面板一竖行行、图标在左标签在右、整行垫胶囊（高 56 圆角 28）。三种选中都垫 secondaryContainer、图标标签提亮加重；目的地图标走 icon 属性。
     开关没涟漪（main 同款）：反馈 = 状态层 + 按压涨球 + 弹簧换档，轨道只挂按下缩放；
     芯片排成行就是连排（m3e-canvas 间距 3，由行容器排），行首药丸左角、行尾药丸右角、中间保持 8。 -->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import KimaIcon from "./icon.ce.vue";

const model = defineModel<boolean>({ default: false });

const props = withDefaults(defineProps<{
  /** 控件形态：checkbox 勾选框、radio 单选框、switch 开关。 */
  type?: "checkbox" | "radio" | "switch";
  /** 单选组名：同名的单选框互斥，只能选一个。 */
  name?: string;
  /** 样式：control 控件+文字左右排；chip 整行色块芯片；segmented 等宽分段（单选多选通用）；
   *  rail 竖排导航目的地、bar 横排导航栏、drawer 侧边列表行（三种导航目的地，图标走 icon 属性）。 */
  variant?: "control" | "chip" | "segmented" | "rail" | "bar" | "drawer";
  /** 前置图标（rail/bar/drawer 导航形态的目的地图标）：「图标库:图标名」。 */
  icon?: string;
  disabled?: boolean;
}>(), {
  type: "checkbox",
  name: "",
  variant: "control",
  icon: "",
  disabled: false,
});

/* rail / bar / drawer 三种导航目的地形态：控制区画目的地图标（而非勾选/单选 glyph）。 */
const nav = computed(() => props.variant === "rail" || props.variant === "bar" || props.variant === "drawer");

const inputRef = ref<HTMLInputElement | null>(null);
const rootRef = ref<HTMLElement | null>(null);

/* 分段等宽自算：每段宽 = 最宽那段的 content 宽（iOS 分段控件同规则），
 * 整条 = n × 最宽，贴内容不溢出；最长标签也不会溢出自己的等宽段。
 * flex 容器里 float 被忽略、宽度照挂；块级容器里 float 平铺成一条。
 * 兄弟增减由 MutationObserver 重算。 */
let segObserver: MutationObserver | null = null;

/* 行容器里的分段兄弟（共享胶囊是 div，按类名认）。 */
function segmentedSiblings(parent: HTMLElement): HTMLElement[] {
  return [...parent.children].filter(
    (child): child is HTMLElement => child instanceof HTMLElement && child.classList.contains("kima-choice--segmented"),
  );
}

function layoutSegmented(): void {
  const parent = rootRef.value?.parentElement;
  if (!parent || props.variant !== "segmented") return;
  const segs = segmentedSiblings(parent);
  if (segs.length === 0) return;
  for (const seg of segs) seg.style.width = "auto";
  const widest = Math.max(...segs.map((seg) => seg.offsetWidth));
  for (const seg of segs) seg.style.width = `${widest}px`;
  /* 整条 = n × 最宽；比行容器宽就让它横向滑动查看（滚动条隐藏），否则溢出破壳。
   * 圆角挂行容器：滚动裁切面恒圆角，不会露出中间段的直角切面。 */
  const total = widest * segs.length;
  const overflow = total > parent.clientWidth;
  parent.style.overflowX = overflow ? "auto" : "";
  parent.style.borderRadius = "999px";
  if (overflow) {
    parent.style.scrollbarWidth = "none";
    enableSegScroll(parent);
  }
  updateSegPill();
}

/* 鼠标滑动：滚轮纵滚折成横滚（原生横滚 deltaX 直通）；按住拖过阈值即拖拽滚动，
 * 拖拽期间 pointer 捕获改挂行容器，click 跟着重定向到容器，选项不会被误切。 */
function enableSegScroll(parent: HTMLElement): void {
  if (parent.dataset.segScroll === "1") return;
  parent.dataset.segScroll = "1";
  /* 关滚动锚定：胶囊平移等布局变动会让 Chrome 偷调 scrollLeft，拖到尽头差一截。 */
  parent.style.overflowAnchor = "none";

  parent.addEventListener(
    "wheel",
    (e) => {
      if (parent.scrollWidth <= parent.clientWidth || e.deltaX !== 0) return;
      e.preventDefault();
      parent.scrollLeft += e.deltaY;
    },
    { passive: false },
  );

  let startX = 0;
  let startScroll = 0;
  let captured = false;
  let down = false;
  let lastScroll = 0;

  parent.addEventListener("pointerdown", (e) => {
    if (parent.scrollWidth <= parent.clientWidth || e.button !== 0) return;
    down = true;
    captured = false;
    startX = e.clientX;
    startScroll = parent.scrollLeft;
  });

  parent.addEventListener("pointermove", (e) => {
    if (!down) return;
    const dx = e.clientX - startX;
    if (!captured && Math.abs(dx) > 3) {
      captured = true;
      parent.setPointerCapture(e.pointerId);
      parent.style.cursor = "grabbing";
    }
    if (captured) {
      lastScroll = startScroll - dx;
      parent.scrollLeft = lastScroll;
    }
  });

  const end = () => {
    /* 松开时 Chrome 原生滚动会覆写一截：回写拖拽应达值，停在指针说的位置。 */
    const wasDragging = captured;
    down = false;
    captured = false;
    parent.style.cursor = "";
    if (wasDragging) parent.scrollLeft = lastScroll;
  };
  parent.addEventListener("pointerup", end);
  parent.addEventListener("pointercancel", end);
}

/* 滑动胶囊：行内共享的绝对定位元素（首个分段挂载时创建，样式在 :global 块），选中变化时平移到新段。
 * 几何 = 选中段的 offsetLeft / offsetWidth；首次定位不带过渡（挂 --animate 类后才滑）。 */
const SEG_PILL = "kima-choice__seg-pill";

function updateSegPill(): void {
  const parent = rootRef.value?.parentElement;
  if (!parent || props.variant !== "segmented") return;

  let pill = [...parent.children].find(
    (child): child is HTMLElement => child instanceof HTMLElement && child.classList.contains(SEG_PILL),
  );
  if (!pill) {
    if (getComputedStyle(parent).position === "static") parent.style.position = "relative";
    pill = document.createElement("div");
    pill.className = SEG_PILL;
    parent.append(pill);
  }

  const checked = segmentedSiblings(parent).find((seg) => seg.classList.contains("kima-choice--checked"));
  if (!checked) {
    pill.style.opacity = "0";
    return;
  }
  pill.style.opacity = "1";
  /* 胶囊 = 选中段的可点胶囊面：段宽减左右内边距 8、左缘内移 4，和壳留出 4 的呼吸。 */
  pill.style.width = `${checked.offsetWidth - 8}px`;
  pill.style.transform = `translateX(${checked.offsetLeft + 4}px)`;
  requestAnimationFrame(() => pill.classList.add(`${SEG_PILL}--animate`));
}

watch(model, () => {
  if (props.variant === "segmented") updateSegPill();
}, { flush: "post" });

onMounted(() => {
  document.addEventListener("change", onDocumentChange);
  layoutSegmented();
  const parent = rootRef.value?.parentElement;
  if (parent && props.variant === "segmented") {
    segObserver = new MutationObserver(layoutSegmented);
    segObserver.observe(parent, { childList: true });
  }
});

onBeforeUnmount(() => {
  document.removeEventListener("change", onDocumentChange);
  segObserver?.disconnect();
});

/* 状态同步走 document 上的 change：自己被打勾就跟上；同组单选被队友顶掉时（被顶掉不发 change），
 * 把模型归 false，免得根类还挂着已选。不用 v-model：动态 type 的 input 上它会吞掉单选的首值。 */
function onDocumentChange(event: Event) {
  const target = event.target as HTMLInputElement;
  const input = inputRef.value;
  if (!input) return;
  if (target === input) model.value = target.checked;
  else if (props.type === "radio" && props.name && target.type === "radio" && target.name === props.name) model.value = false;
}

onMounted(() => document.addEventListener("change", onDocumentChange));
onBeforeUnmount(() => document.removeEventListener("change", onDocumentChange));
</script>

<template>
  <label
    ref="rootRef"
    class="kima-choice"
    :class="[
      `kima-choice--${type}`,
      {
        'kima-choice--checked': model,
        'kima-choice--disabled': disabled,
        'kima-choice--chip': variant === 'chip',
        'kima-choice--segmented': variant === 'segmented',
        'kima-choice--rail': variant === 'rail',
        'kima-choice--bar': variant === 'bar',
        'kima-choice--drawer': variant === 'drawer',
      },
    ]"
    :ripple="(variant === 'chip' || variant === 'drawer') && type !== 'switch' ? '' : null"
    :press-scale="variant === 'chip' ? '' : null"
  >
    <input
      ref="inputRef"
      class="kima-choice__input"
      :checked="model"
      :type="type === 'switch' ? 'checkbox' : type"
      :role="type === 'switch' ? 'switch' : undefined"
      :name="name || undefined"
      :disabled="disabled"
    />
    <!-- 开关完全没涟漪（main 同款）：反馈靠状态层 + 按压涨球 + 弹簧换档；勾选框/单选的涟漪在 40 触点圆上。
         Vue 3 的 :attr="false" 会渲染成字符串 "false" 属性而非移除，条件不成立要给 null。
         导航形态：drawer 整行挂涟漪（触点即整行），rail/bar 涟漪在图标胶囊上，故控制区涟漪排除 drawer。 -->
    <span class="kima-choice__control" :ripple="variant !== 'chip' && variant !== 'drawer' && type !== 'switch' ? '' : null" :press-scale="variant !== 'chip' ? '' : null" aria-hidden="true">
      <KimaIcon v-if="nav" :icon="icon" :size="24" />
      <template v-else-if="type === 'switch'">
        <span class="kima-choice__touch" aria-hidden="true" />
        <span class="kima-choice__handle"><span class="kima-choice__state-layer" /></span>
      </template>
      <span v-else class="kima-choice__box">
        <template v-if="type === 'checkbox'">
          <KimaIcon class="kima-choice__mark kima-choice__mark--empty" icon="hugeicons:square" :size="24" />
          <KimaIcon class="kima-choice__mark kima-choice__mark--tick" icon="hugeicons:checkmark-square-02" :size="24" />
        </template>
        <span v-else class="kima-choice__dot" />
      </span>
    </span>
    <span class="kima-choice__label" :ripple="variant === 'segmented' ? '' : null"><slot /></span>
  </label>
</template>

<style scoped lang="scss">
/* 过渡时长收在 token 里：选择控件的状态切换用 fast 档；轨道/球的色彩渐变用 standard 档（main 的 short4 同档）。 */
$motion-fast: var(--kima-duration-fast) var(--kima-ease-standard);
$motion-standard: var(--kima-duration-standard) var(--kima-ease-standard);

.kima-choice {
  position: relative;
  display: inline-flex;
  align-items: center;
  /* 勾选框/单选：触点到标签 4（m3e）；开关行间距 8（main 同款）。 */
  gap: 4px;
  min-height: 40px;
  white-space: nowrap;
  font-size: 16px;
  color: var(--kima-on-surface);
  cursor: pointer;

  /* 开关行轨道在前、标签在后（main 同款）；标签小一号（body-medium）。 */
  &--switch {
    gap: 8px;
  }

  &--switch &__label {
    font-size: 14px;
  }

  &--disabled {
    cursor: default;
  }

  /* 禁用半透只给勾选框/单选/芯片；开关的禁用另走轨道 12% 档（main 同款）。 */
  &--disabled:not(&--switch) {
    opacity: 0.5;
  }

  /* 芯片样式：整行变色块芯片，控件藏起来、文字就是芯片的面；
   * 选中换底色的规则三种 type 共用（开关打开即填底）。 */
  &--chip {
    /* 竖向 flex/grid 父容器会把子项 stretch 拉满行宽；芯片是有色块造型件，保持内容宽。 */
    width: fit-content;
    padding: 0 14px;
    border-radius: 8px;
    background: var(--kima-surface-container-high);
    color: var(--kima-on-surface-variant);
    font-size: 14px;
    font-weight: 500;
    transition: background $motion-fast, color $motion-fast;
  }

  &--chip &__control,
  &--segmented &__control {
    display: none;
  }

  &--chip.kima-choice--checked {
    background: var(--kima-primary);
    color: var(--kima-on-primary);
    font-weight: 600;
  }

  /* 连排的首尾药丸角：行首左角、行尾右角放大到高度一半，中间保持 8；
   * 独芯片既首又尾，整块药丸。 */
  &--chip:first-child {
    border-start-start-radius: 20px;
    border-end-start-radius: 20px;
  }

  &--chip:last-child {
    border-start-end-radius: 20px;
    border-end-end-radius: 20px;
  }

  /* 芯片/分段没有控件挂聚焦环，环挂色块自身。 */
  &--chip:has(&__input:focus-visible),
  &--segmented:has(&__input:focus-visible) {
    outline: 2px solid var(--kima-primary);
    outline-offset: 2px;
  }

  /* 分段样式（tabs 形态）：等宽分段铺成一条壳——壳底 surface-container-high，
   * 首段左药丸、尾段右药丸、中间直角，相邻同色拼成连续条；控件隐藏。 */
  &--segmented {
    box-sizing: border-box;
    /* 壳高 48 = 胶囊 40（与芯片同高）+ 上下内边距 8；芯片的 40 来自基础 min-height 触点高。 */
    min-height: 48px;
    /* 宽度由 layoutSegmented 挂成「最宽段」像素值：flex 父里也按定宽排，不被 basis 0 吃掉。 */
    flex: 0 0 auto;
    /* 块级行容器里 float 平铺成一条；flex 容器里被忽略、走定宽排。宽度由 layoutSegmented 自算。 */
    float: inline-start;
    padding: 4px;
    background: var(--kima-surface-container-high);
    color: var(--kima-on-surface-variant);
    font-size: 14px;
    font-weight: 500;
  }

  /* 首尾药丸角按标签类型认：行里共享胶囊是 div，用 :first/:last-child 会被它抢走尾角。 */
  &--segmented:first-of-type {
    border-start-start-radius: 999px;
    border-end-start-radius: 999px;
  }

  &--segmented:last-of-type {
    border-start-end-radius: 999px;
    border-end-end-radius: 999px;
  }

  /* 标签 = 胶囊面：占满段宽居中，内边距 4 即胶囊四周留白；未选透明、悬停挂状态层。
   * 选中底色不在标签上——滑动胶囊是行内共享元素（updateSegPill），标签只留字色；
   * 标签抬到 z-index 1 压在胶囊之上。胶囊高 40 与芯片同高。 */
  &--segmented &__label {
    position: relative;
    z-index: 1;
    flex: 1;
    display: grid;
    place-items: center;
    box-sizing: border-box;
    min-height: 40px;
    padding: 0 12px;
    border-radius: 999px;
    transition: background $motion-fast, color $motion-fast;
  }

  &--segmented.kima-choice--checked {
    color: var(--kima-on-primary-container);
  }

  /* 未选悬停：胶囊面挂状态层（M3E segmented 悬停同档 8%）。 */
  &--segmented:not(.kima-choice--checked):not(.kima-choice--disabled):hover &__label {
    background: color-mix(in srgb, var(--kima-on-surface) 8%, transparent);
  }

  /* rail / bar 导航目的地（m3e Navigation Rail / Navigation Bar 同款）：行内都是图标胶囊（56×32 圆角 16）在上、
   * 标签（12）在下；rail 竖排一列贴内容宽、bar 横排均分（flex:1）。选中垫 secondaryContainer 胶囊、
   * 图标换 on-secondary-container、标签加重提亮。 */
  &--rail,
  &--bar {
    flex-direction: column;
    gap: 4px;
  }

  &--rail {
    width: fit-content;
  }

  &--bar {
    flex: 1;
    min-width: 0;
  }

  &--rail &__control,
  &--bar &__control {
    width: 56px;
    height: 32px;
    border-radius: 16px;
    background: transparent;
    color: var(--kima-on-surface-variant);
    transition: background $motion-fast, color $motion-fast;
  }

  &--rail.kima-choice--checked &__control,
  &--bar.kima-choice--checked &__control {
    background: var(--kima-secondary-container);
    color: var(--kima-on-secondary-container);
  }

  &--rail &__label,
  &--bar &__label {
    font-size: 12px;
    font-weight: 400;
    color: var(--kima-on-surface-variant);
    transition: color $motion-fast;
  }

  &--rail.kima-choice--checked &__label,
  &--bar.kima-choice--checked &__label {
    color: var(--kima-on-surface);
    font-weight: 600;
  }

  /* drawer 侧边列表（m3e 宽版 rail / Navigation Drawer 同款）：宽面板里一竖行行，每行图标在左、标签在右，
   * 整行垫胶囊（高 56、圆角 28）；选中整行 secondaryContainer、图标标签换 on-secondary-container、标签加重。 */
  &--drawer {
    flex-direction: row;
    align-items: center;
    gap: 12px;
    box-sizing: border-box;
    width: 100%;
    height: 56px;
    padding-inline: 16px;
    border-radius: 28px;
    background: transparent;
    color: var(--kima-on-surface-variant);
    transition: background $motion-fast, color $motion-fast;
  }

  &--drawer.kima-choice--checked {
    background: var(--kima-secondary-container);
    color: var(--kima-on-secondary-container);
  }

  &--drawer &__control {
    width: 24px;
    height: 24px;
    border-radius: 0;
    background: transparent;
  }

  &--drawer &__label {
    font-size: 14px;
    font-weight: 400;
    transition: color $motion-fast;
  }

  &--drawer.kima-choice--checked &__label {
    font-weight: 600;
  }

  /* 原生 input 隐藏但保留可聚焦、可键盘操作、单选互斥；点击由 label 转发。 */
  &__input {
    position: absolute;
    margin: 0;
    opacity: 0;
    pointer-events: none;
  }

  &__input:focus-visible ~ &__control {
    outline: 2px solid var(--kima-primary);
    outline-offset: 2px;
  }

  /* 勾选框/单选触点 40×40，涟漪按圆形扩开；开关的控件就是轨道本身。 */
  &__control {
    flex: 0 0 auto;
    display: grid;
    place-items: center;
    box-sizing: border-box;
    width: 40px;
    height: 40px;
    border-radius: 50%;
  }

  /* 开关轨道：52×32 药丸、2px 边框；关灰面 + outline 边框、开 primary 实色。
   * 结构与 main/M3E 同构：track > touch 命中区 + handle 定位容器 > 状态层，
   * 球 = handle::before 伪元素，translateX 位移，几何三变量驱动。 */
  &--switch &__control {
    position: relative;
    width: 52px;
    height: 32px;
    border: 2px solid var(--kima-outline);
    border-radius: 16px;
    background: var(--kima-surface-container-highest);
    --handle-start: 6px;
    --handle-end: 26px;
    --handle-size: 16px;
    --handle-effect: var(--kima-spring-spatial);
    transition: background $motion-standard, border-color $motion-standard;
  }

  &--switch.kima-choice--checked &__control {
    --handle-start: 22px;
    --handle-end: 2px;
    --handle-size: 24px;
    background: var(--kima-primary);
    border-color: transparent;
  }

  /* 按压（M3E .track.pressed）：球涨到 28、位移换更快的弹簧、贴左；选中态把贴边翻到右。 */
  &--switch:active:not(.kima-choice--disabled) &__control {
    --handle-size: 28px;
    --handle-effect: var(--kima-spring-effects);
    --handle-start: 0px;
    --handle-end: 20px;
  }

  &--switch:active.kima-choice--checked &__control {
    --handle-start: 20px;
    --handle-end: 0px;
  }

  /* touch 48 命中区撑满轨道宽（M3E .touch 同构）。 */
  &--switch &__touch {
    position: absolute;
    left: 0;
    right: 0;
    height: 48px;
    pointer-events: none;
  }

  /* handle = inset 0 定位容器（M3E SwitchHandleStyle 同构）。 */
  &--switch &__handle {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }

  /* 球 = handle::before：宽 = 100% − 起 − 末，位移 translateX(起)；色四档见下。 */
  &--switch &__handle::before {
    content: "";
    position: absolute;
    left: 0;
    top: 50%;
    width: calc(100% - var(--handle-start) - var(--handle-end));
    height: var(--handle-size);
    transform: translateX(var(--handle-start)) translateY(-50%);
    border-radius: 999px;
    background: var(--kima-outline);
    transition:
      background-color $motion-standard,
      transform var(--handle-effect),
      width var(--handle-effect),
      height var(--kima-spring-effects);
  }

  &--switch.kima-choice--checked &__handle::before {
    background: var(--kima-on-primary);
  }

  &--switch:hover:not(.kima-choice--disabled) &__handle::before,
  &--switch:active:not(.kima-choice--disabled) &__handle::before {
    background: var(--kima-on-surface-variant);
  }

  &--switch.kima-choice--checked:hover:not(.kima-choice--disabled) &__handle::before {
    background: color-mix(in srgb, var(--kima-on-primary) 82%, var(--kima-primary));
  }

  /* 状态层：40px 圆在 handle 里跟随球心；悬停 8%、聚焦与按压 10%（main 同款）。 */
  &__state-layer {
    position: absolute;
    width: 40px;
    height: 40px;
    border-radius: 999px;
    background: var(--kima-on-surface);
    opacity: 0;
    inset-inline-start: calc(50% + (var(--handle-start) - var(--handle-end)) / 2 - 20px);
    top: calc(50% - 20px);
    pointer-events: none;
    transition:
      inset-inline-start var(--kima-spring-effects),
      opacity $motion-standard;
  }

  &--switch &__control:hover &__state-layer {
    opacity: 0.08;
  }

  &--switch:active:not(.kima-choice--disabled) &__state-layer,
  &__input:focus-visible ~ &__control &__state-layer {
    opacity: 0.1;
  }

  /* 禁用（M3E disabledTrackOpacity）：轨道与边框换 onSurface 12%，选中时边框保持透明；标签半透。 */
  &--switch.kima-choice--disabled &__control {
    background: color-mix(in srgb, var(--kima-on-surface) 12%, transparent);
    border-color: color-mix(in srgb, var(--kima-on-surface) 12%, transparent);
  }

  &--switch.kima-choice--disabled.kima-choice--checked &__control {
    border-color: transparent;
  }

  &--switch.kima-choice--disabled &__label {
    opacity: 0.5;
  }

  /* 方框公共件：相对定位（勾选框的图标要绝对叠放）、内容居中、文字与边框色过渡。 */
  &__box {
    position: relative;
    display: grid;
    place-items: center;
    box-sizing: border-box;
    transition: color $motion-fast, border-color $motion-fast;
  }

  /* 勾选框方框是整图标（main 同款视觉）：空框线稿与实心勾叠在同一格，scale 弹出切换，
   * 图标自带造型，不再手绘边框填色。未选 on-surface-variant、选中 primary、悬停提亮 on-surface。 */
  &--checkbox &__box {
    width: 24px;
    height: 24px;
    color: var(--kima-on-surface-variant);
  }

  &--checkbox.kima-choice--checked &__box {
    color: var(--kima-primary);
  }

  &--checkbox:hover:not(.kima-choice--disabled) &__box {
    color: var(--kima-on-surface);
  }

  /* 两个图标叠在一格：默认空框在、勾缩到 0；选中时空框缩走、勾弹入。 */
  &__mark {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%) scale(0);
    transition: transform var(--kima-duration-standard) var(--kima-ease-spring);
  }

  &__mark--empty {
    transform: translate(-50%, -50%) scale(1);
    transition: transform var(--kima-duration-fast) var(--kima-ease-standard);
  }

  /* 空框的 scale(1) 由 --empty 规则恒给（同优先级靠后），选中态靠这条翻回 0。 */
  &--checked &__mark--empty {
    transform: translate(-50%, -50%) scale(0);
  }

  &--checked &__mark--tick {
    transform: translate(-50%, -50%) scale(1);
  }

  /* 单选：20 圆圈 2px 边框，选中边框换 primary，内点 10。 */
  &--radio &__box {
    width: 20px;
    height: 20px;
    border: 2px solid var(--kima-on-surface-variant);
    border-radius: 50%;
  }

  &--radio.kima-choice--checked &__box {
    border-color: var(--kima-primary);
  }

  /* 单选内点跟勾选框的勾同一套算法：常在 DOM 里，scale 弹出切换。 */
  &__dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--kima-primary);
    transform: scale(0);
    transition: transform var(--kima-duration-standard) var(--kima-ease-spring);
  }

  &--checked &__dot {
    transform: scale(1);
  }
}

/* 滑动胶囊：JS 建在行容器里（共享元素挂不到 scoped 属性上），样式住这里；
 * 首次定位后挂 --animate 类才有平移滑动过渡。 */
:global(.kima-choice__seg-pill) {
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 0;
  z-index: 0;
  border-radius: 999px;
  background: var(--kima-primary-container);
  pointer-events: none;
}

:global(.kima-choice__seg-pill--animate) {
  transition:
    transform var(--kima-duration-standard) var(--kima-ease-standard),
    width var(--kima-duration-standard) var(--kima-ease-standard);
}

@media (prefers-reduced-motion: reduce) {
  .kima-choice--chip,
  .kima-choice__control,
  .kima-choice__handle::before,
  .kima-choice__box,
  .kima-choice__mark,
  .kima-choice__state-layer {
    transition: none;
  }
}
</style>
