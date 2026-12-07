// Adlany's — host script for Photoshop (ExtendScript / ES3).
// Every public function returns a JSON string: {"ok":true,...} or {"ok":false,"msg":"..."}.
var ADL_IMPL = (function () {
    var NO = DialogModes.NO;
    function s(x) { return stringIDToTypeID(x); }
    function c(x) { return charIDToTypeID(x); }

    // ---------------------------------------------------------------- JSON
    function J(v) {
        if (v === null || v === undefined) return "null";
        var t = typeof v;
        if (t === "number") return isFinite(v) ? String(v) : "null";
        if (t === "boolean") return v ? "true" : "false";
        if (t === "string") return '"' + v.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\t/g, "\\t").replace(/[\u0000-\u001f\u2028\u2029]/g, function (ch) { var h = ch.charCodeAt(0).toString(16); return "\\u" + "0000".substr(h.length) + h; }) + '"';
        if (v instanceof Array) { var a = []; for (var i = 0; i < v.length; i++) a.push(J(v[i])); return "[" + a.join(",") + "]"; }
        var o = []; for (var k in v) if (v.hasOwnProperty(k)) o.push(J(k) + ":" + J(v[k]));
        return "{" + o.join(",") + "}";
    }
    function ok(o) { o = o || {}; o.ok = true; return J(o); }
    function fail(e) { return J({ ok: false, msg: String(e && e.message ? e.message : e) }); }

    // ---------------------------------------------------------------- helpers
    function hexToRGB(hex) { var n = parseInt(String(hex).replace("#", ""), 16); return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }; }
    function rgbDesc(hex) { var o = hexToRGB(hex), d = new ActionDescriptor(); d.putDouble(c("Rd  "), o.r); d.putDouble(c("Grn "), o.g); d.putDouble(c("Bl  "), o.b); return d; }
    function solidColor(hex) { var sc = new SolidColor(); sc.rgb.hexValue = String(hex).replace("#", ""); return sc; }
    function needDoc() { if (!app.documents.length) throw new Error("Open a document first."); }
    function withPixels(fn) {
        var ru = app.preferences.rulerUnits, tu = app.preferences.typeUnits, dd = app.displayDialogs;
        app.preferences.rulerUnits = Units.PIXELS; app.preferences.typeUnits = TypeUnits.PIXELS; app.displayDialogs = NO;
        try { return fn(); } finally { app.preferences.rulerUnits = ru; app.preferences.typeUnits = tu; app.displayDialogs = dd; }
    }
    // run fn inside one history step named `name` (one Ctrl+Z)
    var pending = null;
    function oneStep(name, fn) {
        pending = { fn: fn, res: null, err: null };
        app.activeDocument.suspendHistory(name, "ADL._run()");
        var p = pending; pending = null;
        if (p.err) throw p.err;
        return p.res;
    }
    function docProp(p) { var r = new ActionReference(); r.putProperty(c("Prpr"), s(p)); r.putEnumerated(c("Dcmn"), c("Ordn"), c("Trgt")); return executeActionGet(r); }
    function layerById(id) { var r = new ActionReference(); r.putIdentifier(c("Lyr "), id); return executeActionGet(r); }
    function layerByIndex(i) { var r = new ActionReference(); r.putIndex(c("Lyr "), i); return executeActionGet(r); }
    function activeId() { var r = new ActionReference(); r.putProperty(c("Prpr"), s("layerID")); r.putEnumerated(c("Lyr "), c("Ordn"), c("Trgt")); return executeActionGet(r).getInteger(s("layerID")); }
    function docKey() { try { return docProp("documentID").getInteger(s("documentID")); } catch (e) { return 0; } }
    function selectById(id, add) {
        var r = new ActionReference(); r.putIdentifier(c("Lyr "), id);
        var d = new ActionDescriptor(); d.putReference(c("null"), r);
        if (add) d.putEnumerated(s("selectionModifier"), s("selectionModifierType"), s("addToSelection"));
        d.putBoolean(c("MkVs"), false);
        executeAction(c("slct"), d, NO);
    }
    function reselect(ids) { for (var i = 0; i < ids.length; i++) try { selectById(ids[i], i > 0); } catch (e) { } }
    function selectedIds() {
        var out = [];
        if (!app.documents.length) return out;
        var d = docProp("targetLayers");
        if (!d.hasKey(s("targetLayers"))) return out;
        var list = d.getList(s("targetLayers")), bg = false;
        try { bg = docProp("hasBackgroundLayer").getBoolean(s("hasBackgroundLayer")); } catch (e) { }
        for (var i = 0; i < list.count; i++) { try { out.push(layerByIndex(list.getReference(i).getIndex() + (bg ? 0 : 1)).getInteger(s("layerID"))); } catch (e2) { } }
        if (!out.length) { try { out.push(activeId()); } catch (e3) { } }
        return out;
    }
    function kindOf(d) {
        if (d.hasKey(s("textKey"))) return "text";
        if (d.hasKey(s("smartObject"))) return "smart";
        try { var sec = d.getEnumerationValue(s("layerSection")); if (sec === s("layerSectionStart")) return "group"; if (sec === s("layerSectionEnd")) return "end"; } catch (e) { }
        if (d.hasKey(s("adjustment"))) { try { if (d.getList(s("adjustment")).getClass(0) === s("solidColorLayer")) return "fill"; } catch (e2) { } return "adjust"; }
        try { if (d.getBoolean(s("background"))) return "background"; } catch (e3) { }
        return "pixel";
    }
    function nameOf(d) { return d.getString(c("Nm  ")); }
    function deleteById(id) { try { var r = new ActionReference(); r.putIdentifier(c("Lyr "), id); var d = new ActionDescriptor(); d.putReference(c("null"), r); executeAction(c("Dlt "), d, NO); return true; } catch (e) { return false; } }
    function exists(id) { try { layerById(id); return true; } catch (e) { return false; } }
    function deselect() { try { app.activeDocument.selection.deselect(); } catch (e) { } }
    function boundsOf(layer) { var b = layer.bounds; return { l: b[0].as("px"), t: b[1].as("px"), r: b[2].as("px"), b: b[3].as("px") }; }
    function setFillColor(hex) {
        var d = new ActionDescriptor(), r = new ActionReference();
        r.putEnumerated(s("contentLayer"), c("Ordn"), c("Trgt")); d.putReference(c("null"), r);
        var fill = new ActionDescriptor(); fill.putObject(c("Clr "), c("RGBC"), rgbDesc(hex));
        d.putObject(c("T   "), s("solidColorLayer"), fill);
        executeAction(c("setd"), d, NO);
    }
    function newFillLayer(hex) {
        var d = new ActionDescriptor(), r = new ActionReference(); r.putClass(s("contentLayer")); d.putReference(c("null"), r);
        var l = new ActionDescriptor(), t = new ActionDescriptor(); t.putObject(c("Clr "), c("RGBC"), rgbDesc(hex));
        l.putObject(c("Type"), s("solidColorLayer"), t); d.putObject(c("Usng"), s("contentLayer"), l);
        executeAction(c("Mk  "), d, NO);
        return app.activeDocument.activeLayer;
    }
    // Paths are created in points: work at 72 ppi so 1 point = 1 pixel, then restore.
    function at72(fn) {
        var doc = app.activeDocument, res = doc.resolution;
        if (Math.abs(res - 72) > 0.001) doc.resizeImage(undefined, undefined, 72, ResampleMethod.NONE);
        try { return fn(); } finally { if (Math.abs(res - 72) > 0.001) doc.resizeImage(undefined, undefined, res, ResampleMethod.NONE); }
    }
    // A vector shape layer (solid color fill + vector mask) from subpaths in pixels:
    // subs = [{op:"add"|"sub", pts:[[ax,ay,lx,ly,rx,ry],...]}]. Call inside at72().
    var shapeN = 0;
    function makeShape(subs, hex, name) {
        var doc = app.activeDocument, infos = [];
        for (var i = 0; i < subs.length; i++) {
            var pts = subs[i].pts, ppis = [];
            for (var j = 0; j < pts.length; j++) {
                var p = new PathPointInfo(), q = pts[j];
                p.kind = PointKind.CORNERPOINT;
                // Photoshop: leftDirection = handle toward the NEXT point, rightDirection = handle from the PREVIOUS point
                // (the opposite of Illustrator). Using them the other way round cut the corners of every curve.
                p.anchor = [q[0], q[1]]; p.leftDirection = [q[4], q[5]]; p.rightDirection = [q[2], q[3]];
                ppis.push(p);
            }
            var sp = new SubPathInfo();
            sp.closed = true;
            sp.operation = subs[i].op === "sub" ? ShapeOperation.SHAPESUBTRACT : (i === 0 ? ShapeOperation.SHAPEADD : ShapeOperation.SHAPEADD);
            sp.entireSubPath = ppis;
            infos.push(sp);
        }
        if (!infos.length) throw new Error("Empty shape.");
        var pname = "Adlanys temp path " + (++shapeN);
        var pi = doc.pathItems.add(pname, infos);
        pi.select();
        var layer = newFillLayer(hex);
        // a fill layer made while a path is selected gets it as vector mask; if not, add it explicitly
        var hasMask = false;
        try { var ld = layerById(activeId()); hasMask = ld.hasKey(s("hasVectorMask")) && ld.getBoolean(s("hasVectorMask")); } catch (e0) { hasMask = true; }
        if (!hasMask) {
            pi.select();
            var vd = new ActionDescriptor(), r1 = new ActionReference(), r2 = new ActionReference(), r3 = new ActionReference();
            r1.putClass(c("Path")); vd.putReference(c("null"), r1);
            r2.putEnumerated(c("Path"), c("Path"), s("vectorMask")); vd.putReference(c("At  "), r2);
            r3.putEnumerated(c("Path"), c("Ordn"), c("Trgt")); vd.putReference(c("Usng"), r3);
            executeAction(c("Mk  "), vd, NO);
        }
        try { pi.remove(); } catch (e) { try { doc.pathItems.getByName(pname).remove(); } catch (e2) { } }
        if (name) layer.name = name;
        return layer;
    }

    // ---------------------------------------------------------------- shared library file
    function dataFolder() { var f = new Folder(Folder.userData + "/Adlanys"); if (!f.exists) f.create(); return f; }
    function readText(f) { f.encoding = "UTF-8"; if (!f.open("r")) throw new Error("Cannot read " + f.fsName); var t = f.read(); f.close(); return t; }
    function writeText(f, t) { f.encoding = "UTF-8"; f.lineFeed = "Unix"; if (!f.open("w")) throw new Error("Cannot write " + f.fsName); f.write(t); f.close(); }
    function isWin() { return $.os.indexOf("Windows") >= 0; }

    var api = {};
    api._run = function () { try { pending.res = pending.fn(); } catch (e) { pending.err = e; } };
    function wrap(fn) { return function () { try { return fn.apply(null, arguments); } catch (e) { return fail(e); } }; }

    api.appInfo = wrap(function () { return ok({ version: String(app.version) }); });
    api.dataRead = wrap(function () { var f = new File(dataFolder().fsName + "/adlanys-data.json"); return ok({ data: f.exists ? readText(f) : "" }); });
    api.dataWrite = wrap(function (str) {
        var dir = dataFolder(), f = new File(dir.fsName + "/adlanys-data.json");
        if (f.exists) { var bak = new File(dir.fsName + "/adlanys-data.backup.json"); if (bak.exists) bak.remove(); f.copy(bak.fsName); }
        writeText(f, str); return ok();
    });
    api.saveJson = wrap(function (str, name) {
        var def = new File(Folder.desktop + "/" + String(name || "adlanys").replace(/[\\\/:*?"<>|]+/g, "-") + ".json");
        var f = def.saveDlg("Export", isWin() ? "JSON:*.json" : undefined);
        if (!f) return J({ ok: false, cancel: true });
        if (!/\.json$/i.test(f.name)) f = new File(f.fsName + ".json");
        writeText(f, str); return ok({ path: f.fsName });
    });
    api.openJson = wrap(function () {
        var f = File.openDialog("Import", isWin() ? "JSON:*.json" : undefined, false);
        if (!f) return J({ ok: false, cancel: true });
        return ok({ data: readText(f) });
    });
    api.chooseImages = wrap(function (multi) {
        var r = File.openDialog("Choose images", isWin() ? "Images:*.png;*.jpg;*.jpeg;*.webp;*.gif" : undefined, multi !== false);
        if (!r) return J({ ok: false, cancel: true });
        if (!(r instanceof Array)) r = [r];
        var out = []; for (var i = 0; i < r.length; i++) out.push({ path: r[i].fsName, name: decodeURI(r[i].name).replace(/\.[^.]+$/, "") });
        return ok({ files: out });
    });
    api.savePngDlg = wrap(function (name) {
        var def = new File(Folder.desktop + "/" + String(name || "showcase").replace(/[\\\/:*?"<>|]+/g, "-") + ".png");
        var f = def.saveDlg("Save PNG", isWin() ? "PNG:*.png" : undefined);
        if (!f) return J({ ok: false, cancel: true });
        if (!/\.png$/i.test(f.name)) f = new File(f.fsName + ".png");
        return ok({ path: f.fsName });
    });
    api.pickColor = wrap(function (hex) {
        var old = app.foregroundColor;
        app.foregroundColor = solidColor(hex || "#ffffff");
        var picked = app.showColorPicker();
        var res = "#" + app.foregroundColor.rgb.hexValue.toLowerCase();
        app.foregroundColor = old;
        return picked ? ok({ hex: res }) : J({ ok: false, cancel: true });
    });
    api.listFonts = wrap(function () {
        var out = [], f = app.fonts;
        for (var i = 0; i < f.length; i++) { try { out.push([f[i].postScriptName, f[i].family, f[i].style]); } catch (e) { } }
        return ok({ fonts: out });
    });
    api.docInfo = wrap(function () {
        if (!app.documents.length) return ok({ doc: false });
        return withPixels(function () {
            var doc = app.activeDocument, sel = null;
            try { var b = doc.selection.bounds; sel = { l: b[0].as("px"), t: b[1].as("px"), r: b[2].as("px"), b: b[3].as("px") }; } catch (e) { sel = null; }
            return ok({ doc: true, key: docKey(), name: doc.name, w: doc.width.as("px"), h: doc.height.as("px"), res: doc.resolution, sel: sel, guides: (function () { try { return doc.guides.length; } catch (e2) { return 0; } })() });
        });
    });
    api.selection = wrap(function () {
        if (!app.documents.length) return ok({ doc: 0, layers: [] });
        var ids = selectedIds(), out = [];
        for (var i = 0; i < ids.length && i < 50; i++) { try { var d = layerById(ids[i]); out.push({ id: ids[i], name: nameOf(d), kind: kindOf(d) }); } catch (e) { } }
        return ok({ doc: docKey(), layers: out });
    });

    // =====================================================================================
    // ICONS — a vector shape layer
    // =====================================================================================
    api.insertIcon = wrap(function (o) {
        needDoc();
        return withPixels(function () {
            var name = oneStep("Insert icon", function () {
                return at72(function () {
                    deselect();
                    var L = makeShape(o.subs, o.color || "#000000", o.name || "Icon");
                    return L.name;
                });
            });
            return ok({ name: name });
        });
    });

    // =====================================================================================
    // LAYOUTS — real, editable layers in groups
    // =====================================================================================
    var LAYOUT_GROUP = "Adlany's Layout";
    function findGroup(parent, name) { for (var i = 0; i < parent.layerSets.length; i++) if (parent.layerSets[i].name === name || parent.layerSets[i].name.indexOf(name + " ·") === 0) return parent.layerSets[i]; return null; }
    function makeText(e) {
        var doc = app.activeDocument, L = doc.artLayers.add();
        L.kind = LayerKind.TEXT;
        var ti = L.textItem;
        ti.kind = TextType.POINTTEXT;
        ti.contents = String(e.text).replace(/\n/g, "\r");
        try { if (e.font) ti.font = e.font; } catch (ef) { }
        ti.size = Math.max(1, e.size);
        ti.color = solidColor(e.color || "#ffffff");
        ti.justification = e.align === "center" ? Justification.CENTER : e.align === "right" ? Justification.RIGHT : Justification.LEFT;
        if (e.tracking) try { ti.tracking = e.tracking; } catch (et) { }
        if (e.caps) try { ti.capitalization = TextCase.ALLCAPS; } catch (ec) { }
        if (e.leading) try { ti.useAutoLeading = false; ti.leading = e.leading; } catch (el) { }
        ti.position = [UnitValue(e.x, "px"), UnitValue(e.y, "px")];
        if (e.opacity !== undefined && e.opacity < 100) L.opacity = e.opacity;
        L.name = e.name || "Text";
        return L;
    }
    function buildLayoutRun(o) {
        var doc = app.activeDocument;
        if (o.replace) { var old = findGroup(doc, LAYOUT_GROUP); if (old) old.remove(); }
        deselect();
        var top = doc.layerSets.add(); top.name = LAYOUT_GROUP + (o.tag ? " · " + o.tag : "");
        try { if (top.parent !== doc) top.move(doc, ElementPlacement.PLACEATBEGINNING); } catch (em) { }
        var groups = {};
        for (var g = 0; g < o.groups.length; g++) { var gs = top.layerSets.add(); gs.name = o.groups[g]; groups[o.groups[g]] = gs; }
        at72(function () {
            for (var i = 0; i < o.elements.length; i++) {
                var e = o.elements[i], L = null;
                if (e.k === "bg") { L = newFillLayer(e.color); L.name = e.name || "Background color"; L.move(top, ElementPlacement.PLACEATEND); continue; }
                if (e.k === "shape") { deselect(); L = makeShape(e.subs, e.color, e.name); if (e.opacity !== undefined && e.opacity < 100) L.opacity = e.opacity; }
                else if (e.k === "text") L = makeText(e);
                if (!L) continue;
                L.move(groups[e.group] || top, ElementPlacement.PLACEATBEGINNING);
            }
        });
        // empty groups are just noise
        for (var k = top.layerSets.length - 1; k >= 0; k--) if (!top.layerSets[k].layers.length) top.layerSets[k].remove();
        doc.activeLayer = top;
        return top.name;
    }
    api.buildLayout = wrap(function (o) {
        if (o.newDoc) {
            withPixels(function () { app.documents.add(o.newDoc.w, o.newDoc.h, o.newDoc.res || 72, o.newDoc.name || "Slide", NewDocumentMode.RGB, DocumentFill.WHITE); });
        }
        needDoc();
        return withPixels(function () { var n = oneStep("Adlany's layout", function () { return buildLayoutRun(o); }); return ok({ name: n, doc: docKey() }); });
    });
    // Update brand fields in every open document that has an Adlany's layout
    function walk(container, fn) {
        for (var i = 0; i < container.layers.length; i++) { var L = container.layers[i]; fn(L); if (L.typename === "LayerSet") walk(L, fn); }
    }
    api.updateLayouts = wrap(function (o) {
        var n = 0, docs = 0, keep = app.documents.length ? app.activeDocument : null;
        withPixels(function () {
            for (var d = 0; d < app.documents.length; d++) {
                var doc = app.documents[d], top = findGroup(doc, LAYOUT_GROUP);
                if (!top) continue;
                app.activeDocument = doc; docs++;
                oneStep("Update layout", function () {
                    walk(top, function (L) {
                        var key = L.name;
                        if (L.kind === LayerKind.TEXT && o.texts.hasOwnProperty(key)) { L.textItem.contents = String(o.texts[key]).replace(/\n/g, "\r"); n++; }
                        else if (o.colors.hasOwnProperty(key)) { try { doc.activeLayer = L; setFillColor(o.colors[key]); n++; } catch (e) { } }
                    });
                });
            }
        });
        if (keep) app.activeDocument = keep;
        return ok({ n: n, docs: docs });
    });

    // =====================================================================================
    // GUIDES
    // =====================================================================================
    function addGuide(vertical, px) {
        try { app.activeDocument.guides.add(vertical ? Direction.VERTICAL : Direction.HORIZONTAL, px); return; } catch (e) { }
        var d = new ActionDescriptor(), g = new ActionDescriptor();
        g.putUnitDouble(c("Pstn"), c("#Pxl"), px);
        g.putEnumerated(c("Ornt"), c("Ornt"), c(vertical ? "Vrtc" : "Hrzn"));
        d.putObject(c("Nw  "), c("Gd  "), g);
        executeAction(c("Mk  "), d, NO);
    }
    function clearGuides() {
        try { executeAction(s("clearAllGuides"), undefined, NO); }
        catch (e) { try { var gs = app.activeDocument.guides; for (var i = gs.length - 1; i >= 0; i--) gs[i].remove(); } catch (e2) { } }
    }
    api.applyGuides = wrap(function (o) {
        if (o.newDoc) withPixels(function () { app.documents.add(o.newDoc.w, o.newDoc.h, o.newDoc.res || 72, o.newDoc.name || "Untitled", NewDocumentMode.RGB, DocumentFill.WHITE); });
        needDoc();
        withPixels(function () {
            oneStep("Guides", function () {
                if (o.clear) clearGuides();
                for (var i = 0; i < o.v.length; i++) addGuide(true, o.v[i]);
                for (var j = 0; j < o.h.length; j++) addGuide(false, o.h[j]);
            });
        });
        return ok({ n: o.v.length + o.h.length });
    });
    api.clearGuides = wrap(function () { needDoc(); oneStep("Clear guides", clearGuides); return ok(); });

    // =====================================================================================
    // SHOWCASE — get images from Photoshop, and build the result as layers
    // =====================================================================================
    function tempFile(tag) { return new File(Folder.temp + "/adlanys_" + tag + "_" + new Date().getTime() + "_" + Math.floor(Math.random() * 1e5) + ".png"); }
    function savePng(doc, f) { var po = new PNGSaveOptions(); try { po.compression = 1; } catch (e) { } doc.saveAs(f, po, true, Extension.LOWERCASE); }
    api.exportOpenDocs = wrap(function () {
        if (!app.documents.length) throw new Error("Open some documents first.");
        var keep = app.activeDocument, out = [];
        withPixels(function () {
            for (var i = 0; i < app.documents.length && out.length < 24; i++) {
                var d = app.documents[i]; app.activeDocument = d;
                var dup = d.duplicate("adlanys_export", true);
                try { if (dup.bitsPerChannel !== BitsPerChannelType.EIGHT) dup.bitsPerChannel = BitsPerChannelType.EIGHT; if (dup.mode !== DocumentMode.RGB) dup.changeMode(ChangeMode.RGB); } catch (e0) { }
                var f = tempFile("doc"); savePng(dup, f); dup.close(SaveOptions.DONOTSAVECHANGES);
                out.push({ path: f.fsName, name: d.name.replace(/\.[^.]+$/, "") });
            }
        });
        app.activeDocument = keep;
        return ok({ files: out });
    });
    api.exportSelectedLayers = wrap(function () {
        needDoc();
        var doc = app.activeDocument, ids = selectedIds(), out = [];
        withPixels(function () {
            for (var i = 0; i < ids.length && out.length < 24; i++) {
                var d = layerById(ids[i]), k = kindOf(d);
                if (k === "end" || k === "adjust") continue;
                selectById(ids[i]);
                var layer = doc.activeLayer;
                var tmp = app.documents.add(doc.width, doc.height, 72, "adlanys_layer", NewDocumentMode.RGB, DocumentFill.TRANSPARENT);
                app.activeDocument = doc;
                layer.duplicate(tmp, ElementPlacement.PLACEATBEGINNING);
                app.activeDocument = tmp;
                try { tmp.trim(TrimType.TRANSPARENT, true, true, true, true); } catch (e1) { }
                var f = tempFile("layer"); savePng(tmp, f); tmp.close(SaveOptions.DONOTSAVECHANGES);
                app.activeDocument = doc;
                out.push({ path: f.fsName, name: nameOf(d) });
            }
            reselect(ids);
        });
        if (!out.length) throw new Error("Select one or more image layers first.");
        return ok({ files: out });
    });
    // o = {w, h, name, bg, layers:[{path,name,x,y,blend,opacity}] bottom first, target:"new"|"active", replaceId}
    // Everything goes into one group "Adlany's Showcase" so it can be updated later.
    api.buildShowcase = wrap(function (o) {
        var doc, created = false;
        if (o.target === "active" && app.documents.length) doc = app.activeDocument;
        else { withPixels(function () { doc = app.documents.add(o.w, o.h, 72, o.name || "Adlany's Showcase", NewDocumentMode.RGB, DocumentFill.TRANSPARENT); }); created = true; }
        var res = null;
        withPixels(function () {
            res = oneStep("Showcase", function () {
                // when updating, use the old group's top-left corner
                var ox = 0, oy = 0;
                if (o.replaceId && exists(o.replaceId)) { selectById(o.replaceId); var ob = boundsOf(doc.activeLayer); if (o.keepPlace) { ox = ob.l - (o.oldX || 0); oy = ob.t - (o.oldY || 0); } }
                var base = created ? doc.activeLayer : null;
                try { if (!created) doc.activeLayer = doc.layers[0]; } catch (e0) { }
                var grp = doc.layerSets.add(); grp.name = "Adlany's Showcase";
                try { if (grp.parent !== doc) grp.move(doc, ElementPlacement.PLACEATBEGINNING); } catch (em) { }
                if (o.bg) { var B = newFillLayer(o.bg); B.name = "Background"; B.move(grp, ElementPlacement.PLACEATEND); }
                for (var i = 0; i < o.layers.length; i++) {
                    var it = o.layers[i], f = new File(it.path);
                    if (!f.exists) continue;
                    var L = placeFile(it.path), b = boundsOf(L);
                    var dx = it.x + ox - b.l, dy = it.y + oy - b.t;
                    if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) L.translate(UnitValue(dx, "px"), UnitValue(dy, "px"));
                    rasterizeActive();
                    L = doc.activeLayer; L.name = it.name || ("Layer " + (i + 1));
                    if (it.blend === "multiply") L.blendMode = BlendMode.MULTIPLY;
                    if (it.opacity !== undefined && it.opacity < 100) L.opacity = Math.max(1, it.opacity);
                    L.move(grp, ElementPlacement.PLACEATBEGINNING);
                }
                if (base) { try { base.remove(); } catch (e) { } }
                if (o.replaceId && exists(o.replaceId)) deleteById(o.replaceId);
                doc.activeLayer = grp;
                return { id: activeId() };
            });
        });
        for (var k = 0; k < o.layers.length; k++) { try { var t = new File(o.layers[k].path); if (t.exists) t.remove(); } catch (e2) { } }
        return ok({ n: o.layers.length, id: res.id, created: created });
    });
    api.deleteFiles = wrap(function (paths) { for (var i = 0; i < paths.length; i++) { try { var f = new File(paths[i]); if (f.exists) f.remove(); } catch (e) { } } return ok(); });

    // =====================================================================================
    // SHADOW (realistic cast shadow) — same engine as Creator Kit
    // =====================================================================================
    function duplicateActive(name) {
        var r = new ActionReference(); r.putEnumerated(c("Lyr "), c("Ordn"), c("Trgt"));
        var d = new ActionDescriptor(); d.putReference(c("null"), r);
        if (name) d.putString(c("Nm  "), name);
        d.putInteger(c("Vrsn"), 5);
        executeAction(c("Dplc"), d, NO);
        return activeId();
    }
    function rasterizeActive() { try { var r = new ActionReference(); r.putEnumerated(c("Lyr "), c("Ordn"), c("Trgt")); var d = new ActionDescriptor(); d.putReference(c("null"), r); executeAction(s("rasterizeLayer"), d, NO); } catch (e) { } }
    function maskRef() { var r = new ActionReference(); r.putEnumerated(c("Chnl"), c("Chnl"), c("Msk ")); return r; }
    function dropMask(apply) { try { var d = new ActionDescriptor(); d.putReference(c("null"), maskRef()); if (apply) d.putBoolean(c("Aply"), true); executeAction(c("Dlt "), d, NO); } catch (e) { } }
    function addMask(fromSelection) { var d = new ActionDescriptor(); d.putClass(c("Nw  "), c("Chnl")); d.putReference(c("At  "), maskRef()); d.putEnumerated(c("Usng"), c("UsrM"), c(fromSelection ? "RvlS" : "RvlA")); executeAction(c("Mk  "), d, NO); }
    function targetMask() { var d = new ActionDescriptor(); d.putReference(c("null"), maskRef()); d.putBoolean(c("MkVs"), false); executeAction(c("slct"), d, NO); }
    function targetRGB() { var r = new ActionReference(); r.putEnumerated(c("Chnl"), c("Chnl"), c("RGB ")); var d = new ActionDescriptor(); d.putReference(c("null"), r); d.putBoolean(c("MkVs"), false); executeAction(c("slct"), d, NO); }
    function gaussian(px) { if (px <= 0) return; var d = new ActionDescriptor(); d.putUnitDouble(c("Rds "), c("#Pxl"), px); executeAction(c("GsnB"), d, NO); }
    function fillPreserve(hex) {
        var d = new ActionDescriptor();
        d.putEnumerated(c("Usng"), c("FlCn"), c("Clr ")); d.putObject(c("Clr "), c("RGBC"), rgbDesc(hex));
        d.putUnitDouble(c("Opct"), c("#Prc"), 100); d.putEnumerated(c("Md  "), c("BlnM"), c("Nrml")); d.putBoolean(c("PrsT"), true);
        executeAction(c("Fl  "), d, NO);
    }
    function gradient(x1, y1, x2, y2, g1, g2) {
        function pt(x, y) { var p = new ActionDescriptor(); p.putUnitDouble(c("Hrzn"), c("#Pxl"), x); p.putUnitDouble(c("Vrtc"), c("#Pxl"), y); return p; }
        function stop(gray, loc) {
            var st = new ActionDescriptor(), col = new ActionDescriptor();
            col.putDouble(c("Rd  "), gray); col.putDouble(c("Grn "), gray); col.putDouble(c("Bl  "), gray);
            st.putObject(c("Clr "), c("RGBC"), col); st.putEnumerated(c("Type"), c("Clry"), c("UsrS")); st.putInteger(c("Lctn"), loc); st.putInteger(c("Mdpn"), 50); return st;
        }
        function tstop(loc) { var st = new ActionDescriptor(); st.putUnitDouble(c("Opct"), c("#Prc"), 100); st.putInteger(c("Lctn"), loc); st.putInteger(c("Mdpn"), 50); return st; }
        var d = new ActionDescriptor();
        d.putObject(c("From"), c("Pnt "), pt(x1, y1)); d.putObject(c("T   "), c("Pnt "), pt(x2, y2));
        d.putEnumerated(c("Type"), c("GrdT"), c("Lnr ")); d.putBoolean(c("Dthr"), true); d.putBoolean(c("UsMs"), true);
        var g = new ActionDescriptor(); g.putString(c("Nm  "), "Adlanys"); g.putEnumerated(c("GrdF"), c("GrdF"), c("CstS")); g.putDouble(c("Intr"), 4096);
        var cl = new ActionList(); cl.putObject(c("Clrt"), stop(g1, 0)); cl.putObject(c("Clrt"), stop(g2, 4096)); g.putList(c("Clrs"), cl);
        var tl = new ActionList(); tl.putObject(c("TrnS"), tstop(0)); tl.putObject(c("TrnS"), tstop(4096)); g.putList(c("Trns"), tl);
        d.putObject(c("Grad"), c("Grdn"), g);
        executeAction(c("Grdn"), d, NO);
    }
    function transformAround(x, y, p) {
        var d = new ActionDescriptor(), r = new ActionReference();
        r.putEnumerated(c("Lyr "), c("Ordn"), c("Trgt")); d.putReference(c("null"), r);
        d.putEnumerated(c("FTcs"), c("QCSt"), c("Qcsi"));
        var pt = new ActionDescriptor(); pt.putUnitDouble(c("Hrzn"), c("#Pxl"), x); pt.putUnitDouble(c("Vrtc"), c("#Pxl"), y);
        d.putObject(c("Pstn"), c("Pnt "), pt);
        if (p.w !== undefined) { d.putUnitDouble(c("Wdth"), c("#Prc"), p.w); d.putUnitDouble(c("Hght"), c("#Prc"), p.h); }
        if (p.angle !== undefined) d.putUnitDouble(c("Angl"), c("#Ang"), p.angle);
        d.putEnumerated(c("Intr"), c("Intp"), c("Bcbc"));
        executeAction(c("Trnf"), d, NO);
    }
    function ellipseSelection(l, t, r, b) {
        var d = new ActionDescriptor(), ref = new ActionReference();
        ref.putProperty(c("Chnl"), c("fsel")); d.putReference(c("null"), ref);
        var e = new ActionDescriptor();
        e.putUnitDouble(c("Top "), c("#Pxl"), t); e.putUnitDouble(c("Left"), c("#Pxl"), l); e.putUnitDouble(c("Btom"), c("#Pxl"), b); e.putUnitDouble(c("Rght"), c("#Pxl"), r);
        d.putObject(c("T   "), c("Elps"), e); d.putBoolean(c("AntA"), true);
        executeAction(c("setd"), d, NO);
    }
    function svd2(a, b, cc, d) {
        var E = (a + d) / 2, F = (a - d) / 2, G = (cc + b) / 2, H = (cc - b) / 2;
        var Q = Math.sqrt(E * E + H * H), R = Math.sqrt(F * F + G * G);
        var a1 = Math.atan2(G, F), a2 = Math.atan2(H, E);
        return { sx: Q + R, sy: Q - R, theta: (a2 - a1) / 2, phi: (a2 + a1) / 2 };
    }
    function deg(r) { return r * 180 / Math.PI; }
    function buildShadow(objId, o, oldGroup) {
        var doc = app.activeDocument;
        if (oldGroup) deleteById(oldGroup);
        deselect(); selectById(objId);
        var obj = doc.activeLayer, name = obj.name, bb = boundsOf(obj);
        var w = bb.r - bb.l, h = bb.b - bb.t;
        if (w < 2 || h < 2) throw new Error('"' + name + '" is empty.');
        var ground = bb.b - (o.ground || 0), gx = (bb.l + bb.r) / 2, objH = Math.max(2, ground - bb.t);
        var ang = o.angle;
        if (o.sun && o.sunX !== undefined && o.sunX !== null) ang = deg(Math.atan2(-(ground - o.sunY), gx - o.sunX));
        var rad = ang * Math.PI / 180, len = objH * (o.length || 60) / 100;
        var vx = len * Math.cos(rad), vy = -len * Math.sin(rad);
        if (Math.abs(vy) < objH * 0.03) vy = (vy >= 0 ? 1 : -1) * objH * 0.03;
        var dist = o.distance || 0, ox = dist * Math.cos(rad), oy = -dist * Math.sin(rad);
        var baseX = gx + ox, baseY = ground + oy, tipX = baseX + vx, tipY = baseY + vy;
        var color = o.color || "#000000", layers = [];
        var sid = duplicateActive("Shadow");
        rasterizeActive(); dropMask(true);
        try { executeAction(s("disableLayerStyle"), undefined, NO); } catch (e0) { }
        var sl = doc.activeLayer;
        try { sl.opacity = 100; sl.fillOpacity = 100; } catch (e1) { }
        fillPreserve(color);
        var m = svd2(1, -vx / objH, 0, -vy / objH);
        if (Math.abs(m.theta) > 1e-4) transformAround(gx, ground, { angle: deg(m.theta) });
        transformAround(gx, ground, { w: m.sx * 100, h: m.sy * 100 });
        if (Math.abs(m.phi) > 1e-4) transformAround(gx, ground, { angle: deg(m.phi) });
        var nb = boundsOf(doc.activeLayer), fixY = 0;
        if (vy <= 0 && Math.abs(nb.b - ground) > objH * 0.2) fixY = ground - nb.b;
        if (vy > 0 && Math.abs(nb.t - ground) > objH * 0.2) fixY = ground - nb.t;
        if (fixY || ox || oy) doc.activeLayer.translate(UnitValue(ox, "px"), UnitValue(oy + fixY, "px"));
        gaussian(o.blur || 0);
        doc.activeLayer.blendMode = BlendMode.MULTIPLY;
        doc.activeLayer.name = "Shadow";
        layers.push(doc.activeLayer);
        if (o.farSoft > 0) {
            duplicateActive("Shadow (soft)");
            gaussian(Math.max(2, (o.farSoft / 100) * Math.max(10, len * 0.12)));
            addMask(false); targetMask(); gradient(baseX, baseY, tipX, tipY, 0, 255); targetRGB();
            layers.push(doc.activeLayer);
        }
        if (o.contact > 0) {
            selectById(sid);
            var cl = doc.artLayers.add(); cl.name = "Contact shadow";
            var ew = w * 0.9, eh = Math.max(4, Math.min(w * 0.12, objH * 0.08));
            ellipseSelection(gx - ew / 2, ground - eh / 2, gx + ew / 2, ground + eh / 2);
            doc.selection.fill(solidColor(color)); deselect();
            gaussian(Math.max(2, eh * 0.6));
            cl.opacity = Math.min(100, o.contact); cl.blendMode = BlendMode.MULTIPLY;
            layers.push(cl);
        }
        var g = doc.layerSets.add(); g.name = "Shadow \u00b7 " + name;
        selectById(objId);
        g.move(doc.activeLayer, ElementPlacement.PLACEAFTER);
        for (var i = layers.length - 1; i >= 0; i--) layers[i].move(g, ElementPlacement.INSIDE);
        g.opacity = Math.max(1, Math.min(100, o.opacity || 60));
        doc.activeLayer = g;
        var gid = activeId();
        if (o.fade > 0) { addMask(false); targetMask(); gradient(baseX, baseY, tipX, tipY, 255, Math.round(255 * (1 - o.fade / 100))); targetRGB(); }
        return gid;
    }
    api.shadowApply = wrap(function (o) {
        needDoc();
        return withPixels(function () {
            var ids = selectedIds(), objs = [];
            for (var i = 0; i < ids.length; i++) {
                var d = layerById(ids[i]), k = kindOf(d);
                if (k === "group" || k === "end" || k === "background" || k === "adjust") continue;
                if (/^Shadow \u00b7 /.test(nameOf(d))) continue;
                objs.push(ids[i]);
            }
            if (!objs.length) throw new Error("Select the object layer(s) to add a shadow to (not the background).");
            var map = o.map || {}, out = {}, errs = [];
            oneStep("Shadow", function () {
                for (var j = 0; j < objs.length; j++) {
                    try { out[objs[j]] = buildShadow(objs[j], o, map[objs[j]]); }
                    catch (e) { errs.push(String(e.message || e)); }
                }
            });
            reselect(objs);
            return ok({ map: out, n: objs.length, errors: errs, doc: docKey() });
        });
    });
    api.shadowRemove = wrap(function (map) { needDoc(); var n = 0; for (var k in map) if (map.hasOwnProperty(k)) if (deleteById(map[k])) n++; return ok({ n: n }); });
    api.penPoint = wrap(function () {
        needDoc();
        return withPixels(function () {
            var doc = app.activeDocument;
            if (!doc.pathItems.length) throw new Error("Click once with the Pen tool where the light is, then try again.");
            var p = doc.pathItems[doc.pathItems.length - 1];
            for (var i = 0; i < doc.pathItems.length; i++) if (doc.pathItems[i].kind === PathKind.WORKPATH) p = doc.pathItems[i];
            var sp = p.subPathItems[p.subPathItems.length - 1], pt = sp.pathPoints[sp.pathPoints.length - 1].anchor;
            var k = doc.resolution / 72, x = Number(pt[0]), y = Number(pt[1]);
            if (Math.abs(k - 1) > 0.001 && x <= doc.width.as("px") / k + 1 && y <= doc.height.as("px") / k + 1) { x *= k; y *= k; }
            return ok({ x: x, y: y });
        });
    });


    // =====================================================================================
    // SHAPES (Icons, Social set, Slice) — o = {name, items:[{name, group, color, subs, opacity, image}], groups:[...], replaceId, newDoc}
    // =====================================================================================
    function placeFile(path) {
        var d = new ActionDescriptor();
        d.putPath(c("null"), new File(path));
        d.putEnumerated(c("FTcs"), c("QCSt"), c("Qcsa"));
        executeAction(c("Plc "), d, NO);
        return app.activeDocument.activeLayer;
    }
    function coverInto(L, box) {
        var b = boundsOf(L), w = b.r - b.l, h = b.b - b.t;
        if (w < 1 || h < 1) return;
        var s2 = Math.max(box.w / w, box.h / h) * 100;
        L.resize(s2, s2, AnchorPosition.MIDDLECENTER);
        b = boundsOf(L);
        L.translate(UnitValue(box.x + box.w / 2 - (b.l + b.r) / 2, "px"), UnitValue(box.y + box.h / 2 - (b.t + b.b) / 2, "px"));
    }
    function subsBox(subs) {
        var l = 1e9, t = 1e9, r = -1e9, b = -1e9;
        for (var i = 0; i < subs.length; i++) for (var j = 0; j < subs[i].pts.length; j++) { var q = subs[i].pts[j]; if (q[0] < l) l = q[0]; if (q[0] > r) r = q[0]; if (q[1] < t) t = q[1]; if (q[1] > b) b = q[1]; }
        return { x: l, y: t, w: r - l, h: b - t };
    }
    function drawShapesRun(o) {
        var doc = app.activeDocument;
        deselect();
        if (o.single && o.items.length === 1) {
            var one = null;
            at72(function () { one = makeShape(o.items[0].subs, o.items[0].color || "#000000", o.items[0].name || o.name); if (o.items[0].opacity !== undefined && o.items[0].opacity < 100) one.opacity = o.items[0].opacity; });
            return { name: one.name, id: activeId() };
        }
        try { doc.activeLayer = doc.layers[0]; } catch (e0) { }
        var top = doc.layerSets.add(); top.name = o.name || "Adlany's";
        try { if (top.parent !== doc) top.move(doc, ElementPlacement.PLACEATBEGINNING); } catch (em) { }
        var groups = {}, order = o.groups || [];
        for (var g = 0; g < order.length; g++) { var gs = top.layerSets.add(); gs.name = order[g]; groups[order[g]] = gs; }
        function groupFor(name) {
            if (!name) return top;
            if (!groups[name]) { var ng = top.layerSets.add(); ng.name = name; groups[name] = ng; }
            return groups[name];
        }
        at72(function () {
            for (var i = 0; i < o.items.length; i++) {
                var it = o.items[i];
                deselect();
                var L = makeShape(it.subs, it.color || "#000000", it.name || ("Shape " + (i + 1)));
                if (it.opacity !== undefined && it.opacity < 100) L.opacity = it.opacity;
                var target = groupFor(it.group);
                L.move(target, ElementPlacement.PLACEATBEGINNING);
                if (it.image && new File(it.image).exists) {
                    doc.activeLayer = L;
                    var P = placeFile(it.image);
                    coverInto(P, subsBox(it.subs));
                    P.move(L, ElementPlacement.PLACEBEFORE);
                    P.name = it.imageName || "Photo";
                    try { P.grouped = true; } catch (eg) { try { executeAction(c("GrpL"), undefined, NO); } catch (eg2) { } }
                }
            }
        });
        for (var k = top.layerSets.length - 1; k >= 0; k--) if (!top.layerSets[k].layers.length) top.layerSets[k].remove();
        if (o.replaceId) { var keep = top; deleteById(o.replaceId); doc.activeLayer = keep; }
        doc.activeLayer = top;
        return { name: top.name, id: activeId() };
    }
    api.drawShapes = wrap(function (o) {
        if (o.newDoc) withPixels(function () { app.documents.add(o.newDoc.w, o.newDoc.h, o.newDoc.res || 72, o.newDoc.name || "Untitled", NewDocumentMode.RGB, DocumentFill.WHITE); });
        needDoc();
        return withPixels(function () { var r = oneStep(o.name || "Adlany's", function () { return drawShapesRun(o); }); return ok(r); });
    });
    // The selected layer (or one of its parent groups) whose name starts with `prefix`
    api.findGroup = wrap(function (prefix) {
        if (!app.documents.length) return ok({ found: false });
        return withPixels(function () {
            var doc = app.activeDocument, L = null;
            try { L = doc.activeLayer; } catch (e) { return ok({ found: false }); }
            while (L && L.typename !== "Document") {
                if (String(L.name).indexOf(prefix) === 0) {
                    doc.activeLayer = L;
                    var b = boundsOf(L);
                    return ok({ found: true, id: activeId(), name: L.name, l: b.l, t: b.t, r: b.r, b: b.b });
                }
                L = L.parent;
            }
            return ok({ found: false });
        });
    });
    api.writeTextFile = wrap(function (path, text) { ADLC.writeText(new File(path), text); return ok({ path: path }); });
    api.appInfo = wrap(function () { return ok({ app: "ps", version: String(app.version) }); });

    // =====================================================================================
    // TEXTURES — o = {path, name, blend, opacity, scale, mono, clip}
    // =====================================================================================
    var BLENDS = { multiply: "MULTIPLY", screen: "SCREEN", overlay: "OVERLAY", "soft-light": "SOFTLIGHT", "hard-light": "HARDLIGHT", "color-burn": "COLORBURN", normal: "NORMAL", darken: "DARKEN", lighten: "LIGHTEN" };

    // ---------------------------------------------------------------- light
    function loadTransparency(id) {
        var d = new ActionDescriptor(), r = new ActionReference(); r.putProperty(c("Chnl"), c("fsel")); d.putReference(c("null"), r);
        var r2 = new ActionReference(); r2.putEnumerated(c("Chnl"), c("Chnl"), c("Trsp")); r2.putIdentifier(c("Lyr "), id); d.putReference(c("T   "), r2);
        executeAction(c("setd"), d, NO);
    }
    var LBLENDS = { screen: "SCREEN", "soft-light": "SOFTLIGHT", overlay: "OVERLAY", lighten: "LIGHTEN", "color-dodge": "COLORDODGE", "linear-dodge": "LINEARDODGE", multiply: "MULTIPLY", normal: "NORMAL" };
    api.applyLight = wrap(function (o) {
        needDoc();
        return withPixels(function () {
            var doc = app.activeDocument, W = doc.width.as("px"), H = doc.height.as("px"), canvas = { x: 0, y: 0, w: W, h: H };
            var notes = [];
            var res = oneStep("Light", function () {
                if (o.replaceId) deleteById(o.replaceId);
                var subject = null, subjectId = 0, sb = null;
                try { var a = doc.activeLayer; if (a && a.typename === "ArtLayer" && !a.isBackgroundLayer) { subject = a; subjectId = activeId(); sb = boundsOf(a); } } catch (e0) { }
                var needSubject = false;
                for (var i = 0; i < o.lights.length; i++) if (o.lights[i].type === "rim" || o.lights[i].affects === "subject") needSubject = true;
                if (needSubject && !subject) notes.push("Select your object layer for rim and object-only lights");
                deselect();
                var g = doc.layerSets.add(); g.name = o.name || "Adlany's Light";
                if (subject) g.move(subject, ElementPlacement.PLACEBEFORE);
                function intoGroup(L, blend, opacity, name) {
                    L.move(g, ElementPlacement.INSIDE);
                    try { L.blendMode = BlendMode[LBLENDS[blend] || "SCREEN"]; } catch (eb) { }
                    L.opacity = Math.max(1, Math.min(100, opacity));
                    L.name = name;
                }
                function maskToSubject(L) { if (!subject) return; doc.activeLayer = L; loadTransparency(subjectId); try { addMask(true); } catch (em) { } deselect(); }
                if (o.darken && o.darken.png && o.darken.opacity > 0) {
                    var D = placeFile(o.darken.png); coverInto(D, canvas);
                    intoGroup(D, "multiply", o.darken.opacity, "Darken rest");
                }
                for (var k = 0; k < o.lights.length; k++) {
                    var li = o.lights[k];
                    if (li.type === "rim") {
                        if (!subject) continue;
                        doc.activeLayer = subject;
                        var R = doc.artLayers.add();
                        loadTransparency(subjectId);
                        doc.selection.fill(solidColor(li.color));
                        var cx = (sb.l + sb.r) / 2, cy = (sb.t + sb.b) / 2, vx = cx - li.x, vy = cy - li.y, len = Math.sqrt(vx * vx + vy * vy) || 1;
                        var wpx = Math.max(1, li.width || 8);
                        deselect();
                        var C = R.duplicate(); C.translate(UnitValue(vx / len * wpx, "px"), UnitValue(vy / len * wpx, "px"));
                        doc.activeLayer = C; var cid = activeId();
                        loadTransparency(cid);
                        doc.activeLayer = R; doc.selection.clear(); deselect();
                        C.remove();
                        if (li.blur > 0) gaussian(li.blur);
                        maskToSubject(R);
                        intoGroup(R, li.blend || "screen", li.opacity, "Rim · " + (li.name || "light"));
                    } else {
                        var L = placeFile(li.png); coverInto(L, canvas);
                        if (li.affects === "subject") maskToSubject(L);
                        intoGroup(L, li.blend || "screen", li.opacity, (li.affects === "subject" ? "Object light · " : "Light · ") + (li.name || "light"));
                    }
                }
                doc.activeLayer = g;
                return { name: g.name, id: activeId() };
            });
            if (notes.length) res.note = notes.join(". ");
            return ok(res);
        });
    });
    api.applyTexture = wrap(function (o) {
        needDoc();
        if (!new File(o.path).exists) throw new Error("The texture file is missing: " + o.path);
        return withPixels(function () {
            var doc = app.activeDocument;
            var name = oneStep("Texture", function () {
                var target = null, box = { x: 0, y: 0, w: doc.width.as("px"), h: doc.height.as("px") }, clipped = false;
                try { target = doc.activeLayer; } catch (e0) { }
                if (o.clip && target && !target.isBackgroundLayer && target.typename === "ArtLayer") {
                    var b = boundsOf(target); if (b.r - b.l > 1 && b.b - b.t > 1) { box = { x: b.l, y: b.t, w: b.r - b.l, h: b.b - b.t }; clipped = true; }
                }
                deselect();
                var L = placeFile(o.path);
                var s2 = (o.scale || 100) / 100, big = { x: box.x - box.w * (s2 - 1) / 2, y: box.y - box.h * (s2 - 1) / 2, w: box.w * s2, h: box.h * s2 };
                coverInto(L, big);
                if (o.mono) { rasterizeActive(); L = doc.activeLayer; try { executeAction(c("Dstt"), undefined, NO); } catch (ed) { } }
                if (clipped) { L.move(target, ElementPlacement.PLACEBEFORE); try { L.grouped = true; } catch (eg) { } }
                try { L.blendMode = BlendMode[BLENDS[o.blend] || "OVERLAY"]; } catch (eb) { }
                L.opacity = Math.max(1, Math.min(100, o.opacity || 70));
                L.name = "Texture · " + (o.name || "texture");
                return L.name;
            });
            return ok({ name: name });
        });
    });
    ADLC.common(api);
    return api;
})();
