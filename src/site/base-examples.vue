<!-- 组件实时示例：component 指定当前组件卡；component="*" 平铺全部六分类演示。
     分组结构严格按 m3e-canvas 六分类（操作/导航/容器/输入/内容/进度）。 -->
<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import {
  Add01Icon,
  AiChat02Icon,
  ArchiveIcon,
  Attachment01Icon,
  FavouriteIcon,
  Folder01Icon,
  HeartIcon,
  Home01Icon,
  Image01Icon,
  Mail01Icon,
  Menu01Icon,
  MoreHorizontalIcon,
  PaintBoardIcon,
  Search01Icon,
  SentIcon,
  Settings01Icon,
  Settings02Icon,
  SparklesIcon,
  StarIcon,
  TextBoldIcon,
  TextItalicIcon,
  TextUnderlineIcon,
  UserCircleIcon,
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
  KimaMorphField,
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
  KimaFab,
  KimaExtendedFab,
  KimaSplitButton,
  KimaFabMenu,
  KimaTopAppBar,
  KimaBottomNav,
  KimaNavRail,
  KimaToolbar,
  KimaListItem,
  KimaBox,
  KimaSnackbar,
  KimaTimePicker,
  KimaImage,
  KimaCarousel,
  KimaCamera,
  KimaMap,
} from "@/index";
const props = defineProps({ component: { type: String, required: true } });
// component="*" 是首页模式：全部演示平铺；否则只显示命中的卡。
function visible(...keywords) {
  return props.component === "*" || keywords.includes(props.component);
}

// --- 操作 ---
const clicks = ref(0);
function countClick() {
  clicks.value += 1;
}
// FAB 菜单展开态。
const fabMenuOpen = ref(false);
const fabMenuItems = [
  { value: "write", label: "写笔记" },
  { value: "upload", label: "上传文件" },
  { value: "share", label: "分享", disabled: true },
];
function handleFabMenuSelect(event) {
  fabMenuOpen.value = false;
}
// 拆分按钮菜单。
const splitMenuOpen = ref(false);
const splitMenuItems = [
  { value: "send", label: "立即发送" },
  { value: "schedule", label: "定时发送" },
  { value: "draft", label: "存为草稿" },
];
// 形变搜索框。
const morphQuery = ref("");
// squircle 演示档位。
const shapeModeDemo = ref("superellipse(1)");
const shapeModes = [
  { value: "round", label: "round（现状）" },
  { value: "superellipse(1)", label: "superellipse(1)（token 现值）" },
  { value: "superellipse(2)", label: "superellipse(2)（squircle 预览）" },
];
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

// --- 导航 ---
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
const bottomNavValue = ref("home");
const bottomNavItems = [
  { value: "home", label: "首页", icon: Home01Icon },
  { value: "search", label: "搜索", icon: Search01Icon },
  { value: "favorite", label: "收藏", icon: FavouriteIcon },
  { value: "profile", label: "我的", icon: UserCircleIcon },
];
const navRailValue = ref("inbox");
const navRailItems = [
  { value: "inbox", label: "收件箱", icon: Mail01Icon },
  { value: "sent", label: "已发送", icon: SentIcon },
  { value: "draft", label: "草稿", icon: ArchiveIcon },
  { value: "archive", label: "归档", icon: ArchiveIcon },
];
const navRailExpanded = ref(false);
const toolbarValue = ref("bold");
const toolbarItems = [
  { value: "bold", label: "加粗", icon: TextBoldIcon },
  { value: "italic", label: "斜体", icon: TextItalicIcon },
  { value: "underline", label: "下划线", icon: TextUnderlineIcon },
  { value: "attach", label: "附件", icon: Attachment01Icon },
  { value: "color", label: "颜色", icon: PaintBoardIcon },
  { value: "more", label: "更多", icon: MoreHorizontalIcon },
];
const appBarVariant = ref("small");

// --- 容器 ---
const dialogOpen = ref(false);
const drawerBottomOpen = ref(false);
const drawerRightOpen = ref(false);
const drawerLeftOpen = ref(false);
const drawerSnapOpen = ref(false);
const drawerSnap = ref(0.4);
const snackbarOpen = ref(false);
const snackbarActionTaken = ref(false);
const snackbarTimer = ref(null);
function showSnackbar() {
  snackbarOpen.value = true;
  snackbarActionTaken.value = false;
}
function handleSnackbarAction() {
  snackbarActionTaken.value = true;
}
const collapsibleOpen = ref(true);
const listItemSelected = ref("item-1");
const listItems = [
  { value: "item-1", label: "默认列表项", supporting: "一行内容" },
  { value: "item-2", label: "带图标与尾注", supporting: "两行内容" },
  { value: "item-3", label: "禁用项", supporting: "不可点击", disabled: true },
];

// --- 输入 ---
const textValue = ref("");
const password = ref("");
const email = ref("hello@kima.dev");
const accepted = ref(true);
const partial = ref(false);
const syncEnabled = ref(true);
const volume = ref(40);
const notes = ref("");
const calendarDate = ref("2026-06-15");
const popoverOpen = ref(false);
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
const alarmTime = ref({ hour: 8, minute: 30 });

// --- 内容 ---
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
const carouselIndex = ref(0);
const carouselItems = [
  { value: "1", label: "第一张" },
  { value: "2", label: "第二张" },
  { value: "3", label: "第三张" },
  { value: "4", label: "第四张" },
  { value: "5", label: "第五张" },
];

// --- 进度 ---
const progressValue = ref(65);
</script>
<template>
    <div class="kima-gallery__body">
      <div class="kima-gallery__main">

        <!-- ============ 操作 Actions ============ -->
        <section v-show="visible('actions', 'button', 'fab', 'extended-fab', 'split-button', 'fab-menu', 'menu', 'shape', 'morph-field')" id="section-actions" class="kima-gallery__section">
          <kima-typography type="heading" :level="2" size="headline-small">操作 Actions</kima-typography>

          <kima-card v-show="visible('button', '按钮')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Button 按钮</kima-typography><kima-typography type="caption">一个原语覆盖纯文字、图文与纯图标（icon-only = M3E IconButton）。点击计数：{{ clicks }}</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-button @click="countClick">填充</kima-button>
              <kima-button variant="tonal" @click="countClick">柔和</kima-button>
              <kima-button variant="outlined" @click="countClick">描边</kima-button>
              <kima-button variant="text" @click="countClick">文字</kima-button>
              <kima-button loading>加载中</kima-button>
              <kima-button disabled>禁用</kima-button>
            </div>
            <div class="kima-gallery__row">
              <kima-button variant="standard" icon-only label="收藏"><kima-icon :icon="HeartIcon" :size="24" /></kima-button>
              <kima-button variant="tonal" icon-only label="收藏"><kima-icon :icon="FavouriteIcon" :size="24" /></kima-button>
              <kima-button variant="outlined" icon-only label="设置"><kima-icon :icon="Settings01Icon" :size="24" /></kima-button>
              <kima-button variant="text" icon-only label="更多"><kima-icon :icon="MoreHorizontalIcon" :size="24" /></kima-button>
            </div>
          </kima-card>

          <kima-card v-show="visible('fab', 'FAB')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">FAB 悬浮操作按钮</kima-typography><kima-typography type="caption">M3E 官方几何：small 40 / medium 56 / large 96，圆角 16 → 28 插值。</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-fab size="small" label="新建" @click="countClick"><kima-icon :icon="Add01Icon" :size="24" /></kima-fab>
              <kima-fab label="新建" @click="countClick"><kima-icon :icon="Add01Icon" :size="24" /></kima-fab>
              <kima-fab size="large" label="新建" @click="countClick"><kima-icon :icon="Add01Icon" :size="32" /></kima-fab>
              <kima-fab lowered label="降低高度" @click="countClick"><kima-icon :icon="Add01Icon" :size="24" /></kima-fab>
              <kima-fab disabled label="禁用"><kima-icon :icon="Add01Icon" :size="24" /></kima-fab>
            </div>
          </kima-card>

          <kima-card v-show="visible('extended-fab', '扩展 FAB')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Extended FAB 扩展悬浮按钮</kima-typography><kima-typography type="caption">带文字的 FAB：高度 56→96 档，图标 24→32、字 14→20 按高度插值。</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-extended-fab @click="countClick"><template #icon><kima-icon :icon="Add01Icon" :size="24" /></template>新建</kima-extended-fab>
              <kima-extended-fab size="large" @click="countClick"><template #icon><kima-icon :icon="Add01Icon" :size="32" /></template>大号新建</kima-extended-fab>
              <kima-extended-fab variant="surface" @click="countClick"><template #icon><kima-icon :icon="Add01Icon" :size="24" /></template>表面</kima-extended-fab>
            </div>
          </kima-card>

          <kima-card v-show="visible('split-button', '拆分按钮')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Split Button 拆分按钮</kima-typography><kima-typography type="caption">主操作 + 箭头展开菜单；两段 2px 发丝缝，hover 内角展开。</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-split-button v-model:open="splitMenuOpen" label="发送" :items="splitMenuItems" @click="countClick" />
              <kima-split-button label="保存" :items="[{ value: 'save', label: '直接保存' }]" variant="tonal" @click="countClick" />
            </div>
          </kima-card>

          <kima-card v-show="visible('fab-menu', 'FAB 菜单')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">FAB Menu FAB 菜单</kima-typography><kima-typography type="caption">点 FAB 向上展开药丸菜单条目；条目 56px 高、错峰浮出。</kima-typography></header>
            <div class="kima-gallery__row kima-gallery__row--anchored">
              <kima-fab-menu v-model:open="fabMenuOpen" label="操作" :items="fabMenuItems" @select="handleFabMenuSelect" />
            </div>
          </kima-card>

          <kima-card v-show="visible('menu', '菜单')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Menu 菜单（Chip 位）</kima-typography><kima-typography type="caption">M3E Actions 组的 chip 由菜单承担：可搜索的单选菜单。已选：{{ menuValue }}</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-menu v-model="menuValue" v-model:open="menuOpen" :items="menuItems" label="排序" searchable />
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

          <kima-card v-show="visible('morph-field', '搜索栏')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Search Bar 搜索栏（Morph Field）</kima-typography><kima-typography type="caption">M3E searchBar 位：k390 弹簧生长 + 错峰 delay（flclash 时序）。</kima-typography></header>
            <div class="kima-gallery__stack">
              <div class="kima-gallery__row">
                <label v-for="mode in shapeModes" :key="mode.value" class="kima-squircle-option">
                  <input v-model="shapeModeDemo" type="radio" :value="mode.value" name="shape-mode-demo" />
                  <span>{{ mode.label }}</span>
                </label>
              </div>
              <div class="kima-gallery__row" :style="{ '--kima-shape-mode': shapeModeDemo }">
                <kima-morph-field v-model="morphQuery" placeholder="搜索…" label="搜索" />
                <kima-typography type="caption">morph：k390 弹簧生长 + 错峰 delay，组件化后一行标签即用。</kima-typography>
              </div>
            </div>
          </kima-card>
        </section>

        <!-- ============ 导航 Navigation ============ -->
        <section v-show="visible('navigation', 'top-app-bar', 'bottom-nav', 'nav-rail', 'toolbar', 'tabs', 'breadcrumb', 'breadcrumb-item', 'link')" id="section-navigation" class="kima-gallery__section">
          <kima-typography type="heading" :level="2" size="headline-small">导航 Navigation</kima-typography>

          <kima-card v-show="visible('top-app-bar', '顶部应用栏')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Top App Bar 顶部应用栏</kima-typography><kima-typography type="caption">M3E 三档：small 64 / medium 112 / large 152；标题随高度换位与字号。</kima-typography></header>
            <div class="kima-gallery__stack">
              <div class="kima-gallery__row">
                <kima-button variant="tonal" @click="appBarVariant = 'small'">小 64</kima-button>
                <kima-button variant="tonal" @click="appBarVariant = 'medium'">中 112</kima-button>
                <kima-button variant="tonal" @click="appBarVariant = 'large'">大 152</kima-button>
              </div>
              <kima-top-app-bar :size="appBarVariant" title="KIMA 组件库" subtitle="按 m3e-canvas 六分类">
                <template #leading><kima-icon :icon="Menu01Icon" :size="24" /></template>
                <template #trailing><kima-icon :icon="MoreHorizontalIcon" :size="24" /></template>
              </kima-top-app-bar>
            </div>
          </kima-card>

          <kima-card v-show="visible('bottom-nav', '底部导航栏')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Bottom Nav 底部导航栏</kima-typography><kima-typography type="caption">M3E：条高 64，选中项胶囊指示 56×32，图标 24。当前：{{ bottomNavValue }}</kima-typography></header>
            <kima-bottom-nav v-model="bottomNavValue" :items="bottomNavItems" />
          </kima-card>

          <kima-card v-show="visible('nav-rail', '侧导航栏')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Nav Rail 侧导航栏</kima-typography><kima-typography type="caption">M3E：折叠 96px / 展开 220px；条目竖排 56×32 指示。当前：{{ navRailValue }}</kima-typography></header>
            <div class="kima-gallery__row kima-nav-rail-stage">
              <kima-button variant="tonal" @click="navRailExpanded = !navRailExpanded">{{ navRailExpanded ? '折叠' : '展开' }}</kima-button>
              <kima-nav-rail v-model="navRailValue" v-model:expanded="navRailExpanded" :items="navRailItems" />
            </div>
          </kima-card>

          <kima-card v-show="visible('toolbar', '工具栏')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Toolbar 工具栏</kima-typography><kima-typography type="caption">M3E：64px 高容器、48px 图标钮、4px 间距；square/rounded 两形。当前：{{ toolbarValue }}</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-toolbar v-model="toolbarValue" :items="toolbarItems" />
              <kima-toolbar v-model="toolbarValue" :items="toolbarItems" shape="rounded" />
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

          <kima-card v-show="visible('breadcrumb', 'breadcrumb-item', '面包屑')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Breadcrumb 面包屑</kima-typography><kima-typography type="caption">末项自动标为当前页，窄容器里末项省略号截断。</kima-typography></header>
            <div class="kima-gallery__stack">
              <kima-breadcrumb>
                <kima-breadcrumb-item item-label="首页"><kima-icon :icon="Home01Icon" /></kima-breadcrumb-item>
                <kima-breadcrumb-item>项目</kima-breadcrumb-item>
                <kima-breadcrumb-item>组件库</kima-breadcrumb-item>
                <kima-breadcrumb-item>面包屑</kima-breadcrumb-item>
              </kima-breadcrumb>
              <kima-breadcrumb wrap>
                <kima-breadcrumb-item>长路径换行演示</kima-breadcrumb-item>
                <kima-breadcrumb-item>第二个节点</kima-breadcrumb-item>
                <kima-breadcrumb-item>当前页</kima-breadcrumb-item>
              </kima-breadcrumb>
            </div>
          </kima-card>

          <kima-card v-show="visible('link', '链接')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Link 链接</kima-typography><kima-typography type="caption">行内导航，焦点环与涟漪齐全。</kima-typography></header>
            <kima-link href="#section-actions">跳回操作分组</kima-link>
          </kima-card>
        </section>

        <!-- ============ 容器 Containment ============ -->
        <section v-show="visible('containment', 'card', 'list-item', 'box', 'drawer', 'dialog', 'snackbar', 'avatar', 'badge', 'collapsible')" id="section-containment" class="kima-gallery__section">
          <kima-typography type="heading" :level="2" size="headline-small">容器 Containment</kima-typography>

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

          <kima-card v-show="visible('list-item', '列表项')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">List Item 列表项</kima-typography><kima-typography type="caption">M3E：单行 56 / 两行 72 / 三行 88；hover 圆角 12、focus 16。已选：{{ listItemSelected }}</kima-typography></header>
            <div class="kima-gallery__stack kima-list-stack">
              <kima-list-item v-model="listItemSelected" value="item-1" label="单行列表项" />
              <kima-list-item v-model="listItemSelected" value="item-2" label="两行列表项" supporting="副文本在下方">
                <template #leading><kima-icon :icon="Folder01Icon" :size="24" /></template>
                <template #trailing><span class="kima-list-item__meta">100+</span></template>
              </kima-list-item>
              <kima-list-item value="item-3" label="禁用项" supporting="整行不可点" disabled />
            </div>
          </kima-card>

          <kima-card v-show="visible('box', '盒子')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Box 盒子容器</kima-typography><kima-typography type="caption">M3E box：自由尺寸的表面容器，圆角与填充可选。</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-box>默认盒子</kima-box>
              <kima-box radius="20" fill>实底盒子</kima-box>
            </div>
          </kima-card>

          <kima-card v-show="visible('drawer', '抽屉')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Drawer 抽屉（Bottom Sheet 位）</kima-typography><kima-typography type="caption">从底边或侧边滑入，背景变暗模糊。底部抽屉可抓着把手往下拖关闭。</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-button variant="tonal" @click="drawerBottomOpen = true">底部抽屉</kima-button>
              <kima-button variant="tonal" @click="drawerRightOpen = true">右侧抽屉</kima-button>
              <kima-button variant="tonal" @click="drawerLeftOpen = true">左侧抽屉</kima-button>
              <kima-button variant="outlined" @click="drawerSnapOpen = true">
                吸附抽屉（四档 · 当前 {{ Math.round(drawerSnap * 100) }}%）
              </kima-button>
            </div>
          </kima-card>

          <kima-card v-show="visible('dialog', '对话框')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Dialog 对话框</kima-typography><kima-typography type="caption">模态弹层，按 Esc 或点遮罩关闭。</kima-typography></header>
            <kima-button @click="dialogOpen = true">打开对话框</kima-button>
          </kima-card>

          <kima-card v-show="visible('snackbar', '提示条')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Snackbar 底部提示条</kima-typography><kima-typography type="caption">M3E：344px 最小宽、inverse 底、3s 自动关、动作与关闭钮可选。{{ snackbarActionTaken ? '已点动作。' : '' }}</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-button @click="showSnackbar">显示提示条</kima-button>
            </div>
            <kima-snackbar v-model:open="snackbarOpen" action="撤销" dismissible :duration="3000" @action="handleSnackbarAction">文件已保存</kima-snackbar>
          </kima-card>

          <kima-card v-show="visible('avatar', '头像')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Avatar 头像</kima-typography><kima-typography type="caption">文字首字与图片占位。</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-avatar name="林青" />
              <kima-avatar name="陈禾" size="small" />
              <kima-avatar name="Alex" size="large" />
            </div>
          </kima-card>

          <kima-card v-show="visible('badge', '徽章')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Badge 徽章</kima-typography><kima-typography type="caption">状态、数量和圆点三种用法。</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-badge value="8" />
              <kima-badge :value="128" :max="99" variant="danger" aria-label="128 条未读" />
              <kima-badge value="新" variant="secondary" />
              <kima-badge value="在线" variant="success" />
              <kima-badge dot variant="success" aria-label="在线" />
            </div>
          </kima-card>

          <kima-card v-show="visible('collapsible', '折叠')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Collapsible 折叠</kima-typography><kima-typography type="caption">内容展开与收起，高度平滑过渡。</kima-typography></header>
            <kima-collapsible v-model:open="collapsibleOpen" label="详情">
              <p>展开的内容区。收起时高度过渡为 0，不会一帧跳到位。</p>
            </kima-collapsible>
          </kima-card>
        </section>

        <!-- ============ 输入 Inputs ============ -->
        <section v-show="visible('inputs', 'text-field', 'textarea', 'select', 'switch', 'checkbox', 'radio-group', 'slider', 'calendar', 'time-picker', 'combobox', 'popover', 'tooltip')" id="section-inputs" class="kima-gallery__section">
          <kima-typography type="heading" :level="2" size="headline-small">输入 Inputs</kima-typography>

          <kima-card v-show="visible('text-field', '文本框')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">TextField 文本框</kima-typography><kima-typography type="caption">组件只画输入区域本身。当前值：{{ textValue || "空" }}</kima-typography></header>
            <div class="kima-gallery__grid">
              <kima-text-field v-model="textValue" placeholder="请输入昵称" clearable />
              <kima-text-field v-model="email" type="email" placeholder="请输入邮箱" hint="用于接收通知" />
              <kima-text-field :model-value="'错误示例'" error="这个值不符合要求" />
              <kima-text-field v-model="password" type="password" placeholder="请输入密码" clearable />
              <kima-text-field :model-value="'只读'" readonly />
            </div>
          </kima-card>

          <kima-card v-show="visible('textarea', '多行文本')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Textarea 多行文本</kima-typography><kima-typography type="caption">可调整大小的多行输入。</kima-typography></header>
            <kima-textarea v-model="notes" label="备注" :rows="3" placeholder="写下你的想法…" />
          </kima-card>

          <kima-card v-show="visible('select', '选择器')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Select 选择器</kima-typography><kima-typography type="caption">已选：{{ country || "未选择" }}</kima-typography></header>
            <div class="kima-gallery__grid">
              <kima-select v-model="country" label="国家" :items="countries" searchable clearable />
              <kima-select :model-value="null" label="必填" :items="countries" required placeholder="请选择国家" />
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

          <kima-card v-show="visible('checkbox', '复选框')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Checkbox 复选框</kima-typography><kima-typography type="caption">选中、半选和禁用。选中：{{ accepted }}</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-checkbox v-model="accepted" label="接受条款" />
              <kima-checkbox v-model="partial" :indeterminate="true" label="半选状态" />
              <kima-checkbox :model-value="true" disabled label="已禁用" />
            </div>
          </kima-card>

          <kima-card v-show="visible('radio-group', '单选组')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Radio Group 单选组</kima-typography><kima-typography type="caption">箭头键在选项间移动，当前：{{ plan || "未选择" }}</kima-typography></header>
            <div class="kima-gallery__grid">
              <kima-radio-group v-model="plan" label="订阅方案" name="plan" :options="plans" />
              <kima-radio-group :model-value="'free'" label="禁用态" name="plan-disabled" :options="plans" disabled />
            </div>
          </kima-card>

          <kima-card v-show="visible('slider', '滑块')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Slider 滑块</kima-typography><kima-typography type="caption">音量：{{ volume }}</kima-typography></header>
            <div class="kima-gallery__stack">
              <kima-slider v-model="volume" label="音量" show-value />
              <kima-slider :model-value="25" :min="0" :max="50" label="范围 0-50" show-value />
              <kima-slider :model-value="60" label="禁用" disabled />
            </div>
          </kima-card>

          <kima-card v-show="visible('calendar', '日历')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Calendar 日历（Date Picker 位）</kima-typography><kima-typography type="caption">月视图网格，支持范围选择。已选：{{ calendarDate || '未选' }}</kima-typography></header>
            <kima-calendar v-model="calendarDate" label="日期" />
          </kima-card>

          <kima-card v-show="visible('time-picker', '时间选择器')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Time Picker 时间选择器</kima-typography><kima-typography type="caption">M3E input 态：双 96×80 字段 + 24px 冒号分隔；表盘 256px。当前：{{ alarmTime.hour }}:{{ String(alarmTime.minute).padStart(2, '0') }}</kima-typography></header>
            <kima-time-picker v-model="alarmTime" label="闹钟时间" />
          </kima-card>

          <kima-card v-show="visible('combobox', '组合框')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Combobox 组合框</kima-typography><kima-typography type="caption">输入可过滤，已选：{{ tag || "未选择" }}</kima-typography></header>
            <div class="kima-gallery__grid">
              <kima-combobox v-model="tag" label="标签" :items="tags" clearable searchable />
              <kima-combobox :model-value="null" label="自由输入" :items="tags" free-solo searchable />
            </div>
          </kima-card>

          <kima-card v-show="visible('popover', '气泡')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Popover 气泡</kima-typography><kima-typography type="caption">锚定弹层，点击或聚焦打开。</kima-typography></header>
            <kima-popover v-model:open="popoverOpen" label="项目详情" content-label="详情">
              <p>弹层是独立实色平面，挡住背后的内容。</p>
            </kima-popover>
          </kima-card>

          <kima-card v-show="visible('tooltip', '提示')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Tooltip 提示框</kima-typography><kima-typography type="caption">悬停或聚焦触发。</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-tooltip text="保存当前内容"><kima-button variant="outlined">底部提示</kima-button></kima-tooltip>
              <kima-tooltip text="这段提示显示在上方" position="top"><kima-button variant="outlined">顶部提示</kima-button></kima-tooltip>
              <kima-tooltip text="右侧说明" position="right"><kima-button variant="outlined">右侧提示</kima-button></kima-tooltip>
            </div>
          </kima-card>
        </section>

        <!-- ============ 内容 Content ============ -->
        <section v-show="visible('content', 'typography', 'image', 'carousel', 'camera', 'map', 'divider', 'icon', 'skeleton', 'tree', 'table')" id="section-content" class="kima-gallery__section">
          <kima-typography type="heading" :level="2" size="headline-small">内容 Content</kima-typography>

          <kima-card v-show="visible('typography', '排版')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Typography 排版（Text 位）</kima-typography><kima-typography type="caption">语义化标题与正文的 token 尺寸，链接同卡。</kima-typography></header>
            <kima-typography type="heading" :level="2" size="title-medium">成员列表</kima-typography>
            <kima-typography size="body">正文使用 body 档 15px，行高 1.5。</kima-typography>
            <kima-typography type="caption" size="label-medium">caption 档 14px</kima-typography>
            <kima-link href="#section-content">行内链接</kima-link>
          </kima-card>

          <kima-card v-show="visible('image', '图片')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Image 图片</kima-typography><kima-typography type="caption">M3E：默认 200px 方图、圆角 20；加载失败给占位底。</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-image src="https://picsum.photos/seed/kima/400/400" alt="示例图片" />
              <kima-image size="96" alt="小图占位" />
            </div>
          </kima-card>

          <kima-card v-show="visible('carousel', '轮播')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Carousel 轮播</kima-typography><kima-typography type="caption">M3E multi-browse：大 56% / 中 30% / 小 14%，横向滚动吸附整卡。当前：第 {{ carouselIndex + 1 }} 张</kima-typography></header>
            <kima-carousel v-model="carouselIndex" :items="carouselItems" />
          </kima-card>

          <kima-card v-show="visible('camera', '相机')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Camera 相机</kima-typography><kima-typography type="caption">getUserMedia 取景，4:3 画幅、圆角 20；无权限/无摄像头给占位态。</kima-typography></header>
            <kima-camera />
          </kima-card>

          <kima-card v-show="visible('map', '地图')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Map 地图</kima-typography><kima-typography type="caption">Web 无原生地图件，按 M3E 视觉做占位卡（推导）：3:4 画幅、圆角 20、路网纹理。</kima-typography></header>
            <kima-map />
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

          <kima-card v-show="visible('icon', '图标')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Icon 图标</kima-typography><kima-typography type="caption">Hugeicons 线宽 2，随尺寸等比缩放。</kima-typography></header>
            <div class="kima-gallery__row"><kima-icon v-for="icon in [SparklesIcon, Folder01Icon, StarIcon, Settings01Icon]" :key="icon" :icon="icon" :size="32" /></div>
          </kima-card>

          <kima-card v-show="visible('skeleton', '骨架屏')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Skeleton 骨架屏</kima-typography><kima-typography type="caption">加载占位。</kima-typography></header>
            <kima-skeleton :rows="2" label="加载占位" />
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
        </section>

        <!-- ============ 进度 Progress ============ -->
        <section v-show="visible('progress', 'loading-indicator', 'progress', 'spinner')" id="section-progress" class="kima-gallery__section">
          <kima-typography type="heading" :level="2" size="headline-small">进度 Progress</kima-typography>

          <kima-card v-show="visible('loading-indicator', '加载指示器')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Loading Indicator 加载指示器</kima-typography><kima-typography type="caption">M3E 七形循环形变，contained 态带容器。</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-loading-indicator label="加载中" />
              <kima-loading-indicator variant="contained" label="容器加载中" />
            </div>
          </kima-card>

          <kima-card v-show="visible('progress', '进度条')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Linear Progress 线性进度条</kima-typography><kima-typography type="caption">进度：{{ progressValue }}%</kima-typography></header>
            <div class="kima-gallery__stack">
              <kima-progress :value="progressValue" label="下载进度" />
              <kima-progress indeterminate label="正在连接" />
              <kima-progress mode="buffer" :value="progressValue" :buffer-value="80" label="缓冲" />
              <div class="kima-gallery__row">
                <kima-button variant="tonal" @click="progressValue = Math.max(0, progressValue - 10)">减 10</kima-button>
                <kima-button variant="tonal" @click="progressValue = Math.min(100, progressValue + 10)">加 10</kima-button>
              </div>
            </div>
          </kima-card>

          <kima-card v-show="visible('progress', '进度条')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Circular Progress 环形进度</kima-typography><kima-typography type="caption">M3E circularProgress：直径档 24/48/64。</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-progress mode="circular" :value="progressValue" label="完成度">{{ progressValue }}</kima-progress>
              <kima-progress mode="circular" indeterminate label="加载中" />
              <kima-progress mode="circular" variant="wavy" indeterminate label="波动加载" />
            </div>
          </kima-card>

          <kima-card v-show="visible('spinner', '加载指示')" class="kima-gallery__demo">
            <header><kima-typography type="heading" :level="3" size="title-medium">Spinner 加载指示</kima-typography><kima-typography type="caption">独立加载动画。</kima-typography></header>
            <div class="kima-gallery__row">
              <kima-spinner label="加载中" />
              <kima-spinner size="small" label="小号" />
              <kima-spinner size="large" label="大号" />
            </div>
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
      <p>抽屉打开时背景页面缩放退后、圆角浮现——这是 vaul 招牌的「页面退场」观感。</p>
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

.kima-squircle-option {
  display: inline-flex;
  align-items: center;
  gap: var(--kima-space-1);
  cursor: pointer;
}

/* FAB 菜单向上展开：给宿主留出弹层空间。 */
.kima-gallery__row--anchored {
  align-items: flex-end;
  min-height: 260px;
}

.kima-nav-rail-stage {
  align-items: stretch;
  min-height: 280px;
}

.kima-list-stack {
  :deep(.kima-list-item + .kima-list-item) {
    margin-top: var(--kima-space-1);
  }
}

.kima-list-item__meta {
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-label-small);
}
</style>
