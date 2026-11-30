<!-- 组件实时示例：component 指定当前文档页的组件，复用实际 KIMA 交互。 -->
<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import {
  Add01Icon,
  AiChat02Icon,
  FavouriteIcon,
  Folder01Icon,
  HeartIcon,
  Home01Icon,
  Menu01Icon,
  MoreHorizontalIcon,
  Search01Icon,
  Settings01Icon,
  Settings02Icon,
  SparklesIcon,
  StarIcon,
} from "@hugeicons/core-free-icons";
import {
  KimaAvatar,
  KimaBadge,
  KimaBreadcrumb,
  KimaBreadcrumbItem,
  KimaCalendar,
  KimaCollapsible,
  KimaButton,
  KimaCard,
  KimaCheckbox,
  KimaCombobox,
  KimaLink,
  KimaLoadingIndicator,
  KimaPopover,
  KimaDialog,
  KimaDivider,
  KimaDrawer,
  KimaIcon,
  KimaMenu,
  KimaProgress,
  KimaRadioGroup,
  KimaSelect,
  KimaShape,
  KimaSkeleton,
  KimaSpinner,
  KimaSlider,
  KimaSwitch,
  KimaTable,
  KimaTabs,
  KimaTextField,
  KimaTextarea,
  KimaTypography,
  KimaTooltip,
  KimaTree,
} from "@/index";
const props = defineProps({ component: { type: String, required: true } });
// component="*" 是实验台模式：全部演示平铺，一次看到所有组件并直接交互。
// 每个分组只在包含当前组件时渲染；空分组会留下 flex gap，把演示区撑高。
function visible(...keywords) {
  return props.component === "*" || keywords.includes(props.component);
}

// --- 按钮与动作 ---
const clicks = ref(0);
function countClick() {
  clicks.value += 1;
}

// --- 表单输入 ---
const textValue = ref("");
const password = ref("");
const email = ref("hello@kima.dev");
const accepted = ref(true);
const partial = ref(false);
const syncEnabled = ref(true);
const volume = ref(40);
const progressValue = ref(65);
const notes = ref('');
const calendarDate = ref('2026-06-15');
const collapsibleOpen = ref(true);
const popoverOpen = ref(false);

// --- 选择 ---
const countries = [
  { value: "cn", label: "中国" },
  { value: "jp", label: "日本", description: "东亚" },
  { value: "de", label: "德国", description: "欧洲" },
  { value: "br", label: "巴西", disabled: true },
];
const country = ref("cn");
const plan = ref("pro");
const plans = [
  { value: "free", label: "免费版", description: "基础功能" },
  { value: "pro", label: "专业版", description: "全部功能与优先支持" },
  { value: "team", label: "团队版", description: "协作与共享", disabled: true },
];
const tags = [
  { value: "design", label: "设计" },
  { value: "code", label: "开发" },
  { value: "docs", label: "文档" },
];
const tag = ref(null);

// --- 反馈与提示 ---
const dialogOpen = ref(false);
// squircle 试点：三个形状档并排对比 + 纯 CSS morph 演示。
const shapeModeDemo = ref("superellipse(1)");
const shapeModes = [
  { value: "round", label: "round（现状）" },
  { value: "superellipse(1)", label: "superellipse(1)（token 现值）" },
  { value: "superellipse(2)", label: "superellipse(2)（squircle 预览）" },
];
const morphActive = ref(false);
// 抽屉的三个方向各一个开关：并排展示，方便对比滑入方向。
const drawerBottomOpen = ref(false);
const drawerRightOpen = ref(false);
const drawerLeftOpen = ref(false);
// 吸附版：四档高度，拖一下就换档。当前档位让组件自己管，这里只读不回写。
const drawerSnapOpen = ref(false);
const drawerSnap = ref(0.4);
// --- 数据展示 ---
// 形状墙 + morph 轮播状态（shape）。
const shapeNames = [
  "4-leaf-clover", "4-sided-cookie", "6-sided-cookie", "7-sided-cookie", "8-leaf-clover",
  "9-sided-cookie", "12-sided-cookie", "arch", "arrow", "boom", "bun", "burst", "circle",
  "diamond", "fan", "flower", "gem", "ghost-ish", "heart", "hexagon", "oval", "pentagon",
  "pill", "pixel-circle", "pixel-triangle", "puffy", "puffy-diamond", "semicircle", "slanted",
  "soft-boom", "soft-burst", "square", "sunny", "triangle", "very-sunny",
];
const morphIndex = ref(0);
const morphName = computed(() => shapeNames[morphIndex.value % shapeNames.length]);
let morphTimer = null;
onMounted(() => {
  morphTimer = setInterval(() => { morphIndex.value += 1; }, 1200);
});
onBeforeUnmount(() => clearInterval(morphTimer));
const columns = [
  { key: "name", label: "名称", sortable: true },
  { key: "role", label: "角色" },
  { key: "state", label: "状态", align: "end" },
];
const rows = ref([
  { id: "1", name: "林一", role: "设计", state: "在线" },
  { id: "2", name: "赵二", role: "开发", state: "离线" },
  { id: "3", name: "钱三", role: "测试", state: "在线" },
]);
const selectedRows = ref([]);
const sort = ref({ key: "", direction: "" });
function applySort(event) {
  sort.value = event;
  const direction = event.direction === "asc" ? 1 : -1;
  rows.value = [...rows.value].sort((left, right) => (left[event.key] > right[event.key] ? direction : -direction));
}

const treeItems = [
  {
    value: "src",
    label: "src",
    children: [
      { value: "components", label: "components", children: [{ value: "button", label: "button.ce.vue" }] },
      { value: "styles", label: "styles" },
    ],
  },
  { value: "readme", label: "README.md" },
];
const treeSelected = ref("button");
const treeExpanded = ref(["src", "components"]);

const page = ref(1);
const treePageSize = 20;

const virtualItems = Array.from({ length: 5000 }, (_, index) => ({ value: `row-${index}`, label: `第 ${index + 1} 行` }));
const virtualSelected = ref(null);

// --- 结构与导航 ---
const menuValue = ref("recent");
const menuOpen = ref(false);
const menuItems = [
  { value: "recent", label: "最近打开" },
  { value: "starred", label: "已收藏" },
  { value: "archived", label: "归档", disabled: true },
];
const tabValue = ref("overview");
const tabItems = [
  { value: "overview", label: "概览" },
  { value: "usage", label: "用法" },
  { value: "api", label: "API" },
];
const viewValue = ref("grid");
const viewItems = [
  { value: "grid", label: "网格" },
  { value: "list", label: "列表" },
  { value: "board", label: "看板" },
];


</script>
<template>
    <div class="kima-gallery__body">
      <div class="kima-gallery__main">
        <!-- 按钮与动作 -->
        <section v-show="visible('按钮与动作', 'button', 'icon', 'badge', 'divider', 'card')" id="actions" class="kima-gallery__section">
          <kima-typography type="heading" :level="2" size="headline-small">按钮与动作</kima-typography>

          <kima-card v-show="visible('icon', '图标')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Icon 图标</kima-typography><kima-typography type="caption">Hugeicons 线宽 2，随尺寸等比缩放。</kima-typography></header>
            <div class="kima-gallery__row"><kima-icon v-for="icon in [SparklesIcon, Folder01Icon, StarIcon, Settings01Icon]" :key="icon" :icon="icon" :size="32" /></div>
          </kima-card>

          <kima-card v-show="visible('button', '按钮')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Button 按钮</kima-typography><kima-typography type="caption">一个原语覆盖纯文字、图文与纯图标（icon-only）三种形态。点击计数：{{ clicks }}</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-button @click="countClick">填充</kima-button>
              <kima-button variant="tonal" @click="countClick">柔和</kima-button>
              <kima-button variant="outlined" @click="countClick">描边</kima-button>
              <kima-button variant="text" @click="countClick">文字</kima-button>
              <kima-button loading>加载中</kima-button>
              <kima-button disabled>禁用</kima-button>
              <kima-button round @click="countClick">
                <template #leading><kima-icon :icon="Add01Icon" :size="18" /></template>
                新建
              </kima-button>
            </div>
            <div class="kima-gallery__row">
              <kima-button variant="standard" icon-only label="收藏"><kima-icon :icon="HeartIcon" :size="24" /></kima-button>
              <kima-button variant="tonal" icon-only label="收藏"><kima-icon :icon="FavouriteIcon" :size="24" /></kima-button>
              <kima-button variant="outlined" icon-only label="设置"><kima-icon :icon="Settings01Icon" :size="24" /></kima-button>
              <kima-button variant="text" icon-only label="更多"><kima-icon :icon="MoreHorizontalIcon" :size="24" /></kima-button>
              <kima-button variant="tonal" icon-only label="加载中" loading />
            </div>
          </kima-card>

        

          <kima-card v-show="visible('badge', '徽章')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Badge 徽章</kima-typography><kima-typography type="caption">状态、数量和圆点三种用法。</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-badge value="8" />
              <kima-badge :value="128" :max="99" variant="danger" aria-label="128 条未读" />
              <kima-badge value="新" variant="secondary" />
              <kima-badge value="在线" variant="success" />
              <kima-badge value="项目" variant="accent" />
              <kima-badge value="_beta" variant="outline" />
              <kima-badge dot variant="success" aria-label="在线" />
            </div>
          </kima-card>

          <kima-card v-show="visible('divider', '分割线')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Divider 分割线</kima-typography><kima-typography type="caption">水平、带文字和垂直三种形态。</kima-typography></header>
            <div class="kima-gallery__stack">
              <kima-divider />
              <kima-divider label="或者" />
              <div class="kima-gallery__row kima-gallery__row--tall">
                <span>左</span>
                <kima-divider vertical />
                <span>右</span>
              </div>
            </div>
          </kima-card>

          <kima-card v-show="visible('card', '卡片')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Card 卡片</kima-typography><kima-typography type="caption">三种容器样式，可点击的卡片支持键盘。</kima-typography></header>
            <div class="kima-gallery__grid">
              <kima-card>
                <template #header><strong>表面卡片</strong></template>
                <p>默认的容器样式。</p>
              </kima-card>
              <kima-card variant="outlined">
                <template #header><strong>描边卡片</strong></template>
                <p>透明的底色配描边。</p>
              </kima-card>
              <kima-card variant="elevated" clickable @click="countClick">
                <template #header><strong>可点击卡片</strong></template>
                <p>点击计数加到上方的按钮示例。</p>
              </kima-card>
            </div>
          </kima-card>












        </section>

        <!-- 表单输入 -->
        <section v-show="visible('表单输入', 'text-field', 'checkbox', 'switch', 'textarea', 'slider', 'progress', 'loading-indicator')" id="form" class="kima-gallery__section">
          <kima-typography type="heading" :level="2" size="headline-small">表单输入</kima-typography>

          <kima-card v-show="visible('text-field', '文本框')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">TextField 文本框</kima-typography><kima-typography type="caption">组件只画输入区域本身。当前值：{{ textValue || "空" }}</kima-typography></header>
            <div class="kima-gallery__grid">
              <kima-text-field v-model="textValue" placeholder="请输入昵称" clearable />
              <kima-text-field v-model="email" type="email" placeholder="请输入邮箱" hint="用于接收通知" />
              <kima-text-field :model-value="'错误示例'" error="这个值不符合要求" />
              <kima-text-field v-model="password" type="password" placeholder="请输入密码" clearable />
              <kima-text-field :model-value="''" hint="这段是说明文字" />
              <kima-text-field :model-value="'只读'" readonly />
            </div>
          </kima-card>

          <kima-card v-show="visible('checkbox', '复选框')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Checkbox 复选框</kima-typography><kima-typography type="caption">选中、半选和禁用。选中：{{ accepted }}</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-checkbox v-model="accepted" label="接受条款" />
              <kima-checkbox v-model="partial" :indeterminate="true" label="半选状态" />
              <kima-checkbox :model-value="true" disabled label="已禁用" />
            </div>
          </kima-card>

          <kima-card v-show="visible('switch', '开关')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Switch 开关</kima-typography><kima-typography type="caption">开关状态：{{ syncEnabled }}</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-switch v-model="syncEnabled">启用同步</kima-switch>
              <kima-switch :model-value="false">关闭示例</kima-switch>
              <kima-switch :model-value="true" disabled>禁用</kima-switch>
            </div>
          </kima-card>


          <kima-card v-show="visible('textarea', '多行文本')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Textarea 多行文本</kima-typography><kima-typography type="caption">可调整大小的多行输入。</kima-typography></header>
            <kima-textarea v-model="notes" label="备注" :rows="3" placeholder="写下你的想法…" />
          </kima-card>
          <kima-card v-show="visible('slider', '滑块')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Slider 滑块</kima-typography><kima-typography type="caption">音量：{{ volume }}</kima-typography></header>
            <div class="kima-gallery__stack">
              <kima-slider v-model="volume" label="音量" show-value />
              <kima-slider :model-value="25" :min="0" :max="50" label="范围 0-50" show-value />
              <kima-slider :model-value="60" label="禁用" disabled />
            </div>
          </kima-card>

          <kima-card v-show="visible('loading-indicator', '加载指示器')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Loading Indicator 加载指示器</kima-typography><kima-typography type="caption">M3E 七形循环形变，contained 态带容器。</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-loading-indicator label="加载中" />
              <kima-loading-indicator variant="contained" label="容器加载中" />
            </div>
          </kima-card>

          <kima-card v-show="visible('progress', '进度条')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Progress 进度条</kima-typography><kima-typography type="caption">进度：{{ progressValue }}%</kima-typography></header>
            <div class="kima-gallery__stack">
              <kima-progress :value="progressValue" label="下载进度" />
              <kima-progress indeterminate label="正在连接" />
              <kima-progress mode="buffer" :value="progressValue" :buffer-value="80" label="缓冲" />
              <kima-progress mode="query" label="等待响应" />
              <div class="kima-gallery__row">
                <kima-progress mode="circular" :value="progressValue" label="完成度">{{ progressValue }}</kima-progress>
                <kima-progress mode="circular" indeterminate label="加载中" />
                <kima-progress mode="circular" variant="wavy" indeterminate label="波动加载" />
              </div>
              <div class="kima-gallery__row">
              <kima-button variant="tonal" @click="progressValue = Math.max(0, progressValue - 10)">减 10</kima-button>
              <kima-button variant="tonal" @click="progressValue = Math.min(100, progressValue + 10)">加 10</kima-button>
              </div>
            </div>
          </kima-card>












        </section>

        <!-- 选择与日期 -->
        <section v-show="visible('选择与日期', 'select', 'combobox')" id="pickers" class="kima-gallery__section">
          <kima-typography type="heading" :level="2" size="headline-small">选择与日期</kima-typography>

          <kima-card v-show="visible('select', '选择器')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Select 选择器</kima-typography><kima-typography type="caption">已选：{{ country || "未选择" }}</kima-typography></header>
            <div class="kima-gallery__grid">
              <kima-select v-model="country" label="国家" :items="countries" searchable clearable />
              <kima-select :model-value="null" label="必填" :items="countries" required placeholder="请选择国家" />
            </div>
          </kima-card>

          <kima-card v-show="visible('combobox', '组合框')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Combobox 组合框</kima-typography><kima-typography type="caption">输入可过滤，已选：{{ tag || "未选择" }}</kima-typography></header>
            <div class="kima-gallery__grid">
              <kima-combobox v-model="tag" label="标签" :items="tags" clearable searchable />
              <kima-combobox :model-value="null" label="自由输入" :items="tags" free-solo searchable />
            </div>
          </kima-card>

          <kima-card v-show="visible('radio-group', '单选组')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Radio Group 单选组</kima-typography><kima-typography type="caption">箭头键在选项间移动，当前：{{ plan || "未选择" }}</kima-typography></header>
            <div class="kima-gallery__grid">
              <kima-radio-group v-model="plan" label="订阅方案" name="plan" :options="plans" />
              <kima-radio-group :model-value="'free'" label="禁用态" name="plan-disabled" :options="plans" disabled />
            </div>
          </kima-card>

        

        

        












        </section>

        <!-- 反馈与提示 -->
        <section v-show="visible('反馈与提示', 'dialog', 'drawer', 'tooltip')" id="feedback" class="kima-gallery__section">
          <kima-typography type="heading" :level="2" size="headline-small">反馈与提示</kima-typography>

        

          <kima-card v-show="visible('dialog', '对话框')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Dialog 对话框</kima-typography><kima-typography type="caption">模态弹层，按 Esc 或点遮罩关闭。</kima-typography></header>
            <kima-button @click="dialogOpen = true">打开对话框</kima-button>
          </kima-card>

          <kima-card v-show="visible('drawer', '抽屉')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Drawer 抽屉</kima-typography><kima-typography type="caption">从底边或侧边滑入，背景变暗模糊。底部抽屉可抓着把手往下拖关闭。</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-button variant="tonal" @click="drawerBottomOpen = true">底部抽屉</kima-button>
              <kima-button variant="tonal" @click="drawerRightOpen = true">右侧抽屉</kima-button>
              <kima-button variant="tonal" @click="drawerLeftOpen = true">左侧抽屉</kima-button>
              <kima-button variant="outlined" @click="drawerSnapOpen = true">
                吸附抽屉（四档 · 当前 {{ Math.round(drawerSnap * 100) }}%）
              </kima-button>
            </div>
          </kima-card>

          <kima-card v-show="visible('tooltip', '提示')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Tooltip 提示框</kima-typography><kima-typography type="caption">悬停或聚焦触发。</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-tooltip text="保存当前内容"><kima-button variant="outlined">底部提示</kima-button></kima-tooltip>
              <kima-tooltip text="这段提示显示在上方" position="top"><kima-button variant="outlined">顶部提示</kima-button></kima-tooltip>
              <kima-tooltip text="右侧说明" position="right"><kima-button variant="outlined">右侧提示</kima-button></kima-tooltip>
            </div>
          </kima-card>

          <kima-card v-show="visible('squircle', '超椭圆')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Squircle 试点（corner-shape）</kima-typography><kima-typography type="caption">圆角刻度不动，只换角的曲线。token 一位切换，dialog / drawer / card 已接入；不支持的浏览器自动回落圆角。</kima-typography></header>
            <div class="kima-gallery__stack">
              <div class="kima-gallery__row">
                <label v-for="mode in shapeModes" :key="mode.value" class="kima-squircle-option">
                  <input v-model="shapeModeDemo" type="radio" :value="mode.value" name="shape-mode-demo" />
                  <span>{{ mode.label }}</span>
                </label>
              </div>
              <div class="kima-gallery__row" :style="{ '--kima-shape-mode': shapeModeDemo }">
                <div class="kima-squircle-sample kima-squircle-sample--card">card 18px</div>
                <div class="kima-squircle-sample kima-squircle-sample--panel">panel 16px</div>
                <div class="kima-squircle-sample kima-squircle-sample--island">island 22px</div>
              </div>
              <kima-typography type="caption">左边三个块实时切换 corner-shape；下面按钮按 token 现值渲染。当前 token 位：--kima-shape-mode: {{ shapeModeDemo }}。</kima-typography>
              <div class="kima-morph-demo" :class="{ 'kima-morph-demo--active': morphActive }">
                <button type="button" class="kima-morph" :aria-expanded="morphActive ? 'true' : 'false'" @click="morphActive = !morphActive">
                  <span class="kima-morph__icon" aria-hidden="true"><kima-icon :icon="Search01Icon" :size="20" /></span>
                  <span class="kima-morph__field"><input type="text" placeholder="搜索…" :tabindex="morphActive ? 0 : -1" aria-label="搜索" /></span>
                  <span class="kima-morph__cancel" aria-hidden="true">取消</span>
                </button>
                <kima-typography type="caption">morph：k390 弹簧生长 + 错峰 delay（flclash 时序），纯 CSS 零 JS 帧机。</kima-typography>
              </div>
            </div>
          </kima-card>

          <kima-card v-show="visible('shape', '形状')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Shape 形状容器</kima-typography><kima-typography type="caption">图标外壳 + 35 形状墙 + morph 轮播（慢弹簧）。</kima-typography></header>
            <div class="kima-gallery__stack">
              <div class="kima-gallery__row">
                <button type="button" class="kima-shape-host" aria-label="新建项目" @click="countClick">
                  <kima-shape name="sunny">
                    <kima-icon :icon="AiChat02Icon" size="24" class="kima-shape-host__icon" />
                  </kima-shape>
                </button>
                <button type="button" class="kima-shape-host" aria-label="收藏" @click="countClick">
                  <kima-shape name="12-sided-cookie" style="--kima-shape-size: 56px">
                    <kima-icon :icon="StarIcon" size="24" class="kima-shape-host__icon" />
                  </kima-shape>
                </button>
                <button type="button" class="kima-shape-host" aria-label="设置" @click="countClick">
                  <kima-shape name="puffy-diamond" style="--kima-shape-size: 40px">
                    <kima-icon :icon="Settings02Icon" size="20" class="kima-shape-host__icon" />
                  </kima-shape>
                </button>
              </div>
              <div class="kima-gallery__row kima-shape-wall">
                <kima-shape v-for="name in shapeNames" :key="name" :name="name" aria-hidden="true" />
              </div>
              <div class="kima-gallery__row">
                <kima-shape :name="morphName" style="--kima-shape-size: 72px" aria-hidden="true" />
                <kima-typography type="caption">{{ morphName }}</kima-typography>
              </div>
            </div>
          </kima-card>









        </section>

        <!-- 数据展示 -->
        <section v-show="visible('数据展示', 'table', 'tree', 'shape')" id="data" class="kima-gallery__section">
          <kima-typography type="heading" :level="2" size="headline-small">数据展示</kima-typography>

          <kima-card v-show="visible('table', '表格')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Table 数据表</kima-typography><kima-typography type="caption">已选 {{ selectedRows.length }} 行，可点表头排序。</kima-typography></header>
            <kima-table
              v-model="selectedRows"
              :columns="columns"
              :rows="rows"
              row-key="id"
              caption="团队成员"
              selectable
              striped
              hoverable
              :sort-key="sort.key"
              :sort-direction="sort.direction"
              @sort-change="applySort"
            />
          </kima-card>

          <kima-card v-show="visible('tree', '树')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Tree 树</kima-typography><kima-typography type="caption">已选：{{ treeSelected || "未选择" }}</kima-typography></header>
            <kima-tree
              v-model="treeSelected"
              v-model:expanded="treeExpanded"
              :items="treeItems"
              selectable
            />
          </kima-card>

        

        












        </section>

        <!-- 结构与导航 -->
        <section v-show="visible('结构与导航', 'collapsible', 'menu', 'tabs', 'calendar', 'avatar', 'skeleton', 'spinner', 'link', 'typography', 'popover', 'breadcrumb', 'breadcrumb-item')" id="structure" class="kima-gallery__section">
          <kima-typography type="heading" :level="2" size="headline-small">结构与导航</kima-typography>


          <kima-card v-show="visible('collapsible', '折叠')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Collapsible 折叠</kima-typography><kima-typography type="caption">内容展开与收起，高度平滑过渡。</kima-typography></header>
            <kima-collapsible v-model:open="collapsibleOpen" label="详情">
              <p>展开的内容区。收起时高度过渡为 0，不会一帧跳到位。</p>
            </kima-collapsible>
          </kima-card>
          <kima-card v-show="visible('breadcrumb', 'breadcrumb-item', '面包屑')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Breadcrumb 面包屑</kima-typography><kima-typography type="caption">末项自动标为当前页，窄容器里末项省略号截断。</kima-typography></header>
            <div class="kima-gallery__stack">
              <kima-breadcrumb>
                <kima-breadcrumb-item item-label="首页" href="#/lab"><kima-icon :icon="Home01Icon" /></kima-breadcrumb-item>
                <kima-breadcrumb-item href="#/lab">项目</kima-breadcrumb-item>
                <kima-breadcrumb-item href="#/lab">组件库</kima-breadcrumb-item>
                <kima-breadcrumb-item>面包屑</kima-breadcrumb-item>
              </kima-breadcrumb>
              <kima-breadcrumb wrap>
                <kima-breadcrumb-item href="#/lab">长路径换行演示</kima-breadcrumb-item>
                <kima-breadcrumb-item href="#/lab">第二个节点</kima-breadcrumb-item>
                <kima-breadcrumb-item>当前页</kima-breadcrumb-item>
              </kima-breadcrumb>
            </div>
          </kima-card>

          <kima-card v-show="visible('menu', '菜单')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Menu 菜单</kima-typography><kima-typography type="caption">可搜索的单选菜单，已选：{{ menuValue }}</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-menu v-model="menuValue" v-model:open="menuOpen" :items="menuItems" label="排序" searchable />
            </div>
          </kima-card>

          <kima-card v-show="visible('tabs', '标签页')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Tabs 标签页</kima-typography><kima-typography type="caption">当前标签：{{ tabValue }}</kima-typography></header>
            <kima-tabs v-model="tabValue" :items="tabItems">
              <template #panel="{ item }">
                <p>{{ item.label }} 面板的内容。用方向键切换标签。</p>
              </template>
            </kima-tabs>
          </kima-card>

        

          <kima-card v-show="visible('calendar', '日历')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Calendar 日历</kima-typography><kima-typography type="caption">月视图网格，支持范围选择。已选：{{ calendarDate || '未选' }}</kima-typography></header>
            <kima-calendar v-model="calendarDate" label="日期" />
          </kima-card>

          <kima-card v-show="visible('avatar', '头像')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Avatar 头像</kima-typography><kima-typography type="caption">文字首字与图片占位。</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-avatar name="林青" />
              <kima-avatar name="陈禾" size="small" />
              <kima-avatar name="Alex" size="large" />
            </div>
          </kima-card>

          <kima-card v-show="visible('skeleton', '骨架屏')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Skeleton 骨架屏</kima-typography><kima-typography type="caption">加载占位。</kima-typography></header>
            <kima-skeleton :rows="2" label="加载占位" />
          </kima-card>

          <kima-card v-show="visible('spinner', '加载指示')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Spinner 加载指示</kima-typography><kima-typography type="caption">独立加载动画。</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-spinner label="加载中" />
              <kima-spinner size="small" label="小号" />
              <kima-spinner size="large" label="大号" />
            </div>
          </kima-card>

          <kima-card v-show="visible('link', '链接')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Link 链接</kima-typography><kima-typography type="caption">行内导航，焦点环与涟漪齐全。</kima-typography></header>
            <kima-link href="#/overview">查看项目文档</kima-link>
          </kima-card>

          <kima-card v-show="visible('typography', '排版')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Typography 排版</kima-typography><kima-typography type="caption">语义化标题与正文的 token 尺寸。</kima-typography></header>
            <kima-typography type="heading" :level="2" size="title-medium">成员列表</kima-typography>
            <kima-typography size="body">正文使用 body 档 15px，行高 1.5。</kima-typography>
            <kima-typography type="caption" size="label-medium">caption 档 14px</kima-typography>
          </kima-card>

          <kima-card v-show="visible('popover', '气泡')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Popover 气泡</kima-typography><kima-typography type="caption">锚定弹层，点击或聚焦打开。</kima-typography></header>
            <kima-popover v-model:open="popoverOpen" label="项目详情" content-label="详情">
              <p>弹层是独立实色平面，挡住背后的内容。</p>
            </kima-popover>
          </kima-card>
        </section>

      </div>
    </div>
    <kima-dialog v-model:open="dialogOpen" title="确认操作" description="这个示例展示对话框的标题、说明和按钮区。">
      <p>对话框使用原生 modal 实现，会自动隔离背景并管理键盘焦点。</p>
      <template #footer>
        <kima-button variant="text" @click="dialogOpen = false">取消</kima-button>
        <kima-button @click="dialogOpen = false">确定</kima-button>
      </template>
    </kima-dialog>

    <kima-drawer v-model:open="drawerBottomOpen" title="底部抽屉" description="抓住顶部的把手往下拖，可以拖动关闭；没拖到一半会弹回原位。">
      <label class="kima-demo-field">名称<kima-text-field label="名称" :model-value="'新建项目'" /></label>
      <label class="kima-demo-field">负责人<kima-text-field label="负责人" :model-value="'林一'" /></label>
      <template #footer>
        <kima-button variant="text" @click="drawerBottomOpen = false">取消</kima-button>
        <kima-button @click="drawerBottomOpen = false">完成</kima-button>
      </template>
    </kima-drawer>

    <kima-drawer v-model:open="drawerRightOpen" placement="right" title="右侧抽屉" description="侧抽屉适合导航和详情，全高、最宽 420px。">
      <p>按 Esc、点遮罩或点右上角的关闭按钮都能收起它。</p>
    </kima-drawer>

    <kima-drawer v-model:open="drawerLeftOpen" placement="left" title="左侧抽屉">
      <p>方向和右侧抽屉镜像，其余行为完全一致。</p>
      <template #footer>
        <kima-button variant="text" @click="drawerLeftOpen = false">知道了</kima-button>
      </template>
    </kima-drawer>

    <kima-drawer
      v-model:open="drawerSnapOpen"
      v-model:active-snap-point="drawerSnap"
      title="吸附抽屉"
      :snap-points="[0.4, 0.6, 0.8, 0.95]"
      description="往上拖长高、往下拖变矮，松手吸到最近的一档；拖过最矮一档的 40% 就关闭。"
    >
      <kima-card v-for="index in 6" :key="index">第 {{ index }} 张卡片：档位换了但内容位置不变，只是看到的部分多少不同。</kima-card>
      <template #footer>
        <kima-button variant="text" @click="drawerSnapOpen = false">关闭</kima-button>
      </template>
    </kima-drawer>
    </template>
<style scoped lang="scss">
.kima-demo-field { display: grid; gap: var(--kima-space-1); }

/* ---- squircle 试点演示 ---- */
.kima-squircle-option {
  display: inline-flex;
  align-items: center;
  gap: var(--kima-space-1);
  cursor: pointer;
}

.kima-squircle-sample {
  display: grid;
  width: 120px;
  height: 80px;
  place-items: center;
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-hint);
  background: var(--kima-color-layer-2);
  corner-shape: var(--kima-shape-mode);

  &--card { border-radius: var(--kima-radius-card); }
  &--panel { border-radius: var(--kima-radius-panel); }
  &--island { border-radius: var(--kima-radius-island); }
}

/* ---- 纯 CSS morph：图标按钮 → 搜索框 ----
 * 通道编排全部引用 token（弹簧串 + 错峰 delay），组件内零魔法数。
 * 每个 transition 简写内嵌各通道自己的 delay——两个方向（打开/关闭）
 * 各声明完整 transition，不写 transition-delay 覆盖链。
 * flclash scaffold_search.dart 时间窗（prism-vue search.js:73-93 opens / 106-155 closes）：
 *   opens : growth k390 弹簧 + 50ms delay；glyph 淡出 0-30ms；content 淡入 150ms@70ms；flank 120ms@80ms
 *   closes: growth k600 关闭弹簧 + 40ms delay；content 淡出 40ms@0ms；glyph 回归 160ms@300ms；flank 淡出 90ms@110ms
 * 宽度定档（用户裁决回退两端定长）：44px ↔ 320px。曾试 interpolate-size: allow-keywords
 * 的 auto 基态方案，实测三路皆有障碍，如实记录（Edge 158 实测，2026-11-30）：
 *   1) auto 基态 + px 目标：class 翻转瞬间子件让位（icon 归零、field 对冲收回、
 *      input 0→100%）同时重排，auto 起点被内容污染——首帧即 44→196 瞬跳后弹簧
 *      才从 196 接管，「先弹再长」。根因：width:auto 的语义是跟内容走，与
 *      「内容同步重排」物理互斥。
 *   2) 目标包 min(100%, 320px)：transition 引擎对 auto↔min() 无法配对插值，
 *      anims=0 直接瞬跳（隔离实验实锤；allow-keywords 只救裸关键字）。
 *   3) 打开态 auto + field 定 basis：field 需 flex-basis 252px 才能撑出 320
 *      ——把 320 死宽换了个名目写死，没有兑现「零死宽」。
 * 宽度第五方案（容器纪律，用户裁决 2026-11-30）：容器类组件禁止固定宽高——
 * morph 外层是容器，静息 44×44 由 padding(12)×2 + 图标(20) 双轴自然形成，
 * 高度零声明纯 auto（padding-block 撑起，上轮「auto 高度只有 20px」的困境
 * 是 padding 上下为 0 导致的）；宽度是内容派生式实数（calc）。
 * 固定尺寸只允许出现在展示类组件（checkbox 方框/progress 轨道等控件
 * 造型件），此为库级规则（AGENTS.md 开发约定），morph 是首个执行案例。
 * 历史：第四方案实测三路障碍（auto 起点被内容重排污染 44→196 / min() 目标
 * 零动画 / field basis 变相死宽）。第五方案先试纯 auto 双轴：静息内容恰好
 * 44（padding 12 四周 + icon 20），实测首帧仍 44→196 瞬跳——class 翻转瞬间
 * flex-grow（不可过渡属性）即时生效 + input 0→100% 重排，auto 起点的
 * used-width 捕获发生在重排之后，污染是结构性的，与内容是否恰好 44 无关
 * （逐帧数据：t=13ms/ct=0 处 w=196，Edge 158）。故静息宽度落 calc 派生式：
 * 实数端点保过渡配对，数值由 padding + 图标推导——改内衬或图标时自动跟随，
 * 不是死数；高度保持纯 auto（padding-block 撑，实测 44 稳定）。 */
.kima-morph {
  /* 打开态目标宽（导航基准，裸 px：min() 包裹会破坏插值配对）。 */
  --morph-open: 320px;
  /* 静息宽 = 内容派生式：padding 12 × 2 + 图标 20（图标是展示件，20 是造型值）。
   * 实数端点，保 transition 起点不被首帧重排污染；等价 auto 语义（44）。 */
  --morph-rest: calc(var(--kima-space-3) + var(--kima-morph-icon-size, 20px) + var(--kima-space-3));

  display: inline-flex;
  align-items: center;
  /* 未激活态 44px 里内容恰好撑满（icon 20 + padding 24 双轴同源），无剩余空间；
   * center 保证亚像素余量也归心。激活态由 field flex:1 吃满。 */
  justify-content: center;
  gap: var(--kima-space-2);
  box-sizing: border-box;
  /* 容器纪律：宽度实数但内容派生（calc 见 --morph-rest，改 padding/图标自动跟随），
   * 高度纯 auto（padding-block 撑，实测 44 稳定，input 行高 20 与 icon 同值不顶高）。
   * 宽度是唯一过渡通道（44 ↔ 320px）。 */
  width: var(--morph-rest);
  padding: var(--kima-space-3);
  overflow: hidden;
  border: 0;
  border-radius: var(--kima-radius-full);
  /* 胶囊豁免 squircle（shape-mode-full）。 */
  corner-shape: var(--kima-shape-mode-full);
  color: var(--kima-color-on-surface);
  background: var(--kima-color-layer-2);
  font-family: var(--kima-font-family);
  cursor: pointer;
  /* 关闭方向缺省：k600 关闭弹簧 + 40ms delay（closes group delay = 0.04s）。 */
  transition: width var(--kima-spring-spatial-m3-close) var(--kima-morph-delay-close);

  &:active { scale: var(--kima-press-scale-sm); }
}

.kima-morph__icon {
  display: grid;
  /* 图标是展示件：20 是造型值（kima-icon size=20），挂变量供容器派生式引用。 */
  width: var(--kima-morph-icon-size, 20px);
  /* flex 纪律：morph 通道内的固定件必须退出空间分配——不写 none 会被 flex:1 的
   * field 卷入拉宽（实测淡出中 20→28 膨胀抖动，input 起点漂移）。 */
  flex: none;
  overflow: hidden;
  place-items: center;
  /* 打开态：宽度 160ms 让位归零（FlClash slotCollapse 同语义——图标淡出后
   * 立即腾位，让位由 flex 流接管，不用偏移）。关闭方向缺省：立即回 20px。 */
  transition:
    opacity var(--kima-morph-duration-glyph-return) linear var(--kima-morph-delay-glyph-return),
    rotate var(--kima-duration-morph) var(--kima-curve-standard) var(--kima-morph-delay-glyph-return),
    width 160ms var(--kima-curve-standard) 0s,
    margin 160ms var(--kima-curve-standard) 0s;
}

.kima-morph__field {
  /* grow 永远 1：切换 grow 是瞬断（关闭时塌零跳变，cancel 被推中轴）。
   * 基态显式 width 0 + 过渡；激活态 width auto（allow-keywords 下可插值）。 */
  flex: 1;
  width: 0;
  min-width: 0;
  opacity: 0;
  /* 未激活态：宽度由 flex 压到 0，但两道 gap（icon/field、field/cancel）不消失——
   * margin 负值双侧对冲，布局彻底归零。cancel 基态自身不再挂对冲（field 的
   * margin-right 已消掉两者之间的 gap，cancel 再挂会漏 8px——auto 容器下
   * 这 8px 直接撑进按钮宽，44 就不成立了）。 */
  margin-inline: calc(-1 * var(--kima-space-2));
  /* 关闭方向：content 0-0.04 淡出（40ms，无 delay）；宽度与对冲走 160ms
   * 让位过渡——field 收缩与 cancel 淡出同步进行，取消不会被推到中轴。 */
  transition:
    opacity var(--kima-morph-duration-content-exit) linear 0s,
    width 160ms var(--kima-curve-standard) 0s,
    margin 160ms var(--kima-curve-standard) 0s;

  input {
    /* 未激活态随 field 一起归零：width 100% 在 flex 压缩下仍保内容最小宽（placeholder 撑 24px）。
     * 双归零纪律：视觉（opacity 0）+ 布局（width 0）同时消失。 */
    width: 0;
    padding: 0;
    transition: width 160ms var(--kima-curve-standard) 0s;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    outline: none;

    .kima-morph-demo--active & {
      width: 100%;
    }
  }
}

.kima-morph__cancel {
  flex: none;
  color: var(--kima-color-fg-accent);
  font-size: var(--kima-font-size-chrome);
  opacity: 0;
  /* 未激活态：布局归零（width 0）——透明≠不存在，不缩干净会占 28px 让按钮
   * 内容整体偏心。gap 对冲全权交给 field 的双侧负 margin（本件不挂对冲，
   * 理由见 field 注释）。关闭方向：淡出 0.11-0.2s，随后宽度同步收回。 */
  width: 0;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  transition:
    opacity var(--kima-morph-duration-flank-exit) var(--kima-curve-standard) var(--kima-morph-delay-flank-exit),
    width 160ms var(--kima-curve-standard) var(--kima-morph-delay-flank-exit),
    margin 160ms var(--kima-curve-standard) var(--kima-morph-delay-flank-exit);
}

.kima-morph-demo--active {
  .kima-morph {
    width: var(--morph-open);
    cursor: default;
    /* 打开方向：k390 弹簧 + 50ms delay（opens settled delay = 0.05s）。 */
    transition: width var(--kima-spring-spatial-m3) var(--kima-morph-delay-growth);
  }

  .kima-morph__icon {
    opacity: 0;
    rotate: 90deg;
    /* 让位：宽度归零 + margin 同步归零（残留 -8px 会把 field 拽到 x=2 贴边）。 */
    width: 0;
    margin-inline: 0;
    /* 打开方向：glyph 0-30ms 立即淡出，宽度同步让位，rotate 200ms。 */
    transition:
      opacity var(--kima-morph-duration-glyph) linear 0s,
      width 160ms var(--kima-curve-standard) 0s,
      margin 160ms var(--kima-curve-standard) 0s,
      rotate var(--kima-duration-morph) var(--kima-curve-standard) 0s;
  }

  .kima-morph__field {
    opacity: 1;
    width: auto;
    /* 激活态：对冲归零，gap 恢复收费。 */
    margin-inline: 0;

    input {
      width: 100%;
    }
    /* 打开方向：content 0.07-0.22 淡入（delay 70ms + 150ms）；宽度让位同窗。 */
    transition:
      opacity var(--kima-morph-duration-content) linear var(--kima-morph-delay-content),
      width 160ms var(--kima-curve-standard) 0s,
      margin 160ms var(--kima-curve-standard) 0s;
  }

  .kima-morph__cancel {
    opacity: 1;
    /* 激活态：展开为内容宽（对冲本来就不在本件上，无 margin 要归零）。 */
    width: auto;
    /* 打开方向：flank 0.08-0.2（delay 80ms + 120ms），宽度让位同窗。 */
    transition:
      opacity var(--kima-morph-duration-flank) var(--kima-curve-standard) var(--kima-morph-delay-flank),
      width 160ms var(--kima-curve-standard) var(--kima-morph-delay-flank);
  }
}
</style>
