// Brand Kit add-on for Adlany's: colors, logos and font styles for each of your brands.
Adlany.register("brand-kit", function (root, App, actions) {
  var TAB = "addon-brand-kit", KEY = "addon.brandKit";
  // a few icons this add-on needs (added to Adlany's icon set)
  var ICONS = {"content-copy": "M19 21H8V7h11m0-2H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2m-3-4H4a2 2 0 0 0-2 2v14h2V3h12z", "format-color-fill": "M19 11.5s-2 2.17-2 3.5a2 2 0 0 0 2 2 2 2 0 0 0 2-2c0-1.33-2-3.5-2-3.5M5.21 10 10 5.21 14.79 10m1.77-1.06L7.62 0 6.21 1.41l2.38 2.38-5.15 5.15c-.59.56-.59 1.53 0 2.12l5.5 5.5c.29.29.68.44 1.06.44s.77-.15 1.06-.44l5.5-5.5c.59-.59.59-1.56 0-2.12", "invert-colors": "M12 19.58c-1.6 0-3.11-.62-4.24-1.75A5.95 5.95 0 0 1 6 13.58c0-1.58.62-3.11 1.76-4.24L12 5.1m5.66 2.83L12 2.27 6.34 7.93c-3.12 3.12-3.12 8.19 0 11.31A7.98 7.98 0 0 0 12 21.58c2.05 0 4.1-.78 5.66-2.34 3.12-3.12 3.12-8.19 0-11.31"};
  window.ADL_UI_ICONS = window.ADL_UI_ICONS || {}; for (var ik in ICONS) if (!window.ADL_UI_ICONS[ik]) window.ADL_UI_ICONS[ik] = ICONS[ik];

  // ---------------------------------------------------------------- bridge to host.jsx
  var cep = window.__adobe_cep__, q = [], busyCall = false, hostOk = false;
  function addonDir() { for (var i = 0; i < App.addons.length; i++) if (App.addons[i].id === "brand-kit") return App.addons[i].dir; return ""; }
  function call(fn, args, cb) { q.push([fn, args, cb]); if (!busyCall) nextCall(); }
  function nextCall() {
    var j = q.shift(); if (!j) { busyCall = false; return; } busyCall = true;
    if (!cep) { setTimeout(function () { j[2] && j[2]({ ok: false, msg: "Open this panel inside Photoshop or Illustrator." }); nextCall(); }, 0); return; }
    function run() {
      cep.evalScript("(function(){try{return ADLBRAND." + j[0] + "(" + j[1].map(App.jsString).join(",") + ")}catch(e){return 'ERR:'+(e.message||e)}})()", function (res) {
        var out; if (/^ERR:/.test(res)) out = { ok: false, msg: String(res).slice(4) }; else { try { out = JSON.parse(res); } catch (e) { out = { ok: false, msg: String(res) }; } }
        try { j[2] && j[2](out); } finally { nextCall(); }
      });
    }
    if (hostOk) { run(); return; }
    cep.evalScript("typeof ADLBRAND==='object'&&typeof ADLBRAND.applyColor==='function'?'object':'no'", function (t) {
      if (t === "object") { hostOk = true; run(); return; }
      var p = (addonDir() + "/host.jsx").replace(/\\/g, "/");
      cep.evalScript("try{$.evalFile(new File(" + App.jsString(p) + "));typeof ADLBRAND}catch(e){'ERR:'+e.message}", function (t2) { hostOk = t2 === "object"; run(); });
    });
  }
  function done(r) { App.toast(r.ok ? (r.msg || "Done") : r.msg, r.ok ? "ok" : "err"); }

  // ---------------------------------------------------------------- data
  function newKit(name) { return { id: "k" + Date.now().toString(36) + Math.floor(Math.random() * 1000), name: name, colors: [], logos: [], fonts: [] }; }
  var st = App.get(KEY, null);
  if (!st || !st.kits) {
    var k0 = newKit("My brand"), old = App.get("addon.brandColors", null);
    (old && old.length ? old : ["#16161d", "#c8f560", "#ff7a59", "#f3f1ea"]).forEach(function (h, i) { k0.colors.push({ name: ["Dark", "Lime", "Coral", "Paper"][i] || "Color " + (i + 1), hex: h }); });
    st = { kits: [k0], cur: k0.id, view: "colors", sel: 0, harmony: "complementary", logoPos: "top-left", logoSize: 20 };
  }
  function kit() { for (var i = 0; i < st.kits.length; i++) if (st.kits[i].id === st.cur) return st.kits[i]; st.cur = st.kits[0].id; return st.kits[0]; }
  function save() { App.set(KEY, st); }
  function fs() { return App.node("fs"); }
  function P() { return App.node("path"); }
  function kitDir(k) { var d = App.userDir("Brand Kit"); if (!d) return ""; var p = P().join(d, k.id); try { if (!fs().existsSync(p)) fs().mkdirSync(p); } catch (e) { } return p; }

  // ---------------------------------------------------------------- color math
  function rgb(h) { return App.rgb(h); }
  function hex(r, g, b) { return App.hexOf(r, g, b).toUpperCase(); }
  function cmyk(h) { var c = rgb(h), r = c.r / 255, g = c.g / 255, b = c.b / 255, k = 1 - Math.max(r, g, b); if (k >= 1) return [0, 0, 0, 100]; return [Math.round((1 - r - k) / (1 - k) * 100), Math.round((1 - g - k) / (1 - k) * 100), Math.round((1 - b - k) / (1 - k) * 100), Math.round(k * 100)]; }
  function lumi(h) { var c = rgb(h); function f(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); } return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); }
  function contrast(a, b) { var x = lumi(a), y = lumi(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function toHsl(h) { var c = rgb(h), r = c.r / 255, g = c.g / 255, b = c.b / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, s = 0, hh = 0, d = mx - mn; if (d) { s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh *= 60; } return [hh, s, l]; }
  function fromHsl(hh, s, l) { hh = ((hh % 360) + 360) % 360; function f(n) { var k = (n + hh / 30) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); } return hex(f(0) * 255, f(8) * 255, f(4) * 255); }
  function shades(h) { var x = toHsl(h), out = []; [0.95, 0.86, 0.74, 0.6, 0.47, 0.35, 0.24, 0.14].forEach(function (l) { out.push(fromHsl(x[0], Math.min(1, x[1] * (l > 0.8 ? 0.7 : 1)), l)); }); return out; }
  var HARM = { complementary: [180], analogous: [-30, 30], triadic: [120, 240], split: [150, 210], square: [90, 180, 270] };
  function harmony(h, kind) { var x = toHsl(h); return HARM[kind].map(function (d) { return fromHsl(x[0] + d, x[1], x[2]); }); }
  function copyText(t) {
    var ta = document.createElement("textarea"); ta.value = t; ta.style.position = "absolute"; ta.style.left = "-9999px"; document.body.appendChild(ta); ta.select();
    var okc = false; try { okc = document.execCommand("copy"); } catch (e) { } document.body.removeChild(ta);
    App.toast(okc ? "Copied " + t : t, okc ? "ok" : "info");
  }
  // most used colors of a small picture (k-means)
  function extract(img, n) {
    var cv = document.createElement("canvas"), w = Math.min(120, img.width), h = Math.max(1, Math.round(img.height * w / img.width)); cv.width = w; cv.height = h;
    var x = cv.getContext("2d"); x.drawImage(img, 0, 0, w, h); var d = x.getImageData(0, 0, w, h).data, px = [];
    for (var i = 0; i < d.length; i += 4) if (d[i + 3] > 200) px.push([d[i], d[i + 1], d[i + 2]]);
    if (!px.length) return [];
    var cs = [], k, it, j;
    for (k = 0; k < n; k++) cs.push(px[Math.floor((k + 0.5) * px.length / n)].slice());
    for (it = 0; it < 12; it++) {
      var sum = cs.map(function () { return [0, 0, 0, 0]; });
      for (j = 0; j < px.length; j++) { var b = 0, bd = 1e9; for (k = 0; k < n; k++) { var dr = px[j][0] - cs[k][0], dg = px[j][1] - cs[k][1], db = px[j][2] - cs[k][2], dd = dr * dr + dg * dg + db * db; if (dd < bd) { bd = dd; b = k; } } sum[b][0] += px[j][0]; sum[b][1] += px[j][1]; sum[b][2] += px[j][2]; sum[b][3]++; }
      for (k = 0; k < n; k++) if (sum[k][3]) cs[k] = [sum[k][0] / sum[k][3], sum[k][1] / sum[k][3], sum[k][2] / sum[k][3], sum[k][3]];
    }
    cs.sort(function (a, b) { return (b[3] || 0) - (a[3] || 0); });
    var out = [];
    cs.forEach(function (cc) { var hx = hex(cc[0], cc[1], cc[2]), dup = out.some(function (o) { var a = rgb(o), bb = rgb(hx); return Math.abs(a.r - bb.r) + Math.abs(a.g - bb.g) + Math.abs(a.b - bb.b) < 40; }); if (!dup) out.push(hx); });
    return out;
  }

  // ---------------------------------------------------------------- UI shell
  var ui = {};
  var head = App.el("div", "row");
  ui.kitBtn = App.el("button", "bk-kit grow"); head.appendChild(ui.kitBtn);
  var addKit = App.el("button", "btn icon"); addKit.innerHTML = App.icon("plus"); addKit.title = "New brand"; head.appendChild(addKit);
  root.appendChild(head);
  ui.views = App.el("div", "seg"); ui.views.innerHTML = App.segHTML([["colors", "Colors"], ["logos", "Logos"], ["fonts", "Fonts"]]); root.appendChild(ui.views);
  ui.body = App.el("div", "bk-body"); root.appendChild(ui.body);
  App.seg(ui.views, st.view, function (v) { st.view = v; save(); render(); });

  addKit.addEventListener("click", function () { App.prompt("New brand", "The name of the brand or client", "", "Create", function (n) { var k = newKit(n); st.kits.push(k); st.cur = k.id; st.sel = 0; save(); render(); }); });
  ui.kitBtn.addEventListener("click", function () {
    var items = st.kits.map(function (k) { return { label: (k.id === st.cur ? "✓ " : "") + k.name, icon: "palette-outline", fn: function () { st.cur = k.id; st.sel = 0; save(); render(); } }; });
    items.push("-");
    items.push({ label: "Rename this brand", icon: "pencil-outline", fn: function () { App.prompt("Rename brand", "", kit().name, "Rename", function (n) { kit().name = n; save(); render(); }); } });
    items.push({ label: "Duplicate this brand", icon: "content-copy", fn: function () { var k = JSON.parse(JSON.stringify(kit())); k.id = newKit("").id; k.name += " copy"; st.kits.push(k); st.cur = k.id; save(); render(); } });
    if (st.kits.length > 1) items.push({ label: "Delete this brand", icon: "delete-outline", danger: true, fn: function () { App.confirm("Delete “" + kit().name + "”?", "Its colors, logos and fonts are removed from the panel.", "Delete", function () { var id = st.cur; st.kits = st.kits.filter(function (k) { return k.id !== id; }); st.cur = st.kits[0].id; save(); render(); }); } });
    App.menu(ui.kitBtn, items);
  });

  function render() {
    var k = kit();
    ui.kitBtn.innerHTML = "";
    var dot = App.el("span", "bk-dot"); dot.style.background = (k.colors[0] || { hex: "#33333d" }).hex; ui.kitBtn.appendChild(dot);
    ui.kitBtn.appendChild(App.el("span", "grow", k.name)); ui.kitBtn.insertAdjacentHTML("beforeend", App.icon("chevron-down"));
    var bs = ui.views.querySelectorAll("button"); for (var i = 0; i < bs.length; i++) bs[i].className = bs[i].getAttribute("data-v") === st.view ? "on" : "";
    ui.body.innerHTML = ""; actions.innerHTML = "";
    if (st.view === "colors") renderColors(k); else if (st.view === "logos") renderLogos(k); else renderFonts(k);
  }

  // ---------------------------------------------------------------- colors
  function addColor(hx, name) { var k = kit(); hx = hx.toUpperCase(); if (k.colors.some(function (c) { return c.hex.toUpperCase() === hx; })) { App.toast(hx + " is already in " + k.name, "info"); return; } k.colors.push({ name: name || "Color " + (k.colors.length + 1), hex: hx }); st.sel = k.colors.length - 1; save(); render(); }
  function renderColors(k) {
    var box = App.el("div", "box"), grid = App.el("div", "bk-grid"); box.appendChild(grid); ui.body.appendChild(box);
    k.colors.forEach(function (c, i) {
      var cell = App.el("div", "bk-cell" + (i === st.sel ? " on" : "")), sw = App.el("div", "bk-sw"); sw.style.background = c.hex;
      sw.title = c.name + " " + c.hex + "\nClick = foreground · Alt+click = background · Right-click = more";
      cell.appendChild(sw); cell.appendChild(App.el("div", "bk-name", c.name));
      sw.addEventListener("click", function (e) { st.sel = i; save(); render(); call("setColor", [c.hex, !!e.altKey], done); });
      sw.addEventListener("contextmenu", function (e) { e.preventDefault(); colorMenu(i, { x: e.clientX, y: e.clientY }); });
      sw.draggable = true;
      sw.addEventListener("dragstart", function (e) { e.dataTransfer.setData("text/plain", String(i)); });
      sw.addEventListener("dragover", function (e) { e.preventDefault(); });
      sw.addEventListener("drop", function (e) { e.preventDefault(); var from = parseInt(e.dataTransfer.getData("text/plain"), 10); if (isNaN(from) || from === i) return; var m = k.colors.splice(from, 1)[0]; k.colors.splice(i, 0, m); st.sel = i; save(); render(); });
      grid.appendChild(cell);
    });
    var add = App.el("div", "bk-cell"), asw = App.el("div", "bk-sw bk-add"); asw.innerHTML = App.icon("plus"); asw.title = "Add a color"; add.appendChild(asw); add.appendChild(App.el("div", "bk-name", "Add"));
    asw.addEventListener("click", function () { App.prompt("Add a color", "A hex code, for example #0F3D3A", "#", "Add", function (v) { var h = App.normHex(v); if (!h) { App.toast("That is not a hex color.", "err"); return; } App.prompt("Name this color", "For example Primary, Accent, Text", "Color " + (k.colors.length + 1), "Save", function (n) { addColor(h, n); }); }); });
    grid.appendChild(add);
    box.appendChild(App.el("div", "muted small mt", "Click = foreground · Alt+click = background · drag to reorder · right-click for more"));

    var c = k.colors[st.sel];
    if (c) {
      var info = App.el("div", "box"); ui.body.appendChild(info);
      var t = App.el("div", "box-t"); t.appendChild(App.el("span", "grow", c.name));
      var rn = App.el("button", "btn xs", "Rename"); rn.addEventListener("click", function () { App.prompt("Rename color", "", c.name, "Rename", function (n) { c.name = n; save(); render(); }); }); t.appendChild(rn);
      info.appendChild(t);
      var cc = rgb(c.hex), cm = cmyk(c.hex);
      [["HEX", c.hex.toUpperCase()], ["RGB", cc.r + ", " + cc.g + ", " + cc.b], ["CMYK", cm.join(", ")]].forEach(function (row) {
        var r = App.el("div", "bk-val"); r.appendChild(App.el("span", "muted", row[0])); r.appendChild(App.el("span", "grow", row[1]));
        var cp = App.el("button", "btn icon xs"); cp.innerHTML = App.icon("content-copy"); cp.title = "Copy"; cp.addEventListener("click", function () { copyText(row[1]); }); r.appendChild(cp);
        info.appendChild(r);
      });
      var ct = App.el("div", "bk-contrast mt");
      [["#FFFFFF", "white"], ["#000000", "black"]].forEach(function (tx) {
        var ratio = contrast(c.hex, tx[0]), good = ratio >= 4.5, b = App.el("div", "bk-ct"); b.style.background = c.hex; b.style.color = tx[0];
        b.textContent = "Aa " + tx[1] + " · " + ratio.toFixed(1) + (good ? " ✓" : ratio >= 3 ? " big text" : " ✗"); b.title = good ? "Easy to read" : ratio >= 3 ? "OK only for big titles" : "Hard to read";
        ct.appendChild(b);
      });
      info.appendChild(ct);
      info.appendChild(App.el("div", "muted small mt", "CMYK is an estimate for print. Check it with your printer's profile."));

      var more = App.el("div", "box"); ui.body.appendChild(more);
      more.appendChild(App.el("div", "box-t", "Shades"));
      var sh = App.el("div", "bk-strip"); shades(c.hex).forEach(function (h) { var s = App.el("div", ""); s.style.background = h; s.title = h + " · click to add to the kit"; s.addEventListener("click", function () { addColor(h, c.name + " " + (shades(c.hex).indexOf(h) + 1) + "00"); }); sh.appendChild(s); });
      more.appendChild(sh);
      var hr = App.el("div", "row mt"); var hl = App.el("span", "box-t grow", "Harmony"); hl.style.whiteSpace = "nowrap"; hl.style.marginRight = "8px"; hr.appendChild(hl);
      hr.appendChild(App.select([["complementary", "Complementary"], ["analogous", "Analogous"], ["triadic", "Triadic"], ["split", "Split"], ["square", "Square"]], st.harmony, function (v) { st.harmony = v; save(); render(); }));
      more.appendChild(hr);
      var hs = App.el("div", "bk-harm mt"); [c.hex].concat(harmony(c.hex, st.harmony)).forEach(function (h, i) { var s = App.el("div", ""); s.style.background = h; s.title = h + (i ? " · click to add" : ""); if (i) s.addEventListener("click", function () { addColor(h, "Harmony " + i); }); hs.appendChild(s); });
      more.appendChild(hs);
      more.appendChild(App.el("div", "muted small mt", "Click a shade or a harmony color to add it to the kit."));
    }

    var ex = App.el("button", "btn"); ex.innerHTML = App.icon("image-outline") + "<span>Extract</span>"; ex.title = "Take the main colors of the open picture";
    ex.addEventListener("click", extractFromDoc);
    var ap = App.el("button", "btn primary grow"); ap.innerHTML = App.icon("format-color-fill") + "<span>Apply to layer</span>";
    ap.addEventListener("click", function () { var c2 = kit().colors[st.sel]; if (!c2) { App.toast("Pick a color first.", "err"); return; } call("applyColor", [c2.hex, false], done); });
    actions.appendChild(ex); actions.appendChild(ap);
  }
  function colorMenu(i, at) {
    var k = kit(), c = k.colors[i];
    App.menu(null, [
      { label: "Apply to the selected layer", icon: "format-color-fill", fn: function () { call("applyColor", [c.hex, false], done); } },
      { label: "Set as background color", icon: "invert-colors", fn: function () { call("setColor", [c.hex, true], done); } },
      { label: "Copy " + c.hex.toUpperCase(), icon: "content-copy", fn: function () { copyText(c.hex.toUpperCase()); } },
      { label: "Change the color…", icon: "pencil-outline", fn: function () { App.prompt("Change " + c.name, "New hex code", c.hex, "Save", function (v) { var h = App.normHex(v); if (!h) { App.toast("That is not a hex color.", "err"); return; } c.hex = h.toUpperCase(); save(); render(); }); } },
      "-",
      { label: "Remove", icon: "delete-outline", danger: true, fn: function () { k.colors.splice(i, 1); st.sel = Math.max(0, Math.min(st.sel, k.colors.length - 1)); save(); render(); } }
    ], at);
  }
  function extractFromDoc() {
    var dir = App.tempDir(); if (!dir) { App.toast("Needs file access (Photoshop 2020+).", "err"); return; }
    App.busy("Reading the colors…");
    call("snapshot", [dir.replace(/\\/g, "/")], function (r) {
      if (!r.ok) { App.busy(false); App.toast(r.msg, "err"); return; }
      var im = new Image();
      im.onload = function () {
        App.busy(false); call("deleteFiles", [[r.path]], function () { });
        var cols = extract(im, 7);
        App.modal(function (box, close) {
          box.appendChild(App.el("h4", "", "Colors of your picture"));
          box.appendChild(App.el("div", "muted small", "Tap the ones to add to " + kit().name + "."));
          var pick = {}, row = App.el("div", "bk-grid mt");
          cols.forEach(function (h) {
            var cell = App.el("div", "bk-cell on"), sw = App.el("div", "bk-sw"); sw.style.background = h; pick[h] = true;
            cell.appendChild(sw); cell.appendChild(App.el("div", "bk-name", h));
            sw.addEventListener("click", function () { pick[h] = !pick[h]; cell.className = "bk-cell" + (pick[h] ? " on" : ""); });
            row.appendChild(cell);
          });
          box.appendChild(row);
          App.buttons(box, [{ label: "Add selected", primary: true, fn: function () { close(); var n = 0; cols.forEach(function (h) { if (pick[h]) { var k = kit(); if (!k.colors.some(function (c) { return c.hex.toUpperCase() === h; })) { k.colors.push({ name: "Color " + (k.colors.length + 1), hex: h }); n++; } } }); save(); render(); App.toast(n + " color" + (n === 1 ? "" : "s") + " added", "ok"); } }, { label: "Cancel", fn: close }]);
        });
      };
      im.onerror = function () { App.busy(false); App.toast("Could not read the picture.", "err"); };
      im.src = App.dataUrlOf(r.path) || App.fileUrl(r.path);
    });
  }

  // ---------------------------------------------------------------- logos
  var LOGO = /\.(svg|png|jpe?g|psd|ai|pdf|eps|tiff?|webp)$/i;
  function logoThumb(lg) {
    if (/\.svg$/i.test(lg.file)) { try { return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(fs().readFileSync(lg.path, "utf8")); } catch (e) { return ""; } }
    if (/\.(png|jpe?g|webp|gif)$/i.test(lg.file)) return App.dataUrlOf(lg.path) || App.fileUrl(lg.path);
    return "";
  }
  function renderLogos(k) {
    var box = App.el("div", "box"), grid = App.el("div", "bk-logos"); box.appendChild(grid); ui.body.appendChild(box);
    k.logos.forEach(function (lg, i) {
      var card = App.el("div", "bk-logo"), th = App.el("div", "bk-lth" + (lg.dark ? " dark" : "")), src = logoThumb(lg);
      th.innerHTML = src ? '<img src="' + src + '" alt="">' : App.icon("file-image-outline") + '<span class="muted small">' + lg.file.split(".").pop().toUpperCase() + "</span>";
      card.appendChild(th); card.appendChild(App.el("div", "bk-name", lg.name));
      th.title = "Click to place it in your document · right-click for more";
      th.addEventListener("click", function () { if (!fs().existsSync(lg.path)) { App.toast("The file is missing. Add the logo again.", "err"); return; } call("placeLogo", [lg.path.replace(/\\/g, "/"), st.logoPos, st.logoSize], done); });
      th.addEventListener("contextmenu", function (e) {
        e.preventDefault();
        App.menu(null, [
          { label: "Rename", icon: "pencil-outline", fn: function () { App.prompt("Rename logo", "", lg.name, "Rename", function (n) { lg.name = n; save(); render(); }); } },
          { label: lg.dark ? "Show on light background" : "Show on dark background", icon: "invert-colors", fn: function () { lg.dark = !lg.dark; save(); render(); } },
          "-",
          { label: "Remove", icon: "delete-outline", danger: true, fn: function () { k.logos.splice(i, 1); try { fs().unlinkSync(lg.path); } catch (e2) { } save(); render(); } }
        ], { x: e.clientX, y: e.clientY });
      });
      grid.appendChild(card);
    });
    var add = App.el("div", "bk-logo"), ath = App.el("div", "bk-lth bk-add"); ath.innerHTML = App.icon("plus") + '<span class="small">Add logo</span>'; add.appendChild(ath); grid.appendChild(add);
    ath.addEventListener("click", function () { call("openFiles", ["Choose logo files (SVG, PNG, AI, PDF…)", true], function (r) { if (r.ok) addLogos(r.files.map(function (p) { return { path: p }; })); }); });
    box.appendChild(App.el("div", "muted small mt", "Click a logo to place it. You can also drop files here. Right-click for more."));
    box.addEventListener("dragover", function (e) { e.preventDefault(); });
    box.addEventListener("drop", function (e) { e.preventDefault(); e.stopPropagation(); var fl = Array.prototype.slice.call(e.dataTransfer.files || []).filter(function (f) { return f.path; }).map(function (f) { return { path: f.path }; }); addLogos(fl); });

    var pl = App.el("div", "box"); ui.body.appendChild(pl);
    pl.appendChild(App.el("div", "box-t", "Where it goes"));
    var pos = App.el("div", "chips"); [["top-left", "Top left"], ["top-right", "Top right"], ["center", "Center"], ["bottom", "Bottom"], ["bottom-left", "Bottom left"], ["bottom-right", "Bottom right"]].forEach(function (p) {
      var b = App.el("button", "chip" + (st.logoPos === p[0] ? " on" : ""), p[1]); b.addEventListener("click", function () { st.logoPos = p[0]; save(); render(); }); pos.appendChild(b);
    });
    pl.appendChild(pos);
    var sl = App.el("div", "mt"); pl.appendChild(sl);
    App.sliders(sl, [{ key: "logoSize", label: "Width", min: 5, max: 90, def: 20, unit: "%", hint: "Width of the logo compared to the document" }], st, function (kk, v, fin) { if (fin) save(); });
  }
  function addLogos(list) {
    var k = kit(), d = kitDir(k), n = 0; if (!d) { App.toast("Needs file access (Photoshop/Illustrator 2020+).", "err"); return; }
    list.forEach(function (f) {
      if (!LOGO.test(f.path)) return;
      var base = P().basename(f.path), name = base.replace(/\.[^.]+$/, ""), dest = P().join(d, base), i = 2;
      while (fs().existsSync(dest)) dest = P().join(d, name + " (" + (i++) + ")" + P().extname(base));
      try { fs().writeFileSync(dest, fs().readFileSync(f.path)); } catch (e) { return; }
      k.logos.push({ name: name, file: P().basename(dest), path: dest, dark: false }); n++;
    });
    save(); render();
    App.toast(n ? n + " logo" + (n === 1 ? "" : "s") + " added to " + k.name : "Use SVG, PNG, JPG, PSD, AI, PDF or EPS files.", n ? "ok" : "err");
  }

  // ---------------------------------------------------------------- fonts
  var fontList = null;
  function getFonts(cb) { if (fontList) { cb(fontList); return; } App.busy("Reading your fonts…"); call("fonts", [], function (r) { App.busy(false); if (!r.ok) { App.toast(r.msg, "err"); return; } fontList = r.fonts; cb(fontList); }); }
  function renderFonts(k) {
    var box = App.el("div", "box"); ui.body.appendChild(box);
    if (!k.fonts.length) box.appendChild(App.el("div", "muted", "Save the text styles of this brand: title, text, Arabic… Then select a text layer and press Apply."));
    k.fonts.forEach(function (f, i) {
      var r = App.el("div", "bk-font" + (i === st.fsel ? " on" : ""));
      var l = App.el("div", "grow"), nm = App.el("div", "bk-fname", f.family + " " + f.style); nm.style.fontFamily = "'" + f.family + "'";
      l.appendChild(App.el("div", "muted small", f.label + " · " + f.size + " px"));
      l.insertBefore(nm, l.firstChild);
      var col = f.color != null && k.colors[f.color] ? k.colors[f.color] : null;
      if (col) { var d = App.el("span", "bk-dot"); d.style.background = col.hex; d.title = col.name; r.appendChild(d); }
      r.appendChild(l);
      var ap = App.el("button", "btn sm", "Apply");
      ap.addEventListener("click", function (e) { e.stopPropagation(); st.fsel = i; save(); call("applyFont", [f.ps, f.size, col ? col.hex : null], function (res) { done(res); render(); }); });
      r.appendChild(ap);
      r.addEventListener("click", function () { st.fsel = i; save(); render(); });
      r.addEventListener("contextmenu", function (e) {
        e.preventDefault();
        App.menu(null, [
          { label: "Edit", icon: "pencil-outline", fn: function () { fontDialog(f); } },
          { label: "Move up", icon: "arrow-up", fn: function () { if (i > 0) { k.fonts.splice(i - 1, 0, k.fonts.splice(i, 1)[0]); save(); render(); } } },
          "-",
          { label: "Remove", icon: "delete-outline", danger: true, fn: function () { k.fonts.splice(i, 1); save(); render(); } }
        ], { x: e.clientX, y: e.clientY });
      });
      box.appendChild(r);
    });
    box.appendChild(App.el("div", "muted small mt", "Apply changes the selected text (font, size and color). With no text selected, it adds a new one. Right-click a style to edit it."));
    var add = App.el("button", "btn primary grow"); add.innerHTML = App.icon("plus") + "<span>Add a text style</span>";
    add.addEventListener("click", function () { fontDialog(null); });
    actions.appendChild(add);
  }
  function fontDialog(edit) {
    getFonts(function (list) {
      var k = kit(), f = edit ? JSON.parse(JSON.stringify(edit)) : { label: ["Title", "Text", "Arabic", "Caption"][k.fonts.length] || "Style", size: k.fonts.length ? 24 : 64, color: null, ps: "", family: "", style: "" };
      App.modal(function (box, close) {
        box.appendChild(App.el("h4", "", edit ? "Edit text style" : "New text style"));
        var lab = App.el("input", "field"); lab.type = "text"; lab.value = f.label; lab.placeholder = "Name (Title, Text…)"; box.appendChild(lab);
        var srch = App.el("input", "field mt"); srch.type = "text"; srch.placeholder = "Search a font (" + list.length + " installed)"; box.appendChild(srch);
        var lst = App.el("div", "bk-flist mt"); box.appendChild(lst);
        var chosen = App.el("div", "muted small mt", f.ps ? "Font: " + f.family + " " + f.style : "Pick a font in the list"); box.appendChild(chosen);
        function fill() {
          var qv = srch.value.toLowerCase().trim(), n = 0; lst.innerHTML = "";
          for (var i = 0; i < list.length && n < 80; i++) {
            var it = list[i]; if (qv && (it[1] + " " + it[2] + " " + it[0]).toLowerCase().indexOf(qv) < 0) continue; n++;
            (function (it) {
              var r = App.el("div", "bk-fi" + (it[0] === f.ps ? " on" : "")); r.textContent = it[1] + " " + it[2]; r.style.fontFamily = "'" + it[1] + "'";
              r.addEventListener("click", function () { f.ps = it[0]; f.family = it[1]; f.style = it[2]; chosen.textContent = "Font: " + it[1] + " " + it[2]; fill(); });
              lst.appendChild(r);
            })(it);
          }
          if (!n) lst.appendChild(App.el("div", "muted small", "No font found."));
        }
        srch.addEventListener("input", fill); fill();
        var row = App.el("div", "row mt"), sz = App.el("input", "field"); sz.type = "number"; sz.min = 4; sz.max = 1000; sz.value = f.size; sz.style.width = "80px";
        row.appendChild(App.el("span", "muted", "Size (px)")); row.appendChild(sz); box.appendChild(row);
        box.appendChild(App.el("div", "muted small mt", "Color"));
        var cr = App.el("div", "chips");
        [{ name: "Keep", hex: null, i: null }].concat(k.colors.map(function (c, i) { return { name: c.name, hex: c.hex, i: i }; })).forEach(function (o) {
          var b = App.el("button", "chip" + (f.color === o.i ? " on" : "")); if (o.hex) { var d = App.el("span", "bk-dot"); d.style.background = o.hex; b.appendChild(d); } b.appendChild(App.el("span", "", o.name));
          b.addEventListener("click", function () { f.color = o.i; var all = cr.querySelectorAll(".chip"); for (var j = 0; j < all.length; j++) all[j].className = "chip"; b.className = "chip on"; });
          cr.appendChild(b);
        });
        box.appendChild(cr);
        App.buttons(box, [{ label: edit ? "Save" : "Add style", primary: true, fn: function () {
          if (!f.ps) { App.toast("Pick a font first.", "err"); return; }
          f.label = lab.value.trim() || "Style"; f.size = Math.max(4, parseFloat(sz.value) || 24);
          if (edit) { for (var key in f) edit[key] = f[key]; } else k.fonts.push(f);
          save(); close(); render();
        } }, { label: "Cancel", fn: close }]);
      });
    });
  }

  App.on("tab", function (t) { if (t === TAB) render(); });
  render();
});
