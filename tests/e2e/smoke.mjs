// End-to-end smoke test: walk every flow of the built app (default: dist/) and fail on any page error.
// To diff two versions step by step instead, see compare.mjs.
// E2E_PARALLEL=1 runs all parts at the same time (faster on a laptop; CI keeps them one by one, the runner has few cores).
import { spawn } from "node:child_process";
import { chromium } from "playwright";
import { runScenario } from "./scenario.mjs";
import { serve } from "./serve.mjs";

const dir = process.argv[2] || "dist";
const srv = await serve(dir, Number(process.env.E2E_PORT) || 8190);
async function walk() {
  const browser = await chromium.launch();
  const snaps = await runScenario(browser, srv.url);
  await browser.close();
  const errors = snaps[snaps.length - 1].errors;
  console.log(`${snaps.length - 1} steps run on ${dir}/; page errors: ${errors.length ? errors.join(" | ") : "none"}`);
  return !errors.length;
}
// Output is printed when a part ends, so parallel parts don't interleave
const part = t => () => new Promise(done => {
  const c = spawn("node", [new URL(t, import.meta.url).pathname, srv.url]), out = [];
  c.stdout.on("data", d => out.push(d)); c.stderr.on("data", d => out.push(d));
  c.on("exit", code => { process.stdout.write(Buffer.concat(out)); if (code) console.log(`FAIL: ${t} exited with ${code}`); done(code === 0); });
});
const parts = [walk, ...["./barcode.mjs", "./ai.mjs", "./quick.mjs", "./photo.mjs", "./upgrade.mjs", "./layout.mjs", "./fixes.mjs", "./official.mjs", "./webflow.mjs"].map(part)];
const ok = [];
if (process.env.E2E_PARALLEL) ok.push(...await Promise.all(parts.map(p => p())));
else for (const p of parts) ok.push(await p());
srv.close();
process.exit(ok.every(Boolean) ? 0 : 1);
