// Adlany's — Guides tab: safe-area guides for any size, with your own saved sizes.
(function () {
  var $ = App.$;
  var BUILTIN = [
    { id: "yt-thumb", name: "YouTube thumbnail", w: 1280, h: 720, unit: "px", res: 72, m: { u: "short", t: 8, r: 8, b: 8, l: 8 } },
    { id: "yt-banner", name: "YouTube banner", w: 2560, h: 1440, unit: "px", res: 72, m: { u: "px", t: 508, r: 507, b: 509, l: 507 } },
    { id: "ig-post", name: "Insta post", w: 1080, h: 1350, unit: "px", res: 72, m: { u: "px", t: 70, r: 70, b: 70, l: 70 } },
    { id: "ig-square", name: "Square", w: 1080, h: 1080, unit: "px", res: 72, m: { u: "px", t: 70, r: 70, b: 70, l: 70 } },
    { id: "story", name: "Story / Reel", w: 1080, h: 1920, unit: "px", res: 72, m: { u: "px", t: 250, r: 64, b: 340, l: 64 } },
    { id: "fb-cover", name: "Facebook cover", w: 1640, h: 624, unit: "px", res: 72, m: { u: "px", t: 60, r: 160, b: 60, l: 160 } },
    { id: "x-header", name: "X header", w: 1500, h: 500, unit: "px", res: 72, m: { u: "px", t: 60, r: 60, b: 60, l: 60 } },
    { id: "li-banner", name: "LinkedIn banner", w: 1584, h: 396, unit: "px", res: 72, m: { u: "px", t: 40, r: 60, b: 40, l: 60 } },
    { id: "a4", name: "A4 print", w: 210, h: 297, unit: "mm", res: 300, m: { u: "mm", t: 10, r: 10, b: 10, l: 10 } },
    { id: "card", name: "Business card", w: 85, h: 55, unit: "mm", res: 300, m: { u: "mm", t: 4, r: 4, b: 4, l: 4 } }
  ];
  var DEF = { preset: "yt-thumb", m: { u: "short", t: 8, r: 8, b: 8, l: 8 }, linked: true, center: true, edges: false, cols: false, colN: 3, colGap: 20, rows: false, rowN: 3, rowGap: 20, clear: true, newDoc: false };
  var st = App.get("guides", null) || App.clone(DEF);
  for (var k in DEF) if (!st.hasOwnProperty(k)) st[k] = App.clone(DEF[k]);
  var doc = null, ui = {};
  function save() { App.set("guides", st); }
  function customs() { return App.get("guideSizes", []); }
  function presets() { return customs().concat(BUILTIN); }
  function preset() { var id = st.preset; return presets().filter(function (p) { return p.id === id; })[0] || BUILTIN[0]; }
  function toPx(v, unit, res) { res = res || 72; return unit === "mm" ? v / 25.4 * res : unit === "cm" ? v / 2.54 * res : unit === "in" ? v * res : v; }
  function presetPx(p) { return { w: Math.round(toPx(p.w, p.unit, p.res)), h: Math.round(toPx(p.h, p.unit, p.res)), res: p.res || 72 }; }
  function fmtSize(p) { return (p.unit === "px" ? p.w + " × " + p.h + " px" : p.w + " × " + p.h + " " + p.unit + " · " + (p.res || 72) + " ppi"); }

  // target: the new-document size (if on) or the open document
  function target() {
    if (st.newDoc || !doc) { var p = presetPx(preset()); return { w: p.w, h: p.h, res: p.res, fromPreset: true }; }
    return { w: doc.w, h: doc.h, res: doc.res, fromPreset: false };
  }
  function compute(W, H, res) {
    var m = st.m, u = m.u, S = Math.min(W, H);
    function mv(v, axis) { return u === "pct" ? v / 100 * (axis === "x" ? W : H) : u === "short" ? v / 100 * S : u === "mm" ? v / 25.4 * res : v; }
    var l = mv(m.l, "x"), r = W - mv(m.r, "x"), t = mv(m.t, "y"), b = H - mv(m.b, "y");
    var v = [l, r], h = [t, b];
    if (st.center) { v.push(W / 2); h.push(H / 2); }
    if (st.edges) { v.push(0, W); h.push(0, H); }
    function split(a0, a1, n, gap, axis) {
      var out = [], g = mv(gap, axis), w = (a1 - a0 - g * (n - 1)) / n;
      if (n < 2 || w <= 0) return out;
      for (var i = 0; i < n; i++) { var x = a0 + i * (w + g); if (i > 0) out.push(x); if (i < n - 1) out.push(x + w); }
      return out;
    }
    if (st.cols) v = v.concat(split(l, r, st.colN, st.colGap, "x"));
    if (st.rows) h = h.concat(split(t, b, st.rowN, st.rowGap, "y"));
    function uniq(a, max) { var o = [], seen = {}; a.forEach(function (x) { x = Math.round(x * 100) / 100; if (x >= 0 && x <= max && !seen[x]) { seen[x] = 1; o.push(x); } }); return o.sort(function (p, q) { return p - q; }); }
    return { v: uniq(v, W), h: uniq(h, H), safe: { l: l, t: t, r: r, b: b } };
  }

  // ---------------------------------------------------------------- render
  function renderPreview() {
    var T = target(), g = compute(T.w, T.h, T.res), VW = 260, VH = T.h > T.w ? 210 : 150;
    var s = Math.min((VW - 20) / T.w, (VH - 20) / T.h), w = T.w * s, h = T.h * s, x = (VW - w) / 2, y = (VH - h) / 2;
    var sf = g.safe, L = x + sf.l * s, R = x + sf.r * s, Tp = y + sf.t * s, B = y + sf.b * s;
    var out = '<svg viewBox="0 0 ' + VW + ' ' + VH + '"><rect width="' + VW + '" height="' + VH + '" fill="#1f1f28"/>';
    out += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="#f7d3c7" rx="2"/>';
    out += '<rect x="' + L + '" y="' + Tp + '" width="' + Math.max(0, R - L) + '" height="' + Math.max(0, B - Tp) + '" fill="#f6f4ee"/>';
    function bands(a0, a1, n, gap, axis) {
      var out2 = [], u = st.m.u, S = Math.min(T.w, T.h);
      var gg = u === "pct" ? gap / 100 * (axis === "x" ? T.w : T.h) : u === "short" ? gap / 100 * S : u === "mm" ? gap / 25.4 * T.res : gap;
      var bw = (a1 - a0 - gg * (n - 1)) / n;
      if (bw <= 0) return out2;
      for (var i = 0; i < n; i++) out2.push([a0 + i * (bw + gg), bw]);
      return out2;
    }
    var cols = st.cols ? bands(sf.l, sf.r, st.colN, st.colGap, "x") : [[sf.l, sf.r - sf.l]];
    var rows = st.rows ? bands(sf.t, sf.b, st.rowN, st.rowGap, "y") : [[sf.t, sf.b - sf.t]];
    if (st.cols || st.rows) cols.forEach(function (c) { rows.forEach(function (r) {
      out += '<rect x="' + (x + c[0] * s) + '" y="' + (y + r[0] * s) + '" width="' + Math.max(0, c[1] * s) + '" height="' + Math.max(0, r[1] * s) + '" fill="#cfe2f7"/>';
    }); });
    else out += '<rect x="' + L + '" y="' + Tp + '" width="' + Math.max(0, R - L) + '" height="' + Math.max(0, B - Tp) + '" fill="#cfe2f7" fill-opacity=".6"/>';
    g.v.forEach(function (v) { out += '<line x1="' + (x + v * s) + '" y1="' + y + '" x2="' + (x + v * s) + '" y2="' + (y + h) + '" stroke="#00b4d8" stroke-width="0.7"/>'; });
    g.h.forEach(function (v) { out += '<line x1="' + x + '" y1="' + (y + v * s) + '" x2="' + (x + w) + '" y2="' + (y + v * s) + '" stroke="#00b4d8" stroke-width="0.7"/>'; });
    out += "</svg>";
    ui.preview.innerHTML = out + '<span class="badge">' + Math.round(T.w) + " × " + Math.round(T.h) + " px · " + (g.v.length + g.h.length) + " guides</span>";
    $("gdMeta").textContent = T.fromPreset ? preset().name : (doc ? doc.name : "");
    ui.target.textContent = st.newDoc ? "A new document is created at " + fmtSize(preset()) + "." : doc ? "Follows your open document (" + Math.round(doc.w) + " × " + Math.round(doc.h) + " px). Switch documents and the preview changes." : "No document open: a new one is created at the preset size.";
  }
  function renderPresets() {
    ui.chips.innerHTML = "";
    presets().forEach(function (p) {
      var c = App.el("button", "chip" + (st.preset === p.id ? " on" : ""));
      if (p.custom) c.appendChild(App.el("span", "star", "★"));
      c.appendChild(document.createTextNode(p.name)); c.title = fmtSize(p) + (p.custom ? " · right-click to edit" : "");
      c.addEventListener("click", function () { choose(p); });
      c.addEventListener("contextmenu", function (e) { e.preventDefault(); if (p.custom) customMenu(p, { x: e.clientX, y: e.clientY }); });
      ui.chips.appendChild(c);
    });
    var add = App.el("button", "chip"); add.innerHTML = App.icon("plus") + "New size"; add.style.borderStyle = "dashed";
    add.addEventListener("click", function () { editCustom(null); });
    ui.chips.appendChild(add);
    var p = preset();
    ui.info.innerHTML = ""; ui.info.appendChild(App.el("span", "grow muted", p.name + " · " + fmtSize(p)));
    if (p.custom) { var e = App.el("button", "ibtn"); e.innerHTML = App.icon("dots-horizontal"); e.title = "Edit or delete"; e.addEventListener("click", function () { customMenu(p, null, e); }); ui.info.appendChild(e); }
  }
  function choose(p) {
    st.preset = p.id;
    if (p.m) st.m = App.clone(p.m);
    if (p.opts) for (var k in p.opts) st[k] = App.clone(p.opts[k]);
    st.linked = st.m.t === st.m.r && st.m.r === st.m.b && st.m.b === st.m.l;
    save(); renderAll();
  }
  function renderMargins() {
    ui.unitSet(st.m.u);
    ["t", "r", "b", "l"].forEach(function (s2) { ui.m[s2].value = st.m[s2]; });
    ui.link.className = "link" + (st.linked ? "" : " off");
    ui.link.innerHTML = App.icon(st.linked ? "link-variant" : "link-variant-off");
    ui.unitHint.textContent = { pct: "Margins in % of each side (top/bottom of the height, left/right of the width).", short: "Margins in % of the shortest side — equal on all sides and they scale with the canvas.", px: "Margins in pixels.", mm: "Margins in millimeters (uses the document resolution)." }[st.m.u];
  }
  function renderAll() { renderPresets(); renderMargins(); renderPreview(); ui.optsRefresh(); }

  // ---------------------------------------------------------------- custom sizes
  function editCustom(p) {
    var isNew = !p;
    p = p ? App.clone(p) : { id: "c" + Date.now().toString(36), name: "", w: 1080, h: 1080, unit: "px", res: 72, custom: true };
    App.modal(function (box, close) {
      box.appendChild(App.el("h4", "", isNew ? "New size" : "Edit size"));
      var name = App.el("input", "field"); name.type = "text"; name.placeholder = "Client banner"; name.value = p.name;
      var nm = App.el("div", "col"); nm.appendChild(App.el("span", "muted small", "Name")); nm.appendChild(name); box.appendChild(nm);
      var g = App.el("div", "grid2");
      function num(label, val) { var c = App.el("div", "col"); c.appendChild(App.el("span", "muted small", label)); var i = App.el("input", "field"); i.value = val; c.appendChild(i); g.appendChild(c); return i; }
      var w = num("Width", p.w), h = num("Height", p.h);
      var uc = App.el("div", "col"); uc.appendChild(App.el("span", "muted small", "Unit")); var unit = App.select([["px", "Pixels"], ["mm", "Millimeters"], ["cm", "Centimeters"], ["in", "Inches"]], p.unit); uc.appendChild(unit); g.appendChild(uc);
      var res = num("Resolution (ppi)", p.res || 72);
      box.appendChild(g);
      var keep = App.switchEl("Save the current margins and options with it", isNew ? true : !!p.m);
      box.appendChild(keep);
      var err = App.el("div", "small"); err.style.color = "var(--coral)"; box.appendChild(err);
      App.buttons(box, [{ label: "Cancel", fn: close }, {
        label: "Save", primary: true, fn: function () {
          var W = parseFloat(w.value), H = parseFloat(h.value), R = parseFloat(res.value);
          if (!name.value.trim()) { err.textContent = "Enter a name."; name.focus(); return; }
          if (!(W > 0) || !(H > 0)) { err.textContent = "Enter a width and a height."; return; }
          if (!(R >= 1)) { err.textContent = "Enter a resolution (72 for screens, 300 for print)."; return; }
          var px = Math.max(toPx(W, unit.value, R), toPx(H, unit.value, R));
          if (px > 30000) { err.textContent = "That size is too big for Photoshop (max 30,000 px)."; return; }
          p.name = name.value.trim(); p.w = W; p.h = H; p.unit = unit.value; p.res = R;
          if (keep.querySelector("input").checked) { p.m = App.clone(st.m); p.opts = { center: st.center, edges: st.edges, cols: st.cols, colN: st.colN, colGap: st.colGap, rows: st.rows, rowN: st.rowN, rowGap: st.rowGap }; }
          else { delete p.m; delete p.opts; }
          var list = customs().filter(function (x) { return x.id !== p.id; }); list.unshift(p); App.set("guideSizes", list);
          st.preset = p.id; save(); close(); renderAll();
          App.toast("Saved “" + p.name + "”", "ok");
        }
      }]);
    });
  }
  function customMenu(p, at, anchor) {
    App.menu(anchor || null, [
      { label: "Edit", icon: "pencil-outline", fn: function () { editCustom(p); } },
      { label: "Update with current margins", icon: "content-save-outline", fn: function () {
        var list = customs(); list.forEach(function (x) { if (x.id === p.id) { x.m = App.clone(st.m); x.opts = { center: st.center, edges: st.edges, cols: st.cols, colN: st.colN, colGap: st.colGap, rows: st.rows, rowN: st.rowN, rowGap: st.rowGap }; } });
        App.set("guideSizes", list); App.toast("Updated “" + p.name + "”", "ok"); } },
      "-",
      { label: "Delete", icon: "delete-outline", danger: true, fn: function () {
        App.confirm("Delete “" + p.name + "”?", "This removes the saved size. Guides already in your documents stay.", "Delete", function () {
          App.set("guideSizes", customs().filter(function (x) { return x.id !== p.id; }));
          if (st.preset === p.id) st.preset = BUILTIN[0].id; save(); renderAll();
        }); } }
    ], at);
  }

  // ---------------------------------------------------------------- Photoshop
  function apply() {
    App.call("docInfo", [], function (d) {
      doc = d.ok && d.doc ? d : null;
      var makeNew = st.newDoc || !doc, T;
      if (makeNew) { var p = presetPx(preset()); T = { w: p.w, h: p.h, res: p.res }; }
      else T = { w: doc.w, h: doc.h, res: doc.res };
      var g = compute(T.w, T.h, T.res);
      if (g.safe.r <= g.safe.l || g.safe.b <= g.safe.t) { App.toast("The margins are bigger than the canvas.", "err"); return; }
      var o = { v: g.v, h: g.h, clear: st.clear || makeNew, newDoc: makeNew ? { w: T.w, h: T.h, res: T.res, name: preset().name } : null };
      App.call("applyGuides", [o], function (r) {
        if (!r.ok) { App.toast(r.msg, "err"); return; }
        App.toast(r.n + " guides added" + (makeNew ? " to a new " + preset().name + " document" : ""), "ok");
        refreshDoc();
      });
    });
  }
  function refreshDoc() { App.call("docInfo", [], function (d) { doc = d.ok && d.doc ? d : null; renderPreview(); }); }

  // ---------------------------------------------------------------- build UI
  App.onReady(function () {
    var root = $("gdScroll"), split = App.el("div", "split"), pa = App.el("div", "pa"), box = App.el("div", "pb");
    split.appendChild(pa); split.appendChild(box); root.appendChild(split);
    ui.chips = App.el("div", "chips"); pa.appendChild(ui.chips);
    ui.info = App.el("div", "row"); pa.appendChild(ui.info);
    ui.preview = App.el("div", "preview"); pa.appendChild(ui.preview);
    ui.target = App.el("div", "muted small"); pa.appendChild(ui.target);

    var mb = App.el("div", "box"); box.appendChild(mb);
    mb.appendChild(App.el("div", "box-t", "Safe area margins"));
    var seg = App.el("div", "seg"); seg.innerHTML = App.segHTML([["pct", "%"], ["short", "% short"], ["px", "px"], ["mm", "mm"]]); mb.appendChild(seg);
    ui.unitSet = App.seg(seg, st.m.u, function (v) { st.m.u = v; save(); renderMargins(); if (ui.rebuildSliders) ui.rebuildSliders(); renderPreview(); });
    ui.unitHint = App.el("div", "muted small mt"); mb.appendChild(ui.unitHint);
    var grid = App.el("div", "margins mt"); mb.appendChild(grid);
    ui.m = {};
    function mInput(side) { var i = App.el("input", "field num"); i.title = { t: "Top", r: "Right", b: "Bottom", l: "Left" }[side]; ui.m[side] = i;
      i.addEventListener("input", function () { var v = parseFloat(i.value); if (isNaN(v) || v < 0) return; if (st.linked) { st.m.t = st.m.r = st.m.b = st.m.l = v; ["t", "r", "b", "l"].forEach(function (x) { if (x !== side) ui.m[x].value = v; }); } else st.m[side] = v; save(); renderPreview(); });
      i.addEventListener("keydown", function (e) { if (e.keyCode === 38 || e.keyCode === 40) { e.preventDefault(); i.value = Math.max(0, (parseFloat(i.value) || 0) + (e.keyCode === 38 ? 1 : -1) * (e.shiftKey ? 10 : 1)); i.dispatchEvent(new Event("input")); } });
      return i; }
    grid.appendChild(App.el("span")); grid.appendChild(mInput("t")); grid.appendChild(App.el("span"));
    grid.appendChild(mInput("l"));
    ui.link = App.el("button", "link"); ui.link.title = "Same margin on all sides";
    ui.link.addEventListener("click", function () { st.linked = !st.linked; if (st.linked) { st.m.r = st.m.b = st.m.l = st.m.t; } save(); renderMargins(); renderPreview(); });
    grid.appendChild(ui.link); grid.appendChild(mInput("r"));
    grid.appendChild(App.el("span")); grid.appendChild(mInput("b")); grid.appendChild(App.el("span"));

    var ob = App.el("div", "box"); box.appendChild(ob);
    ob.appendChild(App.el("div", "box-t", "Layout"));
    var opts = App.el("div", "col"); ob.appendChild(opts);
    var sw = {};
    function swc(key, label) { sw[key] = App.switchEl(label, st[key], function (v) { st[key] = v; save(); renderPreview(); colRow.className = "col" + (st.cols ? "" : " hidden"); rowRow.className = "col" + (st.rows ? "" : " hidden"); }); opts.appendChild(sw[key]); }
    swc("center", "Center lines"); swc("edges", "Canvas edges");
    swc("cols", "Columns");
    var colRow = App.el("div", "col"); opts.appendChild(colRow);
    swc("rows", "Rows");
    var rowRow = App.el("div", "col"); opts.appendChild(rowRow);
    var sl = {};
    function gapCfg(key) {
      var u = st.m.u, big = u === "px";
      return { key: key, label: "Gutter", min: 0, max: big ? 300 : u === "mm" ? 40 : 20, step: big ? 1 : 0.5, unit: u === "px" ? "px" : u === "mm" ? "mm" : "%", def: big ? 20 : 2 };
    }
    function buildSliders() {
      colRow.innerHTML = ""; rowRow.innerHTML = "";
      sl.c = App.sliders(colRow, [{ key: "colN", label: "Columns", min: 2, max: 24, def: 6 }, gapCfg("colGap")], st, function () { save(); renderPreview(); });
      sl.r = App.sliders(rowRow, [{ key: "rowN", label: "Rows", min: 2, max: 24, def: 3 }, gapCfg("rowGap")], st, function () { save(); renderPreview(); });
    }
    buildSliders();
    ui.rebuildSliders = buildSliders;
    colRow.className = "col" + (st.cols ? "" : " hidden"); rowRow.className = "col" + (st.rows ? "" : " hidden");
    opts.appendChild(App.el("div", "sep"));
    swc("clear", "Clear old guides first");
    swc("newDoc", "Create a new document at this size");
    ui.optsRefresh = function () { for (var key in sw) sw[key].set(st[key]); buildSliders(); colRow.className = "col" + (st.cols ? "" : " hidden"); rowRow.className = "col" + (st.rows ? "" : " hidden"); };

    $("gdApply").addEventListener("click", apply);
    $("gdClear").addEventListener("click", function () { App.call("clearGuides", [], function (r) { App.toast(r.ok ? "Guides cleared" : r.msg, r.ok ? "info" : "err"); }); });
    var onTab = false, busyDoc = false, lastKey = "";
    App.on("tab", function (t) { onTab = t === "guides"; if (onTab) refreshDoc(); });
    setInterval(function () {
      if (!onTab || busyDoc || document.hidden) return;
      busyDoc = true;
      App.call("docInfo", [], function (d) {
        busyDoc = false;
        var nd = d && d.ok && d.doc ? d : null, k = nd ? nd.name + "|" + Math.round(nd.w) + "x" + Math.round(nd.h) : "";
        if (k !== lastKey) { lastKey = k; doc = nd; renderPreview(); }
      });
    }, 1500);
    App.guidesCompute = compute; // for tests
    renderAll();
  });
})();
