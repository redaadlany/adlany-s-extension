// Adlany's Light add-on — Photoshop side. Self-contained (does not need Adlany's own scripts).
// The panel does all the light math; Photoshop only gives a small snapshot of the photo and places the finished light maps.
var ADLLIGHT = (function () {
    var api = {}, NO = DialogModes.NO, pending = null;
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
    function wrap(fn) { return function () { try { return fn.apply(null, arguments); } catch (e) { return J({ ok: false, msg: String(e.message || e) + (e.line ? " (line " + e.line + ")" : "") }); } }; }
    function c(x) { return charIDToTypeID(x); }
    function s(x) { return stringIDToTypeID(x); }
    function withPixels(fn) { var ru = app.preferences.rulerUnits, dd = app.displayDialogs; app.preferences.rulerUnits = Units.PIXELS; app.displayDialogs = NO; try { return fn(); } finally { app.preferences.rulerUnits = ru; app.displayDialogs = dd; } }
    api._run = function () { try { pending.res = pending.fn(); } catch (e) { pending.err = e; } };
    function oneStep(name, fn) { pending = { fn: fn }; app.activeDocument.suspendHistory(name, "ADLLIGHT._run()"); var p = pending; pending = null; if (p.err) throw p.err; return p.res; }
    function activeId() { var r = new ActionReference(); r.putProperty(c("Prpr"), s("layerID")); r.putEnumerated(c("Lyr "), c("Ordn"), c("Trgt")); return executeActionGet(r).getInteger(s("layerID")); }
    function deleteById(id) { try { var r = new ActionReference(); r.putIdentifier(c("Lyr "), id); var d = new ActionDescriptor(); d.putReference(c("null"), r); executeAction(c("Dlt "), d, NO); } catch (e) { } }
    function deselect() { try { app.activeDocument.selection.deselect(); } catch (e) { } }
    function boundsOf(L) { var b = L.bounds; return { l: b[0].as("px"), t: b[1].as("px"), r: b[2].as("px"), b: b[3].as("px") }; }
    function placeFile(path) { var d = new ActionDescriptor(); d.putPath(c("null"), new File(path)); d.putEnumerated(c("FTcs"), c("QCSt"), c("Qcsa")); executeAction(c("Plc "), d, NO); return app.activeDocument.activeLayer; }
    function cover(L, W, H) { var b = boundsOf(L), w = b.r - b.l, h = b.b - b.t; if (w < 1 || h < 1) return; L.resize(W / w * 100, H / h * 100, AnchorPosition.MIDDLECENTER); b = boundsOf(L); L.translate(UnitValue(-b.l, "px"), UnitValue(-b.t, "px")); }
    function loadTransparency(id) { var d = new ActionDescriptor(), r = new ActionReference(); r.putProperty(c("Chnl"), c("fsel")); d.putReference(c("null"), r); var r2 = new ActionReference(); r2.putEnumerated(c("Chnl"), c("Chnl"), c("Trsp")); r2.putIdentifier(c("Lyr "), id); d.putReference(c("T   "), r2); executeAction(c("setd"), d, NO); }
    function addMaskFromSelection() { var r = new ActionReference(); r.putEnumerated(c("Chnl"), c("Chnl"), c("Msk ")); var d = new ActionDescriptor(); d.putClass(c("Nw  "), c("Chnl")); d.putReference(c("At  "), r); d.putEnumerated(c("Usng"), c("UsrM"), c("RvlS")); executeAction(c("Mk  "), d, NO); }
    var BL = { "color-dodge": "COLORDODGE", "linear-dodge": "LINEARDODGE", screen: "SCREEN", multiply: "MULTIPLY", "soft-light": "SOFTLIGHT", overlay: "OVERLAY" };
    function subjectLayer(doc) {
        try { var a = doc.activeLayer; if (a && a.typename === "ArtLayer" && !a.isBackgroundLayer && a.kind !== LayerKind.TEXT) return a; } catch (e) { }
        return null;
    }
    function savePng(d, path) { var o = new PNGSaveOptions(); try { o.compression = 1; } catch (e) { } d.saveAs(new File(path), o, true, Extension.LOWERCASE); }
    function shrink(d, maxSide) {
        var w = d.width.as("px"), h = d.height.as("px"), k = Math.min(1, maxSide / Math.max(w, h));
        if (k < 1) d.resizeImage(UnitValue(Math.max(1, Math.round(w * k)), "px"), UnitValue(Math.max(1, Math.round(h * k)), "px"), null, ResampleMethod.BICUBIC);
        if (d.bitsPerChannel !== BitsPerChannelType.EIGHT) d.bitsPerChannel = BitsPerChannelType.EIGHT;
        if (d.mode !== DocumentMode.RGB) d.changeMode(ChangeMode.RGB);
    }

    api.docInfo = wrap(function () {
        if (!app.documents.length) return ok({ doc: false });
        return withPixels(function () { var d = app.activeDocument, L = subjectLayer(d); return ok({ doc: true, w: d.width.as("px"), h: d.height.as("px"), subject: L ? L.name : "" }); });
    });

    // a small copy of the whole picture + of the selected layer alone (for the preview and the 3D shape)
    api.snapshot = wrap(function (dir, maxSide) {
        if (!app.documents.length) return ok({ doc: false });
        return withPixels(function () {
            var doc = app.activeDocument, W = doc.width.as("px"), H = doc.height.as("px"), L = subjectLayer(doc), stamp = new Date().getTime();
            var comp = dir + "/adl_light_comp_" + stamp + ".png", subj = "", note = "";
            var d2 = doc.duplicate("adl_light_tmp", true);
            try { d2.flatten(); shrink(d2, maxSide); savePng(d2, comp); } finally { d2.close(SaveOptions.DONOTSAVECHANGES); }
            app.activeDocument = doc;
            if (L) {
                var wasVisible = L.visible;
                try {
                    var d3 = app.documents.add(UnitValue(W, "px"), UnitValue(H, "px"), doc.resolution, "adl_light_subj", NewDocumentMode.RGB, DocumentFill.TRANSPARENT);
                    app.activeDocument = doc;
                    L.duplicate(d3, ElementPlacement.PLACEATBEGINNING);
                    app.activeDocument = d3;
                    try { d3.activeLayer.visible = true; d3.activeLayer.opacity = 100; d3.activeLayer.blendMode = BlendMode.NORMAL; } catch (e1) { }
                    subj = dir + "/adl_light_subj_" + stamp + ".png";
                    try { shrink(d3, maxSide); savePng(d3, subj); } finally { d3.close(SaveOptions.DONOTSAVECHANGES); }
                } catch (e2) { subj = ""; note = "Could not read the selected layer (" + (e2.message || e2) + ")"; }
                app.activeDocument = doc;
                try { doc.activeLayer = L; L.visible = wasVisible; } catch (e3) { }
            }
            return ok({ doc: true, w: W, h: H, comp: comp, subj: subj, subject: L ? L.name : "", note: note });
        });
    });

    api.findGroup = wrap(function (prefix) {
        if (!app.documents.length) return ok({ found: false });
        return withPixels(function () {
            var doc = app.activeDocument, L = null; try { L = doc.activeLayer; } catch (e) { return ok({ found: false }); }
            while (L && L.typename !== "Document") { if (String(L.name).indexOf(prefix) === 0) { doc.activeLayer = L; return ok({ found: true, id: activeId() }); } L = L.parent; }
            return ok({ found: false });
        });
    });

    // o = { name, replaceId, layers:[{png, blend, opacity, name}] }  (bottom to top)
    api.apply = wrap(function (o) {
        if (!app.documents.length) throw new Error("Open a document first.");
        return withPixels(function () {
            var doc = app.activeDocument, W = doc.width.as("px"), H = doc.height.as("px");
            return ok(oneStep("Light", function () {
                if (o.replaceId) deleteById(o.replaceId);
                var L = subjectLayer(doc), sid = 0;
                if (L) { doc.activeLayer = L; sid = activeId(); }
                deselect();
                var g = doc.layerSets.add(); g.name = o.name;
                if (L) g.move(L, ElementPlacement.PLACEBEFORE);
                for (var i = 0; i < o.layers.length; i++) {
                    var it = o.layers[i];
                    doc.activeLayer = g;
                    var P = placeFile(it.png); cover(P, W, H);
                    P.move(g, ElementPlacement.INSIDE);
                    try { P.blendMode = BlendMode[BL[it.blend] || "SCREEN"]; } catch (eb) { }
                    P.opacity = Math.max(1, Math.min(100, it.opacity));
                    P.name = it.name;
                }
                if (L) { doc.activeLayer = g; loadTransparency(sid); try { addMaskFromSelection(); } catch (em) { } deselect(); }
                doc.activeLayer = g;
                return { name: g.name, masked: !!L };
            }));
        });
    });

    api.deleteFiles = wrap(function (paths) { for (var i = 0; i < paths.length; i++) { try { var f = new File(paths[i]); if (f.exists) f.remove(); } catch (e) { } } return ok(); });
    return api;
})();
