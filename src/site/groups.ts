/* 分类只认 src/components/ 下的文件夹名；这里只负责显示名与排序，不维护组件名单。
 * 还没定分类：组件直接放 src/components/ 就是“未分类”，之后建文件夹即自动分类。
 * 文件夹没登记时直接用文件夹名当标题，排在已知分类之后。 */
export interface GroupMeta {
  id: string;
  label: string;
  en: string;
}

export const GROUP_LABELS: Record<string, Omit<GroupMeta, "id">> = {
  effects: { label: "效果", en: "Effects" },
};

export function groupMeta(id: string): GroupMeta {
  if (!id) return { id: "", label: "未分类", en: "" };
  return { id, ...(GROUP_LABELS[id] ?? { label: id, en: "" }) };
}
