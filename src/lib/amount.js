/* ── 从一句话里读出份量（v2.9，AI 用不了时拆文字用，fallback.js）──────────
   tests/unit/amount.test.js 覆盖。 */
var CN = { "一": 1, "两": 2, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9, "十": 10, "半": 0.5 };
var NUM = "\\d+\\/\\d+|\\d+(?:\\.\\d+)?|[一两二三四五六七八九十半]", UNIT = "个|只|颗|粒|根|条|片|块|枚|碗|份|盘|杯|罐|瓶|盒|包|袋|勺";
var PIECE = /^[个只颗粒根条片块枚]$/, LOOSE = /^[个只颗粒枚]$/;   /* LOOSE：随口说的，和「块、根」混着用 */
function n(x) { var q = String(x).split("/"); return CN[x] || (q[1] ? q[0] / q[1] : Number(x)); }

/* 一样东西的几种读法，按先后试：{ q: 食物名, g: 克数 } 或 { q, n: 几, u: 单位 } 或只有 { q }。
   「三文鱼」「五花肉」「半脱脂牛奶」开头的字不是数量：没有单位跟着的中文数字，先当成名字的一部分；
   granola、grapes 开头的 g 也不是「克」：单位只跟在数字后面 */
export function amountReads(text) {
  var t = String(text).trim(), m;
  if ((m = t.match(/^(\d+(?:\.\d+)?)\s*(?:g|克|ml|毫升)(?![a-z])\s*(?:的)?\s*(.+)$/i))) return [{ q: m[2].trim(), g: Number(m[1]) }];
  if ((m = t.match(/^(.+?)\s*(\d+(?:\.\d+)?)\s*(?:g|克|ml|毫升)$/i))) return [{ q: m[1].trim(), g: Number(m[2]) }];
  if ((m = t.match(new RegExp("^(" + NUM + ")\\s*(" + UNIT + ")\\s*(?:的)?\\s*(.+)$")))) return [{ q: m[3].trim(), n: n(m[1]), u: m[2] }, { q: t }];
  if ((m = t.match(/^(\d+(?:\.\d+)?)\s*([^\d\s%.].*)$/))) return [{ q: m[2].trim(), n: Number(m[1]) }, { q: t }];
  m = t.match(/^([一两二三四五六七八九十半])(.+)$/);
  return m ? [{ q: t }, { q: m[2].trim(), n: n(m[1]) }] : [{ q: t }];
}
/* 份量名里写着几个：「10 个」「1个半」「整包 2 个（熟）」「半包」→ [{ n, u }] */
function counts(label) {
  var out = [], re = new RegExp("(" + NUM + "|整)\\s*(" + UNIT + ")(半)?", "g"), m;
  while ((m = re.exec(label))) out.push({ n: (m[1] === "整" ? 1 : n(m[1])) + (m[3] ? 0.5 : 0), u: m[2] });
  return out;
}
/* 说了几个就按「写着几个的那一档」折算：库里默认一份可能本来就是 10 个饺子、1 个半鸡蛋 */
export function gramsFor(f, r) {
  if (r.g) return r.g;
  var ps = f.portions || [], dp = ps.filter(function (p) { return p.label === f.default_portion; })[0] || ps[0] || { grams: 100 };
  if (!r.n) return dp.grams;
  function find(ok) {
    var out = [];
    ps.forEach(function (p) { counts(p.label).forEach(function (c) { if (c.n > 0 && ok(c.u)) out.push({ n: c.n, g: p.grams }); }); });
    return out;
  }
  function piece(u) { return PIECE.test(u); }
  var hits = r.u ? find(function (u) { return u === r.u; }) : find(piece);
  if (!hits.length && r.u && LOOSE.test(r.u)) hits = find(piece);
  var h = hits.filter(function (x) { return x.n === r.n; })[0] || hits.filter(function (x) { return x.n === 1; })[0] || hits[0];
  if (h) return h.g * r.n / h.n;
  /* 默认那一份是「一小把、一份、一盒」这种，不是一个：说几颗也只按一份算，不乘 */
  if (r.n > 1 && (!r.u || PIECE.test(r.u)) && /[把份碗盘盒袋包罐]/.test(dp.label || "")) return dp.grams;
  return dp.grams * Math.min(r.n, 10);
}
