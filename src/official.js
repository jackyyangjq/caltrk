import { AI_EFFORT, AI_MODEL, Anthropic, aiReady, aiRequest, caRequest, routed } from "./ai.js";
import { CA_SEARCH_MODEL } from "./lib/chatanywhere.js";
import { K4, atwaterWarn, judgeWeb, restate, webNums } from "./lib/checks.js";
import { aiErrText } from "./lib/claude.js";
import { OFF_FIELDS, completePer, offToSpec, webParse } from "./lib/parse.js";
import { esc, todayStr } from "./lib/util.js";
import { elSheet, openPortionSheet, sheetTime, showInfoToast } from "./sheets.js";
import { USER_FOODS, foodById, recalcEntries, setWebCheck, webCheckOf } from "./store.js";
import { activeTab } from "./main.js";
import { renderLibrary } from "./views/library.js";
import { renderToday } from "./views/today.js";

/* ── 去超市官网核对（v2.9，用户要求：「有些食品的营养成分表可能不对，让 AI 去超市官网查一下，然后核对」）────
   什么时候查：拍包装、扫到没存过的条形码时自动查；存过的食物在它的面板里点一下查。
   结果面板先出来，这边在后台查，查完更新那一块；他先存了、先记了也没关系，查完再改过来并提示。
   查法：让 Claude 用服务端的联网搜索找超市或品牌官网（每次搜索约 1 美分），有条形码时顺便看 Open Food Facts。
   官网没有同款也要给一个同类产品的估算，不只说「没查到」。怎么判断、换不换：lib/checks.js judgeWeb。
   这一步不用结构化输出：搜索结果会带引用，接口不允许两者同时用；回复由 webParse 从文字里抠出 JSON。
   一次核对的结果（存过的食物放在 settings.web[食物 id]，随导出带出）：
     { st, lv, url, host, name, off: 网页上的四个数, base: 核对前的, now: 核对后的, on: 现在用的是不是 now, fields, why, err, from, d,
       est: base 里哪几个是估的, bad: 自相矛盾又没查到同款, inside: 食物存的时候就已经是 now 了（用回原来的要靠 base 盖回去，store.js webbed） } */
export var AI_WEB_TIMEOUT_MS = 120000;   /* 要搜、要读网页，给长一点 */
export var AI_WEB_TOOLS = [{ type: "web_search_20260209", name: "web_search", max_uses: 4,
                             user_location: { type: "approximate", country: "GB", timezone: "Europe/London" } }];
export var AI_SYS_WEB = "你是营养数据查找员。用户给出一样包装食品（多数在英国买的），你上网找它的营养成分表，用来核对他手上的数。" +
  "先搜超市和品牌自己的官网：tesco.com、sainsburys.co.uk、ocado.com（M&S 的食品多在这里）、marksandspencer.com、boots.com、waitrose.com、asda.com、morrisons.com、aldi.co.uk、lidl.co.uk、coop.co.uk，或品牌官网；" +
  "自有品牌先搜它自己的超市；亚洲食品搜品牌官网或卖它的大型网店。官网没有，再看 Open Food Facts 这类数据库。" +
  "查完只输出一个 JSON 对象，不要任何其他文字、不要代码块标记。格式：" +
  '{"level":"official 或 database 或 estimate 或 unknown","matched_name":"网页上的商品名","per_100g":{"kcal":0,"protein":0,"fat":0,"carb":0,"fiber":0},' +
  '"pack_grams":整包克数或null,"portion_grams":网页上一份的克数或null,"source":"网址"}。' +
  "level 的意思：official = 在超市或品牌官网查到同一款；database = 只在别的数据库或网店查到同一款；" +
  "estimate = 哪里都没有同一款，按最接近的同类产品估四个数（source 写 null，matched_name 写你参考的那类东西的英文名）；" +
  "unknown = 只给了条形码、又查不到是什么商品（这时 per_100g 写 null，不要猜）。" +
  "规则：同一款指品牌、品名、口味都一样，规格不同可以；口味或做法不同就不算同一款，只能用来估。" +
  "per_100g 只取「每100克」那一列，网页上常有「每份」「每半包」的列并排放着，不要取错；脂肪取总脂肪、碳水取总碳水；只有千焦时除以4.184换成千卡。" +
  "网页上没写的数写 null，不要补编；用户给的名字可能有错字，以网页为准。";

/* 条形码 → Open Food Facts（免费、快）。查不到、超时都给 null */
export function webFromBarcode(code) {
  if (!code) return Promise.resolve(null);
  var url = "https://world.openfoodfacts.org/";
  return Promise.race([
    fetch(url + "api/v2/product/" + code + ".json?fields=" + OFF_FIELDS).then(function (r) { return r.ok ? r.json() : null; }),
    new Promise(function (ok) { setTimeout(function () { ok(null); }, 10000); })
  ]).then(function (j) {
    var sp = j && j.status === 1 && j.product ? offToSpec(j.product, code) : null, c = sp && completePer(sp.per_100g, sp.extra.alcohol);
    if (!c) return null;
    return { level: "database", per_100g: c.per, miss: c.miss, fiber: sp.extra.fiber || 0, name: sp.name, url: url + "product/" + code, host: "openfoodfacts.org",
             portions: sp.portions, default_portion: sp.default_portion };
  }).catch(function () { return null; });
}
/* 联网搜索。via：这次识别实际用的哪家；识别已经落到 ChatAnywhere（选了它，或 Claude 没额度自动切过去）
   就直接用 ChatAnywhere 的联网搜索模型，不再先试一次 Claude。
   不把手上的热量告诉它：要的是一份独立查来的数，免得它照抄 */
function webFromSearch(q, via) {
  var text = [q.search || q.name ? "商品：" + (q.search || q.name) : "", q.name && q.search ? "名称：" + q.name : "", q.zh ? "中文名：" + q.zh : "",
    q.pack_grams ? "规格：" + q.pack_grams + "g" : "", q.was ? "照片上原来认出的（可能认错了，以上面的名字为准）：" + q.was : "", q.barcode ? "条形码：" + q.barcode : ""].filter(Boolean).join("\n");
  function viaCA() { return caRequest(CA_SEARCH_MODEL, AI_SYS_WEB, text, AI_WEB_TIMEOUT_MS); }
  return (via === "ca" ? viaCA() : routed(function () {
    return aiRequest(AI_MODEL, AI_SYS_WEB, text, { tools: AI_WEB_TOOLS, effort: AI_EFFORT.web, timeout: AI_WEB_TIMEOUT_MS, retry: false });
  }, viaCA).then(function (res) { return res.txt; })).then(webParse);
}
/* q：{ name, zh, search, pack_grams, barcode, skipOff: 不看 Open Food Facts }
   返回 { w: 最可信的那份（官网 > 按条形码查到的 > 别的数据库 > 估算）或 null, off: 条形码查到的那份, err } */
export function webLookup(q, via) {
  var off = null, err = null;
  return (q.skipOff ? Promise.resolve(null) : webFromBarcode(q.barcode)).then(function (o) {
    off = o;
    if (off && !q.name) q = Object.assign({}, q, { name: off.name });
    if (!aiReady() || !(q.name || q.search || q.barcode)) return null;
    var t0 = performance.now();
    return webFromSearch(q, via).catch(function (e) { err = aiErrText(e, Math.round((performance.now() - t0) / 1000), Anthropic); return null; });
  }).then(function (w) { return { w: off && !(w && w.level === "official") ? off : w, off: off, err: err }; });
}
/* 拿查到的和手上的比。per 手上的四个数；o 见 judgeWeb，另有 from: 手上的数是哪来的 */
export function webJudge(per, r, o) {
  var w = r.w, base = {}, est = o.unread || [];
  K4.forEach(function (k) { base[k] = per[k]; });
  var j = judgeWeb(base, w, o);
  return { st: j.state, lv: w ? w.level : null, url: w ? w.url : "", host: w ? w.host : "", name: w ? w.name : "", off: w ? webNums(w, base) : null, miss: w ? w.miss : [],
           base: base, now: j.per, on: j.fields.length > 0, fields: j.fields, why: j.why, err: r.err, from: o.typed ? "你填的数" : o.from || "标签上的数", d: todayStr(),
           est: est, bad: j.state === "unverified" && !!atwaterWarn(base, "", o.extra) };
}
/* 现在用的这套数里，哪几个是估的（标签和网页上都没有） */
export function webEst(w) {
  var est = w.est || [];
  return !w.on ? est : w.lv === "estimate" ? (w.picked ? K4.slice() : est) : est.filter(function (k) { return w.fields.indexOf(k) < 0; });
}

/* ── 面板里的那一块 ── */
var NM = { kcal: "热量", protein: "蛋白", fat: "脂肪", carb: "碳水" };
function names(ks) { return ks.map(function (k) { return NM[k]; }).join("、"); }
function nums(p, miss) {
  return K4.filter(function (k) { return !miss || miss.indexOf(k) < 0; }).map(function (k) { return k === "kcal" ? p.kcal + " kcal" : NM[k] + " " + p[k]; }).join(" · ");
}
function siteWord(w) { return w.lv === "official" ? "官网" : "网上数据库"; }
/* ctx：按钮管的是谁——"draft"（拍的）、"scan"（扫的），或者存过的食物的 id */
export function webHtml(w, ctx) {
  if (!w) return "";
  function btn(act, label) { return ' <button class="lnk" data-act="' + act + '" data-ctx="' + esc(ctx) + '">' + label + '</button>'; }
  var src = siteWord(w), link = w.url ? '（<a href="' + esc(w.url) + '" target="_blank" rel="noopener">' + esc(w.host) + '</a>）' : "";
  var again = btn("web-again", "再查一次"), cls = "", t;
  if (w.st === "busy") t = '<i class="spin"></i>正在去超市官网核对，一般一分钟内。不用等，可以先记。';
  else if (w.st === "same") {
    var no = w.miss || [], cmp = K4.filter(function (k) { return no.indexOf(k) < 0 && (w.est || []).indexOf(k) < 0; });
    cls = " ok"; t = "✓ " + (no.length ? names(cmp) : "") + "和" + src + "一致" + link + (no.length ? "，" + src + "没写" + names(no) : "");
  }
  else if (w.st === "filled") { cls = " ok"; t = "✓ 没看清的" + names(w.fields) + "，用" + src + "的数补上了" + link; }
  else if (w.st === "used" || w.st === "diff") {
    if (w.on && w.st === "diff" && w.fields.length < 4 && !w.picked) t = "没看清的" + names(w.fields) + "用" + src + "的数补上了，其余和" + src + "不一样。" + src + "：" + nums(w.off, w.miss) + link + "。" + btn("web-use", "全部换成" + src + "的");
    else if (w.on) { cls = " ok"; t = "已换成" + src + "的数" + link + (w.why ? "：" + esc(w.why) : "") + "。原来是 " + nums(w.base) + "。" + btn("web-back", "用回原来的"); }
    else { cls = " diff"; t = "和" + src + "不一样。" + src + "每 100 g：<b>" + nums(w.off, w.miss) + "</b>" + link + "。" + (w.why ? esc(w.why) + "。" : "现在用的是" + esc(w.from) + "。") + btn("web-use", "换成" + src + "的"); }
  }
  else if (w.st === "est") t = "官网没查到同款，" + names(w.fields) + "是按同类产品估的，可以改。" + (w.picked ? btn("web-back", "用回原来的") : "");
  else if (w.st === "unverified") t = "官网没查到同款，先用现在的数。同类产品每 100 g 大约 " + w.off.kcal + " kcal。" + (w.bad ? "现在的数自己对不上：" + btn("web-use", "换成估的") : "") + again;
  else t = "这次没查成" + (w.err ? "（" + esc(w.err) + "）" : "") + "，先用现在的数。" + again;
  /* 换过以后，以前按旧数记的那几条要不要一起改，由他点（放在这里而不用提示条：提示条会被面板挡住） */
  var n = w.past ? recalcEntries(ctx, true) : 0;
  if (n) t += '<br>以前记的 ' + n + ' 条还是按旧的数算的。' + btn("web-past", "这 " + n + " 条也改");
  return '<div class="webrow' + cls + '" data-st="' + w.st + '">' + t + '</div>';
}
export function webBox(w, ctx) { return '<div id="web-box" data-ctx="' + esc(ctx) + '">' + webHtml(w, ctx) + '</div>'; }
/* 只更新自己那一样东西的面板：查完的时候开着的可能已经是别的食物了 */
export function webRefresh(w, ctx) { var b = document.getElementById("web-box"); if (b && b.getAttribute("data-ctx") === ctx) b.innerHTML = webHtml(w, ctx); }
/* 存进食物备注的一句 */
export function webNote(w) {
  if (!w || w.st === "busy" || w.st === "none") return "";
  var at = siteWord(w) + (w.host ? "（" + w.host + "）" : "");
  return w.st === "same" ? ((w.miss || []).length ? "热量" : "") + "和" + at + "一致" : w.st === "est" ? "官网没查到同款，" + names(w.fields) + "按同类产品估" : w.st === "unverified" ? "官网没查到同款"
    : w.on ? names(w.fields) + "用" + at + "的数" + (w.fields.length === 4 ? "，原来 " + nums(w.base) : "") : "和" + at + "不一样，" + at + " " + nums(w.off, w.miss);
}
/* 换成官网的 / 用回原来的：改 w，返回现在该用的四个数 */
export function webSwitch(w, on) {
  if (on) {
    w.now = Object.assign({}, w.base);
    w.fields = K4.filter(function (k) { return w.lv === "estimate" || (w.miss || []).indexOf(k) < 0; });
    /* 本来就是估的、网页上也没写的：跟着网页的那几个数重新估 */
    w.fields.concat(w.est || []).forEach(function (k) { w.now[k] = w.off[k]; });
    w.picked = true;
    if (w.st === "unverified") w.st = "est";
  }
  w.on = on;
  if (w.st === "est" && !on) { w.st = "unverified"; w.fields = []; }
  return on ? w.now : w.base;
}

/* ── 存过的食物 ── */
var CHECKING = {};   /* 正在查的食物 id */
export function storedWeb(id) { return CHECKING[id] ? { st: "busy" } : webCheckOf(id); }
function panelOpen(id) { return !!elSheet.querySelector('.sheet-b[data-food="' + id + '"]') && document.getElementById("backdrop").classList.contains("on"); }
/* 面板开着就重画，已经填了的克数放回去（正在改名字时只换核对那一块，不打断输入）；后面的列表上的热量也跟着变 */
function redraw(id) {
  if (activeTab() === "library") renderLibrary(); else renderToday();
  if (!panelOpen(id)) return;
  var gi = document.getElementById("in-grams"), v = gi && gi.value, typing = gi && document.activeElement === gi;
  if (document.getElementById("in-rename")) { webRefresh(storedWeb(id), id); return; }
  openPortionSheet(id, elSheet.querySelector(".sheet-b").getAttribute("data-replace") || null, 0, sheetTime());
  if (!v) return;
  gi = document.getElementById("in-grams");
  gi.value = v;
  gi.dispatchEvent(new window.Event("input", { bubbles: true }));
  if (typing) gi.focus();
}
/* 开始核对一样存过的食物。job：拍的、扫的那边还没查完就先存了，把那次查询交过来（{ p: Promise, o }），查完自动改；
   他自己点的只给结果，换不换由他点 */
export function checkStored(id, job) {
  var f = foodById(id), raw = USER_FOODS.find(function (x) { return x.id === id; });
  if (!f || CHECKING[id]) return;
  CHECKING[id] = 1;
  if (!job) webRefresh({ st: "busy" }, id);
  /* 扫码存的食物，数本来就来自 Open Food Facts：再拿它比一遍不算核对（skipOff） */
  (job ? job.p : webLookup({ name: f.name, zh: (f.aka || "").split("|").find(function (x) { return /[㐀-鿿]/.test(x); }), barcode: raw && raw.barcode,
    skipOff: !!raw && raw.src === "barcode" })).then(function (r) {
    delete CHECKING[id];
    var g = foodById(id);
    if (!g) return;
    var old = webCheckOf(id), w = webJudge(g.per_100g, r, job ? job.o : { from: "存着的数", extra: { fiber: g.per_100g.fiber } }), said = "";
    if (old && old.inside) w.inside = true;   /* 存着的那份已经是换过的数，现在用的是盖上去的原来的数 */
    if (job && w.on) {   /* 读错的换掉，没读到的（原来只是估的）补上 */
      setWebCheck(id, w);
      recalcEntries(id);
      said = (w.lv === "estimate" ? "官网没查到同款，按同类产品估：" : "官网核对完：") + g.name +
        (w.now.kcal !== w.base.kcal ? " 改成每 100 g " + w.now.kcal + " kcal（原来 " + w.base.kcal + "）" : " 的" + names(w.fields) + "补上了") + "，刚记的也改了";
    } else {
      if (w.on) { w.on = false; w.now = w.base; w.fields = []; }   /* 自己点的先看结果 */
      if (w.st === "used") w.st = "diff";
      setWebCheck(id, w);
      if (w.st === "diff" && !panelOpen(id)) said = g.name + " 和" + siteWord(w) + "的数不一样";
    }
    redraw(id);
    if (said) { if (!panelOpen(id)) showInfoToast(said, { label: "看看", run: function () { openPortionSheet(id, null); } }, 12000); }
  });
}
/* 面板里点「换成官网的 / 用回原来的」 */
export function storedSwitch(id, on) {
  var w = webCheckOf(id);
  if (!w || !w.off) return;
  if (on && w.on) {   /* 已经补过没看清的那几个，再全部换：用回来时回到补好的样子，不是补之前估的 */
    var cur = foodById(id).per_100g;
    w.est = webEst(w);
    w.base = {};
    K4.forEach(function (k) { w.base[k] = cur[k]; });
    w.inside = true;
  }
  webSwitch(w, on);
  w.past = true;
  setWebCheck(id, w);
  redraw(id);
}
export function storedPast(id) {
  recalcEntries(id);
  redraw(id);
}
/* 新存的食物把核对结果带上。job 还没查完的交给 checkStored 接着等 */
export function keepWeb(id, w, per, job) {
  if (job && w && w.st === "busy") { checkStored(id, job); return; }
  if (!w || w.st === "none" || w.st === "busy") return;
  var x = restate(w, per);
  if (x.on) x.inside = true;
  setWebCheck(id, x);
}
