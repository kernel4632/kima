/* 冷启动一个干净的 dev server：挑空闲端口、分离起 vite、等到 200 为止、打印地址。
 * 验证永远用它的输出当基准——冷模块图必是当前文件，僵尸 server 的冻缓存进不来。
 * 用法：node scripts/fresh-dev.mjs [起始端口] */
import { spawn } from "node:child_process";
import { createServer } from "node:net";

const startPort = Number(process.argv[2] ?? 5250);

const free = (port) => new Promise((resolve) => {
  const probe = createServer();
  probe.once("error", () => resolve(false));
  probe.once("listening", () => probe.close(() => resolve(true)));
  probe.listen(port, "127.0.0.1");
});

let port = startPort;
while (!(await free(port))) port += 1;
if (port - startPort > 50) {
  console.error(`no free port in ${startPort}-${startPort + 50}`);
  process.exit(1);
}

const log = `artifacts/dev-${port}.log`;
const child = spawn("cmd.exe", ["/c", `pnpm dev --port ${port} --host 127.0.0.1 > ${log} 2>&1`], {
  detached: true,
  stdio: "ignore",
  windowsHide: true,
});
child.unref();

const deadline = Date.now() + 60_000;
while (Date.now() < deadline) {
  await new Promise((r) => setTimeout(r, 1000));
  try {
    const res = await fetch(`http://127.0.0.1:${port}/`);
    if (res.ok) {
      console.log(`http://127.0.0.1:${port}/`);
      process.exit(0);
    }
  } catch {
    /* 还没起来，继续等 */
  }
}
console.error(`server on ${port} not ready in 60s, see ${log}`);
process.exit(1);
