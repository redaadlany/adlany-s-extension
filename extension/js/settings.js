// Adlany's — Settings: appearance, tabs & add-ons, Flaticon, textures library, backup, reset, about.
(function () {
  var $ = App.$;
  function section(box, title, icon) {
    var b = App.el("div", "box"); box.appendChild(b);
    var t = App.el("div", "box-t"); if (icon) t.innerHTML = App.icon(icon); t.appendChild(App.el("span", "", title)); b.appendChild(t);
    return b;
  }
  function copyDir(F, P, from, to) {
    if (!F.existsSync(to)) F.mkdirSync(to);
    F.readdirSync(from).forEach(function (n) {
      var a = P.join(from, n), b = P.join(to, n);
      if (F.statSync(a).isDirectory()) copyDir(F, P, a, b);
      else F.writeFileSync(b, F.readFileSync(a));
    });
  }
  function rmDir(F, P, d) {
    if (!F.existsSync(d)) return;
    F.readdirSync(d).forEach(function (n) { var p = P.join(d, n); if (F.statSync(p).isDirectory()) rmDir(F, P, p); else F.unlinkSync(p); });
    F.rmdirSync(d);
  }
  function reload() { setTimeout(function () { location.reload(); }, 600); }

  App.onReady(function () {
    var box = $("stScroll"), st = App.get("settings", { theme: "dark", size: "m" });
    if (!st.hidden) st.hidden = {};
    function save() { App.set("settings", st); App.applyTheme(); }
    var split = App.el("div", "split"), pa = App.el("div", "pa"), pb = App.el("div", "pb");
    split.appendChild(pa); split.appendChild(pb); box.appendChild(split);
    pa.style.position = "static";

    // ---------- appearance
    var ap = section(pa, "Appearance", "palette-outline");
    var r1 = App.el("div", "row"); r1.appendChild(App.el("span", "grow", "Theme"));
    var th = App.el("div", "seg"); th.innerHTML = App.segHTML([["dark", "Graphite"], ["light", "Paper"]]); r1.appendChild(th); ap.appendChild(r1);
    App.seg(th, st.theme, function (v) { st.theme = v; save(); });
    var r2 = App.el("div", "row"); r2.appendChild(App.el("span", "grow", "Text size"));
    var sz = App.el("div", "seg"); sz.innerHTML = App.segHTML([["s", "S"], ["m", "M"], ["l", "L"]]); r2.appendChild(sz); ap.appendChild(r2);
    App.seg(sz, st.size, function (v) { st.size = v; save(); });

    // ---------- tabs & add-ons
    var tb = section(pa, "Tabs & add-ons", "puzzle-outline");
    tb.appendChild(App.el("div", "muted small", "Drag or use the arrows to change the order on the left rail. Switch a tab off to hide it."));
    var list = App.el("div", "tablist mt"); tb.appendChild(list);
    function order() { return App.allTabs().map(function (t) { return t.id; }); }
    function renderTabs() {
      list.innerHTML = "";
      var tabs = App.allTabs();
      tabs.forEach(function (t, i) {
        var r = App.el("div", "tabrow" + (st.hidden[t.id] ? " off" : "")); r.draggable = true; r._id = t.id;
        var ic = App.el("span", "tab-ic"); var btn = document.querySelector('.rbtn[data-tab="' + t.id + '"]'); ic.innerHTML = btn ? btn.innerHTML : App.icon("puzzle-outline");
        var nm = App.el("span", "grow"); nm.appendChild(document.createTextNode(t.name)); if (t.addon) nm.appendChild(App.el("span", "tag", "add-on"));
        var up = App.el("button", "btn icon xs"); up.innerHTML = App.icon("arrow-up"); up.title = "Move up"; up.disabled = i === 0;
        var dn = App.el("button", "btn icon xs"); dn.innerHTML = App.icon("arrow-down"); dn.title = "Move down"; dn.disabled = i === tabs.length - 1;
        var sw = App.switchEl("", !st.hidden[t.id], function (v) { if (v) delete st.hidden[t.id]; else st.hidden[t.id] = true; save(); App.applyTabs(); renderTabs(); });
        r.appendChild(App.el("span", "grip", "⋮⋮")); r.appendChild(ic); r.appendChild(nm); r.appendChild(up); r.appendChild(dn);
        if (t.addon) { var rm = App.el("button", "btn icon xs"); rm.innerHTML = App.icon("delete-outline"); rm.title = "Remove this add-on"; rm.addEventListener("click", function () { removeAddon(t); }); r.appendChild(rm); }
        r.appendChild(sw);
        function move(d) { var o = order(), j = o.indexOf(t.id); o.splice(j, 1); o.splice(j + d, 0, t.id); st.tabs = o; save(); App.applyTabs(); renderTabs(); }
        up.addEventListener("click", function () { move(-1); });
        dn.addEventListener("click", function () { move(1); });
        r.addEventListener("dragstart", function (e) { e.dataTransfer.setData("text/plain", t.id); r.className += " drag"; });
        r.addEventListener("dragend", function () { r.className = r.className.replace(" drag", ""); });
        r.addEventListener("dragover", function (e) { e.preventDefault(); });
        r.addEventListener("drop", function (e) {
          e.preventDefault(); e.stopPropagation(); var id = e.dataTransfer.getData("text/plain"); if (!id || id === t.id) return;
          var o = order(); o.splice(o.indexOf(id), 1); o.splice(o.indexOf(t.id), 0, id); st.tabs = o; save(); App.applyTabs(); renderTabs();
        });
        list.appendChild(r);
      });
    }
    renderTabs();
    var ar = App.el("div", "row mt");
    var inst = App.el("button", "btn sm grow"); inst.innerHTML = App.icon("folder-plus-outline") + "<span>Install add-on…</span>";
    var opn = App.el("button", "btn sm grow"); opn.innerHTML = App.icon("folder-open-outline") + "<span>Add-ons folder</span>";
    ar.appendChild(inst); ar.appendChild(opn); tb.appendChild(ar);
    var rst = App.el("button", "btn sm mt"); rst.textContent = "Default order, show all"; tb.appendChild(rst);
    tb.appendChild(App.el("div", "muted small mt", "An add-on is a folder with an addon.json file. See ADDONS.md in the Adlany's download for how to make one."));
    rst.addEventListener("click", function () { st.tabs = null; st.hidden = {}; save(); App.applyTabs(); renderTabs(); });
    opn.addEventListener("click", function () { var d = App.userDir("Add-ons"); if (!d) { App.toast("Needs file access (Photoshop/Illustrator 2020+).", "err"); return; } App.call("openFolder", [d], function () { }); });
    inst.addEventListener("click", function () {
      App.call("chooseFolder", ["Choose the add-on folder (it has addon.json inside)"], function (r) {
        if (!r.ok) return;
        var F = App.node("fs"), P = App.node("path"), man;
        try { man = JSON.parse(F.readFileSync(P.join(r.path, "addon.json"), "utf8")); } catch (e) { App.toast("No valid addon.json in that folder.", "err"); return; }
        if (!man.id || !man.name || !man.script) { App.toast("addon.json needs id, name and script.", "err"); return; }
        var id = String(man.id).replace(/[^\w\-]+/g, "-"), dest = P.join(App.userDir("Add-ons"), id);
        function go() {
          try { if (F.existsSync(dest)) rmDir(F, P, dest); copyDir(F, P, r.path, dest); } catch (e) { App.toast("Could not copy the add-on: " + e.message, "err"); return; }
          App.toast("Installed " + man.name + ". Reloading…", "ok"); reload();
        }
        if (F.existsSync(dest)) App.confirm("Replace “" + man.name + "”?", "An add-on with this id is already installed. It is replaced by this version.", "Replace", go); else go();
      });
    });
    function removeAddon(t) {
      App.confirm("Remove “" + t.name + "”?", "Its folder is deleted from Documents › Adlany's › Add-ons.", "Remove", function () {
        try { rmDir(App.node("fs"), App.node("path"), t.dir); } catch (e) { App.toast("Could not delete: " + e.message, "err"); return; }
        App.toast("Removed. Reloading…", "ok"); reload();
      });
    }

    // ---------- Flaticon
    var fi = section(pb, "Flaticon", "key-variant");
    fi.appendChild(App.el("div", "muted", "To search and insert Flaticon icons, paste your own API key (needs Flaticon Premium; get it at api.flaticon.com). Saved on this computer only. Without a key, Icons uses the free library."));
    var fr = App.el("div", "row mt"), fk = App.el("input", "field grow"); fk.type = "password"; fk.placeholder = "Your Flaticon API key"; fk.value = (App.get("flaticon", {}) || {}).key || "";
    var fsb = App.el("button", "btn sm", "Save"), fstat = App.el("div", "muted small mt");
    fr.appendChild(fk); fr.appendChild(fsb); fi.appendChild(fr); fi.appendChild(fstat);
    fstat.textContent = fk.value ? "A key is saved." : "No key saved.";
    fsb.addEventListener("click", function () {
      App.set("flaticon", { key: fk.value.trim() });
      if (!fk.value.trim()) { fstat.textContent = "Key removed. Icons use the free library."; App.emit("flaticonKey"); return; }
      fstat.textContent = "Checking the key with Flaticon…";
      Flaticon.test(function (err) { fstat.textContent = err ? "✗ " + err.message : "✓ Key works. Choose Icons › Browse › Flaticon."; App.emit("flaticonKey"); });
    });

    // ---------- textures library
    var tx = section(pb, "Textures library", "texture-box");
    var txs = App.el("div", "stats"); tx.appendChild(txs);
    function stats() {
      var L = App.get("texLib", { items: [], groups: [] }), bytes = 0, F = App.node("fs"), P = App.node("path"), d = App.userDir("Textures");
      if (F && d) L.items.forEach(function (t) { try { bytes += F.statSync(P.join(d, t.file)).size; } catch (e) { } });
      txs.innerHTML = "";
      [[L.items.length, "textures"], [L.groups.length, "groups"], [(bytes / 1048576).toFixed(1) + " MB", "on disk"]].forEach(function (s) {
        var c = App.el("div", "stat"); c.appendChild(App.el("b", "", String(s[0]))); c.appendChild(App.el("span", "muted small", s[1])); txs.appendChild(c);
      });
    }
    stats(); App.on("tab", function (t) { if (t === "settings") stats(); });
    var tr = App.el("div", "row mt"), to = App.el("button", "btn sm grow"); to.innerHTML = App.icon("folder-open-outline") + "<span>Open textures folder</span>";
    tr.appendChild(to); tx.appendChild(tr);
    to.addEventListener("click", function () { var d = App.userDir("Textures"); if (d) App.call("openFolder", [d], function () { }); });
    tx.appendChild(App.el("div", "muted small mt", "Documents › Adlany's › Textures. Web textures come from Poly Haven (CC0, free for any use)."));

    // ---------- backup
    var lib = section(pb, "Backup", "backup-restore");
    lib.appendChild(App.el("div", "muted", "Favorite icons, guide sizes, social styles, texture groups and all tool settings, in one file. Texture images stay in their folder."));
    var r3 = App.el("div", "row mt");
    var ex = App.el("button", "btn sm grow"); ex.innerHTML = App.icon("export-variant") + "<span>Export…</span>";
    var im = App.el("button", "btn sm grow"); im.innerHTML = App.icon("import") + "<span>Import…</span>";
    r3.appendChild(ex); r3.appendChild(im); lib.appendChild(r3);
    ex.addEventListener("click", function () {
      var data = App.allData(), clean = {}; for (var k in data) clean[k] = data[k];
      if (clean.flaticon) clean.flaticon = { key: "" }; // never export the API key
      App.call("saveJson", [JSON.stringify({ type: "adlanys", version: 2, data: clean }, null, 1), "adlanys-backup"], function (r) { if (r.ok) App.toast("Exported", "ok"); else if (!r.cancel) App.toast(r.msg, "err"); });
    });
    im.addEventListener("click", function () {
      App.call("openJson", [], function (r) {
        if (!r.ok) { if (!r.cancel) App.toast(r.msg, "err"); return; }
        var d; try { d = JSON.parse(r.data); } catch (e) { App.toast("That file is not an Adlany's backup.", "err"); return; }
        if (!d || d.type !== "adlanys" || !d.data) { App.toast("That file is not an Adlany's backup.", "err"); return; }
        App.confirm("Import this backup?", "Your current saved sizes, favorites and settings are replaced by the ones in the file.", "Import", function () {
          var key = App.get("flaticon", null); if (key && (!d.data.flaticon || !d.data.flaticon.key)) d.data.flaticon = key;
          App.replaceData(d.data); reload();
        });
      });
    });

    // ---------- reset
    var rs = section(pb, "Reset", "refresh");
    var r4 = App.el("div", "row");
    var b1 = App.el("button", "btn sm grow", "Reset tool values"), b2 = App.el("button", "btn sm grow danger", "Reset everything");
    r4.appendChild(b1); r4.appendChild(b2); rs.appendChild(r4);
    b1.addEventListener("click", function () {
      App.confirm("Reset tool values?", "Every tool goes back to its defaults. Favorites, saved sizes, texture groups and add-ons stay.", "Reset", function () {
        ["shadow", "layouts", "guides", "showcase", "icons", "slice", "light", "texturesUI", "social"].forEach(function (k) { App.set(k, null); });
        reload();
      });
    });
    b2.addEventListener("click", function () {
      App.confirm("Reset everything?", "This deletes favorites, saved sizes, styles, texture groups and all settings. Texture files and add-on folders stay on disk.", "Reset everything", function () { App.replaceData({}); reload(); });
    });

    var abt = App.el("div", "about");
    abt.innerHTML = "Adlany's 1.2 · " + (App.host === "ai" ? "Illustrator" : "Photoshop") + "<br>Icons · Shadow · Layouts · Guides · Showcase · Slice · Textures<br>Free icons: Material Design Icons (Apache 2.0), Font Awesome Free (CC BY 4.0), Simple Icons (CC0), Octicons (MIT). Brand logos belong to their owners.<br>Textures from Poly Haven are CC0.";
    pb.appendChild(abt);
  });
})();
