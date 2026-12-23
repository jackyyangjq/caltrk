import { describe, expect, it } from "vitest";
import { matcher, tidyName, zhWords } from "../../src/lib/names.js";

describe("tidyName", () => {
  it("fixes shouting, lower case, brands, units and symbols", () => {
    expect(tidyName("TESCO FINEST GREEK STYLE YOGURT 500G")).toBe("Tesco Finest Greek Style Yogurt 500g");
    expect(tidyName("tesco free range eggs")).toBe("Tesco Free Range Eggs");
    expect(tidyName("Marks & Spencer british whole milk")).toBe("M&S British Whole Milk");
    expect(tidyName("coop Semi-skimmed milk")).toBe("Co-op Semi-Skimmed Milk");
    expect(tidyName("Muller® Corner, ")).toBe("Müller Corner");
    expect(tidyName("Sainsburys tuna chunks in Spring Water")).toBe("Sainsbury's Tuna Chunks in Spring Water");
    expect(tidyName("Tesco Tesco Pasta and Sauce")).toBe("Tesco Pasta & Sauce");
    expect(tidyName("ITSU chicken gyoza")).toBe("itsu Chicken Gyoza");
  });
  it("leaves good names, short acronyms and Chinese alone", () => {
    for (const n of ["BBQ Chicken Pizza", "USN BlueLab Whey", "Salmon (Raw)", "Oven Chips (Baked, No Skin)", "Tesco 希腊 yogurt", ""]) expect(tidyName(n)).toBe(n);
  });
});

describe("matcher", () => {
  const f = (name, aka, id) => ({ id: id || "x", name, aka });
  const hit = (q, food) => matcher(q)(food);
  it("finds English-only names by Chinese words", () => {
    expect(hit("希腊酸奶", f("Tesco Greek Style Yogurt"))).toBe(true);
    expect(hit("酸奶", f("Müller Corner Strawberry Yoghurt"))).toBe(true);
    expect(hit("鸡胸肉", f("Chicken Breast (Roasted, No Skin)"))).toBe(true);
    expect(hit("草莓酸奶", f("Tesco Greek Style Yogurt"))).toBe(false);
  });
  it("matches translated words from the start of a word only", () => {
    expect(hit("茶", f("Rump Steak"))).toBe(false);
    expect(hit("油", f("Boiled Egg"))).toBe(false);
    expect(hit("茶", f("Green Tea"))).toBe(true);
  });
  it("finds by the old Chinese name, any word order, plurals and spelling variants", () => {
    expect(hit("豆腐煲", f("Tomato Beef & Tofu Stew", "番茄牛肉末洋葱豆腐煲"))).toBe(true);
    expect(hit("yogurt greek", f("Tesco Greek Style Yogurt"))).toBe(true);
    expect(hit("eggs", f("Boiled Egg"))).toBe(true);
    expect(hit("hummus", f("Houmous"))).toBe(true);
    expect(hit("muller", f("Müller Corner"))).toBe(true);
    expect(hit("m&s", f("M&S Whole Milk"))).toBe(true);
  });
  it("does not match a sentence describing a meal, so the AI estimate button stays on top", () => {
    expect(hit("牛肉面加个卤蛋还有半罐可乐", f("Beef Noodle Soup"))).toBe(false);
    expect(zhWords("卤蛋")).toBeNull();
  });
});
