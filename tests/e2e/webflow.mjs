// v2.9, second half: what happens around a background check. Numbers typed by hand survive, results land on the right food,
// switching back really goes back, what the panel shows is what gets logged, and the offline splitter picks sane amounts.
// Usage: node tests/e2e/webflow.mjs <url>
import { chromium } from "playwright";
import { MOCK } from "./fixture.mjs";
import { LOG, SET, UF, food, opener } from "./open.mjs";

const browser = await chromium.launch();
let ok = true;
const fail = m => { console.log("FAIL:", m); ok = false; };
const open = opener(browser, process.argv[2], fail), CODE = "5057753936686", ALL = { kcal: true, protein: true, fat: true, carb: true };
const NONE = { kcal: false, protein: false, fat: false, carb: false };
const per = (kcal, protein, fat, carb) => ({ kcal, protein, fat, carb });
const web = (per_100g, o = {}) => JSON.stringify({ level: "official", matched_name: "Tesco Crispy Slices 350G", per_100g, pack_grams: 350, portion_grams: 147, source: "https://www.tesco.com/shop/en-GB/products/1", ...o });
const pack = (per_100g, o = {}) => MOCK.photo("package", { name: "Tesco Crispy Slices", zh: "", per_100g, read: ALL, pack_kcal: null, pack_grams: null, ...o });
const isWeb = s => /营养数据查找员/.test(s), box = p => p.txt("#web-box"), st = p => p.locator(".webrow").first().getAttribute("data-st");
const nums = p => p.$$eval("[data-dper],[data-sper]", els => els.map(e => e.value).join("/"));
const last = async (p, k) => (await p.get(k)).pop();
const SITE = web(per(216, 3.4, 11, 24.2)), LABEL = pack(per(317, 5, 16.2, 35.6));
const settle = p => p.waitForTimeout(150);
/* a photo result whose check answers only when done(reply) is called */
async function held(name, label, o = {}) {
  let done; const wait = new Promise(r => { done = r; }), seen = [];
  const p = await open(name, { reply: (s, n) => { if (!isWeb(s)) return label; seen.push(n); return seen.length === 1 ? wait : (o.next || SITE); }, ...o });
  await p.shoot(); await p.waitForSelector('[data-act="draft-log"]');
  return [p, done, seen];
}
const scan = async p => { await p.fill("#in-search", CODE); await p.act("scan-code"); await p.waitForSelector('[data-act="scan-save"]'); };
const show = async (p, id, q) => { await p.fill("#in-search", q); await p.act("open-food", `[data-food="${id}"]`); await p.waitForSelector('[data-act="pick-portion"]'); };
const cases = {
  async "typed numbers survive a check that ends after saving"() {
    const [p, done] = await held("typed", LABEL);
    await p.fill('[data-dper="kcal"]', "330"); await p.fill("#in-dgrams", "100"); await p.act("draft-log");
    done(SITE); await p.waitForFunction(k => Object.keys((JSON.parse(localStorage.getItem(k)).web) || {}).length, SET);
    if ((await last(p, LOG)).kcal !== 330 || (await p.get(SET)).web[(await last(p, UF)).id].on) fail("typed: overwritten " + JSON.stringify(await last(p, LOG)));
    let go; const w2 = new Promise(r => { go = r; }), q = await open("typed-scan", { off: MOCK.off, reply: () => w2 });
    await scan(q); await q.fill('[data-sper="kcal"]', "290"); await q.fill('[data-sper="fat"]', "8.6"); await q.act("scan-save");
    await q.fill("#in-grams", "100"); await q.act("confirm-grams");
    go(web(per(231, 10.4, 5.6, 33))); await q.waitForFunction(k => Object.keys((JSON.parse(localStorage.getItem(k)).web) || {}).length, SET);
    if ((await last(q, LOG)).kcal !== 290) fail("typed-scan: overwritten " + JSON.stringify(await last(q, LOG)));
  },
  async "an estimate still replaces placeholder numbers after logging"() {
    const [p, done] = await held("late-est", pack({ kcal: null, protein: null, fat: null, carb: null }, { read: NONE }));
    await p.fill("#in-dgrams", "100"); await p.act("draft-log");
    done(web(per(120, 4, 3, 19), { level: "estimate", source: null })); await p.waitForFunction(() => /120/.test((document.querySelector(".toast") || {}).textContent || ""));
    if ((await last(p, LOG)).kcal !== 120) fail("late-est: " + JSON.stringify(await last(p, LOG)));
  },
  async "zero-calorie drink stays at zero"() {
    const p = await open("zero", { reply: s => isWeb(s) ? null : pack(per(0, 0, 0, 0), { name: "Coca-Cola Zero", read: NONE }) });
    await p.shoot(); await p.checked();
    if (await nums(p) !== "0/0/0/0") fail("zero: " + await nums(p));
  },
  async "switching back works for a food saved with the site's numbers"() {
    const p = await open("back", { reply: s => isWeb(s) ? SITE : LABEL });
    await p.shoot(); await p.checked(); await p.act("draft-save");
    const id = (await last(p, UF)).id; await show(p, id, "crispy slices");
    await p.act("web-back");
    if (!/317 kcal/.test(await p.txt("#sheet .meta"))) fail("back: header " + await p.txt("#sheet .meta"));
    await p.fill("#in-grams", "100"); await p.act("confirm-grams");
    if ((await last(p, LOG)).kcal !== 317) fail("back: logged " + (await last(p, LOG)).kcal);
  },
  async "typed grams: preview, header and log agree after a switch, lists follow"() {
    const p = await open("grams", { foods: [food("uf-w", "Old Slices", 300)], settings: { quick: { pins: ["uf-w"], hidden: [] } }, reply: () => SITE });
    await show(p, "uf-w", "old slices"); await p.fill("#in-grams", "150"); await p.act("web-again"); await p.checked(); await p.act("web-use");
    if (!/324 kcal/.test(await p.txt("#grams-preview")) || !/216 kcal/.test(await p.txt("#sheet .meta"))) fail("grams: " + await p.txt("#grams-preview") + await p.txt("#sheet .meta"));
    await p.act("confirm-grams"); if ((await last(p, LOG)).kcal !== 324) fail("grams: logged " + (await last(p, LOG)).kcal);
    await p.act("edit-entry", `[data-id="${(await last(p, LOG)).id}"]`); await p.act("web-back"); await p.shut();
    if (!/300/.test(await p.txt('#panel-today [data-food="uf-w"], [data-food="uf-w"]'))) fail("grams: quick button keeps the old number");
  },
  async "a result never lands in another food's panel"() {
    let done; const wait = new Promise(r => { done = r; }), p = await open("other", { off: MOCK.off, foods: [food("uf-w", "Old Slices", 300)], reply: () => wait });
    await scan(p); await p.shut(); await show(p, "uf-w", "old slices"); done(web(per(231, 10.4, 5.6, 33))); await p.waitForTimeout(400);
    if (/231/.test(await box(p))) fail("other: " + await box(p));
    const [d, end] = await held("other-photo", LABEL, { foods: [food("uf-w", "Old Slices", 300)] });
    await d.shut(); await show(d, "uf-w", "old slices"); end(SITE); await d.waitForTimeout(400);
    if (/216|317/.test(await box(d))) fail("other-photo: " + await box(d));
    await d.shut(); await d.fill("#in-search", ""); await d.act("ai-resume");
    if (await nums(d) !== "216/3.4/11/24.2") fail("other-photo: resumed with " + await nums(d));
  },
  async "renamed while checking: looked up again under the new name"() {
    const [p, done, seen] = await held("rename", pack(per(216, null, null, 24.2), { read: { ...ALL, protein: false, fat: false } }), { next: web(per(216, 6, 9, 25), { matched_name: "Walkers Baked Crisps" }) });
    await p.fill("#in-dname", "Walkers Baked Crisps"); await p.locator("#in-dgrams").focus();
    done(SITE); await p.waitForTimeout(100); await p.checked();
    if (seen.length !== 2 || await nums(p) !== "216/6/9/24.2") fail("rename: " + seen.length + " " + await nums(p) + await box(p));
  },
  async "a shortened name is still the same product"() {
    const [p, done, seen] = await held("shorter", LABEL);
    await p.fill("#in-dname", "Crispy Slices"); await p.locator("#in-dgrams").focus(); done(SITE); await p.checked();
    if (seen.length !== 1 || await nums(p) !== "216/3.4/11/24.2") fail("shorter: " + seen.length + " " + await nums(p));
  },
  async "checking again keeps what he switched back to, and a filled number survives switching there and back"() {
    const est = web(per(300, 9, 12, 38), { level: "estimate", source: null });
    let p = await open("again", { reply: s => isWeb(s) ? est : pack(per(270, 7.6, 18, 45.5)) });
    await p.shoot(); await p.checked(); await p.act("web-use"); await p.act("draft-save");
    await show(p, (await last(p, UF)).id, "crispy slices"); await p.act("web-back"); await p.act("web-again"); await settle(p); await p.checked();
    if (!/270 kcal/.test(await p.txt("#sheet .meta"))) fail("again: " + await p.txt("#sheet .meta") + await box(p));
    p = await open("part", { reply: s => isWeb(s) ? web(per(330, 8.1, 13, 43.9)) : pack(per(290, 7.6, null, 45.5), { read: { ...ALL, fat: false } }) });
    await p.shoot(); await p.checked(); await p.act("draft-save");
    await show(p, (await last(p, UF)).id, "crispy slices"); await p.act("web-use"); await p.act("web-back");
    if (!/290 kcal · 蛋白 7.6 · 脂肪 13 /.test(await p.txt("#sheet .meta"))) fail("part: " + await p.txt("#sheet .meta"));
  },
  async "the box never says the numbers clash when they add up"() {
    const est = web(per(356, 10, 2, 67), { level: "estimate", source: null });
    let p = await open("bran", { reply: s => isWeb(s) ? est : pack(per(334, 14, 3.5, 48)) });
    await p.shoot(); await p.checked(); if (/对不上/.test(await box(p))) fail("bran: " + await box(p));
    p = await open("fixed", { reply: s => isWeb(s) ? est : pack(per(270, 7.6, 0.2, 35)) });
    await p.shoot(); await p.checked(); if (!/对不上/.test(await box(p))) fail("fixed: no offer " + await box(p));
    await p.fill('[data-dper="fat"]', "11"); if (/对不上/.test(await box(p))) fail("fixed: still " + await box(p));
    await p.act("draft-save"); if ((await p.get(SET)).web[(await last(p, UF)).id].bad) fail("fixed: saved as clashing");
  },
  async "typed after the check, then switched there and back"() {
    const p = await open("after", { reply: s => isWeb(s) ? web(per(330, 8.1, null, 43.9)) : pack(per(270, 7.6, 5.7, 45.5)) });
    await p.shoot(); await p.checked(); await p.fill('[data-dper="fat"]', "13"); await p.act("web-use");
    if (await nums(p) !== "330/8.1/13/43.9") fail("after: use " + await nums(p));
    await p.act("web-back"); if (await nums(p) !== "270/7.6/13/45.5") fail("after: back " + await nums(p));
  },
  async "a scanned food is not checked against its own source"() {
    const p = await open("self", { off: MOCK.off, foods: [food("uf-b", "Batch Loaf", 263, { src: "barcode", barcode: CODE, per_100g: per(263, 10.4, 5.6, 40.1) })], reply: () => null });
    await show(p, "uf-b", "batch loaf"); await p.act("web-again"); await p.checked();
    if (await st(p) !== "none" || !await p.locator('#web-box [data-act="web-again"]').count()) fail("self: " + await box(p));
  },
  async "an entry on a merged duplicate opens the food that was kept"() {
    const foods = [["uf-mu79a2v8", 184], ["uf-mtojigxq", 230]].map(([id]) => food(id, "Tesco Sweet Chilli Salmon", 242, { per_100g: per(242, 21.3, 15.6, 3.9), portions: [{ label: "整包", grams: 230 }], default_portion: "整包" }));
    const e = { id: "s1", ts: "2026-09-08T13:31", food_id: "uf-mtojigxq", name: "x", portion: "整包", grams: 230, kcal: 557, protein: 49, fat: 35.9, carb: 9, confidence: "low", pending: false };
    const p = await open("merged", { foods, log: [e], now: "2026-09-08T20:00:00", reply: () => null }), get = async () => (await p.get(LOG)).find(x => x.ts === e.ts);
    if ((await get()).kcal !== 445) fail("merged: not recalculated " + JSON.stringify(await get()));
    await p.act("edit-entry", '[data-id="s1"]');
    if (/230 g/.test(await p.txt(".portions"))) fail("merged: raw pack still offered " + await p.txt(".portions"));
    await p.fill("#in-grams", "230"); await p.act("confirm-grams"); await p.reload(); await settle(p);
    if ((await get()).grams !== 230) fail("merged: his own edit was undone " + JSON.stringify(await get()));
  },
  async "text split without AI: names, counts and exact matches"() {
    const p = await open("split", { foods: [food("uf-c", "Tzatziki Wrap", 224, { aka: "黄瓜酱鸡肉卷" })], reply: () => null });
    const total = async t => { await p.fill("#in-search", ""); await p.say(t); const n = Number((await p.txt("#meal-total")).match(/(\d+) kcal/)[1]); await p.shut(); return n; };
    for (const [t, lo, hi] of [["三文鱼", 150, 450], ["五花肉", 200, 900], ["10个饺子", 200, 600], ["5个鸡块", 150, 350], ["10颗杏仁", 40, 120], ["半只北京烤鸭", 500, 1300], ["两个可乐", 240, 320], ["3颗巧克力", 80, 150], ["两个鸡蛋", 110, 200], ["黄瓜", 5, 60], ["grapes", 30, 160], ["200克鸡胸肉", 200, 400]]) {
      const n = await total(t); if (n < lo || n > hi) fail("split: " + t + " → " + n + " kcal");
    }
  },
};
await Promise.all(Object.entries(cases).map(([name, run]) => run().catch(e => fail(name + ": " + e.message.split("\n").slice(0, 4).join(" ")))));
console.log("around a background check: " + Object.keys(cases).length + " cases run");
await browser.close();
process.exit(ok ? 0 : 1);
