import { describe, expect, it } from "vitest";
import { BUILD } from "../../src/build.js";
import { FOOD_LIBRARY, UF_FIX, UF_SAME_AS } from "../../src/data/foods.js";
import { FOOD_RECALC, LOG_FIX } from "../../src/data/logfix.js";
import { RAW_NAMES, UF_NAMES } from "../../src/data/names.js";
import { applyLogFixesTo, recalcOldTo } from "../../src/lib/logfix.js";
import { hasZh, tidyName } from "../../src/lib/names.js";
import { MAX_NAME } from "../../src/lib/util.js";

/* 每周复盘改数据时的护栏 */
describe("food library integrity", () => {
  it("ids are unique and every default portion exists", () => {
    const ids = FOOD_LIBRARY.map(f => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const f of FOOD_LIBRARY) expect(f.portions.map(p => p.label), f.id).toContain(f.default_portion);
  });
  it("label-read (high confidence) entries pass the 4/4/9 check within 15%", () => {
    for (const f of FOOD_LIBRARY.filter(x => x.confidence === "high")) {
      const p = f.per_100g, calc = 4 * p.protein + 4 * p.carb + 9 * p.fat;
      expect(Math.abs(calc - p.kcal) / p.kcal, f.id).toBeLessThan(0.15);
    }
  });
  it("overlay fixes keep their default portion valid", () => {
    for (const [id, fx] of Object.entries(UF_FIX)) if (fx.portions) expect(fx.portions.map(p => p.label), id).toContain(fx.default_portion);
  });
});

/* v2.7：食物名一律英文、写法统一；每周复盘加新名字时这里会拦住写错的 */
describe("English names", async () => {
  const fs = await import("node:fs");
  const generic = JSON.parse(fs.readFileSync(new URL("../../data/generic-foods.json", import.meta.url), "utf8")).foods;
  const shown = [...FOOD_LIBRARY.map(f => [f.id, f.name]), ...generic.map(f => [f.id, f.name]), ...Object.entries(UF_NAMES), ...Object.entries(RAW_NAMES)];
  it("no Chinese, not too long, and already in the standard form", () => {
    for (const [k, n] of shown) {
      expect(hasZh(n), k).toBe(false);
      expect(n.length, k).toBeLessThanOrEqual(MAX_NAME);
      expect(tidyName(n), k).toBe(n);
    }
  });
  it("library and generic foods keep their Chinese name for search", () => {
    for (const f of [...FOOD_LIBRARY, ...generic]) expect(hasZh(f.aka), f.id).toBe(true);
  });
  it("foods that are still listed separately never share a name", () => {
    const seen = {}, dup = [];
    for (const [id, n] of [...FOOD_LIBRARY.map(f => [f.id, f.name]), ...Object.entries(UF_NAMES).filter(([id]) => !UF_SAME_AS[id])]) {
      if (seen[n.toLowerCase()]) dup.push(`${n}: ${seen[n.toLowerCase()]} / ${id}`);
      seen[n.toLowerCase()] = id;
    }
    expect(dup).toEqual([]);
  });
  it("merged entries point straight at a live one (no chains)", () => {
    for (const [from, to] of Object.entries(UF_SAME_AS)) expect(UF_SAME_AS[to], from).toBeUndefined();
  });
});

describe("BUILD constants", () => {
  it("macro caps add up to the daily target (protein 4, fat 9, carb 4)", () => {
    expect(BUILD.protein_target * 4 + BUILD.fat_target * 9 + BUILD.carb_target * 4).toBe(BUILD.kcal_target);
  });
});

describe("applyLogFixesTo", () => {
  it("applies each fix once, keeps the original values, and re-applies on a new rev", () => {
    const fixes = { e1: { kcal: 200, food_id: "x", why: "w" } };
    const log = [{ id: "e1", kcal: 100, name_raw: "n" }, { id: "e2", kcal: 5 }];
    const done = [];
    expect(applyLogFixesTo(log, done, fixes)).toBe(true);
    expect(log[0]).toMatchObject({ kcal: 200, food_id: "x", fix_why: "w", orig: { kcal: 100, food_id: null, name_raw: "n" } });
    expect(done).toEqual(["e1"]);
    log[0].kcal = 150;   // a later manual edit must survive
    expect(applyLogFixesTo(log, done, fixes)).toBe(false);
    expect(log[0].kcal).toBe(150);
    fixes.e1 = { kcal: 210, rev: 2, why: "w2" };
    expect(applyLogFixesTo(log, done, fixes)).toBe(true);
    expect(log[0].kcal).toBe(210);
    expect(log[0].orig.kcal).toBe(100);
    expect(done).toEqual(["e1", "e1#2"]);
  });
  it("shipped fixes all carry a reason", () => {
    for (const [id, fx] of Object.entries(LOG_FIX)) expect(typeof fx.why, id).toBe("string");
  });
});

/* v2.9：食物的数改对后，按旧数记的那几条跟着重算 */
describe("recalcOldTo", () => {
  const list = { a: { old: { kcal: 300, protein: 10, fat: 10, carb: 40 }, grams: { 400: 360 }, why: "w。" } }, now = { kcal: 200, protein: 5, fat: 10, carb: 22 };
  const e = (id, o) => ({ id, food_id: "a", ts: "2026-10-01T12:00", grams: 50, portion: "50 g", kcal: 150, protein: 5, fat: 5, carb: 20, ...o });
  const run = (log, done = []) => { const r = recalcOldTo(log, done, list, { dup: "a" }, { a: { per_100g: now } }, "2026-12-24"); return [r, done]; };
  it("changes entries that carry the old numbers, duplicates included, and nothing else", () => {
    const log = [e("1"), e("2", { food_id: "dup" }), e("3", { kcal: 140 }), e("4", { food_id: "b" }), e("5", { grams: null })];
    expect(run(log)[0]).toBe(true);
    expect(log.map(x => x.kcal)).toEqual([100, 100, 140, 150, 150]);
    expect(log[0]).toMatchObject({ protein: 2.5, carb: 11, grams: 50, orig: { kcal: 150, grams: 50 } });
    expect(log[0].fix_why).toMatch(/原来记的是 150 千卡/);
  });
  it("turns the raw pack weight into the cooked one, only for that exact weight", () => {
    const log = [e("1", { grams: 400, kcal: 1200, protein: 40, fat: 40, carb: 160, portion: "整包" })];
    run(log);
    expect(log[0]).toMatchObject({ grams: 360, portion: "360 g", kcal: 720 });
  });
  it("does not run twice, but still catches an old backup imported later", () => {
    const log = [e("1")], [, done] = run(log);
    expect(run(log, done)[0]).toBe(false);
    log.push(e("2"), e("3", { ts: "2027-01-05T12:00" }));
    run(log, done);
    expect(log.map(x => x.kcal)).toEqual([100, 100, 150]);
  });
  it("shipped list: every food has its corrected numbers or cooked weight in UF_FIX", () => {
    for (const [id, it] of Object.entries(FOOD_RECALC)) {
      const fx = UF_FIX[id];
      expect(fx && it.why, id).toBeTruthy();
      if (it.grams) for (const g of Object.values(it.grams)) expect(fx.portions.map(p => p.grams), id).toContain(g);
      else expect(fx.per_100g, id).not.toMatchObject(it.old);
    }
  });
});

describe("generic food library (data/generic-foods.json)", async () => {
  const fs = await import("node:fs");
  const { foods } = JSON.parse(fs.readFileSync(new URL("../../data/generic-foods.json", import.meta.url), "utf8"));
  it("has ~500 foods with unique ids and names, valid portions and in-range numbers", () => {
    expect(foods.length).toBeGreaterThan(450);
    expect(new Set(foods.map(f => f.id)).size).toBe(foods.length);
    expect(new Set(foods.map(f => f.name)).size).toBe(foods.length);
    for (const f of foods) {
      expect(f.portions.map(p => p.label), f.name).toContain(f.default_portion);
      const p = f.per_100g;
      expect(p.kcal >= 0 && p.kcal <= 905 && p.protein + p.fat + p.carb + (f.fiber || 0) <= 101, f.name).toBe(true);
    }
  });
  /* USDA 数值本身如此、不是串行：干木耳纤维约 70 g，USDA 按碳水全算 4 kcal；黑醋里有不算碳水的有机酸 */
  const KNOWN = { "Dried Wood Ear Mushrooms": 1, "Balsamic Vinegar": 1 };
  it("energy roughly matches 4/9/4 + 2·fibre (+7·alcohol for drinks) for nearly every food", () => {
    const off = foods.filter(f => {
      const p = f.per_100g, calc = 4 * p.protein + 9 * p.fat + 4 * p.carb + 2 * (f.fiber || 0);
      return p.kcal > 40 && Math.abs(calc - p.kcal) / p.kcal > 0.2 && !/alcohol|beer|wine|distilled/i.test(f.en) && !KNOWN[f.name];
    });
    expect(off.map(f => `${f.name} ${f.per_100g.kcal}`)).toEqual([]);
  });
});
