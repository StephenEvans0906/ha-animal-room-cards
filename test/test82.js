// Plants (docs/PLANTS_SPEC.md): the Plants section of Edit Tank (rows, tap grid, tags, note, Remove / Restore, photo hook),
// the old Plants note read into a list only after a review, the Tank Map in the tank popup with a plant's history, Trim
// picking several plants, and a sync joining plants added on both sides by id.
// The card runs on the app stand-in (LocalHass + FishLogic over a Store), as in the phone app.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const { Store, memoryBackend } = require("../app/www/store.js");
const LocalHass = require("../app/www/localhass.js");
const FishLogic = require("../app/www/fishlogic.js");
const Sync = require("../app/www/sync.js");
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

async function boot(lists) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const local = LocalHass.createLocalHass(st, FishLogic);
  const h = { w, st, toasts: [] };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false });
  w.document.body.appendChild(card); card.hass = local.hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R, $: (id) => R.getElementById(id), q: (sel) => R.querySelector(sel), qa: (sel) => [...R.querySelectorAll(sel)],
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    tank: (n) => P(st.lists.tanks.find((x) => x.summary === n).description),
    set: (id, v, ev = "input") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    open: async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); },
    click: async (el) => { assert.ok(el, "button is there"); el.click(); await tick(); },
  });
  return h;
}
const NOTE = "Back: Rotala 'Blood Red', Ludwigia repens (added Oct 31). Mid: Crypts wendtii; Java fern on the trunk. Front: Monte Carlo";

(async () => {
  // ---- migration: the old note is shown for review, never saved silently ----
  {
    const h = await boot({ tanks: [rec("Planted", { id: "planted", name: "Planted", group: "Fish", plants: NOTE })] });
    await h.open("Planted");
    assert.ok(h.R.textContent.includes("Your Plants note lists 5 plants"), "the tank popup offers the note's plants");
    assert.strictEqual(h.tank("Planted").plants2, undefined, "opening the tank saves nothing");
    await h.click(h.$("plreview"));
    assert.ok(h.$("rows_pl"), "Check opens Edit Tank's Plants section");
    assert.ok(!h.$("ed_plants"), "no Plants text box in More Notes any more");
    const rv = h.q(".plreview");
    assert.ok(rv && rv.textContent.includes("Found 5 Plants In Your Notes: Check Them"), rv && rv.textContent);
    assert.ok(rv.textContent.includes("added Oct 31"), "a remark goes into the note");
    assert.strictEqual(h.tank("Planted").plants2, undefined, "still nothing saved");
    await h.click(h.$("pl_use"));
    assert.ok(/5 plants listed/.test(h.last()), h.last());
    assert.strictEqual(h.qa("[data-plopen]").length, 5, "five rows");
    h.$("edsave").click(); await tick(100);
    assert.ok(h.last().startsWith("✅ Saved Planted"), h.last());
    const t = h.tank("Planted");
    assert.strictEqual(t.plants, NOTE, "the old note stays");
    const by = Object.fromEntries(t.plants2.map((p) => [p.name, p]));
    assert.deepStrictEqual(Object.keys(by), ["Rotala 'Blood Red'", "Ludwigia Repens", "Crypts Wendtii", "Java Fern", "Monte Carlo"], "saved capitalized, like livestock");
    assert.deepStrictEqual(by["Rotala 'Blood Red'"].cells, ["bl", "bc", "br"], "a plant under Back gets the whole back row");
    assert.deepStrictEqual(by["Monte Carlo"].cells, ["fl", "fc", "fr"]);
    assert.deepStrictEqual(by["Crypts Wendtii"].cells, ["ml", "mc", "mr"]);
    assert.deepStrictEqual(by["Java Fern"].tags.sort(), ["wood"], "on the trunk: wood only (Emersed needs the word)");
    assert.strictEqual(by["Ludwigia Repens"].note, "added Oct 31");
    assert.ok(t.plants2.every((p) => p.id && Array.isArray(p.cells) && Array.isArray(p.tags)), "every plant has an id");
    // the Tank Map shows them
    await h.open("Planted");
    const map = h.q(".plmap");
    assert.ok(map, "Tank Map grid");
    const cells = [...map.querySelectorAll(".plcell")];
    assert.strictEqual(cells.length, 9);
    assert.ok(cells[0].textContent.includes("Back Left") && cells[0].textContent.includes("Rotala"), "back row on top");
    assert.ok(cells[8].textContent.includes("Monte Carlo"), "front row at the bottom");
    assert.ok([...h.R.querySelectorAll(".plstrip")].some((x) => x.textContent.includes("On Wood") && x.textContent.includes("Java Fern")), "a strip for On Wood");
    assert.ok(!h.$("plreview"), "no review offer once the list exists");
  }
  // ---- Start Empty: an empty list is saved on purpose, the note is kept ----
  {
    const h = await boot({ tanks: [rec("Note Only", { id: "n", name: "Note Only", group: "Fish", plants: "Java moss" })] });
    await h.open("Note Only"); await h.click(h.$("editbtn"));
    assert.ok(h.q(".plreview").textContent.includes("Found 1 Plant In Your Notes"), "singular");
    await h.click(h.$("pl_skip"));
    assert.ok(!h.q(".plreview"), "review gone");
    h.$("edsave").click(); await tick(100);
    assert.ok(h.last().startsWith("✅"), h.last());
    assert.deepStrictEqual(h.tank("Note Only").plants2, []); assert.strictEqual(h.tank("Note Only").plants, "Java moss");
  }
  // ---- a tank with no note and no list: an untouched Edit Tank writes nothing ----
  {
    const h = await boot({ tanks: [rec("Bare", { id: "b", name: "Bare", group: "Fish", wcDays: 30 })] });
    await h.open("Bare"); assert.ok(!h.q(".modal").textContent.includes("Tank Map"), "no Tank Map without plants");
    await h.click(h.$("editbtn"));
    assert.ok(h.$("rows_pl").textContent.includes("No plants listed yet."));
    h.$("edsave").click(); await tick(100);
    assert.strictEqual(h.last(), "No Changes"); assert.strictEqual(h.tank("Bare").plants2, undefined, "no plant list written");
  }
  // ---- add, edit, remove, restore; names escaped; a trim with several plants; history follows a rename ----
  {
    const h = await boot({ tanks: [rec("Scape", { id: "scape", name: "Scape", group: "Fish" })] });
    await h.open("Scape"); await h.click(h.$("editbtn"));
    await h.click(h.$("pl_add"));
    assert.ok(h.q(".pled"), "a new plant opens its editor");
    assert.ok(!h.q(".pled .phbtn") && h.q(".pled").textContent.includes("Save To Add Photos"), "no photo button until the plant is saved");
    // a name is needed before Done
    await h.click(h.$("pl_done")); assert.strictEqual(h.last(), "⚠️ Give The Plant A Name");
    h.set("pl_name", "Rotala <b>x</b>");
    await h.click(h.q('[data-plcell="bl"]')); await h.click(h.q('[data-plcell="bc"]'));
    assert.strictEqual(h.q('[data-plcell="bl"]').getAttribute("aria-pressed"), "true");
    await h.click(h.q('[data-pltag="floating"]')); await h.click(h.q('[data-pltag="floating"]')); await h.click(h.q('[data-pltag="rock"]'));
    h.set("pl_note", "  from the club  ");
    await h.click(h.$("pl_done"));
    const row = h.q("[data-plopen]");
    assert.ok(row.textContent.includes("Rotala <b>x</b>") && !row.querySelector("b"), "the name is shown as text");
    assert.strictEqual(row.querySelectorAll(".plmini i.on").length, 2, "mini grid shows two cells");
    assert.ok(row.textContent.includes("On Rock"));
    await h.click(h.$("pl_add")); h.set("pl_name", "ludwigia"); await h.click(h.q('[data-plcell="mc"]')); await h.click(h.$("pl_done"));
    // the same name twice is refused
    await h.click(h.$("pl_add")); h.set("pl_name", "ludwigia "); h.$("edsave").click(); await tick(100);
    assert.ok(/Is In The Plant List Twice: Give Each A Different Name/.test(h.last()), h.last());
    await h.click(h.$("pl_rm")); assert.ok(/^Removed ludwigia/.test(h.last()), "an unsaved plant just goes");
    h.$("edsave").click(); await tick(100);
    assert.ok(h.last().startsWith("✅ Saved Scape"), h.last());
    let t = h.tank("Scape");
    assert.strictEqual(t.plants2.length, 2);
    assert.strictEqual(t.plants2[1].name, "Ludwigia", "plant names are saved capitalized, like livestock (typed \"ludwigia\")");
    const rot = t.plants2[0];
    assert.deepStrictEqual([rot.name, rot.cells, rot.tags, rot.note], ["Rotala <b>x</b>", ["bl", "bc"], ["rock"], "from the club"]);
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(rot.added), "added date kept");
    // Trim: the quick button opens the form; pick both plants, plus a free-text extra
    await h.open("Scape");
    await h.click(h.q("[data-trimform]"));
    assert.strictEqual(h.$("ev").value, "trim");
    assert.ok(!h.q(".trimwhat b"), "plant names in the picker are text");
    for (const b of h.qa("[data-trimpl]")) b.click();
    assert.ok(h.qa("[data-trimpl]").every((b) => b.getAttribute("aria-pressed") === "true"));
    h.set("f_what", "Hornwort"); h.set("fnote", "20 stems, 10 sold");
    h.$("logbtn").click(); await tick(100);
    assert.ok(h.last().startsWith("✅"), h.last());
    let lg = h.st.lists.log.map((x) => ({ s: x.summary, d: P(x.description) })).find((x) => x.d.type === "trim");
    assert.ok(lg.s.includes("Trim · Rotala <b>x</b>, Ludwigia, Hornwort"), lg.s);
    assert.deepStrictEqual(lg.d.plantIds, t.plants2.map((p) => p.id));
    assert.strictEqual(lg.d.note, "20 stems, 10 sold");
    assert.ok(h.qa("[data-trimpl]").every((b) => b.getAttribute("aria-pressed") === "false"), "picker cleared after logging");
    // a typed name that is one of the plants is linked too
    h.set("ev", "trim", "change"); await tick(); h.set("f_what", "ludwigia"); h.$("logbtn").click(); await tick(100);
    lg = h.st.lists.log.map((x) => P(x.description)).filter((x) => x.type === "trim").pop();
    assert.strictEqual(lg.what, "Ludwigia"); assert.deepStrictEqual(lg.plantIds, [t.plants2[1].id]);
    // history: tap a plant on the map
    await h.click(h.qa("[data-plhist]").find((b) => b.textContent === "Ludwigia"));
    let hist = h.q(".plhist");
    assert.ok(hist && hist.textContent.includes("Trims2 · Last"), hist && hist.textContent);
    assert.ok(hist.textContent.includes("Added"));
    // rename it: the history stays (linked by id)
    await h.click(h.$("editbtn"));
    await h.click(h.qa("[data-plopen]").find((b) => b.textContent.includes("Ludwigia")));
    h.set("pl_name", "Ludwigia Super Red"); await h.click(h.$("pl_done"));
    h.$("edsave").click(); await tick(100);
    await h.open("Scape");
    await h.click(h.qa("[data-plhist]").find((b) => b.textContent === "Ludwigia Super Red"));
    assert.ok(h.q(".plhist").textContent.includes("Trims2 · Last"), "renamed plant keeps its trims");
    // remove a saved plant: kept with a gone date, shown under Removed; Restore saves at once
    await h.click(h.$("editbtn"));
    await h.click(h.qa("[data-plopen]").find((b) => b.textContent.includes("Rotala")));
    await h.click(h.$("pl_rm"));
    assert.ok(h.q("[data-plundo]"), "Removed list in Edit Tank");
    h.$("edsave").click(); await tick(100);
    t = h.tank("Scape");
    assert.strictEqual(t.plants2.length, 2, "a removed plant stays in the record");
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(t.plants2[0].gone), "gone: date");
    await h.open("Scape");
    assert.ok(!h.q(".plmap").textContent.includes("Rotala"), "not on the map");
    const rs = h.q("[data-plrestore]"); assert.ok(rs, "Removed list in the tank popup");
    rs.click(); await tick(100);
    assert.strictEqual(h.last(), "✅ Restored Rotala <b>x</b>");
    assert.strictEqual(h.tank("Scape").plants2[0].gone, undefined, "restored");
    // a trim on a tank with no plants still logs as before (test51)
  }
  // ---- sync: both sides changed the tank: the newer wins, plants only the other side has are joined by id ----
  {
    const item = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J(d) });
    const empty = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
    const base = { id: "a", name: "A", livestock: [], plants2: [{ id: "p1", name: "Rotala", cells: ["bl"], tags: [] }], updated: 1 };
    const was = { tanks: [item("A", base)] };
    const phone = { ...empty(), tanks: [item("A", { ...base, plants2: [{ id: "p1", name: "Rotala Red", cells: ["bl"], tags: [] }, { id: "p2", name: "Moss", cells: [], tags: ["wood"] }], updated: 9 })] };
    const ha = { ...empty(), tanks: [item("A", { ...base, plants2: [{ id: "p1", name: "Rotala HA", cells: ["bl", "bc"], tags: [] }, { id: "p3", name: "Frogbit", cells: [], tags: ["floating"] }], wcDays: 3, updated: 5 })] };
    const p = Sync.planSync({ phone, ha, base: Sync.baseOf(was) });
    const toHA = P(p.haOps[0].description), toPhone = P(p.phoneOps[0].description);
    assert.deepStrictEqual(toHA.plants2.map((x) => x.name), ["Rotala Red", "Moss", "Frogbit"], "newer side's plant wins, the other's new plant is added");
    assert.deepStrictEqual(toPhone, toHA, "both sides get the joined record");
  }
  console.log("test82 ok");
})().catch((e) => { console.error(e); process.exit(1); });
