import { eatenGeneric, searchGeneric } from "../generic.js";
import { icon } from "../icons.js";
import { matcher } from "../lib/names.js";
import { dateShift, esc, todayStr } from "../lib/util.js";
import { RENAME_BATCH, zhNamed } from "../rename.js";
import { USER_FOODS, allFoods } from "../store.js";
import { addedCmp, agoLabel, recentCmp, usageStats } from "./today.js";


/* ── 食物库页 ───────────────────────────────────────────────
   v2.8：平时只列最近 LIB_RECENT_DAYS 天吃过的和新存还没吃过的，其余折成一行（两百多样里一多半只吃过一次）；
   搜索时全部参与，不折。删除、改名、加入快速记录都在食物面板里。 */
export var LIB_RECENT_MAX = 20, LIB_RECENT_DAYS = 30;
export var libAll = false;
export function setLibAll(v) { libAll = v; renderLibrary(); }
export var libQuery = "";
export var elLib = document.getElementById("in-lib");
export var libComposing = false;
export function renderLibrary() {
  var el = document.getElementById("lib-body");
  var q = libQuery.trim(), match = matcher(q);
  /* v2.4.1（用户要求）：名字占满一整行、长了就折行，一个字都不省略；「几天前 · 每100g热量」挪到名字下面一行 */
  function line(f, ago) {
    return '<div class="r-row"><button class="r-item lib-item" data-act="open-food" data-food="' + f.id + '">' +
      '<span class="nm"><i class="dot ' + (f.confidence === "high" ? "hi" : "lo") + '"></i><span>' + esc(f.name) + '</span></span>' +
      '<span class="kc">' + (ago ? esc(ago) + ' · ' : '') + f.per_100g.kcal + ' kcal /100g</span></button>' + icon("chev") + '</div>';
  }
  function sec(title, a) { return a.length ? '<div class="mod-title r-sec">' + title + '</div>' + a.map(function (f) { return line(f, u.last[f.id] ? agoLabel(u.last[f.id]) : null); }).join("") : ""; }
  var mineIds = {};
  USER_FOODS.forEach(function (f) { mineIds[f.id] = 1; });
  var u = usageStats(), since = dateShift(todayStr(), -LIB_RECENT_DAYS);
  var list = allFoods().filter(match);
  /* 吃过的通用食物也进「最近吃过」 */
  var eaten = list.concat(eatenGeneric(u).filter(match)).filter(function (f) { return u.last[f.id] && (q || u.last[f.id].slice(0, 10) >= since); }).sort(recentCmp(u));
  if (q) eaten = eaten.slice(0, LIB_RECENT_MAX);
  var top = {};
  eaten.forEach(function (f) { top[f.id] = 1; });
  /* 其余一律按入库顺序，新的在上；吃过的仍带上次记录的日期 */
  var rest = list.filter(function (f) { return !top[f.id]; }).sort(addedCmp());
  /* 刚存进来、还没吃过的单独列，免得被折起来找不到 */
  var fresh = q ? [] : rest.filter(function (f) { return mineIds[f.id] && !u.last[f.id] && String(f.added || "") >= since; });
  fresh.forEach(function (f) { top[f.id] = 1; });
  rest = rest.filter(function (f) { return !top[f.id]; });
  var h = "";
  /* 最近一次导出之后新增的食物，名字可能还是中文：给一个一次改完的键（v2.7） */
  var zh = q ? 0 : zhNamed().length;
  if (zh) h += '<div class="zhbar"><span>还有 ' + zh + ' 个名字带中文</span><button class="btn" data-act="ai-rename">' + icon("spark") + ' 让 AI 改成英文' + (zh > RENAME_BATCH ? "（先改 " + RENAME_BATCH + " 个）" : "") + '</button></div>';
  h += sec(q ? "吃过的" : "最近 " + LIB_RECENT_DAYS + " 天吃过", eaten) + sec("新存的，还没吃过", fresh);
  if (rest.length) {
    if (!q) h += '<button class="more-btn" data-act="lib-all">' + (libAll ? "收起" : "其余 " + rest.length + " 样（很久没吃，或没吃过）") + '</button>';
    if (q || libAll) h += sec("我的食物", rest.filter(function (f) { return mineIds[f.id]; })) + sec("内置食物库", rest.filter(function (f) { return !mineIds[f.id]; }));
  }
  /* 通用食物库只在搜索时列出（约 500 条，平时不占地方） */
  var gen = q ? searchGeneric(libQuery, 30, u).filter(function (f) { return !top[f.id]; }) : [];
  if (gen.length) {
    h += sec("通用食物库 · USDA 平均值", gen);
  }
  el.innerHTML = h || '<div class="empty">没有匹配的食物。</div>';
}
elLib.addEventListener("compositionstart", function () { libComposing = true; });
elLib.addEventListener("compositionend", function () { libComposing = false; libQuery = elLib.value; renderLibrary(); });
elLib.addEventListener("input", function () { if (libComposing) return; libQuery = elLib.value; renderLibrary(); });
