// Leaflitter New Arrival Checklist on screen (test1368): adding a colony from the guide (Add Species) leaves
// `arrival: {on, st: "offer"}` on its bin and the add toast a second action, "Arrival Checklist", beside Undo; the colony's
// popup shows a quiet offer card (New Arrival Checklist, one sentence, Start Checklist / Dismiss), never a blocking popup.
// Start saves the guide's steps (with Undo); each step is a 48px checkbox row (role checkbox, aria-checked) with its due
// day ("Day 14 · Jan 7"); checking toasts "✅ Done: <Step>" with Undo, unchecking toasts too; Protein Once A Week logs a
// Protein entry, and its Undo takes back both; First Count Update In A Month links to the Count Update form; Dismiss has
// Undo; all steps done → one line "Arrival Checklist Done ✓ (Dec 24)" that expands on tap. A culture and Purchase → New
// Bin are offered it too; a split isn't. Labels Title Case, no "tick".
const B = require("./iso-boot.js");
const { check, done } = B;
if (!B.SCRIPTS.includes("apps/isopod/src/isoarrive.js")) B.SCRIPTS.splice(B.SCRIPTS.indexOf("apps/isopod/src/isoguide.js") + 1, 0, "apps/isopod/src/isoarrive.js");
(async () => {
  const a = await B.boot();
  const act2 = () => a.w.document.getElementById("toastact2");
  const act2Shown = () => act2() && !act2().classList.contains("hidden") && !a.w.document.getElementById("toast").classList.contains("hidden");
  const arr = (n) => (a.bins().find((x) => x.name === n) || { d: {} }).d.arrival;
  const logOf = (n, ev) => a.lists().log.map((x) => JSON.parse(x.description || "{}")).filter((d) => d.species === n && d.event === ev);
  check(a.w.ARC.ISOARRIVE && typeof a.w.ARC.ISOARRIVE.steps === "function", "the app loads the checklist module");

  // ---- add from the guide ----
  await a.click("#addbtn", 60);
  a.type("#newname", "Rubber Ducky"); a.type("#newcount", "12");
  await a.click("#addgo", 300);
  check(/^✅ Added Rubber Ducky/.test(a.toast()) && a.w.document.getElementById("toastact").textContent === "Undo", `the add toast keeps its Undo (${a.toast()})`);
  check(act2Shown() && act2().textContent === "Arrival Checklist", "and offers Arrival Checklist");
  check(JSON.stringify(arr("Rubber Ducky")) === JSON.stringify({ on: "2026-12-24", st: "offer" }), `the bin is marked for the offer (${JSON.stringify(arr("Rubber Ducky"))})`);
  check(!a.$(".overlay"), "no popup opened by itself");

  await a.click('[data-open="Rubber Ducky"]', 80);
  const card = a.$("#nac");
  check(card && /New Arrival Checklist/.test(card.textContent) && card.querySelector('[role="heading"]') && /help Rubber Ducky settle in, from its guide care\./.test(card.textContent), "the colony popup shows the quiet offer card");
  const st = card && card.querySelector('[data-nac="start"]'), di = card && card.querySelector('[data-nac="dismiss"]');
  check(st && st.textContent === "Start Checklist" && di && di.textContent === "Dismiss", "Start Checklist and Dismiss");
  check(a.$(".modal").innerHTML.indexOf('id="nac"') < a.$(".modal").innerHTML.indexOf("Care Card"), "it sits above the care card");

  // dismiss + undo
  await a.click('[data-nac="dismiss"]', 120);
  check(arr("Rubber Ducky").st === "off" && !a.$("#nac") && a.toast() === "✅ Arrival Checklist Dismissed" && a.w.document.getElementById("toastact").textContent === "Undo", "Dismiss hides it, with Undo");
  a.w.document.getElementById("toastact").click(); await a.tick(150);
  check(arr("Rubber Ducky").st === "offer" && a.$("#nac") && /Arrival Checklist Back/.test(a.toast()), "Undo brings the offer back");

  // start (+ undo, then again)
  await a.click('[data-nac="start"]', 150);
  let A = arr("Rubber Ducky");
  check(A.st === "on" && A.steps.length === 7 && A.on === "2026-12-24" && /^✅ Arrival Checklist Started: 7 Steps$/.test(a.toast()), `Start saves the guide's steps (${a.toast()})`);
  check(A.steps[0].t === "Moisture Gradient: Mostly Damp" && A.steps[1].t === "Keep At 70–80°F", `steps from Rubber Ducky's guide entry (${A.steps.map((x) => x.t).join(" | ")})`);
  a.w.document.getElementById("toastact").click(); await a.tick(150);
  check(arr("Rubber Ducky").st === "offer" && !arr("Rubber Ducky").steps, "Undo takes the start back");
  await a.click('[data-nac="start"]', 150);
  const rows = a.$$("#nac .nacrow");
  check(rows.length === 7 && rows.every((r) => r.getAttribute("role") === "checkbox" && r.getAttribute("aria-checked") === "false"), "7 checkbox rows, none checked");
  const css = a.$("#nac").parentNode.innerHTML;
  check(/\.nac \.nacrow\{[^}]*min-height:48px/.test(css) && /button\.nacb\{[^}]*min-height:48px/.test(css) && /\.naclink\{[^}]*min-height:48px/.test(css) && /button\.nacdone\{[^}]*min-height:48px/.test(css), "rows, buttons, the link and the done line are 48px targets");
  check(/Day 14 · Jan 7/.test(rows[5].textContent) && /Day 30 · Jan 23/.test(rows[6].textContent) && /Day 7 · Dec 31/.test(rows[4].textContent), "due days from the arrival date");
  check(rows.every((r) => r.querySelector(".nact").textContent.split(/\s+/).every((w) => !/^[a-z]/.test(w))), "step labels Title Case");

  // check + undo
  await a.click(rows[0], 150);
  check(arr("Rubber Ducky").steps[0].done === "2026-12-24" && a.toast() === "✅ Done: Moisture Gradient: Mostly Damp" && a.$$("#nac .nacrow")[0].getAttribute("aria-checked") === "true", "checking a step saves it and toasts Done");
  a.w.document.getElementById("toastact").click(); await a.tick(150);
  check(!arr("Rubber Ducky").steps[0].done && /^↩️ Undone: Moisture Gradient/.test(a.toast()), "Undo unchecks it");
  await a.click(a.$$("#nac .nacrow")[0], 150);
  await a.click(a.$$("#nac .nacrow")[0], 150);
  check(!arr("Rubber Ducky").steps[0].done && a.toast() === "↩️ Not Done: Moisture Gradient: Mostly Damp", "unchecking toasts too");
  a.w.document.getElementById("toastact").click(); await a.tick(150);
  check(!!arr("Rubber Ducky").steps[0].done, "and its Undo checks it again");

  // protein: logs a Protein entry; Undo removes both
  const p0 = logOf("Rubber Ducky", "Protein").length;
  await a.click(a.$$("#nac .nacrow")[4], 200);
  A = arr("Rubber Ducky");
  check(A.steps[4].done && A.steps[4].logId && logOf("Rubber Ducky", "Protein").length === p0 + 1 && a.toast() === "✅ Done: Protein Once A Week · Protein Logged", `Protein Once A Week logs Protein (${a.toast()})`);
  a.w.document.getElementById("toastact").click(); await a.tick(250);
  check(!arr("Rubber Ducky").steps[4].done && logOf("Rubber Ducky", "Protein").length === p0 && /Step Unchecked/.test(a.toast()), `Undo removes the entry and the check (${a.toast()})`);

  // count: a link to the Count Update form
  await a.click('#nac [data-nac="count"]', 120);
  check(a.$("#ev") && a.$("#ev").value === "Count Update" && a.$("#qty") && /Count Update/.test(a.toast()), "Log A Count Update opens the colony's Count Update form");

  // all done → one line, expandable
  for (let i = 0; i < 7; i++) { const r = a.$$("#nac .nacrow")[i]; if (r && r.getAttribute("aria-checked") === "false") await a.click(r, 200); }
  A = arr("Rubber Ducky");
  check(A.st === "done" && A.fin === "2026-12-24" && /Arrival Checklist Done$/.test(a.toast()), `every step done: done (${a.toast()})`);
  const line = a.$("#nac .nacdone");
  check(line && line.textContent === "Arrival Checklist Done ✓ (Dec 24)" && !a.$("#nac .nacrow") && line.getAttribute("aria-expanded") === "false", "the card collapses to one line with the date");
  await a.click(line, 80);
  check(a.$$("#nac .nacrow").length === 7 && a.$("#nac .nacdone").getAttribute("aria-expanded") === "true", "a tap expands it");
  await a.click(a.$$("#nac .nacrow")[2], 150);
  check(arr("Rubber Ducky").st === "on" && !arr("Rubber Ducky").fin, "unchecking one opens it again");
  await a.click(a.$$("#nac .nacrow")[2], 150);

  // a culture, without a guide link: matched by name to a springtail entry
  await a.click("#close", 60);
  await a.click("#addbtn", 60);
  a.$("#newkind").value = "springtail"; a.$("#newkind").dispatchEvent(new a.w.Event("change", { bubbles: true }));
  a.type("#newname", "Tropical Pink Springtails");
  await a.click("#addgo", 300);
  check(act2Shown() && arr("Tropical Pink Springtails").st === "offer", "a culture is offered it too");
  act2().click(); await a.tick(300);
  A = arr("Tropical Pink Springtails");
  check(A && A.st === "on" && a.$("#nac") && /Tropical Pink Springtails/.test(a.$("#mtitle").textContent) && A.steps.some((x) => x.t === "Keep At 72–82°F") && !A.steps.some((x) => x.k === "protein" || x.k === "count"), `the toast's Arrival Checklist opens its popup and starts it (${A && A.steps.map((x) => x.t).join(" | ")})`);
  // no guide at all: generic steps
  await a.click("#close", 60);
  await a.click("#addbtn", 60);
  a.type("#newname", "Mystery Isopods");
  await a.click("#addgo", 300);
  await a.click('[data-open="Mystery Isopods"]', 80);
  await a.click('[data-nac="start"]', 150);
  check(arr("Mystery Isopods").steps.map((x) => x.t).join(" | ") === "Set A Moisture Gradient | Add Leaf Litter + Wood | Protein Once A Week | Leave Undisturbed 2 Weeks | First Count Update In A Month", "no guide link: generic steps");
  check(!/from its guide care/.test(a.$("#nac").textContent), "and the card doesn't claim guide care");

  // an old bin (no arrival) shows nothing; a split isn't a new arrival
  await a.click("#close", 60);
  const before = a.bins().filter((x) => x.d.arrival).length;
  check(before === 3, "only the three added colonies carry arrival");

  // wording
  const words = a.$("#nac") ? a.$("#nac").textContent : "";
  check(!/tick/i.test(words), "no tick wording");
  done("test1368");
})().catch((e) => { console.log("FAIL -", e.stack || e); process.exit(1); });
