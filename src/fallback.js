import { GENERIC, loadGeneric, matchScore } from "./generic.js";
import { amountReads, gramsFor } from "./lib/amount.js";
import { typicalItem, typicalMeal } from "./lib/guess.js";
import { MAX_G, MAX_KCAL, MAX_NAME, esc, newId, normName } from "./lib/util.js";
import { openMealSheet } from "./results.js";
import { closeSheet, openPickerHelpSheet, openSheet, showUndoToastMulti, tsNote } from "./sheets.js";
import { entryTs, setFlash } from "./state.js";
import { DB, K, allFoods, named, persist } from "./store.js";
import { clearSearch, renderToday } from "./views/today.js";

/* ── AI 用不了的时候也给一个估算（v2.9，用户要求：「出错你也要给我一个估算，不要就出错就什么都不给」）──
   照片认不出、断网、密钥没额度：按他自己的记录估一个数（lib/guess.js），点一下就能记，以后能改；
   文字描述的，每一样都能在他存过的食物或通用食物库里找到时，直接按库里的数拆开估。 */
var FB = null;   /* 正开着的这一张：{ ts, est, retry } */
export function estFor(kind, ts) { return kind === "item" ? typicalItem(DB.log, ts) : typicalMeal(DB.log, ts); }
/* o：{ title, why, kind: "meal" | "item", ts, name, retry: 再试一次做什么, picker: 相册打不开 } */
export function openFailSheet(o) {
  var ts = o.ts || entryTs(), est = estFor(o.kind, ts);
  FB = { ts: ts, retry: o.retry };
  openSheet(
    '<div class="sheet-h"><div class="nm">' + esc(o.title || "AI 这次没认出来，先给你一个估算") + '</div><div class="meta">' + esc(o.why) + '</div></div>' +
    '<div class="sheet-b">' + tsNote(ts) +
      '<div class="field"><label>名称</label><input id="in-fbname" type="text" maxlength="' + MAX_NAME + '" value="' + esc(o.name || est.name) + '"></div>' +
      '<div class="field"><label>热量（kcal，可以改）</label><input id="in-fbkcal" type="number" inputmode="numeric" min="1" max="' + MAX_KCAL + '" value="' + est.kcal + '"></div>' +
      '<div class="note">' + esc(est.how) + '。记下后点那条记录随时能改。</div>' +
      '<button class="btn solid" data-act="fb-log">先按这个数记一条</button>' +
      (o.retry ? '<button class="btn" data-act="fb-retry">再试一次（不用重拍）</button>' : '') +
      (o.picker ? '<button class="btn plain" data-act="fb-picker">相册打不开怎么办</button>' : '') +
    '</div>');
}
export function fbRetry() { var f = FB; closeSheet(); if (f && f.retry) f.retry(); }
export function fbPicker() { openPickerHelpSheet(); }
/* 记一条占位的估计：和「先记一条估计」同一种记录，点开能改数 */
export function logEstimate(name, kcal, ts) {
  var e = { id: newId(), ts: ts, food_id: null, name_raw: name.slice(0, MAX_NAME), grams: null, kcal: Math.round(kcal), protein: null,
            confidence: "guess", pending: true, amount_note: "全部" };
  DB.log.push(e);
  setFlash(e.id);
  persist(K.log, DB.log);
  clearSearch();
  closeSheet();
  renderToday();
  showUndoToastMulti([e], e.name_raw);
}
export function fbLog() {
  var n = document.getElementById("in-fbname"), k = document.getElementById("in-fbkcal"), v = k ? parseInt(k.value, 10) : 0;
  if (!FB || !n || !k) return;
  if (!(v > 0 && v <= MAX_KCAL)) { k.classList.add("bad"); return; }
  if (!n.value.trim()) { n.classList.add("bad"); return; }
  logEstimate(n.value.trim(), v, FB.ts);
}

/* ── 文字描述：不靠 AI，按食物库拆 ── */
function pools() { return [allFoods(), GENERIC ? GENERIC.map(named) : []]; }
/* 名字或别名完全一样的最准，两个库都先找一遍；都没有才接受「包含」（「黄瓜」不能先撞上他存过的黄瓜酱卷） */
function best(q) {
  var hits = [];
  pools().forEach(function (pool, i) {
    pool.forEach(function (f) { var s = matchScore(f, q); if (s >= 0 && s <= 3) hits.push({ f: f, s: s, i: i }); });
  });
  hits.sort(function (a, b) { return (a.s ? 1 : 0) - (b.s ? 1 : 0) || a.i - b.i || a.s - b.s || a.f.name.length - b.f.name.length; });
  return hits.length ? hits[0].f : null;
}
/* 每一样都找得到才返回一餐，有一样找不到就给 null（只估一半会低很多，不如按平时那一餐估） */
export function localMeal(text) {
  var parts = String(text).split(/[，,、；;。+＋\n]|还有|加上|和|加/).map(function (x) { return x.trim(); }).filter(Boolean), items = [];
  for (var i = 0; i < parts.length; i++) {
    var f = null, m = null, reads = amountReads(parts[i]);
    for (var j = 0; j < reads.length && !f; j++) { m = reads[j]; f = normName(m.q).length > 1 ? best(m.q.toLowerCase()) : null; }
    if (!f) return null;
    var g = Math.min(MAX_G, Math.max(1, Math.round(gramsFor(f, m))));
    items.push({ name: f.name, zh: "", grams: g, per_100g: f.per_100g, portions: f.portions.slice(0, 4) });
  }
  return items.length ? { items: items, note: "" } : null;
}
/* 文字、语音估算没成：库里都找得到就按库里的拆，否则按平时那一餐估 */
export function textFallback(text, why, ts, retry) {
  /* 通用食物库还没下载好就等一下（最多 3 秒）：没有它，简单的食物会认错 */
  var ready = GENERIC ? Promise.resolve() : Promise.race([loadGeneric().catch(function () {}), new Promise(function (ok) { setTimeout(ok, 3000); })]);
  ready.then(function () {
    var meal = localMeal(text);
    if (!meal) { openFailSheet({ why: why, kind: "meal", ts: ts, name: text, retry: retry }); return; }
    meal.ts = ts; meal.src = "text";
    meal.fail = "AI 没用上（" + why + "），下面是按你存过的食物和通用食物库估的，份量按常见的一份，可以改。";
    openMealSheet(meal);
  });
}
