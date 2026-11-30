/* 组件目录：属性、事件和示例由构建时读取组件源码生成。
 * 新增 components/*.ce.vue 自动出现；分组取自 groups.js 的六分类。 */
import metadata from 'virtual:kima-docs';
import { tierOf } from '../component-tiers.js';
import { sectionOf } from './groups.js';
const sources = import.meta.glob('../components/**/*.ce.vue', { query: '?raw', import: 'default' });
const sourcesBySlug = Object.fromEntries(Object.entries(sources).map(([path, load]) => [path.slice(path.lastIndexOf('/') + 1, -'.ce.vue'.length), load]));
const labels = {
  avatar: '头像', badge: '徽章', 'bottom-nav': '底部导航栏', box: '盒子', breadcrumb: '面包屑', 'breadcrumb-item': '面包屑项', button: '按钮', calendar: '日历', camera: '相机', card: '卡片', checkbox: '复选框', collapsible: '折叠', combobox: '组合框', dialog: '对话框', divider: '分隔线', drawer: '抽屉', 'extended-fab': '扩展 FAB', fab: 'FAB', 'fab-menu': 'FAB 菜单', icon: '图标', image: '图片', link: '链接', 'list-item': '列表项', 'loading-indicator': '加载指示器', map: '地图', menu: '菜单', morphField: '形变搜索框', 'morph-field': '搜索栏', 'nav-rail': '侧导航栏', popover: '气泡', progress: '进度条', 'radio-group': '单选组', select: '选择器', shape: '形状', skeleton: '骨架屏', slider: '滑块', snackbar: '提示条', spinner: '加载指示', switch: '开关', 'split-button': '拆分按钮', 'table': '表格', 'tabs': '标签页', 'text-field': '文本框', textarea: '多行文本', 'time-picker': '时间选择器', 'top-app-bar': '顶部应用栏', toolbar: '工具栏', tooltip: '提示', tree: '树', typography: '排版',
};
export const catalog = metadata.map((item) => ({
  ...item,
  name: item.slug.split('-').map((word) => word[0].toUpperCase() + word.slice(1)).join(''),
  tier: tierOf(item.slug) || 'extras',
  label: labels[item.slug] || item.slug,
  group: sectionOf(item.slug),
  loadSource: sourcesBySlug[item.slug],
})).sort((a, b) => a.slug.localeCompare(b.slug));
