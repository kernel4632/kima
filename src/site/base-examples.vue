<!-- 组件实时示例：component 指定当前组件卡；component="*" 平铺全部六分类演示。
     分组结构严格按 m3e-canvas 六分类（操作/导航/容器/输入/内容/进度）。 -->
<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import {
  Add01Icon,
  AiChat02Icon,
  ArrowUp02Icon,
  Attachment01Icon,
  Delete02Icon,
  FavouriteIcon,
  Folder01Icon,
  HeartIcon,
  Home01Icon,
  Image01Icon,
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
  KimaMorphComposer,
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

/* 聊天输入区：原生 textarea + 附件钮 + 发送钮，全部由宿主提供；
 * 展开/收起交给 kima-morph-composer 按实际排版判断（空行、折行、附件）。
 * 这里不写两态宽高，也不在切换时挪动 textarea 节点。 */
const composerDraft = ref("");
const composerFiles = ref([]);
const composerSent = ref("");
const composerInput = ref(null);
let composerFileIndex = 0;
const composerFileNames = ["设计稿.pdf", "会议纪要.md", "截图.png"];
function addComposerFile() {
  composerFiles.value = [
    ...composerFiles.value,
    composerFileNames[composerFileIndex++ % composerFileNames.length],
  ];
}
function removeComposerFile(index) {
  composerFiles.value = composerFiles.value.filter((_, current) => current !== index);
}
function sendComposer() {
  const text = composerDraft.value.trim();
  if (!text && !composerFiles.value.length) return;
  composerSent.value = text || `已发送 ${composerFiles.value.length} 个附件`;
  composerDraft.value = "";
  composerFiles.value = [];
  nextTick(() => composerInput.value?.focus());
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
        <section v-show="visible('containment', 'list-item', 'dialog', 'snackbar', 'badge', 'collapsible', 'morph-composer')" id="section-containment" class="kima-gallery__section">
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

          <article v-show="visible('morph-composer', '聊天输入区')" id="demo-morph-composer" class="kima-gallery__demo">
            <header>
              <h3 class="kima-gallery__name">Morph Composer 聊天输入区</h3>
              <small class="kima-gallery__caption">
                原生 textarea，始终可输入。单行时附件与发送在两侧；实际排版超过一行（含 Shift + Enter
                空行）或加入附件时，正文吃掉整行、按钮落到下方，清空后收回。外壳、正文、按钮同一段过渡；尺寸全由排版撑出。
              </small>
            </header>
            <div class="kima-chat-demo">
              <kima-morph-composer label="消息输入">
                <textarea
                  ref="composerInput"
                  v-model="composerDraft"
                  rows="1"
                  class="kima-chat-demo__input"
                  placeholder="输入消息，Shift + Enter 换行"
                  aria-label="消息"
                  @keydown.enter.exact.prevent="sendComposer"
                ></textarea>
                <template #attachments>
                  <div v-if="composerFiles.length" class="kima-chat-demo__files">
                    <span v-for="(name, index) in composerFiles" :key="`${name}-${index}`" class="kima-chat-demo__file">
                      <kima-icon :icon="Attachment01Icon" :size="14" aria-hidden="true" />
                      <span>{{ name }}</span>
                      <button
                        type="button"
                        class="kima-chat-demo__remove"
                        :aria-label="`移除 ${name}`"
                        @click="removeComposerFile(index)"
                      >×</button>
                    </span>
                  </div>
                </template>
                <template #leading>
                  <kima-button variant="standard" icon-only label="添加附件" @click="addComposerFile">
                    <kima-icon :icon="Attachment01Icon" :size="20" />
                  </kima-button>
                </template>
                <template #actions>
                  <kima-button
                    icon-only
                    label="发送"
                    :disabled="!composerDraft.trim() && !composerFiles.length"
                    @click="sendComposer"
                  >
                    <kima-icon :icon="ArrowUp02Icon" :size="20" />
                  </kima-button>
                </template>
              </kima-morph-composer>
              <output v-if="composerSent" class="kima-chat-demo__sent">已发送：{{ composerSent }}</output>
            </div>
          </article>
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

/* 聊天输入区示例：外壳由 morph-composer 提供，正文是宿主原生 textarea。
 * field-sizing: content 让原生 textarea 自己跟随内容长高（Chrome 129+，
 * 与库内 interpolate-size 的浏览器基线一致）；组件不替宿主写高度。 */
.kima-chat-demo {
  display: flex;
  flex-direction: column;
  gap: var(--kima-space-3);
  width: min(100%, 620px);
  min-width: 0;
}

.kima-chat-demo__input {
  display: block;
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  max-height: 176px;
  margin: 0;
  padding: 10px 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: var(--kima-font-size-chrome);
  line-height: 20px;
  field-sizing: content;
  resize: none;
  overflow-y: auto;

  &::placeholder {
    color: var(--kima-color-on-surface-variant);
    opacity: 1;
  }
}

.kima-chat-demo__files {
  display: flex;
  flex-wrap: wrap;
  gap: var(--kima-space-1-5);
  width: 100%;
  min-width: 0;
}

.kima-chat-demo__file {
  display: inline-flex;
  align-items: center;
  gap: var(--kima-space-1-5);
  max-width: 100%;
  box-sizing: border-box;
  padding: 4px 6px 4px 8px;
  border-radius: var(--kima-radius-full);
  color: var(--kima-color-on-surface-variant);
  background: var(--kima-color-layer-3);
  font-size: var(--kima-font-size-label-small);
  line-height: 20px;
}

.kima-chat-demo__remove {
  display: grid;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 0;
  border-radius: var(--kima-radius-full);
  background: transparent;
  color: inherit;
  font: inherit;
  line-height: 1;
  cursor: pointer;
  place-items: center;

  &:focus-visible {
    outline: var(--kima-focus-ring-width) solid var(--kima-color-focus-ring);
    outline-offset: var(--kima-focus-ring-offset);
  }
}

.kima-chat-demo__sent {
  color: var(--kima-color-on-surface-variant);
  font-size: var(--kima-font-size-label-small);
}

</style>
