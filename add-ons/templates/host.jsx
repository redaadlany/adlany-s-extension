// Templates add-on — Photoshop and Illustrator side. Self-contained (does not need Adlany's own scripts).
var ADLTPL = (function () {
    var api = { v: 3 }, isAI = false;
    try { isAI = BridgeTalk.appName === "illustrator"; } catch (e0) { }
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
    function shortTxt(t) { t = String(t || "").replace(/[\r\n\u0003]+/g, " "); return t.length > 60 ? t.slice(0, 57) + "…" : t; }
    api.openFiles = function (title) { try { var f = File.openDialog(title || "Choose a file"); return ok({ path: f ? f.fsName : "" }); } catch (e) { return fail(String(e)); } };
    api.deleteFiles = function (paths) { for (var i = 0; i < paths.length; i++) { try { var f = new File(paths[i]); if (f.exists) f.remove(); } catch (e) { } } return ok(); };

    // =================================================================== Illustrator
    if (isAI) {
        var guard = function (fn) { return function () { var ui = app.userInteractionLevel; app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS; try { return fn.apply(null, arguments); } catch (e) { return fail(String(e.message || e) + (e.line ? " (line " + e.line + ")" : "")); } finally { app.userInteractionLevel = ui; } }; };
        var abRect = function (doc) { return doc.artboards[doc.artboards.getActiveArtboardIndex()].artboardRect; };
        var topItems = function (doc) { var out = []; for (var i = 0; i < doc.layers.length; i++) { var L = doc.layers[i]; if (!L.visible) continue; for (var j = 0; j < L.pageItems.length; j++) out.push(L.pageItems[j]); } return out; };
        var selectedTop = function (doc) {
            var sel = doc.selection, out = [];
            if (!sel || !sel.length || sel.typename === "TextRange") return out;
            for (var i = 0; i < sel.length; i++) { var it = sel[i], p = it.parent, inside = false; while (p && p.typename !== "Layer" && p.typename !== "Document") { for (var k = 0; k < sel.length; k++) if (sel[k] === p) inside = true; p = p.parent; } if (!inside) out.push(it); }
            return out;
        };
        var scanFields = function (doc) {
            var f = [];
            for (var i = 0; i < doc.textFrames.length && f.length < 40; i++) { var t = doc.textFrames[i]; try { if (t.locked || t.hidden) continue; } catch (e) { } t.name = t.name || ("adl_t" + i); f.push({ key: t.name, type: "text", label: t.name.indexOf("adl_t") === 0 ? shortTxt(t.contents) : t.name, value: t.contents }); }
            for (var j = 0; j < doc.placedItems.length && f.length < 50; j++) { var p = doc.placedItems[j]; p.name = p.name || ("adl_p" + j); f.push({ key: p.name, type: "image", label: p.name.indexOf("adl_p") === 0 ? "Image " + (j + 1) : p.name }); }
            return f;
        };
        var byName = function (doc, coll, key) { var c = doc[coll]; for (var i = 0; i < c.length; i++) if (c[i].name === key) return c[i]; return null; };
        var applyFields = function (doc, vals) {
            for (var i = 0; vals && i < vals.length; i++) {
                var v = vals[i]; if (v.value === undefined || v.value === null || v.value === "") continue;
                if (v.type === "text") { var t = byName(doc, "textFrames", v.key); if (t) t.contents = v.value; }
                else { var p = byName(doc, "placedItems", v.key); if (p) { var b = p.geometricBounds; p.file = new File(v.value); var w = b[2] - b[0], h = b[1] - b[3], s = Math.max(w / p.width, h / p.height) * 100; p.resize(s, s); p.position = [b[0] + (w - p.width) / 2, b[1] - (h - p.height) / 2]; } }
            }
        };
        // copies items (keeping their layers) from one document to another, lined up on the active artboards
        var copyItems = function (items, src, dst, scale) {
            var a = abRect(src), b = abRect(dst), k = scale || 1, dx = b[0] - a[0], dy = b[1] - a[1], out = [], layers = {};
            for (var i = items.length - 1; i >= 0; i--) {
                var it = items[i], ln = it.layer ? it.layer.name : "Layer 1", L = layers[ln];
                if (!L) { try { L = dst.layers.getByName(ln); } catch (e) { L = dst.layers.add(); L.name = ln; } layers[ln] = L; }
                var d = it.duplicate(L, ElementPlacement.PLACEATBEGINNING); d.translate(dx, dy); out.push(d);
            }
            if (k !== 1) for (var j = 0; j < out.length; j++) { var p = out[j], pos = p.position; p.resize(k * 100, k * 100, true, true, true, true, k * 100, Transformation.TOPLEFT); p.position = [b[0] + (pos[0] - b[0]) * k, b[1] + (pos[1] - b[1]) * k]; }
            return out;
        };
        // preview: for objects, the artboard is shrunk around them first, so the picture shows just them
        var thumbOf = function (doc, path, objectsOnly) {
            var ab = doc.artboards[0], keep = ab.artboardRect;
            if (objectsOnly) { try { var vb = doc.visibleBounds, m = 4; ab.artboardRect = [vb[0] - m, vb[1] + m, vb[2] + m, vb[3] - m]; } catch (e) { } }
            var r = ab.artboardRect, w = Math.max(Math.abs(r[2] - r[0]), Math.abs(r[1] - r[3])) || 1, sc = Math.min(700, Math.max(5, 420 / w * 100));
            var o = new ExportOptionsPNG24(); o.artBoardClipping = true; o.transparency = true; o.antiAliasing = true; o.horizontalScale = sc; o.verticalScale = sc;
            var f = new File(path); try { if (f.exists) f.remove(); } catch (e1) { }
            doc.exportFile(f, ExportType.PNG24, o);
            if (objectsOnly) { try { ab.artboardRect = keep; } catch (e2) { } }
            return new File(path).exists;
        };
        api.info = guard(function () {
            if (!app.documents.length) return ok({ doc: false, app: "ai" });
            var d = app.activeDocument, r = abRect(d); return ok({ doc: true, app: "ai", name: d.name, w: r[2] - r[0], h: r[1] - r[3], sel: selectedTop(d).length });
        });
        api.save = guard(function (path, thumb, kind) {
            if (!app.documents.length) return fail("Open a document first.");
            var doc = app.activeDocument, items = kind === "sel" ? selectedTop(doc) : topItems(doc);
            if (!items.length) return fail(kind === "sel" ? "Select the objects to save first." : "This document is empty.");
            var r = abRect(doc), nd = app.documents.add(doc.documentColorSpace, r[2] - r[0], r[1] - r[3]);
            try {
                while (nd.layers.length > 1) nd.layers[nd.layers.length - 1].remove();
                nd.layers[0].name = items[0].layer ? items[0].layer.name : "Layer 1";
                copyItems(items, doc, nd, 1);
                if (kind === "sel") { try { var vb = nd.visibleBounds; nd.artboards[0].artboardRect = [vb[0], vb[1], vb[2], vb[3]]; } catch (ea) { } }
                var fr = abRect(nd), fields = scanFields(nd), th = false;
                try { th = thumbOf(nd, thumb, kind === "sel"); } catch (et) { th = false; }
                var o = new IllustratorSaveOptions(); o.pdfCompatible = true;
                nd.saveAs(new File(path), o);
                return ok({ w: fr[2] - fr[0], h: fr[1] - fr[3], fields: fields, count: items.length, thumbOk: th });
            } finally { try { nd.close(SaveOptions.DONOTSAVECHANGES); } catch (e) { } try { app.activeDocument = doc; } catch (e2) { } }
        });
        api.use = guard(function (path, mode, fit, vals, kind) {
            var f = new File(path); if (!f.exists) return fail("Template file not found.");
            var target = app.documents.length ? app.activeDocument : null;
            if (mode === "insert" && !target) return fail("Open a document to insert into.");
            var t = app.open(f);
            try {
                applyFields(t, vals);
                var items = topItems(t), r = abRect(t), dst;
                if (mode === "insert") {
                    dst = target; var b = abRect(dst), k = fit ? Math.min((b[2] - b[0]) / (r[2] - r[0]), (b[1] - b[3]) / (r[1] - r[3])) : 1;
                    app.activeDocument = dst; var out = copyItems(items, t, dst, k);
                    if (kind === "sel" && out.length) {
                        var u = out[0].visibleBounds.slice(0);
                        for (var q = 1; q < out.length; q++) { var v = out[q].visibleBounds; u[0] = Math.min(u[0], v[0]); u[1] = Math.max(u[1], v[1]); u[2] = Math.max(u[2], v[2]); u[3] = Math.min(u[3], v[3]); }
                        var mx = (b[0] + b[2]) / 2 - (u[0] + u[2]) / 2, my = (b[1] + b[3]) / 2 - (u[1] + u[3]) / 2;
                        for (var z = 0; z < out.length; z++) out[z].translate(mx, my);
                    }
                    dst.selection = null; for (var i = 0; i < out.length; i++) out[i].selected = true;
                } else {
                    dst = app.documents.add(t.documentColorSpace, r[2] - r[0], r[1] - r[3]);
                    while (dst.layers.length > 1) dst.layers[dst.layers.length - 1].remove();
                    if (items[0] && items[0].layer) dst.layers[0].name = items[0].layer.name;
                    copyItems(items, t, dst, 1);
                }
                return ok({ name: dst.name });
            } finally { try { t.close(SaveOptions.DONOTSAVECHANGES); } catch (e) { } }
        });
        api.thumb = guard(function (path, thumb, kind) {
            var keep = app.documents.length ? app.activeDocument : null, d = app.open(new File(path)), okT = false;
            try { okT = thumbOf(d, thumb, kind === "sel"); } finally { try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (e) { } if (keep) try { app.activeDocument = keep; } catch (e2) { } }
            return okT ? ok() : fail("Illustrator could not make the preview.");
        });
        // a Photoshop template in Illustrator: placed as an embedded picture on the artboard
        api.placeOther = guard(function (path, fit) {
            if (!app.documents.length) return fail("Open a document to insert into.");
            var doc = app.activeDocument, b = abRect(doc), W = b[2] - b[0], H = b[1] - b[3], f = new File(path);
            if (!f.exists) return fail("Template file not found.");
            var p = doc.activeLayer.placedItems.add(); p.file = f;
            var k = fit ? Math.min(W / p.width, H / p.height) : 1;
            p.resize(k * 100, k * 100);
            p.position = [b[0] + (W - p.width) / 2, b[1] - (H - p.height) / 2];
            p.name = decodeURI(f.name).replace(/\.[^.]+$/, "");
            try { p.embed(); } catch (e) { }
            return ok({ name: doc.name });
        });
        return api;
    }

    // =================================================================== Photoshop
    var NO = DialogModes.NO;
    function c(x) { return charIDToTypeID(x); }
    function s(x) { return stringIDToTypeID(x); }
    function guardPS(fn) { return function () { var a = arguments, ru = app.preferences.rulerUnits, dd = app.displayDialogs; app.preferences.rulerUnits = Units.PIXELS; app.displayDialogs = NO; try { return fn.apply(null, a); } catch (e) { return fail(String(e.message || e) + (e.line ? " (line " + e.line + ")" : "")); } finally { app.preferences.rulerUnits = ru; app.displayDialogs = dd; } }; }
    var pending = null;
    api._run = function () { try { pending.res = pending.fn(); } catch (e) { pending.err = e; } };
    function oneStep(doc, name, fn) { pending = { fn: fn }; doc.suspendHistory(name, "ADLTPL._run()"); var p = pending; pending = null; if (p.err) throw p.err; return p.res; }
    function selectedIds() {
        var out = [], r = new ActionReference(); r.putProperty(c("Prpr"), s("targetLayersIDs")); r.putEnumerated(c("Dcmn"), c("Ordn"), c("Trgt"));
        try { var l = executeActionGet(r).getList(s("targetLayersIDs")); for (var i = 0; i < l.count; i++) out.push(l.getReference(i).getIdentifier()); } catch (e) { }
        if (!out.length) { try { var a = app.activeDocument.activeLayer; if (a && !a.isBackgroundLayer) out.push(activeId()); } catch (e2) { } }
        return out;
    }
    function selectById(id, add) { var r = new ActionReference(); r.putIdentifier(c("Lyr "), id); var d = new ActionDescriptor(); d.putReference(c("null"), r); if (add) d.putEnumerated(s("selectionModifier"), s("selectionModifierType"), s("addToSelection")); d.putBoolean(c("MkVs"), false); executeAction(c("slct"), d, NO); }
    function activeId() { var r = new ActionReference(); r.putProperty(c("Prpr"), s("layerID")); r.putEnumerated(c("Lyr "), c("Ordn"), c("Trgt")); return executeActionGet(r).getInteger(s("layerID")); }
    function newDocFromSelected(name) { var d = new ActionDescriptor(), r = new ActionReference(); r.putClass(c("Dcmn")); d.putReference(c("null"), r); d.putString(c("Nm  "), name); var r2 = new ActionReference(); r2.putEnumerated(c("Lyr "), c("Ordn"), c("Trgt")); d.putReference(c("Usng"), r2); executeAction(c("Mk  "), d, NO); return app.activeDocument; }
    function selectAllLayers() { var d = new ActionDescriptor(), r = new ActionReference(); r.putEnumerated(c("Lyr "), c("Ordn"), c("Trgt")); d.putReference(c("null"), r); executeAction(s("selectAllLayers"), d, NO); }
    function groupSelected(name) { var d = new ActionDescriptor(), r = new ActionReference(); r.putClass(s("layerSection")); d.putReference(c("null"), r); var r2 = new ActionReference(); r2.putEnumerated(c("Lyr "), c("Ordn"), c("Trgt")); d.putReference(c("From"), r2); var n = new ActionDescriptor(); n.putString(c("Nm  "), name); d.putObject(c("Usng"), s("layerSection"), n); executeAction(c("Mk  "), d, NO); return app.activeDocument.activeLayer; }
    function boundsOf(L) { var b = L.bounds; return { l: b[0].as("px"), t: b[1].as("px"), r: b[2].as("px"), b: b[3].as("px") }; }
    function scan(doc) {
        var f = [];
        (function walk(layers) {
            for (var i = 0; i < layers.length && f.length < 50; i++) {
                var L = layers[i];
                if (L.typename === "LayerSet") { walk(L.layers); continue; }
                if (L.kind === LayerKind.TEXT) { doc.activeLayer = L; var v = ""; try { v = L.textItem.contents; } catch (e) { } f.push({ key: activeId(), type: "text", label: L.name, value: v }); }
                else if (L.kind === LayerKind.SMARTOBJECT) { doc.activeLayer = L; f.push({ key: activeId(), type: "image", label: L.name }); }
            }
        })(doc.layers);
        return f;
    }
    function thumbPS(doc, path, trim) {
        var t = doc.duplicate("adl_tpl_thumb", true);
        try {
            if (t.layers.length > 1) { try { t.mergeVisibleLayers(); } catch (e) { } }
            if (trim) { try { t.trim(TrimType.TRANSPARENT); } catch (e1) { } }
            if (t.bitsPerChannel !== BitsPerChannelType.EIGHT) t.bitsPerChannel = BitsPerChannelType.EIGHT;
            if (t.mode !== DocumentMode.RGB) t.changeMode(ChangeMode.RGB);
            var w = t.width.as("px"), h = t.height.as("px"), k = Math.min(1, 400 / Math.max(w, h));
            if (k < 1) t.resizeImage(UnitValue(Math.max(1, Math.round(w * k)), "px"), UnitValue(Math.max(1, Math.round(h * k)), "px"), null, ResampleMethod.BICUBIC);
            t.saveAs(new File(path), new PNGSaveOptions(), true, Extension.LOWERCASE);
        } finally { t.close(SaveOptions.DONOTSAVECHANGES); }
    }
    function fillImage(id, file) {
        selectById(id);
        var r = new ActionReference(); r.putIdentifier(c("Lyr "), id); var so = null; try { so = executeActionGet(r).getObjectValue(s("smartObject")); } catch (e) { }
        var ref = ""; try { ref = String(so.getString(s("fileReference"))); } catch (e1) { }
        var linked = false; try { linked = so.getBoolean(s("linked")); } catch (e2) { }
        if (linked || (ref && !/\.(psd|psb)$/i.test(ref))) { var d0 = new ActionDescriptor(); d0.putPath(c("null"), new File(file)); executeAction(s("placedLayerReplaceContents"), d0, NO); return; }
        var host = app.activeDocument;
        executeAction(s("placedLayerEditContents"), new ActionDescriptor(), NO);
        var sd = app.activeDocument, W = sd.width.as("px"), H = sd.height.as("px");
        for (var k = 0; k < sd.layers.length; k++) { try { sd.layers[k].visible = false; } catch (e3) { } }
        var d = new ActionDescriptor(); d.putPath(c("null"), new File(file)); d.putEnumerated(c("FTcs"), c("QCSt"), c("Qcsa")); executeAction(c("Plc "), d, NO);
        var L = sd.activeLayer, b = boundsOf(L), w = b.r - b.l, h = b.b - b.t;
        if (w > 0 && h > 0) { var sc = Math.max(W / w, H / h) * 100; L.resize(sc, sc, AnchorPosition.MIDDLECENTER); b = boundsOf(L); L.translate(UnitValue(W / 2 - (b.l + b.r) / 2, "px"), UnitValue(H / 2 - (b.t + b.b) / 2, "px")); }
        sd.save(); sd.close(SaveOptions.SAVECHANGES); app.activeDocument = host;
    }
    function applyFields(doc, vals) {
        for (var i = 0; vals && i < vals.length; i++) {
            var v = vals[i]; if (v.value === undefined || v.value === null || v.value === "") continue;
            try {
                if (v.type === "text") { selectById(v.key); doc.activeLayer.textItem.contents = v.value; }
                else fillImage(v.key, v.value);
            } catch (e) { }
        }
    }

    api.info = guardPS(function () {
        if (!app.documents.length) return ok({ doc: false, app: "ps" });
        var d = app.activeDocument; return ok({ doc: true, app: "ps", name: d.name, w: d.width.as("px"), h: d.height.as("px"), sel: selectedIds().length });
    });
    api.save = guardPS(function (path, thumb, kind) {
        if (!app.documents.length) return fail("Open a document first.");
        var doc = app.activeDocument, W = doc.width.as("px"), H = doc.height.as("px"), nd;
        if (kind === "sel") {
            var ids = selectedIds(); if (!ids.length) return fail("Select the layers to save first (Ctrl+click them in the Layers panel).");
            nd = newDocFromSelected("adl_template");
        } else nd = doc.duplicate("adl_template", false);
        try {
            var fields = scan(nd);
            nd.saveAs(new File(path), new PhotoshopSaveOptions(), true, Extension.LOWERCASE);
            thumbPS(nd, thumb, kind === "sel");
            return ok({ w: W, h: H, fields: fields, count: nd.layers.length });
        } finally { try { nd.close(SaveOptions.DONOTSAVECHANGES); } catch (e) { } try { app.activeDocument = doc; } catch (e2) { } }
    });
    api.use = guardPS(function (path, mode, fit, vals) {
        var f = new File(path); if (!f.exists) return fail("Template file not found.");
        var target = app.documents.length ? app.activeDocument : null;
        if (mode === "insert" && !target) return fail("Open a document to insert into.");
        var t = app.open(f), name = "", made = null;
        try {
            applyFields(t, vals);
            if (mode === "insert") {
                app.activeDocument = t; selectAllLayers();
                var g = groupSelected(decodeURI(f.name).replace(/\.[^.]+$/, "")), Ws = t.width.as("px"), Hs = t.height.as("px");
                app.activeDocument = target;
                var Wt = target.width.as("px"), Ht = target.height.as("px");
                oneStep(target, "Insert template", function () {
                    app.activeDocument = t;
                    var d = g.duplicate(target, ElementPlacement.PLACEATBEGINNING);
                    app.activeDocument = target; target.activeLayer = d;
                    if (fit && (Ws !== Wt || Hs !== Ht)) {
                        var k = Math.min(Wt / Ws, Ht / Hs), b = boundsOf(d);
                        d.resize(k * 100, k * 100, AnchorPosition.TOPLEFT);
                        var b2 = boundsOf(d), ox = (Wt - Ws * k) / 2, oy = (Ht - Hs * k) / 2;
                        d.translate(UnitValue(b.l * k + ox - b2.l, "px"), UnitValue(b.t * k + oy - b2.t, "px"));
                    }
                });
                name = target.name;
            } else {
                made = t.duplicate(decodeURI(f.name).replace(/\.[^.]+$/, "") + " copy", false);
                name = made.name;
            }
            return ok({ name: name });
        } finally { try { t.close(SaveOptions.DONOTSAVECHANGES); } catch (e) { } try { if (made) app.activeDocument = made; else if (target) app.activeDocument = target; } catch (e2) { } }
    });
    api.thumb = guardPS(function (path, thumb, kind) {
        var keep = app.documents.length ? app.activeDocument : null, d = app.open(new File(path));
        try { thumbPS(d, thumb, kind === "sel"); } finally { try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (e) { } if (keep) try { app.activeDocument = keep; } catch (e2) { } }
        return ok();
    });
    // an Illustrator template in Photoshop: placed as a vector smart object (double-click opens it in Illustrator)
    api.placeOther = guardPS(function (path, fit) {
        if (!app.documents.length) return fail("Open a document to insert into.");
        var doc = app.activeDocument, f = new File(path); if (!f.exists) return fail("Template file not found.");
        oneStep(doc, "Insert template", function () {
            var W = doc.width.as("px"), H = doc.height.as("px");
            var d = new ActionDescriptor(); d.putPath(c("null"), f); d.putEnumerated(c("FTcs"), c("QCSt"), c("Qcsa")); executeAction(c("Plc "), d, NO);
            var L = doc.activeLayer, b = boundsOf(L), w = b.r - b.l, h = b.b - b.t;
            if (w <= 0 || h <= 0) { try { L.remove(); } catch (er) { } throw new Error("This template looks empty here: its objects were outside the artboard when it was saved. In Illustrator, select the objects and use right-click › Update on the template."); }
            if (fit && w > 0 && h > 0) { var k = Math.min(W / w, H / h) * 100; L.resize(k, k, AnchorPosition.MIDDLECENTER); b = boundsOf(L); }
            L.translate(UnitValue(W / 2 - (b.l + b.r) / 2, "px"), UnitValue(H / 2 - (b.t + b.b) / 2, "px"));
            L.name = decodeURI(f.name).replace(/\.[^.]+$/, "");
        });
        return ok({ name: doc.name });
    });
    return api;
})();
