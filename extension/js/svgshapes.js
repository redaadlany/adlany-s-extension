// Adlany's — any SVG (one color or many) -> vector shape items for Photoshop.
// Uses the browser itself to read the SVG: computed fill colors, transforms (getCTM) and fill rules.
var SvgShapes = (function () {
  function shapeD(el) {
    var t = el.tagName.toLowerCase(), n = function (a) { return parseFloat(el.getAttribute(a)) || 0; };
    if (t === "path") return el.getAttribute("d") || "";
    if (t === "rect") {
      var x = n("x"), y = n("y"), w = n("width"), h = n("height"), rx = el.hasAttribute("rx") ? n("rx") : n("ry"), ry = el.hasAttribute("ry") ? n("ry") : rx;
      rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2);
      if (!rx && !ry) return "M" + x + " " + y + "H" + (x + w) + "V" + (y + h) + "H" + x + "Z";
      return "M" + (x + rx) + " " + y + "H" + (x + w - rx) + "A" + rx + " " + ry + " 0 0 1 " + (x + w) + " " + (y + ry) + "V" + (y + h - ry) + "A" + rx + " " + ry + " 0 0 1 " + (x + w - rx) + " " + (y + h) +
        "H" + (x + rx) + "A" + rx + " " + ry + " 0 0 1 " + x + " " + (y + h - ry) + "V" + (y + ry) + "A" + rx + " " + ry + " 0 0 1 " + (x + rx) + " " + y + "Z";
    }
    if (t === "circle" || t === "ellipse") {
      var cx = n("cx"), cy = n("cy"), a = t === "circle" ? n("r") : n("rx"), b = t === "circle" ? n("r") : n("ry");
      if (!a || !b) return "";
      return "M" + (cx - a) + " " + cy + "A" + a + " " + b + " 0 1 0 " + (cx + a) + " " + cy + "A" + a + " " + b + " 0 1 0 " + (cx - a) + " " + cy + "Z";
    }
    if (t === "polygon" || t === "polyline") {
      var nums = (el.getAttribute("points") || "").trim().split(/[\s,]+/).map(parseFloat);
      if (nums.length < 4) return "";
      var d = "M" + nums[0] + " " + nums[1]; for (var i = 2; i + 1 < nums.length; i += 2) d += "L" + nums[i] + " " + nums[i + 1];
      return d + "Z";
    }
    return "";
  }
  function toHex(c) {
    var m = String(c).match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?/);
    if (!m) return null;
    function h(v) { v = (+v).toString(16); return v.length < 2 ? "0" + v : v; }
    return { hex: "#" + h(m[1]) + h(m[2]) + h(m[3]), a: m[4] !== undefined ? +m[4] : 1 };
  }
  function paintOf(el, svg) {
    var cs = getComputedStyle(el), fill = cs.fill;
    if (!fill || fill === "none") return null;
    var url = fill.match(/url\(["']?#([^"')]+)["']?\)/);
    if (url) {
      var g = svg.querySelector("#" + (window.CSS && CSS.escape ? CSS.escape(url[1]) : url[1]));
      var stop = g && g.querySelector("stop");
      if (!stop) return null;
      var sc = toHex(getComputedStyle(stop).stopColor || stop.getAttribute("stop-color") || "#000");
      return sc ? { hex: sc.hex, a: sc.a } : null;
    }
    return toHex(fill);
  }
  function effectiveOpacity(el, svg) {
    var o = 1, cs = getComputedStyle(el);
    o *= parseFloat(cs.fillOpacity || 1);
    for (var e = el; e && e !== svg.parentNode; e = e.parentNode) { if (e.nodeType === 1) o *= parseFloat(getComputedStyle(e).opacity || 1); }
    return o;
  }
  // svgText -> {items:[{name,color,opacity,subs}], vb}
  // box = where to put it (pixels), recolor = "#hex" to paint everything one color (or null)
  function convert(svgText, box, recolor) {
    var host = document.createElement("div");
    host.style.cssText = "position:absolute;left:-10000px;top:0;width:10px;height:10px;overflow:hidden;";
    host.innerHTML = svgText;
    document.body.appendChild(host);
    var svg = host.querySelector("svg");
    if (!svg) { document.body.removeChild(host); throw new Error("Not an SVG file."); }
    var vb = (svg.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(parseFloat);
    if (vb.length !== 4 || !(vb[2] > 0)) { var w = parseFloat(svg.getAttribute("width")) || 512, h = parseFloat(svg.getAttribute("height")) || 512; vb = [0, 0, w, h]; svg.setAttribute("viewBox", "0 0 " + w + " " + h); }
    // draw it 1:1 so getCTM returns transforms in viewBox units
    svg.setAttribute("width", vb[2]); svg.setAttribute("height", vb[3]); svg.setAttribute("preserveAspectRatio", "none");
    var root = svg.getScreenCTM ? svg.getScreenCTM() : null, inv = root ? root.inverse() : null;
    var els = svg.querySelectorAll("path, rect, circle, ellipse, polygon, polyline"), items = [];
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.closest && el.closest("defs, clipPath, mask, symbol, pattern, linearGradient, radialGradient, marker")) continue;
      var cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      var paint = paintOf(el, svg); if (!paint) continue;
      var op = effectiveOpacity(el, svg) * paint.a; if (op <= 0.01) continue;
      var d = shapeD(el); if (!d) continue;
      var m = null;
      if (el.getScreenCTM && inv) { var sm = inv.multiply(el.getScreenCTM()); m = [sm.a, sm.b, sm.c, sm.d, sm.e, sm.f]; }
      var subs = SvgPath.toPhotoshop(d, vb[2], vb[3], box, m, cs.fillRule === "evenodd", vb[0], vb[1]);
      if (!subs.length) continue;
      items.push({ name: "Part " + (items.length + 1), color: recolor || paint.hex, opacity: Math.round(op * 100), subs: subs });
    }
    document.body.removeChild(host);
    // touching parts of the same color merge nicely in Photoshop as separate layers; keep order = paint order
    return { items: items, vb: vb };
  }
  // one path (built-in icons) -> SVG text
  function fromPath(d, w, h, color) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + " " + h + '"><path fill="' + (color || "#000") + '" d="' + d + '"/></svg>'; }
  // recolor every painted shape of an SVG (for monochrome use)
  function recolorSvg(svgText, color) {
    return String(svgText).replace(/fill="(?!none)[^"]*"/g, 'fill="' + color + '"').replace(/fill:\s*(?!none)[^;"]+/g, "fill:" + color)
      .replace(/<(path|rect|circle|ellipse|polygon|polyline)(?![^>]*fill=)/g, '<$1 fill="' + color + '"');
  }
  return { convert: convert, fromPath: fromPath, recolorSvg: recolorSvg };
})();
