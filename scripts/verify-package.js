/* Check real outputs, SSR, scoped CSS and standalone module invariants.
 * 不依赖具体组件：空组件集合与任意组件集合都能校验。 */
import assert from 'node:assert/strict';
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { babelParse } from 'vue/compiler-sfc';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { componentTiers } from '../src/component-tiers.js';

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
function walk(node, visit) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { for (const child of node) walk(child, visit); return; }
  visit(node);
  for (const [key, child] of Object.entries(node)) if (!['loc', 'start', 'end', 'extra', 'comments', 'tokens'].includes(key)) walk(child, visit);
}
try {
  const manifest = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
  check('Both registration entries are declared side-effectful', () => {
    for (const file of ['./dist/kima-elements.js', './dist/kima-elements-core.js']) assert.ok(manifest.sideEffects.includes(file), `Missing side effect: ${file}`);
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
  const { elements: coreElements } = await import('../dist/kima-elements-core.js');
  const sourceFiles = await componentFiles(new URL('src/components/', root));
  const allSlugs = sourceFiles.map(file => file.slice(0, -'.ce.vue'.length)).sort();
  const coreSlugs = allSlugs.filter(slug => componentTiers.core.includes(slug));
  check('Core elements entry only registers core tier', () => {
    assert.deepEqual(Object.keys(coreElements).sort(), coreSlugs.map((slug) => `kima-${slug}`).sort());
    for (const [tag, component] of Object.entries(coreElements)) {
      assert.ok(elements[tag], `core tag missing from full entry: ${tag}`);
      assert.ok(component.styles?.length, `missing inline element CSS for ${tag}`);
    }
  });
  if (library.componentNames.length) {
    const firstName = library.componentNames[0];
    const codeHtml = await renderToString(createSSRApp({ render: () => h(library[firstName]) }));
    check(`SSR render (${firstName})`, () => assert.ok(codeHtml.length > 0, 'SSR render produced empty output'));
  } else {
    report.checks.push('SSR render skipped (no components yet)');
  }
  const css = await readFile(new URL('dist/style.css', root), 'utf8');
  for (const file of ['kima.js', 'kima-elements.js', 'kima-elements-core.js', 'kima-react.js', 'style.css']) {
    const content = await readFile(new URL(`dist/${file}`, root));
    report.sizes[file] = { bytes: content.length, gzipBytes: gzipSync(content).length };
  }
  for (const file of ['kima-elements.js', 'kima-elements-core.js']) {
    const code = await readFile(new URL(`dist/${file}`, root), 'utf8');
    check(`${file}: AST standalone static/re-export/dynamic imports`, () => {
      const ast = babelParse(code, { sourceType: 'module' });
      walk(ast.program, node => {
        assert.ok(!(node.type === 'ImportDeclaration' || node.type === 'ImportExpression' || ((node.type === 'ExportNamedDeclaration' || node.type === 'ExportAllDeclaration') && node.source) || (node.type === 'CallExpression' && node.callee?.type === 'Import')), `${file} must not import another module (${node.type})`);
      });
      assert.doesNotMatch(code, /\bprocess(?:\.env|\s*\[)/, 'Standalone must not depend on Node process globals');
    });
  }
  check('Export registry parity', () => {
    assert.deepEqual(library.componentNames, Object.keys(library).filter(name => name !== 'componentNames'));
    assert.equal(library.componentNames.length, Object.keys(elements).length);
  });
  check('Library CSS must not reset host page', () => {
    assert.doesNotMatch(css, /(?:^|\})\s*(?:html|body|\*)(?:[\s,{.:>])/, 'Library CSS must not reset host page');
  });
  check('Published entries exactly match current source files', () => {
    const tags = allSlugs.map(slug => `kima-${slug}`).sort();
    assert.deepEqual(Object.keys(elements).sort(), tags, 'Removed components must not survive in the published registry');
  });
  for (const slug of allSlugs) {
    const tag = `kima-${slug}`;
    const name = `Kima${slug.split('-').map(word => word[0].toUpperCase() + word.slice(1)).join('')}`;
    assert.ok(library[name], `Missing named Vue export ${name}`);
    assert.equal(library[name].styles, undefined, `${name} must use extracted Vue CSS`);
    assert.ok(elements[tag]?.styles?.length, `Missing inline element CSS for ${tag}`);
    assert.ok(css.includes(library[name].__scopeId), `Missing scoped Vue CSS for ${name}`);
    report.components++;
  }
  check('Source discovery matches actual exports', () => assert.equal(report.components, library.componentNames.length, 'Build is stale'));
  for (const slug of [...allSlugs, 'core']) {
    const entry = new URL(`dist/styles/${slug}.css`, root);
    const imports = [...(await readFile(entry, 'utf8')).matchAll(/@import "([^"]+)";/g)].map(match => match[1]);
    assert.ok(imports.includes('_tokens.css'), `Missing tokens: ${slug}`);
    assert.equal(imports.length, new Set(imports).size, `Duplicate CSS dependency: ${slug}`);
    const contents = await Promise.all(imports.map(file => readFile(new URL(file, entry), 'utf8')));
    assert.ok(contents.every(content => content.length > 0));
    if (slug !== 'core') assert.ok(contents.join('\n').includes(elements[`kima-${slug}`].__scopeId), `Missing own scoped CSS: ${slug}`);
  }
  report.checks.push('All component CSS entries resolve tokens, transitive styles and runtime scope IDs');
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
