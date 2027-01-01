// Corkbark (the Reptile Room app): the screens. Bottom tabs Animals · Today · Log · Money · More, a full-screen page per animal,
// bottom sheets for every form, a toast with Undo after every save. Rules live elsewhere: ReptileLogic (the Home
// Assistant scripts' copy) makes every record, ReptileModel works out what the screens show, ReptileStore saves.
(function () {
  "use strict";
  const W = window, D = document;
  const CFG = Object.assign({ appName: "Corkbark", proName: "Corkbark Pro", freeAnimalLimit: 5, feedbackEmail: "" }, W.REPTILE_CONFIG || {});
  // file names start with the app's name: "corkbark-backup-2026-12-24.json"
  const SLUG = String(CFG.appName).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "reptiles";
  // the Pro sheet's links (E9 #4): Apple's standard Terms Of Use (as the App Store listing), and this app's privacy page
  const APPLE_EULA = "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/", PRIVACY_URL = "https://stephenevans0906.github.io/ha-animal-room-cards/reptile-privacy.html";
  const L = W.ReptileLogic, M = W.ReptileModel, S = W.ReptileStore;
  const tidyName = (x) => String(x == null ? "" : x).replace(/[\u200B\u200C\u2060\uFEFF\u00AD\u200E\u200F\u202A-\u202E\u2066-\u2069]|(?<!\p{Extended_Pictographic}\uFE0F?)\u200D|\u200D(?!\p{Extended_Pictographic})/gu, "").replace(/[\u0000-\u001F\u007F]+/g, " ").replace(/\s+/g, " ").trim(); // (invisible and control characters out of a name: E10 #7, as Siphon's fishlogic.js cleanName)
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = (id) => D.getElementById(id);
  const now = () => (W.__now ? W.__now() : Date.now());
  const today = () => M.localToday(new Date(now()));

  // ---------- the free / Pro gate: the ONE place that decides (limit from app.config.json, placeholder) ----------
  // Pro: a store build (build.json "store": "play" | "ios") asks the store (rbilling.js); a test build has a switch.
  // A store build stamped "proForAll": true (the closed test, roomapps-play.yml) is Pro for every tester and never asks the store.
  // Code between the test-only markers is cut from store builds (scripts/roomapp-store.js).
  let testPro = () => false;
  /*@test*/testPro = () => !storeBuild() && !!(db && db.settings.pro);/*@end-test*/
  const Gate = {
    limit: +CFG.freeAnimalLimit || 5,
    // (the test switch's saved value counts only in a test build: the code that reads it is cut from store builds, so a store
    // build that can't read build.json fails closed, never Pro from a backup made on a test build: Duet E9 #10)
    isPro: () => betaBuild() || (billing ? billing.owned : testPro()),
    // sample animals never count toward the free limit
    canAddActive: (m) => Gate.isPro() || m.active.filter((a) => !a.sample).length < Gate.limit,
  };
  W.ReptileGate = Gate;
  // the shared app kit's line icons (apps/shared/appkit.js; null without it: the emoji as before)
  const KI = W.APPKIT ? W.APPKIT.icon : null;

  let db = null, model = null, build = null, billing = null;
  let proWas = null, proBackTry = 0; // (proWatch: Pro at the last render, and the automatic Bring Back's retries)
  // (E1 #7: the store version as the phone has it, 1.0.2 and on, never a fixed "Version 1.0")
  let appVer = null;
  const storeBuild = () => !!(build && (build.store === "play" || build.store === "ios"));
  // the iPhone build (an App Store build, or the app running on iOS): its words name the App Store and Settings, never Google Play or Android
  const iosApp = () => !!(build && build.store === "ios") || !!(W.Capacitor && W.Capacitor.getPlatform && W.Capacitor.getPlatform() === "ios");
  // Pro For Everyone on a Google Play build lasts 60 days from the build's date (build.json "date", stamped at build time):
  // after that the build is a normal store build and the Pro sheet works as usual (Stephen, Jan 1 2027; test7003). A Play
  // build with no readable date fails closed. iPhone (TestFlight) builds are not changed.
  const PRO_ALL_DAYS = 60;
  const proAllLive = (b, now = Date.now()) => { if (!b || b.store !== "play") return true; const d = String(b.date || ""), t = d.length === 10 ? Date.parse(`${d}T00:00:00Z`) : NaN; return Number.isFinite(t) && now < t + PRO_ALL_DAYS * 864e5; };
  const betaBuild = () => storeBuild() && build.proForAll === true && proAllLive(build, now()); // exactly true: a paid build can't unlock by mistake
  function startBilling() {
    const NP = W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.NativePurchases;
    if (!storeBuild() || betaBuild() || billing || !W.ReptileBilling) return;
    billing = W.ReptileBilling.create({ plugin: NP || null, storage: W.localStorage, ios: build.store === "ios", name: CFG.proName, freeName: `${CFG.appName} Free`, products: CFG.products, toast: (m) => toast(m), onChange: () => { render(); setTimeout(checkLapse, 0); if (ui.sheet && ui.sheet.kind === "pro") openSheet("pro", { why: ui.sheet.why }); if (CB) CB.start().catch(() => {}); } });
    billingReady = billing.start().catch(() => {});
  }
  // E9 #6 (Stephen, Dec 31 2026): once Pro is off (a trial or a subscription ended), Free's limit on ACTIVE animals applies
  // again, also to someone already over it. Nothing is deleted or hidden: the first time it applies (each start until it's
  // done), the keeper picks which ${Gate.limit} stay active (the first ones to start with); the rest are parked in Archived
  // Animals (archivedWhy "limit", as an import parks them), and Pro's Bring Back All returns them. Samples don't count.
  let billingReady = null, lapseAsked = false;
  const overLive = () => (model ? model.active.filter((a) => !a.sample) : []);
  function checkLapse() {
    if (lapseAsked || !model || Gate.isPro() || ui.sheet || (AU && AU.isBlocked && AU.isBlocked())) return;
    const live = overLive();
    if (live.length <= Gate.limit) return;
    lapseAsked = true;
    openSheet("lapse", { keep: new Set(live.slice(0, Gate.limit).map((a) => a.id)) });
  }
  function lapseKeep() {
    const s = ui.sheet; if (!s || s.kind !== "lapse") return;
    const live = overLive(), park = live.filter((a) => !s.keep.has(a.id));
    if (s.keep.size > Gate.limit) { toast(`⚠️ ${s.keep.size} Picked: ${CFG.appName} Free Keeps ${Gate.limit}`); return; }
    if (!park.length) { closeSheet(); return; }
    run(() => {
      for (const a of park) { const plan = L.update(db.forLogic(), { animal: a.name, changes: { archived: true, archivedWhy: "limit", archivedOn: today() } }, stamp(), zone(now())); if (!plan.result.ok) return { error: plan.result.error }; if (plan.updates[0]) plan.updates[0].item = a.uid; db.apply(plan); }
      return { msg: `✅ ${live.length - park.length} Kept Active · ${IM() ? IM().plural(park.length, "Animal") : park.length} In Archived Animals: ${CFG.proName} Brings ${park.length === 1 ? "It" : "Them"} Back` };
    }).then((ok) => { if (ok && ui.sheet && ui.sheet.kind === "lapse") closeSheet(); });
  }
  let AU = null, AUL = null; // store updates and What's New (appupdate.js, copied in by scripts/configure.js; tests 3130-3149)
  const ui = { tab: "animals", group: "all", animal: null, clutch: null, atab: "overview", more: null, logFilter: "all", logShow: 60, moneyShow: 40, sheet: null, open: null };
  const photos = Object.create(null); // id -> the cover's data URL (loaded once)
  // the photo timeline: id -> [{at, cap, cover, data}] newest first, read the first time the Photos tab needs it
  const PT = S.PT, tl = Object.create(null), tlLoading = Object.create(null);
  let pstats = null, pstatsLoading = false; // Backup & Restore's "Photos: 23 · About 4.1 MB in backups"
  // breeding (rbreed.js + rbreedui.js): attached at start-up, called through a few hooks below
  let BR = null, GN = null; // (GN: the Genetics Calculator, Pro: rgeneticsui.js)
  let FD = null; // live feeder cultures (rfeeders.js)
  let GV = null; // Govee sensors, Pro (rgovee.js)
  let CL = null; // the live readings on the Animals list, Today and under the charts, from every source (rclimate.js)
  // (a reading came or aged: the list's lines and Today's Off Target Now drawn again in place, keeping the scroll)
  function climatePaint() {
    if (!CL || ui.sheet || ui.animal || !model || (ui.tab !== "animals" && ui.tab !== "today")) return;
    for (const el of D.querySelectorAll("[data-clim]")) { const a = model.byId[el.getAttribute("data-clim")], h = a ? CL.rowInner(a) : ""; if (el.innerHTML !== h) el.innerHTML = h; }
    const t = D.getElementById("tclim"); if (t) { const h = CL.todayInner(model.active, W.APPKIT); if (t.innerHTML !== h) t.innerHTML = h; }
  }

  // ---------- the care guide: loaded the first time it's needed (rguide.js, then its species list) ----------
  let guideP = null;
  const G = () => (W.ReptileGuide && W.ReptileGuide.ready() ? W.ReptileGuide : null);
  function loadGuide() {
    if (G()) return Promise.resolve(G());
    if (guideP) return guideP;
    const add = (src) => new Promise((res, rej) => { const el = D.createElement("script"); el.src = src; el.onload = res; el.onerror = () => rej(new Error(src)); D.head.appendChild(el); });
    guideP = (W.__guideLoader ? W.__guideLoader() : add("rguide-data.js").then(() => add("rguide.js"))).then(() => { if (!G()) throw new Error("guide"); return G(); }).catch((e) => { guideP = null; throw e; });
    return guideP;
  }
  // ---------- Your Own Species (free; apps/shared/ownspkit.js, copied in by scripts/configure.js; tests 4703, 4704, 4706) ----------
  // species the keeper adds when the guide doesn't have them: guide entries with the guide's own keys (rguide-data.js) and
  // own: true, kept in db.settings.ownSpecies (this phone and the backup file; never synced: the link moves only the lists),
  // handed to the guide as window.REPTILE_OWN (refresh()), so search, pages, Use These Settings, fill, compare and share
  // treat them like built-in ones. Suggest It To Us: an email to CFG.feedbackEmail in the keeper's own email app.
  const OWN_GROUPS = ["Snake", "Lizard", "Gecko", "Chameleon", "Turtle", "Tortoise", "Frog", "Salamander", "Caecilian"].map((g) => [g, g]);
  const OWN_FIELDS = [
    { k: "n", t: "text", label: "Common Name", req: true, max: 80, ph: "e.g. Mexican Black Kingsnake" },
    { k: "sci", t: "text", label: "Scientific Name", max: 100, ph: "e.g. Lampropeltis getula nigrita" },
    { k: "g", t: "chips", label: "Group", req: true, opts: OWN_GROUPS },
    { k: "hab", t: "chips", label: "Habitat", opts: ["Terrestrial", "Arboreal", "Semi-Arboreal", "Semi-Aquatic", "Aquatic", "Fossorial", "Saxicolous"].map((x) => [x, x]) },
    { t: "head", label: "Temperatures And Humidity", hint: "Leave a row blank if you don't know it." },
    { k: "day", t: "range", label: "Day Temp", unit: "°F", min: 40, max: 130, dec: 0 },
    { k: "night", t: "range", label: "Night Temp", unit: "°F", min: 40, max: 130, dec: 0 },
    { k: "bask", t: "range", label: "Basking Spot", unit: "°F", min: 60, max: 160, dec: 0 },
    { k: "water", t: "range", label: "Water Temp", unit: "°F", min: 40, max: 100, dec: 0 },
    { k: "rh", t: "range", label: "Humidity Day", unit: "%", min: 0, max: 100, int: true },
    { k: "rhN", t: "range", label: "Humidity Night", unit: "%", min: 0, max: 100, int: true },
    { t: "head", label: "Size And Feeding" },
    { k: "len", t: "range", label: "Adult Size", unit: "In", min: 0.5, max: 400, dec: 1 },
    { k: "lenU", t: "chips", label: "Size Measured As", opts: [["total", "Total Length"], ["svl", "Snout To Vent"], ["shell", "Shell Length"]] },
    { k: "life", t: "range", label: "Lifespan", unit: "Years", min: 1, max: 150, int: true },
    { k: "diet", t: "select", label: "Diet", opts: ["Insects", "Rodents", "Omnivore", "Herbivore", "Carnivore", "Mostly Plants", "Fruit Diet And Insects", "Insects And Meat", "Earthworms And Insects", "Fish And Worms", "Aquatic Invertebrates"].map((x) => [x, x]) },
    { k: "feed.baby", t: "range", label: "Feeding (Hatchling)", unit: "Days Between Feeds", min: 1, max: 90, int: true },
    { k: "feed.juv", t: "range", label: "Feeding (Juvenile)", unit: "Days Between Feeds", min: 1, max: 90, int: true },
    { k: "feed.adult", t: "range", label: "Feeding (Adult)", unit: "Days Between Feeds", min: 1, max: 90, int: true },
    { k: "prey.grow", t: "range", label: "Prey Size Growing", unit: "% Of Body Weight", min: 1, max: 50, int: true },
    { k: "prey.adult", t: "range", label: "Prey Size Adult", unit: "% Of Body Weight", min: 1, max: 50, int: true },
    { t: "head", label: "Care" },
    { k: "uvb", t: "chips", label: "UVB", opts: ["Required", "Recommended", "Optional", "Not Needed"].map((x) => [x, x]) },
    { k: "zone", t: "chips", label: "Ferguson Zone", opts: [[1, "Zone 1"], [2, "Zone 2"], [3, "Zone 3"], [4, "Zone 4"]] },
    { k: "encl", t: "text", label: "Enclosure Minimum", max: 60, ph: "e.g. 4×2×2 ft" },
    { k: "temp", t: "text", label: "Temperament", max: 200, ph: "e.g. Calm once settled" },
    { k: "lvl", t: "chips", label: "Level", opts: ["Beginner", "Intermediate", "Advanced"].map((x) => [x, x]) },
    { k: "note", t: "area", label: "Notes", max: 300, ph: "Anything worth knowing" },
  ];
  const ownList = () => (db && Array.isArray(db.settings.ownSpecies) ? db.settings.ownSpecies : []);
  const OWN = W.OWNSPKIT ? W.OWNSPKIT.create({
    appName: CFG.appName, address: () => CFG.feedbackEmail, fields: OWN_FIELDS, max: 200,
    intro: "Not in the guide? Add it with the values from your care sheet or breeder. Picking it for an animal fills its targets just like the guide's own species.",
    editIntro: "Changes apply to its guide page; animals that use it keep their own settings until you use these again.",
    theme: { bg: "#06140a", card: "#0d2013", line: "#1e4129", ink: "#f6eadb", muted: "#b9cbbd", acc: "#f0a344", accInk: "#1f1004", danger: "#ffb4a8" },
    builtin: (n) => { const g = G(); if (!g) return null; const k = g.key(n); return k ? g.base().find((e) => g.key(e.n) === k) || null : null; },
    // (only whole pairs: a prey size or feeding needs both of its rows to mean anything)
    finish: (e) => { const o = { ...e, syn: [], own: true, unc: [], src: [] }; if (o.prey && !(o.prey.grow && o.prey.adult)) delete o.prey; if (o.len && !o.lenU) o.lenU = "total"; return o; },
    list: ownList,
    save: (list, how) => run(() => { db.settings.ownSpecies = list; return { msg: how.kind === "del" ? `Deleted ${how.entry.n}` : how.kind === "edit" ? `Saved Changes To ${how.entry.n}` : `Added ${how.entry.n} To Your Species` }; }, { close: false }),
    toast: (m) => toast(m),
    usedBy: (id) => { const a = model ? model.active.concat(model.archived || []).filter((x) => x.guide === id).map((x) => x.name) : []; return a.length ? `${a.length === 1 ? "1 animal uses" : `${a.length} animals use`} it (${a.slice(0, 6).join(", ")}${a.length > 6 ? "…" : ""}). ${a.length === 1 ? "It keeps" : "They keep"} every setting; only the link to its guide page goes.` : ""; },
    done: (e, ctx) => {
      // back where it came from: the Add / Edit Animal form with it picked, or its guide page
      if (ctx && ctx.from === "animal" && ui.sheet && ui.sheet.kind === "animal" && $("a_species")) { useGuide(e.id, null, true); return; }
      openSheet("guide", { id: e.id }); addRecent(e.id); if (ui.more === "guide" && !ui.animal) render();
    },
    gone: (id) => { if (ui.sheet && ui.sheet.kind === "guide" && ui.sheet.id === id) closeSheet(); },
    openUrl: (u) => { W.__lastMail = u; if (!W.__noDownload) W.location.href = u; },
  }) : null;
  const ownOpen = (o) => loadGuide().then(() => OWN.open(o)).catch(() => toast("⚠️ Couldn't Open The Care Guide"));
  // a search with no match (q: what was typed), or a quiet "Not Listed?" line under results that may not be the one
  function ownMissHtml(q, from, more) {
    if (!OWN) return "";
    const t = String(q || "").trim().slice(0, 80);
    const b = (act, label) => `<button type="button" class="${more ? "chip" : "k-btn sec btn"}" data-act="${act}" data-q="${esc(t)}" data-from="${esc(from)}">${label}</button>`;
    return `<div class="chips ownnm">${more ? `<span class="muted small">Not Listed?</span>` : ""}${b("ownadd", "➕ Add Your Own Species")}${OWN.address() ? b("ownsug", "✉️ Suggest It To Us") : ""}</div>`;
  }
  // nothing stored may ever stop the app starting (D9 #3): if the model can't be built, it's built again without the
  // log entries it can't read, then with no log at all (Backup and Settings still open), and the records stay as stored
  const refresh = () => {
    // (on the dashboard: Home Assistant's feeding schedule, sensor.reptile_feeding_schedule, handed in by the host)
    let haDue = null; try { haDue = typeof W.__haFeedDue === "function" ? W.__haFeedDue() : null; } catch (e) { haDue = null; }
    const o = { today: today(), settings: db.settings, haDue };
    try { model = M.build(db.lists, o); } catch (e) {
      try { model = M.build({ ...db.lists, log: (db.lists.log || []).filter((it) => M.readDate(M.P(it.description).date)) }, o); } catch (e2) { model = M.build({ ...db.lists, log: [] }, { today: today(), settings: {} }); }
    }
    addRows(model);
    W.REPTILE_OWN = OWN ? OWN.cleanAll(ownList()) : []; // (Your Own Species, for the guide: after every save, Undo and restore)
    return model;
  };
  // rows the model doesn't make: live cultures (rfeeders.js) and yearly checkups; sorted in as the model sorts (test2120, test2132)
  // New Arrival Checklist on Today (corkfix #9): a started checklist's dated steps that are due or past (the feed step is
  // Today's own feed row); an offered one is one row with Start
  const ARRIVAL_TODAY_DAYS = 14;
  function arrivalRows(m) {
    const out = [];
    m.active.forEach((a) => {
      let v = null; try { v = M.arrivalView(a.arrival, m.today, a.logs); } catch (e) { v = null; }
      if (!v || v.allDone || v.state === "dismissed") return;
      if (v.state === "offer") { if (M.daysBetween(v.on, m.today) <= 7) out.push({ kind: "arrival", offer: true, state: "due", a, text: "New Arrival Checklist Ready", rank: 2 }); return; }
      // (E4 #18: its steps are for the first week; two weeks after arrival the ones not checked off leave Today, still on the
      // animal's page, as an offered one leaves after 7 days: never "Leave Alone 5–7 Days (176d late)")
      if (v.on && M.daysBetween(v.on, m.today) > ARRIVAL_TODAY_DAYS) return;
      v.steps.filter((st) => !st.done && st.dueDate && st.dueDate <= m.today && st.log !== "feed").forEach((st) => out.push({ kind: "arrival", state: st.dueDate < m.today ? "late" : "due", a, step: st, text: `Arrival: ${st.t.replace(/ °F/g, "\u00a0°F")}`, rank: 1, late: M.daysBetween(st.dueDate, m.today) }));
    });
    return out;
  }
  function addRows(m) {
    // Quarantine Done says whether a fecal test was logged during it (test2131)
    m.todayRows.forEach((r) => { if (r.kind === "quarantine" && r.a) r.text = `${r.text} · ${fecalQText(r.a)}`; });
    let extra = []; try { extra = (FD ? FD.todayRows() : []).concat(checkupRows(m), arrivalRows(m)); } catch (e) { extra = []; }
    if (!extra.length) return;
    extra.forEach((r) => { r.q = !!(r.a && r.a.quarantine && !r.a.quarantine.done); m.todayRows.push(r); });
    m.todayRows.sort((x, y) => (x.q ? 1 : 0) - (y.q ? 1 : 0) || x.rank - y.rank || (y.late || 0) - (x.late || 0));
  }

  // ---------- sample animals: every record has sample: true; they stay on this phone (never synced, left out of backups
  // unless kept) and never count toward the free limit ----------
  const recOf = (it) => { try { return JSON.parse(it.description) || {}; } catch (e) { return {}; } };
  const isSampleIt = (it) => recOf(it).sample === true;
  const hasSamples = () => !!db && ["animals", "log", "freezer", "supplies"].some((l) => (db.lists[l] || []).some(isSampleIt));
  const realAnimals = () => (model ? model.animals.filter((a) => !a.sample) : []);
  // what stays in a backup: no sample record, and no entry on a sample animal
  const notSample = () => { const ids = new Set(db.lists.animals.filter(isSampleIt).map((it) => recOf(it).id)); return (list, it) => !isSampleIt(it) && !(list === "log" && ids.has(recOf(it).animalId)); };
  // one-time hints (this phone only): a phone that already had animals at start never sees them
  const HINT_KEY = "corkbark/hints";
  const hintsSeen = () => { try { return JSON.parse(W.localStorage.getItem(HINT_KEY) || "{}") || {}; } catch (e) { return {}; } };
  const seeHint = (k) => { try { W.localStorage.setItem(HINT_KEY, JSON.stringify({ ...hintsSeen(), [k]: 1 })); } catch (e) { /* private mode */ } };
  function addSamples() {
    if (model.animals.length) { toast("⚠️ Samples Are Only For An Empty App"); return; }
    /*@test*/if (LINK && LINK.isOwner && LINK.isOwner()) { toast("⚠️ Samples Not Added: This Phone Is Linked To Home Assistant"); return; }/*@end-test*/
    const ago = (n) => M.addDays(today(), -n), X = { sample: true };
    const animal = (name, ch) => { const plan = L.update(db.forLogic(), { animal: name, add: true, changes: { ...ch, sample: true } }, stamp(), zone(now())); if (!plan.result.ok) throw new Error(plan.result.error); db.apply(plan); };
    const log = (x) => { const r = logEntry({ ...x, extra: { ...X, ...(x.extra || {}) } }); if (!r.ok) throw new Error(r.error); };
    return run(() => {
      try {
        const G1 = "Sample: Mango", G2 = "Sample: Noodle", G3 = "Sample: Azul";
        animal(G1, { species: "Leopard Gecko", guide: "leopard-gecko", group: "lizard", stage: "adult", sex: "Female", feedMode: "schedule", feedDays: 3, prey: "Dubia Roaches", trackWeight: true, acquired: ago(120), tgt: { tDay: [75, 85], bask: [88, 92], rhDay: [30, 40] }, care: { spot: 2, water: 1 }, careSet: { spot: ago(3), water: ago(1) } });
        animal(G2, { species: "Ball Python", guide: "ball-python", group: "snake", stage: "juv", sex: "Male", feedMode: "schedule", feedDays: 7, prey: "Small Rat", trackWeight: true, acquired: ago(200), tgt: { tDay: [78, 82], bask: [88, 92], rhDay: [55, 65] } });
        animal(G3, { species: "Blue Poison Dart Frog", guide: "blue-poison-dart-frog", group: "amphibian", stage: "adult", feedMode: "log", feedDays: 2, prey: "Fruit Flies", trackWeight: false, acquired: ago(90), tgt: { tDay: [70, 78], rhDay: [80, 100] }, care: { mist: 1 }, careSet: { mist: ago(1) } });
        [[30, 61], [20, 63], [10, 66], [1, 68]].forEach(([d, g]) => log({ type: "weight", animal: G1, date: ago(d), grams: g }));
        [9, 6, 3].forEach((d) => log({ type: "feed", animal: G1, date: ago(d), from_shop: true, prey: "Dubia Roaches", count: 6 }));
        log({ type: "shed", animal: G1, date: ago(12), quality: "clean" });
        [[60, 310], [30, 352], [2, 395]].forEach(([d, g]) => log({ type: "weight", animal: G2, date: ago(d), grams: g }));
        log({ type: "feed", animal: G2, date: ago(16), from_shop: true, prey: "Small Rat" });
        log({ type: "refuse", animal: G2, date: ago(9), from_shop: true, prey: "Small Rat" });
        log({ type: "blue", animal: G2, date: ago(8) });
        log({ type: "shed", animal: G2, date: ago(3), quality: "clean" });
        [5, 3, 1].forEach((d) => log({ type: "feed", animal: G3, date: ago(d), from_shop: true, prey: "Fruit Flies", extra: { dusted: true } }));
        log({ type: "reading", animal: G3, date: ago(0), extra: { rh: 88, tempF: 74, night: false } });
        log({ type: "expense", animal: G2, date: ago(200), what: "Ball Python", price: 120, cat: "Animals" });
      } catch (e) { return { error: `Samples Not Added: ${e.message}` }; }
      return { msg: "Added 3 Sample Animals: Remove Them Any Time From The Banner" };
    });
  }
  // Remove Samples: every sample record and every entry on a sample animal, in one save (Undo puts them back)
  function clearSamples() {
    return run(() => {
      const keep = notSample(), n = db.lists.animals.filter(isSampleIt).length;
      for (const l of ["animals", "log", "freezer", "supplies"]) db.lists[l] = db.lists[l].filter((it) => keep(l, it));
      return { msg: `Removed ${n} Sample ${n === 1 ? "Animal" : "Animals"}` };
    });
  }
  // Keep Them: the samples become ordinary records ("Sample: " goes from the names); they count from now on
  function keepSamples() {
    const taken = new Set(db.lists.animals.filter((it) => !isSampleIt(it)).map((it) => String(it.summary).toLowerCase()));
    const over = db.lists.animals.filter(isSampleIt).length + realAnimals().filter((a) => !a.archived).length - (Gate.isPro() ? Infinity : Gate.limit);
    if (over > 0) { openSheet("pro", { why: "samples" }); if (billing) billing.loadPrices().catch(() => {}); return; }
    return run(() => {
      const ren = {};
      for (const it of db.lists.animals) {
        if (!isSampleIt(it)) continue;
        const d = recOf(it); delete d.sample;
        let nm = String(it.summary).replace(/^Sample:\s*/, "").trim() || String(it.summary); const base = nm; let k = 2;
        while (taken.has(nm.toLowerCase())) nm = `${base} ${k++}`;
        taken.add(nm.toLowerCase()); ren[it.summary] = nm; d.name = nm; d.updated = now(); it.summary = nm; it.description = JSON.stringify(d);
      }
      for (const l of ["log", "freezer", "supplies"]) for (const it of db.lists[l]) { if (!isSampleIt(it)) continue; const d = recOf(it); delete d.sample; it.description = JSON.stringify(d); }
      return { msg: `Kept ${Object.values(ren).join(", ")} As Your Own` };
    });
  }
  function samplesBar() {
    if (!hasSamples()) return "";
    return `<div class="card samplebar" role="note"><div class="sbt">🧪 You're Looking At Sample Animals</div><p class="small muted">Made up to show how ${esc(CFG.appName)} works. They stay on this phone, aren't in backups and don't count toward your free animals.</p><div class="sacts"><button type="button" class="k-btn pri btn acc" data-act="samplesclear">Remove Samples</button><button type="button" class="k-btn sec btn" data-act="sampleskeep">Keep Them</button></div></div>`;
  }
  // the card under your first animal: what to do next (once; Got It or opening the animal puts it away)
  function firstHint() {
    const mine = realAnimals().filter((a) => !a.archived);
    if (mine.length !== 1 || hintsSeen().first || hasSamples()) return "";
    const a = mine[0], feeds = a.feedMode !== "none";
    return `<div class="card hintcard" role="note"><div class="sbt">🎉 ${esc(a.name)} Is In</div><p class="small muted">Log things as they happen. Today shows what's due next.</p><div class="sacts">${feeds ? `<button type="button" class="k-btn pri btn acc" data-act="quickfeed" data-id="${esc(a.id)}">🍽️ Fed Today</button>` : ""}${a.trackWeight ? `<button type="button" class="k-btn sec btn" data-act="log" data-id="${esc(a.id)}" data-kind="weight">⚖️ Weigh</button>` : ""}<button type="button" class="k-btn sec btn" data-act="photo" data-id="${esc(a.id)}">📷 Add A Photo</button></div><div style="text-align:right"><button type="button" class="link" data-act="hintok">Got It</button></div></div>`;
  }

  // ---------- toast ----------
  let toastT = null, undoFn = null, goFn = null;
  // act (optional): a second button {label, fn}, e.g. the add toast's "Arrival Checklist"
  // the toast's room, whatever shows or hides it: --toasth (a sheet ends above the toast, which stays at the bottom while one
  // is open), --toastlift (only then: what sits at the bottom rises over it), --arc-overlay-bottom (the Pet Sitter Sheet's end clears it)
  function fitToast() {
    const t = $("toast"); if (!t) return;
    // (the shared kit's .k-toast: just above + Log; with a sheet open it stays at the bottom, .k-low, under the sheet)
    const low = !!D.querySelector(".overlay"); t.classList.toggle("k-low", low);
    const on = !t.classList.contains("hidden"), r = t.getBoundingClientRect(), st = D.documentElement.style, h = on ? Math.ceil(r.height) + 8 : 0;
    st.setProperty("--toasth", `${h}px`); st.setProperty("--toastlift", `${low ? h : 0}px`);
    st.setProperty("--k-toastclear", `${on && !low ? Math.max(0, Math.ceil(W.innerHeight - r.top) + 12) : 0}px`); // (a page's end clears the toast above + Log while it shows)
    st.setProperty("--arc-overlay-bottom", `${on ? Math.max(0, Math.ceil(W.innerHeight - r.top) + 8) : 0}px`);
  }
  function toast(msg, undo, act, ms) {
    $("toastmsg").textContent = msg; undoFn = undo || null; goFn = act ? act.fn : null;
    $("toastact").classList.toggle("hidden", !undo);
    const tg = $("toastgo"); if (tg) { tg.classList.toggle("hidden", !act); tg.textContent = act ? act.label : ""; }
    $("toast").classList.remove("hidden");
    clearTimeout(toastT); clearTimeout(toastClearT); toastT = setTimeout(hideToast, ms || (undo || act ? 7000 : 3500));
  }
  // a hidden toast stays in the tree (a live region must), but its Undo / second button are hidden (styles.css) and its old
  // words go a moment later, so a screen reader's swipe never ends on yesterday's "✅ Logged …" and a dead Undo (Duet E8 #4)
  let toastClearT = null;
  function hideToast() {
    $("toast").classList.add("hidden"); undoFn = null; goFn = null;
    clearTimeout(toastClearT); toastClearT = setTimeout(() => { if ($("toast").classList.contains("hidden")) $("toastmsg").textContent = ""; }, 1500);
  }

  // ---------- saving: one at a time; a failed save puts everything back ----------
  let busy = false;
  // lock(fn): fn runs with saves waiting (the owner's sync, when this build has one); a save tapped meanwhile waits
  // for it and then goes ahead, it isn't dropped
  let hold = Promise.resolve(), holding = false;
  /*@test*/let LINK = null;/*@end-test*/
  function lock(fn) {
    const p = hold.then(async () => { while (busy) await new Promise((r) => setTimeout(r, 20)); holding = true; try { return await fn(); } finally { holding = false; } });
    hold = p.catch(() => {});
    return p;
  }
  // run(fn): fn changes db.lists (returns {msg} or {error}); saved, then the screen redraws and the toast offers Undo
  async function run(fn, opts = {}) {
    while (holding) await hold;
    // (a background save running: the tap waits for it, it isn't dropped: Duet E6 #6)
    while (quietOn) await new Promise((r) => setTimeout(r, 20));
    if (busy) return false;
    busy = true;
    const before = db.snapshot();
    try {
      const r = fn();
      if (!r || r.error) { db.restore(before); toast(`⚠️ ${r ? r.error : "Not Saved"}`); return false; }
      // (the sheet's Save reads Saving… and can't be tapped again until it's done)
      const sb = $("sheethost") && $("sheethost").querySelector('[data-act="save"]');
      const was = sb ? sb.innerHTML : ""; if (sb) { sb.disabled = true; sb.textContent = "Saving…"; }
      try { await db.save(); } finally { if (sb && sb.isConnected) { sb.disabled = false; sb.innerHTML = was; } }
      refresh(); render(); pushWidget(); scheduleReminders();
      /*@test*/if (LINK) LINK.changed();/*@end-test*/
      if (CB) CB.changed();
      if (opts.close !== false) closeSheet();
      const after = db.snapshot();
      toast(`${r.icon || opts.icon || "✅"} ${r.msg}`, opts.noUndo ? null : async () => {
        while (holding) await hold;
        if (db.snapshot() !== after) { toast("⚠️ Can't Undo: Something Changed Since"); return; }
        db.restore(before);
        try { await db.save(); toast("↩️ Undone"); /*@test*/if (LINK) LINK.changed();/*@end-test*/ } catch (e) { db.restore(after); toast("⚠️ Couldn't Undo: The Phone Didn't Save"); }
        refresh(); render(); pushWidget(); scheduleReminders();
      }, r.act);
      return true;
    } catch (e) {
      db.restore(before); refresh(); render();
      toast(`⚠️ Not Saved: ${e && e.message ? e.message : "The Phone Didn't Save"}`);
      return false;
    } finally { busy = false; }
  }
  // a background save with no toast, no Undo and no sheet closed (Govee sensor history, rgovee.js): busy → false (tried later)
  let quietOn = false;
  async function quiet(fn) {
    while (holding) await hold;
    if (busy) return false;
    busy = true; quietOn = true;
    const before = db.snapshot();
    try {
      const r = fn();
      if (!r || !r.ok) { db.restore(before); return false; }
      await db.save();
      refresh(); if (!ui.sheet) render();
      return true;
    } catch (e) { db.restore(before); refresh(); return false; } finally { busy = false; quietOn = false; }
  }
  // ReptileLogic's records, with the app's own ids ("app-…") so they never clash with Home Assistant's ("ha-…")
  const appIds = (plan) => { [...plan.adds, ...plan.updates].forEach((o) => { if (o.entity_id === "todo.reptile_log") { const d = JSON.parse(o.description); if (/^ha-/.test(d.id)) d.id = "app-" + d.id.slice(3); o.description = JSON.stringify(d); } }); return plan; };
  let tick = 0;
  const stamp = () => { const t = now(); tick = Math.max(tick + 1, t); return tick; };
  // the phone's zone at a time (minutes ahead of UTC), so ReptileLogic orders a day's entries by this phone's clock
  const zone = (t) => ({ tz: -new Date(t).getTimezoneOffset() });
  function logEntry(x) {
    const t = stamp(), plan = appIds(L.log(db.forLogic(), { source: "app", ...x }, t, zone(t)));
    if (!plan.result.ok) return plan.result;
    db.apply(plan);
    // the saved entry's id (appIds renamed ha- to app-), so a checklist step can remember the entry that checked it
    return plan.result.id && /^ha-/.test(plan.result.id) ? { ...plan.result, id: "app-" + plan.result.id.slice(3) } : plan.result;
  }

  // ---------- widget (Android home screen; the native side keeps the last rows) ----------
  // (E4 #17: the next 6 days are 6 more builds of the whole model; they run just after the tap has drawn, not inside it,
  // and taps close together build them once)
  // (E11 #2: with no widget plugin to send them to, the rows are only worked out when something reads W.__widget; with
  // one, they are sent once the taps have stopped for a moment, so a run of taps builds them once and none waits for them)
  let widgetT = null, widgetMemo = null;
  const widgetJson = () => {
    const later = []; for (let i = 1; i < 7; i++) later.push(M.build(db.lists, { today: M.addDays(model.today, i), settings: db.settings }));
    return JSON.stringify(M.widgetData(model, later));
  };
  try {
    Object.defineProperty(W, "__widget", { configurable: true, enumerable: true,
      get() { if (widgetMemo && widgetMemo.data == null) { try { widgetMemo.data = widgetJson(); } catch (e) { widgetMemo = null; } } return widgetMemo ? widgetMemo.data : undefined; },
      set(v) { widgetMemo = { data: v }; } });
  } catch (e) { /* a window that won't take it: W.__widget is set as before */ }
  function pushWidget() {
    const P = W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.ReptileWidget;
    W.clearTimeout(widgetT); widgetT = null;
    if (!(P && P.update)) { widgetMemo = { data: null }; return; }
    widgetT = W.setTimeout(() => sendWidget(P), 600);
  }
  function sendWidget(P) {
    widgetT = null;
    try {
      const data = widgetJson();
      W.__widget = data;
      P.update({ data }).catch(() => {});
    } catch (e) { /* the widget is optional */ }
  }
  // (the app put away within that moment: the widget still gets the change)
  const flushWidget = () => { if (!widgetT) return; W.clearTimeout(widgetT); const P = W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.ReptileWidget; if (P && P.update) sendWidget(P); else widgetT = null; };

  // ---------- daily reminder (phone notification) ----------
  // At the chosen hour, for the next 14 days (so a keeper who opens it once a week still gets next week's, sim c-mixed15):
  // ONE notification a day with everything due that day ("6 Animals Due Today", what's due in the text; sim c-breeder, Dec
  // 30 2026: one per animal was 137 by day 52). One Per Animal (settings.remind.each, off unless turned on) instead gives
  // one per animal with something due (its feeds, care, doses...) and one for used-up feeders, stacked under a summary,
  // with Fed / Refused / Done (worked out ahead from the same model). A day with nothing due gets none. Quiet hours: never 10 PM–7 AM. (REM_IDS: the one-a-day ids before 29 Dec 2026, still cancelled.)
  // Inexact (isExactNotification: false, as Siphon's): the manifest leaves the exact-alarm permission out, and without it the
  // plugin would open Android 12+'s "Alarms & reminders" screen on every schedule (each resume). Android may move a daily
  // reminder by some minutes; allowWhileIdle still lets it through Doze and battery saver. extra.wall is the clock time, so
  // after a time-zone change ReminderZoneReceiver.java moves it to that time where the phone is now (test1930).
  const REM_DAYS = 14, QUIET_FROM = 22, QUIET_TO = 7, REM_IDS = [7100, 7101, 7102, 7103, 7104, 7105, 7106], REM_FEED = "cb-feed", REM_CARE = "cb-care";
  // per animal and day (stable, so a new plan replaces rather than adds): a number from "a|<animal>|<day>" (FNV-1a)
  const REM_GROUP = "corkbark.reminders", REM_CAP = 5, REM_BUDGET = 60, REM_SAVED = "corkbark/pref.remids";
  const remId = (k) => { let h = 2166136261; for (const c of String(k)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return 200000000 + (h % 1900000000); };
  const remSaved = () => { try { const v = JSON.parse(W.localStorage.getItem(REM_SAVED) || "[]"); return Array.isArray(v) ? v.filter((x) => Number.isInteger(x)) : []; } catch (e) { return []; } };
  const remSave = (ids) => { try { W.localStorage.setItem(REM_SAVED, JSON.stringify(ids.slice(0, 200))); } catch (e) { /* the plugin's own list is checked too */ } };
  const remHour = () => { const h = Math.round(+((db.settings.remind || {}).hour)); return h >= QUIET_TO && h < QUIET_FROM ? h : 8; };
  // Due first (AGENTS.md): a schedule row's first line under its name is when it is due (late red, due today or within 3 days
  // amber), then when it was last done and how often
  const DUE_SOON = 3;
  const everyDays = (n) => `Every ${n} ${n === 1 ? "Day" : "Days"}`;
  // (one wording in all three apps and cards: "Overdue 5d", "Due Today", "Due In 3d"; "Replaced 5d Ago"; "Never Logged")
  // (a date moved onto a Maintenance Day says so, R8 #22: "Due In 4d (Maintenance Day)")
  const dueLine = (late, moved) => `<div class="tdue ${late > 0 ? "late" : late >= -DUE_SOON ? "warn" : ""}">${late > 0 ? `Overdue ${late}d` : late === 0 ? "Due Today" : `Due In ${-late}d`}${moved ? " (Maintenance Day)" : ""}</div>`;
  // rows the page doesn't show (gear past three, own care past eight or with a key used twice) are named, R8 #15
  const hiddenNote = (n, one, many) => (n > 0 ? `<p class="muted small">${n === 1 ? `1 more ${one} is` : `${n} more ${many} are`} saved but not shown here. Edit shows up to 3 gear pieces and 8 of your own care items.</p>` : "");
  const RAWOF = (a) => M.P(((db.lists.animals || []).find((it) => it.uid === a.uid) || {}).description);
  const gearHidden = (a) => (Array.isArray(RAWOF(a).gear) ? RAWOF(a).gear : []).filter((g) => g && typeof g === "object" && M.txt(g.name).trim()).length - (a.gearList || []).length;
  const ownHidden = (a) => (Array.isArray(RAWOF(a).careOwn) ? RAWOF(a).careOwn : []).filter((o) => o && typeof o === "object" && M.txt(o.name).trim()).length - M.cleanOwn(RAWOF(a).careOwn).length;
  const agoS = (s) => { const n = M.daysBetween(s, model.today); return n === 0 ? "Today" : n === 1 ? "Yesterday" : n > 0 ? `${n}d Ago` : M.pretty(s, model.today); };
  // Maintenance Days that change a schedule's rhythm for good (finding 15): "Lands Every 7 Days On Your Days", else ""
  // (off, Keep Exact Date, or a rhythm the days keep); Edit Details lists the animal's schedules that change
  const mdLands = (a, every) => (a && a.keepExact ? "" : M.maintLandsTxt(every, M.maintOf(db.settings)));
  const mdLandsHint = (a) => {
    const rows = [["Feeding", a.feedMode === "none" || a.feedMode === "log" || a.payday ? 0 : a.feedDays || 7], ...(a.careDue || []).map((c) => [c.name, c.every])]
      .map(([n, ev]) => { const l = ev > 0 ? mdLands(a, ev) : ""; return l ? `${n}: Every ${ev} ${ev === 1 ? "Day" : "Days"} · ${l}` : ""; }).filter(Boolean);
    return rows.length ? `<div class="hint" id="a_lands">${rows.map(esc).join("<br>")}</div>` : "";
  };
  const hourLabel = (h) => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;
  function reminderPlan() {
    const r = db.settings.remind || {}; if (!r.on) return [];
    // one notification per animal per day (Stephen, 29 Dec 2026), stacked under one heading: Android's group with a summary
    // ("Corkbark · 9 Animals Due"), iPhone's thread. At most REM_CAP a day (the most overdue first; the summary says how
    // many more), and REM_BUDGET in all (iPhone keeps 64): a later day that doesn't fit gets one notification for the day
    const out = [], h = remHour(), t0 = today(), ios = iosApp(), used = new Set(), brand = String(CFG.appName || "Corkbark").replace(/ Test$/, "");
    const idOf = (k) => { let id = remId(k); while (used.has(id)) id = id >= 2099999999 ? 200000000 : id + 1; used.add(id); return id; };
    let left = REM_BUDGET;
    for (let i = 0; i < REM_DAYS; i++) {
      const day = M.addDays(t0, i), [y, mo, d] = day.split("-").map(Number), at = new Date(y, mo - 1, d, h, 0, 0);
      if (at.getTime() <= now()) continue;
      const m = M.build(db.lists, { today: day, settings: db.settings });
      // a UVB bulb: on its Replace By day (or after), and once on the day its 3-week reminder starts
      const rows = m.todayRows.filter((x) => M.isDueRow(x) || (x.kind === "bulb" && x.bulb.left === M.BULB_SOON) || (x.kind === "freezer" && x.state === "late"));
      if (!rows.length) continue;
      const base = { tab: "today", wall: `${day}T${String(h).padStart(2, "0")}:00`, day, rem: "cb" };
      const note = (o) => ({ schedule: { at, allowWhileIdle: true }, isExactNotification: false, smallIcon: "ic_stat_reptile", group: REM_GROUP, threadIdentifier: REM_GROUP, ...o });
      // each animal's jobs (the freezer's used-up feeders are one item of their own, opening Today), most overdue first
      const by = new Map();
      rows.forEach((x) => { const k = x.a ? x.a.id : ""; if (!by.has(k)) by.set(k, []); by.get(k).push(x); });
      const items = [...by.entries()].map(([k, rs]) => ({ k, rs, a: rs[0].a || null, late: Math.max(0, ...rs.map((x) => +x.late || 0)) }))
        .sort((p, q) => (p.a ? 0 : 1) - (q.a ? 0 : 1) || q.late - p.late || String(p.a ? p.a.name : "").localeCompare(String(q.a ? q.a.name : "")));
      const shown = items.slice(0, REM_CAP), more = items.length - shown.length, animals = items.filter((x) => x.a).length;
      const sum = !ios && shown.length > 1; // (iPhone stacks a thread by itself; a summary there would be one more notification)
      if (!r.each || left < shown.length + (sum ? 1 : 0) + (more ? 1 : 0)) {
        // the day's one notification (the default), or One Per Animal with the budget used up by nearer days: no buttons
        if (left < 1) break;
        out.push(note({ id: idOf(`day|${day}`), title: animals ? `${animals} ${animals === 1 ? "Animal" : "Animals"} Due Today` : "Freezer Needs Restocking", body: remParts(rows).join(" "), extra: base }));
        left -= 1; continue;
      }
      shown.forEach((it) => {
        const n = it.rs.filter((x) => ["feed", "care", "job", "dose", "gear", "bulb", "weigh"].includes(x.kind)).length;
        const extra = { ...base };
        let btn = "";
        if (it.a) {
          extra.animal = it.a.id;
          // a feed due: Fed / Refused (its other jobs are in the text); else one care job: Done; else no button
          const care = it.rs.filter((x) => x.kind === "care");
          if (it.rs.some((x) => x.kind === "feed")) btn = REM_FEED;
          else if (it.rs.length === 1 && care.length === 1 && care[0].care && care[0].care.k) { btn = REM_CARE; extra.care = care[0].care.k; }
        }
        out.push(note({ id: idOf(it.a ? `a|${it.a.id}|${day}` : `fz|${day}`), title: it.a ? `${it.a.name}: ${n} ${n === 1 ? "Thing" : "Things"} Due Today` : "Freezer Needs Restocking", body: remParts(it.rs).join(" "), extra, ...(btn ? { actionTypeId: btn } : {}) }));
      });
      // the rest of a busy day: one "+N More Due Today" of its own, on iPhone too (Siphon's rule; Stephen, Jan 1 2027)
      if (more) out.push(note({ id: idOf(`more|${day}`), title: `+${more} More Due Today`, body: `Open ${brand} to see them on Today.`, extra: { ...base } }));
      if (sum) {
        const names = shown.map((it) => (it.a ? it.a.name : "Freezer"));
        out.push(note({ id: idOf(`sum|${day}`), groupSummary: true, title: animals ? `${brand} · ${animals} ${animals === 1 ? "Animal" : "Animals"} Due` : `${brand} · Freezer Needs Restocking`,
          body: names.join(" · ") + (more ? ` · Showing The First ${REM_CAP}, ${more} More In The App` : ""), inboxList: shown.map((it) => (it.a ? `${it.a.name}: ${remParts(it.rs)[0] || "Due Today"}` : `Freezer: ${remParts(it.rs).join(" ")}`)).concat(more ? [`+${more} More: Open Today`] : []),
          summaryText: more ? `Showing ${REM_CAP} Of ${items.length}` : `${items.length} Due`, extra: { ...base, summary: true } }));
      }
      left -= shown.length + (sum ? 1 : 0) + (more ? 1 : 0);
    }
    return out;
  }
  // what a reminder says about some of the day's rows (one animal's, or the whole day's)
  function remParts(rows) {
    const feeds = rows.filter((x) => x.kind === "feed").map((x) => x.a.name), care = rows.filter((x) => x.kind === "care" || x.kind === "job" /* (Add A Job: said as care is) */), fz = rows.filter((x) => x.kind === "freezer");
    const parts = [];
    if (feeds.length) parts.push(`Feed ${feeds.length > 2 ? `${feeds.slice(0, -1).join(", ")} and ${feeds[feeds.length - 1]}` : feeds.join(" and ")}.`);
    rows.filter((x) => x.kind === "dose").forEach((x) => parts.push(`${x.a.course.what} dose for ${x.a.name}.`));
    rows.filter((x) => x.kind === "gear").forEach((x) => parts.push(`Replace the ${x.gear.name} for ${x.a.name}.`));
    rows.filter((x) => x.kind === "bulb").forEach((x) => parts.push(x.soon ? `${x.a.name}'s ${x.bulb.label} bulb: replace by ${M.pretty(x.bulb.replaceBy)}.` : `Replace ${x.a.name}'s ${x.bulb.label} bulb.`));
    rows.filter((x) => x.kind === "weigh").forEach((x) => parts.push(`Brumation weigh-in for ${x.a.name}.`));
    care.slice(0, 4).forEach((c) => parts.push(`${(c.care || c.job).name} for ${c.a.name}.`));
    if (care.length > 4) parts.push(`${care.length - 4} more care tasks.`);
    fz.forEach((f) => parts.push(`${f.f.name} are used up.`));
    return parts;
  }
  let remSeq = Promise.resolve(), remTypesSet = false;
  // the reminder's buttons (Capacitor action types). Both open the app (Android's plugin always does; foreground on iPhone,
  // where they show on a long press), log through Today's own button code, and the app's toast with Undo confirms it.
  async function remTypes(LN) {
    if (remTypesSet || !LN.registerActionTypes) return;
    try {
      await LN.registerActionTypes({ types: [
        { id: REM_FEED, actions: [{ id: "fed", title: "Fed", foreground: true }, { id: "refused", title: "Refused", foreground: true }] },
        { id: REM_CARE, actions: [{ id: "done", title: "Done", foreground: true }] },
      ] });
      remTypesSet = true;
    } catch (e) { /* the reminders still come, without buttons */ }
  }
  // the plan covers REM_DAYS from when the app was last opened (each open plans again): the day after it ends, one last
  // notification asks to open it, so reminders don't just stop without a word (E3 #1). Scheduled beside the plan.
  function remNudge() {
    if (!(db.settings.remind || {}).on) return null;
    const h = remHour(), brand = String(CFG.appName || "Corkbark").replace(/ Test$/, ""), day = M.addDays(today(), REM_DAYS), [y, mo, d] = day.split("-").map(Number);
    return { id: remId(`nudge|${day}`), title: `Open ${brand} To Keep Reminders Coming`, body: "They're planned 2 weeks at a time, from when you last opened it.", schedule: { at: new Date(y, mo - 1, d, h, 0, 0), allowWhileIdle: true }, isExactNotification: false, smallIcon: "ic_stat_reptile", extra: { tab: "today", wall: `${day}T${String(h).padStart(2, "0")}:00`, day, rem: "cb", nudge: true } };
  }
  W.__remNudge = () => remNudge(); // (tests)
  function scheduleReminders() {
    const plan = reminderPlan(); W.__reminders = plan;
    const nudge = remNudge(), all = nudge ? plan.concat([nudge]) : plan;
    const LN = W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.LocalNotifications; if (!LN) return remSeq;
    remSeq = remSeq.then(async () => {
      if ((db.settings.remind || {}).on) await remCheck().catch(() => {}); // (blocked by the phone: Settings and a toast say so, E12 #1)
      await remTypes(LN);
      // cancelled first: the old one-a-day ids (7100-7106, before 29 Dec 2026: an update never leaves both), the ids set
      // last time (kept on this phone) and any pending reminder of ours the plugin still lists
      const ids = new Set(REM_IDS.concat(remSaved()));
      if (LN.getPending) { try { (((await LN.getPending()) || {}).notifications || []).forEach((n) => { if (n && n.extra && n.extra.rem === "cb") ids.add(+n.id); }); } catch (e) { /* the saved ids are enough */ } }
      try { await LN.cancel({ notifications: [...ids].filter((id) => Number.isInteger(id)).map((id) => ({ id })) }); } catch (e) { /* none yet */ }
      if (all.length) await LN.schedule({ notifications: all });
      remSave(all.map((n) => n.id));
    }).catch(() => {});
    return remSeq;
  }
  // Is the phone letting the reminders show? (Duet E12 #1) Checked at start, on resume and after a restore: while the Daily
  // Reminder is on and the phone blocks the notifications, Settings says so and a toast says it once. After a restore on a
  // phone never asked (a reinstall, a new phone), it asks, as Leaflitter does.
  // remCheck: one check at a time (a restore's ask and a reschedule's check never race into a wrong "Blocked" toast). With the
  // Daily Reminder on and the phone never asked yet ("prompt": a new phone after Restore From A File or a Cloud Backup
  // restore, a reinstall), it asks; refused, Settings shows it as blocked and says where to turn it on (E12 #1, E16 blocker 1).
  let remPerm = null, remWarned = false, remAsked = false, remCheckQ = Promise.resolve(null);
  function remCheck() { const p = remCheckQ.then(remCheckNow, remCheckNow); remCheckQ = p.catch(() => null); return p; }
  async function remCheckNow() {
    const LN = W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.LocalNotifications;
    if (!LN || !LN.checkPermissions || !db) return remPerm;
    const on = !!(db.settings.remind || {}).on;
    let p = null; try { p = ((await LN.checkPermissions()) || {}).display || null; } catch (e) { p = null; }
    if (on && /^prompt/.test(String(p)) && LN.requestPermissions && !remAsked) { remAsked = true; try { p = ((await LN.requestPermissions()) || {}).display || p; } catch (e) { /* as it was */ } }
    const was = remPerm; remPerm = p;
    if (on && p && p !== "granted" && !remWarned) { remWarned = true; toast(`⚠️ The Daily Reminder Is On But ${iosApp() ? "Your iPhone" : "Android"} Blocks ${String(CFG.appName || "Corkbark").replace(/ Test$/, "")}'s Notifications: Turn Them On In ${iosApp() ? "Settings › Notifications" : "Android Settings"}`, null, null, 9000); }
    if (p === "granted") remWarned = false;
    if (was !== p && ui.more === "settings" && !ui.sheet) render();
    return p;
  }
  const remBlocked = () => !!(db && (db.settings.remind || {}).on && remPerm && remPerm !== "granted");
  async function setReminder(on, hour) {
    const LN = W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.LocalNotifications;
    if (on && LN && LN.requestPermissions) {
      let p = null; try { p = await LN.requestPermissions(); } catch (e) { p = null; }
      if (!p || p.display !== "granted") { remPerm = p ? p.display : remPerm; toast(`⚠️ Notifications Are Off For This App: Turn Them On In ${iosApp() ? "Settings › Notifications" : "Android Settings"}`); return; }
      remPerm = "granted"; remWarned = false;
    }
    const h = hour != null ? hour : remHour();
    if (h < QUIET_TO || h >= QUIET_FROM) { toast("⚠️ Reminders Don't Go Out Between 10 PM And 7 AM"); return; }
    db.settings.remind = { ...(db.settings.remind || {}), on: !!on, hour: h };
    run(() => ({ msg: on ? `Daily Reminder On: ${hourLabel(h)}` : "Daily Reminder Off" }), { close: false, noUndo: true });
  }
  // One Per Animal (off by default): a notification for each animal due, with its buttons, beside the day's summary
  function setRemEach(each) {
    const r = db.settings.remind || {};
    if (!!r.each === !!each) { toast(each ? "Already One Per Animal" : "Already One Summary A Day"); return; }
    db.settings.remind = { ...r, each: !!each };
    if (!each) delete db.settings.remind.each;
    run(() => ({ msg: each ? "One Reminder Per Animal" : "One Summary Reminder A Day" }), { close: false, noUndo: true });
  }

  // A reminder tapped or one of its buttons (test4500). A tap: the animal's page when the reminder is about one animal,
  // else Today. Fed and Done log through Today's own buttons (quickFeed's feedNow, careDone: the same entry, the same
  // checks, the toast with Undo, then the reminders are planned again); Refused opens the Refused form, as Today's
  // Refused does. Android can hand the same press over twice (a cold start, the page reloaded): each reminder (its id and
  // day, the animal and job) logs at most once, kept on this phone. Nothing is logged when it isn't due any more (logged meanwhile).
  const REM_ACTED = "corkbark/pref.remacted";
  const remActed = () => { try { const v = JSON.parse(W.localStorage.getItem(REM_ACTED) || "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch (e) { return []; } };
  const remActedSet = (list) => { try { W.localStorage.setItem(REM_ACTED, JSON.stringify(list.slice(-40))); return true; } catch (e) { return false; } };
  async function reminderAction(ev) {
    const n = (ev && ev.notification) || {}, x = n.extra && typeof n.extra === "object" ? n.extra : {}, act = String((ev && ev.actionId) || "tap");
    if (act === "dismiss") return;
    if (model && model.today !== today()) refresh();
    const a = typeof x.animal === "string" && model ? model.byId[x.animal] : null;
    const leave = () => { if (W.SitterSheet && W.SitterSheet.back) W.SitterSheet.back(); closeSheet(); };
    const toToday = () => { leave(); go(() => { ui.tab = "today"; ui.animal = null; ui.more = null; }); };
    const toAnimal = () => { leave(); go(() => { ui.tab = "animals"; ui.more = null; ui.clutch = null; ui.animal = a.id; ui.atab = "overview"; }); };
    const logs = ["fed", "refused", "done"].includes(act);
    const key = a && logs ? `${n.id}|${typeof x.day === "string" ? x.day : String(x.wall || "").slice(0, 10)}|${a.id}|${act}|${x.care || ""}` : "";
    if (key && remActed().includes(key)) return; // (the same press again: done the first time)
    const goOn = async () => {
      if (!logs) { if (a) toAnimal(); else toToday(); return; }
      if (!a) { toToday(); toast("⚠️ Not Logged: That Animal Isn't On This Phone"); return; }
      const done = remActed(); if (done.includes(key)) return;
      toAnimal();
      if (act === "refused") { remActedSet(done.concat(key)); openSheet("log", { id: a.id, type: "refuse" }); return; }
      const row = model.todayRows.find((r) => r.a && r.a.id === a.id && (act === "fed" ? r.kind === "feed" : r.kind === "care" && r.care && r.care.k === x.care));
      if (!row) { toast(act === "fed" ? `✅ Nothing To Log: ${a.name} Isn't Due A Feed Now` : `✅ Nothing To Log: That Care Isn't Due For ${a.name} Now`); return; }
      if (!remActedSet(done.concat(key))) { toast("⚠️ Not Logged: This Phone Couldn't Save That. Use Today's Button."); return; }
      while (busy || holding) await new Promise((r) => setTimeout(r, 30)); // (marked first: a second delivery meanwhile stops above)
      const ok = act === "fed" ? await run(() => feedNow(a)) : await careDone(a.id, x.care);
      if (!ok) remActedSet(remActed().filter((k) => k !== key)); // not saved (its toast says why): the button can try again
    };
    // a form with typed text isn't thrown away by a reminder: it stays, and the toast offers to go on (as a scanned label)
    if (ui.sheet && ui.sheet.dirty) { toast(`⚠️ Not Saved Yet: Save or cancel this first, or tap ${logs && a ? "Log It" : a ? `Open ${a.name}` : "Open Today"} to leave what you typed.`, null, { label: logs && a ? "Log It" : a ? `Open ${a.name}` : "Open Today", fn: () => { goOn().catch(() => {}); } }); return; }
    await goOn();
  }

  // ---------- helpers for screens ----------
  const statusCls = (a) => ({ ok: "ok", due: "warn", late: "late", blue: "blue", brum: "blue", gravid: "blue", firstshed: "blue" }[a.status] || "muted");
  const nameOf = (id) => (model.byId[id] ? model.byId[id].name : "");
  const fzName = (id) => { const f = model.allFreezer.find((x) => x.id === id); return f ? f.name : ""; };
  // one feeder's name from a size's plural name ("Medium Rats" → "Medium Rat", "Adult Mice" → "Adult Mouse"), and "1 Medium
  // Rat" / "3 Medium Rats" (corkfix: counts read right)
  const oneOf = (name) => String(name || "").replace(/\bMice$/i, "Mouse").replace(/([^aeiou])ies$/i, "$1y").replace(/(ches|shes|xes)$/i, (m) => m.slice(0, -2)).replace(/([^s])s$/i, "$1");
  const nOf = (n, name) => `${n} ${n === 1 ? oneOf(name) : name}`;
  // what a due animal is fed: its Prey, else its freezer size (one of it)
  const preyOf = (a) => M.txt(a.prey) || (a.freezerItem ? oneOf(fzName(a.freezerItem)) : "");
  // Thaw (corkfix #4): the feeders to take out for today's due feeds that aren't pulled yet, by size
  function thawPlan(m) {
    const by = new Map();
    m.todayRows.filter((r) => r.kind === "feed" && r.a.freezerItem).forEach((r) => {
      const f = m.freezer.find((x) => x.id === r.a.freezerItem); if (!f) return;
      const g = by.get(f.id) || { f, todo: [], done: 0 }; if (pulledFor(r.a)) g.done++; else g.todo.push(r.a); by.set(f.id, g);
    });
    return [...by.values()];
  }
  function thawHtml(m) {
    const plan = thawPlan(m); if (!plan.length) return "";
    const todo = plan.filter((g) => g.todo.length), n = todo.reduce((t, g) => t + g.todo.length, 0);
    const line = (todo.length ? todo.map((g) => nOf(g.todo.length, g.f.name)) : plan.map((g) => nOf(g.done, g.f.name))).join(", ");
    return `<div class="card thaw" role="group" aria-label="Thaw For Today's Feeds"><div class="row2" style="align-items:center"><div><b>🧊 ${todo.length ? "Thaw" : "Pulled To Thaw"}: ${esc(line)}</b></div>${todo.length ? `<div style="text-align:right"><button type="button" class="qb acc" data-act="pullall" aria-label="Pulled From The Freezer: ${esc(line)}">${n === 1 ? "Pulled" : `Pulled All ${n}`}</button></div>` : ""}</div></div>`;
  }
  // Pulled All: one feeder out of the freezer for each of today's due feeds that has none pulled yet (one Undo)
  function pullAll() {
    const plan = thawPlan(model).filter((g) => g.todo.length); if (!plan.length) { toast("Already Pulled For Today's Feeds"); return; }
    run(() => {
      const took = [], short = [];
      for (const g of plan) {
        let left = g.f.count;
        for (const a of g.todo) {
          if (left <= 0) { short.push(g.f.name); break; }
          const r = logEntry({ type: "freezer", item: g.f.id, kind: "pull", qty: 1, animal: a.name, date: today() }); if (!r.ok) return { error: r.error };
          left--;
        }
        const n = g.f.count - left; if (n) took.push(nOf(n, g.f.name));
      }
      if (!took.length) return { error: `The Freezer Shows No ${short[0]} Left: Recount Or Log A Purchase` };
      return { msg: `Pulled To Thaw: ${took.length > 1 ? `${took.reduce((t, x) => t + parseInt(x, 10), 0)} Feeders` : took[0]}${short.length ? ` · Not Enough ${short.join(", ")}` : ""}` };
    });
  }
  const emoji = (a) => (M.GROUPS.find((g) => g[0] === M.groupOf(a)) || M.GROUPS[4])[3];
  const photoHtml = (a, big) => {
    const p = photos[a.id];
    if (!p && !big) return `<div class="ph none"><div class="noph" aria-hidden="true">${emoji(a)}</div></div>`;
    return `<div class="ph">${p ? `<div class="bgb" style="background-image:url('${p}')"></div><img src="${p}" alt="${esc(a.name)}">` : `<div class="noph" aria-hidden="true">${emoji(a)}</div>`}</div>`;
  };
  // what each kind of animal gets: In Blue is for snakes, sheds for snakes and lizards (or once one is logged)
  const hasShed = (a) => ["snake", "lizard"].includes(a.group) || (a.sheds && a.sheds.length > 0);
  const hasBlue = (a) => a.group === "snake";
  const fmtRange = (t) => `${M.fmtG(t.min)}–${M.fmtG(t.max)}${t.unit}`;
  // temperature first ("68.4°F · 72% Humidity"); rhFirst for a humidity tile (an amphibian's)
  const readingText = (r, rhFirst) => { const t = r.tempF != null ? `${M.fmtG(r.tempF)}°F` : "", h = r.rh != null ? `${M.fmtG(r.rh)}% Humidity` : ""; return (rhFirst ? [h, t] : [t, h]).filter(Boolean).join(" · ") + (r.night ? " (Night)" : ""); };
  const entryText = (l) => {
    const d = l.d, k = d.type, bits = [];
    if (BR && BR.TYPES.includes(k)) return BR.entryText(l);
    if (k === "refuse" && d.regurg === true) bits.push("Regurgitated");
    if (k === "feed" || k === "refuse") { if (d.prey) bits.push(d.count != null && k === "feed" ? `${d.count} ${d.prey}` : d.prey); else if (d.count != null && k === "feed") bits.push(`${d.count} Fed`); if (d.preyG) bits.push(`${M.fmtG(d.preyG)} g`); if (d.live) bits.push("Live"); { const dk = FD ? FD.dustOf(d) : d.dusted ? "dusted" : ""; if (dk === "dusted") bits.push("Dusted"); else if (dk && dk !== "plain") bits.push(FD.dustName(dk)); } }
    if (k === "vet" && FECAL_T[d.fecal]) bits.push(`Fecal: ${FECAL_T[d.fecal]}${d.fecal === "pos" && d.parasite ? ` (${d.parasite})` : ""}`);
    if (k === "reading") { const t = readingText({ rh: M.num(d.rh), tempF: M.num(d.tempF), night: !!d.night }); if (t) bits.push(t); }
    if (k === "weight" && d.grams) bits.push(M.fmtWeight(d.grams));
    if (k === "shed" && d.quality) bits.push(M.QUALITY[d.quality] || M.titleCase(d.quality));
    if (k === "care") bits.push(d.what || "Care");
    if (k === "freezer") bits.push(`${d.kind === "count" ? "Recount" : d.kind === "pull" ? "Pulled" : "Bought"} ${d.qty} ${fzName(d.item)}`);
    if (["expense", "sale", "med", "dose", "gear", "pair", "move", "bulb"].includes(k) && d.what) bits.push(d.what + (k === "gear" ? " Replaced" : ""));
    if (k === "sale" && d.ship && typeof d.ship === "object") bits.push(shipText(d.ship));
    if (k === "brum") bits.push(d.phase === "end" ? "Ended" : "Started");
    if ((k === "med" || k === "dose") && d.doseMl) bits.push(`${d.doseMl} mL`);
    if (k === "med" && d.days) bits.push(`${d.days}-Day Course`);
    if (k === "clutch" && d.count != null) bits.push(`${d.count} ${+d.count === 1 ? "Egg" : "Eggs"}`);
    if (k === "sale" && d.buyer) bits.push(`To ${d.buyer}`);
    return bits.join(" · ");
  };
  const kindLabel = (l) => (l.d.type === "refuse" && l.d.regurg === true ? "Regurgitated" : l.d.type === "care" ? "Care" : M.LABEL[l.d.type] || M.titleCase(l.d.type));
  const FILTERS = [["all", "All"], ["feed", "Feeds"], ["shed", "Sheds"], ["weight", "Weights"], ["care", "Care"], ["health", "Health"], ["breed", "Breeding"], ["freezer", "Freezer"]];
  const inFilter = (l, f) => f === "all" || (f === "feed" ? ["feed", "refuse"].includes(l.d.type) : f === "shed" ? ["shed", "blue"].includes(l.d.type) : f === "health" ? ["vet", "med", "dose", "waste"].includes(l.d.type) : f === "breed" ? (BR ? BR.TYPES : ["pair", "clutch", "hatch"]).includes(l.d.type) : f === "care" ? ["care", "clean", "handle", "gear", "bulb", "brum"].includes(l.d.type) : l.d.type === f);
  // each kind's line icon in a log row (the shared kit's set)
  const LOG_IC = { feed: "food", refuse: "food", blue: "shed", shed: "shed", weight: "scale", reading: "thermo", care: "drop", clean: "drop", handle: "leaf", vet: "health", med: "health", dose: "health", waste: "note", expense: "receipt", sale: "cash", freezer: "box", pair: "egg", clutch: "egg", hatch: "egg", gear: "wrench", bulb: "bolt", brum: "thermo", move: "next", note: "note" };
  function logRows(list, opts = {}) {
    if (!list.length) return `<p class="muted">${esc(opts.empty || "Nothing Logged Yet")}</p>`;
    let html = "", day = null;
    list.forEach((l) => {
      if (l.d.date !== day) { if (day !== null) html += "</div>"; day = l.d.date; html += `<div class="lday${KI ? " k-sect" : ""}" role="heading" aria-level="2">${esc(M.pretty(day, model.today) || "No Date")}</div><div class="list${KI ? " k-group" : ""}">`; }
      const amt = l.d.price != null && ["expense", "sale", "freezer"].includes(l.d.type) ? `<span class="amt ${l.d.type === "sale" ? "ok" : "warn"}">${l.d.type === "sale" ? "+" : "−"}${M.money(l.d.price)}</span>` : "";
      const armed = ui.open === "del:" + l.uid;
      // (with the shared kit: a kit row: the kind's line icon, "Animal · Kind" over what was logged, then Edit and Delete)
      if (KI) html += `<div class="lrow k-row"><span class="k-row-av" aria-hidden="true">${KI(LOG_IC[l.d.type] || "note", 22)}</span><div class="lt k-row-main"><span class="lk k-row-t">${opts.noAnimal || !l.d.animalId ? "" : esc(nameOf(l.d.animalId)) + " · "}${esc(kindLabel(l))}</span>${entryText(l) ? `<span class="k-vh"> · </span><span class="ln k-row-sub">${esc(entryText(l))}</span>` : ""}${l.d.note ? `<span class="ln k-row-sub">📝 ${esc(l.d.note)}</span>` : ""}</div><span class="lacts k-row-end">`;
      else html += `<div class="lrow"><div class="lt"><span class="lk">${opts.noAnimal || !l.d.animalId ? "" : esc(nameOf(l.d.animalId)) + " · "}${esc(kindLabel(l))}</span>${entryText(l) ? ` <span class="ln">· ${esc(entryText(l))}</span>` : ""}${l.d.note ? `<div class="ln">📝 ${esc(l.d.note)}</div>` : ""}</div><span class="lacts">`;
      // (each button says which entry: "Delete Sun, Dec 20 · Noodle · Fed · Small Mice", as Siphon and Leaflitter: Duet E8 #3)
      const what = [M.pretty(l.d.date, model.today) || "No Date", opts.noAnimal || !l.d.animalId ? "" : nameOf(l.d.animalId), kindLabel(l), entryText(l)].filter(Boolean).join(" · ").slice(0, 160);
      html += `${amt}<button type="button" class="${KI ? "k-ibtn" : "qb"}" data-act="editlog" data-uid="${esc(l.uid)}" aria-label="Edit ${esc(what)}">${KI ? KI("edit", 20) : "✏️"}</button><button type="button" class="${armed ? "qb arm" : KI ? "k-ibtn" : "qb"}" data-act="dellog" data-uid="${esc(l.uid)}" aria-label="${armed ? `Tap Again To Delete ${esc(what)}` : `Delete ${esc(what)}`}">${armed ? "Tap Again" : KI ? KI("del", 20) : "✕"}</button></span></div>`;
    });
    return html + "</div>";
  }

  // ---------- screens ----------
  function appbar(title, acts = "", back = false, lead = "") {
    // the shared app kit's header (apps/shared/appkit.js): the logo on every main tab, the title in Georgia, round icon-only
    // buttons (tonal on a main tab), a soft shadow under it
    const K = W.APPKIT;
    if (K) { acts = K.hbtns(acts, { tonal: !back, drop: ["acc", "icon"] }); if (!back && !lead) lead = logo; }
    const bk = back ? (K ? `<button type="button" class="k-hbtn tbtn" data-act="back" aria-label="Back" style="margin-left:-8px">${K.icon("back")}</button>` : `<button type="button" class="tbtn icon" data-act="back" aria-label="Back">←</button>`) : "";
    return `<header class="appbar${K ? " k-bar" : ""}">${bk}${lead}<h1 id="ptitle" tabindex="-1"${K ? ' class="k-title"' : ""}>${esc(title)}</h1><div class="acts">${acts}</div></header>`;
  }
  const logo = `<img class="logo k-bar-logo" src="img/corkbark.png" alt="" aria-hidden="true">`;
  // what tells one apart from the next (corktrust #25): its morph and hets (else its species) and sex, "100% Het Clown ♀"
  const SEXG = { Male: "♂", Female: "♀" };
  const idLine = (a, both) => { const t = [both ? a.species : "", a.morph || (both ? "" : a.species), a.hets].filter(Boolean).join(" · "), g = SEXG[a.sex] || ""; return g ? `${t}${t ? " " : ""}${g}` : t; };
  function animalCard(a) {
    const chips = [
      a.lastW && a.trackWeight ? `<span class="chip">⚖️ ${esc(M.fmtWeight(a.lastW.g))}</span>` : "",
      a.lastReading && a.lastReading.rh != null && a.group === "amphibian" ? `<span class="chip">💧 ${esc(M.fmtG(a.lastReading.rh))}%</span>` : "",
      a.shedSoon ? `<span class="chip">🐍 ${esc(a.shedSoon)}</span>` : "",
      a.course ? `<span class="chip ${a.course.dosed ? "" : "warn"}">💊 ${esc(a.course.what)} Day ${a.course.day} Of ${a.course.days}</span>` : "",
      forSaleOf(a) ? `<span class="chip">🏷️ For Sale${forSaleOf(a).price != null ? ` ${esc(M.money(forSaleOf(a).price))}` : ""}</span>` : "",
      a.quarantine ? `<span class="chip">🚧 ${a.quarantine.done ? "Quarantine Done" : `Quarantine Day ${a.quarantine.day} Of ${a.quarantine.days}`}</span>` : "",
      ...a.alerts.map((x) => `<span class="chip warn">⚠️ ${esc(x.text)}</span>`),
    ].join("");
    return `<button type="button" class="acard st-${a.status}" data-act="animal" data-id="${esc(a.id)}">${photoHtml(a)}<div class="ab"><div class="an">${esc(a.name)}</div>${idLine(a, true) ? `<div class="as">${esc(idLine(a, true))}</div>` : ""}<div class="ast ${statusCls(a)}">${esc(a.statusText)}</div>${chips ? `<div class="chips">${chips}</div>` : ""}${CL ? CL.rowHtml(a) : ""}</div><span class="chev" aria-hidden="true">›</span></button>`;
  }
  // the shared app kit's main list (apps/shared/appkit.js): a row (.k-row.k-card: the animal's own photo as its avatar, its
  // type's emoji without one, the name and species, the status dot and words, a chevron) or a big photo card (.k-pcard);
  // List or Photo Cards is kept on this phone
  const VIEW_KEY = "corkbark/pref.view";
  const viewNow = () => (W.APPKIT && W.APPKIT.pref(VIEW_KEY) === "cards" ? "cards" : "list");
  const stCls = (a) => { const c = statusCls(a); return /late/.test(c) ? "late" : /warn|due/.test(c) ? "warn" : ""; };
  // what the old card's chips said (weight, humidity, shed soon, a course, for sale, quarantine, alerts), as one quiet line
  const chipLine = (a) => [a.lastW && a.trackWeight ? `⚖️ ${M.fmtWeight(a.lastW.g)}` : "", a.lastReading && a.lastReading.rh != null && a.group === "amphibian" ? `💧 ${M.fmtG(a.lastReading.rh)}%` : "", a.shedSoon ? `🐍 ${a.shedSoon}` : "",
    a.course ? `💊 ${a.course.what} Day ${a.course.day} Of ${a.course.days}` : "", forSaleOf(a) ? `🏷️ For Sale${forSaleOf(a).price != null ? ` ${M.money(forSaleOf(a).price)}` : ""}` : "",
    a.quarantine ? `🚧 ${a.quarantine.done ? "Quarantine Done" : `Quarantine Day ${a.quarantine.day} Of ${a.quarantine.days}`}` : "", ...a.alerts.map((x) => `⚠️ ${x.text}`)].filter(Boolean).join(" · ");
  // a late feed in a row or on Today says it short, as Siphon's rows do ("Feed Overdue 5d", one line beside Fed / Refused);
  // the long form ("Feed Overdue Since Dec 19") stays for a screen reader. "1d" for yesterday. Anything else as it is.
  const lateD = (a) => M.daysBetween(a.feedFrom || a.due, model.today);
  const shortSt = (a) => (a.status === "late" && a.due && lateD(a) > 0 ? `Feed Overdue ${lateD(a)}d` : a.statusText);
  const twoWay = (long, short) => (short && short !== long ? `<span aria-hidden="true">${esc(short)}</span><span class="vh">${esc(long)}</span>` : esc(long));
  function animalRow(a) {
    const K = W.APPKIT, p = photos[a.id], lv = stCls(a), extra = chipLine(a);
    return `<button type="button" class="acard k-row k-card st-${a.status}" data-act="animal" data-id="${esc(a.id)}"><span class="k-row-av" aria-hidden="true">${p ? `<img src="${p}" alt="">` : emoji(a)}</span><span class="k-row-main"><span class="k-row-t">${esc(a.name)}${idLine(a) ? `<span class="k-vh">, </span><span class="k-sz">${esc(idLine(a))}</span>` : ""}</span><span class="k-row-sub ast${lv ? ` ${lv}` : ""}"><i class="k-dot${lv ? ` ${lv}` : a.status === "ok" ? " ok" : ""}"></i>${twoWay(a.statusText, shortSt(a))}</span>${extra ? `<span class="k-row-sub achips">${esc(extra)}</span>` : ""}${CL ? CL.rowHtml(a) : ""}</span><span class="k-chev" aria-hidden="true">${K.icon("chev", 20)}</span></button>`;
  }
  function animalPCard(a) {
    const K = W.APPKIT, p = photos[a.id], lv = stCls(a), extra = chipLine(a);
    return `<button type="button" class="acard k-pcard${p ? "" : " k-pcard-noph"} st-${a.status}" data-act="animal" data-id="${esc(a.id)}"><span class="k-pcard-ph" aria-hidden="true">${p ? `<img src="${p}" alt="">` : emoji(a)}</span><span class="k-pcard-bd"><span class="k-row-main"><span class="k-row-t">${esc(a.name)}${idLine(a) ? `<span class="k-vh">, </span><span class="k-sz">${esc(idLine(a))}</span>` : ""}</span><span class="k-row-sub ast${lv ? ` ${lv}` : ""}"><i class="k-dot${lv ? ` ${lv}` : a.status === "ok" ? " ok" : ""}"></i>${twoWay(a.statusText, shortSt(a))}</span>${extra ? `<span class="k-row-sub achips">${esc(extra)}</span>` : ""}${CL ? CL.rowHtml(a) : ""}</span><span class="k-chev" aria-hidden="true">${K.icon("chev", 20)}</span></span></button>`;
  }
  function animalsScreen() {
    const m = model;
    if (!m.animals.length && W.APPKIT) return appbar(CFG.appName, "", false, logo) + `<main>${W.APPKIT.empty({ cls: "empty first", logo: true, pic: `<img src="img/corkbark.png" alt="">`, title: `Welcome To ${esc(CFG.appName)}`, text: "Snakes, lizards, frogs and more: feedings, sheds, weights, humidity and the freezer in one place.",
      acts: `<button type="button" class="k-btn pri btn acc wide" data-act="addanimal">${W.APPKIT.icon("plus", 20)}Add Your First Animal</button><button type="button" class="k-btn sec btn wide" data-act="samples">🧪 Try With Sample Animals</button><button type="button" class="k-btn sec btn wide" data-act="addfile">📥 Import A Spreadsheet</button><button type="button" class="k-btn text link" data-act="more:backup">Restore From A Backup</button>`,
      after: `<ul class="firsthow"><li><b>1.</b> Add an animal: a name and species are all it needs.</li><li><b>2.</b> Log feeds, sheds, weights and misting on its page.</li><li><b>3.</b> Today shows what's due. Nothing leaves this phone.</li></ul>` })}</main>`;
    if (!m.animals.length) return appbar(CFG.appName, "", false, logo) + `<main><div class="empty first"><img class="hero-logo" src="img/corkbark.png" alt=""><h2>Welcome To ${esc(CFG.appName)}</h2><p>Snakes, lizards, frogs and more: feedings, sheds, weights, humidity and the freezer in one place.</p><div class="firstacts"><button type="button" class="k-btn pri btn acc wide" data-act="addanimal">➕ Add Your First Animal</button><button type="button" class="k-btn sec btn wide" data-act="samples">🧪 Try With Sample Animals</button><button type="button" class="k-btn sec btn wide" data-act="addfile">📥 Import A Spreadsheet</button></div><div><button type="button" class="link" data-act="more:backup">Restore From A Backup</button></div><ul class="firsthow"><li><b>1.</b> Add an animal: a name and species are all it needs.</li><li><b>2.</b> Log feeds, sheds, weights and misting on its page.</li><li><b>3.</b> Today shows what's due. Nothing leaves this phone.</li></ul></div></main>`;
    // (with the shared app kit: Search, Add and ⋮ More Options, the same three as Siphon's and Leaflitter's main tab)
    const acts = `<button type="button" class="tbtn icon" data-act="search" aria-label="Search">🔍</button><button type="button" class="tbtn" data-act="addanimal" aria-label="Add An Animal">➕ Animal</button>${W.APPKIT ? `<button type="button" class="tbtn icon" data-act="mainmenu" aria-label="More Options" aria-haspopup="dialog">⋯</button>` : ""}`;
    const arch = m.archived.length ? `<div class="foot"><button type="button" data-act="more:archived">Archived (${m.archived.length}) ›</button></div>` : "";
    // (Stephen, Jan 1 2027: the animals kept in Archived at the free limit come back by themselves when Pro turns on, see
    // proWatch, so this page no longer asks; anything left has Bring Back All on the Archived screen and the Pro sheet)
    const back = "";
    if (!m.active.length) return appbar(CFG.appName, acts, false, logo) + `<main><div class="empty"><div class="ei">🗃️</div><h2>Every Animal Is Archived</h2><p>Archived animals keep their history.</p><button type="button" class="k-btn pri btn acc" data-act="addanimal">➕ Add An Animal</button></div>${back}${arch}</main>`;
    // the type chips (only with more than one type), then the animals grouped by type under "All"
    const present = M.GROUPS.filter((g) => m.active.some((a) => a.group === g[0]));
    const onSale = m.active.filter(forSaleOf);
    if (ui.group !== "all" && !(ui.group === "sale" && onSale.length) && !present.some((g) => g[0] === ui.group)) ui.group = "all";
    const chips = present.length > 1 || onSale.length ? `<div class="fchips" role="group" aria-label="Show">${[["all", "All", m.active.length]].concat(present.length > 1 ? present.map((g) => [g[0], g[1], m.active.filter((a) => a.group === g[0]).length]) : [], onSale.length ? [["sale", "🏷️ For Sale", onSale.length]] : []).map(([k, t, n]) => `<button type="button" data-act="agroup" data-g="${k}" aria-pressed="${ui.group === k}">${esc(t)} <span class="cnt">${n}</span></button>`).join("")}</div>` : "";
    const looks = m.active.filter((a) => a.alerts.length).length, feeds = m.todayRows.filter((r) => r.kind === "feed").length;
    const K = W.APPKIT, view = viewNow(), item = K ? (view === "cards" ? animalPCard : animalRow) : animalCard, wrap = (h) => (K ? `<div class="${view === "cards" ? "k-pcards" : "k-rows"}">${h}</div>` : `<div class="grid">${h}</div>`);
    // (Overdue counts feeds only, so it is never more than Feeds Due: late care is in Care Due; corkfix)
    const lateN = m.todayRows.filter((r) => r.kind === "feed" && r.state === "late").length;
    const summary = K ? K.stats([[m.active.length, m.active.length === 1 ? "Animal" : "Animals"], [feeds, feeds === 1 ? "Feed Due" : "Feeds Due", feeds ? "warn" : ""], [lateN, lateN === 1 ? "Feed Overdue" : "Feeds Overdue", lateN ? "late" : ""], [Math.max(0, m.dueCount - feeds), "Care Due", m.dueCount - feeds > 0 ? "warn" : ""]], 'class="summary" data-act="tab" data-t="today" aria-label="Today: ' + `${m.dueCount} Due${lateN ? `, ${lateN} ${lateN === 1 ? "Feed" : "Feeds"} Overdue` : ""}${looks ? `, ${looks} Need A Look` : ""}. ${m.active.length} ${m.active.length === 1 ? "Animal" : "Animals"}"`).replace('<button type="button" class="k-stats" class="summary"', '<button type="button" class="k-stats summary"') : `<button type="button" class="summary" data-act="tab" data-t="today"><span><b>${m.active.length}</b> ${m.active.length === 1 ? "Animal" : "Animals"}</span>${feeds ? `<span class="warn"><b>${feeds}</b> ${feeds === 1 ? "Feed" : "Feeds"} Due</span>` : ""}${m.dueCount - feeds > 0 ? `<span class="warn"><b>${m.dueCount - feeds}</b> Care Due</span>` : ""}${looks ? `<span class="late"><b>${looks}</b> Need A Look</span>` : ""}${!m.dueCount && !looks ? `<span class="ok">All Caught Up</span>` : ""}<span class="chev" aria-hidden="true">›</span></button>`;
    let body = "";
    if (ui.group === "sale") body = `${wrap(onSale.map(item).join(""))}<button type="button" class="k-btn sec btn wide" data-act="salelist">📤 Share The For Sale List</button>`;
    else if (ui.group === "all" && present.length > 1) body = present.map((g) => `<div class="sect gsect${K ? " k-sect" : ""}" role="heading" aria-level="2">${K ? "" : `${g[3]} `}${esc(g[1])}</div>${wrap(m.active.filter((a) => a.group === g[0]).map(item).join(""))}`).join("");
    else body = wrap(m.active.filter((a) => ui.group === "all" || a.group === ui.group).map(item).join(""));
    // (with the shared kit: the stat strip, the chips, then Your Animals with the List / Photo Cards switch)
    const head = K ? `<div class="k-listhead"><h2 class="k-sect">Your Animals</h2>${K.viewSwitch(view, "Show Animals As").replace(/data-kview=/g, 'data-act="kview" data-kview=')}</div>` : "";
    return appbar(CFG.appName, acts, false, logo) + `<main>${samplesBar()}${back}${summary}${firstHint()}${chips}${head}${body}${arch}</main><button type="button" class="fab k-fab" data-act="log" aria-label="Log Something">${W.APPKIT ? W.APPKIT.fab("Log") : "✏️ Log"}</button>`;
  }
  function todayScreen() {
    const m = model;
    const rowBtns = (r) => {
      const pulled = r.kind === "feed" && W.__pulledButton && r.a.freezerItem && m.freezer.some((f) => f.id === r.a.freezerItem) ? (pulledFor(r.a) ? `<button type="button" class="qb qpull" disabled aria-label="${esc(r.a.name)}: Pulled">✓ Pulled</button>` : `<button type="button" class="qb qpull" data-act="pullnow" data-id="${esc(r.a.id)}" aria-label="${esc(r.a.name)}: Pulled From The Freezer">Pulled</button>`) : "";
      // (with the kit, R12: one Fed button whose pop-up menu has Fed (saved at once, with Undo), Refused and Fed With…)
      if (r.kind === "feed" && W.APPKIT && W.APPKIT.qmenu) { W.APPKIT.qmenuBind(D); const id = esc(r.a.id), q = W.APPKIT.qmenu({ key: `today-feed-${r.a.id}`, label: `Feeding: ${esc(r.a.name)}`, text: "Fed", pill: false, cls: "qb acc", attrs: `aria-label="Fed: ${esc(r.a.name)}"`, items: `<button type="button" class="k-qitem" data-act="quickfeed" data-id="${id}">Fed</button><button type="button" class="k-qitem" data-act="quickrefuse" data-id="${id}">Refused</button><button type="button" class="k-qitem" data-act="log" data-id="${id}" data-kind="feed">Fed With…</button><button type="button" class="k-qitem" data-act="regurg" data-id="${id}">Regurgitated</button>` }); return pulled + q.tile + q.menu; }
      if (r.kind === "feed") return `${pulled}<button type="button" class="qb acc" data-act="quickfeed" data-id="${esc(r.a.id)}" aria-label="Fed: ${esc(r.a.name)}">Fed</button><button type="button" class="qb" data-act="quickrefuse" data-id="${esc(r.a.id)}" aria-label="Refused: ${esc(r.a.name)}">Refused</button>`;
      if (r.kind === "care") return `<button type="button" class="qb acc" data-act="caredone" data-id="${esc(r.a.id)}" data-care="${esc(r.care.k)}" aria-label="Done: ${esc(r.care.name)} For ${esc(r.a.name)}">Done</button>`;
      if (r.kind === "job") return `<button type="button" class="qb acc" data-act="jobdone" data-id="${esc(r.a.id)}" data-job="${esc(r.job.id)}" aria-label="Done: ${esc(r.job.name)} For ${esc(r.a.name)}">Done</button>`;
      if (r.kind === "freezer") return `<button type="button" class="qb" data-act="fzbuy" data-id="${esc(r.f.id)}" aria-label="Bought: ${esc(r.f.name)}">Bought</button>`;
      if (r.kind === "dose") return `<button type="button" class="qb acc" data-act="dosegiven" data-id="${esc(r.a.id)}" aria-label="Dose Given: ${esc(r.a.name)}">Dose Given</button>`;
      if (r.kind === "gear") return `<button type="button" class="qb acc" data-act="gearrep" data-id="${esc(r.a.id)}" data-g="${esc(r.gear.name)}" aria-label="${esc(r.gear.act || "Replaced")}: ${esc(r.gear.name)} For ${esc(r.a.name)}">${esc(r.gear.act || "Replaced")}</button>`;
      if (r.kind === "bulb") return `<button type="button" class="qb ${r.soon ? "" : "acc"}" data-act="bulbchg" data-id="${esc(r.a.id)}" data-b="${esc(r.bulb.id)}" aria-label="Bulb Changed: ${esc(r.a.name)}">Bulb Changed</button>`;
      if (r.kind === "weigh") return `<button type="button" class="qb acc" data-act="log" data-id="${esc(r.a.id)}" data-kind="weight" aria-label="Weigh ${esc(r.a.name)}">Weigh</button>`;
      if (r.kind === "quarantine") return `<button type="button" class="qb" data-act="qend" data-id="${esc(r.a.id)}" aria-label="End Quarantine: ${esc(r.a.name)}">End Quarantine</button>`;
      if (r.kind === "supply") return r.sup.level !== "ok" ? `<button type="button" class="qb acc" data-act="suplevel" data-id="${esc(r.sup.id)}" data-v="ok" aria-label="Restocked: ${esc(r.sup.name)}">Restocked</button>` : `<button type="button" class="qb" data-act="supedit" data-id="${esc(r.sup.id)}" aria-label="Edit ${esc(r.sup.name)}">Edit</button>`;
      if (r.kind === "shed") return `<button type="button" class="qb" data-act="log" data-id="${esc(r.a.id)}" data-kind="shed" aria-label="Log Shed: ${esc(r.a.name)}">Log Shed</button>`;
      if (r.kind === "culture" && FD) return FD.rowBtns(r);
      if (r.kind === "arrival") return r.offer ? `<button type="button" class="qb acc" data-act="arrstart" data-id="${esc(r.a.id)}" aria-label="Start New Arrival Checklist: ${esc(r.a.name)}">Start</button>` : `<button type="button" class="qb acc" data-act="arrstep" data-id="${esc(r.a.id)}" data-k="${esc(r.step.k)}" aria-label="Done: ${esc(r.step.t)} For ${esc(r.a.name)}">Done</button>`;
      if (r.kind === "checkup") return `<button type="button" class="qb acc" data-act="log" data-id="${esc(r.a.id)}" data-kind="vet" aria-label="Log Visit: ${esc(r.a.name)}">Log Visit</button>`;
      if (r.kind === "quar") return `<button type="button" class="qb acc" data-act="qend" data-id="${esc(r.a.id)}" aria-label="End Quarantine: ${esc(r.a.name)}">End Quarantine</button>`;
      return "";
    };
    // (short where a row is tight: a late feed "Feed Overdue 5d", a late bulb "UVB: Overdue 5d"; the long form for a screen reader)
    const todayShort = (r) => (r.kind === "feed" && r.state === "late" ? shortSt(r.a) : r.kind === "bulb" && r.state === "late" && r.late > 0 ? `${r.bulb.label}: Overdue ${r.late}d` : r.text);
    const K = W.APPKIT;
    // (with the shared kit: Today's rows are kit rows in one card per section, the job's icon first, its buttons at the end)
    const TIC = { arrival: "clipboard", job: "clipboard", feed: "food", care: "drop", freezer: "box", dose: "health", gear: "wrench", bulb: "bolt", weigh: "scale", quarantine: "health", quar: "health", supply: "box", shed: "shed", culture: "leaf", checkup: "health" };
    const kr = (r) => `<div class="trow k-row s-${r.state}"><button type="button" class="tt k-row-tap" ${r.a ? `data-act="animal" data-id="${esc(r.a.id)}"` : r.sup ? `data-act="more:supplies"` : `data-act="more:freezer"`}><span class="k-row-av" aria-hidden="true">${K.icon(TIC[r.kind] || "note", 22)}</span><span class="k-row-main"><span class="tn k-row-t">${esc(r.a ? r.a.name : r.sup ? "Supplies" : r.cult ? "Live Cultures" : "Freezer")}</span><span class="tx k-row-sub${r.state === "late" ? " late" : r.state === "due" || r.state === "warn" ? " warn" : ""}">${twoWay(r.text, todayShort(r))}${r.kind === "feed" && preyOf(r.a) ? `<span class="tprey"> · ${esc(preyOf(r.a))}${pulledFor(r.a) ? " (Pulled)" : ""}</span>` : ""}${r.q ? ` · <span class="warn">🧤 Quarantine: Service Last</span>` : ""}</span></span></button><div class="tdo k-row-end">${rowBtns(r)}</div></div>`;
    const rows = K ? `<div class="k-group">${m.todayRows.map(kr).join("")}</div>` : m.todayRows.map((r) => `<div class="trow s-${r.state}"><button type="button" class="tt" ${r.a ? `data-act="animal" data-id="${esc(r.a.id)}"` : r.sup ? `data-act="more:supplies"` : `data-act="more:freezer"`}><div class="tn">${esc(r.a ? r.a.name : r.sup ? "Supplies" : r.cult ? "Live Cultures" : "Freezer")}</div><div class="tx">${twoWay(r.text, todayShort(r))}${r.kind === "feed" && preyOf(r.a) ? `<span class="tprey"> · ${esc(preyOf(r.a))}${pulledFor(r.a) ? " (Pulled)" : ""}</span>` : ""}${r.q ? ` · <span class="warn">🧤 Quarantine: Service Last</span>` : ""}</div></button><div class="tdo">${rowBtns(r)}</div></div>`).join("");
    // a reading out of its target (day / night temp or humidity), from the last 3 days: first, one row an animal (as Siphon's
    // Out Of Range for water values; s-shrimp, test5931)
    const oorA = m.active.filter((a) => !a.archived && (a.alerts || []).some((x) => x.k === "temp" || x.k === "rh"));
    const oorTxt = (a) => a.alerts.filter((x) => x.k === "temp" || x.k === "rh").map((x) => `${x.text}${x.date ? ` · ${M.ago(x.date, m.today)}` : ""}`).join(" · "); // (with the reading's age, corktrust #12)
    // (a short tip under it: what to try, corktrust #12)
    const oorTip = (a) => { const t = a.alerts.filter((x) => (x.k === "temp" || x.k === "rh") && x.tip).map((x) => x.tip); return t.length ? `<span class="oortip small muted">${esc(t.join(" "))}</span>` : ""; };
    const oorHtml = !oorA.length ? "" : `<div class="sect${K ? " k-sect" : ""}" role="heading" aria-level="2" id="toor">Out Of Range</div>` + (K
      ? `<div class="k-group">${oorA.map((a) => `<div class="trow k-row s-warn oor"><button type="button" class="tt k-row-tap" data-act="animal" data-id="${esc(a.id)}"><span class="k-row-av" aria-hidden="true">${K.icon("warn", 22)}</span><span class="k-row-main"><span class="tn k-row-t">${esc(a.name)}</span><span class="tx k-row-sub warn">${esc(oorTxt(a))}</span>${oorTip(a)}</span></button></div>`).join("")}</div>`
      : oorA.map((a) => `<div class="trow s-warn oor"><button type="button" class="tt" data-act="animal" data-id="${esc(a.id)}"><div class="tn">⚠️ ${esc(a.name)}</div><div class="tx warn">${esc(oorTxt(a))}</div>${oorTip(a)}</button></div>`).join(""));
    // (care jobs too, one row an animal: "Next Feed Jan 22 · Water Change Tomorrow"; corktrust #36)
    const weekTxt = (w) => w.items.map((x) => (x.what === "Feed" ? w.a.statusText : `${x.what} ${M.pretty(x.due, m.today)}`)).join(" · ");
    const wk = m.week || m.upcoming.map((a) => ({ a, items: [{ what: "Feed", due: a.due }] }));
    const up = K ? `<div class="k-group">${wk.map((w) => `<div class="trow k-row s-ok"><button type="button" class="tt k-row-tap" data-act="animal" data-id="${esc(w.a.id)}"><span class="k-row-av" aria-hidden="true">${emoji(w.a)}</span><span class="k-row-main"><span class="tn k-row-t">${esc(w.a.name)}</span><span class="tx k-row-sub">${esc(weekTxt(w))}</span></span></button></div>`).join("")}</div>` : wk.map((w) => `<div class="trow s-ok"><button type="button" class="tt" data-act="animal" data-id="${esc(w.a.id)}"><div class="tn">${esc(w.a.name)}</div><div class="tx">${esc(weekTxt(w))}</div></button></div>`).join("");
    const fz = m.freezer.length ? `<button type="button" class="card" style="display:block;width:100%;text-align:left" data-act="more:freezer"><div class="small muted">Freezer</div><div class="chips">${m.freezer.map((f) => `<span class="chip ${f.empty ? "late" : f.low ? "warn" : ""}">${esc(f.count)} ${esc(f.name)}${f.old ? " · Old" : ""}</span>`).join("")}</div>${buyLines(m)}</button>` : "";
    const pay = m.pay && m.pay.all.length ? `<div class="card"><div class="small muted">Payday Feeding</div><div><b>${esc(M.pretty(m.pay.next, m.today))}</b> · ${m.pay.animals.length ? esc(m.pay.animals.map((a) => a.name).join(", ")) : "Nothing Due That Day"}</div></div>` : "";
    // one short row, not a stack of wide buttons above the list: "✅ Done For All: Feeding (10) Misting (5)" (flow review, test2400)
    const bulk = (m.bulk || []).length ? `<div class="bulkbar" role="group" aria-label="Done For All Due"><span class="bulklbl" aria-hidden="true">✅ Done For All:</span>${m.bulk.map((g) => `<button type="button" class="qb" data-act="bulk" data-k="${esc(g.key)}" aria-label="${esc(g.label)}: Done For All ${g.rows.length}">${esc(g.label)} (${g.rows.length})</button>`).join("")}</div>` : "";
    const body = !m.active.length ? `<div class="empty"><div class="ei">📅</div><h2>Nothing To Do Yet</h2><p>Feeds, care and freezer reminders show here once you add an animal.</p><button type="button" class="k-btn pri btn acc" data-act="addanimal">➕ Add Your First Animal</button></div>`
      : `${CL ? CL.todayHtml(m.active, K) : ""}${awayHtml(m)}${catchupHtml(m)}${oorHtml}${m.todayRows.length ? `<div class="sect${K ? " k-sect" : ""}" role="heading" aria-level="2">Needs Doing</div>${bulk}${thawHtml(m)}${rows}` : `<div class="empty"><div class="ei">✅</div><h2>All Caught Up</h2><p>Nothing is due today.</p>${K ? `<button type="button" class="k-btn pri btn acc" data-act="log">✏️ Log Something</button>` : ""}</div>`}${wk.length ? `<div class="sect${K ? " k-sect" : ""}" role="heading" aria-level="2">Coming Up This Week</div>${up}` : ""}${BR ? BR.todayHtml() : ""}${pay}${fz ? `<div class="sect${K ? " k-sect" : ""}" role="heading" aria-level="2">Freezer</div>${fz}` : ""}`;
    // (with the shared kit: no + Log on Today, as in Siphon and Leaflitter; the header has Search, as theirs)
    return appbar("Today", K ? (m.active.length ? `<button type="button" class="tbtn icon" data-act="search" aria-label="Search">🔍</button>` : "") : m.active.length ? `<button type="button" class="tbtn" data-act="log">✏️ Log</button>` : "") + `<main>${samplesBar()}${body}</main>`; // (no + Log on Today: it is for checking off, and + Log covered its last row)
  }
  // Away Dates (tests 2105-2109): from the Pet Sitter Sheet's dates. On the trip: I'm Away (the default) or I'm Back;
  // from the Back day, for 3 days: Welcome Back with what came due on the trip (it counts from the Back day, not as late)
  function awayHtml(m) {
    const aw = m.away; if (!aw) return "";
    // (the sheet's own Leave – Back, and the days away: Leave to the last day away, as Siphon and Leaflitter say it in
    // Pet Sitter Dates and Welcome Back; Back stays the first day home)
    const sheetRange = `${M.pretty(aw.from)} – ${M.pretty(aw.to)}`, range = `${M.pretty(aw.from)} – ${M.pretty(aw.last || aw.to)}`;
    if (aw.inTrip && !aw.off) return `<div class="card awaycard" role="note"><div class="sbt">✈️ Away Until ${esc(M.pretty(aw.last, m.today))}</div><p class="small muted">From your Pet Sitter Sheet (${esc(sheetRange)}). Nothing shows as late while you're away, and reminders wait until you're back.</p><div class="sacts"><button type="button" class="k-btn sec btn" data-act="awayoff">I'm Back</button></div></div>`;
    if (aw.inTrip && aw.off) return `<div class="card awaycard" role="note"><div class="small muted">Pet Sitter Dates: ${esc(range)}</div><div class="sacts"><button type="button" class="k-btn sec btn" data-act="awayon">✈️ I'm Away</button></div></div>`;
    if (aw.back && !aw.seen && aw.sinceBack <= 3) {
      // one chip per kind of job ("Feeding: 8 Animals"), not one per row: the rows below already name each animal (test2400)
      const list = aw.shifted.map((x) => x.what), kinds = [...new Set(list)].map((w) => { const as = aw.shifted.filter((x) => x.what === w); return as.length === 1 ? `${w}: ${as[0].a.name}` : `${w}: ${as.length} Animals`; });
      return `<div class="card awaycard" role="note"><div class="sbt">👋 Welcome Back</div><p class="small muted">${list.length ? `${list.length} ${list.length === 1 ? "thing" : "things"} came due while you were away (${esc(range)}). ${list.length === 1 ? "It counts" : "They count"} from ${esc(M.pretty(aw.home || aw.to, m.today).replace(/^(Today|Yesterday)$/, (w) => w.toLowerCase()))}, not as late.` : `Nothing came due while you were away (${esc(range)}).`}</p>${kinds.length ? `<div class="chips">${kinds.slice(0, 8).map((t) => `<span class="chip">${esc(t)}</span>`).join("")}${kinds.length > 8 ? `<span class="chip">+${kinds.length - 8} More</span>` : ""}</div>` : ""}<div class="sacts"><button type="button" class="k-btn sec btn" data-act="awayseen">Got It</button></div></div>`;
    }
    return "";
  }
  function setAway(field, val, msg) {
    const aw = model.away; if (!aw) return;
    run(() => { db.settings.away = { ...(db.settings.away && typeof db.settings.away === "object" ? db.settings.away : {}), [field]: val }; return { msg }; }, { close: false });
  }
  function saveBulk(s) {
    const g = (model.bulk || []).find((x) => x.key === s.key); if (!g) { closeSheet(); toast("Nothing In This Group Is Due Now"); return false; }
    const feed = g.key === "feed", out = (el) => { const b = el.closest(".bulkrow").querySelector('[data-act="bkout"][aria-pressed="true"]'); return b ? b.dataset.v : "fed"; };
    const rowsIn = [...$("sheethost").querySelectorAll(".bulkrow input")];
    const picked = rowsIn.filter((i) => (feed ? out(i) === "fed" : i.checked)), refused = feed ? rowsIn.filter((i) => out(i) === "refuse") : [];
    if (!picked.length && !refused.length) return sheetErr(feed ? "Nothing To Log: Every One Is Set To Skip" : "Nothing Picked: Check At Least One");
    const dt = $("bk_date") ? dateIn("bk_date") : { v: today() }; if (dt.err) return sheetErr(dt.err, "bk_date");
    const on = dt.v || today(), back = on !== today() ? ` (${M.pretty(on, today())})` : "";
    const before = {}; model.freezer.forEach((f) => { before[f.id] = f.count; });
    const dk = feed ? pressed("pickdust") : "";
    return run(() => {
      const left = {}; let n = 0, nr = 0;
      for (const el of refused) { const a = animalById(el.dataset.id); if (!a) continue; const r = logEntry({ type: "refuse", animal: a.name, date: on }); if (!r.ok) return { error: r.error }; nr++; }
      for (const el of picked) {
        const a = animalById(el.dataset.id); if (!a) continue;
        if (feed) { const r = feedNow(a, left, on, dk && dustable(a) ? { dust: dk, dusted: dk !== "plain" } : null); if (r.error) return r; }
        else { const c = M.careOf(a).find((x) => x[0] === el.dataset.care); if (!c) continue; const r = logEntry({ type: "care", animal: a.name, what: c[2], date: today(), extra: { care: c[0] } }); if (!r.ok) return { error: r.error }; }
        n++;
      }
      if (!n && !nr) return { error: "Nothing Logged: Those Animals Are Gone" };
      // (one short line, not a line per freezer size: the Freezer screen has the counts; corkfix #21)
      const took = Object.keys(left).reduce((t, id) => t + Math.max(0, before[id] - left[id]), 0);
      return { msg: feed ? `Logged${back}: ${[n ? `${n} Fed` : "", nr ? `${nr} Refused` : ""].filter(Boolean).join(", ")}${took ? ` · ${took} ${took === 1 ? "Feeder" : "Feeders"} Out Of The Freezer` : ""}` : `Logged: ${g.label} Done For ${n}` };
    });
  }
  function logScreen() {
    const list = model.logs.filter((l) => inFilter(l, ui.logFilter)).slice().reverse();
    const shown = list.slice(0, ui.logShow);
    const K = W.APPKIT; // (with the shared kit: + Log floats over the Log as in the other two apps, no header + beside Search)
    return appbar("Log", `<button type="button" class="tbtn icon" data-act="search" aria-label="Search">🔍</button>${K ? "" : `<button type="button" class="tbtn acc" data-act="log">➕ Log</button>`}`) + `<main><div class="fchips" role="group" aria-label="Show">${FILTERS.map(([k, t]) => `<button type="button" data-act="lfilter" data-f="${k}" aria-pressed="${ui.logFilter === k}">${t}</button>`).join("")}</div>${!model.logs.length ? `<div class="empty"><div class="ei">📓</div><h2>Nothing Logged Yet</h2><p>Feeds, sheds, weights and care you log show here, newest first.</p>${model.active.length ? `<button type="button" class="k-btn pri btn acc" data-act="log">✏️ Log Something</button>` : `<button type="button" class="k-btn pri btn acc" data-act="addanimal">➕ Add Your First Animal</button>`}</div>` : logRows(shown, { empty: "Nothing Logged Of This Kind Yet" })}${list.length > shown.length ? `<button type="button" class="k-btn sec btn wide" data-act="logmore">Show More (${list.length - shown.length} Older)</button>` : ""}</main>` + (K && model.active.length ? `<button type="button" class="fab k-fab" data-act="log" aria-label="Log Something">${K.fab("Log")}</button>` : "");
  }
  // the shared app kit's Money (apps/shared/appkit.js, step 9): ← Month →, In / Spent / Net with the change from last month,
  // Purchase and Sale, the month's Latest (a tap edits the entry), See All Money (every entry, with Edit and Delete), then the
  // chart (a month's bars pick it) and the Breakdown by category
  function moneyEntries() {
    const mo = model.money, out = [];
    for (const l of mo.sales) {
      out.push({ date: l.d.date, amt: +l.d.price || 0, in: true, cat: l.d.cat || "Sales", title: l.d.what || (l.d.animalId ? nameOf(l.d.animalId) : "Sale"), sub: [M.pretty(l.d.date, model.today), "Sold", l.d.buyer ? `To ${l.d.buyer}` : "", l.d.ship && typeof l.d.ship === "object" ? shipText(l.d.ship) : ""].filter(Boolean).join(" · "), uid: l.uid, sk: l.d.sortKey || 0, a: l.d.animalId });
      const fee = M.num(l.d.fee); if (fee) out.push({ date: l.d.date, amt: fee, in: false, cat: "Fees", fee: true, sk: l.d.sortKey || 0 });
    }
    for (const l of mo.spends) out.push({ date: l.d.date, amt: +l.d.price || 0, in: false, cat: l.d.type === "freezer" ? "Freezer" : l.d.cat || "Other", title: l.d.type === "freezer" ? `${l.d.qty || ""} ${fzName(l.d.item)}`.trim() : l.d.what || "Purchase", sub: [M.pretty(l.d.date, model.today), l.d.type === "freezer" ? "Freezer" : l.d.cat || "Purchase", l.d.animalId ? nameOf(l.d.animalId) : ""].filter(Boolean).join(" · "), uid: l.uid, sk: l.d.sortKey || 0, a: l.d.animalId, fz: l.d.type === "freezer" });
    return out;
  }
  function moneyKit() {
    const K = W.APPKIT, MK = K.money, mo = model.money, E = moneyEntries(), ym = /^\d{4}-\d{2}$/.test(ui.moneyYm || "") ? ui.moneyYm : model.today.slice(0, 7);
    const all = mo.spends.concat(mo.sales).sort((a, b) => (b.d.sortKey || 0) - (a.d.sortKey || 0));
    const mine = E.filter((e) => !e.fee && String(e.date || "").slice(0, 7) === ym).sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.sk - a.sk);
    const lat = mine.slice(0, 4).map((e) => ({ ...e, cls: "lrow", icon: e.fz ? "🧊" : e.a && animalById(e.a) ? emoji(animalById(e.a)) : e.in ? "💵" : "🧾", attrs: `data-act="editlog" data-uid="${esc(e.uid)}" aria-label="${esc(`${e.title}, ${e.sub}, ${e.in ? "+" : "−"}${MK.usd(e.amt)}. Edit`)}"` }));
    const btns = `<div class="k-btns"><button type="button" class="k-btn sec" data-act="purchase">${K.icon("receipt", 20)}Purchase</button><button type="button" class="k-btn sec" data-act="sale">${K.icon("cash", 20)}Sale</button></div>`;
    const latest = all.length ? `<div class="sect k-sect" role="heading" aria-level="2">Latest</div>${lat.length ? `<div class="k-group">${MK.latest(lat)}</div>` : `<div class="k-group"><div class="k-row"><span class="k-row-main"><span class="k-row-sub">Nothing Logged In ${esc(MK.label(ym))}</span></span></div></div>`}` : `<div class="empty"><div class="ei">💵</div><h2>No Money Logged Yet</h2><p>Log what you buy and sell to see where the money goes. Freezer purchases with a price count here too.</p><button type="button" class="k-btn pri btn acc" data-act="purchase">🧾 Purchase</button></div>`;
    const every = ui.moneyAll ? `<div class="sect k-sect" role="heading" aria-level="2">All Money</div>${logRows(all.slice(0, ui.moneyShow))}${all.length > ui.moneyShow ? `<button type="button" class="k-btn sec btn wide" data-act="moneymore">Show More (${all.length - ui.moneyShow} Older)</button>` : ""}` : all.length ? `<button type="button" class="k-more" data-act="moneyall">See All Money ›</button>` : "";
    const nav = MK.nav(ym, model.today, E).replace(/data-kmonth=/g, 'data-act="kmonth" data-kmonth=');
    const chart = all.length ? `<div class="sect k-sect" role="heading" aria-level="2">${esc(ym.slice(0, 4))}</div>${MK.chart(E, ym, model.today).replace(/data-kmonth=/g, 'data-act="kmonth" data-kmonth=')}<div class="sect k-sect" role="heading" aria-level="2">Breakdown</div>${MK.breakdown(E, ym)}` : "";
    return appbar("Money", `<button type="button" class="tbtn icon" data-act="search" aria-label="Search">🔍</button>`) + `<main>${nav}${MK.tiles(E, ym, today())}${btns}${latest}${every}${chart}</main>${model.active.length ? `<button type="button" class="fab k-fab" data-act="log" aria-label="Log Something">${K.fab("Log")}</button>` : ""}`; // (+ Log on Money too, as the approved draft and the other two apps)
  }
  function moneyScreen() {
    if (W.APPKIT) return moneyKit();
    const mo = model.money, yr = model.today.slice(0, 4);
    const box = (t, p) => `<div class="card"><div class="small muted">${t}</div><div class="stat3"><div><b class="ok">${M.money(p.in)}</b><span>In</span></div><div><b class="warn">${M.money(p.out)}</b><span>Spent</span></div><div><b class="${p.net >= 0 ? "ok" : "late"}">${p.net > 0 ? "+" : ""}${M.money(p.net)}</b><span>Net</span></div></div></div>`;
    const all = mo.spends.concat(mo.sales).sort((a, b) => (b.d.sortKey || 0) - (a.d.sortKey || 0));
    const shown = all.slice(0, ui.moneyShow);
    return appbar("Money", `<button type="button" class="tbtn" data-act="purchase">🧾 Purchase</button><button type="button" class="tbtn" data-act="sale">💵 Sale</button>`) + `<main>${box("This Month", mo.month)}${box(`This Year (${yr})`, mo.year)}${box("All Time", mo.all)}<div class="sect" role="heading" aria-level="2">Transactions</div>${all.length ? logRows(shown) : `<div class="empty"><div class="ei">💵</div><h2>No Money Logged Yet</h2><p>Log what you buy and sell to see where the money goes. Freezer purchases with a price count here too.</p><button type="button" class="k-btn pri btn acc" data-act="purchase">🧾 Purchase</button></div>`}${all.length > shown.length ? `<button type="button" class="k-btn sec btn wide" data-act="moneymore">Show More (${all.length - shown.length} Older)</button>` : ""}</main>`;
  }
  function moreScreen() {
    /*@test*/if (ui.more === "sync" && LINK) return LINK.screen(appbar);/*@end-test*/
    if (ui.more === "freezer") return freezerScreen();
    if (ui.more === "archived") return archivedScreen();
    if (ui.more === "guide") return guideScreen();
    if (ui.more === "settings") return settingsScreen();
    if (ui.more === "backup") return backupScreen();
    if (ui.more === "supplies") return suppliesScreen();
    if (ui.more === "outage") return outageScreen();
    if (ui.more === "breeding" && BR) return BR.screen();
    if (ui.more === "genetics" && GN) return GN.screen();
    // (with the shared kit: kit rows in kit groups under kit headings; Corkbark's emoji stay as the row icons)
    const K = W.APPKIT;
    const item = K ? (k, i, t, s) => `<button type="button" class="k-row" data-act="more:${k}"><span class="mi k-row-av" aria-hidden="true">${i}</span><span class="mt k-row-main"><span class="k-row-t">${t}</span>${s ? `<span class="ms k-row-sub">${esc(s)}</span>` : ""}</span><span class="chev k-chev" aria-hidden="true">${K.icon("chev", 20)}</span></button>`
      : (k, i, t, s) => `<button type="button" data-act="more:${k}"><span class="mi" aria-hidden="true">${i}</span><span class="mt">${t}${s ? `<span class="ms">${esc(s)}</span>` : ""}</span><span class="chev" aria-hidden="true">›</span></button>`;
    const fzs = [model.freezer.length ? model.freezer.map((f) => `${f.count} ${f.name}`).join(" · ") : FD && FD.moreSub() ? "" : "No Feeder Sizes Yet", FD ? FD.moreSub() : ""].filter(Boolean).join(" · ");
    const grp = (t, rows) => K ? `<div class="sect k-sect" role="heading" aria-level="2">${t}</div><div class="mlist k-group">${rows}</div>` : `<div class="sect" role="heading" aria-level="2">${t}</div><div class="card mlist" style="padding:0 4px">${rows}</div>`;
    // three short groups with one-line subtitles, not one 12-row list (flow review, test2401)
    return appbar("More") + `<main>${grp("Your Room", `${item("freezer", "🧊", FD ? "Freezer & Feeders" : "Freezer", fzs)}${item("supplies", "🧴", "Supplies", model.supplies.length ? `${model.supplies.filter((x) => x.level !== "ok").length} Low Or Out · ${model.supplies.length} In All` : "Substrate, supplements, insects…")}${BR ? item("breeding", "🥚", "Breeding", BR.moreSub()) : ""}${item("archived", "🗃️", "Archived Animals", `${model.archived.length} Archived`)}`)}${grp("Guides & Printouts", `${item("guide", "📖", "Care Guide", "Temps and prey size for 1,466 species")}${item("outage", "🔦", "Power Outage", "What to do when the heat goes off")}${item("sitter", "📋", "Pet Sitter Sheet", "A care plan to print or send")}${LB() ? item("labels", "🔖", "Enclosure Labels", "QR labels that open each animal") : ""}${GN ? item("genetics", "🧬", "Genetics Calculator", `${Gate.isPro() ? "" : "⭐ Pro · "}Ball python and leopard gecko odds`) : ""}`)}${grp("App", `${/*@test*/LINK && LINK.isOwner() ? item("sync", "🏠", esc(LINK.title), LINK.summary()) : /*@end-test*/""}${item("settings", "⚙️", "Settings", "Maintenance days, payday, reminders")}${item("backup", "💾", "Backup & Restore", "Backups, spreadsheets, imports")}${item("pro", "⭐", CFG.proName, Gate.isPro() ? "Unlocked" : realAnimals().length ? `Free: Up To ${Gate.limit} Active Animals${model.active.filter((a) => !a.sample).length > Gate.limit ? ` · You Have ${model.active.filter((a) => !a.sample).length}` : ""}` : "Restore A Purchase Or See What Pro Adds")}${item("feedback", "✉️", "Send Feedback", "Ideas, problems, questions")}${item("shareapp", "📤", `Share ${esc(CFG.appName)}`, "Send It To A Friend")}${W.AppUpdate ? `<button type="button" data-act="whatsnew"><span class="mi" aria-hidden="true">✨</span><span class="mt">What's New<span class="ms">Notes for recent versions</span></span><span class="chev" aria-hidden="true">›</span></button>` : ""}`)}<div class="sect" role="heading" aria-level="2">More From One More Tank Studio</div><div class="card mlist studio" style="padding:0 4px">${STUDIO.map((x) => `<button type="button" data-act="studio" data-id="${x.id}"><img class="sicon" src="${x.icon}" alt="" aria-hidden="true"><span class="mt">${esc(x.name)}<span class="ms">${esc(x.what)}</span></span>${(iosApp() ? x.iosUrl : x.url) ? `<span class="sbadge">${iosApp() ? "App Store" : "Google Play"} ›</span>` : `<span class="sbadge soon">Coming Soon</span>`}</button>`).join("")}</div><div class="foot"><div>${esc(CFG.appName)} by ${esc(CFG.developer || "One More Tank Studio")}</div><button type="button" data-act="buildline">${build ? (/*@test*/!storeBuild() ? `Test Build ${esc(build.number)} · ${esc(String(build.commit || "").slice(0, 7))}` : /*@end-test*/`${appVer ? `Version ${esc(appVer)} · ` : ""}Build ${esc(build.number)}`) : appVer ? `Version ${esc(appVer)}` : "Build Unknown"}</button><div>Your data stays on this phone.</div></div></main>`;
  }
  // the studio's other apps, with their store pages (an app with no link yet says "Coming Soon")
  const STUDIO = [
    { id: "siphon", name: "Siphon", what: "Aquarium & Fish Tank Tracker", icon: "img/siphon.png", url: "https://play.google.com/store/apps/details?id=app.siphon.tanks", iosUrl: "https://apps.apple.com/app/id6851736963" },
    // (on both stores since Dec 30 2026: site/app-versions.json; E3 #9)
    { id: "leaflitter", name: "Leaflitter", what: "Isopod Colony Keeper", icon: "img/leaflitter.png", url: "https://play.google.com/store/apps/details?id=app.onemoretank.isopods", iosUrl: "https://apps.apple.com/app/id6853262657" },
  ];
  function openStudio(id) {
    const x = STUDIO.find((y) => y.id === id); if (!x) return;
    const ios = iosApp(), url = ios ? x.iosUrl : x.url, where = ios ? "The App Store" : "Google Play";
    if (!url) { toast(`🌱 ${x.name} Is Coming Soon`); return; }
    try { W.__lastOpen = url; if (!W.__noDownload) W.open(url, "_system"); toast(`⭐ Opening ${x.name} ${ios ? "In" : "On"} ${where}…`); }
    catch (e) { toast(`⚠️ Couldn't Open ${where}: ${(e && e.message) || e}`); }
  }
  // What To Buy (rmodel.js shoppingOf, the Reptile Room card's rules): the Shop Run (shop sizes low or running short within
  // 3 weeks, each with Bought), Order Or Bridge (a mail-order size short before an order could arrive: order a bag, or
  // bridge with single feeders from the shop) and Order Soon. Today shows them in a line each; the Freezer screen in full.
  const byVendor = (l) => { const g = new Map(); l.forEach((x) => { const v = String(x.f.vendor || "").trim(); if (!g.has(v)) g.set(v, []); g.get(v).push(x); }); return [...g]; };
  function buyLines(m) {
    const b = m.shopping; if (!b) return "";
    const line = (icon, t, l) => byVendor(l).map(([v, xs]) => `<div class="small buyline"><b>${icon} ${t}${v ? ` · ${esc(v)}` : ""}:</b> ${esc(xs.map((x) => M.fzQty(x.f, x.qty)).join(", "))}</div>`).join("");
    return (b.shop.length ? line("🏪", "Shop Run", b.shop) : "") + (b.bridge.length ? line("📦", "Order Or Bridge", b.bridge) : "");
  }
  function buyHtml() {
    const b = model.shopping; if (!b || !(b.shop.length + b.bridge.length + b.soon.length)) return "";
    const left = (f) => `${f.count} Left${f.weeks != null ? ` (About ${Math.max(0, Math.floor(f.weeks))} ${Math.floor(f.weeks) === 1 ? "Week" : "Weeks"})` : ""}`;
    const bagTxt = (x) => (x.bag ? `Order A Bag Of ${x.bag}` : "Place An Order");
    const row = (x, what, sub, qty) => `<div class="frow buyrow"><div class="fn"><b>${esc(what)}</b><span class="muted small">${esc(sub)}</span></div><button type="button" class="qb acc" data-act="fzbuy" data-id="${esc(x.f.id)}" data-qty="${esc(qty)}" aria-label="Bought: ${esc(x.f.name)}">Bought</button></div>`;
    // (no emoji on a card's heading: the kit's headings have none)
    const card = (t, l, r) => byVendor(l).map(([v, xs]) => `<div class="card buycard"><div class="sbt">${t}${v ? ` · ${esc(v)}` : ""}</div>${xs.map(r).join("")}</div>`).join("");
    return `<div class="sect" role="heading" aria-level="2">What To Buy</div>`
      + card("Shop Run", b.shop, (x) => row(x, M.fzQty(x.f, x.qty), `${left(x.f)} · Enough For The Next 3 Weeks`, x.qty))
      + card("Order Or Bridge", b.bridge, (x) => row(x, M.fzQty(x.f, x.qty), `${left(x.f)} · Short Before An Order Could Arrive: ${bagTxt(x)}, Or Bridge With ${x.qty} From The Shop`, x.bag || x.qty))
      + card("Order Soon", b.soon, (x) => row(x, x.bag ? `${x.f.name}: Bag Of ${x.bag}` : M.fzQty(x.f, x.qty), `${left(x.f)} · ${bagTxt(x)} Within 2 Weeks`, x.bag || x.qty));
  }
  function freezerScreen() {
    // sizes hidden with "No Longer Used": listed at the bottom, each with Use Again
    const hid = model.allFreezer.filter((f) => f.unused);
    const hidden = hid.length ? `<div class="sect" role="heading" aria-level="2">Hidden Sizes</div>${hid.map((f) => `<div class="trow"><div class="tt"><div class="tn">${esc(f.name)}</div><div class="tx">No Longer Used</div></div><div class="tdo"><button type="button" class="qb" data-act="fzunhide" data-id="${esc(f.id)}">Use Again</button></div></div>`).join("")}` : "";
    const rows = model.freezer.map((f) => `<div class="card"><div class="frow"><div class="fc ${f.empty ? "late" : f.low ? "warn" : ""}">${esc(f.count)}</div><div class="fn"><b>${esc(f.name)}${f.old ? ` <span class="chip warn oldchip" title="Bought ${esc(M.pretty(f.oldest, model.today))}">Old</span>` : ""}</b>${f.source === "order" || f.source === "shop" || f.vendor ? `<span class="muted small">${f.source === "order" ? "📦 Mail Order" : "🏪 Shop"}${f.vendor ? ` · ${esc(f.vendor)}` : ""}${f.source === "order" && M.num(f.bag) > 0 ? ` · Bags Of ${esc(M.num(f.bag))}` : ""}</span>` : ""}${f.old ? `<span class="muted small warn">Oldest In The Freezer Bought ${esc(M.pretty(f.oldest, model.today))} (${f.oldDays} Days Ago): Use These First</span>` : ""}<span class="muted small">${f.weeks != null ? `About ${Math.max(0, Math.floor(f.weeks))} ${Math.floor(f.weeks) === 1 ? "Week" : "Weeks"} Left` : "No Animal Eats These Yet"}${f.eaters.length ? ` · ${esc(f.eaters.map((a) => a.name).join(", "))}` : ""}${f.unitCost ? ` · ${M.money(f.unitCost)} Each` : ""}${f.grams ? ` · ${esc(M.fmtWeight(f.grams))} Each` : ""}</span>${f.lastBuy ? `<span class="muted small">Last Restock ${esc(M.pretty(f.lastBuy, model.today))}: ${f.lastBuyQty}${f.lastBuyPrice != null ? ` For ${M.money(f.lastBuyPrice)}` : ""}</span>` : ""}</div></div><div class="chips" style="margin-top:10px"><button type="button" class="qb acc" data-act="fzbuy" data-id="${esc(f.id)}">Bought</button><button type="button" class="qb" data-act="fzcount" data-id="${esc(f.id)}">Recount</button><button type="button" class="qb" data-act="fzedit" data-id="${esc(f.id)}">Edit</button></div></div>`).join("");
    // Freezer & Feeders: the frozen sizes, then the live cultures (rfeeders.js), then restocks and pulls
    const cult = FD ? FD.sectionHtml() : "", hasCult = FD && FD.moreSub();
    return appbar(FD ? "Freezer & Feeders" : "Freezer", `<button type="button" class="tbtn" data-act="fzadd">➕ Size</button>${hasCult ? `<button type="button" class="tbtn" data-act="cfadd">➕ Culture</button>` : ""}`, true) + `<main>${buyHtml()}${rows ? (FD ? `<div class="sect" role="heading" aria-level="2">Frozen</div>` : "") + rows : hidden ? "" : hasCult ? `<div class="card"><p class="muted small" style="margin:0 0 8px">Add the frozen feeders you keep (Small Mice, Weaned Rats…) to count them and get a warning before you run out.</p><button type="button" class="k-btn sec btn wide" data-act="fzadd">➕ Add A Feeder Size</button></div>` : `<div class="empty"><div class="ei">🧊</div><h2>No Feeder Sizes Yet</h2><p>Add the frozen feeders you keep (Small Mice, Weaned Rats…) to count them and get a warning before you run out.</p><button type="button" class="k-btn pri btn acc" data-act="fzadd">➕ Add A Feeder Size</button></div>`}${hidden}${cult}${rows ? `<div class="sect" role="heading" aria-level="2">Restocks And Pulls</div>${logRows(model.logs.filter((l) => l.d.type === "freezer").slice().reverse().slice(0, 40), { empty: "Nothing Logged Yet" })}` : ""}</main>`;
  }
  function suppliesScreen() {
    const lv = [["ok", "Plenty"], ["low", "Low"], ["out", "Out"]];
    const rows = model.supplies.map((x) => `<div class="card"><div class="frow"><div class="fn"><b>${esc(x.name)}</b><span class="muted small">${x.expires ? (x.expIn < 0 ? `<span class="late">Expired ${esc(M.pretty(x.expires, model.today))}</span>` : `Expires ${esc(M.pretty(x.expires, model.today))}`) : "No Expiry Date"}</span></div><button type="button" class="qb" data-act="supedit" data-id="${esc(x.id)}" aria-label="Edit ${esc(x.name)}">✏️</button></div><div class="fchips" role="group" aria-label="${esc(x.name)}: How Much Is Left" style="margin-top:8px">${lv.map(([k, t]) => `<button type="button" data-act="suplevel" data-id="${esc(x.id)}" data-v="${k}" aria-pressed="${x.level === k}">${t}</button>`).join("")}</div></div>`).join("");
    return appbar("Supplies", `<button type="button" class="tbtn" data-act="supadd">➕ Supply</button>`, true) + `<main>${rows || `<div class="empty"><div class="ei">🧴</div><h2>No Supplies Yet</h2><p>Keep track of substrate, calcium, vitamins, feeder insects and anything that runs out or expires. Today shows what's low.</p><button type="button" class="k-btn pri btn acc" data-act="supadd">➕ Add A Supply</button></div>`}</main>`;
  }
  function guideList() {
    const g = G(); if (!g) return `<p class="muted">Opening The Care Guide…</p>`;
    const r = g.search(ui.gq || "", { group: ui.gg || "" });
    const q = String(ui.gq || "").trim();
    if (!r.length) return `<p class="muted">No Species Found. Try Another Name${OWN && q ? ", or add it yourself" : ""}.</p>${q ? ownMissHtml(q, "guide") : ""}`;
    return `<div class="list">${r.map((e) => `<button type="button" class="grow" data-act="gshow" data-id="${esc(e.id)}"><b>${esc(e.n)}</b><span class="muted small">${ownSub(e)}</span></button>`).join("")}</div>${q ? (r.some((e) => g.key(e.n) === g.key(q)) ? "" : ownMissHtml(q, "guide", true)) : !(W.REPTILE_OWN || []).length ? ownButtons("Not In The Guide?") : ""}`;
  }
  // Your Species' two buttons (the Care Guide's home: under Your Species, or under the list when there are none yet)
  const ownButtons = (lead) => (OWN ? `<div class="chips ownnm">${lead ? `<span class="muted small">${lead}</span>` : ""}<button type="button" class="k-btn sec btn" data-act="ownadd" data-q="" data-from="guide">➕ Add Your Own Species</button>${OWN.address() ? `<button type="button" class="k-btn sec btn" data-act="ownsug" data-q="" data-from="guide">✉️ Suggest It To Us</button>` : ""}</div>` : "");
  // a species row's second line: a keeper's own one says so
  const ownSub = (e) => (e.own ? [e.sci ? `<i>${esc(e.sci)}</i>` : "", esc(e.g), "⭐ Your Species"] : [`<i>${esc(e.sci)}</i>`, esc(e.g), esc(e.lvl), e.est ? "Estimated" : ""]).filter(Boolean).join(" · ");
  function guideScreen() {
    if (!G()) loadGuide().then(() => render()).catch(() => toast("⚠️ Couldn't Open The Care Guide"));
    return appbar("Care Guide", "", true) + `<main>${guideHome()}<label class="vh" for="g_q">Search</label><input id="g_q" type="search" value="${esc(ui.gq || "")}" placeholder="Search A Species" autocomplete="off"><div class="fchips" role="group" aria-label="Group">${[["", "All"]].concat((G() ? G().GROUPS : []).map((x) => [x, x + "s"])).map(([k, t]) => `<button type="button" data-act="ggroup" data-g="${esc(k)}" aria-pressed="${(ui.gg || "") === k}">${esc(t)}</button>`).join("")}</div><div id="glist">${guideList()}</div><p class="muted small">Long-term keeping ranges from public care sheets, kept conservative. "About" or "Approximate" marks values not yet confirmed in two sources. Picking a species for an animal fills its targets; you can change every one.</p></main>`;
  }
  // the Care Guide home: Your Animals (active animals' linked species) and Recently Viewed (this phone only)
  const RECENT_KEY = "corkbark/guide.recent";
  const recentIds = () => { try { const v = JSON.parse(W.localStorage.getItem(RECENT_KEY) || "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch (e) { return []; } };
  const addRecent = (id) => { const g = G(); if (!g) return; try { W.localStorage.setItem(RECENT_KEY, JSON.stringify(g.recentAdd(recentIds(), id))); } catch (e) { /* private mode: no history kept */ } };
  function guideHome() {
    const g = G(); if (!g || !g.yours) return "";
    const mine = g.yours(model.active), recent = recentIds().map((id) => g.byId(id)).filter(Boolean);
    const row = (e, sub) => `<button type="button" class="grow" data-act="gshow" data-id="${esc(e.id)}"><b>${esc(e.n)}</b><span class="muted small">${sub}</span></button>`;
    // Your Species: the keeper's own, and the two ways to add one the guide doesn't have
    const own = OWN ? (W.REPTILE_OWN || []).slice().sort((a, b) => a.n.localeCompare(b.n)) : [];
    // (with none yet, only the two buttons, under the list: guideList)
    const ownH = own.length ? `<div class="sect gsect" role="heading" aria-level="2">Your Species</div><div class="list">${own.map((e) => row(e, ownSub(e))).join("")}</div>${ownButtons()}` : "";
    return (mine.length ? `<div class="sect gsect" role="heading" aria-level="2">Your Animals</div><div class="list">${mine.map((x) => row(x.e, esc(x.names.join(", ")))).join("")}</div>` : "")
      + (recent.length ? `<div class="sect gsect" role="heading" aria-level="2">Recently Viewed</div><div class="list">${recent.map((e) => row(e, e.own ? ownSub(e) : `<i>${esc(e.sci)}</i> · ${esc(e.g)}`)).join("")}</div>` : "")
      + ownH
      + (mine.length || recent.length || ownH ? `<div class="sect gsect" role="heading" aria-level="2">All Species</div>` : "");
  }
  // "Can Share An Enclosure?" on a species page: what the guide's own words say (ReptileGuide.share)
  function shareHtml(e) {
    const g = G(); if (!g || !g.share) return "";
    const r = g.share(e), icon = { alone: "🚫", group: "👥", pairs: "👫", unknown: "❔" }[r.kind] || "❔";
    return `<div class="gshare ks-${esc(r.kind)}"><h3 class="gsh">Can Share An Enclosure?</h3><p><b><span aria-hidden="true">${icon}</span> ${esc(r.title)}</b></p><p class="small">${esc(r.reason)}</p></div>`;
  }
  // Compare 2 Species: the search list, or both side by side (differences marked in words, not only color)
  function compareList(e, q) {
    const g = G(); if (!g) return "";
    const r = (String(q || "").trim() ? g.search(q, { limit: 30 }) : g.search("", { group: e.g }).slice(0, 30)).filter((x) => x.id !== e.id);
    if (!r.length) return `<p class="muted">No Species Found. Try Another Name.</p>`;
    return `<div class="list">${r.map((x) => `<button type="button" class="grow" data-act="gcmp" data-id="${esc(x.id)}"><b>${esc(x.n)}</b><span class="muted small"><i>${esc(x.sci)}</i> · ${esc(x.g)}</span></button>`).join("")}</div>`;
  }
  function compareHtml(a, b) {
    const g = G(); if (!g) return "";
    const rows = g.compare(a, b), nd = rows.filter((r) => r.differs).length;
    return `<p class="small">${nd} of ${rows.length} rows differ. Rows marked “≠ Differs” are not the same for both.</p><div class="cmp">${rows.map((r) => `<div class="cmp-row${r.differs ? " diff" : ""}"><div class="cmp-l"><b>${esc(r.label)}</b> <span class="cmp-mark">${r.differs ? "≠ Differs" : "= Same"}</span></div><div class="cmp-v"><div><span class="muted small">${esc(a.n)}</span><span>${esc(r.a)}</span></div><div><span class="muted small">${esc(b.n)}</span><span>${esc(r.b)}</span></div></div>${r.overlap ? `<div class="cmp-o${r.overlap === "No Overlap" ? " none" : ""}">${esc(r.overlap)}</div>` : ""}</div>`).join("")}</div>`;
  }
  // Use These Settings: which of an animal's settings the guide would change (only what fill() gives and the animal has)
  function applyPlan(a, e) {
    const g = G(), stage = a.stage && M.STAGE[a.stage] ? a.stage : "adult", f = g.fill(e, stage);
    const rr = (r) => (Array.isArray(r) && r.length === 2 ? `${r[0]}–${r[1]}` : "Not Set"), rows = [], changes = {}, tgt = {};
    for (const [k, label, unit] of M.TGT) {
      if (!f.tgt[k]) continue;
      const cur = M.rangeOf(a.tgt, k), nw = f.tgt[k], same = !!cur && cur[0] === nw[0] && cur[1] === nw[1];
      rows.push({ label: `${label} (${unit})`, cur: rr(cur), nw: rr(nw), same }); if (!same) tgt[k] = nw.slice();
    }
    if (Object.keys(tgt).length) changes.tgt = tgt;
    if (a.feedMode === "schedule" && f.feedDays) {
      const same = +a.feedDays === f.feedDays;
      rows.push({ label: `Feeds Every (${M.STAGE[stage]})`, cur: a.feedDays ? `${a.feedDays} Days` : "Not Set", nw: `${f.feedDays} ${f.feedDays === 1 ? "Day" : "Days"}`, same }); if (!same) changes.feedDays = f.feedDays;
    }
    if (f.preyPct && a.group === "snake") {
      const cur = a.preyPct, same = !!cur && cur[0] === f.preyPct[0] && cur[1] === f.preyPct[1];
      rows.push({ label: "Prey Size (% Of Body Weight)", cur: cur ? rr(cur) : "Not Set", nw: rr(f.preyPct), same }); if (!same) changes.preyPct = f.preyPct.slice();
    }
    return { stage, stageSet: !!(a.stage && M.STAGE[a.stage]), rows, changes, any: Object.keys(changes).length > 0 };
  }
  function applyCandidates(e) {
    const ty = M.groupOf({ group: e.g });
    return { linked: model.active.filter((a) => a.guide === e.id), same: model.active.filter((a) => a.guide !== e.id && a.group === ty) };
  }
  // a guide entry whose care was copied from close relatives (est: true): one line at the top of its care card
  const EST_LINE = "Care Based On Close Relatives, Check Before Buying";
  const estHtml = (e) => (e && e.est && !e.own ? `<p class="estline" role="note" aria-label="${EST_LINE}">⚠️ ${EST_LINE}</p>` : "");
  function guideCardHtml(e) {
    const g = G(); if (!g || !e) return "";
    return `<div class="kv">${g.card(e).map(([k, v]) => `<span>${esc(k)}</span><span>${esc(v)}</span>`).join("")}</div>${e.note ? `<p class="small">💡 ${esc(e.note)}</p>` : ""}${e.own ? `<p class="muted small">⭐ Your Species: the values you entered. Kept on this phone and in your backups.</p>` : g.sourceLine && g.sourceLine(e) ? `<p class="muted small">${esc(g.sourceLine(e))}</p>` : ""}`;
  }
  function archivedScreen() {
    const rows = model.archived.map((a) => `<div class="trow"><button type="button" class="tt" data-act="animal" data-id="${esc(a.id)}"><div class="tn">${esc(a.name)}</div><div class="tx">${esc([a.species, [whyLabel(a.archivedWhy), M.realDate(a.archivedOn) ? M.pretty(a.archivedOn, model.today) : ""].filter(Boolean).join(" ")].filter(Boolean).join(" · "))}</div></button><div class="tdo"><button type="button" class="qb" data-act="unarchive" data-id="${esc(a.id)}">Bring Back</button></div></div>`).join("");
    // the animals an import parked at the free limit (archivedWhy "limit") come back in one tap (c-migrate tapped 35 times)
    const parked = model.archived.filter((a) => a.archivedWhy === "limit").length;
    const all = parked ? `<div class="card"><p class="small">${esc(IM() ? IM().plural(parked, "animal") : parked)} an import or a restore put here at the free limit.</p><button type="button" class="k-btn pri btn wide acc" data-act="bringall">♻️ Bring Back All ${parked}</button></div>` : "";
    return appbar("Archived Animals", "", true) + `<main>${all}${rows || `<div class="empty"><div class="ei">🗃️</div><h2>Nothing Archived</h2><p>An animal you archive (sold, rehomed or passed away) keeps its history here.</p></div>`}</main>`;
  }
  function settingsScreen() {
    const fd = Number.isInteger(+db.settings.feedDay) ? +db.settings.feedDay : -1, rd = +db.settings.retryDays || 4;
    const mc = M.maintClean(db.settings.maint), mdOn = !!M.maintOf(db.settings);
    return appbar("Settings", "", true) + `<main><div class="card"><div class="sect" role="heading" aria-level="2" style="margin-top:0">Maintenance Days</div><div class="fchips" role="group" aria-label="Maintenance Days">${M.MAINT_DAYS.map((t, i) => `<button type="button" data-act="mdday" data-v="${i + 1}" aria-pressed="${mc.days.includes(i + 1)}">${t}</button>`).join("")}</div><label>Move Due Dates</label><div class="pick" role="group" aria-label="Move Due Dates">${M.MAINT_MODES.map((k) => `<button type="button" data-act="mdmode" data-v="${k}" aria-pressed="${mc.mode === k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join("")}</div><p class="muted small">Jobs still follow their schedules; their due dates move to these days.</p><p class="muted small" id="md_one">With one day a week, a job lands every 1 or 2 weeks; its schedule line says which.</p></div><div class="card"><div class="sect" role="heading" aria-level="2" style="margin-top:0">Feeding Day</div><p class="muted small">${mdOn ? "Maintenance Days are on: next feeds move to those days instead." : "Feed on one day of the week? Next feeds move to that day."}</p><div class="fchips">${[[-1, "Any Day"]].concat(M.WEEKDAYS.map((d, i) => [i, d])).map(([v, t]) => `<button type="button" data-act="setfd" data-v="${v}" aria-pressed="${fd === v}">${t}</button>`).join("")}</div></div><div class="card"><div class="sect" role="heading" aria-level="2" style="margin-top:0">After A Refusal</div><p class="muted small">Offer food again after this many days.</p><div class="fchips">${[2, 3, 4, 5, 7].map((v) => `<button type="button" data-act="setrd" data-v="${v}" aria-pressed="${rd === v}">${v} Days</button>`).join("")}</div></div><div class="card"><div class="sect" role="heading" aria-level="2" style="margin-top:0">Daily Reminder</div><p class="muted small">One phone notification on days when a feed or care is due, with everything due that day. Never between 10 PM and 7 AM.</p><p class="muted small" id="remhorizon">Reminders are planned 2 weeks ahead each time you open ${esc(String(CFG.appName || "Corkbark").replace(/ Test$/, ""))}. If it stays closed that long, one last notification asks you to open it.</p>${remBlocked() ? `<p class="small warn" id="remblocked" role="note">⚠️ On, but notifications are blocked for this app on ${iosApp() ? "your iPhone" : "this phone"}, so none can show. Turn them on in ${iosApp() ? "Settings › Notifications" : "Android Settings › Apps › Notifications"}.</p>` : ""}<div class="fchips"><button type="button" data-act="remon" data-v="0" aria-pressed="${!(db.settings.remind || {}).on}">Off</button><button type="button" data-act="remon" data-v="1" aria-pressed="${!!(db.settings.remind || {}).on}">On</button></div>${(db.settings.remind || {}).on ? `<div class="fchips" role="group" aria-label="Time">${[7, 8, 9, 12, 17, 19, 21].map((h) => `<button type="button" data-act="remhour" data-v="${h}" aria-pressed="${remHour() === h}">${hourLabel(h)}</button>`).join("")}</div><div class="fchips" role="group" aria-label="Notifications"><button type="button" data-act="remeach" data-v="0" aria-pressed="${!(db.settings.remind || {}).each}">One Summary</button><button type="button" data-act="remeach" data-v="1" aria-pressed="${!!(db.settings.remind || {}).each}">One Per Animal</button></div><p class="muted small">One Per Animal adds a notification for each animal due, with Fed, Refused or Done.</p>` : ""}</div><div class="card"><div class="sect" role="heading" aria-level="2" style="margin-top:0">Payday</div><p class="muted small">Animals set to feed after payday get fed on the first ${M.WEEKDAYS[fd >= 0 ? fd : 6]} on or after each payday.</p><div class="row2"><label>A Recent Payday<input id="s_pay" type="date" value="${esc(M.readDate(db.settings.payday))}"></label><label>Paid Every (Days)<input id="s_payevery" inputmode="numeric" value="${esc(db.settings.payEvery || 14)}"></label></div><div class="acts"><button type="button" class="k-btn sec btn" data-act="payclear">Clear</button><button type="button" class="k-btn pri btn acc" data-act="paysave">Save Payday</button></div>${model.pay ? `<p class="small ok">Next Payday Feeding: ${esc(M.pretty(model.pay.next, model.today))}</p>` : ""}</div><div class="card"><div class="sect" role="heading" aria-level="2" style="margin-top:0">Units</div><p class="muted small">Weights in grams with ounces beside them, temperatures in °F, doses in mL.</p></div></main>`;
  }
  function photoSizeLine() {
    if (!pstats) {
      if (!pstatsLoading) { pstatsLoading = true; db.photoStats().then((r) => { pstats = r; }, () => { pstats = { count: 0, bytes: 0, failed: true }; }).finally(() => { pstatsLoading = false; if (ui.more === "backup" && !ui.animal) render(); }); }
      return `<p class="small muted psize">Photos: Counting…</p>`;
    }
    return pstats.failed ? "" : `<p class="small muted psize">${esc(PT.sizeText(pstats.count, pstats.bytes))}</p>`;
  }
  // ---- the weekly Automatic Backup (free; apps/shared/autobackup.js, Siphon's rules): once a week, when the app opens or
  // comes back, a copy of the animals and log (no photos, no sample animals) is kept on this phone with the copy before it.
  // Restoring one goes through Restore This Backup? (the copy from before the restore and Undo Restore come with it). ----
  const AB_TRY = "reptileroom/pref.autoBackupTry", AB_NOTE = "reptileroom/pref.autoBackupNote";
  let AB = null, abSeen = null, abReading = false, CB = null; // (CB: Cloud Backup, Pro: rcloud.js)
  const abNote = (m) => { try { if (m) W.localStorage.setItem(AB_NOTE, m); else W.localStorage.removeItem(AB_NOTE); } catch (e) { /* shown once */ } };
  const abRealLists = () => { const keep = hasSamples() ? notSample() : null; return keep ? Object.fromEntries(Object.entries(db.lists).map(([l, arr]) => [l, arr.filter((it) => keep(l, it))])) : db.lists; };
  function autoSetup() {
    if (AB || !W.AutoBackupKit || !db) return AB;
    AB = W.AutoBackupKit.create({
      backend: db.backend, format: S.FORMAT, slug: SLUG, now, storage: W.localStorage, tryKey: AB_TRY,
      doc: async () => JSON.stringify({ format: S.FORMAT, version: 1, exported: new Date(now()).toISOString(), auto: true, lists: abRealLists(), settings: db.settings }),
      count: (d) => (Array.isArray(d.lists.animals) ? d.lists.animals.length : 0),
      main: () => db.lists.animals.filter((it) => !isSampleIt(it)).length,
      empty: () => !db.lists.animals.some((it) => !isSampleIt(it)) && !db.lists.log.some((it) => !isSampleIt(it)),
      unsafe: () => !!(db.readOnly || (db.problems && db.problems.length) || (db.damagedKept && db.damagedKept.length)), // (Duet E13 #1: damaged data never replaces the last good copy)
      note: (m) => { if (/^Error: /.test(m)) abNote(m.replace(/^Error: /, "")); },
    });
    return AB;
  }
  async function autoRead() {
    if (!autoSetup() || abReading) return abSeen;
    abReading = true;
    try { abSeen = { latest: await AB.stamp("latest"), older: await AB.stamp("older") }; } catch (e) { abSeen = { latest: null, older: null }; }
    finally { abReading = false; }
    if (ui.more === "backup" && !ui.animal && !ui.sheet) render();
    return abSeen;
  }
  async function autoBackup() {
    if (!autoSetup()) return false;
    const made = await AB.run().catch(() => false);
    if (made) abNote("");
    if (made || !abSeen) await autoRead();
    return made;
  }
  W.__autoBackup = autoBackup; // (tests)
  function autoCard() {
    if (!W.AutoBackupKit) return "";
    if (!abSeen) { autoRead(); }
    const a = abSeen && abSeen.latest, o = abSeen && abSeen.older, when = W.AutoBackupKit.when;
    let bad = ""; try { bad = W.localStorage.getItem(AB_NOTE) || ""; } catch (e) { bad = ""; }
    const info = !abSeen ? "Automatic Backup: Checking…" : a ? `Automatic Backup: ${when(a.at)} · No Photos${o ? ` · Older: ${when(o.at)}` : ""}` : "Automatic Backup: None Yet (Made Weekly)";
    return `<div class="card" id="autocard"><div class="sect" role="heading" aria-level="2" style="margin-top:0">Automatic Backup</div><p class="muted small">Once a week ${esc(CFG.appName)} keeps a copy of your animals, log and freezer on this phone, and the copy before it. It has no photos: Save Backup File has those.</p><p class="small" id="auto_info">${esc(info)}</p>${bad ? `<p class="small warn">⚠️ The last automatic backup didn't work: ${esc(bad)}. ${esc(CFG.appName)} tries again next week.</p>` : ""}${a ? `<button type="button" class="k-btn sec btn wide" data-act="autorestore" data-v="latest">↩️ Restore Automatic Backup</button>` : ""}${a && o ? `<button type="button" class="k-btn sec btn wide" data-act="autorestore" data-v="older">↩️ Restore Older Automatic Backup</button>` : ""}${a ? `<button type="button" class="k-btn sec btn wide" data-act="autoshare">📤 Share Automatic Backup</button>` : ""}</div>`;
  }
  async function autoRestore(which) {
    if (!autoSetup()) return;
    const a = await AB.stamp(which).catch(() => null);
    if (!a) { toast("⚠️ There's No Automatic Backup To Restore"); return; }
    const info = S.readBackup(a.text);
    if (!info.ok) { toast(`⚠️ Couldn't Restore The Automatic Backup: ${info.error}`); return; }
    openSheet("restore", { info, auto: W.AutoBackupKit.when(a.at) });
  }
  async function autoShare() {
    if (!autoSetup()) return;
    try {
      const a = await AB.stamp("latest");
      if (!a) { toast("⚠️ There's No Automatic Backup To Share"); return; }
      const name = AB.shareName(a), how = await shareFile(name, a.text, "application/json", `${CFG.appName} Automatic Backup`);
      toast(how === "shared" ? "✅ Automatic Backup Ready: Pick Where To Keep It" : `✅ Saved ${name}`);
    } catch (e) { toast(e && /cancel/i.test(String(e.message)) ? "Automatic Backup Not Shared" : "⚠️ Couldn't Share The Automatic Backup"); }
  }
  // ---- Cloud Backup (Corkbark Pro; Android): Siphon's, ported. Every night and after changes, a copy of the animals,
  // log, freezer, settings and photos goes to one backup file on Google Drive or to a folder Android's picker offers.
  // The rules are Siphon's drivebackup.js (SiphonFolderBackup.forApp), the card is apps/shared/cloudui.js, the copying is
  // the RoomBackup plugin (Siphon's Java, made by apps/shared/android/roombackup.js). Restoring is free: the chosen copy
  // opens Restore This Backup? (the copy from before it and Undo Restore come with it). No plugin (iPhone): no card. ----
  function cloudSetup() {
    const C = W.Capacitor, RB = C && C.Plugins && C.Plugins.RoomBackup;
    if (CB || !RB || !W.SiphonFolderBackup || !W.CloudBackupUI || !db) return CB;
    const realIds = () => new Set(abRealLists().animals.map((it) => M.P(it.description).id).filter(Boolean));
    const kit = W.SiphonFolderBackup.forApp({
      prefix: "corkbark", app: CFG.appName, pro: CFG.proName, format: S.FORMAT, version: 1, main: ["animal", "animals"], where: "More → Backup & Restore",
      data: {
        lists: () => abRealLists(),
        count: (l) => ({ main: l.animals.length, log: l.log.length, other: l.freezer.length + l.supplies.length }),
        hashParts: (l) => S.LISTS.map((k) => l[k]),
        empty: () => Object.fromEntries(S.LISTS.map((k) => [k, []])),
        parsed: (p) => ({ main: p.counts.animals, log: p.counts.log, other: p.counts.freezer, photos: p.counts.photos, exported: null }),
        // photos: every animal's timeline, as Save Backup File writes them (photos: each cover; photoTimeline: all)
        photoDoc: (list) => { const photoTimeline = {}, cover = {}; for (const x of list) (photoTimeline[x.key] = photoTimeline[x.key] || []).push({ at: x.at, cap: x.cap || "", cover: !!x.cover, data: x.data }); for (const [id, t] of Object.entries(photoTimeline)) cover[id] = (t.find((e) => e.cover) || t[0]).data; return { photos: cover, photoTimeline }; },
        addPhotos: (parsed, pp) => { if (!(pp && pp.ok)) return false; parsed.timeline = { ...(pp.timeline || {}), ...(parsed.timeline || {}) }; parsed.photos = { ...(pp.photos || {}), ...(parsed.photos || {}) }; parsed.counts.photos = (parsed.counts.photos || 0) + ((pp.counts && pp.counts.photos) || 0); return true; },
        plans: false,
      },
    });
    const photoSrc = {
      available: () => true,
      count: async () => { let n = 0; for (const id of realIds()) n += (await db.photoList(id)).length; return n; },
      all: async () => { const out = []; for (const id of realIds()) for (const e of await db.timelineData(id)) out.push({ key: id, at: e.at, cap: e.cap, cover: e.cover, data: e.data }); return out; },
      out: (x) => x,
    };
    CB = W.CloudBackupUI.create({
      plugin: RB, kit, app: CFG.appName, pro: CFG.proName, words: { main: ["Animal", "Animals"], mainLower: "animals" },
      cls: { pri: "k-btn pri btn acc wide", sec: "k-btn sec btn wide", row: "cbk-row" },
      folderDeps: { now, extra: () => ({ settings: db.settings }), photos: () => photoSrc, isPro: () => Gate.isPro(), note: (m) => { if (/^Error: /.test(m)) abNote(m.replace(/^Error: /, "")); } },
      parse: (t) => S.readBackup(t),
      isEmpty: (p) => !(p.counts.animals + p.counts.log),
      openRestore: (info, label) => openSheet("restore", { info, cloud: label }),
      openPro: () => openSheet("pro", { why: "cloud" }),
      toast: (m) => toast(m),
      redraw: () => { if (ui.more === "backup" && !ui.animal && !ui.sheet) render(); },
    });
    CB.cardHtml = () => CB.html();
    return CB;
  }
  W.__cloud = () => CB; // (tests)
  // what the store found wrong at start (rstore.js db.problems, Duet E13 #1): one line each, Title Case
  const PROB_NM = { "animals.json": "Animals", "log.json": "Log", "freezer.json": "Freezer", "supplies.json": "Supplies", "deleted.json": "Deleted Items", "settings.json": "Settings", "journal.json": "The Save Journal" };
  function problemLines() {
    return (db && db.problems ? db.problems : []).map((p) => {
      const n = PROB_NM[p.file] || p.file;
      if (p.kind === "unreadable") return `${n}: Couldn't Be Read This Time`;
      if (p.kind === "spare") return `${n}: Damaged, Put Back From The Spare Copy (One Save Older)`;
      if (p.kind === "part") return `${n}: Damaged, Only The Readable Records Kept${typeof p.count === "number" ? ` (${p.count})` : ""}`;
      return `${n}: Damaged, Nothing Could Be Read`;
    });
  }
  function problemCard() {
    const ls = problemLines(), dk = (db && db.damagedKept) || []; if (!ls.length && !dk.length) return "";
    const ro = db.readOnly;
    const earlier = !ls.length ? `<p class="small">A damaged copy of ${esc(dk.map((n) => PROB_NM[n] || n).join(", "))} from an earlier start is kept on this phone.</p>` : "";
    return `<div class="card probcard" role="alert"><div class="sect" role="heading" aria-level="2" style="margin-top:0">⚠️ Saved Data Problem</div>${ls.length ? `<ul class="small">${ls.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}${earlier}<p class="small">${ro ? "Nothing can be saved until it reads: close the app fully and open it again. Your files were not changed." : `${dk.length ? "The damaged file was kept on this phone. " : ""}If something is missing, restore your newest backup below. The weekly Automatic Backup is paused until then, so it keeps the last good copy.`}</p>${!ro && dk.length ? `<button type="button" class="k-btn sec btn wide" data-act="clrdamaged">✅ Everything Looks Right: Resume Automatic Backup</button>` : ""}</div>`;
  }
  function backupScreen() {
    return appbar("Backup & Restore", "", true) + `<main>${problemCard()}<div class="card"><div class="sect" role="heading" aria-level="2" style="margin-top:0">Save A Backup</div><p class="muted small">One file with every animal, log entry, freezer count and photo. Keep it somewhere safe, such as ${iosApp() ? "iCloud Drive" : "Google Drive"} or email.</p>${photoSizeLine()}<button type="button" class="k-btn pri btn acc wide" data-act="export">⬇️ Save Backup File</button></div>${autoCard()}${CB ? CB.cardHtml() : ""}<div class="card"><div class="sect" role="heading" aria-level="2" style="margin-top:0">Spreadsheets</div><p class="muted small">CSV files that open in ${iosApp() ? "Numbers or Excel" : "Google Sheets, Excel or Numbers"}. For reading only: restore needs the backup file.</p><div class="chips"><button type="button" class="qb" data-act="csv" data-v="animals">📄 Animals</button><button type="button" class="qb" data-act="csv" data-v="log">📄 Log</button><button type="button" class="qb" data-act="csv" data-v="money">📄 Money</button></div></div>${IM() ? `<div class="card"><div class="sect" role="heading" aria-level="2" style="margin-top:0">Add From A File</div><p class="muted small">Another app's spreadsheet (animals, feeds, sheds, weights), a temperature and humidity sensor's CSV, or Hand-Over Records from another keeper. Adds to what's here: nothing is replaced.</p><button type="button" class="k-btn sec btn wide" data-act="addfile">📥 Import A Spreadsheet Or Records</button></div>` : ""}<div class="card"><div class="sect" role="heading" aria-level="2" style="margin-top:0">Restore</div><p class="muted small">Replaces everything on this phone with the backup's content.</p><button type="button" class="k-btn sec btn wide" data-act="import">📂 Restore From A File</button></div></main>`;
  }
  // the animal page's status tiles (the shared kit's .k-tiles, as Siphon's tank page): feeding, then shed, weight, temps,
  // humidity, the next care item and the next gear, the first four that apply; row: the fact row a tile replaces
  // plain: the schedule is plain "Every N Days" (no payday or Maintenance Day words), so the Feeding tile says it and the
  // Enclosure row doesn't (each fact once on Overview)
  const plainFeed = (a) => a.feedMode === "schedule" && !a.payday && !(a.feedMoved && a.status === "ok") && !mdLands(a, a.feedDays || 7);
  const shedAdvice = (a) => (a.badShed ? (a.alerts.find((x) => x.k === "shed" && /^Retained/.test(x.text)) || {}).text || "Retained Shed" : "");
  function kitTiles(a) {
    const T = model.today, L = { ok: "ok", due: "warn", late: "late" };
    // (late says "Overdue 5d" as every other line, R11 #14; on a Pet Sitter trip a job with the sitter says so, not
    // colored, as the hero, the rows and Today do, R11 blocker 7)
    const inD = (d) => { const n = M.daysBetween(T, d); return n <= 0 ? (n === 0 ? "Due Today" : `Overdue ${-n}d`) : n === 1 ? "Tomorrow" : `In ${n}d`; };
    const SIT = "With The Sitter";
    const out = [];
    if (a.feedMode !== "none") {
      const lf = a.lastFeed, v = a.away ? SIT : a.status === "due" ? "Due Today" : a.status === "late" && a.due ? `Overdue ${M.daysBetween(a.feedFrom || a.due, T)}d` : a.status === "ok" && a.due ? inD(a.due) : a.status === "blue" ? "In Blue" : a.status === "brum" || a.status === "gravid" || a.status === "firstshed" ? "Paused" : lf ? M.ago(lf.d.date, T) : "Not Yet";
      out.push({ icon: "food", label: "Feeding", value: esc(v), sub: esc(a.status === "gravid" || a.status === "firstshed" ? a.statusText : [lf ? `Last ${M.ago(lf.d.date, T)}` : "No Feeds Logged Yet", plainFeed(a) ? `Every ${a.feedDays || 7} Days` : lf && lf.d.prey ? lf.d.prey : ""].filter(Boolean).join(" · ")), lv: a.away ? "" : L[a.status] || "", row: "Last Fed" });
    }
    if (hasShed(a)) out.push({ icon: "shed", label: "Last Shed", value: esc(a.lastShed ? M.ago(a.lastShed.d.date, T) : "Not Yet"), sub: esc(a.status === "blue" ? "In Blue Now" : shedAdvice(a) || (a.lastShed ? (a.lastShed.d.type === "preshed" ? "Pre-lay Shed" : M.QUALITY[a.lastShed.d.quality] || "") : "Log One To Start")), lv: a.status !== "blue" && shedAdvice(a) ? "warn" : "", row: "Last Shed" });
    if (a.trackWeight) out.push({ icon: "scale", label: "Weight", value: esc(a.lastW ? `${M.fmtG(a.lastW.g)} g` : "Not Yet"), sub: esc(a.lastW ? `${M.g2oz(a.lastW.g)} oz · ${M.ago(a.lastW.date, T)}` : "Not Weighed Yet"), lv: a.growth && a.growth.word === "Down" ? "warn" : "", row: "Weight" });
    const tt = a.targets.find((t) => /temp/i.test(t.label)) || a.targets[0];
    // (Pro, with no reading and no Govee sensor: the tile is the way in to Add A Sensor: the Details tab's card was too hidden, Dec 31 2026)
    const gvIn = tt && !a.lastReading && !a.archived && GV && W.CorkbarkGovee && Gate.isPro() && !W.CorkbarkGovee.sensorOf(a); // (Pro only: a free tap still logs a reading, no sales pitch)
    if (tt) out.push({ icon: /humid|rh/i.test(tt.label) ? "drop" : "thermo", label: esc(tt.label), value: esc(fmtRange(tt)), sub: esc(a.lastReading ? `Last ${readingText(a.lastReading, /humid|rh/i.test(tt.label))}` : gvIn ? "No Reading Yet · Tap To Add A Sensor" : "No Reading Yet"), row: tt.label, ...(gvIn ? { act: "Add A Govee Sensor", attrs: `data-act="gvadd" data-id="${esc(a.id)}"` } : {}) });
    const c = a.careDue.slice().sort((x, y) => (x.due < y.due ? -1 : 1))[0];
    if (c) out.push({ icon: "mist", label: esc(c.name), value: esc(c.away ? SIT : inD(c.due)), sub: esc(c.last ? `${c.done} ${M.ago(c.last, T)}` : "Never Logged"), lv: !c.away && c.isDue ? (c.late > 0 ? "late" : "warn") : "" });
    const g = a.gearList.filter((x) => x.due).sort((x, y) => (x.due < y.due ? -1 : 1))[0];
    if (g) out.push({ icon: "wrench", label: "Gear", value: esc(g.away ? SIT : inD(g.due)), sub: esc(g.name), lv: !g.away && g.isDue ? (g.late > 0 ? "late" : "warn") : "" });
    // (each tile is a button, R12: a tap opens that job's log form, the one the quick pills open (Feeding: Fed / Refused);
    // Gear goes to the piece's row and its button, which saves with Undo. Nothing is logged by the tap itself.)
    if (!a.archived) {
      const id = esc(a.id), lg = (k, act) => ({ act, attrs: `data-act="log" data-id="${id}" data-kind="${k}"` });
      const ACT = { Feeding: lg("feed", "Log Feeding"), "Last Shed": lg("shed", "Log Shed"), Weight: lg("weight", "Log Weight") };
      out.forEach((t) => {
        const x = ACT[t.label] || (t.row && tt && t.row === tt.label ? lg("reading", "Log Temp / Humidity") : c && t.label === esc(c.name) && !t.row ? lg("care", `Log ${esc(c.name)}`) : g && t.label === "Gear" ? { act: `Go To ${esc(g.name)}`, attrs: `data-act="geargo" data-id="${id}" data-g="${esc(g.name)}"` } : null);
        if (x && !t.act) Object.assign(t, x); // (a tile that already has its own tap keeps it: the temp tile's Add A Govee Sensor)
      });
    }
    return out.slice(0, 4);
  }
  // the animal page's quick actions with the kit (R12, Dec 29 2026, as Siphon's tank page): one tile per job, at most 6, 3
  // across, always in one order (test5932); "More" (the log sheet, every kind) last. Feeding
  // is one tile with a pop-up menu: Fed (saved at once, with Undo), Refused and Fed With… (the log sheet on Fed, its prey and
  // dusting picks); a snake's Shed and In Blue share one. The menu's choices are the page's own buttons (data-act).
  function quickFold(a, feeds, amph, q) {
    const K = W.APPKIT; K.qmenuBind(D);
    const id = esc(a.id), pill = (b) => b.replace('<button type="button"', '<button type="button" class="k-pill"'), item = (b) => b.replace('<button type="button"', '<button type="button" class="k-qitem"');
    const jobs = [];
    const menu = (k, label, ic, items, at) => { const m = K.qmenu({ key: `${k}-${a.id}`, label, ic: K.icon(ic, 20), items: items.map(item).join("") }); jobs.push({ k, at, html: m.tile, menu: m.menu }); };
    if (feeds) menu("feed", "Feeding", "food", [q("fed", "🍽️", "Fed"), ...(amph ? [] : [q("refuse", "🙅", "Refused")]), `<button type="button" data-act="log" data-id="${id}" data-kind="feed"><span class="qi" aria-hidden="true">${K.icon("food", 20)}</span>Fed With…</button>`, ...(amph ? [] : [`<button type="button" data-act="regurg" data-id="${id}"><span class="qi" aria-hidden="true">${K.icon("health", 20)}</span>Regurgitated</button>`])], 0);
    if (amph) jobs.push({ k: "reading", at: 1, html: pill(q("reading", "💧", "Humidity")) });
    if (a.trackWeight) jobs.push({ k: "weight", at: 2, html: pill(q("weight", "⚖️", "Weigh")) });
    if (hasShed(a) && hasBlue(a)) menu("shed", "Shed", "shed", [q("shed", "🐍", "Shed"), q("blue", "🔵", "In Blue").replace('data-act="log"', 'data-act="quickblue"')], 3); // (In Blue: saved at once with Undo, like Fed; corkfix)
    else if (hasShed(a)) jobs.push({ k: "shed", at: 3, html: pill(q("shed", "🐍", "Shed")) });
    // Care: a pop-up menu of this animal's care jobs (scheduled ones first), each logged in one tap with Undo, as Siphon's job
    // tiles do; Other Care… opens the full form (corkfix #12)
    { const sch = new Set(a.careDue.map((c) => c.k)), all = M.careOf(a), list = all.filter((c) => sch.has(c[0])).concat(all.filter((c) => !sch.has(c[0]) && !c[3]));
      menu("care", "Care", "drop", list.map((c) => `<button type="button" data-act="carenow" data-id="${id}" data-care="${esc(c[0])}"><span class="qi" aria-hidden="true">${K.icon("drop", 20)}</span>${esc(c[1])}</button>`).concat([q("care", "💦", "Other Care…")]), 4); }
    if (!amph) jobs.push({ k: "reading", at: 5, html: pill(q("reading", "🌡️", "Temp / RH")) });
    jobs.push({ k: "note", at: 6, html: pill(q("note", "📝", "Note")) });
    if (!photos[a.id]) jobs.push({ k: "photo", at: 7, html: `<button type="button" class="k-pill" data-act="photo" data-id="${id}"><span class="qi" aria-hidden="true">${K.icon("camera", 20)}</span>Add A Photo</button>` });
    // (a fixed order, as Siphon's since s104: tiles that moved as jobs came due or counts changed couldn't be found by place
    // by a keeper with low vision; test5932)
    jobs.sort((x, y) => x.at - y.at);
    // no photo yet: Add A Photo keeps the last place before More (in the fixed order it would be 6th and cut off; test1322)
    const shown = jobs.length > 5 ? jobs.filter((j) => j.k !== "photo").slice(0, jobs.some((j) => j.k === "photo") ? 4 : 5).concat(jobs.filter((j) => j.k === "photo")) : jobs;
    return `<div class="qgrid k-pills k-q6" role="group" aria-label="Log Something">${shown.map((j) => j.html).join("")}${pill(q("more", "➕", "More"))}</div>${shown.map((j) => j.menu || "").join("")}`;
  }
  function animalPage() {
    const a = model.byId[ui.animal];
    if (!a) { ui.animal = null; return null; }
    // (with the shared app kit, the quick pills draw its line icons, as Siphon's and Leaflitter's do; the emoji stay without it)
    const KI = W.APPKIT, KQ = { fed: "food", refuse: "refuse", weight: "scale", shed: "shed", blue: "eye", care: "mist", note: "note", more: "plus" };
    // (Refused and Shed are logged at once with Undo, like Fed; the toast's Add Details opens the entry: corktrust #21)
    const q = (k, i, t) => `<button type="button" data-act="${{ fed: "quickfeed", refuse: "quickrefuse", shed: "quickshed" }[k] || "log"}" data-id="${esc(a.id)}" data-kind="${k}"><span class="qi" aria-hidden="true">${KI ? KI.icon(k === "reading" ? (i === "💧" ? "drop" : "thermo") : KQ[k] || "plus", 20) : i}</span>${t}</button>`;
    // the quick buttons fit the animal: no feeding buttons when feeding isn't tracked, In Blue for snakes, sheds for
    // snakes and lizards, a humidity reading near the front for amphibians, Weigh only when weights are tracked
    const feeds = a.feedMode !== "none", amph = a.group === "amphibian";
    const qs = [feeds && q("fed", "🍽️", "Fed"), feeds && !amph && q("refuse", "🙅", "Refused"), amph && q("reading", "💧", "Humidity"), a.trackWeight && q("weight", "⚖️", "Weigh"), hasShed(a) && q("shed", "🐍", "Shed"), hasBlue(a) && q("blue", "🔵", "In Blue"), q("care", "💦", "Care"), !amph && q("reading", "🌡️", "Temp / RH"), q("note", "📝", "Note"), q("more", "➕", "More")].filter(Boolean);
    // (with the shared app kit, the page is the kit's detail page: the bar, a hero with the photo or emoji, the quick buttons
    // as one row of pills (Add A Photo the last when there's none), underline tabs, facts as kit groups of key / value rows)
    const K = W.APPKIT;
    const quick = a.archived ? "" : K ? quickFold(a, feeds, amph, q)
      : `<div class="qgrid" style="--cols:${qs.length <= 5 ? qs.length : Math.ceil(qs.length / 2)}">${qs.join("")}</div>`;
    const tabs = `<div class="tabs${K ? " k-tabs" : ""}" role="tablist">${[["overview", "Overview"], RS() && ["growth", "Growth"], ["history", "History"], ["photos", "Photos"], ["details", "Details"]].filter(Boolean).map(([k, t]) => `<button type="button" role="tab" aria-selected="${ui.atab === k}" data-act="atab" data-t="${k}">${t}</button>`).join("")}</div>`;
    let body = "";
    if (ui.atab === "overview") {
      const lf = a.lastFeed, ls = a.lastShed;
      const kv = [];
      if (a.feedMode !== "none") kv.push(["Last Fed", lf ? `${M.ago(lf.d.date, model.today)}${lf.d.prey ? ` · ${lf.d.prey}` : ""}` : "Not Yet"]);
      kv.push(["Feeding", a.feedMode === "none" ? "Not Tracked" : a.feedMode === "log" ? "Logged, No Schedule" : `Every ${a.feedDays || 7} Days${a.payday ? ` · ${M.WEEKDAYS[model.pay ? model.pay.weekday : 6]} After Payday` : ""}${a.feedMoved && a.status === "ok" ? ` · Next ${M.pretty(a.due, model.today)} (Maintenance Day)` : ""}`, a.feedMode === "none" || a.feedMode === "log" || a.payday ? "" : mdLands(a, a.feedDays || 7)]);
      if (hasShed(a)) kv.push(["Last Shed", ls ? `${M.ago(ls.d.date, model.today)}${a.shedAvg ? ` · Every ~${a.shedAvg} Days` : ""}` : "Not Yet"]);
      if (a.trackWeight) kv.push(["Weight", a.lastW ? `${M.fmtWeight(a.lastW.g)} · ${M.ago(a.lastW.date, model.today)}` : "Not Weighed Yet"]);
      if (a.freezerItem && a.feedMode !== "none") kv.push(["Feeder", fzName(a.freezerItem)]);
      { const df = FD && a.feedMode !== "none" ? FD.dustFacts(a.logs, model.today, M.ago) : ""; if (df) kv.push(["Dusting", df]); }
      { const rf = refusalFacts(a); if (rf) kv.push(["Refusals", rf]); }
      { const fl = fecals(a).pop(); if (fl) kv.push(["Last Fecal", `${fecalText(fl)} · ${M.ago(fl.d.date, model.today)}`]); }
      { const ck = checkupOf(a, model.today); if (ck) kv.push(["Next Checkup", ck.isDue ? "Due Now" : M.pretty(ck.due, model.today)]); }
      a.targets.forEach((t) => kv.push([t.label, fmtRange(t)]));
      if (a.lastReading) kv.push(["Last Reading", `${readingText(a.lastReading)} · ${M.ago(a.lastReading.date, model.today)}`]);
      else if (a.targets.length) kv.push(["Last Reading", "None Yet"]);
      // (with the shared app kit: Siphon's 2-up status tiles first, the facts they show left out of the rows under them)
      if (K) {
        const tl = kitTiles(a), shown = new Set(tl.map((t) => t.row).filter(Boolean));
        // (each fact once: the Feeding tile has the plain schedule, the Details tab the feeder; a temps tile has the last reading)
        if (tl.some((t) => t.label === "Feeding")) { if (plainFeed(a)) shown.add("Feeding"); shown.add("Feeder"); }
        if (tl.some((t) => t.row && a.targets.some((x) => x.label === t.row))) shown.add("Last Reading");
        body += K.tiles(tl); for (let i = kv.length - 1; i >= 0; i--) if (shown.has(kv[i][0])) kv.splice(i, 1);
      }
      /*@test*/if (LINK && LINK.live && !a.archived) body += LINK.live.html(a);/*@end-test*/
      if (GV) body += GV.html(a); // (Pro: a Govee sensor on the enclosure, rgovee.js; the same row as the live one above)
      body += arrivalCard(a);
      if (K && kv.length) body += `<div class="sect" role="heading" aria-level="2">Enclosure</div>`; // (a heading over the facts, as Siphon's and Leaflitter's)
      if (kv.length || !K) body += `<div class="card"><div class="kv">${kv.map(([k, v, note]) => `<span>${esc(k)}</span><span>${esc(v)}${note ? ` <span class="muted small mdlands">· ${esc(note)}</span>` : ""}</span>`).join("")}</div></div>`; // (no empty card when the tiles said it all)
      body += brumHtml(a);
      if (a.course) body += `<div class="trow s-${a.course.dosed ? "ok" : "due"}"><div class="tt"><div class="tn">💊 ${esc(a.course.what)}${a.course.doseMl ? ` · ${a.course.doseMl} mL` : ""}</div><div class="tx">Day ${a.course.day} Of ${a.course.days} · ${a.course.dosed ? "Dose Given Today" : "Dose Due Today"} · ${a.course.done} ${a.course.done === 1 ? "Dose" : "Doses"} So Far</div></div>${a.course.dosed || a.archived ? "" : `<div class="tdo"><button type="button" class="qb acc" data-act="dosegiven" data-id="${esc(a.id)}">Dose Given</button></div>`}</div>`;
      if (a.quarantine) body += `<div class="trow s-${a.quarantine.done ? "ok" : "soon"}"><div class="tt"><div class="tn">🚧 ${a.quarantine.done ? "Quarantine Done" : `Quarantine: Day ${a.quarantine.day} Of ${a.quarantine.days}`}</div><div class="tx">${a.quarantine.done ? `Ended ${esc(M.pretty(a.quarantine.ends, model.today))}` : `${a.quarantine.left} ${a.quarantine.left === 1 ? "Day" : "Days"} Left · Ends ${esc(M.pretty(a.quarantine.ends, model.today))} · Service This One Last`} · ${esc(fecalQText(a))}</div></div>${a.archived ? "" : `<div class="tdo"><button type="button" class="qb" data-act="qend" data-id="${esc(a.id)}">End Quarantine</button></div>`}</div>`;
      if (a.group === "amphibian" && !a.targets.length && !a.archived) body += `<div class="trow s-soon"><div class="tt"><div class="tn">💧 Humidity Targets</div><div class="tx">Set day and night humidity to get a warning when a reading is off.</div></div><div class="tdo"><button type="button" class="qb" data-act="editanimal" data-id="${esc(a.id)}">Set Targets</button></div></div>`;
      if (a.alerts.length) body += a.alerts.filter((x) => !(K && hasShed(a) && x.text === shedAdvice(a))).map((x) => `<div class="trow s-warn"><div class="tt"><div class="tn warn">⚠️ ${esc(x.text)}</div></div></div>`).join("");
      if (a.preySize) {
        const p = a.preySize, rng = `${p.lo}–${p.hi}%`, aim = `${M.fmtG(p.aim[0])}–${M.fmtG(p.aim[1])} g (${M.g2oz(p.aim[0])}–${M.g2oz(p.aim[1])} oz)`;
        body += `<div class="sect" role="heading" aria-level="2">Prey Size</div><div class="card"><div class="kv">${p.preyG ? `<span>Last Prey</span><span>${esc(M.fmtWeight(p.preyG))}${p.from === "freezer" ? " (Feeder Size)" : ""}</span><span>Of Body Weight</span><span class="${p.state === "ok" ? "ok" : "warn"}"><b>${Math.round(p.pct)}%</b> ${p.state === "up" ? "· ⬆️ Time To Size Up" : p.state === "big" ? "· ⚠️ Prey Too Big" : "· ✅ On Target"}</span>` : `<span>Last Prey</span><span>No Prey Weight Yet</span>`}<span>Target</span><span>${rng} Of ${esc(M.fmtWeight(p.w))}${p.own ? "" : ` (${a.stage === "baby" || a.stage === "juv" ? "Growing" : "Adult"} Rule)`}</span><span>Aim For</span><span>${esc(aim)}</span></div>${M.daysBetween(p.wDate, model.today) > 45 ? `<p class="muted small">Weight is from ${esc(M.pretty(p.wDate, model.today))}: weigh again for a better check.</p>` : ""}</div>`;
      }
      if (a.trackWeight && a.weights.length >= 2) body += `<div class="sect" role="heading" aria-level="2">Weight</div><div class="card">${a.growth ? `<div class="small ${a.growth.word === "Down" ? "warn" : "ok"}">${a.growth.word === "Up" ? "📈" : a.growth.word === "Down" ? "📉" : "➖"} ${esc(a.growth.text)}</div>` : ""}${weightChart(a.weights)}${RS() ? `<button type="button" class="link" data-act="atab" data-t="growth">See Growth Charts ›</button>` : ""}</div>`;
      if (hasShed(a) && (a.sheds.length || a.status === "blue")) body += `<div class="sect" role="heading" aria-level="2">Sheds</div><div class="card"><div class="kv">${a.status === "blue" && !K ? `<span>Now</span><span class="blue">🔵 In Blue Since ${esc(M.pretty(a.blueSince, model.today))}</span>` : ""}${a.lastShed && !K ? `<span>Last Shed</span><span>${esc(M.ago(a.lastShed.d.date, model.today))} · ${esc(M.QUALITY[a.lastShed.d.quality] || "Not Noted")}</span>` : ""}<span>Average</span><span>${a.shedAvg ? `Every ~${a.shedAvg} Days` : "Needs Two Sheds"}</span>${a.badShed && !K ? `<span>Flag</span><span class="warn">⚠️ Retained Shed</span>` : ""}</div>${a.sheds.length ? `<div class="chips" style="margin-top:8px">${a.sheds.slice(-6).reverse().map((x) => `<span class="chip ${M.BADSHED.includes(x.quality) ? "warn" : ""}">${esc(M.pretty(x.date, model.today))}${x.gap ? ` · ${x.gap}d` : ""}${M.BADSHED.includes(x.quality) ? ` · ${esc(M.QUALITY[x.quality])}` : ""}</span>`).join("")}</div>` : ""}</div>`;
      body += normalHtml(a);
      if (BR) body += BR.animalHtml(a);
      if (a.guide) body += `<button type="button" class="k-btn sec btn wide" data-act="gshow" data-id="${esc(a.guide)}">📖 ${esc(a.species || "Species")} Care Guide</button>`;
      if (a.careDue.length) body += `<div class="sect" role="heading" aria-level="2">Care Schedule</div>` + a.careDue.map((c) => `<div class="trow s-${c.isDue ? (c.late > 0 ? "late" : "due") : "ok"}"><div class="tt"><div class="tn">${esc(c.name)}</div>${c.away ? `<div class="tdue">With The Sitter</div>` : dueLine(c.late, c.moved)}<div class="tx">${c.last ? `${esc(c.done)} ${esc(agoS(c.last))}` : "Never Logged"} · ${everyDays(c.every)}${mdLands(a, c.every) ? ` · <span class="muted mdlands">${esc(mdLands(a, c.every))}</span>` : ""}</div></div>${a.archived ? "" : `<div class="tdo"><button type="button" class="qb ${c.isDue ? "acc" : ""}" data-act="caredone" data-id="${esc(a.id)}" data-care="${esc(c.k)}">Done</button></div>`}</div>`).join("");
      if (a.careDue.length || ownHidden(a) > 0) body += hiddenNote(ownHidden(a), "own care item", "own care items");
      body += jobsHtml(a); // (Add A Job)
      body += lightingHtml(a);
      if (a.gearList.length) body += `<div class="sect" role="heading" aria-level="2">Gear</div>` + a.gearList.map((g) => `<div class="trow s-${g.isDue ? (g.late > 0 ? "late" : "due") : "ok"}"><div class="tt"><div class="tn">${esc(g.name)}</div>${g.away ? `<div class="tdue">With The Sitter</div><div class="tx">${g.last ? `${esc(g.act)} ${esc(agoS(g.last))}` : "Never Logged"} · ${everyDays(g.every)}</div>` : g.due ? `${dueLine(g.late, g.moved)}<div class="tx">${g.last ? `${esc(g.act)} ${esc(agoS(g.last))}` : "Never Logged"} · ${everyDays(g.every)}</div>` : `<div class="tdue">${g.last ? `${esc(g.act)} ${esc(agoS(g.last))}` : "Never Logged"}</div><div class="tx">${g.every ? everyDays(g.every) : "No Schedule"}</div>`}</div>${a.archived ? "" : `<div class="tdo"><button type="button" class="qb ${g.isDue ? "acc" : ""}" data-act="gearrep" data-id="${esc(a.id)}" data-g="${esc(g.name)}">${esc(g.act)}</button></div>`}</div>`).join("") + hiddenNote(gearHidden(a), "gear piece", "gear pieces");
    } else if (ui.atab === "growth" && RS()) {
      body += growthHtml(a);
    } else if (ui.atab === "photos") {
      body += photosTab(a);
    } else if (ui.atab === "history") {
      body += logRows(a.logs.slice().reverse().slice(0, 200), { noAnimal: true, empty: "Nothing Logged Yet For This Animal" });
    } else {
      const rows = [["Species", a.species], ["Sex", a.sex], ["Morph", a.morph], ["Hets", a.hets], ["Prey", a.prey], ["Freezer Feeder", fzName(a.freezerItem)], ["Life Stage", M.STAGE[a.stage] || a.stage || ""], ["Type", (M.GROUPS.find((g) => g[0] === a.group) || M.GROUPS[4])[2]], ["Feeding", a.feedMode === "none" ? "Not Tracked" : a.feedMode === "log" ? "Logged, No Schedule" : `Every ${a.feedDays || 7} Days${a.payday ? ` · ${M.WEEKDAYS[model.pay ? model.pay.weekday : 6]} After Payday` : ""}`, a.feedMode === "none" || a.feedMode === "log" || a.payday ? "" : mdLands(a, a.feedDays || 7)], ["Weight", a.trackWeight ? "Tracked" : "Not Tracked"], ...a.targets.map((t) => [t.label, fmtRange(t), (a.tgtFromText || []).includes(t.k) ? `Read From ${t.k === "rhDay" ? "Humidity" : t.k === "tDay" ? "Day Temps" : "Night Temps"}` : ""]), ["Prey Size Target", a.preyPct ? `${a.preyPct[0]}–${a.preyPct[1]}% Of Body Weight` : ""], ["Enclosure", a.enclosure], ...dashRows(a), ["Hatched", M.realDate(a.hatched) ? M.pretty(a.hatched) + ", " + a.hatched.slice(0, 4) : a.hatched || ""], ["Acquired", M.realDate(a.acquired) ? M.pretty(a.acquired) + ", " + a.acquired.slice(0, 4) : a.acquired], ["Breeder / Source", a.source], ...(BR ? BR.detailRows(a) : []), ["Quarantine", a.qSince ? `Since ${M.realDate(a.qSince) ? `${M.pretty(a.qSince)}, ${a.qSince.slice(0, 4)}` : a.qSince} (${typeof a.qDays === "number" ? `${a.qDays} Days` : a.qDays || "60 Days"})${a.qEnded ? ", Ended" : ""}` : ""], ["Gear", (a.gearList || []).map((g) => g.name + (g.every ? ` (Every ${g.every} Days)` : "")).join(", ")], ["Bulbs", a.bulbList.map((b) => b.label).join(", ")], ["Notes", a.notes]].filter((r) => r[1]);
      // Edit Details first, right under the facts it changes (flow review, test2400); then family, health, gear, sharing, archive
      body += `<div class="card"><div class="kv">${rows.map(([k, v, note]) => `<span>${k}</span><span>${esc(v)}${note ? ` <span class="muted small mdlands">· ${esc(note)}</span>` : ""}</span>`).join("")}</div></div><button type="button" class="k-btn sec btn wide" data-act="editanimal" data-id="${esc(a.id)}">✏️ Edit Details</button>${a.archived ? "" : `<button type="button" class="k-btn sec btn wide" data-act="forsale" data-id="${esc(a.id)}">🏷️ ${forSaleOf(a) ? `For Sale${forSaleOf(a).price != null ? `: ${esc(M.money(forSaleOf(a).price))}` : ""}` : "Mark For Sale"}</button>${IM() && IM().handoverPlan ? `<button type="button" class="k-btn sec btn wide" data-act="handover" data-id="${esc(a.id)}">📦 Hand Over Records</button>` : ""}`}${GV ? GV.details(a) : ""}${BR && BR.familyHtml ? BR.familyHtml(a) : ""}${brumPastHtml(a)}${(() => { const v = vetInfo(); return a.archived && !v.name && !v.phone ? "" : `<button type="button" class="k-btn sec btn wide" data-act="vetinfo" data-id="${esc(a.id)}" ${a.archived ? "disabled" : ""}>🏥 ${v.name || v.phone ? `Vet: ${esc([v.name, v.phone].filter(Boolean).join(" · "))}` : "Add Your Vet's Number"}</button>`; })()}<button type="button" class="k-btn sec btn wide" data-act="vetopen" data-id="${esc(a.id)}">🩺 Vet Sheet</button>${a.archived ? "" : `${a.bulbList.length < M.BULB_MAX ? `<button type="button" class="k-btn sec btn wide" data-act="bulbadd" data-id="${esc(a.id)}">💡 Add A UVB Or Heat Bulb</button>` : ""}${a.brum ? "" : `<button type="button" class="k-btn sec btn wide" data-act="brumstart" data-id="${esc(a.id)}">❄️ Start Brumation</button>`}`}${encMates(a).length ? `<button type="button" class="k-btn sec btn wide" data-act="shareenc" data-id="${esc(a.id)}">📸 Share Whole Enclosure (${encMates(a).length} Animals)</button>` : ""}<button type="button" class="k-btn sec btn wide" data-act="photo" data-id="${esc(a.id)}">📷 Add A Photo</button>${a.archived ? "" : `<button type="button" class="k-btn sec btn wide" data-act="sitter" data-id="${esc(a.id)}">📋 Pet Sitter Sheet</button>`}${a.archived ? `<button type="button" class="k-btn sec btn wide" data-act="unarchive" data-id="${esc(a.id)}">Bring Back From Archive</button>` : `<button type="button" class="k-btn sec btn wide ${ui.open === "arch:" + a.id ? "arm" : ""}" data-act="archive" data-id="${esc(a.id)}">${ui.open === "arch:" + a.id ? "Tap Again To Archive" : "🗃️ Archive"}</button>${ui.open === "arch:" + a.id ? `<div class="small muted">Or Archive As (Optional)</div><div class="chips archwhy">${ARCH_WHY.map(([k, t]) => `<button type="button" class="qb" data-act="archwhy" data-id="${esc(a.id)}" data-v="${k}">${t}</button>`).join("")}</div>` : ""}`}<button type="button" class="k-btn sec btn wide ${ui.open === "delanimal:" + a.id ? "arm" : "danger"}" data-act="delanimal" data-id="${esc(a.id)}">${ui.open === "delanimal:" + a.id ? `Tap Again: Delete ${esc(a.name)} And Its History` : "🗑️ Delete Animal"}</button>`;
    }
    if (K) body = body.replace(/class="sect"/g, 'class="sect k-sect"');
    return `<div class="apage">${appbar(a.name, (RS() ? `<button type="button" class="tbtn icon" data-act="sharea" data-id="${esc(a.id)}" aria-label="Share ${esc(a.name)}">${W.APPKIT ? "📤" : "📸"}</button>` : "") + (a.archived ? "" : `<button type="button" class="tbtn" data-act="editanimal" data-id="${esc(a.id)}" aria-label="Edit ${esc(a.name)}">✏️</button>`), true)}<main>${K ? (() => { const lv = { ok: "ok", warn: "warn", late: "late" }[statusCls(a)] || "", sub = [a.species, a.morph, a.sex].filter(Boolean).join(" · ");
      return `${photos[a.id] ? `<div class="hero k-hero-ph">${photoHtml(a, true)}</div>` : ""}<div class="k-hero"><span class="k-hero-av" aria-hidden="true">${emoji(a)}</span><div class="k-hero-main"><div class="k-hero-t" aria-hidden="true">${esc(a.name)}</div>${sub ? `<span class="k-hero-sub">${esc(sub)}</span>` : ""}${!a.archived && a.feedMode !== "none" && a.status !== "brum" ? "" : `<div class="status ${statusCls(a)} k-hero-st${lv ? ` ${lv}` : ""}"><i class="k-dot${lv ? ` ${lv}` : ""}"></i>${esc(a.archived ? "Archived" : a.statusText)}</div>`}</div></div>`; })()
      : photos[a.id] ? `<div class="hero">${photoHtml(a, true)}</div>` : `<div class="hero nophoto"><span class="noph" aria-hidden="true">${emoji(a)}</span>${a.archived ? "" : `<button type="button" class="k-btn sec btn" data-act="photo" data-id="${esc(a.id)}">📷 Add A Photo</button>`}</div>`}${K ? "" : `<div class="status ${statusCls(a)}">${esc(a.archived ? "Archived" : a.statusText)}</div>${a.species || a.morph ? `<div class="muted">${esc([a.species, a.morph, a.sex].filter(Boolean).join(" · "))}</div>` : ""}`}${forSaleOf(a) ? `<button type="button" class="link fsline" data-act="forsale" data-id="${esc(a.id)}">🏷️ For Sale${forSaleOf(a).price != null ? `: ${esc(M.money(forSaleOf(a).price))}` : ""}</button>` : ""}${quick}${tabs}${body}</main>${K && !a.archived && ui.atab !== "history" /* (not over History's entries, whose Edit and Delete it covered; Dec 30 2026) */ ? `<button type="button" class="fab k-fab" data-act="log" data-id="${esc(a.id)}" data-kind="more" aria-label="Log Something For ${esc(a.name)}">${K.fab("Log")}</button>` : ""}</div>`; // (+ Log on the animal page too, as the approved draft and Siphon's tank page have it: the Log sheet for this animal)
  }
  // New Arrival Checklist on the animal page: the offer (Start Checklist / Dismiss), the steps, or one Done line.
  // A record it can't read never breaks the page: the card is left out.
  function arrivalCard(a) {
    try { return arrivalHtml(a); } catch (e) { return ""; }
  }
  function arrivalHtml(a) {
    const v = !a.archived && M.arrivalView(a.arrival, model.today, a.logs); if (!v || v.state === "dismissed") return "";
    const id = esc(a.id), dis = `<button type="button" class="qb" data-act="arrdismiss" data-id="${id}" aria-label="Dismiss New Arrival Checklist">Dismiss</button>`;
    if (v.state === "offer") return `<section class="card arr" aria-labelledby="arr_h"><h2 id="arr_h">📋 New Arrival Checklist</h2><p class="small muted">${v.total} first-week steps for ${esc(a.name)}${a.guide && a.species ? `, from the ${esc(a.species)} guide` : ""}. Check them off as you go.</p><div class="arracts"><button type="button" class="qb acc" data-act="arrstart" data-id="${id}">Start Checklist</button>${dis}</div></section>`;
    const open = !v.allDone || ui.arrOpen === a.id;
    const head = v.allDone ? `<button type="button" class="arrline" data-act="arrline" data-id="${id}" aria-expanded="${open}">Arrival Checklist Done ✓ (${esc(M.pretty(v.doneOn))})</button>` : `<div class="arrhead"><h2 id="arr_h">📋 New Arrival Checklist</h2><span class="small muted">${v.count} Of ${v.total} Done</span></div>`;
    if (!open) return `<section class="card arr done">${head}</section>`;
    const nb = (t) => esc(t).replace(/ °F/g, "\u00a0°F"); // "90 °F" never breaks before °F at big text
    // each row reads as "<label>, <note>, …, Done Dec 24" (or "Not Done"), plus its pressed state
    const rows = v.steps.map((st) => {
      const hint = st.done ? "" : st.log === "weight" && a.trackWeight ? "Opens the weigh form." : st.log === "feed" && a.feedMode !== "none" ? "Checking it off logs a feed." : "";
      const when = st.done ? `<span class="small arrwhen">Done ${esc(M.pretty(st.doneOn))}</span>` : st.due ? `<span class="small arrdue${st.dueDate < model.today ? " warn" : ""}">${esc(st.due)}</span>` : "";
      return `<button type="button" class="arrstep${st.done ? " on" : ""}" aria-pressed="${st.done}" data-act="arrstep" data-id="${id}" data-k="${esc(st.k)}"><span class="arrbox" aria-hidden="true">${st.done ? "✓" : ""}</span><span class="arrtx"><b>${nb(st.t)}</b>${st.n ? `<span class="small muted">${nb(st.n)}</span>` : ""}${when}${hint ? `<span class="small muted">${hint}</span>` : ""}${st.done ? "" : `<span class="vh">Not Done</span>`}</span></button>`;
    }).join("");
    return `<section class="card arr${v.allDone ? " done" : ""}"${v.allDone ? "" : ` aria-labelledby="arr_h"`}>${head}<div class="arrsteps">${rows}</div><div class="arracts">${dis}</div></section>`;
  }
  // ---------- the Photos tab: every photo of the animal, newest first ----------
  function loadTl(id, force) {
    if ((tl[id] && !force) || tlLoading[id]) return tlLoading[id] || Promise.resolve(tl[id]);
    tlLoading[id] = db.timelineData(id).then((t) => { tl[id] = t; return t; }, () => { tl[id] = []; toast("⚠️ Couldn't Open The Photos"); return []; }).finally(() => { delete tlLoading[id]; });
    return tlLoading[id];
  }
  const photoAlt = (a, e) => `${a.name}, ${PT.dateText(e.at)}`;
  const thumb = (e, alt) => `<span class="pth"><img src="${e.data}" alt="${esc(alt || "")}"></span>`;
  function photosTab(a) {
    const t = tl[a.id];
    if (!t) { loadTl(a.id).then(() => { if (ui.animal === a.id && ui.atab === "photos") render(); }); return `<p class="muted">Opening Photos…</p>`; }
    const add = a.archived ? "" : `<button type="button" class="k-btn pri btn acc wide" data-act="photo" data-id="${esc(a.id)}">📷 Add A Photo</button>`;
    if (!t.length) return `<div class="empty"><div class="ei" aria-hidden="true">📷</div><h2>No Photos Yet</h2><p>Add a photo now and then to see how ${esc(a.name)} grows. Every photo is kept here, newest first.</p>${add}</div>`;
    const cmp = t.length >= 2 ? `<button type="button" class="k-btn sec btn wide" data-act="phcompare" data-id="${esc(a.id)}">🪞 Before &amp; After</button>` : `<p class="muted small">Add a second photo to compare before and after.</p>`;
    const cells = t.map((e) => { const age = PT.animalAge(a, e.at); return `<button type="button" class="pcell${e.cover ? " cover" : ""}" data-act="phview" data-id="${esc(a.id)}" data-at="${e.at}" aria-label="${esc(`Photo From ${PT.dateText(e.at)}${e.cover ? ", Cover Photo" : ""}${e.cap ? `: ${e.cap}` : ""}`)}">${thumb(e)}<span class="pd">${esc(PT.dateText(e.at))}${e.cover ? ` <span class="pcov">⭐ Cover</span>` : ""}</span>${age ? `<span class="pa">${esc(age)}</span>` : ""}${e.cap ? `<span class="pc">${esc(e.cap)}</span>` : ""}</button>`; }).join("");
    return `<div class="phead"><span class="muted small">${t.length} ${t.length === 1 ? "Photo" : "Photos"} · Newest First</span></div><div class="pgrid">${cells}</div>${add}${cmp}`;
  }
  function weightChart(ws) {
    const pts = ws.slice(-24), w = 320, h = 120, pad = 18;
    const gs = pts.map((p) => p.g), lo = Math.min(...gs), hi = Math.max(...gs), span = hi - lo || 1;
    const t0 = M.dnum(pts[0].date), t1 = M.dnum(pts[pts.length - 1].date), ts = t1 - t0 || 1;
    const xy = pts.map((p) => [pad + ((M.dnum(p.date) - t0) / ts) * (w - pad * 2), h - pad - ((p.g - lo) / span) * (h - pad * 2)]);
    // (E2 #4: the year on both ends when they differ or aren't this year: "Dec 28, 2025 → Dec 28, 2026", never "Dec 28 → Dec 28")
    const y0 = pts[0].date.slice(0, 4), y1 = pts[pts.length - 1].date.slice(0, 4), yr = y0 !== y1 || y1 !== model.today.slice(0, 4);
    const wd = (d) => (yr ? `${M.pretty(d)}, ${d.slice(0, 4)}` : M.pretty(d));
    return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Weight from ${M.fmtG(pts[0].g)} g (${M.g2oz(pts[0].g)} oz) to ${M.fmtG(pts[pts.length - 1].g)} g (${M.g2oz(pts[pts.length - 1].g)} oz)"><polyline fill="none" stroke="#f0a344" stroke-width="2.5" stroke-linejoin="round" points="${xy.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ")}"/>${xy.map((p) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.5" fill="#ecc58c"/>`).join("")}<text x="${pad}" y="12" fill="#b59c80" font-size="11">${M.fmtG(hi)} g (${M.g2oz(hi)} oz)</text><text x="${pad}" y="${h - 3}" fill="#b59c80" font-size="11">${M.fmtG(lo)} g (${M.g2oz(lo)} oz)</text><text x="${w - pad}" y="${h - 3}" fill="#b59c80" font-size="11" text-anchor="end">${esc(wd(pts[0].date))} → ${esc(wd(pts[pts.length - 1].date))}</text></svg>`;
  }

  // ---------- Growth (the animal page's tab): weight, length, sheds, feedings a month; tap a chart for a point ----------
  const RS = () => W.ReptileShare;
  function growthHtml(a) {
    const g = RS().growth(a, model.today), out = [], sel = ui.gsel && ui.gsel.id === a.id ? ui.gsel : {};
    const chart = (c, svg, read, pts) => `<div class="gchart" data-act="gpt" data-c="${c}" data-id="${esc(a.id)}">${svg}</div><div class="gread"><button type="button" class="tbtn icon" data-act="gstep" data-c="${c}" data-id="${esc(a.id)}" data-d="-1" aria-label="Previous Point" ${pts < 2 ? "disabled" : ""}>‹</button><span class="gval" aria-live="polite">${read}</span><button type="button" class="tbtn icon" data-act="gstep" data-c="${c}" data-id="${esc(a.id)}" data-d="1" aria-label="Next Point" ${pts < 2 ? "disabled" : ""}>›</button></div>`;
    const pick = (c, n) => (sel.c === c && sel.i >= 0 && sel.i < n ? sel.i : -1);
    if (g.longGap) out.push(`<div class="trow s-soon gnote"><div class="tt"><div class="tn">🍽️ Longer Than Usual Since Last Meal</div><div class="tx">${g.longGap.since} days since the last meal on ${esc(M.pretty(g.longGap.last, model.today))}. ${esc(a.name)} usually eats about every ${g.longGap.usual} ${g.longGap.usual === 1 ? "day" : "days"}.</div></div></div>`);
    if (a.trackWeight && g.weights.length) {
      const i = pick("w", g.weights.length), p = g.weights[i >= 0 ? i : g.weights.length - 1];
      const read = i >= 0 ? `<b>${esc(M.fmtWeight(p.v))}</b> · ${esc(RS().prettyD(p.date))}` : `Now <b>${esc(M.fmtWeight(p.v))}</b>${a.growth ? ` · ${esc(a.growth.text)}` : ""}`;
      const svg = g.weights.length >= 2 ? RS().lineChart(g.weights, { sel: i, fmt: (v) => `${M.fmtG(v)} g`, marks: g.sheds.map((x) => x.date), label: `Weight from ${M.fmtWeight(g.weights[0].v)} to ${M.fmtWeight(g.weights[g.weights.length - 1].v)}, ${g.weights.length} weighings` }) : `<p class="muted small">Weigh again to see a chart.</p>`;
      out.push(`<div class="sect" role="heading" aria-level="2">Weight</div><div class="card">${chart("w", svg, read, g.weights.length)}${g.sheds.length && g.weights.length >= 2 ? `<div class="glegend small muted"><span class="gkey shed" aria-hidden="true"></span>Sheds</div>` : ""}</div>`);
    } else if (a.trackWeight) out.push(`<div class="sect" role="heading" aria-level="2">Weight</div><div class="card"><p class="muted small">No weights yet. Tap Weigh to start the chart.</p></div>`);
    if (g.lengths.length) {
      const i = pick("l", g.lengths.length), p = g.lengths[i >= 0 ? i : g.lengths.length - 1];
      const svg = g.lengths.length >= 2 ? RS().lineChart(g.lengths, { sel: i, fmt: (v) => RS().fmtIn(v), label: `Length from ${RS().fmtIn(g.lengths[0].v)} to ${RS().fmtIn(g.lengths[g.lengths.length - 1].v)}` }) : "";
      out.push(`<div class="sect" role="heading" aria-level="2">Length</div><div class="card">${chart("l", svg, `${i >= 0 ? "" : "Now "}<b>${esc(RS().fmtIn(p.v))}</b> · ${esc(RS().prettyD(p.date))}`, g.lengths.length)}</div>`);
    }
    out.push(readingCharts(a));
    if (hasShed(a)) {
      out.push(`<div class="sect" role="heading" aria-level="2">Sheds</div><div class="card">${g.sheds.length ? `<div class="chips gstats"><span class="chip">${g.shedCount} ${g.shedCount === 1 ? "Shed" : "Sheds"} Logged</span><span class="chip">Last Shed ${esc(M.ago(g.lastShed, model.today))}</span><span class="chip">${g.shedAvg ? `Every ~${g.shedAvg} Days On Average` : "Average Needs Two Sheds"}</span></div>${RS().shedLine(g.sheds, M.BADSHED)}` : `<p class="muted small">No sheds logged yet.</p>`}</div>`);
    }
    if (a.feedMode !== "none") {
      const n = g.months.length, i = pick("f", n), m = i >= 0 ? g.months[i] : null;
      const tot = g.months.reduce((t, x) => t + x.n, 0);
      out.push(`<div class="sect" role="heading" aria-level="2">Feedings A Month</div><div class="card">${n ? chart("f", RS().barChart(g.months, { sel: i, label: `Feedings a month, last 12 months: ${tot} in all` }), m ? `<b>${m.n} ${m.n === 1 ? "Feeding" : "Feedings"}</b> · ${esc(m.label)} ${m.year}` : `<b>${tot}</b> In The Last 12 Months · ${g.feedCount} In All`, n) : `<p class="muted small">No feedings logged yet.</p>`}</div>`);
    }
    return out.join("") || `<div class="empty"><div class="ei">📈</div><h2>Nothing To Chart Yet</h2><p>Weights, sheds and feedings you log show here as charts.</p></div>`;
  }
  // Temperature and Humidity on Growth (free; corktrust #17): the last 90 days of readings, day and night lines over the
  // target bands, with the newest of each
  function readingCharts(a) {
    if (!RS().rangeChart) return "";
    const from = M.addDays(model.today, -90), rd = a.logs.filter((l) => l.d.type === "reading" && M.realDate(l.d.date) && l.d.date >= from && l.d.date <= model.today);
    let ha = null; /*@test*/if (LINK && LINK.live && W.CorkbarkLive) ha = LINK.live.history(a, from, model.today);/*@end-test*/ // (test builds: the owner's sensors fill dates without a logged reading; never saved)
    // Pro: the Govee sensor's readings heard while the app was open (rgovee.js goveeHist; test6114)
    // (shown after Pro ends too: the readings already saved stay theirs, as the listing says: Duet E4 #9)
    const gh = GV ? GV.hist(a) : [], gv = gh.length ? W.CorkbarkGovee.histSeries(gh, a.tgt, from, model.today) : null;
    const gvNote = gv && gv.n ? `📡 Includes your Govee sensor${gv.fine ? "" : ": a day and a night average for each date without a logged reading"}. ${W.CorkbarkGovee.sensorOf(a) && W.CorkbarkGovee.sensorOf(a).src === "cloud" ? `Govee Cloud is read only while ${CFG.appName} is open, so gaps mean the app was closed.` : `Bluetooth reads only while ${CFG.appName} is open near the sensor, so gaps mean the phone was away.`}` : "";
    return [["tempF", "t", "Temperature", "°F"], ["rh", "rh", "Humidity", "%"]].map(([f, tk, title, unit]) => {
      const logged = (night) => rd.filter((l) => !!l.d.night === night && M.num(l.d[f]) != null).map((l) => ({ date: l.d.date, v: +l.d[f] }));
      // (Home Assistant's continuous history, when it has this kind, is used instead of the Govee sensor's: test7105)
      const haHas = !!ha && (ha[tk].day.length + ha[tk].night.length > 0), useGv = !!gv && !haHas;
      const pts = (night) => { const p = /*@test*/ha ? W.CorkbarkLive.merge(logged(night), ha[tk][night ? "night" : "day"], from, model.today) : /*@end-test*/logged(night); return useGv ? mergeGv(p, gv[tk][night ? "night" : "day"], gv.fine) : p; };
      const hour = hourCard(a, tk, title, unit, gvNote);
      const day = pts(false), night = pts(true); if (day.length + night.length < 2) return hour ? `<div class="sect" role="heading" aria-level="2">${title}</div>${hour}${ha && tk === "t" && ha.note ? `<p class="muted small">${esc(ha.note)}</p>` : ""}` : ha && tk === "t" && ha.note ? `<p class="muted small">${esc(ha.note)}</p>` : "";
      const bands = [["day", "Day"], ["night", "Night"]].map(([k, t]) => { const r = M.rangeOf(a.tgt, tk + t); return r ? { k, lo: r[0], hi: r[1] } : null; }).filter(Boolean);
      const fmt = (v) => `${M.fmtG(Math.round(v))}${unit === "%" ? "%" : " °F"}`;
      const newest = (p) => (p.length ? `${fmt(p[p.length - 1].v)} ${M.ago(p[p.length - 1].date, model.today)}` : "");
      const svg = RS().rangeChart([{ k: "day", pts: day }, { k: "night", pts: night }], bands, { fmt, ...(unit === "%" ? { min: 0, max: 100 } : {}), label: `${title}: ${day.length} day and ${night.length} night readings in the last 90 days` });
      const read = [day.length ? `Day <b>${esc(newest(day))}</b>` : "", night.length ? `Night <b>${esc(newest(night))}</b>` : ""].filter(Boolean).join(" · ");
      return `<div class="sect" role="heading" aria-level="2">${title}</div>${hour}<div class="card"><div class="gsub">Last 90 Days: Day And Night</div><div class="gchart">${svg}</div><div class="gread small">${read}</div><div class="glegend small muted"><span class="gkey day" aria-hidden="true"></span>Day <span class="gkey night" aria-hidden="true"></span>Night${bands.some((b) => b.k === "day") ? ` <span class="gkey band" aria-hidden="true"></span>Day Target` : ""}${bands.some((b) => b.k === "night") ? ` <span class="gkey band night" aria-hidden="true"></span>Night Target` : ""}</div>${CL ? CL.statsLine(a, Date.parse(from + "T00:00:00"), now(), tk) : ""}${ha && ha.note ? `<div class="small muted">${esc(ha.note)}</div>` : ""}${gvNote && useGv ? `<div class="small muted gvnote">${esc(gvNote)}</div>` : ""}</div>`;
    }).join("");
  }
  // the hour-by-hour line above each 90-day chart (Stephen, Jan 1 2027: the real readings over time against the target
  // band, as his dashboard's history chart): Last 24 Hours or Last 7 Days, from the first climate source (rclimate.js
  // series: Home Assistant first in test builds, then the Govee sensor) with readings then. Nothing without readings.
  const HWIN = { 24: "Last 24 Hours", 168: "Last 7 Days" };
  const hwin = () => (ui.hwin === 168 ? 168 : 24);
  const hourSeries = (a, tk, hrs) => { if (!CL || !CL.series) return null; const to = now(), from = to - (hrs || hwin()) * 3600000; const s = CL.series(a, from, to, tk); return s && s.pts.length >= 2 ? { ...s, from, to } : null; }; // (one reading is no line yet, as the other charts)
  const clock = (ms) => { const d = new Date(ms), h = d.getHours(); return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
  const ymdOf = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const whenText = (ms) => `${M.pretty(ymdOf(ms), model.today)} ${clock(ms)}`;
  function hourCard(a, tk, title, unit, gvNote) {
    const hrs = hwin(), s = hourSeries(a, tk, hrs), other = s ? null : hourSeries(a, tk, hrs === 24 ? 168 : 24);
    if (!s && !other) return "";
    const c = "h" + tk, fmt = (v) => (unit === "%" ? `${Math.round(v)}%` : `${(Math.round(v * 10) / 10).toFixed(1)} °F`);
    const sw = `<div class="fchips gwin" role="group" aria-label="${esc(title)}: Time Span">${[24, 168].map((h) => `<button type="button" data-act="hwin" data-v="${h}" aria-pressed="${h === hrs}">${HWIN[h]}</button>`).join("")}</div>`;
    if (!s) return `<div class="card ghourc" data-hour="${tk}">${sw}<p class="muted small">No ${title} Readings In The ${HWIN[hrs]}.</p></div>`;
    const sel = ui.gsel && ui.gsel.id === a.id && ui.gsel.c === c && ui.gsel.i >= 0 && ui.gsel.i < s.pts.length ? ui.gsel.i : -1;
    const steps = W.CorkbarkClimate.bandSteps(s.tg, tk, s.from, s.to);
    const svg = RS().hourChart(s.pts, steps, { from: s.from, to: s.to, sel, fmt, ...(unit === "%" ? { min: 0, max: 100 } : {}), when: (ms) => (hrs === 24 ? (ms >= s.to - 60000 ? "Now" : clock(ms)) : M.pretty(ymdOf(ms), model.today)), label: `${title} hour by hour, ${HWIN[hrs]}: ${s.pts.length} readings` });
    const p = s.pts[sel >= 0 ? sel : s.pts.length - 1];
    const read = sel >= 0 ? `<b>${esc(fmt(p[1]))}</b> · ${esc(whenText(p[0]))}` : `Newest <b>${esc(fmt(p[1]))}</b> · ${esc(whenText(p[0]))}`;
    const n = s.pts.length, btn = (d, l, t) => `<button type="button" class="tbtn icon" data-act="gstep" data-c="${c}" data-id="${esc(a.id)}" data-d="${d}" aria-label="${l}" ${n < 2 ? "disabled" : ""}>${t}</button>`;
    const gv = s.id === "govee" && gvNote ? `<div class="small muted gvnote">${esc(gvNote.replace(/^📡 Includes your Govee sensor[^.]*\. /, "📡 "))}</div>` : "";
    return `<div class="card ghourc" data-hour="${tk}">${sw}<div class="gchart" data-act="gpt" data-c="${c}" data-id="${esc(a.id)}">${svg}</div><div class="gread">${btn(-1, "Previous Point", "‹")}<span class="gval" aria-live="polite">${read}</span>${btn(1, "Next Point", "›")}</div><div class="glegend small muted"><span class="gkey day" aria-hidden="true"></span>${esc(title)}${steps.some((b) => (b.phase || "day") === "day") ? ` <span class="gkey band" aria-hidden="true"></span>Day Target` : ""}${steps.some((b) => b.phase === "night") ? ` <span class="gkey band night" aria-hidden="true"></span>Night Target` : ""}</div>${CL.statsLine(a, s.from, s.to, tk)}${gv}</div>`;
  }
  // logged readings and the Govee sensor's: by date, a logged reading wins its date over the sensor's average; read as
  // they came (fine), both show, at the time read (a logged one at midday)
  const mergeGv = (logged, gp, fine) => {
    const have = new Set(logged.map((p) => p.date)), x = (p) => (p.x != null ? p.x : Date.parse(p.date + "T12:00:00Z"));
    const all = fine ? logged.map((p) => ({ ...p, x: x(p) })).concat(gp) : logged.concat(gp.filter((p) => !have.has(p.date)));
    return all.sort((p, q) => (fine ? x(p) - x(q) : p.date < q.date ? -1 : p.date > q.date ? 1 : 0));
  };
  // a chart's points (for a tap): weight / length / feed months
  const gPoints = (a, c) => { if (c === "ht" || c === "hrh") { const s = hourSeries(a, c.slice(1)); return s ? s.pts : []; } const g = RS().growth(a, model.today); return c === "w" ? g.weights : c === "l" ? g.lengths : g.months; };
  function chartTap(el, ev) {
    const a = model.byId[el.dataset.id]; if (!a) return;
    const c = el.dataset.c, svg = el.querySelector("svg"); if (!svg) return;
    let xs = []; try { xs = JSON.parse(svg.getAttribute("data-xs") || "[]"); } catch (e) { xs = []; }
    if (!xs.length) return;
    const r = svg.getBoundingClientRect();
    const frac = W.__chartFrac != null ? W.__chartFrac : r.width ? (ev.clientX - r.left) / r.width : 1;
    ui.gsel = { id: a.id, c, i: RS().nearest(xs, frac) }; render();
  }
  function chartStep(el) {
    const a = model.byId[el.dataset.id]; if (!a) return;
    const c = el.dataset.c, n = gPoints(a, c).length; if (!n) return;
    const cur = ui.gsel && ui.gsel.id === a.id && ui.gsel.c === c ? ui.gsel.i : n - 1;
    ui.gsel = { id: a.id, c, i: Math.max(0, Math.min(n - 1, cur + +el.dataset.d)) }; render();
  }

  // ---------- Share Animal: a picture of one animal to post (free, like Siphon's Share Tank) ----------
  const SHARE_KEY = "corkbark_share_v1";
  const shareCfg = () => { let c = {}; try { c = JSON.parse(W.localStorage.getItem(SHARE_KEY) || "{}") || {}; } catch (e) { c = {}; } return { layout: c.layout === "story" ? "story" : "square", theme: c.theme === "sand" ? "sand" : "forest", show: { ...RS().DEFAULT_SHOW, ...(c.show && typeof c.show === "object" ? c.show : {}) }, encShow: { ...RS().ENC_DEFAULT, ...(c.encShow && typeof c.encShow === "object" ? c.encShow : {}) } }; };
  const saveShareCfg = (c) => { try { W.localStorage.setItem(SHARE_KEY, JSON.stringify({ layout: c.layout, theme: c.theme, show: c.show, encShow: c.encShow })); } catch (e) { /* a preference only */ } };
  const encMates = (a) => (RS() ? RS().mates(model.animals, a) : []);
  function shareFacts(s) {
    const a = model.byId[s.id]; if (!a) return null;
    if (s.what === "enc") { const m = encMates(a); if (m.length) return RS().encFacts(m, { today: model.today, show: s.encShow, photos }); }
    const e = a.guide && G() ? G().byId(a.guide) : null;
    return RS().facts(a, { today: model.today, show: s.show, sci: e ? e.sci : "", photo: photos[a.id] || "" });
  }
  function openShare(id, what) {
    const go2 = () => { if (model.byId[id]) openSheet("share", { id, what: what === "enc" ? "enc" : "animal", ...shareCfg() }); };
    const a = model.byId[id];
    if (a && a.guide) loadGuide().then(go2, go2); else go2();
  }
  function shareSheet(s) {
    const a = model.byId[s.id]; if (!a) return sh("Share") + `<p class="muted">This animal is gone.</p>`;
    const mates = encMates(a), enc = s.what === "enc" && mates.length > 0;
    const f = shareFacts(s), b = RS().build(f, { layout: s.layout, theme: s.theme, emoji: emoji(a) });
    const chip = (act, v, on, t, sub) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${on}">${esc(t)}${sub ? ` <span class="cnt">${esc(sub)}</span>` : ""}</button>`;
    const togs = enc ? RS().ENC_TOGGLES : RS().TOGGLES, show = enc ? s.encShow : s.show;
    const whatRow = mates.length ? `<div class="small muted">Share</div><div class="fchips" role="group" aria-label="Share">${chip("shwhat", "animal", !enc, a.name)}${chip("shwhat", "enc", enc, "Whole Enclosure", `${mates.length} Animals`)}</div>` : "";
    const noPhoto = enc ? !mates.some((x) => photos[x.id]) : !photos[a.id];
    return sh(`Share ${enc ? f.name : a.name}`) + `<div class="sprev ${s.layout}" role="img" aria-label="Preview: ${esc([f.name, f.species, ...f.tiles.map((t) => `${t.label} ${t.value}`)].join(", "))}">${RS().svg(b)}</div>`
      + whatRow + `<div class="small muted">Format</div><div class="fchips" role="group" aria-label="Format">${Object.entries(RS().LAYOUTS).map(([k, L]) => chip("shlay", k, s.layout === k, L.name, L.hint)).join("")}</div>`
      + `<div class="small muted">Colors</div><div class="fchips" role="group" aria-label="Colors">${Object.entries(RS().THEMES).map(([k, T]) => chip("shtheme", k, s.theme === k, T.name)).join("")}</div>`
      + `<div class="small muted">Show On The Picture</div><div class="fchips" role="group" aria-label="Show On The Picture">${togs.map(([k, t]) => chip("shtog", k, !!show[k], t)).join("")}</div>`
      + `${!noPhoto ? "" : enc ? `<p class="muted small">No photos yet: add one to any of these animals for a collage.</p>` : `<p class="muted small">No photo yet: add one on the Details tab for a better picture.</p>`}${enc ? "" : `<div class="small muted">More Ways To Share</div><div class="chips sharemore"><button type="button" class="qb" data-act="forsale" data-id="${esc(a.id)}">🏷️ ${forSaleOf(a) ? "For Sale ✓" : "For Sale"}</button><button type="button" class="qb" data-act="handover" data-id="${esc(a.id)}">📦 Hand Over Records</button><button type="button" class="qb" data-act="labelopen" data-id="${esc(a.id)}">🔖 Print Label</button></div>`}<div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Close</button><button type="button" class="k-btn pri btn acc" data-act="shgo">📤 Share Picture</button></div>`;
  }
  function shareTweak(act, v) {
    const s = ui.sheet; if (!s || s.kind !== "share") return;
    const n = { id: s.id, what: s.what, layout: s.layout, theme: s.theme, show: { ...s.show }, encShow: { ...s.encShow } };
    if (act === "shwhat") n.what = v === "enc" ? "enc" : "animal";
    if (act === "shlay" && RS().LAYOUTS[v]) n.layout = v;
    if (act === "shtheme" && RS().THEMES[v]) n.theme = v;
    const tg = n.what === "enc" ? n.encShow : n.show;
    if (act === "shtog" && v in tg) tg[v] = !tg[v];
    saveShareCfg(n);
    const sc = $("sheethost").querySelector(".sheet"), top = sc ? sc.scrollTop : 0;
    openSheet("share", n);
    const sc2 = $("sheethost").querySelector(".sheet"); if (sc2) sc2.scrollTop = top;
    const again = $("sheethost").querySelector(`[data-act="${act}"][data-v="${v}"]`); if (again) again.focus({ preventScroll: true });
  }
  let sharing = false;
  async function doShare() {
    const s = ui.sheet; if (!s || s.kind !== "share" || sharing) return;
    const a = model.byId[s.id]; if (!a) return;
    const f = shareFacts(s), opts = { layout: s.layout, theme: s.theme, emoji: emoji(a) };
    const name = `${SLUG}-${String(f.kind === "enc" ? f.name : a.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "animal"}-${s.layout}-${today()}.png`;
    sharing = true;
    try {
      W.__lastShare = { name, facts: f, opts, svg: RS().svg(RS().build(f, opts)) };
      if (W.__noDownload) { toast("✅ Picture Saved"); return; }
      const url = await RS().png(f, opts, D);
      if (!url) throw new Error("canvas");
      const C = W.Capacitor, FS = C && C.Plugins && C.Plugins.Filesystem, SH = C && C.Plugins && C.Plugins.Share;
      if (C && C.isNativePlatform && C.isNativePlatform() && FS && SH) {
        const w = await FS.writeFile({ path: name, data: url.split(",")[1], directory: "CACHE" });
        { const nm = f.kind === "enc" ? f.name : a.name; await SH.share({ title: `${nm} On ${CFG.appName}`, files: [w.uri], dialogTitle: `Share ${nm}` }); }
        toast("✅ Picture Ready: Pick Where To Post It");
      } else { const l = D.createElement("a"); l.href = url; l.download = name; l.click(); toast("✅ Picture Saved"); }
    } catch (e) { toast(e && /cancel/i.test(String(e.message)) ? "Picture Not Shared" : "⚠️ Couldn't Make The Picture"); }
    finally { sharing = false; }
  }

  // ---------- Selling, labels and data in (tests 2140-2159; docs in AGENTS.md "Corkbark selling, labels and import") ----
  // For Sale (on the animal; the Animals screen's For Sale chip lists them), Hand Over Records (rimport.js makeHandover),
  // Print Label (rlabel.js), Add From A File (a spreadsheet, a sensor CSV or Hand-Over Records: rimport.js), Power Outage.
  const LB = () => W.CorkbarkLabel, IM = () => W.CorkbarkImport, SX = () => W.SiphonImport;
  const forSaleOf = (a) => (a && !a.archived && a.forSale && typeof a.forSale === "object" ? a.forSale : null);
  const ARCH_WHY = [["sold", "Sold"], ["rehomed", "Rehomed"], ["died", "Passed Away"], ["escaped", "Escaped"]];
  const whyLabel = (k) => (k === "limit" ? "Over The Free Limit" : (ARCH_WHY.find((x) => x[0] === k) || [])[1] || "");
  const fileSlug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "animal";
  const sexWord = (a) => (/^m/i.test(a.sex || "") ? "Male" : /^f/i.test(a.sex || "") ? "Female" : "");
  // what the dashboard card's boxes keep (D9 #28): Day / Night Temps, Humidity, Enclosure Type / Size, Lineage, Paid,
  // shown as typed (a range in them also reads as a target when the animal has none, rmodel.js)
  const dashRows = (a) => [["Enclosure Type", M.txt(a.encType)], ["Enclosure Size", M.txt(a.encSize)], ["Day Temps", M.txt(a.tempDay)], ["Night Temps", M.txt(a.tempNight)], ["Humidity", M.txt(a.humidity)], ["Lineage", M.txt(a.lineage)], ["Paid", a.price == null || a.price === "" ? "" : M.num(a.price) != null && /^\s*\$?\s*[\d,.]+\s*$/.test(String(a.price)) ? M.money(M.num(a.price)) : M.txt(a.price)]];
  const hatchWord = (a) => (M.realDate(a.hatched) ? `Hatched ${M.pretty(a.hatched)}, ${a.hatched.slice(0, 4)}` : "");
  // (hets too: the selling point on a breeder's list; E18 #8)
  // (the Hets box names hets, so "Clown, Pied" reads "Het Clown, Het Pied"; "66% Het Clown" stays as typed)
  const hetsWord = (h) => String(h || "").split(/\s*[,;]\s*/).map((x) => x.trim()).filter(Boolean).map((x) => (/\bhets?\b|%|\bposs?\b|\bpossible\b|\bph\b/i.test(x) ? x : `Het ${x}`)).join(", ");
  const saleLine = (a) => [a.species, a.morph, hetsWord(a.hets), sexWord(a), hatchWord(a)].filter(Boolean).join(" · ");
  function updateAnimal(a, changes) {
    const plan = L.update(db.forLogic(), { animal: a.name, changes }, stamp(), zone(now()));
    if (!plan.result.ok) return plan.result;
    if (plan.updates[0]) plan.updates[0].item = a.uid;
    db.apply(plan); return { ok: true };
  }
  // ---- For Sale ----
  function forSaleSheet(s) {
    const a = model.byId[s.id]; if (!a) return sh("For Sale") + `<p class="muted">This animal is gone.</p>`;
    const fs = forSaleOf(a);
    return sh(`For Sale: ${a.name}`) + `${saleLine(a) ? `<p class="muted small">${esc(saleLine(a))}</p>` : ""}<div class="row2"><label>Price $ <span class="opt">(Optional)</span><input id="fs_price" inputmode="decimal" value="${esc(fs && fs.price != null ? fs.price : "")}" autofocus></label><div></div></div><label>Note For Buyers <span class="opt">(Optional)</span><input id="fs_note" maxlength="140" autocomplete="off" value="${esc(fs && fs.note ? fs.note : "")}"></label><div class="hint">Shows on the For Sale list (Animals) and the picture. Nothing is posted anywhere.</div>${RS() ? `<button type="button" class="k-btn sec btn wide" data-act="fspic">📤 Share For Sale Picture</button>` : ""}${fs ? `<button type="button" class="k-btn sec btn wide" data-act="fssold">💵 Log The Sale</button><button type="button" class="k-btn sec btn wide" data-act="fsoff">Take Off The For Sale List</button>` : ""}` + acts(fs ? "Save Changes" : "🏷️ Mark For Sale");
  }
  function saveForSale(s, opts = {}) {
    const a = model.byId[s.id]; if (!a) return false;
    // R6 #8: a listing saved as shown writes nothing; an untouched box keeps what's stored ("150 obo", a platform)
    const old = forSaleOf(a), same = (id) => !!old && !changed(id);
    if (old && !anyChanged()) { if (opts.close === false) return true; closeSheet(); toast("No Changes"); return false; }
    const p = same("fs_price") ? { v: old.price, keep: true } : numIn("fs_price", "Price", { min: 0, max: 1e7 }); if (p.err) { sheetErr(p.err, "fs_price"); return false; }
    const fs = { ...(old || {}), since: (old && old.since) || today() };
    if (!p.keep) { if (p.v != null) fs.price = p.v; else delete fs.price; }
    if (!same("fs_note")) { if (val("fs_note")) fs.note = val("fs_note").slice(0, 140); else delete fs.note; }
    const shown = M.num(fs.price);
    return run(() => { const r = updateAnimal(a, { forSale: fs }); return r.ok ? { msg: `${a.name} Is For Sale${shown != null ? `: ${M.money(shown)}` : ""}` } : { error: r.error }; }, { close: opts.close !== false });
  }
  function forSaleFacts(a) {
    const e = a.guide && G() ? G().byId(a.guide) : null, fs = forSaleOf(a) || {};
    const f = RS().facts(a, { today: model.today, show: { photo: true, age: true, sex: true, weight: true, enclosure: false, stats: false }, sci: e ? e.sci : "", photo: photos[a.id] || "" });
    f.tiles.unshift({ k: "price", label: "For Sale", value: fs.price != null ? M.money(fs.price) : "Ask Me" });
    if (fs.note) f.stats = [fs.note];
    return f;
  }
  async function shareForSalePic(id) {
    const a = model.byId[id]; if (!a || !RS()) return;
    const f = forSaleFacts(a), opts = { layout: "square", theme: "forest", emoji: emoji(a) };
    const name = `${SLUG}-for-sale-${fileSlug(a.name)}-${today()}.png`;
    W.__lastShare = { name, facts: f, opts, svg: RS().svg(RS().build(f, opts)) };
    try {
      if (W.__noDownload) { toast("✅ For Sale Picture Saved"); return; }
      const url = await RS().png(f, opts, D); if (!url) throw new Error("canvas");
      const how = await shareImage(name, url, `${a.name}: For Sale`);
      toast(how === "shared" ? "✅ For Sale Picture Ready: Pick Where To Post It" : "✅ For Sale Picture Saved");
    } catch (e) { toast(e && /cancel/i.test(String(e.message)) ? "Picture Not Shared" : "⚠️ Couldn't Make The Picture"); }
  }
  // the For Sale list as text: one animal a line, for a message or a forum post
  function saleListText() {
    const list = model.active.filter(forSaleOf);
    return [`For Sale (${M.pretty(model.today)}, ${model.today.slice(0, 4)})`, ""].concat(list.map((a) => { const fs = forSaleOf(a); return `• ${[a.name, saleLine(a), fs.price != null ? M.money(fs.price) : ""].filter(Boolean).join(" · ")}${fs.note ? `\n  ${fs.note}` : ""}`; })).join("\n");
  }
  async function shareText(text, title) {
    const C = W.Capacitor, SH = C && C.Plugins && C.Plugins.Share;
    W.__lastShareText = text;
    if (C && C.isNativePlatform && C.isNativePlatform() && SH) { await SH.share({ title, text, dialogTitle: title }); return "shared"; }
    try { if (!W.__noDownload && navigator.clipboard) await navigator.clipboard.writeText(text); } catch (e) { /* the toast still says what happened */ }
    return "copied";
  }
  async function shareSaleList() {
    const n = model.active.filter(forSaleOf).length; if (!n) { toast("Nothing Is For Sale"); return; }
    try { const how = await shareText(saleListText(), "For Sale"); toast(how === "shared" ? `✅ For Sale List Ready (${n}): Pick Where To Send It` : `✅ For Sale List Copied (${n})`); }
    catch (e) { toast(e && /cancel/i.test(String(e.message)) ? "List Not Shared" : "⚠️ Couldn't Share The List"); }
  }
  // ---- shipping on a sale (a hidden part of the Sale sheet and of Edit Entry, opened by "📦 Shipped?") ----
  const CARRIERS = ["UPS", "FedEx", "USPS", "DHL", "Other"];
  function shipHtml(ship, p) {
    const on = !!ship, sp = ship || {};
    return `<button type="button" class="link ${on ? "hidden" : ""}" data-act="shipshow" data-v="${p}" id="${p}_shipbtn">📦 Shipped? Add Shipping</button><div id="${p}_ship" class="${on ? "" : "hidden"}"><div class="row2"><label>Shipped On<input id="${p}_shipdate" type="date" value="${esc(M.realDate(sp.date) ? sp.date : "")}" max="${today()}"></label><label>Carrier <span class="opt">(Optional)</span><select id="${p}_carrier"><option value="">Pick One</option>${CARRIERS.map((c) => `<option value="${c}" ${sp.carrier === c ? "selected" : ""}>${c}</option>`).join("")}</select></label></div><label>Tracking Number <span class="opt">(Optional)</span><input id="${p}_track" autocomplete="off" maxlength="60" value="${esc(sp.track || "")}"></label><label>Arrived</label><div class="pick" role="group">${[["", "Not Yet"], ["ok", "Arrived OK"], ["doa", "Arrived Dead (DOA)"]].map(([v, t]) => `<button type="button" data-act="pickship" data-v="${v}" aria-pressed="${(sp.arrived || "") === v}">${t}</button>`).join("")}</div></div>`;
  }
  // → null (no shipping), {err, id}, or {date, carrier, track, arrived}
  function readShip(p) {
    const box = $(`${p}_ship`); if (!box || box.classList.contains("hidden")) return undefined;
    const d = val(`${p}_shipdate`), c = val(`${p}_carrier`), t = val(`${p}_track`), arr = (box.querySelector('[data-act="pickship"][aria-pressed="true"]') || { dataset: {} }).dataset.v || "";
    if (d && !M.realDate(d)) return { err: "Shipped On: Pick A Date", id: `${p}_shipdate` };
    if (d && d > today()) return { err: "Shipped On: Can't Be In The Future", id: `${p}_shipdate` };
    if (!d && !c && !t && !arr) return null;
    const o = {}; if (d) o.date = d; if (c) o.carrier = c; if (t) o.track = t.slice(0, 60); if (arr) o.arrived = arr;
    return o;
  }
  const shipText = (s) => (s ? [`Shipped${s.carrier ? ` ${s.carrier}` : ""}${M.realDate(s.date) ? ` ${M.pretty(s.date)}` : ""}`, s.arrived === "ok" ? "Arrived OK" : s.arrived === "doa" ? "Arrived DOA" : ""].filter(Boolean).join(" · ") : "");
  const archBox = (id) => { const a = model.byId[id]; return a && !a.archived ? `<label class="check"><input type="checkbox" id="m_arch" ${forSaleOf(a) ? "checked" : ""}> Archive ${esc(a.name)} As Sold</label>` : ""; };
  // ---- Hand Over Records: this animal's history as a file for its new keeper ----
  async function shareHandover(id) {
    const a = model.byId[id]; if (!a || !IM()) { toast("⚠️ Couldn't Make The Records File"); return; }
    try {
      const it = db.lists.animals.find((x) => x.uid === a.uid), names = Object.fromEntries(model.animals.map((x) => [x.id, x.name]));
      const text = IM().makeHandover(it, db.lists.log, { names, appName: CFG.appName, made: new Date(now()).toISOString(), photo: photos[a.id] || "" });
      const how = await shareFile(`${SLUG}-records-${fileSlug(a.name)}-${today()}.json`, text, "application/json", `${a.name}: Records From ${CFG.appName}`);
      toast(how === "shared" ? "✅ Records Ready: The New Keeper Opens It In More → Backup & Restore" : "✅ Records File Saved");
    } catch (e) { toast(e && /cancel/i.test(String(e.message)) ? "Records Not Shared" : "⚠️ Couldn't Make The Records File"); }
  }
  function handoverSheet(s) {
    const h = s.h, p = IM().handoverPlan(h, db.lists), a = h.animal;
    const over = !Gate.canAddActive(model);
    const what = IM().countsLine(p.counts);
    return sh(`Add ${p.name}?`) + `${h.photo ? `<div class="hoimg"><img src="${esc(h.photo)}" alt=""></div>` : ""}<p>${esc([a.species, a.morph, sexWord(a), hatchWord(a)].filter(Boolean).join(" · ") || "Records From Another Keeper")}</p><p class="small muted">${p.total ? `${esc(IM().plural(p.total, "Entry", "Entries"))}: ${esc(what)}` : "No Log Entries"}${M.realDate(String(h.made).slice(0, 10)) ? ` · Made ${esc(M.pretty(h.made.slice(0, 10)))}, ${esc(h.made.slice(0, 4))}` : ""}</p>${a.damName || a.sireName ? `<p class="small muted">Parents: ${esc([a.damName, a.sireName].filter(Boolean).join(" × "))}</p>` : ""}${p.name !== a.name ? `<p class="small">You already have a ${esc(a.name)}: this one is added as <b>${esc(p.name)}</b> (rename it any time).</p>` : ""}${p.again ? `<p class="warn">These records were already added: every entry is on this phone.</p>` : ""}${h.skipped && h.skipped.length ? `<div class="sect" role="heading" aria-level="2">Left Out</div><p class="small muted">Values the app's own forms wouldn't take. Everything else is added.</p><ul class="small">${h.skipped.map((x) => `<li>${esc(x)}</li>`).join("")}${h.skippedMore ? `<li>${esc(`And ${h.skippedMore} More`)}</li>` : ""}</ul>` : ""}${over && !p.again ? `<p class="small warn">${esc(CFG.appName)} Free keeps ${Gate.limit} active animals: ${esc(p.name)} is added to Archived Animals with its history. ${esc(CFG.proName)} brings it back.</p>` : ""}` + acts(p.again ? "Add Anyway" : `📥 Add ${p.name}`);
  }
  function saveHandover(s) {
    const h = s.h, p = IM().handoverPlan(h, db.lists), over = !Gate.canAddActive(model);
    if (p.again && !s.armAgain) { ui.sheet.armAgain = true; return sheetErr("Already Added: Tap Again To Add A Second Copy", ""); }
    let newId = null;
    const ok = run(() => {
      const ch = { ...h.animal, acquired: today(), source: h.animal.source || "Hand-Over Records" };
      delete ch.name; if (over) { ch.archived = true; ch.archivedOn = today(); }
      const plan = L.update(db.forLogic(), { animal: p.name, add: true, changes: ch }, stamp(), zone(now()));
      if (!plan.result.ok) return { error: plan.result.error };
      newId = JSON.parse(plan.adds[0].description).id; db.apply(plan);
      const t0 = stamp(), list = p.again ? h.log.map((e) => ({ ...e, importKey: `${IM().hash(newId)}-${e.id || ""}` })) : p.entries;
      list.forEach((e, i) => {
        const d = { ...e, id: `app-ho${t0.toString(36)}${i.toString(36)}`, animalId: newId, source: e.source === "ha" ? "app" : e.source || "app", updated: t0, v: 1 };
        const label = (L.LABELS && L.LABELS[d.type]) || M.titleCase(d.type);
        db.lists.log.push({ uid: S.newUid(), summary: [d.date, p.name, label, d.prey, d.what].filter(Boolean).join(" · "), status: "needs_action", description: JSON.stringify(d) });
      });
      return { msg: `Added ${p.name} With ${IM().plural(list.length, "Entry", "Entries")}${over ? " (In Archived Animals)" : ""}` };
    });
    return Promise.resolve(ok).then(async (done) => {
      if (done && newId && h.photo) { try { await db.setPhoto(newId, h.photo); photos[newId] = h.photo; render(); } catch (e) { /* the records are what matter */ } }
      return done;
    });
  }
  // ---- Add From A File: a spreadsheet, a sensor CSV, or Hand-Over Records (Backup & Restore) ----
  function doAddFile() {
    const inp = $("backupfile"); inp.value = "";
    const acc = inp.getAttribute("accept"); inp.setAttribute("accept", ".csv,.tsv,.txt,.xlsx,.json,text/csv,text/plain,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    inp.onchange = () => {
      inp.setAttribute("accept", acc || "");
      const f = inp.files && inp.files[0]; if (!f) return;
      if (f.size > 60 * 1024 * 1024) { toast("⚠️ That File Is Too Big: Save A Shorter Date Range"); return; }
      const r = new FileReader(); r.onload = () => addFileBytes(f.name, new Uint8Array(r.result)); r.onerror = () => toast("⚠️ Couldn't Read That File"); r.readAsArrayBuffer(f);
    };
    inp.click();
  }
  async function addFileBytes(name, bytes) {
    if (!IM() || !SX()) { toast("⚠️ Import Isn't Available In This Version"); return; }
    if (bytes[0] !== 0x50 && /^\s*\{/.test(SX().decodeText(bytes.slice(0, 64)).replace(/^\uFEFF/, ""))) {
      const text = SX().decodeText(bytes);
      const h = IM().readHandover(text, { today: today() }); if (h) return h.ok ? openSheet("handover", { h }) : toast(`⚠️ ${h.error}`);
      if (S.readBackup(text).ok) { toast("That's A Backup File: Use Restore From A File Below"); return; }
      toast("⚠️ That File Isn't A Spreadsheet Or Hand-Over Records"); return;
    }
    const f = await SX().readFile({ name, bytes }).catch(() => ({ ok: false, error: "That File Couldn't Be Read" }));
    if (!f.ok) { toast(`⚠️ ${String(f.error).replace(/Siphon/g, CFG.appName)}`); return; }
    openImport({ name, sheets: f.sheets, si: Math.max(0, f.sheets.findIndex((sh2) => IM().analyze(sh2, SX()).ok)) });
  }
  // the import sheet's state: the file, the sheet picked, the date order, a sensor file's animal; analyzed and planned once
  function openImport(st) {
    // (new animals take the care guide's link, targets and feeding when saved: it loads while the preview is read)
    loadGuide().catch(() => {});
    const an = IM().analyze(st.sheets[st.si], SX());
    const order = st.order || (an.ok ? an.order : "mdy");
    let animal = null;
    if (an.ok && an.kind === "sensor") { const pick = model.byId[st.animalId] || model.byId[ui.animal] || model.active[0]; animal = pick ? { id: pick.id, name: pick.name } : null; }
    const pl = an.ok ? IM().plan(an, { X: SX(), M, existing: db.lists, order, today: today(), animal }) : null;
    openSheet("import", { ...st, order, animalId: animal ? animal.id : "", an, pl });
  }
  function importSheet(s) {
    const an = s.an, pl = s.pl, many = s.sheets.length > 1;
    let h = sh("Import A Spreadsheet") + `<p class="small muted">${esc(s.name)}</p>`;
    if (many) h += `<div class="small muted">Sheet</div><div class="fchips" role="group" aria-label="Sheet">${s.sheets.map((x, i) => `<button type="button" data-act="imsheet" data-v="${i}" aria-pressed="${i === s.si}">${esc(x.name || `Sheet ${i + 1}`)}</button>`).join("")}</div>`;
    if (!an.ok) return h + `<p class="warn">⚠️ ${esc(an.error)}</p><p class="small muted">Corkbark reads a list of animals (Name, Species, Morph, Sex, Hatched), a log (Name, Date, and Food, Weight, Shed or What Happened), or a sensor's readings (Date, Temperature, Humidity).</p><div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Close</button></div>`;
    h += `<p><b>${an.kind === "animals" ? "🦎 A List Of Animals" : an.kind === "sensor" ? "🌡️ Temperature And Humidity Readings" : "📓 Feeds, Sheds And Weights"}</b></p>`;
    // (what isn't imported leads the sheet, before anything else: c-migrate missed it at the bottom at 200% text)
    if (an.unused.length) h += `<p class="warn" id="imunused" role="note"><b>⚠️ Not Used: ${esc(an.unused.join(", "))}</b></p>`;
    if (an.kind === "sensor") h += `<label>Readings For<select id="im_animal">${model.active.length ? model.active.map((a) => `<option value="${esc(a.id)}" ${a.id === s.animalId ? "selected" : ""}>${esc(a.name)}</option>`).join("") : `<option value="">Add An Animal First</option>`}</select></label>`;
    if (an.askOrder) h += `<div class="small muted">Dates Like 3/4/2026 Mean</div><div class="fchips" role="group" aria-label="Dates">${[["mdy", "Month / Day (Mar 4)"], ["dmy", "Day / Month (3 Apr)"]].map(([k, t]) => `<button type="button" data-act="imorder" data-v="${k}" aria-pressed="${s.order === k}">${t}</button>`).join("")}</div>`;
    const lines = [];
    if (pl.error) lines.push(`<p class="warn">⚠️ ${esc(pl.error)}</p>`);
    const newA = pl.animals.length, room = Gate.isPro() ? Infinity : Math.max(0, Gate.limit - model.active.filter((a) => !a.sample).length);
    if (newA) lines.push(`<p>🦎 ${esc(IM().plural(newA, "New Animal"))}: ${esc(pl.animals.slice(0, 6).map((a) => a.name).join(", "))}${newA > 6 ? ` And ${newA - 6} More` : ""}</p>`);
    // over the free limit: the keeper picks which stay active (the first ones to start with); the rest go to Archived Animals
    // with their history, and Bring Back All returns them after Pro (Stephen, Dec 30 2026)
    const liveNew = pl.animals.filter((a) => !a.archived);
    if (liveNew.length > room) {
      const keep = imKeep(s), k = liveNew.filter((a) => keep.has(a.name)).length;
      // (E4 #12: with no room left there's nothing to pick: "pick the 0 … 0 Of 0 Free" said so badly)
      if (!room) lines.push(`<p class="small warn">${esc(CFG.appName)} Free keeps ${Gate.limit} active animals, and ${Gate.limit} are active: ${liveNew.length === 1 ? "this one goes" : `these ${liveNew.length} go`} to Archived Animals with ${liveNew.length === 1 ? "its" : "their"} history, and ${esc(CFG.proName)} brings them all back.</p>`);
      else lines.push(`<p class="small warn">${esc(CFG.appName)} Free keeps ${Gate.limit} active animals: pick the ${room === 1 ? "one" : room} to keep active. The rest go to Archived Animals with their history, and ${esc(CFG.proName)} brings them all back.</p><p class="small" id="impickn" aria-live="polite"><b>${k} Of ${room} Free</b></p><div class="list impick">${liveNew.map((a) => `<label class="chk"><input type="checkbox" data-impick="${esc(a.name)}" ${keep.has(a.name) ? "checked" : ""} ${!keep.has(a.name) && k >= room ? "disabled" : ""}>${esc(a.name)}${a.changes.species ? ` <span class="muted small">${esc(a.changes.species)}</span>` : ""}</label>`).join("")}</div>`);
    }
    if (pl.entries.length) lines.push(`<p>📓 ${esc(IM().countsLine(pl.counts))}</p>${pl.since ? `<p class="small muted">${pl.since === pl.until ? esc(IM().md(pl.since)) : `${esc(IM().md(pl.since))} To ${esc(IM().md(pl.until))}`}</p>` : ""}`);
    if (an.kind === "sensor" && pl.readingsRead) lines.push(`<p class="small muted">${esc(IM().plural(pl.readingsRead, "Reading"))} In The File${pl.thinned ? ": Each Day's Warmest And Coolest Are Kept" : ""}</p>`);
    if (pl.dupes) lines.push(`<p class="small">↩️ ${esc(IM().plural(pl.dupes, "Row"))} Already On This Phone (Skipped)</p>`);
    if (pl.renamed) lines.push(`<p class="small">🆕 ${esc(IM().plural(pl.renamed, "Animal"))} ${pl.renamed === 1 ? "Has" : "Have"} The Name Of A Different Animal On This Phone: Added With A Number After The Name</p>`);
    if (pl.fileDupes) lines.push(`<p class="small">↩️ ${esc(IM().plural(pl.fileDupes, "Row"))} ${pl.fileDupes === 1 ? "Repeats" : "Repeat"} An Animal Above In The File (Skipped)</p>`);
    // (text cut to fit is imported, so it's listed on its own, not counted as a row skipped: R9 #18)
    const cutL = pl.bad.filter((b) => /Cut To Fit$/.test(b)), skipL = pl.bad.filter((b) => !/Cut To Fit$/.test(b));
    if (skipL.length || pl.badMore) lines.push(`<p class="small warn">⚠️ ${esc(IM().plural(skipL.length + (pl.badMore || 0), "Row"))} Skipped</p><ul class="small muted imbad">${skipL.slice(0, 10).map((b) => `<li>${esc(b)}</li>`).join("")}${skipL.length + (pl.badMore || 0) > 10 ? `<li>…And ${skipL.length + (pl.badMore || 0) - 10} More</li>` : ""}</ul>`);
    if (cutL.length) lines.push(`<p class="small warn">✂️ ${esc(IM().plural(cutL.length, "Value"))} Cut To Fit</p><ul class="small muted imbad">${cutL.slice(0, 10).map((b) => `<li>${esc(b)}</li>`).join("")}${cutL.length > 10 ? `<li>…And ${cutL.length - 10} More</li>` : ""}</ul>`);
    lines.push(`<p class="small muted">Columns Read: ${esc(an.used.join(", "))}</p>`);
    if (an.kind === "animals" && pl.animals.some((a) => a.noInterval)) lines.push(`<p class="small muted">Animals with no feeding interval in the file get the care guide's for their species, when the guide knows it.</p>`);
    const total = newA + pl.entries.length;
    return h + `<div class="card">${lines.join("")}</div><div class="hint">Adds to what's on this phone; nothing is replaced. Undo takes it all back out.</div>` + acts(total ? `📥 Import ${total}` : "Nothing New");
  }
  // the new animals kept active when an import goes past the free limit: the keeper's picks, else the first that fit
  function imKeep(s) {
    if (s.keep) return s.keep;
    const room = Gate.isPro() ? Infinity : Math.max(0, Gate.limit - model.active.filter((a) => !a.sample).length), out = new Set();
    for (const a of (s.pl ? s.pl.animals : [])) { if (out.size >= room) break; if (!a.archived) out.add(a.name); }
    return out;
  }
  function saveImport(s) {
    const pl = s.pl; if (!pl || pl.error) return sheetErr(pl ? pl.error : "Nothing To Import", "");
    const total = pl.animals.length + pl.entries.length;
    if (!total) { closeSheet(); toast(pl.dupes ? "Nothing New: Everything In The File Is Already Here" : "Nothing To Import"); return false; }

    return run(() => {
      const room = Gate.isPro() ? Infinity : Math.max(0, Gate.limit - model.active.filter((a) => !a.sample).length), left = [];
      const names = {}, g = G(), keep = imKeep(s), pick = pl.animals.filter((x) => !x.archived).length > room; let archived = 0, live = 0;
      for (const a of pl.animals) {
        const ch = { ...a.changes, source: a.changes.source || "Imported" };
        if (!ch.acquired) ch.acquired = today();
        if (ch.species) ch.group = M.guessGroup(ch.species);
        // the care guide, when it is sure of the species: its link, type, targets and prey size, and its feeding when the file
        // gave none (as Add An Animal fills them in; c-migrate's ball python and boa both said Every 7 Days)
        const m = g && ch.species ? g.match(ch.species) : null, f = m && m.exact ? g.fill(m.entry, "adult") : null;
        if (f) {
          ch.guide = f.guide; if (f.group) ch.group = M.groupOf({ group: f.group });
          if (f.tgt && Object.keys(f.tgt).length && !ch.tgt) ch.tgt = f.tgt; // (the file's own Care Targets win, E1 #5)
          if (f.preyPct && ch.group === "snake") ch.preyPct = f.preyPct;
          if (a.noInterval && f.feedDays) { ch.feedDays = f.feedDays; ch.feedMode = "schedule"; }
        }
        if (a.freezerName) { const fz = model.freezer.find((x) => String(x.name).toLowerCase() === a.freezerName.toLowerCase()); if (fz) ch.freezerItem = fz.id; else left.push(`${a.name}: Freezer Feeder ${a.freezerName} Isn't A Freezer Size Here, Not Used`); }
        // (Archived in the file stays archived; past the free limit the ones not picked are parked, archivedWhy "limit")
        if (a.archived) { ch.archived = true; ch.archivedOn = today(); }
        else if (pick ? !keep.has(a.name) : live >= room) { ch.archived = true; ch.archivedWhy = "limit"; ch.archivedOn = today(); archived++; }
        else live++;
        const plan = L.update(db.forLogic(), { animal: a.name, add: true, changes: ch }, stamp(), zone(now()));
        if (!plan.result.ok) return { error: plan.result.error };
        db.apply(plan); names[a.name.toLowerCase()] = a.name;
      }
      // (Mother / Father from the file: one animal of that name here becomes the parent's link, as a hatchling's is; else the
      // name stays as typed, as a handed-over animal's does; E18 #1)
      {
        const all = db.forLogic()["todo.reptiles"].map((it) => ({ name: String(it.summary), d: M.P(it.description) }));
        for (const a of pl.animals) {
          const ch = {};
          for (const [k, nk] of [["dam", "damName"], ["sire", "sireName"]]) {
            const t = String(a.changes[nk] || "").trim().toLowerCase(); if (!t) continue;
            const hits = all.filter((x) => x.name.toLowerCase() === t && x.name.toLowerCase() !== a.name.toLowerCase());
            if (hits.length === 1 && hits[0].d.id) ch[k] = hits[0].d.id;
          }
          if (!Object.keys(ch).length) continue;
          const plan = L.update(db.forLogic(), { animal: a.name, changes: ch }, stamp(), zone(now()));
          if (plan.result.ok) db.apply(plan);
        }
      }
      const lists = db.forLogic();
      // (E4 #6: L.log reads every entry of the animal for the long text it already holds; with the whole log each time a
      // year's history took minutes. Each row gets only its animal's entries with such text, kept up to date here)
      const P0 = (t) => { try { return JSON.parse(t) || {}; } catch (er) { return {}; } };
      const idOf = new Map(lists["todo.reptiles"].map((it) => [String(it.summary).toLowerCase(), P0(it.description).id]));
      const longOf = new Map(), keepLong = (it) => { const d = P0(it.description); if (d.animalId && ["prey", "buyer", "cat"].some((k) => typeof d[k] === "string" && d[k].length > 40)) { if (!longOf.has(d.animalId)) longOf.set(d.animalId, []); longOf.get(d.animalId).push(it); } };
      db.lists.log.forEach(keepLong);
      for (const e of pl.entries) {
        const x = { type: e.type, animal: e.animal, date: e.date, source: "import", extra: { importKey: e.importKey } };
        if (e.prey) x.prey = e.prey;
        if (e.type === "weight") x.grams = e.grams; else if (e.preyG) x.grams = e.preyG;
        if (e.quality) x.quality = e.quality;
        if (e.count) x.count = e.count;
        if (e.note) x.note = e.note;
        if (e.what) x.what = e.what;
        ["tempF", "rh", "night", "lengthIn"].forEach((k) => { if (e[k] != null) x.extra[k] = e[k]; });
        const t = stamp(), plan = appIds(L.log({ ...lists, "todo.reptile_log": longOf.get(idOf.get(String(e.animal).toLowerCase())) || [] }, x, t, zone(t)));
        // R7: one entry the rules refuse is left out and named; the rest still imports
        if (!plan.result.ok) { left.push(`Row ${e.row}: ${String(plan.result.error).replace(/^⚠️\s*/, "")}`); continue; }
        // an old feed never comes out of today's freezer count
        plan.adds.forEach((o) => { const d = JSON.parse(o.description); delete d.freezerItem; o.description = JSON.stringify(d); });
        db.apply(plan); plan.adds.forEach((o) => { if (o.entity_id === "todo.reptile_log") keepLong(o); });
      }
      const nE = pl.entries.length - left.length, bits = [pl.animals.length ? IM().plural(pl.animals.length, "Animal") : "", nE ? IM().plural(nE, "Entry", "Entries") : ""].filter(Boolean);
      if (!bits.length) return { error: `Nothing Imported: ${left[0]}` };
      return { msg: `Imported ${bits.join(" And ")}${archived ? ` (${archived} In Archived Animals)` : ""}${left.length ? ` · Left Out ${left.length === 1 ? left[0] : `${left.length} Rows (${left[0]} …)`}` : ""}` };
    });
  }
  // ---- Print Label ----
  const J = () => (W.ARC && W.ARC.journal) || null;
  function labelAnimals(s) { return s.id && s.which !== "all" ? [model.byId[s.id]].filter(Boolean) : model.active.slice(); }
  function labelDoc(s) { return LB().doc(labelAnimals(s), { J: J(), appName: CFG.appName, copies: s.id && s.which !== "all" ? s.copies || 1 : 1, today: today() }); }
  function labelSheet(s) {
    if (!LB() || !J()) return sh("Print Label") + `<p class="muted">Labels couldn't load. Close the app and open it again.</p><div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Close</button></div>`;
    const a = s.id && model.byId[s.id], list = labelAnimals(s);
    if (!list.length) return sh("Enclosure Labels") + `<p class="muted">Add an animal first: each label opens its animal when scanned.</p><div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Close</button></div>`;
    const d = labelDoc(s), chip = (act, v, on, t) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${on}">${esc(t)}</button>`;
    const one = a && s.which !== "all";
    let pv = J().svg(d, 0, { width: 360, label: `Preview: ${d.count} ${d.count === 1 ? "Label" : "Labels"}, ${list.map((x) => x.name).slice(0, 10).join(", ")}` });
    // one label: the preview shows just that label, bigger
    if (d.count === 1) { const B = LB().LAB; pv = pv.replace(/viewBox="[^"]*"/, `viewBox="${B.left} ${B.top} ${B.w} ${B.h}"`).replace(/ height="\d+"/, ` height="${Math.round((360 * B.h) / B.w)}"`); }
    return sh(a ? `Print Label: ${a.name}` : "Enclosure Labels") + `<div class="lprev">${pv}</div>`
      + (a ? `<div class="fchips" role="group" aria-label="Labels">${chip("lbwhich", "one", one, a.name)}${model.active.length > 1 ? chip("lbwhich", "all", !one, `Every Animal (${model.active.length})`) : ""}</div>` : "")
      + (one ? `<div class="fchips" role="group" aria-label="How Many">${chip("lbcopies", "1", (s.copies || 1) === 1, "1 Label")}${chip("lbcopies", "10", s.copies === 10, "Fill A Page (10)")}</div>` : `<p class="small muted">${esc(IM() ? IM().plural(d.count, "Label") : d.count)} On ${d.pages.length} ${d.pages.length === 1 ? "Page" : "Pages"}</p>`)
      + `<p class="small muted">Fits 4 × 2 in sticker labels (Avery 5163) or plain paper. Point the phone's camera at a label to open that animal in ${esc(CFG.appName)}: no internet needed.</p><div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Close</button><button type="button" class="k-btn pri btn acc" data-act="lbgo">🖨️ Share PDF To Print</button></div>`;
  }
  async function shareLabels() {
    const s = ui.sheet; if (!s || s.kind !== "label" || !LB() || !J()) return;
    try {
      const d = labelDoc(s), bin = J().pdf(d); W.__lastLabel = d;
      const how = await shareBin(d.file, J().b64(bin), "application/pdf", d.title);
      toast(how === "shared" ? `✅ ${d.count === 1 ? "Label" : "Labels"} Ready: Pick A Printer Or App` : `✅ ${d.count === 1 ? "Label" : "Labels"} Saved`);
    } catch (e) { toast(e && /cancel/i.test(String(e.message)) ? "Labels Not Shared" : "⚠️ Couldn't Make The Labels"); }
  }
  // a scanned label (corkbark://a/<id>): that animal's page
  function openLink(url) {
    const id = LB() ? LB().idOf(url) : null;
    if (!id) { if (LB() && LB().isLink && LB().isLink(url)) { toast("⚠️ That Label's Link Is Damaged"); return true; } return false; } // (a broken label link says so: Duet D7 #9)
    const a = model && model.byId[id];
    if (!a) { toast("⚠️ That Label's Animal Isn't On This Phone"); return true; }
    const open = () => {
      if (W.SitterSheet && W.SitterSheet.back) W.SitterSheet.back();
      closeSheet(); go(() => { ui.tab = "animals"; ui.more = null; ui.clutch = null; ui.animal = id; ui.atab = "overview"; });
    };
    // a form with typed text isn't thrown away by a scanned label: it stays, and the toast asks first (D5, D7)
    if (ui.sheet && ui.sheet.dirty) { toast(`⚠️ Not Saved Yet: Save or cancel this first, or tap Open ${a.name} to leave what you typed.`, null, { label: `Open ${a.name}`, fn: open }); return true; }
    open();
    return true;
  }
  W.__reptileOpenLink = openLink;
  // ---- Power Outage (More) ----
  function outageScreen() {
    const groups = new Set(model.active.map((a) => a.group)), li = (xs) => `<ol class="steps">${xs.map((x) => `<li>${x}</li>`).join("")}</ol>`;
    const by = [];
    if (groups.has("snake") || groups.has("lizard")) by.push(["🐍🦎 Snakes And Lizards", "They cope with a cool day better than with heat. Keep the room above 65°F if you can, and don't feed until the heat is back: a cold animal can't digest."]);
    if (groups.has("amphibian")) by.push(["🐸 Frogs And Salamanders", "Most handle cool far better than heat. In a summer outage keep them shaded and cool; only add a heat pack if the room drops below 60°F. Keep them damp: mist with room-temperature water."]);
    if (groups.has("turtle")) by.push(["🐢 Turtles And Tortoises", "Water holds heat for hours: cover an aquatic tank. With the filter off, skip feeding to keep the water clean. A tortoise can go into a box with a towel in a warm room."]);
    return appbar("Power Outage", "", true) + `<main><div class="card"><div class="sect" role="heading" aria-level="2" style="margin-top:0">Right Away</div>${li(["Keep enclosure doors and lids shut to hold the heat in.", "Cover enclosures with blankets or towels, leaving a gap for air.", "Move small enclosures to the warmest inside room, away from windows.", "Don't feed until the heat has been back for a day.", "Keep the freezer shut: a full one stays frozen about 48 hours."])}</div><div class="card"><div class="sect" role="heading" aria-level="2" style="margin-top:0">If It Lasts Hours</div>${li(["Heat packs (hand warmers or shipping heat packs) wrapped in a cloth, never touching the animal.", "Hot water bottles wrapped in towels, refilled as they cool.", "Small animals can go in a ventilated container inside your coat or under a blanket with you.", "In a summer outage heat is the danger: move enclosures to the coolest room, out of the sun. A frozen water bottle wrapped in a towel cools a small enclosure."])}</div>${by.map(([t, x]) => `<div class="card"><div class="sect" role="heading" aria-level="2" style="margin-top:0">${t}</div><p>${x}</p></div>`).join("")}<div class="card"><div class="sect" role="heading" aria-level="2" style="margin-top:0">When It's Back</div>${li(["Check every animal and every thermostat (some reset to their lowest setting).", "Log anything that went wrong, and watch the next week for problems.", "Feed again once temperatures have been normal for a day."])}</div>${model.active.length ? `<button type="button" class="k-btn sec btn wide" data-act="outagelog">📝 Note The Outage On Every Animal (${model.active.length})</button>` : ""}</main>`;
  }
  function outageLog() {
    const list = model.active.slice(); if (!list.length) return;
    run(() => { for (const a of list) { const r = logEntry({ type: "note", animal: a.name, date: today(), note: "Power Outage" }); if (!r.ok) return { error: r.error }; } return { msg: `Outage Noted On ${list.length} ${list.length === 1 ? "Animal" : "Animals"}` }; }, { close: false });
  }

  const TABS = [["animals", "🦎", "Animals"], ["today", "📅", "Today"], ["log", "📓", "Log"], ["money", "💵", "Money"], ["more", "☰", "More"]];
  const KIT_TAB = { animals: "lizard", today: "today", log: "log", money: "money", more: "more" };
  function render() {
    if (!model) return;
    proWatch();
    if (BR && BR.forget && !(ui.tab === "more" && ui.more === "breeding" && !ui.animal && !ui.clutch)) BR.forget();
    const scr = (BR && ui.clutch ? BR.page() : null) || (ui.animal ? animalPage() : null);
    const html = scr || (ui.tab === "today" ? todayScreen() : ui.tab === "log" ? logScreen() : ui.tab === "money" ? moneyScreen() : ui.tab === "more" ? moreScreen() : animalsScreen());
    // the shared app kit's tab bar (apps/shared/appkit.js): line icons (a lizard for Animals; emoji stay in the content), a pill
    // behind the active one; Today's badge on the pill
    const K = W.APPKIT;
    const nav = K ? `<nav class="nav k-nav" aria-label="Sections"><div class="k-nav-in">${TABS.map(([k, , t]) => `<button type="button" class="k-tab" data-act="tab" data-t="${k}" ${ui.tab === k ? (ui.animal ? 'aria-current="true"' : 'aria-current="page"') : ""}><span class="ni k-tab-ic" aria-hidden="true">${K.icon(KIT_TAB[k])}</span><span class="k-tab-l">${t}</span>${k === "today" && model.dueCount ? `<span class="badge k-badge" aria-hidden="true">${model.dueCount}</span><span class="vh">, ${model.dueCount} Due</span>` : ""}</button>`).join("")}</div></nav>`
      : `<nav class="nav" aria-label="Sections">${TABS.map(([k, i, t]) => `<button type="button" data-act="tab" data-t="${k}" ${ui.tab === k ? (ui.animal ? 'aria-current="true"' : 'aria-current="page"') : ""}><span class="ni" aria-hidden="true">${i}</span><span>${t}${k === "today" && model.dueCount ? `<span class="badge" aria-hidden="true">${model.dueCount}</span><span class="vh">, ${model.dueCount} Due</span>` : ""}</span></button>`).join("")}</nav>`;
    // (the shared app kit's empty state, step 11: every empty page's picture, title, line and buttons as .k-empty)
    const kEmpty = (h) => h.replace(/<div class="empty"><div class="ei"(?: aria-hidden="true")?>([\s\S]*?)<\/div><h2>([\s\S]*?)<\/h2><p>([\s\S]*?)<\/p>((?:(?!<div|<\/div>)[\s\S])*)<\/div>/g,
      (m0, e, t, p, acts) => K.empty({ pic: e, title: t, text: p, acts: acts.replace(/(<button type="button" class="k-btn pri[^>]*>)(➕|✏️|🧾) /, (m1, b, e) => `${b}${K.icon(e === "🧾" ? "receipt" : "plus", 20)}`), cls: "empty" }));
    const next = (K ? K.chips(kEmpty(html), ["fchips", "pick"]).replace(/<span class="cnt">/g, '<span class="cnt k-chip-n">') : html) + nav;
    const app = $("app");
    if (app.__html !== next) { app.innerHTML = next; app.__html = next; if (K) kitKv(app); if (K && K.rowIcons && ui.tab === "more" && !ui.animal) K.rowIcons(app); if (K && K.kitify) K.kitify(app); } // (More's rows: the kit's line icons; every heading and button the kit's: the look audit)
    fitNav(); fitTabs();
  }
  // the animal page's tabs stay just under the bar while the page scrolls: the bar's real height, which big text makes taller
  // when the name wraps (night sim Dec 31 2026: at 2x text Overview and Growth slid under a two-line bar; test6173)
  function fitTabs() {
    const app = $("app"), bar = app && app.querySelector(".appbar"), tabs = app && app.querySelector(".k-tabs"), st = D.documentElement.style;
    if (bar && tabs && bar.offsetHeight) st.setProperty("--k-tbh", bar.offsetHeight + "px"); else st.removeProperty("--k-tbh");
  }
  // the shared app kit's key / value rows (step 10): a card that holds only facts (<div class="card"><div class="kv">, pairs of
  // spans) becomes one kit group of rows, the name muted on the left and the value on the right; the .kv box stays (it is the group)
  function kitKv(root) {
    root.querySelectorAll(".apage .card > .kv:only-child").forEach((kv) => {
      const kids = [...kv.children]; if (!kids.length || kids.length % 2) return;
      for (let i = 0; i < kids.length; i += 2) { const row = W.document.createElement("div"); row.className = "k-kv"; kids[i].before(row); row.append(kids[i], kids[i + 1]); }
      kv.classList.add("k-group"); kv.parentElement.replaceWith(kv);
    });
  }
  function go(fn) { ui.open = null; fn(); render(); const t = $("ptitle"); if (t) t.focus({ preventScroll: true }); W.scrollTo(0, 0); }

  // ---------- sheets ----------
  // TalkBack: while a sheet is open the page behind is inert (focus stays in the sheet); closing it puts focus back on
  // the button that opened it (or the same button drawn again), else the screen's title
  let opener = null;
  // the shared app kit's sheets (apps/shared/appkit.js): Add / Edit An Animal full screen, every other sheet a bottom sheet;
  // the head's title and ×, the last row of buttons a sticky footer (Cancel + the primary pill), chip rows kit chips
  const FULL_SHEETS = ["animal", "search"]; // (Search: the kit's full-height sheet in all three apps)
  function kitSheet(html) {
    const K = W.APPKIT; if (!K) return html;
    let out = K.chips(html, ["fchips", "pick"]).replace(/<span class="cnt">/g, '<span class="cnt k-chip-n">')
      .replace('<div class="sh"><h2 id="shtitle" tabindex="-1">', '<div class="sh k-sheet-head"><h2 id="shtitle" class="k-sheet-title" tabindex="-1">')
      .replace('<button type="button" class="tbtn icon" data-act="close" aria-label="Close">✕</button>', `<button type="button" class="tbtn k-x" data-act="close" aria-label="Close">${K.icon("close")}</button>`);
    const i = out.lastIndexOf('<div class="acts');
    if (i >= 0) out = out.slice(0, i) + '<div class="k-sheet-foot acts' + out.slice(i + '<div class="acts'.length);
    return out;
  }
  // Add / Edit Animal with the shared kit: Siphon's form sections (Basics, Feeding, More Details), each a card that opens
  // and closes on its heading; what's open is kept while the app runs (ui.fsec). Every field stays where the save reads it.
  function kitFormSections(sh) {
    const K = W.APPKIT; if (!sh || !K || !K.fsect || sh.querySelector("details.k-fsect")) return;
    ui.fsec = ui.fsec || { basics: true, feeding: true, more: false };
    const keep = (k, open) => { ui.fsec[k] = open; };
    const kids = [...sh.children], basics = [], feeding = []; let cur = null, more = null;
    for (const el of kids) {
      if (el.matches(".grab, .sh, .k-sheet-head, .err, .acts, .k-sheet-foot, style")) continue;
      if (el.tagName === "DETAILS" && el.classList.contains("moredet")) { more = el; cur = null; continue; }
      if (el.tagName === "LABEL" && !cur) cur = basics;
      if (el.tagName === "LABEL" && /^Feeding\b/.test(el.textContent.trim())) cur = feeding;
      if (cur && !el.querySelector(".k-btn")) cur.push(el);
    }
    if (basics.length + feeding.length < 4) return;
    K.fsect(basics, { key: "basics", title: "Basics", open: ui.fsec.basics !== false, onToggle: keep });
    K.fsect(feeding, { key: "feeding", title: "Feeding", open: ui.fsec.feeding !== false, onToggle: keep });
    if (more) { K.fsect([more], { key: "more", onToggle: keep }); if (ui.fsec.more) more.open = true; }
  }
  // (importfix: every way into the Pro sheet asks the store for its prices, so it never sits on "Loading prices…": opened
  // from Archived › Bring Back it did, c-migrate. Once per 20 s, so the sheet redrawn when they arrive doesn't ask again)
  let proAskedAt = 0;
  // ‹ Back on a second step (Stephen, Dec 30 2026: Log, then Care by mistake, had no way back to the Log choices): a sheet
  // opened by a tap inside another sheet (Log → another kind, Paired / Clutch Laid, More Options' rows, Done For All) or in a
  // quick menu (the Care / Feeding / Shed tile's menu) keeps where it came from in ui.sheet.back; ‹ Back at its top left
  // and the phone's Back go there (nothing saved; typing asks first, as Back on a sheet does). A redraw of the same sheet
  // keeps it; a chain of kinds on the Log sheet goes back to the Log sheet as it first opened.
  let stepSrc = null, stepAt = 0;
  const STEP_SKIP = ["close", "save", "sheetback", "sheetbg", "back"];
  const sheetSnap = (x) => { const d = { ...x }; delete d.kind; delete d.init; delete d.dirty; delete d.backAt; return { kind: x.kind, data: d }; };
  function stepNote(el, act) {
    stepSrc = null;
    if (STEP_SKIP.includes(act)) return;
    const qm = el.closest(".k-qmenu");
    if (qm && qm.id && !ui.sheet) { stepSrc = { qm: qm.id }; stepAt = Date.now(); return; }
    if (ui.sheet && el.closest("#sheethost .sheet")) { stepSrc = { from: sheetSnap(ui.sheet), act }; stepAt = Date.now(); }
  }
  function stepBack(kind, data) {
    const src = stepSrc && Date.now() - stepAt < 3000 ? stepSrc : null;
    if ("back" in data) return data.back || null;
    if (src && src.qm) { stepSrc = null; return { qm: src.qm }; }
    if (src && src.from) {
      const f = src.from;
      if (f.kind !== kind) { stepSrc = null; return f; }
      if (kind === "log" && src.act === "pickk" && f.data.type !== data.type) { stepSrc = null; const r = f.data.back && f.data.back.kind === "log" ? f.data.back : f; return r.data.type === data.type ? r.data.back || null : r; }
    }
    return ui.sheet && ui.sheet.kind === kind ? ui.sheet.back || null : null; // (a redraw of the same sheet keeps its ‹ Back)
  }
  function sheetBack() {
    const s = ui.sheet; if (!s || !s.back) return false;
    if (s.dirty && !(s.backAt && Date.now() - s.backAt < 5000)) { s.backAt = Date.now(); toast("⚠️ Not Saved Yet: Press Back again to throw away what you typed."); return true; }
    const typed = s.dirty, b = s.back, say = () => { if (typed || s.kind !== "pro") toast(typed ? "Threw Away What You Typed" : "Nothing Saved"); }; // (the Pro sheet has nothing to save: no toast, night sim Dec 31 2026)
    if (b.qm) {
      closeSheet(); const o = $("app").querySelector(`[data-kqm="${b.qm}"]`);
      if (o) o.click(); say(); return true;
    }
    openSheet(b.kind, { ...b.data, back: b.data.back || null });
    say();
    return true;
  }
  function openSheet(kind, data = {}) {
    if (kind === "pro" && billing && !Object.keys(billing.state.prices || {}).length && Date.now() - proAskedAt > 20000) { proAskedAt = Date.now(); Promise.resolve().then(() => billing.loadPrices()).catch(() => {}); }
    const ae = D.activeElement; if (!ui.sheet && ae && ae !== D.body && !$("sheethost").contains(ae)) opener = { el: ae, act: ae.dataset && ae.dataset.act, id: ae.dataset && ae.dataset.id };
    $("app").inert = true;
    const back = stepBack(kind, data);
    ui.sheet = { kind, ...data, back };
    let html = kitSheet(sheetHtml(ui.sheet)); const K = W.APPKIT, full = K && FULL_SHEETS.includes(kind);
    if (back) { const bb = `<button type="button" class="tbtn k-sback" data-act="sheetback" aria-label="Back">‹ Back</button>`; html = html.includes('<h2 id="shtitle"') ? html.replace('<h2 id="shtitle"', bb + '<h2 id="shtitle"') : bb + html; }
    $("sheethost").innerHTML = `<div class="overlay${K ? " k-scrim" : ""}" data-act="sheetbg"><div class="sheet${K ? (full ? " k-full" : " k-sheet") : ""}" role="dialog" aria-modal="true" aria-labelledby="shtitle"><div class="grab${K ? " k-grab" : ""}" aria-hidden="true"></div>${html}</div></div>`;
    if (K && K.rowIcons && kind === "mainmenu") K.rowIcons($("sheethost")); // (More Options' rows: the kit's line icons, as Siphon's)
    if (K && K.fsect && kind === "animal") kitFormSections($("sheethost").querySelector(".sheet"));
    if (K && K.kitify) K.kitify($("sheethost")); // (the look audit: the sheet's headings and buttons the kit's)
    const first = $("sheethost").querySelector("[autofocus]") || $("shtitle"); if (first) first.focus({ preventScroll: true });
    bindSheet();
    // a redraw of the same form (a Kind / Type pick) passes keepInit: what it showed when it first opened still counts
    ui.sheet.init = data.keepInit && data.init ? data.init : formState();
  }
  // what every box and chip row showed when the sheet opened (D9): an Edit save keeps the stored value of every box the
  // person didn't change, so old text the form can't show ("Spring 2024", "male", "every 10 days") is never replaced,
  // and a save with nothing changed writes nothing ("No Changes")
  function formState() {
    const o = {}, host = $("sheethost"); if (!host) return o;
    host.querySelectorAll("input[id], select[id], textarea[id]").forEach((e) => { o[e.id] = e.type === "checkbox" ? e.checked : String(e.value || "").trim(); });
    host.querySelectorAll("[data-act][aria-pressed]").forEach((b) => { const k = "@" + b.dataset.act; if (!(k in o)) o[k] = ""; if (b.getAttribute("aria-pressed") === "true") o[k] = b.dataset.v || ""; });
    return o;
  }
  // true when any of these boxes (ids) or chip rows ("@pickst") differ from when the sheet opened
  const changed = (...keys) => { const s0 = ui.sheet && ui.sheet.init; if (!s0) return true; const now1 = formState(); return keys.some((k) => (k in now1 || k in s0) && now1[k] !== s0[k]); };
  const anyChanged = () => { const s0 = ui.sheet && ui.sheet.init; if (!s0) return true; const now1 = formState(); return Object.keys({ ...s0, ...now1 }).some((k) => now1[k] !== s0[k]); };
  let closedAt = 0, lastQuick = { k: "", t: 0 }, arrAt = 0, armedAt = 0; // arrAt: a step row drawn where Start / Dismiss was ignores the same double tap
  function closeSheet() {
    const was = !!ui.sheet; if (ui.sheet) closedAt = Date.now(); ui.sheet = null; $("sheethost").innerHTML = ""; $("app").inert = false;
    if (!was) return;
    const o = opener; opener = null;
    let t = o && o.el && o.el.isConnected ? o.el : null;
    if (!t && o && o.act) t = $("app").querySelector(`[data-act="${o.act}"]${o.id ? `[data-id="${W.CSS && W.CSS.escape ? W.CSS.escape(o.id) : String(o.id).replace(/["\\]/g, "")}"]` : ""}`);
    if (!t) t = $("ptitle");
    if (t && t.focus) try { t.focus({ preventScroll: true }); } catch (e) { /* nothing to focus */ }
  }
  const sh = (title) => `<div class="sh"><h2 id="shtitle" tabindex="-1">${esc(title)}</h2><button type="button" class="tbtn icon" data-act="close" aria-label="Close">✕</button></div>`;
  const acts = (save) => `<div class="err hidden" id="sherr" role="alert"></div><div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Cancel</button><button type="button" class="k-btn pri btn acc" data-act="save">${esc(save)}</button></div>`;
  const animalOpts = (sel, any) => (any ? `<option value="">${esc(any)}</option>` : "") + model.active.map((a) => `<option value="${esc(a.id)}" ${a.id === sel ? "selected" : ""}>${esc(a.name)}</option>`).join("");
  const KINDS = [["feed", "Fed"], ["refuse", "Refused"], ["weight", "Weight"], ["shed", "Shed"], ["blue", "In Blue"], ["care", "Care"], ["waste", "Waste"], ["handle", "Handled"], ["clean", "Cleaned"], ["vet", "Vet"], ["med", "Medication"], ["pair", "Paired"], ["clutch", "Clutch Laid"], ["reading", "Temp / Humidity"], ["note", "Note"]];
  // the kinds offered for this animal (an entry already of another kind keeps its button)
  const kindsFor = (a, cur) => KINDS.filter(([v]) => v === cur || !a || ((v !== "blue" || hasBlue(a)) && (v !== "shed" || hasShed(a)) && (v !== "weight" || a.trackWeight) && (!["feed", "refuse"].includes(v) || a.feedMode !== "none")));
  // feeder insects and other live food, one tap fills Prey (amphibians and insect eaters)
  const INSECTS = ["Fruit Flies", "Springtails", "Crickets", "Dubia Roaches", "Black Soldier Fly Larvae", "Mealworms", "Isopods", "Nightcrawlers", "Fruit Diet"];
  // rodent feeders with typical weights (g), one tap fills Prey and Prey Weight on a rodent eater's feed (corkfix #18)
  const RODENTS = [["Pinky Mouse", 2], ["Fuzzy Mouse", 4], ["Hopper Mouse", 10], ["Weaned Mouse", 14], ["Adult Mouse", 25], ["Rat Pup", 12], ["Weaned Rat", 30], ["Small Rat", 65], ["Medium Rat", 120], ["Large Rat", 250]];
  const eatsRodents = (a) => !!a && (a.group === "snake" || /rodent|mice|mouse|rat/i.test(dietOf(a) || "") || !!a.freezerItem);
  // a Vet entry's fecal test (test2130): optional, "" = none
  const FECAL = [["", "No Fecal Test"], ["neg", "Negative"], ["pos", "Positive"], ["pending", "Pending"]];
  const FECAL_T = { neg: "Negative", pos: "Positive", pending: "Pending" };
  // the guide's diet for an animal linked to it (when the guide is loaded), so a plant eater gets greens picks
  const dietOf = (a) => { try { const g = a && a.guide && G(); const e = g && g.byId(a.guide); return (e && e.diet) || ""; } catch (e) { return ""; } };
  // an insect eater: an amphibian, insect prey typed, else (no freezer feeder) the guide's diet or a well-known insect-eating
  // species, so a Leopard Gecko or chameleon added from the guide with Prey blank gets the picks and Dusting (D5)
  const INSECT_SPECIES = /leopard gecko|eublepharis|fat[- ]tail|hemitheconyx|chameleon|chamaeleo|furcifer|trioceros|anole|anolis|tokay|gekko gecko|cave gecko|goniurosaurus|knob[- ]tail|nephrurus|frog[- ]eyed gecko|teratoscincus|leaf[- ]tail|uroplatus/i;
  const eatsInsects = (a) => a.group === "amphibian" || (!a.freezerItem && (/fl(y|ies)|cricket|roach|dubia|worm|larva|springtail|isopod|insect|locust|fruit|snail/i.test(a.prey || "") || (!a.prey && (/insect|worm|invertebrate|slug|snail/i.test(dietOf(a)) || INSECT_SPECIES.test(a.species || "")))));
  // the Targets boxes, as the dashboard keeps them (tgt.rhDay = [min, max] …); humidity first for amphibians
  function tgtRows(a, group) {
    const g = group || (a ? a.group : ""), T = (a && a.tgt) || {};
    const keys = g === "amphibian" ? M.TGT : M.TGT.slice(2).concat(M.TGT.slice(0, 2));
    return keys.map(([k, label, unit]) => { const r = Array.isArray(T[k]) ? T[k] : ["", ""]; return `<div class="row2"><label>${esc(label)} Min (${unit})<input id="a_t_${k}_0" inputmode="decimal" value="${esc(r[0] == null ? "" : r[0])}"></label><label>Max (${unit})<input id="a_t_${k}_1" aria-label="${esc(label)} Max (${unit})" inputmode="decimal" value="${esc(r[1] == null ? "" : r[1])}"></label></div>`; }).join("");
  }
  // Lights On / Lights Off (Stephen, Jan 1 2027; test7004): the hours the animal's day targets apply (tgt dayStart / dayEnd,
  // whole hours). Unset is 7 AM to 7 PM everywhere (Govee, the Home Assistant link, the reading form, Log It, the
  // dashboard). Shown where day and night differ: night targets, hours already set, or Pro with a Govee sensor; typing a
  // night target shows it.
  const hourText = (h) => `${h % 12 || 12}:00 ${h < 12 ? "AM" : "PM"}`;
  const lightsWanted = (a) => { const T = (a && a.tgt) || {}; return !!(T.tNight || T.rhNight || T.dayStart != null || T.dayEnd != null || (a && Gate.isPro() && W.CorkbarkGovee && W.CorkbarkGovee.sensorOf(a))); };
  function lightsRow(a) {
    const L = M.lightsOf(a && a.tgt), opt = (v) => Array.from({ length: 24 }, (_, h) => `<option value="${h}"${h === v ? " selected" : ""}>${hourText(h)}</option>`).join("");
    return `<div class="row2" id="a_lights"${lightsWanted(a) ? "" : " hidden"}><label>Lights On<select id="a_lon">${opt(L.on)}</select></label><label>Lights Off<select id="a_loff">${opt(L.off)}</select></label></div><div class="hint" id="a_lightshint"${lightsWanted(a) ? "" : " hidden"}>Day targets apply from Lights On to Lights Off, night targets the rest of the day.</div>`;
  }
  // Your Own Care Items (tests 2100-2104): the animal's own rows, then one empty row to add another (at most M.OWN_MAX)
  function ownCareRows(a) {
    const own = a ? a.careOwn || [] : [], care = (a && a.care) || {}, rows = own.map((o) => [o.k, o.name, care[o.k] || o.every || ""]);
    if (rows.length < M.OWN_MAX) rows.push(["", "", ""]);
    return `<div class="hint">Your own: anything else you do on a schedule (Outdoor Time, Mister Refill, Leaf Litter Top-Up). Clear the name to remove one.</div>` + rows.map(([k, n, e], i) => `<div class="row2 ownrow"><label>${i < own.length ? "Your Own Item" : "Add Your Own"}<input id="a_own_n${i}" data-k="${esc(k)}" value="${esc(n)}" autocomplete="off" maxlength="40" ${i < own.length ? "" : `placeholder="Outdoor Time"`}></label><label>Every (Days)<input id="a_own_e${i}" inputmode="numeric" value="${esc(e)}"></label></div>`).join("");
  }
  // Done For All Due (tests 2110-2114): one sheet for a Today group (feeds, or one care item), everyone checked
  const feedCountLabel = (n, nr) => (!n && !nr ? "Log Feeds" : [n ? `Log ${n} ${n === 1 ? "Feed" : "Feeds"}` : "Log", nr ? `${n ? "+ " : ""}${nr} Refused` : ""].filter(Boolean).join(" "));
  // the Done For All date (corktrust #14): today unless the feeds were a day or two ago (a sitter's)
  const bulkDateRow = () => `<div class="row2"><label>Date<input id="bk_date" type="date" value="${today()}" max="${today()}"></label><div></div></div>`;
  // Done For All: Weigh / Shed (corktrust #19): one sheet for many animals (everyone active, or one clutch's hatchlings). Weigh:
  // a grams box each, blank is skipped; Shed: a check each (a clutch's or an In Blue one starts checked) and one quality.
  // One save, one toast, one Undo.
  const batchList = (s) => model.active.filter((a) => (s.clutch ? a.clutchId === s.clutch : true) && (s.what === "weight" ? a.trackWeight : hasShed(a)));
  function batchSheet(s) {
    const list = batchList(s), w = s.what === "weight", c = s.clutch && BR && BR.model ? (BR.model().byId || {})[s.clutch] : null;
    const title = `${w ? "Weigh" : "Shed"}: ${c ? "This Clutch" : "Done For All"}`;
    if (!list.length) return sh(title) + `<p class="muted">${w ? "No animal here has weights tracked." : "No animal here sheds."}</p><div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Close</button></div>`;
    const rows = list.map((a, i) => w
      ? `<label class="bwrow"><span><b>${esc(a.name)}</b><span class="small muted">${a.lastW ? ` · Last ${esc(M.fmtWeight(a.lastW.g))} ${esc(M.ago(a.lastW.date, model.today))}` : " · Not Weighed Yet"}</span></span><input id="bw_${i}" data-id="${esc(a.id)}" inputmode="decimal" placeholder="Grams" aria-label="Weight (g): ${esc(a.name)}"></label>`
      : `<label class="check bulkrow"><input type="checkbox" id="bs_${i}" data-id="${esc(a.id)}" ${s.clutch || a.status === "blue" ? "checked" : ""}><span><b>${esc(a.name)}</b><span class="small muted"> · ${esc(a.status === "blue" ? "In Blue" : a.lastShed ? `Last Shed ${M.ago(a.lastShed.d.date, model.today)}` : "No Shed Logged Yet")}</span></span></label>`).join("");
    const q = w ? "" : `<label>How Did It Go</label><div class="pick" role="group" aria-label="Shed Quality">${Object.entries(M.QUALITY).filter(([k]) => k !== "retained").map(([k, t]) => `<button type="button" data-act="pickq" data-v="${k}" aria-pressed="${k === "clean"}">${esc(t)}</button>`).join("")}</div>`;
    return sh(title) + `<p class="hint">${w ? "Type each weight in grams; leave a box empty to skip that one." : "Check each one that shed. Any that had trouble can be changed from its History."}</p>${bulkDateRow()}${q}<div class="bulklist">${rows}</div>` + acts(w ? "Log Weights" : "Log Sheds");
  }
  function saveBatch(s) {
    const list = batchList(s), w = s.what === "weight";
    const dt = dateIn("bk_date"); if (dt.err) return sheetErr(dt.err, "bk_date");
    const picked = [];
    if (w) {
      for (const el of $("sheethost").querySelectorAll("input[id^=bw_]")) {
        if (!el.value.trim()) continue;
        const a = list.find((x) => x.id === el.dataset.id); if (!a) continue;
        const r = numIn(el.id, a.name, { min: 0.1, max: 200000 }); if (r.err) return sheetErr(r.err, el.id);
        picked.push({ a, g: r.v, el: el.id });
      }
      if (!picked.length) return sheetErr("Nothing To Log: Type At Least One Weight", list.length ? "bw_0" : "");
      for (const p of picked) { const odd = oddWeight(s, model.byId[p.a.id] || p.a, p.g); if (odd) return sheetErr(odd, p.el); }
    } else {
      $("sheethost").querySelectorAll("input[id^=bs_]:checked").forEach((el) => { const a = list.find((x) => x.id === el.dataset.id); if (a) picked.push({ a }); });
      if (!picked.length) return sheetErr("Nothing Picked: Check At Least One");
    }
    const qy = w ? "" : pressed("pickq") || "clean", back = dt.v !== today() ? ` (${M.pretty(dt.v, today())})` : "";
    return run(() => {
      for (const p of picked) { const r = logEntry(w ? { type: "weight", animal: p.a.name, grams: p.g, date: dt.v } : { type: "shed", animal: p.a.name, quality: qy, date: dt.v }); if (!r.ok) return { error: r.error }; }
      const n = picked.length;
      return { msg: w ? `Logged${back}: ${n} ${n === 1 ? "Weight" : "Weights"}` : `Logged${back}: ${n} ${n === 1 ? "Shed" : "Sheds"} · ${M.QUALITY[qy]}` };
    });
  }
  // Fed While You Were Away? (corktrust #14): after days away, pick the days each animal was fed in one go (the days its
  // schedule fell on are checked), instead of one Log Something per day
  const awayFeeds = () => model.active.filter((a) => a.feedMode === "schedule" && a.status === "late" && !a.away && M.daysBetween(a.feedFrom || a.due, model.today) >= 3);
  function catchupDays(a) {
    const from = a.feedFrom || a.due, out = [], ev = Math.max(1, a.feedDays || 7);
    const start = M.daysBetween(from, model.today) > 14 ? M.addDays(model.today, -14) : from;
    for (let d = start; d < model.today; d = M.addDays(d, 1)) out.push({ d, on: M.daysBetween(from, d) % ev === 0 });
    return out;
  }
  function catchupSheet() {
    const list = awayFeeds();
    if (!list.length) return sh("Fed While You Were Away?") + `<p class="muted">Nothing is overdue now.</p><div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Close</button></div>`;
    const day = (x) => { const [y, mo, dd] = x.split("-").map(Number); return `${M.WEEKDAYS[new Date(Date.UTC(y, mo - 1, dd)).getUTCDay()].slice(0, 3)} ${M.pretty(x)}`; };
    return sh("Fed While You Were Away?") + `<p class="hint">Check the days each one was fed. The days its schedule fell on are checked already.</p>` + list.map((a, i) => `<div class="card cuanimal" data-id="${esc(a.id)}"><b>${esc(a.name)}</b><span class="small muted"> · ${esc(preyOf(a) || "Prey Not Set")} · Every ${a.feedDays || 7} Days</span><div class="cudays">${catchupDays(a).map((x, j) => `<label class="check"><input type="checkbox" id="cu_${i}_${j}" data-d="${x.d}" ${x.on ? "checked" : ""}> ${esc(day(x.d))}</label>`).join("")}</div></div>`).join("") + acts("Log These Feeds");
  }
  function saveCatchup() {
    const want = [...$("sheethost").querySelectorAll(".cuanimal")].map((el) => ({ a: animalById(el.dataset.id), days: [...el.querySelectorAll("input:checked")].map((i) => i.dataset.d) })).filter((x) => x.a && x.days.length);
    if (!want.length) return sheetErr("Nothing Picked: Check At Least One Day");
    return run(() => {
      const left = {}; let n = 0;
      for (const w of want) for (const d of w.days) { const r = feedNow(w.a, left, d); if (r.error) return r; n++; }
      const days = [...new Set(want.flatMap((w) => w.days))].sort().map((d) => M.pretty(d, today()));
      return { msg: `Logged: ${n} ${n === 1 ? "Feed" : "Feeds"} While You Were Away (${days.length > 3 ? `${days[0]} To ${days[days.length - 1]}` : days.join(", ")})` };
    });
  }
  function catchupHtml(m) {
    const n = ui.catchupOff === m.today ? 0 : awayFeeds().length; if (!n) return "";
    return `<div class="card cucard" role="group" aria-label="Fed While You Were Away?"><b>🍽️ Fed While You Were Away?</b><p class="small muted">${n === 1 ? "One feed is" : `${n} feeds are`} several days overdue. If someone fed while you were away, pick the days and log them in one go.</p><div class="acts"><button type="button" class="k-btn sec btn" data-act="catchupno">Not Now</button><button type="button" class="k-btn pri btn acc" data-act="catchup">Pick Days</button></div></div>`;
  }
  // (E4 #15: insect eaters' powder in the same save: one Dusting row for every lizard, frog or other fed here (snakes
  // never get one). "Not Logged" is the quick Fed's: no powder is claimed unless picked)
  const dustable = (a) => M.groupOf(a) !== "snake";
  const bulkDust = (g) => (!FD || !g.rows.some((r) => dustable(r.a)) ? "" : `<label>Dusting</label><div class="pick" role="group" aria-label="Dusting">${[["", "Not Logged"]].concat(FD.DUST).map(([v, t]) => `<button type="button" data-act="pickdust" data-v="${v}" aria-pressed="${v === ""}">${esc(t)}</button>`).join("")}</div>`);
  function bulkSheet(s) {
    const g = (model.bulk || []).find((x) => x.key === s.key);
    if (!g) return sh("Done For All") + `<p class="muted">Nothing in this group is due now.</p><div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Close</button></div>`;
    const feed = g.key === "feed";
    const sub = (r) => { if (!feed) return r.text; const a = r.a, fz = a.freezerItem && model.freezer.find((f) => f.id === a.freezerItem); return [a.prey || (fz ? fz.name : ""), fz ? `Freezer: ${fz.count} Left` : ""].filter(Boolean).join(" · ") || "Prey Not Set"; };
        // (feeding: each row is Fed (checked), Refused or Skip, so a refusal is logged in the same save; corkfix #7)
    // (corktrust #1 / #11: a gravid female, an In Blue snake or an animal with no prey starts on Skip, so nothing is logged that
    // didn't happen; the button counts what will be logged ("Log 9 Feeds"); "Refused Last 2" beside the name, #26)
    const start = (r) => (!feed ? "fed" : r.a.gravid || r.a.status === "blue" || r.a.status === "gravid" || (!r.a.prey && !(r.a.freezerItem && model.freezer.some((f) => f.id === r.a.freezerItem))) ? "skip" : "fed");
    const outcome = (r, i) => `<div class="pick bkout" role="group" aria-label="${esc(r.a.name)}: What Happened">${[["fed", "Fed"], ["refuse", "Refused"], ["skip", "Skip"]].map(([v, t]) => `<button type="button" data-act="bkout" data-i="${i}" data-v="${v}" aria-pressed="${v === start(r)}" aria-label="${t}: ${esc(r.a.name)}">${t}</button>`).join("")}</div>`;
    const why = (r) => (r.a.streak >= 1 ? ` · Refused Last ${r.a.streak}` : "");
    const n0 = feed ? g.rows.filter((r) => start(r) === "fed").length : g.rows.length;
    return sh(feed ? `Feeding: ${g.rows.length} Due` : `${g.label}: ${g.rows.length} Due`) + `<p class="hint">${feed ? "Each one gets its usual prey. Pick Refused for any that refused, or Skip to leave it for later. Any with no prey set start on Skip." : "Clear any you didn't get to."}</p>${feed ? bulkDateRow() + bulkDust(g) : ""}<div class="bulklist">${g.rows.map((r, i) => feed ? `<div class="bulkrow bkfeed${start(r) === "fed" ? "" : " bkoff"}" data-i="${i}"><input type="checkbox" class="hidden" id="bk_${i}" data-id="${esc(r.a.id)}" ${start(r) === "fed" ? "checked" : ""} aria-hidden="true" tabindex="-1"><span class="bkname"><b>${esc(r.a.name)}</b><span class="small muted"> · ${esc(sub(r) + why(r))}</span></span>${outcome(r, i)}</div>` : `<label class="check bulkrow"><input type="checkbox" id="bk_${i}" data-id="${esc(r.a.id)}" ${r.care ? `data-care="${esc(r.care.k)}"` : ""} checked><span><b>${esc(r.a.name)}</b><span class="small muted"> · ${esc(sub(r))}</span></span></label>`).join("")}</div>` + acts(feed ? feedCountLabel(n0, 0) : "Log Done");
  }
  function sheetHtml(s) {
    const td = today();
    if (s.kind === "bulb") return bulbSheet(s);
    if (s.kind === "job") return jobSheet(s); // (Add A Job)
    if (s.kind === "brum") return brumSheet(s);
    if (s.kind === "vet") return vetSheet(s);
    if (s.kind === "share") return shareSheet(s);
    if (s.kind === "bulk") return bulkSheet(s);
    if (s.kind === "batch") return batchSheet(s);
    if (s.kind === "catchup") return catchupSheet(s);
    if (s.kind === "forsale") return forSaleSheet(s);
    if (s.kind === "label") return labelSheet(s);
    if (s.kind === "import") return importSheet(s);
    if (s.kind === "handover") return handoverSheet(s);
    if (BR && BR.owns(s.kind)) return BR.sheetHtml(s);
    if (GN && GN.owns(s.kind)) return GN.sheetHtml(s);
    if (GV && GV.owns(s.kind)) return GV.sheetHtml(s);
    if (FD && FD.owns(s.kind)) return FD.sheetHtml(s);
    if (s.kind === "vetinfo") return vetInfoSheet(s);
    if (s.kind === "log") {
      const a = model.byId[s.id] || model.active[0];
      let k = s.type || (a && a.feedMode === "none" ? "care" : "feed");
      if (a && !kindsFor(a, "").some(([v]) => v === k)) k = a.feedMode === "none" ? "care" : "feed";
      const fzSel = (cur) => `<option value="">Not From The Freezer</option>${model.freezer.map((f) => `<option value="${esc(f.id)}" ${f.id === cur ? "selected" : ""}>${esc(f.name)} (${f.count} Left)</option>`).join("")}<option value="__live" ${cur === "__live" ? "selected" : ""}>Live</option>`;
      let extra = "";
      // insect eaters and plant eaters get one-tap food picks (greens first for a plant eater: test2126), starting on what
      // was fed last; a feed also gets the dusting chips, starting on the powder used last (never needed to save: test2125)
      const plants = (k === "feed" || k === "refuse") && a && FD ? FD.eatsPlants(a, dietOf(a)) : false;
      if ((k === "feed" || k === "refuse") && a && (eatsInsects(a) || plants)) {
        const picks = (plants ? (FD.greensFor ? FD.greensFor(a, dietOf(a)) : FD.GREENS) : []).concat(eatsInsects(a) || (plants && a.group === "lizard") ? INSECTS : []);
        const lastPrey = (s.prey != null ? s.prey : plants && a.lastFeed && a.lastFeed.d.prey) || a.prey || "";
        const dust = s.dust || (FD ? FD.lastDust(a.logs) : "plain");
        const dustRow = !FD ? `<label class="check"><input type="checkbox" id="f_dust"> Dusted (Calcium / Vitamins)</label>` : `<label>Dusting</label><div class="pick" role="group" aria-label="Dusting">${FD.DUST.map(([v, t]) => `<button type="button" data-act="pickdust" data-v="${v}" aria-pressed="${v === dust}">${esc(t)}</button>`).join("")}</div>`;
        extra = `<label for="f_prey">Food <span class="opt">(Optional)</span></label><div class="pick" role="group" aria-label="Pick A Food">${picks.map((n) => `<button type="button" data-act="pickprey" data-v="${esc(n)}" aria-pressed="${fold(lastPrey) === fold(n)}">${esc(n)}</button>`).join("")}</div><input id="f_prey" value="${esc(lastPrey)}" autocomplete="off" maxlength="80" aria-label="Food" placeholder="Or type what you fed">${k === "feed" ? `<div class="row2"><label>How Many <span class="opt">(Optional)</span><input id="f_cnt" inputmode="numeric"></label><div></div></div>${dustRow}` : ""}`;
      }
      else if (k === "feed" || k === "refuse") extra = `${k === "feed" && eatsRodents(a) ? (() => { const p = a.preySize, cur = fold(a.prey || ""); return `<label>Rodent <span class="opt">(Optional: fills Prey and its usual weight)</span></label><div class="pick" role="group" aria-label="Pick A Rodent">${RODENTS.map(([n, g0]) => { const fz = fzNamed(n), g = fz && fz.grams ? fz.grams : g0; return `<button type="button" data-act="pickrodent" data-v="${esc(n)}" data-g="${g}"${fz ? ` data-fz="${esc(fz.id)}"` : ""} aria-pressed="${cur === fold(n)}"${p && g >= p.aim[0] && g <= p.aim[1] ? ' class="fit"' : ""}>${esc(n)} <span class="muted small">${esc(M.fmtG(g))} g</span></button>`; }).join("")}</div>${p ? `<div class="hint">Aim For ${esc(M.fmtG(p.aim[0]))}–${esc(M.fmtG(p.aim[1]))} g (${p.lo}–${p.hi}% Of ${esc(M.fmtWeight(p.w))})</div>` : ""}`; })() : ""}${model.freezer.length ? `<label>Feeder<select id="f_fz">${fzSel(a && a.freezerItem)}</select></label>` : ""}<div class="row2"><label>Prey <span class="opt">(Optional)</span><input id="f_prey" value="${esc(a ? a.prey : "")}" autocomplete="off" maxlength="80"></label><label>Prey Weight (g) <span class="opt">(Optional)</span><input id="f_preyg" inputmode="decimal" value="${esc((() => { const f = a && model.freezer.find((x) => x.id === a.freezerItem); return f && f.grams ? M.fmtG(f.grams) : ""; })())}"></label></div>${model.freezer.length ? `<label class="check"><input type="checkbox" id="f_pull" ${a && a.freezerItem && !pulledFor(a) ? "checked" : ""}> Take One Out Of The Freezer Count</label>${a && a.freezerItem && pulledFor(a) ? `<div class="hint">One Was Already Pulled For This Feed</div>` : ""}` : ""}`;
      if (k === "reading") { const rr = (key) => a && M.rangeOf(a.tgt, key); const night = s.night != null ? s.night : M.isNightAt(a && a.tgt, now()); const hum = `<label>Humidity (%) <span class="opt">(Optional)</span><input id="f_rh" inputmode="decimal"></label>`, tmp = `<label>Temp (°F) <span class="opt">(Optional)</span><input id="f_tf" inputmode="decimal"></label>`; extra = `<label>Taken</label><div class="pick" role="group">${[["0", "Day"], ["1", "Night"]].map(([v, t]) => `<button type="button" data-act="pickn" data-v="${v}" aria-pressed="${(v === "1") === night}">${t}</button>`).join("")}</div><div class="row2">${a && a.group === "amphibian" ? hum + tmp : tmp + hum}</div>${a && a.targets.length ? `<div class="hint">Targets: ${esc(a.targets.map((t) => `${t.label} ${fmtRange(t)}`).join(" · "))}</div>` : `<div class="hint">Set targets in Edit to get a warning when a reading is off.</div>`}`; }
      if (k === "weight") extra = `<label>Weight (g)<input id="f_g" inputmode="decimal" autofocus aria-describedby="f_oz"></label><div class="hint" id="f_oz">${a && a.lastW ? `Last: ${esc(M.fmtWeight(a.lastW.g))}` : ""}</div><label>Length (in) <span class="opt">(Optional)</span><input id="f_len" inputmode="decimal"></label>`;
      if (k === "shed") extra = `<label>Shed</label><div class="pick" role="group">${M.QPICK.map((q) => [q, M.QUALITY[q]]).map(([q, t], i) => `<button type="button" data-act="pickq" data-v="${q}" aria-pressed="${i === 0}">${t}</button>`).join("")}</div>`;
      if (k === "care") extra = `<label>What<select id="f_care">${M.careOf(a).map(([c, n]) => `<option value="${c}" ${c === s.care ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`;
      if (k === "med") extra = `<label>Medication<input id="f_what" autocomplete="off" maxlength="120"></label><div class="row2"><label>Dose (mL) <span class="opt">(Optional)</span><input id="f_dose" inputmode="decimal"></label><label>Course (Days) <span class="opt">(Optional)</span><input id="f_days" inputmode="numeric"></label></div><div class="hint">With a course, Today asks for a dose each day until it ends. This entry counts as the first dose.</div>`;
      if (k === "vet") extra = `<label>Fecal Test <span class="opt">(Optional)</span></label><div class="pick" role="group" aria-label="Fecal Test">${FECAL.map(([v, t]) => `<button type="button" data-act="pickfecal" data-v="${v}" aria-pressed="${v === (s.fecal || "")}">${t}</button>`).join("")}</div><div id="f_para_w" class="${s.fecal === "pos" ? "" : "hidden"}"><label>What Was Found <span class="opt">(Optional)</span><input id="f_para" autocomplete="off" maxlength="80" placeholder="Pinworms, Coccidia…"></label></div>`;
      if (k === "pair") extra = `<label>Paired With<input id="f_what" autocomplete="off" maxlength="120"></label>`;
      if (k === "clutch") extra = `<label>Eggs<input id="f_count" inputmode="numeric"></label>`;
      if (!a) return sh("Log") + `<p class="muted">Add an animal first.</p><div class="acts"><button type="button" class="k-btn pri btn acc" data-act="addanimal">➕ Add An Animal</button></div>`;
      return sh(`Log For ${a.name}`) + `<label>Animal<select id="f_animal">${animalOpts(a.id)}</select></label><label>What Happened</label><div class="pick" role="group">${kindsFor(a, k).map(([v, t]) => `<button type="button" data-act="pickk" data-v="${v}" aria-pressed="${v === k}">${t}</button>`).join("")}</div>${extra}<div class="row2"><label>Date<input id="f_date" type="date" value="${esc(s.date || td)}" max="${td}"></label><div></div></div><label>Note <span class="opt">(Optional)</span><textarea id="f_note" maxlength="500"></textarea></label>` + acts("Save");
    }
    if (s.kind === "animal") {
      const a = s.id ? model.byId[s.id] : null, v = (k) => esc(a ? (a[k] == null ? "" : a[k]) : "");
      const care = (a && a.care) || {};
      const hatchField = `<label>Hatched <span class="opt">(Optional)</span><input id="a_hatch" type="date" value="${v("hatched")}" max="${td}"></label>`;
      return sh(a ? `Edit ${a.name}` : "Add An Animal") + `<label>Name<input id="a_name" value="${v("name")}" autocomplete="off" maxlength="60" ${a ? "" : "autofocus"}></label><label>Species <span class="opt">(Optional: type to search the care guide)</span><input id="a_species" value="${v("species")}" autocomplete="off" maxlength="80" placeholder="Leopard Gecko, Ball Python…"></label><input type="hidden" id="a_guide" value="${v("guide")}"><div id="a_sugg" class="sugg" aria-live="polite"></div><label>Life Stage</label><div class="pick" role="group">${Object.entries(M.STAGE).map(([k, t]) => `<button type="button" data-act="pickst" data-v="${k}" aria-pressed="${(a ? a.stage : "") === k}">${t}</button>`).join("")}</div><label>Type <span class="opt">(Optional: guessed from the species)</span></label><div class="pick" role="group">${M.GROUPS.map(([g, , t, e]) => `<button type="button" data-act="pickt" data-v="${g}" aria-pressed="${!!a && a.group === g}">${e} ${esc(t)}</button>`).join("")}</div><label>Feeding</label><div class="pick" role="group">${[["schedule", "Every N Days"], ["log", "Log Only, No Reminders"], ["none", "Don't Track Feeding"]].map(([m, t]) => `<button type="button" data-act="pickf" data-v="${m}" aria-pressed="${(a ? a.feedMode : "schedule") === m}">${t}</button>`).join("")}</div><div class="row2"><label>Feeds Every (Days)<input id="a_feed" inputmode="numeric" value="${a ? a.feedDays || "" : "7"}"></label><label>Prey <span class="opt">(Optional)</span><input id="a_prey" value="${v("prey")}" autocomplete="off" maxlength="80" placeholder="Small Rat"></label></div><div class="hint">Every N Days gives due dates and reminders. Log Only keeps a feeding history without them (handy for insect eaters and frogs).</div>${a ? "" : `<div class="row2 lastrow"><label>Last Fed <span class="opt">(Optional)</span><input id="a_lastfed" type="date" max="${td}"></label><label>Last Shed <span class="opt">(Optional)</span><input id="a_lastshed" type="date" max="${td}"></label></div><div class="hint">Moving in an animal you already keep? Its last feed and shed start its reminders on the right day.</div>`}<details class="moredet" ${a ? "open" : ""}><summary>More Details <span class="opt">(Optional)</span></summary><p class="hint">Sex, morph, freezer feeder, care schedule, targets, gear and quarantine. Add them now or any time from Edit.</p><label>Sex</label><div class="pick" role="group">${["Male", "Female", "Unknown"].map((x) => `<button type="button" data-act="picks" data-v="${x}" aria-pressed="${(a ? a.sex : "") === x}">${x}</button>`).join("")}</div><label>Morph <span class="opt">(Optional)</span><input id="a_morph" value="${v("morph")}" autocomplete="off" maxlength="120"></label><label>Hets <span class="opt">(Optional)</span><input id="a_hets" value="${v("hets")}" autocomplete="off" maxlength="120" placeholder="Het Clown, 66% Het Pied"></label><label>Feeding Days</label><div class="pick" role="group">${[["days", "Every N Days"], ["payday", `${M.WEEKDAYS[Number.isInteger(+db.settings.feedDay) && +db.settings.feedDay >= 0 ? +db.settings.feedDay : 6]} After Payday`]].map(([k, t]) => { const on = ((a && a.sched) || "days") === k; return `<button type="button" data-act="picksch" data-v="${k}" aria-pressed="${on}">${esc(t)}</button>`; }).join("")}</div>${M.readDate(db.settings.payday) ? "" : `<div class="hint">Set a payday under More → Settings to feed after payday. Feeding Days applies to Every N Days.</div>`}<label class="check"><input type="checkbox" id="a_tw" ${a ? (a.trackWeight ? "checked" : "") : "checked"}> Track Weight</label>${M.maintOf(db.settings) ? `<label class="check"><input type="checkbox" id="a_exact" ${a && a.keepExact ? "checked" : ""}> Keep Exact Date <span class="opt">(Not Moved To Maintenance Days)</span></label>${a ? mdLandsHint(a) : ""}` : ""}<label>Freezer Feeder <span class="opt">(Optional)</span><select id="a_fz"><option value="">None</option>${model.freezer.map((f) => `<option value="${esc(f.id)}" ${a && a.freezerItem === f.id ? "selected" : ""}>${esc(f.name)}</option>`).join("")}</select></label>${model.freezer.length ? "" : `<div class="hint">Add feeder sizes under More → Freezer & Feeders.</div>`}<div class="row2"><label>Acquired <span class="opt">(Optional)</span><input id="a_acq" type="date" value="${v("acquired")}" max="${td}"></label>${a ? hatchField : `<label>Paid $ <span class="opt">(Optional)</span><input id="a_paid" inputmode="decimal"></label>`}</div>${a ? "" : `<div class="row2">${hatchField}<div></div></div>`}<label>Enclosure <span class="opt">(Optional)</span><input id="a_enc" value="${v("enclosure")}" autocomplete="off" maxlength="120"></label><label>Breeder / Source <span class="opt">(Optional)</span><input id="a_src" value="${v("source")}" autocomplete="off" maxlength="120"></label><div class="sect" role="heading" aria-level="2">Care Schedule <span class="muted small">(Every N Days, Optional)</span></div><div class="row2">${M.CARE.map(([k, n]) => `<label>${esc(n)}<input id="a_care_${k}" inputmode="numeric" value="${esc(care[k] || "")}"></label>`).join("")}</div>${ownCareRows(a)}<div class="sect" role="heading" aria-level="2">Targets <span class="muted small">(Optional)</span></div><div class="hint">A Temp / Humidity reading outside these shows a warning. Chameleons: dry days, humid nights.</div><div id="a_tgts">${tgtRows(a)}</div>${lightsRow(a)}<div class="row2"><label>Prey Size Min %<input id="a_pp_0" inputmode="decimal" value="${esc(a && a.preyPct ? a.preyPct[0] : "")}"></label><label>Max %<input id="a_pp_1" inputmode="decimal" value="${esc(a && a.preyPct ? a.preyPct[1] : "")}"></label></div><div class="hint">Prey size is a share of body weight (snakes). Blank uses 10–15% growing, 5–7% adult.</div><div class="sect" role="heading" aria-level="2">Gear <span class="muted small">(Optional)</span></div>${[0, 1, 2].map((i) => { const g = ((a && a.gear) || [])[i] || {}; return `<div class="row2"><label>Item ${i + 1}<input id="a_gear${i}" value="${esc(g.name || "")}" autocomplete="off" maxlength="60" placeholder="${i === 0 ? "UVB Bulb" : ""}"></label><label>Replace Every (Days)<input id="a_gevery${i}" aria-label="Item ${i + 1}: Replace Every (Days)" inputmode="numeric" value="${esc(g.every || "")}"></label></div>`; }).join("")}<div class="sect" role="heading" aria-level="2">Quarantine <span class="muted small">(Optional)</span></div><div class="row2"><label>Since<input id="a_qsince" type="date" value="${v("qSince")}" max="${td}"></label><label>For (Days)<input id="a_qdays" inputmode="numeric" value="${v("qDays")}" placeholder="60"></label></div><div class="hint">60 to 90 days is usual. Feed and clean animals in quarantine last.</div><label>Notes <span class="opt">(Optional)</span><textarea id="a_notes" maxlength="2000">${v("notes")}</textarea></label></details>` + (a ? "" : `<div style="text-align:center;margin-top:8px"><button type="button" class="link" data-act="saveadd">➕ Add And Start Another</button></div>`) + acts(a ? "Save Changes" : "Add Animal").replace('class="acts"', 'class="acts stick"');
    }
    if (s.kind === "money") {
      const sale = s.sale;
      return sh(sale ? "Log A Sale" : "Log A Purchase") + `<label>What<input id="m_what" autocomplete="off" maxlength="120" autofocus value="${esc(s.what || "")}"></label><div class="row2"><label>${sale ? "Price $" : "Cost $"}<input id="m_price" inputmode="decimal" value="${esc(s.price != null ? s.price : "")}"></label><label>How Many <span class="opt">(Optional)</span><input id="m_count" inputmode="numeric"></label></div>${sale ? `<div class="row2"><label>Buyer <span class="opt">(Optional)</span><input id="m_buyer" autocomplete="off" maxlength="80"></label><label>Fees $ <span class="opt">(Optional)</span><input id="m_fee" inputmode="decimal"></label></div>` : ""}<label>Category</label><div class="pick" role="group">${(sale ? ["Animal", "Feeders", "Supplies", "Other"] : ["Supplies", "Food", "Enclosure", "Heat / Light", "Vet", "Animal", "Other"]).map((c, i) => `<button type="button" data-act="pickc" data-v="${esc(c)}" aria-pressed="${i === 0}">${esc(c)}</button>`).join("")}</div><label>For <span class="opt">(Optional)</span><select id="m_animal">${animalOpts(s.animalId || "", "General")}</select></label>${sale ? `<div id="m_archwrap">${archBox(s.animalId)}</div>` : ""}<div class="row2"><label>Date<input id="m_date" type="date" value="${td}" max="${td}"></label><div></div></div>${sale ? shipHtml(null, "m") : ""}<label>Note <span class="opt">(Optional)</span><textarea id="m_note" maxlength="500"></textarea></label>` + acts("Save");
    }
    // 📷 Add A Photo (test1322): the camera or the photo picker, then the same shrink / save either way
    if (s.kind === "lapse") {
      const live = overLive(), k = live.filter((a) => s.keep.has(a.id)).length, L0 = Gate.limit;
      return sh(`Pick The ${L0} To Keep Active`) + `<p>${esc(CFG.proName)} is off now (a trial or a subscription ended), and ${esc(CFG.appName)} Free keeps <b>${L0} active animals</b>. You have ${live.length}.</p><p class="small">Pick the ${L0} to keep active. The rest go to Archived Animals with all their history: nothing is deleted, and ${esc(CFG.proName)} brings them all back in one tap.</p><p class="small" id="lapsen" aria-live="polite"><b>${k} Of ${L0} Picked</b></p><div class="list impick">${live.map((a) => `<label class="chk"><input type="checkbox" data-lapsepick="${esc(a.id)}" ${s.keep.has(a.id) ? "checked" : ""} ${!s.keep.has(a.id) && k >= L0 ? "disabled" : ""}>${esc(a.name)}${a.species ? ` <span class="muted small">${esc(a.species)}</span>` : ""}</label>`).join("")}</div><div class="acts"><button type="button" class="k-btn sec btn" data-act="lapsepro">⭐ See ${esc(CFG.proName)}</button><button type="button" class="k-btn pri btn acc" data-act="lapsekeep">Keep These ${k} Active</button></div><p class="muted small">Not now? It asks again the next time ${esc(CFG.appName)} starts.</p>`;
    }
    if (s.kind === "photosrc") return sh("Add A Photo") + `<button type="button" class="k-btn sec btn wide" data-act="phcam" autofocus>📷 Take Photo</button><button type="button" class="k-btn sec btn wide" data-act="phlib">🖼️ Choose From Photos</button><div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Cancel</button></div>`;
    if (s.kind === "fzitem") {
      const f = s.id ? model.allFreezer.find((x) => x.id === s.id) : null;
      return sh(f ? `Edit ${f.name}` : "Add A Feeder Size") + `<label>Name<input id="z_name" value="${esc(f ? f.name : "")}" autocomplete="off" maxlength="60" placeholder="Small Rats" ${f ? "" : "autofocus"}></label><div class="row2"><label>Warn At <span class="opt">(Optional)</span><input id="z_low" inputmode="numeric" value="${esc(f && f.low != null ? f.low : "")}"></label>${f ? "<div></div>" : `<label>How Many Now <span class="opt">(Optional)</span><input id="z_qty" inputmode="numeric"></label>`}</div><div class="row2"><label>Each Weighs (g) <span class="opt">(Optional)</span><input id="z_grams" inputmode="decimal" value="${esc(f && f.grams ? f.grams : "")}"></label><div></div></div><div class="hint">A warning shows when the count reaches this, or when less than two weeks are left (five for mail order).</div><div class="row2"><label>Bought From <span class="opt">(Optional)</span><select id="z_src">${[["", "Not Set"], ["shop", "🏪 A Shop"], ["order", "📦 Mail Order"]].concat(f && f.source && !["shop", "order"].includes(f.source) ? [[f.source, `${f.source} (As Saved)`]] : []).map(([v, t]) => `<option value="${esc(v)}" ${(f && f.source ? f.source : "") === v ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label><label>Shop Or Seller <span class="opt">(Optional)</span><input id="z_vendor" value="${esc(f && f.vendor ? f.vendor : "")}" autocomplete="off" maxlength="60"></label></div><div class="row2"><label>Bag Size <span class="opt">(Mail Order)</span><input id="z_bag" inputmode="numeric" value="${esc(f && f.bag != null && f.bag !== "" ? f.bag : "")}"></label><div></div></div><div class="hint">What To Buy on the Freezer screen lists shop sizes for a Shop Run, and mail-order sizes to order (or bridge from the shop) before they run out.</div>${f ? `<label class="check"><input type="checkbox" id="z_unused" ${f.unused ? "checked" : ""}> No Longer Used (Hide It)</label>` : ""}` + acts(f ? "Save Changes" : "Add Size");
    }
    if (s.kind === "fzbuy" || s.kind === "fzcount") {
      const f = model.freezer.find((x) => x.id === s.id); if (!f) return sh("Freezer") + `<p class="muted">This size is gone.</p>`;
      return sh(s.kind === "fzbuy" ? `Bought ${f.name}` : `Recount ${f.name}`) + `<div class="row2"><label>${s.kind === "fzbuy" ? "How Many" : "How Many Are In The Freezer"}<input id="z_qty" inputmode="numeric" autofocus${s.kind === "fzbuy" && s.qty > 0 ? ` value="${esc(s.qty)}"` : ""}></label>${s.kind === "fzbuy" ? `<label>Total Paid $ <span class="opt">(Optional)</span><input id="z_price" inputmode="decimal"></label>` : "<div></div>"}</div><div class="hint">Now: ${esc(f.count)}</div><div class="row2"><label>Date<input id="z_date" type="date" value="${today()}" max="${today()}"></label><div></div></div>` + acts("Save");
    }
    // what Pro adds (one place for the three versions of the sheet). Cloud Backup only where the phone has it (Android)
    const proPitch = () => `<p>Free keeps up to <b>${Gate.limit} active animals</b> with feeding, care, breeding and the weekly Automatic Backup. ${esc(CFG.proName)} removes the limit and adds:</p><ul class="proadds"><li>🧬 <b>Genetics Calculator</b>: every possible baby of a ball python or leopard gecko pairing, with its odds and hets</li>${CB ? `<li>☁️ <b>Cloud Backup</b>: every night and after changes, to Google Drive or a folder you choose. Restoring is free.</li>` : ""}<li>📡 <b>Govee Sensors</b>: live temperature and humidity on an animal's page from a Govee thermo-hygrometer, over Bluetooth (no hub) or Govee Cloud</li><li>♾️ <b>No Animal Limit</b></li></ul>`;
    // why the Pro sheet opened (D5): at the free limit, the count and what to do about it
    const proWhy = (s) => { const n = model.active.filter((a) => !a.sample).length; if (!Gate.isPro() && s.why === "samples") { const k = model.active.filter((a) => a.sample).length; return `<p class="warn" id="prowhy">Samples Not Kept: keeping the ${k} samples would make ${n + k} active animals, and ${esc(CFG.appName)} Free keeps ${Gate.limit}. Remove the samples, or get ${esc(CFG.proName)} for no limit.</p>`; } if (!Gate.isPro() && (s.why === "genetics" || s.why === "cloud" || s.why === "govee")) return `<p class="warn" id="prowhy">${s.why === "genetics" ? "The Genetics Calculator" : s.why === "govee" ? "Govee Sensors" : "Cloud Backup"} comes with ${esc(CFG.proName)}.</p>`; return s.why && !Gate.isPro() && n >= Gate.limit ? `<p class="warn" id="prowhy">You have ${n} active animals, and ${esc(CFG.appName)} Free keeps ${Gate.limit}. Archive one to ${s.why === "back" ? "bring this one back" : s.why === "hatch" ? "make room for hatchlings" : "add another"}, or get ${esc(CFG.proName)} for no limit.</p>` : ""; };
    // (once Pro: the animals an import parked at the free limit come back in one tap, on every version of the sheet)
    const proBack = () => { const n = Gate.isPro() ? model.archived.filter((a) => a.archivedWhy === "limit").length : 0; return n ? `<button type="button" class="k-btn pri btn wide acc" data-act="bringall">♻️ Bring Back All ${n}</button><p class="muted small">${esc(IM() ? IM().plural(n, "animal") : n)} an import or a restore kept in Archived at the free limit.</p>` : ""; };
    if (s.kind === "pro" && billing) {
      const st = billing.state, pr = st.prices || {}, save = billing.savings(), ios = build.store === "ios", store = ios ? "the App Store" : "Google Play";
      const plan = (k, t, sub) => pr[k] ? `<button type="button" class="k-btn sec btn wide ${k === "yearly" ? "acc" : ""}" data-act="probuy" data-v="${k}" ${st.busy ? "disabled" : ""}>${t}: ${esc(pr[k].price)}${sub ? ` ${sub}` : ""}${k === "yearly" && pr[k].trial ? " · 7 Days Free" : ""}${k === "yearly" && save ? ` · Save ${save}%` : ""}</button>` : "";
      // what was bought: the plan, its renewal or end date when the store gives one, Upgrade To Lifetime for a subscriber, and
      // the store's subscription page (as Siphon's More → Siphon Pro; s-fishroom found only a thank-you line there)
      const sub = !st.owned ? st.sub : null, day = (iso) => { const d = iso ? new Date(/^\d+$/.test(String(iso)) ? +iso : iso) : null; return d && !isNaN(d) ? d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : ""; };
      // (Lifetime bought while a subscription still runs: it keeps renewing until cancelled, so it's said, as Siphon: Duet E9 #5)
      const planLine = st.owned ? `Your Plan: Lifetime. Yours to keep, no renewal.${st.sub && !st.sub.willCancel ? ` You also have a subscription: cancel it with Manage Subscription so ${store} doesn't charge you again.` : ""}` : sub ? `Your Plan: ${sub.plan === "yearly" ? "Yearly" : sub.plan === "monthly" ? "Monthly" : "Subscription"}${sub.grace ? `. ${ios ? "The App Store" : "Google Play"} couldn't take the last payment: update it to keep ${CFG.proName}.` : sub.willCancel ? (day(sub.renews) ? `. Ends on ${day(sub.renews)}: it won't renew.` : ". It won't renew.") : day(sub.renews) ? `. Renews on ${day(sub.renews)}.` : `. Renews automatically until you cancel in ${store}.`}` : "";
      const plans = Gate.isPro() ? `<p class="ok"><b>⭐ ${esc(CFG.proName)} Is Unlocked. Thank You!</b></p>${proBack()}${planLine ? `<p class="muted small" id="proplan">${esc(planLine)}</p>` : ""}${sub && pr.lifetime ? `<button type="button" class="k-btn pri btn wide acc" data-act="probuy" data-v="lifetime" ${st.busy ? "disabled" : ""}>Upgrade To Lifetime: ${esc(pr.lifetime.price)}</button><p class="muted small">Buying Lifetime doesn't stop your subscription: cancel it with Manage Subscription afterwards.</p>` : ""}${st.sub ? `<button type="button" class="k-btn sec btn wide" data-act="promanage">Manage Subscription</button>` : ""}`
        : billing.pending ? `<p class="warn">⏳ Purchase pending: it unlocks as soon as ${store} confirms the payment.</p>`
        : Object.keys(pr).length ? plan("yearly", "Yearly", "/ Year") + plan("monthly", "Monthly", "/ Month") + plan("lifetime", "Lifetime", "Once") + `${pr.yearly && pr.yearly.trial ? `<p class="muted small" id="protrial">Free for 7 days, then ${esc(pr.yearly.price)} per year unless you cancel before the trial ends.</p>` : ""}<p class="muted small">${ios ? "Payment is charged to your Apple Account. Subscriptions renew until cancelled in your Apple Account settings: cancel at least 24 hours before the end of a period to avoid the next charge." : "Subscriptions renew until cancelled. Cancel anytime in Google Play: Subscriptions."}</p>`
        : `<p class="muted">${esc(st.priceErr || `Loading prices from ${store}…`)}</p>`;
      return sh(CFG.proName) + `${proPitch()}<p class="muted small">Archived animals don't count toward the limit.</p>${proWhy(s)}${plans}<div class="acts"><button type="button" class="k-btn sec btn" data-act="close">${Gate.isPro() ? "Close" : "Not Now"}</button><button type="button" class="k-btn sec btn" data-act="prorestore">Restore Purchase</button></div>${!Gate.isPro() && billing.canRedeem ? `<button type="button" class="k-btn sec btn wide" data-act="proredeem">Redeem A Code</button>` : ""}<p class="prolinks small">${ios ? `<button type="button" class="link" data-act="proterms">Terms Of Use</button><span aria-hidden="true"> · </span>` : ""}<button type="button" class="link" data-act="proprivacy">Privacy Policy</button></p>`;
    }
    if (s.kind === "pro" && betaBuild()) return sh(CFG.proName) + `${proPitch()}<p class="ok"><b>⭐ ${esc(CFG.proName)} Is Unlocked For Every Tester. Thank You For Testing!</b></p>${proBack()}<div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Close</button></div>`;
    /*@test*/
    if (s.kind === "pro") {
      return sh(CFG.proName) + `${proPitch()}${proWhy(s)}<p class="muted small">Prices and purchase come with the store release. Archived animals don't count toward the limit.</p>${Gate.isPro() ? `<p class="ok"><b>✅ Unlocked On This Phone</b></p>${proBack()}` : ""}<div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Not Now</button>${build ? `<button type="button" class="k-btn pri btn acc" data-act="protest">${Gate.isPro() ? "Turn Off (Test Build)" : "Unlock (Test Build)"}</button>` : ""}</div>`;
    }
    /*@end-test*/
    if (s.kind === "pro") return sh(CFG.proName) + `<p class="muted">${esc(CFG.proName)} Isn't Available In This Version.</p><div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Close</button></div>`;
    if (s.kind === "supply") {
      const x = s.id ? model.supplies.find((y) => y.id === s.id) : null;
      return sh(x ? `Edit ${x.name}` : "Add A Supply") + `<label>Name<input id="u_name" value="${esc(x ? x.name : "")}" autocomplete="off" maxlength="80" placeholder="Calcium With D3" ${x ? "" : "autofocus"}></label><div class="row2"><label>Expires <span class="opt">(Optional)</span><input id="u_exp" type="date" value="${esc(x ? x.expires : "")}"></label><div></div></div>${x ? `<button type="button" class="k-btn sec btn wide ${ui.open === "delsup:" + x.id ? "arm" : "danger"}" data-act="delsup" data-id="${esc(x.id)}">${ui.open === "delsup:" + x.id ? "Tap Again To Remove" : "🗑️ Remove This Supply"}</button>` : ""}` + acts(x ? "Save Changes" : "Add Supply");
    }
    // ⋮ More Options on Animals: the room's tools one tap from the main list (Siphon's and Leaflitter's ⋮ hold theirs)
    if (s.kind === "mainmenu") {
      const K = W.APPKIT, row = (v, i, t, sub) => `<button type="button" class="k-row" data-act="menugo" data-v="${v}"><span class="k-row-av" aria-hidden="true">${i}</span><span class="k-row-main"><span class="k-row-t">${t}</span>${sub ? `<span class="k-row-sub">${esc(sub)}</span>` : ""}</span><span class="k-chev" aria-hidden="true">${K ? K.icon("chev", 20) : "›"}</span></button>`;
      return sh("More Options") + `<div class="k-group">${row("purchase", "🧾", "Log A Purchase", "Food, gear, supplies")}${row("sale", "💵", "Log A Sale", "An animal or anything else sold")}${row("batch:weight", "⚖️", "Done For All: Weigh", "A weight for each, on one sheet")}${row("batch:shed", "🌀", "Done For All: Shed", "Check each one that shed")}${row("more:freezer", "🧊", FD ? "Freezer & Feeders" : "Freezer", "")}${row("more:supplies", "🧴", "Supplies", "")}${BR ? row("more:breeding", "🥚", "Breeding", "") : ""}${row("more:guide", "📖", "Care Guide", "")}${row("more:archived", "🗃️", "Archived Animals", `${model.archived.length} Archived`)}${row("more:backup", "💾", "Backup & Restore", "")}</div>`;
    }
    if (s.kind === "search") {
      return sh("Search") + `<label class="vh" for="q_text">Search</label><input id="q_text" type="search" placeholder="Search" autocomplete="off" enterkeyhint="search" autofocus><div id="q_res" aria-live="polite"><p class="muted small">Animals, log entries, notes, prey, morphs, buyers.</p></div>`;
    }
    if (s.kind === "editlog") {
      const it = db.lists.log.find((x) => x.uid === s.uid); if (!it) return sh("Edit Entry") + `<p class="muted">This entry is gone.</p>`;
      const d = M.P(it.description), k = d.type, v = (x) => esc(x == null ? "" : x), an = model.byId[d.animalId];
      // (old text in a number box shows the number it reads as, "52g" → 52; text that can't be read shows as stored)
      const vn = (x) => v(typeof x === "string" && M.num(x) != null ? M.num(x) : x);
      let f = "";
      if (k === "feed" || k === "refuse") f = `<label>Result</label><div class="pick" role="group">${[["feed", "Fed"], ["refuse", "Refused"]].map(([t, n]) => `<button type="button" data-act="pickr" data-v="${t}" aria-pressed="${k === t}">${n}</button>`).join("")}</div><div class="row2"><label>Prey <span class="opt">(Optional)</span><input id="e_prey" value="${v(d.prey)}" autocomplete="off"></label><label>Prey Weight (g) <span class="opt">(Optional)</span><input id="e_preyg" inputmode="decimal" value="${vn(d.preyG)}"></label></div>`;
      if (k === "feed" || k === "refuse") f += `<div class="row2"><label>How Many <span class="opt">(Optional)</span><input id="e_cnt" inputmode="numeric" value="${vn(d.count)}"></label><div></div></div><label class="check"><input type="checkbox" id="e_dust" ${d.dusted ? "checked" : ""}> Dusted (Calcium / Vitamins)</label>`;
      if (k === "reading") f = `<label>Taken</label><div class="pick" role="group">${[["0", "Day"], ["1", "Night"]].map(([n, t]) => `<button type="button" data-act="pickn" data-v="${n}" aria-pressed="${(n === "1") === !!d.night}">${t}</button>`).join("")}</div><div class="row2"><label>Humidity (%) <span class="opt">(Optional)</span><input id="e_rh" inputmode="decimal" value="${vn(d.rh)}"></label><label>Temp (°F) <span class="opt">(Optional)</span><input id="e_tf" inputmode="decimal" value="${vn(d.tempF)}"></label></div>`;
      if (k === "weight") f = `<label>Weight (g)<input id="e_g" inputmode="decimal" value="${vn(d.grams)}"></label><label>Length (in) <span class="opt">(Optional)</span><input id="e_len" inputmode="decimal" value="${vn(d.lengthIn)}"></label>`;
      if (k === "shed") f = `<label>Shed</label><div class="pick" role="group">${M.QPICK.concat(d.quality && !M.QPICK.includes(d.quality) && M.QUALITY[d.quality] ? [d.quality] : []).map((q) => [q, M.QUALITY[q]]).map(([q, t]) => `<button type="button" data-act="pickq" data-v="${q}" aria-pressed="${(d.quality === "sections" ? "pieces" : d.quality || "clean") === q}">${t}</button>`).join("")}</div>`;
      if (["med", "pair", "expense", "sale"].includes(k)) f = `<label>${k === "med" ? "Medication" : k === "pair" ? "Paired With" : "What"}<input id="e_what" value="${v(d.what)}" autocomplete="off"></label>`;
      if (k === "med") f += `<label>Dose (mL) <span class="opt">(Optional)</span><input id="e_dose" inputmode="decimal" value="${vn(d.doseMl)}"></label>`;
      if (k === "clutch") f = `<label>Eggs<input id="e_count" inputmode="numeric" value="${vn(d.count)}"></label>`;
      if (k === "expense" || k === "sale") f += `<div class="row2"><label>${k === "sale" ? "Price $" : "Cost $"}<input id="e_price" inputmode="decimal" value="${vn(d.price)}"></label><label>How Many <span class="opt">(Optional)</span><input id="e_count" inputmode="numeric" value="${vn(d.count)}"></label></div>${k === "sale" ? `<div class="row2"><label>Buyer <span class="opt">(Optional)</span><input id="e_buyer" value="${v(d.buyer)}" autocomplete="off"></label><label>Fees $ <span class="opt">(Optional)</span><input id="e_fee" inputmode="decimal" value="${vn(d.fee)}"></label></div>${shipHtml(d.ship && typeof d.ship === "object" ? d.ship : null, "e")}` : ""}`;
      if (k === "freezer") f = `<div class="row2"><label>How Many<input id="e_qty" inputmode="numeric" value="${vn(d.qty)}"></label>${d.kind === "buy" ? `<label>Total Paid $ <span class="opt">(Optional)</span><input id="e_price" inputmode="decimal" value="${vn(d.price)}"></label>` : "<div></div>"}</div>`;
      const title = `Edit ${an ? an.name + " · " : ""}${k === "freezer" ? `Freezer · ${fzName(d.item)}` : M.LABEL[k] || "Entry"}`;
      return sh(title) + f + `<div class="row2"><label>Date<input id="e_date" type="date" value="${v(M.readDate(d.date) || d.date)}" max="${td}"></label><div></div></div><label>Note <span class="opt">(Optional)</span><textarea id="e_note" maxlength="500">${v(d.note)}</textarea></label>` + acts("Save Changes");
    }
    if (s.kind === "guide") {
      const e = G() && G().byId(s.id); if (!e) return sh("Care Guide") + `<p class="muted">This species isn't in the guide.</p>`;
      return sh(e.n) + `<p class="muted"><i>${esc(e.sci)}</i>${e.syn && e.syn.length ? ` · Also: ${esc(e.syn.join(", "))}` : ""}</p>${estHtml(e)}<div class="chips gacts"><button type="button" class="qb" data-act="gapply" data-id="${esc(e.id)}">🌡️ Use These Settings</button><button type="button" class="qb" data-act="gcompare" data-id="${esc(e.id)}">⚖️ Compare</button>${e.own && OWN ? `<button type="button" class="qb" data-act="ownedit" data-id="${esc(e.id)}">✏️ Edit</button>${OWN.address() ? `<button type="button" class="qb" data-act="ownsugid" data-id="${esc(e.id)}">✉️ Suggest It To Us</button>` : ""}` : ""}</div>${guideCardHtml(e)}${shareHtml(e)}<p class="muted small">General keeping ranges, not veterinary advice. Watch your own animal and adjust.</p><div class="acts"><button type="button" class="k-btn pri btn acc" data-act="close">Done</button></div>`;
    }
    if (s.kind === "gcompare") {
      const g = G(), e = g && g.byId(s.id); if (!e) return sh("Compare") + `<p class="muted">This species isn't in the guide.</p>`;
      const o = s.other && g.byId(s.other);
      const back = `<button type="button" class="k-btn sec btn" data-act="gshow" data-id="${esc(e.id)}">‹ ${esc(e.n)}</button>`;
      if (!o) return sh(`Compare ${e.n} With…`) + `<label class="vh" for="gc_q">Search</label><input id="gc_q" type="search" value="${esc(s.q || "")}" placeholder="Search A Species" autocomplete="off"><p class="muted small">${String(s.q || "").trim() ? "" : `Showing other ${esc(e.g.toLowerCase())} species first. Type to search all ${g.data().length}.`}</p><div id="gc_res">${compareList(e, s.q)}</div><div class="acts">${back}</div>`;
      return sh(`${e.n} Vs ${o.n}`) + compareHtml(e, o) + `<p class="muted small">Guide ranges for each species. Never house two species together because their ranges overlap.</p><div class="acts">${back}<button type="button" class="k-btn sec btn" data-act="gcmpre" data-id="${esc(e.id)}">Pick Another</button><button type="button" class="k-btn pri btn acc" data-act="close">Done</button></div>`;
    }
    if (s.kind === "gapply") {
      const g = G(), e = g && g.byId(s.id); if (!e) return sh("Use These Settings") + `<p class="muted">This species isn't in the guide.</p>`;
      const back = `<button type="button" class="k-btn sec btn" data-act="gshow" data-id="${esc(e.id)}">‹ ${esc(e.n)}</button>`;
      const a = s.animal && model.byId[s.animal];
      if (!a) {
        const c = applyCandidates(e), btn = (x) => `<button type="button" class="grow" data-act="gapick" data-id="${esc(x.id)}"><b>${esc(x.name)}</b><span class="muted small">${esc([x.species, x.stage && M.STAGE[x.stage]].filter(Boolean).join(" · ") || "No Species Set")}</span></button>`;
        if (!c.linked.length && !c.same.length) return sh("Use These Settings") + `<p>No active ${esc(String(((M.GROUPS.find((x) => x[0] === M.groupOf({ group: e.g })) || [])[1]) || "animals").toLowerCase())} to use the ${esc(e.n)} guide on yet. Add one first, or pick this species when you add it.</p><div class="acts">${back}<button type="button" class="k-btn pri btn acc" data-act="addanimal">➕ Add An Animal</button></div>`;
        return sh("Use These Settings") + `<p class="muted small">Pick the animal that should get the ${esc(e.n)} guide's temperatures, humidity and feeding. You see every change before it's saved.</p>${c.linked.length ? `<h3 class="gsh">Linked To ${esc(e.n)}</h3><div class="list">${c.linked.map(btn).join("")}</div>` : ""}${c.same.length ? `<h3 class="gsh">Other ${esc(((M.GROUPS.find((x) => x[0] === M.groupOf({ group: e.g })) || [])[1]) || "Animals")}</h3><div class="list">${c.same.map(btn).join("")}</div>` : ""}<div class="acts">${back}</div>`;
      }
      const p = applyPlan(a, e);
      const rows = p.rows.map((r) => `<div class="cmp-row${r.same ? "" : " diff"}"><div class="cmp-l"><b>${esc(r.label)}</b> <span class="cmp-mark">${r.same ? "= Already Set" : "→ Changes"}</span></div><div class="cmp-v"><div><span class="muted small">Now</span><span>${esc(r.cur)}</span></div><div><span class="muted small">From The Guide</span><span>${esc(r.nw)}</span></div></div></div>`).join("");
      const note = `<p class="muted small">${p.stageSet ? `Feeding is for ${esc(a.name)}'s life stage (${esc(M.STAGE[p.stage])}).` : `${esc(a.name)} has no life stage set, so feeding uses the adult guide.`}${a.feedMode !== "schedule" ? " Feeding isn't on a schedule for this animal, so it stays as it is." : ""} Everything else on ${esc(a.name)} stays as it is.</p>`;
      if (!p.rows.length) return sh(`${a.name}: Use These Settings`) + `<p>The ${esc(e.n)} guide has no settings this animal can use.</p><div class="acts">${back}</div>`;
      if (!p.any) return sh(`${a.name}: Use These Settings`) + `<div class="cmp">${rows}</div><p>${esc(a.name)} already has these settings.</p><div class="acts">${back}<button type="button" class="k-btn pri btn acc" data-act="close">Done</button></div>`;
      return sh(`${a.name}: Use These Settings`) + `<div class="cmp">${rows}</div>${note}` + acts("Use These Settings");
    }
    if (s.kind === "phview") {
      const a = model.byId[s.id], t = tl[s.id] || [], i = t.findIndex((e) => e.at === s.at), e = t[i];
      if (!a || !e) return sh("Photo") + `<p class="muted">This photo is gone.</p><div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Close</button></div>`;
      const age = PT.animalAge(a, e.at);
      return sh(`${a.name} · ${i + 1} Of ${t.length}`) + `<div class="pview" id="pview">${`<img src="${e.data}" alt="${esc(photoAlt(a, e))}">`}</div><div class="pnav"><button type="button" class="qb" data-act="phstep" data-v="-1" aria-label="Newer Photo" ${i <= 0 ? "disabled" : ""}>‹</button><div class="pmeta"><b>${esc(PT.dateText(e.at))}</b>${e.cover ? ` <span class="pcov">⭐ Cover</span>` : ""}${age ? `<div class="small muted">${esc(age)}</div>` : ""}${e.cap ? `<div class="pcap">${esc(e.cap)}</div>` : ""}</div><button type="button" class="qb" data-act="phstep" data-v="1" aria-label="Older Photo" ${i >= t.length - 1 ? "disabled" : ""}>›</button></div><div class="acts">${e.cover ? `<button type="button" class="k-btn sec btn" disabled>⭐ Cover Photo</button>` : `<button type="button" class="k-btn sec btn" data-act="phcover">⭐ Set As Cover</button>`}<button type="button" class="k-btn sec btn" data-act="phcap">✏️ Edit Caption</button><button type="button" class="k-btn sec btn ${s.arm ? "arm" : "danger"}" data-act="phdel">${s.arm ? "Tap Again To Delete" : "🗑️ Delete"}</button></div>`;
    }
    if (s.kind === "phcap") {
      const e = (tl[s.id] || []).find((x) => x.at === s.at);
      return sh("Edit Caption") + `<label>Caption <span class="opt">(Optional, Up To ${PT.CAP_MAX} Characters)</span><textarea id="p_cap" maxlength="${PT.CAP_MAX}" autofocus>${esc(e ? e.cap : "")}</textarea></label><p class="hint small">${esc(e ? `Photo from ${PT.dateText(e.at)}.` : "")}</p>` + acts("Save Caption");
    }
    if (s.kind === "phcmp") {
      const a = model.byId[s.id], t = tl[s.id] || [], pr = PT.pair(t, s.a, s.b);
      if (!a || !pr) return sh("Before & After") + `<p class="muted">Add at least two photos to compare.</p><div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Close</button></div>`;
      const row = (w, label, cur) => `<div class="sect" role="heading" aria-level="3">${label}</div><div class="thumbs" role="group" aria-label="${label}">${t.map((e) => `<button type="button" data-act="phpick" data-w="${w}" data-at="${e.at}" aria-pressed="${e.at === cur}" aria-label="${esc(`${label}: ${PT.dateText(e.at)}`)}">${thumb(e)}</button>`).join("")}</div>`;
      const cell = (e, label) => { const age = PT.animalAge(a, e.at); return `<div class="bacell"><div class="balab">${label}</div>${thumb(e, photoAlt(a, e))}<div class="pd">${esc(PT.dateText(e.at))}</div>${age ? `<div class="small muted">${esc(age)}</div>` : ""}</div>`; };
      return sh("Before & After") + `<div class="ba">${cell(pr[0], "Before")}${cell(pr[1], "After")}</div><div class="apart">${esc(PT.apartText(pr[0].at, pr[1].at))}</div>${row("a", "Before", pr[0].at)}${row("b", "After", pr[1].at)}<div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Close</button><button type="button" class="k-btn pri btn acc" data-act="phshare">📤 Share</button></div>`;
    }
    if (s.kind === "restore") {
      return sh("Restore This Backup?") + `${s.auto ? `<p class="small muted">The automatic backup from ${esc(s.auto)}.</p>` : s.cloud ? `<p class="small muted">${esc(s.cloud)}</p>` : ""}<p>${esc(s.info.counts.animals)} ${s.info.counts.animals === 1 ? "Animal" : "Animals"}, ${esc(s.info.counts.log)} Log Entries, ${esc(s.info.counts.freezer)} Feeder Sizes${s.info.counts.photos ? `, ${esc(s.info.counts.photos)} ${s.info.counts.photos === 1 ? "Photo" : "Photos"}` : ""}.</p>${s.info.counts.dupes ? `<p class="small warn">${esc(s.info.counts.dupes)} ${s.info.counts.dupes === 1 ? "Record Has" : "Records Have"} The Same ID As Another And ${s.info.counts.dupes === 1 ? "Is" : "Are"} Left Out${(s.info.counts.dupNames || []).length ? `: ${esc(s.info.counts.dupNames.slice(0, 5).join(", "))}` : ""}</p>` : ""}${s.info.counts.undated ? `<p class="small muted">${esc(s.info.counts.undated)} ${s.info.counts.undated === 1 ? "Entry Has A Date" : "Entries Have Dates"} That Can't Be Read: Kept As Typed, Shown As No Date</p>` : ""}<p class="warn">Everything on this phone now is replaced.${(() => { const g = restoreLoss(s); return g ? ` ${esc(g)}` : ""; })()}</p>${(() => { const n = overLimit(s.info.lists); return n ? `<p class="small warn">${esc(CFG.appName)} Free keeps ${Gate.limit} active animals: ${n} of these ${n === 1 ? "goes" : "go"} to Archived Animals with ${n === 1 ? "its" : "their"} history. ${esc(CFG.proName)} brings them back.</p>` : ""; })()}` + acts("Restore");
    }
    return sh("");
  }
  const val = (id) => { const e = $(id); return e ? String(e.value || "").trim() : ""; };
  const pressed = (act) => { const b = $("sheethost").querySelector(`[data-act="${act}"][aria-pressed="true"]`); return b ? b.dataset.v : ""; };
  // (a box inside a closed form section, Basics / Feeding / More Details, opens that section first so the focus lands on
  // a box the keeper can see, R11 #12)
  const openTo = (el) => { for (let d = el && el.closest("details"); d; d = d.parentElement && d.parentElement.closest("details")) if (!d.open) { d.open = true; if (d.dataset.ksec && ui.fsec) ui.fsec[d.dataset.ksec] = true; } };
  // (E4 #11: a weight 5× the animal's last one, or under a fifth of it, is asked about once, as Money asks about a fee
  // bigger than the price: 450 g typed for a 37 g gecko. Save again with the same number keeps it)
  const oddWeight = (s, a, g) => {
    const last = a && a.lastW ? a.lastW.g : null; if (!last || !(g >= last * 5 || g <= last / 5)) return null;
    const key = `${a.id}|${g}`; s.wOk = s.wOk || []; if (s.wOk.includes(key)) return null; s.wOk.push(key);
    const r = g / last, how = r >= 1 ? `${r >= 10 ? Math.round(r) : +r.toFixed(1)}× ${a.name}'s Last Weight` : `Under A Fifth Of ${a.name}'s Last Weight`;
    return `${M.fmtG(g)} g Is ${how} (${M.fmtG(last)} g): Tap Save Again To Keep It`;
  };
  const sheetErr = (msg, focusId) => { const e = $("sherr"); e.textContent = `⚠️ ${msg}`; e.classList.remove("hidden"); if (focusId && $(focusId)) { openTo($(focusId)); $(focusId).focus(); } return false; };
  // number boxes (D9, Stephen 26 Dec 2026: the same rule in every app): a comma followed by exactly three digits is a
  // thousands separator ("1,250" = 1250, "1,250.50" = 1250.5); any other comma is refused ("Use A Period For Decimals
  // (3.5)"), never read as a bigger number. Hex ("0x10"), exponents ("1e3"), "1 5" and words are refused. A $ in front is
  // fine. Every refusal names the box and the fix (the range, or Can't Be Negative).
  const BOX_NUM = /^[-+]?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d*)?|\.\d+)$/;
  const fmtN = (n) => Number(n).toLocaleString("en-US", { maximumFractionDigits: 3 });
  const readBox = (raw) => {
    const s = String(raw == null ? "" : raw).trim().replace(/^\$\s*/, "").replace(/^([-+])\s*\$\s*/, "$1");
    if (BOX_NUM.test(s)) return { n: +s.replace(/,/g, "") };
    // a fraction ("1/2", "1 1/2" mL): its value, to 4 decimals (as Siphon's and Leaflitter's boxes; test5935)
    const fr = /^(?:(\d+)[\s-]+)?(\d+)\s*\/\s*(\d+)$/.exec(s); if (fr && +fr[3] > 0) return { n: Math.round(((+fr[1] || 0) + +fr[2] / +fr[3]) * 10000) / 10000 };
    if (/\d\s*,\s*\d/.test(s) && /^[-+]?[\d.,\s]+$/.test(s)) return { comma: true };
    return { n: NaN };
  };
  const numIn = (id, label, { min = 0, max = 1e6, int = false, req = false } = {}) => {
    const raw = val(id);
    if (!raw) return req ? { err: `${label}: Enter A Number` } : { v: null };
    const r = readBox(raw);
    if (r.comma) return { err: `${label}: Use A Period For Decimals (3.5)` };
    const n = r.n, what = int ? "A Whole Number" : "A Number";
    if (!isFinite(n)) return { err: `${label}: Enter ${what}` };
    if (n < 0 && min >= 0 && max >= 1e5) return { err: `${label}: Can't Be Negative` };
    const range = min > -1e5 && max < 1e7 ? ` From ${fmtN(min)} To ${fmtN(max)}` : "";
    if ((int && n !== Math.trunc(n)) || n < min || n > max) return { err: `${label}: Enter ${what}${range}` };
    return { v: n };
  };
  const numIn0 = (...a) => numIn(...a);
  const dateIn = (id) => { const d = val(id) || today(); if (!M.realDate(d) || d < "1990-01-01") return { err: "Date: Pick A Real Date" }; if (d > today()) return { err: "Date: Can't Be In The Future" }; return { v: d }; };
  // search: case and accents ignored, every word must match somewhere in the record
  const fold = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  // a freezer size by name, ignoring case and a plural "s" ("Rat Pups" is "Rat Pup"; corktrust #7)
  const oneName = (t) => fold(t).trim().replace(/\s+/g, " ").replace(/([^s])s$/, "$1");
  const fzNamed = (n) => { const k = oneName(n); return k ? model.freezer.find((f) => oneName(f.name) === k) || null : null; };
  function searchResults(q) {
    const words = fold(q).split(/\s+/).filter(Boolean); if (!words.length) return null;
    const hit = (hay) => { const h = fold(hay); return words.every((w) => h.includes(w)); };
    const animals = model.animals.filter((a) => hit([a.name, a.species, a.morph, a.hets, a.sex, a.prey, a.enclosure, a.source, a.notes, a.tempDay, a.tempNight, a.humidity, a.lineage, a.encType, a.encSize].map((x) => M.txt(x)).join(" ")));
    const logs = model.logs.filter((l) => hit([nameOf(l.d.animalId), kindLabel(l), entryText(l), l.d.note, l.d.what, l.d.prey, l.d.buyer, l.d.cat, l.d.date, M.pretty(l.d.date)].join(" "))).reverse();
    return { animals, logs };
  }
  function searchHtml(q) {
    const r = searchResults(q); if (!r) return `<p class="muted small">Animals, log entries, notes, prey, morphs, buyers.</p>`;
    if (!r.animals.length && !r.logs.length) return W.APPKIT ? W.APPKIT.empty({ pic: W.APPKIT.icon("search", 36), title: "No Matches", text: `Nothing Matches “${esc(q)}”. Try fewer words or another name.`, acts: `<button type="button" class="k-btn pri" data-act="srclear">Clear Search</button>`, tag: "div" }) : `<p class="muted">Nothing Matches “${esc(q)}”</p>`;
    const as = r.animals.map((a) => `<div class="trow s-${a.archived ? "ok" : a.status}"><button type="button" class="tt" data-act="srani" data-id="${esc(a.id)}"><div class="tn">${esc(a.name)}${a.archived ? " (Archived)" : ""}</div><div class="tx">${esc([a.species, a.morph].filter(Boolean).join(" · ") || a.statusText)}</div></button></div>`).join("");
    const ls = r.logs.slice(0, 50).map((l) => `<div class="trow"><button type="button" class="tt" data-act="srlog" data-uid="${esc(l.uid)}"><div class="tn">${esc(M.pretty(l.d.date, model.today))} · ${l.d.animalId ? esc(nameOf(l.d.animalId)) + " · " : ""}${esc(kindLabel(l))}</div><div class="tx">${esc([entryText(l), l.d.note ? "📝 " + l.d.note : ""].filter(Boolean).join(" · "))}</div></button></div>`).join("");
    return `${as ? `<div class="sect" role="heading" aria-level="2">Animals (${r.animals.length})</div>${as}` : ""}${ls ? `<div class="sect" role="heading" aria-level="2">Log (${r.logs.length}${r.logs.length > 50 ? ", Newest 50 Shown" : ""})</div>${ls}` : ""}`;
  }
  // a new animal's type sets its defaults: an amphibian is fed Log Only with no weights (unless the keeper already chose)
  function typeDefaults(g) {
    const s = ui.sheet; if (!s || s.kind !== "animal") return;
    if (!s.id && !s.fedTouched) { const fb = $("sheethost").querySelector(`[data-act="pickf"][data-v="${g === "amphibian" ? "log" : "schedule"}"]`); if (fb) fb.parentNode.querySelectorAll("button").forEach((b) => { const on = b === fb; b.setAttribute("aria-pressed", on); }); }
    if (!s.id && !s.twTouched && $("a_tw")) $("a_tw").checked = g !== "amphibian";
    const box = $("a_tgts"); if (box && ![...box.querySelectorAll("input")].some((i) => i.value)) box.innerHTML = tgtRows(null, g);
  }
  function bindSheet() {
    const pv = $("pview");
    if (pv) { let x0 = null; pv.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true }); pv.addEventListener("touchend", (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) photoStep(dx < 0 ? 1 : -1); }); }
    $("sheethost").querySelectorAll("input, textarea, select").forEach((e) => e.addEventListener("input", () => { if (ui.sheet && e.id !== "q_text" && e.id !== "gc_q") ui.sheet.dirty = true; /* (a search box is no typing to lose) */ }));
    const tw = $("a_tw"); if (tw) tw.addEventListener("change", () => { if (ui.sheet) ui.sheet.twTouched = true; });
    if (ui.sheet && ui.sheet.kind === "job" && W.CareJobs) W.CareJobs.bindForm($("sheethost"), "jb"); // (Add A Job's Repeat)
    const sp = $("a_species"); if (sp) sp.addEventListener("change", () => { if (ui.sheet && !ui.sheet.id && !pressed("pickt")) typeDefaults(M.guessGroup(sp.value)); });
    // (a night target typed: Lights On / Off show, as they now matter)
    const lr = $("a_lights"); if (lr && lr.hidden) $("sheethost").addEventListener("input", (ev) => { const id = ev.target && ev.target.id; if (/^a_t_(tNight|rhNight)_/.test(id || "") && ev.target.value) { lr.hidden = false; const h = $("a_lightshint"); if (h) h.hidden = false; } });
    const q = $("q_text"); if (q) q.addEventListener("input", () => { ui.sheet.q = q.value; $("q_res").innerHTML = searchHtml(q.value); });
    const gq = $("gc_q"); if (gq) gq.addEventListener("input", () => { const e = G() && G().byId(ui.sheet.id); ui.sheet.q = gq.value; if (e) $("gc_res").innerHTML = compareList(e, gq.value); });
    const g = $("f_g"); if (g) g.addEventListener("input", () => { const n = readBox(g.value).n; $("f_oz").textContent = n > 0 ? `= ${M.g2oz(n)} oz` : ""; });
    const fzs = $("f_fz"), pb = $("f_pull"); if (fzs && pb) fzs.addEventListener("change", () => { pb.checked = !!fzs.value && fzs.value !== "__live"; });
    // competing inputs (D9): Prey Weight starts as the feeder's Each Weighs; picking another feeder brings that one's
    // weight in, unless the person typed their own (what's saved is always the number in the box)
    const pgb = $("f_preyg");
    if (fzs && pgb) { let auto = pgb.value; pgb.addEventListener("input", () => { auto = null; }); fzs.addEventListener("change", () => { if (auto === null || pgb.value !== auto) return; const f = model.freezer.find((x) => x.id === fzs.value); auto = f && f.grams ? M.fmtG(f.grams) : ""; pgb.value = auto; }); }
    // R6 #36: Prey follows the Feeder the same way (the feeder's name; the animal's usual prey for its own feeder,
    // None or Live), so the entry never names a food other than the one taken from the freezer
    const pnb = $("f_prey");
    if (fzs && pnb && $("f_preyg")) { const fz0 = fzs.value, p0 = pnb.value; let auto = p0; pnb.addEventListener("input", () => { auto = null; }); fzs.addEventListener("change", () => { if (auto === null || pnb.value !== auto) return; const f = fzs.value !== fz0 && model.freezer.find((x) => x.id === fzs.value); auto = f ? f.name : p0; pnb.value = auto; }); }
    // Feeds Every 0 is the old way to say Don't Track Feeding: the chip follows, so what's saved is what's shown
    const fdb = $("a_feed");
    if (fdb) fdb.addEventListener("input", () => { if (readBox(fdb.value).n !== 0) return; $("sheethost").querySelectorAll('[data-act="pickf"]').forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === "none"))); });
    const sp2 = $("a_species");
    if (sp2) {
      const upd = () => { if (G()) suggest(); else loadGuide().then(suggest).catch(() => { const b = $("a_sugg"); if (b) b.innerHTML = ""; }); };
      sp2.addEventListener("input", () => { const g = G(), e = g && val("a_guide") && g.byId(val("a_guide")); if (e && g.key(val("a_species")) !== g.key(e.n)) { $("a_guide").value = ""; unGuide(); } upd(); });
      sp2.addEventListener("focus", upd, { once: true });
      if (val("a_species") || !ui.sheet.id) upd();
    }
    const ma = $("m_animal"), mw = $("m_archwrap"); if (ma && mw) ma.addEventListener("change", () => { mw.innerHTML = archBox(ma.value); });
    // after Pro ended: which animals stay active (E9 #6; never more than Free keeps)
    $("sheethost").querySelectorAll("[data-lapsepick]").forEach((el) => el.addEventListener("change", () => {
      const t = ui.sheet; if (!t || t.kind !== "lapse") return;
      if (el.checked) { if (t.keep.size >= Gate.limit) { el.checked = false; toast(`⚠️ ${Gate.limit} Of ${Gate.limit} Picked: Uncheck One First`); return; } t.keep.add(el.dataset.lapsepick); } else t.keep.delete(el.dataset.lapsepick);
      const y = $("sheethost").querySelector(".sheet") ? $("sheethost").querySelector(".sheet").scrollTop : 0;
      openSheet("lapse", { keep: t.keep });
      const sh2 = $("sheethost").querySelector(".sheet"); if (sh2) sh2.scrollTop = y;
      const b = $("sheethost").querySelector(`[data-lapsepick="${String(el.dataset.lapsepick).replace(/["\\]/g, "\\$&")}"]`); if (b) b.focus({ preventScroll: true });
    }));
    // the free limit's picks: which new animals stay active (never more than there's room for)
    $("sheethost").querySelectorAll("[data-impick]").forEach((el) => el.addEventListener("change", () => {
      const t = ui.sheet; if (!t || t.kind !== "import") return;
      const keep = new Set(imKeep(t)), room = Gate.isPro() ? Infinity : Math.max(0, Gate.limit - model.active.filter((a) => !a.sample).length);
      if (el.checked) { if (keep.size >= room) { el.checked = false; toast(`⚠️ ${room} Of ${room} Free Picked: Uncheck One First`); return; } keep.add(el.dataset.impick); } else keep.delete(el.dataset.impick);
      const y = $("sheethost").querySelector(".sheet") ? $("sheethost").querySelector(".sheet").scrollTop : 0;
      openImport({ name: t.name, sheets: t.sheets, si: t.si, order: t.order, animalId: t.animalId, keep });
      const sh2 = $("sheethost").querySelector(".sheet"); if (sh2) sh2.scrollTop = y;
      toast(`✅ ${keep.size} Of ${room} Free Picked`);
    }));
    const ia = $("im_animal"); if (ia) ia.addEventListener("change", () => { const t = ui.sheet; if (t && t.kind === "import") openImport({ name: t.name, sheets: t.sheets, si: t.si, order: t.order, animalId: ia.value }); });
    const an = $("f_animal"); if (an) an.addEventListener("change", () => openSheet("log", { id: an.value, type: pressed("pickk") || "feed", date: val("f_date") }));
  }
  // the species was retyped after a guide pick: what the guide filled in (and nobody changed since) goes, and the Type
  // is guessed again from the new name, so a Leopard Gecko doesn't keep a Ball Python's schedule, targets and snake type
  function unGuide() {
    const s = ui.sheet; if (!s || s.kind !== "animal" || !s.gfill) return;
    const set = (k, v) => { const el = $(k); if (el) el.value = v; };
    for (const k of Object.keys(s.gfill)) if (String(val(k)) === String(s.gfill[k] == null ? "" : s.gfill[k])) set(k, k === "a_feed" ? "7" : "");
    for (const [k, v] of Object.entries(s.gtgt || {})) if (val(k) === v) set(k, "");
    if (s.gtype) {
      const ty = M.guessGroup(val("a_species")), tb = $("sheethost").querySelector(`[data-act="pickt"][data-v="${ty}"]`);
      $("sheethost").querySelectorAll('[data-act="pickt"]').forEach((x) => { const on = x === tb && ty !== "other"; x.setAttribute("aria-pressed", on); });
      typeDefaults(ty);
    }
    s.gfill = null; s.gtgt = null; s.gtype = null;
  }
  // a new animal's Species box starts with these from the guide: one tap fills the species and its care info
  const POPULAR = ["leopard-gecko", "ball-python", "crested-gecko", "bearded-dragon", "corn-snake", "blue-poison-dart-frog"];
  // under Species: "Is this the right species?", or a few to pick from
  function suggest() {
    const box = $("a_sugg"), g = G(); if (!box || !g) return;
    const q = val("a_species"), cur = val("a_guide") && g.byId(val("a_guide"));
    if (cur && g.key(q) === g.key(cur.n)) { box.innerHTML = `<div class="hint ok">📖 Using The ${esc(cur.n)} Care Guide</div>`; return; }
    if (q.length < 2) {
      const pop = ui.sheet && !ui.sheet.id && !val("a_guide") ? POPULAR.map((id) => g.byId(id)).filter(Boolean) : [];
      box.innerHTML = pop.length ? `<div class="chips"><span class="muted small">Popular:</span>${pop.map((e) => `<button type="button" class="chip" data-act="guse" data-id="${esc(e.id)}">${esc(e.n)}</button>`).join("")}</div>` : "";
      return;
    }
    const m = g.match(q), others = g.search(q, { limit: 5 }).filter((e) => !m || e.id !== m.entry.id).slice(0, m ? 3 : 4);
    box.innerHTML = (m ? `<div class="card"><div>Is This <b>${esc(m.entry.n)}</b> <i class="muted">(${esc(m.entry.sci)})</i>?</div><button type="button" class="k-btn pri btn acc" data-act="guse" data-id="${esc(m.entry.id)}">📖 Use Its Care Info</button></div>` : "")
      + (others.length ? `<div class="chips">${m ? `<span class="muted small">Or:</span>` : `<span class="muted small">Pick A Species:</span>`}${others.map((e) => `<button type="button" class="chip" data-act="guse" data-id="${esc(e.id)}">${esc(e.n)}</button>`).join("")}</div>` : "")
      // (not in the guide: add it as one of the keeper's own, or ask for it; under a near match, the same quietly)
      + (OWN && !(m && m.exact) ? (!m && !others.length ? `<div class="hint">Not in the guide yet.</div>${ownMissHtml(q, "animal")}` : ownMissHtml(q, "animal", true)) : "");
  }
  // fill the form from the guide (feeding for the life stage, prey size rule, targets); every box stays editable
  function useGuide(id, only, quiet) {
    const g = G(), e = g && g.byId(id); if (!e) return;
    let stage = pressed("pickst");
    if (!stage) { stage = "adult"; const b = $("sheethost").querySelector('[data-act="pickst"][data-v="adult"]'); if (b) b.parentNode.querySelectorAll("button").forEach((x) => { const on = x === b; x.setAttribute("aria-pressed", on); }); }
    const f = g.fill(e, stage), set = (k, v) => { const el = $(k); if (el) el.value = v == null ? "" : v; };
    // a Life Stage tap changes only the boxes still as the guide last filled them (or empty): typed values stay
    const last = (ui.sheet && ui.sheet.gfill) || null, mine = (k) => only === "stage" && last && val(k) !== "" && String(val(k)) !== String(last[k] == null ? "" : last[k]);
    const was = [val("a_feed"), val("a_pp_0"), val("a_pp_1")].join("|"), kept = mine("a_feed") || mine("a_pp_0") || mine("a_pp_1");
    if ($("a_feed") && val("a_feed") !== "0" && f.feedDays && !mine("a_feed")) set("a_feed", f.feedDays);
    if (!mine("a_pp_0") && !mine("a_pp_1")) { set("a_pp_0", f.preyPct ? f.preyPct[0] : ""); set("a_pp_1", f.preyPct ? f.preyPct[1] : ""); }
    if (ui.sheet) ui.sheet.gfill = { a_feed: f.feedDays, a_pp_0: f.preyPct ? f.preyPct[0] : "", a_pp_1: f.preyPct ? f.preyPct[1] : "" };
    if (only !== "stage") {
      set("a_species", e.n); set("a_guide", e.id);
      // the guide's group picks the Type (Gecko → Lizard, Frog → Amphibian…), with that type's defaults, before the targets go in
      const ty = M.groupOf({ group: e.g }), tb = $("sheethost").querySelector(`[data-act="pickt"][data-v="${ty}"]`);
      if (tb) { tb.parentNode.querySelectorAll("button").forEach((x) => { const on = x === tb; x.setAttribute("aria-pressed", on); }); typeDefaults(ty); }
      if (ui.sheet) ui.sheet.dirty = true;
      for (const k of ["tDay", "tNight", "bask", "water", "rhDay", "rhNight"]) { set(`a_t_${k}_0`, f.tgt[k] ? f.tgt[k][0] : ""); set(`a_t_${k}_1`, f.tgt[k] ? f.tgt[k][1] : ""); }
      if (ui.sheet) { ui.sheet.gtype = ty; ui.sheet.gtgt = {}; $("sheethost").querySelectorAll('[id^="a_t_"]').forEach((i) => { if (i.value) ui.sheet.gtgt[i.id] = i.value; }); }
      suggest();
      if (!quiet) toast(`📖 ${e.n} Care Info Filled In: Change Anything Before Saving`);
    } else if (kept) toast(`📖 ${M.STAGE[stage]}: Your Own Feeding And Prey Size Kept`);
    else if (was !== [val("a_feed"), val("a_pp_0"), val("a_pp_1")].join("|")) toast(`📖 ${M.STAGE[stage]} Feeding And Prey Size From The ${e.n} Guide`);
    else toast(`📖 ${M.STAGE[stage]}: Same Feeding As Before`);
  }
  function saveSheet() {
    const s = ui.sheet; if (!s) return;
    if (s.kind === "bulb") return saveBulb(s);
    if (s.kind === "job") return saveJob(s);
    if (s.kind === "brum") return saveBrum(s);
    if (s.kind === "forsale") return saveForSale(s);
    if (s.kind === "import") return saveImport(s);
    if (s.kind === "handover") return saveHandover(s);
    if (BR && BR.owns(s.kind)) return BR.save(s);
    if (GN && GN.owns(s.kind)) return GN.save(s);
    if (GV && GV.owns(s.kind)) return GV.save(s);
    if (FD && FD.owns(s.kind)) return FD.save(s);
    if (s.kind === "vetinfo") return saveVetInfo(s);
    if (s.kind === "phcap") { const cap = PT.cap(val("p_cap")); return photoEdit(s.id, () => db.setCaption(s.id, s.at, cap), cap ? "Caption Saved" : "Caption Removed", { view: s.at }); }
    if (s.kind === "log") {
      const a = model.byId[val("f_animal")]; if (!a) return sheetErr("Pick An Animal");
      const type = pressed("pickk") || "feed", dt = dateIn("f_date"); if (dt.err) return sheetErr(dt.err, "f_date");
      const x = { type, animal: a.name, date: dt.v, note: val("f_note") || undefined };
      let pull = null;
      if (type === "feed" || type === "refuse") {
        const fz = val("f_fz"), pg = numIn("f_preyg", "Prey Weight", { min: 0.01, max: 100000 }); if (pg.err) return sheetErr(pg.err, "f_preyg");
        if (fz === "__live") x.live = true; else if (fz) x.freezer_item = fz; else x.from_shop = true;
        if (val("f_prey")) x.prey = val("f_prey");
        if (pg.v != null) x.grams = pg.v;
        if (fz && fz !== "__live" && $("f_pull") && $("f_pull").checked) pull = fz;
        const pf = pull && model.freezer.find((f) => f.id === pull); if (pf && pf.count <= 0) { pull = null; x.__none = pf.name; }
        if ($("f_cnt")) { const c = numIn("f_cnt", "How Many", { min: 1, max: 100000, int: true }); if (c.err) return sheetErr(c.err, "f_cnt"); if (c.v != null) x.count = c.v; }
        // (a Prey box left as it was filled keeps the stored text as it is, never refused for its length: R10 #5)
        if (x.prey) { const pb = $("f_prey"); x.prey = pb && x.prey.length > 80 && pb.value === pb.defaultValue ? pb.defaultValue : M.titleCase(x.prey); }
        if ($("f_dust") && $("f_dust").checked) x.extra = { dusted: true };
        { const dk = type === "feed" ? pressed("pickdust") : ""; if (dk) x.extra = { dust: dk, dusted: dk !== "plain" }; }
      }
      if (type === "reading") {
        const rh = numIn("f_rh", "Humidity", { min: 0, max: 100 }); if (rh.err) return sheetErr(rh.err, "f_rh");
        const tf = numIn("f_tf", "Temp", { min: -40, max: 150 }); if (tf.err) return sheetErr(tf.err, "f_tf");
        if (rh.v == null && tf.v == null) return sheetErr("Enter The Humidity, The Temperature, Or Both", "f_rh");
        x.extra = { night: pressed("pickn") === "1" }; if (rh.v != null) x.extra.rh = rh.v; if (tf.v != null) x.extra.tempF = tf.v;
      }
      if (type === "weight") { const w = numIn("f_g", "Weight", { min: 0.01, max: 100000, req: true }); if (w.err) return sheetErr(w.err, "f_g"); { const odd = oddWeight(s, a, w.v); if (odd) return sheetErr(odd, "f_g"); } x.grams = w.v; const ln = numIn("f_len", "Length", { min: 0.1, max: 600 }); if (ln.err) return sheetErr(ln.err, "f_len"); if (ln.v != null) x.extra = { lengthIn: ln.v }; }
      if (type === "shed") x.quality = pressed("pickq") || "clean";
      if (type === "care") { const cs = M.careOf(a), c = cs.find((r) => r[0] === val("f_care")) || cs[0]; x.what = c[2]; x.extra = { care: c[0] }; }
      if (type === "med") { if (!val("f_what")) return sheetErr("Medication: Enter Its Name", "f_what"); x.what = val("f_what"); const d = numIn("f_dose", "Dose", { min: 0.001, max: 1000 }); if (d.err) return sheetErr(d.err, "f_dose"); const cd = numIn("f_days", "Course", { min: 1, max: 365, int: true }); if (cd.err) return sheetErr(cd.err, "f_days"); x.extra = {}; if (d.v != null) x.extra.doseMl = d.v; if (cd.v) x.extra.days = cd.v; }
      if (type === "vet") { const fe = pressed("pickfecal"); if (fe) { x.extra = { fecal: fe }; if (fe === "pos" && val("f_para")) x.extra.parasite = M.titleCase(val("f_para")); } }
      if (type === "pair") { if (!val("f_what")) return sheetErr("Paired With: Enter A Name", "f_what"); x.what = val("f_what"); }
      if (type === "clutch") { const c = numIn("f_count", "Eggs", { min: 0, max: 500, int: true, req: true }); if (c.err) return sheetErr(c.err, "f_count"); x.count = c.v; }
      const label = type === "reading" ? `${readingText({ rh: x.extra.rh != null ? x.extra.rh : null, tempF: x.extra.tempF != null ? x.extra.tempF : null, night: x.extra.night })}` : type === "weight" ? `Weighed ${M.fmtWeight(x.grams)}` : type === "care" ? x.what : type === "shed" ? `Shed: ${M.QUALITY[x.quality]}` : (M.LABEL[type] || KINDS.find((k) => k[0] === type)[1]) + (type === "feed" && x.extra && x.extra.dust && x.extra.dust !== "plain" ? ` · ${FD.dustName(x.extra.dust)}` : type === "vet" && x.extra && x.extra.fecal ? ` · Fecal: ${FECAL_T[x.extra.fecal]}` : "");
      const none = x.__none; delete x.__none;
      return run(() => {
        const r = logEntry(x); if (!r.ok) return { error: r.error };
        if (pull) { const r2 = logEntry({ type: "freezer", item: pull, kind: "pull", qty: 1, animal: a.name, date: dt.v }); if (!r2.ok) return { error: r2.error }; }
        // a backdated pull is counted on its own date: when the freezer had none then, nothing came off, and the toast says so (D5)
        let tookNone = "";
        if (pull) { const was = (model.freezer.find((f) => f.id === pull) || {}).count, now2 = (M.build(db.lists, { today: today(), settings: db.settings }).freezer.find((f) => f.id === pull) || {}).count; if (was != null && now2 === was) tookNone = fzName(pull); }
        if (tookNone) pull = null;
        // a weight saved on or after the arrival day checks off Weigh On Arrival (and deleting that entry unchecks it)
        const wk = type === "weight" ? arrivalWeighStep(a, dt.v, s.arr && a.id === s.id ? s.arr : "") : "";
        const st = wk ? arrivalMark(a, wk, true, { by: r.id, auto: !s.arr }) : null; if (st && st.error) return st;
        // (a checklist not started yet is checked quietly: it shows as done once started)
        // (a back-dated entry says its date: "Logged (Jan 11): Pancake Fed", corktrust #14)
        const on = dt.v && dt.v !== today() ? ` (${M.pretty(dt.v, today())})` : "";
        if (st && (s.arr || a.arrival.state === "open")) return { msg: `Logged${on}: ${a.name} ${label} · Checklist: ${st.t} Done` };
        // a reading outside the animal's day / night target is said as it's logged (as Siphon's water tests; test5931)
        if (type === "reading") {
          const tod = x.extra.night ? "Night" : "Day", rr = M.rangeOf(a.tgt, "rh" + tod), tr = M.rangeOf(a.tgt, "t" + tod), out = [];
          const kt = M.outOf(x.extra.tempF, tr, M.OUT_SLACK.t), kr = M.outOf(x.extra.rh, rr, M.OUT_SLACK.rh);
          if (kt) out.push(`${M.fmtG(x.extra.tempF)}°F (${tod} Target ${tr[0]}–${tr[1]}°F)`);
          if (kr) out.push(`${M.fmtG(x.extra.rh)}% Humidity (${tod} Target ${rr[0]}–${rr[1]}%)`);
          if (out.length) return { icon: "⚠️", msg: `Logged, Out Of Range: ${a.name} ${out.join(", ")}`, act: { label: "What To Do", fn: () => toast(`💡 ${M.OUT_TIP[kr ? "rh" + kr : "t" + kt]}`) } };
        }
        return { msg: `Logged${on}: ${a.name} ${label}${pull ? ` · ${fzName(pull)} Taken From The Freezer` : tookNone ? ` · No ${tookNone} Taken: The Freezer Had None On ${M.pretty(dt.v)}` : none ? ` · The Freezer Shows No ${none} Left: Recount Or Log A Purchase` : ""}` };
      });
    }
    if (s.kind === "gapply") {
      const g = G(), e = g && g.byId(s.id), a = s.animal && model.byId[s.animal];
      if (!e || !a) return sheetErr("Pick An Animal");
      const p = applyPlan(a, e); if (!p.any) { closeSheet(); toast(`✅ ${a.name} Already Has These Settings`); return; }
      // the same save path as Edit (ReptileLogic update, stamped), so sync and Undo match; Undo puts the old values back
      return run(() => { const plan = L.update(db.forLogic(), { animal: a.name, changes: p.changes }, stamp(), zone(now())); if (!plan.result.ok) return { error: plan.result.error }; if (plan.updates[0]) plan.updates[0].item = a.uid; db.apply(plan); return { msg: `${a.name}: Care Settings From The ${e.n} Guide` }; });
    }
    if (s.kind === "animal") {
      // (a Name left as shown keeps the stored name exactly, "rex" and an older long name too: only a typed name is
      // capitalized and checked, R9 #9)
      const a = s.id ? model.byId[s.id] : null, name = a && !changed("a_name") && a.name ? a.name : M.titleCase(tidyName(val("a_name")));
      if (!name) return sheetErr("Name: Give The Animal A Name", "a_name");
      const dup = model.animals.find((o) => tidyName(o.name).toLowerCase() === tidyName(name).toLowerCase() && (!a || o.id !== a.id));
      if (dup) return sheetErr(`Name: ${dup.name} Already Exists${dup.archived ? " (Archived)" : ""}`, "a_name");
      // Edit (D9 #5): a box the person didn't change keeps its stored value (old text included) and isn't checked again;
      // a save with nothing changed writes nothing
      const E = !!a, same = (...ids) => E && !changed(...ids);
      const RAW = E ? M.P((db.lists.animals.find((it) => it.uid === a.uid) || {}).description) : {};
      const nIn = (id, label, o) => { const r = numIn(id, label, o); return r.err && same(id) ? { v: null, keep: true } : r; };
      const fd = nIn("a_feed", "Feeds Every", { min: 0, max: 3650, int: true }); if (fd.err) return sheetErr(fd.err, "a_feed");
      const rawCare = RAW.care && typeof RAW.care === "object" && !Array.isArray(RAW.care) ? RAW.care : {};
      const care = E ? { ...rawCare } : {}, careNew = [];
      for (const [k, n] of M.CARE) {
        if (same(`a_care_${k}`)) continue;
        const c = numIn(`a_care_${k}`, n, { min: 0, max: 3650, int: true }); if (c.err) return sheetErr(c.err, `a_care_${k}`);
        if (c.v) { care[k] = c.v; careNew.push(k); } else delete care[k];
      }
      const ownIds = []; for (let i = 0; $(`a_own_n${i}`); i++) ownIds.push(`a_own_n${i}`, `a_own_e${i}`);
      const ownSame = same(...ownIds.concat(Object.keys(ui.sheet.init || {}).filter((k) => /^a_own_[ne]\d+$/.test(k))));
      const careOwn = [];
      if (!ownSame) {
        ((a && a.careOwn) || []).forEach((o) => { delete care[o.k]; });
        for (let i = 0; $(`a_own_n${i}`); i++) {
          const n = M.titleCase(val(`a_own_n${i}`)).slice(0, 40), e = nIn(`a_own_e${i}`, "Every", { min: 1, max: 3650, int: true }); if (e.err) return sheetErr(e.err, `a_own_e${i}`);
          // (a row left as shown keeps its stored row and schedule exactly: a lower-case name or Every text isn't rewritten, R9 sweep)
          if (same(`a_own_n${i}`, `a_own_e${i}`)) { const k0 = $(`a_own_n${i}`).dataset.k, r0 = (Array.isArray(RAW.careOwn) ? RAW.careOwn : []).find((o) => o && typeof o === "object" && o.k === k0 && typeof o.name === "string"); if (r0) { careOwn.push(r0); if (k0 in rawCare) care[k0] = rawCare[k0]; continue; } }
          if (!n && e.v == null) continue;
          if (!n) return sheetErr("Your Own Item: Give It A Name (Or Clear Every)", `a_own_n${i}`);
          if (e.v == null) return sheetErr(`${n}: Enter Every How Many Days`, `a_own_e${i}`);
          if (M.CARE.some((c) => c[1].toLowerCase() === n.toLowerCase()) || careOwn.some((o) => o.name.toLowerCase() === n.toLowerCase())) return sheetErr(`${n} Is Already In The List`, `a_own_n${i}`);
          const k0 = $(`a_own_n${i}`).dataset.k, k = k0 && !careOwn.some((o) => o.k === k0) ? k0 : M.ownKey(n, careOwn.map((o) => o.k).concat(((a && a.careOwn) || []).map((o) => o.k)));
          careOwn.push({ k, name: n, every: e.v }); care[k] = e.v;
          if (!same(`a_own_n${i}`, `a_own_e${i}`)) careNew.push(k);
        }
      }
      const acq = val("a_acq"); if (!same("a_acq") && acq && (!M.realDate(acq) || acq < "1950-01-01" || acq > today())) return sheetErr("Acquired: Pick A Past Date", "a_acq");
      const hatched = $("a_hatch") ? val("a_hatch") : ""; if (!same("a_hatch") && hatched && (!M.realDate(hatched) || hatched < "1900-01-01" || hatched > today())) return sheetErr("Hatched: Pick A Past Date", "a_hatch");
      const paid = a ? { v: null } : numIn("a_paid", "Paid", { min: 0, max: 1e6 }); if (paid.err) return sheetErr(paid.err, "a_paid");
      // (Add only: the last feed and shed of an animal moved in from another record, logged with it; corkfix #5)
      const lastFed = a ? "" : val("a_lastfed"), lastShed = a ? "" : val("a_lastshed");
      if (lastFed && (!M.realDate(lastFed) || lastFed < "1990-01-01" || lastFed > today())) return sheetErr("Last Fed: Pick A Past Date", "a_lastfed");
      if (lastShed && (!M.realDate(lastShed) || lastShed < "1990-01-01" || lastShed > today())) return sheetErr("Last Shed: Pick A Past Date", "a_lastshed");
      // feeding: the pick, or 0 typed in Feeds Every (the old way to say no schedule)
      let fmode = pressed("pickf") || "schedule"; if (fmode === "schedule" && fd.v === 0) fmode = "none";
      const species = M.titleCase(val("a_species")), group = pressed("pickt") || M.guessGroup(species);
      const tgt = {}, T0 = (a && a.tgt) || {};
      for (const [k, label, unit] of M.TGT) {
        if (same(`a_t_${k}_0`, `a_t_${k}_1`)) continue;
        const max = unit === "%" ? 100 : 150, lo = numIn(`a_t_${k}_0`, `${label} Min`, { min: unit === "%" ? 0 : -40, max }), hi = numIn(`a_t_${k}_1`, `${label} Max`, { min: unit === "%" ? 0 : -40, max });
        if (lo.err) return sheetErr(lo.err, `a_t_${k}_0`); if (hi.err) return sheetErr(hi.err, `a_t_${k}_1`);
        if (lo.v == null && hi.v == null) { if (T0[k] != null || (RAW.tgt && RAW.tgt[k] != null)) tgt[k] = null; continue; }
        if (lo.v == null || hi.v == null) return sheetErr(`${label}: Enter Both Min And Max (Or Clear Both)`, lo.v == null ? `a_t_${k}_0` : `a_t_${k}_1`);
        if (lo.v > hi.v) return sheetErr(`${label}: Min Is More Than Max`, `a_t_${k}_0`);
        tgt[k] = [lo.v, hi.v];
      }
      const ppSame = same("a_pp_0", "a_pp_1");
      const p0 = ppSame ? { v: null } : numIn("a_pp_0", "Prey Size Min", { min: 0.1, max: 40 }), p1 = ppSame ? { v: null } : numIn("a_pp_1", "Prey Size Max", { min: 0.1, max: 40 });
      if (p0.err) return sheetErr(p0.err, "a_pp_0"); if (p1.err) return sheetErr(p1.err, "a_pp_1");
      if ((p0.v == null) !== (p1.v == null)) return sheetErr("Prey Size: Enter Both Min And Max (Or Clear Both)", p0.v == null ? "a_pp_0" : "a_pp_1");
      if (p0.v != null && p0.v > p1.v) return sheetErr("Prey Size: Min Is More Than Max", "a_pp_0");
      const ch = { species, group, morph: M.titleCase(val("a_morph")), hets: M.titleCase(val("a_hets")), sex: pressed("picks"), prey: M.titleCase(val("a_prey")), freezerItem: val("a_fz"), acquired: acq, hatched, enclosure: val("a_enc"), source: val("a_src"), notes: val("a_notes"), care, careOwn, feedMode: fmode, noFeedTracking: fmode === "none", feedDays: fmode === "schedule" ? fd.v || 7 : fd.v || "", trackWeight: !!($("a_tw") && $("a_tw").checked), stage: pressed("pickst"), sched: pressed("picksch") === "payday" ? "payday" : "days", guide: val("a_guide"), preyPct: p0.v != null ? [p0.v, p1.v] : "" };
      // Lights On / Off: saved once changed (unchanged, an animal without them keeps 7 AM to 7 PM)
      if ($("a_lon") && $("a_loff") && !same("a_lon", "a_loff")) {
        const on = M.num(val("a_lon")), off = M.num(val("a_loff"));
        if (!(Number.isInteger(on) && Number.isInteger(off) && on >= 0 && off <= 23)) return sheetErr("Lights On And Off Must Be Hours", "a_lon");
        if (on >= off) return sheetErr("Lights Off Must Be After Lights On", "a_loff");
        const L0 = M.lightsOf(T0); if (on !== L0.on || off !== L0.off) { tgt.dayStart = on; tgt.dayEnd = off; }
      }
      if (Object.keys(tgt).length) ch.tgt = tgt;
      if ($("a_exact")) ch.keepExact = $("a_exact").checked;
      // gear: a row the person didn't change is kept whole (its kind, last date, anything else); a changed row keeps its
      // other fields; only a new item gets today as its last date; rows past the three shown are kept
      const gIds = [0, 1, 2].flatMap((i) => [`a_gear${i}`, `a_gevery${i}`]);
      const rawGear = Array.isArray(RAW.gear) ? RAW.gear : [];
      if (!same(...gIds)) {
        const gear = [];
        // (the name each shown row ends up with; a stored row is brought by its name only when its own row moves too, onto
        // a stored name or blank, as in a swap; when its own row is renamed to a new name, each row keeps its own piece, R10 #4)
        const isObjRow = (g) => g && typeof g === "object";
        const nameAt = (j) => { const r = rawGear[j]; return same(`a_gear${j}`) && isObjRow(r) && r.name ? r.name : M.titleCase(val(`a_gear${j}`)); };
        const movesOff = (j) => j > 2 || !nameAt(j) || rawGear.some((g) => isObjRow(g) && M.fold(g.name) === M.fold(nameAt(j)));
        for (const i of [0, 1, 2]) {
          const r0 = rawGear[i], n = nameAt(i);
          if (same(`a_gear${i}`, `a_gevery${i}`)) { if (r0) gear.push(r0); continue; }
          const e = same(`a_gevery${i}`) ? { v: null } : numIn(`a_gevery${i}`, "Replace Every", { min: 0, max: 3650, int: true }); /* (0 or blank: No Schedule, R8 sweep) */ if (e.err) return sheetErr(e.err, `a_gevery${i}`);
          if (!n) continue;
          // (matched by name with M.fold, else the row saved in this place: a rename in place keeps its last date, kind and
          // note, R8 #2, as the card's "a row renamed in place keeps its last date"; only a row in a new place is new)
          const old = (isObjRow(r0) && M.fold(r0.name) === M.fold(n) ? r0 : rawGear.find((g, j) => isObjRow(g) && M.fold(g.name) === M.fold(n) && movesOff(j))) || (isObjRow(r0) ? r0 : null);
          // (an Every box left as shown keeps the Every stored on the row it found: "2 weeks", null and a swapped row's own
          // schedule are kept, R9 #10, #20; a typed one, blank or 0 included, is read)
          const row = { ...(old && typeof old === "object" ? old : {}), name: n };
          if (!old || !same(`a_gevery${i}`)) row.every = e.v || 0;
          if (!old) row.last = today();
          else if (old === r0 && M.fold(r0.name) !== M.fold(n)) {
            // (its ✓ entries were logged under the old name: the newest of those is kept as its last date)
            const was = ((a && a.gearList) || []).find((x) => M.fold(x.name) === M.fold(r0.name));
            if (was && was.last && was.last !== M.readDate(r0.last)) row.last = was.last;
          }
          gear.push(row);
        }
        ch.gear = gear.concat(rawGear.slice(3));
      }
      const qs = val("a_qsince"); if (!same("a_qsince") && qs && (!M.realDate(qs) || qs < "1990-01-01" || qs > today())) return sheetErr("Quarantine Since: Pick A Past Date", "a_qsince");
      const qd = nIn("a_qdays", "Quarantine Days", { min: 1, max: 3650, int: true }); if (qd.err) return sheetErr(qd.err, "a_qdays");
      ch.qSince = qs; ch.qDays = qd.v || ""; if (!a || qs !== (a.qSince || "")) ch.qEnded = false;
      // a schedule counts from the day it was set (or changed)
      const careSet = { ...((RAW.careSet && typeof RAW.careSet === "object") ? RAW.careSet : (a && a.careSet) || {}) }; (E ? careNew : Object.keys(care)).forEach((k) => { if (!a || +((a.care || {})[k]) !== care[k]) careSet[k] = today(); }); ch.careSet = careSet;
      if (E) {
        // the boxes behind each stored field: untouched means the stored value stays as it is
        const by = [[["species"], ["a_species"]], [["group"], ["@pickt", "a_species"]], [["morph"], ["a_morph"]], [["hets"], ["a_hets"]], [["sex"], ["@picks"]], [["prey"], ["a_prey"]], [["freezerItem"], ["a_fz"]], [["acquired"], ["a_acq"]], [["hatched"], ["a_hatch"]], [["enclosure"], ["a_enc"]], [["source"], ["a_src"]], [["notes"], ["a_notes"]], [["feedMode", "noFeedTracking", "feedDays"], ["@pickf", "a_feed"]], [["trackWeight"], ["a_tw"]], [["stage"], ["@pickst"]], [["sched"], ["@picksch"]], [["guide"], ["a_guide", "a_species"]], [["preyPct"], ["a_pp_0", "a_pp_1"]], [["keepExact"], ["a_exact"]], [["qSince", "qEnded"], ["a_qsince"]], [["qDays"], ["a_qdays"]]];
        by.forEach(([keys, ids]) => { if (same(...ids)) keys.forEach((k) => delete ch[k]); });
        if (ownSame) delete ch.careOwn;
        if (ownSame && same(...M.CARE.map(([k]) => `a_care_${k}`))) { delete ch.care; delete ch.careSet; }
        if (!careNew.length && ch.careSet && JSON.stringify(ch.careSet) === JSON.stringify(RAW.careSet || {})) delete ch.careSet;
        Object.keys(ch).forEach((k) => { if (JSON.stringify(ch[k]) === JSON.stringify(RAW[k])) delete ch[k]; });
        if (!Object.keys(ch).length && name === a.name) { closeSheet(); toast("No Changes"); return false; }
      }
      if (!a && !Gate.canAddActive(model)) { closeSheet(); openSheet("pro", { why: "add" }); return false; }
      return run(() => {
        if (a) {
          if (name !== a.name) ch.name = name;
          const plan = L.update(db.forLogic(), { animal: a.name, changes: ch }, stamp(), zone(now()));
          // ReptileLogic matches by name; with two names that start alike, pick this record by its uid
          if (!plan.result.ok) return { error: plan.result.error };
          if (plan.updates[0]) plan.updates[0].item = a.uid;
          db.apply(plan); return { msg: `Saved ${name}` };
        }
        if (ch.tgt) { Object.keys(ch.tgt).forEach((k) => { if (ch.tgt[k] == null) delete ch.tgt[k]; }); if (!Object.keys(ch.tgt).length) delete ch.tgt; }
        // New Arrival Checklist: offered for an animal that arrived in the last two weeks (not one kept for years). With no
        // Acquired date, a Last Fed or Last Shed ("Moving in an animal you already keep?") means it isn't new (E14 #10)
        const on = acq || today(), offer = M.daysBetween(on, today()) <= 14 && (acq || (!lastFed && !lastShed));
        if (offer) { const ge = ch.guide && G() ? G().byId(ch.guide) : null; ch.arrival = { on, state: "offer", steps: M.arrivalSteps({ ...ch, feedMode: fmode }, ge, { others: model.active.length > 0 }), done: {} }; }
        const plan = L.update(db.forLogic(), { animal: name, add: true, changes: { ...ch, acquired: acq || today() } }, stamp(), zone(now()));
        if (!plan.result.ok) return { error: plan.result.error };
        db.apply(plan);
        // a photo left from a deleted animal of the same name (same id) isn't this one's
        const nid = plan.adds[0] && M.P(plan.adds[0].description).id;
        if (nid) { delete photos[nid]; delete tl[nid]; pstats = null; Promise.resolve().then(() => db.setPhoto(nid, null)).catch(() => {}); } // (a new animal has no photo yet)
        if (paid.v != null) { const r = logEntry({ type: "expense", what: name, price: paid.v, cat: "Animal", animal: name, date: acq || today() }); if (!r.ok) return { error: r.error }; }
        const past = [];
        if (lastFed && fmode !== "none") { const x = { type: "feed", animal: name, date: lastFed }; if (ch.prey) x.prey = ch.prey; const r = logEntry(x); if (!r.ok) return { error: r.error }; past.push(`Last Fed ${M.pretty(lastFed, today())}`); }
        if (lastShed) { const r = logEntry({ type: "shed", animal: name, date: lastShed }); if (!r.ok) return { error: r.error }; past.push(`Last Shed ${M.pretty(lastShed, today())}`); }
        return { msg: `Added ${name}${past.length ? ` · ${past.join(" · ")}` : ""}`, act: offer && nid ? { label: "Arrival Checklist", fn: () => arrivalOpen(nid) } : null };
      });
    }
    if (s.kind === "money") {
      const what = M.titleCase(val("m_what")); if (!what) return sheetErr("What: Enter What It Was", "m_what");
      const p = numIn("m_price", s.sale ? "Price" : "Cost", { min: 0, max: 1e7, req: true }); if (p.err) return sheetErr(p.err, "m_price");
      const c = numIn("m_count", "How Many", { min: 1, max: 1e6, int: true }); if (c.err) return sheetErr(c.err, "m_count");
      const fee = s.sale ? numIn("m_fee", "Fees", { min: 0, max: 1e7 }) : { v: null }; if (fee.err) return sheetErr(fee.err, "m_fee");
      const dt = dateIn("m_date"); if (dt.err) return sheetErr(dt.err, "m_date");
      // a sale whose What is exactly one animal's name, with For left at General, is that animal's sale (Duet E14 #3: "Mango"
      // sold with For unpicked never offered Archive Mango As Sold, and Mango stayed due on Today)
      const typed = String(val("m_what") || "").trim().toLowerCase();
      const byName = s.sale && !val("m_animal") && typed ? model.active.filter((a) => String(a.name || "").trim().toLowerCase() === typed) : [];
      const an = model.byId[val("m_animal")] || (byName.length === 1 ? byName[0] : null);
      const x = { type: s.sale ? "sale" : "expense", what, price: p.v, cat: pressed("pickc") || "Other", date: dt.v, note: val("m_note") || undefined };
      if (an) x.animal = an.name;
      if (c.v != null) x.count = c.v;
      if (s.sale && val("m_buyer")) x.buyer = val("m_buyer");
      if (fee.v) x.extra = { fee: fee.v };
      const ship = s.sale ? readShip("m") : null; if (ship && ship.err) return sheetErr(ship.err, ship.id);
      if (ship) x.extra = { ...(x.extra || {}), ship };
      const arch = s.sale && an && $("m_arch") && $("m_arch").checked ? an : null;
      return run(() => {
        const r = logEntry(x); if (!r.ok) return { error: r.error };
        if (arch) { const u = updateAnimal(model.byId[arch.id] || arch, { archived: true, archivedWhy: "sold", archivedOn: dt.v, forSale: null }); if (!u.ok) return { error: u.error }; }
        // (a sale for an animal still active offers to archive it as Sold, so it stops coming due: corktrust #10)
        const offer = s.sale && an && !arch && !an.archived ? an : null;
        return { msg: `${s.sale ? "Sale" : "Purchase"} Logged: ${what} ${M.money(p.v)}${arch ? ` · ${arch.name} Archived As Sold` : ""}`, act: offer ? { label: `Archive ${offer.name} As Sold`, fn: () => archiveSold(offer.id, dt.v) } : null };
      });
    }
    if (s.kind === "fzitem") {
      const f = s.id ? model.allFreezer.find((x) => x.id === s.id) : null;
      // D9 #16: an Edit with nothing changed writes nothing; untouched boxes keep the stored value ("30g")
      if (f && !anyChanged()) { closeSheet(); toast("No Changes"); return false; }
      const same = (id) => !!f && !changed(id);
      const name = M.titleCase(val("z_name").replace(/\s+/g, " ")); if (!name) return sheetErr("Name: Enter The Feeder Size", "z_name");
      { const dupf = model.allFreezer.find((o) => o.name.toLowerCase() === name.toLowerCase() && (!f || o.id !== f.id)); if (dupf) return sheetErr(dupf.unused ? `Name: ${dupf.name} Is Hidden: Tap Use Again Under Hidden Sizes` : `Name: ${name} Already Exists`, "z_name"); }
      const low = numIn("z_low", "Warn At", { min: 0, max: 100000, int: true }); if (low.err) return sheetErr(low.err, "z_low");
      const qty = f ? { v: null } : numIn("z_qty", "How Many", { min: 0, max: 100000, int: true }); if (qty.err) return sheetErr(qty.err, "z_qty");
      const zg = numIn("z_grams", "Each Weighs", { min: 0.01, max: 100000 }); if (zg.err) return sheetErr(zg.err, "z_grams");
      const bag = numIn("z_bag", "Bag Size", { min: 1, max: 100000, int: true }); if (bag.err) return sheetErr(bag.err, "z_bag");
      const src = $("z_src") ? $("z_src").value : "", vendor = $("z_vendor") ? val("z_vendor").replace(/\s+/g, " ").trim().slice(0, 60) : "";
      // (Bought From, Shop Or Seller and Bag Size: a box left empty leaves no field)
      const buyF = { source: src || undefined, vendor: vendor || undefined, bag: bag.v == null ? undefined : bag.v };
      return run(() => {
        if (f) {
          const it = db.lists.freezer.find((x) => x.uid === f.uid); const d = M.P(it.description);
          const ch = { name, low: low.v, grams: zg.v, unused: !!($("z_unused") && $("z_unused").checked), ...buyF };
          [["name", "z_name"], ["low", "z_low"], ["grams", "z_grams"], ["unused", "z_unused"], ["source", "z_src"], ["vendor", "z_vendor"], ["bag", "z_bag"]].forEach(([k, id]) => { if (same(id)) delete ch[k]; });
          ["source", "vendor", "bag"].forEach((k) => { if (k in ch && ch[k] === undefined) { delete ch[k]; delete d[k]; } });
          Object.assign(d, ch, { updated: now(), v: 1 }); it.description = JSON.stringify(d); if (ch.name) it.summary = name;
          return { msg: `Saved ${name}` };
        }
        let id = name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "feeder";
        if (db.lists.freezer.some((x) => M.P(x.description).id === id)) id += "_" + Math.floor(now() / 1000);
        db.lists.freezer.push({ uid: S.newUid(), summary: name, status: "needs_action", description: JSON.stringify({ id, name, low: low.v, grams: zg.v, ...buyF, updated: now(), v: 1 }) });
        if (qty.v != null) { const r = logEntry({ type: "freezer", item: id, kind: "count", qty: qty.v, date: today() }); if (!r.ok) return { error: r.error }; }
        return { msg: `Added ${name}` };
      });
    }
    if (s.kind === "fzbuy" || s.kind === "fzcount") {
      const f = model.freezer.find((x) => x.id === s.id); if (!f) return closeSheet();
      const q = numIn("z_qty", "How Many", { min: s.kind === "fzbuy" ? 1 : 0, max: 100000, int: true, req: true }); if (q.err) return sheetErr(q.err, "z_qty");
      const pr = s.kind === "fzbuy" ? numIn("z_price", "Total Paid", { min: 0, max: 1e7 }) : { v: null }; if (pr.err) return sheetErr(pr.err, "z_price");
      const dt = dateIn("z_date"); if (dt.err) return sheetErr(dt.err, "z_date");
      return run(() => {
        const x = { type: "freezer", item: f.id, kind: s.kind === "fzbuy" ? "buy" : "count", qty: q.v, date: dt.v }; if (pr.v != null) x.price = pr.v;
        const r = logEntry(x); return r.ok ? { msg: s.kind === "fzbuy" ? `Bought ${q.v} ${f.name}` : `${f.name} Recounted: ${q.v}` } : { error: r.error };
      });
    }
    if (s.kind === "editlog") return saveEditLog(s.uid);
    if (s.kind === "bulk") return saveBulk(s);
    if (s.kind === "batch") return saveBatch(s);
    if (s.kind === "catchup") return saveCatchup(s);
    if (s.kind === "supply") {
      const x = s.id ? model.supplies.find((y) => y.id === s.id) : null, exp = val("u_exp");
      // D9 #16: nothing changed writes nothing; an untouched Expires ("06/2027") and name stay as stored
      if (x && !anyChanged()) { closeSheet(); toast("No Changes"); return false; }
      const same = (id) => !!x && !changed(id);
      const name = M.titleCase(val("u_name").replace(/\s+/g, " ")); if (!name) return sheetErr("Name: Enter The Supply", "u_name");
      if (exp && !same("u_exp") && !M.realDate(exp)) return sheetErr("Expires: Pick A Real Date", "u_exp");
      if (model.supplies.some((o) => o.name.toLowerCase() === name.toLowerCase() && (!x || o.id !== x.id))) return sheetErr(`Name: ${name} Already Exists`, "u_name");
      return run(() => {
        if (x) { const it = db.lists.supplies.find((y) => y.uid === x.uid); const d = M.P(it.description); const ch = { name, expires: exp }; if (same("u_name")) delete ch.name; if (same("u_exp")) delete ch.expires; Object.assign(d, ch, { updated: now(), v: (+d.v || 1) + 1 }); it.description = JSON.stringify(d); if (ch.name) it.summary = name; return { msg: `Saved ${name}` }; }
        let id = name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "supply"; if (db.lists.supplies.some((y) => M.P(y.description).id === id)) id += "_" + Math.floor(now() / 1000);
        db.lists.supplies.push({ uid: S.newUid(), summary: name, status: "needs_action", description: JSON.stringify({ id, name, level: "ok", expires: exp, updated: now(), v: 1 }) });
        return { msg: `Added ${name}` };
      });
    }
    if (s.kind === "restore") { const fromCloud = !!s.cloud; return doRestore(s.info).then((ok) => { if (ok && fromCloud && CB) CB.restored().catch(() => {}); return ok; }); }
  }

  // Edit Entry: the changed fields are written into the same record (same id and time, so sync and Undo still match it),
  // stamped updated / v; the line is made again by ReptileLogic. A feed's freezer pull moves with it to the new date.
  function saveEditLog(uid) {
    const it = db.lists.log.find((x) => x.uid === uid); if (!it) return closeSheet();
    // D9 #6: a box the person didn't change keeps the stored value (an old "12/20/2026" date, "52g", "In Sections") and
    // isn't checked again; nothing changed writes nothing
    if (!anyChanged()) { closeSheet(); toast("No Changes"); return false; }
    const same = (...ids) => !changed(...ids);
    const numIn = (id, label, o) => { const r = numIn0(id, label, o); return r.err && same(id) ? { v: undefined, keep: true } : r; };
    const d = M.P(it.description), k = d.type, dt = same("e_date") ? { v: d.date } : dateIn("e_date"); if (dt.err) return sheetErr(dt.err, "e_date");
    const nd = { ...d, date: dt.v };
    const setOpt = (key, v) => { if (v == null || v === "") delete nd[key]; else nd[key] = v; };
    setOpt("note", val("e_note"));
    if (k === "feed" || k === "refuse") { nd.type = pressed("pickr") || k; setOpt("prey", val("e_prey")); const pg = numIn("e_preyg", "Prey Weight", { min: 0.01, max: 100000 }); if (pg.err) return sheetErr(pg.err, "e_preyg"); setOpt("preyG", pg.v); }
    if (k === "feed" || k === "refuse") { const c = numIn("e_cnt", "How Many", { min: 1, max: 100000, int: true }); if (c.err) return sheetErr(c.err, "e_cnt"); setOpt("count", c.v); setOpt("dusted", $("e_dust") && $("e_dust").checked ? true : null); if ($("e_dust") && !$("e_dust").checked && nd.dust && nd.dust !== "plain") delete nd.dust; /* (Dusted off clears the powder too, so the row loses "· Calcium": corktrust #5) */ }
    if (k === "reading") {
      const rh = numIn("e_rh", "Humidity", { min: 0, max: 100 }); if (rh.err) return sheetErr(rh.err, "e_rh");
      const tf = numIn("e_tf", "Temp", { min: -40, max: 150 }); if (tf.err) return sheetErr(tf.err, "e_tf");
      if (rh.v == null && tf.v == null && !(same("e_rh", "e_tf") && (d.rh != null || d.tempF != null))) return sheetErr("Enter The Humidity, The Temperature, Or Both", "e_rh");
      setOpt("rh", rh.v); setOpt("tempF", tf.v); nd.night = pressed("pickn") === "1";
    }
    if (k === "weight") { const w = numIn("e_g", "Weight", { min: 0.01, max: 100000, req: true }); if (w.err) return sheetErr(w.err, "e_g"); nd.grams = w.v; const ln = numIn("e_len", "Length", { min: 0.1, max: 600 }); if (ln.err) return sheetErr(ln.err, "e_len"); setOpt("lengthIn", ln.v); }
    if (k === "shed" && !same("@pickq")) nd.quality = pressed("pickq") || "clean";
    if (["med", "pair", "expense", "sale"].includes(k)) { const w = k === "expense" || k === "sale" ? M.titleCase(val("e_what")) : val("e_what"); if (!w) return sheetErr("Enter What It Was", "e_what"); nd.what = w; }
    if (k === "med") { const ds = numIn("e_dose", "Dose", { min: 0.001, max: 1000 }); if (ds.err) return sheetErr(ds.err, "e_dose"); setOpt("doseMl", ds.v); }
    if (k === "clutch") { const c = numIn("e_count", "Eggs", { min: 0, max: 500, int: true, req: true }); if (c.err) return sheetErr(c.err, "e_count"); nd.count = c.v; }
    if (k === "expense" || k === "sale") {
      const p = numIn("e_price", "Price", { min: 0, max: 1e7, req: true }); if (p.err) return sheetErr(p.err, "e_price"); nd.price = p.v;
      const c = numIn("e_count", "How Many", { min: 1, max: 1e6, int: true }); if (c.err) return sheetErr(c.err, "e_count"); setOpt("count", c.v);
      if (k === "sale") { setOpt("buyer", val("e_buyer")); const fe = numIn("e_fee", "Fees", { min: 0, max: 1e7 }); if (fe.err) return sheetErr(fe.err, "e_fee"); setOpt("fee", fe.v || null); const sp = readShip("e"); if (sp && sp.err) return sheetErr(sp.err, sp.id); if (sp !== undefined) setOpt("ship", sp); }
    }
    if (k === "freezer") {
      const q = numIn("e_qty", "How Many", { min: d.kind === "count" ? 0 : 1, max: 100000, int: true, req: true }); if (q.err) return sheetErr(q.err, "e_qty"); nd.qty = q.v;
      if (d.kind === "buy") { const p = numIn("e_price", "Total Paid", { min: 0, max: 1e7 }); if (p.err) return sheetErr(p.err, "e_price"); setOpt("price", p.v); }
    }
    // untouched boxes: the stored values back, as they were
    [[["note"], ["e_note"]], [["prey"], ["e_prey"]], [["preyG"], ["e_preyg"]], [["count"], ["e_cnt", "e_count"]], [["dusted"], ["e_dust"]], [["type"], ["@pickr"]], [["rh"], ["e_rh"]], [["tempF"], ["e_tf"]], [["night"], ["@pickn"]], [["grams"], ["e_g"]], [["lengthIn"], ["e_len"]], [["what"], ["e_what"]], [["doseMl"], ["e_dose"]], [["price"], ["e_price"]], [["buyer"], ["e_buyer"]], [["fee"], ["e_fee"]], [["qty"], ["e_qty"]]].forEach(([keys, ids]) => { if (!ids.some((id) => id[0] === "@" ? $("sheethost").querySelector(`[data-act="${id.slice(1)}"]`) : $(id))) return; if (same(...ids)) keys.forEach((key) => { if (key in d) nd[key] = d[key]; else delete nd[key]; }); });
    // the same time of day on the new date (ReptileLogic's sort key), the line made again from the new fields
    const d0 = M.readDate(d.date), shift = dt.v !== d.date && d0 ? M.dnum(dt.v) - M.dnum(d0) : 0;
    if (shift) nd.sortKey = (+d.sortKey || M.dnum(d.date)) + shift;
    const an = model.byId[d.animalId];
    const x = { type: nd.type, date: nd.date, note: nd.note, prey: nd.prey, quality: nd.quality, what: nd.what, buyer: nd.buyer, count: M.num(nd.count), price: M.num(nd.price), cat: nd.cat, item: nd.item, kind: nd.kind, qty: M.num(nd.qty), live: nd.live, from_shop: nd.fromShop, freezer_item: nd.freezerItem };
    if (nd.type === "weight") x.grams = M.num(nd.grams); else if (M.num(nd.preyG) != null) x.grams = M.num(nd.preyG);
    if (an) x.animal = an.name;
    const plan = L.log(db.forLogic(), x, +d.ts || now(), zone(+d.ts || now()));
    return run(() => {
      if (!db.lists.log.includes(it)) return { error: "This Entry Was Deleted" };
      nd.updated = now(); nd.v = (+d.v || 1) + 1;
      it.description = JSON.stringify(nd);
      if (plan.result.ok) it.summary = plan.result.summary;
      if (shift && ["feed", "refuse"].includes(d.type) && d.freezerItem) {
        const p = db.lists.log.find((y) => { const e = M.P(y.description); return e.type === "freezer" && e.kind === "pull" && e.item === d.freezerItem && e.animalId === d.animalId && e.date === d.date && Math.abs((e.ts || 0) - (d.ts || 0)) <= 5; });
        if (p) { const e = M.P(p.description); e.date = dt.v; e.sortKey = (+e.sortKey || M.dnum(d.date)) + shift; e.updated = now(); e.v = (+e.v || 1) + 1; p.description = JSON.stringify(e); p.summary = p.summary.replace(d.date, dt.v); }
      }
      return { msg: `Saved: ${an ? an.name + " " : ""}${M.LABEL[nd.type] || "Entry"}` };
    });
  }

  // ---------- UVB and heat bulbs, brumation (test1440-1445) ----------
  // Bulbs live on the animal's record (`bulbs`, its enclosure's lighting); Bulb Changed is a log entry (type "bulb",
  // `bulb` = the bulb's id) whose date takes over the date typed in, so Undo or deleting the entry puts it back.
  const STRENGTHS = ["5%", "6%", "10%", "12%", "14%"];
  const signed = (n, f) => `${n < 0 ? "−" : "+"}${f(Math.abs(n))}`;
  const brumWeight = (p) => (p.delta == null ? "" : `${signed(p.delta, M.fmtG)} g (${signed(p.delta, M.g2oz)} oz) Since ${M.pretty(p.base.date, model.today)}: ${M.fmtG(p.base.g)} g → ${M.fmtG(p.last.g)} g`);
  const bulbFacts = (b) => b.kind === "heat" ? (b.since ? `Last Changed ${M.pretty(b.since, model.today)} (${M.ago(b.since, model.today)})` : "Last Changed: Not Logged Yet")
    : !b.since ? "Add The Date It Went In To Get A Replace By Date"
    : `Went In ${M.pretty(b.since, model.today)} · Replace By ${M.pretty(b.replaceBy, model.today)}${b.state === "late" ? ` (${-b.left} ${b.left === -1 ? "Day" : "Days"} Ago)` : b.state === "due" ? " (Today)" : b.state === "soon" ? ` (In ${b.left} ${b.left === 1 ? "Day" : "Days"})` : ""}`;
  const bulbState = (b) => (b.kind === "heat" ? "ok" : { late: "late", due: "due", soon: "soon", nodate: "soon" }[b.state] || "ok");
  function lightingHtml(a) {
    if (!a.bulbList.length) return "";
    const rows = a.bulbList.map((b) => `<div class="trow s-${bulbState(b)}"><button type="button" class="tt" data-act="bulbedit" data-id="${esc(a.id)}" data-b="${esc(b.id)}" aria-label="Edit ${esc(b.label)}"><div class="tn">${b.kind === "heat" ? "🔥" : "☀️"} ${esc(b.label)}</div>${b.kind === "uvb" && b.since ? (b.away ? `<div class="tdue">With The Sitter</div>` : dueLine(-b.left, b.moved)) : b.kind === "heat" ? `<div class="tdue">${b.since ? `Changed ${esc(agoS(b.since))}` : "Never Logged"}</div>` : ""}<div class="tx">${esc(b.kind === "uvb" && b.since ? `Went In ${M.pretty(b.since, model.today)} · Replace By ${M.pretty(b.replaceBy, model.today)}` : b.kind === "heat" ? (b.since ? `Last Changed ${M.pretty(b.since, model.today)} · No Schedule` : "No Schedule") : bulbFacts(b))}${b.kind === "uvb" && b.since ? ` · ${b.own ? `Every ${b.months} ${b.months === 1 ? "Month" : "Months"} (Your Setting)` : `Typical For ${esc(b.typeName || "UVB")}: ${b.months} Months`}` : ""}</div></button>${a.archived ? "" : `<div class="tdo"><button type="button" class="qb ${["late", "due"].includes(b.state) ? "acc" : ""}" data-act="bulbchg" data-id="${esc(a.id)}" data-b="${esc(b.id)}">Bulb Changed</button></div>`}</div>`).join("");
    return `<div class="sect" role="heading" aria-level="2">UVB &amp; Heat Bulbs</div>${rows}${a.archived || a.bulbList.length >= M.BULB_MAX ? "" : `<button type="button" class="k-btn sec btn wide" data-act="bulbadd" data-id="${esc(a.id)}">➕ Add A Bulb</button>`}`;
  }
  function brumHtml(a) {
    const p = a.brum; if (!p) return "";
    const w = a.trackWeight ? (brumWeight(p) ? `Weight ${brumWeight(p)}` : "No Weigh-In Yet Since It Started") : "";
    return `<div class="trow s-soon"><div class="tt"><div class="tn">❄️ Brumating: Day ${p.day}</div><div class="tx">Since ${esc(M.pretty(p.start, model.today))} · Feeding Reminders Paused${w ? ` · ${esc(w)}` : ""}${a.trackWeight ? ` · ${p.weighDue ? "Weigh-In Due" : `Next Weigh-In ${esc(M.pretty(p.weighNext, model.today))}`}` : ""}</div></div>${a.archived ? "" : `<div class="tdo">${a.trackWeight ? `<button type="button" class="qb ${p.weighDue ? "acc" : ""}" data-act="log" data-id="${esc(a.id)}" data-kind="weight">Weigh</button>` : ""}<button type="button" class="qb" data-act="brumend" data-id="${esc(a.id)}">End Brumation</button></div>`}</div>`;
  }
  function brumPastHtml(a) {
    if (!a.brumPast.length) return "";
    return `<div class="sect" role="heading" aria-level="2">Past Brumations</div><div class="card"><div class="kv">${a.brumPast.map((p) => `<span>${esc(M.pretty(p.start))}, ${p.start.slice(0, 4)}</span><span>${esc(`To ${M.pretty(p.end)}, ${p.end.slice(0, 4)} · ${p.days} ${p.days === 1 ? "Day" : "Days"}`)}${p.delta != null ? ` · ${esc(`${signed(p.delta, M.fmtG)} g (${signed(p.delta, M.g2oz)} oz)`)}` : ""}</span>`).join("")}</div></div>`;
  }
  // the other animals kept in the same enclosure (the Enclosure typed in, case ignored), for a per-enclosure brumation
  const sameEnclosure = (a) => { const k = fold(a.enclosure).trim(); return k ? model.active.filter((x) => x.id !== a.id && fold(x.enclosure).trim() === k) : []; };
  function bulbSheet(s) {
    const a = model.byId[s.id]; if (!a) return sh("Bulb") + `<p class="muted">This animal is gone.</p>`;
    const b = s.b ? a.bulbList.find((x) => x.id === s.b) : null;
    if (s.b && !b) return sh("Bulb") + `<p class="muted">This bulb is gone.</p>`;
    const kind = b ? b.kind : s.bk || "uvb", raw = b ? (a.bulbs || []).find((x) => x && x.id != null && String(x.id) === b.id) || {} : {};
    const pick = b ? "" : `<label>Kind</label><div class="pick" role="group" aria-label="Bulb Kind">${[["uvb", "☀️ UVB"], ["heat", "🔥 Heat / Basking"]].map(([k, t]) => `<button type="button" data-act="pickbk" data-v="${k}" aria-pressed="${kind === k}">${t}</button>`).join("")}</div>`;
    const del = b ? `<button type="button" class="k-btn sec btn wide ${ui.open === "delbulb:" + b.id ? "arm" : "danger"}" data-act="delbulb" data-id="${esc(a.id)}" data-b="${esc(b.id)}">${ui.open === "delbulb:" + b.id ? "Tap Again To Remove" : "🗑️ Remove This Bulb"}</button>` : "";
    const td = today();
    if (kind === "heat") return sh(b ? `Edit ${b.label}` : `Add A Bulb For ${a.name}`) + pick + `<label>Name<input id="b_name" value="${esc(raw.name || "")}" autocomplete="off" maxlength="60" placeholder="Basking Bulb"></label><div class="row2"><label>Last Changed <span class="opt">(Optional)</span><input id="b_date" type="date" value="${esc(M.readDate(raw.installed) || raw.installed || "")}" max="${td}"></label><div></div></div><div class="hint">Heat bulbs have no Replace By date. Tap Bulb Changed when you swap one.</div>` + del + acts(b ? "Save Changes" : "Add Bulb");
    const type = s.bt || (b ? b.type : "") || "t5", t = M.bulbType(type);
    const gearUvb = !b && (a.gear || []).find((g) => g && /\buvb\b/i.test(String(g.name || "")));
    const gearLast = gearUvb && (a.gearList.find((g) => g.name.toLowerCase() === String(gearUvb.name).trim().toLowerCase()) || {}).last;
    const went = s.went != null ? s.went : b ? M.readDate(raw.installed) || raw.installed || "" : gearLast || td;
    const mon = s.mon != null ? s.mon : b && b.own ? String(b.months) : String(t[2]);
    return sh(b ? `Edit ${b.label}` : `Add A Bulb For ${a.name}`) + pick + `<label>Type</label><div class="pick" role="group" aria-label="UVB Type">${M.BULB_TYPES.map(([k, n]) => `<button type="button" data-act="pickbt" data-v="${k}" aria-pressed="${k === type}">${esc(n)}</button>`).join("")}</div><div class="row2"><label>Brand <span class="opt">(Optional)</span><input id="b_brand" value="${esc(s.brand != null ? s.brand : raw.brand || "")}" autocomplete="off" maxlength="40" placeholder="Arcadia"></label><label>Strength <span class="opt">(Optional)</span><input id="b_str" value="${esc(s.str != null ? s.str : raw.strength ? M.strengthOf(raw.strength) : "")}" autocomplete="off" maxlength="20" placeholder="12%"></label></div><div class="pick" role="group" aria-label="Pick A Strength">${STRENGTHS.map((x) => `<button type="button" data-act="pickstr" data-v="${x}" aria-pressed="${M.strengthOf(s.str != null ? s.str : raw.strength) === x}">${x}</button>`).join("")}</div><div class="row2"><label>Went In<input id="b_date" type="date" value="${esc(went)}" max="${td}"></label><label>Replace After (Months)<input id="b_mon" inputmode="numeric" value="${esc(mon)}"></label></div><div class="hint" id="b_hint">Typical manufacturer guidance for ${esc(t[1])} bulbs: about ${t[2]} months. Change it to follow your bulb's box. A reminder comes 3 weeks before.${gearUvb ? ` Your Gear item "${esc(gearUvb.name)}" moves here.` : ""}</div>` + del + acts(b ? "Save Changes" : "Add Bulb");
  }
  // the bulb sheet keeps what was typed when Kind or Type is switched
  const bulbTyped = () => ({ brand: val("b_brand"), str: val("b_str"), went: val("b_date"), mon: $("b_mon") ? val("b_mon") : null });
  function saveBulb(s) {
    const a = model.byId[s.id]; if (!a) return;
    const raw = (Array.isArray(a.bulbs) ? a.bulbs : []).filter((x) => x && typeof x === "object");
    const old = s.b ? raw.find((x) => x.id != null && String(x.id) === String(s.b)) : null;
    const kind = old ? (old.kind === "heat" ? "heat" : "uvb") : pressed("pickbk") || "uvb";
    // R6 #12 / #14: an Edit saved as shown writes nothing; a box left as shown keeps the stored value (Went In
    // "06/01/2026", months "12", "basking bulb") and isn't checked again
    const same = (...ids) => !!old && !changed(...ids);
    if (old && !anyChanged()) { closeSheet(); toast("No Changes"); return false; }
    const keepD = same("b_date"), d = keepD ? M.readDate(old.installed) : val("b_date");
    if (!keepD && d && (!M.realDate(d) || d < "1990-01-01")) return sheetErr("Pick A Real Date", "b_date");
    if (!keepD && d > today()) return sheetErr("That Date Is In The Future", "b_date");
    const keep = (r, pairs) => { pairs.forEach(([k, ids]) => { if (same(...ids)) { if (k in old) r[k] = old[k]; else delete r[k]; } }); return r; };
    let rec;
    if (kind === "heat") {
      const name = M.titleCase(val("b_name").replace(/\s+/g, " ")); if (!name) return sheetErr("Name: Enter One (Basking Bulb, CHE…)", "b_name");
      rec = { ...(old || {}), id: old ? old.id : `b-${stamp().toString(36)}`, kind, name, installed: d };
      if (old) keep(rec, [["name", ["b_name"]], ["installed", ["b_date"]]]);
    } else {
      if (!d && !(keepD && old.installed)) return sheetErr("Went In: Pick The Date The Bulb Went In", "b_date");
      const type = pressed("pickbt") || "t5", t = M.bulbType(type), mo = same("b_mon", "@pickbt") ? { v: M.num(old.months) || t[2] } : numIn("b_mon", "Replace After", { min: 1, max: 60, int: true, req: true });
      if (mo.err) return sheetErr(mo.err, "b_mon");
      const str = M.strengthOf(val("b_str"));
      rec = { ...(old || {}), id: old ? old.id : `b-${stamp().toString(36)}`, kind, type, brand: M.titleCase(val("b_brand")), strength: str, installed: d };
      if (mo.v !== t[2]) rec.months = mo.v; else delete rec.months;
      if (old) keep(rec, [["type", ["@pickbt"]], ["brand", ["b_brand"]], ["strength", ["b_str", "@pickstr"]], ["installed", ["b_date"]], ["months", ["b_mon", "@pickbt"]]]);
    }
    const bulbs = old ? raw.map((x) => (x === old ? rec : x)) : raw.concat([rec]);
    // (only adding one is held to the limit: an edit of one of 5 stored by the HA chat still saves, R6 #35)
    if (!old && bulbs.length > M.BULB_MAX) return sheetErr(`Up To ${M.BULB_MAX} Bulbs For One Animal`);
    const changes = { bulbs };
    // a UVB item kept under Gear before (Replace Every N Days) moves here, so it isn't reminded about twice
    const gearUvb = !old && kind === "uvb" && (a.gear || []).find((g) => g && /\buvb\b/i.test(String(g.name || "")));
    if (gearUvb) changes.gear = a.gear.filter((g) => g !== gearUvb);
    const label = M.bulbLabel(rec);
    run(() => {
      const plan = L.update(db.forLogic(), { animal: a.name, changes }, stamp(), zone(now())); if (!plan.result.ok) return { error: plan.result.error };
      if (plan.updates[0]) plan.updates[0].item = a.uid; db.apply(plan);
      const rb = kind === "uvb" && d ? M.addMonths(d, M.num(rec.months) || (M.bulbType(rec.type) || [0, 0, 12])[2]) : "";
      const by = rb ? ` · Replace By ${M.pretty(rb, today())}` : "";
      return { msg: `${old ? "Saved" : "Added"}: ${a.name} ${label}${by}${gearUvb ? " (Moved From Gear)" : ""}` };
    });
  }
  // ---------- Add A Job (app/www/carejobs.js, tests 4800-4809): the keeper's own jobs on an animal, kept on its record as
  // `jobs` (so they back up, restore and sync with it); Done is a Note naming the job, Undo as every save. Free. ----------
  const CJ = () => W.CareJobs || null;
  const rawJobs = (a) => { const it = db.lists.animals.find((x) => x.uid === a.uid), r = it && M.P(it.description); return r && Array.isArray(r.jobs) ? r.jobs : []; };
  function jobsHtml(a) {
    const C = CJ(); if (!C || a.archived) return "";
    const list = (a.jobList || []).slice(), rank = (j) => (j.finished ? 2 : j.paused ? 1 : 0);
    list.sort((x, y) => rank(x) - rank(y) || String(x.next).localeCompare(String(y.next)));
    const add = C.addHtml({ attrs: `data-act="jobadd" data-id="${esc(a.id)}"` });
    if (!list.length) return `<style>${C.CSS}</style>${add}`;
    const rows = C.rowsHtml(list, { today: model.today, icon: W.APPKIT ? W.APPKIT.icon("clipboard", 22) : "", attrs: (k, st) => `data-act="job${k}" data-id="${esc(a.id)}" data-job="${esc(st.id)}"` });
    return `<style>${C.CSS}</style><div class="sect" role="heading" aria-level="2">Jobs</div>${rows}${add}`;
  }
  function jobSheet(s) {
    const C = CJ(), a = model.byId[s.id]; if (!C || !a) return sh("Add A Job") + `<p class="muted">This animal is gone.</p>`;
    const cur = s.job ? C.clean(rawJobs(a)).find((j) => j.id === s.job) : null;
    if (s.job && !cur) return sh("Edit Job") + `<p class="muted">That job is gone.</p>`;
    return sh(cur ? `Edit Job: ${cur.name}` : "Add A Job") + `<p class="muted small">${esc(a.name)}${cur ? "" : " · Jobs of your own, beside feeding and care: they show on Today and in reminders when due."}</p><style>${C.CSS}</style>${C.formHtml(cur, { p: "jb", today: model.today })}${acts(cur ? "Save" : "Add Job")}${C.moreHtml(cur, { attrs: (k) => `data-act="job${k}" data-id="${esc(a.id)}" data-job="${esc(cur.id)}"`, armed: ui.open === "jobdel:" + cur?.id })}`;
  }
  // the animal's whole jobs list saved through ReptileLogic's update (Undo through run())
  const jobsPut = (a, next, msg) => run(() => { const r = updateAnimal(a, { jobs: next }); return r.ok ? { msg } : { error: r.error || "Not Saved" }; });
  function saveJob(s) {
    const C = CJ(), a = model.byId[s.id]; if (!C || !a) return sheetErr("This Animal Is Gone");
    const raw = rawJobs(a), jobs = C.clean(raw), old = s.job ? jobs.find((j) => j.id === s.job) : null;
    if (s.job && !old) return sheetErr("That Job Is Gone");
    const got = C.readForm($("sheethost"), { p: "jb", old, others: jobs, today: model.today });
    if (got.err) return sheetErr(got.err.replace(/^Not Saved: /, ""), got.field);
    if (old && JSON.stringify(C.store(old)) === JSON.stringify(C.store({ ...old, ...got.job }))) { closeSheet(); toast("No Changes"); return false; }
    return jobsPut(a, C.put(raw, got.job.id, got.job), old ? `Job Saved: ${got.job.name}` : `Job Added: ${got.job.name} · ${C.everyText(C.clean([got.job])[0])}`);
  }
  function jobPause(id, jid) {
    const C = CJ(), a = model.byId[id]; if (!C || !a) return;
    const raw = rawJobs(a), j = C.clean(raw).find((x) => x.id === jid); if (!j) return;
    jobsPut(a, C.put(raw, jid, { ...j, paused: !j.paused }), j.paused ? `Job Resumed: ${j.name}` : `Job Paused: ${j.name} · It won't come due until you resume it.`);
  }
  function jobDelete(id, jid) {
    const C = CJ(), a = model.byId[id]; if (!C || !a) return;
    const raw = rawJobs(a), j = C.clean(raw).find((x) => x.id === jid); if (!j) return;
    run(() => { const r = updateAnimal(a, { jobs: C.put(raw, jid, null) }); return r.ok ? { msg: `Job Deleted: ${j.name}` } : { error: r.error || "Not Saved" }; }, { icon: "🗑️" });
  }
  function jobDone(id, jid) {
    const a = model.byId[id], j = a && (a.jobList || []).find((x) => x.id === jid); if (!j) return;
    if (j.paused || j.finished) { toast(j.paused ? "⚠️ That Job Is Paused: Resume It First" : "⚠️ That Job Is Already Done"); return; }
    run(() => { const r = logEntry({ type: "note", animal: a.name, what: j.name, date: today(), extra: { job: j.id } }); return r.ok ? { msg: `Done: ${a.name} ${j.name}` } : { error: r.error }; });
  }
  function removeBulb(id, bid) {
    const a = model.byId[id]; if (!a) return;
    const b = a.bulbList.find((x) => x.id === bid); if (!b) return;
    run(() => {
      const plan = L.update(db.forLogic(), { animal: a.name, changes: { bulbs: (a.bulbs || []).filter((x) => x && !(x.id != null && String(x.id) === String(bid))) } }, stamp(), zone(now())); if (!plan.result.ok) return { error: plan.result.error };
      if (plan.updates[0]) plan.updates[0].item = a.uid; db.apply(plan); return { msg: `Removed: ${a.name} ${b.label}` };
    });
  }
  function bulbChanged(id, bid) {
    const a = animalById(id); if (!a) return;
    const b = a.bulbList.find((x) => x.id === bid); if (!b) return;
    run(() => {
      const r = logEntry({ type: "bulb", animal: a.name, what: b.label, date: today(), extra: { bulb: b.id } }); if (!r.ok) return { error: r.error };
      const by = b.kind === "uvb" ? M.addMonths(today(), b.months) : "";
      return { msg: `Logged: ${a.name} ${b.label} Changed${by ? ` · Replace By ${M.pretty(by, today())}` : ""}` };
    }, { close: false });
  }
  function brumSheet(s) {
    const a = model.byId[s.id]; if (!a) return sh("Brumation") + `<p class="muted">This animal is gone.</p>`;
    const td = today(), end = !!a.brum, others = sameEnclosure(a).filter((x) => !!x.brum === end && !x.archived);
    const also = others.length ? `<label>Same Enclosure (${esc(a.enclosure)})</label>${others.map((x) => `<label class="check"><input type="checkbox" class="b_also" value="${esc(x.id)}"> ${end ? "End" : "Start"} For ${esc(x.name)} Too</label>`).join("")}` : "";
    if (end) return sh(`End Brumation For ${a.name}`) + `<p class="muted small">Brumating since ${esc(M.pretty(a.brum.start, td))} (day ${a.brum.day}).${a.trackWeight && brumWeight(a.brum) ? ` Weight ${esc(brumWeight(a.brum))}.` : ""}</p><div class="row2"><label>Ended<input id="b_end" type="date" value="${td}" min="${esc(a.brum.start)}" max="${td}"></label><div></div></div>${also}<div class="hint">Feeding reminders come back, with the first feed a week after it ended (or sooner on a shorter schedule).</div><label>Note <span class="opt">(Optional)</span><textarea id="b_note" maxlength="500"></textarea></label>` + acts("End Brumation");
    return sh(`Start Brumation For ${a.name}`) + `<div class="row2"><label>Started<input id="b_start" type="date" value="${td}" max="${td}"></label><div></div></div>${also}<div class="hint">While brumating, feeding reminders and refusal notes pause${a.trackWeight ? ", and Today asks for a weigh-in once a week" : ""}. Care schedules carry on.</div><label>Note <span class="opt">(Optional)</span><textarea id="b_note" maxlength="500"></textarea></label>` + acts("Start Brumation");
  }
  function saveBrum(s) {
    const a = model.byId[s.id]; if (!a) return;
    const end = !!a.brum, id = end ? "b_end" : "b_start", d = val(id);
    if (!M.realDate(d) || d < "1990-01-01") return sheetErr("Pick A Real Date", id);
    if (d > today()) return sheetErr("That Date Is In The Future", id);
    const list = [a].concat([...$("sheethost").querySelectorAll(".b_also:checked")].map((c) => model.byId[c.value]).filter(Boolean));
    const early = end && list.find((x) => x.brum && d < x.brum.start);
    if (early) return sheetErr(`${early.name} Started On ${M.pretty(early.brum.start)}: Pick That Day Or Later`, id);
    const names = list.map((x) => x.name), who = names.length > 2 ? `${names.slice(0, -1).join(", ")} And ${names[names.length - 1]}` : names.join(" And ");
    run(() => {
      for (const x of list) { const r = logEntry({ type: "brum", animal: x.name, what: end ? "Ended" : "Started", date: d, note: val("b_note") || undefined, extra: { phase: end ? "end" : "start" } }); if (!r.ok) return { error: r.error }; }
      return { msg: end ? `Brumation Ended For ${who}: Feeding Reminders Are Back On` : `Brumation Started For ${who}: Feeding Reminders Paused` };
    });
  }

  // ---------- Vet Sheet (free: one animal; test1446-1448) ----------
  // rvet.js lays it out with Siphon's journal writer (journal.js); both load the first time a Vet Sheet opens.
  // Choices (Last 6 / 12 Months, Photo) are kept on this phone (corkbark/pref.vet).
  let vetP = null;
  function loadVet() {
    if (W.CorkbarkVet && W.ARC && W.ARC.journal) return Promise.resolve(W.CorkbarkVet);
    if (vetP) return vetP;
    const add = (src) => new Promise((res, rej) => { const el = D.createElement("script"); el.src = src; el.onload = res; el.onerror = () => rej(new Error(src)); D.head.appendChild(el); });
    vetP = (W.__vetLoader ? W.__vetLoader() : add("journal.js").then(() => add("rvet.js"))).then(() => { if (!W.CorkbarkVet || !(W.ARC && W.ARC.journal)) throw new Error("vet"); return W.CorkbarkVet; }).catch((e) => { vetP = null; throw e; });
    return vetP;
  }
  const VET_PREF = "corkbark/pref.vet";
  const vetPref = () => { try { const p = JSON.parse(W.localStorage.getItem(VET_PREF) || "{}"); return { months: p.months === 6 ? 6 : 12, photo: p.photo !== false }; } catch (e) { return { months: 12, photo: true }; } };
  const vetSave = (p) => { try { W.localStorage.setItem(VET_PREF, JSON.stringify(p)); } catch (e) { /* kept for this time only */ } };
  function openVet(id) {
    if (!model.byId[id]) return;
    loadVet().then(() => openSheet("vet", { id, ...vetPref(), pg: 0 })).catch(() => toast("⚠️ Couldn't Open The Vet Sheet"));
  }
  function vetMake(s) {
    const a = model.byId[s.id]; if (!a) return null;
    return W.CorkbarkVet.make(a, { today: today(), months: s.months, photos: s.photo && photos[a.id] ? [photos[a.id]] : [], feederName: fzName, appName: CFG.appName, vet: vetInfo() });
  }
  function vetSheet(s) {
    const a = model.byId[s.id]; if (!a) return sh("Vet Sheet") + `<p class="muted">This animal is gone.</p>`;
    let v = null; try { v = vetMake(s); } catch (e) { v = null; }
    if (!v) return sh(`${a.name}: Vet Sheet`) + `<p class="warn">⚠️ Couldn't make the Vet Sheet.</p><div class="acts"><button type="button" class="k-btn sec btn" data-act="close">Close</button></div>`;
    const pg = Math.min(s.pg || 0, v.pages - 1);
    const prev = W.CorkbarkVet.svg(v.doc, pg, { width: 612, label: `Page ${pg + 1} Of ${v.pages} Of ${a.name}'s Vet Sheet` });
    const pick = (act, opts, cur) => `<div class="pick" role="group">${opts.map(([k, t]) => `<button type="button" data-act="${act}" data-v="${k}" aria-pressed="${String(cur) === String(k)}">${t}</button>`).join("")}</div>`;
    return sh(`${a.name}: Vet Sheet`) + `<p class="muted small">A printable record for your vet: details, weights, feeding, sheds, enclosure and lighting, medications and notes, with room for your questions.</p><label>Covers</label>${pick("vetmon", [[6, "Last 6 Months"], [12, "Last 12 Months"]], s.months)}${photos[a.id] ? `<label>Photo</label>${pick("vetph", [["1", "Include"], ["0", "Leave Out"]], s.photo ? "1" : "0")}` : ""}<div class="vetprev">${prev}</div>${v.pages > 1 ? `<div class="vetpg"><button type="button" class="k-btn sec btn" data-act="vetpg" data-v="${pg - 1}" ${pg ? "" : "disabled"}>‹ Prev</button><span class="muted small" aria-live="polite">Page ${pg + 1} Of ${v.pages}</span><button type="button" class="k-btn sec btn" data-act="vetpg" data-v="${pg + 1}" ${pg < v.pages - 1 ? "" : "disabled"}>Next ›</button></div>` : ""}<div class="acts"><button type="button" class="k-btn sec btn" data-act="vetimg">🖼️ Share As Image</button><button type="button" class="k-btn pri btn acc" data-act="vetpdf">📄 Share PDF</button></div>`;
  }
  // a file the phone shares (the share sheet with a cache file) or, in a browser, downloads; data is base64
  async function shareBin(name, base64, mime, title) {
    const C = W.Capacitor, FS = C && C.Plugins && C.Plugins.Filesystem, SH = C && C.Plugins && C.Plugins.Share;
    W.__lastDownload = { name, base64, mime };
    if (C && C.isNativePlatform && C.isNativePlatform() && FS && SH) {
      const w = await FS.writeFile({ path: name, data: base64, directory: "CACHE" });
      await SH.share({ title, files: [w.uri], dialogTitle: title });
      return "shared";
    }
    if (!W.__noDownload) { const bin = atob(base64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); const el = D.createElement("a"); el.href = URL.createObjectURL(new Blob([u8], { type: mime })); el.download = name; el.click(); }
    return "saved";
  }
  async function vetShare(img) {
    const s = ui.sheet; if (!s || s.kind !== "vet") return;
    const a = model.byId[s.id]; if (!a) return;
    try {
      const v = vetMake(s);
      const how = img ? await shareBin(v.name.replace(/\.pdf$/, ".png"), await vetPng(v.doc), "image/png", `${a.name} Vet Sheet`) : await shareBin(v.name, v.base64, "application/pdf", `${a.name} Vet Sheet`);
      toast(how === "shared" ? `✅ ${a.name}'s Vet Sheet Ready: Pick Where To Send It` : `✅ ${a.name}'s Vet Sheet Saved${img ? " As An Image" : ""}`);
    } catch (e) { toast(e && /cancel/i.test(String(e.message)) ? "Vet Sheet Not Shared" : img ? "⚠️ Couldn't Make The Image: Share The PDF Instead" : "⚠️ Couldn't Make The Vet Sheet"); }
  }
  // every page drawn from its SVG onto one tall PNG (white page, a thin gap between pages), at 1.5x the PDF's size
  function vetPng(doc) {
    const k = 1.5, pw = Math.round(612 * k), ph = Math.round(792 * k), gap = 12, n = doc.pages.length;
    const c = D.createElement("canvas"); c.width = pw; c.height = n * ph + (n - 1) * gap;
    const g = c.getContext && c.getContext("2d"); if (!g) return Promise.reject(new Error("canvas"));
    g.fillStyle = "#d8cbbd"; g.fillRect(0, 0, c.width, c.height);
    const one = (i) => new Promise((res, rej) => {
      const im = new Image(), t = setTimeout(() => rej(new Error("image")), 8000);
      im.onload = () => { clearTimeout(t); g.drawImage(im, 0, i * (ph + gap), pw, ph); res(); };
      im.onerror = () => { clearTimeout(t); rej(new Error("image")); };
      im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(W.CorkbarkVet.svg(doc, i, { width: pw }));
    });
    return doc.pages.reduce((p, _, i) => p.then(() => one(i)), Promise.resolve()).then(() => c.toDataURL("image/png").split(",")[1]);
  }

  // ---------- health facts (tests 2130-2134): fecal tests, the vet's contact, yearly checkups, refusal streaks ----------
  // facts only, never a verdict
  const fecals = (a) => (a.logs || []).filter((l) => l.d.type === "vet" && FECAL_T[l.d.fecal]);
  const fecalText = (l) => `${FECAL_T[l.d.fecal]}${l.d.fecal === "pos" && l.d.parasite ? ` (${l.d.parasite})` : ""}`;
  // during quarantine: "Fecal: Negative (Dec 3)" from a test since it started, else "Fecal: Not Done Yet"
  const fecalQText = (a) => { const l = a.quarantine && fecals(a).filter((x) => x.d.date >= a.quarantine.start).pop(); return l ? `Fecal: ${fecalText(l)} (${M.pretty(l.d.date, model ? model.today : today())})` : "Fecal: Not Done Yet"; };
  // the vet: one contact for every animal, kept with the Pet Sitter Sheet's Emergency Vet (so the sitter gets the number too)
  const vetInfo = () => { const v = (db.settings.sitter && db.settings.sitter.vet) || {}; return { name: typeof v.name === "string" ? v.name : "", phone: typeof v.phone === "string" ? v.phone : "" }; };
  // a yearly (every N months) checkup: due N months after the last Vet entry, else after Acquired
  function checkupOf(a, td) {
    const n = Math.round(+a.checkup); if (!(n >= 1 && n <= 60) || a.archived) return null;
    const lv = (a.logs || []).filter((l) => l.d.type === "vet" && M.realDate(l.d.date) && l.d.date <= td).pop(), last = lv ? lv.d.date : "";
    const from = last || (M.realDate(a.acquired) ? a.acquired : td), raw = M.addMonths(from, n);
    // Maintenance Days move it too (Keep Exact Date opts the animal out)
    const due = M.maintSnap(raw, M.maintOf(db.settings), { today: td, lastDone: from, every: n * 30, exact: !!a.keepExact });
    return { months: n, last, due, isDue: due <= td };
  }
  const checkupRows = (m) => m.active.map((a) => ({ a, c: checkupOf(a, m.today) })).filter((x) => x.c && x.c.isDue).map(({ a, c }) => ({ kind: "checkup", state: "due", a, text: `${c.months === 12 ? "Yearly" : `${c.months}-Month`} Checkup Due${c.last ? ` (Last Vet Visit ${M.pretty(c.last, m.today)})` : " (No Vet Visit Logged)"}`, rank: 2 }));
  // "4 In A Row Since Nov 2 · Weight −3% Since Last Meal" (2 or more refusals since the last feed)
  function refusalFacts(a) {
    if (!(a.streak >= 2) || a.feedMode === "none") return "";
    const offers = a.logs.filter((l) => l.d.type === "feed" || l.d.type === "refuse"), first = offers[offers.length - a.streak];
    let w = "";
    const lf = a.lastFeed, ws = (a.weights || []).filter((x) => M.realDate(x.date)), now = ws[ws.length - 1];
    const base = lf && ws.filter((x) => x.date <= lf.d.date).pop();
    if (base && now && now.date > lf.d.date && base.g > 0) { const pct = ((now.g - base.g) / base.g) * 100, r = Math.abs(pct) < 1 ? Math.round(pct * 10) / 10 : Math.round(pct); w = ` · Weight ${r < 0 ? "−" : r > 0 ? "+" : "±"}${Math.abs(r)}% Since Last Meal`; }
    return `${a.streak} In A Row${first ? ` Since ${M.pretty(first.d.date, model.today)}` : ""}${w}`;
  }
  // Details → Vet: the clinic and phone (shared by every animal) and this animal's checkup reminder
  function vetInfoSheet(s) {
    const a = model.byId[s.id], v = vetInfo();
    return sh("Vet") + `<label>Clinic Or Vet's Name<input id="v_name" value="${esc(v.name)}" autocomplete="off" maxlength="80" ${v.name ? "" : "autofocus"}></label><label>Phone<input id="v_phone" type="tel" inputmode="tel" value="${esc(v.phone)}" autocomplete="off" maxlength="40"></label><div class="hint">One vet for all your animals. It's printed on the Vet Sheet and the Pet Sitter Sheet.</div>${a ? `<label class="check"><input type="checkbox" id="v_chk" ${checkupOf(a, model.today) ? "checked" : ""}> Yearly Checkup Reminder For ${esc(a.name)}</label><div class="hint">Today shows it 12 months after the last Vet entry.</div>` : ""}` + acts("Save");
  }
  function saveVetInfo(s) {
    // R6 #12: a box left as shown keeps the stored text as it is ("Dr  Lee" isn't respaced)
    const old = vetInfo();
    const a = model.byId[s.id], name = changed("v_name") ? val("v_name").replace(/\s+/g, " ").trim().slice(0, 80) : old.name, phone = changed("v_phone") ? val("v_phone").replace(/\s+/g, " ").trim().slice(0, 40) : old.phone;
    if (phone && changed("v_phone") && !/\d/.test(phone)) return sheetErr("Phone: Enter A Number", "v_phone");
    const chk = !!(a && $("v_chk") && $("v_chk").checked), had = !!(a && checkupOf(a, model.today));
    const same = old.name === name && old.phone === phone;
    if (same && chk === had) { closeSheet(); toast("No Changes"); return; }
    return run(() => {
      if (!same) db.settings.sitter = { ...(db.settings.sitter || {}), vet: { ...((db.settings.sitter && db.settings.sitter.vet) || {}), name, phone } };
      if (a && chk !== had) { const plan = L.update(db.forLogic(), { animal: a.name, changes: { checkup: chk ? 12 : null } }, stamp(), zone(now())); if (!plan.result.ok) return { error: plan.result.error }; if (plan.updates[0]) plan.updates[0].item = a.uid; db.apply(plan); }
      return { msg: [!same ? (name || phone ? "Vet Saved" : "Vet Removed") : "", chk !== had ? `Yearly Checkup Reminder ${chk ? "On" : "Off"} For ${a.name}` : ""].filter(Boolean).join(" · ") };
    });
  }

  // ---------- actions ----------
  const animalById = (id) => model.byId[id];
  // a feeder already pulled (thawing) for this animal's coming feed: a pull logged after its last feed or refusal, in the
  // last 2 days (as the Reptile Room card's Feeding List counts it); its Fed doesn't take another out of the freezer
  function pulledFor(a) {
    if (!a || !model) return false;
    const from = M.addDays(model.today, -2);
    return model.logs.some((l) => l.d.type === "freezer" && l.d.kind === "pull" && (l.d.date || "") >= from && M.pullAhead(l, a));
  }
  // 🧊 Pulled (the Feeding List's button on the Reptile Room card): one feeder out of the freezer to thaw, logged as a pull
  function pullNow(id) {
    const a = animalById(id), fz = a && a.freezerItem && model.freezer.find((f) => f.id === a.freezerItem); if (!a) return;
    if (!fz) { toast("⚠️ No Freezer Size Set For This Animal: Edit It To Pick One"); return; }
    if (pulledFor(a)) { toast(`Already Pulled For ${a.name}`); return; }
    if (fz.count <= 0) { toast(`⚠️ The Freezer Shows No ${fz.name} Left: Recount Or Log A Purchase`); return; }
    run(() => { const r = logEntry({ type: "freezer", item: fz.id, kind: "pull", qty: 1, animal: a.name, date: today() }); return r.ok ? { msg: `Pulled ${nOf(1, fz.name)} For ${a.name} (${fz.count - 1} Left)` } : { error: r.error }; });
  }
  // Regurgitated (corkfix #8): one tap with Undo, logged as a Refused entry marked regurg (a Note says it on the dashboard);
  // the next meal waits 14 days and Today says so
  function regurgNow(id) {
    const a = animalById(id); if (!a) return;
    run(() => { const r = logEntry({ type: "refuse", animal: a.name, date: today(), note: "Regurgitated", extra: { regurg: true } }); if (!r.ok) return { error: r.error }; refresh(); const b = model.byId[a.id]; return { msg: `Logged: ${a.name} Regurgitated${b && b.due ? ` · Next Meal ${M.pretty(b.due, today())}` : ""}` }; });
  }
  function archiveSold(id, on) {
    const a = model.byId[id]; if (!a || a.archived) { toast(a ? `${a.name} Is Already Archived` : "⚠️ Not Archived: That Animal Is Gone"); return; }
    run(() => { const u = updateAnimal(a, { archived: true, archivedWhy: "sold", archivedOn: on || today(), forSale: null }); return u.ok ? { msg: `${a.name} Archived As Sold` } : { error: u.error }; });
  }
  // Refused and Shed in one tap with Undo (corktrust #21); Add Details opens the new entry's Edit for a note or the shed's quality
  // What's Normal (free; corktrust #16): plain tips for the common species, the one that fits now first, plus the guide's note
  function normalHtml(a) {
    const t = !a.archived && M.tipsFor(a); if (!t || !t.species) return "";
    const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
    const first = a.status === "blue" ? t.blue : a.streak > 0 ? t.refuse : a.badShed ? t.shed : "";
    const ge = a.guide && G() && G().byId ? G().byId(a.guide) : null;
    const lines = [first, ...t.normal, ge && ge.note].filter(Boolean).filter((x, i, all) => all.indexOf(x) === i).map(cap);
    return `<div class="sect" role="heading" aria-level="2">What's Normal</div><div class="card"><ul class="tips">${lines.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`;
  }
  const refuseTip = (a) => { const t = M.tipsFor(a); return t && t.species && t.refuse ? t.refuse.charAt(0).toUpperCase() + t.refuse.slice(1) : ""; };
  function quickLog(id, type) {
    const a = animalById(id); if (!a) return;
    let rid = "";
    const blue = a.status === "blue";
    run(() => {
      const x = { type, animal: a.name, date: today() }; if (type === "shed") x.quality = "clean";
      const r = logEntry(x); if (!r.ok) return { error: r.error }; rid = r.id;
      const tip = type === "refuse" ? refuseTip(a) : "";
      return { msg: type === "refuse" ? `Logged: ${a.name} Refused${blue ? " · Still In Blue, Feeding Paused" : ""}${tip ? `. ${tip}` : ""}` : `Logged: ${a.name} Shed · ${M.QUALITY.clean}`, act: { label: "Add Details", fn: () => { const l = model.logs.find((e) => e.d.id === rid); if (l) openSheet("editlog", { uid: l.uid }); else toast("⚠️ That Entry Is Gone"); } } };
    });
  }
  function quickFeed(id) {
    const a = animalById(id); if (!a) return;
    run(() => feedNow(a));
  }
  function feedNow(a, left, on, extra) {
    const day = on || today();
    const fz0 = a.freezerItem && model.freezer.find((f) => f.id === a.freezerItem);
    const fz = fz0 && left ? { ...fz0, count: fz0.id in left ? left[fz0.id] : fz0.count } : fz0;
    const x = { type: "feed", animal: a.name, date: day }; if (a.prey) x.prey = a.prey;
    if (fz) x.freezer_item = fz.id; else x.from_shop = true;
    if (fz && !x.prey) x.prey = fz.name; // (always the feeder's name as the prey: corktrust #7)
    if (fz && fz.grams) x.grams = fz.grams;
    // (the quick Fed logs no dusting: the log never claims a powder nobody gave; Fed With… picks one, corktrust #4;
    // Done For All's Dusting row hands one in, E4 #15)
    if (extra) x.extra = extra;
    const r = logEntry(x); if (!r.ok) return { error: r.error };
    // the freezer never goes below 0: with none counted, the feed is logged and the count is left for a Recount
    // (a feeder already pulled for this feed isn't taken again)
    const had = fz && pulledFor(a), pull = fz && fz.count > 0 && !had;
    if (pull) { const r2 = logEntry({ type: "freezer", item: fz.id, kind: "pull", qty: 1, animal: a.name, date: day }); if (!r2.ok) return { error: r2.error }; }
    if (left && fz) left[fz.id] = Math.max(0, fz.count - (pull ? 1 : 0));
    return { id: r.id, msg: `Logged: ${a.name} Fed${x.extra ? ` · ${FD.dustName(x.extra.dust)}` : ""}${pull ? ` · ${fz.name} Taken From The Freezer (${fz.count - 1} Left)` : had ? ` · ${fz.name} Already Pulled` : fz ? ` · The Freezer Shows No ${fz.name} Left: Recount Or Log A Purchase` : ""}` };
  }
  function careDone(id, k) {
    const a = animalById(id), c = a && M.careOf(a).find((r) => r[0] === k); if (!a || !c) return;
    return run(() => { const r = logEntry({ type: "care", animal: a.name, what: c[2], date: today(), extra: { care: k } }); return r.ok ? { msg: `Logged: ${a.name} ${c[3] ? `${c[2]} Done` : c[2]}` } : { error: r.error }; });
  }
  // ---------- New Arrival Checklist: start, dismiss, check off (a feed step logs a feed; Weigh opens the weigh form) ----------
  // arrivalMark runs inside run(): it saves the step's state on the animal (ReptileLogic update, like Edit) → the step or {error}.
  // It writes onto the record's own `arrival` as saved, so fields a newer build added (to it or its steps) are kept.
  // opt.by: the log entry that checked it off; opt.auto: checked by a log entry, so an offered checklist stays offered
  const rawArrival = (a) => { const it = db.lists.animals.find((x) => x.uid === a.uid), r = it && M.P(it.description).arrival; return M.cleanArrival(r) ? r : null; };
  const plainObj = (o) => (o && typeof o === "object" && !Array.isArray(o) ? { ...o } : {});
  function arrivalMark(a, k, on, opt = {}) {
    const raw = rawArrival(a), arr = raw && M.cleanArrival(raw);
    const st = arr && arr.steps.find((x) => x.k === k); if (!st) return { error: "Not Saved: That Step Is Gone" };
    const done = plainObj(raw.done), by = plainObj(raw.by);
    if (on) done[k] = today(); else delete done[k];
    if (on && opt.by) by[k] = opt.by; else delete by[k];
    const changes = { arrival: { ...raw, state: opt.auto ? arr.state : "open", done, by } };
    // separating a new animal starts its quarantine (Quarantine on the animal page) from the arrival day
    if (on && k === "quar" && !a.qSince) Object.assign(changes, { qSince: arr.on, qEnded: false });
    const plan = L.update(db.forLogic(), { animal: a.name, changes }, stamp(), zone(now())); if (!plan.result.ok) return { error: plan.result.error };
    if (plan.updates[0]) plan.updates[0].item = a.uid;
    db.apply(plan); return { t: st.t, quar: !!changes.qSince };
  }
  // the step a weight on `date` checks off: the one the weigh form was opened for (k), else Weigh On Arrival when the
  // checklist isn't dismissed, isn't done yet and the weight is from the arrival day or later
  function arrivalWeighStep(a, date, k) {
    const arr = a.arrival; if (!arr) return "";
    const st = arr.steps.find((x) => (k ? x.k === k : x.log === "weight"));
    if (!st || arr.done[st.k] || (!k && (arr.state === "dismissed" || date < arr.on))) return "";
    return st.k;
  }
  function arrivalSet(id, state, msg) {
    const a = animalById(id), raw = a && rawArrival(a); if (!raw) return Promise.resolve(false);
    return run(() => { const plan = L.update(db.forLogic(), { animal: a.name, changes: { arrival: { ...raw, state } } }, stamp(), zone(now())); if (!plan.result.ok) return { error: plan.result.error }; if (plan.updates[0]) plan.updates[0].item = a.uid; db.apply(plan); return { msg }; });
  }
  // after a re-render, focus goes back to the same step (or the Done line once the last one is checked)
  function arrivalFocus(id, k) {
    const q = (s) => $("app").querySelector(s), cid = W.CSS && W.CSS.escape ? W.CSS.escape(id) : String(id).replace(/["\\]/g, "");
    const el = (k && q(`[data-act="arrstep"][data-id="${cid}"][data-k="${W.CSS && W.CSS.escape ? W.CSS.escape(k) : k}"]`)) || q(`[data-act="arrline"][data-id="${cid}"]`) || (!k && q(`[data-act="arrstep"][data-id="${cid}"]`));
    if (el) try { el.focus({ preventScroll: true }); } catch (e) { /* nothing to focus */ }
  }
  // the add toast's "Arrival Checklist": the animal's page with the checklist started
  function arrivalOpen(id) {
    const a = animalById(id); if (!a || !a.arrival) return;
    go(() => { ui.tab = "animals"; ui.more = null; ui.animal = id; ui.atab = "overview"; });
    if (a.arrival.state !== "open") arrivalSet(id, "open", "Arrival Checklist Started");
  }
  function arrivalStep(id, k) {
    const a = animalById(id), v = a && M.arrivalView(a.arrival, model.today, a.logs), st = v && v.steps.find((x) => x.k === k); if (!st) return;
    const back = () => arrivalFocus(id, k);
    if (st.done && st.auto) { toast(`Done From The Log: ${st.log === "weight" ? "Weighed" : "Fed Or Offered"} ${M.pretty(st.doneOn, model.today)}`); return; }
    if (st.done) { run(() => { const r = arrivalMark(a, k, false); return r.error ? r : { msg: `Not Done: ${r.t}` }; }, { icon: "↩️" }).then(back); return; }
    if (st.log === "weight" && a.trackWeight) { openSheet("log", { id, type: "weight", arr: k }); return; }
    run(() => {
      const f = st.log === "feed" && a.feedMode !== "none" ? feedNow(a) : null; if (f && f.error) return f;
      const r = arrivalMark(a, k, true, { by: f && f.id }); if (r.error) return r;
      return { msg: `Done: ${r.t}${f ? " · Feed Logged" : ""}${r.quar ? " · Quarantine Started" : ""}` };
    }).then(back);
  }
  function doseGiven(id) {
    const a = animalById(id); if (!a || !a.course) return;
    run(() => { const x = { type: "dose", animal: a.name, what: a.course.what, date: today() }; if (a.course.doseMl) x.extra = { doseMl: a.course.doseMl }; const r = logEntry(x); return r.ok ? { msg: `Logged: ${a.name} ${a.course.what} Dose (Day ${a.course.day} Of ${a.course.days})` } : { error: r.error }; });
  }
  function gearReplaced(id, name) {
    const a = animalById(id); if (!a) return;
    const act = ((a.gearList || []).find((g) => g.name === name) || {}).act || "Replaced";
    run(() => { const r = logEntry({ type: "gear", animal: a.name, what: name, date: today() }); return r.ok ? { msg: `Logged: ${a.name} ${name} ${act}` } : { error: r.error }; });
  }
  function supplyLevel(id, level) {
    const x = model.supplies.find((y) => y.id === id); if (!x) return;
    run(() => { const it = db.lists.supplies.find((y) => y.uid === x.uid); const d = M.P(it.description); d.level = level;
      // R7: a count the dashboard card keeps follows the level, so both apps say the same (Out = 0; Plenty clears a count at or
      // under Low At, which would read Low / Out on the card; Low keeps it, but clears a count of 0, which reads Out: R8 #17)
      const q = M.num(d.qty), lo = M.num(d.low) == null ? 0 : M.num(d.low);
      if (q != null && level === "out") d.qty = 0; else if (q != null && ((level === "ok" && q <= lo) || (level === "low" && q <= 0))) delete d.qty;
      d.updated = now(); d.v = (+d.v || 1) + 1; it.description = JSON.stringify(d); return { msg: `${x.name}: ${{ ok: "Plenty", low: "Low", out: "Out" }[level]}` }; }, { close: false });
  }
  function setAnimal(id, changes, msg) {
    const a = animalById(id); if (!a) return;
    run(() => { const plan = L.update(db.forLogic(), { animal: a.name, changes }, stamp(), zone(now())); if (!plan.result.ok) return { error: plan.result.error }; if (plan.updates[0]) plan.updates[0].item = a.uid; db.apply(plan); return { msg }; });
  }
  // Pro turns on (bought, restored, or found by the store check; the test build's switch too): every animal parked in
  // Archived at the free limit (archivedWhy "limit": an import, a restore or Pro ending parked it) comes back by itself, in
  // one save, with a toast naming the count and Undo (Stephen, Jan 1 2027). An animal the keeper archived (any other
  // archivedWhy, or none) stays where it is. render() watches for the change, so every way Pro turns on is covered.
  function proWatch() {
    const on = !!Gate.isPro(), was = proWas; proWas = on;
    if (on && was === false) { proBackTry = 0; setTimeout(autoBack, 0); }
  }
  function autoBack() {
    if (!model || !Gate.isPro() || !model.archived.some((a) => a.archivedWhy === "limit")) return;
    // (a save already running: tried again shortly, a few times)
    if (busy) { if (++proBackTry < 20) setTimeout(autoBack, 250); return; }
    bringBackAll({ auto: true });
  }
  // Bring Back All: the animals an import parked in Archived at the free limit, in one save (Undo puts them back)
  function bringBackAll(o = {}) {
    const list = model.archived.filter((a) => a.archivedWhy === "limit");
    if (!list.length) { if (!o.auto) toast("Nothing To Bring Back"); return; }
    const room = Gate.isPro() ? Infinity : Math.max(0, Gate.limit - model.active.filter((a) => !a.sample).length);
    if (list.length > room) { openSheet("pro", { why: "back" }); return; }
    run(() => {
      for (const a of list) { const plan = L.update(db.forLogic(), { animal: a.name, changes: { archived: false, archivedWhy: null, archivedOn: null } }, stamp(), zone(now())); if (!plan.result.ok) return { error: plan.result.error }; if (plan.updates[0]) plan.updates[0].item = a.uid; db.apply(plan); }
      const n = IM() ? IM().plural(list.length, "Animal") : list.length;
      return o.auto ? { icon: "♻️", msg: `${CFG.proName}: Brought Back ${n} From Archived` } : { msg: `Brought Back ${n}` };
    }, o.auto ? { close: false } : {}).then((ok) => { if (ok && ui.sheet && ui.sheet.kind === "pro") openSheet("pro", { why: ui.sheet.why }); });
  }
  function deleteAnimal(id) {
    const a = animalById(id); if (!a) return;
    run(() => {
      // its own history goes; freezer pulls and purchases / sales stay, so feeder counts and money don't change
      db.lists.log.filter((l) => { const e = M.P(l.description); return e.animalId === a.id && !["freezer", "expense", "sale"].includes(e.type); }).map((l) => l.uid).forEach((uid) => db.remove("log", uid, now()));
      // the kept entries let go of the animal (named in animalName), so a new animal given the same name (and id) later
      // doesn't take over its purchases and freezer pulls
      db.lists.log.forEach((l) => { const e = M.P(l.description); if (e.animalId === a.id) { e.animalId = null; e.animalName = a.name; e.updated = now(); e.v = (+e.v || 1) + 1; l.description = JSON.stringify(e); } });
      db.remove("animals", a.uid, now());
      ui.animal = null; return { msg: `Deleted ${a.name}` };
    }).then(async (ok) => { if (ok && photos[a.id]) { /* the photo file goes only once Undo is no longer possible: keep it */ } });
  }
  function deleteLog(uid) {
    const it = db.lists.log.find((x) => x.uid === uid); if (!it) return;
    const d = M.P(it.description);
    run(() => {
      db.remove("log", uid, now());
      // a feed taken from the freezer: its pull goes with it (logged in the same tap, same animal, same day, 1 ms later)
      let linked = 0;
      if (["feed", "refuse"].includes(d.type) && d.freezerItem) {
        const p = db.lists.log.find((x) => { const e = M.P(x.description); return e.type === "freezer" && e.kind === "pull" && e.item === d.freezerItem && e.animalId === d.animalId && e.date === d.date && Math.abs((e.ts || 0) - (d.ts || 0)) <= 5; });
        if (p) { db.remove("log", p.uid, now()); linked = 1; }
      }
      // a clutch or birth: its candlings, losses and hatches go with it
      const kids = BR && ["clutch", "birth"].includes(d.type) ? BR.dropChildren(d.id) : 0;
      // the entry had checked off an arrival step (Weigh On Arrival, the first feed): that step is not done any more
      const a = d.animalId && model.byId[d.animalId], ak = a && a.arrival && Object.keys(a.arrival.by).find((k) => a.arrival.by[k] === d.id);
      const un = ak ? arrivalMark(a, ak, false, { auto: true }) : null; if (un && un.error) return un;
      return { msg: `Deleted: ${d.animalId ? nameOf(d.animalId) + " " : ""}${M.LABEL[d.type] || "Entry"}${linked ? " (And Its Freezer Pull)" : ""}${kids ? ` (And Its ${kids} ${kids === 1 ? "Update" : "Updates"})` : ""}${un && a.arrival.state === "open" ? ` · Checklist: ${un.t} Not Done` : ""}` };
    }, { close: false });
  }
  // Add A Photo (cam: the phone's camera app, else the photo picker): the new photo joins the timeline and becomes the cover; the others are kept (Undo takes it out again)
  async function pickPhoto(id, cam) {
    const inp = $("photofile"); inp.value = "";
    if (cam) inp.setAttribute("capture", "environment"); else inp.removeAttribute("capture");
    inp.onchange = async () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      let url; try { url = await shrink(f); } catch (e) { toast("⚠️ Couldn't Use That Photo"); return; }
      await addPhotoUrl(id, url);
    };
    inp.click();
  }
  async function addPhotoUrl(id, url) {
    let at = null;
    const ok = await photoEdit(id, async () => { const before = await db.photoList(id); at = (await db.addPhoto(id, url, now())).at; return before; }, "Photo Added", { undone: () => db.purgePhoto(id, at) });
    if (ok && ui.animal === id && ui.atab !== "photos") { ui.atab = "photos"; render(); }
    return ok;
  }
  // a timeline change (change() returns the index before it, or null when the photo is gone), then the redraw and a
  // toast with Undo. opts.view: the photo the full view shows afterwards; opts.undone / opts.expired: after Undo / once
  // Undo has run out
  async function photoEdit(id, change, msg, opts = {}) {
    let before;
    try { before = await change(); } catch (e) { toast(`⚠️ Not Saved: ${e && e.message ? e.message : "The Phone Didn't Save"}`); return false; }
    if (!before) { toast("⚠️ That Photo Is Gone"); return false; }
    await photosChanged(id, opts.view);
    let undone = false;
    toast(`✅ ${msg}`, async () => {
      undone = true;
      try { await db.photoUndo(id, before); if (opts.undone) await opts.undone(); toast("↩️ Undone"); } catch (e) { toast("⚠️ Couldn't Undo: The Phone Didn't Save"); }
      await photosChanged(id, ui.sheet && ui.sheet.at);
    });
    if (opts.expired) setTimeout(() => { if (!undone) opts.expired(); }, 7600);
    return true;
  }
  async function photosChanged(id, view) {
    const c = await db.photo(id).catch(() => ""); if (c) photos[id] = c; else delete photos[id];
    pstats = null; await loadTl(id, true);
    render();
    const s = ui.sheet;
    if (s && s.id === id && (s.kind === "phview" || s.kind === "phcap")) {
      const t = tl[id] || [], at = view != null && t.some((e) => e.at === +view) ? +view : null;
      if (at != null) openSheet("phview", { id, at }); else closeSheet();
    } else if (s && s.id === id && s.kind === "phcmp") openSheet("phcmp", { id, a: s.a, b: s.b });
  }
  function photoStep(d) {
    const s = ui.sheet; if (!s || s.kind !== "phview") return;
    const t = tl[s.id] || [], i = t.findIndex((e) => e.at === s.at), j = i + d;
    if (i >= 0 && j >= 0 && j < t.length) openSheet("phview", { id: s.id, at: t[j].at });
  }
  function deletePhoto(id, at) {
    const t = tl[id] || [], i = t.findIndex((e) => e.at === at), e = t[i]; if (!e) return;
    const next = t[i + 1] || t[i - 1];
    // the file goes only once Undo has run out (purgePhoto never removes one that's back in the timeline)
    db.photoList(id).then((l) => {
      const legacy = !!(l.find((x) => x.at === at) || {}).legacy;
      photoEdit(id, () => db.removePhoto(id, at), `Photo From ${PT.dateText(at)} Deleted`, { view: next && next.at, expired: () => db.purgePhoto(id, at, legacy).catch(() => {}) });
    });
  }
  // the Before & After picture: both photos whole (letterboxed on a dark fill), the name, species, dates, how far apart
  const loadImg = (src) => new Promise((res, rej) => { const im = new Image(), to = setTimeout(() => rej(new Error("image")), 15000); im.onload = () => { clearTimeout(to); res(im); }; im.onerror = () => { clearTimeout(to); rej(new Error("image")); }; im.src = src; });
  async function beforeAfterPng(a, pr) {
    const c = D.createElement("canvas"), g = c.getContext && c.getContext("2d"); if (!g) throw new Error("canvas");
    const ims = await Promise.all(pr.map((e) => loadImg(e.data)));
    const info = { name: a.name, species: [a.species, a.morph].filter(Boolean).join(" · "), dates: pr.map((e) => PT.dateText(e.at)), ages: pr.map((e) => PT.animalAge(a, e.at)), apart: PT.apartText(pr[0].at, pr[1].at), brand: CFG.appName };
    const L2 = PT.shareLayout(ims.map((im) => ({ w: im.naturalWidth || im.width, h: im.naturalHeight || im.height })), info);
    c.width = L2.w; c.height = L2.h;
    const font = (o, size) => `${o.weight || 600} ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    const rr = (x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };
    for (const o of L2.ops) {
      if (o.op === "fill") { g.fillStyle = o.color; if (o.radius) { rr(o.x, o.y, o.w, o.h, o.radius); g.fill(); } else g.fillRect(o.x, o.y, o.w, o.h); }
      else if (o.op === "image") g.drawImage(ims[o.which], o.sx, o.sy, o.sw, o.sh, o.dx, o.dy, o.dw, o.dh);
      else if (o.op === "text" || o.op === "pill") {
        if (!o.text) continue;
        let size = o.size; g.font = font(o, size); while (size > 16 && g.measureText(o.text).width > L2.w - 100) { size -= 2; g.font = font(o, size); }
        g.textAlign = "center"; g.textBaseline = "middle";
        if (o.op === "pill") { const w = g.measureText(o.text).width + size * 1.4, h = size * 1.7; g.fillStyle = o.fillColor; rr(o.x - w / 2, o.y - h / 2, w, h, h / 2); g.fill(); }
        g.fillStyle = o.color; g.fillText(o.text, o.x, o.y);
      }
    }
    return c.toDataURL("image/png");
  }
  async function shareBeforeAfter() {
    const s = ui.sheet; if (!s || s.kind !== "phcmp") return;
    const a = model.byId[s.id], pr = a && PT.pair(tl[s.id] || [], s.a, s.b); if (!pr) return;
    try {
      const png = await beforeAfterPng(a, pr);
      const slug = String(a.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "animal";
      const how = await shareImage(`${SLUG}-${slug}-before-after.png`, png, `${a.name}: Before & After`);
      toast(how === "shared" ? "✅ Before & After Ready: Pick Where To Send It" : "✅ Before & After Picture Saved");
    } catch (e) { toast(e && /cancel/i.test(String(e.message)) ? "Picture Not Shared" : "⚠️ Couldn't Make The Picture"); }
  }
  // a photo kept whole (never cropped), at most 1600 px on its longest side
  function shrink(file) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onerror = () => rej(new Error("read"));
      r.onload = () => {
        const img = new Image();
        img.onerror = () => rej(new Error("image"));
        img.onload = () => {
          const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = D.createElement("canvas");
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL("image/jpeg", 0.85));
        };
        img.src = r.result;
      };
      r.readAsDataURL(file);
    });
  }
  // ---------- spreadsheets (CSV) ----------
  // (the Animals CSV's headings are the ones Import A Spreadsheet reads, so an export imports back as it was: test5986)
  // a cell that starts like a formula (= + - @) gets a leading ' so a spreadsheet shows it as text, never runs it
  const cell = (v) => { let t = v == null ? "" : String(v); if (/^[=+\-@\t\r]/.test(t) && !/^-?\d+(\.\d+)?$/.test(t)) t = "'" + t; return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const toCsv = (rows) => "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
  // (a parent in the Animals CSV: the animal's name, or the name typed for one that isn't yours; E18 #1)
  const parentOf = (a, k) => { const id = M.txt(a[k]), p = id && model.byId[id]; return p ? p.name : M.txt(a[k === "dam" ? "damName" : "sireName"]); };
  function csvOf(kind) {
    // (sample animals and their entries stay out of spreadsheets, as out of the backup file)
    let m = model;
    if (hasSamples()) { const keep = notSample(); m = M.build(Object.fromEntries(Object.entries(db.lists).map(([l, arr]) => [l, arr.filter((it) => keep(l, it))])), { today: today(), settings: db.settings }); }
    if (kind === "animals") return toCsv([["Name", "Species", "Morph", "Sex", "Hets", "Acquired", "Feeds Every (Days)", "Prey", "Freezer Feeder", "Enclosure", "Breeder / Source", "Last Fed", "Last Shed", "Weight (g)", "Weight (oz)", "Archived", "Notes", "Day Temps", "Night Temps", "Humidity", "Lineage", "Enclosure Type", "Enclosure Size", "Feeding Mode", "Last Weighed", "Care Targets", "Hatched", "Mother", "Father"]].concat(m.animals.map((a) => [a.name, a.species, a.morph, a.sex, a.hets, a.acquired, a.feedMode === "schedule" ? a.feedDays || 7 : "", a.prey, fzName(a.freezerItem), a.enclosure, a.source, a.lastFeed ? a.lastFeed.d.date : "", a.lastShed ? a.lastShed.d.date : "", a.lastW ? a.lastW.g : "", a.lastW ? M.g2oz(a.lastW.g) : "", a.archived ? "Yes" : "", a.notes].concat(["tempDay", "tempNight", "humidity", "lineage", "encType", "encSize"].map((k) => M.txt(a[k])), [a.feedMode === "none" ? "Not Tracked" : a.feedMode === "log" ? "Log Only" : "Schedule", a.lastW ? a.lastW.date : "", IM() ? IM().tgtText(a.tgt) : "", M.txt(a.hatched), parentOf(a, "dam"), parentOf(a, "sire")]))));
    if (kind === "log") return toCsv([["Date", "Animal", "What", "Details", "Weight (g)", "Prey", "Prey Weight (g)", "Shed", "Freezer Item", "Quantity", "Note"]].concat(m.logs.slice().reverse().map((l) => [l.d.date, nameOf(l.d.animalId), kindLabel(l), entryText(l), l.d.type === "weight" ? l.d.grams : "", l.d.prey, l.d.preyG, l.d.type === "shed" ? M.QUALITY[l.d.quality] || l.d.quality : "", l.d.item ? fzName(l.d.item) : l.d.freezerItem ? fzName(l.d.freezerItem) : "", l.d.qty != null ? l.d.qty : l.d.count, l.d.note])));
    const rows = m.money.spends.concat(m.money.sales).sort((a, b) => (b.d.sortKey || 0) - (a.d.sortKey || 0));
    return toCsv([["Date", "Type", "What", "Category", "Animal", "How Many", "Amount ($)", "Fees ($)", "Buyer", "Note"]].concat(rows.map((l) => [l.d.date, l.d.type === "sale" ? "Sale" : "Purchase", l.d.what || (l.d.type === "freezer" ? fzName(l.d.item) : ""), l.d.type === "freezer" ? "Food" : l.d.cat, nameOf(l.d.animalId), l.d.type === "freezer" ? l.d.qty : l.d.count, (+l.d.price).toFixed(2), l.d.fee ? (+l.d.fee).toFixed(2) : "", l.d.buyer, l.d.note])));
  }
  async function shareFile(name, text, mime, title) {
    const C = W.Capacitor, FS = C && C.Plugins && C.Plugins.Filesystem, SH = C && C.Plugins && C.Plugins.Share;
    W.__lastDownload = { name, text };
    if (C && C.isNativePlatform && C.isNativePlatform() && FS && SH) {
      const w = await FS.writeFile({ path: name, data: text, directory: "CACHE", encoding: "utf8" });
      await SH.share({ title, files: [w.uri], dialogTitle: title });
      return "shared";
    }
    if (!W.__noDownload) { const a = D.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; a.click(); }
    return "saved";
  }
  // a picture (PNG data URL): the share sheet on a phone, a download in a browser
  async function shareImage(name, dataUrl, title) {
    const C = W.Capacitor, FS = C && C.Plugins && C.Plugins.Filesystem, SH = C && C.Plugins && C.Plugins.Share;
    W.__lastDownload = { name, dataUrl };
    if (C && C.isNativePlatform && C.isNativePlatform() && FS && SH) {
      const w = await FS.writeFile({ path: name, data: dataUrl.slice(dataUrl.indexOf(",") + 1), directory: "CACHE" });
      await SH.share({ title, files: [w.uri], dialogTitle: title });
      return "shared";
    }
    if (!W.__noDownload) { const a = D.createElement("a"); a.href = dataUrl; a.download = name; a.click(); }
    return "saved";
  }
  // a PDF or image (base64) to share: the phone's share sheet, else a download in a browser
  async function shareBin(name, base64, mime, title) {
    const C = W.Capacitor, FS = C && C.Plugins && C.Plugins.Filesystem, SH = C && C.Plugins && C.Plugins.Share;
    W.__lastDownload = { name, base64, mime };
    if (C && C.isNativePlatform && C.isNativePlatform() && FS && SH) {
      const w = await FS.writeFile({ path: name, data: base64, directory: "CACHE" });
      await SH.share({ title, files: [w.uri], dialogTitle: title });
      return "shared";
    }
    if (!W.__noDownload) { const a = D.createElement("a"); a.href = `data:${mime};base64,${base64}`; a.download = name; D.body.appendChild(a); a.click(); a.remove(); }
    return "saved";
  }
  // the Pet Sitter Sheet (rsitter.js + the shared sitter.js): free; from More, or an animal's page (only that animal picked)
  function openSitter(only) {
    if (!W.CorkbarkSitter || !W.SitterSheet) { toast("⚠️ The Pet Sitter Sheet Couldn't Open"); return; }
    closeSheet();
    // saving the dates (Away Dates) redraws Today and the widget and reschedules the reminders at once (D2 C1)
    const redraw = () => { refresh(); render(); pushWidget(); scheduleReminders(); };
    W.CorkbarkSitter.open({ cfg: CFG, model: () => model, db, photo: (id) => photos[id] || "", loadGuide, lock, toast, shareBin, today, onSaved: redraw, onClose: redraw }, only ? { only } : {})
      .catch(() => toast("⚠️ The Pet Sitter Sheet Couldn't Open"));
  }
  async function doCsv(kind) {
    const label = { animals: "Animals", log: "Log", money: "Money" }[kind];
    try {
      const how = await shareFile(`${SLUG}-${kind}-${today()}.csv`, csvOf(kind), "text/csv", `${CFG.appName} ${label}`);
      toast(how === "shared" ? `✅ ${label} Spreadsheet Ready: Pick Where To Send It` : `✅ ${label} Spreadsheet Saved`);
    } catch (e) { toast(e && /cancel/i.test(String(e.message)) ? "Spreadsheet Not Shared" : "⚠️ Couldn't Make The Spreadsheet"); }
  }

  async function doExport() {
    try {
      const skip = hasSamples(), text = await db.exportBackup(new Date(now()), skip ? notSample() : null);
      const how = await shareFile(`${SLUG}-backup-${today()}.json`, text, "application/json", `${CFG.appName} Backup`);
      toast((how === "shared" ? "✅ Backup Ready: Pick Where To Keep It" : "✅ Backup File Saved") + (skip ? " · Sample Animals Left Out" : ""));
    } catch (e) { toast(e && /cancel/i.test(String(e.message)) ? "Backup Not Shared" : "⚠️ Couldn't Make The Backup File"); }
  }
  function doImport() {
    const inp = $("backupfile"); inp.value = "";
    inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return; if (f.size > 400 * 1024 * 1024) { toast("⚠️ That File Is Too Big For A Backup"); return; } const r = new FileReader(); r.onload = () => importText(String(r.result)); r.onerror = () => toast("⚠️ Couldn't Read That File"); r.readAsText(f); };
    inp.click();
  }
  function importText(text) {
    const ho = IM() ? IM().readHandover(text, { today: today() }) : null;
    if (ho) return ho.ok ? openSheet("handover", { h: ho }) : toast(`⚠️ ${ho.error}`);
    const info = S.readBackup(text);
    if (!info.ok) return toast(`⚠️ ${info.error}`);
    openSheet("restore", { info });
  }
  // Restore replaces everything, so a copy of what was on the phone (a backup file's content, photos included) is kept
  // first in before-restore.json: Undo Restore on the toast brings it back (a wrong or old file never costs the data).
  // When the copy can't be kept, nothing changes.
  async function doRestore(info, undoing) {
    if (!undoing) {
      try { const copy = await db.exportBackup(new Date(now())); await db.backend.write("before-restore.json", copy); if ((await db.backend.read("before-restore.json")) !== copy) throw new Error("not saved"); }
      catch (e) { toast("⚠️ Not Restored: A copy of what's on this phone couldn't be kept first, so nothing changed."); return false; }
    }
    const msg = undoing ? "↩️ Restore Undone" : `✅ Restored ${info.counts.animals} ${info.counts.animals === 1 ? "Animal" : "Animals"} And ${info.counts.log} Log ${info.counts.log === 1 ? "Entry" : "Entries"}${info.counts.damaged ? ` · ${info.counts.damaged} Damaged ${info.counts.damaged === 1 ? "Record" : "Records"} Left Out` : ""}${info.counts.dupes ? ` · ${info.counts.dupes} ${info.counts.dupes === 1 ? "Duplicate" : "Duplicates"} Left Out` : ""}`;
    let capped = 0;
    const ok = await run(() => { db.lists = info.lists; db.settings = info.settings; if (!undoing) capped = capRestored(db.lists); return { msg: msg.slice(msg.indexOf(" ") + 1) + (capped ? cappedText(capped) : "") }; }, { noUndo: true, icon: msg.slice(0, msg.indexOf(" ")) });
    /*@test*/if (ok && LINK) LINK.imported(!undoing);/*@end-test*/
    if (ok) {
      // a newer backup has every photo (timeline); an older one has each animal's one photo
      const tlb = info.timeline || {};
      for (const [id, t] of Object.entries(tlb)) { try { await db.setTimeline(id, t); const c = t.find((e) => e.cover) || t[0]; photos[id] = c.data; delete tl[id]; } catch (e) { /* the lists are what matter */ } }
      for (const [id, p] of Object.entries(info.photos)) { if (tlb[id]) continue; try { await db.setPhoto(id, p); photos[id] = p; delete tl[id]; } catch (e) { /* the lists are what matter */ } }
      // Undo Restore: an animal that had no photo before the restore has none again
      if (undoing) for (const it of db.lists.animals) { const id = (JSON.parse(it.description || "{}") || {}).id; if (id && !tlb[id] && !info.photos[id]) { try { await db.setTimeline(id, []); delete photos[id]; delete tl[id]; } catch (e) { /* kept */ } } }
      // a restore (From A File or Cloud Backup) with the Daily Reminder on asks for notifications on a phone never asked
      // (Duet E12 #1, E16 blocker 1); refused, the restore's own toast says so (its Undo Restore stays) and Settings shows it
      let remNote = "";
      if ((db.settings.remind || {}).on) { remWarned = true; await remCheck().catch(() => null); if (remBlocked()) remNote = ` · 🔕 Reminders Blocked: Turn On Notifications In ${iosApp() ? "Settings › Notifications" : "Android Settings"}`; }
      if (!undoing && db.damagedKept && db.damagedKept.length) await db.clearDamaged().catch(() => {}); // (a backup is back: the Automatic Backup may run again)
      pstats = null; ui.more = null; ui.tab = "animals"; render();
      if (!undoing) toast(msg + (capped ? cappedText(capped) : "") + remNote, undoRestore);
    }
    return ok;
  }
  // Free on a restored backup (D5): the first Gate.limit active animals (samples aside) stay active, the rest are kept
  // archived with their history, as Import A Spreadsheet does. Pro (the restored test switch included) keeps them all.
  const overLimit = (lists) => (Gate.isPro() ? 0 : Math.max(0, (lists.animals || []).filter((it) => { const r = recOf(it); return !r.archived && r.sample !== true; }).length - Gate.limit));
  // (E4 #14: what this phone has that the file doesn't, said before the restore: another phone's backup takes it away)
  function restoreLoss(s) {
    if (s.loss !== undefined) return s.loss;
    const ids = (l) => new Set(((s.info.lists && s.info.lists[l]) || []).map((it) => recOf(it).id).filter(Boolean));
    const fl = ids("log"), fa = ids("animals"), ff = ids("freezer");
    // (the sample animals' entries are made up too: never counted as the keeper's data that would be lost: E15 #4)
    const sampleIds = new Set(db.lists.animals.map(recOf).filter((r) => r.sample && r.id).map((r) => r.id));
    const nl = db.lists.log.filter((it) => { const r = recOf(it); return r.id && !r.sample && !sampleIds.has(r.animalId) && !fl.has(r.id); }).length;
    const na = db.lists.animals.filter((it) => { const r = recOf(it); return r.id && !r.sample && !fa.has(r.id); }).length;
    // (the freezer's feeder sizes too: E16 #5)
    const nf = (db.lists.freezer || []).filter((it) => { const r = recOf(it); return r.id && !r.sample && !ff.has(r.id); }).length;
    const bits = [na ? `${na} ${na === 1 ? "animal" : "animals"}` : "", nl ? `${nl} log ${nl === 1 ? "entry" : "entries"}` : "", nf ? `${nf} feeder ${nf === 1 ? "size" : "sizes"} in the freezer` : ""].filter(Boolean), n = na + nl + nf;
    s.loss = bits.length ? `${bits.length > 2 ? `${bits.slice(0, -1).join(", ")} and ${bits[bits.length - 1]}` : bits.join(" and ")} on this phone ${n === 1 ? "isn't" : "aren't"} in this backup and would be lost (Undo Restore brings ${n === 1 ? "it" : "them"} back).` : "";
    return s.loss;
  }
  function capRestored(lists) {
    if (!overLimit(lists)) return 0;
    let n = 0, out = 0;
    (lists.animals || []).forEach((it) => {
      const r = recOf(it); if (r.archived || r.sample === true) return;
      if (++n <= Gate.limit) return;
      // (E4 #8: parked for the limit, as an import parks them: "Over The Free Limit", and Pro's Bring Back All counts them)
      it.description = JSON.stringify({ ...r, archived: true, archivedWhy: "limit", archivedOn: today(), updated: now() }); out++;
    });
    return out;
  }
  const cappedText = (n) => ` · ${n} Kept In Archived Animals (Free Keeps ${Gate.limit} Active)`;
  async function undoRestore() {
    const t = await db.backend.read("before-restore.json").catch(() => null), info = t ? S.readBackup(t) : null;
    if (!info || !info.ok) { toast("⚠️ Couldn't Undo: There's no copy from before the restore."); return; }
    await doRestore(info, true);
  }
  let buildTaps = 0;

  // Cloud Backup's card (cloudui.js: its buttons carry data-cb)
  D.addEventListener("click", (ev) => { const el = ev.target.closest("[data-cb]"); if (el && CB && !el.disabled) CB.tap(el); });
  D.addEventListener("click", (ev) => {
    const el = ev.target.closest("[data-act]"); if (!el) return;
    const act = el.dataset.act, id = el.dataset.id;
    stepNote(el, act);
    if (act === "sheetbg") { if (ev.target === el) { if (ui.sheet && ui.sheet.dirty) toast("Tap Cancel To Throw Away What You Typed"); else closeSheet(); } return; }
    // a second tap of a double tap that closed a sheet doesn't land on what was under it (a bottom tab)
    const real = ev.isTrusted || W.__trustTaps;
    if (real && Date.now() - closedAt < 450 && !el.closest(".sheet")) return;
    // one-tap actions ignore a repeat within 1.5 s (a double tap logs once)
    if (act === "arrstep" && real && Date.now() - arrAt < 600) return;
    if (["quickfeed", "quickblue", "regurg", "pullnow", "pullall", "caredone", "carenow", "jobdone", "dosegiven", "gearrep", "suplevel", "qend", "arrstep", "arrstart", "arrdismiss", "bulbchg"].includes(act) && real) { const key = act + ":" + id + ":" + (el.dataset.care || el.dataset.job || el.dataset.g || el.dataset.b || el.dataset.v || el.dataset.k || ""); if (lastQuick.k === key && Date.now() - lastQuick.t < 1500) return; lastQuick = { k: key, t: Date.now() }; }
    // tap-twice actions: the first tap arms, a tap elsewhere disarms. The second tap of a double tap (within 500 ms of arming)
    // is never the confirm (Duet E13 #5, as the cards' shared.js _armFresh): it is ignored, and the button stays armed.
    const armFresh = () => real && Date.now() - armedAt < 500;
    if (["delsup", "jobdel", "delbulb", "dellog", "archive", "delanimal", "archwhy", "gvdel"].includes(act) && armFresh()) return;
    if (["delsup", "jobdel", "delbulb", "dellog", "archive", "delanimal", "gvdel"].includes(act)) {
      const k = act === "dellog" ? "del:" + el.dataset.uid : act === "archive" ? "arch:" + id : act === "jobdel" ? "jobdel:" + el.dataset.job : act === "delbulb" ? "delbulb:" + el.dataset.b : act + ":" + id; // (gvdel: rgovee.js arms "gvdel:<animal id>")
      if (ui.open !== k) armedAt = Date.now();
    }
    if (act === "delsup") {
      if (ui.open !== "delsup:" + id) { ui.open = "delsup:" + id; el.classList.remove("danger"); el.classList.add("arm"); el.textContent = "Tap Again To Remove"; return; }
      ui.open = null; const x = model.supplies.find((y) => y.id === id);
      if (x) run(() => { db.remove("supplies", x.uid, now()); return { msg: `Removed ${x.name}` }; });
      return;
    }
    if (act === "jobdel") {
      if (ui.open !== "jobdel:" + el.dataset.job) { ui.open = "jobdel:" + el.dataset.job; el.classList.remove("danger"); el.classList.add("arm"); el.textContent = "Tap Again To Delete"; toast("Tap Again To Delete This Job"); return; }
      ui.open = null; jobDelete(id, el.dataset.job); return;
    }
    if (act === "delbulb") {
      if (ui.open !== "delbulb:" + el.dataset.b) { ui.open = "delbulb:" + el.dataset.b; el.classList.remove("danger"); el.classList.add("arm"); el.textContent = "Tap Again To Remove"; return; }
      ui.open = null; removeBulb(id, el.dataset.b); return;
    }
    const armKey = act === "dellog" ? "del:" + el.dataset.uid : act === "archive" ? "arch:" + id : act === "delanimal" ? "delanimal:" + id : null;
    if (armKey) {
      if (ui.open !== armKey) { ui.open = armKey; render(); return; }
      ui.open = null;
      if (act === "dellog") deleteLog(el.dataset.uid); else if (act === "archive") setAnimal(id, { archived: true, archivedOn: today(), forSale: null }, `Archived ${animalById(id).name}`); else deleteAnimal(id);
      return;
    }
    // a tap elsewhere disarms; the armed row is redrawn too, so it no longer says Tap Again (D2 C2). After this tap's
    // own action, which may open a sheet over it (render() draws only the page behind)
    if (GV && act === "gvdel" && GV.click(act, el)) return; // (its own Tap Again, before a tap elsewhere disarms)
    if (ui.open && !el.closest(".sheet")) { ui.open = null; Promise.resolve().then(() => { if (!ui.open) render(); }); }
    if (el.closest(".hintcard")) seeHint("first"); // a tap on the first-animal card's buttons puts it away
    if (BR && act.startsWith("br") && BR.click(act, el)) return;
    if (GN && act.startsWith("gen") && GN.click(act, el)) return;
    if (FD && act.startsWith("cf") && FD.click(act, el)) return;
    if (GV && act.startsWith("gv") && GV.click(act, el)) return;
    switch (act) {
      case "tab": go(() => { ui.tab = el.dataset.t; ui.animal = null; ui.more = null; ui.clutch = null; }); break;
      case "animal": seeHint("first"); go(() => { ui.animal = id; ui.atab = "overview"; ui.clutch = null; }); break;
      case "back": back(); break;
      case "sheetback": sheetBack(); break;
      case "atab": ui.atab = el.dataset.t; ui.gsel = null; render(); break;
      case "sharea": openShare(id); break;
      case "shareenc": openShare(id, "enc"); break;
      case "shlay": case "shtheme": case "shtog": case "shwhat": shareTweak(act, el.dataset.v); break;
      case "shgo": doShare(); break;
      case "forsale": openSheet("forsale", { id }); if (model.byId[id] && model.byId[id].guide) loadGuide().catch(() => {}); break;
      case "fspic": { const t = ui.sheet; if (!t || t.kind !== "forsale") break; const sid = t.id; Promise.resolve(saveForSale(t, { close: false })).then((ok) => { if (ok) shareForSalePic(sid); }); break; }
      case "fsoff": { const t = ui.sheet, a = t && model.byId[t.id]; if (a) run(() => { const r = updateAnimal(a, { forSale: null }); return r.ok ? { msg: `${a.name} Taken Off The For Sale List` } : { error: r.error }; }); break; }
      case "fssold": { const t = ui.sheet, a = t && model.byId[t.id]; if (!a) break; const fs = forSaleOf(a) || {}; closeSheet(); openSheet("money", { sale: true, animalId: a.id, what: a.name, price: fs.price }); break; }
      case "salelist": shareSaleList(); break;
      case "handover": shareHandover(id); break;
      case "labelopen": openSheet("label", { id, copies: 1, which: "one" }); break;
      case "lbwhich": case "lbcopies": { const t = ui.sheet; if (!t || t.kind !== "label") break; openSheet("label", { ...t, ...(act === "lbwhich" ? { which: el.dataset.v } : { copies: +el.dataset.v }) }); const b = $("sheethost").querySelector(`[data-act="${act}"][data-v="${el.dataset.v}"]`); if (b) b.focus({ preventScroll: true }); break; }
      case "lbgo": shareLabels(); break;
      case "addfile": doAddFile(); break;
      case "imsheet": { const t = ui.sheet; if (t && t.kind === "import") openImport({ name: t.name, sheets: t.sheets, si: +el.dataset.v, animalId: t.animalId }); break; }
      case "imorder": { const t = ui.sheet; if (t && t.kind === "import") { openImport({ name: t.name, sheets: t.sheets, si: t.si, order: el.dataset.v, animalId: t.animalId }); const b = $("sheethost").querySelector(`[data-act="imorder"][data-v="${el.dataset.v}"]`); if (b) b.focus({ preventScroll: true }); } break; }
      case "shipshow": { const p = el.dataset.v, box = $(`${p}_ship`); if (box) { box.classList.remove("hidden"); el.classList.add("hidden"); const d = $(`${p}_shipdate`); if (d) { if (!d.value) d.value = today(); d.focus(); } } break; }
      case "archwhy": { const a = animalById(id); if (a) setAnimal(id, { archived: true, archivedWhy: el.dataset.v, archivedOn: today(), forSale: null }, `Archived ${a.name}: ${whyLabel(el.dataset.v)}`); break; }
      case "outagelog": outageLog(); break;
      case "gpt": chartTap(el, ev); break;
      case "gstep": chartStep(el); break;
      case "hwin": ui.hwin = +el.dataset.v === 168 ? 168 : 24; if (ui.gsel && /^h/.test(ui.gsel.c)) ui.gsel = null; render(); break;
      case "agroup": { ui.group = el.dataset.g; render(); const b = $("app").querySelector(`[data-act="agroup"][data-g="${String(el.dataset.g).replace(/["\\]/g, "\\$&")}"]`); if (b) b.focus({ preventScroll: true }); break; } // (focus stays on the chip: E8 #2)
      case "kview": { const ok = W.APPKIT.pref(VIEW_KEY, el.dataset.kview) != null; render(); const b = $("app").querySelector(`[data-kview="${el.dataset.kview}"]`); if (b) b.focus({ preventScroll: true }); toast(ok ? `✅ Showing Animals As ${el.dataset.kview === "cards" ? "Photo Cards" : "A List"}` : "⚠️ Couldn't Keep That Choice On This Phone"); break; }
      case "studio": openStudio(id); break;
      case "whatsnew": if (!AUL) startUpdates(); if (AUL) AUL.openList().catch(() => toast("⚠️ Couldn't Open What's New")); else toast("⚠️ Couldn't Open What's New"); break;
      case "autorestore": autoRestore(el.dataset.v === "older" ? "older" : "latest"); break;
      case "autoshare": autoShare(); break;
      case "addanimal": if (!Gate.canAddActive(model)) { openSheet("pro", { why: "add" }); if (billing) billing.loadPrices().catch(() => {}); } else openSheet("animal"); break;
      case "editanimal": openSheet("animal", { id }); break;
      case "log": { const k = el.dataset.kind; if (BR && BR.openFor(k, id || ui.animal || "")) break; openSheet("log", { id: id || (ui.animal || ""), type: k && k !== "more" ? k : "feed" }); break; }
      case "quickfeed": quickFeed(id); break;
      case "quickrefuse": quickLog(id, "refuse"); break;
      case "quickshed": quickLog(id, "shed"); break;
      case "regurg": regurgNow(id); break;
      case "quickblue": { const a = animalById(id); if (a) run(() => { const r = logEntry({ type: "blue", animal: a.name, date: today() }); return r.ok ? { msg: `Logged: ${a.name} In Blue · Feeding Paused Until The Shed` } : { error: r.error }; }); break; }
      case "pullnow": pullNow(id); break;
      case "pullall": pullAll(); break;
      case "bkout": { const row = el.closest(".bulkrow"); row.querySelectorAll('[data-act="bkout"]').forEach((b) => b.setAttribute("aria-pressed", String(b === el))); const cb = row.querySelector("input"); if (cb) cb.checked = el.dataset.v === "fed"; row.classList.toggle("bkoff", el.dataset.v !== "fed"); { const host = $("sheethost"), on = [...host.querySelectorAll('[data-act="bkout"][aria-pressed="true"]')].map((b) => b.dataset.v), sv = host.querySelector('[data-act="save"]'); if (sv) sv.textContent = feedCountLabel(on.filter((v) => v === "fed").length, on.filter((v) => v === "refuse").length); } break; }
      case "bulk": openSheet("bulk", { key: el.dataset.k }); break;
      case "batch": openSheet("batch", { what: el.dataset.w, clutch: el.dataset.clutch || "" }); break;
      case "catchup": openSheet("catchup"); break;
      case "catchupno": ui.catchupOff = model.today; render(); toast("Hidden For Today"); break;
      case "awayoff": setAway("off", model.away && model.away.key, "I'm Back: Due Dates Count As Usual"); break;
      case "awayon": setAway("off", "", model.away ? `I'm Away Until ${M.pretty(model.away.last, model.today)}: Nothing Shows As Late` : "I'm Away"); break;
      case "awayseen": setAway("seen", model.away && model.away.key, "Welcome Back Card Put Away"); break;
      case "arrstart": arrAt = Date.now(); arrivalSet(id, "open", "Arrival Checklist Started").then(() => arrivalFocus(id, "")); break;
      case "arrdismiss": arrAt = Date.now(); arrivalSet(id, "dismissed", "Arrival Checklist Dismissed"); break;
      case "arrstep": arrivalStep(id, el.dataset.k); break;
      case "arrline": ui.arrOpen = ui.arrOpen === id ? null : id; render(); arrivalFocus(id, ""); break;
      case "caredone": case "carenow": careDone(id, el.dataset.care); break;
      case "jobadd": if (model.byId[id] && !model.byId[id].archived) openSheet("job", { id }); break;
      case "jobedit": if (model.byId[id] && !model.byId[id].archived) openSheet("job", { id, job: el.dataset.job }); break;
      case "jobdone": jobDone(id, el.dataset.job); break;
      case "jobpause": jobPause(id, el.dataset.job); break;
      case "bringall": bringBackAll(); break;
      case "lapsekeep": lapseKeep(); break;
      case "lapsepro": openSheet("pro", { why: "lapse" }); break;
      case "unarchive": if (!Gate.canAddActive(model)) openSheet("pro", { why: "back" }); else setAnimal(id, { archived: false, archivedWhy: null, archivedOn: null }, `${animalById(id).name} Is Back`); break;
      case "photo": seeHint("first"); openSheet("photosrc", { id }); break;
      case "samples": addSamples(); break;
      case "samplesclear": clearSamples(); break;
      case "sampleskeep": keepSamples(); break;
      case "hintok": seeHint("first"); render(); break;
      case "phcam": case "phlib": { const pid = ui.sheet && ui.sheet.id; closeSheet(); if (pid) pickPhoto(pid, act === "phcam"); break; }
      case "phview": { const at = +el.dataset.at; loadTl(id).then(() => openSheet("phview", { id, at })); break; }
      case "phstep": photoStep(+el.dataset.v); break;
      case "phcover": { const s = ui.sheet; if (s && s.kind === "phview") photoEdit(s.id, () => db.setCover(s.id, s.at), "Cover Photo Set", { view: s.at }); break; }
      case "phcap": { const s = ui.sheet; if (s && s.kind === "phview") openSheet("phcap", { id: s.id, at: s.at }); break; }
      case "phdel": { const s = ui.sheet; if (!s || s.kind !== "phview") break; if (!s.arm) { openSheet("phview", { id: s.id, at: s.at, arm: true }); break; } deletePhoto(s.id, s.at); break; }
      case "phcompare": loadTl(id).then((t) => { const p = PT.defaultPair(t); if (p) openSheet("phcmp", { id, a: p[0], b: p[1] }); else toast("Add A Second Photo To Compare"); }); break;
      case "phpick": { const s = ui.sheet; if (!s || s.kind !== "phcmp") break; const at = +el.dataset.at, n = { a: s.a, b: s.b }; const w = el.dataset.w, o = w === "a" ? "b" : "a"; if (n[o] === at) n[o] = n[w]; n[w] = at; const pr = PT.pair(tl[s.id] || [], n.a, n.b); if (pr) openSheet("phcmp", { id: s.id, a: pr[0].at, b: pr[1].at }); break; }
      case "phshare": shareBeforeAfter(); break;
      case "sitter": openSitter(id); break;
      case "purchase": openSheet("money", { sale: false }); break;
      case "sale": openSheet("money", { sale: true }); break;
      case "lfilter": ui.logFilter = el.dataset.f; ui.logShow = 60; render(); break;
      case "logmore": ui.logShow += 100; render(); break;
      case "moneymore": ui.moneyShow += 100; render(); break;
      case "moneyall": ui.moneyAll = true; render(); { const h = [...$("app").querySelectorAll(".k-sect")].find((x) => x.textContent === "All Money"); if (h) { h.setAttribute("tabindex", "-1"); h.focus(); } } break;
      case "kmonth": if (el.disabled) break; ui.moneyYm = el.dataset.kmonth; render(); { const b = $("app").querySelector(`.k-month [data-kmonth]${el.closest(".k-month") ? `[aria-label="${el.getAttribute("aria-label")}"]` : ""}`); if (b && el.closest(".k-month")) b.focus({ preventScroll: true }); } break;
      case "fzadd": openSheet("fzitem"); break;
      case "fzedit": openSheet("fzitem", { id }); break;
      case "fzunhide": { const f = model.allFreezer.find((x) => x.id === id); if (f) run(() => { const it = db.lists.freezer.find((x) => x.uid === f.uid); const d = M.P(it.description); d.unused = false; d.updated = now(); d.v = (+d.v || 1) + 1; it.description = JSON.stringify(d); return { msg: `${f.name} Is Back In The Freezer List` }; }, { close: false }); break; }
      case "fzbuy": openSheet("fzbuy", { id, qty: /^\d{1,6}$/.test(el.dataset.qty || "") ? +el.dataset.qty : null }); break;
      case "fzcount": openSheet("fzcount", { id }); break;
      case "setfd": run(() => { db.settings.feedDay = +el.dataset.v; return { msg: `Feeding Day: ${+el.dataset.v < 0 ? "Any Day" : M.WEEKDAYS[+el.dataset.v]}` }; }, { close: false }); break;
      case "mdday": case "mdmode": {
        const mc = M.maintClean(db.settings.maint), v = el.dataset.v;
        if (act === "mdday") { const d = +v; mc.days = mc.days.includes(d) ? mc.days.filter((x) => x !== d) : mc.days.concat(d).sort((x, y) => x - y); } else mc.mode = v;
        run(() => { db.settings.maint = mc; const l = M.maintLabel(mc); return { msg: l ? `Maintenance Days: ${l}` : "Maintenance Days Off" }; }, { close: false });
        break;
      }
      case "setrd": run(() => { db.settings.retryDays = +el.dataset.v; return { msg: `After A Refusal: ${el.dataset.v} Days` }; }, { close: false }); break;
      case "export": doExport(); break;
      case "import": doImport(); break;
      case "probuy": if (billing) billing.buy(el.dataset.v).then(() => { if (ui.sheet && ui.sheet.kind === "pro") openSheet("pro", { why: ui.sheet.why }); }); break;
      // the Pro sheet's links (E9 #4: Apple 3.1.2 wants the Terms Of Use and the Privacy Policy in the app) and Redeem A Code (E9 #8)
      case "proterms": case "proprivacy": { const u = act === "proterms" ? APPLE_EULA : PRIVACY_URL; W.__lastOpen = u; const B = W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.Browser; if (B && B.open) B.open({ url: u }).catch(() => toast("⚠️ Couldn't Open The Page: Check The Connection, Then Try Again")); else if (!W.__noDownload) W.open(u, "_system"); break; }
      case "proredeem": if (billing) billing.redeem(); break;
      case "prorestore": if (billing) billing.restore().then(() => { if (ui.sheet && ui.sheet.kind === "pro") openSheet("pro", { why: ui.sheet.why }); }); break;
      case "promanage": { const NP = W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.NativePurchases; if (build.store === "ios" && NP && NP.manageSubscriptions) NP.manageSubscriptions().catch(() => toast("⚠️ Couldn't Open Subscriptions: Open Settings, Tap Your Name, Then Subscriptions")); else { const u = iosApp() ? W.ReptileBilling.IOS_MANAGE : W.ReptileBilling.MANAGE(CFG.appId, (CFG.products || {}).sub); W.__lastOpen = u; if (!W.__noDownload) W.open(u, "_system"); } break; }
      /*@test*/
      case "protest": db.settings.pro = !Gate.isPro(); run(() => ({ msg: Gate.isPro() ? `${CFG.proName} Unlocked (Test Build)` : `${CFG.proName} Off (Test Build)` }), { noUndo: true }); break;
      case "buildline": if (LINK) { LINK.tap(); break; } if (++buildTaps >= 7) { buildTaps = 0; toast("Home Assistant Link Isn't In This Version Yet"); } break;
      /*@end-test*/
      case "dosegiven": doseGiven(id); break;
      case "gearrep": gearReplaced(id, el.dataset.g); break;
      case "geargo": { const b = [...$("app").querySelectorAll('[data-act="gearrep"]')].find((x) => x.dataset.g === el.dataset.g); if (b) { try { (b.closest(".trow") || b).scrollIntoView({ block: "center" }); } catch (e) { /* no scroll */ } b.focus({ preventScroll: true }); } break; }
      case "bulbchg": bulbChanged(id, el.dataset.b); break;
      case "bulbadd": openSheet("bulb", { id }); break;
      case "bulbedit": openSheet("bulb", { id, b: el.dataset.b }); break;
      case "pickbk": if (ui.sheet && ui.sheet.kind === "bulb") openSheet("bulb", { id: ui.sheet.id, bk: el.dataset.v, ...bulbTyped(), dirty: ui.sheet.dirty }); break;
      case "pickbt": if (ui.sheet && ui.sheet.kind === "bulb") { const t0 = M.bulbType(pressed("pickbt") || "t5"), typed = bulbTyped(); if (typed.mon === String(t0[2])) typed.mon = null; openSheet("bulb", { ...ui.sheet, bt: el.dataset.v, ...typed, keepInit: true }); } break;
      case "pickstr": { const inp = $("b_str"); if (inp) inp.value = el.dataset.v; el.parentNode.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b === el)); if (ui.sheet) ui.sheet.dirty = true; break; }
      case "brumstart": case "brumend": openSheet("brum", { id }); break;
      case "vetopen": openVet(id); break;
      case "vetinfo": if (model.byId[id]) openSheet("vetinfo", { id }); break;
      case "vetmon": case "vetph": { const s = ui.sheet; if (!s || s.kind !== "vet") break; const p = { months: act === "vetmon" ? +el.dataset.v : s.months, photo: act === "vetph" ? el.dataset.v === "1" : s.photo }; vetSave(p); openSheet("vet", { id: s.id, ...p, pg: 0 }); break; }
      case "vetpg": { const s = ui.sheet; if (s && s.kind === "vet") openSheet("vet", { ...s, pg: Math.max(0, +el.dataset.v) }); break; }
      case "vetpdf": vetShare(false); break;
      case "vetimg": vetShare(true); break;
      case "qend": setAnimal(id, { qEnded: true }, `${animalById(id).name}: Quarantine Ended`); break;
      case "suplevel": supplyLevel(id, el.dataset.v); break;
      case "supadd": openSheet("supply"); break;
      case "supedit": openSheet("supply", { id }); break;
      case "csv": doCsv(el.dataset.v); break;
      case "search": openSheet("search"); break;
      case "mainmenu": openSheet("mainmenu"); break;
      case "clrdamaged": { db.clearDamaged().then(() => { render(); toast("✅ Automatic Backup Resumed"); }, () => toast("⚠️ Couldn't Clear The Damaged Copy: Try Again")); break; }
      case "menugo": { const v = el.dataset.v || ""; closeSheet(); if (v === "purchase" || v === "sale") openSheet("money", { sale: v === "sale" }); else if (v.startsWith("batch:")) openSheet("batch", { what: v.slice(6) }); else if (v.startsWith("more:")) go(() => { ui.tab = "more"; ui.animal = null; ui.more = v.slice(5); ui.clutch = null; }); break; }
      case "srclear": { const q = $("q_text"); if (q) { q.value = ""; if (ui.sheet) ui.sheet.q = ""; $("q_res").innerHTML = searchHtml(""); q.focus(); } break; }
      case "srani": closeSheet(); go(() => { ui.animal = id; ui.atab = "overview"; ui.clutch = null; }); break;
      case "srlog": if (BR && BR.openEdit(el.dataset.uid)) break; openSheet("editlog", { uid: el.dataset.uid }); break;
      case "remon": setReminder(el.dataset.v === "1"); break;
      case "remhour": setReminder(true, +el.dataset.v); break;
      case "remeach": setRemEach(el.dataset.v === "1"); break;
      case "editlog": if (BR && BR.openEdit(el.dataset.uid)) break; openSheet("editlog", { uid: el.dataset.uid }); break;
      case "pickr": el.parentNode.querySelectorAll("button").forEach((b) => { const on = b === el; b.setAttribute("aria-pressed", on); }); break;
      case "close": closeSheet(); break;
      case "save": saveSheet(); break;
      // Add And Start Another (a keeper with a rack of vivs): saved, then a fresh sheet with the same species and its care info
      case "saveadd": { const sp = val("a_species"), gid = val("a_guide"); Promise.resolve(saveSheet()).then((ok) => { if (!ok || !Gate.canAddActive(model)) return; openSheet("animal"); if (gid) { const fill = () => useGuide(gid, null, true); if (G()) fill(); else loadGuide().then(fill).catch(() => {}); } else if (sp && $("a_species")) $("a_species").value = sp; }); break; }
      case "pickk": if (BR && BR.openFor(el.dataset.v, val("f_animal"))) break; openSheet("log", { id: val("f_animal"), type: el.dataset.v, date: val("f_date") }); break;
      case "pickrodent": { const inp = $("f_prey"), gb = $("f_preyg"), fs = $("f_fz"); if (inp) inp.value = el.dataset.v; if (gb) gb.value = el.dataset.g; if (fs && el.dataset.fz) fs.value = el.dataset.fz; /* (the freezer's own size and weight win when the names match: corktrust #7) */ el.parentNode.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b === el)); break; }
      case "pickprey": { const inp = $("f_prey"); if (inp) inp.value = el.dataset.v; el.parentNode.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b === el)); break; }
      case "pickt": case "pickf": {
        el.parentNode.querySelectorAll("button").forEach((b) => { const on = b === el; b.setAttribute("aria-pressed", on); });
        const s = ui.sheet; if (!s || s.kind !== "animal") break;
        if (act === "pickf") { s.fedTouched = true; const fb = $("a_feed"); if (el.dataset.v === "schedule" && fb && readBox(fb.value).n === 0) fb.value = "7"; break; }
        typeDefaults(el.dataset.v);
        break;
      }
      case "pickfecal": { const w = $("f_para_w"); if (w) w.classList.toggle("hidden", el.dataset.v !== "pos"); }
      // falls through: the chips toggle like the others
      case "pickdust": case "pickq": case "picks": case "pickc": case "pickn": case "picksch": case "pickship": el.parentNode.querySelectorAll("button").forEach((b) => { const on = b === el; b.setAttribute("aria-pressed", on); }); break;
      case "guse": useGuide(id); break;
      case "ownadd": if (OWN) ownOpen({ q: el.dataset.q || "", ctx: { from: el.dataset.from || "guide" } }); break;
      case "ownsug": if (OWN) OWN.suggest({ n: el.dataset.q || "" }, { from: el.dataset.from || "guide" }); break;
      case "ownedit": if (OWN) ownOpen({ edit: id, ctx: { from: "guide" } }); break;
      case "ownsugid": if (OWN) { const e = OWN.get(id); if (e) OWN.suggest(OWN.formOf(e), { from: "guide" }); else toast("⚠️ That Species Is Gone"); } break;
      case "pickst": el.parentNode.querySelectorAll("button").forEach((b) => { const on = b === el; b.setAttribute("aria-pressed", on); }); if (val("a_guide") && G()) useGuide(val("a_guide"), "stage"); break;
      case "gshow": loadGuide().then((g) => { const e = g.byId(id); if (e) { openSheet("guide", { id }); addRecent(id); if (ui.more === "guide" && !ui.animal) render(); } else toast("⚠️ That Species Isn't In The Guide"); }).catch(() => toast("⚠️ Couldn't Open The Care Guide")); break;
      case "gcompare": case "gcmpre": openSheet("gcompare", { id }); break;
      case "gcmp": if (ui.sheet && ui.sheet.kind === "gcompare") openSheet("gcompare", { id: ui.sheet.id, other: id }); break;
      case "gapply": openSheet("gapply", { id }); break;
      case "gapick": if (ui.sheet && ui.sheet.kind === "gapply") openSheet("gapply", { id: ui.sheet.id, animal: id }); break;
      case "ggroup": ui.gg = el.dataset.g; render(); break;
      case "paysave": { const d = val("s_pay"), e = numIn("s_payevery", "Paid Every", { min: 7, max: 31, int: true }); if (!M.realDate(d)) { toast("⚠️ Payday: Pick A Date"); break; } if (d === M.readDate(db.settings.payday) && !e.err && e.v === M.num(db.settings.payEvery)) { toast("No Changes"); break; } if (e.err || e.v == null) { toast(`⚠️ ${e.err || "Paid Every: Enter A Number"}`); break; } const b0 = { ...db.settings }; run(() => { db.settings.payday = d; db.settings.payEvery = e.v; return { msg: `Payday Saved: Every ${e.v} Days From ${M.pretty(d)}` }; }, { close: false }).then((ok) => { if (!ok) db.settings = b0; }); break; }
      case "payclear": run(() => { delete db.settings.payday; return { msg: "Payday Cleared" }; }, { close: false }); break;
      default:
        if (act.startsWith("more:")) {
          const k = act.slice(5);
          if (k === "sitter") openSitter();
          else if (k === "labels") openSheet("label", {});
          else if (k === "pro") { openSheet("pro"); if (billing) billing.loadPrices().catch(() => {}); }
          else if (k === "shareapp") shareApp();
          else if (k === "feedback") { const u = `mailto:${CFG.feedbackEmail}?subject=${encodeURIComponent(`${CFG.appName} Feedback`)}&body=${encodeURIComponent(`\n\n— ${CFG.appName} ${build ? (/*@test*/!storeBuild() ? `test build ${build.number}` : /*@end-test*/`1.0 build ${build.number}`) : "1.0"}, ${navigator.userAgent}`)}`; W.__lastMail = u; if (!W.__noDownload) W.location.href = u; toast("✉️ Opening Your Email App"); }
          else go(() => { ui.tab = "more"; ui.animal = null; ui.more = k; ui.clutch = null; });
        }
    }
  });
  // the Care Guide's search box: the list follows what is typed (the box keeps focus)
  D.addEventListener("input", (e) => { if (e.target && e.target.id === "g_q") { ui.gq = e.target.value; const l = $("glist"); if (l) l.innerHTML = guideList(); } });
  D.addEventListener("keydown", (e) => { if (e.key === "Escape") back(); });
  // Share Corkbark (More → App): the app's page on the project site, which links to both stores. The share sheet, else the
  // browser's, else the link is copied; a cancelled share says nothing (test6152)
  const SHARE_APP_URL = "https://stephenevans0906.github.io/ha-animal-room-cards/corkbark/";
  let shareAppAt = 0;
  async function shareApp() {
    if (Date.now() - shareAppAt < 500) return; shareAppAt = Date.now();
    const name = CFG.appName, text = `${name}, the reptile keeping app I use:`, url = SHARE_APP_URL;
    const C = W.Capacitor, SH = C && C.Plugins && C.Plugins.Share, CL = C && C.Plugins && C.Plugins.Clipboard;
    const cancelled = (e) => /cancel|abort/i.test(String((e && (e.message || e.name)) || e));
    try {
      if (SH && SH.share) { await SH.share({ title: name, text, url, dialogTitle: `Share ${name}` }); toast(`📤 Thanks For Sharing ${name}!`); return; }
      if (navigator.share) { await navigator.share({ title: name, text, url }); toast(`📤 Thanks For Sharing ${name}!`); return; }
    } catch (e) { if (cancelled(e)) return; }
    try {
      const t = `${text} ${url}`;
      if (CL && CL.write) await CL.write({ string: t }); else await navigator.clipboard.writeText(t);
      toast("🔗 Link Copied");
    } catch (e) { toast(`⚠️ Couldn't Share ${name}: The Link Is ${url}`); }
  }
  // Android Back: Pet Sitter Sheet → sheet → animal page → More screen → Animals → leave
  function back() {
    if (AU && AU.isBlocked()) return false; // Update Required: Back leaves the app
    if (W.APPKIT && W.APPKIT.closing) W.APPKIT.closing(); // (a popup that closes leaves focus on what opened it: test5650)
    if (AUL && AUL.back()) return true; // What's New (the card or the list)
    if (W.SitterSheet && W.SitterSheet.back()) return true;
    if (OWN && OWN.isOpen()) return OWN.back(); // Your Own Species (its email text first, then the form)
    // Back on a sheet with typing in it warns first (as a tap outside does); a second Back within 5 s throws it away
    if (ui.sheet && ui.sheet.back) return sheetBack(); // (a second step: back to the sheet it came from)
    if (ui.sheet) {
      if (ui.sheet.dirty && !(ui.sheet.backAt && Date.now() - ui.sheet.backAt < 5000)) { ui.sheet.backAt = Date.now(); toast("⚠️ Not Saved Yet: Press Back again to throw away what you typed."); return true; }
      const typed = ui.sheet.dirty; closeSheet(); if (typed) toast("Threw Away What You Typed"); return true;
    }
    if (BR && BR.back()) return true;
    if (ui.animal) { go(() => { ui.animal = null; }); return true; }
    if (ui.more) { go(() => { ui.more = null; }); return true; }
    if (ui.tab !== "animals") { go(() => { ui.tab = "animals"; }); return true; }
    return false;
  }
  W.__reptileBack = back;
  W.__reptileToast = toast; // (the app kit tests show a toast with it: test/kit-rig.js)
  $("toastact").addEventListener("click", () => { const f = undoFn; clearTimeout(toastT); hideToast(); if (f) f(); });
  if ($("toastgo")) $("toastgo").addEventListener("click", () => { const f = goFn; clearTimeout(toastT); hideToast(); if (f) f(); });
  // a tap on the message (not its buttons) puts it away, as in Siphon and Leaflitter (the shared kit's toast)
  $("toast").addEventListener("click", (e) => { if (e.target.closest && e.target.closest("button")) return; clearTimeout(toastT); hideToast(); });

  // large text (Android font size up to 200%): when the screen is under ~21 lines of text wide, "bigtext" stacks the
  // two-column parts (facts, form rows, the studio row) and lets tabs wrap, so no word is ever cut in half
  function fitText() {
    const rem = parseFloat(getComputedStyle(D.documentElement).fontSize) || 16;
    D.documentElement.classList.toggle("bigtext", W.innerWidth / rem < 21);
  }
  // the bottom bar at big text: Android's text zoom grows the labels past their fifth of the screen ("Animals" ran into
  // "Today" at 200%), so when one doesn't fit, all five shrink by the same factor (--navk) until the widest fits
  function fitNav() {
    const nav = D.querySelector(".nav"); if (!nav) return;
    nav.style.setProperty("--navk", "1");
    let k = 1;
    for (const bt of nav.querySelectorAll("button")) {
      const s = bt.querySelector("span:not(.ni):not(.badge)"); if (!s) continue;
      const room = bt.clientWidth - 4, need = s.scrollWidth;
      if (room > 0 && need > room) k = Math.min(k, room / need);
    }
    if (k < 1) nav.style.setProperty("--navk", String(Math.max(0.5, Math.floor(k * 100) / 100)));
  }
  async function start(backend) {
    fitText(); W.addEventListener("resize", () => { fitText(); fitNav(); fitToast(); fitTabs(); });
    if (W.MutationObserver && $("toast")) new W.MutationObserver(fitToast).observe($("toast"), { attributes: true, attributeFilter: ["class"], childList: true, subtree: true, characterData: true });
    if (W.MutationObserver && $("sheethost")) new W.MutationObserver(fitToast).observe($("sheethost"), { childList: true }); // (a sheet opening or closing moves the toast: .k-low)
    D.title = CFG.appName;
    db = await S.open(backend);
    if (db.problems && db.problems.length) remWarned = true; // (the damaged data message comes first; Settings still shows a blocked reminder)
    if (W.ReptileFeeders && !FD) FD = W.ReptileFeeders.attach({ M, esc, ui, get db() { return db; }, run, stamp, today, sh, acts, openSheet, closeSheet, toast, val, pressed, sheetErr, numIn, dateIn, changed, anyChanged });
    if (W.ReptileBreedUI && W.ReptileBreed && !BR) BR = W.ReptileBreedUI.attach({ M, L, esc, ui, Gate, CFG, get model() { return model; }, get db() { return db; }, run, logEntry, stamp, zone, now, today, nameOf, logRows, appbar, sh, acts, go, render, openSheet, closeSheet, toast, val, pressed, sheetErr, numIn, dateIn, changed, anyChanged, G, loadGuide, get GN() { return GN; } });
    if (W.CorkbarkGovee && !GV) GV = W.CorkbarkGovee.attach({ M, ui, Gate, CFG, get model() { return model; }, run, quiet, updateAnimal, logEntry, now, today, sh, acts, openSheet, closeSheet, render, toast, val, sheetErr, climatePaint });
    if (W.CorkbarkClimate && !CL) { CL = W.CorkbarkClimate.create({ now }); if (GV && GV.source) CL.register(GV.source); }
    if (W.ReptileGeneticsUI && W.ReptileGenetics && !GN) GN = W.ReptileGeneticsUI.attach({ M, esc, ui, Gate, CFG, get model() { return model; }, appbar, sh, acts, go, render, openSheet, closeSheet, toast, val, sheetErr });
    for (const it of db.lists.animals) { const id = M.P(it.description).id; if (id) { const p = await db.photo(id); if (p) photos[id] = p; } }
    // an older version's photo files move into photos/ (out of Android's cloud backup: rstore.js movePhotos, test1900),
    // then the tidy of photo files no timeline lists (left by an app closed during a delete's Undo)
    db.movePhotos().catch(() => {}).then(() => db.tidyPhotos().catch(() => {}));
    refresh();
    if (model.animals.some((a) => !a.sample) && !hintsSeen().first) seeHint("first");
    try { if (location.protocol === "file:") throw 0; const r = await fetch("build.json", { cache: "no-store" }); if (r.ok) build = await r.json(); } catch (e) { build = null; }
    startBilling();
    try { const A = W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.App; if (A && A.getInfo) A.getInfo().then((i) => { if (i && i.version) { appVer = String(i.version).slice(0, 20); if (ui.tab === "more") render(); } }).catch(() => {}); } catch (e) { /* (no version: the build number alone) */ }
    render(); pushWidget();
    Promise.resolve(billingReady).then(() => setTimeout(checkLapse, 0)); // (after the store's first answer: a Pro that came back isn't asked)
    if (GV && GV.start) GV.start(); // (Govee: listening from a cold start, not only once a sensor animal's page opens)
    // a save cut off last time (the app closed mid-save) was finished from its journal (rstore.js): said once, by name
    // damaged or unreadable data (rstore.js db.problems, Duet E13 #1): said at start, with the way to Backup & Restore
    if (db.problems && db.problems.length) {
      const ls = problemLines(), msg = db.readOnly ? "⚠️ Couldn't Read Your Saved Data: Close The App Fully And Open It Again. Nothing Was Changed" : `⚠️ Some Saved Data Was Damaged: ${ls.join(" · ")}`;
      setTimeout(() => toast(msg, null, { label: "Backup & Restore", fn: () => go(() => { ui.tab = "more"; ui.animal = null; ui.more = "backup"; ui.clutch = null; }) }, 15000), 400);
    } else if (db.undone) setTimeout(() => toast("↩️ A Change That Didn't Finish Saving Last Time Was Undone: Check Your Last Entry"), 400);
    else if (db.recovered && db.recovered.length) { const NM = { animals: "Animals", log: "Log", freezer: "Freezer", supplies: "Supplies", deleted: "Deleted Items", settings: "Settings" }; setTimeout(() => toast(`✅ A Change Cut Off Last Time Was Finished: ${db.recovered.map((n) => NM[n] || n).join(", ")}`), 400); }
    startUpdates();
    setTimeout(() => { remCheck().catch(() => {}); }, 1200); // (after the start-up toasts: a blocked Daily Reminder is said once)
    setTimeout(() => { autoBackup().catch(() => {}); }, 0);
    if (cloudSetup()) setTimeout(() => { CB.start().catch(() => {}); }, 0);
    /*@test*/loadLink();/*@end-test*/
    const C = W.Capacitor, App = C && C.Plugins && C.Plugins.App;
    if (App && App.addListener) {
      // Back on the main screen asks first: "Press Back Again To Leave", and a second Back within 2 s leaves. Any tap, or a
      // Back that goes somewhere, starts over (test6153). Update Required leaves at once, as before.
      let leaveAt = 0;
      D.addEventListener("click", () => { leaveAt = 0; }, true);
      App.addListener("backButton", () => {
        if (back()) { leaveAt = 0; return; }
        if (!(AU && AU.isBlocked()) && (!leaveAt || now() - leaveAt > 2000)) { leaveAt = now(); toast("Press Back Again To Leave", null, null, 2000); return; } // (gone when the 2 s are up, so it never asks after they are: test6153)
        leaveAt = 0; App.exitApp();
      });
      App.addListener("pause", () => { flushWidget(); if (CB) CB.paused(); if (GV) GV.pause(); });
      // a scanned Enclosure Label (corkbark://a/<id>) opens its animal, while running or from a cold start
      App.addListener("appUrlOpen", (ev) => { if (ev && ev.url) openLink(ev.url); });
      if (App.getLaunchUrl) App.getLaunchUrl().then((r) => { if (r && r.url) openLink(r.url); }).catch(() => {});
      App.addListener("resume", () => { remCheck().catch(() => {}); if (GV) GV.resume(); refresh(); render(); pushWidget(); scheduleReminders(); autoBackup().catch(() => {}); if (CB) CB.start().catch(() => {}); if (billing) billing.check("resume"); if (AU) AU.check(false).catch(() => {}); /*@test*/if (LINK) LINK.resume();/*@end-test*/ });
    }
    const LN = C && C.Plugins && C.Plugins.LocalNotifications;
    // a reminder's tap or button, while running or from a cold start (the plugin keeps it until this listener is added)
    if (LN && LN.addListener) LN.addListener("localNotificationActionPerformed", (ev) => { reminderAction(ev).catch(() => {}); });
    scheduleReminders();
    // the day changes at midnight: redraw so "Today" moves on
    setInterval(() => { if (model && model.today !== today()) { refresh(); render(); pushWidget(); scheduleReminders(); } }, 60000);
    W.__reptile = { /*@test*/get link() { return LINK; },/*@end-test*/ get climate() { return CL; }, addFileBytes, openLink, saleListText, lock, hasSamples, addSamples, clearSamples, keepSamples, get billing() { return billing; }, db, ui, csvOf, openSitter, searchResults, scheduleReminders, reminderPlan, get model() { return model; }, render, refresh, importText, Gate, start, photos, tl, addPhotoUrl, beforeAfterPng };
  }
  // Store updates (a banner when the store has a newer version, Update Required below the minimum) and What's New,
  // store builds only; More → What's New lists the notes on any build
  function startUpdates() {
    if (AUL || !W.AppUpdate) return;
    const C = W.Capacitor, P = (C && C.Plugins) || {}, native = !!(C && C.isNativePlatform && C.isNativePlatform());
    const ios = !!(C && C.getPlatform && C.getPlatform() === "ios");
    let info = null;
    AUL = W.AppUpdate.create({
      app: "corkbark", name: CFG.appName,
      store: () => (!native ? null : ios || (build && build.store === "ios") ? "ios" : build && build.store === "play" ? "play" : null),
      version: async () => { if (!info && P.App && P.App.getInfo) info = await P.App.getInfo(); return info && info.version; },
      ids: () => ({ package: (info && info.id) || CFG.appId }),
      http: P.CapacitorHttp ? (url, ms) => P.CapacitorHttp.request({ url, method: "GET", headers: { Accept: "application/json" }, connectTimeout: ms, readTimeout: ms }) : null,
      notes: () => fetch("whatsnew.json").then((r) => r.json()),
      toast: (m) => toast(m),
      open: async (url) => { W.__lastOpen = url; if (P.Browser && P.Browser.open) await P.Browser.open({ url }); else if (!W.__noDownload) W.open(url, "_system"); },
      busy: () => !realAnimals().length || !!ui.sheet || !!($("sheethost") && $("sheethost").children.length),
      hasData: () => realAnimals().length > 0,
      exportData: async () => {
        const skip = hasSamples(), text = await db.exportBackup(new Date(now()), skip ? notSample() : null);
        const how = await shareFile(`${SLUG}-backup-${today()}.json`, text, "application/json", `${CFG.appName} Backup`);
        return how === "shared" ? "Backup Ready: Pick Where To Keep It" : "Backup File Saved";
      },
      colors: { bg: "#06140a", card: "#0d2013", fg: "#f6eadb", muted: "#8ca995", accent: "#f0a344", onAccent: "#1f1004" },
    });
    if (native) { AU = AUL; AU.start().catch(() => {}); }
  }
  /*@test*/
  // the owner-only link: only a test build has www/link.js (scripts/configure.js); never a store or iPhone build
  function loadLink() {
    const C = W.Capacitor;
    if (LINK || storeBuild() || (C && C.getPlatform && C.getPlatform() === "ios")) return;
    const hooks = {
      db: () => db, lock, toast, newUid: S.newUid, testBuild: () => !storeBuild(), hasSamples,
      changed: () => { refresh(); render(); pushWidget(); scheduleReminders(); },
      redraw: () => { if (ui.tab === "more" && !ui.animal) render(); },
      openMore: (k) => { closeSheet(); go(() => { ui.tab = "more"; ui.animal = null; ui.more = k; }); },
      now, animal: (id) => (model && model.byId[id]) || null,
      // (a live reading came: the animal's page is drawn again when it is open on Overview or Growth)
      animalShown: (id) => { if (ui.animal === id && !ui.sheet && (ui.atab === "overview" || ui.atab === "growth" || !ui.atab)) render(); else climatePaint(); },
    };
    // (its live readings are the readings display's first source: rclimate.js, test7106)
    const done = () => { if (!LINK && W.CorkbarkLink) { LINK = W.CorkbarkLink.attach(hooks); if (CL && LINK.live && LINK.live.source) CL.register(LINK.live.source, { first: true }); render(); } };
    if (W.CorkbarkLink) return done();
    if (W.__noLinkFile) return;
    const el = D.createElement("script"); el.src = "link.js"; el.onload = done; el.onerror = () => {}; D.head.appendChild(el);
  }
  /*@end-test*/
  W.__reptileStart = start;
  if (!W.__reptileManualStart) start().catch((e) => { $("app").innerHTML = `<main><div class="empty"><div class="ei">⚠️</div><h2>Couldn't Open Your Data</h2><p>${esc(e && e.message)}</p></div></main>`; });
})();
