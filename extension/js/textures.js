// Adlany's — Textures: your own library (files/folders from your PC, sorted in groups) + free web textures (Poly Haven, CC0).
(function () {
  var $ = App.$;
  var DEF = { src: "mine", grp: "All", q: "", webq: "", webCat: "All", blend: "overlay", opacity: 70, scale: 100, mono: true, clip: true, sel: null };
  var st = App.get("texturesUI", null) || App.clone(DEF);
  for (var k in DEF) if (!st.hasOwnProperty(k)) st[k] = DEF[k];
  var ui = {}, web = null, webLoading = false, webSel = null, webLimit = 60;
  function save() { App.set("texturesUI", st); }
  function lib() { return App.get("texLib", { items: [], groups: ["Paper", "Grain", "Grunge", "Light leaks"] }); }
  function setLib(l) { App.set("texLib", l); }
  function dir() { return App.userDir("Textures"); }
  function fs() { return App.node("fs"); }
  function path() { return App.node("path"); }
  var IMG = /\.(png|jpe?g|webp|gif|tiff?|psd)$/i, PREVIEWABLE = /\.(png|jpe?g|webp|gif)$/i;

  // ---------------------------------------------------------------- library files
  function uniqueName(base) {
    var P = path(), F = fs(), d = dir(), ext = P.extname(base), stem = P.basename(base, ext).replace(/[^\w\- .()]+/g, "_").slice(0, 60) || "texture", n = stem + ext, i = 2;
    while (F.existsSync(P.join(d, n))) n = stem + " (" + (i++) + ")" + ext;
    return n;
  }
  function makeThumb(file, cb) {
    var P = path(), tdir = P.join(dir(), ".thumbs");
    try { if (!fs().existsSync(tdir)) fs().mkdirSync(tdir); } catch (e) { }
    if (!PREVIEWABLE.test(file)) { cb(null); return; }
    var url = App.dataUrlOf(P.join(dir(), file)); if (!url) { cb(null); return; }
    var im = new Image();
    im.onload = function () {
      var c = document.createElement("canvas"); c.width = c.height = 220;
      var s = Math.max(220 / im.width, 220 / im.height); c.getContext("2d").drawImage(im, (220 - im.width * s) / 2, (220 - im.height * s) / 2, im.width * s, im.height * s);
      var t = file.replace(/\.[^.]+$/, "") + ".jpg";
      App.writeBase64(P.join(tdir, t), c.toDataURL("image/jpeg", 0.8).split(",")[1]);
      cb(t, im.width + "×" + im.height);
    };
    im.onerror = function () { cb(null); };
    im.src = url;
  }
  // copy files into the library (src = [{path, name}]), give them groups
  function importFiles(files, groupsFor, done) {
    var F = fs(), P = path(); if (!F || !dir()) { App.toast("The textures library needs file access (Photoshop/Illustrator 2020+).", "err"); return; }
    var L = lib(), added = 0, i = 0;
    files = files.filter(function (f) { return IMG.test(f.path); });
    if (!files.length) { App.toast("No image files found.", "err"); return; }
    App.busy("Adding textures…");
    (function next() {
      if (i >= files.length) { setLib(L); App.busy(false); App.toast(added + " texture" + (added === 1 ? "" : "s") + " added to your library", "ok"); done && done(); return; }
      var f = files[i++], name = uniqueName(P.basename(f.path));
      App.busy("Adding textures… " + i + " / " + files.length);
      try { F.copyFileSync ? F.copyFileSync(f.path, P.join(dir(), name)) : F.writeFileSync(P.join(dir(), name), F.readFileSync(f.path)); } catch (e) { next(); return; }
      makeThumb(name, function (thumb, size) {
        var g = groupsFor(f) || [];
        g.forEach(function (gn) { if (L.groups.indexOf(gn) < 0) L.groups.push(gn); });
        L.items.unshift({ id: "t" + Date.now().toString(36) + i, name: f.name || P.basename(name, P.extname(name)), file: name, thumb: thumb, size: size || "", groups: g, source: f.source || "pc", added: Date.now() });
        added++; next();
      });
    })();
  }
  function listFolder(root) {
    var F = fs(), P = path(), out = [];
    (function walk(d, group, depth) {
      var names = []; try { names = F.readdirSync(d); } catch (e) { return; }
      names.forEach(function (n) {
        var p = P.join(d, n), stt; try { stt = F.statSync(p); } catch (e) { return; }
        if (stt.isDirectory()) { if (depth < 3) walk(p, depth === 0 ? n : group, depth + 1); }
        else if (IMG.test(n)) out.push({ path: p, name: n.replace(/\.[^.]+$/, ""), group: group });
      });
    })(root, null, 0);
    return out;
  }
  function filePath(it) { return path().join(dir(), it.file); }
  function thumbUrl(it) { return it.thumb ? App.fileUrl(path().join(dir(), ".thumbs", it.thumb)) : ""; }

  // ---------------------------------------------------------------- web (Poly Haven, CC0, no key)
  function loadWeb(cb) {
    if (web) { cb(); return; }
    if (webLoading) return; webLoading = true;
    ui.grid.innerHTML = '<div class="empty">Loading free textures from Poly Haven…</div>';
    App.httpJson("https://api.polyhaven.com/assets?t=textures", function (err, j) {
      webLoading = false;
      if (err) { ui.grid.innerHTML = ""; ui.empty.className = "empty"; ui.empty.textContent = "Could not reach Poly Haven: " + err.message + ". Check the internet connection."; return; }
      web = Object.keys(j).map(function (id) { var a = j[id]; return { id: id, name: a.name || id, cats: a.categories || [], tags: a.tags || [], thumb: a.thumbnail_url || ("https://cdn.polyhaven.com/asset_img/thumbs/" + id + ".png?width=256&height=256"), dl: a.download_count || 0 }; });
      web.sort(function (a, b) { return b.dl - a.dl; });
      cb();
    });
  }
  function webCats() {
    var c = {}; (web || []).forEach(function (w) { w.cats.forEach(function (x) { c[x] = (c[x] || 0) + 1; }); });
    return Object.keys(c).sort(function (a, b) { return c[b] - c[a]; }).slice(0, 14);
  }
  // the color ("Diffuse") image of a Poly Haven texture
  function webImageUrl(id, cb) {
    App.httpJson("https://api.polyhaven.com/files/" + encodeURIComponent(id), function (err, j) {
      if (err) { cb(err); return; }
      var comp = j.Diffuse || j.diffuse || j.Color || j.diff || null;
      if (!comp) { for (var k2 in j) if (/diff|color|albedo/i.test(k2)) { comp = j[k2]; break; } }
      if (!comp) { cb(new Error("This texture has no color image.")); return; }
      var res = comp["2k"] || comp["1k"] || comp["4k"] || comp[Object.keys(comp)[0]];
      var f = res && (res.jpg || res.png || res[Object.keys(res)[0]]);
      if (!f || !f.url) { cb(new Error("No download link for this texture.")); return; }
      cb(null, f.url);
    });
  }
  function downloadWeb(w, groups, cb) {
    App.busy("Downloading " + w.name + "…");
    webImageUrl(w.id, function (err, url) {
      if (err) { App.busy(false); App.toast(err.message, "err"); return; }
      App.http(url, function (e, r) {
        if (e || r.status !== 200) { App.busy(false); App.toast("Download failed" + (e ? ": " + e.message : " (" + r.status + ")"), "err"); return; }
        var tmp = path().join(App.tempDir(), w.id + (/\.png/i.test(url) ? ".png" : ".jpg"));
        try { fs().writeFileSync(tmp, r.body); } catch (x) { App.busy(false); App.toast("Could not save the file.", "err"); return; }
        App.busy(false);
        importFiles([{ path: tmp, name: w.name, source: "polyhaven" }], function () { return groups; }, function () {
          var L = lib(), it = L.items.filter(function (t) { return t.source === "polyhaven" && t.name === w.name; })[0];
          try { fs().unlinkSync(tmp); } catch (x2) { }
          cb && cb(it);
        });
      });
    });
  }

  // ---------------------------------------------------------------- render
  function renderGroups() {
    var g = ui.groups; g.innerHTML = "";
    if (st.src === "web") {
      ["All"].concat(webCats()).forEach(function (n) {
        var b = App.el("button", "chip" + (st.webCat === n ? " on" : ""), n.charAt(0).toUpperCase() + n.slice(1));
        b.addEventListener("click", function () { st.webCat = n; save(); webLimit = 60; renderGroups(); renderGrid(); });
        g.appendChild(b);
      });
      return;
    }
    var L = lib();
    ["All"].concat(L.groups).forEach(function (n) {
      var count = n === "All" ? L.items.length : L.items.filter(function (t) { return t.groups.indexOf(n) >= 0; }).length;
      var b = App.el("button", "chip" + (st.grp === n ? " on" : "")); b.appendChild(App.el("span", "", n)); b.appendChild(App.el("span", "cnt", String(count)));
      b.addEventListener("click", function () { st.grp = n; save(); renderGroups(); renderGrid(); });
      if (n !== "All") {
        b.addEventListener("contextmenu", function (e) { e.preventDefault(); groupMenu(n, { x: e.clientX, y: e.clientY }); });
        b.addEventListener("dragover", function (e) { e.preventDefault(); b.className = "chip on"; });
        b.addEventListener("dragleave", function () { b.className = "chip" + (st.grp === n ? " on" : ""); });
        b.addEventListener("drop", function (e) { e.preventDefault(); e.stopPropagation(); var id = e.dataTransfer.getData("text/plain"); var L2 = lib(); L2.items.forEach(function (t) { if (t.id === id && t.groups.indexOf(n) < 0) t.groups.push(n); }); setLib(L2); App.toast("Added to " + n, "info"); renderGroups(); });
      }
      g.appendChild(b);
    });
    var add = App.el("button", "chip"); add.style.borderStyle = "dashed"; add.innerHTML = App.icon("plus") + "<span>New group</span>";
    add.addEventListener("click", function () { App.prompt("New group", "For example Paper, Grain, Grunge, Light leaks…", "", "Create", function (n) { var L2 = lib(); if (L2.groups.indexOf(n) < 0) L2.groups.push(n); setLib(L2); st.grp = n; save(); renderGroups(); renderGrid(); }); });
    g.appendChild(add);
  }
  function groupMenu(n, at) {
    App.menu(null, [
      { label: "Rename", icon: "pencil-outline", fn: function () { App.prompt("Rename group", "", n, "Rename", function (v) { var L = lib(); L.groups = L.groups.map(function (x) { return x === n ? v : x; }); L.items.forEach(function (t) { t.groups = t.groups.map(function (x) { return x === n ? v : x; }); }); setLib(L); if (st.grp === n) st.grp = v; save(); renderGroups(); }); } },
      { label: "Delete group (keeps the textures)", icon: "delete-outline", danger: true, fn: function () { App.confirm("Delete “" + n + "”?", "The textures stay in your library (in All).", "Delete", function () { var L = lib(); L.groups = L.groups.filter(function (x) { return x !== n; }); L.items.forEach(function (t) { t.groups = t.groups.filter(function (x) { return x !== n; }); }); setLib(L); if (st.grp === n) st.grp = "All"; save(); renderGroups(); renderGrid(); }); } }
    ], at);
  }
  function cell(img, on, title) {
    var d = App.el("div", "ic sq img" + (on ? " sel" : "")); d.title = title || ""; d.style.background = "var(--s2)"; d.style.overflow = "hidden";
    var i = App.el("div", "in"); i.innerHTML = img ? '<img src="' + img + '" style="width:100%;height:100%;object-fit:cover" alt="">' : App.icon("image-outline"); d.appendChild(i);
    return d;
  }
  function renderGrid() {
    var g = ui.grid; g.innerHTML = ""; ui.empty.className = "empty hidden";
    if (st.src === "web") {
      loadWeb(function () {
        var q = (st.webq || "").toLowerCase().trim();
        var list = web.filter(function (w) { return (st.webCat === "All" || w.cats.indexOf(st.webCat) >= 0) && (!q || (w.name + " " + w.tags.join(" ") + " " + w.cats.join(" ")).toLowerCase().indexOf(q) >= 0); });
        g.innerHTML = "";
        list.slice(0, webLimit).forEach(function (w) {
          var d = cell(w.thumb, webSel === w, w.name + " · Poly Haven (CC0)"); d._w = w;
          g.appendChild(d);
        });
        ui.more.className = "more" + (list.length > webLimit ? "" : " hidden");
        if (!list.length) { ui.empty.className = "empty"; ui.empty.textContent = "No free textures match. Try concrete, wood, fabric, paper, stone…"; }
        if (!webSel && list.length) webSel = list[0];
        $("txMeta").textContent = list.length + " free textures · Poly Haven (CC0)";
        renderSel();
      });
      return;
    }
    ui.more.className = "more hidden";
    var L = lib(), q = (st.q || "").toLowerCase().trim();
    var items = L.items.filter(function (t) { return (st.grp === "All" || t.groups.indexOf(st.grp) >= 0) && (!q || (t.name + " " + t.groups.join(" ")).toLowerCase().indexOf(q) >= 0); });
    items.forEach(function (t) {
      var d = cell(thumbUrl(t), st.sel === t.id, t.name + (t.groups.length ? " · " + t.groups.join(", ") : "")); d._t = t; d.draggable = true;
      d.addEventListener("dragstart", function (e) { e.dataTransfer.setData("text/plain", t.id); });
      g.appendChild(d);
    });
    if (!items.length) { ui.empty.className = "empty"; ui.empty.textContent = L.items.length ? "No textures in this group yet. Right-click a texture > Add to group, or drag it onto a group." : "Your library is empty. Add files or a folder from your PC, or get free textures from the web."; }
    $("txMeta").textContent = L.items.length + " texture" + (L.items.length === 1 ? "" : "s") + " · " + L.groups.length + " groups";
    renderSel();
  }
  function current() { if (st.src === "web") return null; var L = lib(); return L.items.filter(function (t) { return t.id === st.sel; })[0] || null; }
  function renderSel() {
    var h = ui.sel; h.innerHTML = "";
    var t = st.src === "web" ? webSel : current();
    if (!t) { h.appendChild(App.el("div", "muted", "Select a texture.")); return; }
    var big = App.el("div", "ic-big"); big.style.background = "var(--s2)"; big.innerHTML = '<img src="' + (st.src === "web" ? t.thumb : thumbUrl(t)) + '" style="width:64px;height:64px;object-fit:cover" alt="">';
    var top = App.el("div", "ic-hero"), info = App.el("div", "grow");
    info.appendChild(App.el("div", "ic-name", t.name));
    info.appendChild(App.el("div", "muted small", st.src === "web" ? "Poly Haven · free (CC0) · " + t.cats.slice(0, 3).join(", ") : (t.size ? t.size + " · " : "") + (t.groups.length ? t.groups.join(", ") : "No group")));
    top.appendChild(big); top.appendChild(info); h.appendChild(top);
    if (st.src === "web") {
      var r = App.el("div", "row mt"), sv = App.el("button", "btn sm grow"); sv.innerHTML = App.icon("download") + "<span>Save to my library…</span>";
      sv.addEventListener("click", function () { chooseGroup(function (g) { downloadWeb(t, g ? [g] : [], function () { App.toast("Saved to your library" + (g ? " in " + g : ""), "ok"); }); }); });
      r.appendChild(sv); h.appendChild(r);
    }
  }
  function chooseGroup(cb) {
    var L = lib();
    App.modal(function (box, close) {
      box.appendChild(App.el("h4", "", "Save to which group?"));
      var c = App.el("div", "chips");
      L.groups.concat(["No group"]).forEach(function (n) { var b = App.el("button", "chip", n); b.addEventListener("click", function () { close(); cb(n === "No group" ? null : n); }); c.appendChild(b); });
      box.appendChild(c);
      App.buttons(box, [{ label: "New group…", fn: function () { close(); App.prompt("New group", "", "", "Create", function (n) { var L2 = lib(); if (L2.groups.indexOf(n) < 0) L2.groups.push(n); setLib(L2); cb(n); }); } }, { label: "Cancel", fn: close }]);
    });
  }
  function textureMenu(t, at) {
    var L = lib(), items = [{ label: "Apply", icon: "check", fn: function () { st.sel = t.id; save(); apply(); } }, "-"];
    L.groups.forEach(function (n) {
      var on = t.groups.indexOf(n) >= 0;
      items.push({ label: (on ? "✓ " : "") + n, icon: "folder-open-outline", fn: function () { var L2 = lib(); L2.items.forEach(function (x) { if (x.id === t.id) { if (on) x.groups = x.groups.filter(function (y) { return y !== n; }); else x.groups.push(n); } }); setLib(L2); renderGroups(); renderGrid(); } });
    });
    items.push("-");
    items.push({ label: "Rename", icon: "pencil-outline", fn: function () { App.prompt("Rename texture", "", t.name, "Rename", function (v) { var L2 = lib(); L2.items.forEach(function (x) { if (x.id === t.id) x.name = v; }); setLib(L2); renderGrid(); }); } });
    items.push({ label: "Delete from library", icon: "delete-outline", danger: true, fn: function () {
      App.confirm("Delete “" + t.name + "”?", "The copy in your Adlany's textures folder is deleted. Your original file is not touched.", "Delete", function () {
        var L2 = lib(); L2.items = L2.items.filter(function (x) { return x.id !== t.id; }); setLib(L2);
        try { fs().unlinkSync(filePath(t)); } catch (e) { } try { if (t.thumb) fs().unlinkSync(path().join(dir(), ".thumbs", t.thumb)); } catch (e2) { }
        if (st.sel === t.id) st.sel = null; save(); renderGroups(); renderGrid();
      });
    } });
    App.menu(null, items, at);
  }

  // ---------------------------------------------------------------- apply
  function apply() {
    function go(it) {
      if (!it) return;
      App.busy("Applying texture…");
      App.call("applyTexture", [{ path: filePath(it), name: it.name, blend: st.blend, opacity: st.opacity, scale: st.scale, mono: st.mono, clip: st.clip }], function (r) {
        App.busy(false);
        if (!r.ok) { App.toast(r.msg, "err"); return; }
        App.toast("Applied: " + r.name + (r.note ? " · " + r.note : ""), "ok");
      });
    }
    if (st.src === "web") {
      if (!webSel) { App.toast("Select a texture first.", "err"); return; }
      var have = lib().items.filter(function (t) { return t.source === "polyhaven" && t.name === webSel.name; })[0];
      if (have) go(have); else downloadWeb(webSel, ["Web"], go);
      return;
    }
    var t = current(); if (!t) { App.toast("Select a texture first.", "err"); return; }
    go(t);
  }

  // ---------------------------------------------------------------- UI
  App.onReady(function () {
    var root = $("txScroll"), split = App.el("div", "split"), pa = App.el("div", "pa"), pb = App.el("div", "pb");
    split.appendChild(pa); split.appendChild(pb); root.appendChild(split);
    var src = App.el("div", "seg"); src.innerHTML = App.segHTML([["mine", "My textures"], ["web", "Web · free"]]); pa.appendChild(src);
    var s = App.el("div", "search"); s.innerHTML = App.icon("magnify"); ui.search = App.el("input"); ui.search.type = "text"; s.appendChild(ui.search); pa.appendChild(s);
    ui.groups = App.el("div", "chips"); pa.appendChild(ui.groups);
    ui.grid = App.el("div", "ic-grid"); pa.appendChild(ui.grid);
    ui.more = App.el("div", "more hidden"); var mb = App.el("button", "btn sm", "Show more"); ui.more.appendChild(mb); pa.appendChild(ui.more);
    mb.addEventListener("click", function () { webLimit += 60; renderGrid(); });
    ui.empty = App.el("div", "empty hidden"); pa.appendChild(ui.empty);
    ui.addRow = App.el("div", "row");
    var af = App.el("button", "btn sm grow"); af.innerHTML = App.icon("plus") + "<span>Add files</span>";
    var ad = App.el("button", "btn sm grow"); ad.innerHTML = App.icon("folder-open-outline") + "<span>Add a folder</span>";
    ui.addRow.appendChild(af); ui.addRow.appendChild(ad); pa.appendChild(ui.addRow);
    ui.addHint = App.el("div", "muted small", "Adding a folder makes one group per sub-folder. Files are copied into Documents › Adlany's › Textures."); pa.appendChild(ui.addHint);
    af.addEventListener("click", function () {
      App.call("chooseImages", [true], function (r) { if (!r.ok) return; var g = st.grp !== "All" ? [st.grp] : []; importFiles(r.files, function () { return g; }, function () { renderGroups(); renderGrid(); }); });
    });
    ad.addEventListener("click", function () {
      App.call("chooseFolder", ["Choose a folder of textures"], function (r) {
        if (!r.ok) return;
        var files = listFolder(r.path); if (!files.length) { App.toast("No images in that folder.", "err"); return; }
        importFiles(files, function (f) { return f.group ? [f.group] : (st.grp !== "All" ? [st.grp] : []); }, function () { renderGroups(); renderGrid(); });
      });
    });
    // drop files onto the panel
    pa.addEventListener("drop", function (e) {
      if (st.src !== "mine") return;
      var fl = Array.prototype.slice.call(e.dataTransfer.files || []).filter(function (f) { return f.path && IMG.test(f.name); });
      if (!fl.length) return; e.preventDefault();
      var g = st.grp !== "All" ? [st.grp] : [];
      importFiles(fl.map(function (f) { return { path: f.path, name: f.name.replace(/\.[^.]+$/, "") }; }), function () { return g; }, function () { renderGroups(); renderGrid(); });
    });

    ui.sel = App.el("div", "box"); pb.appendChild(ui.sel);
    var ap = App.el("div", "box"); pb.appendChild(ap);
    ap.appendChild(App.el("div", "box-t", "Apply"));
    ap.appendChild(App.select([["overlay", "Overlay"], ["soft-light", "Soft light"], ["multiply", "Multiply"], ["screen", "Screen"], ["hard-light", "Hard light"], ["color-burn", "Color burn"], ["darken", "Darken"], ["lighten", "Lighten"], ["normal", "Normal"]], st.blend, function (v) { st.blend = v; save(); }));
    var sl = App.el("div", "mt"); ap.appendChild(sl);
    App.sliders(sl, [{ key: "opacity", label: "Opacity", min: 1, max: 100, def: 70, unit: "%" }, { key: "scale", label: "Scale", min: 50, max: 400, def: 100, unit: "%" }], st, function (k2, v, final) { if (final) save(); });
    var sw = App.el("div", "col mt");
    sw.appendChild(App.switchEl("Black and white (takes your design's colors)", st.mono, function (v) { st.mono = v; save(); }));
    sw.appendChild(App.switchEl("Clip to the selected layer (off = whole canvas)", st.clip, function (v) { st.clip = v; save(); }));
    ap.appendChild(sw);
    ap.appendChild(App.el("div", "muted small mt", "The texture goes in as its own layer, above your selection, so you can still move it, mask it or change it."));

    function showSrc() {
      var mine = st.src === "mine";
      ui.search.value = mine ? st.q : st.webq; ui.search.placeholder = mine ? "Search my textures" : "Search free textures (concrete, paper, wood…)";
      ui.addRow.className = "row" + (mine ? "" : " hidden"); ui.addHint.className = "muted small" + (mine ? "" : " hidden");
      renderGroups(); renderGrid();
    }
    App.seg(src, st.src, function (v) { st.src = v; save(); showSrc(); });
    var t = null;
    ui.search.addEventListener("input", function () { clearTimeout(t); t = setTimeout(function () { if (st.src === "mine") st.q = ui.search.value; else st.webq = ui.search.value; save(); webLimit = 60; renderGrid(); }, 200); });
    ui.grid.addEventListener("click", function (e) { var d = e.target.closest(".ic"); if (!d) return; if (d._t) { st.sel = d._t.id; save(); } if (d._w) webSel = d._w; var cs = ui.grid.children; for (var i = 0; i < cs.length; i++) cs[i].className = "ic sq img" + (cs[i] === d ? " sel" : ""); renderSel(); });
    ui.grid.addEventListener("dblclick", function (e) { var d = e.target.closest(".ic"); if (!d) return; if (d._t) st.sel = d._t.id; if (d._w) webSel = d._w; apply(); });
    ui.grid.addEventListener("contextmenu", function (e) { var d = e.target.closest(".ic"); if (!d || !d._t) return; e.preventDefault(); textureMenu(d._t, { x: e.clientX, y: e.clientY }); });
    $("txApply").addEventListener("click", apply);
    App.on("tab", function (tb) { if (tb === "textures") showSrc(); });
    App.texturesLib = lib;
  });
})();
