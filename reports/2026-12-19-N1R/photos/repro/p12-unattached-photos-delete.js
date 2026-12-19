// N1R: Export -> "N Photos Not Attached To Anything" -> Delete. What counts as unattached, and does Delete ever take a
// photo of something that still exists (a plant merged into another on sync / in Edit Tank, an archived tank, a removed
// plant, an old row with no id yet, a planned tank)?
const path = require("path");
const { REPO, J, tick, rec, IMG2, boot2 } = require("./h2.js");
const Sync = require(path.join(REPO, "app/www/sync.js"));
const openExport = async (h) => { h.card._state.modal = "export"; h.card._render(); await tick(120); };
const orphanText = (h) => { const b = h.R.getElementById("phorph"); return b ? b.textContent.trim() : "(no box)"; };
(async () => {
  // A. one of everything
  {
    const lists = { tanks: [
      rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [{ name: "Neon", count: 5, base: { rid: "r-ta-neon", n: 5, ids: [] } }, { name: "Otocinclus", count: 3 }],
        gone: ["r-ta-guppy"], plants2: [{ id: "p1", name: "Java Fern", added: "2026-01-01" }, { id: "p2", name: "Anubias", gone: "2026-11-01" }] }),
      rec("Old 10", { id: "tz", name: "Old 10", group: "Fish", archived: true, livestock: [{ name: "Betta", count: 1, base: { rid: "r-tz-betta", n: 1, ids: [] } }] }),
      rec("Next 75", { id: "tp", name: "Next 75", group: "Fish", planned: true, livestock: [{ name: "🦐", count: null }] }),
    ] };
    const h = await boot2(lists); const P = h.w.ARC.photos;
    const keys = { "tank:ta": "tank", "row:ta:r-ta-neon": "row with id", "row:ta:r-ta-otocinclus": "old row, id it will get", "plant:ta:p1": "plant",
      "plant:ta:p2": "removed plant", "tank:tz": "archived tank", "row:tz:r-tz-betta": "archived tank's row", "tank:tp": "planned tank", "row:tp:r-tp-u2rv4": "planned tank's emoji row",
      "row:ta:r-ta-guppy": "removed row", "tank:tdel": "deleted tank", "plant:ta:pl-never": "plant never saved", "row:ta:r-ta-otocinclu": "old N1 drifted key" };
    for (const k of Object.keys(keys)) await P.add(k, IMG2(k));
    await openExport(h);
    console.log("A shown:", J(orphanText(h)));
    const asked = []; h.w.confirm = (m) => { asked.push(m); return true; };
    h.R.getElementById("phorphdel").click(); await tick(150);
    const left = new Set((await P.all()).map((x) => x.key));
    console.log("A asked:", J(asked), "| toast:", J(h.last()));
    console.log("A deleted:", J(Object.keys(keys).filter((k) => !left.has(k)).map((k) => keys[k])));
    console.log("A kept:", J(Object.keys(keys).filter((k) => left.has(k)).map((k) => keys[k])));
    console.log("A after delete shown:", J(orphanText(h)));
    // No in the question
    await P.add("tank:tdel2", IMG2("x")); h.card._render(); await tick(120);
    h.w.confirm = () => false; h.R.getElementById("phorphdel").click(); await tick(100);
    console.log("A No:", J({ toast: h.last(), stillThere: (await P.list("tank:tdel2")).length }));
  }
  // B. a plant merged into another (sync join: both devices added "Rotala"; this phone's copy is the newer one)
  {
    const mine = { id: "p2", name: "Rotala", added: "2026-12-01", upd: 5 }, theirs = { id: "p1", name: "rotala ", added: "2026-11-01", upd: 4 };
    const merged = Sync.mergePlants([theirs, mine]).list;
    const lists = { tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [], plants2: merged })] };
    const h = await boot2(lists); const P = h.w.ARC.photos;
    // the photo was taken on this phone of its own Rotala (p2) before the sync
    await P.add("plant:ta:p2", IMG2("rotala"));
    await h.open("Main 40"); await tick(100);
    const plantThumbs = [...h.R.querySelectorAll("#ov [data-thumb^='plant:']")].map((x) => [x.dataset.thumb, !!x.querySelector("img")]);
    h.card._state.open = null; await openExport(h);
    console.log("B merged plant:", J({ plants2: merged.map((p) => ({ id: p.id, name: p.name, ids: p.ids })), thumbsInTank: plantThumbs, exportSays: orphanText(h) }));
    h.w.confirm = () => true; h.R.getElementById("phorphdel")?.click(); await tick(120);
    console.log("B after Delete: photo of the merged Rotala still stored:", (await P.list("plant:ta:p2")).length);
  }
  // C. the same through Edit Tank's merge ("Merged 2 Rotala Rows"): two same-name plants a sync left, Edit Tank saved
  {
    const lists = { tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [], plants2: [{ id: "p1", name: "Rotala", added: "2026-11-01" }, { id: "p2", name: "Rotala", added: "2026-12-01" }] })] };
    const h = await boot2(lists); const P = h.w.ARC.photos;
    await P.add("plant:ta:p2", IMG2("rotala2"));
    await h.open("Main 40"); await tick(60);
    const t = JSON.parse(h.st.lists.tanks[0].description);
    const before = [...h.R.querySelectorAll("#ov [data-thumb='plant:ta:p2'] img")].length;
    // Edit Tank -> Save with nothing changed
    const edit = h.R.querySelector("#ov [id^='edit'], #ov button[data-edit]") || [...h.R.querySelectorAll("#ov button")].find((b) => /Edit/.test(b.textContent));
    edit && edit.click(); await tick(100);
    const save = [...h.R.querySelectorAll("#ov button")].find((b) => /^Save/.test(b.textContent.trim()));
    save && save.click(); await tick(250);
    const t2 = JSON.parse(h.st.lists.tanks[0].description);
    h.card._state.open = null; await openExport(h);
    console.log("C Edit Tank merge:", J({ toasts: h.toasts.map((x) => x.message), plantsAfter: (t2.plants2 || []).map((p) => ({ id: p.id, ids: p.ids })), p2ThumbBefore: before, exportSays: orphanText(h) }));
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
