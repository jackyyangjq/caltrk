import { FOOD_LIBRARY, UF_FIX, UF_SAME_AS } from "./data/foods.js";
import { FOOD_RECALC, LOG_FIX, RECALC_BEFORE } from "./data/logfix.js";
import { RAW_NAMES, UF_NAMES } from "./data/names.js";
import { genericById, setGenericView } from "./generic.js";
import { applyLogFixesTo, recalcOldTo } from "./lib/logfix.js";
import { tidyName } from "./lib/names.js";

/* ── 存储（键名一经发布不得更改，设计 §4.6）──────────────── */
export var K = {
  log: "caltrk7f3a.log.v1",
  weight: "caltrk7f3a.weight.v1",
  days: "caltrk7f3a.days.v1",
  settings: "caltrk7f3a.settings.v1",
  training: "caltrk7f3a.training.v1"   /* 2026-09-01 新增键（原有四个键名不动） */
};
export var storeBroken = false;   // 读损坏或写失败：页面顶部常驻警告，且暂停「切回时重读」

/* 解析失败时先把原始字符串抢救到 .bak 键（只增键，不动原键名），再返回空值。
   直接返回空值会让下一次写入把还可能人工修复的原始数据整体抹掉。 */
export function loadArr(key) {
  var raw = localStorage.getItem(key);
  if (raw == null) return [];
  try {
    var v = JSON.parse(raw);
    if (Array.isArray(v)) return v;
  } catch (e) {}
  try { localStorage.setItem(key + ".bak", raw); } catch (e2) {}
  storeBroken = true;
  return [];
}
export function loadObj(key) {
  var raw = localStorage.getItem(key);
  if (raw == null) return {};
  try {
    var v = JSON.parse(raw);
    if (v && typeof v === "object" && !Array.isArray(v)) return v;
  } catch (e) {}
  try { localStorage.setItem(key + ".bak", raw); } catch (e2) {}
  storeBroken = true;
  return {};
}
/* v2.6 改动大，第一次打开新版时把手机里的数据原样另存一份（只增键），随下一次导出带出，导出后换成 "done"。
   必须排在 reloadDB 前面：那里面的流水更正会写存储。存不下就算了，不影响使用 */
export var SAFE_KEY = "caltrk7f3a.before26.v1";
(function () {
  try {
    if (localStorage.getItem(SAFE_KEY) != null) return;
    var copy = {}, n = 0;
    [K.log, K.weight, K.days, K.settings, K.training, "caltrk7f3a.userfoods.v1"].forEach(function (k) {
      var raw = localStorage.getItem(k);
      if (raw != null) { copy[k] = raw; n++; }
    });
    localStorage.setItem(SAFE_KEY, n ? JSON.stringify(copy) : "done");
  } catch (e) {}
})();
export var DB = {};
export function reloadDB() {
  DB.log = loadArr(K.log);
  DB.weight = loadArr(K.weight);
  DB.days = loadArr(K.days);
  DB.settings = loadObj(K.settings);
  DB.training = loadArr(K.training);
  applyLogFixes();
}
reloadDB();
export function persist(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); }
  catch (e) { storeBroken = true; alert("本地存储写入失败，这条记录可能没有保存住。请截图并尽快导出。"); }
}

export function applyLogFixes() {
  if (storeBroken) return;
  var done = Array.isArray(DB.settings.log_fix_done) ? DB.settings.log_fix_done : [];
  var a = applyLogFixesTo(DB.log, done, LOG_FIX), b = recalcOldTo(DB.log, done, FOOD_RECALC, UF_SAME_AS, UF_FIX, RECALC_BEFORE);
  if (a || b) {
    DB.settings.log_fix_done = done;
    persist(K.log, DB.log);
    persist(K.settings, DB.settings);
  }
}

export var UF_KEY = "caltrk7f3a.userfoods.v1";   // 手机上拍照入库的个人食物，随导出带出

export var USER_FOODS = loadArr(UF_KEY);

/* 个人食物一律经这里取用：UF_FIX 的修正就地盖上去，localStorage 里的原条目不动 */
export function ufView(f) {
  var fx = UF_FIX[f.id], o = {
    id: f.id, name: f.name, per_100g: f.per_100g, portions: f.portions,
    default_portion: f.default_portion, confidence: f.confidence, note: f.note, added: f.added,
    aka: f.aka   /* 别名（中文名），只用来搜索 */
  };
  if (fx) {
    for (var k in fx) if (fx.hasOwnProperty(k) && k !== "why") o[k] = fx[k];
    o.fix_why = fx.why;
  }
  /* 老条目前缀加了两遍；早期的 AI 备注里混着字段名，换成人话 */
  if (o.note) o.note = String(o.note).replace(/^(AI 识别：)+/, "AI 识别：").replace(/\b(pack_grams|pack_kcal|per_100g|portions|read)\b/g, function (w) { return NOTE_WORDS[w]; });
  /* 名字（v2.7 纯英文）：优先级见 data/names.js 开头；存着的原名留作搜索用的别名 */
  o.name = UF_NAMES[f.id] || tidyName(o.name);
  return named(webbed(withAka(o, [fx && fx.name, f.name])));
}
var NOTE_WORDS = { pack_grams: "整包克数", pack_kcal: "整包热量", per_100g: "每 100 克", portions: "份量", read: "读数" };
function withAka(f, more) {
  f.aka = [f.aka].concat(more).filter(function (x, i, a) { return x && x !== f.name && a.indexOf(x) === i; }).join("|");
  return f;
}
/* 他在食物面板里改的名字盖在最上面，哪种食物都能改（改名只存在 settings.names，不动食物本身） */
export function customName(key) {
  var m = DB.settings.names, n = m && typeof m === "object" ? m[key] : null;
  return typeof n === "string" && n ? n : null;
}
export function named(f) {
  var n = f && customName(f.id);
  return n && n !== f.name ? withAka(Object.assign({}, f, { name: n }), [f.name]) : f;
}
setGenericView(named);
/* 和官网核对的结果（official.js）：settings.web[食物 id]。on = 他选了用官网的数，盖在食物上；原来的数留着，随时换得回去 */
export function webCheckOf(id) { var m = DB.settings.web; return m && typeof m === "object" && m[id] || null; }
export function setWebCheck(id, w) {
  if (!DB.settings.web || typeof DB.settings.web !== "object") DB.settings.web = {};
  if (w) DB.settings.web[id] = w; else delete DB.settings.web[id];
  persist(K.settings, DB.settings);
}
function webbed(f) {
  var w = webCheckOf(f.id);
  var p = w && (w.on ? w.now : w.inside && w.base);   /* inside：存的时候已经是官网的数，换回去要把原来的盖上来 */
  return p ? Object.assign({}, f, { per_100g: Object.assign({}, f.per_100g, p) }) : f;
}
/* 按食物现在的数重算以前记的那几条。dry：只数有几条会变 */
export function recalcEntries(id, dry) {
  var f = foodById(id), n = 0;
  if (!f) return 0;
  function r1(x) { return Math.round(x * 10) / 10; }
  DB.log.forEach(function (e) {
    if (!e.food_id || (UF_SAME_AS[e.food_id] || e.food_id) !== id || !(e.grams > 0)) return;
    var p = f.per_100g, k = e.grams / 100, v = { kcal: Math.round(p.kcal * k), protein: r1(p.protein * k), fat: r1(p.fat * k), carb: r1(p.carb * k) };
    if (Object.keys(v).every(function (x) { return Math.abs((e[x] || 0) - v[x]) < (x === "kcal" ? 1 : 0.15); })) return;
    n++;
    if (!dry) Object.assign(e, v);
  });
  if (n && !dry) persist(K.log, DB.log);
  return n;
}
export function setCustomNames(map) {
  if (!DB.settings.names || typeof DB.settings.names !== "object") DB.settings.names = {};
  Object.keys(map).forEach(function (k) { if (map[k]) DB.settings.names[k] = map[k]; else delete DB.settings.names[k]; });
  persist(K.settings, DB.settings);
}
/* 流水里一条记录显示什么名字：有对应食物的跟着食物走（改了名旧记录也跟着变），没有的查 RAW_NAMES */
export function rawName(n) { return customName("raw:" + n) || (RAW_NAMES.hasOwnProperty(n) ? RAW_NAMES[n] : n); }
export function entryName(e) {
  if (!e.food_id) return rawName(e.name_raw || e.name || "旧记录");
  var f = foodById(e.food_id);
  return f ? f.name : rawName(e.name || e.name_raw || "旧记录");
}
export function allFoodsRaw() {
  /* 并掉的重复条目，原来的名字转给留下的那条，用老名字照样搜得到 */
  var old = {};
  USER_FOODS.forEach(function (f) { var to = UF_SAME_AS[f.id]; if (to) (old[to] || (old[to] = [])).push(f.name); });
  return FOOD_LIBRARY.map(function (f) { return named(webbed(f)); }).concat(USER_FOODS.map(ufView)).map(function (f) {
    return old[f.id] ? withAka(Object.assign({}, f), old[f.id]) : f;
  });
}
/* 搜索、快速记录、食物库都用这个：与正式条目重复的个人条目只留正式那一条 */
export function allFoods() { return allFoodsRaw().filter(function (f) { return !UF_SAME_AS[f.id]; }); }

/* 用全量：老流水引用的退役条目也要能查到，否则编辑旧记录会掉进「找不到来源」的兜底面板 */
export function foodById(id) {
  var all = allFoodsRaw();
  for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
  return named(genericById(id));   /* 通用食物库（下载好之后才有） */
}

export function entriesOn(date) {
  return DB.log.filter(function (e) { return e.ts && e.ts.slice(0, 10) === date; });
}

export function dayComplete(date) {
  for (var i = 0; i < DB.days.length; i++) if (DB.days[i].date === date) return !!DB.days[i].complete;
  return false;
}
export function setDayComplete(date, val) {
  for (var i = 0; i < DB.days.length; i++) {
    if (DB.days[i].date === date) { DB.days[i].complete = val; persist(K.days, DB.days); return; }
  }
  DB.days.push({ date: date, complete: val });
  persist(K.days, DB.days);
}
/* 最后一次记这样东西用了多少克。重复/转正的条目按 UF_SAME_AS 归并，
   否则换了 id 之后「上次克数」会突然找不到 */
export function lastGramsOf(foodId) {
  for (var i = DB.log.length - 1; i >= 0; i--) {
    var e = DB.log[i];
    if (!e.food_id || !(e.grams > 0)) continue;
    if ((UF_SAME_AS[e.food_id] || e.food_id) === foodId) return e.grams;
  }
  return null;
}
export function setUserFoods(a) { USER_FOODS = a; }
