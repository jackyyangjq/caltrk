/* ── 食物名（v2.7，用户要求「纯英文名字」）────────────────────
   tidyName  条形码和 AI 给的名字统一写法：品牌按官方写法，实词首字母大写，不整词大写，去掉 ®™
   matcher   搜索：名字全是英文了，用中文照样搜得到（旧中文名存在 aka 里；没有中文名的按 FOOD_WORDS 翻成英文找）
   都是纯函数，tests/unit/names.test.js 覆盖。 */
export function hasZh(s) { return /[\u3400-\u9fff]/.test(String(s || "")); }

/* 品牌的官方写法：[匹配, 写法]；新遇到的往后加 */
var BRANDS = [
  [/\btesco finest\b/gi, "Tesco Finest"], [/\btesco\b/gi, "Tesco"], [/\bmarks (?:&|and) spencers?'?s?\b/gi, "M&S"], [/\bm ?& ?s\b/gi, "M&S"],
  [/\bco-?op\b/gi, "Co-op"], [/\bsainsbury[’']?s\b/gi, "Sainsbury's"], [/\bm[uü]ller\b/gi, "Müller"], [/\bh[aä]agen[- ]?dazs\b/gi, "Häagen-Dazs"],
  [/\bitsu\b/gi, "itsu"], [/\busn\b/gi, "USN"], [/\bmcdonald[’']?s\b/gi, "McDonald's"], [/\bwarburtons\b/gi, "Warburtons"], [/\bjason[’']?s\b/gi, "Jason's"],
  [/\bben ?(?:&|and) ?jerry[’']?s\b/gi, "Ben & Jerry's"], [/\bkellogg[’']?s\b/gi, "Kellogg's"], [/\bbluelab\b/gi, "BlueLab"], [/\bpepsico\b/gi, "PepsiCo"], [/\bmyprotein\b/gi, "Myprotein"]
];
var SMALL = {}, ACRONYM = {};
"and with in of on the a an or for from to by de la le du au aux al en et".split(" ").forEach(function (w) { SMALL[w] = 1; });
"BBQ BLT UHT KFC USN IPA UK USA USDA XL XXL PB BCAA EAA MCT GF DHA ABC HP NYC".split(" ").forEach(function (w) { ACRONYM[w] = 1; });
function cap(w) { return w.replace(/^([^a-zà-ÿ]*)([a-zà-ÿ])/, function (m, p, c) { return p + c.toUpperCase(); }); }
export function tidyName(s) {
  s = String(s == null ? "" : s).replace(/[®™©]/g, "").replace(/\s+/g, " ").replace(/^[\s,;·-]+|[\s,;·-]+$/g, "");
  if (!s || hasZh(s)) return s;
  var letters = s.replace(/[^A-Za-zÀ-ÿ]/g, ""), shout = letters.length > 3 && letters === letters.toUpperCase();
  s = s.split(" ").map(function (w, i) {
    if (/^\(?\d+(\.\d+)?(g|kg|ml|cl|l|%)?\)?$/i.test(w)) return w.replace(/(KG|G|ML|CL)\b/i, function (u) { return u.toLowerCase(); });
    return w.split(/(?<=[-/(])/).map(function (p, j) {
      var bare = p.replace(/[^A-Za-zÀ-ÿ]/g, "");
      if (!bare || ACRONYM[bare]) return p;
      /* 整词大写：四个字母以上，或者整个名字都是大写，才改；短的（XL、PB）留着 */
      if (bare === bare.toUpperCase() && bare.length > 1 && (shout || bare.length > 3)) { p = p.toLowerCase(); bare = bare.toLowerCase(); }
      /* 虚词小写；括号里收尾的（Skin On）、连字符后面的（Bone-In）、产品名里的 The 不动 */
      if (SMALL[bare.toLowerCase()] && i > 0 && j === 0 && !/[()]/.test(p) && bare !== "The") return bare === bare.toUpperCase() && bare.length === 1 ? p : p.toLowerCase();
      return bare === bare.toLowerCase() ? cap(p) : p;
    }).join("");
  }).join(" ");
  BRANDS.forEach(function (b) { s = s.replace(b[0], b[1]); });
  return s.replace(/^(\S+) \1\b/i, "$1").replace(/ And /g, " & ").replace(/ and /g, " & ");
}

/* 中文食物词 → 英文名里会用的词（| 隔开几种说法）。最长的先匹配：「牛奶」先于「奶」 */
var FOOD_WORDS = {
  "酸奶": "yogurt", "优格": "yogurt", "希腊": "greek", "牛奶": "milk", "奶": "milk|cream|yogurt", "全脂": "whole|full-fat", "半脱脂": "semi-skimmed", "脱脂": "skimmed|fat free|0%",
  "奶酪": "cheese", "芝士": "cheese", "干酪": "cheese", "马苏里拉": "mozzarella", "切达": "cheddar", "黄油": "butter", "奶油": "cream", "冰淇淋": "ice cream", "雪糕": "ice cream",
  "鸡胸": "chicken breast", "鸡腿": "chicken thigh|chicken leg|drumstick", "鸡翅": "chicken wing", "鸡蛋": "egg", "鸡肉": "chicken", "鸡": "chicken", "蛋": "egg", "鸭": "duck", "火鸡": "turkey",
  "牛肉": "beef|steak", "牛排": "steak", "牛": "beef|steak", "猪排": "pork", "猪肉": "pork", "猪": "pork", "羊肉": "lamb", "羊": "lamb", "培根": "bacon", "火腿": "ham", "香肠": "sausage|frankfurter|salami",
  "肉末": "mince", "肉丸": "meatball", "汉堡": "burger|pounder", "肉": "beef|pork|lamb|chicken|meat|mince", "三文鱼": "salmon", "金枪鱼": "tuna", "吞拿鱼": "tuna", "鳕鱼": "cod|haddock", "巴沙鱼": "basa",
  "虾": "prawn|shrimp", "鱼": "fish|salmon|tuna|cod|haddock|basa|mackerel|sea bass", "海鲜": "seafood", "寿司": "sushi",
  "米饭": "rice", "饭": "rice", "米": "rice", "炒饭": "fried rice", "面条": "noodle", "意面": "pasta|spaghetti|penne|tagliatelle|lasagne", "意大利面": "pasta|spaghetti", "千层面": "lasagne", "拉面": "ramen|noodle", "面包": "bread|loaf|boule|sourdough|baguette|bun|roll",
  "吐司": "toast|bread", "贝果": "bagel", "可颂": "croissant", "牛角包": "croissant", "面": "noodle|pasta|spaghetti", "燕麦": "oat|porridge|granola|muesli", "麦片": "oat|granola|muesli|cereal|porridge", "格兰诺拉": "granola",
  "披萨": "pizza", "三明治": "sandwich", "卷饼": "wrap|tortilla|burrito", "饺子": "dumpling|gyoza", "馒头": "mantou|bun", "包子": "bao|bun", "蛋糕": "cake", "饼干": "biscuit|cookie|cracker", "司康": "scone", "松饼": "pancake|muffin|crumpet",
  "薯条": "chip|fries", "薯片": "crisp", "土豆": "potato", "红薯": "sweet potato", "玉米": "sweetcorn|corn", "番茄": "tomato", "西红柿": "tomato", "黄瓜": "cucumber", "胡萝卜": "carrot", "西兰花": "broccoli", "花菜": "cauliflower",
  "菠菜": "spinach", "生菜": "lettuce", "白菜": "chinese leaf|pak choi|cabbage", "卷心菜": "cabbage", "蘑菇": "mushroom", "洋葱": "onion", "青椒": "pepper", "辣椒": "chilli|pepper", "茄子": "aubergine", "西葫芦": "courgette", "芦笋": "asparagus",
  "沙拉": "salad", "蔬菜": "vegetable|salad|greens", "豆腐": "tofu", "豆": "bean|pea|lentil|chickpea", "鹰嘴豆": "chickpea|houmous", "汤": "soup|broth", "咖喱": "curry|masala|korma", "炒": "stir-fry|stir-fried|fried", "烤": "roast|baked|grilled", "煎": "fried", "炸": "fried|breaded",
  "苹果": "apple", "香蕉": "banana", "橙子": "orange", "橙": "orange", "橘子": "mandarin|easy peeler|clementine|satsuma", "葡萄": "grape", "草莓": "strawberr", "蓝莓": "blueberr", "树莓": "raspberr", "芒果": "mango", "菠萝": "pineapple", "西瓜": "watermelon", "瓜": "melon",
  "猕猴桃": "kiwi", "奇异果": "kiwi", "桃": "peach|nectarine", "李子": "plum", "梨": "pear", "樱桃": "cherr", "牛油果": "avocado", "柠檬": "lemon", "水果": "fruit",
  "坚果": "nut|almond|cashew|walnut|pistachio", "杏仁": "almond", "核桃": "walnut", "腰果": "cashew", "花生酱": "peanut butter", "花生": "peanut", "巧克力": "chocolate", "糖": "sugar|sweets|candy", "蜂蜜": "honey", "果酱": "jam",
  "香草": "vanilla", "焦糖": "caramel", "抹茶": "matcha", "椰子": "coconut", "肉桂": "cinnamon", "蛋白粉": "whey|protein powder|protein", "蛋白": "protein|whey|egg white", "能量棒": "bar", "棒": "bar",
  "咖啡": "coffee|latte|cappuccino|americano|flat white", "拿铁": "latte", "茶": "tea", "可乐": "cola|coke|pepsi", "果汁": "juice|smoothie", "汁": "juice", "啤酒": "beer|lager|ale|ipa", "红酒": "red wine", "酒": "wine|beer|cider|lager", "水": "water", "饮料": "drink|juice|cola",
  "酱油": "soy sauce", "蚝油": "oyster sauce", "橄榄油": "olive oil", "油": "oil", "酱": "sauce|mayo|ketchup|pesto|dip", "蛋黄酱": "mayo", "醋": "vinegar", "盐": "salt", "泡菜": "kimchi", "韩式": "korean", "泰式": "thai", "日式": "japanese|teriyaki|katsu", "墨西哥": "mexican", "中式": "chinese",
  "低脂": "low fat|light", "无糖": "sugar-free|zero|no sugar", "全麦": "wholemeal", "烟熏": "smoked", "辣": "spicy|chilli|hot", "甜": "sweet", "生": "raw", "熟": "cooked"
};
var MAX_WORD = Object.keys(FOOD_WORDS).reduce(function (m, k) { return Math.max(m, k.length); }, 0);
var SKIP = {};
"的味片块个包袋盒瓶罐装和加配".split("").forEach(function (c) { SKIP[c] = 1; });

/* 同一个词的不同拼法统一成一种，两边都过一遍 */
function plain(s) {
  return String(s || "").toLowerCase().replace(/[’]/g, "'").replace(/yoghourt|yoghurt/g, "yogurt").replace(/hummus|humous/g, "houmous")
    .replace(/chili(?!l)|chilly/g, "chilli").replace(/ü/g, "u").replace(/[äà]/g, "a").replace(/[éèê]/g, "e").replace(/&/g, " & ").replace(/\s+/g, " ").trim();
}
/* 一段中文切成词，每个词给出英文说法；有不认识的字就给 null（只能靠整段对上中文名） */
export function zhWords(s) {
  var out = [], i = 0;
  while (i < s.length) {
    var n = Math.min(MAX_WORD, s.length - i), hit = null;
    for (; n > 0; n--) if (FOOD_WORDS.hasOwnProperty(s.substr(i, n))) { hit = s.substr(i, n); break; }
    if (hit) { out.push(FOOD_WORDS[hit].split("|")); i += hit.length; }
    else if (SKIP[s[i]]) i++;
    else return null;
  }
  return out.length ? out : null;
}
/* 给一个搜索词，返回「这样食物对不对得上」的函数（只切一次词，几百条食物逐条比） */
export function matcher(query) {
  var q = plain(query);
  if (!q) return function () { return true; };
  var parts = (q.match(/[\u3400-\u9fff]+|[^\s\u3400-\u9fff]+/g) || []).filter(function (p) { return /[a-z0-9\u3400-\u9fff%]/.test(p); }).map(function (p) {
    if (hasZh(p)) return { zh: p, en: zhWords(p) };
    return { w: p.length > 3 ? p.replace(/(ie)?s$/, "") : p };   /* eggs 也能找到 egg */
  });
  return function (f) {
    var hay = plain(f.name + "|" + (f.aka || "")), words = " " + hay.replace(/[^a-z0-9%\u3400-\u9fff']+/g, " ") + " ";
    if (hay.indexOf(q) >= 0 || (/^[a-z0-9-]{3,}$/.test(q) && String(f.id).indexOf(q) >= 0)) return true;
    return parts.length > 0 && parts.every(function (p) {
      if (p.w) return hay.indexOf(p.w) >= 0;
      if (hay.indexOf(p.zh) >= 0) return true;
      return !!p.en && p.en.every(function (alts) {
        return alts.some(function (a) { return words.indexOf(" " + a.replace(/-/g, " ")) >= 0; });   /* 从词头对起：茶 tea 不能对上 steak */
      });
    });
  };
}
