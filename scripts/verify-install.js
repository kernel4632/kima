/* Actual tarball acceptance: isolated production consumers, served only by node:http.
 * 不依赖具体组件：按当前组件目录自动生成 Vue / 原生 / React 消费者，并验证真实安装。
 */
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { chromium } from '@playwright/test';
import { componentTiers } from '../src/component-tiers.js';
import { collectComponents, parseComponentSource } from './parse-component.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const artifacts = join(root, 'artifacts');
const report = { startedAt: new Date().toISOString(), exitCode: 1, tests: [], builds: {}, errors: [] };
let consumer, browser, server, page;
function npm(args, cwd = root) {
  try {
    return execFileSync(process.platform === 'win32' ? 'cmd.exe' : 'npm', process.platform === 'win32' ? ['/d', '/s', '/c', 'npm', ...args] : args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (error) {
    console.error(error.stdout?.toString(), error.stderr?.toString());
    throw error;
  }
}
async function test(name, run) {
  const start = Date.now();
  try { await run(); report.tests.push({ name, status: 'passed', durationMs: Date.now() - start }); console.log(`PASS ${name}`); }
  catch (error) { report.tests.push({ name, status: 'failed', error: error.stack }); throw error; }
}
async function componentFiles(folder) {
  const files = [];
  const entries = await readdirSafe(folder);
  for (const entry of entries) {
    if (entry.isDirectory()) files.push(...await componentFiles(join(folder, entry.name)));
    else if (entry.name.endsWith('.ce.vue')) files.push(entry.name);
  }
  return files;
}
async function readdirSafe(folder) {
  try { const { readdir } = await import('node:fs/promises'); return await readdir(folder, { withFileTypes: true }); }
  catch { return []; }
}
const documentShell = (body, script) => `<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="data:,"></head><body>${body}<script type="module" src="${script}"></script></body></html>`;

try {
  await mkdir(artifacts, { recursive: true });
  const packed = JSON.parse(npm(['pack', '--ignore-scripts', '--json', '--pack-destination', 'artifacts']))[0];
  const tarball = resolve(artifacts, packed.filename);
  report.tarball = { filename: packed.filename, bytes: packed.size, unpackedBytes: packed.unpackedSize, integrity: packed.integrity };
  const files = packed.files.map(file => file.path);
  for (const file of ['dist/kima.js', 'dist/kima-elements.js', 'dist/kima-elements-core.js', 'dist/kima-react.js', 'dist/style.css', 'dist/THIRD_PARTY_NOTICES.txt', 'README.md', 'LICENSE']) assert.ok(files.includes(file), `缺少发布文件 ${file}`);
  assert.ok(files.every(file => file.startsWith('dist/') || ['package.json', 'README.md', 'LICENSE'].includes(file)), '不应打包源码、测试或站点资产');
  consumer = await mkdtemp(join(tmpdir(), 'kima-consumer-'));
  report.isolatedDirectory = consumer;
  await writeFile(join(consumer, 'package.json'), JSON.stringify({ private: true, type: 'module' }));
  console.log(`Installing ${packed.filename} into isolated consumer...`);
  const installLog = npm(['install', '--ignore-scripts', '--no-audit', '--no-fund', '--registry=https://registry.npmjs.org', tarball, 'vue@^3.5.42', 'vite@^8.3.5', 'react@^19', 'react-dom@^19'], consumer);
  await writeFile(join(artifacts, 'verify-install-npm.log'), installLog);

  const componentList = await collectComponents(new URL('../src/components/', import.meta.url));
  const parsed = [];
  for (const entry of componentList) {
    const source = await readFile(entry.path, 'utf8');
    parsed.push({ slug: entry.name, ...parseComponentSource(source, entry.filename) });
  }
  parsed.sort((a, b) => a.slug.localeCompare(b.slug));
  const slugs = parsed.map(item => item.slug);
  const vueExports = slugs.map(slug => `Kima${slug.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join('')}`);
  const coreSlugs = slugs.filter(slug => componentTiers.core.includes(slug));
  await writeFile(join(consumer, 'index.html'), documentShell('<div id="app"></div>', '/vue.js'));
  await writeFile(join(consumer, 'vue.js'), `import {createApp,h} from 'vue';
import {${vueExports.join(',')}} from '@kernel4632/kima';
createApp({render:()=>h('main',[${vueExports.map(name => `h(${name})`).join(',')}])}).mount('#app');`);
  await writeFile(join(consumer, 'native.html'), documentShell('<div id="native">' + slugs.map(slug => `<kima-${slug}></kima-${slug}>`).join('') + '</div>', '/native.js'));
  await writeFile(join(consumer, 'native.js'), `import '@kernel4632/kima/elements';`);
  await writeFile(join(consumer, 'core.html'), documentShell('<div id="core">' + coreSlugs.map(slug => `<kima-${slug}></kima-${slug}>`).join('') + '</div>', '/core.js'));
  await writeFile(join(consumer, 'core.js'), `import '@kernel4632/kima/elements/core';`);
  await writeFile(join(consumer, 'react.html'), documentShell('<div id="app"></div>', '/react.js'));
  const reactProps = parsed.map((item) => {
    const events = {};
    for (const event of item.events) {
      const key = 'on' + event.replace(/[-:](\w)/g, (_, c) => c.toUpperCase()).replace(/^./, (c) => c.toUpperCase());
      events[key] = true;
    }
    const slots = item.slots.filter(name => name !== 'default');
    return `createElement(${vueExports[slugs.indexOf(item.slug)]}, {key:'${item.slug}', ${events[Object.keys(events)[0]] ? `'${Object.keys(events)[0]}': (...args) => { window.__events = window.__events || {}; window.__events['${item.slug}'] = args.length; },` : ''}${slots.length ? `slots: {${slots.map(name => `${name}: createElement('span', null, 'slot-${name}')`).join(',')}},` : ''}${item.slots.includes('default') ? "'default': 'slot-default'," : ''}})` ;
  });
  await writeFile(join(consumer, 'react.js'), `import {createElement} from 'react';
import {createRoot} from 'react-dom/client';
import {${vueExports.join(',')}} from '@kernel4632/kima/react';
createRoot(document.getElementById('app')).render(createElement('main', null, [${reactProps.join(',')}]));`);
  await writeFile(join(consumer, 'build.mjs'), `import {build} from 'vite';
const reports={};
for(const [name,input] of Object.entries({production:'index.html',native:'native.html',core:'core.html',react:'react.html'})){
  await build({configFile:false,base:'./',logLevel:'warn',build:{outDir:'dist/'+name,rollupOptions:{input}},plugins:[{name:'evidence',generateBundle(_,bundle){reports[name]=Object.values(bundle).filter(v=>v.type==='chunk').map(chunk=>({fileName:chunk.fileName,bytes:Buffer.byteLength(chunk.code),imports:chunk.imports,dynamicImports:chunk.dynamicImports}));}}]});
}
await import('node:fs').then(fs=>fs.writeFileSync('consumer-builds.json',JSON.stringify(reports,null,2)));`);
  const buildLog = execFileSync(process.execPath, ['build.mjs'], { cwd: consumer, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  await writeFile(join(artifacts, 'verify-install-consumer-build.log'), buildLog);
  const metadata = JSON.parse(await readFile(join(consumer, 'consumer-builds.json'), 'utf8'));
  for (const [name, chunks] of Object.entries(metadata)) report.builds[name] = { jsBytes: chunks.reduce((sum, chunk) => sum + chunk.bytes, 0), chunks: chunks.length };

  server = createServer(async (request, response) => {
    const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = resolve(consumer, 'dist', `.${path === '/' ? '/index.html' : path}`);
    try {
      assert.ok(file.startsWith(resolve(consumer, 'dist') + sep));
      const content = await readFile(file);
      response.setHeader('Content-Type', { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css' }[extname(file)] || 'application/octet-stream');
      response.end(content);
    } catch { response.writeHead(404); response.end(); }
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on('pageerror', error => report.errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()); });

  await test('Vue consumer mounts all current components', async () => {
    await page.goto(origin + '/production/index.html');
    await page.waitForSelector('main', { state: 'attached' });
    if (slugs.length) {
      const rendered = await page.evaluate(() => document.querySelector('main').children.length);
      assert.ok(rendered >= slugs.length, `Vue mount rendered ${rendered} of ${slugs.length} components`);
      const injected = await page.evaluate(() => document.querySelectorAll('style[id^="kima-style-"]').length);
      assert.ok(injected >= slugs.length, `Vue import must auto-inject component styles (${injected}/${slugs.length})`);
    }
  });
  await test('Native elements consumer registers all current components', async () => {
    await page.goto(origin + '/native/native.html');
    await page.waitForSelector('#native', { state: 'attached' });
    if (slugs.length) {
      const missing = await page.evaluate((tags) => tags.filter(tag => !customElements.get(tag)), slugs.map(slug => `kima-${slug}`));
      assert.deepEqual(missing, [], 'Native elements did not register every component');
    }
  });
  await test('Core elements consumer registers core tier', async () => {
    await page.goto(origin + '/core/core.html');
    await page.waitForSelector('#core', { state: 'attached' });
    const missing = await page.evaluate((tags) => tags.filter(tag => !customElements.get(tag)), coreSlugs.map(slug => `kima-${slug}`));
    assert.deepEqual(missing, [], 'Core elements did not register every core component');
  });
  await test('React consumer mounts all current components', async () => {
    await page.goto(origin + '/react/react.html');
    await page.waitForSelector('main', { state: 'attached', timeout: 8000 });
    await page.waitForFunction((count) => document.querySelector('main')?.children.length >= count, slugs.length, { timeout: 8000 });
    if (slugs.length) {
      const rendered = await page.evaluate(() => document.querySelector('main').children.length);
      assert.ok(rendered >= slugs.length, `React mount rendered ${rendered} of ${slugs.length} components`);
      const injected = await page.evaluate(() => document.getElementById('kima-component-styles')?.textContent.length || 0);
      assert.ok(injected > 0, 'React import must auto-inject component styles');
      const slotsRendered = await page.evaluate((list) => list.every((slug) => {
        const el = document.querySelector(`kima-${slug}`);
        return el && el.innerHTML.length > 0;
      }), slugs);
      assert.ok(slotsRendered, 'React must render default slot content into every component');
    }
  });
  await test('all production consumers: no runtime or console errors', async () => {
    assert.deepEqual(report.errors, []);
  });
  report.exitCode = 0;
} catch (error) {
  report.failure = error.stack || String(error);
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  if (server) { server.closeAllConnections(); await new Promise(done => server.close(done)); }
  if (consumer) await rm(consumer, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  report.finishedAt = new Date().toISOString();
  report.passed = report.tests.filter(test => test.status === 'passed').length;
  report.failed = report.tests.filter(test => test.status === 'failed').length;
  await writeFile(join(artifacts, 'verify-install-result.json'), JSON.stringify(report, null, 2));
  console.log(`verify:install exit=${report.exitCode}; consumer tests=${report.tests.length}; passed=${report.passed}; failed=${report.failed}; sizes=${JSON.stringify(report.builds)}`);
}
