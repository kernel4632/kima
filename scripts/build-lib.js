/* Sequential library builds; enforce standalone output before writing acceptance evidence. */
import assert from 'node:assert/strict';
import { build } from 'vite';
import { fileURLToPath } from 'node:url';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { thirdPartyNotices } from './third-party-notices.js';
import { iconFile } from '../src/utils/icon-file.js';

const root = new URL('../', import.meta.url);
const configFile = fileURLToPath(new URL('vite.config.js', root));
const manifest = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
const vueExternals = [...Object.keys(manifest.dependencies), ...Object.keys(manifest.peerDependencies)];
const report = { startedAt: new Date().toISOString(), exitCode: 1, outputs: [] };
const notices = thirdPartyNotices();
await mkdir(new URL('artifacts/', root), { recursive: true });
try {
  for (const mode of ['lib', 'elements', 'react']) {
    await build({ configFile, mode,
      // Preserve engine package boundaries so consumer bundlers can remove unused engines.
      ...(mode === 'lib' ? { build: { cssCodeSplit: true, rolldownOptions: {
        external: vueExternals.map(name => new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:/|$)`)),
        output: { preserveModules: true, preserveModulesRoot: fileURLToPath(new URL('src/', root)), entryFileNames: chunk => chunk.name === 'index' ? 'kima.js' : 'vue/[name].js' },
      } } } : {}),
      ...(mode === 'elements' ? { define: { 'process.env.LOG': 'undefined', 'process.env': '{}' } } : {}),
      plugins: [{ name: 'kima-final-output-invariants', async generateBundle(_, bundle) {
        if (mode !== 'lib') await notices.collect(bundle);
        else {
          // Vite can hash preserved JS and extracted CSS independently. Keep the runtime scope authoritative.
          for (const [fileName, output] of Object.entries(bundle)) {
            if (output.type !== 'asset' || !fileName.endsWith('.css')) continue;
            const match = fileName.match(/^components\/(.+?)\.ce\.vue_vue_type_style_index_\d+_scoped_[a-f0-9]+_lang\.css$/);
            if (!match) continue;
            const componentChunk = bundle[`vue/components/${match[1]}.ce.js`];
            assert.ok(componentChunk?.type === 'chunk', `Missing component JS for CSS scope ${fileName}`);
            const scope = componentChunk.code.match(/__scopeId.{0,40}data-v-([a-f0-9]+)/)?.[1];
            assert.ok(scope, `Cannot determine runtime CSS scope for ${fileName}`);
            output.source = String(output.source).replace(/data-v-[a-f0-9]+/g, `data-v-${scope}`);
          }
          /* 引入组件即自动带上样式：把每个组件分到的 CSS（含 tokens）注入到它的 JS 模块里。
           * 不发布单独的 CSS 文件，宿主无需再手工 import 样式。 */
          const cssAssets = new Map();
          for (const [fileName, output] of Object.entries(bundle)) {
            if (output.type === 'asset' && fileName.endsWith('.css')) cssAssets.set(fileName, String(output.source));
          }
          const tokensCss = cssAssets.get('styles/_tokens.css') || '';
          const collectCss = (chunk, visited = new Set()) => {
            if (!chunk || visited.has(chunk)) return [];
            visited.add(chunk);
            const out = [];
            for (const imported of chunk.imports || []) out.push(...collectCss(bundle[imported], visited));
            for (const cssFile of chunk.viteMetadata?.importedCss || []) {
              const css = cssAssets.get(cssFile);
              if (css) out.push(css);
            }
            return out;
          };
          for (const [fileName, output] of Object.entries(bundle)) {
            if (output.type !== 'chunk' || !/^vue\/components\/.+\.ce\.js$/.test(fileName)) continue;
            const css = [...new Set([tokensCss, ...collectCss(output)].filter(Boolean))].join('\n');
            if (!css) continue;
            const scope = output.code.match(/__scopeId.{0,40}data-v-([a-f0-9]+)/)?.[1] || fileName;
            const inject = `\nif (typeof document !== "undefined") {\n  const id = ${JSON.stringify(`kima-style-${scope}`)};\n  if (!document.getElementById(id)) {\n    const style = document.createElement("style");\n    style.id = id;\n    style.textContent = ${JSON.stringify(css)};\n    document.head.appendChild(style);\n  }\n}\n`;
            output.code += inject;
          }
          // 样式已经内联进 JS，删掉孤立的 CSS 产物，避免包里带无用文件。
          for (const fileName of Object.keys(bundle)) {
            if (bundle[fileName].type === 'asset' && fileName.endsWith('.css')) delete bundle[fileName];
          }
        }
        for (const output of Object.values(bundle)) {
          if (output.type !== 'chunk') continue;
          const bytes = Buffer.byteLength(output.code), gzipBytes = gzipSync(output.code).length;
          report.outputs.push({ mode, fileName: output.fileName, bytes, gzipBytes, imports: output.imports, dynamicImports: output.dynamicImports });
          if (mode === 'elements' && output.isEntry) {
            assert.deepEqual(output.imports, [], `${mode} entry must have no static imports`);
            assert.deepEqual(output.dynamicImports.filter(spec => spec !== output.fileName), [], `${mode} must have no bundled dynamic chunks`);
          }
        }
        if (mode !== 'lib') assert.equal(Object.values(bundle).filter(output => output.type === 'chunk').length, 1, `${mode} must remain a single JS file (icons load from dist/icons/)`);
      } }],
    });
  }
  // 图标按名字写成独立小文件，原生 / React 入口按需加载；Vue 入口走宿主打包器的官方懒加载。
  // 文件名用短横线小写：大小写不敏感的文件系统上 LoginIcon / LogInIcon 不会互相覆盖。
  const icons = await import('@hugeicons/core-free-icons');
  await mkdir(new URL('dist/icons/', root), { recursive: true });
  const names = Object.keys(icons).filter(name => /^[A-Za-z0-9]+Icon$/.test(name) && Array.isArray(icons[name]));
  const files = new Map(names.map(name => [iconFile(name), name]));
  await Promise.all([...files].map(([file, name]) => writeFile(new URL(`dist/icons/${file}.js`, root), `export default ${JSON.stringify(icons[name])};\n`)));
  report.icons = files.size;
  report.bundledLicenses = await notices.write(new URL('dist/THIRD_PARTY_NOTICES.txt', root));
  report.exitCode = 0;
} catch (error) {
  report.failure = error.stack || String(error);
  process.exitCode = 1;
  console.error(error);
} finally {
  report.finishedAt = new Date().toISOString();
  await writeFile(new URL('artifacts/build-lib-result.json', root), JSON.stringify(report, null, 2));
  console.log(`build:lib exit=${report.exitCode}; outputs=${report.outputs.length}`);
}
