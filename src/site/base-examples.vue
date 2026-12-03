<!-- 组件实时示例：component 指定当前组件卡；component="*" 平铺全部六分类演示。
     分组结构严格按 m3e-canvas 六分类（操作/导航/容器/输入/内容/进度）。 -->
<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import {
  Add01Icon,
  AiChat02Icon,
  ArrowUp02Icon,
  ArrowDown01Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Delete02Icon,
  FavouriteIcon,
  Folder01Icon,
  HeartIcon,
  Home01Icon,
  MoreHorizontalIcon,
  PaintBoardIcon,
  Search01Icon,
  Settings01Icon,
  Settings02Icon,
  Share08Icon,
  SparklesIcon,
  StarIcon,
  TextBoldIcon,
  TextItalicIcon,
  TextUnderlineIcon,
  Upload01Icon,
  UserCircleIcon,
} from "@hugeicons/core-free-icons";
import {
  KimaBadge,
  KimaBreadcrumb,
  KimaBreadcrumbItem,
  KimaCollapsible,
  KimaButton,
  KimaCheckbox,
  KimaCombobox,
  KimaLoadingIndicator,
  KimaPopover,
  KimaDialog,
  KimaDivider,
  KimaIcon,
  KimaMenu,
  KimaMorph,
  KimaMorphField,
  KimaProgress,
  KimaRadioGroup,
  KimaSelect,
  KimaShape,
  KimaSkeleton,

  KimaSlider,
  KimaSwitch,
  KimaTable,
  KimaTabs,
  KimaTextField,
  KimaTextarea,
  KimaTooltip,
  KimaTree,
  KimaFab,
  KimaSplitButton,
  KimaFabMenu,
  KimaNavItem,

  KimaListItem,
  KimaSnackbar,
  KimaImage,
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
/* 图标位演示：普通 / 子菜单 / 复选 / 单选四种条目各放一颗，外加一条无图标项
 * 直接对比——无图标不占缩进。icons 走 Hugeicons 数据对象，与 KimaIcon 同源。 */
const iconMenuItems = [
  { value: "upload", label: "上传文件", icon: Upload01Icon, shortcut: "⌘U" },
  { value: "share", label: "分享链接", icon: Share08Icon },
  { value: "more", label: "更多操作", icon: Settings01Icon, children: [{ value: "prefs", label: "偏好设置", icon: Settings01Icon }] },
  { type: "separator" },
  { value: "notify", label: "通知", type: "checkbox", icon: FavouriteIcon, checked: true },
  { value: "advanced", label: "高级项目", type: "checkbox", icon: StarIcon },
  { type: "separator" },
  { value: "auto", label: "自动排序", type: "radio", group: "sort", icon: SparklesIcon },
  { value: "manual", label: "手动排序", type: "radio", group: "sort", icon: MoreHorizontalIcon },
  { type: "separator" },
  { value: "delete", label: "删除", icon: Delete02Icon },
  { value: "plain", label: "无图标条目" },
];
const iconMenuChecked = ref({ notify: true, sort: "auto" });
const tabValue = ref("overview");
const tabItems = [
  { value: "overview", label: "概览" },
  { value: "usage", label: "用法" },
  { value: "api", label: "API" },
];
// Nav Item 演示：宿主自己管一组选中归属；showLabel 切换演示文字收放。
const navItemValue = ref("home");
const navItems = [
  { value: "home", label: "首页", icon: Home01Icon },
  { value: "search", label: "搜索", icon: Search01Icon },
  { value: "favorite", label: "收藏", icon: FavouriteIcon },
  { value: "profile", label: "我的", icon: UserCircleIcon },
];
const navItemShowLabel = ref(true);
function selectNavItem(value) {
  navItemValue.value = value;
}

// --- 容器 ---
const dialogOpen = ref(false);
/* Snackbar 演示：四变体各一个触发钮 + FAB 避让。
 * 每条都是独立元素（一个元素 = 一条提示），同屏最多 3 条，超出挤掉最旧的。 */
const snackbarState = ref({ info: false, success: false, warning: false, error: false });
const snackbarActionTaken = ref(false);
const fabSnackbarOpen = ref(false);
const snackbarCopy = {
  info: "同步已开始，可以在后台继续操作",
  success: "文件已保存到「项目资料」",
  warning: "网络不稳定，编辑内容暂存在本地",
  error: "上传失败，请检查文件大小",
};
function showSnackbar(variant) {
  snackbarActionTaken.value = false;
  // 自定义元素没有 v-model 回写时，自动关闭只改内部状态；这里先复位再置真，重开才会重新走一遍。
  snackbarState.value[variant] = false;
  requestAnimationFrame(() => { snackbarState.value[variant] = true; });
}
function showFabSnackbar() {
  fabSnackbarOpen.value = false;
  requestAnimationFrame(() => { fabSnackbarOpen.value = true; });
}
function handleSnackbarAction() {
  snackbarActionTaken.value = true;
}
const collapsibleOpen = ref(true);
const listItemSelected = ref("item-1");

/* ===== Morph 原语展示群（<kima-morph>，utils/morph.js 同一引擎）=====
 * 四张卡验证「同一套 API + CSS 变量契约」支撑不同场景：
 *   1 工具栏  位移 + 宽度 + 高度 + 显隐（元素互切）
 *   2 卡片    高度 + 位移（同一段正文长出来，按钮挪位）
 *   3 搜索    宽度 + 高度 + 位移（容器变宽、chip 出现、图标让位）
 *   4 状态    非受控 auto 回调 / 受控外部开关 / 中途反向
 * 场景差异只写在宿主 CSS 和回调里，原语源码一行不改。 */

// --- 原语卡 1：工具栏紧凑 ↔ 宽松 ---
const toolbarWide = ref(false);
const toolbarClicks = ref(0);
const toolbarTools = [
  { value: "bold", label: "加粗", icon: TextBoldIcon },
  { value: "italic", label: "斜体", icon: TextItalicIcon },
  { value: "underline", label: "下划线", icon: TextUnderlineIcon },
];

// --- 原语卡 2：卡片摘要 ↔ 详情 ---
const cardOpen = ref(false);

// --- 原语卡 3：搜索框 ↔ 筛选面板 ---
const searchOpen = ref(false);
const searchQuery = ref("");
const searchFilter = ref("全部");
const searchFilters = ["全部", "组件", "文档", "示例"];

// --- 原语卡 4：受控 / 非受控 / 中断 ---
const engineAutoDraft = ref("");
const engineControlled = ref(false);
const autoMorph = ref(null);
const engineAutoInput = ref(null);
/* auto 回调由宿主提供：原语不知道「什么算该展开」。
 * 返回 true/false 是请求，原语自己负责受控判定与事件。 */
function autoFromLength() {
  if (engineAutoDraft.value.length > 12) return true;
  if (engineAutoDraft.value.length === 0) return false;
  return null;
}
/* 输入长度不改变 DOM 尺寸时 ResizeObserver 不会触发（单行 input 宽高不变），
 * 这里按内容主动补一次测量——这正是「宿主提供自动规则」该承担的部分。 */
function measureAutoMorph() {
  autoMorph.value?.measure();
}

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

// --- 内容 ---
/* 表格演示数据故意不按 id 顺序：第三态（恢复默认）才能看出区别——
 * 默认回到这份原始顺序，而不是按 id 排。 */
const columns = [
  { key: "name", label: "名称", sortable: true },
  { key: "role", label: "角色", sortable: true },
  { key: "state", label: "状态", align: "end" },
];
const tableSource = [
  { id: "3", name: "钱三", role: "测试", state: "在线" },
  { id: "1", name: "林一", role: "设计", state: "在线" },
  { id: "4", name: "孙四", role: "研发", state: "离开" },
  { id: "2", name: "赵二", role: "开发", state: "离线" },
  { id: "5", name: "周五", role: "产品", state: "在线" },
];
const rows = ref([...tableSource]);
const selectedRows = ref([]);
/* 受控排序三态：direction 为 null 时把行恢复成原始快照。
 * 组件本身也支持非受控（不传 sort-key/sort-direction 自己排），这里演示受控写法。 */
const sort = ref({ key: "", direction: null });
const sortSummary = computed(() => {
  if (!sort.value.key) return "默认顺序";
  return `${sort.value.direction === "asc" ? "升序" : "降序"} · ${sort.value.key}`;
});
function applySort(event) {
  sort.value = event;
  if (!event.direction) {
    rows.value = [...tableSource];
    return;
  }
  const direction = event.direction === "asc" ? 1 : -1;
  rows.value = [...tableSource].sort((left, right) => {
    const a = left[event.key];
    const b = right[event.key];
    if (a === b) return 0;
    return (a > b ? 1 : -1) * direction;
  });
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

// --- 进度 ---
const progressValue = ref(65);
</script>
<template>
    <div class="kima-gallery__body">
      <div class="kima-gallery__main">

        <!-- ============ 操作 Actions ============ -->
        <section v-show="visible('actions', 'button', 'fab', 'split-button', 'fab-menu', 'menu', 'shape', 'morph-field')" id="section-actions" class="kima-gallery__section">
          <h2 class="kima-gallery__title">操作 Actions</h2>

          <article v-show="visible('button', '按钮')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Button 按钮</h3><small class="kima-gallery__caption">一个原语覆盖纯文字、图文与纯图标（icon-only = M3E IconButton）。点击计数：{{ clicks }}</small></header>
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
          </article>

          <article v-show="visible('fab', 'FAB')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">FAB 悬浮操作按钮</h3><small class="kima-gallery__caption">M3E 官方几何：small 40 / medium 56 / large 96，圆角 16 → 28 插值。</small></header>
            <div class="kima-gallery__row">
              <kima-fab size="small" label="新建" @click="countClick"><kima-icon :icon="Add01Icon" :size="24" /></kima-fab>
              <kima-fab label="新建" @click="countClick"><kima-icon :icon="Add01Icon" :size="24" /></kima-fab>
              <kima-fab size="large" label="新建" @click="countClick"><kima-icon :icon="Add01Icon" :size="32" /></kima-fab>
              <kima-fab lowered label="降低高度" @click="countClick"><kima-icon :icon="Add01Icon" :size="24" /></kima-fab>
              <kima-fab disabled label="禁用"><kima-icon :icon="Add01Icon" :size="24" /></kima-fab>
            </div>
          </article>

          <article v-show="visible('split-button', '拆分按钮')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Split Button 拆分按钮</h3><small class="kima-gallery__caption">主操作 + 箭头展开菜单；两段 2px 发丝缝，hover 内角展开。</small></header>
            <div class="kima-gallery__row">
              <kima-split-button v-model:open="splitMenuOpen" label="发送" :items="splitMenuItems" @click="countClick" />
              <kima-split-button label="保存" :items="[{ value: 'save', label: '直接保存' }]" variant="tonal" @click="countClick" />
            </div>
          </article>

          <article v-show="visible('fab-menu', 'FAB 菜单')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">FAB Menu FAB 菜单</h3><small class="kima-gallery__caption">点 FAB 向上展开药丸菜单条目；条目 56px 高、错峰浮出。</small></header>
            <div class="kima-gallery__row kima-gallery__row--anchored">
              <kima-fab-menu v-model:open="fabMenuOpen" label="操作" :items="fabMenuItems" @select="handleFabMenuSelect" />
            </div>
          </article>

          <article v-show="visible('menu', '菜单')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Menu 菜单（Chip 位）</h3><small class="kima-gallery__caption">M3E Actions 组的 chip 由菜单承担：可搜索的单选菜单。已选：{{ menuValue }}</small></header>
            <div class="kima-gallery__row">
              <kima-menu v-model="menuValue" v-model:open="menuOpen" :items="menuItems" label="排序" searchable />
              <kima-menu :items="iconMenuItems" v-model:checked="iconMenuChecked" label="文件操作" />
            </div>
          </article>

          <article v-show="visible('shape', '形状')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Shape 形状容器</h3><small class="kima-gallery__caption">图标外壳 + 35 形状墙 + morph 轮播（慢弹簧）。</small></header>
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
                <small class="kima-gallery__caption">{{ morphName }}</small>
              </div>
            </div>
          </article>

          <article v-show="visible('morph-field', '搜索栏')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Search Bar 搜索栏（Morph Field）</h3><small class="kima-gallery__caption">M3E searchBar 位：k390 弹簧生长 + 错峰 delay（flclash 时序）。</small></header>
            <div class="kima-gallery__stack">
              <div class="kima-gallery__row">
                <kima-morph-field v-model="morphQuery" placeholder="搜索…" label="搜索" />
                <small class="kima-gallery__caption">morph：k390 弹簧生长 + 错峰 delay，组件化后一行标签即用。</small>
              </div>
            </div>
          </article>
        </section>

        <!-- ============ 导航 Navigation ============ -->
        <section v-show="visible('navigation', 'nav-item', 'tabs', 'breadcrumb', 'breadcrumb-item')" id="section-navigation" class="kima-gallery__section">
          <h2 class="kima-gallery__title">导航 Navigation</h2>

          <article v-show="visible('nav-item', '导航项')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Nav Item 导航项胶囊</h3><small class="kima-gallery__caption">图标+文字药丸钮，选中态 accent-secondary 药丸；showLabel 切换看文字收放。当前：{{ navItemValue }}</small></header>
            <div class="kima-gallery__stack">
              <div class="kima-gallery__row">
                <kima-button variant="tonal" @click="navItemShowLabel = !navItemShowLabel">{{ navItemShowLabel ? '只显图标' : '图标+文字' }}</kima-button>
              </div>
              <div class="kima-gallery__row">
                <kima-nav-item
                  v-for="item in navItems"
                  :key="item.value"
                  :icon="item.icon"
                  :label="item.label"
                  :active="navItemValue === item.value"
                  :show-label="navItemShowLabel"
                  @click="selectNavItem(item.value)"
                />
              </div>
            </div>
          </article>

          <article v-show="visible('tabs', '标签页')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Tabs 标签页</h3><small class="kima-gallery__caption">当前标签：{{ tabValue }}</small></header>
            <kima-tabs v-model="tabValue" :items="tabItems">
              <template #panel="{ item }">
                <p>{{ item.label }} 面板的内容。用方向键切换标签。</p>
              </template>
            </kima-tabs>
          </article>

          <article v-show="visible('breadcrumb', 'breadcrumb-item', '面包屑')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Breadcrumb 面包屑</h3><small class="kima-gallery__caption">末项自动标为当前页，窄容器里末项省略号截断。</small></header>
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
          </article>

        </section>

        <!-- ============ 容器 Containment ============ -->
        <section v-show="visible('containment', 'list-item', 'dialog', 'snackbar', 'badge', 'collapsible', 'morph')" id="section-containment" class="kima-gallery__section">
          <h2 class="kima-gallery__title">容器 Containment</h2>

          <article v-show="visible('list-item', '列表项')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">List Item 列表项</h3><small class="kima-gallery__caption">M3E 几何：单行 56 / 两行 72 / 三行 88；文字按 Grok 列表行分级：主标题 14px/650，副文本 12px/425、颜色降一档。已选：{{ listItemSelected }}</small></header>
            <div class="kima-gallery__stack kima-list-stack">
              <kima-list-item v-model="listItemSelected" value="item-1" label="单行列表项" />
              <kima-list-item v-model="listItemSelected" value="item-2" label="通知" supporting="新消息到达时在右下角弹出横幅">
                <template #leading><kima-icon :icon="Folder01Icon" :size="24" /></template>
                <template #trailing><span class="kima-list-item__meta">100+</span></template>
              </kima-list-item>
              <kima-list-item value="item-3" label="禁用项" supporting="整行不可点" disabled />
            </div>
          </article>


          <article v-show="visible('dialog', '对话框')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Dialog 对话框</h3><small class="kima-gallery__caption">模态弹层，按 Esc 或点遮罩关闭。</small></header>
            <kima-button @click="dialogOpen = true">打开对话框</kima-button>
          </article>

          <article v-show="visible('snackbar', '提示条')" class="kima-gallery__demo">
            <header>
              <h3 class="kima-gallery__name">Snackbar 底部提示条</h3>
              <small class="kima-gallery__caption">
                参考 Sonner（堆叠 / 悬停暂停 / 4000ms 停留）、Radix Toast（Esc 关闭、动作可忽略）、Geist Toast（52px 单行、420 宽度档）重做。
                弹层实色底与对话框/菜单同族，语义色只落在图标上；底部居中定距 24（窄屏 16），同屏最多 3 条，超出挤掉最旧的。{{ snackbarActionTaken ? ' 已点动作。' : '' }}
              </small>
            </header>
            <div class="kima-gallery__row">
              <kima-button variant="outlined" @click="showSnackbar('info')">信息</kima-button>
              <kima-button variant="outlined" @click="showSnackbar('success')">成功</kima-button>
              <kima-button variant="outlined" @click="showSnackbar('warning')">警告</kima-button>
              <kima-button variant="outlined" @click="showSnackbar('error')">错误</kima-button>
              <kima-button variant="outlined" @click="showFabSnackbar">FAB 场景（上抬避让）</kima-button>
            </div>
            <kima-snackbar
              v-model:open="snackbarState.info"
              variant="info"
              dismissible
              :duration="4000"
            >{{ snackbarCopy.info }}</kima-snackbar>
            <kima-snackbar
              v-model:open="snackbarState.success"
              variant="success"
              action="撤销"
              dismissible
              :duration="4000"
              @action="handleSnackbarAction"
            >{{ snackbarCopy.success }}</kima-snackbar>
            <kima-snackbar
              v-model:open="snackbarState.warning"
              variant="warning"
              action="重试"
              dismissible
              :duration="6000"
            >{{ snackbarCopy.warning }}</kima-snackbar>
            <kima-snackbar
              v-model:open="snackbarState.error"
              variant="error"
              dismissible
              :duration="0"
            >{{ snackbarCopy.error }}</kima-snackbar>
            <kima-snackbar v-model:open="fabSnackbarOpen" fab :duration="4000">已归档到「资料」</kima-snackbar>
          </article>

          <article v-show="visible('badge', '徽章')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Badge 徽章</h3><small class="kima-gallery__caption">状态、数量和圆点三种用法。</small></header>
            <div class="kima-gallery__row">
              <kima-badge value="8" />
              <kima-badge :value="128" :max="99" variant="danger" aria-label="128 条未读" />
              <kima-badge value="新" variant="secondary" />
              <kima-badge value="在线" variant="success" />
              <kima-badge dot variant="success" aria-label="在线" />
            </div>
          </article>

          <article v-show="visible('collapsible', '折叠')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Collapsible 折叠</h3><small class="kima-gallery__caption">内容展开与收起，高度平滑过渡。</small></header>
            <kima-collapsible v-model:open="collapsibleOpen" label="详情">
              <p>展开的内容区。收起时高度过渡为 0，不会一帧跳到位。</p>
            </kima-collapsible>
          </article>

          <div v-show="visible('morph', '形变原语')" id="morph-primitive-gallery" class="kima-morph-gallery">

            <!-- 原语卡 1：工具栏紧凑 ↔ 宽松。图标钮与文字钮互切 + 高度变化。 -->
            <article id="demo-morph-toolbar" class="kima-gallery__demo">
              <header>
                <h3 class="kima-gallery__name">Morph 原语 · 工具栏紧凑 ↔ 宽松</h3>
                <small class="kima-gallery__caption">
                  同一个工具栏节点树，宽度、高度、显隐三个通道一起变：紧凑态只留图标，宽松态把文字标签
                  （<code>data-morph-when="expanded"</code>）从 0 宽展开、行高从 44 长到 56。
                  「展开 / 收起」按钮自己带 <code>data-morph-toggle</code>，点击与 aria-expanded 由原语接管。
                </small>
              </header>
              <div class="kima-morph-demo kima-morph-demo--wide">
                <div class="kima-morph-demo__controls">
                  <kima-button variant="tonal" id="morph-toolbar-toggle" @click="toolbarWide = !toolbarWide">
                    {{ toolbarWide ? '切到紧凑' : '切到宽松' }}
                  </kima-button>
                  <span class="kima-morph-demo__state">
                    {{ toolbarWide ? '宽松：图标 + 文字' : '紧凑：仅图标' }} ·
                    点击了 {{ toolbarClicks }} 次
                  </span>
                </div>
                <kima-morph
                  id="morph-toolbar"
                  :expanded="toolbarWide"
                  label="编辑器工具栏"
                  class="kima-morph-toolbar-shell"
                  @update:expanded="toolbarWide = $event"
                >
                  <div class="kima-morph-toolbar" data-morph-part="bar">
                    <button
                      v-for="tool in toolbarTools"
                      :key="tool.value"
                      type="button"
                      class="kima-morph-toolbar__button"
                      :aria-label="tool.label"
                      @click="toolbarClicks += 1"
                    >
                      <kima-icon :icon="tool.icon" :size="20" />
                      <span class="kima-morph-toolbar__label" data-morph-when="expanded" data-morph-hidden="inline">{{ tool.label }}</span>
                    </button>
                    <span class="kima-morph-toolbar__divider" aria-hidden="true"></span>
                    <button
                      type="button"
                      class="kima-morph-toolbar__button"
                      data-morph-toggle
                      :aria-label="toolbarWide ? '切到紧凑工具栏' : '切到宽松工具栏'"
                    >
                      <kima-icon :icon="toolbarWide ? ChevronLeftIcon : ChevronRightIcon" :size="20" />
                      <span class="kima-morph-toolbar__label" data-morph-when="expanded" data-morph-hidden="inline">收起</span>
                    </button>
                  </div>
                </kima-morph>
              </div>
            </article>

            <!-- 原语卡 2：卡片摘要 ↔ 详情。高度通道 + 展开按钮位移。 -->
            <article id="demo-morph-card" class="kima-gallery__demo">
              <header>
                <h3 class="kima-gallery__name">Morph 原语 · 卡片摘要 ↔ 详情</h3>
                <small class="kima-gallery__caption">
                  摘要只有一行标题 + 展开按钮；展开后正文段落从 0 高长出来（<code>data-morph-height</code>），
                  展开按钮从标题右侧移到卡片底部（同一节点用 <code>data-morph-part</code> 实测位置驱动）。
                  正文是同一段 DOM，不重建，选区也不会丢。
                </small>
              </header>
              <div class="kima-morph-demo">
                <div class="kima-morph-demo__controls">
                  <kima-button variant="tonal" @click="cardOpen = !cardOpen">
                    {{ cardOpen ? '折叠卡片' : '展开卡片' }}
                  </kima-button>
                  <span class="kima-morph-demo__state">{{ cardOpen ? '详情态' : '摘要态' }} · 正文可选中</span>
                </div>
                <kima-morph
                  id="morph-card"
                  :expanded="cardOpen"
                  label="设计系统说明卡"
                  class="kima-morph-card"
                  @update:expanded="cardOpen = $event"
                >
                  <div class="kima-morph-card__head" data-morph-part="head">
                    <span class="kima-morph-card__title">Morph 布局过渡</span>
                  </div>
                  <div class="kima-morph-card__copy" data-morph-height data-morph-grow="animate">
                    <p class="kima-morph-card__text">
                      两种布局之间的差异只声明一次：收起态写「隐藏哪一个轴」，展开态写「目标长什么样」。
                      原语负责把实测尺寸写成变量，过渡由 CSS 完成，节点全程不移动。收起时正文按两行截断，
                      展开后同一段文字完整露出，高度由高度通道补间。位移通道由同一个箭头钮演示：
                      它收起时贴在标题右侧，展开后落到卡片右下角，中间每一帧都在移动。
                    </p>
                  </div>
                  <div class="kima-morph-card__foot" data-morph-part="foot" data-morph-when="expanded" data-morph-hidden="block">
                    <span>最后更新 · 形变原语第一版</span>
                  </div>
                  <button
                    type="button"
                    class="kima-morph-card__toggle"
                    data-morph-toggle
                    :aria-label="cardOpen ? '折叠卡片' : '展开卡片'"
                  >
                    <kima-icon :icon="cardOpen ? ArrowUp02Icon : ArrowDown01Icon" :size="18" />
                  </button>
                </kima-morph>
              </div>
            </article>

            <!-- 原语卡 3：搜索框展开成带筛选栏的面板。宽度 + 高度 + 位移。 -->
            <article id="demo-morph-search" class="kima-gallery__demo">
              <header>
                <h3 class="kima-gallery__name">Morph 原语 · 搜索框展开成筛选面板</h3>
                <small class="kima-gallery__caption">
                  收起态是一条 320px 搜索框；展开后容器长到整行、筛选 chip 从 0 高长出来并向下滑入
                  （显隐 + 高度 + 位移），输入框全程是同一个 <code>&lt;input&gt;</code>，
                  展开过程中可以继续输入，光标不断。
                </small>
              </header>
              <div class="kima-morph-demo">
                <div class="kima-morph-demo__controls">
                  <kima-button variant="tonal" @click="searchOpen = !searchOpen">
                    {{ searchOpen ? '收起面板' : '展开面板' }}
                  </kima-button>
                  <span class="kima-morph-demo__state">
                    {{ searchOpen ? '筛选面板' : '单行搜索' }} · 查询「{{ searchQuery || '空' }}」
                  </span>
                </div>
                <kima-morph
                  id="morph-search"
                  :expanded="searchOpen"
                  label="搜索与筛选"
                  class="kima-morph-search-shell"
                  @update:expanded="searchOpen = $event"
                >
                  <div class="kima-morph-search" data-morph-part="panel">
                    <div class="kima-morph-search__row">
                      <span class="kima-morph-search__icon" data-morph-part="glyph">
                        <kima-icon :icon="Search01Icon" :size="20" />
                      </span>
                      <input
                        v-model="searchQuery"
                        type="search"
                        class="kima-morph-search__input"
                        placeholder="搜索组件…"
                        aria-label="搜索组件"
                        data-morph-part="input"
                        data-morph-anchor
                      />
                      <button type="button" class="kima-morph-search__toggle" data-morph-toggle :aria-label="searchOpen ? '收起筛选' : '展开筛选'">
                        <kima-icon :icon="searchOpen ? ArrowUp02Icon : ArrowDown01Icon" :size="18" />
                      </button>
                    </div>
                    <div class="kima-morph-search__filters" data-morph-when="expanded" data-morph-hidden="block">
                      <span class="kima-morph-search__filters-inner">
                        <button
                          v-for="filter in searchFilters"
                          :key="filter"
                          type="button"
                          class="kima-morph-search__chip"
                          :class="{ 'kima-morph-search__chip--active': searchFilter === filter }"
                          @click="searchFilter = filter"
                        >{{ filter }}</button>
                      </span>
                    </div>
                  </div>
                </kima-morph>
              </div>
            </article>

            <!-- 原语卡 4：受控 / 非受控与中断。auto 回调由宿主提供，原语只做判定。 -->
            <article id="demo-morph-engine" class="kima-gallery__demo">
              <header>
                <h3 class="kima-gallery__name">Morph 原语 · 受控 / 非受控与中断</h3>
                <small class="kima-gallery__caption">
                  左：非受控，<code>auto</code> 回调自己决定何时展开（这里按输入长度）；
                  右：受控，外部按钮是唯一开关。两条都在过渡中途反向时从当前帧接上，不回到起点。
                </small>
              </header>
              <div class="kima-morph-demo kima-morph-demo--wide">
                <div class="kima-morph-demo__controls">
                  <kima-button variant="outlined" @click="engineAutoDraft = engineAutoDraft ? '' : '这一行足够长，会触发 auto 回调自己展开'">
                    {{ engineAutoDraft ? '清空非受控' : '填满非受控' }}
                  </kima-button>
                  <kima-button variant="tonal" @click="engineControlled = !engineControlled">受控反向</kima-button>
                  <span class="kima-morph-demo__state">
                    非受控：{{ engineAutoDraft ? '展开' : '收起' }} · 受控：{{ engineControlled ? '展开' : '收起' }}
                  </span>
                </div>
                <div class="kima-morph-demo__ops">
                  <div class="kima-morph-demo__op">
                    <span class="kima-morph-demo__op-label">非受控 · auto 回调</span>
                    <kima-morph
                      id="morph-auto"
                      ref="autoMorph"
                      :auto="autoFromLength"
                      label="非受控形变"
                      class="kima-morph-mini"
                    >
                      <div class="kima-morph-mini__row" data-morph-part="row">
                        <input v-model="engineAutoDraft" ref="engineAutoInput" class="kima-morph-mini__input" aria-label="非受控输入" data-morph-part="input" data-morph-anchor @input="measureAutoMorph" />
                        <button type="button" class="kima-morph-mini__toggle" data-morph-toggle aria-label="切换">
                          {{ engineAutoDraft ? '−' : '+' }}
                        </button>
                      </div>
                      <div class="kima-morph-mini__extra" data-morph-when="expanded" data-morph-hidden="block">
                        输入超过 12 个字符时 auto 返回 true；清空后自动收回。
                      </div>
                    </kima-morph>
                  </div>
                  <div class="kima-morph-demo__op">
                    <span class="kima-morph-demo__op-label">受控 · 外部唯一开关</span>
                    <kima-morph
                      id="morph-controlled"
                      :expanded="engineControlled"
                      label="受控形变"
                      class="kima-morph-mini"
                      @update:expanded="engineControlled = $event"
                    >
                      <div class="kima-morph-mini__row" data-morph-part="row">
                        <span class="kima-morph-mini__text">受控内容</span>
                        <button type="button" class="kima-morph-mini__toggle" data-morph-toggle aria-label="切换">
                          {{ engineControlled ? '−' : '+' }}
                        </button>
                      </div>
                      <div class="kima-morph-mini__extra" data-morph-when="expanded" data-morph-hidden="block">
                        受控时原语只发 update:expanded，视觉完全跟随外部 prop。
                      </div>
                    </kima-morph>
                  </div>
                </div>
              </div>
            </article>

          </div>

        </section>

        <!-- ============ 输入 Inputs ============ -->
        <section v-show="visible('inputs', 'text-field', 'textarea', 'select', 'switch', 'checkbox', 'radio-group', 'slider', 'combobox', 'popover', 'tooltip')" id="section-inputs" class="kima-gallery__section">
          <h2 class="kima-gallery__title">输入 Inputs</h2>

          <article v-show="visible('text-field', '文本框')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">TextField 文本框</h3><small class="kima-gallery__caption">组件只画输入区域本身。当前值：{{ textValue || "空" }}</small></header>
            <div class="kima-gallery__grid">
              <kima-text-field v-model="textValue" placeholder="请输入昵称" />
              <kima-text-field v-model="email" type="email" placeholder="请输入邮箱" hint="用于接收通知" />
              <kima-text-field :model-value="'错误示例'" error="这个值不符合要求" />
              <kima-text-field v-model="password" type="password" placeholder="请输入密码" />
              <kima-text-field :model-value="'只读'" readonly />
            </div>
          </article>

          <article v-show="visible('textarea', '多行文本')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Textarea 多行文本</h3><small class="kima-gallery__caption">随内容自动增高，到 176px 封顶后内部滚动。当前 {{ notes.length }} / 200 字。</small></header>
            <kima-textarea v-model="notes" label="备注" :rows="3" :maxlength="200" show-count placeholder="写下你的想法…" hint="支持多行；换行不会打断输入法。" />
          </article>

          <article v-show="visible('select', '选择器')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Select 选择器</h3><small class="kima-gallery__caption">已选：{{ country || "未选择" }}</small></header>
            <div class="kima-gallery__grid">
              <kima-select v-model="country" label="国家" :items="countries" searchable clearable />
              <kima-select :model-value="null" label="必填" :items="countries" required placeholder="请选择国家" />
            </div>
          </article>

          <article v-show="visible('switch', '开关')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Switch 开关</h3><small class="kima-gallery__caption">开关状态：{{ syncEnabled }}</small></header>
            <div class="kima-gallery__row">
              <kima-switch v-model="syncEnabled">启用同步</kima-switch>
              <kima-switch :model-value="false">关闭示例</kima-switch>
              <kima-switch :model-value="true" disabled>禁用</kima-switch>
            </div>
          </article>

          <article v-show="visible('checkbox', '复选框')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Checkbox 复选框</h3><small class="kima-gallery__caption">选中、半选和禁用。选中：{{ accepted }}</small></header>
            <div class="kima-gallery__row">
              <kima-checkbox v-model="accepted" label="接受条款" />
              <kima-checkbox v-model="partial" :indeterminate="true" label="半选状态" />
              <kima-checkbox :model-value="true" disabled label="已禁用" />
            </div>
          </article>

          <article v-show="visible('radio-group', '单选组')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Radio Group 单选组</h3><small class="kima-gallery__caption">箭头键在选项间移动，当前：{{ plan || "未选择" }}</small></header>
            <div class="kima-gallery__grid">
              <kima-radio-group v-model="plan" label="订阅方案" name="plan" :options="plans" />
              <kima-radio-group :model-value="'free'" label="禁用态" name="plan-disabled" :options="plans" disabled />
            </div>
          </article>

          <article v-show="visible('slider', '滑块')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Slider 滑块</h3><small class="kima-gallery__caption">音量：{{ volume }}</small></header>
            <div class="kima-gallery__stack">
              <kima-slider v-model="volume" label="音量" show-value />
              <kima-slider :model-value="25" :min="0" :max="50" label="范围 0-50" show-value />
              <kima-slider :model-value="60" label="禁用" disabled />
            </div>
          </article>



          <article v-show="visible('combobox', '组合框')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Combobox 组合框</h3><small class="kima-gallery__caption">输入可过滤，已选：{{ tag || "未选择" }}</small></header>
            <div class="kima-gallery__grid">
              <kima-combobox v-model="tag" label="标签" :items="tags" clearable searchable />
              <kima-combobox :model-value="null" label="自由输入" :items="tags" free-solo searchable />
            </div>
          </article>

          <article v-show="visible('popover', '气泡')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Popover 气泡</h3><small class="kima-gallery__caption">锚定弹层，点击或聚焦打开。</small></header>
            <kima-popover v-model:open="popoverOpen" label="项目详情" content-label="详情">
              <p>弹层是独立实色平面，挡住背后的内容。</p>
            </kima-popover>
          </article>

          <article v-show="visible('tooltip', '提示')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Tooltip 提示框</h3><small class="kima-gallery__caption">悬停或聚焦触发。</small></header>
            <div class="kima-gallery__row">
              <kima-tooltip text="保存当前内容"><kima-button variant="outlined">底部提示</kima-button></kima-tooltip>
              <kima-tooltip text="这段提示显示在上方" position="top"><kima-button variant="outlined">顶部提示</kima-button></kima-tooltip>
              <kima-tooltip text="右侧说明" position="right"><kima-button variant="outlined">右侧提示</kima-button></kima-tooltip>
            </div>
          </article>
        </section>

        <!-- ============ 内容 Content ============ -->
        <section v-show="visible('content', 'image', 'divider', 'icon', 'skeleton', 'tree', 'table')" id="section-content" class="kima-gallery__section">
          <h2 class="kima-gallery__title">内容 Content</h2>


          <article v-show="visible('image', '图片')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Image 图片</h3><small class="kima-gallery__caption">占位与图片同一个盒子：加载中、失败都不塌高；图标按盒子短边等比，失败态换成带斜线的破损图标。</small></header>
            <div class="kima-gallery__row">
              <kima-image src="/th.jpg" alt="示例图片" />
              <kima-image size="96" alt="小图占位" />
            </div>
            <div class="kima-gallery__row">
              <kima-image style="width: 320px; --kima-image-aspect: 16 / 9" src="/kima-missing-image-does-not-exist.jpg" alt="加载失败的横图" />
              <kima-image style="width: 200px; --kima-image-aspect: 1" src="/kima-missing-square-does-not-exist.jpg" alt="加载失败的方图" />
            </div>
          </article>




          <article v-show="visible('divider', '分割线')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Divider 分割线</h3><small class="kima-gallery__caption">水平、带文字和垂直三种形态。</small></header>
            <div class="kima-gallery__stack">
              <kima-divider />
              <kima-divider label="或者" />
              <div class="kima-gallery__row kima-gallery__row--tall">
                <span>左</span>
                <kima-divider vertical />
                <span>右</span>
              </div>
            </div>
          </article>

          <article v-show="visible('icon', '图标')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Icon 图标</h3><small class="kima-gallery__caption">Hugeicons 线宽 2，随尺寸等比缩放。</small></header>
            <div class="kima-gallery__row"><kima-icon v-for="icon in [SparklesIcon, Folder01Icon, StarIcon, Settings01Icon]" :key="icon" :icon="icon" :size="32" /></div>
          </article>

          <article v-show="visible('skeleton', '骨架屏')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Skeleton 骨架屏</h3><small class="kima-gallery__caption">加载占位。</small></header>
            <kima-skeleton :rows="2" label="加载占位" />
          </article>

          <article v-show="visible('tree', '树')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Tree 树</h3><small class="kima-gallery__caption">已选：{{ treeSelected || "未选择" }}</small></header>
            <kima-tree
              v-model="treeSelected"
              v-model:expanded="treeExpanded"
              :items="treeItems"
              selectable
            />
          </article>

          <article v-show="visible('table', '表格')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Table 数据表</h3><small class="kima-gallery__caption">已选 {{ selectedRows.length }} 行。点同一列表头循环三态：默认（原始顺序）→ 升序 → 降序 → 默认；点另一列则换列从升序开始。当前：{{ sortSummary }}</small></header>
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
          </article>
        </section>

        <!-- ============ 进度 Progress ============ -->
        <section v-show="visible('progress', 'loading-indicator', 'progress')" id="section-progress" class="kima-gallery__section">
          <h2 class="kima-gallery__title">进度 Progress</h2>

          <article v-show="visible('loading-indicator', '加载指示器')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Loading Indicator 加载指示器</h3><small class="kima-gallery__caption">M3E 七形循环形变，contained 态带容器。</small></header>
            <div class="kima-gallery__row">
              <kima-loading-indicator label="加载中" />
              <kima-loading-indicator variant="contained" label="容器加载中" />
            </div>
          </article>

          <article v-show="visible('progress', '进度条')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Linear Progress 线性进度条</h3><small class="kima-gallery__caption">M3E 四模式：determinate / indeterminate / buffer / query。进度：{{ progressValue }}%</small></header>
            <div class="kima-gallery__stack">
              <kima-progress :value="progressValue" label="下载进度" />
              <kima-progress indeterminate label="正在连接" />
              <kima-progress mode="buffer" :value="progressValue" :buffer-value="80" label="缓冲" />
              <kima-progress mode="query" label="查询中" />
              <div class="kima-gallery__row">
                <kima-button variant="tonal" @click="progressValue = Math.max(0, progressValue - 10)">减 10</kima-button>
                <kima-button variant="tonal" @click="progressValue = Math.min(100, progressValue + 10)">加 10</kima-button>
              </div>
              <small class="kima-gallery__caption">数值变化 260ms 平滑推进；组件自带，宿主只改 value，初值不播。</small>
            </div>
          </article>

          <article v-show="visible('progress', '进度条')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Linear Progress · Wavy 波动</h3><small class="kima-gallery__caption">M3E wavy 变体：3px 波幅，轨道波长 40px（不定态 24px），两段相位差 1.15s 来回延伸。</small></header>
            <div class="kima-gallery__stack">
              <kima-progress variant="wavy" :value="progressValue" label="波动下载进度" />
              <kima-progress variant="wavy" indeterminate label="波动加载" />
              <kima-progress variant="wavy" mode="buffer" :value="progressValue" :buffer-value="80" label="波动缓冲" />
              <kima-progress variant="wavy" mode="query" label="波动查询" />
            </div>
          </article>

          <article v-show="visible('progress', '进度条')" class="kima-gallery__demo">
            <header><h3 class="kima-gallery__name">Circular Progress 环形进度</h3><small class="kima-gallery__caption">M3E circularProgress：flat 40px / wavy 48px，wavy 不定态 6s 一圈。</small></header>
            <div class="kima-gallery__row">
              <kima-progress mode="circular" :value="progressValue" label="完成度">{{ progressValue }}</kima-progress>
              <kima-progress mode="circular" indeterminate label="加载中" />
              <kima-progress mode="circular" variant="wavy" :value="progressValue" label="波动完成度">{{ progressValue }}</kima-progress>
              <kima-progress mode="circular" variant="wavy" indeterminate label="波动加载" />
            </div>
          </article>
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




    </template>
<style scoped lang="scss">
/* FAB 菜单向上展开：给宿主留出弹层空间。 */
.kima-gallery__row--anchored {
  align-items: flex-end;
  min-height: 260px;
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

/* ===== Morph 原语展示群（仅演示宿主样式，组件源码零改动） ===== */
.kima-morph-gallery {
  display: flex;
  flex-direction: column;
  gap: var(--kima-space-4);
  width: 100%;
  min-width: 0;
}

.kima-morph-demo {
  display: flex;
  flex-direction: column;
  gap: var(--kima-space-3);
  width: min(100%, 620px);
  min-width: 0;
}

.kima-morph-demo--wide {
  width: min(100%, 720px);
}

.kima-morph-demo__controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--kima-space-2);
  min-width: 0;
}

/* 状态读数与操作日志：tabular-nums 让数字变化时不抖宽。 */
.kima-morph-demo__state {
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-label-small);
  line-height: var(--kima-line-height-normal);
  font-variant-numeric: tabular-nums;
}

/* 操作区形态对比：三列并排，窄视口自动堆叠。 */
.kima-morph-demo__ops {
  display: flex;
  flex-direction: column;
  gap: var(--kima-space-4);
  width: 100%;
  min-width: 0;
}

.kima-morph-demo__op {
  display: flex;
  flex-direction: column;
  gap: var(--kima-space-1-5);
  min-width: 0;
}

.kima-morph-demo__op-label {
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-label-small);
  line-height: var(--kima-line-height-normal);
}

/* ===== Morph 原语演示皮肤 =====
 * 这些样式全是「宿主声明两态布局差异」，原语源码不包含任何场景知识：
 *   - 收起态 = 基础规则；展开态 = [data-morph-expanded="true"] 下的目标值
 *   - 尺寸写内容派生式，由 padding/内容自然撑起（容器纪律）
 *   - 位移由实测变量 --kima-morph-<part>-x/-y 驱动，不写死 px
 */

/* 卡 1：工具栏。紧凑 44 高、只留图标；宽松 56 高、文字标签 0 宽 → auto。 */
.kima-morph-toolbar-shell {
  display: block;
  width: 100%;
}

.kima-morph-toolbar {
  display: flex;
  align-items: center;
  gap: var(--kima-space-1);
  box-sizing: border-box;
  min-height: 44px;
  padding: var(--kima-space-1);
  border-radius: var(--kima-radius-island);
  background: var(--kima-color-layer-2);
  transition: min-height var(--kima-spring-spatial-m3-close), gap var(--kima-spring-spatial-m3-close);
}

.kima-morph-toolbar__button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--kima-space-2);
  box-sizing: border-box;
  min-width: 40px;
  height: 40px;
  padding: 0 var(--kima-space-2);
  border: 0;
  border-radius: var(--kima-radius-full);
  color: var(--kima-color-on-surface);
  background: transparent;
  font: inherit;
  font-size: var(--kima-font-size-label-medium);
  cursor: pointer;
  transition: background-color var(--kima-duration-effects) var(--kima-curve-standard);
}

.kima-morph-toolbar__button:hover {
  background: var(--kima-color-layer-3);
}

.kima-morph-toolbar__label {
  display: inline-block;
}

.kima-morph-toolbar__divider {
  flex: 1;
  min-width: var(--kima-space-2);
}

.kima-morph-toolbar-shell[data-morph-expanded="true"] .kima-morph-toolbar {
  min-height: 56px;
  gap: var(--kima-space-2);
}

.kima-morph-toolbar-shell[data-morph-expanded="true"] .kima-morph-toolbar__button {
  padding-inline: var(--kima-space-3);
}

/* 卡 2：卡片。正文收起时按两行截断；展开后完整长出来，页脚出现，箭头钮从右上滑到右下。 */
.kima-morph-card {
  display: flex;
  flex-direction: column;
  gap: 0;
  box-sizing: border-box;
  padding: var(--kima-space-4);
  border-radius: var(--kima-radius-panel);
  background: var(--kima-color-layer-1);
}

.kima-morph-card__head {
  display: flex;
  align-items: center;
  min-height: 32px;
  padding-inline-end: 44px;
}

.kima-morph-card__title {
  font-size: var(--kima-font-size-title-small);
  font-weight: var(--kima-font-weight-semi-bold);
  line-height: var(--kima-line-height-tight);
}

.kima-morph-card__copy {
  margin-block-start: var(--kima-space-2);
  overflow: clip;
}

.kima-morph-card__text {
  margin: 0;
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-body-small);
  line-height: var(--kima-line-height-normal);
  /* 摘要态：两行 + 裁切；展开态交还完整排版，高度由高度通道补间。 */
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.kima-morph-card[data-morph-expanded="true"] .kima-morph-card__text {
  display: block;
  -webkit-line-clamp: unset;
  line-clamp: unset;
}

.kima-morph-card__foot {
  overflow: clip;
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-label-small);
  line-height: var(--kima-line-height-normal);
  --kima-morph-hide-shift: 4px;

  /* 间距放在被裁切的内容里：收起态高度 0 时它被裁掉，不留空行。 */
  span {
    display: block;
    padding-block-start: var(--kima-space-2);
  }
}

/* 位移通道：同一个按钮，收起时贴右上、展开后贴右下。
 * inset-block-start 在两个 calc 之间插值，和正文让位共用同一条弹簧。 */
.kima-morph-card__toggle {
  position: absolute;
  inset-inline-end: var(--kima-space-4);
  inset-block-start: var(--kima-space-4);
  display: grid;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: var(--kima-radius-full);
  color: var(--kima-color-on-surface);
  background: var(--kima-color-layer-3);
  cursor: pointer;
  place-items: center;
  transition: inset-block-start var(--kima-spring-spatial-m3-close), rotate var(--kima-spring-spatial-m3-close);
}

.kima-morph-card[data-morph-expanded="true"] .kima-morph-card__toggle {
  inset-block-start: calc(100% - var(--kima-space-4) - 32px);
  rotate: 180deg;
}

/* 卡 3：搜索。320px 单行 ↔ 整行 + 筛选栏；图标/输入框位置由实测驱动。 */
.kima-morph-search-shell {
  display: block;
  width: 100%;
}

.kima-morph-search {
  display: grid;
  gap: 0;
  box-sizing: border-box;
  width: min(320px, 100%);
  padding: var(--kima-space-2);
  border: var(--kima-outline-width) solid var(--kima-color-input-border);
  border-radius: var(--kima-radius-full);
  background: var(--kima-color-layer-2);
  transition:
    width var(--kima-spring-spatial-m3-close),
    border-radius var(--kima-spring-spatial-m3-close),
    gap var(--kima-spring-spatial-m3-close);
}

.kima-morph-search__row {
  display: flex;
  align-items: center;
  gap: var(--kima-space-2);
  min-width: 0;
}

.kima-morph-search__icon {
  display: grid;
  flex: none;
  width: 20px;
  height: 20px;
  color: var(--kima-color-on-surface-variant);
  place-items: center;
}

.kima-morph-search__input {
  flex: 1;
  min-width: 0;
  height: 24px;
  padding: 0;
  border: 0;
  outline: 0;
  color: inherit;
  background: transparent;
  font: inherit;
  font-size: var(--kima-font-size-body-small);
}

.kima-morph-search__toggle {
  display: grid;
  flex: none;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: var(--kima-radius-full);
  color: var(--kima-color-on-surface);
  background: var(--kima-color-layer-3);
  cursor: pointer;
  place-items: center;
}

.kima-morph-search__filters {
  overflow: clip;
  /* 位移通道：收起时内容向下让 4px，展开归零——出现方向与高度增长同向。 */
  --kima-morph-hide-shift: 4px;
}

.kima-morph-search__filters-inner {
  display: flex;
  flex-wrap: wrap;
  gap: var(--kima-space-1-5);
  padding-top: var(--kima-space-2);
}

.kima-morph-search__chip {
  box-sizing: border-box;
  min-height: 28px;
  padding: 0 var(--kima-space-2);
  border: var(--kima-outline-width) solid var(--kima-color-outline-variant);
  border-radius: var(--kima-radius-full);
  color: var(--kima-color-on-surface-variant);
  background: transparent;
  font: inherit;
  font-size: var(--kima-font-size-label-small);
  cursor: pointer;
}

.kima-morph-search__chip--active {
  border-color: transparent;
  color: var(--kima-color-on-accent-secondary);
  background: var(--kima-color-accent-secondary);
}

.kima-morph-search-shell[data-morph-expanded="true"] .kima-morph-search {
  width: 100%;
  border-radius: var(--kima-radius-panel);
  gap: var(--kima-space-2);
}

/* 卡 4：状态卡。两个小外壳共用一套皮肤。 */
.kima-morph-mini {
  display: block;
  width: 100%;
  padding: var(--kima-space-2) var(--kima-space-3);
  border-radius: var(--kima-radius-panel);
  background: var(--kima-color-layer-2);
}

.kima-morph-mini__row {
  display: flex;
  align-items: center;
  gap: var(--kima-space-2);
  min-height: 32px;
  min-width: 0;
}

.kima-morph-mini__input,
.kima-morph-mini__text {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  color: inherit;
  background: transparent;
  font: inherit;
  font-size: var(--kima-font-size-body-small);
}

.kima-morph-mini__toggle {
  display: grid;
  flex: none;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: var(--kima-radius-full);
  color: var(--kima-color-on-surface);
  background: var(--kima-color-layer-3);
  font: inherit;
  cursor: pointer;
  place-items: center;
}

.kima-morph-mini__extra {
  overflow: clip;
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-label-small);
  line-height: var(--kima-line-height-normal);
}

</style>
