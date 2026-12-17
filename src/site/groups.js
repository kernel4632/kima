/* 分类只认 src/components/ 下的文件夹名；这里只负责显示名与排序，不维护组件名单。
 * 文件夹没登记时直接用文件夹名当标题，排在已知分类之后。 */
export const GROUP_LABELS = {
  actions: { label: "操作", en: "Actions" },
  navigation: { label: "导航", en: "Navigation" },
  containment: { label: "容器", en: "Containment" },
  inputs: { label: "输入", en: "Inputs" },
  content: { label: "内容", en: "Content" },
  progress: { label: "进度", en: "Progress" },
};

export function groupMeta(id) {
  const known = GROUP_LABELS[id];
  if (known) return { id, ...known };
  return { id, label: id, en: "" };
}
