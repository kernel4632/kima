/* 组件目录：属性、事件和示例由构建时读取组件源码生成。
 * 新增 components/*.ce.vue 自动出现；分组取自 groups.js 的六分类。 */
import metadata from 'virtual:kima-docs';
import { tierOf } from '../component-tiers.js';
import { sectionOf } from './groups.js';
const sources = import.meta.glob('../components/**/*.ce.vue', { query: '?raw', import: 'default' });
const sourcesBySlug = Object.fromEntries(Object.entries(sources).map(([path, load]) => [path.slice(path.lastIndexOf('/') + 1, -'.ce.vue'.length), load]));
const labels = {
};
export const catalog = metadata.map((item) => ({
  ...item,
  name: item.slug.split('-').map((word) => word[0].toUpperCase() + word.slice(1)).join(''),
  tier: tierOf(item.slug) || 'extras',
  label: labels[item.slug] || item.slug,
  group: sectionOf(item.slug),
  loadSource: sourcesBySlug[item.slug],
})).sort((a, b) => a.slug.localeCompare(b.slug));
