/* 文档元数据：用 Vue/TS 解析器读取组件属性、事件与插槽，不执行组件代码。
 * vite.config.ts 注册 docsPlugin()；虚拟目录由 components/ 自动生成。 */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { collectComponents, parseComponentSource } from './parse-component.ts';

export function docsPlugin(): Plugin {
  return {
    name: 'kima-docs',
    /* 虚拟模块只认「上次扫描见过的文件」：新增或删除组件时 watched 列表里没有任何文件变化，
     * 它就不会失效，首页也就看不到新组件。这里监听组件目录的增删，直接整页刷新，
     * 刷新时 load() 会重扫目录，新组件当场进清单。 */
    configureServer(server) {
      const directory = fileURLToPath(new URL('../src/components/', import.meta.url));
      server.watcher.add(directory);
      /* 增删组件时先作废虚拟模块的缓存 transform，再整页刷新：
       * 只刷新的话浏览器拿到的还是服务器缓存里的旧清单。 */
      const refresh = () => {
        const mod = server.moduleGraph.getModuleById('\0kima-docs');
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      };
      const isComponent = (file: string) => file.endsWith('.ce.vue');
      server.watcher.on('add', (file) => { if (isComponent(file)) refresh(); });
      server.watcher.on('unlink', (file) => { if (isComponent(file)) refresh(); });
    },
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
