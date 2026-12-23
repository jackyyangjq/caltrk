// Upgrading from an older version: the stored data is copied once before anything can touch it, that copy goes out with
// the next export and is then dropped, and the user's own entries are never rewritten.
// Names (v2.7): every food shows its English name, old Chinese names still find it, renaming one food by hand and the
// remaining Chinese names by AI only writes settings.names.
import fs from "node:fs";
import { chromium } from "playwright";
import { NOW, buildFixture, claudeReply } from "./fixture.mjs";

const url = process.argv[2];
const SAFE = "caltrk7f3a.before26.v1";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 393, height: 852 }, acceptDownloads: true });
let ok = true;
const fail = m => { console.log("FAIL:", m); ok = false; };
page.on("pageerror", e => fail("page error: " + e.message));
await page.clock.setFixedTime(new Date(NOW));
await page.route(u => !u.href.startsWith("http://localhost"), r => r.abort());
const ai = [];
await page.route("https://api.anthropic.com/**", r => {
  const b = r.request().postDataJSON(); ai.push(b);
  const n = (b.messages[0].content[0].text.match(/^\d+\. /gm) || []).length;
  return r.fulfill({ json: claudeReply(JSON.stringify({ names: Array.from({ length: n }, (_, i) => ({ n: i + 1, name: "ENGLISH NAME " + (i + 1) })) })) });
});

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

// ── Names ──
const ZH = /[\u3400-\u9fff]/;
const SETTINGS = "caltrk7f3a.settings.v1", UF = "caltrk7f3a.userfoods.v1", LOG = "caltrk7f3a.log.v1";
const rawUf = await get(UF), rawLog = await get(LOG);
await page.locator('[data-tab="today"]').click();
const chips = await page.$$eval("#quick-body .chip .t", els => els.map(e => e.textContent));
if (!chips.includes("Porridge Oats (Dry)") || chips.some(t => ZH.test(t) && !/测试/.test(t))) fail("quick record names: " + chips.join(", "));
await page.locator("#in-search").fill("燕麦片");
if (!/Porridge Oats/.test(await page.locator("#quick-body").textContent())) fail("old Chinese name no longer finds the food");
await page.locator("#in-search").fill("希腊酸奶");
if (!/Greek/.test(await page.locator("#quick-body").textContent())) fail("Chinese words do not find an English-only name");
// rename one food by hand; the log and the food itself stay as they were
await page.locator("#in-search").fill("oats");
await page.locator('#quick-body [data-act="open-food"][data-food="oats-dry"]').click();
await page.locator('[data-act="rename-open"]').click();
await page.locator("#in-rename").fill("my morning oats");
await page.locator('[data-act="rename-save"]').click();
if ((await page.locator(".sheet-h .nm").textContent()) !== "my morning oats") fail("manual rename not kept as typed");
await page.mouse.click(200, 10); await page.waitForTimeout(350);
if (JSON.parse(await get(SETTINGS)).names["oats-dry"] !== "my morning oats") fail("rename not stored");
// AI rename in the library: only names that still have Chinese are sent; the bar goes away afterwards
await page.locator('[data-tab="library"]').click();
const bar = await page.locator(".zhbar").textContent(), count = Number(/还有 (\d+) 个/.exec(bar)[1]);
await page.locator('[data-act="ai-rename"]').click();
await page.waitForFunction(() => !document.querySelector(".zhbar"));
const sent = ai[0].messages[0].content[0].text;
console.log("AI rename: " + count + " names sent");
if (ai.length !== 1 || (sent.match(/^\d+\. /gm) || []).length !== count || /Porridge/.test(sent)) fail("AI rename request: " + sent);
if (!ai[0].output_config.format.schema.properties.names || !/食物名翻译员/.test(ai[0].system)) fail("AI rename request config");
const lib = await page.$$eval("#lib-body .nm", els => els.map(e => e.textContent));
if (lib.some(t => ZH.test(t))) fail("Chinese names left in the library: " + lib.filter(t => ZH.test(t)).join(", "));
if (!lib.includes("English Name 1")) fail("AI names not tidied or not shown");
await page.locator("#in-lib").fill("测试个人食物");
if (!(await page.locator("#lib-body .r-item").count())) fail("renamed food not found by its old name");
await page.locator('[data-tab="today"]').click();
if (await get(UF) !== rawUf || await get(LOG) !== rawLog) fail("renaming rewrote stored foods or log entries");
console.log("names: English everywhere, Chinese search works, renames only touch settings");
await browser.close();
process.exit(ok ? 0 : 1);
