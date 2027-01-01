// test6758 (Duet campaign 4, E8 #1 #5 #6 #7 #10 #11, Leaflitter): what a screen reader and a low-vision keeper get.
// #1: while a popup is open, a refusal or a result is also said from a hidden status line inside that popup (VoiceOver
//     hears nothing outside an aria-modal dialog): Add A Colony with no species, and Misted + Fed on the colony page.
// #11: every Leaflitter sheet's title is a heading (Add A Colony, + Log, Colony Tools, Sales Log's sheets).
// #5: rows and headings don't run words together ("Dairy Cow, About ~20"; "Dairy Cow, 1 Bin"; "Your Bins, 1 Bin").
// #6: Today's done bins and chips aren't dimmed with opacity.  #7: a sale's amount on a log line is money-in green (pos).
// #10: a danger button on the kit's raised fill uses the lighter red (5.4:1).
const L = require("./e5leaf.js"), { tick } = L;
const { check, done, read } = require("./iso-boot.js");
(async () => {
  const a = await L.boot({});
  const dlg = () => [...a.sr().querySelectorAll('[role="dialog"][aria-modal="true"]')].pop();
  const live = (d) => (d && d.querySelector(":scope > .iso-dlglive")) || null;
  // #1
  await a.tab("colonies"); await a.click("#addbtn", 120); await a.click("#addgo", 200);
  const l1 = live(dlg());
  check(l1 && l1.getAttribute("role") === "status" && l1.textContent === "⚠️ Type The Species Name" && a.toast() === "⚠️ Type The Species Name", `Add A Colony's refusal is said inside the popup (${l1 && l1.textContent})`);
  // #11 Add A Colony's title
  const ht = a.$("#mtitle");
  check(ht && ht.getAttribute("role") === "heading" && ht.getAttribute("aria-level") === "2", "Add A Colony's title is a heading");
  await L.closeAll(a);
  await L.addColony(a, { name: "Dairy Cow", count: 20 });
  await L.open(a, "Dairy Cow");
  const mf = a.$$('[data-q="Misted & Fed"]')[0] || a.$$("button").find((b) => /Misted \+ Fed/.test(b.textContent));
  await a.click(mf, 300);
  const l2 = live(dlg());
  check(l2 && /Logged/.test(l2.textContent) && l2.textContent === a.toast(), `Misted + Fed's result is said inside the colony page (${l2 && l2.textContent})`);
  await L.closeAll(a);
  // #11 every mtitle in Leaflitter's files is a heading
  const files = ["cards/isopod-room-card.js", "apps/isopod/src/isobreed.js", "apps/isopod/src/isocharts.js", "apps/isopod/src/isolabel.js", "apps/isopod/src/isolayout.js", "apps/isopod/src/isosell.js", "apps/isopod/src/isotend.js", "apps/isopod/src/isoguide.js"];
  const bare = files.flatMap((f) => (read(f).match(/class="mtitle"[^>]*>/g) || []).filter((t) => !/role="heading" aria-level="2"/.test(t)).map((t) => `${f}: ${t}`));
  check(!bare.length, `every sheet title is a heading (${bare.slice(0, 2).join(" | ")})`);
  await a.tab("colonies"); await a.click('[data-isotool="tools"]', 120);
  const tt = a.sr().querySelector("#isotoolov .mtitle");
  check(tt && tt.getAttribute("role") === "heading", "Colony Tools' title is a heading");
  await L.closeAll(a);
  // #5 the row's words
  await a.tab("colonies");
  const row = a.$$("[data-open]").find((x) => x.dataset.open === "Dairy Cow");
  const words = (el) => { const out = []; const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) out.push(c.nodeValue); else if (c.nodeType === 1 && c.getAttribute("aria-hidden") !== "true") walk(c); } }; walk(el); return out.join(""); };
  check(row && /Dairy Cow, About 20/.test(words(row)) && !/Cow~/.test(words(row)), `the colony row reads "Dairy Cow, About 20" (${row && words(row).slice(0, 60)})`);
  const glued = [read("apps/isopod/src/isolayout.js"), read("apps/isopod/src/isotend.js")].join("\n").match(/\$\{esc\((sp|k|g)\)\}<small>(?!<span class="k-vh">)/g) || [];
  check(!glued.length, `no heading glues its count to its name (${glued.join(", ")})`);
  // #6 #10 CSS
  const tend = read("apps/isopod/src/isotend.js");
  check(!/\.iso-tbin\.done \{ opacity/.test(tend) && !/\.iso-tj\.done \{ opacity/.test(tend), "Today's done bins and chips aren't dimmed");
  check(/:host \.k-btn\.sec\.danger, :host \.k-btn\.link\.danger \{ color: #f2937c; \}/.test(read("apps/isopod/src/isolayout.js")), "the raised danger button uses the lighter red");
  await L.open(a, "Dairy Cow");
  const ab = a.$("#archbtn");
  check(ab && ab.classList.contains("k-btn") && ab.classList.contains("sec") && ab.classList.contains("danger"), "🗄️ Archive is that button");
  await L.closeAll(a);
  // #7 a sale's amount is green
  const c = a.card();
  check(c._moneyDir({ event: "Sold", price: 35 }) === "pos" && c._moneyDir({ event: "Traded", price: 10 }) === "pos" && c._moneyDir({ event: "Bought", price: 20 }) === "outc", "Sold and Traded amounts are money in, Bought money out");
  check(!a.errs.length, `no script errors (${a.errs.slice(0, 2).join(" | ")})`);
  done("test6758");
})().catch((e) => { console.error(e); process.exit(1); });
