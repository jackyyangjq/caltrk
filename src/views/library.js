import { eatenGeneric, searchGeneric } from "../generic.js";
import { icon } from "../icons.js";
import { matcher } from "../lib/names.js";
import { esc } from "../lib/util.js";
import { RENAME_BATCH, zhNamed } from "../rename.js";
import { USER_FOODS, allFoods } from "../store.js";
import { addedCmp, agoLabel, recentCmp, usageStats } from "./today.js";


/* ── 食物库页 ───────────────────────────────────────────────
   排序 = 最近吃过的在最上面（带「今天 / 3 天前」），其余按入库时间倒序。
   「最近吃过」最多列 LIB_RECENT_MAX 条，排不上的照常出现在下面两栏里。 */
export var LIB_RECENT_MAX = 20;
export var libQuery = "";
export var elLib = document.getElementById("in-lib");
export var libComposing = false;
export function renderLibrary() {
  var el = document.getElementById("lib-body");
  var q = libQuery.trim(), match = matcher(q);
  /* v2.4.1（用户要求）：名字占满一整行、长了就折行，一个字都不省略；「几天前 · 每100g热量」挪到名字下面一行 */
  function row(f, ago) {
    return '<button class="r-item lib-item" data-act="open-food" data-food="' + f.id + '">' +
      '<span class="nm"><i class="dot ' + (f.confidence === "high" ? "hi" : "lo") + '"></i><span>' + esc(f.name) + '</span></span>' +
      '<span class="kc">' + (ago ? esc(ago) + ' · ' : '') + f.per_100g.kcal + ' kcal /100g</span></button>';
  }
  var mineIds = {};
  USER_FOODS.forEach(function (f) { mineIds[f.id] = 1; });
  /* 个人食物带删除按钮：删的是手机上的条目，已记进流水的不受影响。
     这一页不放「快速记录」开关（v2.4.1 用户要求：挤占名字）；加入快速记录用搜索结果、份量面板或编辑模式 */
  function line(f, ago) {
    if (!mineIds[f.id]) return row(f, ago);
    return '<div class="uf-row">' + row(f, ago) +
      '<button class="uf-del" data-act="del-userfood" data-food="' + f.id + '">删除</button></div>';
  }
  var u = usageStats();
  var list = allFoods().filter(match);
  /* 吃过的通用食物也进「最近吃过」 */
  var eaten = list.concat(eatenGeneric(u).filter(match)).filter(function (f) { return u.last[f.id]; }).sort(recentCmp(u)).slice(0, LIB_RECENT_MAX);
  var top = {};
  eaten.forEach(function (f) { top[f.id] = 1; });
  /* 「最近吃过」之外的一律按入库顺序，新的在上；吃过的仍带上次记录的日期 */
  var rest = list.filter(function (f) { return !top[f.id]; }).sort(addedCmp());
  function ago(f) { return u.last[f.id] ? agoLabel(u.last[f.id]) : null; }
  var mine = rest.filter(function (f) { return mineIds[f.id]; });
  var lib = rest.filter(function (f) { return !mineIds[f.id]; });
  var h = "";
  /* 最近一次导出之后新增的食物，名字可能还是中文：给一个一次改完的键（v2.7） */
  var zh = q ? 0 : zhNamed().length;
  if (zh) h += '<div class="zhbar"><span>还有 ' + zh + ' 个名字带中文</span><button class="btn" data-act="ai-rename">' + icon("spark") + ' 让 AI 改成英文' + (zh > RENAME_BATCH ? "（先改 " + RENAME_BATCH + " 个）" : "") + '</button></div>';
  if (eaten.length) {
    h += '<div class="mod-title" style="padding:2px 0 4px">最近吃过</div>' +
      eaten.map(function (f) { return line(f, agoLabel(u.last[f.id])); }).join("");
  }
  if (mine.length) {
    h += '<div class="mod-title" style="padding:14px 0 4px">我的食物（手机上 AI 入库）</div>' +
      mine.map(function (f) { return line(f, ago(f)); }).join("");
  }
  if (lib.length) {
    h += '<div class="mod-title" style="padding:14px 0 4px">食物库</div>' +
      lib.map(function (f) { return line(f, ago(f)); }).join("");
  }
  /* 通用食物库只在搜索时列出（约 500 条，平时不占地方） */
  var gen = q ? searchGeneric(libQuery, 30, u).filter(function (f) { return !top[f.id]; }) : [];
  if (gen.length) {
    h += '<div class="mod-title" style="padding:14px 0 4px">通用食物库 · USDA 平均值</div>' +
      gen.map(function (f) { return line(f, ago(f)); }).join("");
  }
  el.innerHTML = h || '<div class="empty">没有匹配的食物。</div>';
}
elLib.addEventListener("compositionstart", function () { libComposing = true; });
elLib.addEventListener("compositionend", function () { libComposing = false; libQuery = elLib.value; renderLibrary(); });
elLib.addEventListener("input", function () { if (libComposing) return; libQuery = elLib.value; renderLibrary(); });
