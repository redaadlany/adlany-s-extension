// Mockups add-on — Photoshop side. Self-contained (does not need Adlany's own scripts).
var ADLMOCK = (function () {
    var api = {}, NO = DialogModes.NO;
    function J(v) {
        if (v === null || v === undefined) return "null";
        var t = typeof v;
        if (t === "number") return isFinite(v) ? String(v) : "null";
        if (t === "boolean") return v ? "true" : "false";
        if (t === "string") return '"' + v.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\u0000-\u001f]/g, " ") + '"';
        if (v instanceof Array) { var a = []; for (var i = 0; i < v.length; i++) a.push(J(v[i])); return "[" + a.join(",") + "]"; }
        var o = []; for (var k in v) if (v.hasOwnProperty(k)) o.push(J(k) + ":" + J(v[k]));
        return "{" + o.join(",") + "}";
    }
    function ok(o) { o = o || {}; o.ok = true; return J(o); }
    function fail(m) { return J({ ok: false, msg: m }); }
    function c(x) { return charIDToTypeID(x); }
    function s(x) { return stringIDToTypeID(x); }
    function quiet(fn) {
        var ru = app.preferences.rulerUnits, dd = app.displayDialogs;
        app.preferences.rulerUnits = Units.PIXELS; app.displayDialogs = NO;
        try { return fn(); } catch (e) { return fail(String(e.message || e) + (e.line ? " (line " + e.line + ")" : "")); }
        finally { app.preferences.rulerUnits = ru; app.displayDialogs = dd; }
    }
    function wrapQ(fn) { return function () { var a = arguments; return quiet(function () { return fn.apply(null, a); }); }; }
    function activeId() { var r = new ActionReference(); r.putProperty(c("Prpr"), s("layerID")); r.putEnumerated(c("Lyr "), c("Ordn"), c("Trgt")); return executeActionGet(r).getInteger(s("layerID")); }
    function selectById(id) { var r = new ActionReference(); r.putIdentifier(c("Lyr "), id); var d = new ActionDescriptor(); d.putReference(c("null"), r); d.putBoolean(c("MkVs"), false); executeAction(c("slct"), d, NO); }
    function boundsOf(L) { var b = L.bounds; return { l: b[0].as("px"), t: b[1].as("px"), r: b[2].as("px"), b: b[3].as("px") }; }
    function isLinked(id) { try { var r = new ActionReference(); r.putIdentifier(c("Lyr "), id); var d = executeActionGet(r); return d.getObjectValue(s("smartObject")).getBoolean(s("linked")); } catch (e) { return false; } }
    function soFile(id) { try { var r = new ActionReference(); r.putIdentifier(c("Lyr "), id); var d = executeActionGet(r); return String(d.getObjectValue(s("smartObject")).getString(s("fileReference"))); } catch (e) { return ""; } }
    function place(path) { var d = new ActionDescriptor(); d.putPath(c("null"), new File(path)); d.putEnumerated(c("FTcs"), c("QCSt"), c("Qcsa")); executeAction(c("Plc "), d, NO); return app.activeDocument.activeLayer; }
    function flatCopy(doc, name) {
        var d = doc.duplicate(name || "adl_mock_tmp", true);
        try { d.flatten(); } catch (e) { }
        if (d.bitsPerChannel !== BitsPerChannelType.EIGHT) d.bitsPerChannel = BitsPerChannelType.EIGHT;
        if (d.mode !== DocumentMode.RGB) d.changeMode(ChangeMode.RGB);
        return d;
    }
    function shrinkTo(d, width) { var w = d.width.as("px"), h = d.height.as("px"); if (width && w > width) d.resizeImage(UnitValue(width, "px"), UnitValue(Math.round(h * width / w), "px"), null, ResampleMethod.BICUBIC); }
    function saveAs(d, path, fmt) {
        var f = new File(path);
        if (fmt === "png") { var p = new PNGSaveOptions(); d.saveAs(f, p, true, Extension.LOWERCASE); }
        else if (fmt === "psd") { d.saveAs(f, new PhotoshopSaveOptions(), true, Extension.LOWERCASE); }
        else { var j = new JPEGSaveOptions(); j.quality = 10; j.embedColorProfile = true; d.saveAs(f, j, true, Extension.LOWERCASE); }
    }

    api.openFiles = wrapQ(function (title, multi) {
        var r = File.openDialog(title || "Choose files", undefined, !!multi);
        if (!r) return ok({ files: [] }); if (!(r instanceof Array)) r = [r];
        var out = []; for (var i = 0; i < r.length; i++) out.push(r[i].fsName); return ok({ files: out });
    });
    api.chooseFolder = wrapQ(function (title) { var f = Folder.selectDialog(title || "Choose a folder"); return f ? ok({ path: f.fsName }) : ok({ path: "" }); });
    api.listDocs = wrapQ(function () { var out = []; for (var i = 0; i < app.documents.length; i++) out.push(app.documents[i].name); var a = ""; try { a = app.activeDocument.name; } catch (e) { } return ok({ docs: out, active: a }); });

    // open a mockup PSD once: find the places for a design (smart objects) and make a small preview
    api.analyze = wrapQ(function (psd, thumb) {
        var f = new File(psd); if (!f.exists) return fail("File not found: " + psd);
        var doc = app.open(f), slots = [];
        try {
            var W = doc.width.as("px"), H = doc.height.as("px");
            (function walk(layers, path) {
                for (var i = 0; i < layers.length; i++) {
                    var L = layers[i];
                    if (L.typename === "LayerSet") { walk(L.layers, path + L.name + " / "); continue; }
                    if (L.kind === LayerKind.SMARTOBJECT) {
                        doc.activeLayer = L; var id = activeId(), b = boundsOf(L);
                        slots.push({ id: id, name: L.name, path: path, visible: L.visible, linked: isLinked(id), x: b.l / W, y: b.t / H, w: (b.r - b.l) / W, h: (b.b - b.t) / H });
                    }
                }
            })(doc.layers, "");
            var t = flatCopy(doc, "adl_mock_thumb");
            try { shrinkTo(t, 480); saveAs(t, thumb, "jpg"); } finally { t.close(SaveOptions.DONOTSAVECHANGES); }
            return ok({ w: W, h: H, slots: slots });
        } finally { try { doc.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) { } }
    });

    // a flat PNG of an open document (keeps transparency)
    api.exportDoc = wrapQ(function (name, path) {
        var src = null; for (var i = 0; i < app.documents.length; i++) if (app.documents[i].name === name) src = app.documents[i];
        if (!src) return fail("The document “" + name + "” is not open any more.");
        var keep = null; try { keep = app.activeDocument; } catch (e) { }
        app.activeDocument = src;
        var d = src.duplicate("adl_mock_design", true);
        try {
            if (d.layers.length > 1) { try { d.mergeVisibleLayers(); } catch (e1) { } }
            if (d.bitsPerChannel !== BitsPerChannelType.EIGHT) d.bitsPerChannel = BitsPerChannelType.EIGHT;
            if (d.mode !== DocumentMode.RGB) d.changeMode(ChangeMode.RGB);
            saveAs(d, path, "png");
        } finally { d.close(SaveOptions.DONOTSAVECHANGES); }
        if (keep) try { app.activeDocument = keep; } catch (e2) { }
        return ok({ path: path });
    });

    // fill a mockup: o = { psd, fit, slots:[{id, file}], keepOpen, out:{path, fmt, width} }
    api.fill = wrapQ(function (o) {
        var f = new File(o.psd); if (!f.exists) return fail("Mockup file not found. Add it again.");
        var doc = app.open(f), notes = [], filled = 0;
        try {
            for (var i = 0; i < o.slots.length; i++) {
                var sl = o.slots[i]; if (!sl.file) continue;
                app.activeDocument = doc;
                try { selectById(sl.id); } catch (e0) { notes.push("Place “" + sl.name + "” not found"); continue; }
                var ref = soFile(sl.id);
                if (isLinked(sl.id) || (ref && !/\.(psd|psb)$/i.test(ref))) {
                    var d0 = new ActionDescriptor(); d0.putPath(c("null"), new File(sl.file)); executeAction(s("placedLayerReplaceContents"), d0, NO);
                    filled++; notes.push("“" + sl.name + "” is not a Photoshop smart object, so the design was swapped in without fitting"); continue;
                }
                executeAction(s("placedLayerEditContents"), new ActionDescriptor(), NO);
                var so = app.activeDocument, W = so.width.as("px"), H = so.height.as("px");
                for (var k = 0; k < so.layers.length; k++) { try { so.layers[k].visible = false; } catch (e1) { } }
                var L = place(sl.file), b = boundsOf(L), w = b.r - b.l, h = b.b - b.t;
                if (w > 0 && h > 0) {
                    if (o.fit === "stretch") L.resize(W / w * 100, H / h * 100, AnchorPosition.MIDDLECENTER);
                    else { var sc = (o.fit === "fit" ? Math.min(W / w, H / h) : Math.max(W / w, H / h)) * 100; L.resize(sc, sc, AnchorPosition.MIDDLECENTER); }
                    b = boundsOf(L); L.translate(UnitValue(W / 2 - (b.l + b.r) / 2, "px"), UnitValue(H / 2 - (b.t + b.b) / 2, "px"));
                }
                L.name = "Your design";
                so.save(); so.close(SaveOptions.SAVECHANGES);
                filled++;
            }
            app.activeDocument = doc;
            if (o.out && o.out.path) {
                var e = flatCopy(doc, "adl_mock_out");
                try { shrinkTo(e, o.out.width); saveAs(e, o.out.path, o.out.fmt); } finally { e.close(SaveOptions.DONOTSAVECHANGES); }
            }
            return ok({ filled: filled, note: notes.join(". "), doc: doc.name });
        } finally {
            if (!o.keepOpen) { try { doc.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) { } }
        }
    });

    // export the open (active) document as a flat picture
    api.exportActive = wrapQ(function (fmt, width, name) {
        if (!app.documents.length) return fail("Open a mockup first.");
        var doc = app.activeDocument, ext = fmt === "png" ? "png" : "jpg";
        var f = File.saveDialog("Save the mockup picture", ext === "png" ? "PNG:*.png" : "JPEG:*.jpg");
        if (!f) return ok({ cancel: true });
        var p = f.fsName; if (!new RegExp("\\." + ext + "$", "i").test(p)) p += "." + ext;
        var e = flatCopy(doc, "adl_mock_out");
        try { shrinkTo(e, width); saveAs(e, p, ext); } finally { e.close(SaveOptions.DONOTSAVECHANGES); }
        app.activeDocument = doc;
        return ok({ path: p });
    });
    return api;
})();
