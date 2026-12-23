// Upgrading from an older version: the stored data is copied once before anything can touch it, that copy goes out with
// the next export and is then dropped, and the user's own entries are never rewritten.
import fs from "node:fs";
import { chromium } from "playwright";
import { NOW, buildFixture } from "./fixture.mjs";

const url = process.argv[2];
const SAFE = "caltrk7f3a.before26.v1";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 393, height: 852 }, acceptDownloads: true });
let ok = true;
const fail = m => { console.log("FAIL:", m); ok = false; };
page.on("pageerror", e => fail("page error: " + e.message));
await page.clock.setFixedTime(new Date(NOW));
await page.route(u => !u.href.startsWith("http://localhost"), r => r.abort());

const fx = buildFixture();
await page.goto(url + "apple-touch-icon.png");
await page.evaluate(d => { localStorage.clear(); for (const k in d) localStorage.setItem(k, d[k]); }, fx);
await page.goto(url);
const get = k => page.evaluate(x => localStorage.getItem(x), k);
const DATA = Object.keys(fx).filter(k => /\.(log|weight|days|settings|training|userfoods)\.v1$/.test(k));
const copy = JSON.parse(await get(SAFE));
for (const k of DATA) if (copy[k] !== fx[k]) fail("safety copy differs for " + k);
if (Object.keys(copy).some(k => /\.ai\./.test(k))) fail("the API key must not be in the safety copy");
if (await get("caltrk7f3a.userfoods.v1") !== fx["caltrk7f3a.userfoods.v1"]) fail("stored foods were rewritten");

async function exportOnce() {
  await page.locator('[data-tab="export"]').click();
  const dl = page.waitForEvent("download");
  await page.locator('[data-act="do-export"]').click();
  return JSON.parse(fs.readFileSync(await (await dl).path(), "utf8"));
}
const first = await exportOnce();
if (!first.before_v26 || JSON.parse(first.before_v26)["caltrk7f3a.log.v1"] !== fx["caltrk7f3a.log.v1"]) fail("first export has no safety copy");
if (await get(SAFE) !== "done") fail("safety copy not dropped after the export");
await page.reload();
if ((await exportOnce()).before_v26) fail("safety copy exported twice");
if (await get(SAFE) !== "done") fail("safety copy made again");
console.log("upgrade: data copied once, sent with the first export, then dropped");
await browser.close();
process.exit(ok ? 0 : 1);
