// Adlany's — Anchor tab (After Effects): put the anchor point of the selected layers
// on a corner, an edge or the centre, without moving them.
(function () {
  if (!App.tabFor("anchor")) return;
  var $ = App.$;
  var DEF = { mode: "layer", keep: true, keys: true, extents: false, dx: 0, dy: 0 };
  var st = App.get("anchor", null) || App.clone(DEF);
  for (var k in DEF) if (!st.hasOwnProperty(k)) st[k] = DEF[k];
  function save() { App.set("anchor", st); }
  var ui = {}, last = null;

  function opts() { return JSON.stringify({ mode: st.mode, keep: st.keep, keys: st.keys, extents: st.extents, dx: st.dx, dy: st.dy }); }
  function done(r, what) {
    if (!r.ok) { App.toast(r.msg, "err"); return; }
    var msg = what + ": " + r.count + " layer" + (r.count === 1 ? "" : "s");
    if (r.skipped && r.skipped.length) msg += " · skipped " + r.skipped.join(", ");
    App.toast(msg, r.skipped && r.skipped.length ? "err" : "");
    refresh();
  }
  function apply(gx, gy, cell) {
    last = cell; mark();
    App.call("anchorSet", [String(gx), String(gy), opts()], function (r) { done(r, "Anchor moved"); });
  }
  function mark() { var cs = ui.grid.querySelectorAll(".an-cell"); for (var i = 0; i < cs.length; i++) cs[i].classList.toggle("on", cs[i] === last); }

  function render() {
    var root = $("anScroll"); root.innerHTML = "";
    // the 3x3 grid
    var box = App.el("div", "box an-box");
    var g = App.el("div", "an-grid"); ui.grid = g;
    g.appendChild(App.el("div", "an-frame"));
    var tips = [["Top left", "Top", "Top right"], ["Left", "Center", "Right"], ["Bottom left", "Bottom", "Bottom right"]];
    for (var y = 0; y < 3; y++) for (var x = 0; x < 3; x++) (function (x, y) {
      var b = App.el("button", "an-cell" + (x === 1 && y === 1 ? " mid" : "")); b.title = tips[y][x];
      b.appendChild(App.el("span", "an-dot"));
      b.addEventListener("click", function () { apply(x / 2, y / 2, b); });
      g.appendChild(b);
    })(x, y);
    box.appendChild(g);
    box.appendChild(App.el("div", "muted small an-hint", "Click = apply to the selected layers"));
    root.appendChild(box);

    // relative to
    var b2 = App.el("div", "box mt");
    b2.appendChild(App.el("div", "box-t", "Relative to"));
    var seg = App.el("div", "seg"); seg.innerHTML = App.segHTML([["layer", "Each layer"], ["selection", "Selection"], ["comp", "Comp"]]);
    App.seg(seg, st.mode, function (v) { st.mode = v; save(); });
    b2.appendChild(seg);
    var sw1 = App.switchEl("Keep layer in place", st.keep, function (v) { st.keep = v; save(); }); sw1.classList.add("mt"); b2.appendChild(sw1);
    b2.appendChild(App.switchEl("Fix keyframes too (animated position)", st.keys, function (v) { st.keys = v; save(); }));
    b2.appendChild(App.switchEl("Include stroke width", st.extents, function (v) { st.extents = v; save(); }));
    var row = App.el("div", "an-row");
    function num(label, key) {
      var w = App.el("label", "an-num"); w.appendChild(App.el("span", "muted", label));
      var i = App.el("input", "field num"); i.type = "number"; i.step = "1"; i.value = st[key];
      i.addEventListener("change", function () { st[key] = parseFloat(i.value) || 0; i.value = st[key]; save(); });
      w.appendChild(i); w.appendChild(App.el("span", "muted", "px")); return w;
    }
    row.appendChild(num("X offset", "dx")); row.appendChild(num("Y offset", "dy"));
    b2.appendChild(row);
    root.appendChild(b2);
    ui.sel = App.el("div", "muted small mt an-sel", ""); b2.appendChild(ui.sel);
  }

  function refresh() {
    App.call("aeSel", [], function (r) {
      if (!r.ok) { $("anMeta").textContent = ""; ui.sel.textContent = r.msg; return; }
      if (!r.comp) { $("anMeta").textContent = "no comp"; ui.sel.textContent = "Open a composition and select layers."; return; }
      $("anMeta").textContent = r.comp;
      ui.sel.textContent = r.count ? r.count + " layer" + (r.count === 1 ? "" : "s") + " selected · " + r.names.join(", ") + (r.count > r.names.length ? "…" : "") + " · one Undo step" : "No layer selected in " + r.comp + ".";
    });
  }

  App.onReady(function () {
    render();
    $("anZero").addEventListener("click", function () { App.call("anchorZero", [opts()], function (r) { done(r, "Anchor to 0,0"); }); });
    $("anCenter").addEventListener("click", function () { App.call("centerInComp", [opts()], function (r) { done(r, "Centered in comp"); }); });
    App.on("tab", function (t) { if (t === "anchor") refresh(); });
    App.on("poll", function () { if (App.tab === "anchor") refresh(); });
    window.addEventListener("focus", function () { if (App.tab === "anchor") refresh(); });
  });
})();
