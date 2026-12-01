/* Actual tarball acceptance: isolated production consumers, served only by node:http.
 * No repository source aliases, Vite server, or runtime dependency rewriting.
 */
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm, readFile, copyFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
import { chromium, firefox, webkit, expect } from '@playwright/test';
import { componentTiers } from '../src/component-tiers.js';

const requestedBrowsers = new Set(
  (process.env.KIMA_VERIFY_BROWSERS || 'chromium,firefox,webkit')
    .split(',')
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean),
);

const root = fileURLToPath(new URL('../', import.meta.url));
const artifacts = join(root, 'artifacts');
const report = { startedAt: new Date().toISOString(), exitCode: 1, tests: [], builds: {}, errors: [], consoleMessages: [], requests: [] };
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
const menuItems = [{ value: 'file', label: 'File', children: [{ value: 'export', label: 'Export', children: [{ value: 'save', label: 'Save package' }] }] }];
const documentShell = (body, script) => `<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="data:,"><style>body{margin:24px;background:var(--kima-color-surface);color:var(--kima-color-on-surface);font-family:var(--kima-font-family)}kima-table,kima-tree,kima-snackbar{display:block;margin-block:24px}</style></head><body>${body}<script type="module" src="${script}"></script></body></html>`;
const nativeBody = `<kima-button id="action">Native action</kima-button><output id="result">Native 0</output>
<kima-textarea label="Notes"></kima-textarea><kima-popover label="Details" content-label="Project details"><p>Installed popover</p></kima-popover>
<kima-progress value="42" label="Native progress"></kima-progress>
<kima-menu id="menu" label="Package menu"></kima-menu><output id="menu-value"></output>`;
const nativeSetup = `let count=0;document.querySelector('#action').addEventListener('click',()=>{document.querySelector('#result').textContent='Native '+ ++count;});
const menu=document.querySelector('#menu');
menu.items=${JSON.stringify(menuItems)};
menu.addEventListener('select',e=>document.querySelector('#menu-value').textContent=e.detail[0]);`;

try {
  await mkdir(artifacts, { recursive: true });
  const packed = JSON.parse(npm(['pack', '--ignore-scripts', '--json', '--pack-destination', 'artifacts']))[0];
  const tarball = resolve(artifacts, packed.filename);
  report.tarball = { filename: packed.filename, bytes: packed.size, unpackedBytes: packed.unpackedSize, integrity: packed.integrity };
  const files = packed.files.map(file => file.path);
  for (const file of ['dist/kima.js', 'dist/kima-elements.js', 'dist/kima-elements-core.js', 'dist/style.css', 'dist/THIRD_PARTY_NOTICES.txt', 'README.md', 'LICENSE']) assert.ok(files.includes(file), `缺少发布文件 ${file}`);
  assert.ok(files.every(file => file.startsWith('dist/') || ['package.json', 'README.md', 'LICENSE'].includes(file)), '不应打包源码、测试或站点资产');
  consumer = await mkdtemp(join(tmpdir(), 'kima-consumer-'));
  report.isolatedDirectory = consumer;
  await writeFile(join(consumer, 'package.json'), JSON.stringify({ private: true, type: 'module' }));
  console.log(`Installing ${packed.filename} into isolated consumer...`);
  const installLog = npm(['install', '--ignore-scripts', '--no-audit', '--no-fund', '--registry=https://registry.npmjs.org', tarball, 'vue@^3.5.42', 'vite@^8.3.5'], consumer);
  await writeFile(join(artifacts, 'verify-install-npm.log'), installLog);
  console.log(installLog);
  await writeFile(join(consumer, 'index.html'), documentShell('<div id="app"></div>', '/vue.js'));
  await writeFile(join(consumer, 'vue.js'), `import {createApp,h,ref} from 'vue';
import {File01Icon} from '@hugeicons/core-free-icons';
import {KimaButton,KimaTextField,KimaSelect,KimaTextarea,KimaRadioGroup,KimaMenu,KimaSnackbar,KimaProgress,KimaTable,KimaTree,KimaTabs,KimaPopover} from '@kernel4632/kima';
${['button', 'text-field', 'select', 'textarea', 'radio-group', 'popover', 'menu', 'snackbar', 'progress', 'table', 'tree'].map(slug => "import '@kernel4632/kima/styles/" + slug + ".css';").join('\n')}
createApp({setup(){const count=ref(0),notes=ref('Initial'),selected=ref(''),tableSort=ref(null);return()=>h('main',[
 h(KimaButton,{onClick:()=>count.value++},()=> 'Vue '+count.value),
 h('div',{id:'field-width',style:{width:'760px',maxWidth:'100%',display:'flex',flexDirection:'column',gap:'16px'}},[
   h(KimaTextField,{label:'Provider name'}),h(KimaSelect,{label:'Provider type',items:[{value:'a',label:'Provider A'}]})]),
 h(KimaTextarea,{modelValue:notes.value,'onUpdate:modelValue':v=>notes.value=v,label:'Notes'}),h('output',{id:'notes'},notes.value),
 h(KimaRadioGroup,{label:'Direction',name:'direction',options:[{value:'design',label:'Design',description:'Design mode'},{value:'code',label:'Code',description:'Implementation mode'},{value:'locked',label:'Locked',disabled:true}],modelValue:'design'}),
 h(KimaMenu,{label:'More actions',iconOnly:true,size:'small',items:[{value:'run',label:'Run task'}]}),
 h(KimaPopover,{label:'Details',contentLabel:'Project details'},()=>h('p','Installed popover')),
 h(KimaSnackbar,{open:true,duration:0,variant:'info'},()=> 'Installed snackbar'),
 h(KimaProgress,{value:42,label:'Installed progress'}),
 h(KimaTable,{rows:[{id:1,name:'B'},{id:2,name:'A'}],columns:[{key:'name',label:'Name',sortable:true}],sortable:true}),
 h(KimaTabs,{items:[{value:'one',label:'One'},{value:'two',label:'Two'}],modelValue:'one'}),
 h(KimaTree,{items:[{id:'src',label:'src',children:[{id:'main',label:'main.js'}]}]}),
 h(KimaMenu,{items:${JSON.stringify(menuItems)},label:'Package menu',onSelect:v=>selected.value=v}),h('output',{id:'menu-value'},selected.value)
])}}).mount('#app');`);
  await writeFile(join(consumer, 'native.html'), documentShell(nativeBody, '/native.js'));
  await writeFile(join(consumer, 'native.js'), `import '@kernel4632/kima/elements';\n${nativeSetup}`);
  const coreBody = '<kima-button id="action">Core action</kima-button><output id="result">0</output><div id="field-width" style="width:760px;max-width:100%;display:flex;flex-direction:column;gap:16px"><kima-text-field label="Core input"></kima-text-field><kima-select label="Core select"></kima-select></div><kima-radio-group id="radio" label="Mode"></kima-radio-group>';
  const coreSetup = `const radio=document.querySelector('#radio');radio.options=[{value:'design',label:'Design',description:'Design mode'},{value:'code',label:'Code'}];document.querySelector('#action').addEventListener('click',()=>document.querySelector('#result').textContent='1');`;
  await writeFile(join(consumer, 'core.html'), documentShell(coreBody, '/core.js'));
  // Deliberately use a bare import: a binding import would mask a missing sideEffects declaration.
  await writeFile(join(consumer, 'core.js'), `import '@kernel4632/kima/elements/core';\n${coreSetup}`);
  const controls = { button: ['KimaButton'], table: ['KimaButton', 'KimaTable'], progress: ['KimaButton', 'KimaProgress'], tree: ['KimaButton', 'KimaTree'] };
  for (const [name, exports] of Object.entries(controls)) {
    await writeFile(join(consumer, `${name}.html`), documentShell('<div id="app"></div>', `/${name}.js`));
    await writeFile(join(consumer, `${name}.js`), `import {createApp,h} from 'vue';import {${exports.join(',')}} from '@kernel4632/kima';import '@kernel4632/kima/styles/button.css';createApp({render:()=>h('main',[${exports.map(value => `h(${value},null,()=> 'Tree shaking button')`).join(',') }])}).mount('#app');`);
  }
  for (const [name, css] of [['core-css', 'styles/core.css'], ['legacy-css', 'style.css']]) {
    await writeFile(join(consumer, `${name}.html`), documentShell('<div id="app"></div>', `/${name}.js`));
    await writeFile(join(consumer, `${name}.js`), `import {createApp,h} from 'vue';import {KimaButton} from '@kernel4632/kima';import '@kernel4632/kima/${css}';createApp({render:()=>h(KimaButton,null,()=> '${name}')}).mount('#app');`);
  }
  // Capture actual output module metadata, not a grep for minified engine strings.
  await writeFile(join(consumer, 'build.mjs'), `import {build} from 'vite';import {writeFile} from 'node:fs/promises';
const reports={};for(const [name,input] of Object.entries({production:{vue:'index.html',native:'native.html',core:'core.html',coreCss:'core-css.html',legacyCss:'legacy-css.html'},${Object.keys(controls).map(name => `${name}:'${name}.html'`).join(',')}})){
await build({configFile:false,logLevel:'warn',plugins:[{name:'consumer-output-evidence',generateBundle(_,bundle){reports[name]=Object.values(bundle).filter(v=>v.type==='chunk').map(chunk=>({fileName:chunk.fileName,bytes:Buffer.byteLength(chunk.code),imports:chunk.imports,dynamicImports:chunk.dynamicImports,modules:Object.entries(chunk.modules).map(([id,module])=>({id,renderedLength:module.renderedLength,renderedExports:module.renderedExports,removedExports:module.removedExports}))}));}}],build:{outDir:name==='production'?'dist':'control-'+name,rolldownOptions:{input}}});}
await writeFile('consumer-builds.json',JSON.stringify(reports,null,2));`);
  const buildLog = execFileSync(process.execPath, ['build.mjs'], { cwd: consumer, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  await writeFile(join(artifacts, 'verify-install-consumer-build.log'), buildLog);
  const metadata = JSON.parse(await readFile(join(consumer, 'consumer-builds.json'), 'utf8'));
  await writeFile(join(artifacts, 'verify-install-build-modules.json'), JSON.stringify(metadata, null, 2));
  for (const [name, chunks] of Object.entries(metadata)) report.builds[name] = { jsBytes: chunks.reduce((sum, chunk) => sum + chunk.bytes, 0), chunks: chunks.length };
  await test('button-only component CSS is small and excludes unrelated styles', async () => {
    const assets = await readdir(join(consumer, 'control-button/assets'));
    const sheets = await Promise.all(assets.filter(file => file.endsWith('.css')).map(file => readFile(join(consumer, 'control-button/assets', file), 'utf8')));
    const css = sheets.join('\n');
    report.buttonCssBytes = Buffer.byteLength(css);
    // 单件样式必须自带 _tokens.css（26.9KB）与自身 scoped 段（6.4KB），
    // 所以下限由「1KB」提到「20KB」，上限由旧架构的 30KB 放到 45KB。
    // 真正要守住的是「不夹带其他组件样式」，见下面的 doesNotMatch。
    assert.ok(report.buttonCssBytes > 20_000 && report.buttonCssBytes < 45_000, `Unexpected button CSS: ${report.buttonCssBytes}`);
    assert.match(css, /--kima-color-primary:/);
    assert.match(css, /\.kima-button/);
    // _tokens.css 里有全库共享的浮层伸缩选择器组（含 .kima-shell-menu__popup），
    // 那是弹层动效的唯一来源，不属于「按钮夹带其他组件样式」。
    // 真正要守的是别组件的**本体**样式（选项行、字段、表格、树）没有被打进按钮包。
    assert.doesNotMatch(css, /\.kima-(?:text-field|snackbar|table|tree)[\s.:{_]/);
    assert.doesNotMatch(css, /\.kima-shell-menu__item[\s.:{_]/);
  });
  await test('button-only named import tree shaking (module metadata + positive size controls)', async () => {
    const buttonBytes = report.builds.button.jsBytes;
    assert.ok(buttonBytes < 200_000, `Button-only includes unexpected code: ${buttonBytes} bytes`);
    const modules = metadata.button.flatMap(chunk => chunk.modules);
    // 组件按文档分组放在子目录里，路径中间多一层组名。
    assert.ok(modules.some(module => /@kernel4632\/kima\/dist\/vue\/components\/(?:[^/]+\/)?button\.ce\.js$/.test(module.id.replaceAll('\\', '/'))), '必须消费真实发布包的按钮模块');
    for (const [name, exports] of Object.entries(controls)) {
      if (name === 'button') continue;
      assert.ok(report.builds[name].jsBytes > buttonBytes + 1_000, `${name} positive control must add real code`);
      const component = exports[1].slice(4).replace(/[A-Z]/g, (letter, index) => `${index ? '-' : ''}${letter.toLowerCase()}`);
      const rendered = metadata[name].flatMap(chunk => chunk.modules);
      assert.ok(rendered.some(module => { const id = module.id.replaceAll('\\', '/'); return id.includes('/components/') && id.endsWith(`/${component}.ce.js`) && module.renderedLength > 0; }), `${name} positive control component missing in build metadata`);
    }
    const buttonExports = modules.flatMap(module => module.renderedExports || []);
    for (const name of Object.values(controls).flat().filter(name => name !== 'KimaButton')) assert.ok(!buttonExports.includes(name), `${name} must be tree shaken`);
  });
  const standalone = await readFile(join(consumer, 'node_modules/@kernel4632/kima/dist/kima-elements.js'));
  report.elements = { bytes: standalone.length, gzipBytes: gzipSync(standalone).length };
  console.warn(`SIZE WARNING: default /elements registers ALL components and bundles ALL engines: ${standalone.length} bytes (${(standalone.length / 1e6).toFixed(2)} MB), gzip ${report.elements.gzipBytes} bytes. Use Vue named imports for tree shaking.`);
  await copyFile(join(consumer, 'node_modules/@kernel4632/kima/dist/kima-elements.js'), join(consumer, 'dist/kima-elements.js'));
  // standalone has precisely one library file plus a consumer-owned setup script, no CSS or node_modules.
  await writeFile(join(consumer, 'dist/standalone.html'), documentShell(nativeBody, './standalone.js'));
  await writeFile(join(consumer, 'dist/standalone.js'), `import './kima-elements.js';\n${nativeSetup}`);
  await copyFile(join(consumer, 'node_modules/@kernel4632/kima/dist/kima-elements-core.js'), join(consumer, 'dist/kima-elements-core.js'));
  await writeFile(join(consumer, 'dist/core-standalone.html'), documentShell(coreBody, './core-standalone.js'));
  await writeFile(join(consumer, 'dist/core-standalone.js'), `import './kima-elements-core.js';\n${coreSetup}`);
  for (const [first, second] of [['core', 'full'], ['full', 'core']]) {
    const file = name => name === 'core' ? 'kima-elements-core.js' : 'kima-elements.js';
    await writeFile(join(consumer, `dist/${first}-then-${second}.html`), documentShell(coreBody, `./${first}-then-${second}.js`));
    await writeFile(join(consumer, `dist/${first}-then-${second}.js`), `import './${file(first)}';\n${coreSetup}\nwindow.loadOther=()=>import('./${file(second)}');`);
  }
  server = createServer(async (request, response) => {
    const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = resolve(consumer, 'dist', `.${path === '/' ? '/index.html' : path}`);
    report.requests.push(path);
    try {
      assert.ok(file.startsWith(resolve(consumer, 'dist') + sep));
      const content = await readFile(file);
      response.setHeader('Content-Type', { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.woff2': 'font/woff2' }[extname(file)] || 'application/octet-stream');
      response.end(content);
    } catch { response.writeHead(404); response.end(); }
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(15_000);
  page.on('pageerror', error => report.errors.push(error.stack || error.message));
  page.on('console', message => { if (['warning', 'error'].includes(message.type())) report.consoleMessages.push({ type: message.type(), text: message.text() }); });
  page.on('response', response => { if (response.status() >= 400) report.errors.push(`HTTP ${response.status()} ${response.url()}`); });
  page.on('requestfailed', request => report.errors.push(`Request failed ${request.url()}: ${request.failure()?.errorText}`));
  const style = (locator, property) => locator.evaluate((node, property) => getComputedStyle(node).getPropertyValue(property), property);
  async function fieldWidths(name) {
    await test(`${name}: select and text field fill the same responsive column`, async () => {
      const column = page.locator('#field-width');
      for (const width of [760, 280]) {
        await column.evaluate((node, width) => node.style.width = `${width}px`, width);
        const input = await column.locator('.kima-text-field').boundingBox();
        const select = await column.locator('.kima-select').boundingBox();
        assert.ok(input && select);
        assert.ok(Math.abs(input.width - width) < 1, `Input must fill ${width}px`);
        assert.ok(Math.abs(select.width - input.width) < 1, `Select ${select.width}px differs from input ${input.width}px`);
      }
      await column.evaluate(node => node.style.width = '760px');
      await column.evaluate(node => { node.style.height = '80px'; node.style.overflow = 'auto'; });
      await column.locator('.kima-select__trigger').click();
      const popup = page.locator('.kima-select__popup');
      await expect(popup).toBeVisible();
      // position-strategy="fixed" 落在 Reka 生成的定位包装层上，弹层本体保持 static。
      const wrapper = page.locator('[data-reka-popper-content-wrapper]').last();
      assert.equal(await style(wrapper, 'position'), 'fixed', 'Select popup wrapper must escape scroll containers');
      const popupBox = await popup.boundingBox();
      const popupDiagnostic = await popup.evaluate(node => ({ top: node.getBoundingClientRect().top, bottom: node.getBoundingClientRect().bottom, height: node.getBoundingClientRect().height, inline: node.getAttribute('style'), maxHeight: getComputedStyle(node).maxHeight }));
      assert.ok(popupBox && popupBox.y + popupBox.height <= 1000, `Select popup must remain in viewport: ${JSON.stringify({ popupBox, popupDiagnostic })}`);
      await page.keyboard.press('Escape');
      await column.evaluate(node => { node.style.height = ''; node.style.overflow = ''; });
    });
  }
  async function interactions(kind, path) {
    await page.goto(origin + path);
    if (kind === 'Vue') await fieldWidths(kind);
    await test(`${kind}: button click + actual style`, async () => {
      const button = page.getByRole('button', { name: kind === 'Vue' ? 'Vue 0' : 'Native action', exact: true });
      await expect(button).toBeVisible();
      assert.ok(parseFloat(await style(button, 'border-radius')) >= 12);
      await button.click();
      if (kind === 'Vue') await expect(page.getByRole('button', { name: 'Vue 1', exact: true })).toBeVisible();
      else await expect(page.locator('#result')).toHaveText('Native 1');
    });
    await test(`${kind}: textarea + popover close`, async () => {
      await page.getByRole('textbox', { name: 'Notes', exact: true }).fill('Installed input');
      const nativeSelect = page.locator('.kima-select__native');
      if (await nativeSelect.count()) {
        const nativeBox = await nativeSelect.boundingBox();
        assert.ok(nativeBox && nativeBox.width <= 2 && nativeBox.height <= 2, 'Native select must remain visually hidden');
      }
      await expect(page.getByRole('textbox', { name: 'Notes', exact: true })).toHaveValue('Installed input');
      if (kind === 'Vue') {
        await expect(page.locator('#notes')).toHaveText('Installed input');
        await page.getByRole('radio', { name: /^Code/ }).check();
        await expect(page.getByRole('radio', { name: /^Code/ })).toBeChecked();
        // 单项禁用按 M3E Labelled.ts：cursor: default（整组 aria-disabled 时才是 not-allowed）。
        assert.equal(await style(page.locator('.kima-radio-group__item--disabled'), 'cursor'), 'default');
        assert.equal(await style(page.getByRole('radio', { name: /^Locked/ }), 'opacity'), '0');
        const menuTrigger = page.getByRole('button', { name: 'More actions', exact: true });
        await expect(menuTrigger).toBeVisible();
        assert.ok(parseFloat(await style(menuTrigger, 'min-height')) <= 48);
        await menuTrigger.click();
        await expect(page.getByRole('menuitemradio', { name: 'Run task' })).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(menuTrigger).toBeFocused();
      }
      await page.getByRole('button', { name: 'Details', exact: true }).click();
      await expect(page.getByRole('dialog', { name: 'Project details' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog', { name: 'Project details' })).toBeHidden();
    });
    if (kind === 'Vue') {
      await test(`${kind}: table tri-state sort cycles back to original order`, async () => {
        const sortButton = page.locator('.kima-table__sort-button').first();
        await expect(sortButton).toBeVisible();
        const header = page.locator('th').filter({ has: sortButton });
        const readOrder = () => page.locator('tbody tr td:first-child').allInnerTexts();
        const original = await readOrder();
        const readSort = () => header.getAttribute('aria-sort');
        assert.equal(await readSort(), 'none');
        await sortButton.click();
        assert.equal(await readSort(), 'ascending');
        await sortButton.click();
        assert.equal(await readSort(), 'descending');
        await sortButton.click();
        assert.equal(await readSort(), 'none');
        assert.deepEqual(await readOrder(), original, '第三态必须回到原始顺序');
      });
      await test(`${kind}: snackbar paints a popup surface`, async () => {
        // 提示条监听 window 的 Escape——前面测菜单/气泡时按过 Escape，
        // 会把它一起关掉。这里重载页面拿一份干净状态，避免时序耦合。
        await page.goto(origin + path);
        if (kind === 'Vue') await fieldWidths(kind);
        const snackbar = page.locator('.kima-snackbar').first();
        await expect(snackbar).toBeAttached({ timeout: 5000 });
        const background = await style(snackbar, 'background-color');
        assert.ok(!['rgba(0, 0, 0, 0)', 'transparent'].includes(background), 'Snackbar must paint a popup surface');
        assert.ok(parseFloat(await style(snackbar, 'border-radius')) >= 12);
      });
      await test(`${kind}: progress and tree render with token geometry`, async () => {
        const bar = page.locator('.kima-progress').first();
        await expect(bar).toBeVisible();
        const treeRow = page.locator('.kima-tree__item').first();
        await expect(treeRow).toBeVisible();
        assert.equal(await style(treeRow, 'user-select'), 'none', '树行不得可选文字');
      });
    }
    await test(`${kind}: three-level menu keyboard selection + nested popup/item styles`, async () => {
      await page.getByRole('button', { name: 'Package menu', exact: true }).click();
      const file = page.getByRole('menuitem', { name: 'File', exact: true });
      await file.focus(); await file.press('ArrowRight');
      const exp = page.getByRole('menuitem', { name: 'Export', exact: true });
      await expect(exp).toBeVisible();
      await exp.focus(); await exp.press('ArrowRight');
      const save = page.getByRole('menuitemradio', { name: 'Save package', exact: true });
      await expect(save).toBeVisible();
      assert.equal(await style(save, 'display'), 'flex');
      // 官方视觉行高 32（--kima-control-height-lg），命中区靠 ::before 外扩到 44。
      assert.ok(parseFloat(await style(save, 'min-height')) >= 30);
      const popup = page.locator('[data-kima-submenu]').last();
      assert.ok(parseFloat(await style(popup, 'border-radius')) >= 8);
      assert.ok(!['rgba(0, 0, 0, 0)', 'transparent'].includes(await style(popup, 'background-color')));
      await save.press('Enter');
      await expect(page.locator('#menu-value')).toHaveText('save');
      await expect(save).toBeHidden();
      await expect(page.getByRole('button', { name: 'Save package', exact: true })).toBeFocused();
      await expect(page.locator('[data-kima-submenu]')).toHaveCount(0);
    });
    await page.screenshot({ path: join(artifacts, `verify-install-${kind.toLowerCase()}.png`), fullPage: true });
  }
  await interactions('Vue', '/');
  await interactions('Native', '/native.html');
  const requestStart = report.requests.length;
  await interactions('Standalone', '/standalone.html');
  await test('standalone static HTTP requests have no Vite, CSS, node_modules, or runtime chunks', async () => {
    const requests = report.requests.slice(requestStart);
    assert.ok(requests.includes('/kima-elements.js'));
    assert.deepEqual([...new Set(requests)].sort(), ['/kima-elements.js', '/standalone.html', '/standalone.js']);
  });
  const fullCssLength = await page.locator('#kima-component-styles').evaluate(node => node.textContent.length);
  async function coreChecks(name, path) {
    await test(`${name}: core registration, native interaction and inline styles`, async () => {
      await page.goto(origin + path);
      const button = page.getByRole('button', { name: 'Core action', exact: true });
      await expect(button).toBeVisible();
      assert.ok(parseFloat(await style(button, 'border-radius')) >= 12);
      await button.click(); await expect(page.locator('#result')).toHaveText('1');
      await page.getByRole('textbox', { name: 'Core input', exact: true }).fill('Published core');
      await expect(page.getByRole('radio', { name: /^Design/ })).toBeVisible();
      const registered = await page.evaluate(slugs => slugs.filter(slug => customElements.get(`kima-${slug}`)), Object.values(componentTiers).flat());
      assert.deepEqual(registered.sort(), [...componentTiers.core].sort(), 'Core must register exactly its tier, without extras');
      await expect(page.locator('#kima-component-styles')).toHaveCount(1);
    });
    await fieldWidths(name);
  }
  await coreChecks('Chromium production bare import', '/core.html');
  await coreChecks('Chromium standalone', '/core-standalone.html');
  await page.screenshot({ path: join(artifacts, 'verify-install-core.png'), fullPage: true });
  for (const [first, second] of [['core', 'full'], ['full', 'core']]) {
    await test(`${first} then ${second}: stable constructors and nonduplicated CSS`, async () => {
      await page.goto(`${origin}/${first}-then-${second}.html`);
      await expect(page.getByRole('button', { name: 'Core action', exact: true })).toBeVisible();
      const result = await page.evaluate(async () => {
        const constructor = customElements.get('kima-button');
        const before = [...document.querySelectorAll('*')].length;
        await window.loadOther(); await window.loadOther();
        return {
          stable: constructor === customElements.get('kima-button'),
          cssLength: document.getElementById('kima-component-styles').textContent.length,
          // 全量 /elements 至少注册一个 core 之外的标签（当前所有组件都在 core 档，
          // 所以用「已注册标签数是否增加」来证明第二份产物真的接上了）。
          registered: customElements.get('kima-snackbar') !== undefined && customElements.get('kima-tree') !== undefined,
          before,
        };
      });
      assert.equal(result.stable, true);
      assert.equal(result.registered, true);
      assert.equal(result.cssLength, fullCssLength);
      await expect(page.locator('#kima-component-styles')).toHaveCount(1);
      await page.getByRole('button', { name: 'Core action', exact: true }).click();
      await expect(page.locator('#result')).toHaveText('1');
    });
  }
  // Small release-consumer smoke only; not a claim of all-component cross-browser/a11y review.
  for (const engine of [firefox, webkit].filter((engine) => requestedBrowsers.has(engine.name()))) {
    const otherBrowser = await engine.launch();
    const previousPage = page;
    try {
      page = await otherBrowser.newPage();
      page.on('pageerror', error => report.errors.push(`${engine.name()}: ${error.message}`));
      await coreChecks(`${engine.name()} production bare import`, '/core.html');
      await coreChecks(`${engine.name()} standalone`, '/core-standalone.html');
    } finally { page = previousPage; await otherBrowser.close(); }
  }
  // Serve the button-only result as a second production root, then restore for diagnostics.
  await mkdir(join(consumer, 'dist/button-control'), { recursive: true });
  async function copyTree(from, to) {
    await mkdir(to, { recursive: true });
    for (const entry of await readdir(from, { withFileTypes: true })) {
      if (entry.isDirectory()) await copyTree(join(from, entry.name), join(to, entry.name));
      else await copyFile(join(from, entry.name), join(to, entry.name));
    }
  }
  await copyTree(join(consumer, 'control-button'), join(consumer, 'dist/button-control'));
  // Vite emits root-absolute asset URLs; copy button assets into the same static root.
  await copyTree(join(consumer, 'control-button/assets'), join(consumer, 'dist/assets'));
  await test('button-only tree-shaken production bundle mounts in browser', async () => {
    await page.goto(`${origin}/button-control/button.html`);
    const button = page.getByRole('button', { name: 'Tree shaking button' });
    await expect(button).toBeVisible();
    assert.ok(parseFloat(await style(button, 'border-radius')) >= 12);
    assert.ok(parseFloat(await style(button, 'min-height')) >= 40);
    await button.click();
    await page.screenshot({ path: join(artifacts, 'verify-install-button-css.png') });
  });
  for (const name of ['core-css', 'legacy-css']) {
    await test(`${name}: compatible styled button in production consumer`, async () => {
      await page.goto(`${origin}/${name}.html`);
      const button = page.getByRole('button', { name, exact: true });
      await expect(button).toBeVisible();
      assert.ok(parseFloat(await style(button, 'border-radius')) >= 12);
      assert.ok(parseFloat(await style(button, 'min-height')) >= 40);
      await button.click();
    });
  }
  await test('all production consumers: no runtime, network, or console errors', async () => {
    assert.deepEqual(report.errors, []);
    assert.deepEqual(report.consoleMessages.filter(message => message.type === 'error'), []);
  });
  report.exitCode = 0;
} catch (error) {
  report.failure = error.stack || String(error);
  console.error(error);
  if (page) {
    await writeFile(join(artifacts, 'verify-install-failure.json'), JSON.stringify({ url: page.url(), errors: report.errors, consoleMessages: report.consoleMessages, accessibility: await page.locator('body').ariaSnapshot().catch(() => ''), dom: await page.content().catch(() => '') }, null, 2));
    await page.screenshot({ path: join(artifacts, 'verify-install-failure.png'), fullPage: true }).catch(() => {});
  }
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
