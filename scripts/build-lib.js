/* Sequential library builds; enforce standalone output before writing acceptance evidence. */
import assert from 'node:assert/strict';
import { build } from 'vite';
import { fileURLToPath } from 'node:url';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { thirdPartyNotices } from './third-party-notices.js';
import { emitComponentStyles } from './component-styles.js';

const root = new URL('../', import.meta.url);
const configFile = fileURLToPath(new URL('vite.config.js', root));
const manifest = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
const vueExternals = [...Object.keys(manifest.dependencies), ...Object.keys(manifest.peerDependencies)];
const report = { startedAt: new Date().toISOString(), exitCode: 1, outputs: [] };
const notices = thirdPartyNotices();
await mkdir(new URL('artifacts/', root), { recursive: true });
try {
  for (const mode of ['lib', 'elements', 'elements-core', 'react']) {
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
          report.componentStyles = emitComponentStyles(bundle, asset => this.emitFile(asset));
          /* 引入组件即自动带上样式：把每个组件分到的 CSS（含 tokens）注入到它的 JS 模块里。
           * 保留 styles/*.css 与 style.css 供只想用静态 CSS 的宿主选择。 */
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
        }
        for (const output of Object.values(bundle)) {
          if (output.type !== 'chunk') continue;
          const bytes = Buffer.byteLength(output.code), gzipBytes = gzipSync(output.code).length;
          report.outputs.push({ mode, fileName: output.fileName, bytes, gzipBytes, imports: output.imports, dynamicImports: output.dynamicImports });
          if (mode === 'elements' || mode === 'elements-core') {
            assert.deepEqual(output.imports, [], `${mode} must have no external/static imports`);
            /* 动态 import 断言：inlineDynamicImports 提升后 rolldown 记「自引用」（= 产物文件名）。
             * 自引用 = 模块已内联同步化（switch 的 @m3e 守卫式注册），不是真懒加载，放行。
             * 其余任何 dynamic 残留（真懒分包）仍然违规。 */
            assert.deepEqual(output.dynamicImports.filter(spec => spec !== output.fileName), [], `${mode} must have no browser runtime dynamic imports`);
          }
          if (mode === 'elements') console.warn(`SIZE WARNING: /elements eagerly includes ALL components and engines: ${bytes} bytes (${(bytes / 1e6).toFixed(2)} MB); gzip ${gzipBytes} bytes. Vue named imports support tree shaking.`);
          if (mode === 'elements-core') console.log(`/elements/core: ${bytes} bytes (${(bytes / 1e6).toFixed(2)} MB); gzip ${gzipBytes} bytes.`);
        }
        if (mode === 'elements' || mode === 'elements-core') assert.equal(Object.values(bundle).filter(output => output.type === 'chunk').length, 1, `${mode} must remain a single standalone JS file`);
      } }],
    });
  }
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
