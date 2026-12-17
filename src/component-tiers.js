/* 组件分档：唯一来源。新增 .ce.vue 必须在这里选一档，否则构建失败。 */
export const componentTiers = {
  core: [],
  extras: [],
  experimental: [],
};

export const tierMeta = {
  core: { label: "核心", hint: "默认注册，逐页审查" },
  extras: { label: "扩展", hint: "按需注册，标准水位" },
  experimental: { label: "实验", hint: "装饰与长尾，低水位" },
};

const tierByComponent = new Map(
  Object.entries(componentTiers).flatMap(([tier, slugs]) => slugs.map((slug) => [slug, tier])),
);

export function tierOf(slug) {
  return tierByComponent.get(slug) || "experimental";
}

