/* ── 免费的算术自检：抓「千焦当大卡」「每份当每100g」这两类最常见错 ── */
export function atwaterWarn(per, prefix) {
  var calc = 4 * per.protein + 4 * per.carb + 9 * per.fat;
  if (per.kcal >= 40 && calc > 0 && Math.abs(calc - per.kcal) / per.kcal > 0.3) {
    return prefix + "热量和碳蛋脂对不上（标 " + per.kcal + "，按碳蛋脂算约 " + Math.round(calc) + "）";
  }
  return null;
}
export function validateFoodSpec(spec) {
  var warns = [], oks = [];
  var aw = atwaterWarn(spec.per_100g, "每100g ");
  if (aw) warns.push(aw);
  if (spec.pack_grams > 0 && spec.pack_kcal > 0) {
    var calcPack = spec.per_100g.kcal * spec.pack_grams / 100;
    if (Math.abs(calcPack - spec.pack_kcal) / spec.pack_kcal > 0.12) {
      warns.push("整包交叉验证不一致（每100g×" + spec.pack_grams + "g≈" + Math.round(calcPack) +
        "，标签写 " + Math.round(spec.pack_kcal) + "）——可能把每份的数当成了每 100 g");
    } else {
      oks.push("整包交叉验证一致");
    }
  } else {
    oks.push("标签无整包热量，未能交叉验证");
  }
  return { warns: warns, oks: oks };
}
export function compareSpecs(a, b) {
  var diffs = [];
  if (Math.abs(a.per_100g.kcal - b.per_100g.kcal) / Math.max(a.per_100g.kcal, 1) > 0.12) {
    diffs.push("kcal " + a.per_100g.kcal + " vs " + b.per_100g.kcal);
  }
  ["protein", "fat", "carb"].forEach(function (k) {
    var d = Math.abs(a.per_100g[k] - b.per_100g[k]);
    if (d > Math.max(2, a.per_100g[k] * 0.2)) diffs.push(k + " " + a.per_100g[k] + " vs " + b.per_100g[k]);
  });
  return diffs.length ? ["复核模型读数不同：" + diffs.join("、") + "，先按第一遍读的算"] : [];
}

export function webCheck(per, fiber) {
  var calc = 4 * per.protein + 9 * per.fat + 4 * per.carb + 2 * (fiber || 0);
  return per.kcal < 20 || Math.abs(calc - per.kcal) <= Math.max(8, per.kcal * 0.1);
}

/* 算术核对：蛋白×4＋脂肪×9＋碳水×4＋纤维×2（英国标签碳水不含纤维；糖醇按 2.4、酒精按 7）对标称热量 */
export function scanChecks(per, extra) {
  var w = [];
  ["protein", "fat", "carb"].forEach(function (k) {
    if (per[k] == null) w.push({ protein: "蛋白质", fat: "脂肪", carb: "碳水" }[k] + "没填，存的时候按剩下的热量估一个");
  });
  var P = per.protein || 0, F = per.fat || 0, C = per.carb || 0;
  var poly = Math.min(extra.polyols || 0, C);
  var calc = 4 * P + 9 * F + 4 * (C - poly) + 2.4 * poly + 2 * (extra.fiber || 0) + 7 * (extra.alcohol || 0);
  if (per.kcal >= 20 && Math.abs(calc - per.kcal) > Math.max(20, per.kcal * 0.15)) {
    w.push("热量和碳蛋脂对不上：标 " + per.kcal + " kcal，按碳蛋脂" + (extra.fiber ? "纤维" : "") + "算约 " + Math.round(calc) + "，可能有人录错了");
  }
  if (P + F + C > 105) w.push("三大营养素加起来超过 100 g，数据有误");
  return w;
}

/* ── 和官网核对（v2.9，用户要求：营养成分表可能不对，让 AI 去超市官网核对）──────────
   w 是查到的那份（lib/parse.js webParse）：level = official 官网 / database 别的数据库 / estimate 没查到同款、按同类估的；
   miss 是网页上没写、补算出来的字段，不拿来比也不拿来换。 */
export var K4 = ["kcal", "protein", "fat", "carb"];
function near(k, a, b) { return Math.abs(a - b) <= (k === "kcal" ? Math.max(8, 0.06 * Math.max(a, b)) : Math.max(1.2, 0.12 * Math.max(a, b))); }
export function samePer(a, b, keys) { return (keys || K4).every(function (k) { return near(k, a[k], b[k]); }); }
/* 四个数都差同一个倍数：多半是把「每份」「每包」那一列当成了每 100 克。返回倍数，不像就给 0 */
export function wrongColumn(per, off) {
  var r = per.kcal / off.kcal, ks = K4.filter(function (k) { return off[k] >= 2; });
  if (!(off.kcal > 0) || ks.length < 3 || Math.abs(r - 1) < 0.12) return 0;
  return ks.every(function (k) { return Math.abs(per[k] / off[k] / r - 1) <= 0.08; }) ? r : 0;
}
/* per：手上的数；o.unread 没读到、是估的字段；o.bad 读出来自相矛盾；o.crowd 是网友录入的（扫码），不是标签。
   返回 { state, fields: 要换掉的字段, per: 换完的四个数, why }。state：
     same 一致 · filled 没读到的补上了 · used 整套换成官网的 · diff 不一样，留给他点 · est 按同类估的补上 · unverified 没查到同款 · none 没查成
   标签是他手上那一包的，读得清楚又说得通时以标签为准（官网可能是新配方），只有明显读错才自动换。 */
export function judgeWeb(per, w, o) {
  o = o || {};
  var unread = o.unread || [], out = { state: "none", fields: [], per: Object.assign({}, per), why: "" };
  if (!w) return out;
  var off = w.per_100g, miss = w.miss || [], have = K4.filter(function (k) { return miss.indexOf(k) < 0; });
  function take(state, fields, why) {
    out.state = state; out.fields = fields; out.why = why || "";
    fields.forEach(function (k) { out.per[k] = off[k]; });
    return out;
  }
  if (w.level === "estimate") {
    if (!o.bad) return take(unread.length ? "est" : "unverified", unread);
    take("est", K4.slice(), "原来的数自相矛盾");
    /* 热量那一行一般读得对：和估的差不到三成就留着，碳蛋脂按它等比例调 */
    var k = per.kcal / off.kcal;
    if (unread.indexOf("kcal") < 0 && k > 0.7 && k < 1.3) K4.forEach(function (x) { out.per[x] = x === "kcal" ? per.kcal : Math.round(off[x] * k * 10) / 10; });
    return out;
  }
  var whole = !miss.length && webCheck(off, w.fiber), read = have.filter(function (x) { return unread.indexOf(x) < 0; });
  var fill = unread.filter(function (x) { return have.indexOf(x) >= 0; });
  /* 先看对不对得上：纤维高的东西碳蛋脂本来就凑不满热量，和官网一样就是没读错 */
  if (samePer(per, off, read)) return take(fill.length ? "filled" : "same", fill);
  if (o.bad && whole) return take("used", K4.slice(), "原来的数自相矛盾");
  if (whole && w.level === "official") {
    if (!unread.length && wrongColumn(per, off)) return take("used", K4.slice(), "原来的数像是「每份」那一列，不是每 100 克");
    if (o.crowd) return take("used", K4.slice(), "扫码查到的是网友录入的，和官网不一样");
  }
  /* 只补没读到的那几个，合起来反而自相矛盾：说明读到的那几个里也有错，整套用官网的 */
  if (fill.length && whole) {
    var mix = Object.assign({}, per);
    fill.forEach(function (k) { mix[k] = off[k]; });
    if (badRead(mix)) return take("used", K4.slice(), "读到的数和官网对不上");
  }
  return take("diff", fill);
}
/* 读数自相矛盾：碳蛋脂算出来的和标的热量差 15% 以上（面板上的提示只抓 30% 以上的；看串行把饱和脂肪当脂肪常常只差两三成） */
export function badRead(per) {
  return per.kcal >= 40 && Math.abs(4 * per.protein + 9 * per.fat + 4 * per.carb - per.kcal) > Math.max(15, per.kcal * 0.15);
}
/* 存的时候他可能又手改过数：核对结果按最后存下的那套数重写一遍 */
export function restate(w, per) {
  var o = Object.assign({}, w), cur = {}, was = w.on ? w.now : w.base;
  K4.forEach(function (k) { cur[k] = per[k]; });
  if (K4.every(function (k) { return cur[k] === was[k]; })) return o;
  o.base = cur; o.now = cur; o.on = false; o.fields = []; o.why = ""; o.from = "你填的数"; delete o.picked;
  o.st = w.lv === "estimate" ? "unverified" : samePer(cur, w.off, K4.filter(function (k) { return (w.miss || []).indexOf(k) < 0; })) ? "same" : "diff";
  return o;
}
