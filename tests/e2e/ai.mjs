// AI flows end to end against a mocked Claude API (POST https://api.anthropic.com/v1/messages):
// what each request carries (model, schema, effort, headers), voice through a fake Web Speech API,
// the one AI record key (packaged food → web search with a pause_turn resume → Opus review → result panel;
// meal; switching the kind without a new photo; nothing lost when the panel is closed), error and refusal messages,
// and the one-time migration away from a ChatAnywhere key. Usage: node tests/e2e/ai.mjs <url>
import path from "node:path";
import { chromium } from "playwright";
import { MOCK, NOW, buildFixture, claudeReply, mockFor } from "./fixture.mjs";

const url = process.argv[2];
const ICON = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../apple-touch-icon.png");
const AI_KEY = "caltrk7f3a.ai.v1";
const fail = m => { console.log("FAIL:", m); process.exitCode = 1; };

// Fake SpeechRecognition: interim result, then a final, and the last final arrives on stop() like real browsers.
// window.__sr.mode: "ok"; "denied-webkit" (Safari: an error before start and no end event at all);
// "denied-chrome" (start, then error, then end); "quiet" (nothing said; stop() ends with "aborted" as iOS does).
const FAKE_SR = `
(() => {
  window.__sr = { mode: "ok", text: ["一碗牛肉面", "加一个卤蛋"] };
  const mk = (t, fin) => Object.assign([{ transcript: t }], { isFinal: fin });
  class FakeSR {
    start() {
      const cfg = window.__sr; this.cfg = cfg; window.__srLast = this;
      setTimeout(() => {
        if (cfg.mode === "denied-webkit") { this.onerror({ error: "not-allowed" }); return; }
        this.onstart && this.onstart();
        if (cfg.mode === "denied-chrome") { this.onerror({ error: "not-allowed" }); setTimeout(() => this.onend(), 30); return; }
        if (cfg.mode === "quiet") return;
        setTimeout(() => this.onresult({ results: [mk(cfg.text[0], false)] }), 40);
        setTimeout(() => this.onresult({ results: [mk(cfg.text[0], true), mk(cfg.text[1], false)] }), 100);
      }, 20);
    }
    stop() {
      if (this.cfg.mode === "quiet") { setTimeout(() => { this.onerror({ error: "aborted" }); this.onend(); }, 20); return; }
      setTimeout(() => { this.onresult({ results: [mk(this.cfg.text[0], true), mk(this.cfg.text[1], true)] }); this.onend && this.onend(); }, 20);
    }
    abort() { setTimeout(() => this.onend && this.onend(), 10); }
  }
  window.SpeechRecognition = FakeSR;
})();`;

const browser = await chromium.launch();
const errors = [], dialogs = [], requests = [];
let photoKind = "package";   // how the mocked model classifies a photo
let reply = null;   // (request) => { status, json } ; null = answer by system prompt
const caRequests = [];
let caReply = null;  // same, for ChatAnywhere

async function open(fx) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  page.on("pageerror", e => errors.push(e.message));
  page.on("dialog", d => { dialogs.push(d.message()); d.accept(); });
  await page.clock.setFixedTime(new Date(NOW));
  await page.addInitScript(FAKE_SR);
  await page.route("https://api.anthropic.com/**", async route => {
    const req = { headers: route.request().headers(), body: route.request().postDataJSON(), url: route.request().url() };
    requests.push(req);
    const r = reply && reply(req);
    if (r) return route.fulfill({ status: r.status || 200, json: r.json });
    const sys = req.body.system;
    await route.fulfill({ json: claudeReply(mockFor(sys, photoKind, "voice")) });
  });
  await page.route("https://api.chatanywhere.org/**", async route => {
    const req = { headers: route.request().headers(), body: route.request().postDataJSON(), url: route.request().url() };
    caRequests.push(req);
    const r = caReply && caReply(req);
    if (r) return route.fulfill({ status: r.status || 200, json: r.json });
    const sys = req.body.messages[0].content;
    const content = mockFor(sys, photoKind);
    await route.fulfill({ json: { choices: [{ message: { content } }] } });
  });
  await page.route("https://world.openfoodfacts.org/**", route => route.fulfill({ status: 404, json: { status: 0 } }));
  await page.goto(url + "apple-touch-icon.png");
  await page.evaluate(fx => { localStorage.clear(); for (const k in fx) localStorage.setItem(k, fx[k]); }, fx);
  await page.goto(url);
  return { ctx, page };
}
const aiCfg = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), AI_KEY);
const userFood = (page, name) => page.evaluate(n => JSON.parse(localStorage.getItem("caltrk7f3a.userfoods.v1")).filter(f => f.name === n)[0], name);

// ── 1. Migration: a ChatAnywhere key is dropped and the user is told to paste an Anthropic key ──
{
  const fx = buildFixture();
  fx[AI_KEY] = JSON.stringify({ key: "sk-chatanywhere-abcdef123", model: "gemini-3.8-flash", model2: "gpt-6-luna", m26: 1, m41: 1 });
  const { ctx, page } = await open(fx);
  const cfg = await aiCfg(page);
  console.log("migrated config:", JSON.stringify(cfg));
  if (cfg.key || cfg.model || cfg.model2 || cfg.m26 || cfg.oldKey !== 1 || cfg.claude !== 1) fail("old ChatAnywhere config not migrated");
  if (!/ChatAnywhere 密钥之前被清掉了/.test(await page.locator("#ai-mod").textContent())) fail("today page does not explain the old key");
  await page.locator('[data-act="ai-photo"]').click();
  if (!/ChatAnywhere 密钥在换成 Claude 时被清掉了/.test(await page.locator("#view-export").textContent())) fail("export page does not explain the switch");
  await page.locator("#ai-key-in").fill("sk-chatanywhere-again99");   // not sk-ant- → confirm, accepted by the handler
  await page.locator('[data-act="save-ai-key"]').click();
  if (!dialogs.some(d => /不像 Anthropic 的 API 密钥/.test(d))) fail("no warning for a non-Anthropic key");
  await page.locator("#ai-key-in").fill("sk-ant-api03-new-key-123");
  await page.locator('[data-act="save-ai-key"]').click();
  const cfg2 = await aiCfg(page);
  if (cfg2.key !== "sk-ant-api03-new-key-123" || cfg2.oldKey) fail("new key not saved or old-key flag kept: " + JSON.stringify(cfg2));
  if (!/已启用 · Claude Sonnet 5\.5/.test(await page.locator("#view-export").textContent())) fail("status row not updated");
  await ctx.close();
  console.log("migration: old key cleared, explained, new key saved");
}

const { page } = await open(buildFixture());

// ── 2. Voice: live transcript, then a low-effort structured text request, review sheet shows what was heard ──
dialogs.length = 0; requests.length = 0;
await page.locator('[data-act="ai-voice"]').click();
await page.waitForSelector('[data-act="voice-stop"]');
await page.waitForTimeout(250);
const live = await page.locator("#voice-heard").textContent();
if (live !== "一碗牛肉面加一个卤蛋") fail("live transcript wrong: " + live);
await page.locator('[data-act="voice-stop"]').click();
await page.waitForSelector('[data-act="meal-confirm"]', { timeout: 15000 }).catch(e => { console.log("dialogs:", dialogs, "errors:", errors); throw e; });
{
  const { headers, body, url: u } = requests[0];
  const txt = body.messages[0].content[0].text;
  console.log(`voice request: ${u} model=${body.model} effort=${body.output_config.effort} format=${body.output_config.format && body.output_config.format.type} beta=${headers["anthropic-beta"]}`);
  if (new URL(u).pathname !== "/v1/messages" || body.model !== "claude-sonnet-5-5") fail("wrong endpoint or model");
  if (headers["x-api-key"] !== "sk-ant-test-1234567890" || headers["anthropic-dangerous-direct-browser-access"] !== "true") fail("auth / browser headers missing");
  if (!/server-side-fallback-2026-07-01/.test(headers["anthropic-beta"] || "") || body.fallbacks !== "default" || "betas" in body) fail("fallback opt-in wrong");
  if (body.output_config.effort !== "low" || body.output_config.format.type !== "json_schema" || !body.output_config.format.schema.properties.items) fail("text request config wrong");
  if (!/饮食热量估算器/.test(body.system) || !txt.includes("一碗牛肉面加一个卤蛋") || !/语音转写/.test(txt)) fail("transcript not sent: " + txt);
  if ("temperature" in body || "thinking" in body) fail("sends sampling/thinking params the model rejects");
}
const heardNote = await page.locator(".sheet-b .note").first().textContent();
if (!heardNote.includes("一碗牛肉面加一个卤蛋")) fail("heard text not shown: " + heardNote);
await page.locator('[data-act="meal-portion"][data-g="350"]').click();
await page.locator('[data-act="meal-confirm"]').click();
const logged = await page.evaluate(() => JSON.parse(localStorage.getItem("caltrk7f3a.log.v1")).filter(e => e.ai && e.ts.startsWith("2026-10-06")).map(e => e.name + ":" + e.grams));
const noodles = await userFood(page, "Beef Noodle Soup");
console.log("logged:", logged.join(", "), "| saved default portion:", noodles && noodles.default_portion);
if (!logged.includes("Beef Noodle Soup:350") || !noodles || noodles.default_portion !== "小碗" || noodles.aka !== "牛肉面") fail("voice entry or saved food wrong");

// ── 3. Voice failures → exactly one clear message, back to the normal buttons, no API call ──
for (const [mode, want] of [["denied-webkit", /权限/], ["denied-chrome", /权限/], ["quiet", /没听到说话/]]) {
  dialogs.length = 0; requests.length = 0;
  await page.evaluate(m => { window.__sr.mode = m; }, mode);
  await page.locator('[data-act="ai-voice"]').click();
  if (mode === "quiet") { await page.waitForTimeout(150); await page.locator('[data-act="voice-stop"]').click(); }
  await page.waitForTimeout(400);
  if (dialogs.length !== 1 || !want.test(dialogs[0]) || !/听写/.test(dialogs[0]) || requests.length) fail(mode + ": " + dialogs.join(" | "));
  if (await page.locator('[data-act="voice-stop"]').count() || !(await page.locator('[data-act="ai-voice"]').count())) fail(mode + ": voice UI did not reset");
}
dialogs.length = 0;
await page.evaluate(() => { window.SpeechRecognition = undefined; window.webkitSpeechRecognition = undefined; });
await page.locator('[data-act="ai-voice"]').click();
await page.waitForTimeout(100);
if (!dialogs.some(d => /不支持网页里的语音识别/.test(d)) || requests.length) fail("no recognizer: " + dialogs.join(" | "));
if (await page.locator('[data-act="voice-stop"]').count()) fail("still in recording state");
console.log("voice failures: messages shown, no requests");

// ── 4. AI record, packaged food, with Opus review: Sonnet classifies and reads it (image blocks, medium effort) → fat unread →
//       web search, which pauses once (pause_turn) and is resumed → Opus re-reads the same photos → result panel ──
dialogs.length = 0; requests.length = 0;
await page.evaluate(k => { const c = JSON.parse(localStorage.getItem(k)); c.model2 = "claude-opus-5-5"; localStorage.setItem(k, JSON.stringify(c)); }, AI_KEY);
await page.reload();
let paused = false;
reply = req => {
  if (!/营养数据查找员/.test(req.body.system) || paused) return null;
  paused = true;
  return { json: claudeReply("", { stop_reason: "pause_turn",
    content: [{ type: "server_tool_use", id: "srvtoolu_1", name: "web_search", input: { query: "Tesco Greek Style Yogurt 500g nutrition" } }] }) };
};
async function shoot(p, files) {
  const fc = p.waitForEvent("filechooser");
  await p.locator('[data-act="ai-photo"]').click();
  await (await fc).setFiles(files);
}
// The panel opens as soon as the label is read; the check against the shop's site finishes in the background
const checked = p => p.waitForSelector('.webrow:not([data-st="busy"])', { timeout: 15000 });
const foodCount = p => p.evaluate(() => JSON.parse(localStorage.getItem("caltrk7f3a.userfoods.v1")).length);
const logCount = p => p.evaluate(() => JSON.parse(localStorage.getItem("caltrk7f3a.log.v1")).length);
const foods0 = await foodCount(page), log0 = await logCount(page);
await shoot(page, [ICON, ICON]);
await page.waitForSelector('[data-act="draft-log"]', { timeout: 15000 }).catch(e => { console.log("dialogs:", dialogs, "errors:", errors); throw e; });
await checked(page); await page.waitForTimeout(400);
reply = null;
{
  const [read, web1, web2] = requests.map(r => r.body);
  console.log("package requests:", requests.map(r => r.body.model + (r.body.tools ? "+" + r.body.tools[0].type : "") + "/" + r.body.output_config.effort + "/" + r.body.messages.length).join(", "));
  if (requests.length !== 3) fail("expected read, web, web-resume (the shop's page settles it, no Opus review); got " + requests.length);
  const img = read.messages[0].content[0], sch = read.output_config.format.schema.properties;
  if (read.model !== "claude-sonnet-5-5" || read.output_config.effort !== "medium" || !sch.kind || !sch.package || !sch.items) fail("photo request config wrong");
  if (!/食物照片识别器/.test(read.system) || !/name 一律用英文/.test(read.system)) fail("photo prompt wrong");
  if (img.type !== "image" || img.source.type !== "base64" || img.source.media_type !== "image/jpeg" || read.messages[0].content.length !== 3) fail("images not sent as base64 blocks");
  if (!web1.tools || web1.tools[0].type !== "web_search_20260209" || web1.output_config.format) fail("web search request wrong (must not combine with structured output)");
  if (web2.messages.length !== 2 || web2.messages[1].role !== "assistant" || web2.messages[1].content[0].type !== "server_tool_use") fail("pause_turn not resumed with the paused turn");
  if (web1.tools[0].user_location.country !== "GB" || !/tesco\.com/.test(web1.system) || /120/.test(JSON.stringify(web1.messages))) fail("web search should look in the UK, name the shops, and not be told the number it is checking");
  // The label read contradicts itself (120 kcal vs ~56 from macros), so all four numbers come from the shop's page — said in the panel, not in a popup.
  if (dialogs.length) fail("popup during a normal read: " + dialogs.join(" | "));
  if (await page.locator('[data-dper="fat"]').inputValue() !== "9.6") fail("web numbers not in the panel");
  const row = await page.locator("#web-box").textContent();
  if (!/已换成官网的数（tesco\.com）/.test(row) || !/原来是 120 kcal · 蛋白 5 · 脂肪 7\.1 · 碳水 9/.test(row)) fail("check result not in the panel: " + row);
  // Back to what was read, and to the shop's numbers again
  await page.locator('[data-act="web-back"]').click();
  if (await page.locator('[data-dper="carb"]').inputValue() !== "9" || !/和官网不一样/.test(await page.locator("#web-box").textContent())) fail("cannot go back to the label's numbers");
  await page.locator('[data-act="web-use"]').click();
  if (await page.locator('[data-dper="carb"]').inputValue() !== "3.9") fail("cannot switch to the shop's numbers");
  if (await foodCount(page) !== foods0 || await logCount(page) !== log0) fail("something was saved before confirming");
}
// Closed by accident → still there; edit a number, type grams, save + log in one tap
await page.mouse.click(200, 10); await page.waitForTimeout(350);
if (!/还没存.*Tesco Greek Style Yogurt/.test(await page.locator("#ai-mod").textContent())) fail("unsaved result not offered again");
await page.locator('[data-act="ai-resume"]').click();
await page.locator('[data-dper="protein"]').fill("5.4");
await page.locator("#in-dgrams").fill("180");
if (!/180 g · 216 kcal/.test(await page.locator('[data-act="draft-log"]').textContent())) fail("button total: " + await page.locator('[data-act="draft-log"]').textContent());
await page.locator('[data-act="draft-log"]').click();
{
  const food = await userFood(page, "Tesco Greek Style Yogurt");
  console.log("saved package note:", food && food.note);
  if (!food || food.per_100g.fat !== 9.6 || food.per_100g.protein !== 5.4 || food.aka !== "Tesco 希腊酸奶" || !/用官网（tesco\.com）的数，原来 120 kcal/.test(food.note) || !/手动改过/.test(food.note)) fail("saved food wrong: " + JSON.stringify(food));
  const last = await page.evaluate(() => JSON.parse(localStorage.getItem("caltrk7f3a.log.v1")).pop());
  if (last.food_id !== food.id || last.grams !== 180 || last.kcal !== 216) fail("logged entry wrong: " + JSON.stringify(last));
  if (await page.locator('[data-act="ai-resume"]').count()) fail("result still offered after saving");
}

// ── 4b. "Not that — it's a meal": same photos sent again with the meal prompt, no new picker; and back; save only ──
await page.evaluate(k => { const c = JSON.parse(localStorage.getItem(k)); delete c.model2; localStorage.setItem(k, JSON.stringify(c)); }, AI_KEY);
await page.reload();
requests.length = 0; dialogs.length = 0;
await shoot(page, [ICON]);
await page.waitForSelector('[data-act="draft-log"]'); await checked(page);
reply = () => ({ status: 401, json: { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } } });
await page.locator('[data-act="ai-switch"]').click();
await page.waitForSelector("#in-fbkcal");
await page.mouse.click(200, 10); await page.waitForTimeout(350);
await page.locator('[data-act="ai-resume"]').click();
if (!await page.locator('[data-act="draft-log"]').count()) fail("failed switch lost the first result");
reply = null; dialogs.length = 0;
const before = requests.length, firstImg = JSON.stringify(requests[0].body.messages[0].content[0]);
await page.locator('[data-act="ai-switch"]').click();
await page.waitForSelector('[data-act="meal-confirm"]');
{
  const again = requests[before].body;
  if (requests.length !== before + 1 || !/饮食热量估算器/.test(again.system) || JSON.stringify(again.messages[0].content[0]) !== firstImg) fail("switch to meal: wrong request");
  if (!/认成：一餐/.test(await page.locator(".kindrow").textContent())) fail("meal panel not labelled");
}
await page.locator('[data-act="ai-switch"]').click();
await page.waitForSelector('[data-act="draft-log"]');
{
  const n = await logCount(page), m = await foodCount(page);
  await page.locator('[data-act="draft-save"]').click();
  if (await logCount(page) !== n || await foodCount(page) !== m + 1) fail("save-only logged something or did not save");
  await page.locator('.toast [data-toast="act"]').click();
  await page.waitForSelector('[data-act="pick-portion"]');
  await page.mouse.click(200, 10); await page.waitForTimeout(350);
}
// a photo recognised as a meal opens the meal panel; discarding it leaves nothing behind
photoKind = "meal"; requests.length = 0;
await shoot(page, [ICON]);
await page.waitForSelector('[data-act="meal-confirm"]');
if (requests.length !== 1 || !/2 样 · /.test(await page.locator('[data-act="meal-confirm"]').textContent())) fail("meal photo: " + requests.length);
await page.mouse.click(200, 10); await page.waitForTimeout(350);
await page.locator('[data-act="ai-discard"]').click();
if (await page.locator('[data-act="ai-resume"]').count()) fail("discard did not clear the result");
photoKind = "package";
await page.locator("#in-search").fill("希腊酸奶");
if (!/Tesco Greek Style Yogurt/.test(await page.locator("#quick-body").textContent())) fail("Chinese search does not find the new food");
await page.locator("#btn-clear").click();
console.log("one key: package and meal recognised, kind switched without a new photo, save-only, resume and discard ok");

// ── 5. Errors and refusals: the reason in one readable line, and always an estimate that can be logged ──
async function textEstimate(r) {
  dialogs.length = 0; requests.length = 0; reply = () => r;
  await page.locator("#in-search").fill("番茄炒蛋盖饭");
  await page.locator('[data-act="ai-text"]').click();
  await page.waitForFunction(() => !document.querySelector("#ai-mod button[disabled]"));
  await page.waitForTimeout(100);
  reply = null;
  if (dialogs.length) fail("popup instead of the estimate sheet: " + dialogs.join(" | "));
  if (!(Number(await page.locator("#in-fbkcal").inputValue()) > 0)) fail("no estimate offered");
  const t = await page.locator("#sheet").textContent();
  await page.mouse.click(200, 10); await page.waitForTimeout(350);
  return t;
}
let d = await textEstimate({ status: 401, json: { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } } });
if (!/HTTP 401（密钥无效/.test(d) || requests.length !== 1) fail("401: " + d + " requests=" + requests.length);
d = await textEstimate({ json: claudeReply("", { content: [], stop_reason: "refusal", stop_details: { type: "refusal", category: "general_harms", explanation: null } }) });
if (!/Claude 拒绝了这次请求（general_harms）/.test(d)) fail("refusal: " + d);
d = await textEstimate({ status: 400, json: { type: "error", error: { type: "invalid_request_error", message: "Your credit balance is too low to access the Anthropic API." } } });
if (!/HTTP 400：Your credit balance is too low/.test(d)) fail("400: " + d);
{ // Log the estimate under what he typed; the edit sheet opens on it
  reply = () => ({ status: 401, json: { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } } });
  await page.locator('[data-act="ai-text"]').click(); await page.waitForSelector("#in-fbkcal");
  await page.locator("#in-fbkcal").fill("640"); await page.locator('[data-act="fb-log"]').click();
  reply = null;
  const last = await page.evaluate(() => JSON.parse(localStorage.getItem("caltrk7f3a.log.v1")).pop());
  if (last.kcal !== 640 || last.name_raw !== "番茄炒蛋盖饭" || !last.pending || last.food_id) fail("logged estimate: " + JSON.stringify(last));
}
console.log("errors: 401, refusal, 400 explained");

// ── 6. The SDK is a separate, lazily loaded file: if it fails to load, only AI is affected; refreshing (as the message says) fixes it ──
{
  dialogs.length = 0; requests.length = 0;
  let block = true;
  await page.reload();
  await page.route(/\/assets\/sdk-[^/]*\.js$/, route => block ? route.abort() : route.continue());
  if (!(await page.locator(".chip[data-act=\"quick-log\"]").count())) fail("app did not render");
  await page.locator("#in-search").fill("番茄炒蛋盖饭");
  await page.locator('[data-act="ai-text"]').click();
  await page.waitForSelector("#in-fbkcal");
  if (!/AI 模块没加载成功/.test(await page.locator("#sheet").textContent()) || requests.length) fail("sdk load failure: " + await page.locator("#sheet").textContent());
  block = false;
  await page.reload();
  await page.locator("#in-search").fill("番茄炒蛋盖饭");
  await page.locator('[data-act="ai-text"]').click();
  await page.waitForSelector('[data-act="meal-confirm"]', { timeout: 15000 }).catch(() => fail("AI still broken after refresh: " + dialogs.join(" | ")));
  console.log("sdk load failure: explained, app usable, works after refresh");
}

// ── 1b. Old-key user pastes only a ChatAnywhere key (as the warning says) and doesn't touch 「用哪家」 → ChatAnywhere is picked ──
{
  const fx = buildFixture();
  fx[AI_KEY] = JSON.stringify({ claude: 1, oldKey: 1 });
  const { ctx, page: p1 } = await open(fx);
  await p1.locator('.tabs [data-tab="export"]').click();
  await p1.locator("#ca-key-in").fill("sk-ca-only-123456");
  await p1.locator('[data-act="save-ai-key"]').click();
  const c1 = await aiCfg(p1);
  if (c1.provider !== "ca" || c1.oldKey || c1.caKey !== "sk-ca-only-123456") fail("lone ChatAnywhere key did not select ChatAnywhere: " + JSON.stringify(c1));
  if (!/已启用 · ChatAnywhere/.test(await p1.locator("#view-export").textContent())) fail("status after lone ChatAnywhere key");
  caRequests.length = 0; requests.length = 0;
  await p1.locator('.tabs [data-tab="today"]').click();
  await p1.locator("#in-search").fill("一碗米饭");
  await p1.locator('[data-act="ai-text"]').click();
  await p1.waitForSelector('[data-act="meal-confirm"]', { timeout: 15000 });
  if (requests.length || caRequests.length !== 1) fail("lone ChatAnywhere key: request routing");
  await ctx.close();
  console.log("lone ChatAnywhere key: provider switched, request reaches ChatAnywhere");
}

// ── 7. ChatAnywhere (v2.5): Claude out of credit → this request falls back to ChatAnywhere; or pick ChatAnywhere outright ──
{
  dialogs.length = 0; requests.length = 0; caRequests.length = 0;
  await page.evaluate(k => { const c = JSON.parse(localStorage.getItem(k)); c.caKey = "sk-ca-test-123456"; c.model2 = "claude-opus-5-5"; localStorage.setItem(k, JSON.stringify(c)); }, AI_KEY);
  await page.reload();
  const noCredit = { status: 400, json: { type: "error", error: { type: "invalid_request_error", message: "Your credit balance is too low to access the Anthropic API." } } };
  reply = () => noCredit;
  // a) text estimate
  await page.locator("#in-search").fill("番茄炒蛋盖饭");
  await page.locator('[data-act="ai-text"]').click();
  await page.waitForSelector('[data-act="meal-confirm"]', { timeout: 15000 }).catch(e => { console.log("dialogs:", dialogs); throw e; });
  const ca0 = caRequests[0] && caRequests[0].body;
  if (requests.length !== 1 || caRequests.length !== 1) fail(`fallback: ${requests.length} Claude / ${caRequests.length} ChatAnywhere requests`);
  if (!ca0 || ca0.model !== "claude-sonnet-5-5" || ca0.messages[0].role !== "system" || !/饮食热量估算器/.test(ca0.messages[0].content)) fail("ChatAnywhere request wrong: " + JSON.stringify(ca0).slice(0, 200));
  if (caRequests[0].headers.authorization !== "Bearer sk-ca-test-123456") fail("ChatAnywhere key not sent");
  if (!dialogs.some(d => /credit balance is too low/.test(d) && /已自动改用 ChatAnywhere（claude-sonnet-5-5）/.test(d))) fail("fallback not explained: " + dialogs.join(" | "));
  await page.mouse.click(200, 20); await page.waitForTimeout(350);
  // b) label photo: falls back once, then web search goes straight to ChatAnywhere's search model, and no Opus review
  dialogs.length = 0; requests.length = 0; caRequests.length = 0;
  await shoot(page, [ICON]);
  await page.waitForSelector('[data-act="draft-log"]', { timeout: 15000 }).catch(e => { console.log("dialogs:", dialogs); throw e; });
  await checked(page);
  const caModels = caRequests.map(r => r.body.model);
  console.log("fallback label:", requests.length, "Claude request(s); ChatAnywhere:", caModels.join(", "));
  if (requests.length !== 1 || JSON.stringify(caModels) !== JSON.stringify(["claude-sonnet-5-5", "gpt-4o-mini-search-preview"])) fail("label fallback routing wrong");
  const img = caRequests[0].body.messages[1].content[0];
  if (img.type !== "image_url" || !/^data:image\/jpeg;base64,/.test(img.image_url.url)) fail("image not sent as a data-URL image_url");
  if (dialogs.some(d => /已自动改用/.test(d))) fail("fallback notice shown twice in one session");
  await page.locator('[data-act="draft-log"]').click();
  const food = await page.evaluate(() => JSON.parse(localStorage.getItem("caltrk7f3a.userfoods.v1")).filter(f => f.name === "Tesco Greek Style Yogurt").pop());
  if (!food || !/用官网（tesco\.com）的数/.test(food.note)) fail("label note: " + (food && food.note));
  // b2) both fail: the message keeps Claude's reason as well as ChatAnywhere's
  dialogs.length = 0;
  caReply = () => ({ status: 401, json: { error: { message: "invalid key" } } });
  await page.locator("#in-search").fill("番茄炒蛋盖饭");
  await page.locator('[data-act="ai-text"]').click();
  await page.waitForFunction(() => !document.querySelector("#ai-mod button[disabled]"));
  await page.waitForTimeout(100);
  caReply = null;
  { const t = await page.locator("#sheet").textContent();
    if (!/Claude：HTTP 400：Your credit balance is too low/.test(t) || !/自动改用 ChatAnywhere 也失败：ChatAnywhere HTTP 401/.test(t)) fail("double failure: " + t); }
  await page.mouse.click(200, 10); await page.waitForTimeout(350);
  // c) choose ChatAnywhere in settings: Claude is never called; a ChatAnywhere 401 is explained
  reply = null; dialogs.length = 0; requests.length = 0; caRequests.length = 0;
  await page.locator('.tabs [data-tab="export"]').click();
  await page.locator("#ai-provider-sel").selectOption("ca");
  await page.locator("#ca-model-sel").selectOption("__custom");
  if (!(await page.locator("#ca-model-in").isVisible())) fail("custom model box not shown");
  await page.locator("#ca-model-in").fill("gemini-3.8-flash-custom");
  await page.locator('[data-act="save-ai-key"]').click();
  const cfg = await aiCfg(page);
  if (cfg.provider !== "ca" || cfg.caModel !== "gemini-3.8-flash-custom" || cfg.caKey !== "sk-ca-test-123456") fail("settings not saved: " + JSON.stringify(cfg));
  if (!/已启用 · ChatAnywhere · gemini-3\.8-flash-custom/.test(await page.locator("#view-export").textContent())) fail("status row");
  await page.locator('.tabs [data-tab="today"]').click();
  await page.locator("#in-search").fill("一碗米饭");
  await page.locator('[data-act="ai-text"]').click();
  await page.waitForSelector('[data-act="meal-confirm"]', { timeout: 15000 });
  if (requests.length || caRequests.length !== 1 || caRequests[0].body.model !== "gemini-3.8-flash-custom") fail("provider=ca routing wrong");
  await page.mouse.click(200, 20); await page.waitForTimeout(350);
  caReply = () => ({ status: 401, json: { error: { message: "invalid key" } } });
  dialogs.length = 0;
  await page.locator("#in-search").fill("一碗米饭");
  await page.locator('[data-act="ai-text"]').click();
  await page.waitForFunction(() => !document.querySelector("#ai-mod button[disabled]"));
  await page.waitForTimeout(100);
  caReply = null;
  { const t = await page.locator("#sheet").textContent();
    if (!/ChatAnywhere HTTP 401（ChatAnywhere 密钥无效/.test(t) && !/按食物库估的/.test(t)) fail("CA 401: " + t); }
  console.log("ChatAnywhere: fallback, label routing, manual choice and errors ok");
}

if (errors.length) fail("page errors: " + errors.join(" | "));
await browser.close();
