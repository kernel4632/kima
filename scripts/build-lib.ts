/* Sequential library builds; enforce standalone output before writing acceptance evidence. */
import assert from 'node:assert/strict';
import { build } from 'vite';
import { fileURLToPath } from 'node:url';
import { mkdir, writeFile, readFile, readdir, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import type { OutputBundle, OutputChunk } from 'rolldown';
import { thirdPartyNotices, type LicenseEntry } from './third-party-notices.ts';

type Mode = 'lib' | 'elements' | 'react';
type ChunkWithCss = OutputChunk & { viteMetadata?: { importedCss: Set<string> } };

const root = new URL('../', import.meta.url);
const configFile = fileURLToPath(new URL('vite.config.ts', root));
const manifest = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
const vueExternals: string[] = [...Object.keys(manifest.dependencies), ...Object.keys(manifest.peerDependencies)];
const report: {
  startedAt: string;
  finishedAt?: string;
  exitCode: number;
  outputs: { mode: Mode; fileName: string; bytes: number; gzipBytes: number; imports: string[]; dynamicImports: string[] }[];
  bundledLicenses?: LicenseEntry[];
  failure?: string;
} = { startedAt: new Date().toISOString(), exitCode: 1, outputs: [] };
const notices = thirdPartyNotices();
const escape = (name: string) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* 引入组件即自动带上样式：把每个组件分到的 CSS（含 tokens）注入到它的 JS 模块里。
 * 不发布单独的 CSS 文件，宿主无需再手工 import 样式。 */
function inlineComponentCss(bundle: OutputBundle) {
  // Vite can hash preserved JS and extracted CSS independently. Keep the runtime scope authoritative.
  for (const [fileName, output] of Object.entries(bundle)) {
    if (output.type !== 'asset' || !fileName.endsWith('.css')) continue;
    const match = fileName.match(/^components\/(.+?)\.ce\.vue_vue_type_style_index_\d+_scoped_[a-f0-9]+_lang(?:\.scss)?\.css$/);
    if (!match) continue;
    const componentChunk = bundle[`vue/components/${match[1]}.ce.js`];
    assert.ok(componentChunk?.type === 'chunk', `Missing component JS for CSS scope ${fileName}`);
    const scope = componentChunk.code.match(/__scopeId.{0,40}data-v-([a-f0-9]+)/)?.[1];
    assert.ok(scope, `Cannot determine runtime CSS scope for ${fileName}`);
    output.source = String(output.source).replace(/data-v-[a-f0-9]+/g, `data-v-${scope}`);
  }
  const cssAssets = new Map<string, string>();
  for (const [fileName, output] of Object.entries(bundle)) {
    if (output.type === 'asset' && fileName.endsWith('.css')) cssAssets.set(fileName, String(output.source));
  }
  const tokensCss = cssAssets.get('styles/_tokens.css') || '';
  const collectCss = (chunk: ChunkWithCss | undefined, visited = new Set<ChunkWithCss>()): string[] => {
    if (!chunk || visited.has(chunk)) return [];
    visited.add(chunk);
    const nested = chunk.imports.flatMap((imported) => collectCss(bundle[imported] as ChunkWithCss, visited));
    const own = [...(chunk.viteMetadata?.importedCss ?? [])].map((cssFile) => cssAssets.get(cssFile)).filter((css): css is string => Boolean(css));
    return [...nested, ...own];
  };
  for (const [fileName, output] of Object.entries(bundle)) {
    if (output.type !== 'chunk' || !/^vue\/components\/.+\.ce\.js$/.test(fileName)) continue;
    const css = [...new Set([tokensCss, ...collectCss(output as ChunkWithCss)].filter(Boolean))].join('\n');
    if (!css) continue;
    const scope = output.code.match(/__scopeId.{0,40}data-v-([a-f0-9]+)/)?.[1] || fileName;
    output.code += `\nif (typeof document !== "undefined") {\n  const id = ${JSON.stringify(`kima-style-${scope}`)};\n  if (!document.getElementById(id)) {\n    const style = document.createElement("style");\n    style.id = id;\n    style.textContent = ${JSON.stringify(css)};\n    document.head.appendChild(style);\n  }\n}\n`;
  }
  // 样式已经内联进 JS，删掉孤立的 CSS 产物，避免包里带无用文件。
  for (const fileName of Object.keys(bundle)) {
    if (bundle[fileName].type === 'asset' && fileName.endsWith('.css')) delete bundle[fileName];
  }
}

/* 类型声明：vue-tsc 按源码生成 dist/types/，再把源码里的导入路径改成发布后能解析的写法。
 * `./x.ts` → `./x.js`；`./x.ce.vue` → `./x.ce.vue.js`（TS 会找到同名的 .ce.vue.d.ts）；样式导入在类型里没有意义，删掉。 */
async function emitDeclarations() {
  const out = new URL('dist/types/', root);
  await rm(out, { recursive: true, force: true });
  execFileSync(process.execPath, [fileURLToPath(new URL('node_modules/vue-tsc/bin/vue-tsc.js', root)), '-p', 'tsconfig.build.json'], { cwd: fileURLToPath(root), stdio: 'inherit' });
  for (const entry of await readdir(out, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.d.ts')) continue;
    const file = join(entry.parentPath, entry.name);
    const source = await readFile(file, 'utf8');
    const fixed = source
      .replace(/^import "[^"]+\.s?css";\n/gm, '')
      .replace(/(["'])(\.{1,2}\/[^"']+)\.ts\1/g, '$1$2.js$1')
      .replace(/(["'])(\.{1,2}\/[^"']+\.vue)\1/g, '$1$2.js$1');
    if (fixed !== source) await writeFile(file, fixed);
  }
  for (const entry of await readdir(out, { recursive: true, withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith('.vue.d.ts')) await rename(join(entry.parentPath, entry.name), join(entry.parentPath, entry.name.replace(/\.vue\.d\.ts$/, '.vue.js.d.ts')));
  }
}

await mkdir(new URL('artifacts/', root), { recursive: true });
try {
  for (const mode of ['lib', 'elements', 'react'] as const) {
    await build({
      configFile,
      mode,
      // Preserve engine package boundaries so consumer bundlers can remove unused engines.
      ...(mode === 'lib' ? { build: { cssCodeSplit: true, rolldownOptions: {
        external: vueExternals.map((name) => new RegExp(`^${escape(name)}(?:/|$)`)),
        output: { preserveModules: true, preserveModulesRoot: fileURLToPath(new URL('src/', root)), entryFileNames: (chunk) => (chunk.name === 'index' ? 'kima.js' : 'vue/[name].js') },
      } } } : {}),
      ...(mode === 'elements' ? { define: { 'process.env.LOG': 'undefined', 'process.env': '{}' } } : {}),
      plugins: [{ name: 'kima-final-output-invariants', async generateBundle(_, bundle) {
        if (mode === 'lib') inlineComponentCss(bundle);
        else await notices.collect(bundle);
        for (const output of Object.values(bundle)) {
          if (output.type !== 'chunk') continue;
          report.outputs.push({ mode, fileName: output.fileName, bytes: Buffer.byteLength(output.code), gzipBytes: gzipSync(output.code).length, imports: output.imports, dynamicImports: output.dynamicImports });
          if (mode === 'elements' && output.isEntry) {
            assert.deepEqual(output.imports, [], `${mode} entry must have no static imports`);
            assert.deepEqual(output.dynamicImports.filter((spec) => spec !== output.fileName), [], `${mode} must have no bundled dynamic chunks`);
          }
        }
        if (mode !== 'lib') assert.equal(Object.values(bundle).filter((output) => output.type === 'chunk').length, 1, `${mode} must remain a single JS file`);
      } }],
    });
  }
  report.bundledLicenses = await notices.write(new URL('dist/THIRD_PARTY_NOTICES.txt', root));
  await emitDeclarations();
  report.exitCode = 0;
} catch (error) {
  report.failure = (error as Error).stack || String(error);
  process.exitCode = 1;
  console.error(error);
} finally {
  report.finishedAt = new Date().toISOString();
  await writeFile(new URL('artifacts/build-lib-result.json', root), JSON.stringify(report, null, 2));
  console.log(`build:lib exit=${report.exitCode}; outputs=${report.outputs.length}`);
}
