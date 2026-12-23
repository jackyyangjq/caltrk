// Checks that the barcode library loads from its relative path and decodes a generated EAN-13 photo, both in the scanner's
// "use a photo" fallback and in the one-key AI record flow (a known product opens straight away without any AI call;
// an unknown one goes to the AI, is filled from Open Food Facts and remembers its barcode).
// Usage: node tests/e2e/barcode.mjs <url>
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import { MOCK, NOW, buildFixture, claudeReply } from "./fixture.mjs";

const L = ["0001101","0011001","0010011","0111101","0100011","0110001","0101111","0111011","0110111","0001011"];
const G = ["0100111","0110011","0011011","0100001","0011101","0111001","0000101","0010001","0001001","0010111"];
const R = ["1110010","1100110","1101100","1000010","1011100","1001110","1010000","1000100","1001000","1110100"];
const PAR = ["LLLLLL","LLGLGG","LLGGLG","LLGGGL","LGLLGG","LGGLLG","LGGGLL","LGLGLG","LGLGGL","LGGLGL"];
function ean13Bits(code) {
  const d = code.split("").map(Number);
  let bits = "101";
  for (let i = 1; i <= 6; i++) bits += (PAR[d[0]][i - 1] === "L" ? L : G)[d[i]];
  bits += "01010";
  for (let i = 7; i <= 12; i++) bits += R[d[i]];
  return bits + "101";
}
const code = "5057753936686";
const bits = ean13Bits(code), W = 4;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${(bits.length + 20) * W}" height="260" style="background:#fff">` +
  [...bits].map((b, i) => b === "1" ? `<rect x="${(i + 10) * W}" y="20" width="${W}" height="220" fill="#000"/>` : "").join("") + "</svg>";
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(svg);
const png = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "bc-")), "bc.png");
await page.locator("svg").screenshot({ path: png });
await page.clock.setFixedTime(new Date(NOW));
await page.route("https://world.openfoodfacts.org/**", r => r.fulfill({ json: MOCK.off }));
let ok = true;
const fail = m => { console.log("FAIL:", m); ok = false; };
const ai = [];
// Only a barcode in the picture: the model can name nothing and read nothing
const NOTHING = { name: "", zh: "", per_100g: { kcal: 0, protein: 0, fat: 0, carb: 0 }, portions: [{ label: "一份", grams: 100 }], default_portion: "一份",
  pack_grams: null, pack_kcal: null, note: "只拍到条形码", read: { kcal: false, protein: false, fat: false, carb: false }, search: "", barcode: null };
await page.route("https://api.anthropic.com/**", r => { ai.push(r.request().postDataJSON()); return r.fulfill({ json: claudeReply(MOCK.photo("package", NOTHING)) }); });
const url = process.argv[2];
await page.goto(url + "apple-touch-icon.png");
await page.evaluate(fx => { localStorage.clear(); for (const k in fx) localStorage.setItem(k, fx[k]); }, buildFixture());
await page.goto(url);
async function pick(open) {
  const fc = page.waitForEvent("filechooser");
  await open();
  await (await fc).setFiles([png]);
}
// 1. Scanner → "use a photo"
await pick(async () => { await page.locator('[data-act="scan-live"]').click(); await page.locator('[data-act="scan-to-photo"]').click(); });
await page.waitForSelector('[data-act="scan-save"]', { timeout: 20000 });
const meta = await page.locator(".sheet-h .meta").textContent();
console.log("decoded:", meta);
if (!meta.includes(code)) fail("barcode not decoded");
await page.mouse.click(200, 10); await page.waitForTimeout(350);

// 2. AI record, unknown product: one AI call, numbers and name from Open Food Facts, barcode saved with the food
await pick(() => page.locator('[data-act="ai-photo"]').click());
await page.waitForSelector('[data-act="draft-log"]', { timeout: 20000 });
if (ai.length !== 1) fail("unknown product: expected 1 AI request, got " + ai.length);
if (await page.locator('[data-dper="kcal"]').inputValue() !== "263") fail("numbers not filled from Open Food Facts");
if (!/Seeded Batch Loaf/.test(await page.locator("#in-dname").inputValue())) fail("name not filled from Open Food Facts");
await page.locator('[data-act="draft-save"]').click();
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("caltrk7f3a.userfoods.v1")).pop());
if (saved.barcode !== code) fail("barcode not saved with the food: " + JSON.stringify(saved));
if (!/已存进我的食物/.test(await page.locator(".toast").textContent())) fail("no saved toast");

// 3. Same photo again: known now → its panel opens, no AI call; "let the AI read it" is still there
await pick(() => page.locator('[data-act="ai-photo"]').click());
await page.waitForSelector('[data-act="pick-portion"]', { timeout: 20000 });
if (ai.length !== 1) fail("known product still called the AI");
if (!(await page.locator(".sheet-h .nm").textContent()).includes("Seeded Batch Loaf")) fail("wrong food opened");
await page.locator('[data-act="ai-force"]').click();
await page.waitForSelector('[data-act="draft-log"]', { timeout: 20000 });
if (ai.length !== 2) fail("force re-read did not call the AI");
if (!(await page.locator('[data-act="draft-use-food"]').count())) fail("no \"you already have this\" suggestion");
await page.locator('[data-act="draft-use-food"]').first().click();
await page.waitForSelector('[data-act="pick-portion"]');
console.log("AI record with a barcode: known product opens directly, unknown one is filled and remembered");
await browser.close();
process.exit(ok ? 0 : 1);
