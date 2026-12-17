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
const documentShell = (body, script) => `<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="data:,"></head><body>${body}<script type="module" src="${script}"></script></body></html>`;

function defaultPropValue(attr) {
  if (attr.type === 'Number') return 1;
  if (attr.type === 'Boolean') return true;
  if (attr.type === 'Array') return [];
  if (attr.type === 'Object') return {};
  return 'probe';
}

try {
  await mkdir(artifacts, { recursive: true });
  const packed = JSON.parse(npm(['pack', '--ignore-scripts', '--json', '--pack-destination', 'artifacts']))[0];
  const tarball = resolve(artifacts, packed.filename);
  report.tarball = { filename: packed.filename, bytes: packed.size, unpackedBytes: packed.unpackedSize, integrity: packed.integrity };
  const files = packed.files.map(file => file.path);
  for (const file of ['dist/kima.js', 'dist/kima-elements.js', 'dist/kima-react.js', 'dist/THIRD_PARTY_NOTICES.txt', 'README.md', 'LICENSE']) assert.ok(files.includes(file), `缺少发布文件 ${file}`);
  assert.ok(files.every(file => file.startsWith('dist/') || ['package.json', 'README.md', 'LICENSE'].includes(file)), '不应打包源码、测试或站点资产');
  assert.ok(!files.some(file => file.endsWith('.css')), '不应发布独立 CSS 文件：样式已内联进组件 JS');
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
  const exportName = (slug) => `Kima${slug.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join('')}`;
  const vueExports = slugs.map(exportName);

  // Vue：不引入任何 CSS 文件，样式必须随组件模块自动注入。
  const vueProps = parsed.map((item) => {
    const props = {};
    for (const attr of item.attributes) props[attr.name] = defaultPropValue(attr);
    return `{key:'${item.slug}', ${Object.entries(props).map(([k, v]) => `'${k}':${JSON.stringify(v)}`).join(',')}}`;
  });
  await writeFile(join(consumer, 'index.html'), documentShell('<div id="app"></div>', '/vue.js'));
  await writeFile(join(consumer, 'vue.js'), `import {createApp,h} from 'vue';
import {${vueExports.join(',')}} from '@kernel4632/kima';
const items=[${vueExports.map((name, i) => `h(${name}, ${vueProps[i]}, ${parsed[i].slots.includes('default') ? `()=>'slot-default'` : `{}`})`).join(',')}];
createApp({render:()=>h('main',items)}).mount('#app');`);

  // 原生元素：静态 HTML 里写标签、初始属性与插槽，验证升级后属性、插槽与样式都生效。
  const nativeBody = slugs.map((slug) => {
    const item = parsed.find(x => x.slug === slug);
    const attrs = item.attributes.map((attr) => {
      const attrName = attr.name.replace(/[A-Z]/g, m => '-' + m.toLowerCase());
      if (attr.type === 'Boolean') return ` ${attrName}`;
      return ` ${attrName}="${attr.type === 'Number' ? 1 : 'probe'}"`;
    }).join('');
    const named = item.slots.filter(name => name !== 'default').map(name => `<span slot="${name}">slot-${name}</span>`).join('');
    return `<kima-${slug}${attrs}>${named}${item.slots.includes('default') ? 'slot-default' : ''}</kima-${slug}>`;
  }).join('');
  await writeFile(join(consumer, 'native.html'), documentShell(`<div id="native">${nativeBody}</div>`, '/native.js'));
  await writeFile(join(consumer, 'native.js'), `import '@kernel4632/kima/elements';`);

  // React：用适配层自动传属性、事件、具名插槽与默认内容。
  const reactItems = parsed.map((item) => {
    const props = {};
    for (const attr of item.attributes) props[attr.name] = defaultPropValue(attr);
    const parts = [`key:'${item.slug}'`];
    for (const [key, value] of Object.entries(props)) parts.push(`${key}:${JSON.stringify(value)}`);
    for (const event of item.events) {
      const propName = 'on' + event.replace(/[-:](\w)/g, (_, c) => c.toUpperCase()).replace(/^./, (c) => c.toUpperCase());
      parts.push(`'${propName}': (...args) => { window.__kimaEvents = window.__kimaEvents || {}; window.__kimaEvents['${item.slug}:${event}'] = args.length; }`);
    }
    const named = item.slots.filter(name => name !== 'default');
    if (named.length) parts.push(`slots:{${named.map(name => `${name}: createElement('span', null, 'slot-${name}')`).join(',')}}`);
    return `createElement(${exportName(item.slug)}, {${parts.join(',')}}${item.slots.includes('default') ? ", 'slot-default'" : ''})`;
  });
  await writeFile(join(consumer, 'react.html'), documentShell('<div id="app"></div>', '/react.js'));
  await writeFile(join(consumer, 'react.js'), `import {createElement} from 'react';
import {createRoot} from 'react-dom/client';
import {${vueExports.join(',')}} from '@kernel4632/kima/react';
createRoot(document.getElementById('app')).render(createElement('main', null, [${reactItems.join(',')}]));`);

  await writeFile(join(consumer, 'build.mjs'), `import {build} from 'vite';
const reports={};
for(const [name,input] of Object.entries({production:'index.html',native:'native.html',react:'react.html'})){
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

  await test('Vue consumer mounts all components and auto-injects styles', async () => {
    await page.goto(origin + '/production/index.html');
    await page.waitForSelector('main', { state: 'attached' });
    if (slugs.length) {
      const result = await page.evaluate(() => ({
        rendered: document.querySelector('main').children.length,
        injected: document.querySelectorAll('style[id^="kima-style-"]').length,
        tokens: [...document.querySelectorAll('style[id^="kima-style-"]')].some(s => s.textContent.includes('--kima') || s.textContent.includes(':root')),
      }));
      assert.ok(result.rendered >= slugs.length, `Vue mount rendered ${result.rendered} of ${slugs.length} components`);
      assert.ok(result.injected >= slugs.length, `Vue import must auto-inject component styles (${result.injected}/${slugs.length})`);
      assert.ok(result.tokens, 'Injected Vue styles must include design tokens');
    }
  });

  await test('Native elements register all components with attributes, events and slots', async () => {
    await page.goto(origin + '/native/native.html');
    await page.waitForSelector('#native', { state: 'attached' });
    if (slugs.length) {
      const result = await page.evaluate(async (specs) => {
        // 等所有标签升级、Vue 渲染一帧完成。
        await new Promise((resolve) => setTimeout(resolve, 300));
        const missing = specs.filter(s => !customElements.get(`kima-${s.slug}`)).map(s => s.slug);
        const slotFailures = [];
        const attrFailures = [];
        const eventFailures = [];
        for (const spec of specs) {
          const el = document.querySelector(`kima-${spec.slug}`);
          if (!el) { missing.push(spec.slug); continue; }
          if (spec.slots.includes('default') && !el.innerHTML.includes('slot-default')) slotFailures.push(spec.slug);
          for (const slot of spec.slots.filter(name => name !== 'default')) {
            if (!el.innerHTML.includes(`slot-${slot}`)) slotFailures.push(`${spec.slug}#${slot}`);
          }
          for (const attr of spec.attributes) {
            const expected = attr.type === 'Number' ? 1 : attr.type === 'Boolean' ? true : 'probe';
            // HTML 布尔属性存在即启用：读出来是空字符串 ""；其余属性必须与写入值一致。
            const initial = el[attr.name];
            if (attr.type === 'Boolean') {
              if (!(initial === true || initial === '')) attrFailures.push(`${spec.slug}.${attr.name}=${JSON.stringify(initial)}`);
              el[attr.name] = true;
              if (el[attr.name] !== true) attrFailures.push(`${spec.slug}.${attr.name} property set`);
              el[attr.name] = false;
            } else if (initial !== expected) {
              attrFailures.push(`${spec.slug}.${attr.name}=${JSON.stringify(initial)}`);
            }
            el[attr.name] = expected;
            if (el[attr.name] !== expected) attrFailures.push(`${spec.slug}.${attr.name} property set`);
          }
          if (spec.events.includes('click')) {
            let fired = false;
            el.addEventListener('click', () => { fired = true; });
            el.click();
            if (!fired) eventFailures.push(`${spec.slug}:click`);
          }
        }
        return {
          missing, slotFailures, attrFailures, eventFailures,
          styleInjected: document.getElementById('kima-component-styles')?.textContent.length || 0,
        };
      }, parsed);
      assert.deepEqual(result.missing, [], 'Native elements did not register every component');
      assert.deepEqual(result.slotFailures, [], 'Native elements must render slot content');
      assert.deepEqual(result.attrFailures, [], 'Native elements must accept HTML attributes as props');
      assert.deepEqual(result.eventFailures, [], 'Native elements must dispatch click events');
      assert.ok(result.styleInjected > 0, 'Native import must inject styles');
    }
  });

  await test('React consumer mounts all components with props, events and slots', async () => {
    await page.goto(origin + '/react/react.html');
    await page.waitForSelector('main', { state: 'attached', timeout: 8000 });
    if (slugs.length) {
      await page.waitForFunction((count) => document.querySelector('main')?.children.length >= count, slugs.length, { timeout: 8000 });
      const result = await page.evaluate((list) => {
        const rendered = document.querySelector('main').children.length;
        const styleInjected = document.getElementById('kima-component-styles')?.textContent.length || 0;
        const events = {};
        for (const slug of list) {
          const el = document.querySelector(`kima-${slug}`);
          events[slug] = el ? [...(el.__kimaEvents?.keys() || [])] : [];
        }
        return { rendered, styleInjected, events };
      }, slugs);
      assert.ok(result.rendered >= slugs.length, `React mount rendered ${result.rendered} of ${slugs.length} components`);
      assert.ok(result.styleInjected > 0, 'React import must inject styles');
      for (const item of parsed) {
        const bound = result.events[item.slug] || [];
        for (const event of item.events) assert.ok(bound.includes(event), `React must bind event "${event}" on <kima-${item.slug}>`);
      }
      const slotCount = parsed.filter(item => item.slots.includes('default')).length;
      const renderedSlots = await page.evaluate(() => [...document.querySelectorAll('main > *')].filter(el => el.innerHTML.includes('slot-')).length);
      assert.ok(renderedSlots >= slotCount, 'React must render slot content');
      const clickable = parsed.filter(item => item.events.includes('click'));
      if (clickable.length) {
        const clickResult = await page.evaluate((list) => {
          const failures = [];
          for (const slug of list) {
            const el = document.querySelector(`kima-${slug}`);
            el.click();
            const after = window.__kimaEvents?.[`${slug}:click`];
            if (after === undefined) failures.push(slug);
          }
          return failures;
        }, clickable.map(item => item.slug));
        assert.deepEqual(clickResult, [], 'React click handler must receive the event');
      }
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
