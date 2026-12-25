// Leaflitter's screens, popups and sheets for scripts/phone-sweep-rooms.js: how to reach each one, and the data states
// (empty, one colony (the first-colony card), the sample colonies, samples with 40-character names, 60 colonies with long logs).
// The card draws in a shadow root; H.tap/H.has look through it.
const FS = "__sweepfs/fishroom/";
const LONGN = ["Porcellio Laevis Dairy Cow Breeding Bin A", "Porcellio Scaber Orange Dalmatian Group B", "Armadillidium Vulgare Magic Potion Tub C"];
async function setup(H, state) {
  const { page } = H;
  if (state === "empty") return;
  if (state === "one") { await H.tap("#addbtn"); await page.evaluate(() => { const i = window.__sweepDeep("#newname")[0]; i.value = "Rubber Ducky"; i.dispatchEvent(new Event("input", { bubbles: true })); }); await H.tap("#addgo"); await H.wait(500); await home(H); return; }
  await H.tap("[data-app=samples]"); await H.wait(500);
  if (state === "samples") return;
  await page.evaluate(([FS, state, LONGN, LONGSP]) => {
    const keys = Object.keys(localStorage).filter((k) => k.startsWith(FS) && k.endsWith(".json"));
    const get = (k) => JSON.parse(localStorage.getItem(k) || "[]"), put = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    const tk = keys.find((k) => /tanks\.json$/.test(k)), lk = keys.find((k) => /log/.test(k) && Array.isArray(get(k)) && get(k).some((x) => /Added|Protein/.test(x.summary || "")));
    const tanks = get(tk), log = lk ? get(lk) : [];
    const isBin = (t) => { try { return JSON.parse(t.description || "{}").sample === true || true; } catch (e) { return true; } };
    if (state === "one") {
      const t = tanks[0], d = JSON.parse(t.description); delete d.sample; t.description = JSON.stringify(d);
      put(tk, [t]); if (lk) put(lk, []);
      for (const k of Object.keys(localStorage)) if (/isopod\/(samples|hint)/i.test(k)) localStorage.removeItem(k);
    } else if (state === "long") {
      const rn = {};
      tanks.forEach((t, i) => { if (!isBin(t)) return; const d = JSON.parse(t.description); rn[t.summary] = LONGN[i % 3]; t.summary = LONGN[i % 3]; if (d.species != null) d.species = LONGSP; if (d.name != null) d.name = t.summary; t.description = JSON.stringify(d); });
      log.forEach((l) => { for (const [a, b] of Object.entries(rn)) l.summary = l.summary.split(a).join(b); try { const d = JSON.parse(l.description); for (const k of Object.keys(d)) if (typeof d[k] === "string" && rn[d[k]]) d[k] = rn[d[k]]; l.description = JSON.stringify(d); } catch (e) { /* keep */ } });
      put(tk, tanks); if (lk) put(lk, log);
    } else if (state === "heavy") {
      const out = [], logs = [];
      for (let i = 0; i < 60; i++) { const t = JSON.parse(JSON.stringify(tanks[i % tanks.length])), d = JSON.parse(t.description); const was = t.summary; t.summary = `${was} ${i + 1}`; t.uid = `${t.uid}-${i}`; if (d.id) d.id = `${d.id}-${i}`; if (d.name) d.name = t.summary; t.description = JSON.stringify(d); out.push(t); }
      for (let k = 0; k < 12; k++) for (const l of log) { const c = JSON.parse(JSON.stringify(l)); c.uid = `${c.uid}-${k}`; try { const d = JSON.parse(c.description); if (d.id) d.id = `${d.id}-${k}`; c.description = JSON.stringify(d); } catch (e) { /* keep */ } logs.push(c); }
      put(tk, out); if (lk) put(lk, logs);
    }
  }, [FS, state, LONGN, H.LONGSP]);
  await page.reload(); await H.wait(900);
}
async function home(H) {
  for (let i = 0; i < 3 && (await H.has(".overlay, .modal, .arc-sit-wrap, #sitfull")); i++) await H.back();
  await H.tap(".iso-nav [data-tab=colonies]"); await H.page.evaluate(() => window.scrollTo(0, 0));
}
async function toast(H) { await H.page.evaluate(() => document.dispatchEvent(new CustomEvent("hass-notification", { detail: { message: "✅ Logged: Dairy Cow · Misted + Fed", action: { text: "Undo", action() {} }, duration: 60000 } }))); }
async function hideToast(H) { await H.page.evaluate(() => { const t = document.getElementById("toast"); if (!t.classList.contains("hidden")) document.getElementById("toastmsg").click(); }); }
const tab = (t) => async (H) => H.tap(`.iso-nav [data-tab=${t}]`);
const colony = async (H) => H.tap(".tile, .iso-row[data-open], [data-open]");
const inColony = (sel) => async (H) => (await colony(H)) && H.tap(sel);
const more = (sel) => async (H) => (await tab("more")(H)) && H.tap(sel);
// a colony's Log Something set to an event (and, for Split, Into another colony: the Keep Lines Pure note)
const logEv = (ev, into) => async (H) => (await colony(H)) && H.page.evaluate(([ev, into]) => {
  const sel = window.__sweepDeep("#ev")[0]; if (!sel) return false;
  sel.value = ev; sel.dispatchEvent(new Event("change", { bubbles: true }));
  return new Promise((res) => setTimeout(() => { const f = window.__sweepDeep("#fsplit")[0]; if (into && f) { const o = [...f.options].find((x) => x.value !== "\u0001new"); if (o) { f.value = o.value; f.dispatchEvent(new Event("change", { bubbles: true })); } } const c = window.__sweepDeep("[data-fkind], [data-ffood], #fsplitwarn")[0]; if (c) c.scrollIntoView({ block: "center" }); res(true); }, 120));
}, [ev, into || ""]);
const tool = (k) => async (H) => (await H.tap("[data-isotool=tools]")) && H.tap(`[data-isotool=${k}]`);
// Room And Trips (isoroom.js): guide ranges on every colony, a warm room reading, and Away Dates under way ("away") or just
// over ("back"), then Today
const roomTrip = (extra) => async (H) => {
  await H.page.evaluate(([FS, extra]) => {
    const tk = Object.keys(localStorage).find((k) => k.startsWith(FS) && /tanks\.json$/.test(k));
    const tanks = JSON.parse(localStorage.getItem(tk) || "[]");
    tanks.forEach((t, i) => { const d = JSON.parse(t.description || "{}"); d.tgt = { moist: "medium", t: i % 2 ? [65, 80] : [70, 78] }; t.description = JSON.stringify(d); });
    localStorage.setItem(tk, JSON.stringify(tanks));
    localStorage.setItem(FS + "room.json", JSON.stringify({ v: 1, readings: [{ at: Date.now() - 3600000, t: 86, h: 60 }] }));
    const day = (n) => { const x = new Date(Date.now() + n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
    if (extra === "away") localStorage.setItem(FS + "sitter.json", JSON.stringify({ v: 1, from: day(-1), to: day(5), away: true }));
    if (extra === "back") localStorage.setItem(FS + "sitter.json", JSON.stringify({ v: 1, from: day(-6), to: day(-1), away: true }));
  }, [FS, extra]);
  await H.page.reload(); await H.wait(900);
  return H.tap(".iso-nav [data-tab=today]");
};
function scenes() {
  return [
    { name: "welcome", state: "empty", go: async () => true },
    { name: "welcome-add", state: "empty", go: async (H) => H.tap("#addbtn") },
    { name: "welcome-bulk", state: "empty", go: async (H) => H.tap("[data-isotool=bulk]") },
    { name: "first-colony", state: "one", go: async () => true },
    { name: "colonies", go: async () => true },
    { name: "today", go: tab("today") },
    { name: "log", go: tab("log") },
    { name: "money", go: tab("money") },
    { name: "more", go: tab("more") },
    { name: "search", go: async (H) => H.tap("#searchbtn") },
    { name: "add-colony", go: async (H) => H.tap("#addbtn") },
    { name: "tools", go: async (H) => H.tap("[data-isotool=tools]") },
    { name: "tool-bulk", go: tool("bulk") },
    { name: "tool-split", go: tool("split") },
    { name: "tool-cull", go: tool("cull") },
    { name: "tool-sales", go: tool("sales") },
    { name: "log-fab", go: async (H) => H.tap("#isofab") },
    { name: "room-chart", go: async (H) => H.tap("#isochroom") },
    { name: "colony", go: colony },
    { name: "colony-edit", go: inColony("#editbtn") },
    { name: "colony-log-mold", go: logEv("Mold / Mites") },
    { name: "colony-log-protein", go: logEv("Protein") },
    { name: "colony-split-line", go: logEv("Split", true) },
    { name: "colony-photo", go: inColony("#binphoto"), kbd: false },
    { name: "colony-share", go: inColony("#isochshare") },
    { name: "colony-guide-pick", go: inColony("#gpick") },
    { name: "colony-edit-care", go: inColony("#editcare") },
    { name: "colony-edit-log", go: inColony("[data-editlog]") },
    { name: "colony-sale", go: inColony("#binsold") },
    { name: "colony-sitter", go: inColony("#binsitter") },
    { name: "colony-label", go: inColony("#binlabel") },
    { name: "sales-buyers", go: async (H) => (await tool("sales")(H)) && H.tap("#isobuyersopen") },
    { name: "sales-buyer", go: async (H) => (await tool("sales")(H)) && H.tap("[data-isobuyer]") },
    { name: "sales-sale", go: async (H) => (await tool("sales")(H)) && H.tap("[data-isosale]") },
    { name: "sales-avail", go: async (H) => (await tool("sales")(H)) && H.tap("#isoavailopen") },
    { name: "sale-shipped", go: async (H) => (await tab("money")(H)) && (await H.tap("#saleopen")) && H.tap("#sship summary") },
    { name: "purchase", go: async (H) => (await tab("money")(H)) && H.tap("#buyopen") },
    { name: "sale-trade", go: async (H) => (await tab("money")(H)) && H.tap("#saleopen") },
    { name: "money-all", go: async (H) => (await tab("money")(H)) && H.tap("#moneyopen2") },
    { name: "breeder-money", go: async (H) => (await tab("money")(H)) && H.tap("#isochmoney") },
    { name: "pro", go: more("[data-app=pro]") },
    { name: "supply-add", go: more("#supadd") },
    { name: "guide", go: more("#guideopen") },
    { name: "guide-page", go: async (H) => (await more("#guideopen")(H)) && H.tap("[data-gopen], [data-guide], .gcard, .grow, .iso-row[data-g]") },
    { name: "reminders", go: more("[data-app=reminders]") },
    { name: "sitter", go: more("[data-app=sitter]"), backTo: "[data-app=sitter]" },
    { name: "export", go: more("#exportopen") },
    { name: "restore", go: more("[data-app=restore]") },
    { name: "storage", go: more("[data-app=storage]") },
    { name: "privacy", go: more("[data-app=privacy]") },
    { name: "today-empty", state: "empty", go: tab("today") },
    { name: "log-empty", state: "empty", go: tab("log") },
    { name: "money-empty", state: "empty", go: tab("money") },
    { name: "today-room-hot", fresh: true, go: roomTrip("") },
    { name: "room-temp", fresh: true, go: async (H) => (await roomTrip("")(H)) && H.tap("[data-app=room]") },
    { name: "today-away", fresh: true, go: roomTrip("away") },
    { name: "today-back", fresh: true, go: roomTrip("back") },
  ];
}
module.exports = { setup, home, toast, hideToast, scenes };
