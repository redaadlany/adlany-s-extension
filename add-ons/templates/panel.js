// Templates add-on for Adlany's: save a whole document or just the selected objects as a template,
// then insert it into any document or start a new one from it. Texts and photos can be "fields" you fill each time.
Adlany.register("templates", function (root, App, actions) {
  var TAB = "addon-templates", KEY = "addon.templates";
  var ICONS = {
    "content-save-outline": "M17 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2V7zm2 16H5V5h11.17L19 7.83zm-7-7c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3M6 6h9v4H6z",
    "selection": "M2 4c0-1.11.9-2 2-2h4v2H4v4H2zm20 16c0 1.11-.89 2-2 2h-4v-2h4v-4h2zM4 22a2 2 0 0 1-2-2v-4h2v4h4v2zM22 4v4h-2V4h-4V2h4a2 2 0 0 1 2 2",
    "file-document-plus-outline": "M18 22H6c-1.11 0-2-.89-2-2V4c0-1.11.89-2 2-2h8l6 6v6h-2V9h-5V4H6v16h12zm-5-2v-3h-3v-2h3v-3h2v3h3v2h-3v3z",
    "format-text": "M18.5 4l1.16 4.35-.96.26c-.45-.87-.91-1.74-1.44-2.18C16.73 6 16.11 6 15.5 6H13v10.5c0 .5 0 1 .33 1.25.34.25 1 .25 1.67.25v1H9v-1c.67 0 1.33 0 1.67-.25.33-.25.33-.75.33-1.25V6H8.5c-.61 0-1.23 0-1.76.43-.53.44-.99 1.31-1.44 2.18l-.96-.26L5.5 4z"
  };
  window.ADL_UI_ICONS = window.ADL_UI_ICONS || {}; for (var ik in ICONS) if (!window.ADL_UI_ICONS[ik]) window.ADL_UI_ICONS[ik] = ICONS[ik];

  // ---------------------------------------------------------------- bridge to host.jsx
  var cep = window.__adobe_cep__, q = [], busyCall = false, hostOk = false;
  function addonDir() { for (var i = 0; i < App.addons.length; i++) if (App.addons[i].id === "templates") return App.addons[i].dir; return ""; }
  function call(fn, args, cb) { q.push([fn, args, cb]); if (!busyCall) nextCall(); }
  function nextCall() {
    var j = q.shift(); if (!j) { busyCall = false; return; } busyCall = true;
    if (!cep) { setTimeout(function () { j[2] && j[2]({ ok: false, msg: "Open this panel inside Photoshop or Illustrator." }); nextCall(); }, 0); return; }
    function run() {
      cep.evalScript("(function(){try{return ADLTPL." + j[0] + "(" + j[1].map(App.jsString).join(",") + ")}catch(e){return 'ERR:'+(e.message||e)}})()", function (res) {
        var out; if (/^ERR:/.test(res)) out = { ok: false, msg: String(res).slice(4) }; else { try { out = JSON.parse(res); } catch (e) { out = { ok: false, msg: String(res) }; } }
        try { j[2] && j[2](out); } finally { nextCall(); }
      });
    }
    if (hostOk) { run(); return; }
    cep.evalScript("typeof ADLTPL==='object'&&ADLTPL.v===3?'object':'no'", function (t) {
      if (t === "object") { hostOk = true; run(); return; }
      var p = (addonDir() + "/host.jsx").replace(/\\/g, "/");
      cep.evalScript("try{$.evalFile(new File(" + App.jsString(p) + "));typeof ADLTPL}catch(e){'ERR:'+e.message}", function (t2) { hostOk = t2 === "object"; run(); });
    });
  }
  function slash(p) { return String(p).replace(/\\/g, "/"); }

  // ---------------------------------------------------------------- data
  var DEF = { grp: "All", q: "", sel: null, fit: true, groups: ["Social media", "Print", "Elements"], items: [] };
  var st = App.get(KEY, null) || JSON.parse(JSON.stringify(DEF));
  for (var dk in DEF) if (!st.hasOwnProperty(dk)) st[dk] = JSON.parse(JSON.stringify(DEF[dk]));
  function save() { App.set(KEY, st); }
  var fs = App.node("fs"), P = App.node("path");
  var HOST = App.host === "ai" ? "ai" : "ps";
  function dir() { return App.userDir("Templates"); }
  function thumbDir() { var d = P.join(dir(), ".thumbs"); try { if (!fs.existsSync(d)) fs.mkdirSync(d); } catch (e) { } return d; }
  function item(id) { for (var i = 0; i < st.items.length; i++) if (st.items[i].id === id) return st.items[i]; return null; }
  function mine() { return st.items; }
  var APPNAME = { ps: "Photoshop", ai: "Illustrator" };
  function thumbUrl(t) { if (!t.thumb) return ""; var p = P.join(thumbDir(), t.thumb), d = App.dataUrlOf(p); return d ? d : App.fileUrl(p) + "?v=" + (t.v || 0); }
  function size(t) { return HOST === "ai" ? Math.round(t.w * 25.4 / 72) + " × " + Math.round(t.h * 25.4 / 72) + " mm" : Math.round(t.w) + " × " + Math.round(t.h) + " px"; }

  // ---------------------------------------------------------------- UI
  var ui = {};
  function render() {
    root.innerHTML = ""; actions.innerHTML = "";
    var s = App.el("div", "search"); s.innerHTML = App.icon("magnify"); var inp = App.el("input"); inp.type = "text"; inp.placeholder = "Search my templates"; inp.value = st.q; s.appendChild(inp); root.appendChild(s);
    var tq = null; inp.addEventListener("input", function () { clearTimeout(tq); tq = setTimeout(function () { st.q = inp.value; save(); drawGrid(); }, 200); });
    var chips = App.el("div", "chips"); root.appendChild(chips);
    ["All"].concat(st.groups).forEach(function (n) {
      var cnt = n === "All" ? mine().length : mine().filter(function (t) { return t.groups.indexOf(n) >= 0; }).length;
      var b = App.el("button", "chip" + (st.grp === n ? " on" : "")); b.appendChild(App.el("span", "", n)); b.appendChild(App.el("span", "cnt", " " + cnt));
      b.addEventListener("click", function () { st.grp = n; save(); render(); });
      if (n !== "All") {
        b.addEventListener("dragover", function (e) { e.preventDefault(); });
        b.addEventListener("drop", function (e) { e.preventDefault(); var t = item(e.dataTransfer.getData("text/plain")); if (t && t.groups.indexOf(n) < 0) { t.groups.push(n); save(); App.toast("Added to " + n, "info"); render(); } });
        b.addEventListener("contextmenu", function (e) {
          e.preventDefault();
          App.menu(null, [
            { label: "Rename", icon: "pencil-outline", fn: function () { App.prompt("Rename group", "", n, "Rename", function (v) { st.groups = st.groups.map(function (x) { return x === n ? v : x; }); st.items.forEach(function (t) { t.groups = t.groups.map(function (x) { return x === n ? v : x; }); }); if (st.grp === n) st.grp = v; save(); render(); }); } },
            { label: "Delete group (keeps the templates)", icon: "delete-outline", danger: true, fn: function () { st.groups = st.groups.filter(function (x) { return x !== n; }); st.items.forEach(function (t) { t.groups = t.groups.filter(function (x) { return x !== n; }); }); if (st.grp === n) st.grp = "All"; save(); render(); } }
          ], { x: e.clientX, y: e.clientY });
        });
      }
      chips.appendChild(b);
    });
    var ng = App.el("button", "chip"); ng.style.borderStyle = "dashed"; ng.innerHTML = App.icon("plus") + "<span>New group</span>";
    ng.addEventListener("click", function () { App.prompt("New group", "For example Instagram, Certificates, Flyers, Elements…", "", "Create", function (v) { if (st.groups.indexOf(v) < 0) st.groups.push(v); st.grp = v; save(); render(); }); });
    chips.appendChild(ng);
    ui.grid = App.el("div", "tp-grid"); root.appendChild(ui.grid);
    ui.empty = App.el("div", "empty hidden"); root.appendChild(ui.empty);
    ui.sel = App.el("div", ""); root.appendChild(ui.sel);
    drawGrid(); drawSel();

    var ins = App.el("button", "btn"); ins.textContent = "Insert"; ins.title = "Put the template in the open document";
    ins.addEventListener("click", function () { useTpl("insert"); });
    var nw = App.el("button", "btn primary grow"); nw.innerHTML = App.icon("file-document-plus-outline") + "<span>New from template</span>";
    nw.addEventListener("click", function () { useTpl("new"); });
    actions.appendChild(ins); actions.appendChild(nw);
  }
  function filtered() {
    var qq = (st.q || "").toLowerCase().trim();
    return mine().filter(function (t) { return (st.grp === "All" || t.groups.indexOf(st.grp) >= 0) && (!qq || (t.name + " " + t.groups.join(" ")).toLowerCase().indexOf(qq) >= 0); });
  }
  function drawGrid() {
    var g = ui.grid; g.innerHTML = "";
    var add = App.el("div", "tp-card tp-add"), ab = App.el("div", "tp-th"); ab.innerHTML = App.icon("content-save-outline") + '<span class="small">Save as template</span>'; add.appendChild(ab);
    add.addEventListener("click", function () { saveDialog(null); });
    g.appendChild(add);
    var list = filtered();
    list.forEach(function (t) {
      var cd = App.el("div", "tp-card" + (t.id === st.sel ? " on" : "")), th = App.el("div", "tp-th" + (t.kind === "sel" ? " sel" : "")), u = thumbUrl(t);
      th.innerHTML = u ? '<img src="' + u + '" alt="">' : App.icon("image-outline");
      if (t.kind === "sel") th.appendChild(App.el("span", "tp-badge", "Objects"));
      if (t.host !== HOST) th.appendChild(App.el("span", "tp-app " + t.host, t.host === "ai" ? "Ai" : "Ps"));
      cd.appendChild(th); cd.appendChild(App.el("div", "tp-name", t.name));
      var on = (t.fields || []).filter(function (f) { return f.on; }).length;
      cd.appendChild(App.el("div", "tp-meta", size(t) + (on ? " · " + on + " field" + (on === 1 ? "" : "s") : "")));
      cd.draggable = true; cd.addEventListener("dragstart", function (e) { e.dataTransfer.setData("text/plain", t.id); });
      cd.addEventListener("click", function () { st.sel = t.id; save(); drawGrid(); drawSel(); });
      cd.addEventListener("dblclick", function () { st.sel = t.id; useTpl(t.kind === "sel" || t.host !== HOST ? "insert" : "new"); });
      cd.addEventListener("contextmenu", function (e) { e.preventDefault(); itemMenu(t, { x: e.clientX, y: e.clientY }); });
      g.appendChild(cd);
    });
    ui.empty.className = "empty" + (mine().length ? " hidden" : "");
    ui.empty.textContent = "No templates yet. Make your design, then Save as template: the whole document, or only the selected objects.";
  }
  function drawSel() {
    var box = ui.sel; box.innerHTML = "";
    var t = item(st.sel); if (!t) return;
    var b = App.el("div", "box"); box.appendChild(b);
    var h = App.el("div", "box-t"); h.appendChild(App.el("span", "grow", t.name)); b.appendChild(h);
    b.appendChild(App.el("div", "muted small", (t.kind === "sel" ? "Objects · " : "Whole document · ") + size(t) + (t.groups.length ? " · " + t.groups.join(", ") : "")));
    if (t.host !== HOST) b.appendChild(App.el("div", "small mt", "Made in " + APPNAME[t.host] + ". Here, Insert puts it in as " + (HOST === "ps" ? "a vector smart object (double-click it to edit in Illustrator)." : "an embedded picture.") + " To edit it or fill its fields, use it in " + APPNAME[t.host] + "."));
    var fr = App.el("div", "row mt"); fr.appendChild(App.el("span", "grow", "Insert: fit to the document size"));
    fr.appendChild(App.switchEl("", !!st.fit, function (v) { st.fit = v; save(); })); b.appendChild(fr);
    b.appendChild(App.el("div", "muted small", (t.kind === "sel" && t.host === "ai") || t.host !== HOST ? "Off = same size, in the middle of the page." : "Off = same size and place as when you saved it."));
    b.appendChild(App.el("div", "muted small mt", "Double-click = " + (t.kind === "sel" ? "insert" : "new document") + " · right-click for more"));
  }
  function itemMenu(t, at) {
    var items = [
      { label: "New from template", icon: "file-document-plus-outline", fn: function () { st.sel = t.id; useTpl("new"); } },
      { label: "Insert in the open document", icon: "plus", fn: function () { st.sel = t.id; useTpl("insert"); } },
      "-",
      { label: "Update with the current " + (t.kind === "sel" ? "selection" : "document"), icon: "refresh", fn: function () { if (t.host !== HOST) { App.toast("Update it in " + APPNAME[t.host] + ".", "info"); return; } App.confirm("Update “" + t.name + "”?", "The template is replaced by your current " + (t.kind === "sel" ? "selected objects" : "document") + ".", "Update", function () { saveDialog(t); }); } },
      { label: "Make the preview again", icon: "image-outline", fn: function () { remakeThumb(t); } },
      { label: "Fields…", icon: "format-text", fn: function () { fieldsDialog(t, null); } },
      { label: "Rename", icon: "pencil-outline", fn: function () { App.prompt("Rename template", "", t.name, "Rename", function (v) { t.name = v; save(); render(); }); } },
      { label: "Duplicate", icon: "content-save-outline", fn: function () { var id = newId(), c = JSON.parse(JSON.stringify(t)); try { var ext = P.extname(t.file); fs.writeFileSync(P.join(dir(), id + ext), fs.readFileSync(t.file)); c.file = P.join(dir(), id + ext); if (t.thumb) { fs.writeFileSync(P.join(thumbDir(), id + ".png"), fs.readFileSync(P.join(thumbDir(), t.thumb))); c.thumb = id + ".png"; } } catch (e) { App.toast("Could not copy the file.", "err"); return; } c.id = id; c.name += " copy"; st.items.unshift(c); st.sel = id; save(); render(); } },
      "-"
    ];
    st.groups.forEach(function (n) { var on = t.groups.indexOf(n) >= 0; items.push({ label: (on ? "✓ " : "") + n, icon: "folder-open-outline", fn: function () { if (on) t.groups = t.groups.filter(function (x) { return x !== n; }); else t.groups.push(n); save(); render(); } }); });
    items.push("-");
    items.push({ label: "Delete", icon: "delete-outline", danger: true, fn: function () { App.confirm("Delete “" + t.name + "”?", "The saved template file is deleted. Your own documents are not touched.", "Delete", function () { st.items = st.items.filter(function (x) { return x.id !== t.id; }); try { fs.unlinkSync(t.file); } catch (e) { } try { if (t.thumb) fs.unlinkSync(P.join(thumbDir(), t.thumb)); } catch (e2) { } if (st.sel === t.id) st.sel = null; save(); render(); }); } });
    App.menu(null, items, at);
  }
  function remakeThumb(t) {
    if (t.host !== HOST) { App.toast("Do it in " + APPNAME[t.host] + ".", "info"); return; }
    App.busy("Making the preview…");
    call("thumb", [slash(t.file), slash(P.join(thumbDir(), t.id + ".png")), t.kind], function (r) { App.busy(false); if (!r.ok) { App.toast(r.msg, "err"); return; } t.thumb = t.id + ".png"; t.v = Date.now(); save(); render(); });
  }
  function newId() { return "t" + Date.now().toString(36) + Math.floor(Math.random() * 1000); }

  // ---------------------------------------------------------------- save
  function saveDialog(update) {
    var d = dir(); if (!d) { App.toast("Templates need file access (2020 or newer).", "err"); return; }
    call("info", [], function (inf) {
      if (!inf.ok) { App.toast(inf.msg, "err"); return; }
      if (!inf.doc) { App.toast("Open the document you want to save first.", "err"); return; }
      if (update) { doSave(update.kind, update.name, update.groups, update); return; }
      App.modal(function (box, close) {
        box.appendChild(App.el("h4", "", "Save as template"));
        var kind = inf.sel > 0 ? "sel" : "doc";
        var kd = App.el("div", "seg"); kd.innerHTML = App.segHTML([["sel", "Selected objects"], ["doc", "Whole document"]]); box.appendChild(kd);
        var hint = App.el("div", "muted small mt"); box.appendChild(hint);
        function hintTxt() { hint.textContent = kind === "sel" ? (inf.sel ? inf.sel + " " + (HOST === "ai" ? "object" : "layer") + (inf.sel === 1 ? "" : "s") + " selected. Only these are saved." : (HOST === "ai" ? "Select the objects first (Ctrl+A for all)." : "Select the layers first (Ctrl+click them in the Layers panel).")) : "Everything in “" + inf.name + "” is saved, with its size."; }
        App.seg(kd, kind, function (v) { kind = v; hintTxt(); }); hintTxt();
        var nm = App.el("input", "field mt"); nm.type = "text"; nm.placeholder = "Template name"; nm.value = String(inf.name || "").replace(/\.[^.]+$/, ""); box.appendChild(nm);
        box.appendChild(App.el("div", "muted small mt", "Group"));
        var g = st.grp !== "All" ? st.grp : "", gr = App.el("div", "chips");
        [""].concat(st.groups).forEach(function (n) { var b = App.el("button", "chip" + (g === n ? " on" : ""), n || "No group"); b.addEventListener("click", function () { g = n; var all = gr.querySelectorAll(".chip"); for (var i = 0; i < all.length; i++) all[i].className = "chip"; b.className = "chip on"; }); gr.appendChild(b); });
        box.appendChild(gr);
        App.buttons(box, [{ label: "Save", primary: true, fn: function () { if (kind === "sel" && !inf.sel) { App.toast(HOST === "ai" ? "Select the objects first." : "Select the layers first.", "err"); return; } close(); doSave(kind, nm.value.trim() || "Template", g ? [g] : [], null); } }, { label: "Cancel", fn: close }]);
        setTimeout(function () { nm.focus(); nm.select(); }, 30);
      });
    });
  }
  function doSave(kind, name, groups, update) {
    var id = update ? update.id : newId(), ext = HOST === "ai" ? ".ai" : ".psd", file = update ? update.file : P.join(dir(), id + ext), thumb = id + ".png";
    App.busy("Saving the template…");
    call("save", [slash(file), slash(P.join(thumbDir(), thumb)), kind], function (r) {
      App.busy(false);
      if (!r.ok) { App.toast(r.msg, "err"); return; }
      var t = update || { id: id, host: HOST, file: file, created: Date.now() };
      var old = {}; (t.fields || []).forEach(function (f) { old[f.key] = f; });
      t.name = name; t.kind = kind; t.groups = groups; t.thumb = thumb; t.w = r.w; t.h = r.h; t.v = Date.now();
      t.fields = (r.fields || []).map(function (f) { var o = old[f.key]; return { key: f.key, type: f.type, label: o ? o.label : f.label, value: f.value || "", on: o ? o.on : f.type === "image" }; });
      if (!update) st.items.unshift(t);
      st.sel = t.id; save(); render();
      if (t.fields.length && !update) fieldsDialog(t, function () { App.toast("Template saved", "ok"); });
      else App.toast((update ? "Template updated" : "Template saved") + (r.thumbOk === false ? " (no preview: right-click › Make the preview again)" : ""), r.thumbOk === false ? "info" : "ok");
    });
  }
  // choose which texts / photos change each time
  function fieldsDialog(t, after) {
    App.modal(function (box, close) {
      box.appendChild(App.el("h4", "", "Fields"));
      if (!t.fields || !t.fields.length) { box.appendChild(App.el("div", "muted", "No texts or " + (HOST === "ai" ? "placed images" : "smart objects") + " in this template.")); App.buttons(box, [{ label: "Close", fn: function () { close(); after && after(); } }]); return; }
      box.appendChild(App.el("div", "muted small", "Switch on the texts and photos you change each time. You fill them in before the template opens." + (HOST === "ps" ? " Photos must be smart objects." : "")));
      var lst = App.el("div", "tp-fields mt"); box.appendChild(lst);
      t.fields.forEach(function (f) {
        var r = App.el("div", "tp-frow"); r.innerHTML = App.icon(f.type === "text" ? "format-text" : "image-outline");
        var lb = App.el("input", "field grow"); lb.type = "text"; lb.value = f.label; lb.title = "Name of the field"; lb.addEventListener("change", function () { f.label = lb.value || f.label; });
        r.appendChild(lb); r.appendChild(App.switchEl("", !!f.on, function (v) { f.on = v; }));
        lst.appendChild(r);
      });
      App.buttons(box, [{ label: "Save", primary: true, fn: function () { save(); close(); render(); after && after(); } }]);
    });
  }

  // ---------------------------------------------------------------- use
  function useTpl(mode) {
    var t = item(st.sel); if (!t) { App.toast("Choose a template first.", "err"); return; }
    if (!fs.existsSync(t.file)) { App.toast("The template file is missing. Save it again.", "err"); return; }
    if (t.host !== HOST) {
      if (mode === "new") { App.toast("“" + t.name + "” was made in " + APPNAME[t.host] + ": open it there, or use Insert here.", "info"); return; }
      App.busy("Inserting…");
      call("placeOther", [slash(t.file), !!st.fit], function (r) { App.busy(false); if (!r.ok) { App.toast(r.msg, "err"); return; } t.used = Date.now(); save(); App.toast("Inserted in " + r.name, "ok"); });
      return;
    }
    var fields = (t.fields || []).filter(function (f) { return f.on; });
    function go(vals) {
      App.busy(mode === "insert" ? "Inserting…" : "Opening the template…");
      call("use", [slash(t.file), mode, !!st.fit, vals, t.kind], function (r) {
        App.busy(false);
        if (!r.ok) { App.toast(r.msg, "err"); return; }
        t.used = Date.now(); save();
        App.toast(mode === "insert" ? "Inserted in " + r.name : "New document: " + r.name, "ok");
      });
    }
    if (!fields.length) { go([]); return; }
    App.modal(function (box, close) {
      box.appendChild(App.el("h4", "", (mode === "insert" ? "Insert “" : "New “") + t.name + "”"));
      var vals = fields.map(function (f) { return { key: f.key, type: f.type, value: "" }; });
      fields.forEach(function (f, i) {
        box.appendChild(App.el("div", "muted small mt", f.label));
        if (f.type === "text") {
          var multi = String(f.value || "").length > 40 || /[\r\n]/.test(f.value || ""), inp = App.el(multi ? "textarea" : "input", "field"); if (!multi) inp.type = "text"; else inp.rows = 3;
          inp.value = String(f.value || "").replace(/\r/g, "\n"); inp.addEventListener("input", function () { vals[i].value = inp.value.replace(/\n/g, "\r"); });
          box.appendChild(inp);
        } else {
          var row = App.el("div", "tp-pick"); row.innerHTML = App.icon("image-outline"); var nm = App.el("span", "grow muted", "Keep the same photo"), ch = App.el("button", "btn xs", "Choose…");
          row.appendChild(nm); row.appendChild(ch); box.appendChild(row);
          ch.addEventListener("click", function () { call("openFiles", ["Choose a photo for " + f.label], function (r) { if (r.ok && r.path) { vals[i].value = slash(r.path); nm.textContent = P.basename(r.path); nm.className = "grow"; } }); });
        }
      });
      App.buttons(box, [{ label: mode === "insert" ? "Insert" : "Create", primary: true, fn: function () { close(); go(vals); } }, { label: "Cancel", fn: close }]);
    });
  }

  App.on("tab", function (tb) { if (tb !== TAB) return; if (App.syncNow) App.syncNow(); var n = App.get(KEY, null); if (n) { st = n; for (var k in DEF) if (!st.hasOwnProperty(k)) st[k] = JSON.parse(JSON.stringify(DEF[k])); } render(); });
  // a template saved in the other app shows up here right away
  App.on("dataChanged", function (keys) { if (keys.indexOf(KEY) < 0) return; var n = App.get(KEY, null); if (n) { st = n; for (var k in DEF) if (!st.hasOwnProperty(k)) st[k] = JSON.parse(JSON.stringify(DEF[k])); } if (!document.querySelector("#modal.on")) render(); });
  render();
});
