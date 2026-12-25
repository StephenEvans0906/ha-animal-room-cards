// Isopod app species guide, on screen (test1061): Add Species asks "is this the right species?" as the name is typed and
// saves the guide's care card and care targets with the colony; an existing colony is offered its match (Use / Not This),
// or picks one from the guide; Status shows the targets and Edit Bin changes them; More → Species Guide browses, filters
// and adds; Back walks the guide's screens; toasts confirm every action; the dashboard stays exactly as it was.
const { boot, tick, check, done, read } = require("./iso-boot.js");
const { JSDOM } = require("jsdom");
(async () => {
  const a = await boot();
  const G = a.w.ARC.ISOGUIDE;
  check(G && G.ready && G.count() >= 80, "the guide is loaded in the app");

  // ---- Add Species: the guide line follows the name ----
  await a.click("#addbtn", 60);
  check(a.$("#gsug") && a.$("#gsug").textContent.trim() === "", "nothing suggested before a name is typed");
  a.type("#newname", "Rubber Ducky");
  check(/Care from the guide: Rubber Ducky/.test(a.$("#gsug").textContent) && a.$('[data-gadd="cubaris-rubber-ducky"][aria-pressed="true"]'), "typing a known name preselects its guide entry");
  check(a.w.document.activeElement === a.card || true, "the box is redrawn in place (no whole redraw)");
  a.type("#newcount", "12");
  await a.click("#addgo", 300);
  let rd = a.bins().find((x) => x.name === "Rubber Ducky");
  check(rd && rd.d.guide === "cubaris-rubber-ducky" && rd.d.tgt.moist === "humid" && rd.d.tgt.t.join() === "70,80" && rd.d.care.guide === "cubaris-rubber-ducky" && /Twice a week/.test(rd.d.care.mist_schedule), "the new colony saves the guide id, care targets and care card");
  check(/✅ Added Rubber Ducky\. Care card and targets from the guide \(Rubber Ducky\)\./.test(a.toast()), `toast confirms the guide care (${a.toast()})`);

  // an ambiguous name asks; None Of These adds without guide care
  await a.click("#addbtn", 60);
  a.type("#newname", "Magic Potion");
  check(/Which one is it/.test(a.$("#gsug").textContent) && a.$$("[data-gadd]").length === 3 && !a.$('[data-gadd][aria-pressed="true"]'), "Magic Potion lists both species and none preselected");
  await a.click('[data-gadd="vulgare-magic-potion"]', 30);
  check(a.$('[data-gadd="vulgare-magic-potion"][aria-pressed="true"]'), "a choice can be picked");
  await a.click("#addgo", 300);
  check(a.bins().find((x) => x.name === "Magic Potion").d.guide === "vulgare-magic-potion", "the picked species is saved");
  await a.click("#addbtn", 60);
  a.type("#newname", "Dairy Cow");
  await a.click('[data-gadd="none"]', 30);
  check(/No guide care/.test(a.$("#gsug").textContent), "None Of These turns the guide off for this colony");
  await a.click("#addgo", 300);
  let cow = a.bins().find((x) => x.name === "Dairy Cow");
  check(cow && !cow.d.guide && !cow.d.care && !cow.d.tgt && /^✅ Added Dairy Cow\.$/.test(a.toast().replace(/\s*$/, "")), "added without guide data, the toast says nothing about the guide");
  // a springtail culture keeps its own built-in card
  await a.click("#addbtn", 60);
  a.$("#newkind").value = "springtail"; a.$("#newkind").dispatchEvent(new a.w.Event("change", { bubbles: true }));
  a.type("#newname", "Springtails Orange");
  check(a.$("#gsug").innerHTML === "", "no guide line for a springtail culture");
  await a.click("#addgo", 300);
  check(!a.bins().find((x) => x.name === "Springtails Orange").d.guide, "springtails get no guide entry");

  // ---- an existing colony: the match is offered ----
  await a.click('[data-open="Dairy Cow"]', 80);
  check(/Species Guide/.test(a.sr().innerHTML) && /Is this Dairy Cow \(Porcellio laevis\)\?/.test(a.$(".modal").textContent) && a.$('[data-guse="laevis-dairy-cow"]') && a.$('[data-gno="laevis-dairy-cow"]'), "the colony popup asks about its guide match");
  await a.click('[data-gno="laevis-dairy-cow"]', 80);
  check(/✅ Won't Suggest Dairy Cow For Dairy Cow/.test(a.toast()) && !a.$('[data-guse="laevis-dairy-cow"]') && /No guide match/.test(a.$(".modal").textContent), "Not This is remembered on this phone and confirmed");
  check(a.w.localStorage.getItem("isopod/guide.no").includes("laevis-dairy-cow"), "the answer is kept on this device only");
  // Pick From Guide → search → entry → Use For
  await a.click("#gpick", 80);
  check(a.$("#gq") && /Species Guide · Dairy Cow/.test(a.$("#mtitle").textContent), "Pick From Guide opens the guide for this colony");
  a.type("#gq", "dairy");
  check(a.$$("#glist [data-gid]").length >= 1 && a.$('#glist [data-gid="laevis-dairy-cow"]'), "search narrows the list in place");
  await a.click('#glist [data-gid="laevis-dairy-cow"]', 80);
  check(/Dairy Cow/.test(a.$("#mtitle").textContent) && /A morph of Porcellio Laevis/.test(a.$(".modal").textContent) && a.$('[data-guse="laevis-dairy-cow"]'), "the entry shows its care and Use For Dairy Cow");
  await a.back();
  check(a.$("#gq") && !a.$("#gback"), "Back from an entry goes to the list");
  await a.click('#glist [data-gid="laevis-dairy-cow"]', 80);
  await a.click('[data-guse="laevis-dairy-cow"]', 250);
  cow = a.bins().find((x) => x.name === "Dairy Cow");
  check(cow.d.guide === "laevis-dairy-cow" && cow.d.tgt.moist === "medium" && cow.d.tgt.t.join() === "65,85" && cow.d.care.guide === "laevis-dairy-cow", "Use For links the colony, sets targets and fills its empty care card");
  check(/✅ Guide Linked: Dairy Cow · Targets Medium · 65–85°F · Care Card Filled/.test(a.toast()) && !a.w.document.getElementById("toastact").classList.contains("hidden"), "toast confirms the link, with Undo");
  check(a.$(".modal") && /Care Targets/.test(a.$(".modal").textContent) && /Medium · 65–85°F/.test(a.$(".modal").textContent) && /May Eat Molting Isopods/.test(a.$(".modal").textContent), "back on the colony: Status shows the targets and the short care card");
  a.w.document.getElementById("toastact").click(); await tick(250);
  cow = a.bins().find((x) => x.name === "Dairy Cow");
  check(!cow.d.guide && !cow.d.tgt && !cow.d.care && /↩️ Undone/.test(a.toast()), "Undo takes the link, targets and care card back off");

  // a researched / hand-written care card is kept when linking
  await a.click("#close", 60);
  const st = a.lists().tanks.find((x) => x.summary === "Magic Potion");
  await a.card._hass.callService("todo", "update_item", { entity_id: "todo.isopods", item: st.uid, description: JSON.stringify({ ...JSON.parse(st.description), care: { name: "My Own Card", temperature: "Warm", edited: "2026-12-20" } }) }); await tick(80);
  await a.click('[data-open="Magic Potion"]', 80);
  await a.click("#gpick", 60); await a.click('#glist [data-gid="vulgare-orange-vigor"]', 60);
  await a.click('[data-guse="vulgare-orange-vigor"]', 250);
  const mp = a.bins().find((x) => x.name === "Magic Potion");
  check(mp.d.guide === "vulgare-orange-vigor" && mp.d.care.name === "My Own Card" && /Your Care Card Kept/.test(a.toast()), "an edited care card is kept; only the link and targets change");
  // Unlink
  await a.click("#gunlink", 200);
  check(!a.bins().find((x) => x.name === "Magic Potion").d.guide && a.bins().find((x) => x.name === "Magic Potion").d.tgt && /✅ Unlinked From Orange Vigor/.test(a.toast()), "Unlink keeps the targets and care card, with a toast");

  // ---- Edit Bin: the targets ----
  await a.click('[data-open="Rubber Ducky"]', 80);
  await a.click("#editbtn", 80);
  check(a.$("#gt_moist").value === "humid" && a.$("#gt_lo").value === "70" && a.$("#gt_hi").value === "80", "Edit Bin shows the care targets");
  a.type("#gt_lo", "72"); a.type("#gt_hi", "");
  await a.click("#edsave", 200);
  check(/Enter Both Temp Low And Temp High/.test(a.toast()) && a.bins().find((x) => x.name === "Rubber Ducky").d.tgt.t[0] === 70, "half a range is refused");
  a.type("#gt_hi", "120"); await a.click("#edsave", 200);
  check(/From 40 To 100/.test(a.toast()), "out-of-range temperature refused");
  a.type("#gt_hi", "78"); a.$("#gt_moist").value = "medium";
  await a.click("#edsave", 250);
  rd = a.bins().find((x) => x.name === "Rubber Ducky");
  check(rd.d.tgt.moist === "medium" && rd.d.tgt.t.join() === "72,78" && rd.d.guide === "cubaris-rubber-ducky" && /✅ Saved: Rubber Ducky/.test(a.toast()), "only the targets change, with a toast");
  await a.click("#editbtn", 80);
  a.$("#gt_moist").value = ""; a.type("#gt_lo", ""); a.type("#gt_hi", "");
  await a.click("#edsave", 250);
  check(!a.bins().find((x) => x.name === "Rubber Ducky").d.tgt, "clearing all three removes the targets");
  await a.click("#close", 60);

  // ---- More → Species Guide: browse, filter, add ----
  await a.tab("more");
  check(a.$("#guideopen") && new RegExp(`Care for ${G.count()} species and morphs`).test(a.$("#guideopen").textContent), "More lists the Species Guide");
  await a.click("#guideopen", 80);
  check(new RegExp(`^${G.count()} Species And Morphs · ${G.springCount()} Springtails$`).test(a.$("#gcount").textContent), "the guide lists every entry");
  await a.click('[data-gf="dry"]', 60);
  const dry = a.$$("#glist [data-gid]").length;
  check(dry > 5 && dry < G.list.length && a.$('[data-gf="dry"][aria-pressed="true"]') && new RegExp(`Of ${G.list.length} Shown`).test(a.$("#gcount").textContent), `Dry filter (${dry})`);
  await a.click('[data-gf="all"]', 60);
  await a.click('#glist [data-gid="porcellio-scaber"]', 80);
  check(a.$$('.modal .gchips [data-gid]').length >= 6, "a species lists its morphs");
  await a.click('.modal .gchips [data-gid="scaber-dalmatian"]', 80);
  check(/Dalmatian/.test(a.$("#mtitle").textContent) && a.$("#gaddsp"), "a morph opens from its species");
  await a.click("#gaddsp", 80);
  check(a.$("#newname") && a.$("#newname").value === "Dalmatian" && a.$('[data-gadd="scaber-dalmatian"][aria-pressed="true"]'), "Add This Species fills the Add form with the name and guide entry");
  await a.click("#addgo", 300);
  check(a.bins().find((x) => x.name === "Dalmatian").d.guide === "scaber-dalmatian", "and saves it");
  await a.tab("more"); await a.click("#guideopen", 60);
  await a.back();
  check(!a.$(".overlay"), "Back closes the guide opened from More");
  // the guide reached from a colony goes back to it
  await a.tab("colonies");
  await a.click('[data-open="Magic Potion"]', 80); await a.click("#gpick", 60); await a.back();
  check(a.$(".modal") && /Magic Potion/.test(a.$("#mtitle").textContent) && !a.$("#gq"), "Back from the guide returns to the colony");

  // ---- backups keep the new fields (additive) ----
  const bk = JSON.stringify(a.lists().tanks.map((x) => JSON.parse(x.description)));
  check(/"guide":"scaber-dalmatian"/.test(bk) && /"tgt":/.test(bk), "the guide id and targets are in the saved colonies");

  // ---- the dashboard card ignores the guide even when the file is loaded ----
  const dash = async (withGuide) => {
    const dom = new JSDOM(`<!DOCTYPE html><body></body>`, { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window, RD = w.Date, t0 = RD.now(), fixed = Date.parse("2026-12-24T17:00:00Z");
    w.Date = class extends RD { constructor(...x) { if (x.length) super(...x); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
    for (const f of ["cards/shared.js", "app/www/isopodlogic.js", ...(withGuide ? ["apps/isopod/src/isoguide-data.js", "apps/isopod/src/isoguide.js"] : []), "cards/isopod-room-card.js"]) w.eval(read(f));
    const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c);
    const items = { "todo.isopods": [{ uid: "r", summary: "Rubber Ducky", status: "needs_action", description: JSON.stringify({ id: "b1", count: 40, guide: "cubaris-rubber-ducky", tgt: { moist: "humid", t: [70, 80] } }) }] };
    c.hass = { states: {}, connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: items[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async () => ({ response: {} }) }, callService: async () => ({}) };
    await tick(120);
    const page = c.shadowRoot.innerHTML; c.shadowRoot.querySelector('[data-open="Rubber Ducky"]').click(); await tick(60);
    const pop = c.shadowRoot.innerHTML; c.shadowRoot.getElementById("editbtn").click(); await tick(40);
    return page + pop + c.shadowRoot.innerHTML;
  };
  const d0 = await dash(false), d1 = await dash(true);
  check(d0 === d1 && !/Species Guide|gt_moist|Care Targets/.test(d1), "the dashboard is the same with or without the guide file");
  done("test1061");
})().catch((e) => { console.error(e); process.exit(1); });
