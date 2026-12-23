import { describe, expect, it } from "vitest";
import { nameTokens, similarFoods } from "../../src/lib/similar.js";

const f = (id, name, kcal, protein) => ({ id, name, per_100g: { kcal, protein, fat: 1, carb: 1 } });
const foods = [
  f("yog", "Tesco Finest 0% Fat Greek Yogurt", 65, 9.8), f("bread", "Tesco Finest Sourdough Loaf", 240, 9),
  f("milk", "M&S British Whole Milk", 65, 3.5), f("semi", "Co-op Semi-Skimmed Milk", 50, 3.6), f("egg", "Tesco Free Range Eggs", 143, 12.6),
];
const ids = (name, per) => similarFoods(name, per, foods).map(x => x.id);

describe("similarFoods", () => {
  it("ignores brands and filler words", () => {
    expect(nameTokens("Tesco Finest British Eggs with Cheese")).toEqual(["egg", "cheese"]);
    expect(ids("Tesco Finest Chocolate Tart", { kcal: 430, protein: 4 })).toEqual([]);
  });
  it("matches the same product under another wording", () => {
    expect(ids("Greek Yogurt 0% Fat", { kcal: 65, protein: 9.8 })[0]).toBe("yog");
    expect(ids("Tesco Greek Style Yoghurt Fat Free Greek", { kcal: 65, protein: 9.8 })).toContain("yog");
  });
  it("needs matching numbers when only one word is shared", () => {
    expect(ids("Whole Milk", { kcal: 66, protein: 3.4 })).toContain("milk");
    expect(ids("Milk Chocolate", { kcal: 535, protein: 7 })).toEqual([]);
  });
});
