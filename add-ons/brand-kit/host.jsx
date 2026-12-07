// Brand Kit add-on — Photoshop / Illustrator side. Self-contained (does not need Adlany's own scripts).
var ADLBRAND = (function () {
    var api = {}, isAI = false;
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
    function wrap(fn) { return function () { try { return fn.apply(null, arguments); } catch (e) { return fail(String(e.message || e) + (e.line ? " (line " + e.line + ")" : "")); } }; }
    function rgb(hex) { var n = parseInt(String(hex).replace("#", ""), 16); return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }; }
    function hasDoc() { return app.documents.length > 0; }

    api.host = wrap(function () { return ok({ app: isAI ? "ai" : "ps" }); });
    api.openFiles = wrap(function (title, multi) {
        var r = File.openDialog(title || "Choose files", undefined, !!multi);
        if (!r) return ok({ files: [] });
        if (!(r instanceof Array)) r = [r];
        var out = []; for (var i = 0; i < r.length; i++) out.push(r[i].fsName);
        return ok({ files: out });
    });
    api.deleteFiles = wrap(function (paths) { for (var i = 0; i < paths.length; i++) { try { var f = new File(paths[i]); if (f.exists) f.remove(); } catch (e) { } } return ok(); });

    // ------------------------------------------------------------------ Illustrator
    if (isAI) {
        var aiColor = function (hex) { var c = rgb(hex); if (hasDoc() && app.activeDocument.documentColorSpace === DocumentColorSpace.CMYK) { var k = new CMYKColor(), r = c.r / 255, g = c.g / 255, b = c.b / 255, K = 1 - Math.max(r, g, b); k.black = K * 100; k.cyan = K < 1 ? (1 - r - K) / (1 - K) * 100 : 0; k.magenta = K < 1 ? (1 - g - K) / (1 - K) * 100 : 0; k.yellow = K < 1 ? (1 - b - K) / (1 - K) * 100 : 0; return k; } var o = new RGBColor(); o.red = c.r; o.green = c.g; o.blue = c.b; return o; };
        var paint = function (it, col, stroke) {
            var t = it.typename;
            if (t === "GroupItem") { for (var i = 0; i < it.pageItems.length; i++) paint(it.pageItems[i], col, stroke); return 1; }
            if (t === "CompoundPathItem") { for (var j = 0; j < it.pathItems.length; j++) paint(it.pathItems[j], col, stroke); return 1; }
            if (t === "TextFrame") { if (stroke) it.textRange.characterAttributes.strokeColor = col; else it.textRange.characterAttributes.fillColor = col; return 1; }
            if (t === "PathItem") { if (stroke) { it.stroked = true; it.strokeColor = col; } else { it.filled = true; it.fillColor = col; } return 1; }
            return 0;
        };
        api.setColor = wrap(function (hex, bg) {
            if (!hasDoc()) return fail("Open a document first.");
            var c = aiColor(hex); if (bg) app.activeDocument.defaultStrokeColor = c; else app.activeDocument.defaultFillColor = c;
            return ok({ msg: bg ? "Stroke color set" : "Fill color set" });
        });
        api.applyColor = wrap(function (hex, stroke) {
            if (!hasDoc()) return fail("Open a document first.");
            var sel = app.activeDocument.selection, n = 0, c = aiColor(hex);
            if (!sel || !sel.length) return fail("Select an object or a text first.");
            for (var i = 0; i < sel.length; i++) n += paint(sel[i], c, stroke);
            return n ? ok({ msg: "Color applied" }) : fail("This object can't take a color.");
        });
        api.snapshot = wrap(function () { return fail("Extract colors works in Photoshop."); });
        api.placeLogo = wrap(function (path, pos, pct) {
            if (!hasDoc()) return fail("Open a document first.");
            var doc = app.activeDocument, f = new File(path), ab = doc.artboards[doc.artboards.getActiveArtboardIndex()].artboardRect, W = ab[2] - ab[0], H = ab[1] - ab[3], it;
            if (/\.svg$/i.test(path)) it = doc.activeLayer.groupItems.createFromFile(f);
            else { it = doc.activeLayer.placedItems.add(); it.file = f; }
            var w = it.width, h = it.height, tw = W * pct / 100, s = tw / w * 100; it.resize(s, s);
            w = it.width; h = it.height;
            var m = Math.min(W, H) * 0.05, x = ab[0] + m, y = ab[1] - m;
            if (/right/.test(pos)) x = ab[2] - m - w; if (pos === "center") { x = ab[0] + (W - w) / 2; y = ab[1] - (H - h) / 2; }
            if (/bottom/.test(pos)) y = ab[3] + m + h; if (pos === "bottom") x = ab[0] + (W - w) / 2;
            it.position = [x, y]; it.name = "Logo";
            doc.selection = null;
            if (it.typename === "PlacedItem") { try { it.embed(); } catch (e) { } } else it.selected = true;
            return ok({ msg: "Logo placed" });
        });
        api.fonts = wrap(function () { var out = [], f = app.textFonts; for (var i = 0; i < f.length; i++) { try { out.push([f[i].name, f[i].family, f[i].style]); } catch (e) { } } return ok({ fonts: out }); });
        api.applyFont = wrap(function (ps, size, hex) {
            if (!hasDoc()) return fail("Open a document first.");
            var doc = app.activeDocument, sel = doc.selection, font = null, n = 0;
            try { font = app.textFonts.getByName(ps); } catch (e) { return fail("This font is not installed: " + ps); }
            var targets = [];
            for (var i = 0; sel && i < sel.length; i++) if (sel[i].typename === "TextFrame") targets.push(sel[i]);
            if (!targets.length) { var t = doc.textFrames.pointText([doc.artboards[0].artboardRect[0] + 40, doc.artboards[0].artboardRect[1] - 80]); t.contents = "Your title"; targets.push(t); }
            for (var k = 0; k < targets.length; k++) { var a = targets[k].textRange.characterAttributes; a.textFont = font; if (size) a.size = size; if (hex) a.fillColor = aiColor(hex); n++; }
            return ok({ msg: "Font applied" });
        });
        return api;
    }

    // ------------------------------------------------------------------ Photoshop
    var NO = DialogModes.NO;
    function c(x) { return charIDToTypeID(x); }
    function s(x) { return stringIDToTypeID(x); }
    function sc(hex) { var o = new SolidColor(); o.rgb.hexValue = String(hex).replace("#", ""); return o; }
    function withPixels(fn) { var ru = app.preferences.rulerUnits, tu = app.preferences.typeUnits, dd = app.displayDialogs; app.preferences.rulerUnits = Units.PIXELS; app.preferences.typeUnits = TypeUnits.PIXELS; app.displayDialogs = NO; try { return fn(); } finally { app.preferences.rulerUnits = ru; app.preferences.typeUnits = tu; app.displayDialogs = dd; } }
    var pending = null;
    api._run = function () { try { pending.res = pending.fn(); } catch (e) { pending.err = e; } };
    function oneStep(name, fn) { pending = { fn: fn }; app.activeDocument.suspendHistory(name, "ADLBRAND._run()"); var p = pending; pending = null; if (p.err) throw p.err; return p.res; }
    function boundsOf(L) { var b = L.bounds; return { l: b[0].as("px"), t: b[1].as("px"), r: b[2].as("px"), b: b[3].as("px") }; }
    function setShapeColor(hex) {
        var c0 = rgb(hex), d = new ActionDescriptor(), r = new ActionReference();
        r.putEnumerated(s("contentLayer"), c("Ordn"), c("Trgt")); d.putReference(c("null"), r);
        var fill = new ActionDescriptor(), col = new ActionDescriptor();
        col.putDouble(c("Rd  "), c0.r); col.putDouble(c("Grn "), c0.g); col.putDouble(c("Bl  "), c0.b);
        fill.putObject(c("Clr "), c("RGBC"), col); d.putObject(c("T   "), s("solidColorLayer"), fill);
        executeAction(c("setd"), d, NO);
    }
    function isContentLayer() { try { var r = new ActionReference(); r.putEnumerated(c("Lyr "), c("Ordn"), c("Trgt")); var d = executeActionGet(r); if (!d.hasKey(s("adjustment"))) return false; var l = d.getList(s("adjustment")); return l.count > 0 && l.getClass(0) === s("solidColorLayer"); } catch (e) { return false; } }

    api.setColor = wrap(function (hex, bg) { if (bg) app.backgroundColor = sc(hex); else app.foregroundColor = sc(hex); return ok({ msg: bg ? "Background color set" : "Foreground color set" }); });
    api.applyColor = wrap(function (hex) {
        if (!hasDoc()) return fail("Open a document first.");
        var doc = app.activeDocument, L = doc.activeLayer, msg = "";
        if (L.typename === "LayerSet") return fail("Select a single layer, not a group.");
        oneStep("Brand color", function () {
            if (L.kind === LayerKind.TEXT) { L.textItem.color = sc(hex); msg = "Text color changed"; return; }
            if (L.kind === LayerKind.SOLIDFILL || isContentLayer()) { setShapeColor(hex); msg = "Shape color changed"; return; }
            if (L.kind === LayerKind.NORMAL && !L.isBackgroundLayer) {
                var hadSel = false; try { hadSel = !!doc.selection.bounds; } catch (e) { hadSel = false; }
                if (!hadSel) doc.selection.selectAll();
                doc.selection.fill(sc(hex), ColorBlendMode.NORMAL, 100, true);
                if (!hadSel) doc.selection.deselect();
                msg = "Layer filled (transparent areas kept)"; return;
            }
            throw new Error("Select a text, a shape or a normal layer.");
        });
        return ok({ msg: msg });
    });
    api.snapshot = wrap(function (dir) {
        if (!hasDoc()) return fail("Open a picture first.");
        return withPixels(function () {
            var doc = app.activeDocument, p = dir + "/adl_brand_" + new Date().getTime() + ".png";
            var d2 = doc.duplicate("adl_brand_tmp", true);
            try {
                d2.flatten();
                var w = d2.width.as("px"), h = d2.height.as("px"), k = Math.min(1, 160 / Math.max(w, h));
                if (k < 1) d2.resizeImage(UnitValue(Math.max(1, Math.round(w * k)), "px"), UnitValue(Math.max(1, Math.round(h * k)), "px"), null, ResampleMethod.BICUBIC);
                if (d2.bitsPerChannel !== BitsPerChannelType.EIGHT) d2.bitsPerChannel = BitsPerChannelType.EIGHT;
                if (d2.mode !== DocumentMode.RGB) d2.changeMode(ChangeMode.RGB);
                d2.saveAs(new File(p), new PNGSaveOptions(), true, Extension.LOWERCASE);
            } finally { d2.close(SaveOptions.DONOTSAVECHANGES); }
            app.activeDocument = doc;
            return ok({ path: p });
        });
    });
    api.placeLogo = wrap(function (path, pos, pct) {
        if (!hasDoc()) return fail("Open a document first.");
        return withPixels(function () {
            var doc = app.activeDocument;
            oneStep("Logo", function () {
                var W = doc.width.as("px"), H = doc.height.as("px");
                var d = new ActionDescriptor(); d.putPath(c("null"), new File(path)); d.putEnumerated(c("FTcs"), c("QCSt"), c("Qcsa")); executeAction(c("Plc "), d, NO);
                var L = doc.activeLayer, b = boundsOf(L), w = b.r - b.l, h = b.b - b.t, sc0 = W * pct / 100 / w * 100;
                L.resize(sc0, sc0, AnchorPosition.MIDDLECENTER); b = boundsOf(L); w = b.r - b.l; h = b.b - b.t;
                var m = Math.min(W, H) * 0.05, x = m, y = m;
                if (/right/.test(pos)) x = W - m - w;
                if (pos === "center") { x = (W - w) / 2; y = (H - h) / 2; }
                if (pos === "bottom") { x = (W - w) / 2; y = H - m - h; }
                L.translate(UnitValue(x - b.l, "px"), UnitValue(y - b.t, "px"));
                L.name = "Logo";
            });
            return ok({ msg: "Logo placed" });
        });
    });
    api.fonts = wrap(function () { var out = [], f = app.fonts; for (var i = 0; i < f.length; i++) { try { out.push([f[i].postScriptName, f[i].family, f[i].style]); } catch (e) { } } return ok({ fonts: out }); });
    api.applyFont = wrap(function (ps, size, hex) {
        if (!hasDoc()) return fail("Open a document first.");
        return withPixels(function () {
            var doc = app.activeDocument, L = doc.activeLayer, made = false;
            oneStep("Brand font", function () {
                if (!(L.typename === "ArtLayer" && L.kind === LayerKind.TEXT)) {
                    L = doc.artLayers.add(); L.kind = LayerKind.TEXT; L.textItem.contents = "Your title";
                    L.textItem.position = [doc.width.as("px") * 0.08, doc.height.as("px") * 0.15]; made = true;
                }
                var t = L.textItem; t.font = ps; if (size) t.size = size; if (hex) t.color = sc(hex);
            });
            return ok({ msg: made ? "New text added with the brand font" : "Font applied" });
        });
    });
    return api;
})();
