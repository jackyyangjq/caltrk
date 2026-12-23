import { describe, expect, it } from "vitest";
import { amountReads, gramsFor } from "../../src/lib/amount.js";

const food = (...ps) => ({ portions: ps.map(([label, grams]) => ({ label, grams })), default_portion: ps[0][0] });
const first = t => amountReads(t)[0];

describe("amountReads", () => {
  it("does not take the first character of a name for a count", () => {
    for (const t of ["三文鱼", "三明治", "五花肉", "四季豆", "半脱脂牛奶", "granola", "greek yogurt", "grapes", "gala apple"]) expect(first(t)).toEqual({ q: t });
  });
  it("reads grams before or after the name", () => {
    expect(first("200克鸡胸肉")).toEqual({ q: "鸡胸肉", g: 200 });
    expect(first("150g chicken breast")).toEqual({ q: "chicken breast", g: 150 });
    expect(first("鸡胸肉 180 g")).toEqual({ q: "鸡胸肉", g: 180 });
  });
  it("reads a count with or without a unit", () => {
    expect(first("两个鸡蛋")).toEqual({ q: "鸡蛋", n: 2, u: "个" });
    expect(first("半盘炒饭")).toEqual({ q: "炒饭", n: 0.5, u: "盘" });
    expect(first("2 eggs")).toEqual({ q: "eggs", n: 2 });
    expect(amountReads("三鸡蛋")[1]).toEqual({ q: "鸡蛋", n: 3 });
  });
});

describe("gramsFor", () => {
  const dumpling = food(["10 个", 200], ["1 个", 20]), egg = food(["1个半", 75]), rice = food(["一碗", 180], ["小碗", 120]);
  it("scales from the portion that names a number of pieces", () => {
    expect(gramsFor(dumpling, { n: 10, u: "个" })).toBe(200);
    expect(gramsFor(dumpling, { n: 6, u: "个" })).toBe(120);
    expect(gramsFor(egg, { n: 2, u: "个" })).toBe(100);
    expect(gramsFor(food(["整包 2 个（熟）", 274]), { n: 1, u: "个" })).toBe(137);
  });
  it("reads fractions, and lets loose counting words match", () => {
    expect(gramsFor(food(["1/4 只（净肉）", 150]), { n: 0.5, u: "只" })).toBe(300);
    expect(gramsFor(food(["1/4 罐", 85]), { n: 1, u: "罐" })).toBe(340);
    const nugget = food(["6 块", 96], ["1 块", 16]), almond = food(["一小把", 28], ["10 粒", 12]);
    expect(gramsFor(nugget, { n: 5, u: "个" })).toBe(80);
    expect(gramsFor(almond, { n: 10, u: "颗" })).toBe(12);
    expect(gramsFor(egg, { n: 2, u: "颗" })).toBe(100);
    expect(gramsFor(food(["一份 80g", 80]), { n: 6, u: "颗" })).toBe(80);
    expect(gramsFor(food(["整个", 331], ["1 片", 55]), { n: 2, u: "块" })).toBe(662);   // 块 is not loose: no guess from slices
  });
  it("two or three of something sold as one portion are counted; many small ones are one portion", () => {
    const can = food(["1 罐", 330]), muffin = food(["一份（标签）", 72]), cake = food(["一份（标签）", 7]);
    expect(gramsFor(can, { n: 2, u: "个" })).toBe(660);
    expect(gramsFor(can, { n: 2 })).toBe(660);
    expect(gramsFor(muffin, { n: 2 })).toBe(144);
    expect(gramsFor(cake, { n: 5 })).toBe(35);
    expect(gramsFor(food(["一份 80g", 80]), { n: 6 })).toBe(80);
    expect(gramsFor(food(["一小把", 28]), { n: 20, u: "颗" })).toBe(28);
    expect(gramsFor(food(["1 小块", 7], ["1 条", 45]), { n: 3, u: "颗" })).toBe(21);   // chocolate: a square, not a bar
  });
  it("falls back to whole default portions", () => {
    expect(gramsFor(dumpling, {})).toBe(200);
    expect(gramsFor(rice, { n: 2, u: "碗" })).toBe(360);
    expect(gramsFor(food(["100 g", 100]), { n: 2, u: "盘" })).toBe(200);
    expect(gramsFor(rice, { g: 55 })).toBe(55);
  });
});
