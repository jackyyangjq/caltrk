/* ── Claude API 的纯函数部分（tests/unit/claude.test.js 覆盖）：结构化输出的 schema、
   照片转内容块、从回复里取文字、错误提示。发请求和界面在 ai.js。
   这里不 import SDK：SDK 按需加载（见 ai.js loadSdk），错误分类要用的 SDK 由调用方传进来。 */

/* 结构化输出（output_config.format）：接口保证回复就是这个结构的 JSON。
   接口要求每个对象都写 additionalProperties: false；数值范围它不管（不支持 minimum/maximum），
   照旧由 lib/parse.js 夹逼和丢弃。所有字段都必填，没有的值用 null。 */
function obj(props) {
  return { type: "object", properties: props, required: Object.keys(props), additionalProperties: false };
}
var NUM = { type: "number" }, STR = { type: "string" }, BOOL = { type: "boolean" };
var NUM_OR_NULL = { anyOf: [NUM, { type: "null" }] }, STR_OR_NULL = { anyOf: [STR, { type: "null" }] };
var PER100 = obj({ kcal: NUM, protein: NUM, fat: NUM, carb: NUM });
var PORTIONS = { type: "array", items: obj({ label: STR, grams: NUM }) };
/* 包装上看不到、又估不出来的数可以是 null（0 只留给真的是 0 的东西） */
var PER100_OR_NULL = obj({ kcal: NUM_OR_NULL, protein: NUM_OR_NULL, fat: NUM_OR_NULL, carb: NUM_OR_NULL });
/* name 是英文名，zh 是对应的中文名（只用来搜索） */
export var SCHEMA_LABEL = obj({
  name: STR, zh: STR, per_100g: PER100_OR_NULL, portions: PORTIONS, default_portion: STR,
  pack_grams: NUM_OR_NULL, pack_kcal: NUM_OR_NULL, note: STR,
  read: obj({ kcal: BOOL, protein: BOOL, fat: BOOL, carb: BOOL }),
  search: STR, barcode: STR_OR_NULL, alcohol: NUM
});
var MEAL_ITEMS = { type: "array", items: obj({ name: STR, zh: STR, grams: NUM, per_100g: PER100, portions: PORTIONS }) };
export var SCHEMA_MEAL = obj({ items: MEAL_ITEMS, note: STR });
/* 「AI 记录」一个键（v2.6）：先判断是一种包装食品还是一餐，再填对应的那一半，另一半是 null / 空数组。
   kind 放第一个：模型按这里的顺序写，先定类型再写内容 */
export var SCHEMA_PHOTO = obj({
  kind: { type: "string", enum: ["package", "meal"] },
  package: { anyOf: [SCHEMA_LABEL, { type: "null" }] },
  items: MEAL_ITEMS, note: STR
});

/* 批量起英文名（rename.js）：n 是用户给的编号 */
export var SCHEMA_NAMES = obj({ names: { type: "array", items: obj({ n: NUM, name: STR }) } });

/* 照片（canvas 导出的 data:image/jpeg;base64,…）→ Claude 的 image 内容块 */
export function imageBlock(dataUrl) {
  var m = /^data:([^;,]+);base64,(.*)$/.exec(String(dataUrl));
  if (!m) throw new Error("图片格式不对");
  return { type: "image", source: { type: "base64", media_type: m[1], data: m[2] } };
}

/* 回复 → 文字。被拒、被截断、没有文字都当失败；思考块、联网搜索的过程块跳过，
   联网搜索时文字会按引用切成好几段，按顺序拼回去 */
export function replyText(r) {
  if (!r) throw new Error("空回复");
  if (r.stop_reason === "refusal") {
    throw new Error("Claude 拒绝了这次请求" + (r.stop_details && r.stop_details.category ? "（" + r.stop_details.category + "）" : "") +
      "，换张照片或换个说法再试");
  }
  if (r.stop_reason === "max_tokens") throw new Error("回复太长被截断了");
  var txt = (r.content || []).filter(function (b) { return b && b.type === "text"; }).map(function (b) { return b.text; }).join("");
  if (!txt.trim()) throw new Error("空回复");
  return txt;
}

/* 出错时给人看的一句话：按 SDK 的错误类型分，不去匹配错误文字。
   Anthropic：SDK 的默认导出（没加载成功时为 null）；waitedS：从发出到失败一共等了几秒（SDK 会自动重试，可能不止一次超时） */
export function aiErrText(e, waitedS, Anthropic) {
  if (!Anthropic) return e && e.message ? e.message : String(e);
  if (e instanceof Anthropic.APIConnectionTimeoutError) return "超时：等了约 " + waitedS + " 秒没回复，网络慢或服务忙，过会儿再试";
  if (e instanceof Anthropic.APIConnectionError) return "连不上 Anthropic：检查一下网络";
  if (e instanceof Anthropic.APIError && e.status) {
    var msg = e.error && e.error.error && e.error.error.message ? String(e.error.error.message).slice(0, 160) : "";
    var why = e instanceof Anthropic.AuthenticationError ? "密钥无效：去「导出」页重新粘贴 Anthropic 密钥"
      : e instanceof Anthropic.PermissionDeniedError ? "这个密钥没有权限"
      : e instanceof Anthropic.RateLimitError ? "请求太频繁或到了用量上限，稍后再试；用量和上限在 Claude Console 里看"
      : e.status === 529 ? "Anthropic 服务繁忙，稍后再试"
      : e instanceof Anthropic.InternalServerError ? "Anthropic 服务出错，稍后再试"
      : "";
    return "HTTP " + e.status + (why ? "（" + why + "）" : "") + (msg ? "：" + msg : "");
  }
  return e && e.message ? e.message : String(e);
}
