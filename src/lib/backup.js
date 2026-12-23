/* 备份里那条在这台手机上已经改过份量（改了会换 id，原来的记在 was 里），或者反过来备份里是改过的、
   手机上是原来那条：都算同一条，不再加进来，免得一样东西记两遍 */
export function dropEdited(cur, add) {
  var ids = {}, was = {};
  cur.forEach(function (x) { ids[x.id] = 1; (x.was || []).forEach(function (w) { was[w] = 1; }); });
  return (Array.isArray(add) ? add : []).filter(function (x) {
    return !x || typeof x !== "object" || !(was[x.id] || (Array.isArray(x.was) && x.was.some(function (w) { return ids[w] || was[w]; })));
  });
}
export function mergeMissing(cur, add, keyFn) {
  var seen = {}, n = 0;
  cur.forEach(function (x) { seen[keyFn(x)] = 1; });
  (Array.isArray(add) ? add : []).forEach(function (x) {
    if (!x || typeof x !== "object") return;
    var k = keyFn(x);
    if (k == null || seen[k]) return;
    seen[k] = 1; cur.push(x); n++;
  });
  return n;
}
