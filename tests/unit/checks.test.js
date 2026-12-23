import { describe, expect, it } from "vitest";
import { atwaterWarn, compareSpecs, fitPer, judgeWeb, restate, scanChecks, validateFoodSpec, webCheck, wrongColumn } from "../../src/lib/checks.js";

const per = (kcal, protein, fat, carb) => ({ kcal, protein, fat, carb });

describe("atwaterWarn", () => {
  it("passes when 4/4/9 matches the printed kcal", () => {
    expect(atwaterWarn(per(375, 11, 8, 60), "")).toBeNull();
  });
  it("flags a deviation above 30%", () => {
    expect(atwaterWarn(per(500, 10, 5, 40), "x ")).toMatch(/^x 热量和碳蛋脂对不上（标 500，按碳蛋脂算约 245）/);
  });
  it("ignores very low-calorie foods and all-zero macros", () => {
    expect(atwaterWarn(per(30, 0, 0, 1), "")).toBeNull();
    expect(atwaterWarn(per(200, 0, 0, 0), "")).toBeNull();
  });
});

describe("validateFoodSpec (whole-pack cross-check)", () => {
  it("catches a per-serving column read as per-100 g", () => {
    const v = validateFoodSpec({ per_100g: per(120, 5, 4, 15), pack_grams: 500, pack_kcal: 300 });
    expect(v.warns.join()).toMatch(/整包交叉验证不一致（每100g×500g≈600，标签写 300）/);
  });
  it("accepts a pack within 12%", () => {
    const v = validateFoodSpec({ per_100g: per(120, 5, 4, 15), pack_grams: 500, pack_kcal: 640 });
    expect(v.warns).toEqual([]);
    expect(v.oks).toEqual(["整包交叉验证一致"]);
  });
  it("notes when there is no pack kcal to check against", () => {
    expect(validateFoodSpec({ per_100g: per(120, 5, 4, 15) }).oks).toEqual(["标签无整包热量，未能交叉验证"]);
  });
});

describe("compareSpecs (second-model diff)", () => {
  it("is quiet when both readings agree", () => {
    expect(compareSpecs({ per_100g: per(200, 10, 8, 20) }, { per_100g: per(210, 11, 8.5, 21) })).toEqual([]);
  });
  it("lists every field that differs", () => {
    const d = compareSpecs({ per_100g: per(200, 10, 8, 20) }, { per_100g: per(260, 10, 2, 20) });
    expect(d[0]).toContain("kcal 200 vs 260");
    expect(d[0]).toContain("fat 8 vs 2");
  });
});

describe("webCheck / scanChecks", () => {
  it("webCheck counts fibre at 2 kcal/g", () => {
    expect(webCheck(per(263, 10.4, 5.6, 40.1), 6.2)).toBe(true);
    expect(webCheck(per(263, 10.4, 15, 40.1), 0)).toBe(false);
  });
  it("scanChecks reports missing macros and impossible totals", () => {
    expect(scanChecks({ kcal: 100, protein: null, fat: 1, carb: 20 }, {})[0]).toMatch(/^蛋白质没填/);
    expect(scanChecks(per(400, 60, 10, 40), {}).join()).toMatch(/超过 100 g/);
  });
  it("scanChecks counts polyols at 2.4 and alcohol at 7", () => {
    expect(scanChecks(per(160, 0, 0, 60), { polyols: 50 })).toEqual([]);   // 4×10 + 2.4×50
    expect(scanChecks(per(240, 0, 0, 60), { polyols: 50 })).toHaveLength(1);
    expect(scanChecks(per(70, 0, 0, 0), { alcohol: 10 })).toEqual([]);
  });
});

// Real case: the label's "per half pack" column was read as per 100 g (Tesco Potato Slices 350 g)
describe("judgeWeb (check against the shop's own page)", () => {
  const web = (p, o = {}) => ({ level: "official", per_100g: p, miss: [], fiber: 2.9, ...o });
  const slices = per(215, 3.4, 11, 24.2);
  it("agrees within rounding", () => {
    expect(judgeWeb(per(213, 3.3, 11.2, 24), web(slices))).toMatchObject({ state: "same", fields: [] });
  });
  it("replaces a wrong column, but keeps a plausible label that merely differs", () => {
    const j = judgeWeb(per(316, 5, 16.2, 35.6), web(slices, { portion: 147 }));
    expect(j).toMatchObject({ state: "used", per: slices });
    expect(j.why).toMatch(/每份/);
    expect(judgeWeb(per(316, 5, 16.2, 35.6), web(slices), { grams: [147] }).state).toBe("used");
    expect(judgeWeb(per(240, 3.4, 14, 24.2), web(slices))).toMatchObject({ state: "diff", fields: [], per: per(240, 3.4, 14, 24.2) });
  });
  it("fills only what was not read", () => {
    expect(judgeWeb(per(215, 3.4, 2, 24.2), web(slices), { unread: ["fat"] })).toMatchObject({ state: "filled", fields: ["fat"], per: slices });
    expect(judgeWeb(per(250, 8, 10, 32), web(slices), { unread: ["kcal", "protein", "fat", "carb"] })).toMatchObject({ state: "filled", per: slices });
  });
  it("takes the whole table when filling the gap makes the read numbers contradict each other", () => {
    expect(judgeWeb(per(120, 5, 7.1, 9), web(per(120, 5, 9.6, 3.9), { fiber: 0 }), { unread: ["fat"] })).toMatchObject({ state: "used", per: per(120, 5, 9.6, 3.9) });
  });
  it("a common factor alone proves nothing: dry vs cooked, or the site's own per-serving column", () => {
    const pasta = per(350, 12, 2.2, 70), cooked = web(per(150, 5.1, 1, 30), { fiber: 0 });
    for (const o of [{}, { pack_grams: 500 }, { grams: [250] }]) expect(judgeWeb(pasta, { ...cooked, pack: 500 }, o)).toMatchObject({ state: "diff", fields: [], per: pasta });
    expect(judgeWeb(per(351, 8.5, 0.9, 77), web(per(140, 3.4, 0.4, 30.6), { fiber: 0, portion: 180 }), { pack_grams: 250 }).state).toBe("diff");
    // carb-heavy packs that are not dry staples: the per-pack column is still recognised
    expect(judgeWeb(per(454, 29.8, 9.9, 58.3), web(per(210, 13.8, 4.6, 27), { fiber: 0, pack: 216, portion: 216 }), { pack_grams: 216 })).toMatchObject({ state: "used", per: per(210, 13.8, 4.6, 27) });
    expect(judgeWeb(per(351, 9.9, 7.4, 59.2), web(per(270, 7.6, 5.7, 45.5), { fiber: 0, portion: 130 }), {})).toMatchObject({ state: "used", per: per(270, 7.6, 5.7, 45.5) });
    const cereal = per(375, 11, 8, 60), serving = web(per(150, 4.4, 3.2, 24), { fiber: 0, portion: 40 });
    expect(judgeWeb(cereal, serving)).toMatchObject({ state: "diff", per: cereal });
    expect(judgeWeb(cereal, serving, { crowd: true })).toMatchObject({ state: "diff", per: cereal });
    expect(judgeWeb(cereal, { ...serving, portion: null }, { pack_grams: 500, pack_kcal: 1875, grams: [250] }).state).toBe("diff");
  });
  it("replaces numbers that contradict themselves, unless the shop prints the same ones", () => {
    const misread = per(215, 3.4, 1.2, 24.2);
    expect(judgeWeb(misread, web(slices))).toMatchObject({ state: "used", per: slices });
    expect(judgeWeb(misread, web(slices, { level: "database" }))).toMatchObject({ state: "used", per: slices });
    expect(judgeWeb(misread, web(per(260, 4, 13, 28.6), { level: "database" })).state).toBe("diff");
    expect(judgeWeb(per(334, 14, 3.5, 48), web(per(334, 14, 3.5, 48), { fiber: 27 })).state).toBe("same");
  });
  it("never lets an estimate change a number that was read (fibre, polyols, a pack weighed raw)", () => {
    const e = p => web(p, { level: "estimate", fiber: 0 });
    for (const [label, est] of [[per(334, 14, 3.5, 48), per(356, 10, 2, 67)], [per(239, 0, 0, 97.5), per(390, 0, 0, 97)]])
      expect(judgeWeb(label, e(est))).toMatchObject({ state: "unverified", fields: [], per: label });
    const meat = per(161, 24, 5.5, 3.5), raw = { pack_grams: 230, pack_kcal: 296 };
    expect(judgeWeb(meat, e(per(180, 20, 8, 6)), raw).per).toEqual(meat);
    expect(judgeWeb(meat, web(per(190, 20, 9, 7), { level: "database", fiber: 0 }), raw).per).toEqual(meat);
  });
  it("uses the printed pack energy as proof only when the shop's numbers pass it", () => {
    const o = { pack_grams: 350, pack_kcal: 750 };
    expect(judgeWeb(per(270, 7.6, 5.7, 45.5), web(slices), o)).toMatchObject({ state: "used", per: slices });
    expect(judgeWeb(per(270, 7.6, 5.7, 45.5), web(slices), { ...o, pack_kcal: 400 }).state).toBe("diff");
  });
  it("keeps what he typed, whatever comes back", () => {
    const mine = per(330, 5, 16.2, 35.6), o = { typed: true, crowd: true, grams: [147] };
    expect(judgeWeb(mine, web(slices, { portion: 147 }), o)).toMatchObject({ state: "diff", fields: [], per: mine });
    expect(judgeWeb(per(330, 5, 16.2, 9), web(slices), { typed: true, unread: ["carb"] }).per).toMatchObject({ kcal: 330, protein: 5, fat: 16.2 });
  });
  it("is stricter for vegetables: 18 and 26 kcal are not the same", () => {
    expect(judgeWeb(per(18, 0.9, 0.2, 3.9), web(per(26, 1.1, 0.5, 3.6))).state).toBe("diff");
    expect(judgeWeb(per(26, 0.5, 0.4, 4.9), web(per(33, 0.6, 0.5, 6.1))).state).toBe("diff");
    expect(judgeWeb(per(33, 0.6, 0.5, 6), web(per(32, 0.6, 0.5, 6.1))).state).toBe("same");
  });
  it("trusts the shop over crowd-entered numbers, but another database only on request", () => {
    expect(judgeWeb(per(240, 3.4, 14, 24.2), web(slices), { crowd: true })).toMatchObject({ state: "used", per: slices });
    expect(judgeWeb(per(240, 3.4, 14, 24.2), web(slices, { level: "database" }), { crowd: true })).toMatchObject({ state: "diff", fields: [] });
  });
  it("never uses a number the page did not give", () => {
    const w = web(per(215, 9, 11, 24.2), { miss: ["protein"] });
    expect(judgeWeb(per(215, 3.4, 11, 24.2), w).state).toBe("same");
    expect(judgeWeb(per(316, 5, 16.2, 35.6), w)).toMatchObject({ state: "diff", fields: [] });
  });
  it("uses a same-kind estimate only for what is missing, and keeps the printed kcal when the rest is wrong", () => {
    const e = web(slices, { level: "estimate" });
    expect(judgeWeb(per(240, 3.4, 14, 24.2), e)).toMatchObject({ state: "unverified", fields: [] });
    expect(judgeWeb(per(240, 3.4, 2, 24.2), e, { unread: ["fat"] })).toMatchObject({ state: "est", fields: ["fat"], per: per(240, 3.4, 13.7, 24.2) });
  });
  it("what it fills in adds up with what was read", () => {
    const three = ["protein", "fat", "carb"], sum = p => 4 * p.protein + 9 * p.fat + 4 * p.carb;
    const a = judgeWeb(per(120, 2, 5, 14), web(slices, { level: "estimate" }), { unread: three }).per;
    expect(a.kcal).toBe(120); expect(Math.abs(sum(a) - 118)).toBeLessThan(4);
    const b = judgeWeb(per(216, 8, 10, 32), web(per(317, 5, 16.2, 35.6), { level: "database" }), { unread: three });
    expect(b.per.kcal).toBe(216); expect(Math.abs(sum(b.per) - 210)).toBeLessThan(6);
    const only = web(per(42, 2.1, 1.6, 4.7), { level: "database", miss: three });
    expect(judgeWeb(per(250, 8, 10, 32), only, { unread: ["kcal", ...three] })).toMatchObject({ state: "filled", fields: ["kcal"], per: per(42, 1.3, 1.7, 5.4) });
    expect(fitPer(per(83, 0, 0, 0), three, per(85, 0.1, 0, 2.6))).toEqual(per(83, 0.1, 0, 2.5));   // wine: the energy is in the alcohol
    // the page gives only kcal: the rest keeps the shape of what we had
    const kc = k => web(per(k, 5, 4, 12), { fiber: 0, miss: three });
    expect(judgeWeb(per(110, 23, 1.5, 0), kc(108), { unread: ["kcal", ...three] }).per).toEqual(per(108, 22.6, 1.5, 0));
    expect(judgeWeb(per(85, 0.1, 0, 2.6), kc(83), { unread: ["kcal", ...three] }).per).toEqual(per(83, 0.1, 0, 2.5));
  });
  it("keeps the numbers when nothing came back", () => {
    expect(judgeWeb(slices, null)).toMatchObject({ state: "none", per: slices });
  });
  it("wrongColumn needs the same factor everywhere", () => {
    expect(wrongColumn(per(316, 5, 16.2, 35.6), slices)).toBeCloseTo(1.47, 2);
    expect(wrongColumn(per(316, 5, 11, 35.6), slices)).toBe(0);
  });
  it("restate: numbers typed by hand after the check are what the verdict is about", () => {
    const w = { st: "used", lv: "official", off: slices, miss: [], base: per(316, 5, 16.2, 35.6), now: slices, on: true, fields: [] };
    expect(restate(w, slices)).toMatchObject({ st: "used", on: true });
    expect(restate(w, per(300, 5, 16, 35))).toMatchObject({ st: "diff", on: false, base: per(300, 5, 16, 35) });
  });
});
