import { aiBusy, aiEstimateMealText, aiNeedKey, aiPhotoStart, aiReady, aiRunPhotos, aiShot, saveAiKey } from "./ai.js";
import { fbLog, fbPicker, fbRetry, logEstimate } from "./fallback.js";
import { GENERIC, loadGeneric } from "./generic.js";
import { icon } from "./icons.js";
import { MAX_G, MAX_NAME, todayStr } from "./lib/util.js";
import { renameByAi, renameOpen, renameSave } from "./rename.js";
import { checkStored, storedPast, storedSwitch } from "./official.js";
import { MEAL_DRAFT, aiResume, aiSwitch, draftDay, draftPortion, draftSave, draftUseFood, draftWebAct, dropDrafts, mealConfirm, mealDel, mealPickPortion, mealRecalc, mealRename } from "./results.js";
import { kept, lookupBarcode, scanClose, scanLiveStart, scanManualGo, scanPhotoStart, scanSave, scanTorch, scanUseFood, scanWarnRefresh, scanWebAct, setScanDraft } from "./scan.js";
import { addEntry, aiEntryPer100, closeSheet, confirmGuess, deleteEntry, elSheet, guessAmount, openAiEntrySheet, openGuessSheet, openOrphanSheet, openPortionSheet, setGuessAmount, showUndoToast } from "./sheets.js";
import { REVERT_MIN, entryTs, setFlash, setViewDate, setViewDateRaw, syncTopbar, viewDate, viewingToday } from "./state.js";
import { DB, K, UF_KEY, USER_FOODS, dayComplete, foodById, persist, rawName, reloadDB, setDayComplete, setUserFoods, storeBroken } from "./store.js";
import { presetOf, setTrainingMin, toggleTraining, trainingKcal, trainingMin, trainingOfView } from "./training.js";
import { doExport, importInput, renderExport } from "./views/export.js";
import { openHelp } from "./views/help.js";
import { libAll, renderLibrary, setLibAll } from "./views/library.js";
import { dismissBanner, elSearch, histExpanded, initQuick, quickEdit, quickHas, quickSet, refreshQuickToggles, renderAiMod, renderBanner, renderQuickBody, renderToday, renderTodayBottom, renderTodayTop, searchQuery, setHistExpanded, setQuickEdit, showAllHits } from "./views/today.js";
import { renderWeight, saveWeight, setWeightCtx, stepKg } from "./views/weight.js";
import { setTrendRange } from "./views/weightChart.js";
import { voiceCancel, voiceStart, voiceStop } from "./voice.js";

/* ── 入口 ──────────────────────────────────────────────────
   模块地图（v2.0 从单文件 index.html 按原有分节拆出，行为不变）：
     build.js            发布常数（周报校准后改这里）
     data/foods.js       内置食物库、个人食物覆盖层（UF_SAME_AS / UF_FIX）
     data/names.js       个人食物和旧流水的英文名
     data/logfix.js      流水逐条更正
     lib/*               纯计算：交叉校验、AI/条形码数据解析、排序、日期、备份合并（tests/unit 覆盖）
     store.js            localStorage 读写、食物查找
     state.js            正在看哪一天、刚记的那条（闪一下）
     sheets.js           底部弹出面板、撤销条、记录增删改
     ai.js               AI 识别：提示词、发请求、「AI 记录」拍照流程（Claude API / ChatAnywhere）
     rename.js           改食物名：手动改，或让 AI 把剩下的中文名改成英文
     results.js          AI 识别结果面板：核对、改、存、记
     official.js         去超市官网核对（拍的、扫的自动查，存过的点一下查）
     fallback.js         AI 用不了时的估算
     scan.js             条形码
     voice.js            语音记录（浏览器语音识别转文字，再交给 ai.js）
     training.js         今日训练
     views/*.js          四个页面
   本文件：Tab 切换、全局点击分发、启动与跨午夜刷新。 */

/* ── Tab 切换与全局事件 ─────────────────────────────────── */
export var VIEWS = { today: renderToday, weight: renderWeight, library: renderLibrary, export: renderExport };
export var TITLES = { today: "今日", weight: "体重", library: "食物库", export: "导出" };
export function activeTab() {
  var b = document.querySelector('.tabs button[aria-pressed="true"]');
  return b ? b.getAttribute("data-tab") : "today";
}
export function switchTab(tab) {
  ["today", "weight", "library", "export"].forEach(function (k) {
    document.getElementById("view-" + k).style.display = (k === tab) ? "flex" : "none";
  });
  document.querySelectorAll(".tabs button").forEach(function (b) {
    b.setAttribute("aria-pressed", String(b.getAttribute("data-tab") === tab));
  });
  document.getElementById("tb-title").textContent = TITLES[tab];
  VIEWS[tab]();
  syncTopbar();
}
document.querySelector(".tabs").addEventListener("click", function (ev) {
  var b = ev.target.closest("button[data-tab]");
  if (b) switchTab(b.getAttribute("data-tab"));
});

/* 快速连点保护：这些动作依赖面板还开着 */
export var NEED_SHEET = { "pick-portion": 1, "pick-grams": 1, "confirm-grams": 1, "confirm-guess": 1, "delete-entry": 1, "pick-amount": 1, "meal-del": 1, "meal-confirm": 1, "meal-portion": 1, "ai-entry-save": 1,
                   "ai-switch": 1, "ai-force": 1, "rename-open": 1, "del-userfood": 1, "rename-save": 1, "draft-portion": 1, "draft-log": 1, "draft-save": 1, "draft-use-food": 1,
                   "scan-save": 1, "scan-use-food": 1, "scan-ai-label": 1, "scan-manual-go": 1, "scan-retry": 1, "scan-guess": 1, "scan-est": 1,
                   "web-use": 1, "web-back": 1, "web-again": 1, "web-past": 1, "fb-log": 1, "fb-retry": 1, "fb-picker": 1 };
document.addEventListener("click", function (ev) {
  var b = ev.target.closest("[data-act]");
  if (!b) return;
  var act = b.getAttribute("data-act");
  var sheetB = elSheet.querySelector(".sheet-b");
  if (NEED_SHEET[act] && !sheetB) return;
  var foodId = sheetB ? sheetB.getAttribute("data-food") : null;
  var replaceId = sheetB ? (sheetB.getAttribute("data-replace") || null) : null;

  if (act === "quick-log") {
    var qf = foodById(b.getAttribute("data-food"));
    if (!qf) return;
    var dp = qf.portions.find(function (p) { return p.label === qf.default_portion; }) || qf.portions[0];
    if (!dp) return;
    var entry = addEntry(qf.id, dp.label, dp.grams, null);
    if (entry) showUndoToast(entry);
  }
  else if (act === "quick-log-last") {
    var lf = foodById(b.getAttribute("data-food")), lgv = parseFloat(b.getAttribute("data-g"));
    if (!lf || !(lgv > 0)) return;
    var le = addEntry(lf.id, Math.round(lgv) + " g", lgv, null);
    if (le) showUndoToast(le);
  }
  else if (act === "open-food") openPortionSheet(b.getAttribute("data-food"), null);
  else if (act === "pick-portion") {
    var f = foodById(foodId);
    if (!f) return;
    var p = f.portions[parseInt(b.getAttribute("data-i"), 10)];
    if (!p) return;
    addEntry(foodId, p.label, p.grams, replaceId);
  }
  else if (act === "pick-grams") {
    var g0 = parseFloat(b.getAttribute("data-g"));
    if (g0 > 0) addEntry(foodId, Math.round(g0) + " g", g0, replaceId);
  }
  else if (act === "confirm-grams") {
    var gEl = document.getElementById("in-grams");
    if (!gEl) return;
    var g = parseFloat(gEl.value);
    if (g > 0 && g <= MAX_G) addEntry(foodId, Math.round(g) + " g", g, replaceId);
    else gEl.classList.add("bad");
  }
  else if (act === "open-guess") openGuessSheet(searchQuery, null);
  else if (act === "pick-amount") {
    setGuessAmount(b.getAttribute("data-a"));
    document.querySelectorAll('#amount-seg button').forEach(function (x) {
      x.setAttribute("aria-pressed", String(x.getAttribute("data-a") === guessAmount));
    });
  }
  else if (act === "confirm-guess") confirmGuess(replaceId);
  else if (act === "edit-entry") {
    var id = b.getAttribute("data-id");
    var e = DB.log.find(function (x) { return x.id === id; });
    if (!e) return;
    if (e.food_id) {
      if (foodById(e.food_id)) openPortionSheet(kept(e.food_id), id);   /* 并掉的重复条目：打开留下的那条，数和份量才是对的 */
      /* 通用食物库还没下载好：等它好了再开，下载不了才当成找不到 */
      else if (/^g-/.test(e.food_id) && !GENERIC) loadGeneric().then(function () {
        if (foodById(e.food_id)) openPortionSheet(e.food_id, id); else openOrphanSheet(e, id);
      }, function () { openOrphanSheet(e, id); });
      else openOrphanSheet(e, id);
    } else if (e.pending || !e.ai) {
      openGuessSheet("", id);
    } else {
      openAiEntrySheet(e, id);
    }
  }
  else if (act === "delete-entry") {
    if (b.getAttribute("data-armed")) { deleteEntry(replaceId); }
    else { b.setAttribute("data-armed", "1"); b.textContent = "确认删除？"; }
  }
  else if (act === "view-day") { setViewDate(b.getAttribute("data-date")); }
  else if (act === "back-today") { setViewDate(todayStr()); }
  else if (act === "toggle-complete") {
    var t = viewDate;
    setDayComplete(t, !dayComplete(t));
    renderBanner();
    renderTodayTop();      /* 「每周约多少公斤」只在记全了的日子显示 */
    renderTodayBottom();
  }
  else if (act === "toggle-training") {
    toggleTraining(b.getAttribute("data-type"));
    renderTodayBottom();
  }
  else if (act === "help") openHelp(b.getAttribute("data-k"));
  else if (act === "more-hits") showAllHits();
  else if (act === "lib-all") setLibAll(!libAll);
  else if (act === "hist-toggle") { setHistExpanded(!histExpanded); renderTodayBottom(); }
  else if (act === "del-userfood") {
    if (b.getAttribute("data-armed")) {
      var ufid = b.getAttribute("data-food");
      setUserFoods(USER_FOODS.filter(function (f) { return f.id !== ufid; }));
      persist(UF_KEY, USER_FOODS);
      closeSheet();
      if (activeTab() === "library") renderLibrary(); else renderToday();
    } else { b.setAttribute("data-armed", "1"); b.textContent = "确认删除？"; }
  }
  else if (act === "ai-entry-save") {
    var ae = DB.log.find(function (x) { return x.id === replaceId; });
    var gEl2 = document.getElementById("in-ai-g"), nEl2 = document.getElementById("in-ai-name");
    if (!ae || !gEl2) return;
    var g2 = parseFloat(gEl2.value);
    if (!(g2 > 0 && g2 <= MAX_G)) { gEl2.classList.add("bad"); return; }
    var per2 = aiEntryPer100(ae);
    ae.per_100g = { kcal: Math.round(per2.kcal * 10) / 10, protein: Math.round(per2.protein * 10) / 10,
                    fat: Math.round(per2.fat * 10) / 10, carb: Math.round(per2.carb * 10) / 10 };
    ae.grams = Math.round(g2); ae.portion = ae.grams + " g";
    ae.kcal = Math.round(per2.kcal * g2 / 100);
    ae.protein = Math.round(per2.protein * g2 / 100 * 10) / 10;
    ae.fat = Math.round(per2.fat * g2 / 100 * 10) / 10;
    ae.carb = Math.round(per2.carb * g2 / 100 * 10) / 10;
    if (nEl2 && nEl2.value.trim() && nEl2.value.trim() !== rawName(ae.name_raw)) ae.name_raw = nEl2.value.trim().slice(0, MAX_NAME);
    setFlash(ae.id);
    persist(K.log, DB.log);
    closeSheet();
    renderToday();
  }
  else if (act === "close-sheet") closeSheet();
  else if (act === "scan-live") { closeSheet(); scanLiveStart(); }
  else if (act === "scan-photo") { closeSheet(); scanPhotoStart(); }
  else if (act === "scan-to-photo") { scanClose(); scanPhotoStart(); }
  else if (act === "scan-cancel") scanClose();
  else if (act === "scan-torch") scanTorch(b);
  else if (act === "scan-code") scanManualGo(b.getAttribute("data-code"));
  else if (act === "scan-manual-go") { var bcEl = document.getElementById("in-bc"); scanManualGo(bcEl ? bcEl.value : ""); }
  else if (act === "scan-retry") lookupBarcode(sheetB.getAttribute("data-bc"));
  else if (act === "scan-save") scanSave();
  else if (act === "scan-use-food") scanUseFood(sheetB.getAttribute("data-bc"), b.getAttribute("data-food"));
  else if (act === "scan-ai-label") {
    var bcA = sheetB.getAttribute("data-bc"), rej = !!b.getAttribute("data-rejected");
    setScanDraft(null);
    closeSheet();
    if (!aiBusy) aiPhotoStart({ kind: "package", barcode: bcA, rejected: rej });
  }
  else if (act === "scan-guess") openGuessSheet("", null);
  else if (act === "scan-est") logEstimate(b.getAttribute("data-name"), Number(b.getAttribute("data-kcal")), entryTs());
  /* 官网核对（v2.9）：data-ctx = draft 拍的 / scan 扫的 / 存过的食物的 id */
  else if (act === "web-use" || act === "web-back" || act === "web-again") {
    var ctx = b.getAttribute("data-ctx");
    if (act === "web-again" && !aiReady()) aiNeedKey();
    else if (ctx === "draft") draftWebAct(act);
    else if (ctx === "scan") scanWebAct(act);
    else if (act === "web-again") { checkStored(ctx); if (b.classList.contains("btn")) b.remove(); }
    else storedSwitch(ctx, act === "web-use");
  }
  else if (act === "web-past") storedPast(b.getAttribute("data-ctx"));
  /* AI 用不了时的估算（fallback.js） */
  else if (act === "fb-log") fbLog();
  else if (act === "fb-retry") fbRetry();
  else if (act === "fb-picker") fbPicker();
  /* 快速记录选谁（v2.4）：编辑模式开关、加入、移除，以及各处的「快速记录」开关 */
  else if (act === "quick-edit") { if (!quickEdit) initQuick(); setQuickEdit(!quickEdit); renderQuickBody(); }
  else if (act === "quick-pin" || act === "quick-drop") { quickSet(b.getAttribute("data-food"), act === "quick-pin"); renderQuickBody(); }
  else if (act === "quick-toggle") {
    var qf = b.getAttribute("data-food");
    quickSet(qf, !quickHas(qf));
    refreshQuickToggles(qf);
    if (!searchQuery) renderQuickBody();
  }
  else if (act === "quick-add") { elSearch.scrollIntoView({ block: "center" }); elSearch.focus(); }
  else if (act === "save-ai-key") saveAiKey();
  else if (act === "ai-photo") { if (!aiReady()) aiNeedKey(); else if (!aiBusy) aiPhotoStart(); }
  else if (act === "ai-text") { if (!aiReady()) aiNeedKey(); else if (!aiBusy) { elSearch.blur(); aiEstimateMealText(searchQuery.trim()); } }
  else if (act === "ai-force") { closeSheet(); if (!aiReady()) aiNeedKey(); else if (!aiBusy && aiShot) { aiShot.rejected = true; aiRunPhotos(null); } }
  else if (act === "ai-switch") aiSwitch(b.getAttribute("data-kind"));
  else if (act === "ai-resume") aiResume();
  else if (act === "draft-day") draftDay(b.getAttribute("data-date"));
  else if (act === "rename-open") renameOpen(foodId);
  else if (act === "rename-save") {
    renameSave(foodId, replaceId);
    if (activeTab() === "library") renderLibrary(); else renderToday();
  }
  else if (act === "ai-rename") {
    if (!aiReady()) aiNeedKey();
    else if (!aiBusy) { b.disabled = true; b.textContent = "正在改，一般半分钟内…"; renameByAi().then(function () { if (activeTab() === "library") renderLibrary(); }); }
  }
  else if (act === "ai-discard") { dropDrafts(); renderAiMod(); }
  else if (act === "draft-portion") draftPortion(parseInt(b.getAttribute("data-i"), 10));
  else if (act === "draft-log" || act === "draft-save") draftSave(act === "draft-log");
  else if (act === "draft-use-food") draftUseFood(b.getAttribute("data-food"));
  else if (act === "ai-voice") { if (!aiReady()) aiNeedKey(); else if (!aiBusy) voiceStart(); }
  else if (act === "voice-stop") voiceStop();
  else if (act === "voice-cancel") voiceCancel();
  else if (act === "meal-portion") mealPickPortion(parseInt(b.getAttribute("data-i"), 10), parseFloat(b.getAttribute("data-g")));
  else if (act === "meal-del") mealDel(parseInt(b.getAttribute("data-i"), 10));
  else if (act === "meal-confirm") mealConfirm();
  else if (act === "dismiss-banner") {
    ev.stopPropagation();
    dismissBanner(b.getAttribute("data-kind"));
  }
  else if (act === "go-weight") switchTab("weight");
  else if (act === "go-export") switchTab("export");
  else if (act === "go-complete") {
    var cm = document.getElementById("complete-mod");
    if (cm) cm.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  else if (act === "ctx-morning") { setWeightCtx("morning"); renderWeight(); }
  else if (act === "ctx-gym") { setWeightCtx("gym_pre"); renderWeight(); }
  else if (act === "ctx-other") { setWeightCtx("other"); renderWeight(); }
  else if (act === "trend-range") { setTrendRange(b.getAttribute("data-r")); renderWeight(); }
  else if (act === "kg-minus") stepKg(-0.1);
  else if (act === "kg-plus") stepKg(0.1);
  else if (act === "save-weight") saveWeight();
  else if (act === "do-export") doExport();
  else if (act === "do-import") { importInput.value = ""; importInput.click(); }
}, true);

/* 估餐确认面板：名字/克数即时生效，热量跟着变 */
document.addEventListener("input", function (ev) {
  var t = ev.target;
  if (!t.hasAttribute) return;
  if (t.hasAttribute("data-mg")) {
    var i = parseInt(t.getAttribute("data-mg"), 10);
    if (MEAL_DRAFT && MEAL_DRAFT.items[i]) {
      var g = parseFloat(t.value);
      MEAL_DRAFT.items[i].grams = (g > 0 && g <= MAX_G) ? g : 0;
      t.classList.toggle("bad", !!t.value && !(g > 0 && g <= MAX_G));
      mealRecalc();
    }
  } else if (t.hasAttribute("data-sper")) {
    scanWarnRefresh();
  } else if (t.hasAttribute("data-mname")) {
    var j = parseInt(t.getAttribute("data-mname"), 10);
    t.classList.remove("bad");
    mealRename(j, t.value.slice(0, MAX_NAME));
  }
}, true);
/* 训练时长滑杆：拖动中只更新文字（避免重建打断手势），松手才落盘重绘 */
document.addEventListener("input", function (ev) {
  var s = ev.target;
  if (!s.hasAttribute || !s.hasAttribute("data-tmin")) return;
  var type = s.getAttribute("data-tmin");
  var m = parseInt(s.value, 10);
  setTrainingMin(type, m);
  var p = presetOf(type);
  var tv = document.getElementById("tv-" + type);
  if (tv && p) tv.textContent = m + "分·" + Math.round(m * p.rate);
  var rec = trainingOfView();
  var estK = 0, estM = 0;
  if (rec) rec.types.forEach(function (t) { estK += trainingKcal(rec, t); estM += trainingMin(rec, t); });
  var te = document.getElementById("t-est");
  if (te) te.textContent = "约 " + estK + " kcal · " + estM + " 分钟";
}, true);
document.addEventListener("change", function (ev) {
  if (ev.target.hasAttribute && ev.target.hasAttribute("data-tmin")) renderTodayBottom();
  /* ChatAnywhere 模型下拉选「自定义…」时显示手输框 */
  if (ev.target.hasAttribute && ev.target.hasAttribute("data-modelsel")) {
    var ci = document.getElementById(ev.target.getAttribute("data-modelsel"));
    if (ci) ci.style.display = ev.target.value === "__custom" ? "" : "none";
  }
}, true);

/* ── 启动与刷新 ─────────────────────────────────────────── */
export var shownDate = todayStr();
setViewDateRaw(shownDate);           /* 每次打开都从今天开始看 */
syncTopbar();
[["today", "day"], ["weight", "scale"], ["library", "book"], ["export", "share"]].forEach(function (x) {
  var tb = document.querySelector('.tabs [data-tab="' + x[0] + '"]');
  tb.innerHTML = icon(x[1]) + "<span>" + tb.textContent + "</span>";
});
switchTab("today");
/* 通用食物库在后台下载，好了就刷新搜索结果、快速记录和食物库（不动输入框） */
/* 快速记录的初始内容（v2.4 第一次打开时）要等它：吃过的通用食物也算在当时自动排出来的那几个里 */
loadGeneric().then(function () {
  initQuick();
  renderQuickBody();
  if (activeTab() === "library") renderLibrary();
}, function () { initQuick(); renderQuickBody(); });

export function refreshIfNeeded(force) {
  var t = todayStr();
  var dateChanged = t !== shownDate;
  if (dateChanged) {
    shownDate = t;
    setViewDateRaw(t);             /* 跨午夜：回到新的今天，别把今天的饭记进昨天 */
    syncTopbar();
  }
  if (dateChanged || force) {
    /* 正在输入时不强刷，避免清掉输入了一半的内容 */
    var ae = document.activeElement;
    if (!ae || (ae.tagName !== "INPUT" && ae.tagName !== "TEXTAREA")) VIEWS[activeTab()]();
    else if (dateChanged) VIEWS[activeTab()]();
  }
}
/* 切回前台：先从存储重读（防旧标签页用过期内存覆盖新记录），再判断要不要重绘 */
export var hiddenAt = 0;
document.addEventListener("visibilitychange", function () {
  if (document.hidden) { hiddenAt = Date.now(); scanClose(); voiceCancel(); }   /* 切走就关摄像头、停录音 */
});
export function onVisible() {
  if (document.hidden) return;
  /* 翻回过去某天改完就切走了，隔了 REVERT_MIN 分钟再回来当作新的一次使用：跳回今天 */
  var reverted = false;
  if (!viewingToday() && hiddenAt && Date.now() - hiddenAt > REVERT_MIN * 60000) { setViewDateRaw(todayStr()); reverted = true; }
  var before = JSON.stringify([DB.log.length, DB.weight.length, DB.days.length]);
  if (!storeBroken) reloadDB();
  var after = JSON.stringify([DB.log.length, DB.weight.length, DB.days.length]);
  refreshIfNeeded(before !== after || reverted);
}
document.addEventListener("visibilitychange", onVisible);
window.addEventListener("pageshow", onVisible);
/* 前台跨午夜：30 秒哨兵，翻日自动切到新一天，防止「记全了」打到错误日期 */
setInterval(function () { refreshIfNeeded(false); }, 30000);
