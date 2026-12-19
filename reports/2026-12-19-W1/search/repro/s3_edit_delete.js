// Find an entry with Search, edit it, and check the change everywhere (tank count, Recent, Money, Search, main page);
// then find one and delete it, and a General one from Money.
const L = require("./lib.js");
const { roomHarness, dumpRes } = require("./s1_queries.js");
const { where, search, tapResult } = require("./s2_open_back.js");
const lsRows = (h) => [...h.R().querySelectorAll(".modal .kv")].map((k) => L.txt(k)).filter((x) => /Otocinclus|Neon|Kuhli/.test(x)).join(" / ");
const recentLines = (h, re) => [...h.R().querySelectorAll(".modal .logline")].map((x) => L.txt(x)).filter((x) => re.test(x));
async function money(h) { for (let i = 0; i < 3 && h.$("ov"); i++) { L.click(h, "close"); await L.tick(); } L.click(h, "moneyopen"); await L.tick(); const t = h.modalText(); L.click(h, "close"); await L.tick(); return t; }
const mainMoney = (h) => { const r = h.R().querySelector("ha-card"); const m = L.txt(r).match(/(Spent[^A-Z]{0,40}|\$[\d,.]+ (?:In|Out|Spent|Sold)[^]{0,30})/g); return m ? m.join(" | ") : L.txt(r).slice(0, 300); };
(async () => {
  const h = await roomHarness();
  console.log("=== Before ===");
  console.log("Otocinclus count in store:", h.count("Planted 29", "Otocinclus"));
  const m0 = await money(h); console.log("Money popup:", m0.slice(0, 900));
  console.log("Main page head:", L.txt(h.R().querySelector(".head, .hsum, ha-card")).slice(0, 400));

  console.log("\n=== 1. Edit: Search 'otocinclus' → Added entry → count 6 → 5, price $18 → $15 ===");
  await search(h, "otocinclus"); console.log(dumpRes(h));
  await tapResult(h, "Log", /Added/); console.log("  now:", where(h));
  const ed = h.R().querySelector(".logedit");
  console.log("  editor:", [...ed.querySelectorAll("label")].map((l) => { const i = l.querySelector("input,select"); return `${L.txt(l).replace(i && i.tagName === "SELECT" ? L.txt(i) : "", "").trim()}=[${i ? (i.tagName === "SELECT" ? i.options[i.selectedIndex] && i.options[i.selectedIndex].text : i.value) : ""}]`; }).join("  "));
  await L.act(h, "change How Many to 5 and Total to 15, tap Save", async () => { L.set(h, "le_count", "5"); L.set(h, "le_price", "15"); L.click(h, "lesave"); await L.tick(300); }, { wait: 300 });
  console.log("  now:", where(h));
  console.log("  Otocinclus in store:", h.count("Planted 29", "Otocinclus"), "(expected 4: 5 added − 1 lost)");
  console.log("  tank popup livestock:", lsRows(h));
  console.log("  Recent lines with Otocinclus:", recentLines(h, /Otocinclus/));
  L.click(h, "close"); await L.tick();
  console.log("  back in:", where(h)); console.log(dumpRes(h));
  const m1 = await money(h); console.log("  Money popup after:", m1.slice(0, 900));
  // open the tank normally: Recent list
  L.openTank(h, "Planted 29"); await L.tick();
  console.log("  tank opened normally, Recent lines with Otocinclus:", recentLines(h, /Otocinclus/), "| shown:", L.txt(h.R().querySelector("#recentmore") && h.R().querySelector("#recentmore").previousElementSibling));
  L.click(h, "close"); await L.tick();

  console.log("\n=== 2. Edit the date: Search 'cloudy' → note → date one day earlier → Save ===");
  await search(h, "cloudy"); await tapResult(h, "Log", /Note/);
  const d0 = h.$("le_date").value; const dd = new Date(d0 + "T12:00:00"); dd.setDate(dd.getDate() - 1); const d1 = dd.toISOString().slice(0, 10);
  await L.act(h, `date ${d0} → ${d1}, Save`, async () => { L.set(h, "le_date", d1); L.click(h, "lesave"); await L.tick(300); }, { wait: 300 });
  console.log("  now:", where(h), "| entry still in the neighbourhood list?", recentLines(h, /cloudy/i).length ? "yes" : "no");
  L.click(h, "close"); await L.tick(); console.log("  back in:", where(h)); console.log(dumpRes(h));

  console.log("\n=== 3. Delete: Search 'behind the filter' → Loss Otocinclus → delete it ===");
  await search(h, "behind the filter"); await tapResult(h, "Log", /Loss/);
  const uid = h.card()._state.editLog;
  const delBtns = () => [...h.R().querySelectorAll("[data-del]")].filter((b) => b.dataset.del === uid);
  console.log("  now:", where(h), "| ✕ for this entry while the editor is open:", delBtns().length, "| editor buttons:", [...h.R().querySelectorAll(".logedit button")].map((b) => b.textContent).join(", "));
  await L.act(h, "tap Cancel on the editor", async () => { L.click(h, "lecancel"); await L.tick(); }, { expectToast: false });
  console.log("  now:", where(h), "| ✕ for this entry:", delBtns().length, delBtns().map((b) => `"${b.textContent}" aria="${b.getAttribute("aria-label")}"`));
  await L.act(h, "tap ✕ on the Loss line", async () => { delBtns()[0].click(); await L.tick(); }, { expectToast: false });
  console.log("  button now:", delBtns().map((b) => b.textContent));
  await L.tick(600);
  await L.act(h, "tap it again", async () => { delBtns()[0].click(); await L.tick(300); }, { wait: 300 });
  console.log("  now:", where(h), "| Otocinclus in store:", h.count("Planted 29", "Otocinclus"), "(expected 5)", "| livestock:", lsRows(h));
  L.click(h, "close"); await L.tick(); console.log("  back in:", where(h)); console.log(dumpRes(h));
  // Undo?
  const undo = [...h.R().querySelectorAll("button")].find((b) => /undo/i.test(b.textContent)); console.log("  an Undo button anywhere:", undo ? L.txt(undo) : "none");

  console.log("\n=== 4. Delete a General purchase: Search 'fluval' → Money editor → delete ===");
  await search(h, "fluval"); await tapResult(h, "Log", /Fluval/);
  const fu = h.card()._state.editLog;
  const fdel = () => [...h.R().querySelectorAll("[data-del]")].filter((b) => b.dataset.del === fu);
  console.log("  now:", where(h), "| ✕ for it while editing:", fdel().length);
  L.click(h, "lecancel"); await L.tick();
  console.log("  after Cancel ✕ for it:", fdel().length, "| Money shows:", h.modalText().slice(0, 500));
  if (fdel().length) { fdel()[0].click(); await L.tick(600); await L.act(h, "✕ twice on the Fluval line", async () => { fdel()[0].click(); await L.tick(300); }, { wait: 300 }); }
  console.log("  Fluval in the log:", h.logs().some((x) => /Fluval/.test(x.summary)), "| now:", where(h));
  L.click(h, "close"); await L.tick(); console.log("  back in:", where(h)); console.log(dumpRes(h));
  const m2 = await money(h); console.log("  Money popup after:", m2.slice(0, 600));
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
