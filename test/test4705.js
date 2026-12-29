// Leaflitter: Your Own Species and Suggest It To Us, in the app (test4705). The Species Guide's home has Your Species
// with ➕ Add Your Own Species and ✉️ Suggest It To Us; a search with no match offers both (near matches: a quiet "Not
// Listed?" line); the full-screen form checks what's typed (toasts), keeps the species on this phone (localStorage
// isopod/species.own) with a toast and Undo, and opens its guide page (⭐ Your Species, ✏️ Edit, ✉️ Suggest It To Us,
// Use These Settings, Compare, Bin Mates). In Add Species, a name the guide doesn't have offers the same; saving comes
// back to the form with it picked, and the new colony takes its care targets and care card. Edit, Delete (it says which
// colonies are linked; they keep their care) and Undo. Suggest opens an email to the app's own support address
// (ISO_CONFIG.feedbackEmail) and, with no email app, shows the text with Copy. Android Back closes the text, then the
// form. In the backup file; a restore puts the backup's list back. Free. Never in the synced lists.
const { boot, tick, check, done } = require("./iso-boot.js");
(async () => {
  const a = await boot();
  const D = a.w.document, ov = () => D.getElementById("ownspov");
  const tap = async (sel, ms = 40) => { const el = D.querySelector(`#ownspov ${sel}`); if (!el) throw new Error("no " + sel); el.click(); await tick(ms); };
  const fill = (id, v) => { D.getElementById(id).value = v; };
  const MAIL = a.w.ISO_CONFIG.feedbackEmail;
  const own = () => { try { return JSON.parse(a.w.localStorage.getItem("isopod/species.own")).list; } catch (e) { return []; } };

  // ---- the guide's home and a search with no match ----
  await a.tab("more"); await a.click("#guideopen", 80);
  check(a.$("#gown") && /Not In The Guide\?/.test(a.$("#gown").textContent) && !/Your Species/.test(a.$("#gown").textContent) && a.$("#gown [data-ownadd]") && a.$("#gown [data-ownsug]"), "the guide's home: both buttons (no Your Species heading while there are none)");
  a.type("#gq", "Porcellio Emberline"); await tick(30);
  check(/Nothing in the guide matches that/.test(a.$("#glist").textContent) && a.$("#glist [data-ownadd]") && a.$("#glist [data-ownsug]"), "no match: both ways on");
  a.type("#gq", "Porcellio"); await tick(30);
  check(/Not Listed\?/.test(a.$("#glist").textContent) && a.$("#glist [data-ownadd]"), "near matches: the quiet Not Listed? line");
  a.type("#gq", "Porcellio Emberline"); await tick(30);

  // ---- the form ----
  await a.click(a.$("#glist [data-ownadd]"));
  check(ov() && ov().getAttribute("aria-modal") === "true" && D.getElementById("ostitle").textContent === "Add Your Own Species", "the full-screen form");
  check(D.getElementById("os_n").value === "Porcellio Emberline", "the name typed comes along");
  check(D.documentElement.classList.contains("sitter-open"), "the toast is lifted above it");
  check(["os_sci", "os_g", "os_grad", "os_t_lo", "os_t_hi", "os_sub", "os_diet", "os_brood", "os_sz", "os_note"].every((id) => D.getElementById(id)) && ["kind", "diff", "moist", "vent", "pro", "breed", "temper", "spring", "price"].every((k) => ov().querySelector(`[data-osset="${k}"]`)), "every field of the guide's entries");
  check(ov().querySelector('[data-osset="kind"][data-osv="isopod"]').getAttribute("aria-checked") === "true", "Kind starts as Isopod");
  fill("os_t_lo", "85"); fill("os_t_hi", "70"); await tap("[data-ossave]");
  check(a.toast() === "⚠️ Not Saved: Temperature: Low Must Not Be Above High", a.toast());
  await tick(520);
  fill("os_t_lo", "68"); fill("os_t_hi", "82"); fill("os_sci", "Porcellio sp. Emberline"); fill("os_note", "From a local breeder.");
  D.getElementById("os_note").dispatchEvent(new a.w.Event("input", { bubbles: true }));
  await tap('[data-osset="moist"][data-osv="medium"]'); await tap('[data-osset="breed"][data-osv="Moderate"]'); await tap('[data-osset="diff"][data-osv="Beginner"]');
  check(D.getElementById("os_t_lo").value === "68", "typed values survive a choice tap");
  await tap("[data-ossave]", 80);
  check(a.toast() === "✅ Added Porcellio Emberline To Your Species", a.toast());
  check(!a.$("#toastact") && !D.getElementById("toastact").classList.contains("hidden"), "with Undo");
  check(!ov(), "the form closed");
  const sp = own()[0];
  check(own().length === 1 && /^my-porcellio-emberline-/.test(sp.id) && sp.g === "Porcellio" && sp.moist === "medium" && JSON.stringify(sp.t) === "[68,82]" && sp.own === true, JSON.stringify(sp));
  check(/^Porcellio Emberline$/.test(a.$("#mtitle").textContent.trim()), "its guide page opened");
  const page = a.$(".modal").textContent;
  check(/⭐ Your Species: the values you entered/.test(page) && /Temperature68–82°F/.test(page) && a.$("[data-ownedit]") && a.$("[data-ownsug]") && a.$("#guseset") && a.$("#gcmp") && a.$("#gmixes"), "⭐ Your Species, Edit, Suggest, Use These Settings, Compare, Bin Mates");
  await a.click("#gback", 60);
  a.type("#gq", "emberline"); await tick(30);
  check(/Porcellio Emberline/.test(a.$("#glist").textContent) && /⭐ Your Species/.test(a.$("#glist").textContent), "search finds it, marked Your Species");
  a.type("#gq", ""); await tick(30);
  check(a.$(`#gown [data-gid="${sp.id}"]`) && /Your Species/.test(a.$("#gown").textContent), "listed under Your Species");
  // a built-in name
  await a.click(a.$("#gown [data-ownadd]")); fill("os_n", "porcellio scaber"); await tap("[data-ossave]");
  check(a.toast() === "⚠️ Not Saved: Porcellio Scaber Is Already In The Guide", a.toast());
  await tap("[data-oscancel]"); check(!ov() && a.toast() === "✅ Cancelled: Not Added", "Cancel says so");
  await a.click("#close", 60);

  // ---- Add Species: a name the guide doesn't have ----
  await a.tab("colonies"); await a.click("#addbtn", 60); a.type("#newname", "Cubaris Lantern"); await tick(30);
  check(/Not in the guide/.test(a.$("#gsug").textContent) && a.$("#gsug [data-ownadd]") && a.$("#gsug [data-ownsug]"), "Add Species offers both");
  await a.click(a.$("#gsug [data-ownadd]"));
  check(D.getElementById("os_n").value === "Cubaris Lantern", "the name comes along");
  fill("os_g", "Cubaris"); fill("os_t_lo", "72"); fill("os_t_hi", "80"); await tap('[data-osset="moist"][data-osv="humid"]');
  await tap("[data-ossave]", 80);
  check(a.toast() === "✅ Added Cubaris Lantern To Your Species", a.toast());
  const cid = own().find((x) => x.n === "Cubaris Lantern").id;
  check(a.$("#newname") && a.$("#newname").value === "Cubaris Lantern" && /Care from the guide: Cubaris Lantern/.test(a.$("#gsug").textContent), `back on Add Species with it picked (${a.$("#gsug") && a.$("#gsug").textContent})`);
  await a.click("#addgo", 300);
  const bin = a.bins().find((x) => x.name === "Cubaris Lantern");
  check(bin && bin.d.guide === cid && bin.d.tgt.moist === "humid" && JSON.stringify(bin.d.tgt.t) === "[72,80]" && bin.d.care && bin.d.care.guide === cid && /Your own species/.test(bin.d.care.confidence), `the colony takes its care (${JSON.stringify(bin && bin.d)})`);
  check(!JSON.stringify(a.lists()).includes('"own":true'), "the species themselves are not in the synced lists");

  // ---- Suggest It To Us ----
  await a.tab("more"); await a.click("#guideopen", 80); await a.click(`#gown [data-gid="${cid}"]`, 80);
  a.opened.length = 0;
  await a.click(a.$("[data-ownsug]"));
  check(a.toast() === "✉️ Opening Email…", a.toast());
  const url = a.opened[0] || "";
  check(url.startsWith(`mailto:${MAIL}?subject=Species%20Suggestion%3A%20Cubaris%20Lantern&body=`), url);
  const body = decodeURIComponent(url.split("&body=")[1] || "");
  check(/Please add Cubaris Lantern to the Leaflitter guide\./.test(body) && /Genus: Cubaris/.test(body) && /Moisture: Humid/.test(body) && /Temperature: 72–80 °F/.test(body), body);
  await tick(1600);
  check(ov() && D.getElementById("ostitle").textContent === "Suggest It To Us" && ov().textContent.includes(MAIL), "no email app: the text instead");
  let copied = ""; a.w.navigator.clipboard = { writeText: async (t) => { copied = t; } };
  try { Object.defineProperty(a.w.navigator, "clipboard", { value: { writeText: async (t) => { copied = t; } }, configurable: true }); } catch (e) { /* set above */ }
  await tap("[data-oscopy]");
  check(a.toast() === "📋 Copied: Paste It Into Any Email" && copied.startsWith(`To: ${MAIL}\n`), `${a.toast()} ${copied.slice(0, 40)}`);
  await a.back(); check(ov() && D.getElementById("os_n"), "Back: from the text to the form");
  await a.back(); check(!ov() && a.toast() === "✅ Closed: Not Added", "Back again: closed");

  // ---- Edit, Delete, Undo ----
  await a.click(a.$("[data-ownedit]"));
  check(D.getElementById("ostitle").textContent === "Edit Your Species" && D.getElementById("os_t_hi").value === "80", "Edit opens with its values");
  fill("os_t_hi", "84"); await tap("[data-ossave]", 80);
  check(a.toast() === "✅ Saved Changes To Cubaris Lantern" && /72–84°F/.test(a.$(".modal").textContent), "saved, and its page shows it");
  await a.click(a.$("[data-ownedit]")); await tap("[data-osdel]");
  check(/Delete Cubaris Lantern\?/.test(ov().textContent) && /1 colony is linked to it \(Cubaris Lantern\)/.test(ov().textContent), ov().textContent.slice(-300));
  await tap("[data-osdelyes]", 80);
  check(a.toast() === "✅ Deleted Cubaris Lantern" && !ov() && !own().some((x) => x.id === cid), "deleted");
  check(!/^Cubaris Lantern$/.test(a.$("#mtitle").textContent.trim()), "its page closed");
  const kept = a.bins().find((x) => x.name === "Cubaris Lantern");
  check(kept.d.guide === cid && kept.d.tgt.moist === "humid" && kept.d.care, "the colony keeps its care");
  D.getElementById("toastact").click(); await tick(60);
  check(/Undone: Cubaris Lantern Is Back/.test(a.toast()) && own().some((x) => x.id === cid) && a.w.ARC.ISOGUIDE.byId(cid), `Undo puts it back (${a.toast()})`);

  // ---- the backup file, and a restore ----
  const doc = a.w.IsoApp.backupDoc({ skipSamples: true });
  check(Array.isArray(doc.ownSpecies) && doc.ownSpecies.length === 2, "in the backup file");
  const b2 = await boot();
  check(!b2.w.localStorage.getItem("isopod/species.own"), "(a new phone)");
  await b2.w.IsoApp.restore(JSON.stringify(doc)); await tick(60);
  await b2.click(b2.w.document.getElementById("rgo"), 400);
  const got = JSON.parse(b2.w.localStorage.getItem("isopod/species.own") || "{}").list || [];
  check(got.length === 2 && b2.w.ARC.ISOGUIDE.byId(cid), "a restore brings them back, in the guide too");
  done("test4705");
})().catch((e) => { console.error(e); process.exit(1); });
