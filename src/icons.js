/* 图标（v2.6）：统一用线条图标，颜色跟着文字走，不再用各家手机长得不一样的表情符号。
   都是 24×24 画布、线宽 1.8；icon(name) 返回一段 SVG，大小由 .ic 的 font-size 决定（1em 见方）。 */
var P = {
  camera: '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.4-2.2h6.2L16.5 7h2A1.5 1.5 0 0 1 20 8.5v9A1.5 1.5 0 0 1 18.5 19h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="12.8" r="3.4"/>',
  barcode: '<path d="M4 6v12M7.5 6v12M10.5 6v12M13 6v12M16.5 6v12M20 6v12"/>',
  mic: '<rect x="9" y="3.5" width="6" height="10.5" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m15.5 15.5 4.5 4.5"/>',
  spark: '<path d="M12 4l1.8 5.2L19 11l-5.2 1.8L12 18l-1.8-5.2L5 11l5.2-1.8zM19 16.5v4M17 18.5h4"/>',
  x: '<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>',
  help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.7 9.6a2.4 2.4 0 1 1 3.5 2.1c-.8.45-1.2.9-1.2 1.8M12 16.4v.1"/>',
  edit: '<path d="M5 19l.8-3.6L16 5.2l2.8 2.8L8.6 18.2zM14 7.2l2.8 2.8"/>',
  chev: '<path d="m9.5 6 6 6-6 6"/>',
  day: '<rect x="4" y="5.5" width="16" height="14.5" rx="2"/><path d="M4 10h16M8.5 3.500v4M15.5 3.500v4"/>',
  scale: '<path d="M4.5 4.5v15h15M8 14.5l3.5-4.2 3 2.6L19 7"/>',
  book: '<path d="M5 5.500A1.5 1.5 0 0 1 6.5 4H19v13H6.500A1.5 1.5 0 0 0 5 18.500zM5 18.500A1.5 1.5 0 0 0 6.5 20H19v-3M9 8.500h6"/>',
  share: '<path d="M12 15V4M8 7.5 12 4l4 3.500M6 11H5v9h14v-9h-1"/>',
  check: '<path d="m5.5 12.5 4.2 4.2 8.8-9.2"/>'
};
export function icon(name) {
  return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + P[name] + '</svg>';
}
