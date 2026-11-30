<!-- Image 图片：响应式图片框。
     几何由 <figure> 决定：宿主给了宽高就填满宿主；只给宽度时，
     占位态用回退比例（默认 16 / 9）撑出盒子，图片就位后回到图片自身比例。
     回退比例用 --kima-image-aspect 声明，与真实图片比例一致时零重排：
       <kima-image style="--kima-image-aspect: 4 / 3" src="…" alt="…" />
     size 是方形小图预设（图标墙）：边长 size 且恒为 1:1，加载前后同一个盒子。
     加载中 / 未传 src / 加载失败 共用同一块占位与同一个盒子（按短边等比缩放），
     失败态换成带斜线的破损图标，与温和的占位图标区分开；只换图标与颜色，
     几何完全不变（同 24 画布、同线宽、同 clamp 尺寸），失败不塌高也不跳位。
     调用示例：<kima-image src="https://…" alt="描述" /> -->
<script setup>
import { computed, nextTick, onMounted, ref, watch } from "vue";
import { Image03Icon, ImageOffIcon } from "@hugeicons/core-free-icons";
import KimaIcon from "../core/icon.ce.vue";
import { useNormalizedRadius } from "../../utils/radius.js";

const props = defineProps({
  src: {
    type: String,
    default: "",
  },
  alt: {
    type: String,
    default: "",
  },
  // 方形小图预设（图标墙）：只写宽度，高度由 1:1 比例接住。
  size: {
    type: [String, Number],
    default: "",
  },
  // 感知圆角：作用在图片框上；不传时保持 18px 原值。
  radius: {
    type: [String, Number],
    default: null,
  },
});

const failed = ref(false);
const root = ref(null);
const { radiusAttrs, radiusStyle } = useNormalizedRadius(root, () => props.radius);
const loaded = ref(false);
const imgEl = ref(null);

watch(() => props.src, () => {
  failed.value = false;
  loaded.value = false;
  // 换图后同一个 <img> 元素会复用：下一帧再补读一次 complete。
  nextTick(syncFromDom);
});

function error() {
  failed.value = true;
  loaded.value = false;
}

function ok() {
  loaded.value = true;
}

/* SSR 水合时 <img> 在脚本执行前就可能在加载：load 事件已经错过，
   占位会一直盖在图上。挂载后补读一次 complete，只认浏览器真有的结果。 */
function syncFromDom() {
  const img = imgEl.value;
  if (!img || !img.complete) return;
  if (img.naturalWidth > 0) loaded.value = true;
  else failed.value = Boolean(props.src);
}
onMounted(syncFromDom);

// 加载中也要有占位撑着盒子，否则 0 高 → 图片就位时整块跳一下。
const loading = computed(() => Boolean(props.src) && !failed.value && !loaded.value);
const showPlaceholder = computed(() => !props.src || failed.value || !loaded.value);

const placeholderLabel = computed(() => {
  if (failed.value) return props.alt ? `${props.alt}，图片加载失败` : "图片加载失败";
  return props.alt || "图片占位";
});

/* 三态共用同一个盒子与同一套尺寸策略，只有图标换：失败态用带斜线的 ImageOffIcon，
   从"图片"的意象翻到"图片坏了"。两个导出同属 24 画布、同为 1.5 线宽设计档，
   笔画长度 105.6 vs 103.8（差 1.7%），换图标不改变视觉重量。 */
const placeholderIcon = computed(() => (failed.value ? ImageOffIcon : Image03Icon));

const boxStyle = computed(() => (props.size ? { width: `${props.size}px` } : {}));
</script>

<template>
  <figure
    ref="root"
    v-bind="radiusAttrs"
    class="kima-image"
    :class="{ 'kima-image--placeholder': showPlaceholder, 'kima-image--sized': Boolean(size) }"
    :style="[radiusStyle, boxStyle]"
    :aria-busy="loading || undefined"
  >
    <img
      v-if="src && !failed"
      ref="imgEl"
      class="kima-image__img"
      :src="src"
      :alt="alt"
      @load="ok"
      @error="error"
    />
    <Transition name="kima-fade">
      <div
        v-if="showPlaceholder"
        class="kima-image__placeholder"
        :class="{ 'kima-image__placeholder--failed': failed }"
        :role="loading ? undefined : 'img'"
        :aria-hidden="loading ? 'true' : undefined"
        :aria-label="loading ? undefined : placeholderLabel"
      >
        <!-- 图标位是定尺盒子（clamp 短边），两个图标绝对定位叠在同一块里，
             换态是交叉淡入淡出而不是一帧换脸，且换的过程中盒子一位不动。 -->
        <span class="kima-image__glyph">
          <Transition name="kima-fade">
            <kima-icon
              :key="failed ? 'failed' : 'placeholder'"
              class="kima-image__icon"
              :icon="placeholderIcon"
              :size="24"
              aria-hidden="true"
            />
          </Transition>
        </span>
      </div>
    </Transition>
  </figure>
</template>

<style scoped lang="scss">
@use "../../styles/mixins" as *;

.kima-image {
  @include kima-block-host;
  position: relative;
  /* 填满宿主给出的高度（宿主没给高度时百分比解析为 auto，回退到比例/内容）。 */
  height: 100%;
  margin: 0;
  /* 圆角归一到图片框；不传 radius 时就是这一档。 */
  @include kima-radius(var(--kima-radius-card));
  overflow: hidden;
}

/* 还没有可绘制图片（加载中 / 失败 / 未传 src）时由回退比例撑出盒子。
   图片像素到位前浏览器拿不到真实比例；固定 16:9 是横图最常见档（推导），
   宿主可用 --kima-image-aspect 声明自己的比例，与真实比例一致时零重排。 */
.kima-image--placeholder {
  aspect-ratio: var(--kima-image-aspect, 16 / 9);
}

/* size 预设是方形小图：加载前后都保持 1:1，不被图片原比例压扁或拉长。 */
.kima-image--sized {
  aspect-ratio: 1;
}

.kima-image__img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* 占位铺满 figure 的盒子（inset: 0），自身不参与排版，换态不引起重排。 */
.kima-image__placeholder {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  /* cqmin 取占位盒短边；盒子尺寸由 figure 定死，尺寸包含不影响布局。 */
  container-type: size;
  color: color-mix(in srgb, var(--kima-color-on-surface-variant) 65%, transparent);
  @include kima-layer(2);
}

/* 失败态：图标走次级色的实档（占位态是同一色 65% 的淡档），墨色更实一档，
   把"这张图坏了"说清楚；底色与几何一位不动。 */
.kima-image__placeholder--failed {
  color: var(--kima-color-on-surface-variant);
}

/* 图标位：定尺盒子，两个图标叠在里面，换态不推动任何东西。 */
.kima-image__glyph {
  position: relative;
  display: block;
  width: 24px;
  height: 24px;
  width: clamp(20px, 14cqmin, 44px);
  height: clamp(20px, 14cqmin, 44px);
}

/* 图标按盒子短边等比：96 盒 20、200 盒 28、320 盒起封顶 44（约 14% 短边）。
   不支持容器查询时退回 24（Hugeicons 默认档）。
   两个图标共用一个格子：绝对定位叠放，交叉淡入淡出不撑动布局。 */
.kima-image__icon {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
</style>

<style lang="scss">
/* 宿主元素默认块级（自定义元素默认 inline，宽度跟着内容走，撑不出盒子）。
   先例：_tokens.scss 的 kima-tabs / kima-progress 全局块、breadcrumb-item 的宿主块。
   默认占满可用宽度（原契约：不给 size 就满宽）；size 预设是图标墙小图，
   宿主按尺寸收缩，免得一个 96 的缩略图在块级流里吃掉整行。 */
kima-image {
  display: block;
  width: 100%;
  min-width: 0;
}

/* size 预设（图标墙缩略图）按自身尺寸排：宿主不占满行，只包住 96px 的方图。
   :has 全库已有先例（radio-group 选中态、_tokens.scss 的 popover 过渡）。
   用子元素类名而不是 [size] 属性：Vue 模式下 size 是 prop，不落成属性。 */
kima-image:has(> .kima-image--sized) {
  width: fit-content;
}
</style>
