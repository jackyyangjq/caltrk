import { describe, expect, it } from "vitest";
import { aiParseFood, aiParseMeal, completePer, gtinValid, normBarcode, offToSpec, webParse } from "../../src/lib/parse.js";

describe("aiParseFood", () => {
  const good = { name: "Tesco 希腊酸奶", per_100g: { kcal: 120.4, protein: 5.04, fat: 9.6, carb: 3.9 },
    portions: [{ label: "整盒", grams: 500 }, { label: "一份", grams: 150 }], default_portion: "一份",
    pack_grams: 500, pack_kcal: 600, note: "实读", read: { kcal: true, protein: true, fat: false, carb: true },
    search: "Tesco  Greek\nYogurt", barcode: "5 057753 936686" };
  it("parses a JSON object wrapped in prose and code fences", () => {
    const s = aiParseFood("好的：\n```json\n" + JSON.stringify(good) + "\n```");
    expect(s.per_100g).toEqual({ kcal: 120, protein: 5, fat: 9.6, carb: 3.9 });
    expect(s.default_portion).toBe("一份");
    expect(s.unread).toEqual(["fat"]);
    expect(s.search).toBe("Tesco Greek Yogurt");
    expect(s.barcode).toBe("5057753936686");
  });
  it("estimates a missing or out-of-range number from the others and marks it unread", () => {
    const s = aiParseFood(JSON.stringify({ ...good, per_100g: { ...good.per_100g, kcal: 1200 } }));   // kJ typed as kcal
    expect(s.per_100g.kcal).toBe(122);
    expect(s.unread).toEqual(["kcal", "fat"]);
    const n = aiParseFood(JSON.stringify({ name: "Tesco Mystery Bar", per_100g: null }));
    expect(n.per_100g.kcal).toBe(0);
    expect(n.unread).toHaveLength(4);
    expect(aiParseFood("no json here")).toBeNull();
    expect(aiParseFood('{"name":"","per_100g":null}')).toBeNull();
  });
  it("a zero that was not read counts as missing, a zero that was read stays", () => {
    const f = (fat, read) => aiParseFood(JSON.stringify({ name: "X", per_100g: { kcal: 120, protein: 5, fat, carb: 9 }, read: { kcal: true, protein: true, fat: read, carb: true } })).per_100g.fat;
    expect(f(0, false)).toBe(7.1);
    expect(f(0, true)).toBe(0);
  });
  it("keeps the zeros of a zero-calorie drink, and does not split alcohol over protein and fat", () => {
    const p = (name, per_100g, o) => aiParseFood(JSON.stringify({ name, per_100g, ...o }));
    expect(p("Coca-Cola Zero", { kcal: 0.3, protein: 0, fat: 0, carb: 0 })).toMatchObject({ blank: false, per_100g: { kcal: 0, protein: 0, fat: 0, carb: 0 } });
    expect(p("Tesco Crispy Slices", { kcal: 0, protein: 7.6, fat: 5.7, carb: 45.5 }, { read: { protein: true, fat: true, carb: true } }).per_100g.kcal).toBe(264);
    expect(p("Tesco Mystery Bar", { kcal: null, protein: null, fat: null, carb: null }).blank).toBe(true);
    const wine = p("Merlot", { kcal: 83, protein: 0, fat: 0, carb: 2.6 }, { alcohol: 13, read: { kcal: true } }).per_100g;
    expect(wine.protein + wine.fat).toBeLessThan(0.5);
    expect(completePer({ kcal: 83 }, 12).per).toEqual({ kcal: 83, protein: 0, fat: 0, carb: 0 });
  });
  it("falls back to a 100 g portion and treats missing `read` as all unread", () => {
    const s = aiParseFood(JSON.stringify({ name: "x", per_100g: good.per_100g }));
    expect(s.portions).toEqual([{ label: "100 g", grams: 100 }]);
    expect(s.unread).toEqual(["kcal", "protein", "fat", "carb"]);
  });
});

describe("aiParseMeal", () => {
  it("keeps every named item, filling in what is missing and saying so", () => {
    const m = aiParseMeal(JSON.stringify({ items: [
      { name: "米饭", grams: 180.4, per_100g: { kcal: 116, protein: 2.6, fat: 0.3, carb: 25.9 } },
      { name: "坏的", grams: 0, per_100g: { kcal: 100 } },
      { name: "可疑", grams: 100, per_100g: { kcal: 500, protein: 1, fat: 1, carb: 1 } },
      { name: "没数", grams: 200, per_100g: null },
      { name: "没克数", per_100g: { kcal: 100, protein: 5, fat: 4, carb: 11 }, portions: [{ label: "小", grams: 80 }, { label: "大", grams: 160 }] },
    ], note: "估" }));
    expect(m.items.map(i => i.name)).toEqual(["米饭", "坏的", "可疑", "没数", "没克数"]);
    expect(m.items.map(i => i.grams)).toEqual([180, 100, 100, 200, 160]);
    expect(m.items[3].per_100g.kcal).toBe(150);
    expect(m.note).toMatch(/^估；⚠ 坏的、没克数 的克数没认出来.*没数 没给出热量.*可疑 热量和碳蛋脂对不上/);
  });
  it("returns null when nothing usable comes back", () => {
    expect(aiParseMeal('{"items":[]}')).toBeNull();
  });
});

describe("webParse", () => {
  const reply = o => JSON.stringify({ level: "official", matched_name: "Tesco Potato Slices", per_100g: { kcal: 215.2, protein: 3.4, fat: 11, carb: 24.2, fiber: 2.9 }, pack_grams: 350, portion_grams: 175, source: "https://www.tesco.com/shop/en-GB/products/277884433", ...o });
  it("reads an official page", () => {
    expect(webParse(reply({}))).toMatchObject({ level: "official", per_100g: { kcal: 215, protein: 3.4, fat: 11, carb: 24.2 }, miss: [], fiber: 2.9, host: "tesco.com", pack: 350, portion: 175 });
  });
  it("only calls it official when there is a page of the shop to point to", () => {
    expect(webParse(reply({ source: "tesco" })).level).toBe("estimate");
    expect(webParse(reply({ source: null })).level).toBe("estimate");
    expect(webParse(reply({ source: "https://www.nutracheck.co.uk/food/1" })).level).toBe("database");
    expect(webParse(reply({ level: "estimate" }))).toMatchObject({ level: "estimate", url: "", host: "" });
  });
  it("marks numbers the page does not give, and refuses an unknown product", () => {
    expect(webParse(reply({ per_100g: { kcal: 215, protein: null, fat: 11, carb: 24.2 } })).miss).toEqual(["protein"]);
    expect(webParse(reply({ level: "unknown", per_100g: null }))).toBeNull();
    expect(webParse("nothing found")).toBeNull();
  });
});

describe("completePer (one missing number no longer throws the whole result away)", () => {
  it("fills kcal from the macros and a macro from the kcal", () => {
    expect(completePer({ protein: 10, fat: 10, carb: 10 })).toEqual({ per: { kcal: 170, protein: 10, fat: 10, carb: 10 }, miss: ["kcal"] });
    expect(completePer({ kcal: 170, protein: 10, fat: null, carb: 10 })).toEqual({ per: { kcal: 170, protein: 10, fat: 10, carb: 10 }, miss: ["fat"] });
  });
  it("splits the remaining energy when only kcal is known", () => {
    const { per, miss } = completePer({ kcal: 200 });
    expect(miss).toEqual(["protein", "fat", "carb"]);
    expect(Math.abs(4 * per.protein + 9 * per.fat + 4 * per.carb - 200)).toBeLessThan(2);
  });
  it("gives null when there is nothing to work with", () => {
    expect(completePer({})).toBeNull();
    expect(completePer({ fat: 3 })).toBeNull();
    expect(completePer(null)).toBeNull();
  });
});

describe("offToSpec (Open Food Facts → food)", () => {
  it("uses per-100 g values and builds portions", () => {
    const s = offToSpec({ brands: "Tesco", product_name: "Seeded Loaf", product_quantity: 800, serving_quantity: 44,
      nutriments: { "energy-kcal_100g": 263, proteins_100g: 10.4, fat_100g: 5.6, carbohydrates_100g: 40.1, fiber_100g: 6.2 } }, "1");
    expect(s.name).toBe("Tesco Seeded Loaf");
    expect(s.per_100g).toEqual({ kcal: 263, protein: 10.4, fat: 5.6, carb: 40.1 });
    expect(s.portions.map(p => p.label)).toEqual(["一份（标签）44g", "整包 800g", "100 g"]);
  });
  it("converts kJ and derives per-100 g from per-serving values", () => {
    const s = offToSpec({ product_name: "Juice", product_quantity_unit: "ml", serving_quantity: 250,
      nutriments: { "energy-kj_serving": 1046, proteins_serving: 2.5, fat_serving: 0, carbohydrates_serving: 25 } }, "1");
    expect(s.per_100g).toEqual({ kcal: 100, protein: 1, fat: 0, carb: 10 });
    expect(s.ml).toBe(true);
  });
  it("returns null without energy", () => {
    expect(offToSpec({ nutriments: { proteins_100g: 3 } }, "1")).toBeNull();
  });
});

describe("barcodes", () => {
  it("normalises UPC-A to EAN-13", () => {
    expect(normBarcode("0 12345 67890 5")).toBe("0012345678905");
  });
  it("validates the check digit", () => {
    expect(gtinValid("5057753936686")).toBe(true);
    expect(gtinValid("5057753936687")).toBe(false);
    expect(gtinValid("96385074")).toBe(true);
    expect(gtinValid("123")).toBe(false);
  });
});

describe("aiParseMeal portions (v2.2)", () => {
  it("keeps 2-4 portions, de-duplicated and sorted by grams; ignores a heard field from the model (v2.3: the page fills it from speech)", () => {
    const m = aiParseMeal(JSON.stringify({ heard: " 一碗面 ", items: [{ name: "面", grams: 300, per_100g: { kcal: 110, protein: 4, fat: 2, carb: 20 },
      portions: [{ label: "大碗", grams: 450 }, { label: "小碗", grams: 200 }, { label: "中碗", grams: 300 }, { label: "又一个中碗", grams: 300 },
        { label: "", grams: 100 }, { label: "超大", grams: 5000 }, { label: "特大碗", grams: 600 }, { label: "桶", grams: 900 }] }] }));
    expect(m.heard).toBeUndefined();
    expect(m.items[0].portions).toEqual([{ label: "小碗", grams: 200 }, { label: "中碗", grams: 300 }, { label: "大碗", grams: 450 }, { label: "特大碗", grams: 600 }]);
  });
  it("leaves portions off when the model gives none", () => {
    const m = aiParseMeal('{"items":[{"name":"x","grams":100,"per_100g":{"kcal":100,"protein":5,"fat":4,"carb":10}}]}');
    expect(m.items[0].portions).toBeUndefined();
    expect(m.heard).toBeUndefined();
  });
});
