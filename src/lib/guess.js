import { dateShift, mealOf } from "./util.js";

/* ── 出错时也给一个估算（v2.9，用户要求：不要出错就什么都不给）────────────────
   AI 连不上、认不出时，用他自己的记录估一个能先记上的数。tests/unit/guess.test.js 覆盖。 */
var USUAL = { "早餐": 400, "午餐": 650, "晚餐": 700, "夜宵": 250 };   /* 记录还不够多时用的常见值 */
var EN = { "早餐": "Breakfast", "午餐": "Lunch", "晚餐": "Dinner", "夜宵": "Late Snack" };
function median(a) { a = a.slice().sort(function (x, y) { return x - y; }); var n = a.length; return n ? (a[(n - 1) >> 1] + a[n >> 1]) / 2 : null; }
function r10(x) { return Math.max(10, Math.round(x / 10) * 10); }

/* 这一餐：他最近 60 天同一餐的中位数，减去这一餐已经记了的。ts 是要记到的时刻 */
export function typicalMeal(log, ts) {
  var day = ts.slice(0, 10), meal = mealOf(ts), from = dateShift(day, -60), sums = {}, had = 0;
  log.forEach(function (e) {
    if (!e.ts || !(e.kcal > 0) || mealOf(e.ts) !== meal) return;
    var d = e.ts.slice(0, 10);
    if (d === day) had += e.kcal;
    else if (d >= from && d < day) sums[d] = (sums[d] || 0) + e.kcal;
  });
  var all = Object.keys(sums).map(function (d) { return sums[d]; }), own = all.length >= 5, usual = own ? median(all) : USUAL[meal];
  return { kcal: r10(Math.max(150, usual - had)), name: EN[meal] + " (Estimate)",
    how: "按" + (own ? "你平时" : "一般人") + meal + "约 " + r10(usual) + " kcal 估的" + (had ? "，减去这一餐已记的 " + Math.round(had) : "") };
}
/* 一样没见过的包装食品：他以前第一次记一样新存的食物时，记的热量的中位数。
   不用全部单样记录：里面多半是天天吃的蛋白粉、水果，会偏低一截 */
export function typicalItem(log, ts) {
  var first = {};
  log.forEach(function (e) {
    if (!e.ts || e.ts > ts || !(e.kcal > 0) || !/^uf-/.test(e.food_id || "")) return;
    if (!first[e.food_id] || e.ts < first[e.food_id].ts) first[e.food_id] = e;
  });
  var all = Object.keys(first).map(function (k) { return first[k].kcal; }), own = all.length >= 10;
  return { kcal: r10(own ? median(all) : 200), name: "Packaged Food (Estimate)", how: (own ? "按你以前第一次吃一样新包装食品时的中位数" : "按一样零食的常见值") + "估的" };
}
