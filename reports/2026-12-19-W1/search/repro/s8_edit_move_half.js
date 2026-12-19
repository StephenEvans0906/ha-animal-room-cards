// Search → a Moved In entry → edit its count: does the Moved Out half follow? And a Loss edited above what was there.
const L = require("./lib.js");
const { roomHarness, dumpRes } = require("./s1_queries.js");
const { search, tapResult, where } = require("./s2_open_back.js");
const all = (h) => h.tanks().map((t) => `${t.name}=${((t.livestock || []).find((x) => x.name === "Kuhli Loach") || {}).count ?? "-"}`).join(", ");
const moves = (h) => h.logs().filter((x) => x.move).map((x) => `${x.summary.replace(/^\S+ · /, "")} [count ${x.count}]`).join(" / ");
const editorDump = (h) => [...h.R().querySelector(".logedit").querySelectorAll("label")].map((l) => { const i = l.querySelector("input,select"); return `${L.txt(l).replace(i && i.tagName === "SELECT" ? L.txt(i) : "", "").trim()}=[${i ? (i.tagName === "SELECT" ? i.options[i.selectedIndex] && i.options[i.selectedIndex].text : i.value) : ""}]`; }).join("  ");
(async () => {
  let h = await roomHarness();
  console.log("=== 1. Search 'kuhli' → Moved In → How Many 5 → 4 ('one died on the way') ===");
  console.log("  before:", all(h), "|", moves(h));
  await search(h, "kuhli"); await tapResult(h, "Log", /Moved In/);
  console.log("  editor:", L.txt(h.R().querySelector(".logedit .muted")), "\n   ", editorDump(h));
  console.log("  What Happened options:", [...h.$("le_type").options].map((o) => o.text).join(", "));
  await L.act(h, "How Many → 4, Save", async () => { L.set(h, "le_count", "4"); L.click(h, "lesave"); await L.tick(300); }, { wait: 300 });
  console.log("  after:", all(h), "|", moves(h));
  console.log("\n=== 1b. …then delete that edited Moved In (Cancel not needed: from Recent, ✕ twice) ===");
  { const mi = h.logs().find((x) => x.move === "in"); const b = () => [...h.R().querySelectorAll("[data-del]")].find((x) => x.dataset.del === mi.uid);
    if (!b()) { for (let i = 0; i < 3 && h.$("ov"); i++) { L.click(h, "close"); await L.tick(); } L.openTank(h, "Planted 29"); await L.tick(); }
    await L.act(h, "✕ twice on the edited Moved In", async () => { b().click(); await L.tick(600); b().click(); await L.tick(300); }, { wait: 300 });
    console.log("  after:", all(h), "|", moves(h) || "(no move entries left)"); }


  h = await roomHarness();
  console.log("\n=== 2. Search 'kuhli' → Moved Out → How Many 5 → 3 ===");
  await search(h, "kuhli"); await tapResult(h, "Log", /Moved Out/);
  console.log("  editor:", editorDump(h));
  await L.act(h, "How Many → 3, Save", async () => { L.set(h, "le_count", "3"); L.click(h, "lesave"); await L.tick(300); }, { wait: 300 });
  console.log("  after:", all(h), "|", moves(h));

  h = await roomHarness();
  console.log("\n=== 3. Search 'kuhli' → Moved In → delete it (Cancel, ✕ twice) ===");
  await search(h, "kuhli"); await tapResult(h, "Log", /Moved In/);
  const uid = h.card()._state.editLog; L.click(h, "lecancel"); await L.tick();
  const b = () => [...h.R().querySelectorAll("[data-del]")].find((x) => x.dataset.del === uid);
  await L.act(h, "✕ twice on Moved In", async () => { b().click(); await L.tick(600); b().click(); await L.tick(300); }, { wait: 300 });
  console.log("  after:", all(h), "|", moves(h) || "(no move entries left)");

  h = await roomHarness();
  console.log("\n=== 4. Search 'behind the filter' → Loss Otocinclus 1 → How Many 9 (only 6 were added) ===");
  await search(h, "behind the filter"); await tapResult(h, "Log", /Loss/);
  await L.act(h, "How Many → 9, Save", async () => { L.set(h, "le_count", "9"); L.click(h, "lesave"); await L.tick(300); }, { wait: 300 });
  console.log("  Otocinclus:", h.count("Planted 29", "Otocinclus"), "| editor still open?", !!h.$("lesave"));
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
