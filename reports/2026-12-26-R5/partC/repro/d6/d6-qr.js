// D6 Leaflitter QR labels: (1) the label's QR, read back by an independent reader (qrcheck.js), says the right link for
// short and long bin ids; (2) the landing page site/leaflitter/c/ hands that id to leaflitter://colony/<id>; (3) the app
// opens that colony (appUrlOpen and a cold start), and says something clear for an archived, removed or unknown bin.
//   REPO=<checkout> node d6-qr.js
const path = require("path"), fs = require("fs");
const REPO = path.resolve(process.env.REPO || "/root/w/r5wC");
const { boot, tick, read } = require(path.join(REPO, "test/iso-boot.js"));
const { seed } = require(path.join(REPO, "test/test1350.js"));
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const QR = require("./qrcheck.js");
const P = (s) => { try { return JSON.parse(s); } catch (e) { return {}; } };
const line = (v, what, d) => console.log(`${v.padEnd(5)} ${what}${d ? ` :: ${d}` : ""}`);

(async () => {
  const urls = [];
  const t = await boot({
    freeColonies: 50,
    setup: (w) => { const A = w.Capacitor.Plugins.App, add = A.addListener; w.__urlFns = []; A.addListener = (ev, fn) => { if (ev === "appUrlOpen") w.__urlFns.push(fn); return add.call(A, ev, fn); }; A.getLaunchUrl = async () => (w.__launch ? { url: w.__launch } : null); },
  });
  const { w } = t, L = w.ARC.ISOLABEL;
  // the reader against the app's own known code first
  const known = L.qr("HELLO"), kr = QR.read((r, c) => known.mods[r][c], known.size);
  line(kr.ok && kr.text === "HELLO" ? "ok" : "FAIL", "reader self-check on qr('HELLO')", JSON.stringify({ text: kr.text, v: kr.version, errors: kr.errors.slice(0, 3) }));
  // the URLs a label carries: an app id (bin-app-<ms>), the card's id for an older bin (bin-<ms36>-<name slug, 30>), the 80-char maximum
  const ids = ["bin-app-1798106401317", "bin-app-1798106401317-2", "bin-mjk3x2ab-porcellio-laevis-dairy-cow-hig", "bin-" + "x".repeat(76)];
  for (const id of ids) {
    const u = L.linkOf({ _d: { id } });
    let q; try { q = L.qr(u); } catch (e) { line("FAIL", `qr() for a ${u.length}-character link`, String(e)); continue; }
    const r = QR.read((rr, cc) => q.mods[rr][cc], q.size);
    const back = L.idFromUrl(r.text || "");
    line(r.ok && r.text === u && back === id ? "ok" : "FAIL", `QR of ${u.length}-char link (v${q.version}, mask ${q.mask}) reads back and gives the id`, JSON.stringify({ read: r.text === u ? "same" : r.text, id: back === id ? "same" : back, errors: r.errors.slice(0, 4) }));
    urls.push(u);
  }
  // also every mask the encoder may choose: force each by trying many ids of one length
  const seen = new Map();
  for (let i = 0; i < 400 && seen.size < 8; i++) { const u = L.linkOf({ _d: { id: `bin-app-${1798106400000 + i * 7919}` } }), q = L.qr(u); if (!seen.has(q.mask)) seen.set(q.mask, [u, q]); }
  for (const [mk, [u, q]] of [...seen.entries()].sort((a, b) => a[0] - b[0])) { const r = QR.read((rr, cc) => q.mods[rr][cc], q.size); line(r.ok && r.text === u ? "ok" : "FAIL", `mask ${mk} (v${q.version})`, r.ok ? "" : r.errors.slice(0, 3).join("; ")); }

  // (2) the landing page
  const page = read("site/leaflitter/c/index.html");
  for (const [hash, wantId] of [["#bin-app-1798106401317", "bin-app-1798106401317"], ["#b=bin-app-1", "bin-app-1"], ["#bin%2Dapp%2D9", "bin-app-9"], ["", null], ["#<img src=x onerror=alert(1)>", null], ["#" + "a".repeat(81), null]]) {
    const dom = new JSDOM(page, { runScripts: "dangerously", url: `https://stephenevans0906.github.io/ha-animal-room-cards/leaflitter/c/${hash}`, pretendToBeVisual: true });
    await tick(20);
    const a = dom.window.document.getElementById("open"), msg = dom.window.document.getElementById("msg").textContent;
    const href = a.getAttribute("href"), shown = a.style.display !== "none";
    const ok = wantId ? shown && href === `leaflitter://colony/${encodeURIComponent(wantId)}` : !shown && /missing its colony/.test(msg);
    line(ok ? "ok" : "FAIL", `landing page ${hash ? hash.slice(0, 40) : "(no #)"}`, `button ${shown ? "shown" : "hidden"} href=${href} msg='${msg.slice(0, 80)}'`);
    dom.window.close();
  }

  // (3) the app opens the colony
  await seed(t, [["isopod_add", { species: "Dairy Cow #1", count: "100" }, "2026-12-01"], ["isopod_add", { species: "Rubber Ducky", count: "20" }, "2026-12-01"], ["isopod_add", { species: "Old Zebra", count: "20" }, "2026-12-01"]]);
  const bins = () => t.bins(), idOf = (n) => bins().find((x) => x.name === n).d.id;
  const fire = async (u) => { w.__urlFns.forEach((f) => f({ url: u })); await tick(120); return { open: t.card._state.open, tab: t.card._state.tab, toast: t.toast() }; };
  let r = await fire(`leaflitter://colony/${idOf("Rubber Ducky")}`);
  line(r.open === "Rubber Ducky" ? "ok" : "FAIL", "leaflitter://colony/<Rubber Ducky's id> opens Rubber Ducky", JSON.stringify(r));
  r = await fire(L.linkOf({ _d: { id: idOf("Dairy Cow #1") } }));
  line(r.open === "Dairy Cow #1" ? "ok" : "FAIL", "the https label link itself (an App Link) opens Dairy Cow #1", JSON.stringify(r));
  // renamed: the id stays, the label still opens it
  const rdUid = t.lists().tanks.find((x) => x.summary === "Rubber Ducky").uid, rdId = idOf("Rubber Ducky");
  await w.IsoApp.local.hass.callService("todo", "update_item", { entity_id: "todo.isopods", item: rdUid, rename: "Rubber Ducky Line A" }); await tick(80);
  r = await fire(`leaflitter://colony/${rdId}`);
  line(r.open === "Rubber Ducky Line A" ? "ok" : "FAIL", "after a rename the old label still opens the colony", JSON.stringify(r));
  // archived
  const oz = t.lists().tanks.find((x) => x.summary === "Old Zebra");
  await w.IsoApp.local.hass.callService("todo", "update_item", { entity_id: "todo.isopods", item: oz.uid, description: JSON.stringify({ ...P(oz.description), archived: true }) }); await tick(80);
  r = await fire(`leaflitter://colony/${idOf("Old Zebra")}`);
  line(r.open === "Old Zebra" && /Archived/.test(r.toast) ? "ok" : "FAIL", "an archived colony's label opens it and says Archived", JSON.stringify(r));
  // removed (Undo of its add, or removed on the other device): the bin is gone
  const gone = idOf("Dairy Cow #1");
  const dc = t.lists().tanks.find((x) => x.summary === "Dairy Cow #1");
  await w.IsoApp.store.applyOps([{ op: "remove", list: "tanks", uid: dc.uid }]); w.IsoApp.local.notify(); await tick(80);
  t.card._state.open = null;
  r = await fire(`leaflitter://colony/${gone}`);
  line(!r.open && r.toast ? "ok" : "FAIL", "a removed bin's label gives a message", JSON.stringify(r));
  r = await fire("leaflitter://colony/bin-app-0000000000000");
  line(!r.open && r.toast ? "ok" : "FAIL", "an unknown id gives a message", JSON.stringify(r));
  r = await fire("leaflitter://colony/");
  line("info", "leaflitter://colony/ with no id", JSON.stringify(r));
  // while another colony's Edit form has typing in it
  await t.click('[data-open="Rubber Ducky Line A"]', 80);
  const eb = t.$$("button").find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn"); await t.click(eb, 80);
  t.type("#ed_notes", "typed but not saved");
  r = await fire(`leaflitter://colony/${idOf("Old Zebra")}`);
  line("info", "a label scanned while Edit Bin has unsaved typing", `${JSON.stringify(r)} · editing now ${JSON.stringify(t.card._state.editing)} · Rubber Ducky Line A notes saved: ${JSON.stringify(bins().find((x) => x.name === "Rubber Ducky Line A").d.notes || "")}`);
  // an older bin with no id: the label has no QR, and says nothing about it?
  const nb = t.lists().tanks.find((x) => x.summary === "Rubber Ducky Line A"), dd = P(nb.description); delete dd.id;
  await w.IsoApp.store.applyOps([{ op: "update", list: "tanks", uid: nb.uid, description: JSON.stringify(dd) }]); w.IsoApp.local.notify(); await tick(80);
  const F = L.facts(t.card, t.card._model().bins.find((b) => b.summary === "Rubber Ducky Line A"));
  line(F.url ? "ok" : "NOTE", "a bin with no id (made before ids, or in HA's own to-do list): its label", `url=${JSON.stringify(F.url)}`);
  if (t.$("#close")) await t.click("#close");
  await t.tab("colonies"); await t.click('[data-open="Rubber Ducky Line A"]', 80); line("info", "footer has Label button", String(!!t.$("#binlabel")));
  const lb = t.$("#binlabel"); if (lb) { await t.click(lb, 120); const txt = (t.$("#isolblov") || { textContent: "" }).textContent; line("info", "Label sheet for a bin with no id", `${/scan|QR/i.test(txt) ? "mentions scan/QR" : "no word about a QR"}: '${txt.replace(/\s+/g, " ").slice(0, 200)}' · svg in sheet: ${!!(t.$("#isolblov") && t.$("#isolblov").querySelector("svg"))}`); }
  // cold start: the app opened by the label
  const t2 = await boot({ freeColonies: 50, files: Object.fromEntries(Object.entries(t.files)), setup: (w2) => { w2.Capacitor.Plugins.App.getLaunchUrl = async () => ({ url: `leaflitter://colony/${idOf("Old Zebra")}` }); } });
  await tick(200);
  line(t2.card._state.open === "Old Zebra" ? "ok" : "FAIL", "cold start from the label opens the colony", JSON.stringify({ open: t2.card._state.open, toast: t2.toast() }));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
