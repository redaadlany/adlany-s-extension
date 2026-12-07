// Adlany's — SVG path data -> Photoshop path points (cubic Béziers), with correct holes.
var SvgPath = (function () {
  function tokenize(d) {
    var out = [], re = /([MmLlHhVvCcSsQqTtAaZz])|(-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/g, m;
    while ((m = re.exec(d))) out.push(m[1] ? m[1] : parseFloat(m[2]));
    return out;
  }
  // arc -> cubic segments (endpoint parameterization, SVG spec F.6)
  function arcToCubics(x1, y1, rx, ry, phi, fa, fs, x2, y2) {
    if (rx === 0 || ry === 0) return [[x1, y1, x2, y2, x2, y2]];
    var sinp = Math.sin(phi * Math.PI / 180), cosp = Math.cos(phi * Math.PI / 180);
    var dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
    var x1p = cosp * dx + sinp * dy, y1p = -sinp * dx + cosp * dy;
    rx = Math.abs(rx); ry = Math.abs(ry);
    var lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
    if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
    var num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p, den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
    var co = Math.sqrt(Math.max(0, num / den)) * (fa === fs ? -1 : 1);
    var cxp = co * rx * y1p / ry, cyp = -co * ry * x1p / rx;
    var cx = cosp * cxp - sinp * cyp + (x1 + x2) / 2, cy = sinp * cxp + cosp * cyp + (y1 + y2) / 2;
    function ang(ux, uy, vx, vy) { var a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy); return a; }
    var t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
    var dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
    if (!fs && dt > 0) dt -= 2 * Math.PI; else if (fs && dt < 0) dt += 2 * Math.PI;
    var n = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2))), seg = dt / n, out = [];
    var k = 4 / 3 * Math.tan(seg / 4);
    function pt(t) { var c = Math.cos(t), s = Math.sin(t); return [cx + rx * c * cosp - ry * s * sinp, cy + rx * c * sinp + ry * s * cosp, -rx * s * cosp - ry * c * sinp, -rx * s * sinp + ry * c * cosp]; }
    for (var i = 0; i < n; i++) {
      var a = t1 + i * seg, b = a + seg, A = pt(a), B = pt(b);
      out.push([A[0] + k * A[2], A[1] + k * A[3], B[0] - k * B[2], B[1] - k * B[3], B[0], B[1]]);
    }
    out[out.length - 1][4] = x2; out[out.length - 1][5] = y2;
    return out;
  }
  // -> [{x,y, segs:[[c1x,c1y,c2x,c2y,x,y],...], closed}]
  function parse(d) {
    var t = tokenize(d), i = 0, cmd = "", subs = [], cur = null, x = 0, y = 0, sx = 0, sy = 0, lcx = null, lcy = null, lqx = null, lqy = null;
    function n() { return t[i++]; }
    function isNum() { return typeof t[i] === "number"; }
    function start(px, py) { cur = { x: px, y: py, segs: [], closed: false }; subs.push(cur); sx = px; sy = py; }
    function ensure() { if (!cur) start(x, y); }
    function cubic(c1x, c1y, c2x, c2y, ex, ey) { ensure(); cur.segs.push([c1x, c1y, c2x, c2y, ex, ey]); lcx = c2x; lcy = c2y; x = ex; y = ey; }
    function line(ex, ey) { ensure(); cur.segs.push([x, y, ex, ey, ex, ey]); x = ex; y = ey; }
    while (i < t.length) {
      if (!isNum()) cmd = n();
      var rel = cmd === cmd.toLowerCase() && cmd !== "z" ? true : false, C = cmd.toUpperCase();
      var ox = rel ? x : 0, oy = rel ? y : 0, keepC = false, keepQ = false;
      switch (C) {
        case "M": x = n() + ox; y = n() + oy; start(x, y); cmd = rel ? "l" : "L"; break;
        case "L": line(n() + ox, n() + oy); break;
        case "H": line(n() + ox, y); break;
        case "V": line(x, n() + oy); break;
        case "C": var a = n() + ox, b = n() + oy, c = n() + ox, d2 = n() + oy; cubic(a, b, c, d2, n() + ox, n() + oy); keepC = true; break;
        case "S": var rx1 = lcx !== null ? 2 * x - lcx : x, ry1 = lcy !== null ? 2 * y - lcy : y, c2x = n() + ox, c2y = n() + oy; cubic(rx1, ry1, c2x, c2y, n() + ox, n() + oy); keepC = true; break;
        case "Q": var qx = n() + ox, qy = n() + oy, ex = n() + ox, ey = n() + oy;
          cubic(x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), ex + 2 / 3 * (qx - ex), ey + 2 / 3 * (qy - ey), ex, ey); lqx = qx; lqy = qy; keepQ = true; break;
        case "T": var tqx = lqx !== null ? 2 * x - lqx : x, tqy = lqy !== null ? 2 * y - lqy : y, tex = n() + ox, tey = n() + oy;
          cubic(x + 2 / 3 * (tqx - x), y + 2 / 3 * (tqy - y), tex + 2 / 3 * (tqx - tex), tey + 2 / 3 * (tqy - tey), tex, tey); lqx = tqx; lqy = tqy; keepQ = true; break;
        case "A": var arx = n(), ary = n(), rot = n(), fa = n(), fs = n(), ax = n() + ox, ay = n() + oy;
          ensure(); arcToCubics(x, y, arx, ary, rot, fa, fs, ax, ay).forEach(function (s) { cur.segs.push(s); }); x = ax; y = ay; break;
        case "Z": if (cur) { cur.closed = true; } x = sx; y = sy; cur = null; break;
        default: i++;
      }
      if (!keepC) { lcx = lcy = null; }
      if (!keepQ) { lqx = lqy = null; }
    }
    return subs.filter(function (s) { return s.segs.length; });
  }
  function flatten(sub) {
    var pts = [[sub.x, sub.y]], px = sub.x, py = sub.y;
    sub.segs.forEach(function (s) {
      for (var k = 1; k <= 6; k++) {
        var t = k / 6, u = 1 - t;
        pts.push([u * u * u * px + 3 * u * u * t * s[0] + 3 * u * t * t * s[2] + t * t * t * s[4], u * u * u * py + 3 * u * u * t * s[1] + 3 * u * t * t * s[3] + t * t * t * s[5]]);
      }
      px = s[4]; py = s[5];
    });
    return pts;
  }
  function area(p) { var a = 0; for (var i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] + p[i][0]) * (p[j][1] - p[i][1]); return a / 2; }
  function winding(pt, poly) {
    var wn = 0, x = pt[0], y = pt[1];
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var a = poly[j], b = poly[i];
      if (a[1] <= y) { if (b[1] > y && (b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1]) > 0) wn++; }
      else if (b[1] <= y && (b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1]) < 0) wn--;
    }
    return wn;
  }
  // d + viewBox -> Photoshop subpaths in pixels: [{op:"add"|"sub", pts:[[ax,ay,lx,ly,rx,ry],...]}]
  // mat = optional SVG transform [a,b,c,d,e,f] applied first; evenodd = SVG fill-rule
  function applyMat(subs, m) {
    if (!m) return subs;
    function T(x, y) { return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
    return subs.map(function (s) {
      var p = T(s.x, s.y);
      return { x: p[0], y: p[1], closed: s.closed, segs: s.segs.map(function (g) { var a = T(g[0], g[1]), b = T(g[2], g[3]), c = T(g[4], g[5]); return [a[0], a[1], b[0], b[1], c[0], c[1]]; }) };
    });
  }
  function toPhotoshop(d, vbW, vbH, box, mat, evenodd, vbX, vbY) {
    var sc = Math.min(box.w / vbW, box.h / vbH), ox = box.x + (box.w - vbW * sc) / 2 - (vbX || 0) * sc, oy = box.y + (box.h - vbH * sc) / 2 - (vbY || 0) * sc;
    function X(v) { return ox + v * sc; } function Y(v) { return oy + v * sc; }
    var subs = applyMat(parse(d), mat), polys = subs.map(flatten), dirs = polys.map(function (p) { return area(p) < 0 ? 1 : -1; });   // same sign convention as winding()
    var out = subs.map(function (s, idx) {
      // nonzero rule: is the inside of this contour filled, and is the outside?
      // vote over several points of the contour (a single point can sit on another contour's edge)
      var P = polys[idx], votes = 0, depth = 0, nT = Math.min(7, P.length);
      for (var tI = 0; tI < nT; tI++) {
        var test = P[Math.floor((tI + 0.5) * P.length / nT)], wn = 0, dd = 0;
        for (var j = 0; j < polys.length; j++) if (j !== idx) { var w = winding(test, polys[j]); wn += w; if (w) dd++; }
        if ((wn + dirs[idx]) === 0 && wn !== 0) votes++;
        depth += dd;
      }
      depth = depth / nT;
      var isHole = evenodd ? (Math.round(depth) % 2 === 1) : votes * 2 > nT;
      var pts = [[X(s.x), Y(s.y), X(s.x), Y(s.y), X(s.x), Y(s.y)]];
      s.segs.forEach(function (g) {
        pts[pts.length - 1][4] = X(g[0]); pts[pts.length - 1][5] = Y(g[1]);
        pts.push([X(g[4]), Y(g[5]), X(g[2]), Y(g[3]), X(g[4]), Y(g[5])]);
      });
      var f = pts[0], l = pts[pts.length - 1];
      if (pts.length > 1 && Math.abs(f[0] - l[0]) < 1e-3 && Math.abs(f[1] - l[1]) < 1e-3) { f[2] = l[2]; f[3] = l[3]; pts.pop(); }
      return { op: isHole ? "sub" : "add", depth: depth, pts: pts };
    });
    out.sort(function (a, b) { return a.depth - b.depth; });
    return out.filter(function (s) { return s.pts.length > 1; });
  }
  return { parse: parse, toPhotoshop: toPhotoshop, applyMat: applyMat };
})();
if (typeof module !== "undefined") module.exports = SvgPath;
