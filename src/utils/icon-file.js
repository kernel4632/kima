/* 图标名 → 发布文件名：Search01Icon → search01-icon。构建与运行时共用同一规则。 */
export const iconFile = (name) => name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").replace(/([A-Z])([A-Z][a-z])/g, "$1-$2").toLowerCase();
