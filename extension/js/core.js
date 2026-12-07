// Adlany's — core: host bridge, storage, UI helpers, navigation.
var App = (function () {
  var cep = window.__adobe_cep__;
  var App = { inHost: !!cep, tab: "icons", version: "1.3.0", host: "ps" };
  try { var env = JSON.parse(cep.getHostEnvironment()); if (env && /ILST/.test(env.appName)) App.host = "ai"; else if (env && /AEFT/.test(env.appName)) App.host = "ae"; } catch (e0) { }
  App.appName = function () { return { ai: "Illustrator", ae: "After Effects" }[App.host] || "Photoshop"; };
  // which built-in tabs each app shows (add-ons choose with "hosts" in addon.json)
  App.hostTabs = { ae: ["anchor", "settings"] };
  App.tabFor = function (id) { var l = App.hostTabs[App.host]; return l ? l.indexOf(id) >= 0 : id !== "anchor"; };
  App.firstTab = function () { return App.host === "ae" ? "anchor" : "icons"; };
  // dropping a file anywhere must not open it inside the panel
  document.addEventListener("dragover", function (e) { e.preventDefault(); });
  document.addEventListener("drop", function (e) { e.preventDefault(); });
  App.$ = function (id) { return document.getElementById(id); };
  App.el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; };
  App.icon = function (name, cls) {
    var d = (window.ADL_UI_ICONS || {})[name] || "";
    return '<svg class="i ' + (cls || "") + '" viewBox="0 0 24 24"><path d="' + d + '"/></svg>';
  };
  App.clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  App.pad2 = function (n) { n = String(n); return n.length < 2 ? "0" + n : n; };
  App.hasArabic = function (s) { return /[֐-ࣿיִ-ﻼ]/.test(String(s || "")); };

  // ---------------------------------------------------------------- storage
  // Everything the user saves lives in one JSON file shared by Photoshop and Illustrator.
  // Each app only writes the keys it changed (so it never erases what the other app saved),
  // and it watches the file: a change made in the other app shows up here (the panel reloads
  // itself when you are not using it).
  var data = {};
  try { data = JSON.parse(localStorage.getItem("adlanys.data") || "{}") || {}; } catch (e) { data = {}; }
  var saveTimer = null, dirty = {}, dataPath = "", lastJson = "", NOSYNC = { _v: 1, tab: 1 };
  App.get = function (k, def) { return data.hasOwnProperty(k) && data[k] !== null && data[k] !== undefined ? App.clone(data[k]) : def; };
  App.set = function (k, v) {
    data[k] = v; if (!NOSYNC[k]) dirty[k] = true;
    try { localStorage.setItem("adlanys.data", JSON.stringify(data)); } catch (e) { }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 400);
  };
  App.allData = function () { return App.clone(data); };
  App.replaceData = function (d) { for (var k in data) dirty[k] = true; data = d || {}; for (var k2 in data) dirty[k2] = true; App.set("_v", 1); };
  function readFileJson() {
    var fs = App.node("fs"); if (!fs || !dataPath) return null;
    try { var t = fs.readFileSync(dataPath, "utf8"); return { text: t, obj: t ? JSON.parse(t) : {} }; } catch (e) { return null; }
  }
  function flush() {
    var keys = Object.keys(dirty); if (!keys.length) return;
    var fs = App.node("fs"), path = App.node("path");
    if (fs && dataPath) {
      try {
        var cur = readFileJson(), base = cur && cur.obj && typeof cur.obj === "object" ? cur.obj : {};
        keys.forEach(function (k) { if (data.hasOwnProperty(k) && data[k] !== undefined) base[k] = data[k]; else delete base[k]; });
        var text = JSON.stringify(base), tmp = dataPath + ".tmp";
        if (cur && cur.text && Math.random() < 0.2) { try { fs.writeFileSync(path.join(path.dirname(dataPath), "adlanys-data.backup.json"), cur.text); } catch (e0) { } }
        fs.writeFileSync(tmp, text); try { fs.renameSync(tmp, dataPath); } catch (e1) { fs.writeFileSync(dataPath, text); try { fs.unlinkSync(tmp); } catch (e2) { } }
        lastJson = text; dirty = {}; return;
      } catch (e) { /* fall back to the host below */ }
    }
    if (App.inHost) { dirty = {}; App.call("dataWrite", [JSON.stringify(data)]); }
  }
  // a change from the other app: take the keys this panel didn't change itself
  var pendingReload = false;
  function checkExternal() {
    var cur = readFileJson(); if (!cur || !cur.text || cur.text === lastJson) return;
    lastJson = cur.text;
    var changed = [];
    for (var k in cur.obj) if (!dirty[k] && !NOSYNC[k] && JSON.stringify(cur.obj[k]) !== JSON.stringify(data[k])) { data[k] = cur.obj[k]; changed.push(k); }
    for (var k2 in data) if (!cur.obj.hasOwnProperty(k2) && !dirty[k2] && !NOSYNC[k2]) { delete data[k2]; changed.push(k2); }
    if (!changed.length) return;
    try { localStorage.setItem("adlanys.data", JSON.stringify(data)); } catch (e) { }
    App.emit("dataChanged", changed);
    pendingReload = true; reloadWhenIdle();
  }
  function reloadWhenIdle() {
    if (!pendingReload) return;
    var busy = document.querySelector(".busy.on, .modal-bg.on, #modal.on");
    if (document.hasFocus() || busy) return; // you are working in this panel: wait until you leave it
    try { sessionStorage.setItem("adlanys.scroll", "1"); } catch (e) { }
    location.reload();
  }
  window.addEventListener("blur", function () { setTimeout(reloadWhenIdle, 300); });
  // coming back to this panel: if the other app saved something meanwhile, refresh right away
  var lastCheck = 0;
  function onEnter() {
    if (Date.now() - lastCheck < 800) return; lastCheck = Date.now();
    checkExternal();
    if (pendingReload && !document.querySelector(".busy.on, #modal.on")) { try { sessionStorage.setItem("adlanys.scroll", "1"); } catch (e) { } location.reload(); }
  }
  window.addEventListener("focus", onEnter);
  document.addEventListener("mouseenter", onEnter);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) onEnter(); });
  App.syncNow = onEnter;
  function watchData() {
    var fs = App.node("fs"); if (!fs || !dataPath) return;
    try { fs.watchFile(dataPath, { interval: 1200 }, function () { checkExternal(); }); } catch (e) { }
    setInterval(reloadWhenIdle, 3000);
  }
  window.addEventListener("beforeunload", function () { clearTimeout(saveTimer); flush(); });
  function loadDataFile(cb) {
    if (!App.inHost) { cb(); return; }
    App.call("dataRead", [], function (r) {
      if (r.ok && r.data) { try { var d = JSON.parse(r.data); if (d && typeof d === "object") { var t = data.tab; data = d; if (t) data.tab = t; } } catch (e) { } }
      if (r.ok && r.path) { dataPath = r.path; lastJson = r.data || ""; watchData(); }
      try { localStorage.setItem("adlanys.data", JSON.stringify(data)); } catch (e2) { }
      cb();
    });
  }

  // ---------------------------------------------------------------- events
  var handlers = {};
  App.on = function (e, fn) { (handlers[e] = handlers[e] || []).push(fn); };
  App.emit = function (e, d) { (handlers[e] || []).forEach(function (fn) { try { fn(d); } catch (err) { console.error(err); } }); };

  // ---------------------------------------------------------------- host bridge (one call at a time)
  App.jsString = function (s) {
    var LS = String.fromCharCode(0x2028), PS = String.fromCharCode(0x2029);
    return JSON.stringify(s).split(LS).join("\\u2028").split(PS).join("\\u2029");
  };
  var queue = [], running = false;
  App.call = function (fn, args, cb) { queue.push({ fn: fn, args: args || [], cb: cb }); if (!running) next(); };
  function next() {
    var job = queue.shift();
    if (!job) { running = false; return; }
    running = true;
    if (!cep) { setTimeout(function () { try { job.cb && job.cb({ ok: false, msg: "Open this panel inside Photoshop, Illustrator or After Effects." }); } finally { next(); } }, 0); return; }
    ensureHost(function (loadErr) {
      if (loadErr) { try { job.cb && job.cb({ ok: false, msg: loadErr }); } finally { next(); } return; }
      var code = NS() + "." + job.fn + "(" + job.args.map(App.jsString).join(",") + ")";
      cep.evalScript("(function(){try{return " + code + "}catch(e){return 'ERR:'+(e.line||'')+':'+(e.message||e)}})()", function (res) {
        var out;
        var m = /^ERR:(\d*):([\s\S]*)$/.exec(String(res));
        if (m && /is undefined/.test(m[2]) && !job.retried) { job.retried = true; hostReady = false; queue.unshift(job); next(); return; }
        if (m) out = { ok: false, msg: m[2] + " (" + job.fn + (m[1] ? ", line " + m[1] : "") + ")" };
        else try { out = JSON.parse(res); } catch (e) { out = { ok: false, msg: res === "EvalScript error." ? "Script error in " + App.appName() + " (" + job.fn + ")." : String(res) }; }
        try { job.cb && job.cb(out); } finally { next(); }
      });
    });
  }
  // make sure Adlany's host script is loaded (load it again from the extension folder if needed)
  var hostReady = false;
  function NS() { return App.host === "ae" ? "ADLAE" : "ADL"; }
  function extDir() {
    try {
      var p = decodeURI(cep.getSystemPath("extension"));
      p = /^file:\/\/\/[A-Za-z]:/.test(p) ? p.replace("file:///", "") : p.replace("file://", "");
      return p.replace(/\\/g, "/");
    } catch (e) { return ""; }
  }
  function ensureHost(cb) {
    if (hostReady) { cb(null); return; }
    // each app has its own script: After Effects uses its own global (ADLAE), loaded directly
    var ns = NS(), probe = App.host === "ae" ? "anchorSet" : "docInfo";
    var test = "(typeof " + ns + "==='object'&&" + ns + "&&typeof " + ns + "." + probe + "==='function')";
    cep.evalScript(test + "?'ready':'no'", function (r) {
      if (r === "ready") { hostReady = true; cb(null); return; }
      var dir = extDir() + "/jsx";
      var load = App.host === "ae"
        ? "var ADL_DIR=" + App.jsString(dir) + ";var ADL_LOAD_ERROR='';try{$.evalFile(new File(ADL_DIR+'/common.jsx'));$.evalFile(new File(ADL_DIR+'/ae.jsx'))}catch(e){ADL_LOAD_ERROR=String(e.message||e)+(e.line?' (line '+e.line+')':'')};"
        : "var ADL_DIR=" + App.jsString(dir) + ";try{$.evalFile(new File(ADL_DIR+'/host.jsx'))}catch(e){ADL_LOAD_ERROR=String(e.message||e)};";
      cep.evalScript(load + test + "?'ready':('ERR '+(ADL_LOAD_ERROR||'wrong script loaded'))", function (r2) {
        if (r2 === "ready") { hostReady = true; cb(null); return; }
        cb("Adlany's could not start in " + App.appName() + ": " + String(r2).replace(/^ERR /, "") + " — folder: " + dir);
      });
    });
  }

  // ---------------------------------------------------------------- files (CEP native fs + Node when available)
  var nodeReq = null;
  try { nodeReq = window.require || (window.cep_node && window.cep_node.require) || null; } catch (e) { nodeReq = null; }
  App.node = function (m) { try { return nodeReq ? nodeReq(m) : null; } catch (e) { return null; } };
  App.tempDir = function () {
    var os = App.node("os"), path = App.node("path");
    var base = os ? os.tmpdir() : "";
    if (!base) return "";
    var d = path.join(base, "adlanys");
    try { var fs = App.node("fs"); if (!fs.existsSync(d)) fs.mkdirSync(d); } catch (e) { }
    return d;
  };
  App.joinPath = function (a, b) { var p = App.node("path"); return p ? p.join(a, b) : a + "/" + b; };
  App.writeBase64 = function (file, b64) {
    try { if (window.cep && window.cep.fs) return window.cep.fs.writeFile(file, b64, window.cep.encoding.Base64).err === 0; } catch (e) { }
    try { App.node("fs").writeFileSync(file, Buffer.from(b64, "base64")); return true; } catch (e2) { return false; }
  };
  App.readBase64 = function (file) {
    try { if (window.cep && window.cep.fs) { var r = window.cep.fs.readFile(file, window.cep.encoding.Base64); if (r.err === 0) return r.data; } } catch (e) { }
    try { return App.node("fs").readFileSync(file).toString("base64"); } catch (e2) { return null; }
  };
  App.dataUrlOf = function (file) {
    var b = App.readBase64(file); if (!b) return null;
    var ext = (String(file).match(/\.([a-z0-9]+)$/i) || [0, "png"])[1].toLowerCase();
    var mime = ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ext === "svg" ? "image/svg+xml" : ext === "webp" ? "image/webp" : ext === "gif" ? "image/gif" : "image/png";
    return "data:" + mime + ";base64," + b;
  };

  // web requests through Node (no browser CORS limits). cb(err, {status, type, body: Buffer})
  App.http = function (url, opts, cb, hops) {
    if (typeof opts === "function") { cb = opts; opts = {}; }
    var https = App.node(/^http:/.test(url) ? "http" : "https"), U = App.node("url");
    if (!https || !U) { cb(new Error("Internet access needs Node.js in the panel (Photoshop/Illustrator 2020+).")); return; }
    var u = U.parse(url), Buf = typeof Buffer !== "undefined" ? Buffer : App.node("buffer").Buffer;
    var req = https.request({ method: opts.method || "GET", hostname: u.hostname, port: u.port, path: u.path, headers: Object.assign({ "User-Agent": "Adlanys/1.1 (Photoshop/Illustrator extension)" }, opts.headers || {}) }, function (res) {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && (hops || 0) < 5) { res.resume(); App.http(U.resolve(url, res.headers.location), opts, cb, (hops || 0) + 1); return; }
      var chunks = [];
      res.on("data", function (c) { chunks.push(c); });
      res.on("end", function () { cb(null, { status: res.statusCode, type: String(res.headers["content-type"] || ""), body: Buf.concat(chunks) }); });
    });
    req.on("error", function (e) { cb(e); });
    req.setTimeout(30000, function () { req.abort(); });
    if (opts.body) req.write(opts.body);
    req.end();
  };
  App.httpJson = function (url, cb) { App.http(url, function (e, r) { if (e) { cb(e); return; } if (r.status !== 200) { cb(new Error("Server answered " + r.status)); return; } try { cb(null, JSON.parse(r.body.toString("utf8"))); } catch (x) { cb(new Error("Bad answer from the server.")); } }); };
  // a folder in the person's Documents that survives re-installing the extension
  App.userDir = function (sub) {
    var os = App.node("os"), path = App.node("path"), fs = App.node("fs");
    if (!os || !path || !fs) return "";
    var base, d; try { base = path.join(os.homedir(), "Documents", "Adlany's"); d = sub ? path.join(base, sub) : base; } catch (e0) { return ""; }
    try { [base, d].forEach(function (x) { if (!fs.existsSync(x)) fs.mkdirSync(x); }); } catch (e) { }
    return d;
  };
  App.fileUrl = function (p) { return "file:///" + String(p).replace(/\\/g, "/").replace(/^\/+/, "").split("/").map(function (s, i) { return i === 0 && /:$/.test(s) ? s : encodeURIComponent(s); }).join("/"); };

  // ---------------------------------------------------------------- tabs order / visibility + add-ons
  App.builtinTabs = [["icons", "Icons"], ["shadow", "Shadow"], ["layouts", "Layouts"], ["guides", "Guides"], ["showcase", "Showcase"], ["slice", "Slice"], ["textures", "Textures"], ["anchor", "Anchor"]].filter(function (t) { return App.tabFor(t[0]); });
  App.addons = [];
  App.applyTabs = function () {
    var st = App.get("settings", {}), order = st.tabs || [], hidden = st.hidden || {}, rail = document.querySelector(".rail"), grow = rail.querySelector(".grow");
    var btns = Array.prototype.slice.call(rail.querySelectorAll(".rbtn[data-tab]")).filter(function (b) { return b.getAttribute("data-tab") !== "settings"; });
    btns.sort(function (a, b) {
      var ia = order.indexOf(a.getAttribute("data-tab")), ib = order.indexOf(b.getAttribute("data-tab"));
      return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
    });
    btns.forEach(function (b) { rail.insertBefore(b, grow); b.style.display = hidden[b.getAttribute("data-tab")] ? "none" : ""; });
  };
  App.allTabs = function () {
    var st = App.get("settings", {}), order = st.tabs || [], list = App.builtinTabs.map(function (t) { return { id: t[0], name: t[1], addon: false }; });
    App.addons.forEach(function (a) { list.push({ id: "addon-" + a.id, name: a.name, addon: true, dir: a.dir }); });
    list.sort(function (a, b) { var ia = order.indexOf(a.id), ib = order.indexOf(b.id); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib); });
    return list;
  };
  var registry = {};
  window.Adlany = { App: App, register: function (id, fn) { registry[id] = fn; var root = document.getElementById("addon-" + id + "-root"); if (root) { try { fn(root, App, document.getElementById("addon-" + id + "-actions")); } catch (e) { console.error(e); App.toast("Add-on " + id + ": " + e.message, "err"); } } } };
  function loadAddons(done) { try { loadAddons0(); } catch (e) { console.error(e); } done(); }
  function loadAddons0() { var done = function () { };
    var fs = App.node("fs"), path = App.node("path"), dir = App.userDir("Add-ons");
    if (!fs || !dir) { done(); return; }
    var names = []; try { names = fs.readdirSync(dir); } catch (e) { }
    names.forEach(function (n) {
      var d = path.join(dir, n), mf = path.join(d, "addon.json"), m;
      try { if (!fs.statSync(d).isDirectory() || !fs.existsSync(mf)) return; m = JSON.parse(fs.readFileSync(mf, "utf8")); } catch (e) { return; }
      if (!m || !m.id || !m.name) return;
      if (m.hosts && m.hosts.indexOf(App.host) < 0) return;
      m.id = String(m.id).replace(/[^a-z0-9_-]/gi, ""); m.dir = d; App.addons.push(m);
      var btn = document.createElement("button"); btn.className = "rbtn"; btn.setAttribute("data-tab", "addon-" + m.id); btn.title = m.name;
      btn.innerHTML = window.ADL_UI_ICONS && window.ADL_UI_ICONS[m.icon] ? App.icon(m.icon) : (m.iconPath ? '<svg class="i" viewBox="0 0 24 24"><path d="' + m.iconPath + '"/></svg>' : '<span style="font-weight:700">' + m.name.charAt(0) + "</span>");
      var rail = document.querySelector(".rail"); rail.insertBefore(btn, rail.querySelector(".grow"));
      var view = document.createElement("section"); view.className = "view"; view.id = "view-addon-" + m.id;
      view.innerHTML = '<div class="vh"><h1></h1><span class="meta">Add-on</span></div><div class="scroll" id="addon-' + m.id + '-root"></div><div class="actions" id="addon-' + m.id + '-actions"></div>';
      view.querySelector("h1").textContent = m.name;
      document.querySelector("main").appendChild(view);
      if (m.style) { var l = document.createElement("link"); l.rel = "stylesheet"; l.href = App.fileUrl(path.join(d, m.style)); document.head.appendChild(l); }
      if (m.host && App.inHost) { var hp = path.join(d, m.host).replace(/\\/g, "/"); cep.evalScript('try{$.evalFile(new File("' + hp.replace(/"/g, '\\"') + '"))}catch(e){}', function () { }); }
      if (m.script) { var sc = document.createElement("script"); sc.src = App.fileUrl(path.join(d, m.script)); document.body.appendChild(sc); }
    });
    done();
  }

  // ---------------------------------------------------------------- toast / busy
  var toastTimer = null;
  App.toast = function (msg, type) {
    var t = App.$("toast"); t.textContent = msg; t.className = "toast on " + (type || "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = "toast " + (type || ""); }, type === "err" ? 5200 : 2600);
  };
  App.busy = function (text) { App.$("busyText").textContent = text || "Working…"; App.$("busy").className = "busy" + (text === false ? "" : " on"); };

  // ---------------------------------------------------------------- menu
  App.menu = function (anchor, items, at) {
    var m = App.$("menu"); m.innerHTML = "";
    items.forEach(function (it) {
      if (it === "-") { m.appendChild(App.el("div", "msep")); return; }
      var row = App.el("div", "mi" + (it.danger ? " danger" : ""));
      if (it.icon) row.innerHTML = App.icon(it.icon);
      row.appendChild(document.createTextNode(it.label));
      row.addEventListener("click", function () { closeMenu(); it.fn(); });
      m.appendChild(row);
    });
    m.className = "menu on";
    var r = at ? { left: at.x, right: at.x, top: at.y, bottom: at.y } : anchor.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
    var left = Math.max(6, Math.min(window.innerWidth - mw - 6, at ? r.left : r.right - mw));
    var top = r.bottom + 4; if (top + mh > window.innerHeight - 6) top = Math.max(6, r.top - mh - 4);
    m.style.left = left + "px"; m.style.top = top + "px";
    setTimeout(function () { document.addEventListener("mousedown", outside); }, 0);
  };
  function outside(e) { if (!App.$("menu").contains(e.target)) closeMenu(); }
  function closeMenu() { App.$("menu").className = "menu"; document.removeEventListener("mousedown", outside); }

  // ---------------------------------------------------------------- modal
  App.modal = function (build) {
    var box = App.$("modalBox"); box.innerHTML = "";
    function close() { App.$("modal").className = "modal"; }
    build(box, close);
    App.$("modal").className = "modal on";
    var f = box.querySelector("input[type=text],input:not([type]),textarea"); if (f) setTimeout(function () { f.focus(); f.select && f.select(); }, 30);
    return close;
  };
  App.buttons = function (box, list) {
    var row = App.el("div", "row"); row.appendChild(App.el("span", "grow"));
    list.forEach(function (b) { var e = App.el("button", "btn sm" + (b.primary ? " primary" : ""), b.label); e.style.height = "32px"; e.addEventListener("click", b.fn); row.appendChild(e); });
    box.appendChild(row); return row;
  };
  App.prompt = function (title, text, value, okLabel, cb) {
    App.modal(function (box, close) {
      box.appendChild(App.el("h4", "", title));
      if (text) box.appendChild(App.el("p", "", text));
      var inp = App.el("input", "field"); inp.type = "text"; inp.value = value || ""; box.appendChild(inp);
      function done() { var v = inp.value.trim(); if (!v) { inp.focus(); return; } close(); cb(v); }
      inp.addEventListener("keydown", function (e) { if (e.keyCode === 13) done(); if (e.keyCode === 27) close(); });
      App.buttons(box, [{ label: "Cancel", fn: close }, { label: okLabel || "OK", primary: true, fn: done }]);
    });
  };
  App.confirm = function (title, text, okLabel, cb) {
    App.modal(function (box, close) {
      box.appendChild(App.el("h4", "", title)); box.appendChild(App.el("p", "", text));
      App.buttons(box, [{ label: "Cancel", fn: close }, { label: okLabel || "OK", primary: true, fn: function () { close(); cb(); } }]);
    });
  };

  // ---------------------------------------------------------------- controls
  // Slider rows. cfg: {key,label,min,max,step,unit,def}. onChange(key, value, final)
  App.sliders = function (box, cfgs, values, onChange) {
    if (typeof box === "string") box = App.$(box);
    var api = {};
    cfgs.forEach(function (cfg) {
      var row = App.el("div", "sl");
      var lab = App.el("label", "", cfg.label); if (cfg.hint) lab.title = cfg.hint; row.appendChild(lab);
      var range = App.el("input"); range.type = "range"; range.min = cfg.min; range.max = cfg.max; range.step = cfg.step || 1;
      var val = App.el("input", "val"); val.type = "text";
      var unit = App.el("span", "unit", cfg.unit || "");
      row.appendChild(range); row.appendChild(val); row.appendChild(unit);
      box.appendChild(row);
      function fmt(v) { var s = cfg.step && cfg.step < 1 ? String(Math.round(v * 100) / 100) : String(Math.round(v)); return s; }
      function set(v, final) {
        v = parseFloat(v); if (isNaN(v)) v = cfg.def;
        v = Math.max(cfg.min, Math.min(cfg.max, v));
        range.value = v; val.value = fmt(v); values[cfg.key] = v;
        if (final !== undefined) onChange(cfg.key, v, final);
      }
      set(values[cfg.key] !== undefined ? values[cfg.key] : cfg.def);
      range.addEventListener("input", function () { val.value = fmt(range.value); values[cfg.key] = parseFloat(range.value); onChange(cfg.key, values[cfg.key], false); });
      range.addEventListener("change", function () { set(range.value, true); });
      range.addEventListener("dblclick", function () { set(cfg.def, true); });
      val.addEventListener("change", function () { set(val.value, true); });
      val.addEventListener("keydown", function (e) { if (e.keyCode === 38 || e.keyCode === 40) { e.preventDefault(); set((parseFloat(val.value) || 0) + (e.keyCode === 38 ? 1 : -1) * (cfg.step || 1) * (e.shiftKey ? 10 : 1), true); } });
      api[cfg.key] = function (v) { set(v); };
    });
    api.refresh = function () { cfgs.forEach(function (c) { api[c.key](values[c.key]); }); };
    return api;
  };
  App.seg = function (el, value, onChange) {
    if (typeof el === "string") el = App.$(el);
    function set(v) { var bs = el.querySelectorAll("button"); for (var i = 0; i < bs.length; i++) bs[i].className = bs[i].getAttribute("data-v") === String(v) ? "on" : ""; }
    el.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b || b.parentNode !== el) return;
      set(b.getAttribute("data-v")); onChange && onChange(b.getAttribute("data-v"));
    });
    set(value);
    return set;
  };
  App.segHTML = function (items) { return items.map(function (it) { return '<button data-v="' + it[0] + '">' + it[1] + "</button>"; }).join(""); };
  App.switchEl = function (label, checked, onChange) {
    var l = App.el("label", "switch"); var i = App.el("input"); i.type = "checkbox"; i.checked = !!checked;
    l.appendChild(App.el("span", "txt", label)); l.appendChild(i); l.appendChild(App.el("span", "tr"));
    i.addEventListener("change", function () { onChange && onChange(i.checked); });
    l.set = function (v) { i.checked = !!v; };
    return l;
  };
  App.select = function (options, value, onChange) {
    var s = App.el("select", "field");
    options.forEach(function (o) { var op = App.el("option", "", o[1]); op.value = o[0]; s.appendChild(op); });
    s.value = value; s.addEventListener("change", function () { onChange && onChange(s.value); });
    return s;
  };

  // ---------------------------------------------------------------- color helpers
  App.validHex = function (h) { return /^#[0-9a-f]{6}$/i.test(h); };
  App.normHex = function (v) { v = String(v || "").trim(); if (v.charAt(0) !== "#") v = "#" + v; if (/^#[0-9a-f]{3}$/i.test(v)) v = "#" + v[1] + v[1] + v[2] + v[2] + v[3] + v[3]; return App.validHex(v) ? v.toLowerCase() : null; };
  App.rgb = function (h) { var n = parseInt(String(h).replace("#", ""), 16); return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }; };
  App.hexOf = function (r, g, b) { function x(v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? "0" : "") + v.toString(16); } return "#" + x(r) + x(g) + x(b); };
  App.mix = function (a, b, t) { var A = App.rgb(a), B = App.rgb(b); return App.hexOf(A.r + (B.r - A.r) * t, A.g + (B.g - A.g) * t, A.b + (B.b - A.b) * t); };
  App.isLight = function (h) { var c = App.rgb(h); return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b > 150; };
  App.recentColors = function () { return App.get("recentColors", []); };
  App.pushColor = function (h) { var l = App.recentColors().filter(function (x) { return x !== h; }); l.unshift(h); App.set("recentColors", l.slice(0, 8)); };
  // A color row: swatch (opens Photoshop's picker) + hex + quick colors. Returns {set, get}.
  App.colorField = function (box, quick, get, set) {
    var row = App.el("div", "color-row");
    var sw = App.el("div", "sw big"); sw.title = "Open the color picker";
    var hex = App.el("input", "field hex"); hex.maxLength = 7;
    row.appendChild(sw); row.appendChild(hex);
    var qs = [];
    (quick || []).forEach(function (h) { var q = App.el("div", "sw"); q.style.background = h; q.title = h; q.addEventListener("click", function () { set(h); render(); }); row.appendChild(q); qs.push([q, h]); });
    function render() { var h = get(); sw.style.background = h; hex.value = h; qs.forEach(function (q) { q[0].className = "sw" + (q[1] === h ? " on" : ""); }); }
    hex.addEventListener("change", function () { var h = App.normHex(hex.value); if (h) set(h); render(); });
    sw.addEventListener("click", function () { App.call("pickColor", [get()], function (r) { if (r.ok) { set(r.hex); render(); } }); });
    box.appendChild(row); render();
    return { render: render, row: row };
  };

  // ---------------------------------------------------------------- accordions (Showcase / Layouts)
  App.accordion = function (title, num, open, build) {
    var a = App.el("div", "acc" + (open ? " open" : ""));
    var h = App.el("div", "ah"); h.innerHTML = (num ? '<span class="num-badge">' + num + "</span>" : "") + '<span class="grow"></span>' + App.icon("chevron-down", "chev");
    h.querySelector(".grow").textContent = title;
    var b = App.el("div", "ab");
    h.addEventListener("click", function () { a.classList.toggle("open"); });
    a.appendChild(h); a.appendChild(b); build(b);
    return a;
  };

  // ---------------------------------------------------------------- theme + tabs
  App.applyTheme = function () {
    var st = App.get("settings", {});
    document.body.className = (st.theme === "light" ? "light" : "") + (st.tips === false ? " no-tips" : "");
    document.body.style.zoom = { s: 0.9, m: 1, l: 1.12 }[st.size || "m"] || 1;
  };
  App.showTab = function (name) {
    App.tab = name;
    var bs = document.querySelectorAll(".rbtn[data-tab]");
    for (var i = 0; i < bs.length; i++) bs[i].className = "rbtn" + (bs[i].getAttribute("data-tab") === name ? " on" : "");
    var vs = document.querySelectorAll(".view");
    for (var j = 0; j < vs.length; j++) vs[j].className = "view" + (vs[j].id === "view-" + name ? " on" : "");
    App.set("tab", name);
    App.emit("tab", name);
  };

  // ---------------------------------------------------------------- init
  App.ready = [];
  App.onReady = function (fn) { App.ready.push(fn); };
  document.addEventListener("DOMContentLoaded", function () {
    var ic = document.querySelectorAll("[data-icon]");
    for (var k = 0; k < ic.length; k++) ic[k].insertAdjacentHTML("afterbegin", App.icon(ic[k].getAttribute("data-icon")));
    // remove the built-in tabs this app does not use
    var tb = document.querySelectorAll(".rail .rbtn[data-tab]");
    for (var q = 0; q < tb.length; q++) { var id = tb[q].getAttribute("data-tab"); if (!App.tabFor(id)) { tb[q].parentNode.removeChild(tb[q]); var vw = document.getElementById("view-" + id); if (vw) vw.parentNode.removeChild(vw); } }
    loadDataFile(function () {
      App.applyTheme();
      document.body.setAttribute("data-host", App.host);
      loadAddons(function () {
        var bs = document.querySelectorAll(".rbtn[data-tab]");
        for (var i = 0; i < bs.length; i++) bs[i].addEventListener("click", function () { App.showTab(this.getAttribute("data-tab")); });
        App.applyTabs();
        App.ready.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } });
        var first = App.get("tab", App.firstTab()), hid = (App.get("settings", {}).hidden || {});
        if (!document.getElementById("view-" + first) || hid[first]) first = App.firstTab();
        App.showTab(first);
      });
      setInterval(function () { if (App.inHost && !document.hidden) App.emit("poll"); }, 1500);
    });
  });
  return App;
})();
