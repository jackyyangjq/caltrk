import { AI_EFFORT, AI_SYS_NAMES, aiChat } from "./ai.js";
import { SCHEMA_NAMES } from "./lib/claude.js";
import { hasZh, tidyName } from "./lib/names.js";
import { aiParseNames } from "./lib/parse.js";
import { MAX_NAME } from "./lib/util.js";
import { openPortionSheet, sheetTime, showInfoToast } from "./sheets.js";
import { DB, allFoods, customName, foodById, rawName, setCustomNames } from "./store.js";

/* ── 改名（v2.7）────────────────────────────────────────────
   1. 食物面板名字旁边的铅笔：想叫什么就叫什么，原样照存；清空就恢复原名。
   2. 食物库页「让 AI 改成英文」：data/names.js 只覆盖到最近一次导出为止的食物，之后新增的中文名由这里一次改完。
   两种都只写 settings.names（键 = 食物 id，或 "raw:" + 流水里的原名），食物和流水本身不动。 */
export function renameOpen(foodId) {
  var f = foodById(foodId), box = document.getElementById("nm-row");
  if (!f || !box) return;
  box.innerHTML = '<input class="s-name" id="in-rename" aria-label="名字" maxlength="' + MAX_NAME + '"><button class="btn solid nm-save" data-act="rename-save">保存</button>';
  var inp = document.getElementById("in-rename");
  inp.value = f.name;
  inp.focus();
}
export function renameSave(foodId, replaceId) {
  var inp = document.getElementById("in-rename"), f = foodById(foodId);
  if (!inp || !f) return;
  var v = inp.value.replace(/\s+/g, " ").trim().slice(0, MAX_NAME), m = {};
  if (v !== f.name) {
    m[foodId] = null;                 /* 先去掉旧的改名，看原名是什么：改回原名就不用存 */
    var old = customName(foodId);
    setCustomNames(m);
    if (v && v !== foodById(foodId).name) { m[foodId] = v; setCustomNames(m); }
    if (v || old) showInfoToast(v ? "名字已改" : "已恢复原来的名字");
  }
  openPortionSheet(foodId, replaceId || null, 0, sheetTime());
}

/* 还带中文的名字：[{ key, name, kcal }]。食物在前，流水里没有对应食物的在后 */
export function zhNamed() {
  var out = allFoods().filter(function (f) { return hasZh(f.name); }).map(function (f) { return { key: f.id, name: f.name, kcal: f.per_100g.kcal }; });
  var seen = {};
  DB.log.forEach(function (e) {
    if (e.food_id && foodById(e.food_id) || /^g-/.test(e.food_id || "")) return;   /* 通用食物还没下载好时查不到，不算 */
    var n = (e.food_id ? e.name : e.name_raw) || e.name_raw || e.name;
    if (!n || seen[n] || !hasZh(rawName(n))) return;
    seen[n] = 1;
    out.push({ key: "raw:" + n, name: n, kcal: e.per_100g ? e.per_100g.kcal : null });
  });
  return out;
}
export var RENAME_BATCH = 80;
export function renameByAi() {
  var list = zhNamed().slice(0, RENAME_BATCH);
  if (!list.length) return Promise.resolve();
  list.forEach(function (x) { x.cus = customName(x.key); });
  var text = "给下面 " + list.length + " 样食物起英文名，按系统要求输出 JSON：\n" + list.map(function (x, i) {
    return (i + 1) + ". " + x.name + (x.kcal ? "（每100克 " + Math.round(x.kcal) + " kcal）" : "");
  }).join("\n");
  return aiChat(AI_SYS_NAMES, [{ type: "text", text: text }], function (txt) {
    var got = aiParseNames(txt), m = {}, n = 0;
    Object.keys(got).forEach(function (i) {
      /* 等回复的时候他自己改过名的，以他的为准 */
      var x = list[i - 1], v = tidyName(got[i]).slice(0, MAX_NAME).trim();
      if (x && v && !hasZh(v) && customName(x.key) === x.cus) { m[x.key] = v; n++; }
    });
    if (!n) { alert("AI 回复解析失败，名字没有改，过一会儿再试。"); return; }
    setCustomNames(m);
    showInfoToast("已把 " + n + " 个名字改成英文，不满意的点开食物可以再改", null, 6000);
  }, { schema: SCHEMA_NAMES, effort: AI_EFFORT.text, failHint: "名字没有改，过一会儿再试。" });
}
