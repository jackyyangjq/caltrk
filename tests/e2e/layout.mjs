// Today and library layout (v2.8): order of the cards, the 7-day bars (a missing day is visible, a tap opens that day),
// the weekly projection only for days marked complete, folded library, delete inside the food panel, nothing cut off at 360 px.
import { chromium } from "playwright";
import { NOW, buildFixture } from "./fixture.mjs";

const url = process.argv[2];
const DAYS = "caltrk7f3a.days.v1", LOG = "caltrk7f3a.log.v1", UF = "caltrk7f3a.userfoods.v1";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
page.setDefaultTimeout(8000);
let ok = true;
const fail = m => { console.log("FAIL:", m); ok = false; };
page.on("pageerror", e => fail("page error: " + e.message));
await page.clock.setFixedTime(new Date(NOW));
await page.route(u => !u.href.startsWith("http://localhost"), r => r.abort());

// Fixture: today is 2026-10-06; leave 10-03 empty and make 10-04 a very small day
const fx = buildFixture();
fx[LOG] = JSON.stringify(JSON.parse(fx[LOG]).filter(e => !/^2026-10-0[34]/.test(e.ts)).concat({ id: "tiny", ts: "2026-10-04T12:00", food_id: "oats-dry",
  name: "x", portion: "40 g", grams: 40, kcal: 150, protein: 4, fat: 3, carb: 24, confidence: "low", pending: false }));
fx[DAYS] = JSON.stringify([{ date: "2026-10-05", complete: true }]);
await page.goto(url + "apple-touch-icon.png");
await page.evaluate(d => { localStorage.clear(); for (const k in d) localStorage.setItem(k, d[k]); }, fx);
await page.goto(url);
await page.waitForTimeout(400);

const order = await page.evaluate(() => ["#today-top .macs", '[data-act="ai-photo"]', "#in-search", "#quick-body .chips", ".ledger", "#complete-mod", ".wk", ".tchips"]
  .map(s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().top + scrollY : null; }));
if (order.some((y, i) => y == null || i && y <= order[i - 1])) fail("card order: " + order);

const wide = () => page.evaluate(() => [...document.querySelectorAll("body *")].filter(e => {
  const r = e.getBoundingClientRect();
  return r.width && (r.right > innerWidth + 1 || r.left < -1) && getComputedStyle(e).position !== "fixed" && !e.closest(".meta");
}).map(e => e.className || e.tagName));
if ((await wide()).length) fail("sticks out at 360 px: " + (await wide()).slice(0, 5));

const bars = await page.$$eval(".wk-d", els => els.map(e => ({ d: e.dataset.date, t: e.textContent, none: !!e.querySelector(".none"), h: e.querySelector(".wk-b").getBoundingClientRect().height })));
if (bars.length !== 7 || bars[6].d !== "2026-10-05" || bars[0].d !== "2026-09-29") fail("bars: " + JSON.stringify(bars));
if (!bars[4].none || bars[4].t !== "没记" || bars[5].t !== "150" || !(bars[5].h < bars[6].h)) fail("missing or small day drawn wrong: " + JSON.stringify(bars));
if (await page.locator(".wk-x .ic").count() !== 1) fail("complete marks");

if (await page.locator("#today-top .verdict").count()) fail("weekly projection shown before the day is complete");
await page.locator('.wk-d[data-date="2026-10-05"]').click();
if (!/10\/05/.test(await page.locator("#tb-title").textContent())) fail("tapping a bar did not open that day");
if (!/每周约/.test(await page.locator("#today-top .verdict").textContent())) fail("no projection on a complete day");
await page.locator('[data-act="toggle-complete"]').click();
if (await page.locator("#today-top .verdict").count()) fail("projection stays after the switch is turned off");
await page.locator('[data-act="toggle-complete"]').click();
if (!(await page.locator("#today-top .verdict").count())) fail("projection does not appear when the switch is turned on");
const cut = await page.$$eval(".chip .kc", els => els.filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent));
if (cut.length) fail("calories cut off on a tile: " + cut);
await page.locator('.wk-d[data-date="2026-10-03"]').click();
if (!/这天没有记录/.test(await page.locator("#today-bottom").textContent())) fail("empty day");
await page.locator('[data-act="back-today"]').click();
await page.locator('[data-act="hist-toggle"]').click();
if (await page.locator(".hrow").count() !== 14) fail("day list");

// Library: old foods folded, delete lives in the food panel and needs a second tap
await page.locator('.tabs [data-tab="library"]').click();
if (await page.locator("#lib-body .r-item").count() > 25) fail("library not folded");
await page.locator('[data-act="lib-all"]').click();
if (await page.locator("#lib-body .r-item").count() < 60) fail("unfolded library is missing foods");
if ((await wide()).length) fail("library sticks out: " + (await wide()).slice(0, 5));
const n = (await page.evaluate(k => JSON.parse(localStorage.getItem(k)).length, UF));
await page.locator('#lib-body .r-item[data-food^="uf-"]').first().click();
const del = page.locator('.sheet [data-act="del-userfood"]');
await del.click();
if (await page.evaluate(k => JSON.parse(localStorage.getItem(k)).length, UF) !== n) fail("deleted on the first tap");
await del.click();
if (await page.evaluate(k => JSON.parse(localStorage.getItem(k)).length, UF) !== n - 1) fail("not deleted on the second tap");
await page.waitForTimeout(350);
await page.locator('#lib-body .r-item[data-food="oats-dry"]').first().click();
if (await del.count()) fail("built-in foods must not offer delete");
console.log("layout: order, 7-day bars, projection, folded library and delete ok");
await browser.close();
process.exit(ok ? 0 : 1);
