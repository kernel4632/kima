/* 原生 / React 入口的图标懒加载：图标按名字放在 dist/icons/<短横线名>.js，用到哪个才下载哪个。
 * 构建时把 @hugeicons/core-free-icons/loader 指向这里，主文件不内嵌六千个图标的导入表。 */
import { iconFile } from "./icon-file.js";

const cache = new Map();
// 不能写成 new URL(`./icons/${...}`, import.meta.url)：打包器会把它当成静态资源模板改写掉。
const base = new URL("./icons/", import.meta.url).href;

export function loadIcon(name) {
  if (!/^[A-Za-z0-9]+Icon$/.test(name)) return Promise.reject(new Error(`Invalid icon name: ${name}`));
  if (!cache.has(name)) {
    cache.set(name, import(/* @vite-ignore */ `${base}${iconFile(name)}.js`).then((module) => module.default));
  }
  return cache.get(name);
}
