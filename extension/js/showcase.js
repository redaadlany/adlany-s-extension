// Adlany's — Showcase tab: present your designs as 3D cards (grid, ring, fan, stack, coverflow, hero).
(function () {
  var $ = App.$;
  var THEMES = {
    forest: { name: "Forest", bg: "#12352f", face: "#2f5d50", edge: "#24493f", text: "#f2e6c4" },
    night: { name: "Night", bg: "#111118", face: "#23232d", edge: "#1a1a22", text: "#f3f1ea" },
    sand: { name: "Sand", bg: "#eee5d6", face: "#fbf7f0", edge: "#d8cab3", text: "#2b2118" },
    ocean: { name: "Ocean", bg: "#0c2a40", face: "#1d4a6a", edge: "#153a55", text: "#eaf6ff" },
    lime: { name: "Citrus", bg: "#16161d", face: "#c8f560", edge: "#9fca3a", text: "#16161d" },
    coral: { name: "Coral", bg: "#2a1714", face: "#ff7a59", edge: "#d9603f", text: "#fff4ec" }
  };
  var LAYOUTS = [["ring", "Ring"], ["grid", "Wall"], ["wave", "Wave"], ["spiral", "Spiral"], ["sphere", "Sphere"], ["stairs", "Stairs"], ["arc", "Arc"], ["film", "Curve"],
    ["heart", "Heart"], ["fan", "Fan"], ["stack", "Stack"], ["coverflow", "Coverflow"], ["hero", "Hero"], ["free", "My path"]];
  function cam(yaw, pitch, zoom) { return { yaw: yaw, pitch: pitch, zoom: zoom || 100, panX: 0, panY: 0, fov: 30 }; }
  var CAM = {
    ring: { cam: cam(0, 16), params: { tilt: 0, tiltZ: 0 } }, grid: { cam: cam(-18, 34), params: { tilt: -38, tiltZ: 10 } },
    wave: { cam: cam(-12, 14), params: { tilt: 0, tiltZ: 0 } }, spiral: { cam: cam(0, 22), params: { tilt: 0, tiltZ: 0 } },
    sphere: { cam: cam(0, 12), params: { tilt: 0, tiltZ: 0 } }, stairs: { cam: cam(-14, 12), params: { tilt: 0, tiltZ: 0 } },
    arc: { cam: cam(0, 4), params: { tilt: 0, tiltZ: 0 } }, film: { cam: cam(0, 8), params: { tilt: 0, tiltZ: 0 } },
    heart: { cam: cam(0, 4), params: { tilt: 0, tiltZ: 0 } }, fan: { cam: cam(0, 6), params: { tilt: 0, tiltZ: 0 } },
    stack: { cam: cam(-10, 14), params: { tilt: 0, tiltZ: 0 } }, coverflow: { cam: cam(0, 8), params: { tilt: 0, tiltZ: 0 } },
    hero: { cam: cam(0, 6, 92), params: { tilt: 0, tiltZ: 0 } }, free: { cam: cam(0, 4), params: { tilt: 0, tiltZ: 0 } }
  };
  // little drawings of each path for the gallery
  var GLYPH = {
    ring: '<ellipse cx="30" cy="13" rx="24" ry="8"/>', grid: '<path d="M8 3h13v9H8zM24 3h13v9H24zM40 3h13v9H40zM8 15h13v9H8zM24 15h13v9H24zM40 15h13v9H40z"/>',
    wave: '<path d="M4 13 C12 1 20 1 28 13 S44 25 56 13"/>', spiral: '<path d="M30 13 m0-2 a3 3 0 1 1 -3 3 a6 6 0 1 1 6 -6 a10 10 0 1 1 -10 10"/>',
    sphere: '<circle cx="30" cy="13" r="11"/><ellipse cx="30" cy="13" rx="11" ry="4"/>', stairs: '<path d="M8 22h10v-6h10v-6h10v-6h10"/>',
    arc: '<path d="M6 22 Q30 -6 54 22"/>', film: '<path d="M6 8 Q30 22 54 8"/>', heart: '<path d="M30 23 C14 13 12 4 21 3 C26 3 29 7 30 9 C31 7 34 3 39 3 C48 4 46 13 30 23Z"/>',
    fan: '<path d="M30 24 L14 6 M30 24 L24 3 M30 24 L36 3 M30 24 L46 6"/>', stack: '<path d="M14 6h22v14H14zM20 3h22v14M26 0h22v14"/>',
    coverflow: '<path d="M6 7 L18 10 L18 18 L6 21Z M22 5h16v18H22z M54 7 L42 10 L42 18 L54 21Z"/>', hero: '<path d="M20 3h20v20H20z"/>',
    free: '<path d="M5 20 C15 -2 22 26 32 8 S48 2 55 18" stroke-dasharray="3 3"/>'
  };
  var DEF = {
    layout: "ring", aspect: "4:5", count: 8, cards: [],
    text: { on: true, mode: "each", same: "Your title", titles: "Art\nImagination\nCreativity\nIdeas\nDesign\nColor\nStory\nVision", font: "Arial", weight: "700", size: 11, color: "#f2e6c4", pos: "middle", align: "center", scrim: true, italic: false },
    params: { spacing: 14, radius: 100, spread: 12, tilt: 0, tiltZ: 0, spin: 0, cols: 0, face: "path", rotate: true, free: [], waves: 15 },
    cam: App.clone(CAM.ring.cam),
    look: { theme: "forest", bg: "#12352f", bgStyle: "glow", face: "#2f5d50", edge: "#24493f", radius: 14, thickness: 6, gloss: 40, border: 0, light: -30, lightEl: 55, lightPower: 70, shadow: 45, shadowSoft: 55, fit: "cover" },
    center: { on: false, path: "", size: 120, y: 10 },
    out: { w: 2400, h: 1600 }
  };
  var st = App.get("showcase", null) || App.clone(DEF);
  ["text", "params", "cam", "look", "center", "out"].forEach(function (k) { if (!st[k]) st[k] = App.clone(DEF[k]); for (var q in DEF[k]) if (!st[k].hasOwnProperty(q)) st[k][q] = DEF[k][q]; });
  for (var k0 in DEF) if (!st.hasOwnProperty(k0)) st[k0] = App.clone(DEF[k0]);
  var imgs = {}, centerImg = null, faces = null, facesKey = "", ui = {}, raf = 0, selCard = -1;
  function save() { App.set("showcase", st); }
  function aspectNum() { var p = st.aspect.split(":"); return (+p[0]) / (+p[1]); }

  // ---------------------------------------------------------------- images
  function loadImage(path, cb) {
    if (imgs[path]) { cb(imgs[path]); return; }
    var url = App.dataUrlOf(path);
    if (!url) { cb(null); return; }
    var im = new Image();
    im.onload = function () {
      var max = 1600, s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(im.width * s)); c.height = Math.max(1, Math.round(im.height * s));
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      c.thumb = url.length < 400000 ? url : c.toDataURL("image/jpeg", 0.6);
      imgs[path] = c; cb(c);
    };
    im.onerror = function () { cb(null); };
    im.src = url;
  }
  function loadAll(cb) {
    var paths = st.cards.map(function (c) { return c.path; }).filter(Boolean);
    if (st.center.on && st.center.path) paths.push(st.center.path);
    var left = paths.length; if (!left) { cb(); return; }
    paths.forEach(function (p) { loadImage(p, function () { if (--left === 0) cb(); }); });
  }
  function addFiles(files) {
    files.forEach(function (f) { st.cards.push({ path: f.path, name: f.name, title: "" }); });
    if (st.cards.length > 24) st.cards = st.cards.slice(0, 24);
    save(); loadAll(function () { faces = null; renderCards(); draw(); });
  }

  function addDropped(fileList) {
    var files = Array.prototype.slice.call(fileList || []).filter(function (f) { return /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif)$/i.test(f.name); });
    if (!files.length) { App.toast("Drop image files (PNG, JPG, WEBP).", "err"); return; }
    var out = [], left = files.length, dir = App.tempDir();
    files.forEach(function (f) {
      if (f.path) { out.push({ path: f.path, name: f.name.replace(/\.[^.]+$/, "") }); if (--left === 0) addFiles(out); return; }
      var r = new FileReader();
      r.onload = function () {
        var p = App.joinPath(dir, "drop_" + Date.now() + "_" + Math.floor(Math.random() * 1e6) + "." + ((f.name.match(/\.([a-z0-9]+)$/i) || [0, "png"])[1]));
        if (App.writeBase64(p, String(r.result).split(",")[1])) out.push({ path: p, name: f.name.replace(/\.[^.]+$/, "") });
        if (--left === 0) addFiles(out);
      };
      r.onerror = function () { if (--left === 0) addFiles(out); };
      r.readAsDataURL(f);
    });
  }
  function renderPaths() {
    if (!ui.paths) return;
    ui.paths.innerHTML = "";
    LAYOUTS.forEach(function (l) {
      var d = App.el("div", "path" + (st.layout === l[0] ? " on" : ""));
      d.innerHTML = '<svg viewBox="0 0 60 26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + GLYPH[l[0]] + "</svg>" + l[1];
      d.addEventListener("click", function () { setLayout(l[0]); });
      ui.paths.appendChild(d);
    });
    if (ui.padWrap) ui.padWrap.className = "col" + (st.layout === "free" ? "" : " hidden");
    if (ui.padDraw) ui.padDraw();
  }

  // ---------------------------------------------------------------- scene
  function titles() { return String(st.text.titles || "").split("\n").map(function (t) { return t.replace(/\s*\|\s*/g, "\n").trim(); }); }
  function cardList() {
    var list = st.cards.length ? st.cards : [], n = list.length || st.count, t = titles(), out = [];
    for (var i = 0; i < n; i++) {
      var c = list[i] || {};
      out.push({ img: c.path ? imgs[c.path] || null : null, title: t[i] || "", name: c.name ? "Card " + App.pad2(i + 1) + " · " + c.name : null });
    }
    return out;
  }
  function makeFaces(texH) {
    var cards = cardList(), key = JSON.stringify([st.text, st.look.radius, st.look.face, st.look.gloss, st.look.border, st.look.edge, st.look.fit, st.aspect, cards.map(function (c) { return [!!c.img, c.title]; }), st.cards.map(function (c) { return c.path; }), texH]);
    if (faces && key === facesKey) return faces;
    var look = Object.assign({}, st.look);
    faces = cards.map(function (c) { return R3D.face(c, look, st.text, aspectNum(), texH); });
    facesKey = key;
    return faces;
  }
  function scene(texH, quality) {
    var cards = cardList(), f = makeFaces(texH || 700);
    var look = Object.assign({}, st.look, { thickness: st.look.thickness / 100 });
    var sc = { cards: cards, aspect: aspectNum(), layout: st.layout, params: st.params, cam: st.cam, look: look, quality: quality || 7,
      center: st.center.on && st.center.path && imgs[st.center.path] ? { img: imgs[st.center.path], size: st.center.size, y: st.center.y } : null };
    sc.cards.forEach(function (c, i) { c.tex = f[i]; });
    return sc;
  }
  function draw() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(function () {
      var cv = ui.canvas, W = cv.clientWidth || 300, H = Math.round(W * st.out.h / st.out.w), dpr = window.devicePixelRatio || 1;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + "px";
      var sc = scene(560, 6);
      R3D.render(cv.getContext("2d"), sc, cv.width, cv.height);
      $("scMeta").textContent = sc.cards.length + " cards · " + st.out.w + " × " + st.out.h;
    });
  }

  // ---------------------------------------------------------------- Photoshop + PNG
  // update = rebuild the selected "Adlany's Showcase" group in the open document
  function exportToPhotoshop(update) {
    if (!App.inHost) { App.toast("Open this panel inside Photoshop or Illustrator.", "err"); return; }
    function run(W, H, extra) {
      App.busy("Rendering the cards in full size…");
      setTimeout(function () {
        try {
          faces = null;
          var sc = scene(1400, 14), ls = R3D.layers(sc, W, H), dir = App.tempDir(), out = [];
          if (!dir) throw new Error("No temporary folder available.");
          ls.forEach(function (l, i) {
            var p = App.joinPath(dir, "showcase_" + Date.now() + "_" + i + ".png");
            if (!App.writeBase64(p, l.canvas.toDataURL("image/png").split(",")[1])) throw new Error("Could not write a temporary file.");
            out.push({ path: p, name: l.name, x: l.x, y: l.y, blend: l.blend || "", opacity: l.opacity === undefined ? 100 : l.opacity });
          });
          faces = null;
          App.busy("Building " + out.length + " layers…");
          App.call("buildShowcase", [{ w: W, h: H, name: "Adlany's Showcase", bg: st.look.bgStyle === "solid" ? st.look.bg : null, layers: out, target: extra.target, replaceId: extra.replaceId || null }], function (r) {
            App.busy(false);
            if (!r.ok) { App.toast(r.msg, "err"); return; }
            App.toast(update ? "Showcase group updated" : "Showcase created — every card is its own layer, in one group", "ok");
            draw();
          });
        } catch (e) { App.busy(false); App.toast("Could not render: " + e.message, "err"); }
      }, 30);
    }
    if (!update) { run(st.out.w, st.out.h, { target: "new" }); return; }
    App.call("findGroup", ["Adlany's Showcase"], function (g) {
      if (!g.ok) { App.toast(g.msg, "err"); return; }
      if (!g.found) { App.toast("Select the Adlany's Showcase group in the Layers panel first.", "err"); return; }
      App.call("docInfo", [], function (d) { if (d.ok && d.doc) run(Math.round(d.w), Math.round(d.h), { target: "active", replaceId: g.id }); });
    });
  }
  function savePng() {
    App.call("savePngDlg", ["showcase"], function (r) {
      if (!r.ok) { if (!r.cancel) App.toast(r.msg, "err"); return; }
      App.busy("Saving the PNG…");
      setTimeout(function () {
        try {
          faces = null;
          var c = document.createElement("canvas"); c.width = st.out.w; c.height = st.out.h;
          R3D.render(c.getContext("2d"), scene(1400, 14), st.out.w, st.out.h);
          faces = null;
          var okk = App.writeBase64(r.path, c.toDataURL("image/png").split(",")[1]);
          App.busy(false); App.toast(okk ? "Saved " + r.path : "Could not save the file.", okk ? "ok" : "err"); draw();
        } catch (e) { App.busy(false); App.toast("Could not render: " + e.message, "err"); }
      }, 30);
    });
  }

  // ---------------------------------------------------------------- UI
  function renderCards() {
    var box = ui.thumbs; box.innerHTML = "";
    st.cards.forEach(function (c, i) {
      var t = App.el("div", "thumb sq" + (selCard === i ? " sel" : ""));
      var im = imgs[c.path]; if (im) t.style.backgroundImage = "url(" + im.thumb + ")";
      t.title = c.name || ""; t.appendChild(App.el("span", "n", String(i + 1)));
      var x = App.el("span", "x", "×"); x.title = "Remove";
      x.addEventListener("click", function (e) { e.stopPropagation(); st.cards.splice(i, 1); save(); faces = null; renderCards(); draw(); });
      t.appendChild(x);
      t.addEventListener("click", function () { selCard = selCard === i ? -1 : i; renderCards(); });
      box.appendChild(t);
    });
    box.className = "thumbs" + (st.cards.length ? "" : " hidden");
    ui.cardInfo.textContent = st.cards.length ? st.cards.length + " image" + (st.cards.length > 1 ? "s" : "") + (selCard >= 0 ? " · card " + (selCard + 1) + " selected (use the arrows to move it)" : "") : "No images yet: showing " + st.count + " color cards. Add your designs.";
    ui.moveRow.className = "row mt" + (selCard >= 0 ? "" : " hidden");
  }
  function applyTheme(id) {
    var t = THEMES[id]; if (!t) return;
    st.look.theme = id; st.look.bg = t.bg; st.look.face = t.face; st.look.edge = t.edge; st.text.color = t.text;
    save(); faces = null; ui.refreshColors(); draw();
  }
  function setLayout(id) {
    st.layout = id; st.cam = App.clone(CAM[id].cam);
    for (var k in CAM[id].params) st.params[k] = CAM[id].params[k];
    save(); renderPaths(); ui.camSl.refresh(); ui.paramSl.refresh(); draw();
  }

  App.onReady(function () {
    var root = $("scScroll"), split = App.el("div", "split"), pa = App.el("div", "pa"), box = App.el("div", "pb");
    split.appendChild(pa); split.appendChild(box); root.appendChild(split);
    var pv = App.el("div", "preview"); pv.style.background = "#000"; pv.style.cursor = "grab";
    ui.canvas = App.el("canvas"); pv.appendChild(ui.canvas);
    pv.appendChild(App.el("span", "badge", "DRAG TO TURN · SCROLL TO ZOOM"));
    pa.appendChild(pv);
    // orbit with the mouse
    var drag = null;
    ui.canvas.addEventListener("mousedown", function (e) { drag = { x: e.clientX, y: e.clientY, yaw: st.cam.yaw, pitch: st.cam.pitch }; pv.style.cursor = "grabbing"; e.preventDefault(); });
    document.addEventListener("mousemove", function (e) { if (!drag) return; st.cam.yaw = Math.round(drag.yaw - (e.clientX - drag.x) * 0.5); st.cam.pitch = Math.max(-80, Math.min(85, Math.round(drag.pitch + (e.clientY - drag.y) * 0.35))); draw(); });
    document.addEventListener("mouseup", function () { if (drag) { drag = null; pv.style.cursor = "grab"; save(); ui.camSl && ui.camSl.refresh(); } });
    ui.canvas.addEventListener("wheel", function (e) { e.preventDefault(); st.cam.zoom = Math.max(30, Math.min(250, Math.round(st.cam.zoom * (e.deltaY > 0 ? 0.94 : 1.06)))); save(); ui.camSl.refresh(); draw(); }, { passive: false });

    // path gallery
    ui.paths = App.el("div", "paths"); pa.appendChild(ui.paths);
    // "My path": draw it with the mouse
    ui.padWrap = App.el("div", "col");
    var pad = App.el("div", "pad"), pc = App.el("canvas"); pc.width = 600; pc.height = 240; pad.appendChild(pc);
    pad.appendChild(App.el("span", "lbl", "Draw your path here with the mouse"));
    ui.padWrap.appendChild(pad); pa.appendChild(ui.padWrap);
    var px = pc.getContext("2d"), drawing = false, pts = [];
    function padDraw() {
      px.clearRect(0, 0, pc.width, pc.height);
      var fp = st.params.free || []; if (fp.length < 2) return;
      px.strokeStyle = "#c8f560"; px.lineWidth = 5; px.lineJoin = px.lineCap = "round"; px.beginPath();
      fp.forEach(function (q, i) { var X = q[0] * pc.width, Y = q[1] * pc.height; if (i) px.lineTo(X, Y); else px.moveTo(X, Y); });
      px.stroke();
    }
    function padPt(e) { var r = pc.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; }
    pc.addEventListener("mousedown", function (e) { drawing = true; pts = [padPt(e)]; e.preventDefault(); });
    document.addEventListener("mousemove", function (e) { if (!drawing) return; var q = padPt(e), l = pts[pts.length - 1]; if (Math.abs(q[0] - l[0]) + Math.abs(q[1] - l[1]) > 0.006) { pts.push(q); st.params.free = pts; padDraw(); } });
    document.addEventListener("mouseup", function () {
      if (!drawing) return; drawing = false;
      if (pts.length > 3) { var step = Math.max(1, Math.floor(pts.length / 120)); st.params.free = pts.filter(function (q, i) { return i % step === 0 || i === pts.length - 1; }); if (st.layout !== "free") setLayout("free"); else { save(); draw(); } }
      padDraw();
    });
    ui.padDraw = padDraw;
    var faceRow = App.el("div", "row");
    var face = App.el("div", "seg grow"); face.innerHTML = App.segHTML([["path", "Cards follow the path"], ["viewer", "Cards face you"]]); faceRow.appendChild(face); pa.appendChild(faceRow);
    App.seg(face, st.params.face, function (v) { st.params.face = v; st.params.rotate = v === "path"; save(); draw(); });

    // 1. images
    box.appendChild(App.accordion("Images", 1, true, function (b) {
      var drop = App.el("div", "drop"); drop.innerHTML = App.icon("image-multiple-outline") + '<div class="t1">Drop images here or click to add</div><div class="t2">PNG · JPG · WEBP · up to 24 images</div>';
      drop.addEventListener("click", function () { App.call("chooseImages", [true], function (r) { if (r.ok) addFiles(r.files); else if (!r.cancel) App.toast(r.msg, "err"); }); });
      drop.addEventListener("dragover", function (e) { e.preventDefault(); drop.className = "drop over"; });
      drop.addEventListener("dragleave", function () { drop.className = "drop"; });
      drop.addEventListener("drop", function (e) { e.preventDefault(); e.stopPropagation(); drop.className = "drop"; addDropped(e.dataTransfer.files); });
      b.appendChild(drop);
      ui.thumbs = App.el("div", "thumbs mt"); b.appendChild(ui.thumbs);
      ui.cardInfo = App.el("div", "muted small mt"); b.appendChild(ui.cardInfo);
      ui.moveRow = App.el("div", "row mt");
      [["chevron-left", -1, "Move left"], ["chevron-right", 1, "Move right"]].forEach(function (m) {
        var bt = App.el("button", "btn sm"); bt.innerHTML = App.icon(m[0]) + "<span>" + m[2] + "</span>";
        bt.addEventListener("click", function () { var j = selCard + m[1]; if (selCard < 0 || j < 0 || j >= st.cards.length) return; var t = st.cards[selCard]; st.cards[selCard] = st.cards[j]; st.cards[j] = t; selCard = j; save(); faces = null; renderCards(); draw(); });
        ui.moveRow.appendChild(bt);
      });
      b.appendChild(ui.moveRow);
      var row = App.el("div", "row mt");
      var b1 = App.el("button", "btn sm grow"); b1.innerHTML = App.icon("image-multiple-outline") + "<span>Open documents</span>"; b1.title = "Use every document open in Photoshop";
      var b2 = App.el("button", "btn sm grow"); b2.innerHTML = App.icon("layers-outline") + "<span>Selected layers</span>"; b2.title = "Use the layers selected in Photoshop";
      var b3 = App.el("button", "btn sm icon"); b3.innerHTML = App.icon("delete-outline"); b3.title = "Remove all images";
      b1.addEventListener("click", function () { App.busy("Reading your documents…"); App.call("exportOpenDocs", [], function (r) { App.busy(false); if (r.ok) addFiles(r.files); else App.toast(r.msg, "err"); }); });
      b2.addEventListener("click", function () { App.busy("Reading the layers…"); App.call("exportSelectedLayers", [], function (r) { App.busy(false); if (r.ok) addFiles(r.files); else App.toast(r.msg, "err"); }); });
      b3.addEventListener("click", function () { st.cards = []; selCard = -1; save(); faces = null; renderCards(); draw(); });
      row.appendChild(b1); row.appendChild(b2); row.appendChild(b3); b.appendChild(row);
      var cnt = App.el("div", "mt"); b.appendChild(cnt);
      App.sliders(cnt, [{ key: "count", label: "Empty cards", min: 1, max: 24, def: 8, hint: "Used when no images are added" }], st, function (k, v, final) { faces = null; draw(); if (final) save(); });
      var as = App.el("div", "col mt"); as.appendChild(App.el("span", "muted small", "Card shape"));
      var aseg = App.el("div", "seg"); aseg.innerHTML = App.segHTML([["4:5", "4:5"], ["1:1", "1:1"], ["3:4", "3:4"], ["2:3", "2:3"], ["16:9", "16:9"], ["9:16", "9:16"]]); as.appendChild(aseg); b.appendChild(as);
      App.seg(aseg, st.aspect, function (v) { st.aspect = v; save(); faces = null; draw(); });
      var fit = App.el("div", "seg mt"); fit.innerHTML = App.segHTML([["cover", "Fill the card"], ["contain", "Show whole image"]]); b.appendChild(fit);
      App.seg(fit, st.look.fit, function (v) { st.look.fit = v; save(); faces = null; draw(); });
    }));

    // 2. center object
    box.appendChild(App.accordion("Center object", 2, false, function (b) {
      b.appendChild(App.el("div", "muted small", "A PNG with a transparent background (a product, a person, a logo) standing in the middle. Best with the 3D ring."));
      var row = App.el("div", "row mt");
      var pick = App.el("button", "btn sm grow"); pick.innerHTML = App.icon("file-image-outline") + "<span>Choose PNG…</span>";
      var clr = App.el("button", "btn sm icon"); clr.innerHTML = App.icon("close"); clr.title = "No center object";
      row.appendChild(pick); row.appendChild(clr); b.appendChild(row);
      var name = App.el("div", "muted small mt"); b.appendChild(name);
      function showName() { name.textContent = st.center.on && st.center.path ? "Using: " + st.center.path.split(/[\\\/]/).pop() : "No center object."; }
      pick.addEventListener("click", function () { App.call("chooseImages", [false], function (r) { if (!r.ok) return; st.center.path = r.files[0].path; st.center.on = true; save(); showName(); loadAll(draw); }); });
      clr.addEventListener("click", function () { st.center.on = false; save(); showName(); draw(); });
      var sl = App.el("div", "mt"); b.appendChild(sl);
      App.sliders(sl, [{ key: "size", label: "Size", min: 20, max: 300, def: 120, unit: "%" }, { key: "y", label: "Height", min: -150, max: 150, def: 10, unit: "%" }], st.center, function (k, v, final) { draw(); if (final) save(); });
      showName();
    }));

    // 3. text
    box.appendChild(App.accordion("Text on cards", 3, false, function (b) {
      b.appendChild(App.switchEl("Show text on the cards", st.text.on, function (v) { st.text.on = v; save(); faces = null; draw(); }));
      var mode = App.el("div", "seg mt"); mode.innerHTML = App.segHTML([["each", "A title per card"], ["same", "Same on all"]]); b.appendChild(mode);
      var each = App.el("div", "col mt"), same = App.el("div", "col mt");
      each.appendChild(App.el("span", "muted small", "One line per card (card 1 first). Use | for a new line inside a card."));
      var ta = App.el("textarea", "field"); ta.rows = 5; ta.value = st.text.titles; ta.dir = "auto"; each.appendChild(ta);
      ta.addEventListener("input", function () { st.text.titles = ta.value; save(); faces = null; draw(); });
      var si = App.el("input", "field"); si.value = st.text.same; si.dir = "auto"; same.appendChild(si);
      si.addEventListener("input", function () { st.text.same = si.value; save(); faces = null; draw(); });
      b.appendChild(each); b.appendChild(same);
      function showMode() { each.className = "col mt" + (st.text.mode === "each" ? "" : " hidden"); same.className = "col mt" + (st.text.mode === "same" ? "" : " hidden"); }
      App.seg(mode, st.text.mode, function (v) { st.text.mode = v; save(); showMode(); faces = null; draw(); }); showMode();
      var g = App.el("div", "grid2 mt");
      var fc = App.el("div", "col full"); fc.appendChild(App.el("span", "muted small", "Font (any font installed on this computer)"));
      var fi = App.el("input", "field"); fi.value = st.text.font; fi.setAttribute("list", "scFontList"); fc.appendChild(fi); g.appendChild(fc);
      fi.addEventListener("focus", function () {
        if ($("scFontList")) return;
        App.call("listFonts", [], function (r) { if (!r.ok || !r.fonts) return; var dl = App.el("datalist"); dl.id = "scFontList"; var seen = {}; r.fonts.forEach(function (f) { if (seen[f[1]]) return; seen[f[1]] = 1; var o = App.el("option"); o.value = f[1]; dl.appendChild(o); }); document.body.appendChild(dl); });
      });
      fi.addEventListener("change", function () { st.text.font = fi.value.trim() || "Arial"; save(); faces = null; if (document.fonts && document.fonts.load) document.fonts.load("20px " + JSON.stringify(st.text.font)).then(function () { faces = null; draw(); }, function () { }); draw(); });
      var wc = App.el("div", "col"); wc.appendChild(App.el("span", "muted small", "Weight")); wc.appendChild(App.select([["300", "Light"], ["400", "Regular"], ["600", "Semibold"], ["700", "Bold"], ["900", "Black"]], st.text.weight, function (v) { st.text.weight = v; save(); faces = null; draw(); })); g.appendChild(wc);
      var pc = App.el("div", "col"); pc.appendChild(App.el("span", "muted small", "Position")); pc.appendChild(App.select([["top", "Top"], ["middle", "Middle"], ["bottom", "Bottom"]], st.text.pos, function (v) { st.text.pos = v; save(); faces = null; draw(); })); g.appendChild(pc);
      b.appendChild(g);
      var al = App.el("div", "seg mt"); al.innerHTML = '<button data-v="left">' + App.icon("format-align-left") + '</button><button data-v="center">' + App.icon("format-align-center") + '</button><button data-v="right">' + App.icon("format-align-right") + "</button>"; b.appendChild(al);
      App.seg(al, st.text.align, function (v) { st.text.align = v; save(); faces = null; draw(); });
      var sl = App.el("div", "mt"); b.appendChild(sl);
      App.sliders(sl, [{ key: "size", label: "Size", min: 3, max: 30, def: 11, unit: "%" }], st.text, function (k, v, final) { faces = null; draw(); if (final) save(); });
      var cr = App.el("div", "mt"); b.appendChild(cr);
      var tf = App.colorField(cr, ["#ffffff", "#16161d", "#f2e6c4", "#c8f560", "#ffd166"], function () { return st.text.color; }, function (v) { st.text.color = v; save(); faces = null; draw(); });
      var sw = App.el("div", "col mt");
      sw.appendChild(App.switchEl("Dark fade behind text on photos", st.text.scrim, function (v) { st.text.scrim = v; save(); faces = null; draw(); }));
      sw.appendChild(App.switchEl("Italic", st.text.italic, function (v) { st.text.italic = v; save(); faces = null; draw(); }));
      b.appendChild(sw);
      ui.textColor = tf;
    }));

    // 4. perspective
    box.appendChild(App.accordion("Perspective", 4, false, function (b) {
      var c1 = App.el("div"); b.appendChild(c1);
      ui.camSl = App.sliders(c1, [
        { key: "yaw", label: "Turn", min: -180, max: 180, def: 0, unit: "°" },
        { key: "pitch", label: "View from", min: -80, max: 85, def: 16, unit: "°", hint: "0 = straight on, higher = from above" },
        { key: "fov", label: "Lens", min: 10, max: 70, def: 30, unit: "°", hint: "Small = flat, large = strong perspective" },
        { key: "zoom", label: "Zoom", min: 30, max: 250, def: 100, unit: "%" },
        { key: "panX", label: "Move ↔", min: -50, max: 50, def: 0, unit: "%" },
        { key: "panY", label: "Move ↕", min: -50, max: 50, def: 0, unit: "%" }
      ], st.cam, function (k, v, final) { draw(); if (final) save(); });
      b.appendChild(App.el("div", "sep"));
      var c2 = App.el("div"); b.appendChild(c2);
      ui.paramSl = App.sliders(c2, [
        { key: "spacing", label: "Spacing", min: 0, max: 80, def: 14, unit: "%" },
        { key: "radius", label: "Ring size", min: 60, max: 250, def: 100, unit: "%" },
        { key: "spin", label: "Ring spin", min: -180, max: 180, def: 0, unit: "°" },
        { key: "spread", label: "Fan spread", min: 2, max: 40, def: 12, unit: "°" },
        { key: "tilt", label: "Tilt", min: -90, max: 90, def: 0, unit: "°" },
        { key: "tiltZ", label: "Roll", min: -45, max: 45, def: 0, unit: "°" },
        { key: "cols", label: "Grid columns", min: 0, max: 8, def: 0, hint: "0 = automatic" }
      ], st.params, function (k, v, final) { draw(); if (final) save(); });
      var rs = App.el("button", "btn sm mt"); rs.innerHTML = App.icon("history") + "<span>Reset the view</span>";
      rs.addEventListener("click", function () { setLayout(st.layout); });
      b.appendChild(rs);
    }));

    // 5. look
    box.appendChild(App.accordion("Look and light", 5, false, function (b) {
      var th = App.el("div", "chips"); b.appendChild(th);
      Object.keys(THEMES).forEach(function (id) {
        var t = THEMES[id], c = App.el("button", "chip");
        c.innerHTML = '<span class="sw" style="width:12px;height:12px;border-radius:4px;border:0;background:' + t.bg + '"></span><span class="sw" style="width:12px;height:12px;border-radius:4px;border:0;background:' + t.face + '"></span>' + t.name;
        c.addEventListener("click", function () { applyTheme(id); });
        th.appendChild(c);
      });
      var fields = [];
      [["bg", "Background"], ["face", "Card color (empty cards)"], ["edge", "Card edges"]].forEach(function (f) {
        var r = App.el("div", "mt"); r.appendChild(App.el("div", "muted small", f[1])); b.appendChild(r);
        fields.push(App.colorField(r, [], function () { return st.look[f[0]]; }, function (v) { st.look[f[0]] = v; save(); faces = null; draw(); }));
      });
      ui.refreshColors = function () { fields.forEach(function (f) { f.render(); }); if (ui.textColor) ui.textColor.render(); };
      var bgs = App.el("div", "seg mt"); bgs.innerHTML = App.segHTML([["glow", "Soft glow"], ["solid", "Solid"], ["none", "Transparent"]]); b.appendChild(bgs);
      App.seg(bgs, st.look.bgStyle, function (v) { st.look.bgStyle = v; save(); draw(); });
      var sl = App.el("div", "mt"); b.appendChild(sl);
      App.sliders(sl, [
        { key: "radius", label: "Corners", min: 0, max: 60, def: 14, unit: "%" },
        { key: "thickness", label: "Thickness", min: 0, max: 30, def: 6, unit: "%" },
        { key: "border", label: "Border", min: 0, max: 100, def: 0, unit: "%" },
        { key: "gloss", label: "Gloss", min: 0, max: 100, def: 40, unit: "%" },
        { key: "light", label: "Light from", min: -180, max: 180, def: -30, unit: "°" },
        { key: "lightEl", label: "Light height", min: 5, max: 90, def: 55, unit: "°" },
        { key: "lightPower", label: "Light", min: 0, max: 100, def: 70, unit: "%" },
        { key: "shadow", label: "Shadow", min: 0, max: 100, def: 45, unit: "%" },
        { key: "shadowSoft", label: "Softness", min: 0, max: 100, def: 55, unit: "%" }
      ], st.look, function (k, v, final) { if (["radius", "border", "gloss"].indexOf(k) >= 0) faces = null; draw(); if (final) save(); });
    }));

    // 6. export
    box.appendChild(App.accordion("Export size", 6, false, function (b) {
      var sizes = [["2400x1600", "2400 × 1600 (3:2)"], ["1920x1080", "1920 × 1080 (16:9)"], ["1080x1350", "1080 × 1350 (Insta post)"], ["1080x1080", "1080 × 1080 (square)"], ["1080x1920", "1080 × 1920 (story)"], ["3000x2000", "3000 × 2000 (large)"], ["custom", "Custom…"]];
      var cur = st.out.w + "x" + st.out.h, known = sizes.some(function (s) { return s[0] === cur; });
      var sel = App.select(sizes, known ? cur : "custom", function (v) {
        if (v === "custom") { cust.className = "grid2 mt"; return; }
        var p = v.split("x"); st.out.w = +p[0]; st.out.h = +p[1]; save(); cust.className = "grid2 mt hidden"; wi.value = st.out.w; hi.value = st.out.h; draw();
      });
      b.appendChild(sel);
      var cust = App.el("div", "grid2 mt" + (known ? " hidden" : ""));
      var wi = App.el("input", "field"), hi = App.el("input", "field"); wi.value = st.out.w; hi.value = st.out.h;
      [wi, hi].forEach(function (i) { i.addEventListener("change", function () { st.out.w = Math.max(200, Math.min(8000, parseInt(wi.value, 10) || 2400)); st.out.h = Math.max(200, Math.min(8000, parseInt(hi.value, 10) || 1600)); wi.value = st.out.w; hi.value = st.out.h; save(); draw(); }); });
      cust.appendChild(wi); cust.appendChild(hi); b.appendChild(cust);
      b.appendChild(App.el("div", "muted small mt", "Create in Photoshop makes a new document where the background, the shadow, each card and the center object are separate layers, stacked front to back."));
    }));

    $("scGo").addEventListener("click", function () { exportToPhotoshop(false); });
    $("scUpdate").addEventListener("click", function () { exportToPhotoshop(true); });
    $("scPng").addEventListener("click", savePng);
    window.addEventListener("resize", function () { if (App.tab === "showcase") draw(); });
    App.on("tab", function (t) { if (t === "showcase") loadAll(function () { renderCards(); draw(); }); });
    App.showcaseScene = scene; // for tests
    renderCards(); renderPaths();
  });
})();
