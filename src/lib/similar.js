/* ── 「你可能已经存过它」（tests/unit/similar.test.js 覆盖）──
   同一样东西拍一次、扫一次就成了两条，周报里合并过四十来条，所以存之前先提醒。
   按名字里的英文词比：品牌和「包装、含」这类词不算数（Tesco Finest 的酸奶和面包都带 tesco、finest）。
   两个以上实词对得上就提示；只对上一个时，还要热量和蛋白也几乎一样才算。 */
var STOP = {};
("and with the for from pack free finest tesco sainsbury waitrose lidl boot aldi morrison coop collection deluxe " +
 "british classic original style each large small medium cooked raw dry").split(" ").forEach(function (w) { STOP[w] = 1; });
export function nameTokens(s) {
  var out = {};
  (String(s).toLowerCase().replace(/co-op/g, "coop").match(/[a-z]{3,}/g) || []).forEach(function (w) {
    w = w.replace(/(ss)?s$/, "$1");
    if (!STOP[w]) out[w] = 1;
  });
  return Object.keys(out);
}
export function similarFoods(name, per, foods, n) {
  var a = nameTokens(name);
  if (!a.length) return [];
  return foods.map(function (f) {
    var b = nameTokens(f.name), common = a.filter(function (w) { return b.indexOf(w) >= 0; }).length;
    var ratio = common / Math.max(1, Math.min(a.length, b.length));
    var p = f.per_100g || {}, close = per && per.kcal > 0 && Math.abs(p.kcal - per.kcal) <= Math.max(3, per.kcal * 0.06) &&
      (per.protein == null || Math.abs(p.protein - per.protein) <= 1.5);
    return { f: f, ok: common >= 2 && ratio >= 0.6 || common >= 1 && ratio >= 0.5 && close, close: close ? 1 : 0, common: common, ratio: ratio };
  }).filter(function (x) { return x.ok; })
    .sort(function (x, y) { return y.close - x.close || y.common - x.common || y.ratio - x.ratio; })
    .slice(0, n || 2).map(function (x) { return x.f; });
}
