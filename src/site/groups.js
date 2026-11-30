/* 组件首页六分类：顺序与成员严格照抄 m3e-canvas lib/tokens.ts 的 CATEGORIES/KIND_ORDER。
 * KIMA 多出的组件不单列分类，融入语义最近的组（挂载理由见各条注释）。
 * 本文件是分组唯一来源：catalog 元数据、侧栏导航、base-examples 分节都读这里。 */

export const SECTION_ORDER = [
  { id: 'actions', label: '操作', en: 'Actions' },
  { id: 'navigation', label: '导航', en: 'Navigation' },
  { id: 'containment', label: '容器', en: 'Containment' },
  { id: 'inputs', label: '输入', en: 'Inputs' },
  { id: 'content', label: '内容', en: 'Content' },
  { id: 'progress', label: '进度', en: 'Progress' },
];

/* 组内顺序即展示顺序。映射说明：
 * - iconButton：KIMA 并入 button（icon-only 形态），同卡演示。
 * - searchBar → morph-field（改名展示为 Search Bar）。
 * - bottomSheet → drawer（底部抽屉形态），改名展示。
 * - textField → text-field + textarea 同卡；datePicker → calendar；radio → radio-group。
 * - text → typography + link 同卡。linear/circular progress → progress 组件拆两卡。
 * - KIMA 多出件挂载：shape/morph-field→actions；breadcrumb/link→navigation；
 *   avatar/badge/collapsible→containment；combobox/popover/tooltip→inputs；
 *   icon/skeleton/tree/table→content；loading/spinner→progress。 */
export const SECTIONS = {
  actions: ['button', 'fab', 'extended-fab', 'split-button', 'fab-menu', 'menu', 'shape', 'morph-field'],
  navigation: ['top-app-bar', 'bottom-nav', 'nav-rail', 'toolbar', 'tabs', 'breadcrumb', 'breadcrumb-item', 'link'],
  containment: ['card', 'list-item', 'box', 'drawer', 'dialog', 'snackbar', 'avatar', 'badge', 'collapsible'],
  inputs: ['text-field', 'textarea', 'select', 'switch', 'checkbox', 'radio-group', 'slider', 'calendar', 'time-picker', 'combobox', 'popover', 'tooltip'],
  content: ['typography', 'image', 'carousel', 'camera', 'map', 'divider', 'icon', 'skeleton', 'tree', 'table'],
  progress: ['loading-indicator', 'progress', 'spinner'],
};

/* 组件在哪个组（重复出现在多卡演示的以第一次为准）。 */
export const sectionOf = (slug) => Object.keys(SECTIONS).find((id) => SECTIONS[id].includes(slug)) || 'content';
