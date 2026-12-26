// replay a saved trace up to its last step, then run that step with every tap shown (button, sheet text, toasts)
const F = require("./fuzz.js"), E = require("../engine.js"), fs = require("fs");
(async () => {
  const x = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  const S = await F.runTrace(x.seed, x.trace.slice(0, -1), { keepOpen: true });
  const o = S.tap.bind(S);
  S.tap = async (el, label, q) => { const b = el && el.outerHTML.slice(0, 220); const er = S.h.w.document.getElementById("sherr"); console.log("  pre sherr:", er ? JSON.stringify(er.textContent) + (er.classList.contains("hidden") ? " (hidden)" : "") : "none", "| fields:", [...S.h.w.document.querySelectorAll("#sheethost input, #sheethost select")].map((i) => i.id + "=" + (i.type === "checkbox" ? i.checked : i.value)).join(" ").slice(0, 300)); const d0 = S.domSig(); const r = await o(el, label, q); const sh = S.h.w.document.getElementById("sheethost"); const er2 = S.h.w.document.getElementById("sherr"); console.log("  post sherr:", er2 ? JSON.stringify(er2.textContent) + (er2.classList.contains("hidden") ? " (hidden)" : "") : "none"); console.log("  sitterov:", !!S.h.w.document.getElementById("sitterov"), "vet:", !!S.h.w.document.querySelector("[id^=vet]"), "now", S.env.now); console.log("TAP", label, "|", b, "| changed:", S.domSig() !== d0, "| toasts", r, "| sheet:", sh && sh.textContent.slice(0, 200)); return r; };
  console.log("ui.sheet before:", JSON.stringify(S.h.R.ui.sheet), "busy?"); S.silent = []; S.taps = []; S.intent = {}; S.extraFails = [];
  const { a, s } = x.trace[x.trace.length - 1];
  S.env.now += 2000 + (s % 3000);
  const before = F.app.snap(S);
  try { await F.app.A[a](S, E.mulberry(s)); } catch (e) { console.log("threw", e.message); }
  await S.settle();
  const after = F.app.snap(S); const fails = []; F.app.check(S, before, after, (i, m) => fails.push(i + ": " + m));
  console.log("silent", S.silent, "fails", fails);
  if (process.env.MODEL) { console.log(JSON.stringify(S.h.R.model.byId, null, 0).slice(0, 1500)); console.log(JSON.stringify(S.h.R.db.settings)); }
  process.exit(0);
})();
