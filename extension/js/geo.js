// Adlany's — shared geometry: shapes as Photoshop/Illustrator subpaths [{op, pts:[[ax,ay,inX,inY,outX,outY],...]}].
var Geo = (function () {
  function P(x, y) { return [x, y, x, y, x, y]; }
  function rect(x, y, w, h) { return [P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h)]; }
  function rrect(x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2)); if (r < 0.5) return rect(x, y, w, h);
    var k = 0.5523 * r;
    return [
      [x + r, y, x + r - k, y, x + r, y], [x + w - r, y, x + w - r, y, x + w - r + k, y],
      [x + w, y + r, x + w, y + r - k, x + w, y + r], [x + w, y + h - r, x + w, y + h - r, x + w, y + h - r + k],
      [x + w - r, y + h, x + w - r + k, y + h, x + w - r, y + h], [x + r, y + h, x + r, y + h, x + r - k, y + h],
      [x, y + h - r, x, y + h - r + k, x, y + h - r], [x, y + r, x, y + r, x, y + r - k]
    ];
  }
  function circle(cx, cy, r) { var k = 0.5523 * r; return [[cx, cy - r, cx - k, cy - r, cx + k, cy - r], [cx + r, cy, cx + r, cy - k, cx + r, cy + k], [cx, cy + r, cx + k, cy + r, cx - k, cy + r], [cx - r, cy, cx - r, cy + k, cx - r, cy - k]]; }
  function poly(list) { return list.map(function (p) { return P(p[0], p[1]); }); }
  // convex/concave polygon with rounded corners -> bezier points (corner radius limited by the edges)
  function roundPoly(pts, r) {
    var n = pts.length, out = [];
    if (r < 0.5) return poly(pts);
    for (var i = 0; i < n; i++) {
      var a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n];
      var v1 = [a[0] - b[0], a[1] - b[1]], v2 = [c[0] - b[0], c[1] - b[1]], l1 = Math.hypot(v1[0], v1[1]), l2 = Math.hypot(v2[0], v2[1]);
      if (l1 < 1e-6 || l2 < 1e-6) { out.push(P(b[0], b[1])); continue; }
      var u1 = [v1[0] / l1, v1[1] / l1], u2 = [v2[0] / l2, v2[1] / l2];
      var cos = Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1])), ang = Math.acos(cos);
      if (ang > Math.PI - 0.01) { out.push(P(b[0], b[1])); continue; }
      var tanH = Math.tan(ang / 2), d = Math.min(r / tanH, l1 * 0.45, l2 * 0.45), rr = d * tanH;
      var p1 = [b[0] + u1[0] * d, b[1] + u1[1] * d], p2 = [b[0] + u2[0] * d, b[1] + u2[1] * d];
      var turn = Math.PI - ang, k = 4 / 3 * Math.tan(turn / 4) * rr;
      out.push([p1[0], p1[1], p1[0], p1[1], p1[0] - u1[0] * k, p1[1] - u1[1] * k]);
      out.push([p2[0], p2[1], p2[0] - u2[0] * k, p2[1] - u2[1] * k, p2[0], p2[1]]);
    }
    return out;
  }
  function toD(subs) {
    return subs.map(function (s) {
      var p = s.pts, d = "M" + f(p[0][0]) + " " + f(p[0][1]);
      for (var i = 1; i <= p.length; i++) { var a = p[i - 1], b = p[i % p.length]; d += "C" + f(a[4]) + " " + f(a[5]) + " " + f(b[2]) + " " + f(b[3]) + " " + f(b[0]) + " " + f(b[1]); }
      return d + "Z";
    }).join("");
  }
  function f(v) { return Math.round(v * 100) / 100; }
  function bounds(items) {
    var l = 1e9, t = 1e9, r = -1e9, b = -1e9;
    items.forEach(function (it) { it.subs.forEach(function (s) { s.pts.forEach(function (q) { if (q[0] < l) l = q[0]; if (q[0] > r) r = q[0]; if (q[1] < t) t = q[1]; if (q[1] > b) b = q[1]; }); }); });
    return { l: l, t: t, r: r, b: b, w: r - l, h: b - t };
  }
  function move(items, dx, dy) {
    items.forEach(function (it) { it.subs.forEach(function (s) { s.pts = s.pts.map(function (q) { return [q[0] + dx, q[1] + dy, q[2] + dx, q[3] + dy, q[4] + dx, q[5] + dy]; }); }); });
    return items;
  }
  // items -> standalone SVG (preview / export)
  function svg(items, w, h, bg) {
    var out = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + f(w) + " " + f(h) + '" width="' + f(w) + '" height="' + f(h) + '">';
    if (bg) out += '<rect width="100%" height="100%" fill="' + bg + '"/>';
    items.forEach(function (it) { out += '<path fill-rule="evenodd" fill="' + it.color + '"' + (it.opacity !== undefined && it.opacity < 100 ? ' opacity="' + it.opacity / 100 + '"' : "") + ' d="' + toD(it.subs) + '"/>'; });
    return out + "</svg>";
  }
  return { rect: rect, rrect: rrect, circle: circle, poly: poly, roundPoly: roundPoly, toD: toD, bounds: bounds, move: move, svg: svg };
})();
if (typeof module !== "undefined") module.exports = Geo;
