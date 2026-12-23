import { describe, expect, it } from "vitest";
import { typicalItem, typicalMeal } from "../../src/lib/guess.js";

const e = (ts, kcal, o = {}) => ({ ts, kcal, food_id: "x", ...o });
describe("typicalMeal (what to log when the AI cannot help)", () => {
  const log = ["01", "02", "03", "04", "05"].flatMap((d, i) => [e(`2026-10-${d}T12:30`, 300 + i * 100), e(`2026-10-${d}T13:00`, 100), e(`2026-10-${d}T19:00`, 900)]);
  it("uses the median of the same meal, one sum per day", () => {
    const t = typicalMeal(log, "2026-10-06T12:40");
    expect(t.kcal).toBe(600);
    expect(t.name).toBe("Lunch (Estimate)");
    expect(t.how).toMatch(/你平时午餐约 600/);
  });
  it("takes off what this meal already has, but never offers next to nothing", () => {
    expect(typicalMeal(log.concat(e("2026-10-06T12:10", 200)), "2026-10-06T12:40").kcal).toBe(400);
    expect(typicalMeal(log.concat(e("2026-10-06T12:10", 900)), "2026-10-06T12:40").kcal).toBe(150);
  });
  it("falls back to a common value with too little history", () => {
    expect(typicalMeal([], "2026-10-06T08:00")).toMatchObject({ kcal: 400, name: "Breakfast (Estimate)" });
    expect(typicalMeal(log, "2026-12-30T12:40").how).toMatch(/一般人/);
  });
});
describe("typicalItem", () => {
  it("uses the first entry of each food he added, or 200", () => {
    const log = Array.from({ length: 11 }, (_, i) => e(`2026-10-0${1 + i % 5}T10:0${i % 10}`, 100 + i * 10, { food_id: "uf-" + i }))
      .concat(Array.from({ length: 30 }, (_, i) => e(`2026-10-05T11:${10 + i}`, 20, { food_id: i % 2 ? "uf-1" : "on-whey-strawberry" })));   // daily small things do not pull it down
    expect(typicalItem(log, "2026-10-06T10:00").kcal).toBe(150);
    expect(typicalItem([], "2026-10-06T10:00").kcal).toBe(200);
  });
});
