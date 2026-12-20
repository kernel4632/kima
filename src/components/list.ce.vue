<!-- list：列表行
     宿主契约：父容器里 ≥2 兄弟行自动成组——卡片底/整组圆角/行间分隔线全在行根自己身上，
     成组状态挂 class 绑定（Vue patch 不抹）。——图标块、标题、副文本、右箭头一行的设置列表项。
     几何：高度自动（内容加 padding，不设死行高）、上下左右 padding 16 对称、列间距 8；
     #control 槽在行下独占全宽放控件（滑杆/芯片组/textarea），即 M3 设置行形态：
     铺满控件放行里会挤截标签，M3 官方放行的外面；分隔线由卡片规则自动落在控件之后；
     文字层级取 main 官方档：标题 14/20/600 on-surface，副文本 12/16 on-surface-variant。
     行不带底色和圆角：多行叠放即拼成一张连续卡片（无缝），卡片底色 surface-container-high
     与 16 圆角由行容器（kima-list-card 类）给，组内行之间出细分隔线；
     静态行：没绑点击自动静态（无 pointer/涟漪/悬停底），或 static 属性强制——设置页的行多数不可点；
     标题/副文本窄容器允许换行（M3 list 规格 can wrap or be truncated，换行优先）；
     tone 属性给图标块上色：图标用该色实色，块底用同色半透明（color-mix 22%）叠在卡片上，
     深浅色都自然适配；不设 tone 走默认 secondary-container 紫。
     行自带涟漪（触点即整行）。
     调用示例：<kima-list icon="hugeicons:settings-01" label="标题" supporting="副文本" arrow></kima-list> -->
<script setup lang="ts">
import { computed, onMounted, ref, useAttrs } from "vue";
import KimaIcon from "./icon.ce.vue";
import { useRadius } from "../utils/radius.ts";

const props = withDefaults(defineProps<{
  /** 前置图标名：「图标库:图标名」，画在行首的圆角图标块里。 */
  icon?: string;
  /** 主标题。 */
  label?: string;
  /** 副文本（标题下方的小字）。 */
  supporting?: string;
  /** 右侧箭头：行是可进入的下一级。 */
  arrow?: boolean;
  /** 图标块颜色：任意 CSS 颜色（主题角色、色值都行），图标实色 + 块底同色半透明。 */
  tone?: string;
  disabled?: boolean;
  /** 强制静态行：无 pointer/涟漪/悬停底；不传时按是否绑定点击自动切换。 */
  static?: boolean;
  /** 圆角：数字 px / full 药丸 / none 直角；不传走归一公式（0.3 × 短边）。 */
  radius?: string | number | null;
}>(), {
  icon: "",
  label: "",
  supporting: "",
  arrow: false,
  tone: "",
  disabled: false,
  static: false,
});

const attrs = useAttrs();
/* 静态判定：绑了点击才 interactive（宿主 v-on:click 落在 attrs.onClick）；static 属性强制静态。 */
const interactive = computed(() => !props.static && attrs.onClick !== undefined);
const rootRef = ref<HTMLElement | null>(null);
const { radiusStyle } = useRadius(() => props.radius);

/* 自动成组：父容器里 kima-list 兄弟 ≥2 行时算一组——卡片底/整组圆角/行间分隔线由 CSS 按类给；
 * 裸行（单独一行）保持无卡片。成组状态进响应式 ref 挂 class 绑定：命令式 classList 会被
 * Vue patch class 绑定时整块覆写 className 抹掉（choice 圆角同款坑）。 */
const grouped = ref(false);
const groupFirst = ref(false);
const groupLast = ref(false);
onMounted(() => {
  const parent = rootRef.value?.parentElement;
  if (!parent) return;
  const rows = [...parent.children].filter(
    (child): child is HTMLElement => child instanceof HTMLElement && child.classList.contains("kima-list"),
  );
  if (rows.length < 2) return;
  grouped.value = true;
  groupFirst.value = rows[0] === rootRef.value;
  groupLast.value = rows[rows.length - 1] === rootRef.value;
});
</script>

<template>
  <div
    ref="rootRef"
    class="kima-list"
    :class="{
      'kima-list--disabled': disabled,
      'kima-list--static': !interactive,
      'kima-list--grouped': grouped,
      'kima-list--group-first': groupFirst,
      'kima-list--group-last': groupLast,
    }"
    :style="[radiusStyle, tone ? {
      '--kima-list-icon-bg': `color-mix(in srgb, ${tone} 22%, transparent)`,
      '--kima-list-icon-color': tone,
    } : undefined]"
    role="listitem"
    :ripple="interactive ? '' : null"
    :aria-disabled="disabled || undefined"
  >
    <div class="kima-list__line">
      <span class="kima-list__leading"><slot name="leading"><KimaIcon v-if="icon" :icon="icon" :size="20" /></slot></span>
      <span class="kima-list__content">
        <slot><span class="kima-list__headline">{{ label }}</span></slot>
        <span v-if="supporting" class="kima-list__supporting">{{ supporting }}</span>
      </span>
      <span class="kima-list__trailing">
        <slot name="trailing"><KimaIcon v-if="arrow" icon="hugeicons:arrow-right-01" :size="20" /></slot>
      </span>
    </div>
    <!-- 设置行：行下独占全宽的控件块；空槽不占位。 -->
    <div class="kima-list__control">
      <slot name="control" />
    </div>
  </div>
</template>

<style scoped lang="scss">
/* 行高自动：内容（图标块 40 / 两行文字）加 padding；图标块 40 圆角 12。 */
.kima-list {
  position: relative;
  /* 行内容一层（line）+ 行下控件块一层（control）纵排；没控件时只剩 line 一层。 */
  display: flex;
  flex-direction: column;
  gap: 8px;
  box-sizing: border-box;
  /* 上下左右 16 对称。 */
  padding: 16px;
  color: var(--kima-on-surface);
  cursor: pointer;
  user-select: none;
  transition: background var(--kima-duration-fast) var(--kima-ease-standard);

  /* 静态行（没绑点击或 static）：无 pointer、无悬停底。 */
  &--static {
    cursor: default;
  }

  &:hover:not(.kima-list--static):not(.kima-list--disabled) {
    background: color-mix(in srgb, var(--kima-on-surface) 8%, transparent);
  }

  &--disabled {
    opacity: 0.5;
    cursor: default;
  }

  /* 行内容横排一层：图标块、文字列、trailing。 */
  &__line {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  /* 行下控件块：独占全宽；空槽不占位。 */
  &__control {
    &:empty {
      display: none;
    }
  }

  &__leading {
    display: grid;
    place-items: center;
    flex: 0 0 auto;
    width: 40px;
    height: 40px;
    border-radius: 12px;
    /* tone 给色时：块底同色 22% 半透明叠在卡片上、图标实色（根上算好两个变量）；不设走默认紫。 */
    background: var(--kima-list-icon-bg, var(--kima-secondary-container));
    color: var(--kima-list-icon-color, var(--kima-on-secondary-container));

    /* 没图标就不占位，行高纯随内容。 */
    &:empty {
      display: none;
    }
  }

  &__content {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  &__trailing {
    display: inline-flex;
    flex: 0 0 auto;
    color: var(--kima-on-surface-variant);

    &:empty {
      display: none;
    }
  }

  /* 标题/副文本层级同 main 官方档：字号、字重、颜色三处拉开。 */
  /* M3 list 规格 can wrap or be truncated：换行优先，窄容器折行不截断。 */
  &__headline {
    font-size: 14px;
    line-height: 20px;
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  &__supporting {
    font-size: 12px;
    line-height: 16px;
    color: var(--kima-on-surface-variant);
    overflow-wrap: anywhere;
  }
}

/* 自动成组外观：挂载时检测到兄弟行才加 grouped 类；
 * 卡片底 + 整组首尾圆角 + 行间分隔线（首行没有）。裸行无卡片底。 */
.kima-list--grouped {
  background: var(--kima-surface-container-high);
  overflow: hidden;
}

.kima-list--group-first {
  border-start-start-radius: 16px;
  border-start-end-radius: 16px;
}

.kima-list--group-last {
  border-end-start-radius: 16px;
  border-end-end-radius: 16px;
}

.kima-list--grouped + .kima-list--grouped {
  border-top: 1px solid var(--kima-outline-variant);
}
</style>