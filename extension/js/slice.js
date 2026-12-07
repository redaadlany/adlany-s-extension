// Adlany's — Slice: cut the canvas (or your selection) into clean pieces for a photo collage.
// Cuts go only between the two points you draw, snap to corners and edges, and never leave slivers.
(function () {
  var $ = App.$;
  var PALETTES = { Citrus: ["#c8f560", "#ff7a59", "#16161d", "#8fd3c7", "#e9d8a6"], Forest: ["#1f6b5c", "#2f5d50", "#c8a96a", "#e9e1cf", "#8fb9a8"], Ocean: ["#0c2a40", "#1d4a6a", "#60c1e5", "#a0e0ef", "#f3f1ea"], Blush: ["#e4576e", "#f4a7b0", "#3a1f24", "#fbeae6", "#c98a2b"], Mono: ["#16161d", "#3a3a46", "#6f6c7a", "#c9c4b6", "#f3f1ea"] };
  var DEF = { cuts: null, preset: "burst", gap: 16, radius: 26, minw: 70, snapAngle: true, keepOuter: false, fill: "color", color: "#1f6b5c", palette: "Citrus", images: [], useSel: true };
  var st = App.get("slice", null) || App.clone(DEF);
  for (var k in DEF) if (!st.hasOwnProperty(k)) st[k] = App.clone(DEF[k]);
  var target = { x: 0, y: 0, w: 1080, h: 1350, fromSel: false }, cv, x, EW = 600, EH = 750, ui = {}, imgs = {}, drag = null, snapPt = null;
  function save() { App.set("slice", st); }

  // ---------------------------------------------------------------- geometry (target pixels)
  function side(p, a, b) { return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); }
  function inter(p, q, a, b) { var d1 = side(p, a, b), d2 = side(q, a, b), t = d1 / (d1 - d2); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }
  function clip(poly, a, b, keep) { var out = []; for (var i = 0; i < poly.length; i++) { var p = poly[i], q = poly[(i + 1) % poly.length], sp = side(p, a, b) * keep, sq = side(q, a, b) * keep; if (sp >= -1e-9) out.push(p); if ((sp >= -1e-9) !== (sq >= -1e-9)) out.push(inter(p, q, a, b)); } return out; }
  function area(p) { var s = 0; for (var i = 0; i < p.length; i++) { var a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); }
  function width(p) { var best = 1e9; for (var i = 0; i < p.length; i++) { var a = p[i], b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue; var mx = 0; p.forEach(function (v) { mx = Math.max(mx, Math.abs(side(v, a, b)) / L); }); best = Math.min(best, mx); } return best; }
  function span(poly, a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, ts = []; for (var i = 0; i < poly.length; i++) { var p = poly[i], q = poly[(i + 1) % poly.length], sp = side(p, a, b), sq = side(q, a, b); if ((sp > 0) !== (sq > 0)) { var z = inter(p, q, a, b); ts.push(((z[0] - a[0]) * dx + (z[1] - a[1]) * dy) / L2); } } if (ts.length < 2) return null; return [Math.min.apply(0, ts), Math.max.apply(0, ts)]; }
  function T(c) { return [c[0] * target.w, c[1] * target.h]; }    // normalized -> target px
  function cutsPx() { return (st.cuts || []).map(function (c) { return [T(c[0]), T(c[1])]; }); }
  function build(extraCut) {
    var W = target.w, H = target.h, ps = [[[0, 0], [W, 0], [W, H], [0, H]]], skipped = 0;
    var list = cutsPx(); if (extraCut) list.push(extraCut);
    list.forEach(function (l) {
      var nx = [], L = Math.hypot(l[1][0] - l[0][0], l[1][1] - l[0][1]); if (L < 1) return;
      var tol = Math.max(2, Math.min(W, H) * 0.01) / L;
      ps.forEach(function (p) {
        var s = span(p, l[0], l[1]);
        if (!s || s[0] < -tol || s[1] > 1 + tol) { nx.push(p); return; }
        var A = clip(p, l[0], l[1], 1), B = clip(p, l[0], l[1], -1);
        if (A.length < 3 || B.length < 3) { nx.push(p); return; }
        if (width(A) < st.minw || width(B) < st.minw) { skipped++; nx.push(p); return; }
        nx.push(A, B);
      });
      ps = nx;
    });
    return { ps: ps, skipped: skipped };
  }
  function onBorder(a, b) {
    var e = 0.5, W = target.w, H = target.h;
    return (Math.abs(a[0]) < e && Math.abs(b[0]) < e) || (Math.abs(a[0] - W) < e && Math.abs(b[0] - W) < e) || (Math.abs(a[1]) < e && Math.abs(b[1]) < e) || (Math.abs(a[1] - H) < e && Math.abs(b[1] - H) < e);
  }
  // shrink a piece by half the gap (cut edges only, if "keep outer edge" is on)
  function inset(poly, d) {
    if (d <= 0) return poly;
    var n = poly.length, s = 0; for (var i = 0; i < n; i++) { var a = poly[i], b = poly[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; }
    var dir = s > 0 ? 1 : -1, lines = [];
    for (var j = 0; j < n; j++) {
      var p = poly[j], q = poly[(j + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy); if (L < 0.5) continue;
      var dd = st.keepOuter && onBorder(p, q) ? 0 : d, nx = -dy / L * dir, ny = dx / L * dir;
      lines.push([[p[0] + nx * dd, p[1] + ny * dd], [q[0] + nx * dd, q[1] + ny * dd]]);
    }
    var out = [], m = lines.length;
    for (var k = 0; k < m; k++) {
      var l1 = lines[(k + m - 1) % m], l2 = lines[k], P = l1[0], r = [l1[1][0] - P[0], l1[1][1] - P[1]], Q = l2[0], s2 = [l2[1][0] - Q[0], l2[1][1] - Q[1]], den = r[0] * s2[1] - r[1] * s2[0];
      if (Math.abs(den) < 1e-6) continue;
      var t = ((Q[0] - P[0]) * s2[1] - (Q[1] - P[1]) * s2[0]) / den; out.push([P[0] + r[0] * t, P[1] + r[1] * t]);
    }
    return out.length > 2 && area(out) < area(poly) + 1 ? out : [];
  }
  function pieces() {
    var B = build();
    return B.ps.map(function (p) { return inset(p, st.gap / 2); }).filter(function (q) { return q.length > 2 && area(q) > 4; });
  }

  // ---------------------------------------------------------------- presets (normalized 0..1)
  var PRESETS = {
    burst: function () { var cx = 0.62, cy = 0.47; return [[0, .36, 1, .36], [0, .64, 1, .64], [.36, 0, .36, 1], [.36, .36, cx, cy], [cx, cy, 1, .08], [cx, cy, .75, 0], [cx, cy, 1, .64], [cx, cy, .5, .64], [.68, .64, .82, 1]]; },
    grid: function () { return [[1 / 3, 0, 1 / 3, 1], [2 / 3, 0, 2 / 3, 1], [0, .25, 1, .25], [0, .5, 1, .5], [0, .75, 1, .75]]; },
    mosaic: function () { return [[.55, 0, .55, 1], [0, .42, .55, .42], [.55, .3, 1, .3], [.55, .68, 1, .68], [0, .78, .55, .78], [.26, .42, .26, .78], [.78, .3, .78, .68]]; },
    radial: function () { var o = []; [[0, 0], [.5, 0], [1, 0], [1, .5], [1, 1], [.5, 1], [0, 1], [0, .5]].forEach(function (e) { o.push([.5, .5, e[0], e[1]]); }); return o; },
    strips: function () { return [[.2, 0, .1, 1], [.45, 0, .35, 1], [.7, 0, .6, 1], [.92, 0, .84, 1]]; },
    split: function () { return [[0, .5, 1, .5], [.5, 0, .5, .5], [.3, .5, .3, 1], [.65, .5, .65, 1]]; },
    none: function () { return []; }
  };
  function applyPreset(id) { st.preset = id; st.cuts = PRESETS[id]().map(function (c) { return [[c[0], c[1]], [c[2], c[3]]]; }); save(); }

  // ---------------------------------------------------------------- editor
  function E(p) { return [p[0] * EW / target.w, p[1] * EH / target.h]; }
  function fromE(p) { return [p[0] * target.w / EW, p[1] * target.h / EH]; }
  function fillFor(i) { return st.fill === "palette" ? PALETTES[st.palette][i % PALETTES[st.palette].length] : st.color; }
  function roundedPath(ctx, pts) {
    var sub = Geo.roundPoly(pts.map(E), st.radius * EW / target.w);
    ctx.beginPath(); ctx.moveTo(sub[0][0], sub[0][1]);
    for (var i = 1; i <= sub.length; i++) { var a = sub[i - 1], b = sub[i % sub.length]; ctx.bezierCurveTo(a[4], a[5], b[2], b[3], b[0], b[1]); }
    ctx.closePath();
  }
  function draw() {
    if (!cv) return;
    x.clearRect(0, 0, EW, EH);
    pieces().forEach(function (q, i) {
      roundedPath(x, q);
      var img = st.fill === "photos" && st.images.length ? imgs[st.images[i % st.images.length].path] : null;
      if (img) {
        x.save(); x.clip();
        var b = q.map(E), l = 1e9, t = 1e9, r = -1e9, bt = -1e9; b.forEach(function (v) { l = Math.min(l, v[0]); r = Math.max(r, v[0]); t = Math.min(t, v[1]); bt = Math.max(bt, v[1]); });
        var s = Math.max((r - l) / img.width, (bt - t) / img.height); x.drawImage(img, (l + r) / 2 - img.width * s / 2, (t + bt) / 2 - img.height * s / 2, img.width * s, img.height * s);
        x.restore();
      } else { x.fillStyle = st.fill === "photos" ? "#b8b2a6" : fillFor(i); x.fill(); }
    });
    if (drag) {
      x.strokeStyle = "#ff7a59"; x.lineWidth = 3; var a = E(drag[0]), b2 = E(drag[1]);
      x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b2[0], b2[1]); x.stroke();
      [a, b2].forEach(function (p) { x.fillStyle = "#ff7a59"; x.beginPath(); x.arc(p[0], p[1], 6, 0, 7); x.fill(); });
    } else if (snapPt) { var sp = E(snapPt); x.strokeStyle = "#ff7a59"; x.lineWidth = 2; x.beginPath(); x.arc(sp[0], sp[1], 8, 0, 7); x.stroke(); }
    var n = build().ps.length;
    $("slMeta").textContent = n + " pieces · " + Math.round(target.w) + " × " + Math.round(target.h) + (target.fromSel ? " (selection)" : "");
  }
  function snap(p, from) {
    var B = build(), best = null, k = target.w / EW, bd = 22 * k;
    B.ps.forEach(function (poly) { poly.forEach(function (v) { var d = Math.hypot(v[0] - p[0], v[1] - p[1]); if (d < bd) { bd = d; best = [v[0], v[1]]; } }); });
    if (best) return best;
    if (from && st.snapAngle) { var dx = p[0] - from[0], dy = p[1] - from[1], L = Math.hypot(dx, dy), a = Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * (Math.PI / 12); p = [from[0] + Math.cos(a) * L, from[1] + Math.sin(a) * L]; }
    var be = null, bed = 14 * k;
    B.ps.forEach(function (poly) { for (var i = 0; i < poly.length; i++) { var a2 = poly[i], b = poly[(i + 1) % poly.length], ddx = b[0] - a2[0], ddy = b[1] - a2[1], L2 = ddx * ddx + ddy * ddy; if (L2 < 1) continue; var t = Math.max(0, Math.min(1, ((p[0] - a2[0]) * ddx + (p[1] - a2[1]) * ddy) / L2)), q = [a2[0] + ddx * t, a2[1] + ddy * t], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bed) { bed = d; be = q; } } });
    return be || p;
  }
  function evPt(e) { var r = cv.getBoundingClientRect(); return fromE([(e.clientX - r.left) * EW / r.width, (e.clientY - r.top) * EH / r.height]); }
  function sizeEditor() {
    EW = 600; EH = Math.round(Math.max(200, Math.min(1000, 600 * target.h / target.w)));
    cv.width = EW; cv.height = EH;
  }
  function loadImgs(cb) {
    var left = st.images.length; if (!left) { cb && cb(); return; }
    st.images.forEach(function (im) {
      if (imgs[im.path]) { if (--left === 0) cb && cb(); return; }
      var url = App.dataUrlOf(im.path), I = new Image();
      I.onload = function () { imgs[im.path] = I; if (--left === 0) cb && cb(); };
      I.onerror = function () { if (--left === 0) cb && cb(); };
      if (url) I.src = url; else I.onerror();
    });
  }
  function refreshTarget(cb) {
    App.call("docInfo", [], function (d) {
      if (d.ok && d.doc) {
        if (st.useSel && d.sel && d.sel.r - d.sel.l > 20 && d.sel.b - d.sel.t > 20) target = { x: d.sel.l, y: d.sel.t, w: d.sel.r - d.sel.l, h: d.sel.b - d.sel.t, fromSel: true };
        else target = { x: 0, y: 0, w: d.w, h: d.h, fromSel: false };
      }
      sizeEditor(); draw(); cb && cb(d.ok && d.doc);
    });
  }

  // ---------------------------------------------------------------- Photoshop / Illustrator
  function create(update) {
    refreshTarget(function (hasDoc) {
      if (!hasDoc) { App.toast("Open a document first.", "err"); return; }
      var ps = pieces(); if (!ps.length) { App.toast("Nothing to create: add some cuts.", "err"); return; }
      var items = ps.map(function (q, i) {
        var pts = Geo.roundPoly(q.map(function (v) { return [v[0] + target.x, v[1] + target.y]; }), st.radius);
        var it = { name: "Piece " + App.pad2(i + 1), group: "Pieces", color: st.fill === "photos" ? "#b8b2a6" : fillFor(i), subs: [{ op: "add", pts: pts }] };
        if (st.fill === "photos" && st.images.length) { var im = st.images[i % st.images.length]; it.image = im.path; it.imageName = im.name || "Photo"; }
        return it;
      });
      function go(replaceId) {
        App.busy("Cutting " + items.length + " pieces…");
        App.call("drawShapes", [{ name: "Adlany's Slice", groups: ["Pieces"], items: items, replaceId: replaceId || null }], function (r) {
          App.busy(false);
          if (!r.ok) { App.toast(r.msg, "err"); return; }
          App.toast(items.length + " pieces created" + (st.fill === "photos" ? " with your photos inside" : "") + " — each is its own editable shape", "ok");
        });
      }
      if (!update) { go(null); return; }
      App.call("findGroup", ["Adlany's Slice"], function (g) {
        if (!g.ok || !g.found) { App.toast("Select an Adlany's Slice group in the Layers panel first.", "err"); return; }
        go(g.id);
      });
    });
  }

  // ---------------------------------------------------------------- UI
  App.onReady(function () {
    if (!st.cuts) applyPreset(st.preset || "burst");
    var root = $("slScroll"), split = App.el("div", "split"), pa = App.el("div", "pa"), pb = App.el("div", "pb");
    split.appendChild(pa); split.appendChild(pb); root.appendChild(split);
    var wrap = App.el("div", "slice-cv"); cv = App.el("canvas"); wrap.appendChild(cv); pa.appendChild(wrap);
    x = cv.getContext("2d");
    ui.hint = App.el("div", "hint", "Drag from one point to another. Lines snap to corners and edges."); pa.appendChild(ui.hint);
    var tools = App.el("div", "row");
    var undo = App.el("button", "btn sm grow"); undo.innerHTML = App.icon("history") + "<span>Undo cut</span>";
    var clr = App.el("button", "btn sm grow"); clr.innerHTML = App.icon("delete-outline") + "<span>Clear</span>";
    undo.addEventListener("click", function () { if (st.cuts.length) { st.cuts.pop(); save(); draw(); } });
    clr.addEventListener("click", function () { st.cuts = []; save(); draw(); });
    tools.appendChild(undo); tools.appendChild(clr); pa.appendChild(tools);

    cv.addEventListener("mousedown", function (e) { var p = snap(evPt(e)); drag = [p, p]; draw(); e.preventDefault(); });
    cv.addEventListener("mousemove", function (e) { if (drag) drag[1] = snap(evPt(e), drag[0]); else snapPt = snap(evPt(e)); draw(); });
    cv.addEventListener("mouseleave", function () { snapPt = null; if (!drag) draw(); });
    document.addEventListener("mouseup", function () {
      if (!drag) return; var d = drag; drag = null;
      if (Math.hypot(d[1][0] - d[0][0], d[1][1] - d[0][1]) > 12 * target.w / EW) {
        var before = build().ps.length, after = build([d[0], d[1]]);
        if (after.ps.length === before) ui.hint.textContent = "That cut would make a piece thinner than Min size, so it was skipped.";
        else { st.cuts.push([[d[0][0] / target.w, d[0][1] / target.h], [d[1][0] / target.w, d[1][1] / target.h]]); save(); ui.hint.textContent = after.ps.length + " pieces" + (after.skipped ? " · thin slivers were skipped" : ""); }
      }
      draw();
    });

    var b1 = App.el("div", "box"); pb.appendChild(b1);
    b1.appendChild(App.el("div", "box-t", "Start from"));
    var pr = App.el("div", "seg wrap"); pr.innerHTML = App.segHTML([["burst", "Burst"], ["grid", "Grid"], ["mosaic", "Mosaic"], ["radial", "Radial"], ["strips", "Strips"], ["split", "Split"], ["none", "Empty"]]); b1.appendChild(pr);
    App.seg(pr, st.preset, function (v) { applyPreset(v); draw(); });
    var us = App.switchEl("Cut my selection (instead of the whole canvas)", st.useSel, function (v) { st.useSel = v; save(); refreshTarget(); }); us.className += " mt"; b1.appendChild(us);

    var b2 = App.el("div", "box"); pb.appendChild(b2);
    b2.appendChild(App.el("div", "box-t", "Pieces"));
    var sl = App.el("div"); b2.appendChild(sl);
    App.sliders(sl, [{ key: "gap", label: "Gap", min: 0, max: 200, def: 16, unit: "px" }, { key: "radius", label: "Corners", min: 0, max: 300, def: 26, unit: "px" }, { key: "minw", label: "Min size", min: 10, max: 600, def: 70, unit: "px", hint: "Cuts that would make a piece thinner than this are skipped" }], st, function (k2, v, final) { draw(); if (final) save(); });
    var sw = App.el("div", "col mt");
    sw.appendChild(App.switchEl("Snap angles to 15°", st.snapAngle, function (v) { st.snapAngle = v; save(); }));
    sw.appendChild(App.switchEl("Keep the outer edge straight (gap only between pieces)", st.keepOuter, function (v) { st.keepOuter = v; save(); draw(); }));
    b2.appendChild(sw);

    var b3 = App.el("div", "box"); pb.appendChild(b3);
    b3.appendChild(App.el("div", "box-t", "Fill"));
    var fill = App.el("div", "seg"); fill.innerHTML = App.segHTML([["color", "One color"], ["palette", "Palette"], ["photos", "Photos"]]); b3.appendChild(fill);
    var fc = App.el("div", "mt"), fp = App.el("div", "chips mt"), fph = App.el("div", "mt");
    b3.appendChild(fc); b3.appendChild(fp); b3.appendChild(fph);
    App.colorField(fc, ["#1f6b5c", "#16161d", "#c8f560", "#ff7a59", "#f3f1ea"], function () { return st.color; }, function (v) { st.color = v; save(); draw(); });
    Object.keys(PALETTES).forEach(function (n) {
      var c = App.el("button", "chip" + (st.palette === n ? " on" : ""));
      c.innerHTML = PALETTES[n].slice(0, 4).map(function (h) { return '<span class="sw" style="width:11px;height:11px;border-radius:3px;border:0;box-shadow:none;background:' + h + '"></span>'; }).join("") + "<span>" + n + "</span>";
      c.addEventListener("click", function () { st.palette = n; save(); var cs = fp.children; for (var i = 0; i < cs.length; i++) cs[i].className = "chip" + (cs[i] === c ? " on" : ""); draw(); });
      fp.appendChild(c);
    });
    var addP = App.el("button", "btn sm"); addP.innerHTML = App.icon("image-multiple-outline") + "<span>Choose photos…</span>";
    var clrP = App.el("button", "btn sm"); clrP.innerHTML = App.icon("close") + "<span>Remove photos</span>";
    var info = App.el("div", "muted small mt");
    var r1 = App.el("div", "row"); r1.appendChild(addP); r1.appendChild(clrP); fph.appendChild(r1); fph.appendChild(info);
    function showFill() {
      fc.className = "mt" + (st.fill === "color" ? "" : " hidden");
      fp.className = "chips mt" + (st.fill === "palette" ? "" : " hidden");
      fph.className = "mt" + (st.fill === "photos" ? "" : " hidden");
      info.textContent = st.images.length ? st.images.length + " photo" + (st.images.length > 1 ? "s" : "") + " · they fill the pieces in order (and repeat if there are more pieces)" : "Choose photos: each piece gets one, cropped to fill it (clipping mask).";
    }
    App.seg(fill, st.fill, function (v) { st.fill = v; save(); showFill(); loadImgs(draw); draw(); });
    addP.addEventListener("click", function () { App.call("chooseImages", [true], function (r) { if (!r.ok) return; st.images = st.images.concat(r.files).slice(0, 40); save(); showFill(); loadImgs(draw); }); });
    clrP.addEventListener("click", function () { st.images = []; save(); showFill(); draw(); });
    showFill();

    $("slGo").addEventListener("click", function () { create(false); });
    $("slUpdate").addEventListener("click", function () { create(true); });
    App.on("tab", function (t) { if (t === "slice") { loadImgs(draw); refreshTarget(); } });
    sizeEditor(); draw();
    App.slicePieces = pieces; // for tests
  });
})();
