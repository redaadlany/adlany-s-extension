// Claude Bridge - Photoshop and Illustrator side.
// Runs the scripts Claude puts in the bridge folder, as one undo step in Photoshop,
// then saves a small picture of the document so Claude can see the result.
var ADLBRIDGE = (function () {
    var api = { v: 2 }, isAI = false;
    try { isAI = BridgeTalk.appName === "illustrator"; } catch (e0) { }
    api.isAI = isAI;
    function J(v, depth) {
        depth = depth || 0;
        if (v === null || v === undefined) return "null";
        var t = typeof v;
        if (t === "number") return isFinite(v) ? String(v) : "null";
        if (t === "boolean") return v ? "true" : "false";
        if (t === "string") return '"' + v.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r?\n/g, "\\n").replace(/[\u0000-\u001f]/g, " ") + '"';
        if (t === "function") return '"[function]"';
        if (depth > 12) return '"…"';
        if (v instanceof Array) { var a = []; for (var i = 0; i < v.length && i < 2000; i++) a.push(J(v[i], depth + 1)); return "[" + a.join(",") + "]"; }
        if (v instanceof UnitValue) return J(v.value, depth);
        if (v.typename !== undefined || v.constructor !== Object) { try { return J(String(v.typename ? v.typename + (v.name !== undefined ? ": " + v.name : "") : v)); } catch (e) { return '"object"'; } }
        var o = []; for (var k in v) if (v.hasOwnProperty(k)) o.push(J(k) + ":" + J(v[k], depth + 1));
        return "{" + o.join(",") + "}";
    }
    api.J = J;

    // things Claude's scripts can use
    api._log = [];
    api.log = function () { var a = []; for (var i = 0; i < arguments.length; i++) a.push(typeof arguments[i] === "string" ? arguments[i] : J(arguments[i])); api._log.push(a.join(" ")); };
    api.read = function (path) { var f = new File(path); f.encoding = "UTF-8"; if (!f.open("r")) throw new Error("Can't read " + path); var s = f.read(); f.close(); return s; };
    api.write = function (path, text) { var f = new File(path); f.encoding = "UTF-8"; f.lineFeed = "Unix"; if (!f.open("w")) throw new Error("Can't write " + path); f.write(text); f.close(); };

    // Photoshop action manager helpers
    if (!isAI) {
        api.s2t = function (s) { return stringIDToTypeID(s); };
        api.c2t = function (s) { return charIDToTypeID(s); };
        api.px = function (v) { return typeof v === "number" ? v : v.as("px"); };
    }

    // ------------------------------------------------------------- what is open (Claude reads this)
    function psLayer(L, depth, out, max) {
        if (out.n++ > max) return null;
        var o = { name: L.name, kind: L.typename === "LayerSet" ? "group" : String(L.kind).replace("LayerKind.", "").toLowerCase(), visible: L.visible };
        try { o.opacity = Math.round(L.opacity); } catch (e) { }
        try { o.blend = String(L.blendMode).replace("BlendMode.", "").toLowerCase(); } catch (e) { }
        try { var b = L.bounds; o.bounds = [Math.round(b[0].as("px")), Math.round(b[1].as("px")), Math.round(b[2].as("px")), Math.round(b[3].as("px"))]; } catch (e) { }
        try { if (o.kind === "text") { o.text = String(L.textItem.contents).slice(0, 200); try { o.font = L.textItem.font; o.size = Math.round(L.textItem.size.as("pt") * 10) / 10; } catch (e2) { } } } catch (e) { }
        try { if (L.isBackgroundLayer) o.background = true; } catch (e) { }
        if (L.typename === "LayerSet" && depth < 8) { o.layers = []; for (var i = 0; i < L.layers.length; i++) { var c = psLayer(L.layers[i], depth + 1, out, max); if (c) o.layers.push(c); } }
        return o;
    }
    api.info = function () {
        var r = { app: isAI ? "illustrator" : "photoshop", version: app.version, docs: [] };
        for (var i = 0; i < app.documents.length; i++) r.docs.push(app.documents[i].name);
        if (!app.documents.length) return r;
        var d = app.activeDocument; r.name = d.name;
        try { r.path = d.fullName.fsName; } catch (e) { r.path = ""; }
        if (!isAI) {
            var ru = app.preferences.rulerUnits; app.preferences.rulerUnits = Units.PIXELS;
            try {
                r.width = Math.round(d.width.as("px")); r.height = Math.round(d.height.as("px")); r.resolution = d.resolution;
                r.mode = String(d.mode).replace("DocumentMode.", ""); r.bits = String(d.bitsPerChannel).replace("BitsPerChannelType.", "");
                try { r.active = d.activeLayer.name; } catch (e) { }
                var cnt = { n: 0 }; r.layers = [];
                for (var j = 0; j < d.layers.length; j++) { var c = psLayer(d.layers[j], 0, cnt, 300); if (c) r.layers.push(c); }
                if (cnt.n > 300) r.note = "only the first 300 layers are listed";
            } finally { app.preferences.rulerUnits = ru; }
        } else {
            r.color = String(d.documentColorSpace).replace("DocumentColorSpace.", "");
            r.artboards = []; for (var a = 0; a < d.artboards.length; a++) { var ab = d.artboards[a], rc = ab.artboardRect; r.artboards.push({ name: ab.name, rect: [Math.round(rc[0]), Math.round(rc[1]), Math.round(rc[2]), Math.round(rc[3])], active: a === d.artboards.getActiveArtboardIndex() }); }
            r.layers = []; for (var l = 0; l < d.layers.length; l++) { var L = d.layers[l]; r.layers.push({ name: L.name, visible: L.visible, locked: L.locked, items: L.pageItems.length }); }
            r.counts = { paths: d.pathItems.length, texts: d.textFrames.length, images: d.placedItems.length + d.rasterItems.length, symbols: d.symbolItems.length };
            var sel = d.selection; r.selection = [];
            if (sel && sel.length !== undefined && sel.typename !== "TextRange") for (var s = 0; s < sel.length && s < 50; s++) { var it = sel[s], gb = it.geometricBounds; r.selection.push({ type: it.typename, name: it.name, bounds: [Math.round(gb[0]), Math.round(gb[1]), Math.round(gb[2]), Math.round(gb[3])] }); }
            r.texts = []; for (var t = 0; t < d.textFrames.length && t < 40; t++) r.texts.push(String(d.textFrames[t].contents).slice(0, 120));
        }
        return r;
    };
    api.status = function () { var o = { app: isAI ? "illustrator" : "photoshop", version: app.version, doc: "" }; try { if (app.documents.length) o.doc = app.activeDocument.name; } catch (e) { } return J(o); };

    // ------------------------------------------------------------- a small picture of the result
    api.preview = function (path, maxSide) {
        maxSide = maxSide || 1000;
        if (!app.documents.length) return false;
        var f = new File(path);
        if (!isAI) {
            var d = app.activeDocument, ru = app.preferences.rulerUnits, dup = null;
            app.preferences.rulerUnits = Units.PIXELS;
            var dlg = app.displayDialogs; app.displayDialogs = DialogModes.NO;
            try {
                dup = d.duplicate("claude-preview", true);
                if (dup.mode !== DocumentMode.RGB) dup.changeMode(ChangeMode.RGB);
                if (dup.bitsPerChannel !== BitsPerChannelType.EIGHT) dup.bitsPerChannel = BitsPerChannelType.EIGHT;
                dup.flatten();
                var w = dup.width.as("px"), h = dup.height.as("px"), s = maxSide / Math.max(w, h);
                if (s < 1) dup.resizeImage(UnitValue(Math.round(w * s), "px"), UnitValue(Math.round(h * s), "px"), 72, ResampleMethod.BICUBIC);
                var o = new JPEGSaveOptions(); o.quality = 9; o.embedColorProfile = true;
                dup.saveAs(f, o, true, Extension.LOWERCASE);
            } finally {
                if (dup) dup.close(SaveOptions.DONOTSAVECHANGES);
                app.activeDocument = d; app.preferences.rulerUnits = ru; app.displayDialogs = dlg;
            }
        } else {
            var doc = app.activeDocument, i = doc.artboards.getActiveArtboardIndex(), rc = doc.artboards[i].artboardRect;
            var aw = rc[2] - rc[0], ah = rc[1] - rc[3], sc = Math.min(500, maxSide / Math.max(aw, ah) * 100);
            var ui = app.userInteractionLevel; app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS;
            try {
                var e = new ExportOptionsJPEG(); e.artBoardClipping = true; e.horizontalScale = sc; e.verticalScale = sc; e.qualitySetting = 80; e.antiAliasing = true;
                doc.exportFile(f, ExportType.JPEG, e);
            } finally { app.userInteractionLevel = ui; }
        }
        return true;
    };

    // ------------------------------------------------------------- run one script
    api._path = ""; api._res = null; api._err = null;
    api._go = function () {
        try { var src = api.read(api._path); api._res = eval(src); }
        catch (e) { api._err = { message: String(e.message || e), line: e.line || 0 }; }
    };
    // returns JSON: {ok, result, log, error, line, ms, preview}
    api.run = function (path, title, previewPath, wantPreview) {
        var t0 = new Date().getTime();
        api._path = path; api._res = null; api._err = null; api._log = [];
        var oneStep = false;
        if (!isAI && app.documents.length) {
            try { app.activeDocument.suspendHistory("Claude: " + (title || "script"), "ADLBRIDGE._go()"); oneStep = true; } catch (e) { api._err = null; }
        }
        if (!oneStep) {
            var ui = isAI ? app.userInteractionLevel : null;
            if (isAI) app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS;
            try { api._go(); } finally { if (isAI) app.userInteractionLevel = ui; }
        }
        var out = { ok: !api._err, ms: new Date().getTime() - t0, log: api._log, oneUndo: oneStep };
        if (api._err) { out.error = api._err.message; out.line = api._err.line; }
        else out.result = api._res;
        if (wantPreview && previewPath) { try { out.preview = api.preview(previewPath) ? previewPath : ""; } catch (e) { out.previewError = String(e.message || e); } }
        try { if (app.documents.length) out.doc = app.activeDocument.name; } catch (e) { }
        return J(out);
    };
    return api;
})();
