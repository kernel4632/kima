/* 分类只认 src/components/ 下的文件夹名；这里只负责显示名、图标与排序，不维护组件名单。
 * 还没定分类：组件直接放 src/components/ 就是“未分类”，之后建文件夹即自动分类。
 * 文件夹没登记时直接用文件夹名当标题，排在已知分类之后。 */
export interface GroupMeta {
  id: string;
  label: string;
  en: string;
  /** 分类图标（导航栏的目的地图标）：「图标库:图标名」。 */
  icon: string;
}

export const GROUP_LABELS: Record<string, Omit<GroupMeta, "id">> = {
  effects: { label: "效果", en: "Effects", icon: "hugeicons:grid" },
};

/* 没登记图标的分类用这个兜底（网格 = 通用「一组东西」）。 */
const DEFAULT_GROUP_ICON = "hugeicons:grid";

export function groupMeta(id: string): GroupMeta {
  if (!id) return { id: "", label: "未分类", en: "", icon: DEFAULT_GROUP_ICON };
  const meta = GROUP_LABELS[id];
  return { id, label: meta?.label ?? id, en: meta?.en ?? "", icon: meta?.icon ?? DEFAULT_GROUP_ICON };
}
