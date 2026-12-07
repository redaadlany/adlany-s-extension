// Claude Bridge for Adlany's: Claude (in the chat) puts small scripts in a folder on this PC,
// this tab runs them in Photoshop / Illustrator and saves the result + a picture for Claude.
Adlany.register("claude-bridge", function (root, App, actions) {
  var KEY = "addon.bridge", HOST = App.host === "ai" ? "ai" : "ps", APPNAME = HOST === "ai" ? "Illustrator" : "Photoshop";
  var fs = App.node("fs"), P = App.node("path"), os = App.node("os");
  if (!fs || !P) { root.appendChild(App.el("div", "muted", "This tab needs Adlany's inside Photoshop or Illustrator.")); return; }

  // ---------------------------------------------------------------- folders
  var env = (typeof process !== "undefined" && process.env) ? process.env : {};
  var WIN = os.platform() === "win32";
  var BASE = P.join(env.APPDATA || (WIN ? P.join(os.homedir(), "AppData", "Roaming") : P.join(os.homedir(), "Library", "Application Support")), "Adlanys", "bridge");
  var INBOX = P.join(BASE, "inbox-" + HOST), OUT = P.join(BASE, "out"), DONE = P.join(BASE, "done");
  [P.dirname(BASE), BASE, INBOX, OUT, DONE].forEach(function (d) { try { if (!fs.existsSync(d)) fs.mkdirSync(d); } catch (e) { } });
  function writeJson(file, obj) { try { var t = file + ".tmp"; fs.writeFileSync(t, JSON.stringify(obj, null, 1), "utf8"); try { fs.unlinkSync(file); } catch (e) { } fs.renameSync(t, file); } catch (e) { } }

  // ---------------------------------------------------------------- host bridge
  var cep = window.__adobe_cep__, hostOk = false;
  function addonDir() { for (var i = 0; i < App.addons.length; i++) if (App.addons[i].id === "claude-bridge") return App.addons[i].dir; return ""; }
  function ensure(cb) {
    if (!cep) { cb(false); return; }
    if (hostOk) { cb(true); return; }
    cep.evalScript("typeof ADLBRIDGE==='object'&&ADLBRIDGE.v===2?'yes':'no'", function (t) {
      if (t === "yes") { hostOk = true; cb(true); return; }
      var p = (addonDir() + "/host.jsx").replace(/\\/g, "/");
      cep.evalScript("try{$.evalFile(new File(" + App.jsString(p) + "));typeof ADLBRIDGE}catch(e){'ERR:'+e.message}", function (t2) { hostOk = t2 === "object"; cb(hostOk); });
    });
  }
  function ev(code, cb) { ensure(function (ok) { if (!ok) { cb({ ok: false, error: "Could not load the bridge in " + APPNAME + "." }); return; } cep.evalScript(code, function (r) { var o; try { o = JSON.parse(r); } catch (e) { o = { ok: false, error: String(r) }; } cb(o); }); }); }

  // ---------------------------------------------------------------- state
  var DEF = { on: true, ask: true, items: [] };
  var st = App.get(KEY, null) || JSON.parse(JSON.stringify(DEF));
  for (var k in DEF) if (!st.hasOwnProperty(k)) st[k] = JSON.parse(JSON.stringify(DEF[k]));
  function save() { st.items = st.items.slice(0, 40); App.set(KEY, st); }
  var queue = [], running = null, info = { version: "", doc: "" };

  function meta(src) {
    var m = { title: "", preview: true };
    var lines = src.split(/\r?\n/).slice(0, 8);
    lines.forEach(function (l) {
      var a = /^\s*\/\/\s*title\s*:\s*(.+)$/i.exec(l); if (a) m.title = a[1].trim();
      if (/^\s*\/\/\s*preview\s*:\s*(no|off|false)/i.test(l)) m.preview = false;
    });
    return m;
  }
  function find(id) { for (var i = 0; i < st.items.length; i++) if (st.items[i].id === id) return st.items[i]; return null; }

  // new scripts in the inbox
  function poll() {
    var files; try { files = fs.readdirSync(INBOX).filter(function (f) { return /\.jsx$/i.test(f); }).sort(); } catch (e) { return; }
    var changed = false;
    files.forEach(function (f) {
      var id = f.replace(/\.jsx$/i, "");
      if (find(id)) return;
      var src = ""; try { src = fs.readFileSync(P.join(INBOX, f), "utf8"); } catch (e) { return; }
      var m = meta(src);
      st.items.unshift({ id: id, title: m.title || id, preview: m.preview, state: "waiting", time: Date.now() });
      changed = true;
    });
    if (changed) { save(); draw(); }
    next();
  }
  function next() {
    if (running || !st.on || st.ask) return;
    var w = st.items.filter(function (it) { return it.state === "waiting"; }).reverse()[0];
    if (w) run(w);
  }
  function run(it) {
    if (running) return;
    var file = P.join(INBOX, it.id + ".jsx");
    if (!fs.existsSync(file)) { it.state = "missing"; save(); draw(); return; }
    running = it; it.state = "running"; draw();
    var prev = P.join(OUT, it.id + ".jpg");
    var code = "ADLBRIDGE.run(" + [file.replace(/\\/g, "/"), it.title, prev.replace(/\\/g, "/")].map(App.jsString).join(",") + "," + (it.preview ? "true" : "false") + ")";
    ev(code, function (r) {
      it.state = r.ok ? "done" : "error"; it.ms = r.ms; it.error = r.error ? r.error + (r.line ? " (line " + r.line + ")" : "") : ""; it.ran = Date.now();
      it.result = r.result === undefined ? "" : (typeof r.result === "string" ? r.result : JSON.stringify(r.result)).slice(0, 300);
      it.hasPreview = !!r.preview;
      r.id = it.id; r.title = it.title; r.app = APPNAME; r.time = new Date().toISOString();
      writeJson(P.join(OUT, it.id + ".json"), r);
      try { fs.renameSync(file, P.join(DONE, it.id + ".jsx")); } catch (e) { }
      running = null; save(); draw(); heartbeat();
      if (!r.ok) App.toast("Claude script: " + it.error, "err");
      setTimeout(next, 50);
    });
  }
  function skip(it) {
    var file = P.join(INBOX, it.id + ".jsx");
    try { fs.renameSync(file, P.join(DONE, it.id + ".jsx")); } catch (e) { }
    writeJson(P.join(OUT, it.id + ".json"), { ok: false, skipped: true, id: it.id, title: it.title, app: APPNAME, time: new Date().toISOString(), error: "Skipped by the user" });
    it.state = "skipped"; save(); draw();
  }
  function heartbeat() {
    var write = function () { writeJson(P.join(BASE, "status-" + HOST + ".json"), { app: APPNAME, version: info.version, doc: info.doc, on: st.on, ask: st.ask, waiting: st.items.filter(function (i) { return i.state === "waiting"; }).length, time: new Date().toISOString() }); };
    if (running || !cep) { write(); return; }
    ensure(function (ok) {
      if (!ok) { write(); return; }
      cep.evalScript("ADLBRIDGE.status()", function (r) { try { var o = JSON.parse(r); info.version = o.version; info.doc = o.doc; } catch (e) { } write(); drawStatus(); });
    });
  }

  // ---------------------------------------------------------------- UI
  var ui = {};
  function render() {
    root.innerHTML = ""; actions.innerHTML = "";
    var box = App.el("div", "box br-head");
    var top = App.el("div", "br-top");
    var dot = App.el("span", "br-dot"); top.appendChild(dot); ui.dot = dot;
    var tt = App.el("div", "grow"); tt.appendChild(App.el("div", "br-title", "Claude Bridge")); ui.status = App.el("div", "small muted", ""); tt.appendChild(ui.status); top.appendChild(tt);
    var sw = App.switchEl("", st.on, function (v) { st.on = v; save(); drawStatus(); heartbeat(); next(); }); sw.title = "Turn the bridge on or off"; top.appendChild(sw);
    box.appendChild(top);
    var ask = App.switchEl("Ask before each run", st.ask, function (v) { st.ask = v; save(); heartbeat(); draw(); next(); });
    ask.classList.add("mt"); box.appendChild(ask);
    root.appendChild(box);
    root.appendChild(App.el("div", "br-sub", "Activity"));
    ui.list = App.el("div", "br-list"); root.appendChild(ui.list);

    var clr = App.el("button", "btn"); clr.textContent = "Clear list";
    clr.addEventListener("click", function () { st.items = st.items.filter(function (i) { return i.state === "waiting" || i.state === "running"; }); save(); draw(); });
    var op = App.el("button", "btn grow"); op.textContent = "Open bridge folder";
    op.addEventListener("click", function () { try { App.node("child_process").exec((WIN ? "explorer \"" : "open \"") + BASE + "\""); } catch (e) { } });
    actions.appendChild(clr); actions.appendChild(op);
    draw();
  }
  function drawStatus() {
    if (!ui.status) return;
    ui.dot.className = "br-dot" + (st.on ? " on" : "");
    ui.status.textContent = (st.on ? "Listening" : "Off") + " · " + APPNAME + (info.version ? " " + info.version.split(".")[0] : "") + (info.doc ? " · " + info.doc : " · no document open");
  }
  function ago(t) { var s = Math.round((Date.now() - t) / 1000); if (s < 60) return "now"; if (s < 3600) return Math.round(s / 60) + " min ago"; return new Date(t).toLocaleTimeString().slice(0, 5); }
  var LABEL = { waiting: "waiting", running: "running…", done: "done", error: "error", skipped: "skipped", missing: "gone" };
  function draw() {
    drawStatus();
    if (!ui.list) return;
    ui.list.innerHTML = "";
    if (!st.items.length) { ui.list.appendChild(App.el("div", "empty", "Nothing yet. Ask Claude in the chat, the scripts show up here.")); return; }
    st.items.forEach(function (it) {
      var c = App.el("div", "br-card " + it.state);
      var h = App.el("div", "br-row"); h.appendChild(App.el("div", "grow br-name", it.title)); h.appendChild(App.el("span", "br-state " + it.state, LABEL[it.state] || it.state)); c.appendChild(h);
      var m = ago(it.ran || it.time) + (it.ms ? " · " + (it.ms / 1000).toFixed(1) + " s" : "") + (it.state === "done" && HOST === "ps" ? " · Ctrl+Z undoes it" : "");
      c.appendChild(App.el("div", "small muted", m));
      if (it.error) c.appendChild(App.el("div", "br-err", it.error));
      if (it.state === "done" && it.hasPreview) {
        var url = App.dataUrlOf ? App.dataUrlOf(P.join(OUT, it.id + ".jpg")) : App.fileUrl(P.join(OUT, it.id + ".jpg"));
        if (url) { var img = App.el("img", "br-img"); img.src = url; c.appendChild(img); }
      }
      var row = App.el("div", "br-row mt");
      if (it.state === "waiting") {
        var r = App.el("button", "btn sm primary", "Run"); r.addEventListener("click", function () { run(it); }); row.appendChild(r);
        var s = App.el("button", "btn sm", "Skip"); s.addEventListener("click", function () { skip(it); }); row.appendChild(s);
      }
      var see = App.el("button", "btn sm", "See script"); see.addEventListener("click", function () { showCode(it); }); row.appendChild(see);
      c.appendChild(row);
      ui.list.appendChild(c);
    });
  }
  function showCode(it) {
    var f = P.join(INBOX, it.id + ".jsx"); if (!fs.existsSync(f)) f = P.join(DONE, it.id + ".jsx");
    var src = ""; try { src = fs.readFileSync(f, "utf8"); } catch (e) { src = "(the script file is gone)"; }
    App.modal(function (box, close) {
      box.appendChild(App.el("h4", "", it.title));
      var pre = App.el("pre", "br-code"); pre.textContent = src; box.appendChild(pre);
      App.buttons(box, [{ label: "Close", primary: true, fn: close }]);
    });
  }

  render();
  // what was "running" when the panel closed did not finish
  st.items.forEach(function (it) { if (it.state === "running") it.state = "waiting"; });
  if (window.__adlBridgeTimers) window.__adlBridgeTimers.forEach(clearInterval);
  window.__adlBridgeTimers = [setInterval(poll, 1000), setInterval(heartbeat, 5000)];
  setInterval(function () { if (App.tab === "addon-claude-bridge") draw(); }, 30000);
  heartbeat(); poll();
});
