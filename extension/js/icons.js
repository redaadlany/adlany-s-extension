// Adlany's — Icons tab: Browse (free library or Flaticon) and Social set.
// Every icon becomes an SVG. Illustrator imports the SVG exactly; Photoshop gets it as vector shape layers.
(function () {
  var $ = App.$;
  var PAGE = 240;
  var lib = null, libLoading = false, SETS = {};   // free library
  var st = App.get("icons", null) || {};
  var DEF = { mode: "browse", source: "free", style: "all", cat: "all", size: 240, color: "#16161d", q: "", fq: "", fshape: "", fcolor: "", fRecolor: false };
  for (var k in DEF) if (!st.hasOwnProperty(k)) st[k] = DEF[k];
  var shown = [], limit = PAGE, sel = null;             // free library browsing
  var fiItems = [], fiPage = 1, fiTotal = 0, fiSel = null, fiBusy = false;   // Flaticon
  var ui = {};
  function save() { App.set("icons", st); }
  function favs() { return App.get("iconFavs", []); }
  function recents() { return App.get("iconRecent", []); }
  function svgOf(it) { return '<svg viewBox="0 0 ' + it[1] + " " + it[2] + '"><path d="' + it[3] + '"/></svg>'; }
  function label(name) { return String(name).replace(/-/g, " ").replace(/\b\w/g, function (m) { return m.toUpperCase(); }); }

  // ---------------------------------------------------------------- free library data (loaded on first use)
  function loadScript(src, cb) { var s = document.createElement("script"); s.src = src; s.onload = function () { cb(true); }; s.onerror = function () { cb(false); }; document.body.appendChild(s); }
  var waiting = [];
  function loadLib(cb) {
    if (lib) { cb(); return; }
    waiting.push(cb); if (libLoading) return; libLoading = true;
    var files = ["icons/index.js", "icons/fa.js", "icons/mdi.js", "icons/oct.js", "icons/si.js"], i = 0;
    (function nextFile() {
      if (i >= files.length) {
        lib = [];
        (window.ADL_ICONS || []).forEach(function (set) {
          SETS[set.id] = set;
          set.items.forEach(function (it) { lib.push({ set: set.id, it: it, key: set.id + ":" + it[0] + ":" + it[4], text: (it[0].replace(/-/g, " ") + " " + (it[6] || "")).toLowerCase() }); });
        });
        var w = waiting; waiting = []; w.forEach(function (f) { f(); });
        return;
      }
      loadScript(files[i++], nextFile);
    })();
  }
  App.iconLib = function (cb) { loadLib(function () { cb(lib, SETS); }); };
  App.findIcon = function (key) { if (!lib) return null; for (var i = 0; i < lib.length; i++) if (lib[i].key === key) return lib[i]; return null; };

  // ---------------------------------------------------------------- insert any SVG into the open document
  // box = {x,y,w,h} in document pixels; name = layer/group name
  App.insertSvg = function (svgText, name, cb) {
    App.call("docInfo", [], function (d) {
      if (!d.ok) { App.toast(d.msg, "err"); return; }
      if (!d.doc) { App.toast("Open or create a document first.", "err"); return; }
      var box;
      if (d.sel && d.sel.r - d.sel.l > 2 && d.sel.b - d.sel.t > 2) box = { x: d.sel.l, y: d.sel.t, w: d.sel.r - d.sel.l, h: d.sel.b - d.sel.t };
      else { var S = Math.max(8, st.size); box = { x: (d.w - S) / 2, y: (d.h - S) / 2, w: S, h: S }; }
      App.busy("Inserting icon…");
      function done(r) { App.busy(false); if (!r.ok) { App.toast(r.msg, "err"); return; } App.toast("Inserted: " + (r.name || name), "ok"); cb && cb(); }
      if (App.host === "ai") { App.call("insertSvg", [{ svg: svgText, box: box, name: name }], done); return; }
      var conv;
      try { conv = SvgShapes.convert(svgText, box, null); } catch (e) { App.busy(false); App.toast("This icon could not be read: " + e.message, "err"); return; }
      if (!conv.items.length) { App.busy(false); App.toast("This icon has no filled shapes to insert.", "err"); return; }
      if (conv.items.length === 1) conv.items[0].name = name;
      App.call("drawShapes", [{ name: name, items: conv.items, single: conv.items.length === 1 }], done);
    });
  };

  // =====================================================================================
  // BROWSE — free library
  // =====================================================================================
  function filter() {
    var q = (st.q || "").toLowerCase().trim(), words = q ? q.split(/\s+/) : [];
    var fav = st.cat === "fav" ? favs() : null, rec = st.cat === "recent" ? recents() : null, catIdx = -1;
    if (st.cat !== "all" && !fav && !rec) (window.ADL_ICON_CATS || []).forEach(function (c, i) { if (c[0] === st.cat) catIdx = i; });
    var list = lib;
    if (fav || rec) { var byKey = {}; lib.forEach(function (x) { byKey[x.key] = x; }); list = (fav || rec).map(function (k2) { return byKey[k2]; }).filter(Boolean); }
    var out = [], exact = [], starts = [], tail = [];
    for (var i = 0; i < list.length; i++) {
      var x = list[i], it = x.it;
      if (st.style !== "all" && it[4] !== st.style) continue;
      if (catIdx >= 0 && it[5] !== catIdx) continue;
      var okw = true;
      for (var w = 0; w < words.length; w++) if (x.text.indexOf(words[w]) < 0) { okw = false; break; }
      if (!okw) continue;
      if (q && it[0] === q.replace(/\s+/g, "-")) exact.push(x);
      else if (q && it[0].indexOf(words[0]) === 0) starts.push(x);
      else if (!q && (/^[0-9a-z]$/.test(it[0]) || /^(alpha|numeric|roman)-/.test(it[0]))) tail.push(x);
      else out.push(x);
    }
    shown = exact.concat(starts, out, tail); limit = PAGE;
    if (sel && shown.indexOf(sel) < 0) sel = null;
    renderGrid();
  }
  function cell(inner, cls, title) {
    var d = App.el("div", "ic sq" + (cls ? " " + cls : "")); d.title = title || "";
    var i = App.el("div", "in"); i.innerHTML = inner; d.appendChild(i);
    return d;
  }
  function renderGrid() {
    var g = ui.grid; g.innerHTML = "";
    var favSet = {}; favs().forEach(function (k2) { favSet[k2] = 1; });
    var frag = document.createDocumentFragment();
    for (var i = 0; i < shown.length && i < limit; i++) {
      var x = shown[i], d = cell(svgOf(x.it), sel === x ? "sel" : "", label(x.it[0]) + " · " + SETS[x.set].name);
      if (favSet[x.key]) d.appendChild(App.el("span", "fav"));
      d._x = x; frag.appendChild(d);
    }
    g.appendChild(frag);
    ui.more.className = "more" + (shown.length > limit ? "" : " hidden");
    ui.moreBtn.textContent = "Show more (" + (shown.length - limit).toLocaleString() + " left)";
    ui.empty.className = "empty" + (shown.length ? " hidden" : "");
    ui.empty.textContent = st.cat === "fav" ? "No favorites yet. Select an icon and press the heart." : st.cat === "recent" ? "Icons you insert show up here." : "No icons found. Try another word or style.";
    if (!sel && shown.length) sel = shown[0];
    markSel(); renderHero();
  }
  function markSel() { var cs = ui.grid.children; for (var i = 0; i < cs.length; i++) cs[i].className = "ic sq" + (cs[i]._x === sel ? " sel" : ""); }
  function heroBox(big, name, sub) {
    var h = ui.hero; h.innerHTML = "";
    var top = App.el("div", "ic-hero"); top.appendChild(big);
    var info = App.el("div", "grow"); info.appendChild(App.el("div", "ic-name", name)); info.appendChild(App.el("div", "muted small", sub));
    top.appendChild(info); h.appendChild(top);
    return h;
  }
  function renderHero() {
    if (st.source === "flaticon") { renderFiHero(); return; }
    if (!sel) { ui.hero.innerHTML = '<div class="muted">Select an icon.</div>'; return; }
    var big = App.el("div", "ic-big"); big.innerHTML = svgOf(sel.it);
    big.style.fill = st.color; big.querySelector("svg").style.fill = st.color;
    big.style.background = App.isLight(st.color) ? "#2a2a35" : "#f3f1ea";
    var h = heroBox(big, label(sel.it[0]), SETS[sel.set].name + " · " + { o: "Outline", f: "Filled", b: "Brand" }[sel.it[4]] + " · " + (App.host === "ai" ? "vector" : "vector shape"));
    h.appendChild(App.el("div", "sep"));
    colorAndSize(h);
    updateFavBtn();
  }
  function colorAndSize(h) {
    var base = ["#16161d", "#ffffff", "#c8f560", "#ff7a59"];
    var quick = base.concat(App.recentColors().filter(function (c) { return base.indexOf(c) < 0; }).slice(0, 4));
    if (!(st.source === "flaticon" && !st.fRecolor)) App.colorField(h, quick, function () { return st.color; }, function (v) { st.color = v; save(); renderHero(); });
    var sz = App.el("div", "mt"); h.appendChild(sz);
    App.sliders(sz, [{ key: "size", label: "Size", min: 8, max: 3000, def: 240, unit: "px" }], st, function (k2, v, final) { if (final) save(); });
    h.appendChild(App.el("div", "muted small mt", "Goes to the center of the canvas, or inside your selection if you made one. Double-click an icon to insert it right away."));
  }
  function updateFavBtn() {
    var f = $("icFav");
    if (st.source === "flaticon" || st.mode !== "browse") { f.className = "btn icon hidden"; return; }
    var on = sel && favs().indexOf(sel.key) >= 0;
    f.className = "btn icon"; f.innerHTML = App.icon(on ? "heart" : "heart-outline"); f.style.color = on ? "var(--coral)" : ""; f.title = on ? "Remove from favorites" : "Add to favorites";
  }
  function toggleFav() {
    if (!sel) return;
    var f = favs(), i = f.indexOf(sel.key);
    if (i >= 0) f.splice(i, 1); else f.unshift(sel.key);
    App.set("iconFavs", f); App.toast(i >= 0 ? "Removed from favorites" : "Added to favorites", "info");
    if (st.cat === "fav") filter(); else renderGrid();
  }
  function insertFree(x) {
    x = x || sel; if (!x) { App.toast("Select an icon first.", "err"); return; }
    App.insertSvg(SvgShapes.fromPath(x.it[3], x.it[1], x.it[2], st.color), label(x.it[0]) + " icon", function () {
      App.pushColor(st.color);
      var rec = recents().filter(function (k2) { return k2 !== x.key; }); rec.unshift(x.key); App.set("iconRecent", rec.slice(0, 60));
    });
  }

  // =====================================================================================
  // BROWSE — Flaticon
  // =====================================================================================
  function fiSearch(more) {
    if (!Flaticon.hasKey()) { renderFiGrid(); return; }
    var q = (st.fq || "").trim(); if (!q) { fiItems = []; renderFiGrid(); return; }
    if (fiBusy) return; fiBusy = true;
    if (!more) { fiPage = 1; fiItems = []; fiSel = null; ui.grid.innerHTML = '<div class="empty">Searching Flaticon…</div>'; }
    Flaticon.search(q, fiPage, { shape: st.fshape, color: st.fcolor }, function (err, r) {
      fiBusy = false;
      if (err) { ui.grid.innerHTML = ""; ui.empty.className = "empty"; ui.empty.textContent = err.message; return; }
      fiItems = fiItems.concat(r.items); fiTotal = r.total; fiPage++;
      if (!fiSel && fiItems.length) fiSel = fiItems[0];
      renderFiGrid();
    });
  }
  function renderFiGrid() {
    var g = ui.grid; g.innerHTML = ""; ui.more.className = "more hidden";
    if (!Flaticon.hasKey()) {
      ui.empty.className = "empty";
      ui.empty.innerHTML = "Flaticon needs your own API key (Flaticon Premium).<br>Add it in Settings, then search here.<br><br>";
      var b = App.el("button", "btn sm", "Open Settings"); b.addEventListener("click", function () { App.showTab("settings"); });
      ui.empty.appendChild(b); ui.hero.innerHTML = ""; return;
    }
    ui.empty.className = "empty" + (fiItems.length ? " hidden" : "");
    ui.empty.textContent = (st.fq || "").trim() ? "No Flaticon icons found." : "Type a word and press Enter to search Flaticon.";
    fiItems.forEach(function (it) {
      var d = cell('<img src="' + it.thumb + '" alt="">', "img" + (fiSel === it ? " sel" : ""), it.name + (it.pack ? " · " + it.pack : ""));
      d._fi = it; g.appendChild(d);
    });
    if (fiItems.length < fiTotal) { ui.more.className = "more"; ui.moreBtn.textContent = "Load more from Flaticon"; }
    renderFiHero();
  }
  function renderFiHero() {
    if (!Flaticon.hasKey() || !fiSel) { ui.hero.innerHTML = Flaticon.hasKey() ? '<div class="muted">Search, then select an icon.</div>' : ""; return; }
    var big = App.el("div", "ic-big"); big.style.background = "#ffffff"; big.innerHTML = '<img src="' + (fiSel.big || fiSel.thumb) + '" alt="">';
    var h = heroBox(big, fiSel.name, "Flaticon" + (fiSel.style ? " · " + fiSel.style : "") + (fiSel.pack ? " · " + fiSel.pack : ""));
    h.appendChild(App.el("div", "sep"));
    h.appendChild(App.switchEl("Make it one color", st.fRecolor, function (v) { st.fRecolor = v; save(); renderFiHero(); }));
    var wrap = App.el("div", "mt"); h.appendChild(wrap);
    colorAndSize(wrap);
  }
  function insertFlaticon(it) {
    it = it || fiSel; if (!it) { App.toast("Select an icon first.", "err"); return; }
    App.busy("Downloading from Flaticon…");
    Flaticon.svg(it.id, function (err, svg) {
      App.busy(false);
      if (err) { App.toast(err.message, "err"); return; }
      if (st.fRecolor) svg = SvgShapes.recolorSvg(svg, st.color);
      App.insertSvg(svg, label(it.name) + " icon");
    });
  }

  // =====================================================================================
  // SOCIAL SET
  // =====================================================================================
  var BRAND = { whatsapp: "#25D366", instagram: "#E4405F", facebook: "#1877F2", "facebook-f": "#1877F2", "x-twitter": "#000000", twitter: "#1DA1F2", tiktok: "#000000", youtube: "#FF0000", linkedin: "#0A66C2", "linkedin-in": "#0A66C2", snapchat: "#FFFC00", pinterest: "#E60023", "pinterest-p": "#E60023", telegram: "#26A5E4", behance: "#1769FF", dribbble: "#EA4C89", threads: "#000000", discord: "#5865F2", spotify: "#1DB954", github: "#181717", "facebook-messenger": "#0084FF", reddit: "#FF4500", twitch: "#9146FF", google: "#4285F4", vimeo: "#1AB7EA", tumblr: "#36465D", medium: "#000000", skype: "#00AFF0", viber: "#7360F2", "square-whatsapp": "#25D366", "square-instagram": "#E4405F", "square-facebook": "#1877F2" };
  var SDEF = { set: ["fa:whatsapp:b", "fa:instagram:b", "fa:facebook:b"], shape: "circle", style: "fill", c1: "#16161d", c2: "#c8f560", brand: false, size: 64, gap: 16, iconPct: 54, radius: 24, border: 6, arrange: "row", cols: 3, bg: "light" };
  var so = App.get("social", null) || App.clone(SDEF);
  for (var sk in SDEF) if (!so.hasOwnProperty(sk)) so[sk] = App.clone(SDEF[sk]);
  function soSave() { App.set("social", so); }
  function brandColor(x) { return BRAND[x.it[0]] || null; }
  // -> items in local coordinates (0,0 top-left), grouped per icon
  function socialItems() {
    var list = so.set.map(App.findIcon).filter(Boolean), n = list.length, S = so.size, G = so.gap, items = [];
    var cols = so.arrange === "row" ? n : so.arrange === "col" ? 1 : Math.max(1, Math.min(n, so.cols));
    list.forEach(function (x, i) {
      var cx = (i % cols) * (S + G), cy = Math.floor(i / cols) * (S + G), name = label(x.it[0]);
      var bc = so.brand && brandColor(x) ? brandColor(x) : so.c1, ink = so.brand && brandColor(x) ? (App.isLight(brandColor(x)) ? "#16161d" : "#ffffff") : so.c2;
      var badge = so.shape === "circle" ? Geo.circle(cx + S / 2, cy + S / 2, S / 2) : so.shape === "rounded" ? Geo.rrect(cx, cy, S, S, S * so.radius / 100) : Geo.rect(cx, cy, S, S);
      var ip = so.shape === "none" ? 1 : so.iconPct / 100, is = S * ip, ibox = { x: cx + (S - is) / 2, y: cy + (S - is) / 2, w: is, h: is };
      var icon = SvgPath.toPhotoshop(x.it[3], x.it[1], x.it[2], ibox);
      if (so.shape === "none") { items.push({ name: name + " icon", group: name, color: bc, subs: icon }); return; }
      if (so.style === "fill") {
        items.push({ name: name + " badge", group: name, color: bc, subs: [{ op: "add", pts: badge }] });
        items.push({ name: name + " icon", group: name, color: ink, subs: icon });
      } else if (so.style === "outline") {
        var b = Math.max(1, S * so.border / 100), inner = so.shape === "circle" ? Geo.circle(cx + S / 2, cy + S / 2, S / 2 - b) : so.shape === "rounded" ? Geo.rrect(cx + b, cy + b, S - 2 * b, S - 2 * b, Math.max(0, S * so.radius / 100 - b)) : Geo.rect(cx + b, cy + b, S - 2 * b, S - 2 * b);
        items.push({ name: name + " ring", group: name, color: bc, subs: [{ op: "add", pts: badge }, { op: "sub", pts: inner }] });
        items.push({ name: name + " icon", group: name, color: bc, subs: icon });
      } else { // cut-out: the icon is a hole in the badge
        var subs = [{ op: "add", pts: badge }].concat(icon.map(function (s) { return { op: s.op === "add" ? "sub" : "add", pts: s.pts }; }));
        items.push({ name: name, group: name, color: bc, subs: subs });
      }
    });
    var w = cols * S + (cols - 1) * G, rows = Math.ceil(n / cols), h = rows * S + (rows - 1) * G;
    return { items: items, w: Math.max(0, w), h: Math.max(0, h), n: n };
  }
  function renderSocial() {
    var r = socialItems();
    ui.soPrev.style.background = so.bg === "light" ? "#efe9dd" : so.bg === "dark" ? "#1f1f28" : "repeating-linear-gradient(45deg,#2a2a35 0 8px,#24242e 8px 16px)";
    ui.soPrev.innerHTML = r.n ? Geo.svg(r.items, r.w, r.h) : '<div class="muted">Add icons to your set.</div>';
    var sv = ui.soPrev.querySelector("svg"); if (sv) { sv.removeAttribute("width"); sv.removeAttribute("height"); sv.style.width = Math.min(r.w, 520) + "px"; }
    ui.soMeta.textContent = Math.round(r.w) + " × " + Math.round(r.h) + " px · " + r.n + " icon" + (r.n === 1 ? "" : "s");
    // set chips
    var box = ui.soSet; box.innerHTML = "";
    so.set.forEach(function (key, i) {
      var x = App.findIcon(key); if (!x) return;
      var d = App.el("div", "so-item"); d.innerHTML = svgOf(x.it); d.title = label(x.it[0]) + " · drag to reorder"; d.draggable = true;
      var del = App.el("span", "x", "×"); del.addEventListener("click", function (e) { e.stopPropagation(); so.set.splice(i, 1); soSave(); renderSocial(); }); d.appendChild(del);
      d.addEventListener("dragstart", function (e) { e.dataTransfer.setData("text/plain", String(i)); d.className = "so-item drag"; });
      d.addEventListener("dragend", function () { d.className = "so-item"; });
      d.addEventListener("dragover", function (e) { e.preventDefault(); });
      d.addEventListener("drop", function (e) { e.preventDefault(); e.stopPropagation(); var from = parseInt(e.dataTransfer.getData("text/plain"), 10); if (isNaN(from) || from === i) return; var m = so.set.splice(from, 1)[0]; so.set.splice(i, 0, m); soSave(); renderSocial(); });
      box.appendChild(d);
    });
    var add = App.el("div", "so-add"); add.innerHTML = App.icon("plus"); add.title = "Add icons"; add.addEventListener("click", pickIcons); box.appendChild(add);
    ui.soColors.className = so.brand ? "hidden" : "";
    ui.soRadius.className = so.shape === "rounded" ? "" : "hidden";
    ui.soBorder.className = so.style === "outline" && so.shape !== "none" ? "" : "hidden";
    ui.soCols.className = so.arrange === "grid" ? "" : "hidden";
  }
  function pickIcons() {
    App.modal(function (box, close) {
      box.appendChild(App.el("h4", "", "Add icons to your set"));
      var s = App.el("div", "search"); s.innerHTML = App.icon("magnify"); var inp = App.el("input"); inp.placeholder = "whatsapp, phone, map…"; s.appendChild(inp); box.appendChild(s);
      var g = App.el("div", "ic-grid"); g.style.maxHeight = "300px"; g.style.overflowY = "auto"; box.appendChild(g);
      function show() {
        var q = inp.value.toLowerCase().trim(), out = [];
        for (var i = 0; i < lib.length && out.length < 150; i++) {
          var x = lib[i];
          if (q ? x.text.indexOf(q) >= 0 : (x.set === "fa" && x.it[4] === "b")) out.push(x);
        }
        g.innerHTML = "";
        out.forEach(function (x) {
          var on = so.set.indexOf(x.key) >= 0, d = cell(svgOf(x.it), on ? "sel" : "", label(x.it[0]));
          d.addEventListener("click", function () {
            var j = so.set.indexOf(x.key); if (j >= 0) so.set.splice(j, 1); else so.set.push(x.key);
            soSave(); d.className = "ic sq" + (so.set.indexOf(x.key) >= 0 ? " sel" : ""); renderSocial();
          });
          g.appendChild(d);
        });
      }
      inp.addEventListener("input", show); show();
      App.buttons(box, [{ label: "Done", primary: true, fn: close }]);
    });
  }
  function placeSocial(update) {
    var r = socialItems(); if (!r.n) { App.toast("Add icons to your set first.", "err"); return; }
    function go(x, y, replaceId) {
      var items = Geo.move(App.clone(r.items), x, y);
      App.busy(update ? "Updating the group…" : "Adding " + r.n + " icons…");
      App.call("drawShapes", [{ name: "Adlany's Social Set", items: items, replaceId: replaceId || null }], function (res) {
        App.busy(false);
        if (!res.ok) { App.toast(res.msg, "err"); return; }
        App.toast(update ? "Group updated" : r.n + " icons added in one editable group", "ok");
      });
    }
    if (update) {
      App.call("findGroup", ["Adlany's Social Set"], function (g) {
        if (!g.ok) { App.toast(g.msg, "err"); return; }
        if (!g.found) { App.toast("Select an Adlany's Social Set group in the Layers panel first.", "err"); return; }
        go(g.l, g.t, g.id);
      });
      return;
    }
    App.call("docInfo", [], function (d) {
      if (!d.ok) { App.toast(d.msg, "err"); return; }
      if (!d.doc) { App.toast("Open or create a document first.", "err"); return; }
      if (d.sel && d.sel.r - d.sel.l > 2) go(d.sel.l, d.sel.t); else go(Math.round((d.w - r.w) / 2), Math.round((d.h - r.h) / 2));
    });
  }
  function exportSocial(kind) {
    var r = socialItems(); if (!r.n) return;
    var svg = Geo.svg(r.items, r.w, r.h);
    App.call("saveFileDlg", ["social-icons", kind], function (res) {
      if (!res.ok) { if (!res.cancel) App.toast(res.msg, "err"); return; }
      if (kind === "svg") { App.call("writeTextFile", [res.path, svg], function (w) { App.toast(w.ok ? "Saved " + res.path : w.msg, w.ok ? "ok" : "err"); }); return; }
      var img = new Image();
      img.onload = function () {
        var c = document.createElement("canvas"); c.width = Math.ceil(r.w * 2); c.height = Math.ceil(r.h * 2);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        var okk = App.writeBase64(res.path, c.toDataURL("image/png").split(",")[1]);
        App.toast(okk ? "Saved " + res.path + " (2×)" : "Could not save the file.", okk ? "ok" : "err");
      };
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    });
  }
  function styleMenu(anchor) {
    var styles = App.get("socialStyles", []), items = [];
    styles.forEach(function (s, i) {
      items.push({ label: s.name, icon: "palette-outline", fn: function () { var keep = so.set; so = Object.assign(App.clone(SDEF), s.st); so.set = keep; soSave(); buildSocialUI(); } });
    });
    if (styles.length) items.push("-");
    items.push({ label: "Save this style…", icon: "content-save-outline", fn: function () {
      App.prompt("Save style", "Saves the shape, colors, sizes and layout (not the icons).", "My style", "Save", function (n) {
        var s2 = App.clone(so); delete s2.set; var l = App.get("socialStyles", []).filter(function (x) { return x.name !== n; }); l.unshift({ name: n, st: s2 }); App.set("socialStyles", l); App.toast("Style saved", "ok");
      });
    } });
    if (styles.length) items.push({ label: "Delete a style…", icon: "delete-outline", danger: true, fn: function () {
      App.modal(function (box, close) {
        box.appendChild(App.el("h4", "", "Delete a style"));
        App.get("socialStyles", []).forEach(function (s) { var b = App.el("button", "btn sm", s.name); b.style.margin = "0 6px 6px 0"; b.addEventListener("click", function () { App.set("socialStyles", App.get("socialStyles", []).filter(function (x) { return x.name !== s.name; })); close(); App.toast("Deleted", "info"); }); box.appendChild(b); });
        App.buttons(box, [{ label: "Close", fn: close }]);
      });
    } });
    items.push("-");
    items.push({ label: "Export as SVG…", icon: "export-variant", fn: function () { exportSocial("svg"); } });
    items.push({ label: "Export as PNG (2×)…", icon: "file-image-outline", fn: function () { exportSocial("png"); } });
    App.menu(anchor, items);
  }
  function buildSocialUI() {
    var box = ui.social; box.innerHTML = "";
    var split = App.el("div", "split"), pa = App.el("div", "pa"), pb = App.el("div", "pb");
    split.appendChild(pa); split.appendChild(pb); box.appendChild(split);
    ui.soPrev = App.el("div", "so-preview"); pa.appendChild(ui.soPrev);
    var meta = App.el("div", "row"); ui.soMeta = App.el("span", "muted small grow"); meta.appendChild(ui.soMeta);
    var bgs = App.el("div", "seg"); bgs.style.width = "150px"; bgs.innerHTML = App.segHTML([["light", "Light"], ["dark", "Dark"], ["none", "Clear"]]); meta.appendChild(bgs); pa.appendChild(meta);
    App.seg(bgs, so.bg, function (v) { so.bg = v; soSave(); renderSocial(); });
    var setBox = App.el("div", "box"); setBox.appendChild(App.el("div", "box-t", "Your set")); ui.soSet = App.el("div", "so-set"); setBox.appendChild(ui.soSet);
    setBox.appendChild(App.el("div", "muted small mt", "Drag to reorder. Click + to add social or contact icons."));
    pa.appendChild(setBox);

    var b1 = App.el("div", "box"); pb.appendChild(b1);
    b1.appendChild(App.el("div", "box-t", "Shape and look"));
    var sp = App.el("div", "shape-pick");
    [["square", "Square", ""], ["rounded", "Rounded", "border-radius:5px"], ["circle", "Circle", "border-radius:50%"], ["none", "Icon only", "background:none;border:2px dashed currentColor;width:14px;height:14px"]].forEach(function (s) {
      var b = App.el("button", so.shape === s[0] ? "on" : ""); b.innerHTML = '<i style="' + s[2] + '"></i>' + s[1];
      b.addEventListener("click", function () { so.shape = s[0]; soSave(); var bs = sp.children; for (var i = 0; i < bs.length; i++) bs[i].className = bs[i] === b ? "on" : ""; renderSocial(); });
      sp.appendChild(b);
    });
    b1.appendChild(sp);
    var sty = App.el("div", "seg mt"); sty.innerHTML = App.segHTML([["fill", "Filled"], ["outline", "Outline"], ["knock", "Cut-out"]]); b1.appendChild(sty);
    App.seg(sty, so.style, function (v) { so.style = v; soSave(); renderSocial(); });
    ui.soColors = App.el("div"); b1.appendChild(ui.soColors);
    var c1 = App.el("div", "mt"); c1.appendChild(App.el("div", "muted small", "Badge color")); ui.soColors.appendChild(c1);
    var f1 = App.colorField(c1, ["#16161d", "#ffffff", "#c8f560", "#ff7a59", "#234a3d"], function () { return so.c1; }, function (v) { so.c1 = v; soSave(); renderSocial(); });
    var c2 = App.el("div", "mt"); c2.appendChild(App.el("div", "muted small", "Icon color")); ui.soColors.appendChild(c2);
    var f2 = App.colorField(c2, ["#ffffff", "#16161d", "#c8f560", "#ff7a59"], function () { return so.c2; }, function (v) { so.c2 = v; soSave(); renderSocial(); });
    var swap = App.el("button", "btn sm mt"); swap.innerHTML = App.icon("refresh") + "<span>Swap colors</span>";
    swap.addEventListener("click", function () { var t = so.c1; so.c1 = so.c2; so.c2 = t; soSave(); f1.render(); f2.render(); renderSocial(); });
    ui.soColors.appendChild(swap);
    var br = App.switchEl("Use each platform's own color", so.brand, function (v) { so.brand = v; soSave(); renderSocial(); }); br.className += " mt"; b1.appendChild(br);

    var b2 = App.el("div", "box"); pb.appendChild(b2);
    b2.appendChild(App.el("div", "box-t", "Size and spacing"));
    var s1 = App.el("div"); b2.appendChild(s1);
    App.sliders(s1, [{ key: "size", label: "Size", min: 16, max: 600, def: 64, unit: "px" }, { key: "gap", label: "Spacing", min: 0, max: 300, def: 16, unit: "px" }, { key: "iconPct", label: "Icon size", min: 20, max: 90, def: 54, unit: "%" }], so, function (k2, v, final) { renderSocial(); if (final) soSave(); });
    ui.soRadius = App.el("div"); b2.appendChild(ui.soRadius);
    App.sliders(ui.soRadius, [{ key: "radius", label: "Corners", min: 0, max: 50, def: 24, unit: "%" }], so, function (k2, v, final) { renderSocial(); if (final) soSave(); });
    ui.soBorder = App.el("div"); b2.appendChild(ui.soBorder);
    App.sliders(ui.soBorder, [{ key: "border", label: "Border", min: 1, max: 25, def: 6, unit: "%" }], so, function (k2, v, final) { renderSocial(); if (final) soSave(); });

    var b3 = App.el("div", "box"); pb.appendChild(b3);
    b3.appendChild(App.el("div", "box-t", "Arrange"));
    var ar = App.el("div", "seg"); ar.innerHTML = App.segHTML([["row", "Row"], ["col", "Column"], ["grid", "Grid"]]); b3.appendChild(ar);
    App.seg(ar, so.arrange, function (v) { so.arrange = v; soSave(); renderSocial(); });
    ui.soCols = App.el("div", "mt"); b3.appendChild(ui.soCols);
    App.sliders(ui.soCols, [{ key: "cols", label: "Columns", min: 1, max: 12, def: 3 }], so, function (k2, v, final) { renderSocial(); if (final) soSave(); });
    renderSocial();
  }

  // =====================================================================================
  // UI
  // =====================================================================================
  function showMode() {
    var browse = st.mode === "browse";
    ui.browse.className = browse ? "" : "hidden";
    ui.social.className = browse ? "hidden" : "";
    $("icInsertLabel").textContent = browse ? "Insert icon" : "Add to design";
    $("icUpdate").className = browse ? "btn hidden" : "btn";
    $("icMore2").className = browse ? "btn icon hidden" : "btn icon";
    updateFavBtn();
    ui.srcRow.className = browse ? "seg" : "seg hidden";
    if (!browse) loadLib(buildSocialUI);
    $("icCount").textContent = browse ? (st.source === "flaticon" ? "Flaticon" : (lib ? lib.length.toLocaleString() + " free icons" : "")) : "Social set";
  }
  function showSource() {
    var fi = st.source === "flaticon";
    ui.freeBits.className = fi ? "hidden" : "";
    ui.fiBits.className = fi ? "" : "hidden";
    ui.search.value = fi ? st.fq : st.q;
    ui.search.placeholder = fi ? "Search Flaticon and press Enter" : "Search icons (heart, phone, instagram…)";
    if (fi) renderFiGrid(); else loadLib(function () { filter(); });
    showMode();
  }

  App.onReady(function () {
    var box = $("icScroll");
    // mode + source
    var mode = App.el("div", "seg"); mode.innerHTML = App.segHTML([["browse", "Browse"], ["social", "Social set"]]);
    box.appendChild(mode);
    App.seg(mode, st.mode, function (v) { st.mode = v; save(); showMode(); });
    ui.srcRow = App.el("div", "seg"); ui.srcRow.innerHTML = App.segHTML([["free", "Free library"], ["flaticon", "Flaticon"]]);
    box.appendChild(ui.srcRow);
    App.seg(ui.srcRow, st.source, function (v) { st.source = v; save(); showSource(); });

    ui.browse = App.el("div"); box.appendChild(ui.browse);
    var s = App.el("div", "search"); s.innerHTML = App.icon("magnify");
    ui.search = App.el("input"); ui.search.type = "text"; ui.search.spellcheck = false; s.appendChild(ui.search);
    s.appendChild(App.el("span", "kbd", "/")); ui.browse.appendChild(s);
    // free filters
    ui.freeBits = App.el("div");
    var stySeg = App.el("div", "seg mt"); stySeg.innerHTML = App.segHTML([["all", "All"], ["o", "Outline"], ["f", "Filled"], ["b", "Brands"]]); ui.freeBits.appendChild(stySeg);
    App.seg(stySeg, st.style, function (v) { st.style = v; save(); sel = null; if (lib) filter(); });
    ui.cats = App.el("div", "chips nowrap mt"); ui.freeBits.appendChild(ui.cats);
    ui.browse.appendChild(ui.freeBits);
    // flaticon filters
    ui.fiBits = App.el("div");
    var fs = App.el("div", "grid2 mt");
    fs.appendChild(App.select([["", "All styles"], ["outline", "Outline"], ["fill", "Fill"], ["lineal-color", "Lineal color"], ["hand-drawn", "Hand drawn"]], st.fshape, function (v) { st.fshape = v; save(); fiSearch(); }));
    fs.appendChild(App.select([["", "All colors"], ["black", "Black"], ["color", "Color"], ["gradient", "Gradient"]], st.fcolor, function (v) { st.fcolor = v; save(); fiSearch(); }));
    ui.fiBits.appendChild(fs);
    ui.browse.appendChild(ui.fiBits);
    ui.hero = App.el("div", "box mt"); ui.browse.appendChild(ui.hero);
    ui.grid = App.el("div", "ic-grid mt"); ui.browse.appendChild(ui.grid);
    ui.more = App.el("div", "more hidden"); ui.moreBtn = App.el("button", "btn sm", "Show more"); ui.more.appendChild(ui.moreBtn); ui.browse.appendChild(ui.more);
    ui.empty = App.el("div", "empty hidden"); ui.browse.appendChild(ui.empty);
    ui.social = App.el("div", "hidden"); box.appendChild(ui.social);

    function catChip(id, name) {
      var b = App.el("button", "chip" + (st.cat === id ? " on" : ""), name);
      b.addEventListener("click", function () { st.cat = id; save(); var cs = ui.cats.children; for (var i = 0; i < cs.length; i++) cs[i].className = "chip" + (cs[i] === b ? " on" : ""); sel = null; filter(); });
      ui.cats.appendChild(b);
    }
    var t = null;
    ui.search.addEventListener("input", function () {
      if (st.source === "flaticon") { st.fq = ui.search.value; save(); return; }
      clearTimeout(t); t = setTimeout(function () { st.q = ui.search.value; save(); sel = null; if (lib) filter(); }, 180);
    });
    ui.search.addEventListener("keydown", function (e) { if (e.keyCode === 13 && st.source === "flaticon") { st.fq = ui.search.value; save(); fiSearch(); } });
    document.addEventListener("keydown", function (e) {
      if (App.tab === "icons" && e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); ui.search.focus(); ui.search.select(); }
    });
    ui.grid.addEventListener("click", function (e) {
      var d = e.target.closest(".ic"); if (!d) return;
      if (d._x) { sel = d._x; markSel(); renderHero(); }
      if (d._fi) { fiSel = d._fi; var cs = ui.grid.children; for (var i = 0; i < cs.length; i++) cs[i].className = "ic sq img" + (cs[i]._fi === fiSel ? " sel" : ""); renderFiHero(); }
    });
    ui.grid.addEventListener("dblclick", function (e) { var d = e.target.closest(".ic"); if (!d) return; if (d._x) insertFree(d._x); if (d._fi) insertFlaticon(d._fi); });
    ui.grid.addEventListener("contextmenu", function (e) {
      var d = e.target.closest(".ic"); if (!d || !d._x) return; e.preventDefault(); sel = d._x; markSel(); renderHero();
      App.menu(null, [{ label: "Insert", icon: "download", fn: function () { insertFree(d._x); } }, { label: favs().indexOf(d._x.key) >= 0 ? "Remove from favorites" : "Add to favorites", icon: "heart-outline", fn: toggleFav },
        { label: "Add to Social set", icon: "plus", fn: function () { if (so.set.indexOf(d._x.key) < 0) { so.set.push(d._x.key); soSave(); } App.toast("Added to your Social set", "info"); } }], { x: e.clientX, y: e.clientY });
    });
    ui.moreBtn.addEventListener("click", function () { if (st.source === "flaticon") fiSearch(true); else { limit += PAGE; renderGrid(); } });
    box.addEventListener("scroll", function () { if (st.mode === "browse" && st.source === "free" && shown.length > limit && box.scrollTop + box.clientHeight > box.scrollHeight - 200) { limit += PAGE; renderGrid(); } });
    $("icInsert").addEventListener("click", function () { if (st.mode === "social") placeSocial(false); else if (st.source === "flaticon") insertFlaticon(); else insertFree(); });
    $("icUpdate").addEventListener("click", function () { placeSocial(true); });
    $("icMore2").addEventListener("click", function () { styleMenu($("icMore2")); });
    $("icFav").addEventListener("click", toggleFav);

    App.on("tab", function (tab) {
      if (tab !== "icons") return;
      loadLib(function () {
        if (!ui.cats.children.length) { catChip("all", "All"); catChip("fav", "Favorites"); catChip("recent", "Recent"); (window.ADL_ICON_CATS || []).forEach(function (c) { catChip(c[0], c[1]); }); }
        showSource();
      });
    });
    App.on("flaticonKey", function () { if (st.source === "flaticon") renderFiGrid(); });
  });
})();
