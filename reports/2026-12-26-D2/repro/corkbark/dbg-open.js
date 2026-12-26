const F = require("/root/w/d2/repro/corkbark/fuzz.js"), fs = require("fs");
(async () => {
  const x = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  const S = await F.runTrace(x.seed, x.trace.slice(0, -1), { keepOpen: true });
  const d = S.h.w.document; const t0 = Date.now();
  const b = [...d.querySelectorAll('[data-act="more:sitter"], [data-act="vetopen"]')].find((e) => !e.closest(".hidden"));
  console.log("button", b && b.outerHTML.slice(0, 120), "tab", S.h.R.ui.tab, "animals", S.h.R.model.active.length, "sheet open", d.getElementById("sheethost").innerHTML.length);
  b.click();
  for (let i = 0; i < 100; i++) { await new Promise((r) => setTimeout(r, 50)); if (d.getElementById("sitterov") || d.querySelector("#vetov, .vetov") || S.h.toasts.length) break; }
  console.log("after", Date.now() - t0, "ms: sitterov", !!d.getElementById("sitterov"), "toasts", S.h.toasts.slice(-2), "errors", S.h.errors.slice(-2));
  process.exit(0);
})();
