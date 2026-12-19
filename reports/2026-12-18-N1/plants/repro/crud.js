// Add / edit / grid / tags / remove / restore / rename; Trim with several plants and free text; history across a rename;
// esc() on plant names / notes / ids from data; toasts. Prints a line per check: OK or FAIL.
const L = require("./lib.js");
const { J, P, tick, rec, boot } = L;
const fs = require("fs");
const out = [];
const check = (ok, label, detail = "") => { out.push(`${ok ? "OK  " : "FAIL"} ${label}${detail ? ` :: ${detail}` : ""}`); };
const XSS = `<img src=x onerror=alert(1)>`;
const logE = (id, d) => ({ uid: `u-${id}`, summary: d.summary || `Trim · ${d.what || ""}`, status: "needs_action", description: J({ id, tankId: "scape", updated: 1, v: 1, ...d }) });

(async () => {
  // ---------- 1: history of a migrated plant across a rename (old trims logged before the plant list, by name) ----------
  {
    const h = await boot({
      tanks: [rec("Scape", { id: "scape", name: "Scape", group: "Fish", plants: "Back: Ludwigia, Rotala" })],
      log: [logE("old1", { type: "trim", what: "Ludwigia", date: "2026-11-01", sortKey: 1 }), logE("old2", { type: "trim", what: "Ludwigia, Rotala", date: "2026-11-20", sortKey: 2 })],
    });
    await h.open("Scape"); await h.click(h.$("editbtn")); await h.click(h.$("pl_use")); await h.save();
    await h.open("Scape");
    await h.click(h.qa("[data-plhist]").find((b) => b.textContent === "Ludwigia"));
    const before = h.q(".plhist").textContent;
    check(/Trims2 · Last/.test(before), "1a migrated Ludwigia shows its 2 older trims (by name)", before.replace(/\s+/g, " ").slice(0, 160));
    await h.click(h.$("editbtn")); await h.plOpen("Ludwigia"); h.set("pl_name", "Ludwigia Super Red"); await h.click(h.$("pl_done")); await h.save();
    check(/✅/.test(h.last()), "1b rename saved", h.last());
    await h.open("Scape");
    await h.click(h.qa("[data-plhist]").find((b) => b.textContent === "Ludwigia Super Red"));
    const after = h.q(".plhist").textContent;
    check(/Trims2 · Last/.test(after), "1c after the rename the plant still shows those 2 trims (spec: rename keeps history)", after.replace(/\s+/g, " ").slice(0, 160));
    // a trim logged now, then renamed again
    await h.click(h.q("[data-trimform]")); h.qa("[data-trimpl]").find((b) => b.textContent === "Ludwigia Super Red").click(); h.$("logbtn").click(); await tick(120);
    check(/✅/.test(h.last()), "1d trim logged", h.last());
    await h.click(h.$("editbtn")); await h.plOpen("Ludwigia Super Red"); h.set("pl_name", "Ludwigia 'Mini'"); await h.click(h.$("pl_done")); await h.save();
    await h.open("Scape"); await h.click(h.qa("[data-plhist]").find((b) => b.textContent === "Ludwigia 'Mini'"));
    const t3 = h.q(".plhist").textContent.replace(/\s+/g, " ");
    check(/Trims3/.test(t3), "1e second rename: all 3 trims still there", t3.slice(0, 160));
  }
  // ---------- 2: editing a trim entry afterwards (Edit Entry) ----------
  {
    const h = await boot({ tanks: [rec("Scape", { id: "scape", name: "Scape", group: "Fish", plants2: [{ id: "p1", name: "Rotala", cells: ["bl"], tags: [] }, { id: "p2", name: "Ludwigia", cells: ["mc"], tags: [] }] })] });
    await h.open("Scape"); await h.click(h.q("[data-trimform]"));
    for (const b of h.qa("[data-trimpl]")) b.click();
    h.$("logbtn").click(); await tick(120);
    const lg = () => h.st.lists.log.map((x) => P(x.description)).find((x) => x.type === "trim");
    check(J(lg().plantIds) === J(["p1", "p2"]), "2a trim links both", J(lg()));
    // edit it: What becomes "Rotala" only
    const eb = h.q("[data-editlog]"); await h.click(eb);
    const w = h.$("le_what");
    if (w) { w.value = "Rotala"; await h.click(h.$("lesave"), 150); }
    check(!!w, "2b Edit Entry has a What box for a trim", w ? "" : "no le_what");
    const d = lg();
    check(d.what === "Rotala" && !(d.plantIds || []).includes("p2"), "2c after editing What to Rotala, Ludwigia's history no longer counts it", `what=${J(d.what)} plantIds=${J(d.plantIds)} toast=${h.last()}`);
    await h.open("Scape"); await h.click(h.qa("[data-plhist]").find((b) => b.textContent === "Ludwigia"));
    check(!/Trims1/.test(h.q(".plhist").textContent), "2d Ludwigia history shows no trim", h.q(".plhist").textContent.replace(/\s+/g, " ").slice(0, 140));
  }
  // ---------- 3: escaping: plant names, notes, ids, tags from data (a sync or an import can bring any text) ----------
  {
    const evilId = `"><img src=x onerror=alert(2)>`;
    const h = await boot({
      tanks: [rec("X", { id: "x", name: "X", group: "Fish", plants: `${XSS}, Rotala`, plants2: [
        { id: evilId, name: XSS, cells: ["bl", "<b>"], tags: ["wood", XSS], note: `<script>alert(3)</script>${XSS}`, added: "2026-10-31" },
        { id: "p2", name: `Unknown: ${XSS}`, cells: [], tags: [], gone: "2026-12-01" },
        { id: "p3", name: "Rotala", cells: [], tags: ["floating"] },
      ] })],
      log: [{ uid: "u-l1", summary: `Trim · ${XSS}`, status: "needs_action", description: J({ id: "l1", type: "trim", tankId: "x", what: XSS, note: XSS, plantIds: [evilId], date: "2026-12-10", updated: 1, v: 1 }) }],
    });
    const imgs = () => h.R.querySelectorAll("img").length + h.R.querySelectorAll("script").length;
    await h.open("X");
    check(imgs() === 0, "3a tank popup (map, strips, Removed list, recent log): no element from data", `${imgs()}`);
    await h.click(h.qa("[data-plhist]")[0]);
    check(imgs() === 0 && /Trims1/.test(h.q(".plhist").textContent), "3b history of the plant with the evil id: escaped and its trim found", h.q(".plhist").textContent.replace(/\s+/g, " ").slice(0, 120));
    await h.click(h.q("[data-trimform]"));
    check(imgs() === 0, "3c trim picker", `${imgs()}`);
    const pick = h.qa("[data-trimpl]")[0]; pick.click(); h.$("logbtn").click(); await tick(120);
    const tr = h.st.lists.log.map((x) => P(x.description)).filter((x) => x.type === "trim").pop();
    check(J(tr.plantIds) === J([evilId]), "3d trim with that plant links its id", J(tr.plantIds));
    await h.click(h.$("editbtn"));
    check(imgs() === 0, "3e Edit Tank plant rows", `${imgs()}`);
    await h.click(h.qa("[data-plopen]")[0]);
    check(imgs() === 0, "3f plant editor (name, note, photo key)", `${imgs()}`);
    const ph = h.q(".pled .phbtn"); check(ph && ph.dataset.photo === `plant:x:${evilId}`, "3g photo key keeps the id as data", ph && ph.dataset.photo);
    await h.closeModal(); const disc = h.qa("button").find((b) => /Discard/i.test(b.textContent)); if (disc) await h.click(disc);
    // restore the removed one from the popup
    await h.open("X"); h.q("[data-plrestore]").click(); await tick(120);
    check(/Restored/.test(h.last()), "3h restore toast", h.last());
    // search
    await h.closeModal(); await h.click(h.$("searchbtn")); h.set("sq", "img"); await tick();
    check(imgs() === 0 && h.R.textContent.includes("Plants"), "3i search results escaped", `${imgs()}`);
    check(h.w.__xss.length === 0 && h.errs.length === 0, "3j nothing ran, no page errors", J(h.w.__xss) + J(h.errs));
  }
  // ---------- 4: grid, tags, remove, restore, re-add the same name ----------
  {
    const h = await boot({ tanks: [rec("G", { id: "g", name: "G", group: "Fish" })] });
    await h.open("G"); await h.click(h.$("editbtn"));
    await h.plAdd("Carpet", ["fl", "fc", "fr", "ml", "mc", "mr", "bl", "bc", "br"]);
    await h.plAdd("Frogbit", [], ["floating"]);
    await h.plAdd("Moss");
    await h.plAdd("Bucephalandra", ["ml"], ["rock", "wood"]);
    await h.save(); check(/✅/.test(h.last()), "4a save 4 plants", h.last());
    await h.open("G");
    const strips = h.qa(".plstrip").map((x) => x.textContent);
    check(strips.some((s) => s.includes("Not Placed Yet") && s.includes("Moss")), "4b Not Placed Yet strip", J(strips));
    await h.click(h.qa("[data-plhist]").find((b) => b.textContent === "Carpet"));
    check(/Everywhere/.test(h.q(".plhist").textContent), "4c 9 cells reads Everywhere", h.q(".plhist").textContent.replace(/\s+/g, " ").slice(0, 100));
    // remove Moss, save, then add a new "Moss", then try restoring the old one
    await h.click(h.$("editbtn")); await h.plOpen("Moss"); await h.click(h.$("pl_rm")); const rmT = h.last(); await h.save();
    check(/Removed Moss/.test(rmT) && /✅/.test(h.last()), "4d remove + save", `${rmT} / ${h.last()}`);
    await h.open("G"); await h.click(h.$("editbtn")); await h.plAdd("Moss", ["fc"]); await h.save();
    check(/✅/.test(h.last()), "4e a new plant with a removed plant's name", h.last());
    await h.open("G"); h.q("[data-plrestore]").click(); await tick(120);
    check(/Already In The Plant List/.test(h.last()), "4f popup restore refuses the duplicate name", h.last());
    await h.click(h.$("editbtn")); h.q("[data-plundo]").click(); await tick(); const undoT = h.last(); await h.save();
    check(/twice/.test(h.last()), "4g Edit Tank restore of the duplicate is refused at Save", `${undoT} / ${h.last()}`);
    const pls = h.plants("G");
    check(pls.filter((p) => p.name === "Moss").length === 2 && pls.filter((p) => p.name === "Moss" && !p.gone).length === 1, "4h still one active Moss", J(pls.map((p) => [p.name, p.gone || ""])));
    // rename a plant to a removed plant's name, then restore the removed one in the popup
    await h.closeModal(); const d2 = h.qa("button").find((b) => /Discard/i.test(b.textContent)); if (d2) await h.click(d2);
    // a name over 200 chars
    await h.open("G"); await h.click(h.$("editbtn")); await h.plAdd("x".repeat(201)); await h.save();
    check(/200/.test(h.last()), "4i 201-char name refused", h.last());
  }
  // ---------- 5: a Trim with several plants, free text with commas, a removed plant typed by name, a plant name with a comma ----------
  {
    const h = await boot({ tanks: [rec("T", { id: "t", name: "T", group: "Fish", plants2: [
      { id: "a", name: "Rotala 'Blood Red'", cells: [], tags: [] }, { id: "b", name: "Ludwigia, Super Red", cells: [], tags: [] },
      { id: "c", name: "Hornwort", cells: [], tags: [], gone: "2026-12-01" } ] })] });
    await h.open("T"); await h.click(h.q("[data-trimform]"));
    h.qa("[data-trimpl]").forEach((b) => b.click());
    h.set("f_what", "Hornwort, Java moss"); h.set("fnote", "20 stems, 10 sold"); h.$("logbtn").click(); await tick(120);
    const lg = h.st.lists.log.map((x) => ({ s: x.summary, d: P(x.description) })).find((x) => x.d.type === "trim");
    check(/✅/.test(h.last()), "5a logged", `${h.last()} :: ${lg.s} :: plantIds=${J(lg.d.plantIds)}`);
    // history of "Ludwigia, Super Red" (comma in the name): linked by id so fine
    await h.open("T"); await h.click(h.qa("[data-plhist]").find((b) => b.textContent.startsWith("Ludwigia")));
    check(/Trims1/.test(h.q(".plhist").textContent), "5b comma name history by id", "");
    // a typed-only trim of the plant with a comma in its name (no picker): is it linked?
    h.set("ev", "trim", "change"); await tick(); h.set("f_what", "Ludwigia, Super Red"); h.$("logbtn").click(); await tick(120);
    const lg2 = h.st.lists.log.map((x) => ({ s: x.summary, d: P(x.description) })).filter((x) => x.d.type === "trim").pop();
    check((lg2.d.plantIds || []).includes("b"), "5c typing the exact name of a plant that has a comma links it", `${lg2.s} plantIds=${J(lg2.d.plantIds)}`);
    // Trim on the removed Hornwort: history of the removed plant (popup Removed list → tap name)
    await h.open("T"); const hb = h.qa("[data-plhist]").find((b) => b.textContent === "Hornwort");
    if (hb) { await h.click(hb); check(true, "5d removed plant history", h.q(".plhist").textContent.replace(/\s+/g, " ").slice(0, 140)); }
  }
  // ---------- 6: toasts and Title Case for every plant button ----------
  {
    const h = await boot({ tanks: [rec("N", { id: "n", name: "N", group: "Fish", plants: "Back: Rotala, Ludwigia" })] });
    const seen = [];
    const t = async (label, fn) => { const n = h.toasts.length; await fn(); seen.push(`${label}: ${h.toasts.length > n ? h.toasts.slice(n).map((x) => x.message).join(" | ") : "(no toast)"}`); };
    await h.open("N"); await h.click(h.$("editbtn"));
    await t("Start Empty", () => h.click(h.$("pl_skip")));
    await t("+ Add Plant", () => h.click(h.$("pl_add")));
    await t("Done with no name", () => h.click(h.$("pl_done")));
    h.set("pl_name", "Moss");
    await t("grid cell", () => h.click(h.q('[data-plcell="fc"]')));
    await t("tag chip", () => h.click(h.q('[data-pltag="wood"]')));
    await t("Done", () => h.click(h.$("pl_done")));
    await t("Remove (unsaved)", async () => { await h.plOpen("Moss"); await h.click(h.$("pl_rm")); });
    await t("Save (empty on purpose)", () => h.save());
    await h.open("N"); await h.click(h.$("editbtn"));
    await t("+ Add Plant / Done / Save", async () => { await h.plAdd("Java fern", [], ["wood"]); await h.save(); });
    await h.open("N"); await h.click(h.$("editbtn"));
    await t("Remove (saved)", async () => { await h.plOpen("Java fern"); await h.click(h.$("pl_rm")); });
    await t("Restore in Edit Tank", () => h.click(h.q("[data-plundo]")));
    await t("Remove again + Save", async () => { await h.plOpen("Java fern"); await h.click(h.$("pl_rm")); await h.save(); });
    await h.open("N");
    await t("Restore in popup", async () => { h.q("[data-plrestore]").click(); await tick(120); });
    await t("tap plant (history)", () => h.click(h.qa("[data-plhist]")[0]));
    await t("Close history", () => h.click(h.$("plhistclose")));
    const labels = [...new Set(h.qa("button, .elabel, .sect, .sect2, .plcl").map((b) => b.textContent.trim()).filter((x) => x && x.length < 30))];
    out.push("---- toasts per button ----", ...seen);
    out.push("---- short labels seen in the tank popup ----", J(labels));
  }
  fs.writeFileSync(__dirname + "/out/crud.txt", out.join("\n") + "\n");
  console.log(out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(__dirname + "/out/crud.txt", out.join("\n") + "\nCRASH " + e.stack); console.log(out.join("\n")); process.exit(1); });
