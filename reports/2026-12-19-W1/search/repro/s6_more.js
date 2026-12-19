// Odds and ends: logging on an archived tank, Enter in the search box, a dirty editor and Back, the empty search box,
// a 0-count livestock row in results.
const L = require("./lib.js");
const { roomHarness, dumpRes } = require("./s1_queries.js");
const { search, tapResult, where } = require("./s2_open_back.js");
(async () => {
  const h = await roomHarness();
  console.log("=== 1. Archived tank: the log form ===");
  [...h.R().querySelectorAll("button")].find((b) => /^Betta Bowl/.test(L.txt(b))).click(); await L.tick();
  console.log("  quick buttons:", [...h.R().querySelectorAll(".modal .qb, .modal [data-unarch]")].map((b) => L.txt(b)).join(", "));
  console.log("  log form there?", !!h.$("logbtn"), "| edit button?", !!h.$("editbtn"), "| text mentions 📊 Test:", /Tap 📊 Test/.test(h.modalText()));
  if (h.$("logbtn")) { await L.act(h, "Log a Note on the archived tank", async () => { L.pickEv(h, "note"); await L.tick(); L.set(h, "fnote", "testing an archived tank"); L.click(h, "logbtn"); await L.tick(300); }, { wait: 300 }); console.log("  still archived?", h.tank("Betta Bowl").archived, "| entry saved?", h.logs().some((x) => /archived tank/.test(x.note || ""))); }
  L.click(h, "close"); await L.tick();

  console.log("\n=== 2. The empty search box, and Enter ===");
  h.$("searchbtn").click(); await L.tick();
  console.log("  empty:", JSON.stringify(h.modalText()));
  L.set(h, "sq", "neon"); await L.tick();
  h.$("sq").dispatchEvent(new h.w.KeyboardEvent("keydown", { key: "Enter", bubbles: true, composed: true })); await L.tick(120);
  console.log("  after Enter:", where(h));
  L.set(h, "sq", "   "); await L.tick(); console.log("  only spaces:", JSON.stringify(L.txt(h.$("sres"))));
  L.set(h, "sq", "x"); await L.tick(); console.log("  one letter 'x':", dumpRes(h).split("\n").length, "lines");
  L.set(h, "sq", "e"); await L.tick(); console.log("  one letter 'e':\n" + dumpRes(h).split("\n").slice(0, 4).join("\n") + "\n   ... " + (L.txt(h.$("sres")).match(/Showing \d+ Of \d+/) || ["(all shown)"])[0]);

  console.log("\n=== 3. Dirty editor from Search, then Android back ===");
  await search(h, "cloudy"); await tapResult(h, "Log", /Note/);
  L.set(h, "le_note", "Water a bit cloudy after the rescape, cleared by day 3");
  const tr = [where(h)];
  for (let i = 0; i < 5 && h.$("ov"); i++) { const b = h.toasts.length; await h.androidBack(); tr.push(`${h.$("ov") ? where(h) : "[main page]"}${h.toasts.length > b ? " «" + h.toasts.slice(b).join(" | ") + "»" : ""}`); }
  console.log("  " + tr.join("\n   → "));
  console.log("  note in store:", h.logs().find((x) => /cloudy/.test(x.note || "")).note);

  console.log("\n=== 4. Dirty editor, then tap ✕ (top right) once ===");
  await search(h, "cloudy"); await tapResult(h, "Log", /Note/);
  L.set(h, "le_note", "changed");
  const b = h.toasts.length; L.click(h, "close"); await L.tick(150);
  console.log("  ✕ once →", h.$("ov") ? where(h) : "[main page]", h.toasts.slice(b));
  for (let i = 0; i < 4 && h.$("ov"); i++) { L.click(h, "close"); await L.tick(700); } // slower taps, past the double-tap guard

  console.log("\n=== 5. Search right after logging: does a new entry show at once? ===");
  L.openTank(h, "Shrimp Rack 10"); await L.tick(); L.pickEv(h, "note"); await L.tick(); L.set(h, "fnote", "Saw a berried female today"); L.click(h, "logbtn"); await L.tick(300);
  L.click(h, "close"); await L.tick();
  await search(h, "berried"); console.log(dumpRes(h));
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
