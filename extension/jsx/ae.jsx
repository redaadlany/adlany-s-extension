// Adlany's - After Effects script (ExtendScript / ES3).
// Anchor point: move the anchor of the selected layers to a corner, an edge or the centre,
// without moving the layers (position is corrected, keyframes too).
var ADL_IMPL = (function () {
    var J = ADLC.J, ok = ADLC.ok, fail = ADLC.fail, wrap = ADLC.wrap;
    var api = {};

    function comp() { var c = app.project ? app.project.activeItem : null; if (!c || !(c instanceof CompItem)) throw new Error("Open a composition first."); return c; }
    function usable(L) { return (L instanceof AVLayer) || (L instanceof TextLayer) || (L instanceof ShapeLayer); }
    function selLayers(c) {
        var out = [], s = c.selectedLayers;
        for (var i = 0; i < s.length; i++) if (usable(s[i]) && s[i].transform && s[i].transform.anchorPoint) out.push(s[i]);
        return out;
    }

    // ---------------------------------------------------------------- 2D transform maths (z rotation only for 3D layers)
    function tr(L, t) {
        var T = L.transform;
        var a = T.anchorPoint.valueAtTime(t, false), s = T.scale.valueAtTime(t, false), r = 0, p;
        try { r = T.rotation.valueAtTime(t, false); } catch (e) { try { r = T.zRotation.valueAtTime(t, false); } catch (e2) { } }
        if (T.position.dimensionsSeparated) p = [T.xPosition.valueAtTime(t, false), T.yPosition.valueAtTime(t, false)];
        else p = T.position.valueAtTime(t, false);
        var rad = r * Math.PI / 180;
        return { a: a, s: [s[0] / 100, s[1] / 100], c: Math.cos(rad), n: Math.sin(rad), p: p };
    }
    // vector from the anchor (layer space) to parent space, without the position
    function fwd(m, v) { var x = v[0] * m.s[0], y = v[1] * m.s[1]; return [x * m.c - y * m.n, x * m.n + y * m.c]; }
    function back(m, v) { var x = v[0] * m.c + v[1] * m.n, y = -v[0] * m.n + v[1] * m.c; return [m.s[0] ? x / m.s[0] : 0, m.s[1] ? y / m.s[1] : 0]; }
    function toComp(L, pt, t) {
        var cur = L, q = pt;
        while (cur) { var m = tr(cur, t), d = fwd(m, [q[0] - m.a[0], q[1] - m.a[1]]); q = [m.p[0] + d[0], m.p[1] + d[1]]; cur = cur.parent; }
        return q;
    }
    function fromComp(L, pt, t) {
        var chain = [], cur = L; while (cur) { chain.unshift(cur); cur = cur.parent; }
        var q = pt;
        for (var i = 0; i < chain.length; i++) { var m = tr(chain[i], t), d = back(m, [q[0] - m.p[0], q[1] - m.p[1]]); q = [m.a[0] + d[0], m.a[1] + d[1]]; }
        return q;
    }
    function rect(L, t, extents) {
        var r;
        try { r = L.sourceRectAtTime(t, !!extents); } catch (e) { r = null; }
        if (!r || (!r.width && !r.height && L.source)) r = { left: 0, top: 0, width: L.source ? L.source.width : 0, height: L.source ? L.source.height : 0 };
        return r;
    }
    function compBounds(layers, t, extents) {
        var b = null;
        for (var i = 0; i < layers.length; i++) {
            var r = rect(layers[i], t, extents), cs = [[r.left, r.top], [r.left + r.width, r.top], [r.left + r.width, r.top + r.height], [r.left, r.top + r.height]];
            for (var k = 0; k < 4; k++) {
                var q = toComp(layers[i], cs[k], t);
                if (!b) b = [q[0], q[1], q[0], q[1]];
                else { b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); }
            }
        }
        return b;
    }

    // ---------------------------------------------------------------- set the anchor, keep the layer where it is
    function setProp(prop, t, v) { if (prop.numKeys > 0) prop.setValueAtTime(t, v); else prop.setValue(v); }
    function shiftPos(L, t, newA, keepPlace, allKeys) {
        var T = L.transform, A = T.anchorPoint, sep = T.position.dimensionsSeparated;
        var oldA = A.valueAtTime(t, false);
        var na = [newA[0], newA[1], oldA.length > 2 ? oldA[2] : 0];
        if (keepPlace) {
            var P = sep ? null : T.position;
            var keyed = sep ? (T.xPosition.numKeys > 0 || T.yPosition.numKeys > 0) : P.numKeys > 0;
            if (keyed && allKeys) {
                // correct every position keyframe with the transform at its own time
                var props = sep ? [T.xPosition, T.yPosition] : [P];
                for (var pi = 0; pi < props.length; pi++) {
                    var pr = props[pi];
                    for (var k = 1; k <= pr.numKeys; k++) {
                        var tk = pr.keyTime(k), m = tr(L, tk), ak = A.valueAtTime(tk, false);
                        var d = fwd(m, [na[0] - ak[0], na[1] - ak[1]]), v = pr.keyValue(k);
                        if (sep) pr.setValueAtKey(k, v + d[pi]);
                        else { var nv = [v[0] + d[0], v[1] + d[1]]; if (v.length > 2) nv.push(v[2]); pr.setValueAtKey(k, nv); }
                    }
                }
            } else {
                var m0 = tr(L, t), d0 = fwd(m0, [na[0] - oldA[0], na[1] - oldA[1]]);
                if (sep) { setProp(T.xPosition, t, m0.p[0] + d0[0]); setProp(T.yPosition, t, m0.p[1] + d0[1]); }
                else { var pv = P.valueAtTime(t, false), np = [pv[0] + d0[0], pv[1] + d0[1]]; if (pv.length > 2) np.push(pv[2]); setProp(P, t, np); }
            }
        }
        setProp(A, t, na);
    }

    // gx, gy: 0, 0.5 or 1 (left/centre/right, top/middle/bottom)
    // o: { mode: "layer"|"selection"|"comp", keep, keys, extents, dx, dy }
    api.anchorSet = wrap(function (gx, gy, o) {
        o = typeof o === "string" ? eval("(" + o + ")") : (o || {});
        gx = Number(gx); gy = Number(gy);
        var c = comp(), t = c.time, layers = selLayers(c);
        if (!layers.length) throw new Error("Select one or more layers first.");
        var dx = Number(o.dx) || 0, dy = Number(o.dy) || 0, keep = o.keep !== false, keys = o.keys !== false;
        var target = null;
        if (o.mode === "selection") { var b = compBounds(layers, t, o.extents); target = [b[0] + gx * (b[2] - b[0]) + dx, b[1] + gy * (b[3] - b[1]) + dy]; }
        else if (o.mode === "comp") target = [gx * c.width + dx, gy * c.height + dy];
        app.beginUndoGroup("Adlany's: anchor point");
        var n = 0, skipped = [];
        try {
            for (var i = 0; i < layers.length; i++) {
                var L = layers[i], wasLocked = L.locked;
                try {
                    if (wasLocked) L.locked = false;
                    var na;
                    if (target) na = fromComp(L, target, t);
                    else { var r = rect(L, t, o.extents); na = [r.left + gx * r.width + dx, r.top + gy * r.height + dy]; }
                    if (L.transform.anchorPoint.expressionEnabled && L.transform.anchorPoint.expression) { skipped.push(L.name + " (expression)"); continue; }
                    shiftPos(L, t, na, keep, keys); n++;
                } catch (e) { skipped.push(L.name + ": " + e.message); }
                finally { if (wasLocked) L.locked = true; }
            }
        } finally { app.endUndoGroup(); }
        return ok({ count: n, skipped: skipped });
    });

    // anchor back to 0,0 (top-left of the layer source) without moving the layer
    api.anchorZero = wrap(function (o) {
        o = typeof o === "string" ? eval("(" + o + ")") : (o || {});
        var c = comp(), t = c.time, layers = selLayers(c);
        if (!layers.length) throw new Error("Select one or more layers first.");
        app.beginUndoGroup("Adlany's: anchor to 0,0");
        var n = 0;
        try { for (var i = 0; i < layers.length; i++) { shiftPos(layers[i], t, [0, 0], o.keep !== false, o.keys !== false); n++; } }
        finally { app.endUndoGroup(); }
        return ok({ count: n, skipped: [] });
    });

    // anchor to the centre of each layer, then the layer to the centre of the comp
    api.centerInComp = wrap(function (o) {
        o = typeof o === "string" ? eval("(" + o + ")") : (o || {});
        var c = comp(), t = c.time, layers = selLayers(c);
        if (!layers.length) throw new Error("Select one or more layers first.");
        app.beginUndoGroup("Adlany's: center in comp");
        var n = 0, skipped = [];
        try {
            for (var i = 0; i < layers.length; i++) {
                var L = layers[i], r = rect(L, t, o.extents);
                shiftPos(L, t, [r.left + r.width / 2, r.top + r.height / 2], true, o.keys !== false);
                // where the anchor is now, in comp space, and how far it is from the centre
                var a = L.transform.anchorPoint.valueAtTime(t, false), cur = toComp(L, [a[0], a[1]], t);
                var want = [c.width / 2, c.height / 2];
                var pp = L.parent ? fromComp(L.parent, want, t) : want, pc = L.parent ? fromComp(L.parent, cur, t) : cur;
                var d = [pp[0] - pc[0], pp[1] - pc[1]], T = L.transform;
                if (T.position.dimensionsSeparated) {
                    var px = T.xPosition, py = T.yPosition;
                    if (px.numKeys > 0 || py.numKeys > 0) { skipped.push(L.name + " (animated position)"); continue; }
                    px.setValue(px.value + d[0]); py.setValue(py.value + d[1]);
                } else {
                    var P = T.position; if (P.numKeys > 0) { skipped.push(L.name + " (animated position)"); continue; }
                    var v = P.value, nv = [v[0] + d[0], v[1] + d[1]]; if (v.length > 2) nv.push(v[2]); P.setValue(nv);
                }
                n++;
            }
        } finally { app.endUndoGroup(); }
        return ok({ count: n, skipped: skipped });
    });

    // what is selected (the panel shows it)
    api.aeSel = wrap(function () {
        var c = app.project ? app.project.activeItem : null;
        if (!c || !(c instanceof CompItem)) return ok({ comp: "", count: 0, names: [] });
        var s = selLayers(c), names = [];
        for (var i = 0; i < s.length && i < 5; i++) names.push(s[i].name);
        return ok({ comp: c.name, w: c.width, h: c.height, count: s.length, names: names });
    });
    api.docInfo = wrap(function () {
        var c = app.project ? app.project.activeItem : null;
        if (!c || !(c instanceof CompItem)) return ok({ open: false });
        return ok({ open: true, name: c.name, w: c.width, h: c.height, res: 72 });
    });

    ADLC.common(api);
    return api;
})();
// After Effects keeps its own name, so nothing else can replace it
var ADLAE = ADL_IMPL;
