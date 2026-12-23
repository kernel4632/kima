<!-- choice：选择控制三合一——勾选框、单选框、开关，type 属性切换形态。
     宿主契约：tabs 会往你的父容器（段所在行）写 display:flex、flex-direction、
     溢出横滑与拖拽监听；段根自己带壳底色、首尾圆角、等宽，宿主零配合。
     三者说的都是同一件事「选没选上」，结构共享一份：隐藏的原生 input 管状态、键盘和单选互斥，
     自定义控件管外观，标签走插槽。规格：勾选框是 24px Hugeicons 整图标（空框/实心勾叠放弹出，main 同款）、
     单选圈 20 内点 10 弹出、开关轨道 52×32 球 16→24（按压涨 28 贴边，M3E 同款）、触点 40、
     勾选框/单选标签 16 号、开关标签 14 号且行序轨道在前。
     variant 切三种样式：control 控件+文字左右排（默认）；chip 整行色块芯片（m3e-canvas Segmented 同款配色）——
     未选 surface-container-highest 底 + on-surface-variant 字、选中 primary 底 + on-primary 字且字重加一档，
     高 40、左右 14、圆角 8、字 14；控件隐藏，开关同规则（打开即填底）。
     tabs 标签栏/分段控制/侧边列表（横竖通用）：选项铺成 surface-container-highest 壳，控件隐藏、标签 = 胶囊面，
     选中标签换 primary-container 底色（涟漪在标签内扩开）。direction 切横竖：horizontal 是标签栏/分段控制，
     每段宽 = 最宽段 content 宽、整条 = n × 最宽贴内容、容器窄时横滑（滚轮/拖拽）、首尾药丸角；
     vertical 是侧边列表，行撑满轨道宽、首尾行圆角拼成竖条、轨道窄时竖滑。icon 走具名槽（图标左文字右，可省略成纯文字）。
     开关没涟漪（main 同款）：反馈 = 状态层 + 按压涨球 + 弹簧换档，轨道只挂按下缩放；
     芯片排成行就是连排（m3e-canvas 间距 3，由行容器排），行首药丸左角、行尾药丸右角、中间保持 8。
     属性 doc：type 控件形态（checkbox/radio/switch）/ name 单选组名（同名互斥）/
     variant 样式（control/chip/tabs）/ direction 横竖 /
     disabled 禁用 / radius 圆角覆盖 / width 宽度（auto 贴内容 / fill 铺满容器，芯片与 tabs 生效）/
     background 底色覆盖（默认各 variant 自带：芯片/tabs 壳 surface-container-highest；传 transparent 去底）；icon 走具名槽。 -->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRadius } from "../utils/radius.ts";
import KimaIcon from "./icon.ce.vue";

const model = defineModel<boolean>({ default: false });

/* ---- props 与默认值（逐属性 doc 见头注释） ---- */
const props = withDefaults(
  defineProps<{
    type?: "checkbox" | "radio" | "switch";
    name?: string;
    variant?: "control" | "chip" | "tabs";
    direction?: "horizontal" | "vertical";
    width?: "auto" | "fill";
    disabled?: boolean;
    radius?: string | number | null;
    background?: string;
  }>(),
  {
    type: "checkbox",
    name: "",
    variant: "control",
    direction: "horizontal",
    width: "auto",
    disabled: false,
  },
);

const inputRef = ref<HTMLInputElement | null>(null);
const rootRef = ref<HTMLElement | null>(null);
const { radiusStyle } = useRadius(() => props.radius);

/* ---- tabs 轨道排布：等宽自算 + 溢出滑动 ---- */
/* 分段等宽自算：每段宽 = 最宽那段的 content 宽（iOS 分段控件同规则），
 * 整条 = n × 最宽，贴内容不溢出；最长标签也不会溢出自己的等宽段。
 * flex 容器里 float 被忽略、宽度照挂；块级容器里 float 平铺成一条。
 * 兄弟增减由 MutationObserver 重算。 */
let segObserver: MutationObserver | null = null;

/* 轨道容器里的选项兄弟（共享胶囊是 div，按类名认）。 */
function segSiblings(parent: HTMLElement): HTMLElement[] {
  return [...parent.children].filter(
    (child): child is HTMLElement =>
      child instanceof HTMLElement &&
      child.classList.contains("kima-choice--tabs"),
  );
}

function layoutTabs(): void {
  const parent = rootRef.value?.parentElement;
  if (!parent || props.variant !== "tabs") return;
  const segs = segSiblings(parent);
  if (segs.length === 0) return;

  /* 父容器只给两样能力：横/竖排布、溢出裁切；外观（底色、圆角、宽）全在段根自己身上。 */
  const vertical = props.direction === "vertical";
  const fill = props.width === "fill";
  parent.style.display = "flex";
  parent.style.flexDirection = vertical ? "column" : "row";

  if (props.variant === "tabs") {
    if (vertical) {
      /* 竖排：fill 行撑满轨道宽；auto 整列宽 = 最宽行（与横排等宽同规则），行等宽拼成一条；
       * 比轨道高就纵向滑动查看。 */
      if (fill) {
        for (const seg of segs) seg.style.width = "100%";
      } else {
        /* 解掉 stretch（flex column 默认把行拉满容器宽），否则量出的「最宽行」是容器宽。 */
        parent.style.alignItems = "flex-start";
        for (const seg of segs) seg.style.width = "auto";
        const widest = Math.max(...segs.map((seg) => seg.offsetWidth));
        for (const seg of segs) seg.style.width = `${widest}px`;
      }
      const total = segs.reduce((sum, seg) => sum + seg.offsetHeight, 0);
      const overflow = total > parent.clientHeight;
      parent.style.overflowY = overflow ? "auto" : "";
      if (overflow) parent.style.scrollbarWidth = "none";
    } else if (fill) {
      /* 横排 fill：整条铺满容器、段均分宽度。 */
      parent.style.width = "100%";
      for (const seg of segs) seg.style.width = `${100 / segs.length}%`;
      parent.style.overflowX = "";
    } else {
      /* 横排 auto：每段宽 = 最宽段的 content 宽、整条 = n × 最宽贴内容；比行容器宽就横向滑动查看。 */
      for (const seg of segs) seg.style.width = "auto";
      const widest = Math.max(...segs.map((seg) => seg.offsetWidth));
      for (const seg of segs) seg.style.width = `${widest}px`;
      const total = widest * segs.length;
      const overflow = total > parent.clientWidth;
      parent.style.overflowX = overflow ? "auto" : "";
      if (overflow) {
        parent.style.scrollbarWidth = "none";
        enableSegScroll(parent);
      }
    }
  }
}

/* width/direction 变了轨道重排。 */
watch(() => [props.width, props.direction], layoutTabs);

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

/* ---- 生命周期与状态同步 ---- */
onMounted(() => {
  document.addEventListener("change", onDocumentChange);
  layoutTabs();
  const parent = rootRef.value?.parentElement;
  if (parent && props.variant === "tabs") {
    segObserver = new MutationObserver(layoutTabs);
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
  else if (
    props.type === "radio" &&
    props.name &&
    target.type === "radio" &&
    target.name === props.name
  )
    model.value = false;
}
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
        'kima-choice--tabs': variant === 'tabs',
        'kima-choice--tabs-vertical':
          variant === 'tabs' && direction === 'vertical',
        'kima-choice--fill': width === 'fill',
      },
    ]"
    :ripple="variant === 'chip' && type !== 'switch' ? '' : null"
    :press-scale="variant === 'chip' ? '' : null"
    :style="[radiusStyle, background ? { background } : null]"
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
         tabs：控制区隐藏、图标在标签里、涟漪在标签（胶囊面）上。 -->
    <span
      class="kima-choice__control"
      :ripple="variant !== 'chip' && type !== 'switch' ? '' : null"
      :press-scale="variant !== 'chip' ? '' : null"
      aria-hidden="true"
    >
      <template v-if="type === 'switch'">
        <span class="kima-choice__touch" aria-hidden="true" />
        <span class="kima-choice__handle"
          ><span class="kima-choice__state-layer"
        /></span>
      </template>
      <span v-else class="kima-choice__box">
        <template v-if="type === 'checkbox'">
          <KimaIcon
            class="kima-choice__mark kima-choice__mark--empty"
            icon="hugeicons:square"
            :size="24"
          />
          <KimaIcon
            class="kima-choice__mark kima-choice__mark--tick"
            icon="hugeicons:checkmark-square-02"
            :size="24"
          />
        </template>
        <span v-else class="kima-choice__dot" />
      </span>
    </span>
    <span class="kima-choice__label" :ripple="variant === 'tabs' ? '' : null">
      <slot name="icon" />
      <slot />
    </span>
  </label>
</template>

<style scoped lang="scss">
/* 过渡时长收在 token 里：芯片与 tabs 标签的换底/字色走基准档；轨道/球的色彩渐变走 standard 档；
 * 勾选框/单选的状态切换用 fast 档。 */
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
    /* 文字居中：auto 贴内容时看不出，fill 铺满时居中才稳。 */
    justify-content: center;
    /* 压窄时文字裁在色块里（m3e-canvas Segmented 同款）。 */
    overflow: hidden;
    padding: 0 14px;
    border-radius: 8px;
    /* 控件档 highest：卡片/面板（high）里放芯片差一档才浮得出来。 */
    background: var(--kima-surface-container-highest);
    color: var(--kima-on-surface-variant);
    font-size: 14px;
    font-weight: 500;
    /* 选中换底/换字色/加字重都走基准档淡入（settle 1.7 倍太慢）。 */
    transition:
      background var(--kima-duration-base) var(--kima-ease-standard),
      color var(--kima-duration-base) var(--kima-ease-standard),
      font-weight var(--kima-duration-base) var(--kima-ease-standard);
  }

  /* fill：芯片铺满行容器宽、均分；min-width 0 解掉 flex 子项默认最小内容宽，窄容器也压得下去。 */
  &--chip.kima-choice--fill {
    width: 100%;
    min-width: 0;
  }

  &--chip &__control,
  &--tabs &__control {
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
  &--tabs:has(&__input:focus-visible) {
    outline: 2px solid var(--kima-primary);
    outline-offset: 2px;
  }

  /* tabs（标签栏/分段控制/侧边列表，横竖通用）：壳底色在段根自己身上——相邻段根底色
   * 并排拼成一条壳；首尾段根靠 JS 标记的类给圆角、中间直角，拼起来整条壳圆角一致。
   * 控件隐藏，标签 = 胶囊面（可带前置图标）；选中/悬停色在标签上。 */
  &--tabs {
    /* 壳高 48 = 胶囊 40（与芯片同高）+ 上下内边距 8；芯片的 40 来自基础 min-height 触点高。 */
    min-height: 48px;
    /* 宽度由 layoutTabs 挂成「最宽段」像素值：flex 父里也按定宽排，不被 basis 0 吃掉。 */
    flex: 0 0 auto;
    /* 壳呼吸 4 在行上：标签盒子 = 行内容盒。 */
    padding: 4px;
    background: var(--kima-surface-container-highest);
    color: var(--kima-on-surface-variant);
    font-size: 14px;
    font-weight: 500;
  }

  /* 壳圆角在段根：:first-child/:last-child 认首尾（段是容器唯一孩子时成立，芯片同款规则；
   * 不用 JS 加类——切换选项时 Vue patch class 绑定会整块覆写 className，命令式类会被抹掉）。
   * 横排首圆左/尾圆右，竖排首圆上/尾圆下，中间直角；单段既首又尾整块圆。 */
  &--tabs:first-child {
    border-start-start-radius: 24px;
    border-end-start-radius: 24px;
    border-start-end-radius: 0;
    border-end-end-radius: 0;
  }
  &--tabs:last-child {
    border-start-end-radius: 24px;
    border-end-end-radius: 24px;
    border-start-start-radius: 0;
    border-end-start-radius: 0;
  }
  &--tabs:first-child:last-child {
    border-start-start-radius: 24px;
    border-end-start-radius: 24px;
    border-start-end-radius: 24px;
    border-end-end-radius: 24px;
  }
  &--tabs-vertical:first-child {
    border-start-start-radius: 24px;
    border-start-end-radius: 24px;
    border-end-start-radius: 0;
    border-end-end-radius: 0;
  }
  &--tabs-vertical:last-child {
    border-end-start-radius: 24px;
    border-end-end-radius: 24px;
    border-start-start-radius: 0;
    border-start-end-radius: 0;
  }
  &--tabs-vertical:first-child:last-child {
    border-start-start-radius: 24px;
    border-start-end-radius: 24px;
    border-end-start-radius: 24px;
    border-end-end-radius: 24px;
  }



  /* 标签 = 胶囊面：占满段宽居中，图标（若有）在左、文字在右成一组；内边距即胶囊四周留白；
   * 未选透明、悬停挂状态层、选中 primary-container 底色（见下选中规则）。胶囊高 40 与芯片同高。 */
  &--tabs &__label {
    position: relative;
    z-index: 1;
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 40px;
    padding: 0 12px;
    border-radius: 999px;
    /* 选中换底/换字色走基准档，跟芯片一致（fast 120ms 快得看不见）。 */
    transition:
      background var(--kima-duration-base) var(--kima-ease-standard),
      color var(--kima-duration-base) var(--kima-ease-standard);
  }

  /* 选中底色挂标签上：primary-container 胶囊面 + on-primary-container 字，快档淡入。 */
  &--tabs.kima-choice--checked &__label {
    background: var(--kima-primary-container);
    color: var(--kima-on-primary-container);
  }

  /* 未选悬停：胶囊面挂状态层（M3E segmented 悬停同档 8%）。 */
  &--tabs:not(.kima-choice--checked):not(.kima-choice--disabled):hover
    &__label {
    background: color-mix(in srgb, var(--kima-on-surface) 8%, transparent);
  }

  /* 竖排（direction=vertical，侧边列表）：行撑满轨道宽、图标在左标签在右、整行垫胶囊；
   * 轨道叠成一竖条（圆角 24），滑动胶囊竖着滑到选中行。 */
  &--tabs-vertical {
    width: fit-content;
    min-height: 0;
  }

  &--tabs-vertical.kima-choice--fill {
    width: 100%;
  }

  &--tabs-vertical &__label {
    justify-content: flex-start;
    min-height: 48px;
    padding: 0 16px;
  }

  /* 原生 input 隐藏但保留可聚焦、可键盘操作、单选互斥；点击由 label 转发；margin 归全局基线。 */
  &__input {
    position: absolute;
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
    transition:
      background $motion-standard,
      border-color $motion-standard;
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

  &--switch.kima-choice--checked:hover:not(.kima-choice--disabled)
    &__handle::before {
    background: color-mix(
      in srgb,
      var(--kima-on-primary) 82%,
      var(--kima-primary)
    );
  }

  /* 状态层：40px 圆在 handle 里跟随球心；悬停 8%、聚焦与按压 10%（main 同款）。 */
  &__state-layer {
    position: absolute;
    width: 40px;
    height: 40px;
    border-radius: 999px;
    background: var(--kima-on-surface);
    opacity: 0;
    inset-inline-start: calc(
      50% + (var(--handle-start) - var(--handle-end)) / 2 - 20px
    );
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
    transition:
      color $motion-fast,
      border-color $motion-fast;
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
