/* ── 免费的算术自检：抓「千焦当大卡」「每份当每100g」这两类最常见错 ── */
export function atwaterWarn(per, prefix, extra) {
  var calc = energy(per, extra);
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
  var calc = energy(per, extra);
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
var KC = { protein: 4, fat: 9, carb: 4 };
/* 多大的差算一样：四舍五入、换批次那点出入。热量低的东西（蔬菜、水果、汤）绝对差要收紧，不然 18 和 26 也算一样 */
function near(k, a, b) {
  var m = Math.max(a, b);
  return Math.abs(a - b) <= (k === "kcal" ? Math.max(3, Math.min(8, 0.12 * m), 0.06 * m) : Math.max(1.2, 0.12 * m));
}
export function samePer(a, b, keys) { return (keys || K4).every(function (k) { return near(k, a[k], b[k]); }); }
/* 四个数都差同一个倍数：多半有一边取了「每份」「每包」那一列。返回倍数，不像就给 0 */
export function wrongColumn(per, off) {
  var r = per.kcal / off.kcal, ks = K4.filter(function (k) { return off[k] >= 2; });
  if (!(off.kcal > 0) || ks.length < 3 || Math.abs(r - 1) < 0.12) return 0;
  return ks.every(function (k) { return Math.abs(per[k] / off[k] / r - 1) <= 0.08; }) ? r : 0;
}
function packOk(per, o) { return o.pack_grams > 0 && o.pack_kcal > 0 && Math.abs(per.kcal * o.pack_grams / 100 / o.pack_kcal - 1) <= 0.12; }
/* 没读到的那几个按 src 的比例填，凑得上已经知道的数（知道热量就按热量缩放，剩下的热量由没读到的几个分） */
export function fitPer(per, unread, src) {
  var out = Object.assign({}, per), ms = ["protein", "fat", "carb"], lost = ms.filter(function (k) { return unread.indexOf(k) >= 0; });
  function sum(p, ks) { return ks.reduce(function (t, k) { return t + p[k] * KC[k]; }, 0); }
  if (unread.length === 4) { K4.forEach(function (k) { out[k] = src[k]; }); return out; }
  var known = sum(per, ms.filter(function (k) { return lost.indexOf(k) < 0; }));
  if (unread.indexOf("kcal") >= 0) {
    lost.forEach(function (k) { out[k] = src[k]; });
    out.kcal = Math.round(known + sum(src, lost));
    return out;
  }
  /* rest：src 里碳蛋脂解释不了的那部分热量（纤维、酒精；糖醇是负的），不能算到碳蛋脂头上 */
  var r = src.kcal > 0 ? per.kcal / src.kcal : 1, e = sum(src, lost) * r, rest = (src.kcal - sum(src, ms)) * r;
  var f = e > 0 ? Math.max(0, per.kcal - known - rest) / e : 0;
  lost.forEach(function (k) { out[k] = Math.min(100, Math.round(src[k] * r * f * 10) / 10); });
  return out;
}
/* 网页上的四个数；没写的那几个按手上的数的比例估（鸡胸还是高蛋白，酒的热量还在酒精里），不用一个固定比例 */
export function webNums(w, per) { return w.miss && w.miss.length ? fitPer(w.per_100g, w.miss, per) : w.per_100g; }
/* per：手上的数。o：unread 没读到、是估的字段；typed 有他亲手填的数；crowd 是网友录入的（扫码），不是标签；
   extra 已知的纤维、糖醇、酒精；pack_grams / pack_kcal 标签上的整包；grams 标签上的各种份量。
   返回 { state, fields: 用网页上的数换掉的字段, per: 换完的四个数, why }。state：
     same 一致 · filled 没读到的补上了 · used 整套换成官网的 · diff 不一样，留给他点 · est 没读到的按同类估 · unverified 没查到同款 · none 没查成
   标签是他手上那一包的，以标签为准（官网可能是新配方）；读到的数只有官网能换，而且要有证据说明读错了；
   他亲手填的、只有同类估算的时候，一个读到的数都不动。 */
export function judgeWeb(per, w, o) {
  o = o || {};
  var unread = o.unread || [], out = { state: "none", fields: [], per: Object.assign({}, per), why: "" };
  if (!w) return out;
  var off = webNums(w, per), miss = w.miss || [], have = K4.filter(function (k) { return miss.indexOf(k) < 0; });
  function done(state, fields, p, why) { out.state = state; out.fields = fields; if (p) out.per = p; out.why = why || ""; return out; }
  function all(why) { return done("used", K4.slice(), Object.assign({}, per, off), why); }
  if (w.level === "estimate") return unread.length ? done("est", unread.slice(), fitPer(per, unread, off)) : done("unverified", []);
  var official = w.level === "official", whole = !miss.length && webCheck(off, w.fiber);
  var read = have.filter(function (k) { return unread.indexOf(k) < 0; }), fill = have.filter(function (k) { return unread.indexOf(k) >= 0; });
  var x = Object.assign({}, o.extra), mix = fitPer(per, unread, off);
  if (!x.fiber) x.fiber = w.fiber;
  fill.forEach(function (k) { mix[k] = off[k]; });
  /* 先看对不对得上：纤维高的东西碳蛋脂本来就凑不满热量，和官网一样就是没读错 */
  if (samePer(per, off, read)) {
    if (!fill.length) return done("same", []);
    return done("filled", fill, badRead(mix, x) ? fitPer(per, unread, off) : mix);
  }
  if (whole && !o.typed) {
    if (!unread.length && badRead(per, x) && (official || near("kcal", per.kcal, off.kcal))) return all("原来的数自相矛盾");
    var r = official ? wrongColumn(per, off) : 0, by = w.portion || 0;
    /* 差的倍数正好是网页上的一份：是网页那边取错了列，不能拿来换 */
    if (r && by && Math.abs(by - 100) > 8 && Math.abs(r * by / 100 - 1) <= 0.08) return done("diff", [], null, "网页上查到的像是每份 " + by + " 克的数，不是每 100 克，先不换");
    if (official) {
      if (o.crowd) return all("扫码查到的是网友录入的，和官网不一样");
      if (unread.indexOf("kcal") < 0 && o.pack_kcal > 0 && !packOk(per, o) && packOk(off, o)) return all("原来的数和整包热量对不上，官网的对得上");
      /* 倍数正好是某一份的克数，才认定是标签读串了列。干的主食除外：干面 350、煮熟 150 也整齐地差一个倍数，碰上 250 g 的包装就分不清。
         干主食 400 kcal 以内、和煮熟的差 2 倍以上；三明治、馕按整包读错的不算 */
      var dry = r >= 1.8 && per.kcal <= 400 && per.carb >= 55 && per.protein + per.fat + per.carb <= 102;
      var sizes = [by, w.pack, w.pack / 2, o.pack_grams, o.pack_grams / 2].concat(o.grams || []);
      if (r && !dry && !unread.length && !packOk(per, o) && sizes.some(function (g) { return g > 0 && Math.abs(g - 100) > 8 && Math.abs(r * 100 / g - 1) <= 0.05; })) return all("原来的数像是「每份」那一列，不是每 100 克");
      if (fill.length && badRead(mix, x)) return all("读到的数和官网对不上");
      if (r && !unread.length && !packOk(per, o)) return done("diff", [], null, "四个数整齐地差 " + Math.round(Math.max(r, 1 / r) * 10) / 10 + " 倍，可能有一边是「每份」那一列，或者一边是生的、一边是做熟的");
    }
  }
  return done("diff", fill, official && !badRead(mix, x) ? mix : fitPer(per, unread, off));
}
/* 读数自相矛盾：碳蛋脂算出来的和标的热量差 15% 以上（面板上的提示只抓 30% 以上的；看串行把饱和脂肪当脂肪常常只差两三成）。
   x：已知的纤维、糖醇、酒精（每 100 g 克数） */
export function badRead(per, x) { return per.kcal >= 40 && Math.abs(energy(per, x) - per.kcal) > Math.max(15, per.kcal * 0.15); }
/* 碳蛋脂算出来的热量：纤维按 2、糖醇按 2.4、酒精按 7（英国标签碳水不含纤维） */
function energy(per, x) {
  x = x || {};
  var C = per.carb || 0, poly = Math.min(x.polyols || 0, C);
  return 4 * (per.protein || 0) + 9 * (per.fat || 0) + 4 * (C - poly) + 2.4 * poly + 2 * (x.fiber || 0) + 7 * (x.alcohol || 0);
}
/* 存的时候他可能又手改过数：核对结果按最后存下的那套数重写一遍 */
export function restate(w, per) {
  var o = Object.assign({}, w), cur = {}, was = w.on ? w.now : w.base;
  K4.forEach(function (k) { cur[k] = per[k]; });
  if (K4.every(function (k) { return cur[k] === was[k]; })) return o;
  o.est = (w.est || []).filter(function (k) { return cur[k] === was[k]; });
  if (o.bad) o.bad = !!atwaterWarn(cur, "");
  o.base = cur; o.now = cur; o.on = false; o.fields = []; o.why = ""; o.from = "你填的数"; delete o.picked;
  o.st = w.lv === "estimate" ? "unverified" : samePer(cur, w.off, K4.filter(function (k) { return (w.miss || []).indexOf(k) < 0; })) ? "same" : "diff";
  return o;
}
