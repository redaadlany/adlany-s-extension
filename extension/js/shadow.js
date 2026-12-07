// Adlany's — Shadow tab: realistic cast shadows with a live preview.
(function () {
  var $ = App.$;
  var DEFAULTS = { dirMode: "angle", angle: 40, sunX: null, sunY: null, length: 70, distance: 0, ground: 0, blur: 6, opacity: 60,
    color: "#000000", fade: 60, farSoft: 50, contact: 70, auto: true };
  var PRESETS = {
    "Afternoon": { angle: 40, length: 70, blur: 6, opacity: 60, fade: 60, farSoft: 50, contact: 70 },
    "Noon": { angle: 80, length: 25, blur: 4, opacity: 70, fade: 30, farSoft: 20, contact: 85 },
    "Sunset": { angle: 20, length: 170, blur: 10, opacity: 45, fade: 85, farSoft: 80, contact: 60 },
    "Studio": { angle: 90, length: 35, blur: 22, opacity: 50, fade: 55, farSoft: 70, contact: 90 },
    "Hard light": { angle: 50, length: 85, blur: 1, opacity: 78, fade: 20, farSoft: 0, contact: 50 },
    "Front light": { angle: 270, length: 45, blur: 8, opacity: 55, fade: 60, farSoft: 50, contact: 75 }
  };
  var st = App.get("shadow", null) || App.clone(DEFAULTS);
  for (var k in DEFAULTS) if (!st.hasOwnProperty(k)) st[k] = DEFAULTS[k];
  var records = App.get("shadowMap", {});
  var sel = { doc: 0, layers: [] }, sliders = {}, busy = false, ui = {};

  function persist() { App.set("shadow", st); }
  function key(id) { return sel.doc + ":" + id; }
  function withShadow() { return sel.layers.filter(function (l) { return records[key(l.id)]; }); }

  // ---------------------------------------------------------------- live preview (a little scene)
  function drawPreview() {
    var W = 260, H = 150, gx = 130, gy = 118, objH = 70;
    var rad = st.angle * Math.PI / 180;
    if (st.dirMode === "sun") rad = 40 * Math.PI / 180;
    var len = objH * st.length / 100, vx = len * Math.cos(rad), vy = -len * Math.sin(rad) * 0.38;
    if (Math.abs(vy) < 2) vy = vy >= 0 ? 2 : -2;
    var bw = 30, x0 = gx - bw / 2, x1 = gx + bw / 2;
    var pts = [[x0, gy], [x1, gy], [x1 + vx * 0.92, gy + vy], [x0 + vx * 0.92, gy + vy]];
    var sunX = gx + 95 * Math.cos(rad), sunY = gy - 10 - 90 * Math.max(0.15, Math.sin(rad));
    var blur = Math.min(8, st.blur / 4), op = st.opacity / 100;
    var svg = '<svg viewBox="0 0 ' + W + " " + H + '">' +
      '<defs><filter id="shb" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="' + blur + '"/></filter>' +
      '<linearGradient id="shf" gradientUnits="userSpaceOnUse" x1="' + gx + '" y1="' + gy + '" x2="' + (gx + vx) + '" y2="' + (gy + vy) + '"><stop offset="0" stop-color="' + st.color + '" stop-opacity="1"/><stop offset="1" stop-color="' + st.color + '" stop-opacity="' + (1 - st.fade / 100) + '"/></linearGradient></defs>' +
      '<rect width="' + W + '" height="' + H + '" fill="#efe9dd"/><rect y="' + gy + '" width="' + W + '" height="' + (H - gy) + '" fill="#e6dfd0"/>' +
      '<polygon points="' + pts.map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" ") + '" fill="url(#shf)" opacity="' + op + '" filter="url(#shb)"/>' +
      (st.contact > 0 ? '<ellipse cx="' + gx + '" cy="' + gy + '" rx="' + (bw * 0.55) + '" ry="3" fill="' + st.color + '" opacity="' + (op * st.contact / 100) + '" filter="url(#shb)"/>' : "") +
      '<rect x="' + x0 + '" y="' + (gy - objH + 16) + '" width="' + bw + '" height="' + (objH - 16) + '" rx="8" fill="#ff7a59"/>' +
      '<rect x="' + (gx - 7) + '" y="' + (gy - objH) + '" width="14" height="20" rx="3" fill="#ff7a59"/>' +
      (st.dirMode === "angle" ? '<circle cx="' + (gx - (sunX - gx)).toFixed(1) + '" cy="' + sunY.toFixed(1) + '" r="8" fill="#c8f560" stroke="#16161d" stroke-width="1.5"/>' : "") +
      "</svg>";
    ui.preview.innerHTML = svg + '<span class="badge">PREVIEW</span>';
  }

  // ---------------------------------------------------------------- dial
  function drawDial() {
    var a = st.angle * Math.PI / 180, x = 50 + 38 * Math.cos(a), y = 50 - 38 * Math.sin(a);
    ui.knob.setAttribute("cx", x); ui.knob.setAttribute("cy", y);
    ui.hand.setAttribute("x2", x); ui.hand.setAttribute("y2", y);
    ui.angle.textContent = Math.round(st.angle) + "°";
    var dir = st.angle, words = [];
    if (dir > 20 && dir < 160) words.push("behind"); else if (dir > 200 && dir < 340) words.push("in front");
    if (dir < 70 || dir > 290) words.push("to the right"); else if (dir > 110 && dir < 250) words.push("to the left");
    ui.word.textContent = "Falls " + words.join(" and ");
  }
  function setAngle(v, final) { v = ((Math.round(v) % 360) + 360) % 360; st.angle = v; drawDial(); drawPreview(); persist(); if (final) changed(); }

  // ---------------------------------------------------------------- apply
  function collect() {
    var o = App.clone(st);
    o.sun = st.dirMode === "sun" && st.sunX !== null;
    o.map = {};
    sel.layers.forEach(function (l) { if (records[key(l.id)]) o.map[l.id] = records[key(l.id)]; });
    return o;
  }
  function apply(quiet) {
    if (busy) return;
    if (st.dirMode === "sun" && st.sunX === null) { App.toast("Set the sun point first (Pen tool, then Use Pen point).", "err"); return; }
    busy = true;
    if (!quiet) App.busy("Casting the shadow…");
    App.call("shadowApply", [collect()], function (r) {
      busy = false; App.busy(false);
      if (!r.ok) { App.toast(r.msg, "err"); return; }
      for (var id in r.map) records[r.doc + ":" + id] = r.map[id];
      App.set("shadowMap", records);
      sel.doc = r.doc; updateButtons();
      if (r.errors.length) App.toast(r.errors[0], "err");
      else if (!quiet) App.toast("Shadow " + (r.n > 1 ? "added to " + r.n + " objects" : "added") + " — in its own group below the object", "ok");
    });
  }
  function removeShadow() {
    var list = withShadow();
    if (!list.length) { App.toast("The selected layer has no Adlany's shadow.", "info"); return; }
    var map = {}; list.forEach(function (l) { map[l.id] = records[key(l.id)]; });
    App.call("shadowRemove", [map], function (r) {
      list.forEach(function (l) { delete records[key(l.id)]; }); App.set("shadowMap", records);
      updateButtons(); if (r.ok) App.toast("Shadow removed", "info");
    });
  }
  function changed() { persist(); drawPreview(); if (st.auto && withShadow().length) apply(true); }
  function updateButtons() {
    var has = withShadow().length;
    $("shGoLabel").textContent = has ? "Update shadow" : (sel.layers.length > 1 ? "Add " + sel.layers.length + " shadows" : "Add shadow");
    $("shRemove").disabled = !has;
  }
  function poll() {
    App.call("selection", [], function (r) {
      if (!r.ok) return;
      sel = { doc: r.doc, layers: r.layers.filter(function (l) { return l.kind !== "group" && l.kind !== "background" && !/^Shadow · /.test(l.name); }) };
      var chip = ui.chip; chip.innerHTML = '<span class="dot"></span>';
      if (!r.doc) { chip.className = "chip-layer"; chip.appendChild(document.createTextNode("Open a document in Photoshop")); }
      else if (!sel.layers.length) { chip.className = "chip-layer"; chip.appendChild(document.createTextNode("Select the object layer (cut out, on transparency)")); }
      else {
        chip.className = "chip-layer " + (withShadow().length ? "live" : "ready");
        chip.appendChild(document.createTextNode(sel.layers.length > 1 ? "Objects: " : "Object: "));
        chip.appendChild(App.el("b", "", sel.layers.length > 1 ? sel.layers.length + " layers" : sel.layers[0].name));
        if (withShadow().length) chip.appendChild(document.createTextNode(" · has a shadow"));
      }
      $("shMeta").textContent = sel.layers.length ? (sel.layers.length > 1 ? sel.layers.length + " layers" : sel.layers[0].name) : "";
      updateButtons();
    });
  }

  // ---------------------------------------------------------------- build UI
  App.onReady(function () {
    var root = $("shScroll"), split = App.el("div", "split"), pa = App.el("div", "pa"), box = App.el("div", "pb");
    split.appendChild(pa); split.appendChild(box); root.appendChild(split);
    ui.chip = App.el("div", "chip-layer"); ui.chip.innerHTML = '<span class="dot"></span>Select the object layer'; pa.appendChild(ui.chip);
    ui.preview = App.el("div", "preview"); pa.appendChild(ui.preview);

    var pre = App.el("div", "chips"); pa.appendChild(pre);
    Object.keys(PRESETS).forEach(function (n) {
      var t = App.el("button", "chip", n);
      t.addEventListener("click", function () {
        var p = PRESETS[n]; for (var q in p) st[q] = p[q];
        sliders.shape.refresh(); sliders.real.refresh(); drawDial(); drawPreview(); persist();
        if (withShadow().length) apply(true);
        App.toast(n + " preset", "info");
      });
      pre.appendChild(t);
    });

    // direction
    var dirBox = App.el("div", "box"); box.appendChild(dirBox);
    dirBox.appendChild(App.el("div", "box-t", "Light direction"));
    var seg = App.el("div", "seg"); seg.innerHTML = App.segHTML([["angle", "Angle"], ["sun", "Sun point (Pen tool)"]]); dirBox.appendChild(seg);
    var angleRow = App.el("div", "dial-wrap mt");
    angleRow.innerHTML = '<svg class="dial" viewBox="0 0 100 100"><circle class="ring" cx="50" cy="50" r="38"/><line class="hand" x1="50" y1="50" x2="50" y2="12"/><circle class="knob" cx="50" cy="12" r="8"/><circle class="ctr" cx="50" cy="50" r="3.5"/></svg>' +
      '<div class="grow"><div class="big-num"></div><div class="muted"></div><div class="chips mt"></div></div>';
    dirBox.appendChild(angleRow);
    ui.knob = angleRow.querySelector(".knob"); ui.hand = angleRow.querySelector(".hand"); ui.angle = angleRow.querySelector(".big-num"); ui.word = angleRow.querySelector(".muted");
    [["→", 0], ["↗", 45], ["↑", 90], ["↖", 135], ["←", 180], ["↙", 225], ["↓", 270], ["↘", 315]].forEach(function (q) {
      var b = App.el("button", "chip", q[0]); b.title = q[1] + "°"; b.style.padding = "0 8px";
      b.addEventListener("click", function () { setAngle(q[1], true); });
      angleRow.querySelector(".chips").appendChild(b);
    });
    var dial = angleRow.querySelector(".dial"), dragging = false;
    function fromEvent(e) { var r = dial.getBoundingClientRect(); return Math.atan2(-(e.clientY - (r.top + r.height / 2)), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI; }
    dial.addEventListener("mousedown", function (e) { dragging = true; setAngle(fromEvent(e)); e.preventDefault(); });
    document.addEventListener("mousemove", function (e) { if (dragging) setAngle(fromEvent(e)); });
    document.addEventListener("mouseup", function () { if (dragging) { dragging = false; changed(); } });

    var sunRow = App.el("div", "mt");
    sunRow.innerHTML = '<div class="muted">Click once with the <b>Pen tool</b> where the light comes from, then press the button. The shadow points away from that spot.</div>';
    var sunBar = App.el("div", "row mt");
    var sunBtn = App.el("button", "btn sm"); sunBtn.innerHTML = App.icon("pen") + "<span>Use Pen point</span>";
    var sunInfo = App.el("span", "muted", st.sunX !== null ? "Sun at " + Math.round(st.sunX) + ", " + Math.round(st.sunY) + " px" : "No point yet");
    sunBar.appendChild(sunBtn); sunBar.appendChild(sunInfo); sunRow.appendChild(sunBar);
    dirBox.appendChild(sunRow);
    sunBtn.addEventListener("click", function () {
      App.call("penPoint", [], function (r) {
        if (!r.ok) { App.toast(r.msg, "err"); return; }
        st.sunX = r.x; st.sunY = r.y; sunInfo.textContent = "Sun at " + Math.round(r.x) + ", " + Math.round(r.y) + " px";
        changed(); App.toast("Sun point set", "info");
      });
    });
    function showDir() { angleRow.className = "dial-wrap mt" + (st.dirMode === "angle" ? "" : " hidden"); sunRow.className = "mt" + (st.dirMode === "sun" ? "" : " hidden"); drawPreview(); }
    App.seg(seg, st.dirMode, function (v) { st.dirMode = v; showDir(); changed(); });

    // shape
    var shape = App.el("div", "box"); box.appendChild(shape);
    shape.appendChild(App.el("div", "box-t", "Shape"));
    var shapeSl = App.el("div"); shape.appendChild(shapeSl);
    sliders.shape = App.sliders(shapeSl, [
      { key: "length", label: "Length", min: 5, max: 300, unit: "%", def: 70 },
      { key: "blur", label: "Blur", min: 0, max: 100, unit: "px", def: 6 },
      { key: "opacity", label: "Opacity", min: 1, max: 100, unit: "%", def: 60 },
      { key: "distance", label: "Distance", min: 0, max: 300, unit: "px", def: 0 },
      { key: "ground", label: "Ground line", min: 0, max: 500, unit: "px", def: 0, hint: "Raise this if the object has empty space at the bottom" }
    ], st, function (k, v, final) { drawPreview(); if (final) changed(); });
    var colorWrap = App.el("div", "mt"); shape.appendChild(colorWrap);
    App.colorField(colorWrap, ["#000000", "#1b1f3a", "#3b2a1a", "#203a2a"], function () { return st.color; }, function (h) { st.color = h; changed(); });

    var real = App.el("div", "box"); box.appendChild(real);
    real.appendChild(App.el("div", "box-t", "Realism"));
    var realSl = App.el("div"); real.appendChild(realSl);
    sliders.real = App.sliders(realSl, [
      { key: "fade", label: "Fade far", min: 0, max: 100, unit: "%", def: 60 },
      { key: "farSoft", label: "Softer far", min: 0, max: 100, unit: "%", def: 50 },
      { key: "contact", label: "Contact", min: 0, max: 100, unit: "%", def: 70, hint: "A dark soft line where the object touches the ground" }
    ], st, function (k, v, final) { drawPreview(); if (final) changed(); });
    if (App.host === "ai") real.appendChild(App.el("div", "muted small mt", "In Illustrator the shadow is a vector copy with a Gaussian Blur effect. Fade far and Softer far are Photoshop-only."));
    var auto = App.switchEl("Update the shadow while I adjust", st.auto, function (v) { st.auto = v; persist(); });
    auto.style.padding = "2px 4px"; box.appendChild(auto);

    App.resetShadow = function () { st = App.clone(DEFAULTS); persist(); };
    drawDial(); showDir(); drawPreview();
    $("shGo").addEventListener("click", function () { apply(false); });
    $("shRemove").addEventListener("click", removeShadow);
    App.on("tab", function (t) { if (t === "shadow") poll(); });
    App.on("poll", function () { if (App.tab === "shadow") poll(); });
    updateButtons();
  });
})();
