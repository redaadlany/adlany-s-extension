// Adlany's — Flaticon API client (needs the person's own API key, Flaticon Premium).
// Docs: https://api.flaticon.com/v3/docs  — token from POST /app/authentication, valid ~24h.
var Flaticon = (function () {
  var BASE = "https://api.flaticon.com/v3";
  function https() { return App.node("https"); }
  function Buf() { return typeof Buffer !== "undefined" ? Buffer : App.node("buffer").Buffer; }
  function key() { return (App.get("flaticon", {}) || {}).key || ""; }
  function request(method, url, headers, body, cb, redirects) {
    var h = https(); if (!h) { cb(new Error("This panel needs Node.js (it is on in Photoshop and Illustrator 2020+).")); return; }
    var U = App.node("url").parse(url);
    var req = h.request({ method: method, hostname: U.hostname, path: U.path, headers: headers || {} }, function (res) {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && (redirects || 0) < 4) { res.resume(); request("GET", res.headers.location, {}, null, cb, (redirects || 0) + 1); return; }
      var chunks = [];
      res.on("data", function (c) { chunks.push(c); });
      res.on("end", function () { cb(null, { status: res.statusCode, type: String(res.headers["content-type"] || ""), body: Buf().concat(chunks) }); });
    });
    req.on("error", function (e) { cb(e); });
    req.setTimeout(20000, function () { req.abort(); });
    if (body) req.write(body);
    req.end();
  }
  var token = null, tokenExp = 0;
  function auth(cb) {
    if (token && Date.now() / 1000 < tokenExp - 300) { cb(null, token); return; }
    var k = key(); if (!k) { cb(new Error("Add your Flaticon API key in Settings first.")); return; }
    var b = "----adlanys" + Date.now();
    var body = "--" + b + '\r\nContent-Disposition: form-data; name="apikey"\r\n\r\n' + k + "\r\n--" + b + "--\r\n";
    request("POST", BASE + "/app/authentication", { "Content-Type": "multipart/form-data; boundary=" + b, "Accept": "application/json", "Content-Length": Buf().byteLength(body) }, body, function (err, r) {
      if (err) { cb(err); return; }
      var j = null; try { j = JSON.parse(r.body.toString("utf8")); } catch (e) { }
      var d = j && (j.data || j);
      if (r.status !== 200 || !d || !d.token) { cb(new Error(r.status === 503 || r.status === 401 ? "Flaticon did not accept this API key." : "Flaticon sign-in failed (" + r.status + ").")); return; }
      token = d.token; tokenExp = d.expires || (Date.now() / 1000 + 86000);
      cb(null, token);
    });
  }
  function getJson(path, cb) {
    auth(function (err, t) {
      if (err) { cb(err); return; }
      request("GET", BASE + path, { "Authorization": "Bearer " + t, "Accept": "application/json" }, null, function (e, r) {
        if (e) { cb(e); return; }
        if (r.status === 401) { token = null; }
        var j = null; try { j = JSON.parse(r.body.toString("utf8")); } catch (x) { }
        if (r.status !== 200 || !j) { cb(new Error(j && (j.message || j.error) ? (j.message || j.error) : "Flaticon error " + r.status)); return; }
        cb(null, j);
      });
    });
  }
  // q, page, opts {shape: "outline"|"fill"|"lineal-color"|"hand-drawn", color: "black"|"color"|"gradient", order: "priority"|"added"}
  function search(q, page, opts, cb) {
    opts = opts || {};
    var qs = "?q=" + encodeURIComponent(q) + "&page=" + (page || 1) + "&limit=60";
    if (opts.shape) qs += "&styleShape=" + opts.shape;
    if (opts.color) qs += "&styleColor=" + opts.color;
    getJson("/search/icons/" + (opts.order || "priority") + qs, function (err, j) {
      if (err) { cb(err); return; }
      var list = (j.data || []).map(function (it) {
        var im = it.images || {};
        return { id: it.id, name: it.description || ("icon " + it.id), thumb: im["64"] || im["128"] || im["32"] || "", big: im["256"] || im["128"] || im["64"] || "", pack: it.pack_name || it.family_name || "", style: [it.shape, it.color].filter(Boolean).join(" · "), team: it.team_name || "" };
      });
      cb(null, { items: list, total: (j.metadata || {}).total || list.length, page: (j.metadata || {}).page || page });
    });
  }
  // -> SVG text. The API answers either with the file itself or with JSON holding a link to it.
  function svg(id, cb) {
    auth(function (err, t) {
      if (err) { cb(err); return; }
      var tries = ["/item/icon/download/" + id + "?format=svg", "/item/icon/download/" + id + "/svg"];
      (function next(i) {
        if (i >= tries.length) { cb(new Error("Flaticon did not return an SVG for this icon.")); return; }
        request("GET", BASE + tries[i], { "Authorization": "Bearer " + t, "Accept": "application/json, image/svg+xml" }, null, function (e, r) {
          if (e) { cb(e); return; }
          var text = r.body.toString("utf8");
          if (r.status === 200 && /<svg[\s>]/i.test(text)) { cb(null, text); return; }
          var j = null; try { j = JSON.parse(text); } catch (x) { }
          var url = j && ((j.data && (j.data.url || j.data.link)) || j.url || j.link);
          if (r.status === 200 && url) {
            request("GET", url, { "Accept": "image/svg+xml" }, null, function (e2, r2) {
              var t2 = r2 && r2.body.toString("utf8");
              if (!e2 && t2 && /<svg[\s>]/i.test(t2)) cb(null, t2); else next(i + 1);
            });
            return;
          }
          next(i + 1);
        });
      })(0);
    });
  }
  function hasKey() { return !!key(); }
  function test(cb) { token = null; auth(function (e) { cb(e); }); }
  return { search: search, svg: svg, hasKey: hasKey, test: test };
})();
