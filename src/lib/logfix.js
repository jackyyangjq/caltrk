import { LOG_FIX_FIELDS } from "../data/logfix.js";

/* 把 fixes（id → 更正）盖到流水上；done 是已改过的记账键，会被追加。返回有没有改动。 */
export function applyLogFixesTo(log, done, fixes) {
  var changed = false;
  log.forEach(function (e) {
    var fx = fixes[e.id];
    /* rev：同一条又改了一次（比如你补充了信息），用新的记账键，保证手机上已经改过一遍的也会再改 */
    var key = fx && fx.rev ? e.id + "#" + fx.rev : e.id;
    if (!fx || done.indexOf(key) >= 0) return;
    var orig = {};
    LOG_FIX_FIELDS.forEach(function (k) {
      if (fx.hasOwnProperty(k)) { orig[k] = e.hasOwnProperty(k) ? e[k] : null; e[k] = fx[k]; }
    });
    if (fx.food_id) orig.name_raw = e.name_raw || null;
    if (!e.orig) e.orig = orig;   /* 第二次改时保留最初那份原值 */
    e.fix_why = fx.why; e.fixed = "2026-09-27";
    done.push(key); changed = true;
  });
  return changed;
}

/* 食物的数改对之后重算旧流水（data/logfix.js FOOD_RECALC）。sameAs：并掉的重复条目 → 留下的那条；fix：UF_FIX。
   只动数值正好等于「旧的每 100 克 × 克数」的记录。每样食物记一笔 "re:"+id；before 之前的记录不管记没记过都查
   （重算过的不再等于旧数，不会改第二遍）。返回有没有改动 */
export function recalcOldTo(log, done, list, sameAs, fix, before) {
  var changed = false;
  function r1(x) { return Math.round(x * 10) / 10; }
  function at(p, g) { return { kcal: Math.round(p.kcal * g / 100), protein: r1(p.protein * g / 100), fat: r1(p.fat * g / 100), carb: r1(p.carb * g / 100) }; }
  log.forEach(function (e) {
    var id = e.food_id && (sameAs[e.food_id] || e.food_id), it = list[id];
    /* 查过一遍之后他又改过的（带 was）：以他改的为准 */
    if (it && e.was && done.indexOf("re:" + id) >= 0) return;
    if (!it || !(e.grams > 0) || !(done.indexOf("re:" + id) < 0 || (e.ts || "") < before)) return;
    var was = at(it.old, e.grams), g = it.grams && it.grams[e.grams] || e.grams, now = at(fix[id] && fix[id].per_100g || it.old, g);
    /* 老版本算出来的末位偶尔差 0.1 / 1 */
    if (Object.keys(was).some(function (k) { return Math.abs((e[k] || 0) - was[k]) > (k === "kcal" ? 1 : 0.11); })) return;
    if (g === e.grams && Object.keys(now).every(function (k) { return now[k] === was[k]; })) return;
    var orig = {};
    ["kcal", "protein", "fat", "carb", "grams", "portion"].forEach(function (k) { orig[k] = e.hasOwnProperty(k) ? e[k] : null; });
    if (!e.orig) e.orig = orig;
    Object.assign(e, now);
    if (g !== e.grams) { e.grams = g; e.portion = g + " g"; }
    e.fix_why = it.why + "原来记的是 " + orig.kcal + " 千卡" + (g !== orig.grams ? "、" + orig.grams + " 克" : "") + "。";
    e.fixed = "2026-12-23";
    changed = true;
  });
  Object.keys(list).forEach(function (id) { if (done.indexOf("re:" + id) < 0) { done.push("re:" + id); changed = true; } });
  return changed;
}
