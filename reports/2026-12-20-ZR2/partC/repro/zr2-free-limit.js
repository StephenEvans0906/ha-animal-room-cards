// ZR2 part C, item 2: importing past the free limit (free Play build) keeps the 5 most used tanks, warns first, is clear
// afterwards; and a Home Assistant sync never archives tanks past 5 (AGENTS.md, 2026-12-20).
// Real app shell in jsdom (z6/lib.js) and, for the dashboard, the real card in dashboard mode on a fake Home Assistant.
// Run: REPO=<checkout> NODE_PATH=<checkout>/node_modules node zr2-free-limit.js   (any folder; default REPO /root/w/zr2wC)
const path = require("path");
const L = require(path.join(__dirname, "z6", "lib.js"));
const { boot, check, tick, J, P, tankItem, item, backupText, filesWith, openTank, closeModal, pasteImport, tap2, read } = L;
const { JSDOM } = require(path.join(L.REPO, "node_modules/jsdom"));
const FREE = { number: 88, commit: "b233168", date: "2026-12-20", store: "play", proForAll: false };
const say = (s) => console.log("   " + s);
const DAY = 86400000;
const iso = (daysAgo) => new Date(Date.now() - daysAgo * DAY).toISOString().slice(0, 10);
const logOn = (tid, name, daysAgo, k) => item(`${iso(daysAgo)} · ${name} · Fed`, { id: `${tid}-e${k}`, tankId: tid, type: "feed", date: iso(daysAgo), sortKey: Date.parse(iso(daysAgo) + "T12:00:00Z") + k });
// spec: [name, entries, newest entry days ago, extra fields]
function makeBackup(spec) {
  const tanks = [], log = [];
  for (const [name, n, ago, extra] of spec) {
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    tanks.push(tankItem(name, { id, ...(extra || {}) }));
    for (let k = 0; k < n; k++) log.push(logOn(id, name, ago + k, k));
  }
  return { tanks, log };
}
const activeNames = (h) => h.tanks().filter((t) => !t.archived).map((t) => t.name).join(", ");
const archNames = (h) => h.tanks().filter((t) => t.archived).map((t) => `${t.name}${t.archivedWhy ? `(${t.archivedWhy})` : ""}`).join(", ");
const haTanks = (h) => h.ha.view().tanks.map((x) => P(x.description));

// ---- dashboard card on a fake Home Assistant (FishLogic run by the card), from ZR part B's zr-dash-addtank.js ----
const EIDS = { "todo.fish_tanks": "tanks", "todo.fish_log": "log", "todo.fish_supplies": "supplies", "todo.fish_deleted": "deleted", "todo.fish_notes": "notes" };
function dashHA(lists) {
  let n = 0;
  const h = { lists, subs: [] };
  const push = () => { for (const { eid, cb } of h.subs) cb({ items: (h.lists[EIDS[eid]] || []).map((x) => ({ ...x })) }); };
  h.hass = {
    services: { script: {}, todo: {} }, states: {}, user: { name: "T" }, language: "en", locale: { language: "en" }, themes: {}, config: {},
    connection: {
      subscribeMessage(cb, msg) { h.subs.push({ eid: msg.entity_id, cb }); Promise.resolve().then(() => cb({ items: (h.lists[EIDS[msg.entity_id]] || []).map((x) => ({ ...x })) })); return Promise.resolve(() => {}); },
      async sendMessagePromise(m) {
        if (m.domain === "todo" && m.service === "get_items") { const eid = m.target.entity_id; return { response: { [eid]: { items: (h.lists[EIDS[eid]] || []).map((x) => ({ ...x })) } } }; }
        if (m.domain === "script") return { response: { ok: false, error: "script called" } };
        throw new Error(`unexpected ${m.domain}.${m.service}`);
      },
    },
    async callService(domain, service, d) {
      const L2 = h.lists[EIDS[d.entity_id]];
      if (service === "add_item") L2.push({ uid: `n${++n}`, summary: d.item, status: "needs_action", description: d.description || "" });
      else {
        const i = L2.findIndex((x) => x.uid === d.item); if (i < 0) throw new Error("Unable to find to-do list item");
        if (service === "remove_item") L2.splice(i, 1);
        else { const it = L2[i]; if (d.rename != null) it.summary = d.rename; if (d.description != null) it.description = d.description; if (d.status) it.status = d.status; }
      }
      h.lists[EIDS[d.entity_id]] = L2.slice(); push();
    },
  };
  return h;
}
async function dashCard(h) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  for (const f of ["cards/shared.js", "app/www/fishlogic.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const toasts = []; w.document.addEventListener("hass-notification", (e) => toasts.push(e.detail.message));
  const c = w.document.createElement("fish-room-card"); c.setConfig({ type: "custom:fish-room-card", ask: false });
  w.document.body.appendChild(c); c.hass = h.hass; await tick(80);
  const R = c.shadowRoot;
  return { w, c, R, toasts, modal: () => { const m = R.querySelector(".modal"); return m ? m.textContent.replace(/\s+/g, " ").trim() : "(no popup)"; } };
}

(async () => {
  // ---- 1. which tanks stay: an old tank with a long history vs a new tank set up last week ----
  {
    const spec = [["Legacy 75", 40, 400], ["New QT", 4, 0], ["Shrimp", 12, 2], ["Display", 15, 1], ["Grow Out", 10, 3], ["Breeder", 9, 4], ["Planted", 8, 30]];
    const h = await boot({}, { build: FREE });
    h.$a("dataopen").click(); await tick(20);
    h.$a("pasteopen").click(); h.$a("pastetext").value = backupText(makeBackup(spec)); h.$a("pastego").click(); await tick(40);
    say(`1. file: ${spec.map(([n, c, a]) => `${n} (${c} entries, newest ${a}d ago)`).join("; ")}`);
    say(`1. preview: ${h.at("p_detail")} · button "${h.at("pgo")}"`);
    check("1. preview warns before Import", /Past The Free Limit Of 5 Will Be Archived/.test(h.at("p_detail")), h.at("p_detail"));
    check("1. preview names which tanks would be archived", /New QT|Planted|Legacy/.test(h.at("p_detail")), "it gives only the count");
    h.$a("pgo").click(); await tick(500);
    say(`1. after Import: active ${activeNames(h)} | archived ${archNames(h)}`);
    say(`1. message: ${h.at("msg")}`);
    const t = (n) => h.tanks().find((x) => x.name === n);
    check("1. the 5 with the most entries stay active (rule as written: most entries, then newest)", !t("Legacy 75").archived && !t("Display").archived && !t("Shrimp").archived && !t("Grow Out").archived && !t("Breeder").archived, archNames(h));
    check("1. a tank set up last week (used today) stays active over one unused for 400 days", !t("New QT").archived, `New QT archived=${t("New QT").archived}; Legacy 75 (last used ${iso(400)}) active=${!t("Legacy 75").archived}`);
    check("1. archived tanks carry archivedWhy limit", h.tanks().filter((x) => x.archived).every((x) => x.archivedWhy === "limit"), archNames(h));
    const toastsNow = h.toasts.filter((x) => /Free Limit/.test(x));
    say(`1. toasts: ${J(toastsNow)}`);
    check("1. a toast says why (seen outside Phone Data)", toastsNow.length === 1, J(toastsNow));
    h.$a("back").click(); await tick(80);
    const page = h.pageText();
    say(`1. main page: ${(page.match(/\d+ tanks?[^.]*\./) || [""])[0]} … ${(page.match(/Archived:.{0,80}/) || ["(no Archived line)"])[0]}`);
    // the archived tank's popup
    const archBtn = [...h.R().querySelectorAll("[data-open]")].find((x) => x.textContent.includes("New QT"));
    if (archBtn) { archBtn.click(); await tick(60); }
    const pop = h.modalText();
    say(`1. New QT popup: ${pop.slice(0, 170)}`);
    check("1. the archived tank's page says it was the free limit", /Past The Free Limit Of 5 Tanks/.test(pop), pop.slice(0, 120));
    // Unarchive at the limit → Pro box; swap: archive Planted? (already archived) archive Legacy 75, then Unarchive New QT
    const un = h.R().querySelector("[data-unarch]"); if (un) { un.click(); await tick(150); }
    check("1. Unarchive at the limit → Pro box", !!h.$("getpro"), h.modalText().slice(0, 100));
    await closeModal(h);
    openTank(h, "Legacy 75"); await tick(60); h.$("archbtn").click(); await tick(700); h.$("archbtn").click(); await tick(250);
    say(`1. archive Legacy 75: ${h.lastToast()} → Legacy archivedWhy=${J(t("Legacy 75").archivedWhy)}`);
    const b2 = [...h.R().querySelectorAll("[data-open]")].find((x) => x.textContent.includes("New QT"));
    if (b2) { b2.click(); await tick(60); const u2 = h.R().querySelector("[data-unarch]"); if (u2) { u2.click(); await tick(250); } }
    say(`1. Unarchive New QT: ${h.lastToast()} → archived=${t("New QT").archived} archivedWhy=${J(t("New QT").archivedWhy)}`);
    check("1. swap works and Unarchive clears archivedWhy", t("New QT").archived !== true && !t("New QT").archivedWhy && h.active() === 5, `active: ${activeNames(h)}`);
    check("1. a tank archived by hand doesn't say 'free limit'", !t("Legacy 75").archivedWhy, J(t("Legacy 75").archivedWhy));
    h.w.close();
  }
  // ---- 2. preview count = what the import does, with odd records in the file ----
  {
    const b = makeBackup([["A1", 5, 1], ["A2", 5, 1], ["A3", 5, 1], ["A4", 5, 1], ["A5", 1, 1], ["Plan", 0, 0, { planned: true }], ["Old", 2, 50, { archived: true }]]);
    b.tanks.push(item("Sample: Nano", { id: "sample-nano", name: "Sample: Nano", group: "Fish", sample: true, livestock: [] }));
    b.tanks.push({ uid: "ubad", summary: "Broken", status: "needs_action", description: "{\"id\": \"broken\", \"name\": " });
    b.tanks.push(tankItem("A1 copy", { id: "a1" })); // same id as A1
    const h = await boot({}, { build: FREE });
    h.$a("dataopen").click(); await tick(20);
    h.$a("pasteopen").click(); h.$a("pastetext").value = backupText(b); h.$a("pastego").click(); await tick(40);
    const pv = h.at("p_detail"); const m = pv.match(/(\d+) Tanks? Past The Free Limit/); const said = m ? Number(m[1]) : 0;
    say(`2. preview: ${h.at("p_tanks")} tanks · ${pv}`);
    h.$a("pgo").click(); await tick(500);
    const done = h.tanks().filter((x) => x.archivedWhy === "limit").length;
    say(`2. after: active ${activeNames(h)} | archived ${archNames(h)} | msg: ${h.at("msg")}`);
    check("2. preview's count = tanks archived by the import", said === done, `preview ${said}, archived ${done}`);
    check("2. a planned tank (no entries) is the one archived, the used tanks stay", h.tanks().find((x) => x.name === "Plan").archived === true && ["A1", "A2", "A3", "A4", "A5"].every((n) => !h.tanks().find((x) => x.name === n).archived), archNames(h));
    h.w.close();
  }
  // ---- 3. Undo Last Import and Restore Automatic Backup: is there a warning before? ----
  {
    const h = await boot(filesWith(makeBackup([["P1", 3, 1], ["P2", 3, 2], ["P3", 3, 3], ["P4", 3, 4], ["P5", 3, 5], ["P6", 3, 6], ["P7", 3, 7]])), { build: FREE });
    await pasteImport(h, backupText(makeBackup([["One", 2, 1]])));
    h.$a("dataopen").click(); await tick(30);
    say(`3. Undo Last Import hint: ${h.at("restore_hint")}`);
    h.$a("restore").click(); await tick(60);
    say(`3. first tap: button "${h.at("restore")}" · msg "${h.at("msg")}"`);
    const warned = /Free Limit|will be archived|Siphon Pro/i.test(h.at("restore_hint") + " " + h.at("msg"));
    await tick(700); h.$a("restore").click(); await tick(400);
    say(`3. after: ${h.at("msg")} | active ${activeNames(h)} | archived ${archNames(h)}`);
    check("3. Undo Last Import warns before that tanks past 5 will be archived", warned, "no word of the limit before the second tap");
    check("3. Undo Last Import keeps the 5 most used (P1–P5, newest entries)", activeNames(h) === "P1, P2, P3, P4, P5", activeNames(h));
    h.w.close();
  }
  {
    const files = filesWith(makeBackup([["Now", 2, 1]]));
    const auto = makeBackup([["Q1", 1, 9], ["Q2", 6, 2], ["Q3", 6, 3], ["Q4", 6, 4], ["Q5", 6, 5], ["Q6", 6, 6], ["Q7", 2, 0]]);
    files["fishroom/auto-backup.json"] = J({ format: "fish-room-backup", version: 1, exported: new Date(Date.now() - DAY).toISOString(), lists: { tanks: auto.tanks, log: auto.log, supplies: [], notes: [], deleted: [] } });
    const h = await boot(files, { build: FREE });
    h.$a("dataopen").click(); await tick(60);
    h.$a("autorestore").click(); await tick(80);
    const first = h.at("msg");
    say(`3b. Restore Automatic Backup, first tap: "${first}"`);
    await tick(700); h.$a("autorestore").click(); await tick(500);
    say(`3b. after: ${h.at("msg")} | active ${activeNames(h)} | archived ${archNames(h)} | toasts ${J(h.toasts.filter((x) => /Free Limit/.test(x)))}`);
    check("3b. Restore Automatic Backup warns before that tanks past 5 will be archived", /Free Limit|archived/i.test(first), first);
    check("3b. Restore Automatic Backup keeps the 5 most used (Q2–Q6)", activeNames(h) === "Q2, Q3, Q4, Q5, Q6", activeNames(h));
    h.w.close();
  }
  // ---- 4. a Home Assistant sync never archives tanks past 5 ----
  {
    // 4a. free phone at 5 active, HA has 3 more (added on the dashboard)
    const both = makeBackup([["S1", 2, 1], ["S2", 2, 1], ["S3", 2, 1], ["S4", 2, 1], ["S5", 2, 1]]);
    const extra = makeBackup([["D1", 1, 0], ["D2", 1, 0], ["D3", 1, 0]]);
    const h = await boot(filesWith(both), { build: FREE, ha: { tanks: both.tanks.concat(extra.tanks), log: both.log.concat(extra.log) }, wait: 1500 });
    if (/Waiting For Your OK/.test(h.at("syncline"))) { h.$a("syncline").click(); await tick(30); h.$a("sp_go").click(); await tick(1200); }
    h.$a("ha_check") && h.$a("ha_check").click(); await tick(1200);
    if (h.shown("sync_plan")) { h.$a("sp_go").click(); await tick(1200); }
    say(`4a. after syncs: phone active ${h.active()} (${activeNames(h)}); HA archived: ${haTanks(h).filter((d) => d.archived).map((d) => d.name).join(", ") || "none"}`);
    check("4a. sync brings 3 dashboard tanks to a free phone at 5: 8 active, nothing archived on either side", h.active() === 8 && !haTanks(h).some((d) => d.archived) && !h.tanks().some((t) => t.archived), `phone ${h.active()}`);
    // Add Tank now: Pro box; a later Sync Now still archives nothing
    h.$("addtankbtn").click(); await tick(60);
    check("4a. Add Tank after that: Pro box", !!h.$("getpro"), h.modalText().slice(0, 90));
    say(`4a. Pro box: ${h.modalText().slice(0, 120)}`);
    h.w.close();
  }
  {
    // 4b. Home Assistant (dashboard) has 8 active tanks; the free phone imports a backup of the same 8 while signed in,
    // which archives 3 on the phone; the next sync then archives them on the dashboard
    const b = makeBackup([["H1", 5, 1], ["H2", 5, 1], ["H3", 5, 1], ["H4", 5, 1], ["H5", 5, 1], ["H6", 2, 1], ["H7", 2, 1], ["H8", 2, 1]]);
    const h = await boot(filesWith({ tanks: [], log: [] }), { build: FREE, ha: { tanks: b.tanks, log: b.log }, wait: 1500 });
    if (/Waiting For Your OK/.test(h.at("syncline"))) { h.$a("syncline").click(); await tick(30); h.$a("sp_go").click(); await tick(1200); }
    say(`4b. first sign-in sync: phone active ${h.active()}`);
    const r = await pasteImport(h, backupText(b));
    say(`4b. import of the same 8: ${r.msg}`);
    h.$a("ha_check").click(); await tick(1200);
    say(`4b. Sync Now plan: ${(h.at("sp_text") || "(no plan)").replace(/\n/g, " / ")}`);
    if (h.shown("sync_plan")) { h.$a("sp_go").click(); await tick(1500); }
    const arch = haTanks(h).filter((d) => d.archived).map((d) => `${d.name}${d.archivedWhy ? `(${d.archivedWhy})` : ""}`);
    say(`4b. HA after: archived ${arch.join(", ") || "none"}`);
    check("4b. the plan says tanks will be archived on Home Assistant", /archiv/i.test(h.at("sp_text") || ""), (h.at("sp_text") || "").replace(/\n/g, " / ").slice(0, 160));
    check("4b. (as built) HA gets the phone's import, 3 archived with archivedWhy limit", arch.length === 3, arch.join(", "));
    // 4c. the dashboard shows them archived with the free-limit line; Unarchive there (no limit) works and clears it
    const dh = dashHA({ tanks: h.ha.view().tanks.map((x) => ({ ...x })), log: h.ha.view().log.map((x) => ({ ...x })), supplies: [], deleted: [], notes: [] });
    const d = await dashCard(dh);
    const page = d.R.querySelector("ha-card").textContent.replace(/\s+/g, " ");
    say(`4c. dashboard page: ${(page.match(/\d+ tanks?[^.]*\./) || [""])[0]} … ${(page.match(/Archived:.{0,60}/) || ["(no Archived line)"])[0]}`);
    const ob = [...d.R.querySelectorAll("[data-open]")].find((x) => x.textContent.includes("H8"));
    if (ob) { ob.click(); await tick(60); }
    say(`4c. dashboard H8 popup: ${d.modal().slice(0, 170)}`);
    check("4c. dashboard (no limit) tank page shows the Siphon Free line", /Past The Free Limit/.test(d.modal()), "");
    const un = d.R.querySelector("[data-unarch]"); if (un) { un.click(); await tick(400); }
    const h8 = dh.lists.tanks.map((x) => P(x.description)).find((x) => x.name === "H8");
    say(`4c. dashboard Unarchive H8: toast "${d.toasts.at(-1)}" → archived=${h8.archived} archivedWhy=${J(h8.archivedWhy)} fat.archived=${h8.fat && h8.fat.archived}`);
    check("4c. dashboard Unarchive works and clears archivedWhy", h8.archived === false && !h8.archivedWhy, J({ archived: h8.archived, archivedWhy: h8.archivedWhy }));
    // 4d. the phone syncs: H8 comes back active (6 active), and nothing archives it again
    h.ha.lists["todo.fish_tanks"] = dh.lists.tanks.map((x) => ({ ...x }));
    h.$a("ha_check").click(); await tick(1200);
    if (h.shown("sync_plan")) { h.$a("sp_go").click(); await tick(1200); }
    h.$a("ha_check").click(); await tick(1200);
    if (h.shown("sync_plan")) { h.$a("sp_go").click(); await tick(1200); }
    say(`4d. phone after syncing: active ${h.active()} (${activeNames(h)}); msg ${h.at("msg")}`);
    check("4d. the phone takes the dashboard's Unarchive: 6 active, nothing re-archived on either side", h.active() === 6 && haTanks(h).filter((x) => x.archived).length === 2, `phone ${h.active()}, HA archived ${haTanks(h).filter((x) => x.archived).length}`);
    h.w.close(); d.w.close();
  }
  // ---- 5. a Pro (test) build: no warning, nothing archived ----
  {
    const h = await boot({}, { build: { number: 88, commit: "b233168", date: "2026-12-20" } });
    h.$a("dataopen").click(); await tick(20);
    h.$a("pasteopen").click(); h.$a("pastetext").value = backupText(makeBackup([["B1", 1, 1], ["B2", 1, 1], ["B3", 1, 1], ["B4", 1, 1], ["B5", 1, 1], ["B6", 1, 1], ["B7", 1, 1]])); h.$a("pastego").click(); await tick(40);
    const pv = h.at("p_detail"); h.$a("pgo").click(); await tick(500);
    check("5. Pro build: no limit warning, all 7 active", !/Free Limit/.test(pv) && h.active() === 7, `preview "${pv}" active=${h.active()}`);
    h.w.close();
  }
  const fails = L.results.filter((r) => !r.ok).length;
  console.log(`\n${L.results.length - fails}/${L.results.length} passed`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
