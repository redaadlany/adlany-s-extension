// Adlany's — loader: picks the Photoshop, Illustrator or After Effects script.
// Runs at the top level so everything it loads is global. The panel can also set ADL_DIR first.
var ADL_LOAD_ERROR = "";
try {
    if (typeof ADL_DIR === "undefined" || !ADL_DIR) { var ADL_DIR = new File($.fileName).parent.fsName; }
    var ADL_IS_AI = false;
    try { ADL_IS_AI = BridgeTalk.appName === "illustrator"; } catch (e2) { }
    if (!ADL_IS_AI) { try { ADL_IS_AI = /illustrator/i.test(app.name); } catch (e3) { } }
    var ADL_IS_AE = false;
    try { ADL_IS_AE = BridgeTalk.appName === "aftereffects"; } catch (e4) { }
    var ADL_F1 = new File(ADL_DIR + "/common.jsx"), ADL_F2 = new File(ADL_DIR + "/" + (ADL_IS_AE ? "ae.jsx" : ADL_IS_AI ? "ai.jsx" : "ps.jsx"));
    if (!ADL_F1.exists) throw new Error("Missing " + ADL_F1.fsName);
    $.evalFile(ADL_F1);
    $.evalFile(ADL_F2);
    var ADL = ADL_IMPL;
} catch (e) {
    ADL_LOAD_ERROR = String(e.message || e) + (e.line ? " (line " + e.line + ")" : "");
}
