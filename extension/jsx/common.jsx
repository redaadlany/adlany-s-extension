// Adlany's — helpers shared by the Photoshop and Illustrator scripts (ExtendScript / ES3).
var ADLC = (function () {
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
    function wrap(fn) { return function () { try { return fn.apply(null, arguments); } catch (e) { return fail(e); } }; }
    function isWin() { return $.os.indexOf("Windows") >= 0; }
    function dataFolder() { var f = new Folder(Folder.userData + "/Adlanys"); if (!f.exists) f.create(); return f; }
    function readText(f) { f.encoding = "UTF-8"; if (!f.open("r")) throw new Error("Cannot read " + f.fsName); var t = f.read(); f.close(); return t; }
    function writeText(f, t) { f.encoding = "UTF-8"; f.lineFeed = "Unix"; if (!f.open("w")) throw new Error("Cannot write " + f.fsName); f.write(t); f.close(); }
    function safeName(n) { return String(n || "file").replace(/[\\\/:*?"<>|]+/g, "-"); }
    function tempFile(tag, ext) { return new File(Folder.temp + "/adlanys_" + tag + "_" + new Date().getTime() + "_" + Math.floor(Math.random() * 1e5) + "." + (ext || "png")); }
    function hexToRGB(hex) { var n = parseInt(String(hex).replace("#", ""), 16); return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }; }

    // the same small file API in both apps
    function common(api) {
        api.dataRead = wrap(function () { var f = new File(dataFolder().fsName + "/adlanys-data.json"); return ok({ data: f.exists ? readText(f) : "", path: f.fsName }); });
        api.dataWrite = wrap(function (str) {
            var dir = dataFolder(), f = new File(dir.fsName + "/adlanys-data.json");
            if (f.exists) { var bak = new File(dir.fsName + "/adlanys-data.backup.json"); if (bak.exists) bak.remove(); f.copy(bak.fsName); }
            writeText(f, str); return ok();
        });
        api.saveJson = wrap(function (str, name) {
            var f = new File(Folder.desktop + "/" + safeName(name || "adlanys") + ".json").saveDlg("Export", isWin() ? "JSON:*.json" : undefined);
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
            var r = File.openDialog("Choose images", isWin() ? "Images:*.png;*.jpg;*.jpeg;*.webp;*.gif;*.svg" : undefined, multi !== false);
            if (!r) return J({ ok: false, cancel: true });
            if (!(r instanceof Array)) r = [r];
            var out = []; for (var i = 0; i < r.length; i++) out.push({ path: r[i].fsName, name: decodeURI(r[i].name).replace(/\.[^.]+$/, "") });
            return ok({ files: out });
        });
        api.saveFileDlg = wrap(function (name, ext) {
            ext = ext || "png";
            var f = new File(Folder.desktop + "/" + safeName(name) + "." + ext).saveDlg("Save", isWin() ? ext.toUpperCase() + ":*." + ext : undefined);
            if (!f) return J({ ok: false, cancel: true });
            if (!new RegExp("\\." + ext + "$", "i").test(f.name)) f = new File(f.fsName + "." + ext);
            return ok({ path: f.fsName });
        });
        api.savePngDlg = function (name) { return api.saveFileDlg(name, "png"); };
        api.chooseFolder = wrap(function (title) { var f = Folder.selectDialog(title || "Choose a folder"); if (!f) return J({ ok: false, cancel: true }); return ok({ path: f.fsName, name: decodeURI(f.name) }); });
        api.openFolder = wrap(function (p) { var f = new Folder(p); if (!f.exists) f.create(); f.execute(); return ok(); });
        api.deleteFiles = wrap(function (paths) { for (var i = 0; i < paths.length; i++) { try { var f = new File(paths[i]); if (f.exists) f.remove(); } catch (e) { } } return ok(); });
        api.tempPath = wrap(function (ext) { return ok({ path: tempFile("tmp", ext).fsName }); });
        return api;
    }
    return { J: J, ok: ok, fail: fail, wrap: wrap, isWin: isWin, readText: readText, writeText: writeText, tempFile: tempFile, hexToRGB: hexToRGB, safeName: safeName, common: common };
})();
// make it global even when the file is loaded from inside a function (After Effects)
try { $.global.ADLC = ADLC; } catch (e) { }
