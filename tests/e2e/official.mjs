// v2.9: package photos and scans are checked against the shop's own site in the background, stored foods on a tap,
// and nothing ends in a bare error: there is always an estimate that can be logged.
// Usage: node tests/e2e/official.mjs <url>
import { chromium } from "playwright";
import { MOCK } from "./fixture.mjs";
import { LOG, SET, UF, food, opener } from "./open.mjs";

const browser = await chromium.launch();
let ok = true;
const fail = m => { console.log("FAIL:", m); ok = false; };
const open = opener(browser, process.argv[2], fail), CODE = "5057753936686", ALL = { kcal: true, protein: true, fat: true, carb: true };
const per = (kcal, protein, fat, carb) => ({ kcal, protein, fat, carb });
const web = (per_100g, o = {}) => JSON.stringify({ level: "official", matched_name: "Tesco Crispy Slices 350G", per_100g, pack_grams: 350, portion_grams: 147, source: "https://www.tesco.com/shop/en-GB/products/1", ...o });
const pack = (per_100g, o = {}) => MOCK.photo("package", { name: "Tesco Crispy Slices", zh: "", per_100g, read: ALL, pack_kcal: null, pack_grams: null, ...o });
const isWeb = s => /营养数据查找员/.test(s), box = p => p.txt("#web-box"), st = p => p.locator(".webrow").first().getAttribute("data-st");
const nums = p => p.$$eval("[data-dper],[data-sper]", els => els.map(e => e.value).join("/"));
const last = async (p, k) => (await p.get(k)).pop();
async function shoot(name, label, w, o = {}) {
  const p = await open(name, { reply: s => isWeb(s) ? w : label, ...o });
  await p.shoot(); await p.waitForSelector('[data-act="draft-log"]'); await p.checked();
  return p;
}
const cases = {
  async "same numbers"() {
    const p = await shoot("same", pack(per(216, 3.4, 11, 24.2)), web(per(217, 3.4, 11, 24)));
    if (await st(p) !== "same" || !/和官网一致/.test(await box(p)) || await nums(p) !== "216/3.4/11/24.2") fail("same: " + await box(p) + await nums(p));
    await p.act("draft-save");
    const f = await last(p, UF);
    if (!/和官网（tesco.com）一致/.test(f.note) || (await p.get(SET)).web[f.id].st !== "same") fail("same: not kept with the food " + f.note);
  },
  async "per-pack column read as per 100 g"() {
    const p = await shoot("column", pack(per(317, 5, 16.2, 35.6)), web(per(216, 3.4, 11, 24.2)));
    if (await nums(p) !== "216/3.4/11/24.2" || !/已换成官网的数/.test(await box(p)) || !/317 kcal/.test(await box(p))) fail("column: " + await nums(p) + await box(p));
    await p.act("web-back"); if (await nums(p) !== "317/5/16.2/35.6") fail("column: cannot go back");
    await p.act("web-use"); await p.act("draft-log");
    if ((await last(p, UF)).per_100g.kcal !== 216) fail("column: saved " + JSON.stringify(await last(p, UF)));
  },
  async "a plausible label is kept, the shop's numbers are one tap away"() {
    const p = await shoot("differ", pack(per(270, 7.6, 5.7, 45.5)), web(per(330, 8.1, 13, 43.9)));
    if (await st(p) !== "diff" || await nums(p) !== "270/7.6/5.7/45.5") fail("differ: " + await box(p) + await nums(p));
    await p.act("web-use"); if (await nums(p) !== "330/8.1/13/43.9") fail("differ: switch did nothing");
    await p.fill('[data-dper="kcal"]', "300"); await p.act("draft-save");
    const f = await last(p, UF), w = (await p.get(SET)).web[f.id];
    if (f.per_100g.kcal !== 300 || w.on || w.base.kcal !== 300) fail("differ: a number typed by hand was overridden " + JSON.stringify([f.per_100g, w]));
  },
  async "unread numbers: filled from the site, or estimated"() {
    const label = pack(per(216, 0, 0, 24.2), { read: { ...ALL, protein: false, fat: false } });
    let p = await shoot("fill", label, web(per(216, 3.4, 11, 24.2)));
    if (await st(p) !== "filled" || await nums(p) !== "216/3.4/11/24.2") fail("fill: " + await box(p) + await nums(p));
    p = await shoot("guess", label, web(per(210, 4, 10.5, 24), { level: "estimate", source: null }));
    if (await st(p) !== "est" || await nums(p) !== "216/4/10.5/24.2" || await p.locator("[data-dper].est").count() !== 2) fail("guess: " + await box(p) + await nums(p));
    p = await shoot("offline", label, null);
    const v = (await nums(p)).split("/").map(Number);
    if (await st(p) !== "none" || v.some(x => !(x > 0))) fail("offline: numbers missing " + v + await box(p));
    await p.act("draft-log");
    if (!((await last(p, LOG)).kcal > 0)) fail("offline: not logged");
  },
  async "logged before the check is done"() {
    let done; const wait = new Promise(r => { done = r; });
    const p = await open("early", { reply: s => isWeb(s) ? wait : pack(per(317, 5, 16.2, 35.6)) });
    await p.shoot(); await p.waitForSelector('[data-act="draft-log"]');
    if (await st(p) !== "busy") fail("early: panel waited for the check");
    await p.fill("#in-dgrams", "100"); await p.act("draft-log");
    if ((await last(p, LOG)).kcal !== 317) fail("early: first number " + (await last(p, LOG)).kcal);
    done(web(per(216, 3.4, 11, 24.2)));
    await p.waitForFunction(() => /216/.test((document.querySelector(".toast") || {}).textContent || ""));
    const e = await last(p, LOG);
    if (e.kcal !== 216 || e.carb !== 24.2) fail("early: entry not corrected " + JSON.stringify(e));
    await p.reload(); await p.waitForTimeout(300); await p.act("edit-entry", `[data-id="${e.id}"]`);
    if (!/已换成官网的数/.test(await box(p))) fail("early: result not kept after a reload");
  },
  async "stored food: check, switch, correct old entries, switch back"() {
    const log = [1, 2].map(i => ({ id: "w" + i, ts: `2026-10-0${i}T12:00`, food_id: "uf-w", name: "Old Slices", portion: "100 g", grams: 100, kcal: 300, protein: 5, fat: 3, carb: 10, confidence: "low", pending: false }));
    const p = await open("stored", { foods: [food("uf-w", "Old Slices", 300)], log, reply: () => web(per(216, 3.4, 11, 24.2)) });
    const show = async () => { await p.fill("#in-search", "old slices"); await p.act("open-food", '[data-food="uf-w"]'); await p.waitForSelector('[data-act="pick-portion"]'); };
    await show(); await p.act("web-again"); await p.checked();
    if (await st(p) !== "diff" || (await p.get(LOG)).find(e => e.id === "w1").kcal !== 300) fail("stored: changed without asking " + await box(p));
    await p.act("web-use");
    if (!/216 kcal/.test(await p.txt('[data-act="pick-portion"]'))) fail("stored: portion not updated " + await p.txt('[data-act="pick-portion"]'));
    if (!/以前记的 2 条/.test(await box(p))) fail("stored: no offer for old entries " + await box(p));
    await p.act("web-past");
    if (/以前记的/.test(await box(p))) fail("stored: the offer stays after it is used");
    if ((await p.get(LOG)).filter(e => e.food_id === "uf-w").some(e => e.kcal !== 216)) fail("stored: old entries not corrected");
    await p.act("web-back");
    if (!/300 kcal/.test(await p.txt('[data-act="pick-portion"]'))) fail("stored: cannot switch back");
  },
  async "scan: crowd numbers replaced, unknown code found on the site or estimated"() {
    const scan = async p => { await p.fill("#in-search", CODE); await p.act("scan-code"); };
    let p = await open("crowd", { off: MOCK.off, reply: () => web(per(231, 10.4, 5.6, 33)) });
    await scan(p); await p.waitForSelector('[data-act="scan-save"]'); await p.checked();
    if (await nums(p) !== "231/10.4/5.6/33" || !/网友录入/.test(await box(p))) fail("crowd: " + await nums(p) + await box(p));
    await p.act("scan-save"); if ((await last(p, UF)).per_100g.kcal !== 231) fail("crowd: saved the old numbers");
    p = await open("found", { reply: () => web(per(216, 3.4, 11, 24.2)) });
    await scan(p); await p.waitForSelector('[data-act="scan-save"]');
    if (await nums(p) !== "216/3.4/11/24.2") fail("found: " + await nums(p));
    await p.act("scan-save"); if ((await last(p, UF)).barcode !== CODE) fail("found: barcode not saved");
    p = await open("missing", { reply: () => '{"level":"unknown","per_100g":null}' });
    await scan(p); await p.checked(); await p.act("scan-est");
    const e = await last(p, LOG); if (!(e.kcal > 0) || !e.pending) fail("missing: no estimate logged " + JSON.stringify(e));
  },
  async "photo or text the AI cannot handle still gives an estimate"() {
    let p = await open("nophoto", { reply: () => null });
    await p.shoot(); await p.waitForSelector("#in-fbkcal");
    const n = (await p.get(LOG)).length, k = Number(await p.inputValue("#in-fbkcal"));
    if (!(k >= 150)) fail("nophoto: estimate " + k);
    await p.act("fb-log");
    const e = await last(p, LOG); if ((await p.get(LOG)).length !== n + 1 || e.kcal !== k || p.dialogs.length) fail("nophoto: " + JSON.stringify([e, p.dialogs]));
    p = await open("notext", { reply: () => null });
    await p.fill("#in-search", "zzqq 杂烩"); await p.act("ai-text"); await p.waitForSelector("#in-fbkcal");
    if (await p.inputValue("#in-fbname") !== "zzqq 杂烩") fail("notext: his words are lost");
    await p.shut(); await p.fill("#in-search", ""); await p.say("一碗米饭，两个鸡蛋");
    if (!/按你存过的食物/.test(await p.txt(".warnbox")) || !(Number((await p.txt("#meal-total")).match(/(\d+) kcal/)[1]) > 150)) fail("notext: not split by the library " + await p.txt("#meal-total"));
  },
  async "past entries follow a corrected food once"() {
    const e = (id, o) => ({ id, ts: "2026-09-05T18:23", food_id: "uf-mtonjb9b", name: "Tesco 土豆片", portion: "80 g", grams: 80, kcal: 253, protein: 4, fat: 13, carb: 28.5, confidence: "low", pending: false, ...o });
    const p = await open("recalc", { foods: [{ ...food("uf-mtonjb9b", "TESCO土豆片", 316), per_100g: per(316, 5, 16.2, 35.6) }], log: [e("r1"), e("r2", { kcal: 200 })], reply: () => null });
    const get = async id => (await p.get(LOG)).find(x => x.id === id);
    if ((await get("r1")).kcal !== 173 || (await get("r1")).orig.kcal !== 253) fail("recalc: " + JSON.stringify(await get("r1")));
    if ((await get("r2")).kcal !== 200) fail("recalc: an entry he changed was touched");
    await p.reload(); await p.waitForTimeout(300);
    if ((await get("r1")).kcal !== 173) fail("recalc: changed twice");
  },
};
await Promise.all(Object.entries(cases).map(([name, run]) => run().catch(e => fail(name + ": " + e.message.split("\n").slice(0, 4).join(" ")))));
console.log("official site and estimates: " + Object.keys(cases).length + " cases run");
await browser.close();
process.exit(ok ? 0 : 1);
