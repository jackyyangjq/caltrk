import { MAX_G, MAX_KCAL, MAX_NAME, dayLabel, esc, kcalOf, newId, protOf, todayStr } from "./lib/util.js";
import { entryTs, setFlash, viewDate } from "./state.js";
import { icon } from "./icons.js";
import { aiReady } from "./ai.js";
import { storedWeb, webBox } from "./official.js";
import { DB, K, entryName, foodById, USER_FOODS, lastGramsOf, persist, rawName } from "./store.js";
import { clearSearch, quickToggleBtn, renderToday } from "./views/today.js";


/* ── 弹出面板 ───────────────────────────────────────────── */
export var elBackdrop = document.getElementById("backdrop");
export var elSheet = document.getElementById("sheet");
export var sheetClearTimer = null;
export function vvFit() {
  if (!window.visualViewport) return;
  var lift = Math.max(0, window.innerHeight - window.visualViewport.height - window.visualViewport.offsetTop);
  elSheet.style.marginBottom = lift ? lift + "px" : "";
  /* 键盘占掉下半屏时面板在剩下的高度里滚动，输入框不会被顶出屏幕上方（v2.8） */
  elSheet.style.maxHeight = lift ? window.visualViewport.height + "px" : "";
  var a = document.activeElement;
  if (lift && a && elSheet.contains(a)) a.scrollIntoView({ block: "nearest" });   /* 面板变矮后，正在填的那格滚进视野 */
}
/* 这个面板里记的东西算在哪个时刻：AI 结果隔了一阵才存，要记回拍照那天（null = 现在） */
var sheetTs = null;
export function sheetTime() { return sheetTs; }
/* 不是记到「今天、也正是现在看着的这天」时，说清楚会记到哪天。
   move：AI 结果面板用。翻到另一天再「接着弄」（零点过了补昨晚的宵夜），给一个改记到那天的链接 */
export function tsNote(ts, move) {
  var d = ts ? ts.slice(0, 10) : null;
  return d && (d !== todayStr() || d !== viewDate) ? '<div class="note ts-note">记到 <b>' + dayLabel(d) + " " + ts.slice(11, 16) + '</b>（拍照或描述的那时）' +
    (move && d !== viewDate ? ' <button class="lnk" data-act="draft-day" data-date="' + viewDate + '">改记到 ' + dayLabel(viewDate) + '</button>' : '') + '</div>' : "";
}
export function openSheet(html) {
  sheetTs = null;
  if (sheetClearTimer) { clearTimeout(sheetClearTimer); sheetClearTimer = null; }
  elSheet.innerHTML = html;
  elBackdrop.classList.add("on");
  if (window.visualViewport) window.visualViewport.addEventListener("resize", vvFit);
}
export function closeSheet() {
  elBackdrop.classList.remove("on");
  if (window.visualViewport) window.visualViewport.removeEventListener("resize", vvFit);
  elSheet.style.marginBottom = ""; elSheet.style.maxHeight = "";
  sheetTs = null;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  sheetClearTimer = setTimeout(function () {
    if (!elBackdrop.classList.contains("on")) elSheet.innerHTML = "";
    sheetClearTimer = null;
  }, reduce ? 0 : 300);
}
elBackdrop.addEventListener("click", function (ev) { if (ev.target === elBackdrop) closeSheet(); });

/* 份量面板：预设份量 + 「上次克数」+ 内联克数输入（厨房秤主路径），单层无跳转。
   fromPhoto：「AI 记录」的照片里认出了存过的条形码，直接开这条、没调用 AI；值是照片张数，给一个让 AI 重认的退路。
   ts：记到哪个时刻（AI 结果隔了一阵才存时用），不给就是现在 */
export function openPortionSheet(foodId, replaceId, fromPhoto, ts) {
  var f = foodById(foodId);
  if (!f) return;
  var meta = "每 100 g：" + f.per_100g.kcal + " kcal · 蛋白 " + f.per_100g.protein +
             " · 脂肪 " + f.per_100g.fat + " · 碳水 " + f.per_100g.carb;
  var rows = f.portions.map(function (p, i) {
    var hi = (p.label === f.default_portion) ? " hi" : "";
    return '<button class="p' + hi + '" data-act="pick-portion" data-i="' + i + '">' +
      '<span class="l">' + esc(p.label) + '</span>' +
      '<span class="g">' + p.grams + ' g · ' + kcalOf(f, p.grams) + ' kcal</span></button>';
  });
  var lastG = lastGramsOf(f.id);
  var isPreset = lastG != null && f.portions.some(function (p) { return p.grams === lastG; });
  if (lastG != null && !isPreset) {
    rows.push('<button class="p" data-act="pick-grams" data-g="' + lastG + '">' +
      '<span class="l">上次 · ' + lastG + ' g</span>' +
      '<span class="g">' + kcalOf(f, lastG) + ' kcal</span></button>');
  }
  openSheet(
    '<div class="sheet-h"><div class="nm-row" id="nm-row"><div class="nm">' + esc(f.name) + '</div><button class="nm-edit" data-act="rename-open" aria-label="改名字">' + icon("edit") + '</button></div><div class="meta">' + meta + '</div></div>' +
    '<div class="sheet-b" data-food="' + f.id + '" data-replace="' + (replaceId || "") + '">' +
      (fromPhoto > 1 ? '<div class="note">' + fromPhoto + ' 张照片里认出一样你存过的东西，只打开了它，没有调用 AI。</div>' +
        '<button class="btn" data-act="ai-force">还有别的东西，或者数不对：让 AI 认全部照片</button>'
        : fromPhoto ? '<div class="note">照片里的条形码是你存过的这样东西，直接打开了，没有调用 AI。<button class="lnk" data-act="ai-force">不是它、数不对，或者还有别的：让 AI 认</button></div>' : '') +
      tsNote(ts) +
      '<div class="mod-title">选份量</div>' +
      '<div class="portions">' + rows.join("") + '</div>' +
      '<div class="field"><label>或输克数（厨房秤读数）</label>' +
      '<input id="in-grams" type="number" inputmode="decimal" min="1" max="' + MAX_G + '" placeholder="g"></div>' +
      '<div class="note" id="grams-preview" style="display:none"></div>' +
      '<button class="btn solid" id="btn-grams" data-act="confirm-grams" style="display:none">按克数记录</button>' +
      (f.fix_why ? '<div class="note">✎ 已修正：' + esc(f.fix_why) + '</div>' : '') +
      (entryFixNote(replaceId)) +
      (f.note ? '<div class="note">' + esc(f.note) + '</div>' : '') +
      webBox(storedWeb(f.id), f.id) +
      quickToggleBtn(f.id, true) +
      /* 去超市官网核对（v2.9）：通用食物不是哪一家的商品，不用查 */
      (f.src === "generic" || storedWeb(f.id) ? '' : '<button class="btn plain" data-act="web-again" data-ctx="' + f.id + '">' + (aiReady() ? '数不对？去超市官网核对' : '去超市官网核对（要先填 AI 密钥）') + '</button>') +
      /* 删除我的食物：从食物库那一页挪到这里（v2.8），改旧记录时不出现，免得和「删除这条记录」混 */
      (!replaceId && USER_FOODS.some(function (x) { return x.id === f.id; }) ? '<button class="btn danger" data-act="del-userfood" data-food="' + f.id + '">从我的食物里删除</button>' : '') +
      (replaceId ? '<button class="btn danger" data-act="delete-entry">删除这条记录</button>' : '') +
    '</div>');
  sheetTs = ts || null;
  var gi = document.getElementById("in-grams");
  gi.addEventListener("input", function () {
    var g = parseFloat(gi.value);
    var ok = g > 0 && g <= MAX_G;
    gi.classList.toggle("bad", !!gi.value && !ok);
    document.getElementById("grams-preview").style.display = ok ? "" : "none";
    document.getElementById("btn-grams").style.display = ok ? "" : "none";
    if (ok) document.getElementById("grams-preview").textContent =
      "= " + kcalOf(f, g) + " kcal · 蛋白 " + protOf(f, g) + " g";
  });
}
export function entryFixNote(id) {
  var e = id ? DB.log.find(function (x) { return x.id === id; }) : null;
  return (e && e.fix_why) ? '<div class="note">✎ 这条记录已更正：' + esc(e.fix_why) + '</div>' : '';
}
/* 库里已下架/改名的历史条目：只允许删除，不能编辑 */
export function openOrphanSheet(entry, id) {
  openSheet(
    '<div class="sheet-h"><div class="nm">' + esc(entryName(entry)) + '</div>' +
    '<div class="meta">' + (entry.kcal || 0) + ' kcal · ' +
    (entry.ai ? 'AI 估算条目：要改数值请删除后重新估算' : '该食物已不在当前食物库中，只能删除') + '</div></div>' +
    '<div class="sheet-b" data-replace="' + id + '">' +
      '<button class="btn danger" data-act="delete-entry">删除这条记录</button>' +
    '</div>');
}

export function buildEntry(f, portionLabel, grams, ts) {
  return {
    id: newId(),
    ts: ts || entryTs(), food_id: f.id, name: f.name, portion: portionLabel,
    grams: grams, kcal: kcalOf(f, grams), protein: protOf(f, grams),
    fat: Math.round(f.per_100g.fat * grams / 100 * 10) / 10,
    carb: Math.round(f.per_100g.carb * grams / 100 * 10) / 10,
    confidence: f.confidence, pending: false
  };
}

export function addEntry(foodId, portionLabel, grams, replaceId, ts) {
  var f = foodById(foodId);
  if (!f || !(grams > 0) || grams > MAX_G) return null;
  var entry = buildEntry(f, portionLabel, grams, ts || sheetTs);
  if (replaceId) {
    var idx = DB.log.findIndex(function (e) { return e.id === replaceId; });
    if (idx >= 0) {
      entry.ts = DB.log[idx].ts;
      /* 改过的记录换了新 id，记下原来的：导入改之前的备份时，不把旧的那条又加回来（否则记重） */
      entry.was = (DB.log[idx].was || []).concat(replaceId);
      DB.log[idx] = entry;
    }
    else DB.log.push(entry);
  } else {
    DB.log.push(entry);
  }
  setFlash(entry.id);
  persist(K.log, DB.log);
  clearSearch();
  closeSheet();
  renderToday();
  return entry;
}
/* 占位条目：新食物当场估计（设计 §4.3/§5.3），amount_note 记吃了多少，供照片精确回算 */
export var AMOUNTS = ["全部", "一半", "三分之一", "三分之二"];
export var guessAmount = "全部";
export function setGuessAmount(v) { guessAmount = v; }
export function openGuessSheet(prefill, editId) {
  var old = editId ? DB.log.find(function (e) { return e.id === editId; }) : null;
  guessAmount = (old && old.amount_note) ? old.amount_note : "全部";
  var amountBtns = AMOUNTS.map(function (a) {
    return '<button data-act="pick-amount" data-a="' + a + '" aria-pressed="' + (a === guessAmount) + '">' + a + '</button>';
  }).join("");
  openSheet(
    '<div class="sheet-h"><div class="nm">' + (editId ? "修改估计条目" : "先记一条估计") + '</div>' +
    '<div class="meta">拍下外包装＋营养成分表存进「待入库」，之后按照片精确回算</div></div>' +
    '<div class="sheet-b" data-replace="' + (editId || "") + '">' +
      '<div class="field"><label>名称</label>' +
      '<input id="in-gname" type="text" placeholder="例：Tesco Pasta Salad" value="' + esc(old ? rawName(old.name_raw) : prefill) + '"></div>' +
      '<div class="field"><label>吃了多少</label>' +
      '<div class="seg c4" id="amount-seg">' + amountBtns + '</div></div>' +
      '<div class="field"><label>估计热量（你吃掉的部分，kcal）</label>' +
      '<input id="in-gkcal" type="number" inputmode="numeric" min="1" max="' + MAX_KCAL + '" value="' + (old && old.kcal ? old.kcal : "") + '"></div>' +
      '<button class="btn solid" data-act="confirm-guess">' + (editId ? "保存修改" : "记录") + '</button>' +
      (editId ? '<button class="btn danger" data-act="delete-entry">删除这条记录</button>' : '') +
    '</div>');
  document.getElementById(editId ? "in-gkcal" : "in-gname").focus();
}
export function confirmGuess(editId) {
  var nameEl = document.getElementById("in-gname");
  var kcalEl = document.getElementById("in-gkcal");
  if (!nameEl || !kcalEl) return;
  var name = nameEl.value.trim();
  var kcal = parseInt(kcalEl.value, 10);
  if (!name || !(kcal > 0) || kcal > MAX_KCAL) {
    if (kcal > MAX_KCAL) kcalEl.classList.add("bad");
    return;
  }
  if (editId) {
    var idx = DB.log.findIndex(function (e) { return e.id === editId; });
    if (idx >= 0) {
      /* 名字没动就不写：框里显示的是英文名，写回去会盖掉他原来写的 */
      if (name !== rawName(DB.log[idx].name_raw)) DB.log[idx].name_raw = name;
      DB.log[idx].kcal = kcal; DB.log[idx].amount_note = guessAmount;
      setFlash(editId);
    }
  } else {
    var entry = {
      id: newId(),
      ts: entryTs(), food_id: null, name_raw: name, grams: null,
      kcal: kcal, protein: null, confidence: "guess", pending: true,
      amount_note: guessAmount
    };
    DB.log.push(entry);
    setFlash(entry.id);
  }
  persist(K.log, DB.log);
  clearSearch();
  closeSheet();
  renderToday();
}
export function deleteEntry(id) {
  DB.log = DB.log.filter(function (e) { return e.id !== id; });
  persist(K.log, DB.log);
  closeSheet();
  renderToday();
}

/* ── 一键记录的撤销条 ───────────────────────────────────── */
export var toastEl = null, toastTimer = null;
export function dismissToast() {
  if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
  if (toastEl && toastEl.parentNode) toastEl.parentNode.removeChild(toastEl);
  toastEl = null;
}
/* 记到的不是正看着的那天，就在提示里写明日期 */
function toDay(e) { var d = e.ts.slice(0, 10); return d === viewDate ? "已记" : "已记到 " + dayLabel(d); }
export function showUndoToast(entry) {
  dismissToast();
  toastEl = document.createElement("div");
  toastEl.className = "toast";
  toastEl.innerHTML =
    '<span class="msg"><span class="t">' + toDay(entry) + '：' + esc(entry.name) + '</span><b>' + entry.kcal + '</b> kcal</span>' +
    '<button data-toast="undo">撤销</button>' +
    '<button data-toast="edit">改份量</button>';
  toastEl.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-toast]");
    if (!b) return;
    var kind = b.getAttribute("data-toast");
    if (kind === "undo") { deleteEntry(entry.id); }
    else if (kind === "edit") { openPortionSheet(entry.food_id, entry.id); }
    dismissToast();
  });
  document.body.appendChild(toastEl);
  toastTimer = setTimeout(dismissToast, 6000);
}
/* 一条提示（不打断操作）：msg 可带一个按钮 action = { label, run }，几秒后自己消失 */
export function showInfoToast(msg, action, ms) {
  dismissToast();
  toastEl = document.createElement("div");
  toastEl.className = "toast info";
  toastEl.innerHTML = '<span class="msg">' + esc(msg) + '</span>' +
    (action ? '<button data-toast="act">' + esc(action.label) + '</button>' : '') + '<button data-toast="x" aria-label="关闭">✕</button>';
  toastEl.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-toast]");
    if (!b) return;
    var kind = b.getAttribute("data-toast");
    dismissToast();
    if (kind === "act" && action) action.run();
  });
  document.body.appendChild(toastEl);
  toastTimer = setTimeout(dismissToast, ms || 7000);
}
/* ── 相册打不开（v2.5.1）──────────────────────────────────
   「Unable to Load Photos / 无法载入照片」是 iPhone 系统的照片选择器自己报的：它在网页之外运行，
   出错时一张照片都没交给网页，网页也收不到错误，只会收到一个「取消」。所以网页修不了它，
   能做的是：选择器空手关掉时提示一句，点开告诉他马上能用的办法（同一个菜单里的「拍照」「选取文件」）
   和让相册恢复的步骤。真的只是点了取消也会看到这句提示，所以不用弹窗、几秒后自己消失。 */
export function showPickerHelp() {
  showInfoToast("没选到照片", { label: "相册打不开？", run: openPickerHelpSheet }, 6000);
}
export function openPickerHelpSheet() {
  openSheet(
    '<div class="sheet-h"><div class="nm">相册打不开（Unable to Load Photos）怎么办</div>' +
    '<div class="meta">这是 iPhone 系统的照片选择器报的错，网页收不到照片，也没法替你修好它</div></div>' +
    '<div class="sheet-b">' +
      '<div class="mod-title">现在就能用</div>' +
      '<div class="note">再点一次按钮，在弹出的菜单里选「拍照」直接拍，或者选「选取文件」从「文件」App 里挑（相册里的照片可以先存到「文件」）。</div>' +
      '<div class="mod-title" style="padding-top:10px">让相册恢复（按顺序试）</div>' +
      '<div class="note">1. 重启 iPhone。<br>2. 关掉低电量模式和低数据模式，连上信号好的网络。<br>' +
      '3. 设置 → 照片：改成「下载并保留原片」，或者等 iCloud 照片同步完。<br>4. 腾出几 GB 存储空间。<br>5. 更新到最新的 iOS。</div>' +
      '<div class="note">如果备忘录、邮件里插入照片也报同样的错，就是手机这边的问题，和这个应用无关。</div>' +
      '<button class="btn plain" data-act="close-sheet" style="margin-top:8px">知道了</button>' +
    '</div>');
}
/* 多条一起记（AI 估餐）的撤销条：一键全撤 */
export function showUndoToastMulti(entries, label) {
  dismissToast();
  var sum = entries.reduce(function (a, e) { return a + (e.kcal || 0); }, 0);
  toastEl = document.createElement("div");
  toastEl.className = "toast";
  toastEl.innerHTML = '<span class="msg"><span class="t">' + toDay(entries[0]) + ' ' + esc(label) + '（' + entries.length + ' 项）</span><b>' + sum + '</b> kcal</span>' +
    '<button data-toast="undo">撤销</button>';
  toastEl.addEventListener("click", function (ev) {
    if (!ev.target.closest("[data-toast]")) return;
    var ids = entries.map(function (e) { return e.id; });
    DB.log = DB.log.filter(function (e) { return ids.indexOf(e.id) < 0; });
    persist(K.log, DB.log);
    renderToday();
    dismissToast();
  });
  document.body.appendChild(toastEl);
  toastTimer = setTimeout(dismissToast, 6000);
}
/* AI 估算条目：改克数按每 100 g 密度重算（老条目没存密度就从总量反推） */
export function aiEntryPer100(e) {
  if (e.per_100g) return e.per_100g;
  var f = e.grams > 0 ? 100 / e.grams : 1;
  return { kcal: (e.kcal || 0) * f, protein: (e.protein || 0) * f, fat: (e.fat || 0) * f, carb: (e.carb || 0) * f };
}
export function openAiEntrySheet(e, id) {
  var per = aiEntryPer100(e);
  openSheet(
    '<div class="sheet-h"><div class="nm">' + esc(rawName(e.name_raw || "AI 估算")) + '</div>' +
    '<div class="meta">AI 估算条目 · 每 100 g 约 ' + Math.round(per.kcal) + ' kcal</div></div>' +
    '<div class="sheet-b" data-replace="' + id + '">' +
      '<div class="field"><label>名称</label><input id="in-ai-name" type="text" maxlength="' + MAX_NAME + '" value="' + esc(rawName(e.name_raw || "")) + '"></div>' +
      '<div class="field"><label>克数</label><input id="in-ai-g" type="number" inputmode="decimal" min="1" max="' + MAX_G + '" value="' + (e.grams || "") + '"></div>' +
      '<div class="note" id="ai-g-preview">= ' + (e.kcal || 0) + ' kcal</div>' +
      '<button class="btn solid" data-act="ai-entry-save">更新</button>' +
      entryFixNote(id) +
      '<button class="btn danger" data-act="delete-entry">删除这条记录</button>' +
    '</div>');
  var gi = document.getElementById("in-ai-g");
  gi.addEventListener("input", function () {
    var g = parseFloat(gi.value);
    var ok = g > 0 && g <= MAX_G;
    gi.classList.toggle("bad", !!gi.value && !ok);
    document.getElementById("ai-g-preview").textContent = ok ? "= " + Math.round(per.kcal * g / 100) + " kcal" : "";
  });
}
