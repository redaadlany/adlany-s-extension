// Mockups add-on for Adlany's: your own library of PSD mockups (from mockups-design.com, unblast.com or anywhere),
// one-click "put my design in it", and batch export of many designs × many mockups.
Adlany.register("mockups", function (root, App, actions) {
  var TAB = "addon-mockups", KEY = "addon.mockups";
  var ICONS = {
    "download-outline": "M13 5v6h1.17L12 13.17 9.83 11H11V5zm2-2H9v6H5l7 7 7-7h-4zm4 15H5v2h14z",
    "folder-zip-outline": "M20 6h-8l-2-2H4c-1.11 0-2 .89-2 2v12c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2m-2 6h-2v2h2v2h-2v2h-2v-2h2v-2h-2v-2h2v-2h-2V8h2v2h2zm2 6h-2v-2h2z",
    "open-in-new": "M14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3m-2 16H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7h-2z",
    "play-box-multiple-outline": "M4 6H2v14a2 2 0 0 0 2 2h14v-2H4zm18-2v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2m-2 0H8v12h12zm-8 2.5v7l5-3.5z"
  };
  window.ADL_UI_ICONS = window.ADL_UI_ICONS || {}; for (var ik in ICONS) if (!window.ADL_UI_ICONS[ik]) window.ADL_UI_ICONS[ik] = ICONS[ik];

  // ---------------------------------------------------------------- bridge to host.jsx
  var cep = window.__adobe_cep__, q = [], busyCall = false, hostOk = false;
  function addonDir() { for (var i = 0; i < App.addons.length; i++) if (App.addons[i].id === "mockups") return App.addons[i].dir; return ""; }
  function call(fn, args, cb) { q.push([fn, args, cb]); if (!busyCall) nextCall(); }
  function nextCall() {
    var j = q.shift(); if (!j) { busyCall = false; return; } busyCall = true;
    if (!cep) { setTimeout(function () { j[2] && j[2]({ ok: false, msg: "Open this panel inside Photoshop." }); nextCall(); }, 0); return; }
    function run() {
      cep.evalScript("(function(){try{return ADLMOCK." + j[0] + "(" + j[1].map(App.jsString).join(",") + ")}catch(e){return 'ERR:'+(e.message||e)}})()", function (res) {
        var out; if (/^ERR:/.test(res)) out = { ok: false, msg: String(res).slice(4) }; else { try { out = JSON.parse(res); } catch (e) { out = { ok: false, msg: String(res) }; } }
        try { j[2] && j[2](out); } finally { nextCall(); }
      });
    }
    if (hostOk) { run(); return; }
    cep.evalScript("typeof ADLMOCK==='object'&&typeof ADLMOCK.fill==='function'?'object':'no'", function (t) {
      if (t === "object") { hostOk = true; run(); return; }
      var p = (addonDir() + "/host.jsx").replace(/\\/g, "/");
      cep.evalScript("try{$.evalFile(new File(" + App.jsString(p) + "));typeof ADLMOCK}catch(e){'ERR:'+e.message}", function (t2) { hostOk = t2 === "object"; run(); });
    });
  }
  function slash(p) { return String(p).replace(/\\/g, "/"); }

  // ---------------------------------------------------------------- data
  var DEF = { view: "library", grp: "All", q: "", sel: null, fit: "fill", groups: ["Cards", "Posters", "T-shirts", "Packaging", "Screens"], items: [], imported: {}, batch: { designs: [], mocks: {}, fmt: "jpg", width: 2000, out: "" } };
  var st = App.get(KEY, null) || JSON.parse(JSON.stringify(DEF));
  for (var dk in DEF) if (!st.hasOwnProperty(dk)) st[dk] = JSON.parse(JSON.stringify(DEF[dk]));
  function save() { App.set(KEY, st); }
  var fs = App.node("fs"), P = App.node("path"), os = App.node("os"), zlib = App.node("zlib");
  function libDir() { return App.userDir("Mockups"); }
  function thumbDir() { var d = P.join(libDir(), ".thumbs"); try { if (!fs.existsSync(d)) fs.mkdirSync(d); } catch (e) { } return d; }
  function item(id) { for (var i = 0; i < st.items.length; i++) if (st.items[i].id === id) return st.items[i]; return null; }
  function thumbUrl(it) { return it.thumb ? (App.dataUrlOf(P.join(thumbDir(), it.thumb)) || App.fileUrl(P.join(thumbDir(), it.thumb))) : ""; }
  var MOCK = /\.(psd|psb)$/i, ZIP = /\.zip$/i;

  // ---------------------------------------------------------------- zip reader (keeps only the PSD files)
  function unzipPsds(zipPath, destDir) {
    var buf = fs.readFileSync(zipPath), out = [], eocd = -1;
    for (var i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error("This ZIP file looks damaged.");
    var count = buf.readUInt16LE(eocd + 10), off = buf.readUInt32LE(eocd + 16);
    for (var n = 0; n < count; n++) {
      if (buf.readUInt32LE(off) !== 0x02014b50) break;
      var method = buf.readUInt16LE(off + 10), csize = buf.readUInt32LE(off + 20), nlen = buf.readUInt16LE(off + 28), xlen = buf.readUInt16LE(off + 30), clen = buf.readUInt16LE(off + 32), loff = buf.readUInt32LE(off + 42);
      var name = buf.slice(off + 46, off + 46 + nlen).toString("utf8");
      off += 46 + nlen + xlen + clen;
      if (!MOCK.test(name) || /(^|\/)__MACOSX\//.test(name) || /(^|\/)\._/.test(name)) continue;
      var lstart = loff + 30 + buf.readUInt16LE(loff + 26) + buf.readUInt16LE(loff + 28), data = buf.slice(lstart, lstart + csize);
      if (method === 8) data = zlib.inflateRawSync(data); else if (method !== 0) continue;
      var base = uniqueName(destDir, P.basename(name));
      fs.writeFileSync(P.join(destDir, base), data);
      out.push({ path: P.join(destDir, base), name: P.basename(name).replace(/\.[^.]+$/, ""), folder: name.split("/").slice(-2, -1)[0] || "" });
    }
    return out;
  }
  function uniqueName(dir, base) {
    var ext = P.extname(base), stem = P.basename(base, ext).replace(/[^\w\- .()]+/g, "_").slice(0, 70) || "mockup", n = stem + ext, i = 2;
    while (fs.existsSync(P.join(dir, n))) n = stem + " (" + (i++) + ")" + ext;
    return n;
  }

  // ---------------------------------------------------------------- import
  // src: [{path, group}]  (psd/psb are copied, zip files are opened and their PSDs taken out)
  function importFiles(src, done) {
    var dir = libDir(); if (!dir) { App.toast("Mockups need file access (Photoshop 2020+).", "err"); return; }
    var psds = [], skipped = 0, i = 0;
    App.busy("Adding mockups…");
    setTimeout(function () {
      src.forEach(function (f) {
        try {
          if (ZIP.test(f.path)) {
            App.busy("Opening " + P.basename(f.path) + "…");
            var got = unzipPsds(f.path, dir); if (!got.length) skipped++;
            got.forEach(function (g) { g.group = f.group; g.zipName = P.basename(f.path).replace(/\.zip$/i, ""); psds.push(g); });
          } else if (MOCK.test(f.path)) {
            var base = uniqueName(dir, P.basename(f.path)); fs.writeFileSync(P.join(dir, base), fs.readFileSync(f.path));
            psds.push({ path: P.join(dir, base), name: P.basename(f.path).replace(/\.[^.]+$/, ""), group: f.group });
          }
          try { var s0 = fs.statSync(f.path); st.imported[P.basename(f.path) + ":" + s0.size] = true; } catch (e0) { }
        } catch (e) { skipped++; }
      });
      if (!psds.length) { App.busy(false); App.toast("No PSD mockups found" + (skipped ? " (" + skipped + " file" + (skipped === 1 ? "" : "s") + " had none)" : "") + ".", "err"); save(); return; }
      (function next() {
        if (i >= psds.length) { App.busy(false); save(); App.toast(psds.length + " mockup" + (psds.length === 1 ? "" : "s") + " added", "ok"); done && done(); return; }
        var p = psds[i++], id = "m" + Date.now().toString(36) + i, thumb = id + ".jpg";
        App.busy("Reading mockup " + i + " / " + psds.length + " — " + p.name);
        call("analyze", [slash(p.path), slash(P.join(thumbDir(), thumb))], function (r) {
          var nm = p.zipName && /^(mockup|untitled|scene)/i.test(p.name) ? p.zipName + " · " + p.name : p.name;
          var it = { id: id, name: nm, file: p.path, thumb: r.ok ? thumb : null, w: r.w || 0, h: r.h || 0, slots: r.ok ? r.slots : [], groups: p.group ? [p.group] : [], added: Date.now(), err: r.ok ? "" : r.msg };
          if (p.group && st.groups.indexOf(p.group) < 0) st.groups.push(p.group);
          var vis = it.slots.filter(function (s) { return s.visible; }); it.use = {}; if (vis[0] || it.slots[0]) it.use[(vis[0] || it.slots[0]).id] = { type: "doc" };
          st.items.unshift(it); if (!st.sel) st.sel = it.id; save(); render();
          next();
        });
      })();
    }, 30);
  }
  function scanDownloads() {
    var d = P.join(os.homedir(), "Downloads"), list = [];
    try { fs.readdirSync(d).forEach(function (n) { if (!ZIP.test(n) && !MOCK.test(n)) return; try { var s = fs.statSync(P.join(d, n)); if (s.isFile()) list.push({ path: P.join(d, n), name: n, size: s.size, time: s.mtime.getTime(), done: !!st.imported[n + ":" + s.size] }); } catch (e) { } }); } catch (e) { App.toast("Could not open your Downloads folder.", "err"); return; }
    list.sort(function (a, b) { return b.time - a.time; });
    App.modal(function (box, close) {
      box.appendChild(App.el("h4", "", "Import from Downloads"));
      if (!list.length) { box.appendChild(App.el("div", "muted", "No ZIP or PSD files in your Downloads folder. Download a few mockups first (Find more).")); App.buttons(box, [{ label: "Close", fn: close }]); return; }
      box.appendChild(App.el("div", "muted small", "ZIP files are opened and their PSD mockups added. Files already imported are not ticked."));
      var lst = App.el("div", "mk-list mt"), pick = {}; box.appendChild(lst);
      list.slice(0, 60).forEach(function (f) {
        pick[f.path] = !f.done && Date.now() - f.time < 1000 * 3600 * 24 * 60;
        var r = App.el("label", "mk-row"), cb = App.el("input"); cb.type = "checkbox"; cb.checked = pick[f.path];
        cb.addEventListener("change", function () { pick[f.path] = cb.checked; });
        r.appendChild(cb); r.appendChild(App.el("span", "grow", f.name)); r.appendChild(App.el("span", "muted small", (f.size / 1048576).toFixed(0) + " MB" + (f.done ? " · added" : "")));
        lst.appendChild(r);
      });
      var gr = App.el("div", "row mt"); gr.appendChild(App.el("span", "muted grow", "Put them in"));
      var g = st.grp !== "All" ? st.grp : "";
      gr.appendChild(App.select([["", "No group"]].concat(st.groups.map(function (x) { return [x, x]; })), g, function (v) { g = v; }));
      box.appendChild(gr);
      App.buttons(box, [{ label: "Import", primary: true, fn: function () { var sel = list.filter(function (f) { return pick[f.path]; }); close(); if (sel.length) importFiles(sel.map(function (f) { return { path: f.path, group: g }; }), render); } }, { label: "Cancel", fn: close }]);
    });
  }
  function addFolder() {
    call("chooseFolder", ["Choose a folder of mockups"], function (r) {
      if (!r.ok || !r.path) return;
      var out = [];
      (function walk(d, group, depth) {
        var names = []; try { names = fs.readdirSync(d); } catch (e) { return; }
        names.forEach(function (n) { var p = P.join(d, n), s; try { s = fs.statSync(p); } catch (e) { return; } if (s.isDirectory()) { if (depth < 3) walk(p, depth === 0 ? n : group, depth + 1); } else if (MOCK.test(n) || ZIP.test(n)) out.push({ path: p, group: group || (st.grp !== "All" ? st.grp : "") }); });
      })(r.path, null, 0);
      if (!out.length) { App.toast("No PSD or ZIP files in that folder.", "err"); return; }
      importFiles(out, render);
    });
  }
  function addFiles() { call("openFiles", ["Choose PSD mockups (or their ZIP files)", true], function (r) { if (r.ok && r.files.length) importFiles(r.files.map(function (p) { return { path: p, group: st.grp !== "All" ? st.grp : "" }; }), render); }); }
  function openURL(u) { try { if (window.cep && window.cep.util && window.cep.util.openURLInDefaultBrowser) { window.cep.util.openURLInDefaultBrowser(u); return; } } catch (e) { } try { App.node("child_process").exec((/^win/.test(process.platform) ? 'start "" "' : 'open "') + u + '"'); } catch (e2) { App.toast(u, "info"); } }

  // ---------------------------------------------------------------- designs → files
  var tmpFiles = [];
  function resolveSource(src, cache, cb) {
    if (!src || src.type === "leave") { cb(null); return; }
    if (src.type === "file") { cb(fs.existsSync(src.path) ? src.path : null); return; }
    call("listDocs", [], function (l) {
      var name = src.name || l.active; if (!name) { cb(null, "Open your design first (or choose a file)."); return; }
      if (cache[name]) { cb(cache[name]); return; }
      var p = slash(P.join(App.tempDir(), "adl_mock_design_" + Date.now() + ".png"));
      call("exportDoc", [name, p], function (r) { if (!r.ok) { cb(null, r.msg); return; } tmpFiles.push(p); cache[name] = p; cb(p); });
    });
  }
  function cleanup() { var t = tmpFiles; tmpFiles = []; t.forEach(function (p) { try { fs.unlinkSync(p); } catch (e) { } }); }

  // ---------------------------------------------------------------- UI shell
  var ui = {};
  ui.views = App.el("div", "seg"); ui.views.innerHTML = App.segHTML([["library", "Library"], ["batch", "Batch"], ["find", "Find more"]]); root.appendChild(ui.views);
  ui.body = App.el("div", "mk-body"); root.appendChild(ui.body);
  App.seg(ui.views, st.view, function (v) { st.view = v; save(); render(); });
  function render() {
    var bs = ui.views.querySelectorAll("button"); for (var i = 0; i < bs.length; i++) bs[i].className = bs[i].getAttribute("data-v") === st.view ? "on" : "";
    ui.body.innerHTML = ""; actions.innerHTML = "";
    if (st.view === "library") renderLibrary(); else if (st.view === "batch") renderBatch(); else renderFind();
  }

  // ---------------------------------------------------------------- library
  function renderLibrary() {
    var s = App.el("div", "search"); s.innerHTML = App.icon("magnify"); var inp = App.el("input"); inp.type = "text"; inp.placeholder = "Search my mockups"; inp.value = st.q; s.appendChild(inp); ui.body.appendChild(s);
    var tq = null; inp.addEventListener("input", function () { clearTimeout(tq); tq = setTimeout(function () { st.q = inp.value; save(); drawGrid(); }, 200); });
    var chips = App.el("div", "chips"); ui.body.appendChild(chips);
    ["All"].concat(st.groups).forEach(function (n) {
      var count = n === "All" ? st.items.length : st.items.filter(function (t) { return t.groups.indexOf(n) >= 0; }).length;
      var b = App.el("button", "chip" + (st.grp === n ? " on" : "")); b.appendChild(App.el("span", "", n)); b.appendChild(App.el("span", "cnt", " " + count));
      b.addEventListener("click", function () { st.grp = n; save(); render(); });
      if (n !== "All") {
        b.addEventListener("dragover", function (e) { e.preventDefault(); });
        b.addEventListener("drop", function (e) { e.preventDefault(); e.stopPropagation(); var it = item(e.dataTransfer.getData("text/plain")); if (it && it.groups.indexOf(n) < 0) { it.groups.push(n); save(); App.toast("Added to " + n, "info"); render(); } });
        b.addEventListener("contextmenu", function (e) {
          e.preventDefault();
          App.menu(null, [
            { label: "Rename", icon: "pencil-outline", fn: function () { App.prompt("Rename group", "", n, "Rename", function (v) { st.groups = st.groups.map(function (x) { return x === n ? v : x; }); st.items.forEach(function (t) { t.groups = t.groups.map(function (x) { return x === n ? v : x; }); }); if (st.grp === n) st.grp = v; save(); render(); }); } },
            { label: "Delete group (keeps the mockups)", icon: "delete-outline", danger: true, fn: function () { st.groups = st.groups.filter(function (x) { return x !== n; }); st.items.forEach(function (t) { t.groups = t.groups.filter(function (x) { return x !== n; }); }); if (st.grp === n) st.grp = "All"; save(); render(); } }
          ], { x: e.clientX, y: e.clientY });
        });
      }
      chips.appendChild(b);
    });
    var ng = App.el("button", "chip"); ng.style.borderStyle = "dashed"; ng.innerHTML = App.icon("plus") + "<span>New group</span>";
    ng.addEventListener("click", function () { App.prompt("New group", "For example Cards, T-shirts, Packaging…", "", "Create", function (v) { if (st.groups.indexOf(v) < 0) st.groups.push(v); st.grp = v; save(); render(); }); });
    chips.appendChild(ng);

    ui.grid = App.el("div", "mk-grid"); ui.body.appendChild(ui.grid);
    ui.grid.addEventListener("dragover", function (e) { e.preventDefault(); });
    ui.grid.addEventListener("drop", function (e) { e.preventDefault(); var fl = Array.prototype.slice.call(e.dataTransfer.files || []).filter(function (f) { return f.path && (MOCK.test(f.name) || ZIP.test(f.name)); }); if (fl.length) importFiles(fl.map(function (f) { return { path: f.path, group: st.grp !== "All" ? st.grp : "" }; }), render); });
    drawGrid();
    ui.sel = App.el("div", ""); ui.body.appendChild(ui.sel); drawSel();

    var ex = App.el("button", "btn"); ex.textContent = "Export JPG"; ex.title = "Save the open mockup as a picture";
    ex.addEventListener("click", function () { call("exportActive", ["jpg", 0, ""], function (r) { if (!r.ok) App.toast(r.msg, "err"); else if (!r.cancel) App.toast("Saved " + P.basename(r.path), "ok"); }); });
    var go = App.el("button", "btn primary grow"); go.innerHTML = App.icon("image-outline") + "<span>Put my design</span>";
    go.addEventListener("click", putDesign);
    actions.appendChild(ex); actions.appendChild(go);
  }
  function filtered() {
    var qq = (st.q || "").toLowerCase().trim();
    return st.items.filter(function (t) { return (st.grp === "All" || t.groups.indexOf(st.grp) >= 0) && (!qq || (t.name + " " + t.groups.join(" ")).toLowerCase().indexOf(qq) >= 0); });
  }
  function drawGrid() {
    var g = ui.grid; g.innerHTML = "";
    filtered().forEach(function (t) {
      var c = App.el("div", "mk-tile" + (t.id === st.sel ? " on" : "")), u = thumbUrl(t);
      c.innerHTML = u ? '<img src="' + u + '" alt="">' : App.icon("image-outline");
      c.title = t.name + (t.slots.length ? " · " + t.slots.length + " place" + (t.slots.length === 1 ? "" : "s") + " for a design" : " · no smart object found");
      c.draggable = true; c.addEventListener("dragstart", function (e) { e.dataTransfer.setData("text/plain", t.id); });
      c.addEventListener("click", function () { st.sel = t.id; save(); var cs = g.children; for (var i = 0; i < cs.length; i++) cs[i].className = cs[i] === c ? "mk-tile on" : (cs[i].className.indexOf("mk-add") >= 0 ? cs[i].className : "mk-tile"); drawSel(); });
      c.addEventListener("dblclick", function () { st.sel = t.id; putDesign(); });
      c.addEventListener("contextmenu", function (e) { e.preventDefault(); itemMenu(t, { x: e.clientX, y: e.clientY }); });
      g.appendChild(c);
    });
    var add = App.el("div", "mk-tile mk-add"); add.innerHTML = App.icon("plus") + '<span class="small">Add</span>'; add.title = "Add mockups";
    add.addEventListener("click", function () {
      App.menu(add, [
        { label: "Import from Downloads", icon: "download-outline", fn: scanDownloads },
        { label: "Add PSD or ZIP files…", icon: "folder-zip-outline", fn: addFiles },
        { label: "Add a folder…", icon: "folder-open-outline", fn: addFolder }
      ]);
    });
    g.appendChild(add);
    if (!st.items.length) { var e0 = App.el("div", "empty", "Your library is empty. Download a few mockups (Find more), then Add › Import from Downloads."); g.parentNode && g.parentNode.insertBefore(e0, g.nextSibling); }
  }
  function itemMenu(t, at) {
    var items = [{ label: "Put my design", icon: "image-outline", fn: function () { st.sel = t.id; putDesign(); } }, { label: "Open the PSD", icon: "open-in-new", fn: function () { call("fill", [{ psd: slash(t.file), slots: [], keepOpen: true }], function (r) { if (!r.ok) App.toast(r.msg, "err"); }); } }, "-"];
    st.groups.forEach(function (n) { var on = t.groups.indexOf(n) >= 0; items.push({ label: (on ? "✓ " : "") + n, icon: "folder-open-outline", fn: function () { if (on) t.groups = t.groups.filter(function (x) { return x !== n; }); else t.groups.push(n); save(); render(); } }); });
    items.push("-");
    items.push({ label: "Rename", icon: "pencil-outline", fn: function () { App.prompt("Rename mockup", "", t.name, "Rename", function (v) { t.name = v; save(); render(); }); } });
    items.push({ label: "Read again", icon: "refresh", fn: function () { App.busy("Reading the mockup…"); call("analyze", [slash(t.file), slash(P.join(thumbDir(), t.id + ".jpg"))], function (r) { App.busy(false); if (!r.ok) { App.toast(r.msg, "err"); return; } t.thumb = t.id + ".jpg"; t.slots = r.slots; t.w = r.w; t.h = r.h; t.err = ""; save(); render(); }); } });
    items.push({ label: "Delete from library", icon: "delete-outline", danger: true, fn: function () { App.confirm("Delete “" + t.name + "”?", "The copy in Documents › Adlany's › Mockups is deleted. Your downloads are not touched.", "Delete", function () { st.items = st.items.filter(function (x) { return x.id !== t.id; }); try { fs.unlinkSync(t.file); } catch (e) { } try { if (t.thumb) fs.unlinkSync(P.join(thumbDir(), t.thumb)); } catch (e2) { } if (st.sel === t.id) st.sel = null; save(); render(); }); } });
    App.menu(null, items, at);
  }
  function srcLabel(s) { if (!s || s.type === "leave") return "Keep the sample"; if (s.type === "file") return P.basename(s.path); return s.name ? "Document: " + s.name : "Open document"; }
  function drawSel() {
    var box = ui.sel; box.innerHTML = "";
    var t = item(st.sel); if (!t) return;
    var b = App.el("div", "box"); box.appendChild(b);
    var head = App.el("div", "box-t"); head.appendChild(App.el("span", "grow", t.name)); b.appendChild(head);
    b.appendChild(App.el("div", "muted small", (t.w ? t.w + " × " + t.h + " px · " : "") + (t.slots.length ? t.slots.length + " place" + (t.slots.length === 1 ? "" : "s") + " for your design" : "No smart object found in this PSD")));
    if (t.err) b.appendChild(App.el("div", "small mt", "⚠ " + t.err));
    if (!t.use) t.use = {};
    t.slots.forEach(function (s, i) {
      var r = App.el("div", "mk-slot");
      var mini = App.el("div", "mk-mini"), dot = App.el("div", ""); dot.style.left = (s.x * 100) + "%"; dot.style.top = (s.y * 100) + "%"; dot.style.width = Math.max(4, s.w * 100) + "%"; dot.style.height = Math.max(4, s.h * 100) + "%"; mini.appendChild(dot);
      r.appendChild(mini);
      var nm = App.el("div", "grow"); nm.appendChild(App.el("div", "", s.name + (s.visible ? "" : " (hidden)"))); if (s.path) nm.appendChild(App.el("div", "muted small", s.path.replace(/ \/ $/, "")));
      r.appendChild(nm);
      var pick = App.el("button", "btn xs" + (t.use[s.id] && t.use[s.id].type !== "leave" ? " on" : ""), srcLabel(t.use[s.id] || { type: "leave" }));
      pick.addEventListener("click", function () {
        call("listDocs", [], function (l) {
          var items = [{ label: "The active document", icon: "image-outline", fn: function () { t.use[s.id] = { type: "doc" }; save(); drawSel(); } }];
          (l.docs || []).forEach(function (d) { items.push({ label: "Document: " + d, icon: "file-image-outline", fn: function () { t.use[s.id] = { type: "doc", name: d }; save(); drawSel(); } }); });
          items.push({ label: "Choose a file…", icon: "folder-open-outline", fn: function () { call("openFiles", ["Choose your design", false], function (r) { if (r.ok && r.files[0]) { t.use[s.id] = { type: "file", path: r.files[0] }; save(); drawSel(); } }); } });
          items.push("-"); items.push({ label: "Keep the sample", icon: "close", fn: function () { t.use[s.id] = { type: "leave" }; save(); drawSel(); } });
          App.menu(pick, items);
        });
      });
      r.appendChild(pick);
      b.appendChild(r);
    });
    if (t.slots.length) {
      b.appendChild(App.el("div", "muted small mt", "How your design fits"));
      var fit = App.el("div", "seg"); fit.innerHTML = App.segHTML([["fill", "Fill"], ["fit", "Fit"], ["stretch", "Stretch"]]); b.appendChild(fit);
      App.seg(fit, st.fit, function (v) { st.fit = v; save(); });
      b.appendChild(App.el("div", "muted small mt", "Fill covers the whole place (may crop), Fit shows all of your design, Stretch matches the place exactly."));
    }
  }
  function putDesign() {
    var t = item(st.sel); if (!t) { App.toast("Choose a mockup first.", "err"); return; }
    if (!t.slots.length) { App.toast("This PSD has no smart object to put a design in.", "err"); return; }
    var slots = t.slots.filter(function (s) { return t.use && t.use[s.id] && t.use[s.id].type !== "leave"; });
    if (!slots.length) { App.toast("Choose what goes in at least one place.", "err"); return; }
    App.busy("Preparing your design…");
    var cache = {}, out = [], i = 0, err = null;
    (function next() {
      if (i >= slots.length) {
        if (err && !out.length) { App.busy(false); cleanup(); App.toast(err, "err"); return; }
        App.busy("Putting your design in the mockup…");
        call("fill", [{ psd: slash(t.file), fit: st.fit, slots: out, keepOpen: true }], function (r) {
          App.busy(false); cleanup();
          if (!r.ok) { App.toast(r.msg, "err"); return; }
          App.toast("Done: " + r.filled + " place" + (r.filled === 1 ? "" : "s") + " filled. Export JPG to save the picture." + (r.note ? " · " + r.note : ""), r.note ? "info" : "ok");
        });
        return;
      }
      var s = slots[i++];
      resolveSource(t.use[s.id], cache, function (p, e) { if (p) out.push({ id: s.id, name: s.name, file: slash(p) }); else err = e || "Design for “" + s.name + "” not found"; next(); });
    })();
  }

  // ---------------------------------------------------------------- batch
  function renderBatch() {
    var B = st.batch;
    var d = App.el("div", "box"); ui.body.appendChild(d);
    d.appendChild(App.el("div", "box-t", "1 · Designs"));
    var dl = App.el("div", "mk-chiplist"); d.appendChild(dl);
    B.designs.forEach(function (x, i) { var c = App.el("span", "chip on"); c.appendChild(App.el("span", "", x.type === "file" ? P.basename(x.path) : "Doc: " + x.name)); var rm = App.el("span", "mk-x", "×"); rm.addEventListener("click", function () { B.designs.splice(i, 1); save(); render(); }); c.appendChild(rm); dl.appendChild(c); });
    var ad = App.el("button", "chip"); ad.style.borderStyle = "dashed"; ad.innerHTML = App.icon("plus") + "<span>Add</span>"; dl.appendChild(ad);
    ad.addEventListener("click", function () {
      call("listDocs", [], function (l) {
        var items = (l.docs || []).map(function (n) { return { label: "Document: " + n, icon: "file-image-outline", fn: function () { B.designs.push({ type: "doc", name: n }); save(); render(); } }; });
        items.push({ label: "Files (PNG, JPG, PSD)…", icon: "folder-open-outline", fn: function () { call("openFiles", ["Choose your designs", true], function (r) { if (r.ok) { r.files.forEach(function (p) { B.designs.push({ type: "file", path: p }); }); save(); render(); } }); } });
        App.menu(ad, items);
      });
    });
    d.appendChild(App.el("div", "muted small mt", "Each design goes in the places you chose for that mockup in the Library (the first place if you chose none)."));

    var m = App.el("div", "box"); ui.body.appendChild(m);
    var mh = App.el("div", "box-t"); mh.appendChild(App.el("span", "grow", "2 · Mockups"));
    var all = App.el("button", "btn xs", "All"), none = App.el("button", "btn xs", "None"); mh.appendChild(all); mh.appendChild(none); m.appendChild(mh);
    var vis = filtered();
    all.addEventListener("click", function () { vis.forEach(function (t) { B.mocks[t.id] = true; }); save(); render(); });
    none.addEventListener("click", function () { B.mocks = {}; save(); render(); });
    if (st.grp !== "All") m.appendChild(App.el("div", "muted small", "Showing the group “" + st.grp + "” (change it in Library)."));
    var ml = App.el("div", "mk-list"); m.appendChild(ml);
    vis.forEach(function (t) {
      var r = App.el("label", "mk-row"), cb = App.el("input"); cb.type = "checkbox"; cb.checked = !!B.mocks[t.id];
      cb.addEventListener("change", function () { if (cb.checked) B.mocks[t.id] = true; else delete B.mocks[t.id]; save(); count.textContent = summary(); });
      var th = App.el("span", "mk-th"), u = thumbUrl(t); if (u) th.style.backgroundImage = "url('" + u + "')";
      r.appendChild(cb); r.appendChild(th); r.appendChild(App.el("span", "grow", t.name));
      ml.appendChild(r);
    });
    if (!vis.length) ml.appendChild(App.el("div", "muted", "No mockups yet. Add some in the Library."));
    var count = App.el("div", "muted small mt", ""); m.appendChild(count);
    function chosen() { return st.items.filter(function (t) { return B.mocks[t.id] && t.slots.length; }); }
    function summary() { var n = chosen().length, k = B.designs.length; return k + " design" + (k === 1 ? "" : "s") + " × " + n + " mockup" + (n === 1 ? "" : "s") + " = " + (k * n) + " picture" + (k * n === 1 ? "" : "s"); }
    count.textContent = summary();

    var e = App.el("div", "box"); ui.body.appendChild(e);
    e.appendChild(App.el("div", "box-t", "3 · Export"));
    var fm = App.el("div", "seg"); fm.innerHTML = App.segHTML([["jpg", "JPG"], ["png", "PNG"], ["psd", "PSD"]]); e.appendChild(fm);
    App.seg(fm, B.fmt, function (v) { B.fmt = v; save(); });
    var wr = App.el("div", "row mt"); wr.appendChild(App.el("span", "muted grow", "Width"));
    var ws = App.el("div", "seg"); ws.innerHTML = App.segHTML([["1200", "1200"], ["2000", "2000"], ["3000", "3000"], ["0", "Original"]]); wr.appendChild(ws); e.appendChild(wr);
    App.seg(ws, String(B.width), function (v) { B.width = parseInt(v, 10); save(); });
    var or = App.el("div", "mk-folder mt"); or.innerHTML = App.icon("folder-open-outline"); or.appendChild(App.el("span", "grow", B.out ? B.out : "Choose where to save…")); var ch = App.el("button", "btn xs", "Change"); or.appendChild(ch); e.appendChild(or);
    ch.addEventListener("click", function () { call("chooseFolder", ["Where should the pictures go?"], function (r) { if (r.ok && r.path) { B.out = r.path; save(); render(); } }); });

    var run = App.el("button", "btn primary grow"); run.innerHTML = App.icon("play-box-multiple-outline") + "<span>Make the pictures</span>"; actions.appendChild(run);
    run.addEventListener("click", function () {
      var mocks = chosen(), designs = B.designs.slice();
      if (!designs.length) { App.toast("Add at least one design.", "err"); return; }
      if (!mocks.length) { App.toast("Tick at least one mockup.", "err"); return; }
      if (!B.out) { App.toast("Choose where to save the pictures.", "err"); return; }
      var jobs = []; designs.forEach(function (d) { mocks.forEach(function (t) { jobs.push({ d: d, t: t }); }); });
      var cache = {}, n = 0, made = 0, errs = [];
      (function next() {
        if (n >= jobs.length) { App.busy(false); cleanup(); App.toast(made + " picture" + (made === 1 ? "" : "s") + " saved in " + P.basename(B.out) + (errs.length ? " · " + errs.length + " failed: " + errs[0] : ""), errs.length ? "info" : "ok"); return; }
        var j = jobs[n++]; App.busy("Making picture " + n + " / " + jobs.length + "…");
        resolveSource(j.d, cache, function (p, er) {
          if (!p) { errs.push(er || "design not found"); next(); return; }
          var use = j.t.use || {}, ids = j.t.slots.filter(function (s) { return use[s.id] && use[s.id].type !== "leave"; });
          if (!ids.length) ids = [j.t.slots.filter(function (s) { return s.visible; })[0] || j.t.slots[0]];
          var dn = j.d.type === "file" ? P.basename(j.d.path).replace(/\.[^.]+$/, "") : j.d.name.replace(/\.[^.]+$/, "");
          var outPath = P.join(B.out, (j.t.name + " - " + dn).replace(/[\\\/:*?"<>|]+/g, "_") + "." + B.fmt);
          call("fill", [{ psd: slash(j.t.file), fit: st.fit, slots: ids.map(function (s) { return { id: s.id, name: s.name, file: slash(p) }; }), keepOpen: false, out: { path: slash(outPath), fmt: B.fmt, width: B.width || 0 } }], function (r) {
            if (r.ok) made++; else errs.push(j.t.name + ": " + r.msg);
            next();
          });
        });
      })();
    });
  }

  // ---------------------------------------------------------------- find more
  function renderFind() {
    [["mockups-design.com", "https://mockups-design.com/", "Free PSD mockups: business cards, packaging, posters, stationery. Free for personal and commercial work."],
     ["unblast.com", "https://unblast.com/mockups/", "Free mockups from many designers: t-shirts, devices, books, signs. Each mockup has its own license, check it on its page."]].forEach(function (s) {
      var b = App.el("div", "box"); ui.body.appendChild(b);
      var h = App.el("div", "box-t"); h.appendChild(App.el("span", "grow", s[0])); b.appendChild(h);
      b.appendChild(App.el("div", "muted", s[2]));
      var o = App.el("button", "btn sm mt"); o.innerHTML = App.icon("open-in-new") + "<span>Open in my browser</span>"; o.addEventListener("click", function () { openURL(s[1]); }); b.appendChild(o);
    });
    var how = App.el("div", "box"); ui.body.appendChild(how);
    how.appendChild(App.el("div", "box-t", "How to add them"));
    ["Open a site and download the mockups you like (you get ZIP files).", "Come back here and press Import from Downloads.", "Tick the files: their PSD mockups are added to your library, ready to use."].forEach(function (t, i) { how.appendChild(App.el("div", "mk-step", (i + 1) + ". " + t)); });
    how.appendChild(App.el("div", "muted small mt", "The mockups stay on your computer only (Documents › Adlany's › Mockups). Don't share the PSD files themselves: the sites allow sharing only the finished pictures."));
    var imp = App.el("button", "btn primary grow"); imp.innerHTML = App.icon("download-outline") + "<span>Import from Downloads</span>"; imp.addEventListener("click", scanDownloads); actions.appendChild(imp);
  }

  App.on("tab", function (t) { if (t === TAB) render(); });
  render();
});
