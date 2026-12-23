// Opens the app in its own page with the fixture data plus whatever a case needs. Shared by fixes.mjs and official.mjs.
import path from "node:path";
import { NOW, buildFixture, claudeReply } from "./fixture.mjs";

const P = "caltrk7f3a.";
export const LOG = P + "log.v1", UF = P + "userfoods.v1", SET = P + "settings.v1";
export const ICON = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../apple-touch-icon.png");
export const food = (id, name, kcal, o = {}) => ({ id, name, per_100g: { kcal, protein: 5, fat: 3, carb: 10 }, portions: [{ label: "一份", grams: 100 }],
  default_portion: "一份", confidence: "low", added: "2026-10-01", ...o });
export const opener = (browser, url, fail) =>
/* o: foods (added to My foods), settings, log, reply(sys, n) → AI text (or a promise; nothing = no connection), off (Open Food Facts JSON) */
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
    const t = await o.reply(r.request().postDataJSON().system, page.ai);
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
  page.checked = () => page.waitForSelector('.webrow:not([data-st="busy"])');   // the background check against the shop's site is done
  page.txt = s => page.locator(s).first().textContent();
  return page;
}
