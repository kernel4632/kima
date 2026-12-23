/* Actual tarball acceptance: isolated production consumers, served only by node:http.
 * 不依赖具体组件：按当前组件目录自动生成 Vue / 原生 / React / TypeScript 消费者，并验证真实安装。
 */
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { chromium, type Browser, type Page } from '@playwright/test';
import { collectComponents, parseComponentSource, type Attribute, type ParsedComponent } from './parse-component.ts';

type Spec = ParsedComponent & { slug: string };

const root = fileURLToPath(new URL('../', import.meta.url));
const artifacts = join(root, 'artifacts');
const report: {
  startedAt: string; finishedAt?: string; exitCode: number; errors: string[];
  tests: { name: string; status: 'passed' | 'failed'; durationMs?: number; error?: string }[];
  builds: Record<string, { jsBytes: number; chunks: number }>;
  tarball?: Record<string, unknown>; isolatedDirectory?: string; failure?: string; passed?: number; failed?: number;
} = { startedAt: new Date().toISOString(), exitCode: 1, tests: [], builds: {}, errors: [] };
let consumer: string | undefined;
let browser: Browser | undefined;
let server: Server | undefined;
let page: Page;

function npm(args: string[], cwd = root) {
  try {
    return execFileSync(process.platform === 'win32' ? 'cmd.exe' : 'npm', process.platform === 'win32' ? ['/d', '/s', '/c', 'npm', ...args] : args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (error) {
    const failure = error as { stdout?: Buffer; stderr?: Buffer };
    console.error(failure.stdout?.toString(), failure.stderr?.toString());
    throw error;
  }
}
async function test(name: string, run: () => Promise<void>) {
  const start = Date.now();
  try { await run(); report.tests.push({ name, status: 'passed', durationMs: Date.now() - start }); console.log(`PASS ${name}`); }
  catch (error) { report.tests.push({ name, status: 'failed', error: (error as Error).stack }); throw error; }
}
const documentShell = (body: string, script: string) => `<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="data:,"></head><body>${body}<script type="module" src="${script}"></script></body></html>`;

/** 按类型给每个属性一个探测值；字符串字面量联合取第一个成员。 */
function probeValue(attr: Attribute): string | number | boolean {
  if (attr.type === 'number') return 1;
  if (attr.type === 'boolean') return true;
  return attr.type.match(/^"([^"]*)"/)?.[1] ?? 'probe';
}
const attrName = (name: string) => name.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
const exportName = (slug: string) => `Kima${slug.split('-').map((word) => word[0].toUpperCase() + word.slice(1)).join('')}`;

try {
  await mkdir(artifacts, { recursive: true });
  const packed = JSON.parse(npm(['pack', '--ignore-scripts', '--json', '--pack-destination', 'artifacts']))[0];
  const tarball = resolve(artifacts, packed.filename);
  report.tarball = { filename: packed.filename, bytes: packed.size, unpackedBytes: packed.unpackedSize, integrity: packed.integrity };
  const files: string[] = packed.files.map((file: { path: string }) => file.path);
  for (const file of ['dist/kima.js', 'dist/kima-elements.js', 'dist/kima-react.js', 'dist/types/index.d.ts', 'dist/THIRD_PARTY_NOTICES.txt', 'README.md', 'LICENSE']) assert.ok(files.includes(file), `缺少发布文件 ${file}`);
  assert.ok(files.every((file) => file.startsWith('dist/') || ['package.json', 'README.md', 'LICENSE'].includes(file)), '不应打包源码、测试或站点资产');
  assert.ok(!files.some((file) => file.endsWith('.css')), '不应发布独立 CSS 文件：样式已内联进组件 JS');
  consumer = await mkdtemp(join(tmpdir(), 'kima-consumer-'));
  report.isolatedDirectory = consumer;
  await writeFile(join(consumer, 'package.json'), JSON.stringify({ private: true, type: 'module' }));
  console.log(`Installing ${packed.filename} into isolated consumer...`);
  const installLog = npm(['install', '--ignore-scripts', '--no-audit', '--no-fund', '--registry=https://registry.npmjs.org', tarball, 'vue@^3.5.42', 'vite@^8.3.5', 'react@^19', 'react-dom@^19', '@types/react@^19', 'typescript@^6', 'vue-tsc@^3'], consumer);
  await writeFile(join(artifacts, 'verify-install-npm.log'), installLog);

  const parsed: Spec[] = [];
  for (const entry of await collectComponents(new URL('../src/components/', import.meta.url))) {
    parsed.push({ slug: entry.name, ...parseComponentSource(await readFile(entry.path, 'utf8'), entry.filename) });
  }
  parsed.sort((a, b) => a.slug.localeCompare(b.slug));
  const slugs = parsed.map((item) => item.slug);
  const vueExports = slugs.map(exportName);
  const probes = (item: Spec) => Object.fromEntries(item.attributes.map((attr) => [attr.name, probeValue(attr)]));

  // Vue：不引入任何 CSS 文件，样式必须随组件模块自动注入。
  await writeFile(join(consumer, 'index.html'), documentShell('<div id="app"></div>', '/vue.js'));
  await writeFile(join(consumer, 'vue.js'), `import {createApp,h} from 'vue';
import {${vueExports.join(',')}} from '@kernel4632/kima';
const items=[${parsed.map((item, i) => `h(${vueExports[i]}, ${JSON.stringify({ key: item.slug, ...probes(item) })}, ${item.slots.includes('default') ? `()=>'slot-default'` : '{}'})`).join(',')}];
createApp({render:()=>h('main',items)}).mount('#app');`);

  // 原生元素：静态 HTML 里写标签、初始属性与插槽，验证升级后属性、插槽与样式都生效。
  const nativeBody = parsed.map((item) => {
    const attrs = item.attributes.map((attr) => {
      const value = probeValue(attr);
      return value === true ? ` ${attrName(attr.name)}` : ` ${attrName(attr.name)}="${value}"`;
    }).join('');
    const named = item.slots.filter((name) => name !== 'default').map((name) => `<span slot="${name}">slot-${name}</span>`).join('');
    return `<kima-${item.slug}${attrs}>${named}${item.slots.includes('default') ? 'slot-default' : ''}</kima-${item.slug}>`;
  }).join('');
  await writeFile(join(consumer, 'native.html'), documentShell(`<div id="native">${nativeBody}</div>`, '/native.js'));
  await writeFile(join(consumer, 'native.js'), `import '@kernel4632/kima/elements';`);

  // React：用适配层自动传属性、事件、具名插槽与默认内容。
  const reactItems = parsed.map((item) => {
    const parts = [`key:'${item.slug}'`, ...Object.entries(probes(item)).map(([key, value]) => `${key}:${JSON.stringify(value)}`)];
    for (const event of item.events) {
      const propName = 'on' + event.replace(/[-:](\w)/g, (_, c: string) => c.toUpperCase()).replace(/^./, (c) => c.toUpperCase());
      parts.push(`'${propName}': (...args) => { window.__kimaEvents = window.__kimaEvents || {}; window.__kimaEvents['${item.slug}:${event}'] = args.length; }`);
    }
    const named = item.slots.filter((name) => name !== 'default');
    if (named.length) parts.push(`slots:{${named.map((name) => `${name}: createElement('span', null, 'slot-${name}')`).join(',')}}`);
    return `createElement(${exportName(item.slug)}, {${parts.join(',')}}${item.slots.includes('default') ? ", 'slot-default'" : ''})`;
  });
  await writeFile(join(consumer, 'react.html'), documentShell('<div id="app"></div>', '/react.js'));
  await writeFile(join(consumer, 'react.js'), `import {createElement} from 'react';
import {createRoot} from 'react-dom/client';
import {${vueExports.join(',')}} from '@kernel4632/kima/react';
createRoot(document.getElementById('app')).render(createElement('main', null, [${reactItems.join(',')}]));`);

  // TypeScript：宿主项目能拿到组件属性类型，错误的属性值要被类型检查拦下。
  await writeFile(join(consumer, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, noEmit: true, module: 'ESNext', moduleResolution: 'Bundler', target: 'ES2022', jsx: 'preserve', skipLibCheck: false, types: [] }, include: ['types-check.ts', 'types-check.vue'] }));
  await writeFile(join(consumer, 'types-check.ts'), `import { componentNames } from '@kernel4632/kima';
import { componentNames as reactNames } from '@kernel4632/kima/react';
const names: readonly string[] = componentNames;
const react: readonly string[] = reactNames;
export { names, react };
`);
  const typed = parsed.find((item) => item.attributes.some((attr) => attr.type === 'boolean'));
  if (typed) {
    const flag = typed.attributes.find((attr) => attr.type === 'boolean')!.name;
    await writeFile(join(consumer, 'types-check.vue'), `<script setup lang="ts">
import { ${exportName(typed.slug)} } from '@kernel4632/kima';
</script>
<template>
  <${exportName(typed.slug)} :${attrName(flag)}="true" />
  <!-- @vue-expect-error ${flag} 只接受布尔值 -->
  <${exportName(typed.slug)} :${attrName(flag)}="'not-a-boolean'" />
</template>
`);
  }

  await writeFile(join(consumer, 'build.mjs'), `import {build} from 'vite';
const reports={};
for(const [name,input] of Object.entries({production:'index.html',native:'native.html',react:'react.html'})){
  await build({configFile:false,base:'./',logLevel:'warn',build:{outDir:'dist/'+name,rollupOptions:{input}},plugins:[{name:'evidence',generateBundle(_,bundle){reports[name]=Object.values(bundle).filter(v=>v.type==='chunk').map(chunk=>({fileName:chunk.fileName,bytes:Buffer.byteLength(chunk.code)}));}}]});
}
await import('node:fs').then(fs=>fs.writeFileSync('consumer-builds.json',JSON.stringify(reports,null,2)));`);
  await writeFile(join(artifacts, 'verify-install-consumer-build.log'), execFileSync(process.execPath, ['build.mjs'], { cwd: consumer, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
  const metadata: Record<string, { bytes: number }[]> = JSON.parse(await readFile(join(consumer, 'consumer-builds.json'), 'utf8'));
  for (const [name, chunks] of Object.entries(metadata)) report.builds[name] = { jsBytes: chunks.reduce((sum, chunk) => sum + chunk.bytes, 0), chunks: chunks.length };

  const consumerDir = consumer;
  server = createServer(async (request, response) => {
    const path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
    const file = resolve(consumerDir, 'dist', `.${path === '/' ? '/index.html' : path}`);
    try {
      assert.ok(file.startsWith(resolve(consumerDir, 'dist') + sep));
      const content = await readFile(file);
      response.setHeader('Content-Type', ({ '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css' } as Record<string, string>)[extname(file)] || 'application/octet-stream');
      response.end(content);
    } catch { response.writeHead(404); response.end(); }
  });
  const listening = server;
  await new Promise<void>((done) => listening.listen(0, '127.0.0.1', done));
  const origin = `http://127.0.0.1:${(listening.address() as AddressInfo).port}`;
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  /* Iconify 图标按需从网络下载：网络不通时浏览器记一条资源加载失败，离线环境预期行为
   * （组件静默空图标），不计入运行时错误。requestfailed 先于同资源的 console error 到达。 */
  let iconifyOffline = false;
  page.on('requestfailed', (request) => { if (request.url().includes('iconify')) iconifyOffline = true; });
  page.on('pageerror', (error) => report.errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    if (iconifyOffline && message.text().includes('Failed to load resource')) return;
    report.errors.push(message.text());
  });

  await test('TypeScript consumer gets typed props and rejects wrong values', async () => {
    const tsc = resolve(consumerDir, 'node_modules', 'vue-tsc', 'bin', 'vue-tsc.js');
    execFileSync(process.execPath, [tsc, '-p', 'tsconfig.json'], { cwd: consumerDir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  });

  await test('Vue consumer mounts all components and auto-injects styles', async () => {
    await page.goto(origin + '/production/index.html');
    await page.waitForSelector('main', { state: 'attached' });
    if (!slugs.length) return;
    const result = await page.evaluate(() => ({
      rendered: document.querySelector('main')!.children.length,
      tags: [...document.querySelector('main')!.children].map((el) => el.tagName + '.' + el.className).join(' | '),
      injected: document.querySelectorAll('style[id^="kima-style-"]').length,
      tokens: [...document.querySelectorAll('style[id^="kima-style-"]')].some((style) => style.textContent!.includes('--kima')),
    }));
    assert.ok(result.rendered >= slugs.length, `Vue mount rendered ${result.rendered} of ${slugs.length} components; children: ${result.tags}`);
    assert.ok(result.injected >= slugs.length, `Vue import must auto-inject component styles (${result.injected}/${slugs.length})`);
    assert.ok(result.tokens, 'Injected Vue styles must include design tokens');
  });

  await test('Native elements register all components with attributes, events and slots', async () => {
    await page.goto(origin + '/native/native.html');
    await page.waitForSelector('#native', { state: 'attached' });
    if (!slugs.length) return;
    const specs = parsed.map((item) => ({ slug: item.slug, slots: item.slots, events: item.events, attributes: item.attributes.map((attr) => ({ name: attr.name, value: probeValue(attr) })) }));
    const result = await page.evaluate(async (list) => {
      // 等所有标签升级、Vue 渲染一帧完成。
      await new Promise((done) => setTimeout(done, 300));
      const missing: string[] = [];
      const slotFailures: string[] = [];
      const attrFailures: string[] = [];
      const eventFailures: string[] = [];
      for (const spec of list) {
        const el = document.querySelector(`kima-${spec.slug}`) as (HTMLElement & Record<string, unknown>) | null;
        if (!customElements.get(`kima-${spec.slug}`) || !el) { missing.push(spec.slug); continue; }
        if (spec.slots.includes('default') && !el.innerHTML.includes('slot-default')) slotFailures.push(spec.slug);
        for (const slot of spec.slots.filter((name) => name !== 'default')) {
          if (!el.innerHTML.includes(`slot-${slot}`)) slotFailures.push(`${spec.slug}#${slot}`);
        }
        for (const { name, value } of spec.attributes) {
          // HTML 布尔属性存在即启用：读出来可能是空字符串 ""；其余属性必须与写入值一致。
          const initial = el[name];
          if (value === true ? !(initial === true || initial === '') : initial !== value) attrFailures.push(`${spec.slug}.${name}=${JSON.stringify(initial)}`);
          el[name] = value;
          if (el[name] !== value) attrFailures.push(`${spec.slug}.${name} property set`);
        }
        if (spec.events.includes('click')) {
          let fired = false;
          el.addEventListener('click', () => { fired = true; });
          el.click();
          if (!fired) eventFailures.push(`${spec.slug}:click`);
        }
      }
      return { missing, slotFailures, attrFailures, eventFailures, styleInjected: document.getElementById('kima-component-styles')?.textContent?.length ?? 0 };
    }, specs);
    assert.deepEqual(result.missing, [], 'Native elements did not register every component');
    assert.deepEqual(result.slotFailures, [], 'Native elements must render slot content');
    assert.deepEqual(result.attrFailures, [], 'Native elements must accept HTML attributes as props');
    assert.deepEqual(result.eventFailures, [], 'Native elements must dispatch click events');
    assert.ok(result.styleInjected > 0, 'Native import must inject styles');
  });

  await test('React consumer mounts all components with props, events and slots', async () => {
    await page.goto(origin + '/react/react.html');
    await page.waitForSelector('main', { state: 'attached', timeout: 8000 });
    if (!slugs.length) return;
    await page.waitForFunction((count) => (document.querySelector('main')?.children.length ?? 0) >= count, slugs.length, { timeout: 8000 });
    const result = await page.evaluate((list) => ({
      rendered: document.querySelector('main')!.children.length,
      styleInjected: document.getElementById('kima-component-styles')?.textContent?.length ?? 0,
      events: Object.fromEntries(list.map((slug) => {
        const el = document.querySelector(`kima-${slug}`) as (HTMLElement & { __kimaEvents?: Map<string, unknown> }) | null;
        return [slug, [...(el?.__kimaEvents?.keys() ?? [])]];
      })),
    }), slugs);
    assert.ok(result.rendered >= slugs.length, `React mount rendered ${result.rendered} of ${slugs.length} components`);
    assert.ok(result.styleInjected > 0, 'React import must inject styles');
    for (const item of parsed) {
      for (const event of item.events) assert.ok(result.events[item.slug].includes(event), `React must bind event "${event}" on <kima-${item.slug}>`);
    }
    const slotCount = parsed.filter((item) => item.slots.includes('default')).length;
    const renderedSlots = await page.evaluate(() => [...document.querySelectorAll('main > *')].filter((el) => el.innerHTML.includes('slot-')).length);
    assert.ok(renderedSlots >= slotCount, 'React must render slot content');
  });

  await test('all production consumers: no runtime or console errors', async () => {
    assert.deepEqual(report.errors, []);
  });
  report.exitCode = 0;
} catch (error) {
  report.failure = (error as Error).stack || String(error);
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  if (server) {
    const running = server;
    running.closeAllConnections();
    await new Promise((done) => running.close(done));
  }
  if (consumer) await rm(consumer, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  report.finishedAt = new Date().toISOString();
  report.passed = report.tests.filter((entry) => entry.status === 'passed').length;
  report.failed = report.tests.filter((entry) => entry.status === 'failed').length;
  await writeFile(join(artifacts, 'verify-install-result.json'), JSON.stringify(report, null, 2));
  console.log(`verify:install exit=${report.exitCode}; consumer tests=${report.tests.length}; passed=${report.passed}; failed=${report.failed}; sizes=${JSON.stringify(report.builds)}`);
}
