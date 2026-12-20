/* 冷启动一个干净的 dev server：起前杀旧、起后记新、可单独清理。
 * 验证永远用它的输出当基准——冷模块图必是当前文件，僵尸 server 的冻缓存进不来。
 * 旧 server 的 pid/端口记在 artifacts/dev-pids.json：下次起服先按 pid 杀树（含 vite 子进程），
 * 杀不掉（跨会话僵尸）就报端口；起成功后把新 pid/端口写回。
 * 用法：node scripts/fresh-dev.mjs [起始端口]
 *       node scripts/fresh-dev.mjs --kill   只杀记录里的旧 server，不起新的 */
import { spawn, execSync } from "node:child_process";
import { createServer } from "node:net";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const PID_FILE = fileURLToPath(new URL("../artifacts/dev-pids.json", import.meta.url));

function readRecord() {
  try {
    return JSON.parse(readFileSync(PID_FILE, "utf8"));
  } catch {
    return null;
  }
}

/* 杀记录里的旧 server：先按 pid 杀进程树；pid 杀不动就按端口找占用者再杀。 */
function killRecorded() {
  const record = readRecord();
  if (!record) return [];
  const notes = [];

  if (record.pid) {
    try {
      execSync(`taskkill /PID ${record.pid} /F /T`, { stdio: "ignore" });
      notes.push(`killed pid ${record.pid}`);
    } catch {
      notes.push(`pid ${record.pid} kill failed`);
    }
  }

  /* pid 没杀干净（或记录缺失）时按端口兜底：端口还听着就再杀一次占用者。 */
  const owner = listeningPid(record.port);
  if (owner && owner !== record.pid) {
    try {
      execSync(`taskkill /PID ${owner} /F /T`, { stdio: "ignore" });
      notes.push(`killed port ${record.port} owner ${owner}`);
    } catch {
      notes.push(`port ${record.port} still owned by ${owner}`);
    }
  }
  return notes;
}

function listeningPid(port) {
  try {
    const out = execSync(
      `powershell -NoProfile -Command "(Get-NetTCPConnection -LocalPort ${port} -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty OwningProcess)"`,
    ).toString().trim();
    return out ? Number(out) : null;
  } catch {
    return null;
  }
}

const args = process.argv.slice(2);
if (args[0] === "--kill") {
  console.log(killRecorded().join("; ") || "no record");
  process.exit(0);
}

const startPort = Number(args[0] ?? 5250);

const free = (port) => new Promise((resolve) => {
  const probe = createServer();
  probe.once("error", () => resolve(false));
  probe.once("listening", () => probe.close(() => resolve(true)));
  probe.listen(port, "127.0.0.1");
});

for (const note of killRecorded()) console.log(note);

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
      writeFileSync(PID_FILE, `${JSON.stringify({ pid: child.pid, port }, null, 2)}\n`);
      console.log(`http://127.0.0.1:${port}/`);
      process.exit(0);
    }
  } catch {
    /* 还没起来，继续等 */
  }
}
console.error(`server on ${port} not ready in 60s, see ${log}`);
process.exit(1);