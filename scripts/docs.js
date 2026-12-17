/* 文档元数据：用 Vue/JS 解析器读取组件属性、事件与插槽，不执行组件代码。
 * vite.config.js 注册 docsPlugin()；虚拟目录由 components/ 自动生成。
 * virtual:kima-demo-icons 只按需导入效果清单里写到的 Hugeicons 图标名。 */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { collectComponents, parseComponentSource } from './parse-component.js';

async function readEntries(watch) {
  const directory = new URL('../src/components/', import.meta.url);
  const entries = [];
  for (const { filename, path, group, name } of await collectComponents(directory)) {
    watch(fileURLToPath(path));
    const source = await readFile(path, 'utf8');
    entries.push({ slug: name, group, ...parseComponentSource(source, filename) });
  }
  return entries;
}

export function docsPlugin() {
  return {
    name: 'kima-docs',
    resolveId(id) {
      if (id === 'virtual:kima-docs') return '\0kima-docs';
      if (id === 'virtual:kima-demo-icons') return '\0kima-demo-icons';
    },
    async load(id) {
      if (id === '\0kima-docs') {
        return `export default ${JSON.stringify(await readEntries((file) => this.addWatchFile(file)))};`;
      }
      if (id === '\0kima-demo-icons') {
        const entries = await readEntries((file) => this.addWatchFile(file));
        const names = [...new Set(entries.flatMap((entry) => entry.variants.flatMap((variant) =>
          Object.values(variant.props).filter((value) => typeof value === 'string' && /^[A-Z][A-Za-z0-9]*Icon$/.test(value)))))];
        return `import { ${names.join(', ')} } from '@hugeicons/core-free-icons';\nexport default { ${names.join(', ')} };`;
      }
    },
  };
}
