// Adlany's — a small 3D renderer for Showcase (Canvas 2D, no libraries).
// Cards are rounded boxes with real thickness, textured on the front, lit by one light, with soft cast shadows.
var R3D = (function () {
  // ---------------------------------------------------------------- math
  function v(x, y, z) { return [x, y, z]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function rx(a) { var c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; }
  function ry(a) { var c = Math.cos(a), s = Math.sin(a); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]; }
  function rz(a) { var c = Math.cos(a), s = Math.sin(a); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; }
  function mm(A, B) { var o = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) o[i][j] = A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j]; return o; }
  function mv(M, p) { return [M[0][0] * p[0] + M[0][1] * p[1] + M[0][2] * p[2], M[1][0] * p[0] + M[1][1] * p[1] + M[1][2] * p[2], M[2][0] * p[0] + M[2][1] * p[1] + M[2][2] * p[2]]; }
  var I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  var D2R = Math.PI / 180;

  // ---------------------------------------------------------------- layouts -> card transforms (card height = 1)
  // returns {items:[{pos, rot}], plane:{q, n}}  (plane = where the shadows fall)
  function layout(sc) {
    var n = sc.cards.length, a = sc.aspect, t = sc.look.thickness, gap = sc.params.spacing / 100, out = [], P = sc.params;
    var tiltM = mm(rz(P.tiltZ * D2R), rx(P.tilt * D2R));
    switch (sc.layout) {
      case "grid":
        var cols = Math.max(1, Math.round(P.cols || Math.ceil(Math.sqrt(n)))), rows = Math.ceil(n / cols);
        var cw = a + gap, ch = 1 + gap;
        for (var i = 0; i < n; i++) {
          var r = Math.floor(i / cols), c = i % cols, inRow = Math.min(cols, n - r * cols);
          var x = (c - (inRow - 1) / 2) * cw, y = ((rows - 1) / 2 - r) * ch;
          out.push({ pos: mv(tiltM, v(x, y, 0)), rot: tiltM });
        }
        return { items: out, plane: { q: mv(tiltM, v(0, 0, -t / 2 - 0.04)), n: mv(tiltM, v(0, 0, 1)) } };
      case "ring":
        var R = Math.max(0.6, (n * (a + gap)) / (2 * Math.PI)) * (P.radius / 100);
        for (var k = 0; k < n; k++) {
          var ang = (k / n) * 2 * Math.PI + P.spin * D2R;
          var rot = P.face === "viewer" ? tiltM : mm(tiltM, ry(ang));
          out.push({ pos: mv(tiltM, v(R * Math.sin(ang), 0, R * Math.cos(ang))), rot: rot });
        }
        return { items: out, plane: { q: v(0, -0.62 - R * Math.abs(Math.sin(P.tilt * D2R)) - Math.abs(Math.sin(P.tiltZ * D2R)) * R, 0), n: v(0, 1, 0) } };
      case "fan":
        var spread = (P.spread || 12) * D2R, piv = 2.2;
        for (var f = 0; f < n; f++) {
          var th = (f - (n - 1) / 2) * spread;
          var rotF = mm(tiltM, rz(-th));
          out.push({ pos: mv(tiltM, v(piv * Math.sin(th), piv * Math.cos(th) - piv, f * (t + 0.012))), rot: rotF });
        }
        return { items: out, plane: { q: mv(tiltM, v(0, 0, -t / 2 - 0.05)), n: mv(tiltM, v(0, 0, 1)) } };
      case "stack":
        for (var s = 0; s < n; s++) {
          var d = s - (n - 1) / 2;
          out.push({ pos: mv(tiltM, v(d * 0.18 * (1 + gap), d * -0.06, -s * (0.16 + gap * 0.4))), rot: mm(tiltM, ry(-28 * D2R)) });
        }
        return { items: out, plane: { q: v(0, -0.6, 0), n: v(0, 1, 0) } };
      case "coverflow":
        for (var q = 0; q < n; q++) {
          var off = q - Math.floor((n - 1) / 2), side = off === 0 ? 0 : (off > 0 ? 1 : -1);
          var xx = side * (a * 0.62 + (Math.abs(off) - 1) * a * 0.32 * (1 + gap)) + (off === 0 ? 0 : side * a * 0.12);
          out.push({ pos: mv(tiltM, v(off === 0 ? 0 : xx, 0, off === 0 ? 0.35 : -Math.abs(off) * 0.06)), rot: mm(tiltM, ry(-side * 58 * D2R)) });
        }
        return { items: out, plane: { q: v(0, -0.6, 0), n: v(0, 1, 0) } };
      case "wave": case "heart": case "free": case "arc": {
        // flat curves in the X/Y plane: cards spaced evenly along the curve
        var closed = sc.layout === "heart", pts = curve(sc.layout, P), len = arcLen(pts, closed);
        var want = (closed ? n : Math.max(1, n - 1)) * a * (1 + gap) * 1.02, sc2 = want / Math.max(1e-6, len);
        var at = resample(pts, closed, n);
        at.forEach(function (q) {
          var rot = P.rotate ? mm(tiltM, rz(q.ang)) : tiltM;
          out.push({ pos: mv(tiltM, v(q.p[0] * sc2, q.p[1] * sc2, 0)), rot: rot });
        });
        return { items: out, plane: { q: mv(tiltM, v(0, 0, -t / 2 - 0.05)), n: mv(tiltM, v(0, 0, 1)) } };
      }
      case "spiral": {
        var R0 = Math.max(0.5, n * (a + gap) / (2 * Math.PI * 2.2)) * (P.radius / 100);
        for (var sp = 0; sp < n; sp++) {
          var tt = n === 1 ? 0 : sp / (n - 1), ang2 = tt * Math.PI * 4 + P.spin * D2R, rr2 = R0 * (0.45 + tt);
          out.push({ pos: mv(tiltM, v(rr2 * Math.sin(ang2), (tt - 0.5) * (0.35 * n * 0.25 + 0.6), rr2 * Math.cos(ang2))), rot: P.face === "viewer" ? tiltM : mm(tiltM, ry(ang2)) });
        }
        return { items: out, plane: floor(out) };
      }
      case "sphere": {
        var Rs = Math.max(0.7, Math.sqrt(n * a * Math.pow(1 + gap, 2) * 1.35 / (4 * Math.PI))) * (P.radius / 100);
        for (var f2 = 0; f2 < n; f2++) {
          var yy = 1 - 2 * (f2 + 0.5) / n, rad = Math.sqrt(1 - yy * yy), th2 = f2 * 2.399963 + P.spin * D2R;
          var dir = v(Math.cos(th2) * rad, yy, Math.sin(th2) * rad);
          var rotS = P.face === "viewer" ? tiltM : mm(tiltM, mm(ry(Math.atan2(dir[0], dir[2])), rx(-Math.asin(dir[1]))));
          out.push({ pos: mv(tiltM, mul(dir, Rs)), rot: rotS });
        }
        return { items: out, plane: floor(out) };
      }
      case "stairs":
        for (var st2 = 0; st2 < n; st2++) {
          var dd = st2 - (n - 1) / 2;
          out.push({ pos: mv(tiltM, v(dd * a * 0.78 * (1 + gap), dd * 0.32 * (1 + gap), -dd * 0.25)), rot: mm(tiltM, ry(-22 * D2R)) });
        }
        return { items: out, plane: floor(out) };
      case "film": {
        var Rf = Math.max(2.5, n * (a + gap) / Math.PI) * (P.radius / 100), stepA = (a * (1 + gap)) / Rf;
        for (var fm = 0; fm < n; fm++) {
          var thf = (fm - (n - 1) / 2) * stepA;
          out.push({ pos: mv(tiltM, v(Rf * Math.sin(thf), 0, Rf * Math.cos(thf) - Rf)), rot: P.face === "viewer" ? tiltM : mm(tiltM, ry(thf)) });
        }
        return { items: out, plane: floor(out) };
      }
      default: // hero
        for (var h = 0; h < n; h++) out.push({ pos: mv(tiltM, v(h * 0.06, -h * 0.03, -h * (t + 0.08))), rot: mm(tiltM, mm(ry(-24 * D2R), rx(8 * D2R))) });
        return { items: out, plane: { q: v(0, -0.6, 0), n: v(0, 1, 0) } };
    }
  }

  // ---------------------------------------------------------------- curves for the flat path layouts (unit size, y up)
  function curve(kind, P) {
    var pts = [], i, N = 200;
    if (kind === "heart") for (i = 0; i < N; i++) { var a = i / N * Math.PI * 2; pts.push([16 * Math.pow(Math.sin(a), 3) / 16, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16]); }
    else if (kind === "wave") for (i = 0; i <= N; i++) { var t = i / N; pts.push([(t - 0.5) * 4, Math.sin(t * Math.PI * 2 * ((P.waves || 15) / 10)) * 0.5]); }
    else if (kind === "arc") for (i = 0; i <= N; i++) { var b = Math.PI * (0.92 - i / N * 0.84); pts.push([Math.cos(b) * 2, Math.sin(b) * 1.2]); }
    else if (kind === "free") {
      var fp = P.free || [];
      if (fp.length < 2) fp = [[0.1, 0.6], [0.3, 0.3], [0.5, 0.6], [0.7, 0.3], [0.9, 0.6]];
      fp.forEach(function (q) { pts.push([(q[0] - 0.5) * 2.6, (0.5 - q[1]) * 1.0]); });
    }
    return pts;
  }
  function arcLen(pts, closed) { var L = 0; for (var i = 1; i < pts.length + (closed ? 1 : 0); i++) { var a = pts[i - 1], b = pts[i % pts.length]; L += Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])); } return L; }
  // n points evenly spaced along the curve, with the direction of the curve at each point
  function resample(pts, closed, n) {
    var segs = [], L = 0, i;
    for (i = 1; i < pts.length + (closed ? 1 : 0); i++) { var a = pts[i - 1], b = pts[i % pts.length], l = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])); segs.push([a, b, L, l]); L += l; }
    var out = [];
    for (var k = 0; k < n; k++) {
      var d = closed ? k / n * L : (n === 1 ? L / 2 : k / (n - 1) * L), sgm = segs[segs.length - 1];
      for (i = 0; i < segs.length; i++) if (segs[i][2] + segs[i][3] >= d) { sgm = segs[i]; break; }
      var tt = sgm[3] ? (d - sgm[2]) / sgm[3] : 0, p = [sgm[0][0] + (sgm[1][0] - sgm[0][0]) * tt, sgm[0][1] + (sgm[1][1] - sgm[0][1]) * tt];
      out.push({ p: p, ang: Math.atan2(sgm[1][1] - sgm[0][1], sgm[1][0] - sgm[0][0]) });
    }
    return out;
  }
  function floor(items) { var m = 1e9; items.forEach(function (it) { m = Math.min(m, it.pos[1]); }); return { q: v(0, m - 0.62, 0), n: v(0, 1, 0) }; }

  // ---------------------------------------------------------------- card geometry (local, centered)
  function outline(w, h, r, seg) {
    var pts = [], hw = w / 2, hh = h / 2;
    r = Math.max(0.0001, Math.min(r, hw, hh));
    var cs = [[hw - r, hh - r, 0], [-hw + r, hh - r, 90], [-hw + r, -hh + r, 180], [hw - r, -hh + r, 270]];
    cs.forEach(function (c) { for (var i = 0; i <= seg; i++) { var a = (c[2] + 90 * i / seg) * D2R; pts.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); } });
    return pts; // counter-clockwise (y up)
  }

  // ---------------------------------------------------------------- camera
  function camera(sc) {
    var C = sc.cam, yaw = C.yaw * D2R, pitch = C.pitch * D2R, D = 8;
    var target = v(0, 0, 0);
    var pos = add(target, v(D * Math.cos(pitch) * Math.sin(yaw), D * Math.sin(pitch), D * Math.cos(pitch) * Math.cos(yaw)));
    var f = norm(sub(target, pos)), r = norm(cross(f, v(0, 1, 0))); if (!isFinite(r[0])) r = v(1, 0, 0);
    var u = cross(r, f);
    var tanh = Math.tan((C.fov || 30) * D2R / 2);
    return { pos: pos, f: f, r: r, u: u, k: 1 / tanh };
  }
  function toCam(cam, p) { var d = sub(p, cam.pos); return [dot(d, cam.r), dot(d, cam.u), dot(d, cam.f)]; }

  // ---------------------------------------------------------------- scene build: world geometry + screen fit
  function build(sc, W, H) {
    var cam = camera(sc), L = layout(sc), t = sc.look.thickness, a = sc.aspect;
    var rr = sc.look.radius / 100 * Math.min(a, 1) * 0.5;
    var ol = outline(a, 1, rr, 6);
    var ld = norm(v(Math.cos(sc.look.lightEl * D2R) * Math.sin(sc.look.light * D2R), Math.sin(sc.look.lightEl * D2R), Math.cos(sc.look.lightEl * D2R) * Math.cos(sc.look.light * D2R)));
    var items = L.items.map(function (it, i) {
      var front = ol.map(function (p) { return add(it.pos, mv(it.rot, v(p[0], p[1], t / 2))); });
      var back = ol.map(function (p) { return add(it.pos, mv(it.rot, v(p[0], p[1], -t / 2))); });
      var corners = [[-a / 2, 1 / 2], [a / 2, 1 / 2], [a / 2, -1 / 2], [-a / 2, -1 / 2]].map(function (p) { return add(it.pos, mv(it.rot, v(p[0], p[1], t / 2))); });
      return { i: i, kind: "card", pos: it.pos, rot: it.rot, front: front, back: back, corners: corners, ol: ol };
    });
    // center object (a billboard standing at the middle)
    var center = null;
    if (sc.center && sc.center.img) {
      var ch = sc.center.size / 100 * 1.6, cw = ch * sc.center.img.width / sc.center.img.height;
      var cpos = v(0, sc.center.y / 100, 0);
      center = { kind: "center", pos: cpos, w: cw, h: ch };
    }
    // screen fit: project with unit scale, then fit the bbox into the frame
    var raw = [];
    function rawP(p) { var c = toCam(cam, p); return [c[0] / c[2] * cam.k, -c[1] / c[2] * cam.k, c[2]]; }
    items.forEach(function (it) { it.front.concat(it.back).forEach(function (p) { raw.push(rawP(p)); }); });
    if (center) { var cc = toCam(cam, center.pos); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { raw.push([(cc[0] + q[0] * center.w / 2) / cc[2] * cam.k, -(cc[1] + q[1] * center.h / 2) / cc[2] * cam.k, cc[2]]); }); }
    var minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
    raw.forEach(function (p) { if (p[0] < minx) minx = p[0]; if (p[0] > maxx) maxx = p[0]; if (p[1] < miny) miny = p[1]; if (p[1] > maxy) maxy = p[1]; });
    var fill = 0.82 * (sc.cam.zoom / 100), S = Math.min(W * fill / Math.max(1e-6, maxx - minx), H * fill / Math.max(1e-6, maxy - miny));
    var ox = W / 2 - (minx + maxx) / 2 * S + sc.cam.panX / 100 * W, oy = H / 2 - (miny + maxy) / 2 * S + sc.cam.panY / 100 * H;
    function proj(p) { var c = toCam(cam, p); return [ox + c[0] / c[2] * cam.k * S, oy - c[1] / c[2] * cam.k * S, c[2]]; }
    items.forEach(function (it) {
      it.sf = it.front.map(proj); it.sb = it.back.map(proj); it.sc = it.corners.map(proj);
      it.depth = toCam(cam, it.pos)[2];
      it.nf = mv(it.rot, v(0, 0, 1));
      it.frontVisible = dot(it.nf, sub(cam.pos, it.pos)) > 0;
    });
    if (center) { var c2 = toCam(cam, center.pos); center.depth = c2[2]; center.scr = proj(center.pos); center.scale = cam.k * S / c2[2]; }
    return { cam: cam, items: items, center: center, plane: L.plane, light: ld, proj: proj, S: S };
  }

  // ---------------------------------------------------------------- drawing helpers
  function poly(ctx, pts) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); }
  function shadeColor(hex, k) {
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    function f(x) { return Math.max(0, Math.min(255, Math.round(k >= 1 ? x + (255 - x) * (k - 1) : x * k))); }
    return "rgb(" + f(r) + "," + f(g) + "," + f(b) + ")";
  }
  // affine-map triangle (u0..u2 in texture px) -> (p0..p2 on screen)
  function tri(ctx, img, p0, p1, p2, u0, u1, u2) {
    var cx = (p0[0] + p1[0] + p2[0]) / 3, cy = (p0[1] + p1[1] + p2[1]) / 3;
    function grow(p) { var dx = p[0] - cx, dy = p[1] - cy, l = Math.sqrt(dx * dx + dy * dy) || 1; return [p[0] + dx / l * 0.7, p[1] + dy / l * 0.7]; }
    var a = grow(p0), b = grow(p1), c = grow(p2);
    ctx.save(); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.closePath(); ctx.clip();
    var x0 = u0[0], y0 = u0[1], x1 = u1[0], y1 = u1[1], x2 = u2[0], y2 = u2[1];
    var den = x0 * (y2 - y1) - x1 * y2 + x2 * y1 + (x1 - x2) * y0;
    if (Math.abs(den) < 1e-9) { ctx.restore(); return; }
    var m11 = -(y0 * (p2[0] - p1[0]) - y1 * p2[0] + y2 * p1[0] + (y1 - y2) * p0[0]) / den;
    var m12 = (y1 * p2[1] + y0 * (p1[1] - p2[1]) - y2 * p1[1] + (y2 - y1) * p0[1]) / den;
    var m21 = (x0 * (p2[0] - p1[0]) - x1 * p2[0] + x2 * p1[0] + (x1 - x2) * p0[0]) / den;
    var m22 = -(x1 * p2[1] + x0 * (p1[1] - p2[1]) - x2 * p1[1] + (x2 - x1) * p0[1]) / den;
    var dx = (x0 * (y2 * p1[0] - y1 * p2[0]) + y0 * (x1 * p2[0] - x2 * p1[0]) + (x2 * y1 - x1 * y2) * p0[0]) / den;
    var dy = (x0 * (y2 * p1[1] - y1 * p2[1]) + y0 * (x1 * p2[1] - x2 * p1[1]) + (x2 * y1 - x1 * y2) * p0[1]) / den;
    ctx.transform(m11, m12, m21, m22, dx, dy);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }
  // perspective-correct enough: subdivide the face into a grid, each cell = 2 affine triangles
  function texturedQuad(ctx, img, sc4, world4, proj, N) {
    var Wt = img.width, Ht = img.height, grid = [];
    for (var j = 0; j <= N; j++) {
      var row = [];
      for (var i = 0; i <= N; i++) {
        var u = i / N, w = j / N;
        var top = add(mul(world4[0], 1 - u), mul(world4[1], u)), bot = add(mul(world4[3], 1 - u), mul(world4[2], u));
        row.push(proj(add(mul(top, 1 - w), mul(bot, w))));
      }
      grid.push(row);
    }
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var p00 = grid[y][x], p10 = grid[y][x + 1], p01 = grid[y + 1][x], p11 = grid[y + 1][x + 1];
      var u0 = [x / N * Wt, y / N * Ht], u1 = [(x + 1) / N * Wt, y / N * Ht], u2 = [x / N * Wt, (y + 1) / N * Ht], u3 = [(x + 1) / N * Wt, (y + 1) / N * Ht];
      tri(ctx, img, p00, p10, p01, u0, u1, u2);
      tri(ctx, img, p10, p11, p01, u1, u3, u2);
    }
  }

  function drawCard(ctx, sc, B, it) {
    var look = sc.look, L = B.light, cam = B.cam, n = it.ol.length;
    var edge = look.edge;
    // sides (only those facing the camera)
    for (var i = 0; i < n; i++) {
      var j = (i + 1) % n;
      var mid = mul(add(add(it.front[i], it.front[j]), add(it.back[i], it.back[j])), 0.25);
      var p = it.ol[i], q = it.ol[j], nl = norm(v(q[1] - p[1], -(q[0] - p[0]), 0)), nw = mv(it.rot, nl);
      if (dot(nw, sub(cam.pos, mid)) <= 0) continue;
      var k = 0.42 + 0.58 * Math.max(0, dot(nw, L)) * look.lightPower / 100 + (1 - look.lightPower / 100) * 0.3;
      ctx.fillStyle = shadeColor(edge, Math.min(1.15, k));
      poly(ctx, [it.sf[i], it.sf[j], it.sb[j], it.sb[i]]);
      ctx.fill(); ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 0.8; ctx.stroke();
    }
    var lit = Math.max(0, dot(it.nf, L));
    if (it.frontVisible) {
      ctx.save(); poly(ctx, it.sf); ctx.clip();
      var tex = sc.cards[it.i] && sc.cards[it.i].tex;
      if (tex) {
        texturedQuad(ctx, tex, it.sc, it.corners, B.proj, sc.quality || 8);
      } else { ctx.fillStyle = look.face; poly(ctx, it.sf); ctx.fill(); }
      // light on the face
      var dark = (1 - lit) * 0.38 * look.lightPower / 100;
      if (dark > 0.01) { ctx.fillStyle = "rgba(0,0,0," + dark.toFixed(3) + ")"; poly(ctx, it.sf); ctx.fill(); }
      var spec = Math.pow(lit, 6) * 0.18 * look.gloss / 100;
      if (spec > 0.01) { ctx.fillStyle = "rgba(255,255,255," + spec.toFixed(3) + ")"; poly(ctx, it.sf); ctx.fill(); }
      ctx.restore();
    } else {
      ctx.fillStyle = shadeColor(edge, 0.55 + 0.45 * Math.max(0, -dot(it.nf, L)));
      poly(ctx, it.sb); ctx.fill();
    }
  }

  function drawCenter(ctx, sc, B) {
    var c = B.center, img = sc.center.img, w = c.w * c.scale, h = c.h * c.scale;
    ctx.drawImage(img, c.scr[0] - w / 2, c.scr[1] - h / 2, w, h);
  }

  function shadowPolys(sc, B) {
    var pl = B.plane, dir = mul(B.light, -1), out = [];
    var dn = dot(dir, pl.n);
    if (Math.abs(dn) < 0.05) dn = dn < 0 ? -0.05 : 0.05;
    function onPlane(p) { var s = dot(sub(pl.q, p), pl.n) / dn; if (s < 0) s = 0; return B.proj(add(p, mul(dir, s))); }
    B.items.forEach(function (it) { out.push(it.back.map(onPlane)); });
    if (B.center) {
      var c = B.center, base = sub(c.pos, v(0, c.h / 2, 0)), pts = [];
      for (var i = 0; i < 24; i++) { var a = i / 24 * Math.PI * 2; pts.push(onPlane(add(base, v(Math.cos(a) * c.w * 0.35, 0.001, Math.sin(a) * c.w * 0.35)))); }
      out.push(pts);
    }
    return out;
  }
  function drawShadow(ctx, sc, B, W, H) {
    var look = sc.look; if (!(look.shadow > 0)) return;
    var off = document.createElement("canvas"); off.width = W; off.height = H;
    var o = off.getContext("2d"); o.fillStyle = "#000"; o.beginPath();
    shadowPolys(sc, B).forEach(function (p) { o.moveTo(p[0][0], p[0][1]); for (var i = 1; i < p.length; i++) o.lineTo(p[i][0], p[i][1]); o.closePath(); });
    o.fill("nonzero");
    ctx.save(); ctx.globalAlpha = look.shadow / 100;
    var blur = Math.max(0, look.shadowSoft / 100 * Math.min(W, H) * 0.035);
    if (blur > 0.5) ctx.filter = "blur(" + blur.toFixed(1) + "px)";
    ctx.drawImage(off, 0, 0);
    ctx.restore();
  }
  function drawBackground(ctx, sc, W, H) {
    var bg = sc.look.bg;
    if (sc.look.bgStyle === "none") return;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    if (sc.look.bgStyle === "glow") {
      var g = ctx.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.5, Math.max(W, H) * 0.7);
      g.addColorStop(0, shadeColor(bg, 1.18)); g.addColorStop(1, shadeColor(bg, 0.55));
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
  }

  // order to paint: far to near (center object included)
  function order(B) {
    var list = B.items.slice();
    if (B.center) list.push(B.center);
    list.sort(function (a, b) { return b.depth - a.depth; });
    return list;
  }
  // full render (preview / PNG)
  function render(ctx, sc, W, H) {
    var B = build(sc, W, H);
    ctx.clearRect(0, 0, W, H);
    drawBackground(ctx, sc, W, H);
    drawShadow(ctx, sc, B, W, H);
    order(B).forEach(function (it) { if (it.kind === "card") drawCard(ctx, sc, B, it); else drawCenter(ctx, sc, B); });
    return B;
  }
  // one layer at a time, for Photoshop. Returns [{name, canvas, x, y, blend}] bottom first (cropped).
  function layers(sc, W, H) {
    var B = build(sc, W, H), out = [];
    function crop(cv, name, blend) {
      var ctx = cv.getContext("2d"), data = ctx.getImageData(0, 0, W, H).data, x0 = W, y0 = H, x1 = -1, y1 = -1;
      for (var y = 0; y < H; y += 1) { var row = y * W * 4; for (var x = 0; x < W; x++) if (data[row + x * 4 + 3] > 2) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
      if (x1 < 0) return;
      var c = document.createElement("canvas"); c.width = x1 - x0 + 1; c.height = y1 - y0 + 1;
      c.getContext("2d").drawImage(cv, -x0, -y0);
      out.push({ name: name, canvas: c, x: x0, y: y0, blend: blend });
    }
    function fresh() { var c = document.createElement("canvas"); c.width = W; c.height = H; return c; }
    if (sc.look.bgStyle === "glow") { var bgc = fresh(); drawBackground(bgc.getContext("2d"), sc, W, H); out.push({ name: "Background", canvas: bgc, x: 0, y: 0 }); }
    var sh = fresh(); drawShadow(sh.getContext("2d"), Object.assign({}, sc, { look: Object.assign({}, sc.look, { shadow: 100 }) }), B, W, H);
    crop(sh, "Shadow", "multiply");
    if (out.length && out[out.length - 1].name === "Shadow") out[out.length - 1].opacity = sc.look.shadow;
    order(B).forEach(function (it) {
      var cv = fresh(), ctx = cv.getContext("2d");
      if (it.kind === "card") { drawCard(ctx, sc, B, it); crop(cv, (sc.cards[it.i].name || "Card " + (it.i < 9 ? "0" : "") + (it.i + 1))); }
      else { drawCenter(ctx, sc, B); crop(cv, "Center object"); }
    });
    return out;
  }

  // ---------------------------------------------------------------- card face texture
  function wrapLines(ctx, text, maxW) {
    var out = [];
    String(text).split(/\n/).forEach(function (para) {
      var words = para.split(/\s+/), line = "";
      words.forEach(function (w) {
        var test = line ? line + " " + w : w;
        if (ctx.measureText(test).width > maxW && line) { out.push(line); line = w; } else line = test;
      });
      out.push(line);
    });
    return out;
  }
  // card: {img (canvas/image) | null, title}, look, text options, aspect -> canvas
  function face(card, look, txt, aspect, texH) {
    texH = texH || 900;
    var H = texH, W = Math.round(texH * aspect), c = document.createElement("canvas"); c.width = W; c.height = H;
    var x = c.getContext("2d"), r = look.radius / 100 * Math.min(W, H) * 0.5;
    x.save();
    x.beginPath(); x.moveTo(r, 0); x.arcTo(W, 0, W, H, r); x.arcTo(W, H, 0, H, r); x.arcTo(0, H, 0, 0, r); x.arcTo(0, 0, W, 0, r); x.closePath(); x.clip();
    x.fillStyle = card.color || look.face; x.fillRect(0, 0, W, H);
    if (card.img) {
      var iw = card.img.width, ih = card.img.height, s = look.fit === "contain" ? Math.min(W / iw, H / ih) : Math.max(W / iw, H / ih);
      x.drawImage(card.img, (W - iw * s) / 2, (H - ih * s) / 2, iw * s, ih * s);
    }
    var title = txt && txt.on ? (txt.mode === "same" ? txt.same : card.title) : "";
    if (title) {
      var fs = Math.round(H * txt.size / 100);
      x.font = (txt.italic ? "italic " : "") + txt.weight + " " + fs + "px " + JSON.stringify(txt.font || "Arial") + ", Arial, sans-serif";
      var rtl = /[֐-ࣿיִ-ﻼ]/.test(title);
      x.direction = rtl ? "rtl" : "ltr";
      var lines = wrapLines(x, title, W * 0.84), lh = fs * 1.18, blockH = lines.length * lh;
      var y0 = txt.pos === "top" ? H * 0.08 + fs : txt.pos === "middle" ? H / 2 - blockH / 2 + fs * 0.85 : H * 0.92 - blockH + fs * 0.85;
      if (txt.scrim && card.img) {
        var g = txt.pos === "top" ? x.createLinearGradient(0, 0, 0, H * 0.5) : txt.pos === "middle" ? null : x.createLinearGradient(0, H, 0, H * 0.5);
        if (g) { g.addColorStop(0, "rgba(0,0,0,.55)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, W, H); }
        else { x.fillStyle = "rgba(0,0,0,.35)"; x.fillRect(0, y0 - fs * 1.2, W, blockH + fs * 0.9); }
      }
      x.fillStyle = txt.color; x.textAlign = txt.align;
      var tx = txt.align === "left" ? W * 0.08 : txt.align === "right" ? W * 0.92 : W / 2;
      lines.forEach(function (l, i) { x.fillText(l, tx, y0 + i * lh); });
    }
    if (look.gloss > 0) {
      var gl = x.createLinearGradient(0, 0, W, H);
      gl.addColorStop(0, "rgba(255,255,255," + (0.28 * look.gloss / 100).toFixed(3) + ")"); gl.addColorStop(0.45, "rgba(255,255,255,0)"); gl.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = gl; x.fillRect(0, 0, W, H);
    }
    x.restore();
    if (look.border > 0) {
      x.strokeStyle = look.edge; x.lineWidth = look.border / 100 * H * 0.04;
      x.beginPath(); x.moveTo(r, x.lineWidth / 2); x.arcTo(W - x.lineWidth / 2, x.lineWidth / 2, W - x.lineWidth / 2, H, r); x.arcTo(W - x.lineWidth / 2, H - x.lineWidth / 2, 0, H - x.lineWidth / 2, r); x.arcTo(x.lineWidth / 2, H - x.lineWidth / 2, x.lineWidth / 2, 0, r); x.arcTo(x.lineWidth / 2, x.lineWidth / 2, W, x.lineWidth / 2, r); x.closePath(); x.stroke();
    }
    return c;
  }

  return { render: render, layers: layers, face: face, build: build };
})();
