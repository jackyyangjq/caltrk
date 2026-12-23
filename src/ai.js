import { compareSpecs, validateFoodSpec, webCheck } from "./lib/checks.js";
import { CA_BASE, CA_DEFAULT_MODEL, CA_SEARCH_MODEL, caBody, caHttpError, caReplyText } from "./lib/chatanywhere.js";
import { SCHEMA_LABEL, SCHEMA_MEAL, SCHEMA_PHOTO, aiErrText, imageBlock, replyText } from "./lib/claude.js";
import { OFF_FIELDS, aiParseFood, aiParseMeal, aiParsePhoto, gtinValid, offToSpec, webParse } from "./lib/parse.js";
import { switchTab } from "./main.js";
import { openFoodDraft, openMealSheet } from "./results.js";
import { barcodeLocal, decodeStill, loadZX } from "./scan.js";
import { openPickerHelpSheet, openPortionSheet, showInfoToast, showPickerHelp } from "./sheets.js";
import { entryTs } from "./state.js";
import { loadObj, persist } from "./store.js";
import { renderExport } from "./views/export.js";
import { renderAiMod } from "./views/today.js";

/* ── AI 识别（可选功能，BYOK：用户在「导出」页粘贴自己的 Anthropic API 密钥，
   仅保存在用户自己设备的浏览器存储中；页面用官方 SDK 从浏览器直连 api.anthropic.com，
   密钥不写入代码仓库、不包含在导出文件里，也不经过任何中间人）──────
   2026-10-10 v2.3（用户要求）：从 ChatAnywhere（OpenAI 兼容中转）整体换成 Claude API。
   识别、估算、联网补查都用 Sonnet 5.5；成分表可选用 Opus 5.5 再读一遍复核。
   2026-11-08 v2.5（用户要求，Claude 当月额度用完了）：ChatAnywhere 接回来当第二家。
   「导出」页选用哪家（AI.provider = "claude" | "ca"）；选 Claude 时如果 Claude 报 HTTP 错误（额度不足、
   到上限、密钥失效等）而 ChatAnywhere 密钥也填了，这一次自动改用 ChatAnywhere 完成。
   ChatAnywhere 不支持结构化输出约束，照旧靠提示词「只输出 JSON」+ lib/parse.js 的容错解析。 */
export var AI_CFG_STORE = "caltrk7f3a.ai.v1";
export var AI_MODEL = "claude-sonnet-5-5";
export var AI_MODEL_LABEL = "Claude Sonnet 5.5";
export var AI_REVIEW_MODEL = "claude-opus-5-5";
export var AI_REVIEW_LABEL = "Claude Opus 5.5";

export var AI = loadObj(AI_CFG_STORE);
/* 2026-10-10 一次性迁移：ChatAnywhere 的密钥（sk- 开头、不是 sk-ant-）在 Anthropic 用不了，清掉并记一笔，
   页面提示去重新填；旧的中转地址、模型名、复核模型、历次迁移标记一并清掉。 */
if (!AI.claude) {
  if (AI.key && !/^sk-ant-/.test(AI.key)) { delete AI.key; AI.oldKey = 1; }
  ["base", "model", "model2", "m41", "m26"].forEach(function (k) { delete AI[k]; });
  AI.claude = 1;
  persist(AI_CFG_STORE, AI);
}

export function useCA() { return AI.provider === "ca"; }
export function caModel() { return AI.caModel || CA_DEFAULT_MODEL; }
function keyOk(k) { return !!(k && k.length > 8); }
/* 选的那家有密钥才算能用（选 Claude 时 ChatAnywhere 的密钥只用来兜底） */
export function aiReady() { return keyOk(useCA() ? AI.caKey : AI.key); }
/* 没密钥时点 AI 按钮：跳到「导出」页的密钥框，并在那里显示一行提示 */
export var aiKeyNudge = false;
export function aiNeedKey() {
  aiKeyNudge = true;
  switchTab("export");
  var inp = document.getElementById(useCA() ? "ca-key-in" : "ai-key-in");
  if (inp) { inp.scrollIntoView({ block: "center" }); inp.focus(); }
}

export function saveAiKey() {
  var inp = document.getElementById("ai-key-in");
  if (!inp) return;
  var v = inp.value.trim();
  if (v === "清除" || v.toLowerCase() === "clear") delete AI.key;
  else if (v) {
    if (!/^sk-ant-/.test(v) && !confirm("这个密钥不是 sk-ant- 开头，不像 Anthropic 的 API 密钥（ChatAnywhere 的密钥要贴到下面 ChatAnywhere 那一栏）。仍然保存？")) return;
    AI.key = v;
  }
  /* ChatAnywhere（v2.5）：密钥、模型、用哪家 */
  var ca = document.getElementById("ca-key-in");
  var cv = ca ? ca.value.trim() : "";
  if (cv === "清除" || cv.toLowerCase() === "clear") delete AI.caKey;
  else if (cv) AI.caKey = cv;
  var ms = document.getElementById("ca-model-sel"), mi = document.getElementById("ca-model-in");
  var m = ms ? (ms.value === "__custom" ? (mi ? mi.value.trim() : "") : ms.value) : "";
  if (m && m !== CA_DEFAULT_MODEL) AI.caModel = m; else delete AI.caModel;
  var ps = document.getElementById("ai-provider-sel");
  if (ps) { if (ps.value === "ca") AI.provider = "ca"; else delete AI.provider; }
  /* 选的那家没密钥、另一家有：自动改成有密钥的那家（只贴了 ChatAnywhere 密钥、没动「用哪家」时，不然 AI 一直用不了） */
  if (useCA() && !keyOk(AI.caKey) && keyOk(AI.key)) delete AI.provider;
  else if (!useCA() && !keyOk(AI.key) && keyOk(AI.caKey)) AI.provider = "ca";
  if (aiReady()) delete AI.oldKey;
  /* 密钥框留空 = 不改密钥，这样单独开关复核不用重贴密钥 */
  var sel = document.getElementById("ai-model2-sel");
  if (sel && sel.value === AI_REVIEW_MODEL) AI.model2 = AI_REVIEW_MODEL; else delete AI.model2;
  persist(AI_CFG_STORE, AI);
  renderExport();
}
/* ── 提示词 ───────────────────────────────────────────────
   v2.6（用户要求）：拍一餐、拍包装、拍成分表都从一个键进，AI_SYS_PHOTO 自己判断是哪种；
   判断错了他在结果面板上点一下，再用 AI_SYS_LABEL / AI_SYS_MEAL 按他说的那种重认一遍（不用重拍）。
   食物名一律英文（用户要求「纯英文名字」），zh 只用来搜索；规则三处共用，改一处就都改。 */
var NAME_RULE = "name 一律用英文（英式拼写），不要出现中文：有品牌的，品牌按官方写法放最前（Tesco、Tesco Finest、M&S、Co-op、Sainsbury's、Müller），后面是产品名；" +
  "没有品牌的菜写英国人常用的英文菜名（番茄炒蛋写 Tomato & Egg Stir-Fry，米饭写 Rice (Cooked)）；每个实词首字母大写，and、with、in、of 小写，不要整词大写；" +
  "不写宣传语和包装重量，45 个字符以内，但口味、脂肪含量、部位这类能区分产品的词要保留；";
var ZH_RULE = "zh 写对应的中文名（品牌照抄英文），只用来搜索；";
var LABEL_FORMAT = '{"name":"英文名","zh":"中文名","per_100g":{"kcal":0,"protein":0,"fat":0,"carb":0},' +
  '"portions":[{"label":"整包","grams":0}],"default_portion":"整包",' +
  '"pack_grams":整包或每份的克数(标签没写就用null),"pack_kcal":同一份量对应的总热量(没写就用null),' +
  '"note":"给用户看的一句中文：哪些数字是标签实读、哪些是估算，不要写字段名",' +
  '"read":{"kcal":true,"protein":true,"fat":true,"carb":true},' +
  '"search":"用包装上的原文写：品牌 产品全名 规格（如 Tesco Strawberry Compote with Granola and Greek Style Yogurt 180g），供上网查",' +
  '"barcode":"照片里看得清的条形码数字，看不到就用null"}';
var LABEL_RULES = "多张照片是同一个食物的不同面（外包装/成分表），合并成一条；per_100g 全部用每100克数值；" +
  "per_100g 只取标签上「每100克」那一列，不要取「每份」那一列；脂肪取总脂肪那一行（不是其中的饱和脂肪），碳水取总碳水那一行（不是其中的糖）；" +
  "标签只给千焦(kJ)时除以4.184换成kcal；pack_grams 和 pack_kcal 必须对应同一份量，照抄标签不要换算；" +
  "看不清或没有的字段按同类食物估算并在 note 里说明，同时在 read 里把这个字段标成 false（只有在标签上清楚读到的才标 true）；" +
  "portions 给1-3个常用份量（整包/一份/半盒等，label 用中文，含克数）；只看得到条形码、看不出是什么食物时 name 和 zh 写空字符串。";
var MEAL_FORMAT = '{"name":"英文名","zh":"中文名","grams":0,"per_100g":{"kcal":0,"protein":0,"fat":0,"carb":0},' +
  '"portions":[{"label":"小碗","grams":0},{"label":"中碗","grams":0},{"label":"大碗","grams":0}]}';
var MEAL_RULES = "把这一餐拆成1-6样食物，每样给估计克数(grams)和每100克营养(per_100g)；多张照片属于同一餐；" +
  "照片里有营养成分表时优先用标签数值；克数按常见餐具和分量估；拿不准就取常见值并在 note 里用一句中文说明；" +
  "portions 给 2-4 个这样东西常见的份量档位，label 用中国人习惯的说法（小碗/中碗/大碗、半盘/一盘、1 个/2 个、一片、一勺等），" +
  "每档写上克数，从小到大排，其中一档要和 grams 一致。";
export var AI_SYS_PHOTO = "你是食物照片识别器。用户要么拍一样包装食品（外包装、营养成分表、条形码，可能好几面），要么拍一餐饭菜，你先判断是哪一种再识别。只输出一个 JSON 对象，不要任何其他文字。格式：" +
  '{"kind":"package 或 meal","package":' + LABEL_FORMAT + ',"items":[' + MEAL_FORMAT + '],"note":"整体假设与不确定性"}。' +
  "怎么判断：照片里只有一种包装食品（哪怕只拍到成分表或条形码，或者包装和倒出来的同一样东西一起拍）→ kind 写 package，填 package，items 写空数组；" +
  "盘子、碗里的饭菜，散装的水果面包，或者两样以上不同的东西（不管有没有包装）→ kind 写 meal，填 items，package 写 null。" +
  "命名规则：" + NAME_RULE + ZH_RULE + "package 的规则：" + LABEL_RULES + "items 的规则：" + MEAL_RULES;
export var AI_SYS_LABEL = "你是营养标签识别器。只输出一个 JSON 对象，不要任何其他文字。格式：" + LABEL_FORMAT + "。规则：" + NAME_RULE + ZH_RULE + LABEL_RULES;
export var AI_SYS_MEAL = "你是饮食热量估算器。用户给出一餐的照片或文字描述；文字可能是语音转写的，会有同音错字，按吃饭的语境理解。只输出一个 JSON 对象，不要任何其他文字。格式：" +
  '{"items":[' + MEAL_FORMAT + '],"note":"整体假设与不确定性"}。规则：' + NAME_RULE + ZH_RULE + MEAL_RULES;
/* 食物库页「让 AI 改成英文」（rename.js）：一次给一串带中文的名字 */
export var AI_SYS_NAMES = "你是食物名翻译员。用户给出一串带编号的食物名（中文，或中英混写），你给每一样起英文名。只输出一个 JSON 对象，不要任何其他文字。格式：" +
  '{"names":[{"n":1,"name":"英文名"}]}。每个编号都要有。规则：' + NAME_RULE + "名字里已有的英文品牌和产品名照用；不要添加原名里没有的品牌和口味。";

/* 思考深度（effort）：读图和估份量要多想一点；纯文字估算和上网查找用 low，快、省 */
export var AI_EFFORT = { photo: "medium", text: "low", web: "low", review: "medium" };
/* 拒答回退：被安全分类器误拦时由服务端换模型重跑（beta，Anthropic 建议默认开；吃饭的照片基本碰不到） */
var FALLBACK_BETA = "server-side-fallback-2026-07-01";
var AI_TIMEOUT_MS = 60000, AI_WEB_TIMEOUT_MS = 120000;   /* 联网搜索要搜、要读网页，给长一点 */

/* SDK 按需加载：第一次用 AI 时才下载（单独一个文件，约 200 KB），平时打开应用不用解析它；
   万一它在这台手机上加载或解析不了，坏的只是 AI，记录、体重、导出照常能用 */
export var Anthropic = null;
var sdkLoading = null;
function loadSdk() {
  if (!sdkLoading) {
    sdkLoading = import("@anthropic-ai/sdk").then(function (m) { Anthropic = m.default; return Anthropic; }, function (e) {
      /* 有的浏览器（Chromium）同一页面里不会重新下载加载失败过的模块，所以提示刷新；清掉以便别的浏览器下次点能重试 */
      sdkLoading = null;
      throw new Error("AI 模块没加载成功（网络断了，或者网站刚更新过）：刷新页面再试");
    });
  }
  return sdkLoading;
}
var client = null, clientKey = null;
function claude() {
  return loadSdk().then(function (A) {
    if (!client || clientKey !== AI.key) {
      /* dangerouslyAllowBrowser：SDK 默认不让在网页里用（怕把站点自己的密钥泄露给访客）；
         这里的密钥是用户自己的、只在他自己的手机上，正是 BYOK 的用法 */
      client = new A({ apiKey: AI.key, baseURL: "https://api.anthropic.com", dangerouslyAllowBrowser: true,
                       maxRetries: 1, timeout: AI_TIMEOUT_MS });
      clientKey = AI.key;
    }
    return client;
  });
}
/* 从 t0（performance.now()）到现在过了几秒，用在超时提示里 */
function secsSince(t0) { return Math.round((performance.now() - t0) / 1000); }

/* 一次请求，返回回复里的文字（结构化输出时就是那段 JSON）。
   opts：schema 结构化输出；effort；tools 服务端工具（联网搜索）；timeout 毫秒；retry=false 不自动重试。
   SDK 会对超时、429、5xx、断网自动重试一次（见 claude()），所以最坏要等两倍 timeout（约 2 分钟）。
   联网搜索在服务端循环太久会以 pause_turn 暂停，原样带上已有回复再发一次就能接着做（最多再续 2 次） */
export function aiRequest(model, sys, userContent, opts) {
  opts = opts || {};
  var oc = { effort: opts.effort || "medium" };
  if (opts.schema) oc.format = { type: "json_schema", schema: opts.schema };
  function send(messages, round) {
    var body = { model: model, max_tokens: 16000, system: sys, messages: messages, output_config: oc,
                 betas: [FALLBACK_BETA], fallbacks: "default" };
    if (opts.tools) body.tools = opts.tools;
    var ro = {};
    if (opts.timeout) ro.timeout = opts.timeout;
    if (opts.retry === false) ro.maxRetries = 0;
    return claude().then(function (c) { return c.beta.messages.create(body, ro); }).then(function (r) {
      if (r.stop_reason === "pause_turn" && round < 2) return send(messages.concat([{ role: "assistant", content: r.content }]), round + 1);
      return r;
    });
  }
  return send([{ role: "user", content: userContent }], 0).then(replyText);
}
/* ChatAnywhere 的一次请求（chat-completions），返回回复文字。内容按 Claude 格式传进来，在 caBody 里换格式 */
export function caRequest(model, sys, userContent, timeoutMs) {
  var ctrl = ("AbortController" in window) ? new AbortController() : null;
  var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeoutMs || AI_TIMEOUT_MS) : null;
  return fetch(CA_BASE + "/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + AI.caKey },
    signal: ctrl ? ctrl.signal : undefined,
    body: JSON.stringify(caBody(model, sys, userContent))
  }).then(function (r) {
    if (!r.ok) return r.text().then(function (t) { throw caHttpError(r.status, t); }, function () { throw caHttpError(r.status); });
    return r.json();
  }, function (e) {
    throw new Error(e && e.name === "AbortError" ? "ChatAnywhere 超时：" + Math.round((timeoutMs || AI_TIMEOUT_MS) / 1000) + " 秒没回复" : "连不上 ChatAnywhere：检查一下网络");
  }).then(caReplyText).finally(function () { if (timer) clearTimeout(timer); });
}
/* 选哪家发：选了 ChatAnywhere 就直接发；选 Claude 时，Claude 回了 HTTP 错误（额度不足、到上限、密钥失效……）
   且 ChatAnywhere 密钥也有，就改用 ChatAnywhere 再发一次。超时、断网、Claude 拒答不切（换一家也多半一样）。
   返回 { txt, via: "claude" | "ca", fellBack: Claude 那次的错误说明 } */
export function routed(claudeCall, caCall) {
  if (useCA()) return caCall().then(function (txt) { return { txt: txt, via: "ca" }; });
  var t0 = performance.now();
  return claudeCall().then(function (txt) { return { txt: txt, via: "claude" }; }, function (e) {
    if (!(keyOk(AI.caKey) && Anthropic && e instanceof Anthropic.APIError && e.status)) throw e;
    var why = aiErrText(e, secsSince(t0), Anthropic);
    return caCall().then(function (txt) { return { txt: txt, via: "ca", fellBack: why }; }, function (e2) {
      /* 两家都失败：两个原因都告诉他，不然他只看到 ChatAnywhere 的错、不知道 Claude 为什么没用上 */
      throw new Error("Claude：" + why + "；自动改用 ChatAnywhere 也失败：" + (e2 && e2.message ? e2.message : e2));
    });
  });
}
var fallbackNoted = false;   /* 自动改用 ChatAnywhere 的提示每次打开页面只弹一次 */
export var aiBusy = false, aiBusyMsg = "";
export function setAiBusy(msg) { aiBusy = !!msg; aiBusyMsg = msg || ""; renderAiMod(); }
/* onOk(txt, res) 可以返回 Promise（比如复核模型的第二次调用），「识别中」会一直显示到全部完成；
   res.via 是这次实际用的哪家。opts 同 aiRequest，另有 failHint：失败提示里加的一句 */
export function aiChat(sys, userContent, onOk, opts) {
  opts = opts || {};
  if (aiBusy && !opts.cont) return Promise.resolve();   /* cont：照片已经在读了（「识别中」是自己占的），接着发请求 */
  setAiBusy("AI 正在分析，一般半分钟内；没读全要上网查时会久一些。");
  var t0 = performance.now();
  return routed(function () { return aiRequest(AI_MODEL, sys, userContent, opts); },
         function () { return caRequest(caModel(), sys, userContent); }).then(function (res) {
    if (res.fellBack && !fallbackNoted) {
      fallbackNoted = true;
      alert("Claude 这次没调通（" + res.fellBack + "），已自动改用 ChatAnywhere（" + caModel() + "）完成。\n" +
        "Claude 额度用完的话，可以去「导出」页直接选 ChatAnywhere，省掉每次先试 Claude。");
    }
    return onOk(res.txt, res);
  }).catch(function (e) {
    alert("AI 识别失败：" + aiErrText(e, secsSince(t0), Anthropic) + "\n" + (opts.failHint || "可以先用「记一条估计」，回头再补。"));
    if (opts.onFail) opts.onFail();
  }).finally(function () { setAiBusy(null); });
}

/* ── 标签没读全时上网补（v1.17.0，用户要求）─────────────────────────
   触发：识别模型说有字段没看清（read=false），或读数没通过算术自检。
   先用照片里读到的条形码查 Open Food Facts（免费）；查不到再让 Claude 用服务端的联网搜索工具去找官网营养表
   （每次搜索另收费，只在没读全时才用）。只替换没看清的字段；读数自相矛盾而网上那份自洽时，四个数整套换成网上的。
   查不到就保留原来的估算，并在提示里说清楚。
   这一步不用结构化输出：搜索结果会带引用，接口不允许两者同时用；回复照旧由 webParse 从文字里抠出 JSON。 */
export var AI_WEB_TOOLS = [{ type: "web_search_20260209", name: "web_search", max_uses: 3 }];
export var AI_SYS_WEB = "你是营养数据查找员。用网络搜索找指定商品的营养成分表，优先超市官网或品牌官网，其次 Open Food Facts 等数据库。" +
  "查完只输出一个 JSON 对象，不要任何其他文字、不要代码块标记。格式：" +
  '{"found":true,"matched_name":"网页上的商品名","per_100g":{"kcal":0,"protein":0,"fat":0,"carb":0,"fiber":0},"pack_grams":null,"source":"网址"}。' +
  "规则：必须是同一品牌同一款商品，找不到就输出 {\"found\":false}，不要拿相似商品凑；per_100g 用每100克那一列；" +
  "脂肪取总脂肪、碳水取总碳水；只有千焦时除以4.184换成千卡。";

export function webFromBarcode(code) {
  if (!code) return Promise.resolve(null);
  return fetch("https://world.openfoodfacts.org/api/v2/product/" + code + ".json?fields=" + OFF_FIELDS).then(function (r) {
    return r.ok ? r.json() : null;
  }).then(function (j) {
    var sp = j && j.status === 1 && j.product ? offToSpec(j.product, code) : null;
    if (!sp || [sp.per_100g.protein, sp.per_100g.fat, sp.per_100g.carb].some(function (x) { return x == null; })) return null;
    return { per_100g: sp.per_100g, fiber: sp.extra.fiber || 0, src: "Open Food Facts 条形码 " + code + "（" + sp.name + "）",
             name: sp.name, portions: sp.portions, default_portion: sp.default_portion };
  }).catch(function () { return null; });
}
/* via：这次识别实际用的哪家。识别已经落到 ChatAnywhere（选了它，或 Claude 没额度自动切过去）就直接用
   ChatAnywhere 的联网搜索模型，不再先试一次 Claude */
export function webFromSearch(spec, via) {
  if (!spec.search && !spec.name) return Promise.resolve(null);   /* 只拍到条形码、又查不到：没有名字可搜 */
  var q = "商品：" + (spec.search || spec.name) + (spec.name ? "\n名称：" + spec.name : "") +
    (spec.pack_grams ? "\n规格：" + spec.pack_grams + "g" : "") +
    (spec.unread.indexOf("kcal") < 0 ? "\n标签上读到每100克 " + spec.per_100g.kcal + " 千卡（可用来确认是不是同一款）" : "");
  function viaCA() { return caRequest(CA_SEARCH_MODEL, AI_SYS_WEB, q, AI_WEB_TIMEOUT_MS); }
  var p = via === "ca" ? viaCA() : routed(function () {
    return aiRequest(AI_MODEL, AI_SYS_WEB, q, { tools: AI_WEB_TOOLS, effort: AI_EFFORT.web, timeout: AI_WEB_TIMEOUT_MS, retry: false });
  }, viaCA).then(function (res) { return res.txt; });
  return p.then(webParse);
}
/* 返回 Promise；会直接改 spec 和 v（warns/oks） */
export function webFill(spec, v, via) {
  /* 页面原有的自检只抓差 30% 以上的大错；决定要不要上网查时收紧到 15%（看串行把饱和脂肪当脂肪，常常只差 20-30%） */
  var p0 = spec.per_100g, calc0 = 4 * p0.protein + 9 * p0.fat + 4 * p0.carb;
  var badRead = v.warns.length > 0 || (p0.kcal >= 40 && Math.abs(calc0 - p0.kcal) > Math.max(15, p0.kcal * 0.15));
  if (!spec.unread.length && !badRead) return Promise.resolve();
  var why = spec.unread.length ? "标签上没看清：" + spec.unread.map(function (k) {
    return { kcal: "热量", protein: "蛋白", fat: "脂肪", carb: "碳水" }[k]; }).join("、")
    : "照片读出的数自相矛盾（标 " + p0.kcal + " 千卡，按碳蛋脂算约 " + Math.round(calc0) + "）";
  var searchErr = null;
  return webFromBarcode(spec.barcode).then(function (w) {
    if (w) return w;
    var t0 = performance.now();
    return webFromSearch(spec, via).catch(function (e) { searchErr = aiErrText(e, secsSince(t0), Anthropic); return null; });
  }).then(function (w) {
    if (!w) {
      v.warns.push(why + "，网上也没查到同款" + (searchErr ? "（联网搜索出错：" + searchErr + "）" : "") +
        "，这些数字是 AI 按同类食物估的");
      return;
    }
    var fields = spec.unread.slice();
    /* 读到的数自相矛盾、网上那份自洽：整套换成网上的 */
    if (badRead && webCheck(w.per_100g, w.fiber)) fields = ["kcal", "protein", "fat", "carb"];
    if (!fields.length) { v.warns.push("网上查到的另一份数据（" + w.src + "）：每100克 " + w.per_100g.kcal + " 千卡，可对照"); return; }
    fields.forEach(function (k) { spec.per_100g[k] = w.per_100g[k]; });
    /* 只拍到条形码（四个数一个都没读到）：名字和份量也用查到的那条 */
    if (!spec.name && w.name) spec.name = w.name;
    if (spec.unread.length === 4 && w.portions) { spec.portions = w.portions; spec.default_portion = w.default_portion; }
    spec.filled = fields;
    var nm = fields.map(function (k) { return { kcal: "热量", protein: "蛋白", fat: "脂肪", carb: "碳水" }[k]; }).join("、");
    v.warns.push(why + "；" + nm + "已换成网上查到的数（来源：" + w.src + "），不是你拍的标签，有空对一下");
    v.warns = v.warns.filter(function (x) { return !/对不上|不一致/.test(x) || fields.length < 4; });
    spec.note = (spec.note + "；网上补：" + nm + "（" + w.src + "）").slice(0, 200);
  });
}
/* 文字估算；fromVoice=true 时 q 是浏览器语音识别转出来的文字（voice.js），确认面板里显示「听到的是」 */
export function aiEstimateMealText(q, fromVoice) {
  if (!q) { alert("先在搜索框里写吃了什么（比如：鱼香肉丝盖饭+一罐可乐）。"); return; }
  var ts = entryTs();   /* 记到说这句话的那时，不管结果隔多久才存 */
  var text = fromVoice ? "这一餐是（语音转写，可能有同音错字）：" + q + "。按系统要求输出 JSON。" : "这一餐是：" + q + "。按系统要求输出 JSON。";
  aiChat(AI_SYS_MEAL, [{ type: "text", text: text }], function (txt) {
    var meal = aiParseMeal(txt);
    if (!meal) { alert(fromVoice ? "AI 没听明白，换个说法再试，或者用文字描述。" : "AI 回复解析失败，描述再具体一点试试。"); return; }
    meal.ts = ts;
    meal.src = "text";   /* 文字和语音估算的每一项确认后都存进「我的食物」 */
    if (fromVoice) meal.heard = q.slice(0, 120);
    openMealSheet(meal);
  }, { schema: SCHEMA_MEAL, effort: AI_EFFORT.text });
}
/* ── 「AI 记录」一个键（v2.6，用户要求：不要让我想是拍这一餐还是拍成分表）──────────
   选好照片（可多选）→ 先在手机上看照片里有没有条形码（不联网、不花钱）：
     是他存过的东西 → 直接打开那条选份量，不调用 AI；
     不认识的码     → 记下来，存这样食物时一起存，下次扫直接出；没读全时也先按它查；
   → 一次请求让 AI 判断是包装食品还是一餐并识别 → 结果面板（results.js）里确认。
   aiShot 留着这次的照片：他点「不对，这是一餐／包装食品」时按他说的重认，不用重拍。 */
export var aiShot = null;       /* { urls: [dataURL…], barcode, ts: 选照片的时刻, rejected: 他说过这个条形码查到的数不对 } */
export function setAiShot(v) { aiShot = v; }
var shotOpts = {};              /* 这次选照片是从哪进来的：{ kind, barcode }（扫码查不到转过来时已经知道是包装食品和它的条形码） */
export var aiInput = document.createElement("input");
aiInput.type = "file"; aiInput.accept = "image/*"; aiInput.multiple = true; aiInput.style.display = "none";
aiInput.id = "ai-photo-in";
document.body.appendChild(aiInput);
export function aiPhotoStart(opts) {
  shotOpts = opts || {};
  aiInput.value = "";
  aiInput.click();
}
/* 一张照片 → { url: 长边缩到 1280 的 JPEG dataURL, img: 原图（读条形码用） }；读不出来给 null。
   v2.5.1：0 字节的文件直接算失败；解码 PHOTO_TIMEOUT_MS 还没好也算失败（iCloud 原片下载卡住时不会一直等）；
   每张只结算一次 */
var PHOTO_TIMEOUT_MS = 20000;
export function readPhoto(file) {
  return new Promise(function (ok) {
    if (!file || !(file.size > 0)) { ok(null); return; }
    var url = URL.createObjectURL(file), img = new Image(), done = false;
    var timer = setTimeout(function () { end(null); }, PHOTO_TIMEOUT_MS);
    function end(v) { if (done) return; done = true; clearTimeout(timer); URL.revokeObjectURL(url); ok(v); }
    img.onload = function () {
      try {
        var mx = 1280, sc = Math.min(1, mx / Math.max(img.width, img.height));
        var cv = document.createElement("canvas");
        cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        end({ url: cv.toDataURL("image/jpeg", 0.85), img: img });
      } catch (e) { end(null); }
    };
    img.onerror = function () { end(null); };
    img.src = url;
  });
}
/* 照片里的条形码；没有、读不出、识别组件没下载好（超过 PHOTO_BC_MS）都给 null，照常走 AI。
   只认校验位对的，免得把花纹当成条形码 */
var PHOTO_BC_MS = 5000;
export function photoBarcode(imgs) {
  function next(i) {
    if (i >= imgs.length) return null;
    return decodeStill(imgs[i], true).then(function (code) { return code && gtinValid(code) ? code : next(i + 1); });
  }
  return Promise.race([
    loadZX().then(function () { return next(0); }).catch(function () { return null; }),
    new Promise(function (ok) { setTimeout(function () { ok(null); }, PHOTO_BC_MS); })
  ]);
}
/* 选择器空手关掉（点了取消，或者系统相册报「Unable to Load Photos」——网页分不出这两种）：提示一句，见 sheets.js */
aiInput.addEventListener("cancel", showPickerHelp);
aiInput.addEventListener("change", function () {
  var files = Array.prototype.slice.call(aiInput.files || []), opts = shotOpts;
  if (!files.length) { showPickerHelp(); return; }
  if (aiBusy) return;
  var ts = entryTs();
  var extra = files.length - MAX_PHOTOS;
  files = files.slice(0, MAX_PHOTOS);
  setAiBusy("正在读照片…");
  Promise.all(files.map(readPhoto)).then(function (all) {
    var got = all.filter(Boolean);
    if (!got.length) {
      setAiBusy(null);
      alert("选的照片一张都没读出来。\n可能是照片还在 iCloud 里没下载下来，或者格式这台手机解不开。" +
        "可以改用「拍照」直接拍；相册一直有问题的话，看看接下来弹出的「相册打不开怎么办」。");
      openPickerHelpSheet();
      return;
    }
    if (got.length < files.length) showInfoToast(files.length + " 张里有 " + (files.length - got.length) + " 张没读出来，用剩下的 " + got.length + " 张识别", null, 6000);
    else if (extra > 0) showInfoToast("一次最多认 " + MAX_PHOTOS + " 张，多出的 " + extra + " 张没用上", null, 6000);
    aiShot = { urls: got.map(function (x) { return x.url; }), barcode: opts.barcode || null, ts: ts, rejected: !!opts.rejected };
    if (opts.kind || opts.barcode) { aiRunPhotos(opts.kind || null, true); return; }
    return photoBarcode(got.map(function (x) { return x.img; })).then(function (code) {
      aiShot.barcode = code;
      var mine = code ? barcodeLocal(code) : null;
      if (mine) { setAiBusy(null); openPortionSheet(mine, null, got.length, ts); return; }
      aiRunPhotos(null, true);
    });
  }).catch(function (e) { setAiBusy(null); alert("照片处理出错：" + (e && e.message ? e.message : e)); });
});
export var MAX_PHOTOS = 4;
/* 识别 aiShot 里的照片。kind：null 让 AI 判断；"package" / "meal" 是他指定的。cont 见 aiChat */
export function aiRunPhotos(kind, cont) {
  if (!aiShot) return;
  var n = aiShot.urls.length, content = aiShot.urls.map(imageBlock);
  content.push({ type: "text", text: (kind === "package" ? "识别这个食物（" + n + " 张照片为同一食物）"
    : kind === "meal" ? "估算这一餐（" + n + " 张照片为同一餐）" : "识别照片里的食物（共 " + n + " 张）") + "，按系统要求输出 JSON。" });
  var sys = kind === "package" ? AI_SYS_LABEL : kind === "meal" ? AI_SYS_MEAL : AI_SYS_PHOTO;
  var schema = kind === "package" ? SCHEMA_LABEL : kind === "meal" ? SCHEMA_MEAL : SCHEMA_PHOTO;
  var shot = aiShot;
  function again() { showInfoToast("照片还在，不用重拍", { label: "再试一次", run: function () { if (!aiBusy) { aiShot = shot; aiRunPhotos(kind); } } }, 15000); }
  aiChat(sys, content, function (txt, res) {
    var r = aiParsePhoto(txt);
    if (r && kind && r.kind !== kind) r = null;
    if (!r) { alert("AI 回复解析失败，再试一次，或者换张更清楚的照片。"); again(); return; }
    if (r.kind === "meal") { r.meal.src = "photo"; r.meal.shot = shot; r.meal.ts = shot.ts; openMealSheet(r.meal); return; }
    return readPackage(r.food, content, res, shot);
  }, { schema: schema, effort: AI_EFFORT.photo, cont: cont, onFail: again });
}
/* 包装食品：没读全或读数自相矛盾 → 先上网补，再（可选）复核 → 结果面板 */
function readPackage(spec, content, res, shot) {
  var v = validateFoodSpec(spec), barcode = shot.barcode;
  if (barcode) spec.barcode = barcode;   /* 手机上从照片读出来的（或扫过的）比模型读的可靠 */
  /* 他刚说过这个码查到的数不对：别再拿同一份数据来补；四个数一个都没读到时例外，那是唯一的来源 */
  if (shot.rejected && spec.unread.length < 4) spec.barcode = null;
  function show() { openFoodDraft(spec, v.warns, v.oks, barcode, shot); }
  return webFill(spec, v, res.via).then(function () {
    if (AI.model2 !== AI_REVIEW_MODEL) { show(); return; }
    /* 复核用的是 Claude Opus：这次走的是 ChatAnywhere（Claude 没额度或选了它）就不复核，免得再报一次错 */
    if (res.via !== "claude") { v.oks.push("这次用的是 ChatAnywhere，没做 Opus 复核"); show(); return; }
    /* 可选的第二模型复核：同样的照片让 Opus 再读一遍，对比读数 */
    var t0 = performance.now();
    return aiRequest(AI_REVIEW_MODEL, AI_SYS_LABEL, content, { schema: SCHEMA_LABEL, effort: AI_EFFORT.review }).then(function (txt2) {
      var spec2 = aiParseFood(txt2);
      if (spec2) {
        var d = compareSpecs(spec, spec2);
        if (d.length) v.warns = v.warns.concat(d); else v.oks.push("双模型复核一致");
      } else v.warns.push("复核模型回复无法解析，未完成复核");
      show();
    }).catch(function (e) {
      v.warns.push("复核模型调用失败（" + aiErrText(e, secsSince(t0), Anthropic) + "），未完成复核");
      show();
    });
  });
}
