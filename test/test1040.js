// Leaflitter breeder tools (apps/isopod/src/isobreed.js): Add Several Bins (numbering, morph / line, free-tier gate, Undo),
// Split Into New Bins (counts, pairs, Undo takes the new bins away), Cull Or Sell Out (count down, archive when empty, Undo)
// and the Sales Log (totals, top buyers). Every save goes through the card's own scripts.
const { boot, tick, check, done } = require("./iso-boot");
(async () => {
  const a = await boot();
  const tool = async (t) => { await a.click('[data-isotool="tools"]'); check(!!a.$("#isotoolov"), `Colony Tools opens (${t})`); await a.click(`#isotoolov [data-isotool="${t}"]`); };
  // Add Several Bins: loose typing, numbered from 1, the line in the name
  await tool("bulk");
  a.type("#bk_sp", "  dairy   cow "); a.type("#bk_line", "line b"); a.type("#bk_n", "4"); a.type("#bk_c", "~20");
  check(/Dairy Cow \(Line B\) #1 To Dairy Cow \(Line B\) #4/.test(a.$("#bk_prev").textContent), "the preview names the bins");
  await a.click("#bk_go", 400);
  let names = a.bins().map((b) => b.name);
  check(["#1", "#2", "#3", "#4"].every((n) => names.includes(`Dairy Cow (Line B) ${n}`)), "four numbered bins added");
  check(a.bins().every((b) => b.d.count === "~20"), "each with its rough count");
  check(/Added 4 Bins: Dairy Cow \(Line B\) #1 To #4/.test(a.toast()), `toast: ${a.toast()}`);
  check(!a.$("#isotoolov"), "the sheet closes after saving");
  // again: numbering goes on from #5
  await tool("bulk"); a.type("#bk_sp", "Dairy Cow"); a.type("#bk_line", "Line B"); a.type("#bk_n", "2"); await a.click("#bk_go", 300);
  names = a.bins().map((b) => b.name);
  check(names.includes("Dairy Cow (Line B) #5") && names.includes("Dairy Cow (Line B) #6") && names.length === 6, "a second batch continues at #5");
  // Undo removes that batch only
  a.w.document.getElementById("toastact").click(); await tick(500);
  check(a.bins().length === 4 && /Undone: 2 Bins Removed/.test(a.toast()), `Undo takes the batch away: ${a.toast()}`);
  // bad input
  await tool("bulk"); a.type("#bk_sp", "Rubber Ducky"); a.type("#bk_n", "0"); await a.click("#bk_go");
  check(/Whole Number From 1 To 50/.test(a.toast()) && a.bins().length === 4, "0 bins refused");
  a.type("#bk_n", "51"); await a.click("#bk_go");
  check(/From 1 To 50/.test(a.toast()), "51 bins refused");
  a.type("#bk_n", "2"); a.type("#bk_c", "-5"); await a.click("#bk_go");
  check(/Negative/.test(a.toast()) && a.bins().length === 4, "a negative count refused");
  a.type("#bk_sp", ""); a.type("#bk_c", ""); await a.click("#bk_go");
  check(/Species First/.test(a.toast()), "no species refused");
  await a.back(); check(a.card._state.isoTool === "tools", "Back from a tool goes to Colony Tools");
  await a.back(); check(!a.$("#isotoolov"), "Back again closes it");

  // Split Into New Bins: 2 × 5 out of Dairy Cow (Line B) #1 (~20)
  await tool("split");
  a.type("#sp_from", "Dairy Cow (Line B) #1"); a.$("#sp_from").dispatchEvent(new a.w.Event("change", { bubbles: true })); await tick(60);
  a.type("#sp_n", "2"); a.type("#sp_each", "5");
  check(/New: Dairy Cow \(Line B\) #5, Dairy Cow \(Line B\) #6/.test(a.$("#sp_prev").textContent), "split preview names the next free numbers");
  await a.click("#sp_go", 600);
  const by = (n) => a.bins().find((b) => b.name === n);
  check(by("Dairy Cow (Line B) #1").d.count == 10, `source counted down to 10 (${by("Dairy Cow (Line B) #1").d.count})`);
  check(by("Dairy Cow (Line B) #5") && by("Dairy Cow (Line B) #5").d.count == 5 && by("Dairy Cow (Line B) #6").d.count == 5, "each new bin has 5");
  const splits = a.lists().log.map((x) => JSON.parse(x.description)).filter((d) => d.event === "Split" || d.event === "Split In");
  check(splits.length === 4 && new Set(splits.map((d) => d.pair)).size === 2, "two Split pairs logged");
  check(/Split 10 From Dairy Cow \(Line B\) #1 Into 2 New Bins · Dairy Cow \(Line B\) #1 Now 10/.test(a.toast()), `toast: ${a.toast()}`);
  a.w.document.getElementById("toastact").click(); await tick(2500);
  check(!by("Dairy Cow (Line B) #5") && !by("Dairy Cow (Line B) #6") && by("Dairy Cow (Line B) #1").d.count == 20, `Undo: new bins gone, source back to 20 (${a.toast()})`);
  // more than the colony holds
  await tool("split"); a.type("#sp_from", "Dairy Cow (Line B) #2"); a.type("#sp_n", "3"); a.type("#sp_each", "10"); await a.click("#sp_go");
  check(/Only 20 In Dairy Cow \(Line B\) #2/.test(a.toast()) && a.bins().length === 4, "a split bigger than the colony is refused");
  await a.back(); await a.back();

  // Cull Or Sell Out: sell 8 for $40 to Expo, then cull the rest and archive
  await tool("cull");
  a.type("#cu_bin", "Dairy Cow (Line B) #3"); a.$("#cu_bin").dispatchEvent(new a.w.Event("change", { bubbles: true })); await tick(60);
  a.type("#cu_qty", "8"); a.type("#cu_price", "40"); a.type("#cu_who", "Reptile Expo");
  await a.click("#cu_go", 500);
  check(by("Dairy Cow (Line B) #3").d.count == 12, "sold 8: count 12");
  const sale = a.lists().log.map((x) => JSON.parse(x.description)).find((d) => d.event === "Sold");
  check(sale && sale.qty == 8 && String(sale.price) === "40" && sale.buyer === "Reptile Expo", "the sale is logged with price and buyer");
  check(/Sold 8 Dairy Cow \(Line B\) #3 · \$40.* · Count Now 12/.test(a.toast()), `toast: ${a.toast()}`);
  await tool("cull");
  a.type("#cu_bin", "Dairy Cow (Line B) #3"); a.$("#cu_bin").dispatchEvent(new a.w.Event("change", { bubbles: true })); await tick(60);
  await a.click('[data-cuwhy="Culled"]'); await a.click("#cu_all");
  check(a.$("#cu_qty").value === "12" && a.$("#cu_arch").checked, "All fills the count and ticks Archive");
  await a.click("#cu_go", 500);
  check(by("Dairy Cow (Line B) #3").d.count == 0 && by("Dairy Cow (Line B) #3").d.archived === true, "culled to 0 and archived");
  const loss = a.lists().log.map((x) => JSON.parse(x.description)).find((d) => d.event === "Loss");
  check(loss && loss.qty == 12 && /Culled/.test(loss.note || ""), "the cull is a Loss noted Culled");
  check(/Culled 12 .* Count Now 0 · Archived/.test(a.toast()), `toast: ${a.toast()}`);
  a.w.document.getElementById("toastact").click(); await tick(800);
  check(by("Dairy Cow (Line B) #3").d.count == 12 && !by("Dairy Cow (Line B) #3").d.archived, `Undo: count back to 12, unarchived (${a.toast()})`);
  await tool("cull"); a.type("#cu_bin", "Dairy Cow (Line B) #4"); a.$("#cu_bin").dispatchEvent(new a.w.Event("change", { bubbles: true })); await tick(60);
  a.type("#cu_qty", "99"); await a.click("#cu_go");
  check(/Only 20 In/.test(a.toast()), "more than the colony refused");
  a.type("#cu_qty", "2"); a.type("#cu_price", "abc"); await a.click("#cu_go");
  check(/Price Must Be An Amount/.test(a.toast()), "a bad price refused");
  await a.back(); await a.back();

  // Sales Log: the one sale, its buyer
  await tool("sales");
  const sl = a.$("#isotoolov").textContent;
  check(/1\s*Sale/.test(sl) && /8\s*Sold/.test(sl) && /\$40/.test(sl) && /Reptile Expo/.test(sl) && /\$5/.test(sl), "Sales Log: count, sold, taken in, buyer, average");
  await a.click("#isosalesmoney"); check(a.card._state.modal === "money", "Open Money from the Sales Log");
  await a.back();

  // free version: Add Several Bins can't pass the limit
  const f = await boot({ previewFree: true });
  await f.click('[data-isotool="tools"]'); await f.click('#isotoolov [data-isotool="bulk"]');
  f.type("#bk_sp", "Rubber Ducky"); f.type("#bk_n", "6"); await f.click("#bk_go", 200);
  check(f.bins().length === 0 && /Room For 5 More/.test(f.toast()) && /Room For 5 More/.test(f.w.document.getElementById("sheetbody").textContent), `free: 6 bins refused, the Pro sheet says why (${f.toast()})`);
  f.w.document.getElementById("sheetx").click(); await tick(30);
  f.type("#bk_n", "5"); await f.click("#bk_go", 300);
  check(f.bins().length === 5, "free: 5 bins allowed");
  await f.click('[data-isotool="tools"]'); await f.click('#isotoolov [data-isotool="split"]');
  f.type("#sp_each", "1"); await f.click("#sp_go", 200);
  check(f.bins().length === 5 && /Free Version Keeps 5/.test(f.toast()), "free: a split into a new bin at the limit is refused");
  done("test1040");
})().catch((e) => { console.error(e); process.exit(1); });
