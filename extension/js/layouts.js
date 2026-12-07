// Adlany's — Layouts tab: brand layouts for social posts, built as real editable layers.
(function () {
  var $ = App.$;
  var THEMES = [
    ["Forest", "#0f3b3a", "#f3f1ea", "#c8f560"], ["Graphite", "#16161d", "#f3f1ea", "#ff7a59"], ["Sand", "#f3ede2", "#2b2118", "#c98a2b"],
    ["Ocean", "#0b2540", "#eaf6ff", "#60c1e5"], ["Blush", "#fbeae6", "#3a1f24", "#e4576e"], ["Paper", "#ffffff", "#141414", "#141414"]
  ];
  var SIZES = [["doc", "Current document size"], ["1080x1350", "Instagram post 1080 × 1350"], ["1080x1080", "Square 1080 × 1080"], ["1080x1920", "Story / Reel 1080 × 1920"], ["1920x1080", "Landscape 1920 × 1080"], ["1200x1500", "LinkedIn 1200 × 1500"]];
  var DEF = {
    tpl: "corners", brand: "Brand name", tagline: "Space for inspiration", year: "EST. 2026", phone: "+20 100 000 0000", handle: "@yourbrand", website: "yourbrand.com",
    bg: "#0f3b3a", text: "#f3f1ea", accent: "#c8f560", fontHead: "Arial-BoldMT", fontHeadFam: "Arial", fontBody: "ArialMT", fontBodyFam: "Arial",
    slide: 1, total: 5, pageFmt: "01 / 05", showPage: true, showContent: true, sizeKey: "1080x1350", replace: true, scale: 100
  };
  var st = App.get("layouts", null) || App.clone(DEF);
  for (var k in DEF) if (!st.hasOwnProperty(k)) st[k] = DEF[k];
  var fonts = null, previewSize = { w: 1080, h: 1350 }, ui = {};
  function save() { App.set("layouts", st); }

  // ---------------------------------------------------------------- geometry -> Photoshop subpaths (pixels)
  function rectPts(x, y, w, h) { return [[x, y, x, y, x, y], [x + w, y, x + w, y, x + w, y], [x + w, y + h, x + w, y + h, x + w, y + h], [x, y + h, x, y + h, x, y + h]]; }
  function rrectPts(x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2)); if (r < 0.5) return rectPts(x, y, w, h);
    var k = 0.5523 * r;
    return [
      [x + r, y, x + r - k, y, x + r, y], [x + w - r, y, x + w - r, y, x + w - r + k, y],
      [x + w, y + r, x + w, y + r - k, x + w, y + r], [x + w, y + h - r, x + w, y + h - r, x + w, y + h - r + k],
      [x + w - r, y + h, x + w - r + k, y + h, x + w - r, y + h], [x + r, y + h, x + r, y + h, x + r - k, y + h],
      [x, y + h - r, x, y + h - r + k, x, y + h - r], [x, y + r, x, y + r, x, y + r - k]
    ];
  }
  function circlePts(cx, cy, r) { var k = 0.5523 * r; return [[cx, cy - r, cx - k, cy - r, cx + k, cy - r], [cx + r, cy, cx + r, cy - k, cx + r, cy + k], [cx, cy + r, cx + k, cy + r, cx - k, cy + r], [cx - r, cy, cx - r, cy + k, cx - r, cy - k]]; }
  function polyPts(list) { return list.map(function (p) { return [p[0], p[1], p[0], p[1], p[0], p[1]]; }); }

  // ---------------------------------------------------------------- the 12 layouts
  // Each returns elements: {k:"shape", name, group, color, subs, opacity} | {k:"text", name, group, text, x, y, size, align, font, color, caps, tracking, opacity}
  function make(tplId, W, H, d) {
    var u = Math.min(W, H) / 1080 * (d.scale / 100), m = Math.round(Math.min(W, H) * 0.065), els = [];
    var muted = App.mix(d.text, d.bg, 0.45), soft = App.mix(d.bg, d.text, 0.08);
    function T(name, group, text, x, y, size, align, o) {
      if (!text) return; o = o || {};
      els.push({ k: "text", name: name, group: group, text: text, x: Math.round(x), y: Math.round(y), size: Math.round(size * u), align: align || "left",
        font: o.head ? d.fontHead : d.fontBody, family: o.head ? d.fontHeadFam : d.fontBodyFam, bold: !!o.head, color: o.color || d.text, caps: !!o.caps, tracking: o.tracking || 0, opacity: o.opacity });
    }
    function S(name, group, color, subs, opacity) { els.push({ k: "shape", name: name, group: group, color: color, subs: subs, opacity: opacity }); }
    function brand(x, y, align, size, o) { T("Brand name", "Brand", d.brand, x, y, size || 46, align, Object.assign({ head: true }, o || {})); }
    function tagline(x, y, align, o) { T("Tagline", "Brand", d.tagline, x, y, 22, align, Object.assign({ color: muted }, o || {})); }
    function year(x, y, align, o) { T("Year", "Edition", d.year, x, y, 22, align, Object.assign({ head: true, color: d.accent, tracking: 80 }, o || {})); }
    function phone(x, y, align) { T("Phone", "Contact", d.phone, x, y, 22, align); }
    function handle(x, y, align, o) { T("Handle", "Contact", d.handle, x, y, 20, align, Object.assign({ color: muted }, o || {})); }
    function web(x, y, align, o) { T("Website", "Contact", d.website, x, y, 20, align, Object.assign({ color: muted }, o || {})); }
    function page(x, y, align, o) { if (d.showPage) T("Page number", "Pagination", pageText(d), x, y, 30, align, Object.assign({ head: true, color: d.accent }, o || {})); }
    function content(cx, cy) { if (d.showContent) T("Your design here", "Content", "Your design here", cx, cy, 40, "center", { color: muted, opacity: 60 }); }
    var L = m, R = W - m, Tp = m, B = H - m, CX = W / 2, CY = H / 2, th = Math.max(2, Math.round(3 * u));

    switch (tplId) {
      case "corners":
        var len = Math.round(70 * u), ins = Math.round(m * 0.55);
        [[ins, ins, 1, 1], [W - ins, ins, -1, 1], [ins, H - ins, 1, -1], [W - ins, H - ins, -1, -1]].forEach(function (c) {
          var x = c[0], y = c[1], sx = c[2], sy = c[3];
          S("Accent", "Accents", d.accent, [{ op: "add", pts: polyPts([[x, y], [x + sx * len, y], [x + sx * len, y + sy * th], [x + sx * th, y + sy * th], [x + sx * th, y + sy * len], [x, y + sy * len]].map(function (p) { return p; })) }]);
        });
        brand(L, Tp + 46 * u, "left"); tagline(L, Tp + 82 * u, "left");
        year(R, Tp + 40 * u, "right");
        phone(L, B - 34 * u, "left"); handle(L, B - 4 * u, "left");
        page(R, B - 4 * u, "right"); content(CX, CY);
        break;
      case "frame":
        var fi = Math.round(m * 0.6);
        S("Accent", "Accents", d.accent, [{ op: "add", pts: rectPts(fi, fi, W - 2 * fi, H - 2 * fi) }, { op: "sub", pts: rectPts(fi + th, fi + th, W - 2 * fi - 2 * th, H - 2 * fi - 2 * th) }]);
        brand(CX, Tp + 60 * u, "center", 50); year(CX, Tp + 96 * u, "center");
        handle(L + 10 * u, B - 14 * u, "left"); web(R - 10 * u, B - 14 * u, "right");
        page(CX, B - 14 * u, "center"); content(CX, CY);
        break;
      case "magazine":
        brand(L, Tp + 92 * u, "left", 104, { caps: true, tracking: -20 });
        S("Rule", "Accents", d.text, [{ op: "add", pts: rectPts(L, Tp + 118 * u, W - 2 * m, th) }]);
        tagline(L, Tp + 154 * u, "left"); year(R, Tp + 154 * u, "right");
        S("Rule", "Accents", d.text, [{ op: "add", pts: rectPts(L, B - 66 * u, W - 2 * m, th) }]);
        handle(L, B - 22 * u, "left"); web(CX, B - 22 * u, "center"); page(R, B - 22 * u, "right");
        content(CX, CY + 40 * u);
        break;
      case "minimal":
        brand(L, B - 10 * u, "left", 30); handle(R, Tp + 20 * u, "right");
        page(R, B - 10 * u, "right", { color: muted }); content(CX, CY);
        break;
      case "split":
        var band = Math.round(H * 0.16);
        S("Accent", "Accents", d.accent, [{ op: "add", pts: rectPts(0, H - band, W, band) }]);
        var ink = App.isLight(d.accent) ? "#141414" : "#ffffff";
        brand(L, Tp + 50 * u, "left", 52); tagline(L, Tp + 86 * u, "left"); year(R, Tp + 44 * u, "right");
        T("Phone", "Contact", d.phone, L, H - band / 2 + 4 * u, 24, "left", { color: ink });
        T("Handle", "Contact", d.handle, L, H - band / 2 + 34 * u, 20, "left", { color: ink, opacity: 80 });
        if (d.showPage) T("Page number", "Pagination", pageText(d), R, H - band / 2 + 16 * u, 34, "right", { head: true, color: ink });
        content(CX, (H - band) / 2 + 30 * u);
        break;
      case "bold":
        var bar = Math.round(150 * u);
        S("Accent", "Accents", d.accent, [{ op: "add", pts: rectPts(0, 0, W, bar) }]);
        var ink2 = App.isLight(d.accent) ? "#141414" : "#ffffff";
        brand(L, bar / 2 + 18 * u, "left", 54, { color: ink2 }); T("Year", "Edition", d.year, R, bar / 2 + 10 * u, 22, "right", { head: true, color: ink2, tracking: 80 });
        var pr = Math.round(46 * u);
        if (d.showPage) { S("Accent", "Pagination", d.accent, [{ op: "add", pts: circlePts(R - pr, B - pr, pr) }]); T("Page number", "Pagination", String(d.slide), R - pr, B - pr + 13 * u, 36, "center", { head: true, color: ink2 }); }
        handle(L, B - 20 * u, "left"); content(CX, CY + bar / 2);
        break;
      case "ribbon":
        var rw = Math.round(22 * u);
        S("Accent", "Accents", d.accent, [{ op: "add", pts: rectPts(0, 0, rw, H) }]);
        var L2 = L + rw;
        brand(L2, Tp + 50 * u, "left", 48); tagline(L2, Tp + 86 * u, "left");
        phone(L2, B - 34 * u, "left"); handle(L2, B - 4 * u, "left"); year(R, Tp + 44 * u, "right"); page(R, B - 4 * u, "right");
        content(CX + rw / 2, CY);
        break;
      case "dots":
        brand(CX, Tp + 56 * u, "center", 46); tagline(CX, Tp + 92 * u, "center");
        if (d.showPage) {
          var n = Math.max(1, Math.min(20, d.total)), r = Math.round(7 * u), gap = Math.round(26 * u), x0 = CX - (n - 1) * gap / 2;
          for (var i = 0; i < n; i++) S(i + 1 === d.slide ? "Page dot (current)" : "Page dot", "Pagination", i + 1 === d.slide ? d.accent : muted, [{ op: "add", pts: circlePts(x0 + i * gap, B - 20 * u, i + 1 === d.slide ? r * 1.35 : r) }]);
        }
        handle(L, B - 60 * u, "left"); web(R, B - 60 * u, "right"); content(CX, CY);
        break;
      case "badge":
        var br = Math.round(78 * u), bx = R - br, by = Tp + br;
        S("Accent", "Edition", d.accent, [{ op: "add", pts: circlePts(bx, by, br) }]);
        T("Year", "Edition", d.year, bx, by + 8 * u, 22, "center", { head: true, color: App.isLight(d.accent) ? "#141414" : "#ffffff", tracking: 40 });
        brand(L, Tp + 56 * u, "left", 50); tagline(L, Tp + 92 * u, "left");
        handle(CX, B - 12 * u, "center"); page(L, B - 12 * u, "left"); content(CX, CY);
        break;
      case "editorial":
        var hy = Tp + 70 * u, fy = B - 64 * u;
        S("Rule", "Accents", muted, [{ op: "add", pts: rectPts(L, hy, W - 2 * m, Math.max(1, th - 1)) }]);
        S("Rule", "Accents", muted, [{ op: "add", pts: rectPts(L, fy, W - 2 * m, Math.max(1, th - 1)) }]);
        brand(L, hy - 20 * u, "left", 40); T("Tagline", "Brand", d.tagline, R, hy - 22 * u, 20, "right", { color: muted });
        phone(L, B - 14 * u, "left"); handle(CX, B - 14 * u, "center"); page(R, B - 14 * u, "right");
        content(CX, CY);
        break;
      case "card":
        var ci = Math.round(Math.min(W, H) * 0.09), top = ci + 90 * u, bottom = H - ci - 60 * u;
        S("Content card", "Content", soft, [{ op: "add", pts: rrectPts(ci, top, W - 2 * ci, bottom - top, 28 * u) }]);
        brand(ci, top - 34 * u, "left", 44); year(W - ci, top - 34 * u, "right");
        handle(ci, H - ci - 14 * u, "left"); page(W - ci, H - ci - 14 * u, "right");
        content(CX, (top + bottom) / 2 + 14 * u);
        break;
      case "underline":
        brand(L, Tp + 60 * u, "left", 58);
        S("Accent", "Accents", d.accent, [{ op: "add", pts: rectPts(L, Tp + 82 * u, 120 * u, 8 * u) }]);
        tagline(L, Tp + 124 * u, "left");
        if (d.showPage) {
          T("Page number", "Pagination", App.pad2(d.slide), R - 66 * u, B - 6 * u, 120, "right", { head: true, color: d.accent });
          T("Page total", "Pagination", "/" + App.pad2(d.total), R, B - 14 * u, 30, "right", { color: muted });
        }
        phone(L, B - 34 * u, "left"); handle(L, B - 4 * u, "left"); content(CX, CY);
        break;
    }
    return { groups: ["Content", "Accents", "Brand", "Edition", "Contact", "Pagination"], elements: [{ k: "bg", color: d.bg, name: "Background color" }].concat(els) };
  }
  var TPLS = [["corners", "Open corners"], ["frame", "Frame"], ["magazine", "Magazine"], ["minimal", "Minimal"], ["split", "Split band"], ["bold", "Bold bar"],
    ["ribbon", "Side ribbon"], ["dots", "Pager dots"], ["badge", "Badge"], ["editorial", "Editorial"], ["card", "Inner card"], ["underline", "Big number"]];
  function pageText(d) {
    var a = App.pad2(d.slide), b = App.pad2(d.total);
    return { "01 / 05": a + " / " + b, "1/5": d.slide + "/" + d.total, "01 — 05": a + " — " + b, "01": a }[d.pageFmt] || (a + " / " + b);
  }

  // ---------------------------------------------------------------- preview (SVG, same geometry as Photoshop)
  function subsToD(subs) {
    return subs.map(function (s) {
      var p = s.pts, d = "M" + p[0][0] + " " + p[0][1];
      for (var i = 1; i <= p.length; i++) { var a = p[i - 1], b = p[i % p.length]; d += "C" + a[4] + " " + a[5] + " " + b[2] + " " + b[3] + " " + b[0] + " " + b[1]; }
      return d + "Z";
    }).join("");
  }
  function esc(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function svgOf(tplId, W, H, d, small) {
    var spec = make(tplId, W, H, d), out = '<svg viewBox="0 0 ' + W + " " + H + '" xmlns="http://www.w3.org/2000/svg">';
    spec.elements.forEach(function (e) {
      if (e.k === "bg") out += '<rect width="' + W + '" height="' + H + '" fill="' + e.color + '"/>';
      else if (e.k === "shape") out += '<path fill-rule="evenodd" d="' + subsToD(e.subs) + '" fill="' + e.color + '"' + (e.opacity !== undefined ? ' opacity="' + e.opacity / 100 + '"' : "") + "/>";
      else if (e.k === "text") {
        if (small && e.name === "Your design here") return;
        var anchor = e.align === "center" ? "middle" : e.align === "right" ? "end" : "start";
        out += '<text x="' + e.x + '" y="' + e.y + '" font-size="' + e.size + '" fill="' + e.color + '" text-anchor="' + anchor + '" font-family="' + esc(e.family || "Arial") + ', Arial, sans-serif" font-weight="' + (e.bold ? 700 : 400) + '"' +
          (e.tracking ? ' letter-spacing="' + (e.tracking / 1000 * e.size) + '"' : "") + (e.opacity !== undefined ? ' opacity="' + e.opacity / 100 + '"' : "") + (App.hasArabic(e.text) ? ' direction="rtl" unicode-bidi="plaintext"' : "") + ">" + esc(e.caps ? String(e.text).toUpperCase() : e.text) + "</text>";
      }
    });
    if (!small) {
      var m = Math.round(Math.min(W, H) * 0.065);
      out += '<rect x="' + m + '" y="' + m + '" width="' + (W - 2 * m) + '" height="' + (H - 2 * m) + '" fill="none" stroke="' + App.mix(d.text, d.bg, 0.6) + '" stroke-dasharray="10 8" stroke-width="2" opacity=".35"/>';
    }
    return out + "</svg>";
  }
  function renderPreview() {
    var W = previewSize.w, H = previewSize.h;
    ui.preview.innerHTML = svgOf(st.tpl, W, H, st);
    $("ltMeta").textContent = TPLS.filter(function (t) { return t[0] === st.tpl; })[0][1] + " · " + W + " × " + H + " · slide " + st.slide + "/" + st.total;
  }
  function renderThumbs() {
    ui.grid.innerHTML = "";
    TPLS.forEach(function (t) {
      var c = App.el("div", "lt" + (st.tpl === t[0] ? " on" : ""));
      c.innerHTML = svgOf(t[0], 1080, 1350, Object.assign({}, st, { scale: 100 }), true);
      c.appendChild(App.el("div", "n", t[1]));
      c.addEventListener("click", function () { st.tpl = t[0]; save(); renderThumbs(); renderPreview(); });
      ui.grid.appendChild(c);
    });
  }
  function refresh() { save(); renderPreview(); renderThumbs(); }

  // ---------------------------------------------------------------- Photoshop
  function sizeFromKey(cb) {
    if (st.sizeKey !== "doc") { var p = st.sizeKey.split("x"); cb({ w: +p[0], h: +p[1] }); return; }
    App.call("docInfo", [], function (d) { cb(d.ok && d.doc ? { w: d.w, h: d.h, res: d.res } : null); });
  }
  function slideData(i) { return Object.assign({}, st, { slide: i }); }
  function applyCurrent() {
    App.call("docInfo", [], function (d) {
      if (!d.ok) { App.toast(d.msg, "err"); return; }
      if (!d.doc) { App.toast("Open a document first, or use “Create carousel”.", "err"); return; }
      var spec = make(st.tpl, d.w, d.h, st);
      App.busy("Building the layout…");
      App.call("buildLayout", [Object.assign(spec, { replace: st.replace, tag: App.pad2(st.slide) + "/" + App.pad2(st.total) })], function (r) {
        App.busy(false);
        if (!r.ok) { App.toast(r.msg, "err"); return; }
        App.toast("Layout applied — every part is an editable layer", "ok");
      });
    });
  }
  function createCarousel() {
    sizeFromKey(function (sz) {
      if (!sz) { App.toast("Open a document, or choose a size for the slides.", "err"); return; }
      var n = Math.max(1, Math.min(20, st.total)), i = 0;
      App.busy("Creating slide 1 of " + n + "…");
      (function nextSlide() {
        if (i >= n) { App.busy(false); App.toast(n + " slides created — one document each", "ok"); return; }
        i++;
        App.busy("Creating slide " + i + " of " + n + "…");
        var spec = make(st.tpl, sz.w, sz.h, slideData(i));
        spec.newDoc = { w: sz.w, h: sz.h, res: sz.res || 72, name: (st.brand || "Slide").replace(/[\\\/:*?"<>|]+/g, "-") + " – " + App.pad2(i) };
        spec.replace = false; spec.tag = App.pad2(i) + "/" + App.pad2(n);
        App.call("buildLayout", [spec], function (r) { if (!r.ok) { App.busy(false); App.toast(r.msg, "err"); return; } nextSlide(); });
      })();
    });
  }
  function updateAll() {
    var texts = { "Brand name": st.brand, "Tagline": st.tagline, "Year": st.year, "Phone": st.phone, "Handle": st.handle, "Website": st.website };
    App.busy("Updating every open slide…");
    App.call("updateLayouts", [{ texts: texts, colors: { "Background color": st.bg, "Accent": st.accent } }], function (r) {
      App.busy(false);
      if (!r.ok) { App.toast(r.msg, "err"); return; }
      App.toast(r.docs ? "Updated " + r.docs + " document" + (r.docs > 1 ? "s" : "") : "No open document has an Adlany's layout.", r.docs ? "ok" : "info");
    });
  }

  // ---------------------------------------------------------------- fonts
  function loadFonts(cb) {
    if (fonts || !App.inHost) { cb && cb(); return; }
    App.call("listFonts", [], function (r) {
      if (!r.ok || !r.fonts) return;
      fonts = r.fonts;
      var dl = $("ltFontList") || document.body.appendChild(Object.assign(App.el("datalist"), { id: "ltFontList" }));
      dl.innerHTML = "";
      fonts.forEach(function (f) { var o = App.el("option"); o.value = f[1] + " – " + f[2]; dl.appendChild(o); });
      cb && cb();
    });
  }
  function fontInput(label, psKey, famKey) {
    var wrap = App.el("div", "col");
    wrap.appendChild(App.el("span", "muted small", label));
    var inp = App.el("input", "field"); inp.setAttribute("list", "ltFontList"); inp.spellcheck = false;
    inp.value = st[famKey] + (st[psKey] ? "" : ""); inp.placeholder = "Search your fonts";
    function show() { var f = fonts && fonts.filter(function (x) { return x[0] === st[psKey]; })[0]; inp.value = f ? f[1] + " – " + f[2] : st[famKey]; }
    inp.addEventListener("focus", function () { loadFonts(); });
    inp.addEventListener("change", function () {
      var v = inp.value.trim(), f = fonts && fonts.filter(function (x) { return x[1] + " – " + x[2] === v || x[0] === v; })[0];
      if (f) { st[psKey] = f[0]; st[famKey] = f[1]; refresh(); } else App.toast("Pick a font from the list.", "info");
      show();
    });
    wrap.appendChild(inp); wrap.show = show;
    return wrap;
  }

  // ---------------------------------------------------------------- build UI
  App.onReady(function () {
    var root = $("ltScroll"), split = App.el("div", "split"), pa = App.el("div", "pa"), box = App.el("div", "pb");
    split.appendChild(pa); split.appendChild(box); root.appendChild(split);
    ui.preview = App.el("div", "preview"); ui.preview.style.background = "#000"; pa.appendChild(ui.preview);
    ui.grid = App.el("div", "lt-grid");
    box.appendChild(App.accordion("Layout", 1, true, function (b) { b.appendChild(ui.grid); }));

    box.appendChild(App.accordion("Brand identity", 2, true, function (b) {
      var g = App.el("div", "grid2");
      [["brand", "Brand name", true], ["tagline", "Tagline", true], ["year", "Year / edition"], ["phone", "Phone"], ["handle", "@handle"], ["website", "Website"]].forEach(function (f) {
        var c = App.el("div", "col" + (f[2] ? " full" : ""));
        c.appendChild(App.el("span", "muted small", f[1]));
        var i = App.el("input", "field"); i.value = st[f[0]]; i.spellcheck = false; i.dir = "auto";
        i.addEventListener("input", function () { st[f[0]] = i.value; save(); renderPreview(); });
        i.addEventListener("change", refresh);
        c.appendChild(i); g.appendChild(c);
      });
      b.appendChild(g);
      b.appendChild(App.el("div", "muted small mt", "Leave a field empty to hide it."));
    }));

    box.appendChild(App.accordion("Colors and fonts", 3, false, function (b) {
      var th = App.el("div", "chips"); b.appendChild(th);
      THEMES.forEach(function (t) {
        var c = App.el("button", "chip"); c.innerHTML = '<span class="sw" style="width:12px;height:12px;border-radius:4px;border:0;background:' + t[1] + '"></span><span class="sw" style="width:12px;height:12px;border-radius:4px;border:0;background:' + t[3] + '"></span>' + t[0];
        c.addEventListener("click", function () { st.bg = t[1]; st.text = t[2]; st.accent = t[3]; refresh(); fields.forEach(function (f) { f.render(); }); });
        th.appendChild(c);
      });
      var fields = [];
      [["bg", "Background"], ["text", "Text"], ["accent", "Accent"]].forEach(function (f) {
        var r = App.el("div", "mt"); r.appendChild(App.el("div", "muted small", f[1])); b.appendChild(r);
        fields.push(App.colorField(r, [], function () { return st[f[0]]; }, function (v) { st[f[0]] = v; refresh(); }));
      });
      var f1 = fontInput("Heading font", "fontHead", "fontHeadFam"), f2 = fontInput("Body font", "fontBody", "fontBodyFam");
      f1.className += " mt"; f2.className += " mt"; b.appendChild(f1); b.appendChild(f2);
      var scl = App.el("div", "mt"); b.appendChild(scl);
      App.sliders(scl, [{ key: "scale", label: "Text size", min: 60, max: 160, def: 100, unit: "%" }], st, function (k, v, final) { renderPreview(); if (final) refresh(); });
      App.on("tab", function (t) { if (t === "layouts") loadFonts(function () { f1.show(); f2.show(); }); });
    }));

    box.appendChild(App.accordion("Carousel and page numbers", 4, true, function (b) {
      var r1 = App.el("div", "row");
      r1.appendChild(App.el("span", "grow muted", "This document is slide"));
      var s1 = App.el("div", "stepper"); r1.appendChild(s1);
      var r2 = App.el("div", "row");
      r2.appendChild(App.el("span", "grow muted", "Slides in the carousel"));
      var s2 = App.el("div", "stepper"); r2.appendChild(s2);
      function stepper(el, keyName, min, maxFn) {
        var minus = App.el("button", "btn sm icon"); minus.innerHTML = App.icon("minus");
        var val = App.el("b"), plus = App.el("button", "btn sm icon"); plus.innerHTML = App.icon("plus");
        function show() { val.textContent = st[keyName]; }
        minus.addEventListener("click", function () { st[keyName] = Math.max(min, st[keyName] - 1); fix(); });
        plus.addEventListener("click", function () { st[keyName] = Math.min(maxFn(), st[keyName] + 1); fix(); });
        el.appendChild(minus); el.appendChild(val); el.appendChild(plus); el.show = show; show();
      }
      function fix() { st.total = Math.max(1, Math.min(20, st.total)); st.slide = Math.max(1, Math.min(st.total, st.slide)); s1.show(); s2.show(); refresh(); }
      stepper(s1, "slide", 1, function () { return st.total; }); stepper(s2, "total", 1, function () { return 20; });
      b.appendChild(r1); b.appendChild(r2);
      var fmt = App.el("div", "seg mt"); fmt.innerHTML = App.segHTML([["01 / 05", "01 / 05"], ["1/5", "1/5"], ["01 — 05", "01 — 05"], ["01", "01"]]); b.appendChild(fmt);
      App.seg(fmt, st.pageFmt, function (v) { st.pageFmt = v; refresh(); });
      var sw = App.el("div", "col mt");
      sw.appendChild(App.switchEl("Show page number", st.showPage, function (v) { st.showPage = v; refresh(); }));
      sw.appendChild(App.switchEl("Show “Your design here” placeholder", st.showContent, function (v) { st.showContent = v; refresh(); }));
      sw.appendChild(App.switchEl("Replace the previous layout in the document", st.replace, function (v) { st.replace = v; save(); }));
      b.appendChild(sw);
      var sz = App.el("div", "col mt"); sz.appendChild(App.el("span", "muted small", "Size for new slides"));
      sz.appendChild(App.select(SIZES, st.sizeKey, function (v) { st.sizeKey = v; save(); if (v !== "doc") { var p = v.split("x"); previewSize = { w: +p[0], h: +p[1] }; renderPreview(); } }));
      b.appendChild(sz);
      var bt = App.el("div", "row mt");
      var c1 = App.el("button", "btn sm grow"); c1.innerHTML = App.icon("layers-outline") + "<span>Create carousel</span>";
      var c2 = App.el("button", "btn sm grow"); c2.innerHTML = App.icon("refresh") + "<span>Update all slides</span>";
      c1.title = "Creates one new document per slide, with the right page number on each";
      c2.title = "Puts the brand texts and colors above into every open document that has an Adlany's layout";
      c1.addEventListener("click", createCarousel); c2.addEventListener("click", updateAll);
      bt.appendChild(c1); bt.appendChild(c2); b.appendChild(bt);
    }));

    $("ltApply").addEventListener("click", applyCurrent);
    $("ltMenu").addEventListener("click", function () {
      App.menu($("ltMenu"), [
        { label: "Create carousel (" + st.total + " documents)", icon: "layers-outline", fn: createCarousel },
        { label: "Update all open slides", icon: "refresh", fn: updateAll },
        "-",
        { label: "Reset brand fields", icon: "history", fn: function () { App.confirm("Reset brand fields?", "Brand texts, colors and fonts go back to the examples.", "Reset", function () { st = App.clone(DEF); save(); location.reload(); }); } }
      ]);
    });
    App.on("tab", function (t) {
      if (t !== "layouts") return;
      if (st.sizeKey === "doc") App.call("docInfo", [], function (d) { if (d.ok && d.doc) { previewSize = { w: d.w, h: d.h }; renderPreview(); } });
    });
    if (st.sizeKey !== "doc") { var p = st.sizeKey.split("x"); previewSize = { w: +p[0], h: +p[1] }; }
    renderThumbs(); renderPreview();
    App.layoutsMake = make; // for tests
  });
})();
