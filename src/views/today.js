import { AI, aiBusy, aiBusyMsg, aiReady } from "../ai.js";
import { BUILD } from "../build.js";
import { FOOD_LIBRARY, UF_SAME_AS } from "../data/foods.js";
import { GENERIC, eatenGeneric, searchGeneric } from "../generic.js";
import { icon } from "../icons.js";
import { matcher } from "../lib/names.js";
import { QUICK_N, autoCount, autoPool, dropQuick, isPinned, normQuick, pinQuick } from "../lib/quick.js";
import { addedCmpOf, agoLabelAt, rankChips, recentCmpOf, usageStatsOf } from "../lib/ranking.js";
import { MEAL_ORDER, dateShift, dayLabel, dayTotals, esc, kcalOf, mealOf, nowTs, todayStr, weekdayOf } from "../lib/util.js";
import { pendingHtml } from "../results.js";
import { helpBtn } from "./help.js";
import { entriesOfView, flashId, setFlash, syncTopbar, viewDate, viewingToday } from "../state.js";
import { DB, K, allFoods, dayComplete, entryName, entriesOn, foodById, lastGramsOf, persist, storeBroken } from "../store.js";
import { TRAINING_PRESETS, trainingKcal, trainingMin, trainingOfView, trainingOn } from "../training.js";
import { VOICE_MAX_S, voiceSt } from "../voice.js";


/* ── 今日页 ─────────────────────────────────────────────── */
export var searchQuery = "";
export var elSearch = document.getElementById("in-search");
export var elClear = document.getElementById("btn-clear");
export function clearSearch() {
  searchQuery = "";
  elSearch.value = "";
  elSearch.blur();
  elClear.style.display = "none";
}
/* 「最近吃的排前面」：食物库、搜索结果、快速记录共用，算法在 lib/ranking.js */
export function agoLabel(ts) { return agoLabelAt(ts, todayStr()); }
export function usageStats() { return usageStatsOf(DB.log, UF_SAME_AS, todayStr(), mealOf(nowTs())); }
export function addedCmp() { return addedCmpOf(FOOD_LIBRARY); }
export function recentCmp(u) { return recentCmpOf(u, FOOD_LIBRARY); }
export function chipCandidates(n) {
  var u = usageStats();
  return rankChips(allFoods().concat(eatenGeneric(u)), u, FOOD_LIBRARY, n);
}
/* ── 快速记录选谁（v2.4）：他加的在前、全部显示，不满 QUICK_N 个用常吃的补；规则在 lib/quick.js ──
   DB.settings.quick 还没有（v2.4 之前的数据）时返回 null，照旧全自动；通用食物库下载完后 initQuick
   用当时自动排出来的那几个初始化，这样一更新打开还是熟悉的那几个，他再按冰箱里有什么删改。 */
export var quickEdit = false;
export function setQuickEdit(v) { quickEdit = v; }
export function quickState() { return DB.settings.quick ? normQuick(DB.settings.quick, UF_SAME_AS) : null; }
export function initQuick() {
  if (DB.settings.quick) return;
  /* seeded：自动初始化、他还没动过。换手机导入备份时，备份里他自己挑的会盖掉它（见 export.js importBackup） */
  DB.settings.quick = { pins: chipCandidates(QUICK_N).map(function (f) { return f.id; }), hidden: [], seeded: 1 };
  persist(K.settings, DB.settings);
}
export function quickHas(id) { var q = quickState(); return !!q && isPinned(q, id); }
/* on=true 加入（放最前）；false 移除（补位也不再选它） */
export function quickSet(id, on) {
  initQuick();
  var q = quickState();
  DB.settings.quick = on ? pinQuick(q, id) : dropQuick(q, id);
  persist(K.settings, DB.settings);
}
/* 「加入 / 移出快速记录」开关：搜索结果、食物库每行右边用短的，份量面板里用长的（big） */
function quickToggleText(on, big) {
  return big ? (on ? "✓ 已在快速记录（点一下移出）" : "＋ 加入快速记录") : (on ? "✓ 快速记录" : "＋ 快速记录");
}
export function quickToggleBtn(id, big) {
  var on = quickHas(id);
  return '<button class="' + (big ? "btn plain q-tog-big" : "q-tog") + (on ? " on" : "") + '" data-act="quick-toggle" data-food="' + id + '"' +
    (big ? ' data-big="1"' : '') + ' aria-pressed="' + on + '">' + quickToggleText(on, big) + '</button>';
}
/* 切换后就地刷新页面上所有同一食物的开关（食物库不整页重画，免得跳回顶部） */
export function refreshQuickToggles(id) {
  var on = quickHas(id);
  document.querySelectorAll('[data-act="quick-toggle"][data-food="' + id + '"]').forEach(function (b) {
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", String(on));
    b.textContent = quickToggleText(on, b.hasAttribute("data-big"));
  });
}
/* 搜索结果里的一行（食物库、我的食物、通用库共用）：名字占满一行、长了折行，份量和热量放下面。
   「快速记录」开关只在编辑快速记录时出现（v2.8：平时挤占名字），别的时候在食物面板里加 */
function foodRow(f) {
  var dp = f.portions.find(function (p) { return p.label === f.default_portion; }) || f.portions[0];
  return '<div class="r-row"><button class="r-item lib-item" data-act="open-food" data-food="' + f.id + '">' +
    '<span class="nm"><i class="dot ' + (f.confidence === "high" ? "hi" : "lo") + '"></i><span>' + esc(f.name) + '</span></span>' +
    '<span class="kc">' + esc(dp.label) + ' · ' + kcalOf(f, dp.grams) + ' kcal</span></button>' + (quickEdit ? quickToggleBtn(f.id) : icon("chev")) + '</div>';
}
export function bannerDismissedToday(kind) {
  var d = DB.settings.banner_dismiss || {};
  return d[kind] === todayStr();
}
export function dismissBanner(kind) {
  if (!DB.settings.banner_dismiss) DB.settings.banner_dismiss = {};
  DB.settings.banner_dismiss[kind] = todayStr();
  persist(K.settings, DB.settings);
  renderBanner();
}
export function daysSinceExport() {
  var last = DB.settings.last_export_confirm;
  if (!last) return null;
  var ms = new Date().getTime() - new Date(last.slice(0, 10) + "T00:00:00").getTime();
  return Math.floor(ms / 86400000);
}
/* 提示条：同屏最多一条，按优先级取第一条命中 */
export function renderBanner() {
  var el = document.getElementById("banner");
  var hour = new Date().getHours();
  var t = todayStr();
  var html = "";
  if (!viewingToday()) {
    /* 模式提示：这天的记录、训练、记全都改的是 viewDate，别记串了 */
    html = '<button class="nudge past" data-act="back-today">正在看 ' + dayLabel(viewDate) +
      '（不是今天）<span>回到今天 →</span></button>';
    if (storeBroken) {
      html = '<button class="nudge alarm" data-act="go-export">⚠️ 数据存储异常——请立即导出备份<span>去导出 →</span></button>' + html;
    }
    el.innerHTML = html;
    el.style.display = "";
    return;
  }
  if (storeBroken) {
    html = '<button class="nudge alarm" data-act="go-export">⚠️ 数据存储异常——请立即导出备份<span>去导出 →</span></button>';
  } else if (!DB.log.length && !DB.weight.length) {
    html = '<button class="nudge" data-act="go-export">这里还没有记录。换过网址的话，去「导出」页从备份导入<span>去导入 →</span></button>';
  } else if (hour < 11 && !DB.weight.some(function (w) { return w.date === t; }) && !bannerDismissedToday("weight")) {
    html = '<button class="nudge" data-act="go-weight">今晨体重还没记<span style="display:flex;gap:8px;align-items:center">去记 →<span class="x" data-act="dismiss-banner" data-kind="weight">✕</span></span></button>';
  } else if (hour >= 20 && !dayComplete(t) && !bannerDismissedToday("evening")) {
    var msg = entriesOn(t).length ? "睡前确认：记全了就打开下面的开关" : "今天还没记任何一餐";
    html = '<button class="nudge" data-act="go-complete">' + msg + '<span class="x" data-act="dismiss-banner" data-kind="evening">✕</span></button>';
  } else {
    var ds = daysSinceExport();
    if ((ds == null ? (DB.log.length > 20) : ds > 7) && !bannerDismissedToday("export") && DB.log.length) {
      html = '<button class="nudge" data-act="go-export">' +
        (ds == null ? "还没导出过备份" : "已 " + ds + " 天没导出备份") +
        '<span style="display:flex;gap:8px;align-items:center">去导出 →<span class="x" data-act="dismiss-banner" data-kind="export">✕</span></span></button>';
    }
  }
  el.innerHTML = html;
  el.style.display = html ? "" : "none";
}

/* 过去 7 天（v2.8 由「近 7 天」和「过去 7 天」两张卡合成）：日均、每天一根柱子、晨重均值，要看细的再展开逐日明细 */
export var histExpanded = false;
export function setHistExpanded(v) { histExpanded = v; }
var TRAIN_CN = { strength: "力", incline: "坡", stairs: "梯" };
export function renderWeekMod(today) {
  var byDay = {}, first = null;
  DB.log.forEach(function (e) {
    var d = (e.ts || "").slice(0, 10);
    if (!d) return;
    if (!first || d < first) first = d;
    if (d === today) return;
    var r = byDay[d] || (byDay[d] = { kcal: 0, prot: 0, carb: 0, fat: 0 });
    r.kcal += e.kcal || 0; r.prot += e.protein || 0; r.carb += e.carb || 0; r.fat += e.fat || 0;
  });
  DB.training.forEach(function (r) { if (r.date && (!first || r.date < first)) first = r.date; });
  var dates = [];
  for (var i = 1; i <= 14; i++) { var dd = dateShift(today, -i); if (first && dd >= first) dates.push(dd); }
  var h = '<div class="mod"><div class="mod-top"><span class="mod-title">过去 7 天</span>' + helpBtn("week") + '</div>';
  if (!dates.length) return h + '<div class="hint">记录攒起来后，这里按天显示摄入和体重，点一天能翻回去改。</div></div>';

  var week = dates.slice(0, 7), had = week.filter(function (d) { return byDay[d]; }), target = BUILD.kcal_target;
  if (had.length) {
    var avgK = Math.round(had.reduce(function (a, d) { return a + byDay[d].kcal; }, 0) / had.length), diff = target != null ? avgK - target : 0;
    h += '<div class="wk-sum"><span>日均 <b>' + avgK + '</b> kcal</span>' + (target == null ? "" :
      '<span class="' + (diff > 0 ? "warn" : "dim") + '">' + (diff > 0 ? "超目标 " + diff : "低于目标 " + (-diff)) + '</span>') + '</div>';
  }
  /* 柱子：左边旧、右边新；高度按 目标的 1.25 倍 或 最高那天 */
  var top = week.reduce(function (m, d) { return Math.max(m, byDay[d] ? byDay[d].kcal : 0); }, (target || 2000) * 1.25);
  h += '<div class="wk" style="--n:' + week.length + '">' + (target != null ? '<i class="wk-line" style="bottom:' + (target / top * 100).toFixed(1) + '%"></i>' : '') +
    week.slice().reverse().map(function (d) {
      var r = byDay[d], k = r ? Math.round(r.kcal) : 0, over = target != null && k > target;
      return '<button class="wk-d' + (d === viewDate ? " sel" : "") + '" data-act="view-day" data-date="' + d + '" aria-label="' + dayLabel(d) + "，" + (r ? k + " kcal" : "没有记录") + (dayComplete(d) ? "，记全了" : "") + '">' +
        (r ? '<i class="wk-b' + (over ? " over" : "") + (k / top < 0.2 ? " low" : "") + '" style="height:' + (k / top * 100).toFixed(1) + '%"><span>' + k + '</span></i>' : '<i class="wk-b none"><span>没记</span></i>') + '</button>';
    }).join("") + '</div>' +
    '<div class="wk-x" style="--n:' + week.length + '">' + week.slice().reverse().map(function (d) {
      return '<span class="' + (d === viewDate ? "sel" : "") + '">' + weekdayOf(d).slice(1) + (dayComplete(d) ? icon("check") : "") + '</span>';
    }).join("") + '</div>';

  var mw = DB.weight.filter(function (w) { return w.context === "morning" && w.kg > 0; });
  var thisW = mw.filter(function (w) { return w.date > dateShift(today, -7) && w.date <= today; });
  var prevW = mw.filter(function (w) { return w.date > dateShift(today, -14) && w.date <= dateShift(today, -7); });
  function avg(a) { return a.length ? a.reduce(function (s, x) { return s + x.kg; }, 0) / a.length : null; }
  var aW = avg(thisW), pW = avg(prevW), notes = [];
  if (aW != null) {
    var dw = pW != null ? Math.round((aW - pW) * 10) / 10 : null;
    h += '<div class="rowline"><span class="k">晨重均值</span><span class="v">' + aW.toFixed(1) + ' kg' +
      (dw == null ? "" : '（比上周 ' + (dw > 0 ? '+' : '') + dw.toFixed(1) + '）') + '</span></div>';
    if (thisW.length < 3) notes.push("这周只有 " + thisW.length + " 次晨称，体重趋势不可靠");
  }
  if (had.length && had.length < 4) notes.push("只有 " + had.length + " 天有记录，日均只能参考");
  if (notes.length) h += '<div class="hint">' + notes.join("；") + '。</div>';

  if (histExpanded) {
    var mwByDate = {};
    mw.forEach(function (w) { mwByDate[w.date] = w.kg; });
    h += '<div class="hlist">' + dates.map(function (d) {
      var r = byDay[d], tr = trainingOn(d), over = r && target != null && r.kcal > target;
      var ic = tr && tr.types ? tr.types.map(function (x) { return TRAIN_CN[x] || ""; }).join("") : "";
      return '<button class="hrow' + (d === viewDate ? " sel" : "") + '" data-act="view-day" data-date="' + d + '">' +
        '<div class="hl"><span class="hd">' + d.slice(5).replace("-", "/") + ' ' + weekdayOf(d).slice(1) + '</span>' +
          '<span class="hk' + (over ? " over" : "") + '">' + (r ? Math.round(r.kcal) : "—") + '</span>' +
          '<span class="hw">' + (mwByDate[d] != null ? mwByDate[d].toFixed(1) + ' kg' : '') + '</span>' +
          '<span class="hi">' + (ic ? "练:" + ic : "") + (dayComplete(d) ? icon("check") : "") + '</span></div>' +
        '<div class="hm">' + (r ? '蛋白 ' + Math.round(r.prot) + ' · 碳水 ' + Math.round(r.carb) + ' · 脂肪 ' + Math.round(r.fat) : '这天没有记录') + '</div></button>';
    }).join("") + '</div>';
  }
  return h + '<button class="more-btn" data-act="hist-toggle">' + (histExpanded ? "收起逐日明细" : "看最近 " + dates.length + " 天逐日明细") + '</button></div>';
}
/* 剩余 + 三大营养素（v2.8 合成一张卡，打开就能看到还能吃什么） */
export function renderTodayTop() {
  var el = document.getElementById("today-top");
  var tot = dayTotals(entriesOfView()), intake = tot.intake;
  var flash = flashId ? " flash" : "";
  var dayW = viewingToday() ? "今日" : viewDate.slice(5).replace("-", "/") + " ";   /* 日期后面留个空格：「09/13 流水」 */
  var remain = BUILD.kcal_target - intake, pct = Math.min(100, Math.round(intake / BUILD.kcal_target * 100));
  function macro(label, val, target, good) {
    var left = Math.round(target - val), over = left < 0;
    return '<div class="mac"><div class="mac-h"><span class="k">' + label + '</span><span class="v' + (over && !good ? " warn" : "") + '">' +
      (good ? (left > 0 ? "还差 " + left : "够了") : (over ? "超 " + (-left) : "剩 " + left)) + '</span></div>' +
      '<div class="bar thin"><i class="' + (good ? "fill-good" : over ? "fill-over" : "fill-brass") + '" style="width:' + Math.min(100, Math.round(val / target * 100)) + '%"></i></div>' +
      '<div class="mac-n">' + val + ' / ' + target + ' g</div></div>';
  }
  var h = '<div class="mod"><div class="mod-top"><span class="mod-title">' + dayW + (remain < 0 ? "超出" : "还能吃") + '</span>' + helpBtn("today") + '</div>' +
    '<div class="figure"><span class="n' + (remain < 0 ? " over" : flash) + '">' + Math.abs(remain) + '</span><span class="u">kcal</span>' +
      '<span class="eaten">已吃 <b>' + intake + '</b> / ' + BUILD.kcal_target + '</span></div>' +
    '<div class="bar"><i class="' + (remain < 0 ? "fill-over" : "fill-brass") + '" style="width:' + pct + '%"></i></div>' +
    '<div class="macs">' + macro("蛋白", tot.prot, BUILD.protein_target, true) + macro("碳水", tot.carb, BUILD.carb_target) + macro("脂肪", tot.fat, BUILD.fat_target) + '</div>';
  /* 没记完时按已吃的算会说「一周瘦 1.8 公斤」，误导人：记全了才显示 */
  if (BUILD.tdee != null && intake > 0 && dayComplete(viewDate)) {
    h += '<div class="verdict">每天都这样吃，每周约 <b>' + (intake <= BUILD.tdee ? "−" : "+") + (Math.round(Math.abs(BUILD.tdee - intake) * 7 / 7700 * 100) / 100) + ' kg</b></div>';
  }
  el.innerHTML = h + '</div>';
}
/* AI 记录 / 扫条形码两个键；说话、识别中、没存完的结果也显示在这里（v2.6 起和搜索框、快速记录在同一张卡里） */
export function renderAiMod() {
  var el = document.getElementById("ai-mod"), h;
  document.getElementById("btn-mic").disabled = !!(voiceSt || aiBusy);
  if (voiceSt) {
    var heard = voiceSt.final + voiceSt.interim;
    h = '<div class="voice-row"><span class="rec-dot"></span><span class="k">' + (voiceSt.t0 ? "在听" : "正在打开麦克风…") + '</span>' +
      '<span class="t" id="voice-t">0 秒 / ' + VOICE_MAX_S + '</span></div>' +
      '<div class="note" id="voice-heard">' + (heard ? esc(heard) : "…") + '</div>' +
      '<div class="ai-btns"><button class="btn solid" data-act="voice-stop">说完了</button>' +
      '<button class="btn plain" data-act="voice-cancel">取消</button></div>' +
      '<div class="hint">说吃了什么、大概多少，比如「一碗牛肉面，加了个卤蛋，还有半罐可乐」。浏览器先把话转成文字，再交给 AI 估算。</div>';
  } else if (aiBusy) {
    h = '<div class="ai-btns"><button class="btn" disabled>识别中…</button></div><div class="hint">' + esc(aiBusyMsg) + '</div>';
  } else {
    /* 没填密钥也照样显示按钮（点了带去填密钥）：2026-09-28 换网址后密钥没了，按钮整个藏起来，他以为功能被删了 */
    h = pendingHtml() + '<div class="ai-btns">' +
      '<button class="btn solid" data-act="ai-photo">' + icon("camera") + ' AI 记录</button>' +
      '<button class="btn" data-act="scan-live">' + icon("barcode") + ' 扫条形码</button></div>' +
      (aiReady()
        ? '<div class="hint">一餐、包装、成分表都用「AI 记录」拍，可以多选；先给你核对，确认了才记。</div>'
        : AI.oldKey
          ? '<div class="hint" style="color:var(--over)">原来的 ChatAnywhere 密钥之前被清掉了。点「AI 记录」会带你去「导出」页填密钥（Claude 或 ChatAnywhere 都行）。</div>'
          : '<div class="hint" style="color:var(--over)">还没填 AI 密钥（换了网址或清过浏览器数据后要重新填）。点「AI 记录」会带你去「导出」页填。</div>');
  }
  el.innerHTML = h;
}
export var CHIP_LAST_MIN_KCAL = 25;
/* 快速记录这一块（没在搜索时）：他加的在前，淡色的是自动补的；编辑模式下食物按钮不能记录（防误点），
   下面换成「移除」/「加入」「不要」 */
function quickChipsHtml() {
  var q = quickState(), pins = [], autos, faint = !!q;
  if (q) {
    var u = usageStats();
    pins = q.pins.map(foodById).filter(Boolean);
    /* 通用食物库还没下载完时，他加的通用食物暂时找不到：先占着位置，免得补位多出一个又消失 */
    var held = GENERIC ? pins.length : q.pins.length;
    var need = autoCount({ pins: new Array(held) });
    /* need 为 0 时别传给 rankChips：它把 0 当成没传、按默认取 6 个 */
    autos = need ? rankChips(autoPool(allFoods().concat(eatenGeneric(u)), q), u, FOOD_LIBRARY, need) : [];
  } else {
    autos = chipCandidates(QUICK_N);
  }
  function chip(f, auto) {
    var dp = f.portions.find(function (p) { return p.label === f.default_portion; }) || f.portions[0];
    var cls = "chip" + (auto && faint ? " auto" : "");
    var inner = '<span class="t">' + esc(f.name) + '</span><span class="kc">' + esc(dp.label) + ' · ' + kcalOf(f, dp.grams) + '</span>';
    if (quickEdit) {
      return '<span class="qe"><span class="' + cls + '">' + inner + '</span><span class="qe-acts">' +
        (auto ? '<button data-act="quick-pin" data-food="' + f.id + '">加入</button><button data-act="quick-drop" data-food="' + f.id + '">不要</button>'
              : '<button data-act="quick-drop" data-food="' + f.id + '">移除</button>') + '</span></span>';
    }
    var main = '<button class="' + cls + '" data-act="quick-log" data-food="' + f.id + '">' + inner + '</button>';
    /* 他用厨房秤：上次称的克数和常用份量差得明显时（≥ CHIP_LAST_MIN_KCAL），多给一个点法。
       差几克的不显示——蛋白粉预设 1 勺 30 g、他实际 48 g 这种才值得单独一个按钮 */
    var lg = lastGramsOf(f.id);
    if (lg == null || lg === dp.grams) return main;
    if (Math.abs(kcalOf(f, lg) - kcalOf(f, dp.grams)) < CHIP_LAST_MIN_KCAL) return main;
    return '<span class="chipwrap' + (auto && faint ? " auto" : "") + '">' + main +
      '<button class="chip lastg' + (auto && faint ? " auto" : "") + '" data-act="quick-log-last" data-food="' + f.id + '" data-g="' + lg + '">' +
      '上次 ' + lg + ' g · ' + kcalOf(f, lg) + '</button></span>';
  }
  var chips = pins.map(function (f) { return chip(f, false); }).concat(autos.map(function (f) { return chip(f, true); }));
  var h = '<div class="mod-top q-top"><span class="mod-title">快速记录</span>' + helpBtn("quick") +
    (quickEdit ? "" : '<button class="q-edit" data-act="quick-edit">' + icon("edit") + ' 编辑</button>') + '</div>';
  h += chips.length ? '<div class="chips">' + chips.join("") + '</div>'
    : '<div class="hint">快速记录是空的。点「编辑」→「＋ 添加」，搜到冰箱里有的东西，点右边的「＋ 快速记录」。</div>';
  if (quickEdit) {
    h += '<div class="note">「移除」＝冰箱里没有了，自动补位也不会再把它排回来；淡色的是自动补的，「加入」固定到前面，「不要」就不再出现。' +
      '要加别的：点「添加」搜索，点结果右边的「快速记录」。</div>' +
      '<div class="q-bar"><button class="btn plain" data-act="quick-add">＋ 添加</button><button class="btn solid" data-act="quick-edit">完成</button></div>';
  }
  return h;
}
/* 搜「tesco」能出一百多条：先列最近吃过的十来样，要看全再点 */
export var HITS_FIRST = 12;
var hitLimit = HITS_FIRST;
export function showAllHits() { hitLimit = Infinity; renderQuickBody(); }
export function renderQuickBody() {
  var el = document.getElementById("quick-body");
  var h = "";
  if (searchQuery) {
    var u = usageStats();
    var hits = allFoods().filter(matcher(searchQuery));
    hits.sort(recentCmp(u));   /* 最近吃过的排最上面 */
    var gen = searchGeneric(searchQuery, 12, u);
    h += '<div class="results">';
    /* 输入的是一串 8–14 位数字：多半是手抄的条形码 */
    var qDigits = searchQuery.replace(/\s/g, "");
    if (/^\d{8,14}$/.test(qDigits)) h += '<button class="r-guess" data-act="scan-code" data-code="' + qDigits + '">' + icon("barcode") + ' 按条形码 ' + qDigits + ' 查询</button>';
    /* 搜索框也是描述框（v2.6）：没有存过的就让 AI 估；一样都没搜到时这个键放最上面 */
    var isCode = /^\d{8,14}$/.test(qDigits), none = !hits.length && !gen.length;
    var aiRow = isCode ? "" : '<button class="' + (none ? "btn solid" : "r-guess") + '" data-act="ai-text">' + icon("spark") + ' 让 AI 估算「' + esc(searchQuery.trim()) + '」</button>';
    if (none) h += aiRow;
    hits.slice(0, hitLimit).forEach(function (f) { h += foodRow(f); });
    if (hits.length > hitLimit) h += '<button class="more-btn" data-act="more-hits">还有 ' + (hits.length - hitLimit) + ' 样，全部显示</button>';
    if (gen.length) h += '<div class="mod-title r-sec">通用食物库 · USDA 平均值</div>' + gen.map(foodRow).join("");
    if (!hits.length && !gen.length) h += '<div class="r-none">食物库里没有「' + esc(searchQuery) + '」。</div>';
    h += (none ? "" : aiRow) + '<button class="r-guess" data-act="open-guess">＋ 先记一条估计（' + esc(searchQuery) + '）</button></div>';
  } else {
    h += quickChipsHtml();
  }
  el.innerHTML = h;
}
export function renderTodayBottom() {
  var el = document.getElementById("today-bottom");
  var t = viewDate;
  var dayW = viewingToday() ? "今日" : viewDate.slice(5).replace("-", "/") + " ";
  var entries = entriesOfView();
  var h = "";
  h += '<div class="mod"><div class="mod-title">' + dayW + '流水</div>';
  if (!entries.length) {
    h += '<div class="empty">' + (viewingToday() ? "还没有记录。点上面的「AI 记录」拍一张，或点快速记录里的食物。" :
      "这天没有记录。照样可以点上面的食物补记，时间按现在的钟点算在这一天。") + '</div>';
  } else {
    h += '<div class="ledger">';
    MEAL_ORDER.forEach(function (meal) {
      var group = entries.filter(function (e) { return mealOf(e.ts) === meal; });
      if (!group.length) return;
      var sum = group.reduce(function (a, e) { return a + (e.kcal || 0); }, 0);
      h += '<div class="meal-h"><span class="m">' + meal + '</span><span class="s">' + sum + '</span></div>';
      group.forEach(function (e) {
        var dotCls = e.pending ? "guess" : (e.confidence === "high" ? "hi" : "lo");
        var nm = entryName(e) + (e.food_id ? "" : "（估）");
        var q = e.pending
          ? "待入库" + (e.amount_note && e.amount_note !== "全部" ? " · " + esc(e.amount_note) : "")
          : esc(e.portion || (e.grams + " g"));
        h += '<button class="item' + (e.id === flashId ? " flash" : "") + '" data-act="edit-entry" data-id="' + e.id + '">' +
          '<i class="dot ' + dotCls + '"></i><span class="nm"><span class="t">' + esc(nm) + '</span>' +
          '<span class="q">' + q + '</span></span><span class="kc">' + (e.kcal || 0) + '</span></button>';
      });
    });
    h += '</div>';
  }
  /* 「记全了」放在流水下面：核对完当天的记录，顺手就打开（v2.8 从单独一张卡挪过来） */
  var comp = dayComplete(t);
  var compLabel = (viewingToday() ? "今天" : dayLabel(t)) + "记全了";
  h += '<div class="switchrow" id="complete-mod"><div><div class="k">' + compLabel + '</div>' +
    '<div class="hint">打开的日子才拿来算消耗量</div></div>' +
    '<button class="sw" role="switch" aria-checked="' + comp + '" data-act="toggle-complete" aria-label="' + compLabel + '"></button></div></div>';
  h += renderWeekMod(todayStr());

  var tr = trainingOfView(), sel = tr ? tr.types : [], estK = 0, estM = 0;
  h += '<div class="mod"><div class="mod-top"><span class="mod-title">' + dayW + '训练</span>' + helpBtn("training") + '</div><div class="tchips">';
  TRAINING_PRESETS.forEach(function (p) {
    var on = sel.indexOf(p.type) >= 0;
    if (on) { estK += trainingKcal(tr, p.type); estM += trainingMin(tr, p.type); }
    h += '<button class="tchip" data-act="toggle-training" data-type="' + p.type + '" aria-pressed="' + on + '">' + p.label + '</button>';
  });
  h += '</div>';
  TRAINING_PRESETS.forEach(function (p) {
    if (sel.indexOf(p.type) < 0) return;
    var m = trainingMin(tr, p.type);
    h += '<div class="trow"><span class="tl">' + p.label + '</span>' +
      '<input type="range" min="10" max="180" step="5" value="' + m + '" data-tmin="' + p.type + '" aria-label="' + p.label + '时长">' +
      '<span class="tv" id="tv-' + p.type + '">' + m + '分·' + trainingKcal(tr, p.type) + '</span></div>';
  });
  if (estM > 0) h += '<div class="rowline" style="margin-top:9px"><span class="k">估算消耗</span><span class="v" id="t-est">约 ' + estK + ' kcal · ' + estM + ' 分钟</span></div>';
  el.innerHTML = h + '</div>';
}
export function renderToday() {
  renderBanner();
  renderTodayTop();
  renderQuickBody();
  renderAiMod();
  renderTodayBottom();
  syncTopbar();
  setFlash(null);
}
/* 搜索：输入框常驻不重建，避免打断 iOS 中文输入法的组字过程 */
export var composing = false;
elSearch.addEventListener("compositionstart", function () { composing = true; });
elSearch.addEventListener("compositionend", function () {
  composing = false;
  searchQuery = elSearch.value;
  hitLimit = HITS_FIRST;
  elClear.style.display = searchQuery ? "" : "none";
  renderQuickBody();
});
elSearch.addEventListener("input", function () {
  if (composing) return;
  searchQuery = elSearch.value;
  hitLimit = HITS_FIRST;
  elClear.style.display = searchQuery ? "" : "none";
  renderQuickBody();
});
elClear.addEventListener("click", function () { clearSearch(); renderQuickBody(); });
/* 键盘上的「搜索」键：收起键盘看结果（不直接调用 AI，要花钱的事由他自己点） */
elSearch.addEventListener("keydown", function (ev) { if (ev.key === "Enter" && !ev.isComposing) elSearch.blur(); });
/* 点进搜索框：把它顶到屏幕上方，结果不被键盘挡住 */
elSearch.addEventListener("focus", function () {
  setTimeout(function () { if (document.activeElement === elSearch) document.getElementById("search-row").scrollIntoView({ block: "start", behavior: "smooth" }); }, 250);
});
document.getElementById("btn-mic").innerHTML = icon("mic");
