// test6754 (Duet campaign 4, E13 #4): Android Back never throws away typed text with no word in Leaflitter. With a name
// typed in Add A Colony, the first Back keeps the form and says "⚠️ Not Saved Yet. Tap Back Again To Discard" (not the
// "Press Back Again To Leave" words); the second Back closes it. The same on Edit Bin and the colony page's Log form.
// An untouched form still closes on one Back. Share Colony's Bin Size is kept as typed, so Back keeps it.
const L = require("./e5leaf.js"), { tick } = L;
const { check, done } = require("./iso-boot.js");
(async () => {
  const a = await L.boot({});
  await L.addColony(a, { name: "Dairy Cow", count: 20 });
  const s = () => a.card()._state;
  // Add A Colony
  await a.tab("colonies"); await a.click("#addbtn", 120); a.put("#newname", "Zebra"); await tick(80);
  await a.back();
  check(s().modal === "add" && a.$("#newname") && a.$("#newname").value === "Zebra", "the first Back keeps Add A Colony and its name");
  check(/^⚠️ Not Saved Yet\. Tap Back Again To Discard$/.test(a.toast()), `and says so (${a.toast()})`);
  await a.back();
  check(!s().modal && !a.$("#newname"), `the second Back closes it (${a.toast()})`);
  check(!a.bins().some((b) => b.name === "Zebra"), "nothing was added");
  // untouched: one Back
  await a.click("#addbtn", 120); await a.back();
  check(!s().modal, "an untouched Add A Colony closes on one Back");
  // Edit Bin
  await L.open(a, "Dairy Cow"); await a.click("#editbtn", 120);
  a.put("#ed_name", "Dairy Cow Prime"); await tick(40); await a.back();
  check(s().editing && a.$("#ed_name") && a.$("#ed_name").value === "Dairy Cow Prime" && /Not Saved Yet/.test(a.toast()), `Edit Bin with a rename: the first Back asks (${a.toast()})`);
  await a.back(); await tick(40);
  check(!s().editing && a.bins()[0].name === "Dairy Cow", "the second Back leaves it unsaved");
  // the colony page's Log form (a note)
  await L.open(a, "Dairy Cow"); a.put("#fnote", "Fresh leaves"); await tick(40); await a.back();
  check(s().open === "Dairy Cow" && a.$("#fnote") && a.$("#fnote").value === "Fresh leaves" && /Not Saved Yet/.test(a.toast()), `a typed note on the colony page: the first Back asks (${a.toast()})`);
  await a.back();
  check(!s().open, "the second Back closes the page");
  // Share Colony keeps the Bin Size as typed
  await L.open(a, "Dairy Cow"); await a.click("#isochshare", 150);
  check(!!a.$("#isochsize"), "Share Colony opens");
  a.$("#isochsize").value = "32 qt"; a.$("#isochsize").dispatchEvent(new a.w.Event("input", { bubbles: true })); await tick(30);
  await a.back(); await L.closeAll(a);
  await L.open(a, "Dairy Cow"); await a.click("#isochshare", 150);
  check(a.$("#isochsize") && a.$("#isochsize").value === "32 qt", `reopened, Bin Size is still 32 qt (${a.$("#isochsize") && a.$("#isochsize").value})`);
  check(!a.errs.length, `no script errors (${a.errs.slice(0, 2).join(" | ")})`);
  done("test6754");
})().catch((e) => { console.error(e); process.exit(1); });
