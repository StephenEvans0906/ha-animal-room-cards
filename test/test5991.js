// test5991 (leaftend2, Dec 30 2026): plain words first, the hobby word in brackets, on Today's round, By Job, Coming Up,
// the Log sheet, a colony's buttons and its History form ("Babies Spotted (Mancae)", "Top Up Leaf Litter", "Protein (e.g.
// Fish Flakes)", "Calcium (e.g. Cuttlebone)"; the stored events stay). A one-tap job says what it is in its toast, with
// Undo, the first 3 times on this phone, so a tap to find out what a chip means is easy to take back.
const { app, check, done, tick } = require("./leaftend-rig.js");
(async () => {
  const a = await app();
  await a.tab("today");
  const chip = (bin, k) => a.$(`[data-tjob="${k}"][data-bin="${bin}"]`);
  check(/Top Up Leaf Litter/.test(chip("Zebra", "topup").textContent) && /Protein \(e\.g\. Fish Flakes\)/.test(chip("Zebra", "protein").textContent) && /Calcium \(e\.g\. Cuttlebone\)/.test(chip("Duck", "calcium").textContent), "the round's chips say plain words");
  check(!/\bTop-Up\b/.test(a.$(".iso-app").textContent.replace(/Litter \/ Substrate Top-Up/g, "")), "no bare Top-Up on Today");
  await a.click(chip("Zebra", "topup"), 300);
  const t1 = a.toast();
  check(/^✅ Zebra Topped Up\. That means a fresh layer of dry leaves on top, which is also their main food\. Tap Undo if you didn't do it\.$/.test(t1), `the toast says what it is: ${t1}`);
  const act = a.w.document.getElementById("toastact");
  check(act && !act.classList.contains("hidden") && act.textContent === "Undo", "with Undo");
  act.click(); await tick(300);
  check(a.bin("Zebra").d.topup === "2026-11-20", "Undo takes it back");
  await a.click(chip("Zebra", "topup"), 300); await a.click(chip("Zebra", "topup"), 300); // (logged, taken back)
  await a.click(chip("Zebra", "topup"), 300); await a.click(chip("Zebra", "topup"), 300);
  await a.click(chip("Zebra", "topup"), 300);
  check(a.toast() === "✅ Zebra Topped Up", `after 3 times it's short again: ${a.toast()}`);
  await a.click(chip("Zebra", "protein"), 300);
  check(/^✅ Logged: Dec 24 · Zebra · Protein.*\. That means a pinch of protein/.test(a.toast()), `Protein explains itself: ${a.toast()}`);
  // By Job and Coming Up
  await a.click('[data-tview="job"]', 100);
  const heads = a.$$(".k-sect").map((h) => h.textContent).join("|");
  check(/Calcium \(e\.g\. Cuttlebone\) \(1\)/.test(heads), `By Job's headings (${heads})`);
  const up = a.$$(".k-sect").find((h) => /Coming Up/.test(h.textContent));
  const upTxt = up ? up.nextElementSibling.textContent : "";
  check(!/\bTop-Up:|Misting:/.test(upTxt) && /Misted \+ Fed: Cow/.test(upTxt), `Coming Up says plain words (${upTxt.slice(0, 160)})`);
  await a.click('[data-tview="bin"]', 100);
  // the Log sheet and the colony page
  await a.click("#isofab2", 100);
  const kinds = a.$$("[data-ltkind]").map((b) => b.textContent.trim());
  check(kinds.includes("Babies Spotted (Mancae)") && kinds.includes("Top Up Leaf Litter") && kinds.includes("Protein (e.g. Fish Flakes)"), `Log sheet (${kinds.join("|")})`);
  await a.click('[data-ltkind="mancae"]', 300);
  check(a.logOf(a.card._state.ltPick || "Zebra").some((d) => d.event === "Mancae Spotted") || a.logs().some((x) => x.d.event === "Mancae Spotted"), "Babies Spotted (Mancae) still logs Mancae Spotted");
  await a.open("Duck");
  check(/Top Up Leaf Litter/.test(a.$("#ov [data-qtop]").textContent), "the colony page's button");
  a.card._state.isoDtab = "log"; a.card._render(); await tick(80);
  const opts = [...(a.$("#ov #ev") || { options: [] }).options].map((o) => `${o.value}=${o.textContent}`);
  check(opts.includes("Mancae Spotted=Babies Spotted (Mancae)") && opts.includes("Litter / Substrate Top-Up=Top Up Leaf Litter (Litter / Substrate Top-Up)"), `History's event list (${opts.join(", ").slice(0, 200)})`);
  done("test5991");
})().catch((e) => { console.error(e); process.exit(1); });
