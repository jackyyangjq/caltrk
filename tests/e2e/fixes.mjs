// Regressions found by the review before v2.8: what a sheet shows is what gets saved, on the day it belongs to.
// Every case runs in its own page. Usage: node tests/e2e/fixes.mjs <url>
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import { MOCK, NOW, buildFixture, claudeReply } from "./fixture.mjs";
import { ean13Svg } from "./ean13.mjs";

const url = process.argv[2], P = "caltrk7f3a.", LOG = P + "log.v1", UF = P + "userfoods.v1", SET = P + "settings.v1";
const ICON = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../apple-touch-icon.png");
const CODE = "5057753936686";
const browser = await chromium.launch();
let ok = true;
const fail = m => { console.log("FAIL:", m); ok = false; };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fx-")), png = path.join(tmp, "bc.png");
{ const p = await browser.newPage(); await p.setContent(ean13Svg(CODE)); await p.locator("svg").screenshot({ path: png }); await p.close(); }

const food = (id, name, kcal, o = {}) => ({ id, name, per_100g: { kcal, protein: 5, fat: 3, carb: 10 }, portions: [{ label: "一份", grams: 100 }],
  default_portion: "一份", confidence: "low", added: "2026-10-01", ...o });
const item = (name, zh, grams, kcal) => ({ name, zh, grams, per_100g: { kcal, protein: 5, fat: 3, carb: 10 }, portions: [{ label: "一份", grams }] });
const mealOf = (...items) => JSON.stringify({ items, note: "" });
/* o: foods (added to My foods), settings, log, reply(sys) → AI text, off (Open Food Facts JSON) */
async function open(name, o = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  page.ai = 0; page.dialogs = [];
  page.on("pageerror", e => fail(name + ": page error " + e.message));
  page.on("dialog", d => { page.dialogs.push(d.message()); d.accept(); });
  await page.clock.setFixedTime(new Date(o.now || NOW));
  await page.route(u => !u.href.startsWith("http://localhost"), r => r.abort());
  await page.route("https://world.openfoodfacts.org/**", r => o.off ? r.fulfill({ json: o.off }) : r.fulfill({ status: 404, json: { status: 0 } }));
  await page.route("https://api.anthropic.com/**", async r => {
    page.ai++;
    const t = o.reply(r.request().postDataJSON().system, page.ai);
    return t ? r.fulfill({ json: claudeReply(t) }) : r.abort();
  });
  const fx = buildFixture(), put = (k, f) => { fx[k] = JSON.stringify(f(JSON.parse(fx[k]))); };
  put(UF, a => a.concat(o.foods || [])); put(SET, s => Object.assign(s, o.settings)); put(LOG, a => a.concat(o.log || []));
  await page.goto(url + "apple-touch-icon.png");
  await page.evaluate(d => { localStorage.clear(); for (const k in d) localStorage.setItem(k, d[k]); }, fx);
  await page.goto(url);
  await page.waitForTimeout(300);
  page.get = k => page.evaluate(k => JSON.parse(localStorage.getItem(k)), k);
  page.act = (a, more = "") => page.locator(`[data-act="${a}"]${more}`).first().click();
  page.shoot = async (files = [ICON], how = () => page.act("ai-photo")) => { const fc = page.waitForEvent("filechooser"); await how(); await (await fc).setFiles(files); };
  page.say = async t => { await page.fill("#in-search", t); await page.act("ai-text"); await page.waitForSelector('[data-act="meal-confirm"]'); };
  page.shut = async () => { await page.mouse.click(200, 5); await page.waitForTimeout(350); };
  page.txt = s => page.locator(s).first().textContent();
  return page;
}
const cases = {
  async "renamed dish is not logged as the old food"() {
    const p = await open("rename", { foods: [food("uf-a", "Beef Noodle Soup", 110, { aka: "牛肉面" })], reply: () => mealOf(item("Beef Noodle Soup", "牛肉面", 500, 60)) });
    await p.say("一碗面");
    if (!/550/.test(await p.txt("#meal-total")) || !/Beef Noodle Soup · 110/.test(await p.txt("#mm-0"))) fail("stored food not shown in the panel: " + await p.txt("#meal-total"));
    await p.fill('[data-mname="0"]', "Vegetable Noodle Soup");
    if (!/300 kcal/.test(await p.txt("#meal-total")) || await p.txt("#mm-0")) fail("panel did not follow the new name: " + await p.txt("#meal-total"));
    await p.act("meal-confirm");
    const e = (await p.get(LOG)).pop(), f = (await p.get(UF)).pop();
    if (e.name !== "Vegetable Noodle Soup" || e.kcal !== 300 || f.name !== e.name || f.aka) fail("renamed dish: " + JSON.stringify([e, f]));
  },
  async "button total equals the saved total"() {
    const p = await open("total", { foods: [food("uf-s", "Snail Noodles", 110, { aka: "螺蛳粉" })], reply: () => mealOf(item("Luosifen Rice Noodles", "螺蛳粉", 500, 85), item("Iced Tea", "冰红茶", 300, 40)) });
    await p.say("螺蛳粉一大碗加冰红茶");
    const shown = Number((await p.txt("#meal-total")).match(/(\d+) kcal/)[1]);
    await p.act("meal-confirm");
    const two = (await p.get(LOG)).slice(-2);
    if (shown !== 670 || two[0].kcal + two[1].kcal !== shown) fail("shown " + shown + ", saved " + two.map(e => e.kcal));
    // An item without a name stops the save instead of disappearing
    await p.say("再来一份"); await p.fill('[data-mname="1"]', "");
    const n = (await p.get(LOG)).length;
    await p.act("meal-confirm");
    if ((await p.get(LOG)).length !== n || !(await p.locator('[data-mname="1"].bad').count())) fail("item without a name was dropped silently");
  },
  async "rejected database numbers do not come back"() {
    const off = JSON.parse(JSON.stringify(MOCK.off));
    Object.assign(off.product.nutriments, { "energy-kcal_100g": 420, proteins_100g: 10, fat_100g: 20, carbohydrates_100g: 48 });
    const label = { name: "Tesco Bran Loaf", zh: "", per_100g: { kcal: 220, protein: 8, fat: 3, carb: 38 }, pack_kcal: null, pack_grams: null, read: { kcal: true, protein: true, fat: false, carb: true }, barcode: CODE };
    const p = await open("rejected", { off, reply: s => /营养数据查找员/.test(s) ? '{"found":false}' : JSON.stringify({ ...JSON.parse(MOCK.label), ...label }) });
    await p.fill("#in-search", CODE); await p.act("scan-code");
    await p.waitForSelector('[data-act="scan-save"]');
    await p.shoot([ICON], () => p.act("scan-ai-label"));
    await p.waitForSelector('[data-act="draft-log"]');
    const v = await p.$$eval("[data-dper]", els => els.map(e => e.value).join("/"));
    if (v !== "220/8/3/38") fail("rejected numbers used again: " + v);
    await p.act("draft-save");
    if ((await p.get(UF)).pop().barcode !== CODE) fail("scanned barcode not saved with the food");
  },
  async "corrected food replaces the linked one for its barcode"() {
    const p = await open("relink", { settings: { barcode_map: { [CODE]: "tesco-multiseed-bread" } }, reply: () => MOCK.photo("package", { read: { kcal: true, protein: true, fat: true, carb: true }, per_100g: { kcal: 220, protein: 9, fat: 4, carb: 37 }, pack_kcal: null }) });
    await p.shoot([png]); await p.waitForSelector('[data-act="ai-force"]');
    await p.act("ai-force"); await p.waitForSelector('[data-act="draft-save"]'); await p.act("draft-save");
    const id = (await p.get(UF)).pop().id;
    if ((await p.get(SET)).barcode_map[CODE]) fail("old barcode link kept");
    await p.waitForTimeout(350); await p.fill("#in-search", CODE); await p.act("scan-code");
    if (await p.locator(".sheet-b").getAttribute("data-food") !== id) fail("scan still opens the old food");
  },
  async "deleted food can be scanned again"() {
    const p = await open("deleted", { reply: () => null }), pair = ["uf-mtwo4ipo", "tesco-multiseed-bread"];   // [duplicate, the food it was merged into]
    await p.evaluate(([k, id, c]) => { const a = JSON.parse(localStorage.getItem(k)); a.find(f => f.id === id).barcode = c; localStorage.setItem(k, JSON.stringify(a)); }, [UF, pair[0], CODE]);
    await p.reload(); await p.waitForTimeout(300);
    await p.fill("#in-search", CODE); await p.act("scan-code");
    if (await p.locator(".sheet-b").getAttribute("data-food") !== pair[1]) fail("merged duplicate does not open the kept food");
    await p.shut();
    // A duplicate whose kept food is a personal one that he deleted: the duplicate itself opens
    await p.evaluate(([k, c]) => { const a = JSON.parse(localStorage.getItem(k)).filter(f => f.id !== "uf-mtwo4ipo");
      a.push({ id: "uf-mtszgo1x", name: "汤达人", per_100g: { kcal: 407, protein: 7.1, fat: 19.5, carb: 50.6 }, portions: [{ label: "整包", grams: 130 }], default_portion: "整包", confidence: "low", barcode: c });
      localStorage.setItem(k, JSON.stringify(a)); }, [UF, CODE]);
    await p.reload(); await p.waitForTimeout(300);
    await p.fill("#in-search", CODE); await p.act("scan-code"); await p.waitForTimeout(200);
    if (await p.locator('.sheet-b[data-food="uf-mtszgo1x"]').count() !== 1) fail("barcode of a deleted food opens nothing");
  },
  async "late save goes to the day of the photo"() {
    const p = await open("late", { now: "2026-10-06T22:30:00", reply: s => /食物照片识别器/.test(s) ? MOCK.photo("meal") : MOCK.meal });
    await p.shoot(); await p.waitForSelector('[data-act="meal-confirm"]');
    if (await p.locator(".ts-note").count()) fail("date note shown for a normal save");
    await p.shut();
    await p.clock.setFixedTime(new Date("2026-10-07T08:00:00"));
    await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await p.waitForTimeout(200);
    if (!/10\/06/.test(await p.txt(".pend"))) fail("unsaved row shows no date: " + await p.txt(".pend"));
    await p.act("ai-resume");
    if (!/10\/06/.test(await p.txt(".ts-note"))) fail("no date note in the panel");
    await p.act("meal-confirm");
    if ((await p.get(LOG)).slice(-2).some(e => e.ts !== "2026-10-06T22:30")) fail("late save: " + (await p.get(LOG)).pop().ts);
    if (!/10\/06/.test(await p.txt(".toast"))) fail("toast does not name the day");
    // Filling in a past day, away for 12 minutes with the panel open: still that day
    await p.locator('.wk-d[data-date="2026-10-05"]').click(); await p.shoot(); await p.waitForSelector('[data-act="meal-confirm"]');
    await p.evaluate(() => { Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
    await p.clock.setFixedTime(new Date("2026-10-07T08:12:00"));
    await p.evaluate(() => { Object.defineProperty(document, "hidden", { value: false, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
    await p.act("meal-confirm");
    if ((await p.get(LOG)).pop().ts.slice(0, 10) !== "2026-10-05") fail("past-day meal moved to " + (await p.get(LOG)).pop().ts);
    // An ordinary tap afterwards is stamped now
    await p.act("back-today").catch(() => {}); await p.locator('.chip[data-act="quick-log"]').first().click();
    if ((await p.get(LOG)).pop().ts !== "2026-10-07T08:12") fail("quick record after a late save: " + (await p.get(LOG)).pop().ts);
  },
  async "a result can be moved to the day being viewed"() {
    const p = await open("move", { now: "2026-10-07T00:10:00", reply: s => /食物照片识别器/.test(s) ? MOCK.photo("package") : /营养数据查找员/.test(s) ? '{"found":false}' : MOCK.meal });
    await p.shoot(); await p.waitForSelector('[data-act="draft-log"]'); await p.fill("#in-dgrams", "80"); await p.shut();
    await p.locator('.wk-d[data-date="2026-10-06"]').click(); await p.act("ai-resume");
    if (!/10\/07/.test(await p.txt(".ts-note")) || !/改记到 10\/06/.test(await p.txt('[data-act="draft-day"]'))) fail("no link to move the result");
    await p.act("draft-day");
    if (await p.inputValue("#in-dgrams") !== "80" || await p.locator('[data-act="draft-day"]').count()) fail("moving lost the grams or kept the link");
    await p.act("draft-log");
    const e = (await p.get(LOG)).pop();
    if (e.ts !== "2026-10-06T00:10" || e.grams !== 80) fail("moved result: " + JSON.stringify(e));
    // Moved, then recognised again as the other kind while viewing today: still the day he chose
    await p.act("back-today"); await p.shoot(); await p.waitForSelector('[data-act="draft-log"]'); await p.shut();
    await p.locator('.wk-d[data-date="2026-10-06"]').click(); await p.act("ai-resume"); await p.act("draft-day"); await p.shut();
    if (!/10\/06/.test(await p.txt(".pend"))) fail("unsaved row keeps the old day");
    await p.act("back-today"); await p.act("ai-resume"); await p.act("ai-switch"); await p.waitForSelector('[data-act="meal-confirm"]');
    if (!/10\/06/.test(await p.txt(".ts-note"))) fail("switching the kind dropped the chosen day");
    await p.act("meal-confirm");
    if ((await p.get(LOG)).pop().ts !== "2026-10-06T00:10") fail("switched after moving: " + (await p.get(LOG)).pop().ts);
    // Renaming inside a sheet that belongs to another day keeps that day
    await p.shoot(); await p.waitForSelector('[data-act="draft-use-food"]'); await p.shut();
    await p.clock.setFixedTime(new Date("2026-10-08T07:00:00")); await p.act("ai-resume"); await p.act("draft-use-food");
    await p.act("rename-open"); await p.fill("#in-rename", "My Yogurt"); await p.act("rename-save"); await p.act("pick-portion");
    if ((await p.get(LOG)).pop().ts.slice(0, 10) !== "2026-10-07") fail("rename lost the day: " + (await p.get(LOG)).pop().ts);
  },
  async "several photos with one known package"() {
    const p = await open("several", { foods: [food("uf-k", "Known Wrap", 230, { barcode: CODE })], reply: () => MOCK.photo("meal") });
    await p.shoot([ICON, png]); await p.waitForSelector('[data-act="ai-force"]');
    if (p.ai || !/2 张照片/.test(await p.txt(".sheet-b .note")) || !/全部照片/.test(await p.txt('[data-act="ai-force"]'))) fail("no way to send all photos");
    await p.act("ai-force"); await p.waitForSelector('[data-act="meal-confirm"]');
    if (p.ai !== 1) fail("all photos not sent");
  },
  async "failed photo can be sent again"() {
    let down = true;
    const p = await open("retry", { reply: () => down ? "not json" : MOCK.photo("meal") });
    await p.shoot(); await p.waitForSelector('.toast [data-toast="act"]');
    down = false;
    await p.locator('.toast [data-toast="act"]').click(); await p.waitForSelector('[data-act="meal-confirm"]');
  },
  async "editing keeps his words, importing an old backup does not double"() {
    const p = await open("edit", { log: [{ id: "g1", ts: "2026-10-06T09:00", food_id: null, name_raw: "薯条", grams: null, kcal: 400, protein: null, confidence: "guess", pending: true, amount_note: "全部" }], reply: () => null });
    await p.act("edit-entry", '[data-id="g1"]'); await p.fill("#in-gkcal", "650"); await p.act("confirm-guess");
    const g = (await p.get(LOG)).find(e => e.id === "g1");
    if (g.kcal !== 650 || g.name_raw !== "薯条") fail("estimate edit rewrote the name: " + JSON.stringify(g));
    const before = await p.evaluate(P => { const g = n => JSON.parse(localStorage.getItem(P + n + ".v1")); return { schema: "caltrk-export.v1", exported_at: "2026-10-06T09:20", log: g("log"), weight: g("weight"), days: g("days"), training: g("training"), user_foods: g("userfoods"), settings: g("settings") }; }, P);
    const id = await p.locator('[data-act="edit-entry"]:not([data-id="g1"])').first().getAttribute("data-id");
    await p.act("edit-entry", `[data-id="${id}"]`); await p.fill("#in-grams", "77"); await p.act("confirm-grams");
    const day = async () => (await p.get(LOG)).filter(e => e.ts.startsWith("2026-10-06")).reduce((a, e) => a + e.kcal, 0);
    const n = (await p.get(LOG)).length, k = await day();
    const file = path.join(tmp, "backup.json"); fs.writeFileSync(file, JSON.stringify(before));
    await p.locator('.tabs [data-tab="export"]').click();
    await p.shoot([file], () => p.act("do-import")); await p.waitForTimeout(500);
    if ((await p.get(LOG)).length !== n || await day() !== k) fail("import brought the edited entry back: " + n + " → " + (await p.get(LOG)).length);
  },
};
await Promise.all(Object.entries(cases).map(([name, run]) => run().catch(e => fail(name + ": " + e.message.split("\n").slice(0, 3).join(" ")))));
console.log("fixes: " + Object.keys(cases).length + " cases run");
fs.rmSync(tmp, { recursive: true, force: true });
await browser.close();
process.exit(ok ? 0 : 1);
