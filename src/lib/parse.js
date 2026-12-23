import { atwaterWarn } from "./checks.js";
import { tidyName } from "./names.js";
import { MAX_G, MAX_NAME } from "./util.js";

/* 四个数缺了哪个就按剩下的热量补一个（v2.9：缺一个数不再整条作废）。返回 { per, miss: 补出来的字段 }；一个都没有给 null。
   alcohol：每 100 g 的酒精克数，它的热量（每克 7）先扣掉，不算到碳蛋脂头上 */
var KC = { protein: 4, fat: 9, carb: 4 }, SHARE = { protein: 0.2, fat: 0.35, carb: 0.45 };
export function completePer(raw, alcohol) {
  if (!raw || typeof raw !== "object") return null;
  function num(x, hi) { var v = x == null || x === "" ? NaN : Number(x); return isFinite(v) && v >= 0 && v <= hi ? Math.round(v * 10) / 10 : null; }
  var per = { kcal: num(raw.kcal, 900), protein: num(raw.protein, 100), fat: num(raw.fat, 100), carb: num(raw.carb, 100) }, ms = ["protein", "fat", "carb"];
  var miss = Object.keys(per).filter(function (k) { return per[k] == null; }), lost = ms.filter(function (k) { return per[k] == null; });
  if (miss.length === 4) return null;
  var known = ms.reduce(function (t, k) { return t + (per[k] || 0) * KC[k]; }, 0);
  if (per.kcal == null) { if (lost.length) return null; per.kcal = known; }
  var left = Math.max(0, per.kcal - known - 7 * (alcohol || 0)), share = lost.reduce(function (t, k) { return t + SHARE[k]; }, 0);
  lost.forEach(function (k) { per[k] = Math.min(100, Math.round(left * SHARE[k] / share / KC[k] * 10) / 10); });
  per.kcal = Math.round(per.kcal);
  return { per: per, miss: miss };
}

/* 联网核对的回复（ai.js AI_SYS_WEB）→ { level, per_100g, miss, fiber, name, url, host, pack, portion, note }；读不懂给 null。
   说是官网却给不出网址的只当估算；网址是营养数据库的不算官网 */
var DB_HOST = /openfoodfacts|nutracheck|fatsecret|myfitnesspal|fitatu|calorieking|nutritionix|eatthismuch|carbmanager|yazio|calori|wikipedia/;
export function webParse(txt) {
  var o = jsonIn(txt), c = o && completePer(o.per_100g);
  if (!c) return null;
  var level = /^(official|database|estimate)$/.test(o.level) ? o.level : null;
  if (!level) return null;
  var url = /^https?:\/\/[^\s"'<>]+$/.test(String(o.source || "")) ? String(o.source).slice(0, 300) : "";
  var host = url.replace(/^https?:\/\/(www\.)?/, "").split(/[/?#:]/)[0].toLowerCase();
  if (level !== "estimate" && !url) level = "estimate";
  if (level === "official" && DB_HOST.test(host)) level = "database";
  function g(x) { x = Number(x); return isFinite(x) && x >= 1 && x <= MAX_G ? Math.round(x) : null; }
  var fib = Number(o.per_100g.fiber);
  return { level: level, per_100g: c.per, miss: c.miss, fiber: isFinite(fib) && fib > 0 && fib <= 100 ? Math.round(fib * 10) / 10 : 0,
           name: tidyName(cleanStr(o.matched_name, MAX_NAME)), url: level === "estimate" ? "" : url, host: level === "estimate" ? "" : host,
           pack: g(o.pack_grams), portion: g(o.portion_grams), note: cleanStr(o.note, 120) };
}

/* 从回复里抠出 JSON 对象（ChatAnywhere 没有结构化输出，可能带代码块标记或前后多几个字）；已经是对象的原样用 */
function jsonIn(txt) {
  if (txt && typeof txt === "object") return txt;
  var s = String(txt).replace(/```json|```/g, "").trim();
  var a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { return null; }
}
function cleanStr(x, n) { return String(x == null ? "" : x).replace(/\s+/g, " ").trim().slice(0, n); }

/* 「AI 记录」的回复：{ kind: "package", food } 或 { kind: "meal", meal }；读不懂给 null。
   kind 和内容对不上时（没有结构化输出的那家偶尔会这样），以读得出来的那一半为准 */
export function aiParsePhoto(txt) {
  var o = jsonIn(txt);
  if (!o) return null;
  var isMeal = String(o.kind || "").toLowerCase() === "meal";
  var food = o.package ? aiParseFood(o.package) : (o.per_100g ? aiParseFood(o) : null);
  var meal = Array.isArray(o.items) && o.items.length ? aiParseMeal(o) : null;
  if (isMeal ? meal : !food && meal) return { kind: "meal", meal: meal };
  return food ? { kind: "package", food: food } : null;
}

export function aiParseFood(txt) {
  var o = jsonIn(txt);
  if (!o || typeof o.name !== "string" || !(o.name.trim() || o.per_100g)) return null;
  var raw = Object.assign({}, o.per_100g), abv = Number(o.alcohol), alc = abv > 0 && abv <= 80 ? Math.round(abv * 7.9) / 10 : 0;   /* 酒精度 % → 每 100 ml 的克数 */
  /* 没读到的数它有时填 0：当成没有，按剩下的热量估。认出了是什么、热量也明说是 0 的（零度可乐、水）不算 */
  var zero = o.name.trim() && raw.kcal != null && raw.kcal !== "" && Number(raw.kcal) >= 0 && Number(raw.kcal) <= 5 &&
    4 * (Number(raw.protein) || 0) + 9 * (Number(raw.fat) || 0) + 4 * (Number(raw.carb) || 0) <= 10;
  if (!zero) ["kcal", "protein", "fat", "carb"].forEach(function (k) { if (!(o.read && o.read[k] === true) && !(Number(raw[k]) > 0)) raw[k] = null; });
  var got = completePer(raw, alc), c = got || { per: { kcal: 0, protein: 0, fat: 0, carb: 0 }, miss: ["kcal", "protein", "fat", "carb"] };   /* 一个数都没有：先占位，后面按名字去查 */
  var ports = Array.isArray(o.portions) ? o.portions.filter(function (x) {
    return x && typeof x.label === "string" && Number(x.grams) > 0 && Number(x.grams) <= 2000;
  }).slice(0, 3).map(function (x) { return { label: String(x.label).slice(0, 12), grams: Math.round(Number(x.grams)) }; }) : [];
  if (!ports.length) ports = [{ label: "100 g", grams: 100 }];
  var want = String(o.default_portion || "").slice(0, 12);   /* 份量名截到 12 个字，默认那个也得一样截，否则对不上 */
  var dp = ports.some(function (x) { return x.label === want; }) ? want : ports[0].label;
  function optNum(x, lo, hi) { x = Number(x); return (isFinite(x) && x >= lo && x <= hi) ? x : null; }
  return { name: cleanStr(tidyName(o.name), MAX_NAME), zh: cleanStr(o.zh, MAX_NAME), per_100g: c.per,
           portions: ports, default_portion: dp, note: String(o.note || "").slice(0, 120),
           pack_grams: optNum(o.pack_grams, 1, 5000), pack_kcal: optNum(o.pack_kcal, 1, 10000), alcohol: alc, blank: !got,
           unread: ["kcal", "protein", "fat", "carb"].filter(function (k) { return c.miss.indexOf(k) >= 0 || !(o.read && o.read[k] === true); }),
           search: String(o.search || "").replace(/\s+/g, " ").trim().slice(0, 120),
           barcode: /^\d{8,14}$/.test(String(o.barcode || "").replace(/\s/g, "")) ? String(o.barcode).replace(/\s/g, "") : null };
}

/* 批量起名的回复 → { 编号: 英文名 }；读不懂给空对象 */
export function aiParseNames(txt) {
  var o = jsonIn(txt), out = {};
  if (o && Array.isArray(o.names)) o.names.forEach(function (x) {
    if (x && x.n > 0 && typeof x.name === "string" && x.name.trim()) out[Math.round(x.n)] = x.name;
  });
  return out;
}

/* 一餐估算：解析 → 确认面板（可改名字/克数）→ 确认后写入流水 */
export function aiParseMeal(txt) {
  var o = jsonIn(txt);
  if (!o || !Array.isArray(o.items)) return null;
  function num(x, lo, hi) { x = Number(x); return (isFinite(x) && x >= lo && x <= hi) ? x : null; }
  var items = [], noG = [], noP = [];
  for (var i = 0; i < o.items.length && items.length < 8; i++) {
    var it = o.items[i];
    if (!it || typeof it.name !== "string" || !it.name.trim()) continue;
    var g = num(it.grams, 1, 2000), c = completePer(it.per_100g);
    if (!c) { c = { per: { kcal: 150, protein: 7, fat: 7, carb: 15 } }; noP.push(it.name); }   /* 没给数的不丢掉：按一般熟菜估，备注里说明 */
    if (g == null) {   /* 克数没给：用它自己的份量档位，再没有按 100 g，不把这一样丢掉 */
      var p0 = (Array.isArray(it.portions) ? it.portions : []).filter(function (p) { return p && num(p.grams, 1, 2000) != null; });
      g = p0.length ? Number(p0[p0.length >> 1].grams) : 100;
      noG.push(it.name);
    }
    var item = { name: cleanStr(tidyName(it.name), MAX_NAME), zh: cleanStr(it.zh, MAX_NAME), grams: Math.round(g),
      per_100g: c.per };
    /* 份量档位（v2.2）：去重、按克数排，最多 4 个 */
    var seen = {};
    var ps = (Array.isArray(it.portions) ? it.portions : []).filter(function (p) {
      return p && typeof p.label === "string" && p.label.trim() && num(p.grams, 1, 2000) != null;
    }).map(function (p) { return { label: p.label.trim().slice(0, 10), grams: Math.round(Number(p.grams)) }; })
      .filter(function (p) { if (seen[p.grams]) return false; seen[p.grams] = 1; return true; })
      .sort(function (a, b) { return a.grams - b.grams; }).slice(0, 4);
    if (ps.length) item.portions = ps;
    items.push(item);
  }
  if (!items.length) return null;
  var note = String(o.note || "").slice(0, 160);
  var mealWarns = [].concat(noG.length ? [noG.join("、") + " 的克数没认出来，按常见份量填的"] : [], noP.length ? [noP.join("、") + " 没给出热量，按一般熟菜估的"] : []);
  items.forEach(function (it) {
    var w = atwaterWarn(it.per_100g, it.name + " ");
    if (w) mealWarns.push(w);
  });
  if (mealWarns.length) note += "；⚠ " + mealWarns.join("；");
  return { items: items, note: note.slice(0, 300) };
}

/* 12 位的 UPC-A 补 0 成 EAN-13，本地比对和查询都用同一种写法 */
export function normBarcode(t) {
  var d = String(t || "").replace(/\D/g, "");
  return d.length === 12 ? "0" + d : d;
}
/* 条形码最后一位是校验位：手输时用来抓输错的一位 */
export function gtinValid(code) {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  var sum = 0, n = code.length;
  for (var i = 0; i < n - 1; i++) sum += Number(code[n - 2 - i]) * (i % 2 === 0 ? 3 : 1);
  return (10 - sum % 10) % 10 === Number(code[n - 1]);
}

export var OFF_FIELDS = "code,product_name,product_name_en,generic_name,brands,quantity,product_quantity,product_quantity_unit," +
  "serving_size,serving_quantity,nutriments,nutrition_data_per";
export function offName(p, code) {
  var brand = String(p.brands || "").split(",")[0].trim();
  var nm = String(p.product_name_en || p.product_name || p.generic_name || "").trim();
  if (brand && nm.toLowerCase().indexOf(brand.toLowerCase()) < 0) nm = brand + " " + nm;
  return (tidyName(nm) || "Barcode " + code).slice(0, MAX_NAME).trim();
}
/* Open Food Facts 的一条商品 → 本页的食物格式；没有热量就当查不到 */
export function offToSpec(p, code) {
  var n = p.nutriments || {}, sq = Number(p.serving_quantity);
  function val(k) {
    var v = n[k + "_100g"];
    if ((v === "" || v == null) && sq > 0 && n[k + "_serving"] != null && n[k + "_serving"] !== "") v = Number(n[k + "_serving"]) * 100 / sq;
    v = Number(v);
    return (v === v && isFinite(v) && v >= 0) ? v : null;   /* v === v 排除 NaN */
  }
  var kcal = val("energy-kcal");
  if (kcal == null) { var kj = val("energy-kj"); if (kj == null) kj = val("energy"); if (kj != null) kcal = kj / 4.184; }
  if (kcal == null || kcal > 900) return null;
  var r1 = function (x) { return x == null ? null : Math.round(x * 10) / 10; };
  var per = { kcal: Math.round(kcal), protein: r1(val("proteins")), fat: r1(val("fat")), carb: r1(val("carbohydrates")) };
  var extra = { fiber: r1(val("fiber")), polyols: r1(val("polyols")), alcohol: r1(val("alcohol")) };
  var ml = /ml/i.test(String(p.product_quantity_unit || "") + String(p.nutrition_data_per || ""));
  var ports = [], pq = Number(p.product_quantity), u = ml ? "ml" : "g";
  if (sq > 0 && sq <= MAX_G) ports.push({ label: "一份（标签）" + Math.round(sq) + u, grams: Math.round(sq) });
  if (pq > 0 && pq <= MAX_G && Math.round(pq) !== Math.round(sq)) ports.push({ label: "整包 " + Math.round(pq) + u, grams: Math.round(pq) });
  if (!ports.some(function (x) { return x.grams === 100; })) ports.push({ label: "100 " + u, grams: 100 });
  var dp = ports[0].label;
  if (!(sq > 0) && !(pq > 0 && pq <= 500)) dp = "100 " + u;
  return { code: code, name: offName(p, code), per_100g: per, extra: extra, portions: ports, default_portion: dp, ml: ml };
}
