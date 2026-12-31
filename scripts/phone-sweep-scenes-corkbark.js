// Corkbark's screens, sheets and popups for scripts/phone-sweep-rooms.js: how to reach each one, and the data states
// (empty, the three samples, samples with 40-character names, 60 animals with long logs).
const FS = "__sweepfs/reptileroom/";
async function setup(H, state) {
  const { page } = H;
  if (state === "empty") return;
  await H.tap("[data-act=samples]"); await H.wait(400);
  if (state === "samples") return;
  await page.evaluate(([FS, state, LONG, LONGSP]) => {
    const get = (n) => JSON.parse(localStorage.getItem(FS + n + ".json") || "[]"), put = (n, v) => localStorage.setItem(FS + n + ".json", JSON.stringify(v));
    const animals = get("animals"), log = get("log");
    if (state === "long") {
      animals.forEach((a, i) => { const d = JSON.parse(a.description); d.name = a.summary = LONG.slice(0, LONG.length - 1) + i; d.species = LONGSP; a.description = JSON.stringify(d); });
      log.forEach((l) => { l.summary = l.summary.replace(/Sample: \w+/, LONG); });
    } else if (state === "heavy") {
      const out = [], logs = [];
      for (let i = 0; i < 60; i++) { const a = JSON.parse(JSON.stringify(animals[i % 3])), d = JSON.parse(a.description); d.id = `${d.id}_${i}`; d.name = a.summary = `${d.name} ${i + 1}`; a.uid = `${a.uid}-${i}`; a.description = JSON.stringify(d); out.push(a); }
      for (let k = 0; k < 15; k++) for (const l of log) { const c = JSON.parse(JSON.stringify(l)), d = JSON.parse(c.description); d.id = `${d.id}-${k}`; c.uid = `${c.uid}-${k}`; d.ts -= k * 86400000 * 3; d.sortKey -= k * 86400000 * 3; c.description = JSON.stringify(d); logs.push(c); }
      put("animals", out); put("log", logs);
    }
  }, [FS, state, H.LONG, H.LONGSP]);
  await page.reload(); await H.wait(800);
}
async function home(H) { await H.page.evaluate(() => { const r = window.__reptile; if (r && r.ui) { r.ui.sheet = null; } }); if (await H.has(".overlay")) { await H.back(); await H.back(); } if (await H.has("#sitfull, .sit-full, .arc-sit-wrap")) await H.back(); await H.tap("[data-act=back]"); await H.tap("[data-act=tab][data-t=animals]"); await H.page.evaluate(() => window.scrollTo(0, 0)); }
async function toast(H) { await H.page.evaluate(() => { const t = document.getElementById("toast"); document.getElementById("toastmsg").textContent = "✅ Saved: Sample: Noodle · Fed · Small Rat"; const a = document.getElementById("toastact"); a.textContent = "Undo"; a.classList.remove("hidden"); t.classList.remove("hidden"); }); }
async function hideToast(H) { await H.page.evaluate(() => document.getElementById("toast").classList.add("hidden")); }
const tab = (t) => async (H) => H.tap(`[data-act=tab][data-t=${t}]`);
const animal = async (H) => H.tap("[data-act=animal]");
const more = (k) => async (H) => { await H.tap("[data-act=tab][data-t=more]"); return H.tap(`[data-act="more:${k}"]`); };
const atab = (t) => async (H) => { if (!(await animal(H))) return false; return H.tap(`[data-act=atab][data-t=${t}]`); };
const logk = (k) => async (H) => { if (!(await animal(H))) return false; return H.tap(`[data-act=log][data-kind=${k}]`); };
function scenes() {
  return [
    { name: "welcome", state: "empty", go: async () => true },
    { name: "welcome-add", state: "empty", go: async (H) => H.tap("[data-act=addanimal]") },
    { name: "animals", go: async () => true },
    { name: "today", go: tab("today") },
    { name: "log", go: tab("log") },
    { name: "money", go: tab("money") },
    { name: "more", go: tab("more") },
    { name: "search", go: async (H) => H.tap("[data-act=search]") },
    { name: "add-animal", go: async (H) => H.tap("[data-act=addanimal]") },
    { name: "log-sheet", go: async (H) => H.tap(".fab[data-act=log]") },
    { name: "animal", go: animal },
    { name: "animal-growth", go: atab("growth") },
    { name: "animal-history", go: atab("history") },
    { name: "animal-photos", go: atab("photos") },
    { name: "animal-details", go: atab("details") },
    // the full photo view (Dec 30 2026: its Delete button ran off the screen with big text; no scene showed it)
    { name: "photo-view", go: async (H) => { if (!(await animal(H))) return false; await H.page.evaluate(async () => { const R = window.__reptile, c = document.createElement("canvas"); c.width = 300; c.height = 400; c.getContext("2d").fillRect(0, 0, 300, 400); await R.db.addPhoto(R.ui.animal, c.toDataURL("image/jpeg"), Date.now()); }); if (!(await H.tap("[data-act=atab][data-t=photos]"))) return false; await H.wait(500); return H.tap("[data-act=phview]"); } },
    { name: "edit-animal", go: async (H) => (await animal(H)) && H.tap("[data-act=editanimal]") },
    { name: "log-weight", go: logk("weight") },
    { name: "log-shed", go: logk("shed") },
    { name: "log-refuse", go: logk("refuse") },
    { name: "log-care", go: logk("care") },
    { name: "log-reading", go: logk("reading") },
    { name: "log-note", go: logk("note") },
    { name: "log-more", go: logk("more") },
    { name: "share-card", go: async (H) => (await animal(H)) && H.tap("[data-act=sharea]") },
    { name: "photo-source", go: async (H) => (await animal(H)) && H.tap("[data-act=photo]") },
    { name: "guide-sheet", go: async (H) => (await animal(H)) && H.tap("[data-act=gshow]") },
    { name: "vet-sheet", go: async (H) => (await atab("details")(H)) && H.tap("[data-act=vetopen]") },
    { name: "edit-log", go: async (H) => (await atab("history")(H)) && H.tap("[data-act=editlog]") },
    { name: "care-guide", go: more("guide") },
    { name: "care-guide-page", go: async (H) => (await more("guide")(H)) && H.tap(".grow, [data-act=gshow]") },
    { name: "freezer", go: more("freezer") },
    { name: "freezer-add", go: async (H) => (await more("freezer")(H)) && H.tap("[data-act=fzadd]") },
    { name: "culture-add", go: async (H) => (await more("freezer")(H)) && H.tap("[data-act=cfadd]") },
    { name: "vet-info", go: async (H) => (await atab("details")(H)) && H.tap("[data-act=vetinfo]") },
    { name: "log-vet-fecal", go: async (H) => (await logk("more")(H)) && (await H.tap("[data-act=pickk][data-v=vet]")) && H.tap("[data-act=pickfecal][data-v=pos]") },
    { name: "log-fed-dusting", go: async (H) => (await tab("animals")(H)) && (await H.tap("[data-act=animal]", "Azul")) && H.tap("[data-act=log][data-kind=more]") },
    { name: "supplies", go: more("supplies") },
    { name: "supplies-add", go: async (H) => (await more("supplies")(H)) && H.tap("[data-act=supadd]") },
    { name: "breeding", go: more("breeding") },
    { name: "breeding-pair", go: async (H) => (await more("breeding")(H)) && (H.tap("[data-act=brpair], [data-act=brnewpair], [data-act^=br]", "Pair")) },
    { name: "arrival", go: async (H) => { await H.tap("[data-act=addanimal]"); await H.page.evaluate(() => { document.getElementById("a_name").value = "Pip"; }); await H.tap(".sheet [data-act=save]"); await H.wait(300); await H.tap("[data-act=tab][data-t=animals]"); return (await H.tap("[data-act=animal]", "Pip")) && H.tap("[data-act=arrstart]"); } },
    { name: "sitter", go: more("sitter"), backTo: "[data-act='more:sitter']" },
    { name: "archived", go: more("archived") },
    { name: "settings", go: more("settings") },
    { name: "backup", go: more("backup") },
    { name: "pro", go: more("pro") },
    { name: "money-purchase", go: async (H) => (await tab("money")(H)) && H.tap("[data-act=purchase]") },
    { name: "money-sale", go: async (H) => (await tab("money")(H)) && H.tap("[data-act=sale]") },
    { name: "today-bulk", go: async (H) => (await tab("today")(H)) && H.tap("[data-act=bulk]") },
    { name: "today-away", go: async (H) => { await H.page.evaluate(async () => { const R = window.__reptile, M = window.ReptileModel, t = R.model.today; R.db.settings.sitter = { v: 1, from: M.addDays(t, -2), to: M.addDays(t, 5) }; await R.db.save(); R.refresh(); R.render(); }); return tab("today")(H); } },
    { name: "today-welcome-back", go: async (H) => { await H.page.evaluate(async () => { const R = window.__reptile, M = window.ReptileModel, t = R.model.today; R.db.settings.sitter = { v: 1, from: M.addDays(t, -9), to: t }; R.db.settings.away = {}; await R.db.save(); R.refresh(); R.render(); }); return tab("today")(H); } },
    // selling, labels and data in (tests 2140-2159)
    { name: "sale-shipping", go: async (H) => (await tab("money")(H)) && (await H.tap("[data-act=sale]")) && H.tap("[data-act=shipshow]") },
    { name: "for-sale", go: async (H) => (await animal(H)) && (await H.tap("[data-act=sharea]")) && H.tap("[data-act=forsale]") },
    { name: "print-label", go: async (H) => (await animal(H)) && (await H.tap("[data-act=sharea]")) && H.tap("[data-act=labelopen]") },
    { name: "labels-all", go: more("labels") },
    { name: "outage", go: more("outage") },
    { name: "archive-why", go: async (H) => (await atab("details")(H)) && H.tap("main [data-act=archive]") },
    { name: "import-sheet", go: async (H) => { await more("backup")(H); await H.page.evaluate(() => window.__reptile.addFileBytes("other-app.csv", new TextEncoder().encode("Animal,Date,Event,Food,Weight (g)\nNoodle,12/01/2026,Feeding,Small Rat,\nZed,12/03/2026,Weigh,,85\n"))); await H.wait(300); return H.has(".overlay"); } },
    { name: "today-empty", state: "empty", go: tab("today") },
    { name: "log-empty", state: "empty", go: tab("log") },
    { name: "money-empty", state: "empty", go: tab("money") },
  ];
}
module.exports = { setup, home, toast, hideToast, scenes };
