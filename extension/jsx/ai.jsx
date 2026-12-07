// Adlany's — Illustrator script (ExtendScript / ES3). Same commands as the Photoshop script.
// The panel always sends pixel coordinates from the top-left of the active artboard (1 px = 1 pt).
var ADL_IMPL = (function () {
    var J = ADLC.J, ok = ADLC.ok, fail = ADLC.fail, wrap = ADLC.wrap;
    var api = {};

    function needDoc() { if (!app.documents.length) throw new Error("Open a document first."); return app.activeDocument; }
    function rgb(hex) { var o = ADLC.hexToRGB(hex), col = new RGBColor(); col.red = o.r; col.green = o.g; col.blue = o.b; return col; }
    function hexOf(colr) {
        function h(v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? "0" : "") + v.toString(16); }
        if (colr.typename === "RGBColor") return "#" + h(colr.red) + h(colr.green) + h(colr.blue);
        if (colr.typename === "CMYKColor") { var c = colr.cyan / 100, m = colr.magenta / 100, y = colr.yellow / 100, k = colr.black / 100; return "#" + h(255 * (1 - c) * (1 - k)) + h(255 * (1 - m) * (1 - k)) + h(255 * (1 - y) * (1 - k)); }
        if (colr.typename === "GrayColor") { var g = 255 * (1 - colr.gray / 100); return "#" + h(g) + h(g) + h(g); }
        return "#000000";
    }
    function abRect(doc) { return doc.artboards[doc.artboards.getActiveArtboardIndex()].artboardRect; } // [L, T, R, B]
    function X(doc, x) { return abRect(doc)[0] + x; }
    function Y(doc, y) { return abRect(doc)[1] - y; }
    function toPanel(doc, b) { var r = abRect(doc); return { l: b[0] - r[0], t: r[1] - b[1], r: b[2] - r[0], b: r[1] - b[3] }; }
    function newDoc(w, h) { return app.documents.add(DocumentColorSpace.RGB, w, h); }
    function findByName(container, name) {
        for (var i = 0; i < container.pageItems.length; i++) { var it = container.pageItems[i]; if (it.name === name || String(it.name).indexOf(name + " ·") === 0) return it; }
        return null;
    }
    // compound path from panel subpaths [{pts:[[ax,ay,inX,inY,outX,outY],...]}] — Illustrator: left = incoming, right = outgoing
    function makeCompound(container, subs, hex, name, opacity) {
        var doc = app.activeDocument, cp = container.compoundPathItems.add();
        for (var i = 0; i < subs.length; i++) {
            var pts = subs[i].pts, p = cp.pathItems.add(), anchors = [];
            for (var j = 0; j < pts.length; j++) anchors.push([X(doc, pts[j][0]), Y(doc, pts[j][1])]);
            p.setEntirePath(anchors);
            for (var k = 0; k < pts.length; k++) {
                var pp = p.pathPoints[k], q = pts[k];
                pp.leftDirection = [X(doc, q[2]), Y(doc, q[3])];
                pp.rightDirection = [X(doc, q[4]), Y(doc, q[5])];
                pp.pointType = PointType.CORNER;
            }
            p.closed = true;
        }
        for (var m = 0; m < cp.pathItems.length; m++) { var it = cp.pathItems[m]; it.filled = true; it.fillColor = rgb(hex); it.stroked = false; it.evenodd = true; }
        if (name) cp.name = name;
        if (opacity !== undefined && opacity < 100) cp.opacity = opacity;
        return cp;
    }
    function placeImage(container, path, box) {
        var doc = app.activeDocument, pl = container.placedItems.add();
        pl.file = new File(path);
        var w = pl.width, h = pl.height;
        if (box) {
            var s = Math.max(box.w / w, box.h / h) * 100;
            pl.resize(s, s);
            pl.position = [X(doc, box.x + box.w / 2) - pl.width / 2, Y(doc, box.y + box.h / 2) + pl.height / 2];
        }
        try { pl.embed(); } catch (e) { }
        return pl;
    }
    function subsBox(subs) {
        var l = 1e9, t = 1e9, r = -1e9, b = -1e9;
        for (var i = 0; i < subs.length; i++) for (var j = 0; j < subs[i].pts.length; j++) { var q = subs[i].pts[j]; if (q[0] < l) l = q[0]; if (q[0] > r) r = q[0]; if (q[1] < t) t = q[1]; if (q[1] > b) b = q[1]; }
        return { x: l, y: t, w: r - l, h: b - t };
    }

    api.appInfo = wrap(function () { return ok({ app: "ai", version: String(app.version) }); });
    api.pickColor = wrap(function (hex) {
        var picked = app.showColorPicker(rgb(hex || "#ffffff"));
        return picked ? ok({ hex: hexOf(picked) }) : J({ ok: false, cancel: true });
    });
    api.listFonts = wrap(function () {
        var out = [], f = app.textFonts;
        for (var i = 0; i < f.length; i++) { try { out.push([f[i].name, f[i].family, f[i].style]); } catch (e) { } }
        return ok({ fonts: out });
    });
    api.docInfo = wrap(function () {
        if (!app.documents.length) return ok({ doc: false });
        var doc = app.activeDocument, r = abRect(doc), sel = null;
        if (doc.selection && doc.selection.length) {
            var l = 1e9, t = -1e9, rr = -1e9, b = 1e9;
            for (var i = 0; i < doc.selection.length; i++) { var vb = doc.selection[i].visibleBounds; if (vb[0] < l) l = vb[0]; if (vb[1] > t) t = vb[1]; if (vb[2] > rr) rr = vb[2]; if (vb[3] < b) b = vb[3]; }
            sel = toPanel(doc, [l, t, rr, b]);
        }
        return ok({ doc: true, key: doc.name, name: doc.name, w: r[2] - r[0], h: r[1] - r[3], res: 72, sel: sel, app: "ai" });
    });
    api.selection = wrap(function () {
        if (!app.documents.length) return ok({ doc: 0, layers: [] });
        var doc = app.activeDocument, out = [];
        for (var i = 0; i < doc.selection.length && i < 50; i++) { var it = doc.selection[i]; out.push({ id: i + 1, name: it.name || it.typename, kind: it.typename }); }
        return ok({ doc: doc.name, layers: out });
    });

    // ---------------------------------------------------------------- icons: an SVG imported as editable vectors
    api.insertSvg = wrap(function (o) {
        var doc = needDoc(), f = ADLC.tempFile("icon", "svg");
        ADLC.writeText(f, o.svg);
        var g = doc.groupItems.createFromFile(f);
        try { f.remove(); } catch (e) { }
        var s = Math.min(o.box.w / g.width, o.box.h / g.height) * 100;
        g.resize(s, s);
        g.position = [X(doc, o.box.x + o.box.w / 2) - g.width / 2, Y(doc, o.box.y + o.box.h / 2) + g.height / 2];
        g.name = o.name || "Icon";
        doc.selection = null; g.selected = true;
        return ok({ name: g.name });
    });
    // shapes: o = {name, items:[{name, group, color, subs, opacity, image}], groups, replaceId(name), newDoc}
    api.drawShapes = wrap(function (o) {
        if (o.newDoc) newDoc(o.newDoc.w, o.newDoc.h);
        var doc = needDoc();
        if (o.single && o.items.length === 1) { var one = makeCompound(doc.activeLayer, o.items[0].subs, o.items[0].color, o.items[0].name || o.name, o.items[0].opacity); doc.selection = null; one.selected = true; return ok({ name: one.name, id: one.name }); }
        var top = doc.groupItems.add(), groups = {};
        top.name = o.name || "Adlany's";
        var order = o.groups || [];
        for (var g = 0; g < order.length; g++) { var gg = top.groupItems.add(); gg.name = order[g]; groups[order[g]] = gg; }
        function groupFor(n) { if (!n) return top; if (!groups[n]) { var ng = top.groupItems.add(); ng.name = n; groups[n] = ng; } return groups[n]; }
        for (var i = 0; i < o.items.length; i++) {
            var it = o.items[i], target = groupFor(it.group);
            if (it.image && new File(it.image).exists) {
                var clipG = target.groupItems.add(); clipG.name = it.name || "Photo piece";
                placeImage(clipG, it.image, subsBox(it.subs));
                var cp = makeCompound(clipG, it.subs, it.color || "#000000", "Clip");
                cp.move(clipG, ElementPlacement.PLACEATBEGINNING);
                clipG.clipped = true;
                clipG.move(target, ElementPlacement.PLACEATBEGINNING);
            } else {
                var shp = makeCompound(target, it.subs, it.color || "#000000", it.name || ("Shape " + (i + 1)), it.opacity);
                shp.move(target, ElementPlacement.PLACEATBEGINNING);
            }
        }
        for (var k = top.groupItems.length - 1; k >= 0; k--) if (!top.groupItems[k].pageItems.length) top.groupItems[k].remove();
        if (o.replaceId) { var old = findByName(doc, o.replaceId); if (old && old !== top) old.remove(); }
        doc.selection = null; top.selected = true;
        return ok({ name: top.name, id: top.name });
    });
    api.findGroup = wrap(function (prefix) {
        if (!app.documents.length || !app.activeDocument.selection.length) return ok({ found: false });
        var doc = app.activeDocument, it = doc.selection[0];
        while (it && it.typename !== "Layer" && it.typename !== "Document") {
            if (String(it.name).indexOf(prefix) === 0) { var b = toPanel(doc, it.visibleBounds); return ok({ found: true, id: it.name, name: it.name, l: b.l, t: b.t, r: b.r, b: b.b }); }
            it = it.parent;
        }
        return ok({ found: false });
    });
    api.writeTextFile = wrap(function (path, text) { ADLC.writeText(new File(path), text); return ok({ path: path }); });

    // ---------------------------------------------------------------- layouts
    var LAYOUT_GROUP = "Adlany's Layout";
    function makeText(container, e) {
        var doc = app.activeDocument, tf = container.textFrames.pointText([X(doc, e.x), Y(doc, e.y)]);
        tf.contents = String(e.text).replace(/\n/g, "\r");
        var ca = tf.textRange.characterAttributes;
        ca.size = Math.max(1, e.size);
        try { if (e.font) ca.textFont = app.textFonts.getByName(e.font); } catch (ef) { }
        ca.fillColor = rgb(e.color || "#ffffff");
        if (e.tracking) try { ca.tracking = e.tracking; } catch (et) { }
        if (e.caps) try { ca.capitalization = FontCapsOption.ALLCAPS; } catch (ec) { }
        tf.textRange.paragraphAttributes.justification = e.align === "center" ? Justification.CENTER : e.align === "right" ? Justification.RIGHT : Justification.LEFT;
        if (e.opacity !== undefined && e.opacity < 100) tf.opacity = e.opacity;
        tf.name = e.name || "Text";
        return tf;
    }
    api.buildLayout = wrap(function (o) {
        if (o.newDoc) newDoc(o.newDoc.w, o.newDoc.h);
        var doc = needDoc(), r = abRect(doc);
        if (o.replace) { var old = findByName(doc, LAYOUT_GROUP); if (old) old.remove(); }
        var top = doc.groupItems.add(); top.name = LAYOUT_GROUP + (o.tag ? " · " + o.tag : "");
        var groups = {};
        for (var g = 0; g < o.groups.length; g++) { var gg = top.groupItems.add(); gg.name = o.groups[g]; groups[o.groups[g]] = gg; }
        for (var i = 0; i < o.elements.length; i++) {
            var e = o.elements[i], target = groups[e.group] || top, L = null;
            if (e.k === "bg") { L = top.pathItems.rectangle(r[1], r[0], r[2] - r[0], r[1] - r[3]); L.filled = true; L.fillColor = rgb(e.color); L.stroked = false; L.name = e.name || "Background color"; L.move(top, ElementPlacement.PLACEATEND); continue; }
            if (e.k === "shape") L = makeCompound(target, e.subs, e.color, e.name, e.opacity);
            else if (e.k === "text") L = makeText(target, e);
            if (L) L.move(target, ElementPlacement.PLACEATBEGINNING);
        }
        for (var k = top.groupItems.length - 1; k >= 0; k--) if (!top.groupItems[k].pageItems.length) top.groupItems[k].remove();
        return ok({ name: top.name, doc: doc.name });
    });
    function walk(container, fn) { for (var i = 0; i < container.pageItems.length; i++) { var it = container.pageItems[i]; fn(it); if (it.typename === "GroupItem") walk(it, fn); } }
    api.updateLayouts = wrap(function (o) {
        var n = 0, docs = 0, keep = app.documents.length ? app.activeDocument : null;
        for (var d = 0; d < app.documents.length; d++) {
            var doc = app.documents[d], top = findByName(doc, LAYOUT_GROUP);
            if (!top) continue; docs++;
            walk(top, function (it) {
                if (it.typename === "TextFrame" && o.texts.hasOwnProperty(it.name)) { it.contents = String(o.texts[it.name]).replace(/\n/g, "\r"); n++; }
                else if (o.colors.hasOwnProperty(it.name)) {
                    var paths = it.typename === "CompoundPathItem" ? it.pathItems : [it];
                    for (var q = 0; q < paths.length; q++) try { paths[q].fillColor = rgb(o.colors[it.name]); } catch (e) { }
                    n++;
                }
            });
        }
        if (keep) app.activeDocument = keep;
        return ok({ n: n, docs: docs });
    });

    // ---------------------------------------------------------------- guides
    function clearGuides(doc) { for (var i = doc.pathItems.length - 1; i >= 0; i--) { try { if (doc.pathItems[i].guides) doc.pathItems[i].remove(); } catch (e) { } } }
    api.applyGuides = wrap(function (o) {
        if (o.newDoc) newDoc(o.newDoc.w, o.newDoc.h);
        var doc = needDoc(), r = abRect(doc), ext = 3000;
        if (o.clear) clearGuides(doc);
        for (var i = 0; i < o.v.length; i++) { var p = doc.pathItems.add(); p.setEntirePath([[X(doc, o.v[i]), r[1] + ext], [X(doc, o.v[i]), r[3] - ext]]); p.guides = true; }
        for (var j = 0; j < o.h.length; j++) { var q = doc.pathItems.add(); q.setEntirePath([[r[0] - ext, Y(doc, o.h[j])], [r[2] + ext, Y(doc, o.h[j])]]); q.guides = true; }
        return ok({ n: o.v.length + o.h.length });
    });
    api.clearGuides = wrap(function () { clearGuides(needDoc()); return ok(); });

    // ---------------------------------------------------------------- showcase
    function exportPng(doc, f) {
        var opt = new ExportOptionsPNG24(); opt.transparency = true; opt.artBoardClipping = true; opt.antiAliasing = true;
        doc.exportFile(f, ExportType.PNG24, opt);
    }
    api.exportOpenDocs = wrap(function () {
        if (!app.documents.length) throw new Error("Open some documents first.");
        var out = [], keep = app.activeDocument;
        for (var i = 0; i < app.documents.length && out.length < 24; i++) { var d = app.documents[i], f = ADLC.tempFile("doc", "png"); app.activeDocument = d; exportPng(d, f); out.push({ path: f.fsName, name: d.name.replace(/\.[^.]+$/, "") }); }
        app.activeDocument = keep;
        return ok({ files: out });
    });
    api.exportSelectedLayers = wrap(function () {
        var doc = needDoc(), sel = doc.selection, out = [];
        if (!sel || !sel.length) throw new Error("Select one or more objects first.");
        var items = []; for (var i = 0; i < sel.length; i++) items.push(sel[i]);
        for (var k = 0; k < items.length && out.length < 24; k++) {
            var it = items[k], vb = it.visibleBounds, w = Math.max(1, vb[2] - vb[0]), h = Math.max(1, vb[1] - vb[3]);
            var tmp = newDoc(w, h), copy = it.duplicate(tmp.layers[0], ElementPlacement.PLACEATBEGINNING);
            var ar = tmp.artboards[0].artboardRect; copy.position = [ar[0] + (copy.position[0] - vb[0]), ar[1] - (vb[1] - copy.position[1])];
            var f = ADLC.tempFile("layer", "png"); exportPng(tmp, f); tmp.close(SaveOptions.DONOTSAVECHANGES);
            app.activeDocument = doc;
            out.push({ path: f.fsName, name: it.name || it.typename });
        }
        return ok({ files: out });
    });
    api.buildShowcase = wrap(function (o) {
        var doc, created = false;
        if (o.target === "active" && app.documents.length) doc = app.activeDocument; else { doc = newDoc(o.w, o.h); created = true; }
        var grp = doc.groupItems.add(); grp.name = "Adlany's Showcase";
        var r = abRect(doc);
        if (o.bg) { var B = grp.pathItems.rectangle(r[1], r[0], o.w, o.h); B.filled = true; B.fillColor = rgb(o.bg); B.stroked = false; B.name = "Background"; }
        for (var i = 0; i < o.layers.length; i++) {
            var it = o.layers[i]; if (!new File(it.path).exists) continue;
            var pl = grp.placedItems.add(); pl.file = new File(it.path);
            pl.position = [X(doc, it.x), Y(doc, it.y)];
            try { pl.embed(); } catch (e) { }
            var last = grp.pageItems[0];
            last.name = it.name || ("Layer " + (i + 1));
            if (it.blend === "multiply") try { last.blendingMode = BlendModes.MULTIPLY; } catch (eb) { }
            if (it.opacity !== undefined && it.opacity < 100) last.opacity = it.opacity;
        }
        if (o.replaceId) { var old = findByName(doc, o.replaceId); if (old && old !== grp) old.remove(); }
        for (var k = 0; k < o.layers.length; k++) { try { var t = new File(o.layers[k].path); if (t.exists) t.remove(); } catch (e2) { } }
        return ok({ n: o.layers.length, id: grp.name, created: created });
    });

    // ---------------------------------------------------------------- shadow (vector version for Illustrator)
    function recolor(it, col) {
        var t = it.typename;
        if (t === "PathItem") { it.filled = true; it.fillColor = col; it.stroked = false; }
        else if (t === "CompoundPathItem") { for (var i = 0; i < it.pathItems.length; i++) recolor(it.pathItems[i], col); }
        else if (t === "GroupItem") { for (var j = 0; j < it.pageItems.length; j++) recolor(it.pageItems[j], col); }
        else if (t === "TextFrame") { it.textRange.characterAttributes.fillColor = col; }
    }
    function blurEffect(it, r) { if (r <= 0) return; try { it.applyEffect('<LiveEffect name="Adobe PSL Gaussian Blur"><Dict data="R blur ' + r + ' "/></LiveEffect>'); } catch (e) { } }
    api.shadowApply = wrap(function (o) {
        var doc = needDoc(), sel = doc.selection, made = 0;
        if (!sel || !sel.length) throw new Error("Select the object(s) to add a shadow to.");
        var items = []; for (var i = 0; i < sel.length; i++) if (String(sel[i].name).indexOf("Shadow · ") !== 0) items.push(sel[i]);
        for (var k = 0; k < items.length; k++) {
            var obj = items[k], vb = obj.visibleBounds, name = obj.name || obj.typename;
            var old = findByName(obj.parent, "Shadow · " + name); if (old) old.remove();
            var gx = (vb[0] + vb[2]) / 2, ground = vb[3] + (o.ground || 0), objH = Math.max(2, vb[1] - ground), w = vb[2] - vb[0];
            var rad = o.angle * Math.PI / 180, len = objH * (o.length || 60) / 100;
            var vx = len * Math.cos(rad), vy = len * Math.sin(rad);
            if (Math.abs(vy) < objH * 0.03) vy = (vy >= 0 ? 1 : -1) * objH * 0.03;
            var g = obj.parent.groupItems.add(); g.name = "Shadow · " + name;
            var sh;
            if (obj.typename === "PlacedItem" || obj.typename === "RasterItem" || obj.typename === "SymbolItem") {
                sh = g.pathItems.roundedRectangle(vb[1], vb[0], w, objH, w * 0.2, w * 0.2);
            } else sh = obj.duplicate(g, ElementPlacement.PLACEATEND);
            recolor(sh, rgb(o.color || "#000000"));
            var m = app.getIdentityMatrix(); m.mValueA = 1; m.mValueB = 0; m.mValueC = vx / objH; m.mValueD = vy / objH; m.mValueTX = 0; m.mValueTY = 0;
            sh.translate(-gx, -ground);
            sh.transform(m, true, true, true, true, 1, Transformation.DOCUMENTORIGIN);
            sh.translate(gx + (o.distance || 0) * Math.cos(rad), ground + (o.distance || 0) * Math.sin(rad));
            blurEffect(sh, o.blur || 0);
            if (o.contact > 0) {
                var eh = Math.max(4, Math.min(w * 0.12, objH * 0.08)), el = g.pathItems.ellipse(ground + eh / 2, gx - w * 0.45, w * 0.9, eh);
                el.filled = true; el.fillColor = rgb(o.color || "#000000"); el.stroked = false; el.opacity = Math.min(100, o.contact);
                blurEffect(el, Math.max(2, eh * 0.6));
            }
            g.opacity = Math.max(1, Math.min(100, o.opacity || 60));
            try { g.blendingMode = BlendModes.MULTIPLY; } catch (eb) { }
            g.move(obj, ElementPlacement.PLACEAFTER);
            made++;
        }
        return ok({ map: {}, n: made, errors: [], doc: doc.name });
    });
    api.shadowRemove = wrap(function () {
        var doc = needDoc(), sel = doc.selection, n = 0;
        for (var i = 0; i < sel.length; i++) { var old = findByName(sel[i].parent, "Shadow · " + (sel[i].name || sel[i].typename)); if (old) { old.remove(); n++; } }
        return ok({ n: n });
    });
    api.penPoint = wrap(function () {
        var doc = needDoc(), sel = doc.selection;
        for (var i = 0; i < sel.length; i++) if (sel[i].typename === "PathItem" && sel[i].pathPoints.length) {
            var a = sel[i].pathPoints[0].anchor, r = abRect(doc);
            return ok({ x: a[0] - r[0], y: r[1] - a[1] });
        }
        throw new Error("Draw a small point with the Pen tool where the light is, keep it selected, then try again.");
    });

    // ---------------------------------------------------------------- textures
    var AIBLEND = { multiply: "MULTIPLY", screen: "SCREEN", overlay: "OVERLAY", "soft-light": "SOFTLIGHT", "hard-light": "HARDLIGHT", "color-burn": "COLORBURN", normal: "NORMAL", darken: "DARKEN", lighten: "LIGHTEN" };

    api.applyLight = wrap(function (o) {
        var doc = needDoc(), r = abRect(doc), box = { x: 0, y: 0, w: r[2] - r[0], h: r[1] - r[3] }, notes = [];
        if (o.replaceId) { for (var q = doc.pageItems.length - 1; q >= 0; q--) { try { if (doc.pageItems[q].name === o.replaceId && doc.pageItems[q].parent.typename === "Layer") { doc.pageItems[q].remove(); break; } } catch (eq) { } } }
        var sel = doc.selection, target = sel && sel.length ? sel[0] : null;
        var g = (target ? target.parent : doc.activeLayer).groupItems.add(); g.name = o.name || "Adlany's Light";
        function add(path, blend, opacity, name) {
            var holder = g.groupItems.add(); placeImage(holder, path, box);
            var it = holder.pageItems[0];
            try { it.blendingMode = BlendModes[AIBLEND[blend] || "SCREEN"]; } catch (eb) { }
            it.opacity = Math.max(1, Math.min(100, opacity)); holder.name = name;
        }
        if (o.darken && o.darken.png && o.darken.opacity > 0) add(o.darken.png, "multiply", o.darken.opacity, "Darken rest");
        for (var k = 0; k < o.lights.length; k++) {
            var li = o.lights[k];
            if (li.type === "rim") { notes.push("Rim lights are Photoshop-only"); continue; }
            add(li.png, li.blend || "screen", li.opacity, "Light · " + (li.name || "light"));
        }
        if (target) g.move(target, ElementPlacement.PLACEBEFORE);
        doc.selection = null; g.selected = true;
        return ok({ name: g.name, id: g.name, note: notes.length ? notes[0] : "" });
    });
    api.applyTexture = wrap(function (o) {
        var doc = needDoc(), r = abRect(doc), sel = doc.selection, target = sel && sel.length ? sel[0] : null;
        if (!new File(o.path).exists) throw new Error("The texture file is missing: " + o.path);
        var box = { x: 0, y: 0, w: r[2] - r[0], h: r[1] - r[3] }, clipShape = null;
        if (o.clip && target && (target.typename === "PathItem" || target.typename === "CompoundPathItem" || target.typename === "GroupItem" || target.typename === "TextFrame")) {
            var b = toPanel(doc, target.visibleBounds); box = { x: b.l, y: b.t, w: b.r - b.l, h: b.b - b.t };
            if (target.typename !== "GroupItem" && target.typename !== "TextFrame") clipShape = target;
        }
        var s2 = (o.scale || 100) / 100, big = { x: box.x - box.w * (s2 - 1) / 2, y: box.y - box.h * (s2 - 1) / 2, w: box.w * s2, h: box.h * s2 };
        var holder = target ? target.parent : doc.activeLayer;
        var g = holder.groupItems.add(); g.name = "Texture · " + (o.name || "texture");
        var pl = placeImage(g, o.path, big);
        var tex = g.pageItems[0];
        try { tex.blendingMode = BlendModes[AIBLEND[o.blend] || "OVERLAY"]; } catch (eb) { }
        tex.opacity = Math.max(1, Math.min(100, o.opacity || 70));
        if (clipShape) { var cp = clipShape.duplicate(g, ElementPlacement.PLACEATBEGINNING); g.clipped = true; }
        if (target) g.move(target, ElementPlacement.PLACEBEFORE);
        doc.selection = null; g.selected = true;
        return ok({ name: g.name, note: o.mono ? "Black and white is Photoshop-only." : "" });
    });

    ADLC.common(api);
    return api;
})();
