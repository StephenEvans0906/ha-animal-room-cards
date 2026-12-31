// replay a saved trace up to its last step, then run that step with every tap shown
const F = require("./fuzz.js"), E = require("../engine.js"), fs = require("fs");
(async () => {
  const x = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  const S = await F.runTrace(x.seed, x.trace.slice(0, -1), { keepOpen: true });
  const o = S.tap.bind(S), R = S.h.card.shadowRoot;
  S.tap = async (el, label, q) => { const b = el && el.outerHTML.slice(0, 200); const conn = el && el.isConnected; const d0 = S.domSig(); const ff = R.getElementById("ffood"); const r = await o(el, label, q); console.log("TAP", label, "| connected:", conn, "|", b, "| changed:", S.domSig() !== d0, "| toasts", r, "| ffood:", ff && ff.value, "| ev:", (R.getElementById("ev") || {}).value); return r; };
  S.silent = []; S.taps = []; S.intent = {}; S.extraFails = [];
  const { a, s } = x.trace[x.trace.length - 1];
  S.env.now += 2000 + (s % 3000);
  try { await F.app.A[a](S, E.mulberry(s)); } catch (e) { console.log("threw", e.message); }
  console.log("silent", S.silent);
  process.exit(0);
})();
