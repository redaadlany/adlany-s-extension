// Adlany's Light add-on (no AI, no credits).
// It reads the shape of your object (the selected layer) and builds a soft 3D surface from it,
// then lights that surface like real lights do: the side facing a light gets bright, the other side
// falls into shadow, edges catch rim light. The result goes to Photoshop as a few editable layers.
Adlany.register("adlanys-light", function (root, App, actions) {
  var TAB = "addon-adlanys-light", KEY = "addon.light2", uid = 1;

  // ---------------------------------------------------------------- bridge to host.jsx
  var cep = window.__adobe_cep__, q = [], busyCall = false, hostOk = false;
  function addonDir() { for (var i = 0; i < App.addons.length; i++) if (App.addons[i].id === "adlanys-light") return App.addons[i].dir; return ""; }
  function call(fn, args, cb) { q.push([fn, args, cb]); if (!busyCall) nextCall(); }
  function nextCall() {
    var j = q.shift(); if (!j) { busyCall = false; return; } busyCall = true;
    if (!cep) { setTimeout(function () { j[2] && j[2]({ ok: false, msg: "Open this panel inside Photoshop." }); nextCall(); }, 0); return; }
    function run() {
      cep.evalScript("(function(){try{return ADLLIGHT." + j[0] + "(" + j[1].map(App.jsString).join(",") + ")}catch(e){return 'ERR:'+(e.message||e)}})()", function (res) {
        var out; if (/^ERR:/.test(res)) out = { ok: false, msg: String(res).slice(4) }; else { try { out = JSON.parse(res); } catch (e) { out = { ok: false, msg: String(res) }; } }
        try { j[2] && j[2](out); } finally { nextCall(); }
      });
    }
    if (hostOk) { run(); return; }
    cep.evalScript("typeof ADLLIGHT==='object'&&typeof ADLLIGHT.snapshot==='function'?'object':'no'", function (t) {
      if (t === "object") { hostOk = true; run(); return; }
      var p = (addonDir() + "/host.jsx").replace(/\\/g, "/");
      cep.evalScript("try{$.evalFile(new File(" + App.jsString(p) + "));typeof ADLLIGHT}catch(e){'ERR:'+e.message}", function (t2) { hostOk = t2 === "object"; run(); });
    });
  }

  // ---------------------------------------------------------------- state
  function L(o) { var d = { id: "l" + (uid++), name: "Key", type: "key", x: 0.2, y: 0.25, z: 45, color: "#fff1dc", power: 60, reach: 70, on: true }; for (var k in o) d[k] = o[k]; return d; }
  var PRESETS = {
    soft: { name: "Soft key", shadows: 35, shadowColor: "#2b3245", depth: 55, detail: 35, lights: [L({ name: "Key", x: 0.15, y: 0.2, z: 55, color: "#fff4e6", power: 45, reach: 80 })] },
    golden: { name: "Golden hour", shadows: 40, shadowColor: "#3a2f4d", depth: 60, detail: 35, lights: [L({ name: "Sun", x: 0.08, y: 0.3, z: 30, color: "#ffb067", power: 60, reach: 85 }), L({ name: "Warm rim", type: "rim", x: 0.05, y: 0.25, z: 20, color: "#ffc58a", power: 70, reach: 90 })] },
    studio: { name: "Studio", shadows: 30, shadowColor: "#2d2d33", depth: 55, detail: 40, lights: [L({ name: "Key", x: 0.22, y: 0.18, z: 60, color: "#ffffff", power: 50, reach: 75 }), L({ name: "Fill", x: 0.85, y: 0.4, z: 50, color: "#e6ecff", power: 18, reach: 80 }), L({ name: "Hair light", type: "rim", x: 0.75, y: 0.0, z: 25, color: "#ffffff", power: 45, reach: 90 })] },
    drama: { name: "Dramatic", shadows: 70, shadowColor: "#121218", depth: 70, detail: 45, lights: [L({ name: "Side key", x: 0.02, y: 0.35, z: 20, color: "#fff2df", power: 65, reach: 70 })] },
    neon: { name: "Neon", shadows: 60, shadowColor: "#1a1030", depth: 65, detail: 30, lights: [L({ name: "Pink", x: 0.0, y: 0.45, z: 25, color: "#ff3fb4", power: 55, reach: 75 }), L({ name: "Cyan", x: 1.0, y: 0.45, z: 25, color: "#2ee6ff", power: 55, reach: 75 }), L({ name: "Pink rim", type: "rim", x: 0.0, y: 0.4, z: 15, color: "#ff5cc4", power: 70, reach: 90 }), L({ name: "Cyan rim", type: "rim", x: 1.0, y: 0.4, z: 15, color: "#4cecff", power: 70, reach: 90 })] },
    window: { name: "Window", shadows: 45, shadowColor: "#26303d", depth: 55, detail: 35, lights: [L({ name: "Window", x: 0.0, y: 0.3, z: 45, color: "#f4f7ff", power: 55, reach: 95 })] },
    moon: { name: "Moonlight", shadows: 60, shadowColor: "#0f1730", depth: 60, detail: 35, lights: [L({ name: "Moon", x: 0.85, y: 0.05, z: 40, color: "#9fb9ff", power: 45, reach: 90 }), L({ name: "Cold rim", type: "rim", x: 0.9, y: 0.1, z: 20, color: "#bcd0ff", power: 60, reach: 90 })] }
  };
  function fromPreset(k) { var p = PRESETS[k]; return { preset: k, shadows: p.shadows, shadowColor: p.shadowColor, depth: p.depth, detail: p.detail, lights: p.lights.map(function (l) { var c = L(l); c.id = "l" + (uid++); return c; }), sel: 0 }; }
  var st = App.get(KEY, null);
  if (!st || !st.lights) st = fromPreset("soft");
  st.lights.forEach(function (l) { var n = parseInt(String(l.id).slice(1), 10); if (n >= uid) uid = n + 1; });
  var saveT = null;
  function save() { clearTimeout(saveT); saveT = setTimeout(function () { App.set(KEY, st); }, 300); }
  function cur() { return st.lights[st.sel] || null; }

  // ---------------------------------------------------------------- the photo
  var photo = { w: 1080, h: 1350, comp: null, subj: null, name: "", loaded: false };
  var field = null; // the 3D surface at preview size
  function loadImg(path, cb) {
    if (!path) { cb(null); return; }
    var url = App.dataUrlOf ? App.dataUrlOf(path) : null; if (!url) url = App.fileUrl(path);
    var im = new Image(); im.onload = function () { cb(im); }; im.onerror = function () { cb(null); }; im.src = url;
  }
  function refreshPhoto(cb) {
    var dir = App.tempDir(); if (!dir) { App.toast("Light needs file access (Photoshop 2020+).", "err"); return; }
    ui.status.textContent = "Reading your photo…";
    call("snapshot", [dir.replace(/\\/g, "/"), 1024], function (r) {
      if (!r.ok) { ui.status.textContent = r.msg; return; }
      if (!r.doc) { photo.loaded = false; ui.status.textContent = "Open a photo and select your object layer."; draw(); return; }
      photo.w = r.w; photo.h = r.h; photo.name = r.subject;
      loadImg(r.comp, function (ci) {
        loadImg(r.subj, function (si) {
          photo.comp = ci; photo.subj = si; photo.loaded = !!ci;
          call("deleteFiles", [[r.comp, r.subj].filter(Boolean)], function () { });
          ui.status.textContent = si ? "Object: " + r.subject : "No object layer selected: the light goes on the whole picture. Select a cut-out layer for the best result." + (r.note ? " " + r.note : "");
          field = null; sizeCanvas(); cb && cb();
        });
      });
    });
  }

  // ---------------------------------------------------------------- the light engine
  function boxBlur(src, w, h, r) {
    if (r < 1) return src;
    var tmp = new Float32Array(w * h), out = new Float32Array(w * h), x, y, i, acc, n = r * 2 + 1;
    for (y = 0; y < h; y++) {
      var row = y * w; acc = 0;
      for (i = -r; i <= r; i++) acc += src[row + Math.min(w - 1, Math.max(0, i))];
      for (x = 0; x < w; x++) { tmp[row + x] = acc / n; acc += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)]; }
    }
    for (x = 0; x < w; x++) {
      acc = 0;
      for (i = -r; i <= r; i++) acc += tmp[Math.min(h - 1, Math.max(0, i)) * w + x];
      for (y = 0; y < h; y++) { out[y * w + x] = acc / n; acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]; }
    }
    return out;
  }
  function blur(src, w, h, r) { r = Math.max(1, Math.round(r / 1.7)); return boxBlur(boxBlur(boxBlur(src, w, h, r), w, h, r), w, h, r); }
  // builds alpha, a height map and its normals at size w×h
  function buildField(w, h) {
    var n = w * h, alpha = new Float32Array(n), lum = new Float32Array(n), cv = document.createElement("canvas"), ctx;
    cv.width = w; cv.height = h; ctx = cv.getContext("2d");
    var useSubj = !!photo.subj;
    if (photo.comp) {
      ctx.drawImage(useSubj ? photo.subj : photo.comp, 0, 0, w, h);
      var d = ctx.getImageData(0, 0, w, h).data;
      for (var i = 0; i < n; i++) { var a = useSubj ? d[i * 4 + 3] / 255 : 1; alpha[i] = a; lum[i] = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255; }
    } else {
      // stand-in figure when there is no photo yet
      ctx.fillStyle = "#000"; figure(ctx, w, h); ctx.fill();
      var d2 = ctx.getImageData(0, 0, w, h).data;
      for (var i2 = 0; i2 < n; i2++) { alpha[i2] = d2[i2 * 4 + 3] / 255; lum[i2] = 0.5; }
    }
    var m = Math.min(w, h), depth = st.depth / 100, detail = st.detail / 100;
    // a soft dome: thick in the middle of the object, thin at its edges (several blur sizes mixed)
    var h1 = blur(alpha, w, h, m * 0.02), h2 = blur(alpha, w, h, m * 0.06), h3 = blur(alpha, w, h, m * 0.15);
    var lb = blur(lum, w, h, Math.max(1, m * 0.004)), lb2 = blur(lum, w, h, m * 0.03);
    var H = new Float32Array(n);
    for (var k = 0; k < n; k++) H[k] = (0.3 * h1[k] + 0.4 * h2[k] + 0.3 * h3[k]) * alpha[k] + detail * 0.35 * (lb[k] - lb2[k]) * alpha[k];
    var nx = new Float32Array(n), ny = new Float32Array(n), nz = new Float32Array(n), sc = depth * m * 0.12;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var i3 = y * w + x, xl = x > 0 ? i3 - 1 : i3, xr = x < w - 1 ? i3 + 1 : i3, yu = y > 0 ? i3 - w : i3, yd = y < h - 1 ? i3 + w : i3;
      var gx = (H[xr] - H[xl]) * sc, gy = (H[yd] - H[yu]) * sc, len = Math.sqrt(gx * gx + gy * gy + 1);
      nx[i3] = -gx / len; ny[i3] = -gy / len; nz[i3] = 1 / len;
    }
    return { w: w, h: h, alpha: alpha, nx: nx, ny: ny, nz: nz, key: w + "x" + h + ":" + st.depth + ":" + st.detail + ":" + (photo.comp ? 1 : 0) };
  }
  function getField(w, h) { var k = w + "x" + h + ":" + st.depth + ":" + st.detail + ":" + (photo.comp ? 1 : 0); if (!field || field.key !== k) field = buildField(w, h); return field; }
  // renders the shadow layer and one light map per light into ImageData objects
  function renderMaps(F) {
    var w = F.w, h = F.h, n = w * h, m = Math.min(w, h), lit = new Float32Array(n), maps = [];
    st.lights.forEach(function (l) {
      if (!l.on) return;
      var col = App.rgb(l.color), out = new Uint8ClampedArray(n * 4), lx = l.x * w, ly = l.y * h, lz = Math.max(0.02, l.z / 100) * m * 1.2, R = (0.25 + l.reach / 100 * 1.6) * m, pw = l.power / 100;
      var rim = l.type === "rim", gain = ({ natural: 0.5, bright: 0.55, glow: 0.95 })[st.mode || "natural"] * (rim ? 1.4 : 1);
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var i = y * w + x, a = F.alpha[i]; if (a <= 0.004) continue;
        var dx = lx - x, dy = ly - y, dz = lz, d = Math.sqrt(dx * dx + dy * dy + dz * dz), att = 1 / (1 + (d / R) * (d / R) * 1.5), v;
        if (!rim) {
          var nd = (F.nx[i] * dx + F.ny[i] * dy + F.nz[i] * dz) / d;
          v = Math.max(0, nd); v = v * 0.85 + Math.max(0, nd + 0.25) / 1.25 * 0.15; // a little wrap so the light doesn't cut too hard
        } else {
          var dl = Math.sqrt(dx * dx + dy * dy) || 1, side = (F.nx[i] * dx + F.ny[i] * dy) / dl, edge = 1 - F.nz[i];
          v = Math.max(0, side) * Math.pow(Math.min(1, edge * 2.2), 1.6) * 1.6;
        }
        v = v * att * pw * a;
        if (v <= 0.002) continue;
        lit[i] += v * (rim ? 0.5 : 1);
        var p = i * 4, s = Math.min(1, v * gain);
        out[p] = col.r * s; out[p + 1] = col.g * s; out[p + 2] = col.b * s; out[p + 3] = 255;
      }
      for (var j = 0; j < n; j++) if (!out[j * 4 + 3]) out[j * 4 + 3] = 255; // black = no change for these blend modes
      maps.push({ light: l, data: out });
    });
    // shadow layer: white = untouched, the shadow color where no light reaches
    var sh = new Uint8ClampedArray(n * 4), sc = App.rgb(st.shadowColor), S = st.shadows / 100;
    for (var k = 0; k < n; k++) {
      var t = S * (1 - Math.min(1, lit[k] * 1.6)) * F.alpha[k], p2 = k * 4;
      sh[p2] = 255 + (sc.r - 255) * t; sh[p2 + 1] = 255 + (sc.g - 255) * t; sh[p2 + 2] = 255 + (sc.b - 255) * t; sh[p2 + 3] = 255;
    }
    return { shadow: sh, lights: maps };
  }
  function toCanvas(data, w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; var x = c.getContext("2d"), im = x.createImageData(w, h); im.data.set(data); x.putImageData(im, 0, 0); return c; }
  var BLEND = { natural: "color-dodge", bright: "linear-dodge", glow: "screen" };
  var CANVAS_BLEND = { "color-dodge": "color-dodge", "linear-dodge": "lighter", screen: "screen" };

  // ---------------------------------------------------------------- preview
  var ui = {};
  function figure(ctx, w, h) {
    var cx = w / 2, bw = Math.min(w, h) * 0.36, top = h * 0.36, r = bw / 2;
    ctx.beginPath(); ctx.ellipse ? ctx.ellipse(cx, top - r * 0.5, r * 0.45, r * 0.55, 0, 0, Math.PI * 2) : ctx.arc(cx, top - r * 0.5, r * 0.5, 0, Math.PI * 2);
    ctx.moveTo(cx - r * 1.25, h); ctx.lineTo(cx - r * 1.2, top + r * 0.9); ctx.quadraticCurveTo(cx - r * 1.1, top + r * 0.2, cx, top + r * 0.2); ctx.quadraticCurveTo(cx + r * 1.1, top + r * 0.2, cx + r * 1.2, top + r * 0.9); ctx.lineTo(cx + r * 1.25, h); ctx.closePath();
  }
  function draw() {
    var cv = ui.cv; if (!cv || !cv.width) return;
    var ctx = cv.getContext("2d"), w = cv.width, h = cv.height;
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    // checkerboard + photo (or the stand-in figure)
    ctx.fillStyle = "#2a2a33"; ctx.fillRect(0, 0, w, h);
    if (photo.comp) ctx.drawImage(photo.comp, 0, 0, w, h);
    else { ctx.fillStyle = "#6d6a66"; ctx.fillRect(0, 0, w, h); ctx.fillStyle = "#8f8a84"; figure(ctx, w, h); ctx.fill(); }
    if (ui.before) { handles(ctx, w, h); return; }
    var pw = Math.max(80, Math.round(w / 2)), ph = Math.max(80, Math.round(h / 2)); // engine runs at half size for speed
    var F = getField(pw, ph), M = renderMaps(F);
    ctx.globalCompositeOperation = "multiply"; ctx.drawImage(toCanvas(M.shadow, pw, ph), 0, 0, w, h);
    M.lights.forEach(function (m) { ctx.globalCompositeOperation = CANVAS_BLEND[BLEND[st.mode || "natural"]]; ctx.drawImage(toCanvas(m.data, pw, ph), 0, 0, w, h); });
    ctx.globalCompositeOperation = "source-over";
    handles(ctx, w, h);
  }
  function handles(ctx, w, h) {
    var dpr = window.devicePixelRatio || 1;
    st.lights.forEach(function (l, i) {
      var x = l.x * w, y = l.y * h, r = (i === st.sel ? 9 : 7) * dpr;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = l.color; ctx.fill();
      ctx.lineWidth = 2.5 * dpr; ctx.strokeStyle = i === st.sel ? "#c8f560" : "#ffffff"; ctx.stroke();
      if (l.type === "rim") { ctx.beginPath(); ctx.arc(x, y, r * 0.35, 0, Math.PI * 2); ctx.fillStyle = "#16161d"; ctx.fill(); }
      if (!l.on) { ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.strokeStyle = "#ff7a59"; ctx.stroke(); }
    });
  }
  var drawT = null;
  function redraw() { if (drawT) return; drawT = requestAnimationFrame(function () { drawT = null; draw(); }); }
  function sizeCanvas() {
    var box = ui.wrap.clientWidth || 300, ratio = photo.h / photo.w, maxH = 440, w = box, h = box * ratio;
    if (h > maxH) { h = maxH; w = h / ratio; }
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    ui.cv.width = Math.round(w * dpr); ui.cv.height = Math.round(h * dpr); ui.cv.style.width = Math.round(w) + "px"; ui.cv.style.height = Math.round(h) + "px";
    field = null; draw();
  }

  // ---------------------------------------------------------------- panels
  function renderPresets() {
    ui.presets.innerHTML = "";
    Object.keys(PRESETS).forEach(function (k) {
      var b = App.el("button", "chip" + (st.preset === k ? " on" : ""), PRESETS[k].name);
      b.addEventListener("click", function () { var mode = st.mode; st = fromPreset(k); st.mode = mode; save(); renderAll(); });
      ui.presets.appendChild(b);
    });
  }
  function renderList() {
    var box = ui.list; box.innerHTML = "";
    st.lights.forEach(function (l, i) {
      var r = App.el("div", "lt-row" + (i === st.sel ? " on" : "") + (l.on ? "" : " off"));
      var dot = App.el("span", "lt-dot"); dot.style.background = l.color; r.appendChild(dot);
      r.appendChild(App.el("span", "grow", l.name));
      r.appendChild(App.el("span", "tag", l.type === "rim" ? "rim" : "light"));
      var eye = App.el("button", "btn icon xs"); eye.innerHTML = App.icon(l.on ? "eye-outline" : "eye-off-outline"); eye.title = l.on ? "Hide" : "Show";
      var del = App.el("button", "btn icon xs"); del.innerHTML = App.icon("delete-outline"); del.title = "Remove";
      r.appendChild(eye); r.appendChild(del);
      r.addEventListener("click", function () { st.sel = i; save(); renderList(); renderEdit(); redraw(); });
      eye.addEventListener("click", function (e) { e.stopPropagation(); l.on = !l.on; save(); renderList(); redraw(); });
      del.addEventListener("click", function (e) { e.stopPropagation(); st.lights.splice(i, 1); st.sel = Math.max(0, Math.min(st.sel, st.lights.length - 1)); st.preset = null; save(); renderAll(); });
      box.appendChild(r);
    });
    var add = App.el("button", "btn sm mt"); add.innerHTML = App.icon("plus") + "<span>Add light</span>";
    add.addEventListener("click", function () {
      App.menu(add, [
        { label: "Light (lights the side that faces it)", icon: "plus", fn: function () { st.lights.push(L({ name: "Light " + (st.lights.length + 1), x: 0.8, y: 0.25 })); st.sel = st.lights.length - 1; st.preset = null; save(); renderAll(); } },
        { label: "Rim light (only the edge)", icon: "circle-half-full", fn: function () { st.lights.push(L({ name: "Rim " + (st.lights.length + 1), type: "rim", x: 0.95, y: 0.3, z: 20, color: "#ffffff", power: 65, reach: 90 })); st.sel = st.lights.length - 1; st.preset = null; save(); renderAll(); } }
      ]);
    });
    if (st.lights.length >= 5) add.disabled = true;
    box.appendChild(add);
  }
  function renderEdit() {
    var box = ui.edit; box.innerHTML = "";
    var l = cur(); if (!l) { box.appendChild(App.el("div", "muted", "Add a light or pick a preset.")); return; }
    var t = App.el("div", "box-t"); t.appendChild(App.el("span", "", l.name)); box.appendChild(t);
    var ty = App.el("div", "seg"); ty.innerHTML = App.segHTML([["key", "Light"], ["rim", "Rim light"]]); box.appendChild(ty);
    App.seg(ty, l.type, function (v) { l.type = v; st.preset = null; save(); renderList(); redraw(); });
    var cf = App.el("div", "mt"); box.appendChild(cf);
    App.colorField(cf, ["#fff4e6", "#ffffff", "#ffb067", "#9fb9ff", "#ff3fb4", "#2ee6ff", "#c8f560", "#ff7a59"], function () { return l.color; }, function (v) { l.color = v; st.preset = null; save(); renderList(); redraw(); });
    var sl = App.el("div", "mt"); box.appendChild(sl);
    App.sliders(sl, [
      { key: "power", label: "Strength", min: 1, max: 100, def: 60, unit: "%" },
      { key: "reach", label: "Reach", min: 1, max: 100, def: 70, unit: "%", hint: "How far the light carries" },
      { key: "z", label: "Height", min: 1, max: 100, def: 45, unit: "%", hint: "Low = the light skims the object from the side, high = it faces the object" }
    ], l, function (k, v, fin) { st.preset = null; redraw(); if (fin) save(); });
  }
  function renderAll() { renderPresets(); renderList(); renderEdit(); ui.sceneRefresh && ui.sceneRefresh(); seg(ui.mode, st.mode || "natural"); redraw(); }
  function seg(el, v) { var bs = el.querySelectorAll("button"); for (var i = 0; i < bs.length; i++) bs[i].className = bs[i].getAttribute("data-v") === v ? "on" : ""; }

  // ---------------------------------------------------------------- send to Photoshop
  function apply(update) {
    if (!photo.loaded) { refreshPhoto(function () { apply(update); }); return; }
    function go(replaceId) {
      var dir = App.tempDir(); if (!dir) return;
      App.busy("Lighting your photo…");
      setTimeout(function () {
        var files = [], layers = [], stamp = Date.now();
        try {
          var k = Math.min(1, 1600 / Math.max(photo.w, photo.h)), w = Math.max(16, Math.round(photo.w * k)), h = Math.max(16, Math.round(photo.h * k));
          var F = buildField(w, h); field = null;
          var M = renderMaps(F);
          function out(tag, data) { var p = App.joinPath(dir, "adl_light_" + stamp + "_" + tag + ".png"); if (!App.writeBase64(p, toCanvas(data, w, h).toDataURL("image/png").split(",")[1])) throw new Error("Could not write a temporary file."); files.push(p); return p; }
          if (st.shadows > 0) layers.push({ png: out("shadow", M.shadow), blend: "multiply", opacity: 100, name: "Shadows" });
          M.lights.forEach(function (m, i) { layers.push({ png: out("l" + i, m.data), blend: BLEND[st.mode || "natural"], opacity: 100, name: (m.light.type === "rim" ? "Rim · " : "Light · ") + m.light.name }); });
        } catch (e) { App.busy(false); App.toast(e.message, "err"); return; }
        call("apply", [{ name: "Adlany's Light", replaceId: replaceId || null, layers: layers }], function (r) {
          App.busy(false);
          call("deleteFiles", [files], function () { });
          if (!r.ok) { App.toast(r.msg, "err"); return; }
          App.toast((update ? "Updated" : "Done") + ": each light is its own layer in “" + r.name + "”" + (r.masked ? "" : " (no object layer, so it covers the whole picture)"), "ok");
        });
      }, 30);
    }
    if (!update) { go(null); return; }
    call("findGroup", ["Adlany's Light"], function (f) {
      if (!f.ok || !f.found) { App.toast("Select the Adlany's Light group first (or press Apply light).", "err"); return; }
      go(f.id);
    });
  }

  // ---------------------------------------------------------------- build the tab
  (function () {
    var split = App.el("div", "split"), pa = App.el("div", "pa"), pb = App.el("div", "pb");
    split.appendChild(pa); split.appendChild(pb); root.appendChild(split);
    var top = App.el("div", "row");
    ui.status = App.el("div", "muted small grow", "Select your object layer, then Refresh.");
    var rf = App.el("button", "btn sm"); rf.innerHTML = App.icon("refresh") + "<span>Refresh</span>"; rf.title = "Read the photo again from Photoshop";
    top.appendChild(ui.status); top.appendChild(rf); pa.appendChild(top);
    ui.wrap = App.el("div", "lt-prev"); ui.cv = document.createElement("canvas"); ui.wrap.appendChild(ui.cv); pa.appendChild(ui.wrap);
    pa.appendChild(App.el("div", "hint", "Drag a light to move it. Hold the eye button to see the photo before."));
    ui.presets = App.el("div", "chips"); pa.appendChild(ui.presets);

    var lb = App.el("div", "box"); lb.appendChild(App.el("div", "box-t", "Lights")); ui.list = App.el("div", ""); lb.appendChild(ui.list); pb.appendChild(lb);
    ui.edit = App.el("div", "box"); pb.appendChild(ui.edit);
    var gb = App.el("div", "box"); pb.appendChild(gb);
    gb.appendChild(App.el("div", "box-t", "Look"));
    ui.mode = App.el("div", "seg"); ui.mode.innerHTML = App.segHTML([["natural", "Natural"], ["bright", "Bright"], ["glow", "Glow"]]); gb.appendChild(ui.mode);
    App.seg(ui.mode, st.mode || "natural", function (v) { st.mode = v; save(); redraw(); });
    var gs = App.el("div", "mt"); gb.appendChild(gs);
    ui.sceneRefresh = function () { try { gs.innerHTML = ""; App.sliders(gs, [
      { key: "shadows", label: "Shadows", min: 0, max: 90, def: 35, unit: "%" },
      { key: "depth", label: "Roundness", min: 0, max: 100, def: 55, unit: "%" },
      { key: "detail", label: "Detail", min: 0, max: 100, def: 35, unit: "%" }], st, function (k, v, fin) { st.preset = null; redraw(); if (fin) { save(); renderPresets(); } }); } catch (e) { } };
    var scf = App.el("div", "mt"); gb.appendChild(scf); scf.appendChild(App.el("div", "muted small", "Shadow color"));
    var scf2 = App.el("div", ""); scf.appendChild(scf2);
    App.colorField(scf2, ["#2b3245", "#121218", "#3a2f4d", "#0f1730", "#3b2a22", "#1a1030"], function () { return st.shadowColor; }, function (v) { st.shadowColor = v; save(); redraw(); });
    gb.appendChild(App.el("div", "muted small mt", "Goes into one group, “Adlany's Light”, above your object, masked to its shape. Each light is its own layer: lower its opacity or hide it any time."));

    // eye button: hold to see the photo without light
    var eye = App.el("button", "btn icon"); eye.innerHTML = App.icon("eye-outline"); eye.title = "Hold to see the photo before";
    eye.addEventListener("mousedown", function () { ui.before = true; draw(); });
    document.addEventListener("mouseup", function () { if (ui.before) { ui.before = false; draw(); } });
    var up = App.el("button", "btn", "Update group"); up.title = "Rebuild the selected Adlany's Light group";
    var go = App.el("button", "btn primary grow"); go.innerHTML = App.icon("white-balance-sunny") + "<span>Apply light</span>";
    actions.appendChild(eye); actions.appendChild(up); actions.appendChild(go);
    go.addEventListener("click", function () { apply(false); });
    up.addEventListener("click", function () { apply(true); });
    rf.addEventListener("click", function () { refreshPhoto(); });

    var drag = -1;
    function pos(e) { var r = ui.cv.getBoundingClientRect(); return { x: Math.max(-0.05, Math.min(1.05, (e.clientX - r.left) / r.width)), y: Math.max(-0.05, Math.min(1.05, (e.clientY - r.top) / r.height)) }; }
    ui.cv.addEventListener("mousedown", function (e) {
      var p = pos(e), best = -1, bd = 1e9, r = ui.cv.getBoundingClientRect();
      st.lights.forEach(function (l, i) { var dx = (l.x - p.x) * r.width, dy = (l.y - p.y) * r.height, dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = i; } });
      if (best < 0) return;
      if (bd > 24 * 24) best = st.lights[st.sel] ? st.sel : best;
      drag = best; if (st.sel !== best) { st.sel = best; renderList(); renderEdit(); }
      st.lights[drag].x = p.x; st.lights[drag].y = p.y; redraw();
    });
    document.addEventListener("mousemove", function (e) { if (drag < 0) return; var p = pos(e); st.lights[drag].x = p.x; st.lights[drag].y = p.y; redraw(); });
    document.addEventListener("mouseup", function () { if (drag >= 0) { drag = -1; st.preset = null; save(); renderPresets(); } });
    window.addEventListener("resize", function () { if (App.tab === TAB) sizeCanvas(); });
    App.on("tab", function (t) { if (t === TAB) { sizeCanvas(); refreshPhoto(); } });
    renderAll(); setTimeout(sizeCanvas, 0);
  })();
});
