/* Check real outputs, SSR, scoped CSS and standalone module invariants.
 * 不依赖具体组件：空组件集合与任意组件集合都能校验。 */
import assert from 'node:assert/strict';
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { babelParse } from 'vue/compiler-sfc';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';

if (typeof globalThis.HTMLElement === "undefined") {
  class HTMLElementShim extends class {} {}
  globalThis.HTMLElement = HTMLElementShim;
}
if (typeof globalThis.document === "undefined") {
  globalThis.document = {
    createElement: () => ({
      attachShadow: () => ({ append: () => {}, appendChild: () => ({}), host: {} }),
      setAttribute: () => {},
      set innerHTML(v) {},
      classList: { add: () => {} },
    }),
    createTextNode: () => ({}),
    addEventListener: () => {},
    adoptedStyleSheets: [],
    createTreeWalker: () => ({ nextNode: () => null, currentNode: null }),
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    createComment: () => ({}),
    currentScript: null,
    body: { append: () => {}, appendChild: () => ({}), classList: { add: () => {} } },
    head: { append: () => {}, appendChild: () => ({}), classList: { add: () => {} } },
    documentElement: { append: () => {}, appendChild: () => ({}), classList: { add: () => {} }, setAttribute: () => {} },
  };
}

const root = new URL('../', import.meta.url);
const report = { startedAt: new Date().toISOString(), exitCode: 1, components: 0, checks: [], sizes: {} };
await mkdir(new URL('artifacts/', root), { recursive: true });
function check(name, run) { run(); report.checks.push(name); }
async function componentFiles(folder) {
  const files = [];
  let entries = [];
  try { entries = await readdir(folder, { withFileTypes: true }); } catch { return files; }
  for (const entry of entries) {
    const path = new URL(entry.name + (entry.isDirectory() ? '/' : ''), folder);
    if (entry.isDirectory()) files.push(...await componentFiles(path));
    else if (entry.name.endsWith('.ce.vue')) files.push(entry.name);
  }
  return files;
}
async function distChunks(folder) {
  const files = [];
  let entries = [];
  try { entries = await readdir(folder, { withFileTypes: true }); } catch { return files; }
  for (const entry of entries) {
    const path = new URL(entry.name + (entry.isDirectory() ? '/' : ''), folder);
    if (entry.isDirectory()) files.push(...await distChunks(path));
    else if (entry.name.endsWith('.js')) files.push(fileURLToPath(path));
  }
  return files;
}
function walk(node, visit) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { for (const child of node) walk(child, visit); return; }
  visit(node);
  for (const [key, child] of Object.entries(node)) if (!['loc', 'start', 'end', 'extra', 'comments', 'tokens'].includes(key)) walk(child, visit);
}
try {
  const manifest = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
  check('Standalone entries are declared side-effectful', () => {
    for (const file of ['./dist/kima-elements.js', './dist/kima-react.js']) assert.ok(manifest.sideEffects.includes(file), `Missing side effect: ${file}`);
  });
  check('No separate CSS exports remain', () => {
    assert.ok(!manifest.exports['./style.css'], 'style.css export should be removed');
    assert.ok(!manifest.exports['./styles/*.css'], 'styles/*.css export should be removed');
  });
  for (const target of Object.values(manifest.exports).flatMap(value => typeof value === 'string' ? [value] : Object.values(value)).filter(target => !target.includes('*'))) await readFile(new URL(target, root));
  report.checks.push('All declared export targets exist');
  const notices = await readFile(new URL('dist/THIRD_PARTY_NOTICES.txt', root), 'utf8');
  check('Standalone third-party license texts are shipped', () => {
    assert.ok(notices.includes('@vue/'), 'Missing notice: @vue/*');
    assert.match(notices, /Permission is hereby granted/);
  });
  const library = await import('../dist/kima.js');
  const { elements } = await import('../dist/kima-elements.js');
  const sourceFiles = await componentFiles(new URL('src/components/', root));
  const allSlugs = sourceFiles.map(file => file.slice(0, -'.ce.vue'.length)).sort();
  if (library.componentNames.length) {
    const firstName = library.componentNames[0];
    const codeHtml = await renderToString(createSSRApp({ render: () => h(library[firstName]) }));
    check(`SSR render (${firstName})`, () => assert.ok(codeHtml.length > 0, 'SSR render produced empty output'));
  } else {
    report.checks.push('SSR render skipped (no components yet)');
  }
  for (const file of ['kima.js', 'kima-elements.js', 'kima-react.js']) {
    const content = await readFile(new URL(`dist/${file}`, root));
    report.sizes[file] = { bytes: content.length, gzipBytes: gzipSync(content).length };
  }
  const elementsCode = await readFile(new URL('dist/kima-elements.js', root), 'utf8');
  check('kima-elements.js: no static imports; icons load from ./icons/ at runtime', () => {
    const ast = babelParse(elementsCode, { sourceType: 'module' });
    walk(ast.program, node => {
      assert.ok(!(node.type === 'ImportDeclaration' || ((node.type === 'ExportNamedDeclaration' || node.type === 'ExportAllDeclaration') && node.source)), `kima-elements.js must not statically import another module (${node.type})`);
      if (node.type === 'ImportExpression') assert.notEqual(node.source.type, 'StringLiteral', 'kima-elements.js must not bundle dynamic chunks');
    });
    assert.doesNotMatch(elementsCode, /\bprocess(?:\.env|\s*\[)/, 'Standalone must not depend on Node process globals');
  });
  const iconFile = await readFile(new URL('dist/icons/search01-icon.js', root), 'utf8');
  check('Icon files are published per name', () => assert.match(iconFile, /^export default \[/));
  check('Export registry parity', () => {
    assert.deepEqual(library.componentNames, Object.keys(library).filter(name => name !== 'componentNames'));
    assert.equal(library.componentNames.length, Object.keys(elements).length);
  });
  check('Published entries exactly match current source files', () => {
    const tags = allSlugs.map(slug => `kima-${slug}`).sort();
    assert.deepEqual(Object.keys(elements).sort(), tags, 'Removed components must not survive in the published registry');
  });
  const reactCode = await readFile(new URL('dist/kima-react.js', root), 'utf8');
  for (const slug of allSlugs) {
    const tag = `kima-${slug}`;
    const name = `Kima${slug.split('-').map(word => word[0].toUpperCase() + word.slice(1)).join('')}`;
    assert.ok(library[name], `Missing named Vue export ${name}`);
    assert.equal(library[name].styles, undefined, `${name} must use extracted Vue CSS`);
    assert.ok(elements[tag]?.styles?.length, `Missing inline element CSS for ${tag}`);
    const chunkFile = new URL(`dist/vue/components/${slug}.ce.js`, root);
    let chunk = '';
    try { chunk = await readFile(chunkFile, 'utf8'); } catch {}
    if (!chunk) {
      // 组件可能在分类子目录里：dist/vue/components/<group>/<slug>.ce.js
      for (const candidate of await distChunks(new URL('dist/vue/components/', root))) {
        if (candidate.endsWith(`/${slug}.ce.js`) || candidate.endsWith(`\\${slug}.ce.js`)) { chunk = await readFile(candidate, 'utf8'); break; }
      }
    }
    if (chunk) {
      const scope = library[name].__scopeId;
      assert.ok(chunk.includes(scope), `Vue component module must carry its scoped CSS (${name})`);
      assert.ok(chunk.includes('kima-style-'), `Vue component module must auto-inject its CSS (${name})`);
      assert.ok(chunk.includes('--kima') || chunk.includes(':root'), `Vue component module must include design tokens (${name})`);
    }
    assert.ok(reactCode.includes(`kima-${slug}`), `React entry missing component ${name}`);
    report.components++;
  }
  check('Source discovery matches actual exports', () => assert.equal(report.components, library.componentNames.length, 'Build is stale'));
  check('React entry ships no bare CSS import', () => {
    assert.doesNotMatch(reactCode, /import\s+["'][^"']+\.css["']/);
  });
  report.exitCode = 0;
} catch (error) {
  report.failure = error.stack || String(error);
  process.exitCode = 1;
  console.error(error);
} finally {
  report.finishedAt = new Date().toISOString();
  await writeFile(new URL('artifacts/verify-package-result.json', root), JSON.stringify(report, null, 2));
  console.log(`verify:lib exit=${report.exitCode}; components=${report.components}; checks=${report.checks.length}; sizes=${JSON.stringify(report.sizes)}`);
}
