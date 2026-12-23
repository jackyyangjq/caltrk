import { BUILD } from "../build.js";
import { icon } from "../icons.js";
import { esc } from "../lib/util.js";
import { openSheet } from "../sheets.js";
import { QUICK_N } from "../lib/quick.js";

/* ── 问号里的说明（v2.8）────────────────────────────────────
   原来这些小字常年铺在页面上占地方；收进各块标题旁边的问号，点了才看。 */
function texts(k) {
  if (k === "today") return ["剩余和三大营养素", [
    "每天的目标是 " + BUILD.kcal_target + " kcal。三大营养素的上限由它拆出来：蛋白 " + BUILD.protein_target + " g 优先，碳水 " + BUILD.carb_target + " g，脂肪 " + BUILD.fat_target + " g。",
    "「按这样吃，每周约多少公斤」用基准消耗 " + BUILD.tdee + " kcal 减去摄入算出来。基准消耗是用你的晨重校准出的常数，不是当天实测。只有打开了「记全了」的那天才显示，没记完时算出来会偏瘦。",
    "带「估」字、没有克数的条目只计热量，不计营养素。"]];
  if (k === "quick") return ["快速记录", [
    "点名字：按常用份量（一勺、一个、一包）记一条。",
    "下面有「上次 N g」时点它：按你上次称的克数记。两种差不到 25 kcal 就不另外显示。",
    "实线的是你加的，新加的在前；淡色虚线的是按最近常吃自动补的，你加的不满 " + QUICK_N + " 个才补。",
    "要换食物点「编辑」。记错了可以撤销，也可以点今天的记录改份量。"]];
  if (k === "week") return ["过去 7 天", [
    "每根柱子是一天的摄入，虚线是目标 " + BUILD.kcal_target + " kcal；超过目标的柱子变色。日期下面有勾的是记全了的日子，空框是没有记录的日子。",
    "点一根柱子就翻到那天，可以补记、改记录、补打「记全了」。",
    "单日波动很大，看有没有吃超以日均为准，看体重以晨重均值为准。记录不足 4 天或晨称少于 3 次时，均值只能参考。"]];
  return ["训练", ["点一下选练了什么，拖动改时长。消耗按你手表的实测均值折算，只作记录，不会加到能吃的额度里。"]];
}
export function helpBtn(k) { return '<button class="q-help" data-act="help" data-k="' + k + '" aria-label="说明">' + icon("help") + '</button>'; }
export function openHelp(k) {
  var t = texts(k);
  openSheet('<div class="sheet-h"><div class="nm">' + esc(t[0]) + '</div></div><div class="sheet-b">' +
    t[1].map(function (x) { return '<div class="help-p">' + esc(x) + '</div>'; }).join("") +
    '<button class="btn plain" data-act="close-sheet">知道了</button></div>');
}
