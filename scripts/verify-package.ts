/* Check real outputs, SSR, scoped CSS, type declarations and standalone module invariants.
 * 不依赖具体组件：空组件集合与任意组件集合都能校验。 */
import assert from 'node:assert/strict';
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { babelParse } from 'vue/compiler-sfc';
import { createSSRApp, h, type Component } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { collectComponents } from './parse-component.ts';

// 原生元素入口在 Node 里加载时只需要最小的浏览器全局；注册函数本身在没有 customElements 时直接跳过。
const globals = globalThis as Record<string, unknown>;
globals.HTMLElement ??= class {};

const root = new URL('../', import.meta.url);
const report: { startedAt: string; finishedAt?: string; exitCode: number; components: number; checks: string[]; sizes: Record<string, { bytes: number; gzipBytes: number }>; failure?: string } =
  { startedAt: new Date().toISOString(), exitCode: 1, components: 0, checks: [], sizes: {} };
await mkdir(new URL('artifacts/', root), { recursive: true });
function check(name: string, run: () => void) { run(); report.checks.push(name); }
function walk(node: unknown, visit: (node: { type: string; source?: { type: string } }) => void) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { for (const child of node) walk(child, visit); return; }
  visit(node as { type: string });
  for (const [key, child] of Object.entries(node)) if (!['loc', 'start', 'end', 'extra', 'comments', 'tokens'].includes(key)) walk(child, visit);
}
async function files(folder: URL, suffix: string): Promise<string[]> {
  const found: string[] = [];
  for (const entry of await readdir(folder, { withFileTypes: true, recursive: true })) {
    if (entry.isFile() && entry.name.endsWith(suffix)) found.push(`${entry.parentPath}/${entry.name}`.replaceAll('\\', '/'));
  }
  return found;
}

try {
  const manifest = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
  check('Standalone entries are declared side-effectful', () => {
    for (const file of ['./dist/kima-elements.js', './dist/kima-react.js']) assert.ok(manifest.sideEffects.includes(file), `Missing side effect: ${file}`);
  });
  for (const target of Object.values(manifest.exports as Record<string, string | Record<string, string>>).flatMap((value) => (typeof value === 'string' ? [value] : Object.values(value)))) await readFile(new URL(target, root));
  report.checks.push('All declared export targets exist (JS and types)');
  const notices = await readFile(new URL('dist/THIRD_PARTY_NOTICES.txt', root), 'utf8');
  check('Standalone third-party license texts are shipped', () => {
    assert.ok(notices.includes('@vue/'), 'Missing notice: @vue/*');
    assert.match(notices, /Permission is hereby granted/);
  });
  const dist = (file: string) => new URL(`dist/${file}`, root).href;
  const library: Record<string, Component & { styles?: string[]; __scopeId?: string }> & { componentNames: readonly string[] } = await import(dist('kima.js'));
  const { elements }: { elements: Record<string, { styles?: string[] }> } = await import(dist('kima-elements.js'));
  const slugs = (await collectComponents(new URL('src/components/', root))).map(({ name }) => name).sort();
  if (library.componentNames.length) {
    const firstName = library.componentNames[0];
    const html = await renderToString(createSSRApp({ render: () => h(library[firstName]) }));
    check(`SSR render (${firstName})`, () => assert.ok(html.length > 0, 'SSR render produced empty output'));
  }
  for (const file of ['kima.js', 'kima-elements.js', 'kima-react.js']) {
    const content = await readFile(new URL(`dist/${file}`, root));
    report.sizes[file] = { bytes: content.length, gzipBytes: gzipSync(content).length };
  }
  const elementsCode = await readFile(new URL('dist/kima-elements.js', root), 'utf8');
  check('kima-elements.js: AST standalone static/re-export/dynamic imports', () => {
    const ast = babelParse(elementsCode, { sourceType: 'module' });
    walk(ast.program, (node) => {
      assert.ok(!(node.type === 'ImportDeclaration' || ((node.type === 'ExportNamedDeclaration' || node.type === 'ExportAllDeclaration') && node.source)), `kima-elements.js must not statically import another module (${node.type})`);
      if (node.type === 'ImportExpression') assert.notEqual(node.source?.type, 'StringLiteral', 'kima-elements.js must not bundle dynamic chunks');
    });
    assert.doesNotMatch(elementsCode, /\bprocess(?:\.env|\s*\[)/, 'Standalone must not depend on Node process globals');
  });
  check('Export registry parity', () => {
    /* applyKimaTheme 是根入口的主题注入函数（#28），不是组件，parity 排除。 */
    assert.deepEqual([...library.componentNames], Object.keys(library).filter((name) => name !== 'componentNames' && name !== 'applyKimaTheme' && name !== 'applyMotion'));
    assert.equal(library.componentNames.length, Object.keys(elements).length);
  });
  check('Published entries exactly match current source files', () => {
    assert.deepEqual(Object.keys(elements).sort(), slugs.map((slug) => `kima-${slug}`), 'Removed components must not survive in the published registry');
  });
  const reactCode = await readFile(new URL('dist/kima-react.js', root), 'utf8');
  const chunks = await files(new URL('dist/vue/components/', root), '.ce.js');
  const declarations = await readFile(new URL('dist/types/index.d.ts', root), 'utf8');
  for (const slug of slugs) {
    const tag = `kima-${slug}`;
    const name = `Kima${slug.split('-').map((word) => word[0].toUpperCase() + word.slice(1)).join('')}`;
    assert.ok(library[name], `Missing named Vue export ${name}`);
    assert.equal(library[name].styles, undefined, `${name} must use extracted Vue CSS`);
    assert.ok(elements[tag]?.styles?.length, `Missing inline element CSS for ${tag}`);
    const chunkFile = chunks.find((file) => file.endsWith(`/${slug}.ce.js`));
    assert.ok(chunkFile, `Missing Vue component module for ${name}`);
    const chunk = await readFile(chunkFile, 'utf8');
    assert.ok(chunk.includes(library[name].__scopeId!), `Vue component module must carry its scoped CSS (${name})`);
    assert.ok(chunk.includes('kima-style-'), `Vue component module must auto-inject its CSS (${name})`);
    assert.ok(chunk.includes('--kima'), `Vue component module must include design tokens (${name})`);
    assert.ok(reactCode.includes(tag), `React entry missing component ${name}`);
    assert.ok(declarations.includes(name), `Type declarations missing ${name}`);
    report.components++;
  }
  check('Source discovery matches actual exports', () => assert.equal(report.components, library.componentNames.length, 'Build is stale'));
  check('React entry ships no bare CSS import', () => assert.doesNotMatch(reactCode, /import\s+["'][^"']+\.css["']/));
  report.exitCode = 0;
} catch (error) {
  report.failure = (error as Error).stack || String(error);
  process.exitCode = 1;
  console.error(error);
} finally {
  report.finishedAt = new Date().toISOString();
  await writeFile(new URL('artifacts/verify-package-result.json', root), JSON.stringify(report, null, 2));
  console.log(`verify:lib exit=${report.exitCode}; components=${report.components}; checks=${report.checks.length}; sizes=${JSON.stringify(report.sizes)}`);
}
