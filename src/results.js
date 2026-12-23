import { aiBusy, aiRunPhotos, setAiShot } from "./ai.js";
import { atwaterWarn, validateFoodSpec } from "./lib/checks.js";
import { completePer } from "./lib/parse.js";
import { MAX_G, MAX_NAME, dayLabel, esc, newId, normName, todayStr } from "./lib/util.js";
import { keepWeb, webBox, webEst, webJudge, webLookup, webNote, webRefresh, webSwitch } from "./official.js";
import { barcodeLocal, suggestHtml } from "./scan.js";
import { addEntry, buildEntry, closeSheet, elSheet, openPortionSheet, openSheet, showInfoToast, showUndoToast, showUndoToastMulti, tsNote } from "./sheets.js";
import { entryTs, setFlash } from "./state.js";
import { DB, K, UF_KEY, USER_FOODS, allFoods, foodById, persist, ufView } from "./store.js";
import { clearSearch, renderAiMod, renderToday } from "./views/today.js";

/* ── AI 识别结果面板（v2.6 从 ai.js 拆出）─────────────────────
   两种结果，同一套样子：上面写「认成：…」和「不对，这是…」，下面核对，确认了才存、才记。
     FOOD_DRAFT  包装食品：名字和每 100 g 的数都能改，可以记一条，也可以只存进「我的食物」
     MEAL_DRAFT  一餐：逐项改名字、克数、份量档位
   面板不小心关掉不会丢：AI 记录那块会留一行「还没存：…」，点一下接着弄（renderPending）。 */
export var FOOD_DRAFT = null;
export var MEAL_DRAFT = null;
var K4 = [["kcal", "热量 kcal", 900], ["protein", "蛋白 g", 100], ["fat", "脂肪 g", 100], ["carb", "碳水 g", 100]];

/* 「认成：包装食品」＋一键换成另一种；文字和语音估算没有照片可以重认，不显示 */
function kindHead(kind, shot) {
  var pack = kind === "package";
  return '<div class="kindrow"><span class="tag">认成：' + (pack ? "包装食品" : "一餐") + '</span>' +
    (shot ? '<button class="lnk" data-act="ai-switch" data-kind="' + (pack ? "meal" : "package") + '">不对，这是' + (pack ? "一餐" : "包装食品") + '</button>' : '') + '</div>';
}
/* 换一种重认：用这个结果自己的那几张照片，不用重拍。原结果先留着，认出新的才替换，网络断了也不会两头空 */
export function aiSwitch(kind) {
  var d = FOOD_DRAFT || MEAL_DRAFT;
  if (aiBusy || !d || !d.shot) return;
  setAiShot(d.shot);
  closeSheet();
  aiRunPhotos(kind);
}
export function dropDrafts() { FOOD_DRAFT = null; MEAL_DRAFT = null; }
/* 关掉没存的结果：在 AI 记录那块留一行，点「接着弄」回来 */
export function pendingHtml() {
  var d = FOOD_DRAFT || MEAL_DRAFT;
  if (!d) return "";
  var day = d.ts && d.ts.slice(0, 10) !== todayStr() ? dayLabel(d.ts.slice(0, 10)) + " " : "";
  var nm = FOOD_DRAFT ? (d.name || "没有名字的食物") : d.items.map(function (x) { return x.name; }).join("、");
  return '<div class="pend"><button class="pend-go" data-act="ai-resume"><span class="k">还没存</span><span class="t">' + day + esc(nm) + '</span><span class="lnk">接着弄</span></button>' +
    '<button class="pend-x" data-act="ai-discard" aria-label="不要这个识别结果">✕</button></div>';
}
/* 改记到正在看的那天：钟点不变，只换日期 */
export function draftDay(date) {
  var d = FOOD_DRAFT || MEAL_DRAFT;
  if (!d || !d.ts) return;
  d.ts = date + d.ts.slice(10);
  if (d.shot) d.shot.ts = d.ts;   /* 照片也跟着改：之后点「不对，这是…」重认，不退回原来那天 */
  renderAiMod();                  /* 「还没存」那行的日期 */
  aiResume();
}
export function aiResume() { if (FOOD_DRAFT) drawFoodDraft(); else if (MEAL_DRAFT) openMealSheet(MEAL_DRAFT); }

/* 他改了名字，AI 给的中文名就不是这样东西的了：不拿它去匹配，也不存成别名 */
function zhOf(d) { return d.zh && normName(d.name) === normName(d.name0) ? d.zh : ""; }

/* ── 包装食品 ── */
/* p：正在进行的官网核对（official.js webLookup 的 Promise），q、via 是它查的内容和用的哪家（「再查一次」照用）。
   返回这份草稿，查完由 draftWebDone 接着改 */
export function openFoodDraft(spec, oks, barcode, shot, p, q, via) {
  MEAL_DRAFT = null;
  var i = spec.portions.findIndex(function (x) { return x.label === spec.default_portion; });
  var d = FOOD_DRAFT = {
    shot: shot, ts: shot.ts,
    name: spec.name, name0: spec.name, zh: spec.zh || "", per: Object.assign({}, spec.per_100g), read: Object.assign({}, spec.per_100g),
    est: spec.unread.slice(), blank: spec.unread.length === 4,   /* est：没读到、是估的；查到了就换掉 */
    portions: spec.portions, sel: Math.max(0, i), grams: null, touched: {}, over: {},
    pack_grams: spec.pack_grams, pack_kcal: spec.pack_kcal, web: { st: "busy" }, p: p, q: q, via: via, extra: { alcohol: spec.alcohol },
    warns: [], oks: oks, note: spec.note || "", barcode: barcode || null
  };
  drawFoodDraft();
  return d;
}
function webOpts(d) {
  return { unread: d.est.slice(), typed: K4.some(function (k) { return d.touched[k[0]] && d.est.indexOf(k[0]) < 0; }), extra: d.extra,
           pack_grams: d.pack_grams, pack_kcal: d.pack_kcal, grams: d.portions.map(function (p) { return p.grams; }), from: "标签上的数" };
}
/* 名字在查的时候改过：那次查的可能是另一样东西（按条形码查到的不算）。只是删短了、挪了顺序的还是同一样 */
function renamed(d) {
  if (!d.touched.name || !d.name || normName(d.name) === normName(d.q.name)) return false;
  var had = words(d.q.name + " " + (d.q.search || ""));
  return !words(d.name).every(function (w) { return had.indexOf(w) >= 0; });
}
function words(s) { return String(s || "").toLowerCase().replace(/['’]/g, "").split(/[^a-z0-9\u00c0-\u024f\u3400-\u9fff]+/).filter(function (w) { return w && !/^(and|with|in|of|the|a)$/.test(w); }); }
function lookAgain(d) {
  d.q = Object.assign({}, d.q, { name: d.name }, renamed(d) ? { search: "", zh: "", was: d.q.was || d.q.search || d.q.name } : {});
  d.p = webLookup(d.q, d.via);
  return d.p;
}
function draftAgain(d) {
  d.web = { st: "busy" };
  webRefresh(d.web, "draft");
  lookAgain(d).then(function (r) { draftWebDone(d, r); });
}
/* 官网核对完。r = webLookup 的结果；这份草稿可能已经关掉了（照样改，「接着弄」时看得到），已经存了的由 keepWeb 接手 */
export function draftWebDone(d, r) {
  if (d.saved) return;
  var nm = document.getElementById("in-dname");
  if (renamed(d) && !(d.q.barcode && (!d.q.name || r.w && r.w === r.off))) {
    if (!nm || document.activeElement !== nm) { draftAgain(d); return; }
    d.web = { st: "none", err: "查的是改名前的「" + d.q.name + "」" };   /* 名字还在改：等他改完自己点，不拿半截名字去查 */
    webRefresh(d.web, "draft");
    return;
  }
  if (d.blank && r.off) {   /* 只拍到条形码：名字和份量也用查到的那条 */
    if (!d.touched.name && !d.name) d.name = d.name0 = r.off.name;
    if (d.grams == null) { d.portions = r.off.portions; d.sel = Math.max(0, d.portions.findIndex(function (x) { return x.label === r.off.default_portion; })); }
  } else if (!d.name && r.w && r.w.name) d.name = d.name0 = r.w.name;
  var w = webJudge(d.per, r, webOpts(d));
  d.web = w;
  if (w.on) setDraftPer(d, w.now, webEst(w));
  if (FOOD_DRAFT !== d) return;
  renderAiMod();                       /* 「还没存」那行 */
  if (!document.getElementById("draft-sug")) return;   /* 面板关着：「接着弄」时按新的数重画 */
  if (nm && !nm.value) nm.value = d.name;
  document.getElementById("draft-sug").innerHTML = draftSug(d);
  webRefresh(w, "draft");
  draftRefresh();
}
function setDraftPer(d, per, est) {
  d.per = Object.assign({}, per); d.read = Object.assign({}, per); d.est = est; d.over = {};
  if (FOOD_DRAFT !== d) return;
  K4.forEach(function (k) {
    var el = document.querySelector('#sheet [data-dper="' + k[0] + '"]');
    if (!el) return;
    el.value = per[k[0]];
    el.classList.remove("bad");
    el.classList.toggle("est", est.indexOf(k[0]) >= 0);
    el.parentNode.firstChild.textContent = k[1] + (est.indexOf(k[0]) >= 0 ? "（估）" : "");
  });
}
/* 「换成官网的」「用回原来的」「再查一次」 */
export function draftWebAct(act) {
  var d = FOOD_DRAFT;
  if (!d || !d.web) return;
  if (act === "web-again") { draftAgain(d); return; }
  if (act === "web-use") {   /* 换之前面板里是什么，用回来就是什么（他可能又手改过） */
    var c = completePer(d.per, d.extra.alcohol);
    if (c) { d.web.base = c.per; d.web.est = d.est.concat(c.miss); }
    if (webOpts(d).typed) d.web.from = "你填的数";
  }
  setDraftPer(d, webSwitch(d.web, act === "web-use"), webEst(d.web));
  webRefresh(d.web, "draft");
  draftRefresh();
}
/* Opus 复核完：读数不同写进提示，其余写进备注 */
export function draftReviewed(d, warn, ok) {
  if (d.saved) return;
  if (warn) d.warns.push(warn);
  if (ok) d.oks.push(ok);
  if (FOOD_DRAFT === d) draftRefresh();
}
function draftGrams(d) { return d.grams != null ? d.grams : d.portions[d.sel].grams; }
function draftWarns(d) {
  var ok = K4.every(function (k) { return d.per[k[0]] != null; }), over = Object.keys(d.over).length;
  var w = ok ? validateFoodSpec({ per_100g: d.per, pack_grams: d.pack_grams, pack_kcal: d.pack_kcal }).warns.filter(function (x) { return !/碳蛋脂/.test(x); }) : [];
  var a = over ? "有数字超出范围（每 100 g 热量不超过 900，其余不超过 100）" : !ok ? "空着的数，存的时候按剩下的热量估一个" : atwaterWarn(d.per, "每 100 g ", d.extra);
  if (d.per.kcal === 0 && d.est.indexOf("kcal") >= 0) w.push("热量估的是 0：不是零卡的东西就改一下");
  return d.warns.concat(w, a ? [a] : []);
}
function drawFoodDraft() {
  var d = FOOD_DRAFT;
  if (!d) return;
  var grid = K4.map(function (k) {
    var est = d.est.indexOf(k[0]) >= 0;
    return '<label>' + k[1] + (est ? "（估）" : "") + '<input data-dper="' + k[0] + '" type="number" inputmode="decimal" min="0" step="0.1" value="' +
      (d.per[k[0]] == null ? "" : d.per[k[0]]) + '"' + (est ? ' class="est"' : "") + '></label>';
  }).join("");
  openSheet(
    '<div class="sheet-h">' + kindHead("package", d.shot) + '</div>' +
    '<div class="sheet-b scrolly">' + tsNote(d.ts, true) +
      '<input class="s-name" id="in-dname" value="' + esc(d.name) + '" placeholder="这是什么（英文名）" aria-label="名称" maxlength="' + MAX_NAME + '">' +
      '<div class="hint">每 100 g 的数，可以改：</div><div class="sgrid">' + grid + '</div>' +
      webBox(d.web, "draft") + '<div id="draft-warn"></div>' +
      '<div id="draft-sug">' + draftSug(d) + '</div>' +
      '<div class="mod-title">吃了多少</div><div class="portions" id="draft-ports"></div>' +
      '<div class="field"><label>或输克数</label><input id="in-dgrams" type="number" inputmode="decimal" min="1" max="' + MAX_G + '" placeholder="g" value="' + (d.grams || "") + '"></div>' +
      '<button class="btn solid" data-act="draft-log" id="btn-dlog"></button>' +
      '<button class="btn plain" data-act="draft-save">只存进我的食物，先不记</button>' +
      '<details class="more"><summary>AI 是怎么读的</summary><div class="note" id="draft-how"></div></details>' +
    '</div>');
  draftRefresh();
}
/* 「你可能已经存过它」：同一个条形码存过的最准；其余按名字和数找（数是估的就只看名字） */
function draftSug(d) {
  var id = d.barcode && barcodeLocal(d.barcode), f = id && foodById(id);
  var sug = f ? suggestHtml(f.name, f.per_100g, "draft-use-food") : suggestHtml(d.name, d.est.length === 4 ? null : d.read, "draft-use-food");
  return sug ? '<div class="mod-title">你可能已经存过它</div><div class="portions one">' + sug + '</div>' : "";
}
/* 改了数字、份量、克数之后：份量上的热量、核对结果、按钮上的数跟着变（输入框不重画，免得打断输入） */
function draftRefresh() {
  var d = FOOD_DRAFT, box = document.getElementById("draft-ports");
  if (!d || !box) return;
  function kc(g) { return d.per.kcal == null ? "—" : Math.round(d.per.kcal * g / 100); }
  box.innerHTML = d.portions.map(function (p, i) {
    var on = d.grams == null && i === d.sel;
    return '<button class="p' + (on ? " hi" : "") + '" data-act="draft-portion" data-i="' + i + '" aria-pressed="' + on + '"><span class="l">' + esc(p.label) + '</span>' +
      '<span class="g">' + p.grams + ' g · ' + kc(p.grams) + ' kcal</span></button>';
  }).join("");
  var w = draftWarns(d);
  document.getElementById("draft-warn").innerHTML = w.length ? '<div class="warnbox">⚠ ' + w.map(esc).join("<br>⚠ ") + '</div>'
    : '<div class="warnbox ok">✓ 热量和碳蛋脂对得上</div>';
  document.getElementById("draft-how").textContent = [d.note].concat(d.oks).filter(Boolean).join("；");
  var g = draftGrams(d);
  document.getElementById("btn-dlog").textContent = g > 0 ? "记录 " + g + " g · " + kc(g) + " kcal" : "记录";
}
export function draftPortion(i) {
  if (!FOOD_DRAFT || !FOOD_DRAFT.portions[i]) return;
  FOOD_DRAFT.sel = i; FOOD_DRAFT.grams = null;
  var gi = document.getElementById("in-dgrams");
  if (gi) { gi.value = ""; gi.classList.remove("bad"); }
  draftRefresh();
}
elSheet.addEventListener("input", function (ev) {
  var t = ev.target, d = FOOD_DRAFT;
  if (!d) return;
  if (t.id === "in-dname") { d.touched.name = 1; d.name = t.value.trim().slice(0, MAX_NAME); t.classList.remove("bad"); }
  else if (t.id === "in-dgrams") {
    var g = parseFloat(t.value), ok = g > 0 && g <= MAX_G;
    d.grams = t.value.trim() === "" ? null : ok ? Math.round(g) : 0;
    t.classList.toggle("bad", d.grams === 0);
    draftRefresh();
  } else if (t.hasAttribute("data-dper")) {
    var k = t.getAttribute("data-dper"), v = parseFloat(t.value), hi = K4.filter(function (x) { return x[0] === k; })[0][2];
    var fine = v >= 0 && v <= hi;
    d.per[k] = fine ? (k === "kcal" ? Math.round(v) : Math.round(v * 10) / 10) : null;
    d.est = d.est.filter(function (x) { return x !== k; });   /* 他亲手填的就不算估的了 */
    t.classList.remove("est");
    d.touched[k] = 1;
    if (fine || t.value.trim() === "") delete d.over[k]; else d.over[k] = 1;
    t.classList.toggle("bad", !fine);
    if (d.web && d.web.bad) { d.web.bad = !!atwaterWarn(d.per, "", d.extra); webRefresh(d.web, "draft"); }   /* 改对了就不再说「自己对不上」 */
    draftRefresh();
  }
});
/* log=true 存并记一条；false 只存 */
export function draftSave(log) {
  var d = FOOD_DRAFT;
  if (!d) return;
  var nm = document.getElementById("in-dname");
  if (!d.name) { if (nm) { nm.classList.add("bad"); nm.focus(); } return; }
  var full = Object.keys(d.over).length ? null : completePer(d.per, d.extra.alcohol);
  if (!full) { draftRefresh(); return; }
  if (full.miss.length) { d.per = full.per; d.est = d.est.concat(full.miss); }   /* 空着的按剩下的热量估一个，不拦着他 */
  if (d.web.st === "busy" && renamed(d)) lookAgain(d);   /* 正在查的是改名前的那样东西：按存下的名字另查 */
  var g = draftGrams(d);
  if (log && !(g > 0)) return;
  var edited = K4.some(function (k) { return d.per[k[0]] !== d.read[k[0]]; }), w = draftWarns(d);
  var note = "AI 识别：" + [webNote(d.web), d.note].concat(d.oks).filter(Boolean).join("；") + (edited ? "；数值手动改过" : "") + (w.length ? "；⚠ " + w.join("；") : "");
  var f = { id: "uf-" + Date.now().toString(36), name: d.name, per_100g: d.per, portions: d.portions, default_portion: d.portions[d.sel].label,
            confidence: "low", note: note.slice(0, 300), added: todayStr() };
  if (zhOf(d) && d.zh !== d.name) f.aka = d.zh;    /* 中文名只用来搜索 */
  if (d.barcode) f.barcode = d.barcode;            /* 下次扫同一个码直接出这条 */
  USER_FOODS.push(f);
  persist(UF_KEY, USER_FOODS);
  /* 这个码以前点「用这条」关联过别的食物：解除，否则下次扫还是出旧的那条 */
  if (d.barcode && DB.settings.barcode_map && DB.settings.barcode_map[d.barcode]) {
    delete DB.settings.barcode_map[d.barcode];
    persist(K.settings, DB.settings);
  }
  var label = d.grams == null ? d.portions[d.sel].label : g + " g";
  d.saved = true;
  dropDrafts();
  if (log) { var e = addEntry(f.id, label, g, null, d.ts); if (e) showUndoToast(e); keepWeb(f.id, d.web, d.per, { p: d.p, o: webOpts(d) }); return; }
  keepWeb(f.id, d.web, d.per, { p: d.p, o: webOpts(d) });
  closeSheet();
  renderToday();
  showInfoToast("已存进我的食物：" + f.name, { label: "记一条", run: function () { openPortionSheet(f.id, null, 0, d.ts); } });
}
/* 结果和库里某条是同一样：用库里那条（照片里有条形码就一并记上，下次扫直接出） */
export function draftUseFood(foodId) {
  var d = FOOD_DRAFT;
  if (!d || !foodById(foodId)) return;
  if (d.barcode) {
    if (!DB.settings.barcode_map) DB.settings.barcode_map = {};
    DB.settings.barcode_map[d.barcode] = foodId;
    persist(K.settings, DB.settings);
  }
  dropDrafts();
  renderAiMod();
  openPortionSheet(foodId, null, 0, d.ts);
}

/* ── 一餐 ── */
/* 文字估算存进「我的食物」时的份量：AI 给的档位（≤3 个）里有和这次克数相同的就用它做默认，没有就补一个「一份 Ng」 */
export function textFoodPortions(it, g) {
  var ps = (it.portions || []).slice(0, 3);
  var hit = ps.filter(function (p) { return p.grams === g; })[0];
  if (!hit) { hit = { label: "一份 " + g + "g", grams: g }; ps = [hit].concat(ps.slice(0, 2)); }
  return { portions: ps, def: hit.label };
}
/* 他存过的同一样东西：先找英文名一样的，没有再看别名（中文名）；没有给 null。
   面板打开、改名字时就找好（markMine），显示的和存进去的才是同一套数 */
export function mineFor(it) {
  var nm = normName(it.name), keys = [nm, normName(zhOf(it))].filter(Boolean), all = allFoods();
  if (!nm) return null;
  return all.find(function (f) { return normName(f.name) === nm; }) ||
    all.find(function (f) { return String(f.aka || "").split("|").some(function (x) { return x && keys.indexOf(normName(x)) >= 0; }); }) || null;
}
/* 文字、语音估的才对照「我的食物」；照片估的只进流水，用 AI 自己的数 */
function markMine(meal, it) { it.mine = meal.src === "text" ? mineFor(it) : null; }
function mineHint(it) { return it.mine ? "用你存过的：" + it.mine.name + " · " + it.mine.per_100g.kcal + " kcal /100g" : ""; }
/* 名字改了（main.js 的输入事件）：重新对照，这一行和总数跟着变，输入框不重画 */
export function mealRename(i, v) {
  var it = MEAL_DRAFT && MEAL_DRAFT.items[i];
  if (!it) return;
  it.name = v;
  markMine(MEAL_DRAFT, it);
  mealRecalc();
}
export function newTextFood(it, mealNote) {
  var g = Math.round(it.grams), tp = textFoodPortions(it, g);
  var f = { id: "uf-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
            name: it.name, per_100g: it.per_100g,
            portions: tp.portions, default_portion: tp.def,
            confidence: "low", added: todayStr(), src: "text",
            note: ("AI 文字估算：" + (mealNote || "数值按同类食物常见值估算")).slice(0, 300) };
  if (zhOf(it) && it.zh !== it.name) f.aka = it.zh;
  USER_FOODS.push(f);
  return ufView(f);
}
export function mealItemKcal(it) { return it.grams > 0 ? Math.round((it.mine || it).per_100g.kcal * Math.round(it.grams) / 100) : 0; }
export function mealTotal() {
  return MEAL_DRAFT ? MEAL_DRAFT.items.reduce(function (a, it) { return a + mealItemKcal(it); }, 0) : 0;
}
function mealBtnText() { return "记录 " + MEAL_DRAFT.items.length + " 样 · " + mealTotal() + " kcal"; }
/* 份量档位：点一下把这一项的克数换成那一档 */
function mealPortionChips(it, i) {
  if (!it.portions || !it.portions.length) return "";
  return '<div class="mport" id="mp-' + i + '">' + it.portions.map(function (p) {
    return '<button class="mp" data-act="meal-portion" data-i="' + i + '" data-g="' + p.grams + '" aria-pressed="' + (p.grams === it.grams) + '">' +
      esc(p.label) + ' <span>' + p.grams + 'g</span></button>';
  }).join("") + '</div>';
}
export function mealPickPortion(i, g) {
  var it = MEAL_DRAFT && MEAL_DRAFT.items[i];
  if (!it || !(g > 0)) return;
  it.grams = g;
  var inp = document.querySelector('[data-mg="' + i + '"]');
  if (inp) { inp.value = g; inp.classList.remove("bad"); }
  mealRecalc();
}
export function mealDel(i) {
  if (!MEAL_DRAFT || MEAL_DRAFT.items[i] == null) return;
  MEAL_DRAFT.items.splice(i, 1);
  if (MEAL_DRAFT.items.length) openMealSheet(MEAL_DRAFT);
  else { MEAL_DRAFT = null; closeSheet(); renderAiMod(); }
}
export function openMealSheet(meal) {
  FOOD_DRAFT = null;
  MEAL_DRAFT = meal;
  meal.items.forEach(function (it) { if (it.name0 == null) it.name0 = it.name; markMine(meal, it); });
  /* 名字独占一行：英文名长，和克数挤一行会看不全 */
  var rows = meal.items.map(function (it, i) {
    return '<div class="mitem"><div class="mrow">' +
      '<input class="m-name" data-mname="' + i + '" value="' + esc(it.name) + '" aria-label="名称" maxlength="' + MAX_NAME + '">' +
      '<button class="m-x" data-act="meal-del" data-i="' + i + '" aria-label="删除此项">✕</button></div>' +
      '<div class="m-mine" id="mm-' + i + '">' + esc(mineHint(it)) + '</div>' + mealPortionChips(it, i) +
      '<div class="mrow"><input class="m-g" data-mg="' + i + '" type="number" inputmode="decimal" min="1" max="' + MAX_G + '" value="' + (it.grams || "") + '" aria-label="克数"><span class="u">g</span>' +
      '<span class="m-k"><b id="mk-' + i + '">' + mealItemKcal(it) + '</b> kcal</span></div></div>';
  }).join("");
  openSheet(
    '<div class="sheet-h">' + (meal.src === "photo" ? kindHead("meal", meal.shot) : '<div class="nm">' + (meal.fail ? "按食物库估的，核对后再记" : "AI 估算，核对后再记") + '</div>') + '</div>' +
    '<div class="sheet-b scrolly">' + tsNote(meal.ts, true) +
      (meal.fail ? '<div class="warnbox">' + esc(meal.fail) + '</div>' : '') +
      (meal.heard ? '<div class="note">听到的是：「' + esc(meal.heard) + '」</div>' : '') + rows +
      '<button class="btn solid" data-act="meal-confirm" id="meal-total">' + mealBtnText() + '</button>' +
      (meal.note ? '<div class="note">AI 备注：' + esc(meal.note) + '</div>' : '') +
    '</div>');
}
export function mealRecalc() {
  if (!MEAL_DRAFT) return;
  MEAL_DRAFT.items.forEach(function (it, i) {
    var el = document.getElementById("mk-" + i);
    if (el) el.textContent = mealItemKcal(it);
    var mm = document.getElementById("mm-" + i);
    if (mm) mm.textContent = mineHint(it);
    var mp = document.getElementById("mp-" + i);
    if (mp) mp.querySelectorAll(".mp").forEach(function (b) { b.setAttribute("aria-pressed", String(Number(b.getAttribute("data-g")) === it.grams)); });
  });
  var t = document.getElementById("meal-total");
  if (t) t.textContent = mealBtnText();
}
/* 确认：文字和语音估算的每样都进「我的食物」（同名的用现成那条）；照片估的只进流水 */
export function mealConfirm() {
  if (!MEAL_DRAFT) return;
  /* 有一项没名字或没克数：标红停下，不悄悄丢掉它 */
  var bad = null;
  MEAL_DRAFT.items.forEach(function (it, i) {
    [["mname", !it.name.trim()], ["mg", !(it.grams > 0)]].forEach(function (x) {
      var inp = document.querySelector("[data-" + x[0] + '="' + i + '"]');
      if (inp && x[1]) { inp.classList.add("bad"); bad = bad || inp; }
    });
  });
  if (bad) { bad.focus(); return; }
  var items = MEAL_DRAFT.items, ts = MEAL_DRAFT.ts;
  var fromText = MEAL_DRAFT.src === "text", note = MEAL_DRAFT.note, made = [], fresh = [], ufAdded = 0;
  dropDrafts();
  items.forEach(function (it) {
    var g = Math.round(it.grams), e;
    if (fromText) {
      var food = it.mine;
      if (!food) {   /* 一餐里同名同数的两项只存一样食物 */
        food = fresh.find(function (f) { return normName(f.name) === normName(it.name) && f.per_100g.kcal === it.per_100g.kcal; });
        if (!food) { food = newTextFood(it, note); fresh.push(food); ufAdded++; }
      }
      e = buildEntry(food, g + " g", g, ts);
      e.ai = true;
    } else {
      e = {
        id: newId(), ts: ts || entryTs(), food_id: null, name_raw: it.name,
        portion: g + " g", grams: g, kcal: mealItemKcal(it),
        protein: Math.round(it.per_100g.protein * it.grams / 100 * 10) / 10,
        fat: Math.round(it.per_100g.fat * it.grams / 100 * 10) / 10,
        carb: Math.round(it.per_100g.carb * it.grams / 100 * 10) / 10,
        per_100g: it.per_100g,
        confidence: "low", pending: false, ai: true
      };
    }
    DB.log.push(e); made.push(e);
  });
  setFlash(made[made.length - 1].id);
  persist(K.log, DB.log);
  if (ufAdded) persist(UF_KEY, USER_FOODS);
  if (fromText) clearSearch();   /* 描述是写在搜索框里的，记完清掉 */
  closeSheet();
  renderToday();
  showUndoToastMulti(made, "AI 估算");
}
