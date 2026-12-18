/* 文档元数据：用 Vue/TS 解析器读取组件属性、事件与插槽，不执行组件代码。
 * vite.config.ts 注册 docsPlugin()；虚拟目录由 components/ 自动生成。 */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { collectComponents, parseComponentSource } from './parse-component.ts';

export function docsPlugin(): Plugin {
  return {
    name: 'kima-docs',
    resolveId(id) { if (id === 'virtual:kima-docs') return '\0kima-docs'; },
    async load(id) {
      if (id !== '\0kima-docs') return;
      const directory = new URL('../src/components/', import.meta.url);
      const entries = [];
      for (const { filename, path, group, name } of await collectComponents(directory)) {
        this.addWatchFile(fileURLToPath(path));
        entries.push({ slug: name, group, ...parseComponentSource(await readFile(path, 'utf8'), filename) });
      }
      return `export default ${JSON.stringify(entries)};`;
    },
  };
}
