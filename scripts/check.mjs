/* 一条命令跑整条链：typecheck → build:lib → verify:lib → test → verify:install → 探针截图。
 * 全走 node bin 直跑（不经 pnpm.cmd / cmd.exe，零黑窗），spawn 一律 windowsHide。
 * server：KIMA_DEV_URL 给了就用；没给先探 5173（宿主自己的 server），再探 5250-5260；
 * 都没活才起一个冷的。
 * 用法：node scripts/check.mjs [步骤…]（typecheck/build/verify/test/install/probes，缺省全跑）。 */
import { spawnSync } from "node:child_process";

const NODE = process.execPath;
const steps = {
  typecheck: [NODE, ["node_modules/vue-tsc/bin/vue-tsc.js", "-p", "tsconfig.json"]],
  build: [NODE, ["scripts/build-lib.ts"]],
  verify: [NODE, ["scripts/verify-package.ts"]],
  test: [NODE, ["node_modules/@playwright/test/cli.js", "test"]],
  install: [NODE, ["scripts/verify-install.ts"]],
};

const env = { ...process.env, KIMA_VERIFY_BROWSERS: process.env.KIMA_VERIFY_BROWSERS ?? "chromium" };

function run(label, cmd, args) {
  const r = spawnSync(cmd, args, { encoding: "utf8", windowsHide: true, env });
  process.stdout.write(r.stdout ?? "");
  if (r.status !== 0) {
    process.stderr.write(r.stderr ?? "");
    console.error(`[${label}] failed exit=${r.status}`);
    process.exit(r.status ?? 1);
  }
  console.log(`[${label}] ok`);
}

const wanted = process.argv.slice(2);
const order = ["typecheck", "build", "verify", "test", "install"];
const stepNames = wanted.filter((w) => w in steps);
const probeArgs = wanted.filter((w) => w !== "probes" && !(w in steps));
const list = stepNames.length ? stepNames : order;
for (const step of list) {
  const [cmd, args] = steps[step];
  run(step, cmd, args);
}

let base = process.env.KIMA_DEV_URL;
if (!base) {
  for (const port of [5173, 5250, 5251, 5252, 5253, 5254, 5255]) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/`);
      if (res.ok) { base = `http://127.0.0.1:${port}/`; break; }
    } catch { /* 这个端口没活 server，继续探 */ }
  }
}
if (!base) {
  /* 不自动起 vite：headless 父进程起的 cmd/vite 子进程会要新控制台，Windows Terminal 弹窗。
   * 探针没活 server 可指就停在这，起 server 是宿主自己的事（pnpm dev 或 fresh-dev）。 */
  console.error("[server] 5173/5250-5255 都没活 server；先起一个（pnpm dev 或 node scripts/fresh-dev.mjs）再跑探针");
  process.exit(1);
}

const probes = (probeArgs.length ? probeArgs : ["probe-radius", "probe-progress-circular"])
  .map((name) => name.startsWith("artifacts/") ? name : `artifacts/${name}.mjs`);
const probeList = probes;
for (const probe of probeList) {
  const r = spawnSync(NODE, [probe], { encoding: "utf8", windowsHide: true, env: { ...env, KIMA_DEV_URL: base } });
  process.stdout.write(r.stdout ?? "");
  if (r.status !== 0) {
    process.stderr.write(r.stderr ?? "");
    console.error(`[${probe}] failed`);
    process.exit(r.status ?? 1);
  }
}
console.log("[check] all ok");