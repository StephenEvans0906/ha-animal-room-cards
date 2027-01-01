// Isopod Room card for Home Assistant: bins from todo.isopods, log to todo.isopod_log, settings in todo.isopod_notes.
// Data per bin is JSON in the todo item's description (care card + status fields).
(() => {
const { esc, parse, todayStr, dnum, addDays, daysBetween, prettyShort, prettyIn, fmtMoney, readNum: readNum0, readDate, realDate, RoomCardBase, STYLE } = window.ARC;

// the bin rules (app/www/isopodlogic.js, loaded first in the bundle)
const { cultureWords, spWords, guideWords, morphDiff, badComma, catOf, isoCat, quarBad, everyOf, priceOf, qtyOf, countParse, binCount, careIso, badDate, badDateSay, IsoLogic, DATE_EV, PROB_EV, CNT_EV, weekStartOf, binId, twoLines, twoNames, maintSnap, maintOn, baseName, speciesPart, nameLine, lineKey, sciOf, buyCheck, splitNameCheck, isMixed, mixedKinds, binKey, sameLine, maintLandsTxt, schedEvery: schedEvery0, quarOf, tgtRange, moistOf, binNameErr } = window.IsopodLogic;
// every number box (D9, Stephen 26 Dec): a comma is thousands only before exactly three digits; "1,5" is refused, never 15 or 1.5
const readNum = (text, kind, label) => (badComma(text) ? { err: `⚠️ ${label}: Use A Period For Decimals (3.5)` } : readNum0(text, kind, label));
// Maintenance Days (tests 2960-2962): the phone app's setting (isoapp.js IsoApp.maint); the dashboard has none, so nothing moves there
const maintSet = () => { try { const A = window.IsoApp; return A && typeof A.maint === "function" ? A.maint() : null; } catch (e) { return null; } };
const I_BINS = "todo.isopods";
const I_LOG = "todo.isopod_log";
const I_NOTES = "todo.isopod_notes";
const I_SUP = "todo.isopod_supplies";
const I_DEL = "todo.isopod_deleted";
const I_BUY_CATS = ["Isopods", "Supplies", "Food", "Substrate", "Enclosure", "Other"];
const I_SALE_CATS = ["Isopods", "Other"];
const I_NEW_BIN = "\u0001new"; // the Purchase form's "New Bin" choice
const EVENTS = ["Count Update", "Protein", "Calcium", "Mancae Spotted", "Mold / Mites", "Problem Cleared", "Litter / Substrate Top-Up", "Treatment", "Split", "Selected", "Loss", "Note"];
// [quantity placeholder, note placeholder]
const FIELDS = {
  "Count Update": ["New Count", "Note (Optional)"],
  "Mancae Spotted": ["", "Note (Optional)"],
  "Mold / Mites": ["", "What You Saw / Did"],
  "Problem Cleared": ["", "Note (Optional)"],
  "Split": ["How Many", "Note (Optional)"],
  "Treatment": ["Days (Course)", "Treatment (Predatory Mites…)"],
  "Litter / Substrate Top-Up": ["", "What Was Added (Optional)"],
  "Loss": ["How Many (Optional)", "Cause (Optional)"],
  "Protein": ["", "Note (Optional)"],
  "Calcium": ["", "Note (Optional)"],
  "Selected": ["How Many Kept (Optional)", "Kept For (High White, No Spots…)"],
  "Note": ["", "Note"],
};
// optional chips on the Log form (0 taps when skipped): a Mold / Mites entry's kind and a Loss's cause go first in its
// note ("Fungus Gnats · On The Lid"), so the bin's problem line and Home Assistant's script read them with no new field
const PROB_KINDS = ["Mold", "Grain Mites", "Fungus Gnats", "Phorid Flies", "Ants", "Die-Off", "Dried Out", "Waterlogged"];
const LOSS_CAUSES = ["Too Hot", "Too Cold", "Dried Out", "Too Wet", "Mold", "Mites", "Old Age", "Unknown"];
const KIND_CHIPS = { "Mold / Mites": ["Problem Kind", PROB_KINDS], Loss: ["Cause Of Loss", LOSS_CAUSES] };
// the kind a note starts with ("Fungus Gnats · …"), or ""
const kindOf = (note, list) => { const t = String(note || "").trim(); return list.find((k) => t === k || t.startsWith(`${k} · `)) || ""; };
// a problem as words (leaftend2): the stored "Jan 28: Mold · white fuzz" (or just "Jan 28") reads "Mold Since Jan 28", the
// tile, the colony's banner and Today said only a red "Jan 28"
const probParts = (p) => { const t = String(p || "").trim(), i = t.indexOf(":"); return { date: (i >= 0 ? t.slice(0, i) : t).trim(), rest: i >= 0 ? t.slice(i + 1).trim() : "" }; };
const probKind = (p) => { const { rest } = probParts(p), k = kindOf(rest, PROB_KINDS); return k || (/mou?ld|fuzz|fung/i.test(rest) ? "Mold" : /mite/i.test(rest) ? "Mites" : ""); };
const probLabel = (p) => { const t = String(p || "").trim(); if (!t) return ""; const { date } = probParts(t); return /^[A-Z][a-z]{2} \d{1,2}(, \d{4})?$/.test(date) ? `${probKind(t) || "Mold Or Mites"} Since ${date}` : t; };
// what the keeper typed after the kind ("white fuzz"), for the banner's small line
const probNote = (p) => { const { rest } = probParts(p), k = kindOf(rest, PROB_KINDS); return (k ? rest.slice(k.length).replace(/^\s*·\s*/, "") : rest).trim(); };
const PROB_TIP = "For mold or mites: take out leftover food, let the top dry a little and give it more air.";
// What Was Fed (Protein / Calcium): saved as the entry's What; the bin's last foods come first, these fill the row
const FOODS = { Protein: ["Fish Flakes", "Shrimp Pellets", "Dried Mealworms", "Gammarus"], Calcium: ["Cuttlebone", "Eggshell", "Limestone", "Oyster Shell"] };
// Keep Lines Pure: a bin's line is its Line box, else the "(…)" part of its name ("Dairy Cow (Line B) #3" → "Line B"; a
// sync's "(2)" is part of the name, not a Line): baseName, speciesPart, nameLine, lineKey and sciOf are in isopodlogic.js
// one line per bin: two lines in one box or name ("Line B x Line C", "B/C", "B, C") are refused (twoLines / twoNames,
// isopodlogic.js)
const ONE_LINE = "⚠️ One Line Per Bin: Lines stay pure, so give each line its own bin.";
// a bin's name with two species or lines in it, where the Mixed Bin switch is on the form (Add, Edit Bin)
const NAME_ONE_LINE = "⚠️ One Line Per Bin: Turn On Mixed Bin (Cleanup Crew) For A Mixed Bin";
// Mixed Bin (Cleanup Crew; Stephen, 26 Dec 2026): a bin that takes any species (isMixed / mixedKinds in isopodlogic.js)
const MIXED_HINT = "Any species can go in. Animals from here never go back into a pure bin.";
const LINE_KEYS = ["line", "lineFrom", "gen", "selFor"];
// the generation after this one, for a bin split from it: "F2" → "F3", "Gen 2" → "Gen 3", "2" → "3"; other text stays
const nextGen = (g) => { const t = String(g == null ? "" : g).trim(), m = /^(f|gen\.?\s*|g)?(\d{1,3})$/i.exec(t); return m ? `${m[1] || ""}${+m[2] + 1}` : t; };
// a Purchase's What that names no species ("Starter Culture", "Isopods", "Adults"): fine for any bin
// a purchase's What that names springtails: its new bin is a springtail culture (Duet E9 #1)
const SPRING_WHAT = /\bspringtails?\b|\bcollembola\b/i;
const BUY_PLAIN = /^(isopods?|springtails?|starter( culture)?|cultures?|colony|colonies|restock|more|extras?|adults?|juveniles?|juvies|mancae|breeders?|breeding group|group|sub ?adults?|mixed sizes?)$/i;
// a species name as saved: trimmed, one space between words, each word starting with a capital ("rubber ducky" → "Rubber
// Ducky"); capitals typed are kept (the Fish card's titleName)
const titleName = (x) => String(x == null ? "" : x).trim().replace(/\s+/g, " ").replace(/(^|[\s(])(\p{Ll})/gu, (m, a, c) => a + c.toUpperCase());
// every event the script takes, and the boxes Edit Entry shows for each
const I_ALL_EVENTS = ["Misted & Fed", "Protein", "Calcium", "Count Update", "Sold", "Bought", "Traded", "Mancae Spotted", "Mold / Mites", "Problem Cleared", "Litter / Substrate Top-Up", "Treatment", "Split", "Split In", "Selected", "Arrived", "Loss", "Note"];
const I_MONEY_EV = ["Sold", "Bought", "Traded"];
// entries made only with their other half (Split ↔ Split In, Arrived ↔ its order)
const I_PAIRED = ["Split", "Split In", "Arrived"];
const I_EV_FIELDS = {
  "Misted & Fed": ["note"], Protein: ["what", "note"], Calcium: ["what", "note"], Selected: ["qty", "note"], "Mancae Spotted": ["note"], "Problem Cleared": ["note"],
  "Mold / Mites": ["note"], "Litter / Substrate Top-Up": ["note"], "Count Update": ["qty", "note"], Added: ["qty", "note"], Treatment: ["qty", "note"], "Split In": ["qty", "note"], Arrived: ["qty", "note"], Loss: ["qty", "note"], Split: ["qty", "note"], Note: ["note"],
  Sold: ["qty", "price", "what", "cat", "buyer", "platform", "fee", "note"], Traded: ["qty", "what", "cat", "buyer", "note"], Bought: ["qty", "price", "what", "cat", "seller", "platform", "note"],
};
const I_EV_LBL = { qty: "How Many", price: "Price $", what: "What", cat: "Category", buyer: "Buyer", seller: "From", platform: "Platform", fee: "Fees $", note: "Note" };
const I_EV_REQ = { "Count Update": ["qty"], Sold: ["price"], Bought: ["price"], Note: ["note"] };
const CARE = [
  ["temperature", "🌡️", "Temperature"],
  ["mist_schedule", "🗓️", "Misting Schedule"],
  ["moisture", "💧", "Moisture"],
  ["ventilation", "🌬️", "Ventilation"],
  ["substrate", "🪵", "Substrate"],
  ["diet", "🥕", "Diet"],
  ["protein_calcium", "🍤", "Protein & Calcium"],
  ["watch_out", "⚠️", "Watch Out"],
];
// the care card a springtail culture starts with (editable by hand)
const SPRING_CARE = {
  name: "Springtails (Collembola, e.g. Folsomia candida)", looks: "Tiny white or grey jumping hexapods", difficulty: "Beginner; fast breeding",
  temperature: "Room temperature (65-80°F) suits them.", moisture: "Keep the substrate always damp; they dry out fast.",
  mist_schedule: "Weekly is fine. Mist or add a little water when the surface looks dry.", ventilation: "Low; a lid with a few small holes.",
  substrate: "Charcoal and clay or damp coco fiber; a few leaves.", diet: "A few grains of active dry yeast or rice, small amounts.",
  watch_out: "Mold from overfeeding; feed again only when the last food is gone.", confidence: "Built-in starting card", sources: "General hobby care",
};
// CSV: a cell that could start a spreadsheet formula gets a ' in front; Excel reads accents with the BOM
const csvCell = (v) => { if (v == null) return ""; if (typeof v === "number") return String(v); let t = String(v); if (/^[=+\-@]/.test(t)) t = `'${t}`; return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
const cents = (v) => { const n = +v; return isFinite(n) ? Math.round(n * 100) / 100 : v; },
  toCsv = (rows) => rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
const BOM = "\uFEFF";
const CUTE = ["🍄", "🌿", "🌙", "🔮", "🪨", "🕯️", "🪲", "🍂", "🌱", "🪵", "🌘", "🪴"];
// the count as the Edit Bin box shows it (what was typed, when it was a range or text)
const countBox = (d) => (d && d.countNote != null && String(d.countNote).trim() !== "" ? String(d.countNote) : d && d.count != null ? String(d.count) : "");
const fmtCount = (n) => Number(n).toLocaleString("en-US");
// a supply's unit as shown beside a number (R6: "Now 1 bag", not "1 bags"; the stored unit stays as typed)
const unitFor = (n, u) => { const t = String(u || ""); return Number(n) === 1 && /[^s]s$/i.test(t) && !/(ss|us|is)$/i.test(t) ? t.slice(0, -1) : t; };
// "Count" as shown: "25 (20-30)", "1,500", "Not Counted (lots)", or "" when there is none
const countText = (d) => { const c = binCount(d); return c.n != null ? `${fmtCount(c.n)}${c.text && c.text !== String(c.n) ? ` (${c.text})` : ""}` : c.text ? `Not Counted (${c.text})` : ""; };
// a stored date as the screen shows it ("Dec 15"; another year says the year); old text is shown as it is
// (R8: one written like a date that is no real day, "Dec 0" or "Feb 30", says so: "Dec 0 Isn't A Real Date")
const showDate = (v) => { const i = careIso(v); return i ? prettyIn(i) : badDate(v) ? badDateSay(v) : String(v || ""); };
const MONEY_FOLD = (x) => String(x || "").trim().replace(/\s+/g, " ").toLowerCase();
// care schedules per bin (Edit Bin, stored in every {mist, protein, calcium, topup}; blank = the default, 0 = none):
// [key, the bin's date field, what is due, the event that does it, default days]
const CULT_COUNT = "Count Must Be A Number, A Range Like 20-30, 1.5k Or Words Like Lots";
const SCHED = [["mist", "last_care", "Misting", "Misted & Fed", 7], ["protein", "protein", "Protein", "Protein", 14], ["calcium", "calcium", "Calcium", "Calcium", 30], ["topup", "topup", "Top-Up", "Litter / Substrate Top-Up", 30]];
// (one reader: IsopodLogic.schedEvery, which the Pet Sitter Sheet uses too; "14 days" / "every 14 days" read as 14)
const schedEvery = (d, k) => schedEvery0(d, k);
// one schedule of a bin → null (not scheduled) or {every, last, next, late (days overdue, 0 = due today), due}
const dueOf = (b, k, today = todayStr()) => {
  const d = b._d || parse(b.description), every = schedEvery(d, k); if (!every) return null;
  const F = SCHED.find((x) => x[0] === k)[1], last = careIso(d[F]), r = dueOf0(d, k, F, last, b, every, today);
  // (R8: a stored date that is no real day, "Dec 99", is no date, and the row names it: bad)
  return r && badDate(d[F]) ? { ...r, bad: String(d[F]).trim() } : r;
};
const dueOf0 = (d, k, F, last, b, every, today) => {
  // a misting with no date on record: the tended check says it (older bins)
  // (a checked-off bin never misted waits for the Monday reset, so its next misting is next Monday, not "in 7 days" from
  // whatever today is; one added this week (isopod_add checks it off) is fresh: "Due In 4d · Never Logged", never "Tended"
  // with "No Misting Date Yet", which is kept for a bin really checked off without a date; Dec 30 2026)
  if (!last && k === "mist") { const ws = weekStartOf(today), ad = iAddedIso(d.added), fresh = !!ad && ad >= ws; return b.status === "completed" ? { every, last: "", next: addDays(ws, 7), late: -daysBetween(today, addDays(ws, 7)), due: false, st: true, fresh } : { every, last: "", next: today, late: 0, due: true, st: true, fresh }; }
  // the real due date counts from the day it was last done; Maintenance Days then move it onto a care day (never from a
  // moved date, so nothing drifts); "Keep Exact Date" on the bin (maintExact) keeps it as it is
  // (R7: never done and no readable Added, so nothing to count from: due today everywhere, as Corkbark's "never done, no
  // start"; the tile, Tend All, the popup, Today, reminders, the widget and the Pet Sitter Sheet all give that one answer)
  if (!last && !iAddedIso(d.added)) return { every, last: "", next: today, late: 0, due: true, none: true };
  const from = last || iAddedIso(d.added), real = addDays(from, every);
  const next = maintSnap(real, maintSet(), { today, lastDone: from, every, exact: d.maintExact === true }), late = daysBetween(next, today);
  return { every, last, next, late, due: late >= 0, moved: next !== real };
};
const dueWord = (x) => (!x ? "Not Scheduled" : x.late > 0 ? `Overdue ${x.late}d` : x.late === 0 ? "Due Today" : `Due In ${-x.late}d`);
// Maintenance Days that change a schedule's rhythm for good (finding 15): "Lands Every 7 Days On Your Days", else ""
const landsOf = (d, k) => { const ev = schedEvery(d, k); return ev > 0 && !(d && d.maintExact === true) && maintLandsTxt ? maintLandsTxt(ev, maintSet()) : ""; };
// the bin popup's wording: a date moved onto a Maintenance Day says so ("Due Mon (Maintenance Day)")
// (one wording in all three apps: "Due In 3d (Maintenance Day)", "Due Today (Maintenance Day)")
const dueWordM = (x) => (x && x.moved && x.late <= 0 ? `${dueWord(x)} (Maintenance Day)` : dueWord(x));
// Due first (AGENTS.md): a scheduled row's big line is when it is due (Overdue red, Due Today or within DUE_SOON days amber), the
// small line under it what was last done and how often ("Misted 3d Ago · Every 7 Days"); returns HTML. On a Pet Sitter trip a
// due one says "With The Sitter", as the tile and Today do (away); a misting checked off with no date says "✅ Tended"
const DUE_SOON = 3;
const agoI = (iso) => { const n = iso ? daysBetween(iso, todayStr()) : NaN; return isNaN(n) ? "" : n === 0 ? "Today" : n === 1 ? "Yesterday" : n > 0 ? `${n}d Ago` : showDate(iso); };
const lastSay = (verb, iso) => (iso && agoI(iso) ? `${verb} ${agoI(iso)}` : "Never Logged");
const everySay = (n) => `Every ${n} ${+n === 1 ? "Day" : "Days"}`;
// (away: the trip's last day, YYYY-MM-DD; R8: a job falling due any day of the trip is the sitter's too, as the tile, Today
// and the Pet Sitter Sheet say, not only one due now)
const dueFirst = (x, verb, pre = "", away = "", tendedNoDate = false) => {
  const big = away && (x.late >= 0 || (x.next && x.next <= away)) ? `<span class="duebig">✈️ With The Sitter</span>` : tendedNoDate ? `<span class="duebig">✅ Tended</span>` : `<span class="duebig ${x.late > 0 ? "neg" : x.late >= -DUE_SOON ? "bad" : ""}">${esc(pre + dueWordM(x))}</span>`;
  return `${big}<br><span class="muted small">${x.bad ? esc(badDateSay(x.bad)) : tendedNoDate ? "No Misting Date Yet" : esc(lastSay(verb, x.last))} · ${everySay(x.every)}</span>`;
};
// a row with no schedule: its last date is the big line ("Misted 3d Ago", "Never Logged")
const noSched = (verb, iso, pre = "") => `<span class="duebig">${esc(badDate(iso) ? badDateSay(iso) : pre + lastSay(verb, careIso(iso)))}</span><br><span class="muted small">No Schedule</span>`;
const SCHED_VERB = { mist: "Misted", protein: "Fed Protein", calcium: "Gave Calcium", topup: "Topped Up" };
// "added" is YYYY-MM-DD (edit form) or "Dec 10, 2026" (script.isopod_add); returns YYYY-MM-DD or "".
// (D9: the yearless "Dec 7" the first card saved, and "12/01/2026" / "2026/12/01", are read too: careIso's rule)
const iAddedIso = (v) => careIso(v);
const cute = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.codePointAt(0)) >>> 0; return CUTE[h % CUTE.length]; };

class IsopodRoomCard extends RoomCardBase {
  constructor() {
    super();
    this.LISTS = [I_BINS, I_LOG, I_NOTES, I_SUP];
    this.SETTINGS_LIST = I_NOTES;
    this.PAGE = "isopod";
    this.SECT_NAMES = { bins: "Colonies" };
    this.ACCENTS = { moss: "#7a9a5b", amber: "#c9973f", plum: "#8e5f86", rust: "#b4643c", gold: "#c8a951" };
    this.THEME = I_THEME + I_EXTRA;
    // sync-ready (for the app later): every write stamps updated / v, every delete leaves a marker in todo.isopod_deleted
    this.SYNC_LISTS = { [I_BINS]: "bins", [I_LOG]: "log", [I_SUP]: "supplies" };
    this.DELETED_LIST = I_DEL;
  }
  getCardSize() { return 8; }

  _accentCss(a) {
    return `:host { --t-accent: ${a}; --w-gold: ${a}; } button.primary { background: ${a}; color: #161f14; border-color: ${a}; } .sect, .sect2 { color: ${a}; } .qb:active, .segb.on, .mchip.on { background: ${a}; border-color: ${a}; color: #161f14; } .logedit { border-color: ${a}; }`;
  }

  // ---------- log editing ----------
  // only JSON entries can be edited (an old summary-only line would be replaced by a near-empty record)
  _canEditLog(l) { const d = (l && (l._d || parse(l.description))) || {}; return d.type === "event"; }
  // the event the open Edit Entry shows now (its Event box), else the saved one
  _editEvent(d) {
    const le = this._state.leEv, el = this.shadowRoot && this.shadowRoot.getElementById("le_event");
    return le && el && le.uid === this._state.editLog && el.value === le.v && I_EV_FIELDS[le.v] ? le.v : d.event;
  }
  _editFields(d) {
    const ev = this._editEvent(d || {});
    const f = [["date", "Date"], ["event", "Event", "select"], ["species", "Bin", "select"]];
    (I_EV_FIELDS[ev] || I_EV_FIELDS.Note).forEach((k) => f.push([k, k === "what" && FOODS[ev] ? "What Was Fed" : k === "qty" && ev === "Selected" ? "How Many Kept" : I_EV_LBL[k] || k, ["qty", "price", "fee"].includes(k) ? "num" : k === "cat" ? "select" : ""]));
    return f;
  }
  _editOptions(k, d) {
    // Split / Split In / Arrived need their other half, so an entry can't be turned into one (it keeps its own)
    // (R10: an entry stored with no Event shows "Not Set", so a save that leaves it keeps it as stored)
    if (k === "event") return (d.event == null || d.event === "" ? [["", "Not Set"]] : []).concat(I_ALL_EVENTS.filter((e) => !I_PAIRED.includes(e) || e === d.event).concat(I_ALL_EVENTS.includes(d.event) || !d.event ? [] : [d.event]).map((e) => [e, e]));
    if (k === "species") {
      const names = this._items(I_BINS).map((b) => String(b.summary || "")).filter(Boolean).sort((a, b) => a.localeCompare(b));
      if (d.species && !names.includes(d.species)) names.unshift(d.species);
      return (I_MONEY_EV.includes(this._editEvent(d)) || !d.species ? [["", "General (No Bin)"]] : []).concat(names.map((n) => [n, n]));
    }
    if (k === "cat") {
      const cats = this._editEvent(d) === "Bought" ? I_BUY_CATS : I_SALE_CATS;
      return [["", "None"]].concat(cats.concat(d.cat && !cats.includes(d.cat) ? [d.cat] : []).map((c) => [c, c]));
    }
    return [];
  }
  _editShown(k, d) { return d[k] ?? ""; }
  // (R9: Edit Entry reads a stored or typed date as every other screen does, careIso; an impossible one shows as typed)
  _editRead(v) { return careIso(v); }
  _editInput(k, d) { return (k === "price" || k === "fee") && typeof d[k] === "string" && d[k].trim() !== "" ? d[k] : null; }
  // Edit Entry: values an entry of that event can't lose
  _editRequired(d) { return I_EV_REQ[d.event] || []; }
  _editCheck(d, old) {
    const has = (k) => d[k] != null && String(d[k]).trim() !== "";
    // (R10: only when the Bin or Event was changed: a Note-only save on an older General line changes only the note)
    if (!d.species && !I_MONEY_EV.includes(d.event) && (d.species !== old.species || d.event !== old.event)) return `⚠️ Pick A Bin For ${d.event || "This Entry"}`;
    // a changed event must have what that event needs (a Count Update its count, a sale its price)
    const miss = (I_EV_REQ[d.event] || []).find((k) => !has(k));
    if (miss && d.event !== old.event) return `⚠️ ${I_EV_LBL[miss] || miss} Can't Be Empty For ${d.event}`;
    // (Duet E19 #4: a Total changed here keeps the Sale and DOA forms' rules: never under the Shipping Charged it includes,
    // nor under its refund)
    if ((d.event === "Sold" || d.event === "Traded") && String(d.price ?? "") !== String(old.price ?? "")) {
      const tot = priceOf(d.price) || 0, ch = d.ship && typeof d.ship === "object" ? priceOf(d.ship.charged) || 0 : 0, rf = d.doa && typeof d.doa === "object" ? priceOf(d.doa.refund) || 0 : 0;
      if (ch > 0 && ch > tot) return `⚠️ Shipping Charged Can't Be More Than Total Received: This Sale Charged ${fmtMoney(ch)} Shipping, So The Total Can't Be Under ${fmtMoney(ch)}`;
      if (rf > 0 && rf > tot) return `⚠️ The Refund Can't Be More Than The Sale: ${fmtMoney(rf)} Was Refunded, So The Total Can't Be Under ${fmtMoney(rf)}`;
    }
    return "";
  }
  async _saveLogEdit() {
    const s = this._state, it = this._items(s.editLogEid).find((x) => x.uid === s.editLog);
    if (it && !this._canEditLog(it)) { this._toast("⚠️ This Old Entry Can't Be Edited. Delete It And Log It Again."); s.editLog = null; this._render(); return; }
    // the boxes an event doesn't have are dropped (a misting with a price left over from a sale)
    return super._saveLogEdit();
  }
  // the boxes an event doesn't have (a Note keeps no How Many; a Loss no price or buyer), dropped only when the Event was
  // changed (R9: a field the form didn't show was never touched, so it is never deleted: an older "sold 5 · $10" or
  // "Fed · carrot" line whose event no form offers keeps its How Many, price and What on a Note-only save)
  _isoStrip(d, old) {
    if (old && d.event === old.event) return d;
    const keep = new Set(["type", "id", "date", "sortKey", "species", "event", ...(I_EV_FIELDS[d.event] || I_EV_FIELDS.Note)]);
    Object.keys(d).forEach((k) => { if (!keep.has(k) && ["qty", "price", "what", "cat", "buyer", "seller", "platform", "fee", "note"].includes(k)) delete d[k]; });
    return d;
  }
  async _commitEdit(eid, it, old, d, summary) {
    this._isoStrip(d, old);
    if (old.pair && ["Split", "Split In"].includes(old.event) && (d.species !== old.species || d.event !== old.event)) return { error: "⚠️ A Split's Bins Can't Be Changed Here: Delete The Split And Split Again" };
    // Keep Lines Pure: an entry can't become a Split / Split In / Arrived (they need their pair), an Arrived stays on its
    // order's bin, and animals counted into a bin (Bought, Arrived, Added, Split In) can't move to another species or line
    if (d.event !== old.event && I_PAIRED.includes(d.event)) return { error: d.event === "Arrived" ? "⚠️ Arrived Can't Be Picked Here: Mark The Order 📦 Arrived" : `⚠️ ${d.event} Can't Be Picked Here: Use Split On The Colony` };
    if (old.event === "Arrived" && d.species !== old.species) return { error: "⚠️ An Arrival's Bin Can't Be Changed Here: Delete It And Mark The Order 📦 Arrived Again" };
    // (R10: an online order is a purchase of isopods whatever its Category says: it is counted when it arrives)
    const isoOrder = d.event === "Bought" && (d.order === "open" || old.order === "open");
    if (isoOrder && old.event === "Bought" && !isoCat(d.cat) && (d.cat || "") !== (old.cat || "")) return { error: "⚠️ An Online Order Stays In Isopods: Cancel The Order And Log The Purchase Again For Another Category" };
    // (R11: a purchase already counted into its bin is isopods too, whatever its Category says now: it stays in Isopods, and
    // its What gets the line check on any change, a How Many included, so another line is never counted in)
    const counted = d.event === "Bought" && old.event === "Bought" && IsoLogic.buyCounts(old);
    if (counted && !isoCat(d.cat) && (d.cat || "") !== (old.cat || "")) return { error: "⚠️ A Counted Purchase Stays In Isopods: Delete It And Log The Purchase Again For Another Category" };
    // (R12 #1: an entry that changed the count (a Sold, Loss, Count Update, or a counted purchase made a Note) keeps that count
    // effect, so turned into a Bought it is counted in: it can only become a purchase of isopods, with the line check below)
    const fxOld = d.event === "Bought" && old.event !== "Bought" && !!old.fx && typeof old.fx === "object" && "count" in old.fx;
    if (fxOld && !isoCat(d.cat)) return { error: "⚠️ This Entry Changed The Colony's Count, So It Can Only Become A Purchase Of Isopods: Delete It And Log The Purchase Again For Another Category" };
    const isoBuy = d.event === "Bought" && (isoCat(d.cat) || isoOrder || counted || fxOld);
    if (["Arrived", "Added", "Split In"].concat(isoBuy ? ["Bought"] : []).includes(d.event) && d.species && old.species && d.species !== old.species) {
      const lc = this._lineCheck(old.species, d.species); if (lc.block) return { error: `⚠️ Lines Stay Separate: ${lc.block}` };
    }
    // (R9: a Category changed into Isopods is a purchase of isopods now, so it gets the Purchase form's line check too)
    if (isoBuy && d.species && (d.species !== old.species || d.what !== old.what || d.event !== old.event || (d.cat || "") !== (old.cat || "") || (counted && String(d.qty ?? "") !== String(old.qty ?? "")))) {
      const lc = this._whatCheck(d.species, d.what); if (lc.block) return { error: `⚠️ Lines Stay Separate: ${lc.block}` };
    }
    // an edit takes out no more than a new entry could: what the bin holds now plus what this entry already took
    const OUT = ["Sold", "Traded", "Loss", "Split"];
    if (OUT.includes(d.event) && d.species) {
      const b = this._items(I_BINS).find((x) => x.summary === d.species), c = b ? binCount(parse(b.description)) : { n: null };
      const took = OUT.includes(old.event) && old.species === d.species ? qtyOf(old.qty) || 0 : 0, q = qtyOf(d.qty) || 0;
      if (c.n != null && q > c.n + took) return { error: `⚠️ Only ${fmtCount(c.n + took)} ${d.species} In The Bin` };
    }
    const out = await super._commitEdit(eid, it, old, d, summary);
    // the other half of a Split takes the same How Many and date
    let pairNote = "";
    if (old.pair && ["Split", "Split In"].includes(old.event) && (String(d.qty) !== String(old.qty) || d.date !== old.date)) {
      const log = (await this._fresh(I_LOG)) || this._items(I_LOG);
      const other = log.find((x) => { const o = parse(x.description); return o.pair === old.pair && o.id !== old.id && ["Split", "Split In"].includes(o.event); });
      if (other) {
        const o = parse(other.description), n = { ...o, qty: d.qty, date: d.date, sortKey: d.sortKey };
        try {
          await this._hass.callService("todo", "update_item", { entity_id: I_LOG, item: other.uid, rename: this._summaryFor(n, other.summary), description: JSON.stringify(this._stamp(I_LOG, n)) });
          const f = await this._fixBin(o.species, { removed: [o], added: [n] });
          pairNote = ` · Other Half Changed Too${f.now != null ? ` · ${o.species} Count Now ${fmtCount(f.now)}` : ""}`;
        } catch (e) { pairNote = ` · ⚠️ The Other Half Wasn't Changed: ${e.message || e}`; }
      }
    }
    // the bin (or both bins, when the entry moved) follows the edited entry
    const notes = [];
    // later entries that saved this one's date or problem as "the value before them" get what it had replaced, as on delete
    const moved = d.date !== old.date || d.event !== old.event || d.species !== old.species || (PROB_EV.includes(old.event) && (d.note || "") !== (old.note || ""));
    if (moved && old.fx && old.species && (DATE_EV[old.event] || PROB_EV.includes(old.event))) {
      try {
        const log = await this._fresh(I_LOG);
        await this._updateMany(IsoLogic.repairFx(old, IsoLogic.ents(log || [], old.species)).map((x) => ({ entity_id: I_LOG, item: x.it.uid, description: JSON.stringify(this._stamp(I_LOG, x.d)) })), { stop: true });
      } catch (e) { notes.push(`⚠️ Later Entries Not Updated: ${e.message || e}`); }
    }
    try {
      if (old.species && old.species === d.species) {
        const f = await this._fixBin(d.species, { removed: [old], added: [d] });
        if (f.kept) notes.push(`${d.species} Count Kept`); else if (f.now != null && f.recounted) notes.push(`${d.species} Count Now ${fmtCount(f.now)}`);
      } else {
        if (old.species) { const f = await this._fixBin(old.species, { removed: [old] }); if (f.kept) notes.push(`${old.species} Count Kept`); else if (f.now != null && f.recounted) notes.push(`${old.species} Count Now ${fmtCount(f.now)}`); }
        if (d.species) { const f = await this._fixBin(d.species, { added: [d] }); if (f.now != null && f.recounted) notes.push(`${d.species} Count Now ${fmtCount(f.now)}`); }
      }
    } catch (e) { notes.push(`⚠️ Bin Not Updated: ${e.message || e}`); }
    return { ...(out || {}), note: notes.map((n) => ` · ${n}`).join("") + pairNote };
  }
  // how the money numbers show on the main page, kept on this device: auto | show | small (default Always Big, as before)
  _moneyPref() { try { const v = window.localStorage.getItem("arc/isopod-room-card/pref.moneyTile"); return ["auto", "show", "small"].includes(v) ? v : "show"; } catch (e) { return "show"; } }
  _setMoneyPref(v) {
    try { window.localStorage.setItem("arc/isopod-room-card/pref.moneyTile", v); } catch (e) { this._toast("⚠️ Couldn't Save That Choice On This Device"); return; }
    this._toast(`✅ Money On The Main Page: ${{ auto: "Auto", show: "Always Big", small: "Always Small" }[v]}`); this._render();
  }
  // Money's Rename: isopods (and entries without a category) are saved capitalized, as bins are
  _moneySavedName(eid, old, d) { return d.what && isoCat(d.cat) ? titleName(d.what) : d.what; }
  // Money's drill-down offers Edit only on entries that can be edited
  // Money → Rename leaves out a bin's read-only starter price (it isn't a log entry; Edit Bin changes it)
  _moneyRenameList(key) { return super._moneyRenameList(key).filter((x) => !(x.e.starter || x.e.refund || (x.e.item && x.e.item._d && (x.e.item._d.starter || x.e.item._d.refund)))); }
  _moneyEntryHtml(x, eid, entityLabel, sales) {
    const html = super._moneyEntryHtml(x, eid, entityLabel, sales);
    if (x && x.e && x.e.starter) return html.replace(/<div class="mentrybtns">[\s\S]*?<\/div>/, `<div class="muted small">From ${esc(x.e.entity)}'s What I Paid (Edit Bin)</div>`);
    if (x && x.e && x.e.refund) return html.replace(/<div class="mentrybtns">[\s\S]*?<\/div>/, `<div class="muted small">From the DOA report on the ${esc(x.e.saleDate ? `${prettyShort(x.e.saleDate)} ` : "")}sale. Change it on that sale's page in the Sales Log.</div>`);
    return x && x.e && x.e.item && !this._canEditLog(x.e.item) ? html.replace(/<button class="primary alt" id="mentryedit"[^>]*>✏️ Edit<\/button>/, "") : html;
  }
  _summaryFor(d0) {
    // (R9: a line whose event no form offers, an older "sold 5 · $10", keeps every part it has)
    const d = d0 && d0.type === "event" && d0.event && I_EV_FIELDS[d0.event] ? this._isoStrip({ ...d0 }) : d0;
    // (R7: an older date, "12/12/2026" or "Dec 12", is read once, careIso, so the rebuilt line says "Dec 12" as the log does)
    const monD = prettyShort(careIso(d.date)) || d.date || "";
    // (an old text price stays in the line: "$1,250.50" as its number, "12.99 each" as typed)
    // (R6: as Money shows it, "$1,250.50", "$25"; a $0 sale or purchase says "$0", as isopod_log writes it)
    const pv = priceOf(d.price), priceStr = d.price == null || d.price === "" ? "" : pv == null ? ` · ${String(d.price).trim()}` : ` · $${pv.toLocaleString("en-US", { minimumFractionDigits: pv % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
    // (R10: an entry stored with no Event says "Not Set", as Edit Entry's Event box does; one with outer spaces shows trimmed)
    const head = `${monD} · ${String(d.species ?? "").trim() || "General"} · ${String(d.event ?? "").trim() || "Not Set"}${d.qty ? ` ${d.qty}` : ""}${priceStr}`;
    const tail = [d.what, d.buyer ? `→ ${d.buyer}` : "", d.note].filter(Boolean);
    return [head, ...tail].join(" · ");
  }

  // ---------- the bin follows its log (IsoLogic) ----------
  // a list read fresh from Home Assistant (the pushes may lag a save); null when it can't be read
  async _fresh(eid) {
    try {
      const res = await this._hass.connection.sendMessagePromise({ type: "call_service", domain: "todo", service: "get_items", target: { entity_id: eid }, service_data: { status: ["needs_action", "completed"] }, return_response: true });
      const items = res && res.response && res.response[eid] && res.response[eid].items;
      return Array.isArray(items) ? items : null;
    } catch (e) { return null; }
  }
  // ---------- Keep Lines Pure (a split never mixes two species, morphs or lines) ----------
  // what a bin is: springtail or isopod, its guide entry, the scientific name on its care card, its species name and line
  _lineInfo(b) {
    const d = (b && (b._d || parse(b.description))) || {}, name = (b && b.summary) || "";
    const G = this._ig(), g = typeof d.guide === "string" && d.guide ? d.guide : "", ge = g && G && G.byId ? G.byId(g) : null;
    // not linked: a name the guide is sure of gives the species only (two morphs of one species are still asked about)
    let sci = sciOf(d.care) || (ge && ge.sci ? String(ge.sci).toLowerCase() : "");
    if (!sci && !g && d.kind !== "springtail" && G && G.ready && G.match) {
      // (E11 #3: the guide's guess for a name is kept while the guide is the same: a Split's Into list asks it for every bin)
      const q = speciesPart(name), gl = G.list, gn = gl && gl.length, mc = this._lineGuess && this._lineGuess.G === G && this._lineGuess.gl === gl && this._lineGuess.gn === gn ? this._lineGuess : (this._lineGuess = { G, gl, gn, m: new Map() });
      if (!mc.m.has(q)) { let v = ""; try { const m = G.match(q), e = m && m.id && G.byId(m.id); if (e && e.sci) v = String(e.sci).toLowerCase(); } catch (e) { /* no guess */ } mc.m.set(q, v); }
      sci = mc.m.get(q);
    }
    return { mixed: isMixed(d), spring: d.kind === "springtail", guide: g, gname: ge ? ge.n : "", sci, sp: speciesPart(name).toLowerCase(), spName: speciesPart(name), line: String(d.line || nameLine(name) || "").trim(), w: spWords(name), gw: [...guideWords(d), ...(ge ? [ge.n, ge.sci].flatMap((x) => spWords(x)) : [])] };
  }
  // {ok} the same line, {block, why} two species / morphs / lines, or one it can't tell is the same (never mixed: Stephen's
  // rule, so "can't tell" is refused too, with what would make it tell; ➕ New Bin always works)
  _lineCheck(fromName, toName) {
    const bins = this._items(I_BINS), A = bins.find((x) => x.summary === fromName), B = bins.find((x) => x.summary === toName);
    if (!A || !B) return { ok: true };
    return this._lineCmp(this._lineInfo(A), this._lineInfo(B), fromName, toName);
  }
  _lineCmp(a, b, fromName, toName) {
    const nm = (x) => x.gname || x.spName;
    const block = (why, unsure) => ({ block: `${fromName} Can't Go Into ${toName}`, why, ...(unsure ? { unsure: true } : {}) });
    // a Mixed bin takes any species; a Mixed bin's animals go only into another Mixed bin (or a new one, made Mixed)
    if (b.mixed) return { ok: true };
    if (a.mixed) return block(`${fromName} is a Mixed Bin, so its animals go only into another Mixed Bin or a new one.`);
    if (a.spring !== b.spring) return block("A springtail culture and an isopod colony each keep their own bin.");
    let same;
    if (a.guide && b.guide) {
      if (a.guide !== b.guide) return block(`${nm(a)} and ${nm(b)} are different species or morphs. Each line keeps its own bin, so mixing them would spoil both lines.`);
      // (E5: one guide entry can hold two morphs, "Orange Dairy Cow" linked to Dairy Cow: the names must still agree)
      if (a.w && b.w && morphDiff(a.w, b.w, [...(a.gw || []), ...(b.gw || [])]).length) return block(`${a.spName} and ${b.spName} are different morphs, even though the guide gives both ${nm(a)}'s care. Each line keeps its own bin, so mixing them would spoil both lines.`);
      same = true;
    } else if (a.sci && b.sci && a.sci !== b.sci) return block(`${a.spName} and ${b.spName} are different species. Each line keeps its own bin, so mixing them would spoil both lines.`);
    else same = a.sp === b.sp;
    const la = lineKey(a.line), lb = lineKey(b.line);
    if (la && lb && la !== lb) return block(`${a.line} and ${b.line} are different lines. Each line keeps its own bin, so mixing them would spoil both lines.`);
    if (!same) return block(`${a.spName} and ${b.spName} have different names, and nothing shows they are the same species and line, so they stay apart.`, true);
    // (never "set the same Line on both": that would let two lines mix)
    if (la !== lb) return block(`${la ? fromName : toName} is ${la ? a.line : b.line} and ${la ? toName : fromName} has no Line, so nothing shows they are the same line. Split into a new bin instead.`, true);
    return { ok: true };
  }
  // Purchase into a bin: a What that is another species, morph or line (the guide is sure of it, it is another bin's name,
  // its Line differs, or it has any word that isn't the bin's own: buyCheck) is refused; a What that names no species
  // ("Starter Culture", "Restock") is fine (Stephen, 26 Dec 2026)
  _whatCheck(binName, what) {
    const w = String(what || "").trim(), B = this._items(I_BINS).find((x) => x.summary === binName);
    if (!B || !w || BUY_PLAIN.test(speciesPart(w)) || isMixed(parse(B.description))) return { ok: true };
    const a = this._lineInfo({ summary: w, _d: {} }), b = this._lineInfo(B), G = this._ig();
    if (G && G.ready && G.match) { try { const m = G.match(speciesPart(w)), e = m && m.id && G.byId(m.id); if (e) Object.assign(a, { guide: e.id, gname: e.n, sci: e.sci ? String(e.sci).toLowerCase() : a.sci }); } catch (e) { /* no guess */ } }
    // a What that is another bin's name is that bin's species, guide link and line
    const other = this._items(I_BINS).find((x) => x.summary !== binName && speciesPart(x.summary).toLowerCase() === a.sp);
    if (other) { const o = this._lineInfo(other); Object.assign(a, { guide: a.guide || o.guide, gname: a.gname || o.gname, sci: a.sci || o.sci, line: a.line || (a.sp !== b.sp ? o.line : "") }); }
    const c = this._lineCmp(a, b, titleName(w), binName);
    if (c.block && !(c.unsure && !(other && a.sp !== b.sp))) return c;
    // and only the bin's own species, morph and line, or a What that names none (buyCheck: what script.isopod_log checks too)
    const k = buyCheck(binName, parse(B.description), w, this._items(I_BINS).map((x) => x.summary));
    if (k.ok) return { ok: true };
    if (k.line) return { block: `${binName} Is ${titleName(k.line)} And ${titleName(w)} Doesn't Say That Line`, tail: `Write ${speciesPart(binName)} ${titleName(k.line)} In What Or Pick ➕ New Bin`, why: `${binName} is ${k.line}, and "${w}" doesn't say which line, so it could be another one.` };
    return { block: `${titleName(w)} Can't Go Into ${binName}`, why: k.other ? `${k.other} is another bin, and each line keeps its own bin.` : `"${k.word}" isn't part of ${binName}'s species, morph or line, and each line keeps its own bin.` };
  }
  // Split Into A New Bin: the new name names the source's species and morph (a Line, Generation, "#n" or plain words may be
  // added), and in the app no species the guide is sure of other than the source's → the refusal, or ""
  _splitNameCheck(b, target) {
    const from = b.summary, d = b._d || parse(b.description), k = splitNameCheck(from, d, target);
    const blank = `Leave New Bin blank for ${this._nextBinName(from)}.`;
    if (!k.ok) return k.line ? `⚠️ Lines Stay Separate: ${from} is ${k.line}, so its new bin can't be another line. ${blank}` : `⚠️ Lines Stay Separate: ${target} isn't ${from}'s species or morph. ${blank}`;
    const G = this._ig(), a = this._lineInfo({ summary: from, _d: d });
    // (E5: a name that is the source's own species name, "Zebra #2" from a Zebra linked to Chocolate Zebra, is the source's
    // morph whatever the guide makes of the words)
    if (G && G.ready && G.match && d.kind !== "springtail" && morphDiff(spWords(target), spWords(from)).length) {
      try { const m = G.match(speciesPart(target)), e = m && m.id && G.byId(m.id); if (e && ((a.guide && e.id !== a.guide) || (!a.guide && a.sci && e.sci && String(e.sci).toLowerCase() !== a.sci))) return `⚠️ Lines Stay Separate: ${target} isn't ${from}'s species or morph. ${blank}`; } catch (e) { /* no guess */ }
    }
    return "";
  }
  // the next free "Name #n" for a bin made from this one
  _nextBinName(name) {
    const base = baseName(name), all = new Set(this._items(I_BINS).map((x) => String(x.summary || "").toLowerCase()));
    const re = new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*#(\\d+)$`, "i");
    let hi = 1; for (const x of all) { const m = x.match(re); if (m) hi = Math.max(hi, +m[1]); }
    for (let i = hi + 1; ; i++) if (!all.has(`${base} #${i}`.toLowerCase())) return `${base} #${i}`;
  }
  // under Split's Into box: why this bin can't take them, with ➕ Split Into A New Bin instead
  _splitWarnHtml(fromName, toName) {
    if (!toName || toName === I_NEW_BIN) return "";
    const c = this._lineCheck(fromName, toName);
    const btn = `<button class="primary alt" id="fsplitnewbtn" data-name="${esc(this._nextBinName(fromName))}">➕ Split Into A New Bin Instead</button>`;
    if (c.block) return `<div class="note lwarn" role="alert">⚠️ Lines Stay Separate: ${esc(c.block)}<div class="small">${esc(c.why)}</div>${btn}</div>`;
    return "";
  }
  // a Mixed bin added through a script that didn't save the flag gets it here (quietly: the bin itself is saved)
  async _setRack(name, rack) {
    const nb = ((await this._fresh(I_BINS)) || this._items(I_BINS)).find((x) => x.summary === name);
    if (!nb || !rack) return;
    try { await this._hass.callService("todo", "update_item", { entity_id: I_BINS, item: nb.uid, description: JSON.stringify(this._stamp(I_BINS, { ...parse(nb.description), rack, updated: Date.now() })) }); } catch (e) { /* Edit Bin can set it */ }
  }
  async _ensureMixed(name) {
    const nb = ((await this._fresh(I_BINS)) || this._items(I_BINS)).find((x) => x.summary === name);
    if (!nb || isMixed(parse(nb.description))) return;
    try { await this._hass.callService("todo", "update_item", { entity_id: I_BINS, item: nb.uid, description: JSON.stringify(this._stamp(I_BINS, { ...parse(nb.description), mixed: true })) }); } catch (e) { /* Edit Bin can turn it on */ }
  }
  // a bin made by a split carries its parent's line: the parent bin, line, source, Selected For and the next generation
  // ("F2" → "F3"), and its Rack Or Shelf and notes (importfix: l-collector fixed five fields after every split). o.rack: the
  // rack the split's form gave
  async _setLineage(newName, fromName, o = {}) {
    const bins = (await this._fresh(I_BINS)) || this._items(I_BINS), nb = bins.find((x) => x.summary === newName), pb = bins.find((x) => x.summary === fromName);
    if (!nb || !pb) return;
    const p = parse(pb.description), next = { ...parse(nb.description), parent: fromName };
    if (isMixed(p)) { next.mixed = true; for (const k of LINE_KEYS) delete next[k]; try { await this._hass.callService("todo", "update_item", { entity_id: I_BINS, item: nb.uid, description: JSON.stringify(this._stamp(I_BINS, next)) }); } catch (e) { /* the split is saved */ } return; }
    for (const k of LINE_KEYS) if (p[k] != null && String(p[k]).trim() !== "") next[k] = p[k];
    if (next.gen) next.gen = nextGen(next.gen);
    if (!next.line && nameLine(fromName)) next.line = nameLine(fromName);
    const rack = o.rack != null && String(o.rack).trim() ? String(o.rack).trim().slice(0, 40) : p.rack;
    if (rack && !next.rack) next.rack = rack;
    if (p.notes && !next.notes) next.notes = p.notes;
    try { await this._hass.callService("todo", "update_item", { entity_id: I_BINS, item: nb.uid, description: JSON.stringify(this._stamp(I_BINS, next)) }); } catch (e) { /* the split itself is saved; the Line row just stays empty */ }
  }
  // the colony's Line row: one line, only when something is set ("Line B · F2 · From Bug Co · Split From Dairy Cow #1 · Selected For High White")
  _lineRow(b) {
    const d = b._d || {}, line = String(d.line || nameLine(b.summary) || "").trim();
    const sel = IsoLogic.ents(this._items(I_LOG), b.summary).filter((x) => x.d.event === "Selected").pop();
    const bits = [isMixed(d) ? "Mixed" : "", d.line ? line : "", d.gen, d.lineFrom ? `From ${d.lineFrom}` : "", d.parent ? `Split From ${d.parent}` : "", d.selFor ? `Selected For ${d.selFor}` : "",
      sel ? `Last Selected ${showDate(sel.d.date)}${sel.d.qty ? ` (Kept ${fmtCount(sel.d.qty)})` : ""}` : ""].map((x) => String(x || "").trim()).filter(Boolean);
    return bits.length ? [[isMixed(d) ? "Lineage" : "Line", bits.join(" · ")]] : [];
  }
  // the room line: a Problem Kind two or more bins share ("2 Bins With Fungus Gnats"), from each bin's problem line
  _kindLine(live) {
    const n = {};
    for (const b of live) { const t = String(b._d.problem || "").replace(/^[^:]*:\s*/, ""), k = kindOf(t, PROB_KINDS); if (k) n[k] = (n[k] || 0) + 1; }
    return Object.entries(n).filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]).map(([k, c]) => `${c} Bins With ${k}`).join(" · ");
  }
  // What Was Fed: the bin's last foods for Protein / Calcium, newest first (each once)
  _lastFoods(name, ev) {
    const seen = new Set(), out = [];
    const ents = IsoLogic.ents(this._items(I_LOG), name).filter(({ d }) => d.event === ev && String(d.what || "").trim())
      .sort((p, q) => (+q.d.sortKey || 0) - (+p.d.sortKey || 0) || String(q.d.date).localeCompare(String(p.d.date)));
    for (const { d } of ents) { const w = String(d.what).trim(), k = w.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push(w); } if (out.length >= 3) break; }
    return out;
  }
  // a quick Protein / Calcium (the colony's button, Today's Done): the last food again, no extra tap
  _quickLog(name, ev) {
    const food = FOODS[ev] ? this._lastFoods(name, ev)[0] : "";
    return this._logVia("isopod_log", { species: name, event: ev, ...(food ? { what: food } : {}) }, name, I_LOG);
  }
  // Split: some of the colony move into another bin (or a new one). Two entries tied by `pair`: a Split on this bin and a
  // Split In on the other (both counted by isopod_log); delete or Undo takes both, Edit Entry changes both
  async _split(b, qty, into, newName, note, dt) {
    const s = this._state, name = b.summary;
    const x = readNum(qty, "count", "How Many"); if (x.err) { this._toast(x.err); return false; }
    if (!(x.v > 0)) { this._refuse("Enter How Many Move"); return false; }
    const over = this._overCount(name, x.v); if (over) { this._refuse(over); return false; }
    let target = into;
    const isNew = into === I_NEW_BIN || !into, fromMixed = isMixed(b._d || parse(b.description));
    if (isNew) {
      // a blank name takes the next free number ("Dairy Cow #2"), as the box's hint says
      target = titleName(newName) || this._nextBinName(name);
      if (binNameErr(target)) { this._refuse(binNameErr(target)); return false; }
      if (!fromMixed && twoNames(target)) { this._refuse(ONE_LINE); return false; }
      if (this._items(I_BINS).some((y) => String(y.summary || "").toLowerCase() === target.toLowerCase())) { this._refuse(`${target} Is Already A Bin: Pick It Under Into`); return false; }
      // Keep Lines Pure: a new bin from a split is named after its own species and morph ("Kim" can't make a "Zebra")
      const nc = fromMixed ? "" : this._splitNameCheck(b, target);
      if (nc) { this._refuse(nc); return false; }
    } else {
      // Keep Lines Pure: another species, morph or line, or one it can't tell is the same, is refused
      const lc = this._lineCheck(name, target);
      if (lc.block) { this._refuse(`⚠️ Lines Stay Separate: ${lc.block}`); return false; }
    }
    if (s.busy) return false;
    s.busy = name; this._busyMark() || this._render();
    try {
      // (a new bin from a Mixed bin starts out Mixed)
      if (isNew) { const ar = await this._script("isopod_add", { species: target, ...(fromMixed ? { mixed: true } : this._ig() ? this._ig().inherit(this, name) : {}) }); if (!ar.ok) { this._toast(`⚠️ Not Split: ${ar.error}`); return false; } }
      const pair = `split-${Date.now().toString(36)}`, extra = dt && dt !== todayStr() ? { date: dt } : {};
      const preOf = (n) => parse((this._items(I_BINS).find((x) => x.summary === n) || {}).description), pre1 = preOf(name), pre2 = isNew ? null : preOf(target), t0 = Date.now();
      const r1 = await this._script("isopod_log", { species: name, event: "Split", quantity: x.v, pair, note: `To ${target}${note ? ` · ${note}` : ""}`, ...extra });
      // a New Bin made for a split that didn't save is taken away again
      const dropNew = async () => (isNew ? (await this._undoAdd(target, true)) : false);
      if (!r1.ok) { const g = await dropNew(); this._toast(`⚠️ Not Split: ${r1.error}${isNew ? (g ? ". Nothing Changed." : `. ${target} Was Added Empty`) : ""}`); return false; }
      const r2 = await this._script("isopod_log", { species: target, event: "Split In", quantity: x.v, pair, note: `From ${name}${note ? ` · ${note}` : ""}`, ...extra });
      if (!r2.ok) {
        const u = await this._undoQuiet(I_LOG, r1.id);
        const g = u.undone.length ? await dropNew() : false;
        this._toast(u.undone.length ? `⚠️ Not Split: ${r2.error}. ${!isNew || g ? "Nothing Changed." : `${target} Was Added Empty.`}` : `⚠️ Split Only Half Saved (${r2.error}): Delete The Split From ${name}'s Recent`);
        return false;
      }
      // a backdated split: both bins are recounted from their logs (a Count Update after it already says the number)
      if (extra.date) { await this._fixAfter(name, r1.id, pre1, t0); await this._fixAfter(target, r2.id, pre2, t0); }
      if (isNew) await this._setLineage(target, name);
      const now = binCount(parse((((await this._fresh(I_BINS)) || this._items(I_BINS)).find((y) => y.summary === name) || {}).description));
      this._toastUndo(`✅ Split ${fmtCount(x.v)} From ${name} Into ${target}${isNew ? " (New Bin)" : ""}${now.n != null ? ` · ${name} Now ${fmtCount(now.n)}` : ""}`, I_LOG, [r1.id, r2.id], isNew ? async () => ((await this._undoAdd(target, true)) ? ` · ${target} Removed` : ` · ${target} Kept (It Has Entries Now)`) : undefined);
      ["qty", "fnote", "fsplitnew"].forEach((id) => { const el = this.shadowRoot.getElementById(id); if (el) el.value = ""; });
      return true;
    } finally { s.busy = null; this._render(); }
  }
  // a mite (or other) treatment course: running "Day N Of M", for 7 days after it ends "Finished X"; quarantine as its own line
  _coursesHtml(b) {
    const today = todayStr(), out = [];
    const q = quarOf(b._d), qBad = quarBad(b._d);
    // (R9: a quarantine with a since no reader takes is said, never silently off)
    if (qBad) out.push(`⚠️ Quarantine Since ${badDate(qBad) ? badDateSay(qBad) : `"${qBad.slice(0, 24)}" Isn't A Date`}: Fix It In Edit Bin`);
    if (q) {
      const { days, end } = q, day = daysBetween(q.since, today) + 1;
      out.push(end <= today ? `🩺 Quarantine Done (Since ${prettyIn(q.since)}): Turn It Off In Edit Bin` : `🩺 Quarantine: Day ${Math.max(1, day)} Of ${days} · Clears ${prettyIn(end)}`);
    }
    for (const x of IsoLogic.ents(this._items(I_LOG), b.summary).filter((y) => y.d.event === "Treatment")) {
      // (R7: the date read once, careIso: "12/20/2026" and "Dec 20" run the course as "2026-12-20" does)
      const on = careIso(x.d.date); if (!on) continue;
      const n = Math.max(1, qtyOf(x.d.qty) || 1), end = addDays(on, n - 1), what = x.d.note || "Treatment";
      if (on <= today && today <= end) out.push(`🧪 ${what}: Day ${daysBetween(on, today) + 1} Of ${n}`);
      else if (end < today && daysBetween(end, today) <= 7) out.push(`🧪 Finished ${what} (${prettyIn(end)})`);
    }
    return out.map((t) => `<div class="note course">${esc(t)}</div>`).join("");
  }
  // quarantine: {since, days}; null when off
  // (R6: one reader, IsopodLogic.quarOf: a since of "Dec 20" or "12/20/2026" is on here as everywhere else)
  _quarantine(b) { return quarOf(b._d); }
  // ---- Add A Job (app/www/carejobs.js, tests 4800-4809): a bin's own jobs, kept in its record as `jobs` (so they sync and
  // back up with it), in its popup with Done, on Today, in the reminders and the widget (dueSchedule). Free. ----
  // (a Done is a Note naming the job; Home Assistant's script keeps no `job`, so its What, the job's name, counts too)
  _jobsOf(b, today = todayStr()) {
    const CJ = window.CareJobs, d = b && (b._d || parse(b.description)); if (!CJ || !d || d.archived || !Array.isArray(d.jobs)) return [];
    const ents = IsoLogic.ents(this._items(I_LOG), b.summary).map((x) => x.d).filter((e) => e && (e.job || e.event === "Note"));
    const M = maintSet();
    return CJ.list(d.jobs, ents, today, { from: iAddedIso(d.added), snap: M ? (due, last, every) => maintSnap(due, M, { today, lastDone: last || due, every, exact: d.maintExact === true }) : null });
  }
  _jobRaw(b) { const d = parse((this._items(I_BINS).find((x) => x.uid === b.uid) || {}).description); return Array.isArray(d.jobs) ? d.jobs : []; }
  _jobsBlockHtml(b, busy) {
    const CJ = window.CareJobs; if (!CJ || !b || b._d.archived) return "";
    const rank = (j) => (j.finished ? 2 : j.paused ? 1 : 0), list = this._jobsOf(b).sort((x, y) => rank(x) - rank(y) || String(x.next).localeCompare(String(y.next)));
    const add = CJ.addHtml({ disabled: busy });
    if (!list.length) return `<style>${CJ.CSS}</style>${add}`;
    return `<style>${CJ.CSS}</style>${this._sect("Jobs")}${CJ.rowsHtml(list, { today: todayStr(), icon: window.ARC.ISOAPP && window.ARC.ISOAPP.icon ? window.ARC.ISOAPP.icon("clipboard", 22) : "" /* (the app's icons; none on the dashboard) */, busy })}${add}`;
  }
  _jobFormHtml(b) {
    const CJ = window.CareJobs, s = this._state, cur = s.jobEdit === "new" ? null : CJ.clean(this._jobRaw(b)).find((j) => j.id === s.jobEdit) || null;
    return `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><style>${CJ.CSS}</style><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">${cur ? `Edit Job: ${esc(cur.name)}` : "Add A Job"}</div><button class="x" id="close" aria-label="Close">✕</button></div>
      <div class="muted small">${esc(b.summary)}${cur ? "" : " · Jobs of your own, beside misting and feeding: they show on Today and in reminders when due."}</div>
      ${CJ.formHtml(cur, { p: "jb", today: todayStr() })}
      <div class="cj-acts"><button class="primary alt" id="jbcancel">Cancel</button><button class="primary" id="jbsave" ${s.busy ? "disabled" : ""}>${cur ? "Save" : "Add Job"}</button></div>
      ${CJ.moreHtml(cur, { armed: !!cur && s.jobArm === cur.id })}</div></div>`;
  }
  _jobOpen(b, id) {
    if (!b || b._d.archived || !window.CareJobs) return;
    if (id !== "new" && !window.CareJobs.clean(this._jobRaw(b)).some((j) => j.id === id)) { this._toast("⚠️ That Job Is Gone"); return; }
    Object.assign(this._state, { jobFor: b.summary, jobEdit: id, jobArm: null }); this._render();
  }
  _jobClose() { Object.assign(this._state, { jobFor: null, jobEdit: null, jobArm: null }); }
  // the bin's whole jobs list saved; Undo puts back the list it had (only while nothing changed it since)
  async _jobWrite(b, next, msg, undoMsg) {
    const before = this._jobRaw(b), cur = parse((this._items(I_BINS).find((x) => x.uid === b.uid) || {}).description);
    try { await this._hass.callService("todo", "update_item", { entity_id: I_BINS, item: b.uid, description: JSON.stringify(this._stamp(I_BINS, { ...cur, jobs: next })) }); }
    catch (e) { this._toast(`⚠️ Not Saved: ${e.message || e}`); return false; }
    this._jobClose();
    const saved = JSON.stringify(next);
    this._toastAct(msg, async () => {
      const it = this._items(I_BINS).find((x) => x.uid === b.uid), now = parse(it && it.description);
      if (!it || JSON.stringify(Array.isArray(now.jobs) ? now.jobs : []) !== saved) { this._toast(`⚠️ Couldn't Undo: ${b.summary}'s Jobs Changed Since`); return; }
      try { await this._hass.callService("todo", "update_item", { entity_id: I_BINS, item: b.uid, description: JSON.stringify(this._stamp(I_BINS, { ...now, jobs: before })) }); this._toast(`↩️ Undone: ${undoMsg}`); }
      catch (e) { this._toast(`⚠️ Couldn't Undo: ${e.message || e}`); }
      this._render();
    });
    this._render();
    return true;
  }
  async _jobSave(b) {
    const CJ = window.CareJobs, s = this._state, r = this.shadowRoot, raw = this._jobRaw(b), jobs = CJ.clean(raw), old = s.jobEdit === "new" ? null : jobs.find((j) => j.id === s.jobEdit);
    if (s.jobEdit !== "new" && !old) { this._toast("⚠️ Not Saved: That Job Is Gone"); return false; }
    const got = CJ.readForm(r, { p: "jb", old, others: jobs, today: todayStr() });
    if (got.err) { this._toast(`⚠️ ${got.err}`); const f = r.getElementById(got.field); if (f) f.focus(); return false; }
    if (old && JSON.stringify(CJ.store(old)) === JSON.stringify(CJ.store({ ...old, ...got.job }))) { this._toast("No Changes"); this._jobClose(); this._render(); return false; }
    return this._jobWrite(b, CJ.put(raw, got.job.id, got.job), old ? `✅ Job Saved: ${got.job.name}` : `✅ Job Added: ${got.job.name} · ${CJ.everyText(CJ.clean([got.job])[0])}`, old ? `${old.name} Back As It Was` : `${got.job.name} Removed`);
  }
  async _jobPause(b, id) {
    const CJ = window.CareJobs, raw = this._jobRaw(b), j = CJ.clean(raw).find((x) => x.id === id); if (!j) return false;
    return this._jobWrite(b, CJ.put(raw, id, { ...j, paused: !j.paused }), j.paused ? `✅ Job Resumed: ${j.name}` : `✅ Job Paused: ${j.name} · It won't come due until you resume it.`, j.paused ? `${j.name} Paused Again` : `${j.name} Resumed`);
  }
  async _jobDelete(b, id) {
    const CJ = window.CareJobs, raw = this._jobRaw(b), j = CJ.clean(raw).find((x) => x.id === id); if (!j) return false;
    return this._jobWrite(b, CJ.put(raw, id, null), `🗑️ Job Deleted: ${j.name}`, `${j.name} Is Back`);
  }
  // Done: a Note naming the job (the log's Undo takes it back, so the job is due again as it was)
  async _jobDone(b, id) {
    const j = this._jobsOf(b).find((x) => x.id === id); if (!j) return false;
    if (j.paused || j.finished) { this._toast(j.paused ? "⚠️ That Job Is Paused: Resume It First" : "⚠️ That Job Is Already Done"); return false; }
    return this._logVia("isopod_log", { species: b.summary, event: "Note", what: j.name, job: j.id }, b.summary, I_LOG);
  }
  _jobBind(b) {
    const r = this.shadowRoot, s = this._state; if (!b || !window.CareJobs) return;
    r.querySelectorAll("[data-jobadd]").forEach((el) => el.addEventListener("click", () => this._jobOpen(b, "new")));
    r.querySelectorAll("[data-jobedit]").forEach((el) => el.addEventListener("click", () => this._jobOpen(b, el.dataset.jobedit)));
    r.querySelectorAll("[data-jobdone]").forEach((el) => el.addEventListener("click", this._once(`jobdone|${el.dataset.jobdone}`, () => this._jobDone(b, el.dataset.jobdone))));
    if (s.jobFor !== b.summary) return;
    window.CareJobs.bindForm(r, "jb");
    r.getElementById("jbcancel")?.addEventListener("click", () => { if (!this._cancelOk()) return; this._jobClose(); this._render(); });
    r.getElementById("jbsave")?.addEventListener("click", this._once(`jbsave|${b.summary}|${s.jobEdit}`, () => this._jobSave(b)));
    r.querySelectorAll("[data-jobpause]").forEach((el) => el.addEventListener("click", this._once(`jobpause|${el.dataset.jobpause}|${/Resume/.test(el.textContent) ? "on" : "off"}`, () => this._jobPause(b, el.dataset.jobpause))));
    r.querySelectorAll("[data-jobdel]").forEach((el) => el.addEventListener("click", () => {
      const id = el.dataset.jobdel;
      if (s.jobArm !== id) { s.jobArm = id; el.textContent = "Tap Again To Delete"; el.classList.add("arm"); this._toast("Tap Again To Delete This Job"); this._armFor("jobdel", () => s.jobArm === id, () => { s.jobArm = null; const x = r.querySelector("[data-jobdel]"); if (x) { x.textContent = "🗑️ Delete Job"; x.classList.remove("arm"); } }); return; }
      if (this._armFresh("jobdel")) return;
      s.jobArm = null; this._jobDelete(b, id);
    }));
  }
  _careEditHtml(b) {
    const c = b._d.care && typeof b._d.care === "object" && !b._d.care.error ? b._d.care : {};
    const f = [["name", "Species (Scientific + Hobby Name)", 1], ["looks", "Looks", 1], ["difficulty", "Difficulty", 1], ...CARE.map(([k, , t]) => [k, t, 2])];
    return `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">Care Card: ${esc(b.summary)}</div><button class="x" id="close" aria-label="Close">✕</button></div>
      ${f.map(([k, t, rows]) => `<label>${esc(t)}<textarea id="ce_${k}" rows="${rows}">${esc(c[k] ?? "")}</textarea></label>`).join("")}
      <div class="row2" style="margin-top:12px"><button class="primary alt" id="cecancel">Cancel</button><button class="primary" id="cesave">Save</button></div></div></div>`;
  }
  async _saveCare(b) {
    const r = this.shadowRoot, s = this._state, cur = parse((this._items(I_BINS).find((x) => x.uid === b.uid) || {}).description);
    const old = cur.care && typeof cur.care === "object" && !cur.care.error ? cur.care : {}, care = { ...old };
    // compared with the card as it was when the form opened: a research or edit that landed meanwhile is kept where not retyped
    const was = s.careBase && s.careBase.uid === b.uid ? s.careBase.care : old;
    let ch = false;
    for (const k of ["name", "looks", "difficulty", ...CARE.map((x) => x[0])]) {
      const el = r.getElementById(`ce_${k}`); if (!el) continue;
      const v = el.value.trim();
      if (v === String(was[k] ?? "").trim()) continue;
      ch = true; if (v) care[k] = v; else delete care[k];
    }
    if (!ch) { this._toast("No Changes"); s.editCare = null; this._render(); return; }
    care.edited = todayStr();
    if (!care.name) care.name = b.summary;
    try {
      await this._hass.callService("todo", "update_item", { entity_id: I_BINS, item: b.uid, description: JSON.stringify(this._stamp(I_BINS, { ...cur, care })) });
      this._toast(`✅ Care Card Saved: ${b.summary}`); s.editCare = null;
    } catch (e) { this._toast(`⚠️ Not Saved: ${e.message || e}`); }
    this._render();
  }
  // the open online orders (Bought with order "open"), oldest first; of one bin when name is given
  _openOrders(name) {
    // (E11 #3: worked out once per model, not once per tile)
    const m = this._model();
    if (!m._orders) Object.defineProperty(m, "_orders", { value: m.parsed.filter((p) => p.kind === "event" && p.event === "Bought" && p.item._d.order === "open").sort((x, y) => (x.sortKey || 0) - (y.sortKey || 0)) });
    return m._orders.filter((p) => !name || p.species === name);
  }
  _ordersHtml(name) {
    const s = this._state, list = this._openOrders(name);
    if (!list.length) return "";
    return this._sect("On Order") + list.map((p) => {
      // (R7: the order's date read once, careIso: "Dec 20", "December 20" and "2026/12/20" show and count as Dec 20)
      const d = p.item._d, uid = p.item.uid, on = careIso(d.date), days = on ? daysBetween(on, todayStr()) : 0, said = `${qtyOf(d.qty) ? `${fmtCount(qtyOf(d.qty))} ` : ""}${d.what || name}`;
      const head = `<div class="kv order"><span>📦 ${esc(said)}</span><span>${esc(showDate(d.date))}${days > 14 ? ` (${days}d)` : ""}${p.price ? ` · ${esc(fmtMoney(p.price))}` : ""}</span></div>`;
      if (s.arriving === uid) {
        return `${head}<div class="logedit"><div class="row2"><label>Arrived On<input id="oarrdate" type="date" value="${todayStr()}"></label><label>Arrived Alive<input id="oalive" inputmode="numeric" value="${esc(qtyOf(d.qty) != null ? String(qtyOf(d.qty)) : "")}"></label><label>Dead On Arrival<input id="odoa" inputmode="numeric" placeholder="0"></label></div>
          <div class="row2" style="margin-top:8px"><button class="primary alt" id="oarrcancel">Cancel</button><button class="primary" id="oarrsave" data-uid="${esc(uid)}">Save</button></div></div>`;
      }
      const conf = s.confirmCancelOrder === uid;
      return `${head}<div class="row2"><button class="primary alt" data-arrive="${esc(uid)}" aria-label="Arrived: ${esc(said)}">📦 Arrived</button><button class="primary alt${conf ? " on" : ""}" data-cancelord="${esc(uid)}" aria-label="Cancel Order: ${esc(said)}">${conf ? "Tap Again To Cancel" : "Cancel Order"}</button></div>`;
    }).join("");
  }
  // Arrived: the live ones are added to the bin (an Arrived entry tied to the order), the order is marked arrived
  async _arrive(uid, name) {
    const r = this.shadowRoot, s = this._state, it = this._items(I_LOG).find((x) => x.uid === uid); if (!it) return false;
    const d = parse(it.description), g = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
    const date = g("oarrdate");
    if (!this._okDate(date, { required: true, min: careIso(d.date) || undefined, label: "Arrived Date" })) return false;
    const a = readNum(g("oalive"), "count", "Arrived Alive"); if (a.err) { this._toast(a.err); return false; }
    const z = readNum(g("odoa"), "count", "Dead On Arrival"); if (z.err) { this._toast(z.err); return false; }
    const alive = a.v || 0, doa = z.v || 0;
    if (!alive && !doa) { this._refuse("Type How Many Arrived Alive (Or Dead On Arrival)"); return false; }
    if (qtyOf(d.qty) > 0 && alive + doa > qtyOf(d.qty)) { this._refuse(`Only ${fmtCount(qtyOf(d.qty))} Were Ordered`); return false; }
    // (R10: only isopods arrive into a colony, and only its own species, morph and line: the Purchase form's line check runs
    // again, on the order as it is now, so an order renamed or moved out of Isopods since, or restored that way, isn't counted)
    if (!isoCat(d.cat)) { this._refuse(`⚠️ Only Isopods Arrive Into A Colony: This Order Is ${d.cat}. Set Its Category To Isopods In Edit Entry, Or Cancel The Order`); return false; }
    { const lc = this._whatCheck(name, d.what); if (lc.block) { this._refuse(`⚠️ Lines Stay Separate: ${lc.block}`); return false; } }
    if (s.busy) return false;
    s.busy = name; this._render();
    const pre = parse((this._items(I_BINS).find((x) => x.summary === name) || {}).description), t0 = Date.now();
    try {
      const res = await this._script("isopod_log", { species: name, event: "Arrived", quantity: alive, pair: d.id, ...(doa ? { note: `${doa} Dead On Arrival` } : {}), ...(date !== todayStr() ? { date } : {}) });
      if (!res.ok) { this._toast(`⚠️ Not Saved: ${res.error}`); return false; }
      const cur = parse((this._items(I_LOG).find((x) => x.uid === uid) || it).description);
      let markNote = "";
      try { await this._hass.callService("todo", "update_item", { entity_id: I_LOG, item: uid, description: JSON.stringify(this._stamp(I_LOG, { ...cur, order: "arrived", arrived: date, alive, doa })) }); }
      catch (e) { markNote = ` · ⚠️ The Order Wasn't Marked Arrived: ${e.message || e}`; }
      s.arriving = null;
      if (date !== todayStr()) { const f = await this._fixAfter(name, res.id, pre, t0); if (f.err) markNote += ` · ⚠️ Bin Not Updated: ${f.err}`; }
      const now = binCount(parse((((await this._fresh(I_BINS)) || this._items(I_BINS)).find((y) => y.summary === name) || {}).description));
      this._toastUndo(`📦 Arrived: ${fmtCount(alive)} ${name}${doa ? ` (${doa} DOA)` : ""}${now.n != null ? ` · Count Now ${fmtCount(now.n)}` : ""}${markNote}`, I_LOG, res.id);
      return true;
    } finally { s.busy = null; this._render(); }
  }
  async _cancelOrder(uid) {
    const s = this._state, it = this._items(I_LOG).find((x) => x.uid === uid); if (!it) return;
    if (s.confirmCancelOrder !== uid) { s.confirmCancelOrder = uid; this._render(); this._armFor("cancelord", () => s.confirmCancelOrder === uid, () => { s.confirmCancelOrder = null; this._render(); }); return; }
    if (this._armFresh("cancelord")) return;
    s.confirmCancelOrder = null;
    const d = parse(it.description);
    try {
      await this._hass.callService("todo", "update_item", { entity_id: I_LOG, item: uid, description: JSON.stringify(this._stamp(I_LOG, { ...d, order: "cancelled" })) });
      this._toastAct("✅ Order Cancelled. The Payment Stays In Money: Delete It If You Were Refunded", async () => {
        try { await this._hass.callService("todo", "update_item", { entity_id: I_LOG, item: uid, description: JSON.stringify(this._stamp(I_LOG, { ...d, order: "open" })) }); this._toast("↩️ Undone: Order Open Again"); } catch (e) { this._toast(`⚠️ Couldn't Undo: ${e.message || e}`); }
      });
    } catch (e) { this._toast(`⚠️ Not Saved: ${e.message || e}`); }
    this._render();
  }
  // put one bin right after entries changed: {removed, added} are entry records; → {changed, note, kept} (throws if the bin
  // couldn't be saved)
  async _fixBin(name, opts) {
    const [bins, log] = await Promise.all([this._fresh(I_BINS), this._fresh(I_LOG)]);
    if (!bins || !log || !name) return { changed: false };
    const bi = bins.find((x) => x.summary === name); if (!bi) return { changed: false };
    const gone = new Set((opts.removed || []).map((r) => r.id).filter(Boolean));
    const ents = IsoLogic.ents(log, name).filter((x) => !(gone.has(x.d.id) && !(opts.added || []).some((a) => a.id === x.d.id)));
    // an added entry that isn't in the list yet (the push lagged): nothing to work from, so the script's own change stands
    if ((opts.added || []).some((a) => !ents.some((x) => x.d.id === a.id))) return { changed: false };
    const before = parse(bi.description), { next, status, kept } = IsoLogic.fix(bi, ents, opts);
    const same = JSON.stringify(next) === JSON.stringify(before) && status === bi.status;
    if (!same) await this._hass.callService("todo", "update_item", { entity_id: I_BINS, item: bi.uid, description: JSON.stringify(this._stamp(I_BINS, next)), ...(status !== bi.status ? { status } : {}) });
    const was = binCount(before), now = binCount(next);
    const countMoved = (opts.added || []).concat(opts.removed || []).some((x) => CNT_EV.includes(x.event));
    return { changed: !same, kept, now: countMoved && now.n != null ? now.n : null, recounted: now.n !== was.n };
  }
  // every isopod_log call from this card: after the script's save, the bin is checked against its log (a backdated entry, a
  // count from before) and the toast says the count
  async _logVia(service, data, busyKey, eid, toastSuffix = "", toastMsg = "") {
    if (service !== "isopod_log" || !data || !data.species) return super._logVia(service, data, busyKey, eid, toastSuffix, toastMsg);
    const name = data.species, pre = parse((this._items(I_BINS).find((x) => x.summary === name) || {}).description), t0 = Date.now();
    if (busyKey) { this._state.busy = busyKey; if (!this._busyMark()) this._render(); }
    this._holdPush = !!busyKey;
    let r, fix = {};
    try {
      r = await this._script(service, data);
      if (r.ok && r.id && (CNT_EV.includes(data.event) || PROB_EV.includes(data.event) || data.date)) {
        const log = await this._fresh(I_LOG), it = log && log.find((x) => parse(x.description).id === r.id);
        if (it) { try { fix = await this._fixBin(name, { added: [parse(it.description)], pre, t0 }); } catch (e) { fix = { err: e.message || String(e) }; } }
      }
    } finally { this._holdPush = false; if (busyKey) this._state.busy = null; }
    let suffix = toastSuffix;
    if (fix.err) suffix += ` · ⚠️ Bin Not Updated: ${fix.err}`;
    // (a Sale, Trade or Loss with no How Many took nothing out: no "Count Now", Duet D2 L3)
    else if (fix.now != null && CNT_EV.includes(data.event) && data.order !== "open" && !(["Sold", "Traded", "Loss"].includes(data.event) && !(+data.quantity > 0))) suffix = ` · Count Now ${fmtCount(fix.now)}`;
    // a sale's or trade's toast leaves out the buyer and the note (they'd show in a screenshot or screen recording, Duet D7 #8)
    const okMsg = toastMsg || `✅ Logged: ${this._nice(this._toastSum(data, r), data.date)}${suffix}`;
    if (r.ok && r.id && eid) this._toastUndo(okMsg, eid, r.id);
    else if (r.ok) this._toast(okMsg);
    else this._toast(this._failTxt(r.error));
    this._render();
    return r.ok;
  }
  // a backdated entry saved by a script (Split, Arrived): its bin is recounted from the log, as _logVia does for the log form
  async _fixAfter(name, id, pre, t0) {
    try {
      const log = await this._fresh(I_LOG), it = log && log.find((x) => parse(x.description).id === id);
      return it ? await this._fixBin(name, { added: [parse(it.description)], pre, t0 }) : {};
    } catch (e) { return { err: e.message || String(e) }; }
  }
  // "Dec 7 · …": the log line's date as the screen shows dates (another year says the year)
  // the entry as a toast says it: a sale's or trade's leaves out the buyer and the note
  _toastSum(data, r) {
    if (!r || !r.ok || !(data.buyer || data.event === "Sold" || data.event === "Traded")) return r && r.summary;
    return this._summaryFor({ date: realDate(data.date || "") ? data.date : todayStr(), species: data.species, event: data.event, qty: data.quantity, price: data.price, what: data.what });
  }
  _nice(summary, date) {
    const t = String(summary || "");
    return date && realDate(date) && date.slice(0, 4) !== todayStr().slice(0, 4) ? t.replace(/^[A-Z][a-z]{2} \d{1,2}(?= · )/, prettyIn(date)) : t;
  }
  // delete and Undo: the entry goes, then the bin is put back as its log now says (dates, tended check, problem, count)
  async _removeItem(eid, it) {
    const pk = eid === I_LOG ? this._entryKey(parse(it.description)) : "";
    const res = await super._removeItem(eid, it);
    const P = this._P();
    if (pk && P.available()) { try { const l = await P.list(pk); if (l.length) { await P.removeMany(l.map((x) => x.id)); res.note = `${res.note || ""} · ${l.length === 1 ? "Its Photo" : `Its ${l.length} Photos`} Deleted Too`; } } catch (e) { res.note = `${res.note || ""} · ⚠️ Its Photos Stayed On This Device`; } }
    const d = parse(it.description);
    if (eid !== I_LOG || d.type !== "event" || !d.species || !(DATE_EV[d.event] || PROB_EV.includes(d.event) || CNT_EV.includes(d.event))) return res;
    try {
      const log = await this._fresh(I_LOG);
      await this._updateMany(IsoLogic.repairFx(d, IsoLogic.ents(log || [], d.species)).map((x) => ({ entity_id: I_LOG, item: x.it.uid, description: JSON.stringify(this._stamp(I_LOG, x.d)) })), { stop: true });
      const f = await this._fixBin(d.species, { removed: [d] });
      if (f.kept) res.kept = `${d.species} Count Kept (Change It In Edit Bin If Needed)`;
      else if (f.changed) res.kept = f.now != null ? `${d.species} Count Now ${fmtCount(f.now)}` : `${d.species} Put Back`;
    } catch (e) { res.kept = `⚠️ ${d.species} Not Put Back: ${e.message || e}`; }
    if (this._inPair || !d.pair) return res;
    // the other half of a Split goes too (one Undo, one delete); an arrival deleted reopens its order
    const log = (await this._fresh(I_LOG)) || this._items(I_LOG);
    if (["Split", "Split In"].includes(d.event)) {
      const other = log.find((x) => { const o = parse(x.description); return o.pair === d.pair && o.id !== d.id && ["Split", "Split In"].includes(o.event); });
      if (other) {
        this._inPair = true;
        try { const r2 = await this._removeItem(eid, other); res.also = [parse(other.description).id]; res.alsoSummary = other.summary; res.kept = [res.kept, `Other Half Deleted Too${r2.kept ? ` · ${r2.kept}` : ""}`].filter(Boolean).join(" · "); }
        catch (e) { res.kept = [res.kept, `⚠️ The Other Half Is Still There: ${e.message || e}`].filter(Boolean).join(" · "); }
        finally { this._inPair = false; }
      }
    } else if (d.event === "Arrived") {
      const ord = log.find((x) => parse(x.description).id === d.pair);
      if (ord) {
        const o = parse(ord.description); ["arrived", "alive", "doa"].forEach((k) => delete o[k]); o.order = "open";
        try { await this._hass.callService("todo", "update_item", { entity_id: I_LOG, item: ord.uid, description: JSON.stringify(this._stamp(I_LOG, o)) }); res.kept = [res.kept, "Order Open Again"].filter(Boolean).join(" · "); }
        catch (e) { res.kept = [res.kept, `⚠️ The Order Wasn't Reopened: ${e.message || e}`].filter(Boolean).join(" · "); }
      }
    }
    return res;
  }

  // ---------- photos (Phase I7): kept on this device (ARC.photos, IndexedDB), never synced. Keys use the bin's id, so a rename
  // keeps them: a bin is tank:iso-<bin id>, an entry row:iso-<bin id>:<entry id> (shapes the shared store accepts). Deleting
  // an entry deletes its photos. (The methods below are copied from the Reptile card, which copied them from the Fish card.)
  _binKey(b) { const id = b && (b._d || parse(b.description)).id; return id ? `tank:iso-${String(id).replace(/:/g, "_")}` : ""; }
  _entryKey(d) { const b = d && d.species ? this._items(I_BINS).find((x) => x.summary === d.species) : null, id = b && parse(b.description).id; return id && d.id ? `row:iso-${String(id).replace(/:/g, "_")}:${String(d.id).replace(/:/g, "_")}` : ""; }
  // a bin without an id yet gets one (older bins, or one made in Home Assistant's own list): its label's QR code needs it
  // (Leaflitter's isolabel.js, Duet D6 #9). → the id, or "" when it couldn't be saved
  async _ensureBinId(b) {
    const it = b && this._items(I_BINS).find((x) => x.uid === b.uid); if (!it) return "";
    const cur = parse(it.description); if (cur.id) return String(cur.id);
    const id = binId(b.summary);
    try { await this._hass.callService("todo", "update_item", { entity_id: I_BINS, item: b.uid, description: JSON.stringify(this._stamp(I_BINS, { ...cur, id })) }); return id; } catch (e) { return ""; }
  }
  // a bin without an id yet gets one before its first photo (older bins)
  async _binPhoto(b) {
    let key = this._binKey(b);
    if (!key) {
      const cur = parse((this._items(I_BINS).find((x) => x.uid === b.uid) || {}).description), id = binId(b.summary);
      try { await this._hass.callService("todo", "update_item", { entity_id: I_BINS, item: b.uid, description: JSON.stringify(this._stamp(I_BINS, { ...cur, id })) }); } catch (e) { this._toast(`⚠️ Couldn't Save The Photo: ${e.message || e}`); return; }
      key = `tank:iso-${id}`;
    }
    this._phPick(key);
  }
  _phBtn(key, label, text = "📷") { return this._P().available() ? `<button class="phbtn" data-photo="${esc(key)}" aria-label="Add Photo: ${esc(label)}">${text}</button>` : ""; }
  // label: what the photo is of (for "View Photos: <label>")
  _phThumb(key, cls = "", label = "") { return this._P().available() ? `<span class="phthumb ${cls}" data-thumb="${esc(key)}" data-label="${esc(label)}"></span>` : ""; }
  _phBind() {
    if (this._phBound) return;
    this._phBound = true;
    this.shadowRoot.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest(".phbtn[data-photo]");
      if (b) { e.preventDefault(); this._phPick(b.dataset.photo); return; }
      const th = e.target.closest && e.target.closest("[data-thumb]");
      if (th && th.querySelector("img")) { e.preventDefault(); this._phOpen(th.dataset.thumb, th); }
    });
    this.shadowRoot.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const th = e.target.closest && e.target.closest("[data-thumb]");
      if (th && th.querySelector("img")) { e.preventDefault(); this._phOpen(th.dataset.thumb, th); }
    });
  }
  // fill the thumbnails in the page (called after each render)
  // the phone app's Photo Timeline for a colony (cards/phototimeline.js, app layout only: the dashboard draws nothing here)
  _ptlHtml(key, name, d) {
    if (!(this._config && this._config.layout === "app" && window.ARC.photoTL && this._P().available())) return "";
    // (Added is kept as "Dec 24, 2026" or YYYY-MM-DD)
    // (R6: read the card's one way, iAddedIso: a yearless "Dec 7" is this year, never 2001; text that isn't a date: none)
    const start = iAddedIso(d && d.added) || "";
    const g = [{ key, label: name, start, ageWord: "Colony Age", sub: "" }];
    return `${this._sect("Photo Timeline")}<div class="ptl" data-ptl="${esc(JSON.stringify(g))}" data-ptl-name="${esc(name)}" data-ptl-brand="Leaflitter"></div>`;
  }
  _phFill() {
    if (window.ARC.photoTL) window.ARC.photoTL.fill(this);
    this._phSrcKeep();
    const P = this._P();
    if (!P.available()) return;
    if (this._phRev !== P.rev) { this._phNewest = Object.create(null); this._phRev = P.rev; } // a backup restore added photos
    this._phNewest = this._phNewest || Object.create(null);
    const els = [...this.shadowRoot.querySelectorAll("[data-thumb]")];
    const paint = (el, d) => {
      if (!el.isConnected) return;
      const banner = el.classList.contains("phbanner");
      const ok = d && P.validData(d.data);
      { const pc = el.closest(".k-pcard"); if (pc) pc.classList.toggle("k-pcard-noph", !ok); } // (Leaflitter's photo card: a short strip without one)
      el.innerHTML = ok ? `<img src="${esc(d.data)}" alt="${banner ? "Bin Photo" : "Photo"}" loading="lazy">` : "";
      if (ok) { el.setAttribute("role", "button"); el.setAttribute("tabindex", "0"); el.setAttribute("aria-label", el.dataset.label ? `View Photos: ${el.dataset.label}` : "View Photos"); } else { el.removeAttribute("role"); el.removeAttribute("tabindex"); el.removeAttribute("aria-label"); }
      d = ok ? d : null;
      if (banner) el.hidden = !d;
    };
    const need = new Set();
    els.forEach((el) => { const k = el.dataset.thumb; if (k in this._phNewest) paint(el, this._phNewest[k]); else if (el.classList.contains("phbanner")) el.hidden = true; if (!(k in this._phNewest)) need.add(k); });
    need.forEach((k) => {
      const L = this._phLoading = this._phLoading || new Set();
      if (L.has(k)) return;
      L.add(k);
      P.list(k).then((l) => { this._phNewest[k] = (P.cover ? P.cover(l) : l[0]) || null; }, () => { this._phNewest[k] = null; })
        .then(() => { this._phLoading.delete(k); this.shadowRoot.querySelectorAll("[data-thumb]").forEach((el) => { if (el.dataset.thumb === k) paint(el, this._phNewest[k]); }); });
    });
  }
  _phPick(key) {
    const P = this._P();
    if (!P.available()) { this._toast("⚠️ Couldn't Save The Photo: This Browser Can't Keep Photos"); return; }
    // the camera (capture: the phone's camera app) or the photo picker; both save through _phSave the same way
    const open = (cam) => {
      const inp = document.createElement("input");
      inp.type = "file"; inp.accept = "image/*"; inp.style.display = "none";
      if (cam) inp.setAttribute("capture", "environment");
      const done = () => inp.remove();
      inp.addEventListener("change", () => { const f = inp.files && inp.files[0]; done(); if (f) this._phSave(key, f); });
      inp.addEventListener("cancel", done);
      document.body.appendChild(inp);
      inp.click();
    };
    // the phone app asks first: 📷 Take Photo or 🖼️ Choose From Photos (test1320); the dashboard opens the picker as before
    if (this._config && this._config.layout === "app") this._phSource(open); else open(false);
  }
  async _phSave(key, file) {
    const P = this._P();
    try {
      const data = await P.resize(file);
      try { await P.add(key, data); }
      catch (e) {
        if (!e || e.code !== "full") throw e;
        let ok = false; try { ok = window.confirm(`This has ${e.have || P.MAX_PER_KEY} photos already. Remove the oldest to make room?`); } catch (e2) { ok = false; }
        if (!ok) { this._toast("⚠️ Photo Not Saved: Nothing Was Removed"); return; }
        await P.add(key, data, { dropOldest: true });
      }
      this._toast("✅ Photo Saved");
      await this._phRefresh(key);
    } catch (e) { this._toast(`⚠️ Couldn't Save The Photo: ${(e && e.message) || e}`); }
  }
  // reload one key's newest photo and repaint (and the viewer, if it's showing this key)
  async _phRefresh(key) {
    this._phNewest = this._phNewest || Object.create(null);
    delete this._phNewest[key];
    if (this._pv && this._pv.key === key) { try { this._pv.list = await this._P().list(key); } catch (e) { this._pv.list = []; } this._pv.i = Math.min(this._pv.i, Math.max(0, this._pv.list.length - 1)); this._pv.del = false; this._phViewer(); }
    this._phFill();
  }
  async _phOpen(key, from) {
    try {
      const list = await this._P().list(key);
      if (!list.length) return;
      this._pv = { key, list, i: 0, del: false, focus: true, from: from || null };
      this._phViewer();
    } catch (e) { this._toast(`⚠️ Couldn't Open The Photos: ${(e && e.message) || e}`); }
  }
  // closes the viewer; focus goes back to the photo that opened it (or another thumbnail of that key, after a redraw)
  _phClose() {
    const v = this._pv;
    this._pv = null; if (this._pvEl) { this._pvEl.remove(); this._pvEl = null; }
    if (!v) return;
    const back = (v.from && v.from.isConnected && v.from.querySelector("img")) ? v.from
      : [...this.shadowRoot.querySelectorAll("[data-thumb]")].find((x) => x.dataset.thumb === v.key && x.querySelector("img"));
    try { if (back) back.focus(); } catch (e) { /* not focusable */ }
  }
  // the full-screen viewer: lives outside the page markup so a re-render doesn't lose it
  _phViewer() {
    const v = this._pv;
    if (!v) { if (this._pvEl) { this._pvEl.remove(); this._pvEl = null; } return; }
    if (!v.list.length) { this._phClose(); return; }
    let el = this._pvEl;
    if (!el) {
      el = this._pvEl = document.createElement("div");
      el.id = "phv"; el.className = "phv"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Photo Viewer"); el.tabIndex = -1;
      let x0 = null;
      el.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
      el.addEventListener("touchend", (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) this._phStep(dx < 0 ? 1 : -1); });
      el.addEventListener("keydown", (e) => {
        if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); this._phClose(); }
        else if (e.key === "ArrowRight") this._phStep(1);
        else if (e.key === "ArrowLeft") this._phStep(-1);
        else if (e.key === "Tab") { // focus stays in the viewer
          const bs = [...el.querySelectorAll("button:not([disabled])")]; if (!bs.length) return;
          const i = bs.indexOf(this.shadowRoot.activeElement);
          e.preventDefault(); bs[(i < 0 ? (e.shiftKey ? bs.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + bs.length) % bs.length)].focus();
        }
      });
      el.addEventListener("click", (e) => {
        const b = e.target.closest && e.target.closest("[data-pv]");
        e.stopPropagation();
        if (!b) return;
        const a = b.dataset.pv;
        if (a === "close") this._phClose();
        else if (a === "prev") this._phStep(-1);
        else if (a === "next") this._phStep(1);
        else if (a === "del") this._phDelete(e.isTrusted);
      });
    }
    const cur = v.list[v.i], n = v.list.length;
    // the button that had focus (redrawing replaces it): focus goes back to the same one, so Escape and the keys keep working
    const act = this.shadowRoot.activeElement, had = act && el.contains(act) ? (act.dataset && act.dataset.pv) || "box" : null;
    const d = new Date(+cur.at), when = isNaN(d) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    el.innerHTML = `<div class="pvbar"><span>${v.i + 1} / ${n}${when ? ` · ${esc(when)}` : ""}</span><button data-pv="close" aria-label="Close">✕</button></div>
      <div class="pvimg">${this._P().validData(cur.data) ? `<img src="${esc(cur.data)}" alt="Photo ${v.i + 1} Of ${n}">` : ""}</div>
      <div class="pvbar"><button data-pv="prev" aria-label="Previous Photo" ${n < 2 ? "disabled" : ""}>‹</button><button data-pv="del" class="${v.del ? "danger" : ""}">${v.del ? "Tap Again To Delete" : "🗑️ Delete"}</button><button data-pv="next" aria-label="Next Photo" ${n < 2 ? "disabled" : ""}>›</button></div>`;
    if (el.parentNode !== this.shadowRoot) this.shadowRoot.appendChild(el);
    if (v.focus) { v.focus = false; el.focus(); }
    else if (had) { const b = had === "box" ? null : el.querySelector(`[data-pv="${had}"]:not([disabled])`); (b || el).focus(); }
  }
  _phStep(d) { const v = this._pv; if (!v || v.list.length < 2) return; v.i = (v.i + d + v.list.length) % v.list.length; v.del = false; this._phViewer(); }
  async _phDelete(trusted) {
    const v = this._pv; if (!v) return;
    if (!v.del) { v.del = true; (this._armAt = this._armAt || {}).phdel = performance.now(); this._phViewer(); clearTimeout(this._phDelT); this._phDelT = setTimeout(() => { if (this._pv === v && v.del) { v.del = false; this._phViewer(); } }, 4000); return; }
    if (this._armFresh("phdel")) return; // the second half of a double tap is not the confirm (Duet E13 #3)
    if (v.busy) return; // a quick second tap while the first is deleting
    v.busy = true;
    const cur = v.list[v.i];
    try { await this._P().remove(cur.id); this._toast("✅ Photo Deleted"); }
    catch (e) { v.busy = false; v.del = false; this._phViewer(); this._toast(`⚠️ Couldn't Delete The Photo: ${(e && e.message) || e}`); return; }
    v.busy = false;
    v.list.splice(v.i, 1); v.i = Math.min(v.i, v.list.length - 1); v.del = false;
    await this._phRefresh(v.key);
    this._phViewer();
  }

  // ---------- guards (as on the Fish card) ----------
  // typed numbers and dates follow ARC.readNum / ARC.readDate in every form; a refusal always starts with ⚠️
  _rules() { return true; }
  _isCulture(name) { const b = name && this._items(I_BINS).find((x) => x.summary === name); return !!b && parse(b.description).kind === "springtail"; }
  _refuse(message) { this._toast(String(message).startsWith("⚠️") ? message : `⚠️ ${message}`); }
  _numKind(k) { return { qty: "count", price: "money", fee: "money" }[k] || "value"; }
  // Edit Entry: a Count Update's count may be a range or 1.5k, as in the Log form
  _editNum(v, k, label) {
    const ev = this.shadowRoot && this.shadowRoot.getElementById("le_event");
    if (k === "qty" && ev && ev.value === "Count Update") {
      if (badComma(v)) return { err: "⚠️ Count: Use A Period For Decimals (3.5)" };
      const c = countParse(v), le = this._items(I_LOG).find((x) => x.uid === this._state.editLog), spring = this._isCulture(le ? parse(le.description).species : "");
      if (c.n == null && !(spring && cultureWords(v))) return { err: `⚠️ ${spring ? CULT_COUNT : "Count Must Be A Number, A Range Like 20-30, Or 1.5k"}` };
      if (c.n == null) return { v: titleName(v) };
      if (c.n > 100000) return { err: "⚠️ Count Must Be 0 To 100,000" };
      return { v: c.text ? v : c.n };
    }
    if (badComma(v)) return { err: `⚠️ ${this._numLabel(k, label)}: Use A Period For Decimals (3.5)` };
    return super._editNum(v, k, label);
  }
  _okNum(text, kind, label, needMsg) { if (badComma(text)) { this._refuse(`${label}: Use A Period For Decimals (3.5)`); return false; } return super._okNum(text, kind, label, needMsg); }
  _numLabel(k, label) { return { qty: "How Many", price: "Price", fee: "Fees" }[k] || label; }
  // selling, trading or losing more than a counted bin holds is refused (a bin that isn't counted is fine)
  _overCount(name, qty) {
    const b = name ? this._items(I_BINS).find((x) => x.summary === name) : null, c = b ? binCount(parse(b.description)) : { n: null };
    return c.n != null && qty != null && qty > c.n ? `⚠️ Only ${fmtCount(c.n)} ${name} In The Bin` : "";
  }
  // what the entry does to the bin's count, for the toast
  _countNote(name, event, qty) {
    const b = name ? this._items(I_BINS).find((x) => x.summary === name) : null; if (!b) return "";
    const c = binCount(parse(b.description));
    if (event === "Count Update") { const q = countParse(qty); return q.n != null ? ` · Count Now ${fmtCount(q.n)}` : ""; }
    if (event === "Bought") return qty > 0 ? ` · Count Now ${fmtCount((c.n || 0) + qty)}` : "";
    if (!["Sold", "Traded", "Loss"].includes(event) || !(qty > 0)) return "";
    return c.n != null ? ` · Count Now ${fmtCount(Math.max(0, c.n - qty))}` : " · Count Not Changed (Not Counted Yet)";
  }
  // a quick button (or Log) tapped again within 1.5 s of its own save is a double tap: the toast already confirmed it.
  // sig (Log): what the form holds; a form filled in again after the save is a new entry, not a double tap.
  _once(key, fn, sig) {
    return async () => {
      const L = this._lastTap;
      if (this._tapTrusted && L && L.k === key && L.warned && performance.now() - L.warned < 500 && (!sig || L.sig === sig())) return;
      if (L && L.k === key && !L.warned && performance.now() - L.at < 1500 && (!sig || L.sig === sig())) {
        this._lastTap = { k: key, warned: performance.now(), sig: L.sig }; const U = this._lastUndo;
        if (U && U.at >= L.at - 5000) super._toastUndo(`Already Saved: ${U.m.replace(/^✅ /, "")}. Tap Again To Save Another`, U.eid, U.id, U.more, "Undo It"); // (one entry: its Undo says so, so it isn't read as taking back a second one; E3 #12)
        else this._toast("Just Saved That. Tap Again To Save Another");
        return;
      }
      if (await fn()) this._lastTap = { k: key, at: performance.now(), sig: sig ? sig() : null };
    };
  }
  _toastUndo(message, eid, id, more) { this._lastUndo = { m: message, eid, id, more, at: performance.now() }; super._toastUndo(message, eid, id, more); }
  _undo(...a) { this._lastTap = null; this._lastUndo = null; return super._undo(...a); }
  // an entry of a bin with an id gets 📷 (and its photo) beside ✏️ / ✕
  _lineBtns(eid, l, conf) {
    const html = super._lineBtns(eid, l, conf);
    if (eid !== I_LOG || !this._P().available()) return html;
    const d = l._d || parse(l.description), pk = d.type === "event" ? this._entryKey(d) : "";
    const label = `${d.event || "Entry"} ${prettyIn(careIso(d.date)) || ""}`.trim();
    return pk ? html.replace('<span class="lbtns">', `<span class="lbtns">${this._phThumb(pk, "", label)}${this._phBtn(pk, label)}`) : html;
  }
  // a sale's or trade's amount is money in (green), as Siphon's type "sale"; isopod entries say so with their event (Duet E8 #7)
  _moneyDir(d) { return d && (d.event === "Sold" || d.event === "Traded") && priceOf(d.price) > 0 ? "pos" : super._moneyDir(d); }
  // a line said before a form that makes one more colony is filled in, when the app's free limit is reached (the Leaflitter
  // app sets it: isoapp.js guardCard; kind "springtail" never counts). The dashboard has no limit. (Duet E14 #4)
  _freeNotice() { return ""; }
  _logList(eid, logs, opts) { return logs.length ? super._logList(eid, logs, opts) : `<div class="muted">Nothing Logged Yet</div>`; }
  // a quick log disables the popup's buttons in place (no whole redraw before the save)
  _busyMark() {
    const ov = this.shadowRoot && this.shadowRoot.getElementById("ov");
    if (!ov || !this._state.open) return false;
    ov.querySelectorAll(".quick .qb, #logbtn").forEach((b) => { b.disabled = true; });
    return true;
  }
  // Edit Entry, Edit Bin, Add Species, Purchase, Sale and a typed Log form: a tap outside, ✕, or Back doesn't throw away
  // what was typed; a second one within 5 seconds does
  _formKey() {
    const s = this._state, r = this.shadowRoot;
    if (s.editLog) return `le:${s.editLog}`;
    if (s.modal === "add" || s.modal === "buy" || s.modal === "sale") return s.modal;
    if (s.modal === "supply") return `sup:${s.supEdit || ""}`;
    if (s.modal) return null;
    if (s.editing) return `ed:${s.editing}`;
    if (s.jobFor) return `job:${s.jobFor}:${s.jobEdit}`;
    if (s.editCare) return `care:${s.editCare}`;
    if (s.open && r.getElementById("fnote")) return `bin:${s.open}`;
    return null;
  }
  _edSig() {
    const r = this.shadowRoot, m = r.querySelector(".modal"); if (!m) return "";
    if (String(this._edKey || "").startsWith("bin:")) return ["qty", "fnote", "fsplitnew", "odoa", "oalive"].map((id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "")).filter(Boolean).join("\u0001");
    return JSON.stringify([...m.querySelectorAll("input, textarea, select")].map((el) => (el.type === "checkbox" ? el.checked : el.value)));
  }
  _edPut() {
    const was = this._edKey;
    this._edKey = this._formKey();
    if (this._edKey !== was) { this._edClean = this._edKey ? (this._edKey.startsWith("bin:") ? "" : this._edSig()) : null; this._discardAt = 0; }
  }
  _backdropClose(how) {
    if (!this._edKey || this._edSig() === this._edClean) return true;
    if (how !== "back" && this._tapTrusted && this._discardAt && performance.now() - this._discardAt < 500) return false; // the second half of a double tap
    if (this._discardAt && performance.now() - this._discardAt < 5000) { this._discardAt = 0; this._toast("Discarded Changes"); return true; }
    this._discardAt = performance.now();
    this._toast(how === "outside" ? "⚠️ Not Saved Yet. Tap Outside Again To Discard" : how === "back" ? "⚠️ Not Saved Yet. Tap Back Again To Discard" : "⚠️ Not Saved Yet. Tap Again To Discard");
    return false;
  }
  _cancelOk() {
    if (this._viaBack) return this._backdropClose("x");
    if (this._edKey && this._edSig() !== this._edClean) this._toast("Discarded Changes");
    return true;
  }
  // ✕ on Edit Bin or Edit Entry goes back to the popup it was opened from
  // the Isopod app's species guide (apps/isopod/src/isoguide.js): only with the app layout, so the dashboard is unchanged
  _ig() { const G = this._config && this._config.layout === "app" && window.ARC && window.ARC.ISOGUIDE; return G || null; }
  // a bin's species for the Bins export: its guide entry as the guide finds it again ("Porcellio laevis Dairy Cow",
  // 'Cubaris sp. "Rubber Ducky"'), else the scientific name on its care card; "" when it has neither (importfix)
  _speciesOut(d) {
    const G = this._ig(), e = G && G.byId && typeof d.guide === "string" && d.guide ? G.byId(d.guide) : null;
    if (e) {
      for (const t of [e.morphOf ? `${e.sci} ${e.n}` : e.sci, e.n, e.morphOf ? `${e.ofN} ${e.n}` : ""]) { if (!t) continue; try { const m = G.match(t); if (m && m.id === e.id) return t; } catch (err) { /* next */ } }
      return e.morphOf ? `${e.sci} ${e.n}` : e.sci || e.n;
    }
    const m = /\(([^()]+)\)\s*$/.exec(String((d.care && typeof d.care === "object" && d.care.name) || ""));
    return m ? m[1].trim() : "";
  }
  _closeTo() {
    const s = this._state;
    if (this._ig() && this._ig().closeTo(this)) return true;
    if (s.editLog && ((s.open && !s.modal) || s.modal === "money" || s.modal === "search")) { s.editLog = null; this._render(); return true; }
    // a bin opened from a search result goes back to the search, the words kept
    if (s.fromSearch && s.open && !s.editing && !s.editLog) { Object.assign(s, { open: null, modal: "search", fromSearch: false, confirmDel: null }); this._render(); return true; }
    if (s.editing && !s.modal) { s.editing = null; this._render(); return true; }
    if (s.editCare && !s.modal) { s.editCare = null; this._render(); return true; }
    if (s.jobFor && !s.modal) { this._jobClose(); this._render(); return true; } // (Add A Job: back to its bin)
    return false;
  }
  // (the guide's own screens count: an entry, its Compare and Use These Settings steps open at the top)
  _viewKey() { const s = this._state; return [s.open, s.modal, s.editing, s.modal === "guide" ? [s.gSel, s.gCmp ? `c${s.gCmp.with || ""}` : "", s.gUse ? `u${s.gUse.pick || ""}` : ""].join(",") : ""].map((x) => x || "").join("|"); }
  // the Split Into bin and the Add Species kind stay across a redraw of the same form (a list push mid-form)
  _keepSelect(id) { return /^(fsplit|newkind)$/.test(id); }
  // tick boxes (In Quarantine) too: the base keeps only .value
  _snapshot() {
    const snap = super._snapshot(); snap.checks = {};
    this.shadowRoot.querySelectorAll("input[type=checkbox][id]").forEach((el) => { snap.checks[el.id] = el.checked; });
    return snap;
  }
  _restore(snap) {
    const same = this._viewKey() === this._lastView;
    super._restore(snap);
    if (same && snap.checks) Object.entries(snap.checks).forEach(([id, v]) => { const el = this.shadowRoot.getElementById(id); if (el && el.type === "checkbox") el.checked = v; });
  }

  // ---------- parsed model (JSON events first, regex fallback for legacy entries) ----------
  // cached between renders while the lists and the day are the same (the arrays are new whenever data arrives)
  _model() {
    // (keyed on what the lists hold, not only on the arrays: a list changed in place still draws fresh)
    // (E5 scale: compared field by field with what it was built from, never joined into one string: that cost 4 ms a call
    // with a year's log, and a tap asks 140 times)
    const lst = (eid) => (this._data && this._data[eid]) || [];
    const take = (eid) => { const l = lst(eid), o = new Array(l.length * 4); for (let i = 0; i < l.length; i++) { const x = l[i] || {}; o[4 * i] = x.uid; o[4 * i + 1] = x.summary; o[4 * i + 2] = x.status; o[4 * i + 3] = x.description; } return o; };
    const same = (eid, o) => { const l = lst(eid); if (!o || o.length !== l.length * 4) return false; for (let i = 0; i < l.length; i++) { const x = l[i] || {}; if (o[4 * i] !== x.uid || o[4 * i + 1] !== x.summary || o[4 * i + 2] !== x.status || o[4 * i + 3] !== x.description) return false; } return true; };
    // (E11 #3: checked once per run of code, as IsoLogic.ents is: a 300-bin draw asks hundreds of times)
    const c = this._mc, day = todayStr(), turn = typeof IsoLogic !== "undefined" && IsoLogic.turnNow ? IsoLogic.turnNow() : null;
    if (c && c.day === day && ((turn && c.turn === turn && c.bl === lst(I_BINS) && c.ll === lst(I_LOG)) || (same(I_BINS, c.bins) && same(I_LOG, c.log)))) { c.turn = turn; c.bl = lst(I_BINS); c.ll = lst(I_LOG); return c.v; }
    const v = this._modelBuild();
    this._mc = { day, bins: take(I_BINS), log: take(I_LOG), v, turn, bl: lst(I_BINS), ll: lst(I_LOG) };
    return v;
  }
  _modelBuild() {
    const yr = todayStr().slice(0, 4);
    const bins = this._items(I_BINS).filter((b) => b && typeof b === "object").map((b) => ({ ...b, summary: String(b.summary ?? ""), _d: parse(b.description) })).sort((a, b) => a.summary.localeCompare(b.summary));
    const parsed = this._items(I_LOG).filter((l) => l && typeof l === "object").map((l, idx) => { try { return this._parseLog(l, idx, yr); } catch (e) { return { item: { ...l, _idx: idx }, kind: "legacy", date: "", sortKey: idx }; } });
    return this._modelRest(bins, parsed, yr);
  }
  _parseLog(l, idx, yr) {
      const j = parse(l.description);
      const item = { ...l, _d: j, _idx: idx };
      if (j.type === "week") return { item, kind: "week", week: String(j.week || ""), done: Array.isArray(j.done) ? j.done : [], missed: Array.isArray(j.missed) ? j.missed : [] };
      if (j.type === "event") {
        // (a text price that isn't plainly a number, "12.99 each", is shown as typed and goes under Need A Look: never $0)
        const pv = priceOf(j.price), noPrice = j.price == null || String(j.price).trim() === "" || pv == null;
        const price = noPrice ? 0 : pv, qn = qtyOf(j.qty);
        const buyer = (j.buyer || (j.event === "Sold" && !j.what && j.note ? String(j.note).split(" (")[0] : "") || "").trim();
        // (one date reader: an older "12/12/2026" is that day in Money, Today and the Log; the entry keeps what was typed)
        const dIso = realDate(j.date) ? j.date : careIso(j.date) || "";
        // (R8: one written like a date that is no real day, "2026-02-30" or "Dec 99", is undated, never Mar 2 or Dec 2025 in
        // Money; badDate keeps it so the sale's sheet can say so)
        // (R9: and any other date no reader takes, "sometime", is undated and named the same way, never kept as text Money
        // files by its first four letters)
        const dBad = badDate(j.date) || (!dIso && typeof j.date === "string" && j.date.trim()) ? String(j.date).trim() : "";
        return {
          item, kind: "event",
          date: dIso, badDate: dBad,
          sortKey: j.sortKey || (dIso ? dnum(dIso) : idx),
          species: String(j.species || ""),
          event: String(j.event || ""),
          qty: qn != null ? qn : parseInt(j.qty, 10) || 0,
          price,
          what: j.what || "",
          // (R9: one reader for a stored Category: "isopods" or "Isopod" from the HA chat is Isopods in Money, as in the count)
          cat: j.cat ? catOf(j.cat, String(j.event || "")) || String(j.cat) : "",
          buyer,
          note: j.note || "",
          noPrice,
          seller: String(j.seller || "").trim(),
          platform: String(j.platform || "").trim(),
          fee: priceOf(j.fee) || 0,
        };
      }
      if (/^Week of\b/i.test(l.summary || "")) return { item, kind: "week-legacy" };
      const m = /^(\w{3} \d{1,2}) · (.+?) · (Sold|Bought|Traded)(?: ~?(\d+))?(?: · \$([\d.]+))?(?: · (.*))?$/.exec(l.summary || "");
      if (m) {
        const dt = new Date(`${m[1]}, ${yr} 12:00:00Z`);
        const date = isNaN(dt) ? "" : dt.toISOString().slice(0, 10);
        const note = m[6] || "";
        return {
          item, kind: "legacy-money",
          date,
          sortKey: date ? dnum(date) + idx : idx,
          species: m[2] === "General" ? "" : m[2],
          event: m[3],
          qty: +m[4] || 0,
          price: +m[5] || 0,
          what: "",
          cat: "",
          buyer: m[3] === "Sold" ? note.split(" (")[0].trim() : "",
          note,
        };
      }
      return { item, kind: "legacy", date: "", sortKey: idx };
  }
  _modelRest(bins, parsed, yr) {
    const weeks = parsed.filter((p) => p.kind === "week").sort((x, y) => (x.week < y.week ? 1 : -1));
    const moneyEvs = parsed.filter((p) => (p.kind === "event" || p.kind === "legacy-money") && ["Sold", "Traded", "Bought"].includes(p.event));
    // a bin's name is its "tank"; General (no bin) is no bin
    // (a springtail culture's own purchase or sale, stored as the forms' Isopods, is shown as Springtails: leaftend2)
    const springs = new Set(bins.filter((x) => x._d && x._d.kind === "springtail").map((x) => x.summary));
    const catFor = (e, sale) => { const c = e.cat || (sale || e.species ? "Isopods" : "Other"); return e.species && springs.has(e.species) && isoCat(c) ? "Springtails" : c; };
    const row = (e, sale) => ({
      item: e.item, date: e.date, sortKey: e.sortKey, price: e.price, qty: e.qty, entity: e.species || "General", noTank: !e.species,
      cat: catFor(e, sale), what: e.what || "", seller: e.seller || "", platform: e.platform || "",
      ...(sale && !e.species && isoCat(e.cat) ? { needsWhere: "Bin" } : {}),
      ...(sale ? { buyer: e.buyer, isTrade: e.event === "Traded", fee: +e.fee || 0 } : {}),
      // (Pro shipping: Shipping Charged is part of the price, Postage Paid counts with the fees: MONEY.postOf)
      ...(sale && e.item && e.item._d && e.item._d.ship && typeof e.item._d.ship === "object" ? (() => { const sh = e.item._d.ship, a = priceOf(sh.charged) || 0, b = priceOf(sh.postage) || 0; return { ...(a > 0 ? { shipIn: a } : {}), ...(b > 0 ? { postage: b } : {}) }; })() : {}),
    });
    // a trade has no price; a sale or purchase saved without one is listed under Need A Look, not in the totals
    const moneySales = moneyEvs.filter((e) => (e.event === "Sold" && !e.noPrice) || e.event === "Traded").map((e) => row(e, true));
    const moneySpends = moneyEvs.filter((e) => e.event === "Bought" && !e.noPrice).map((e) => row(e, false));
    const moneyUnpriced = moneyEvs.filter((e) => e.noPrice && e.event !== "Traded" && e.kind === "event").map((e) => ({ ...row(e, e.event === "Sold"), sale: e.event === "Sold", noPrice: true }));
    // a DOA refund (the sale page's Buyer Reports DOA) is its own row on the day it was reported: Spent, category Refunds,
    // never folded into the sale's fees (Seller sim D28: it landed in the sale's month, called a fee)
    moneyEvs.filter((e) => e.kind === "event" && (e.event === "Sold" || e.event === "Traded")).forEach((e) => {
      const doa = e.item && e.item._d && e.item._d.doa, rf = doa && typeof doa === "object" ? priceOf(doa.refund) : 0; if (!(rf > 0)) return;
      const date = careIso(doa.date) || e.date || "", nm = e.what || e.species || "Sale";
      moneySpends.push({ item: { uid: `refund:${e.item.uid}`, summary: `${prettyShort(date) || "Undated"} · ${e.species || "General"} · Refund`, description: "", _d: { refund: true } }, refund: true, saleUid: e.item.uid, saleDate: e.date || "",
        date, sortKey: date ? dnum(date) + 1 : (e.sortKey || 0) + 1, price: Math.round(rf * 100) / 100, qty: 0, entity: e.species || "General", noTank: !e.species, cat: "Refunds", what: `Refund: ${nm}`, seller: "", buyer: e.buyer || "", platform: e.platform || "" });
    });
    // a bin's starter price (Add Species, Edit Bin) with no purchase logged for it counts as a purchase on its Added day
    bins.forEach((bn) => {
      const d = bn._d, pr = priceOf(d.starterPrice);
      // (only a purchase of the animals themselves stands for it: a cork bark or food bought for the bin doesn't)
      // (and only the first one: a restock bought later is a purchase of its own)
      const added = iAddedIso(d.added);
      const animals = (e) => !e.cat || /isopod|springtail|livestock|culture/i.test(e.cat) || /starter|culture/i.test(e.what || "");
      const first = (e) => e.noCount || (e.item && e.item._d && e.item._d.noCount) || /starter/i.test(e.what || "") || !added || (e.date && e.date <= added);
      if (!(pr > 0) || moneyEvs.some((e) => e.event === "Bought" && first(e) && ((e.species === bn.summary && animals(e)) || MONEY_FOLD(e.what) === MONEY_FOLD(bn.summary)))) return;
      const date = iAddedIso(d.added) || "";
      moneySpends.push({ item: { uid: `starter:${bn.uid}`, summary: `${prettyShort(date) || "Undated"} · ${bn.summary} · Starter Culture`, description: "", _d: { starter: true } }, starter: true,
        date, sortKey: date ? dnum(date) : 0, price: pr, qty: qtyOf(d.starterSize) || 0, entity: bn.summary, noTank: false, cat: d.kind === "springtail" ? "Springtails" : "Isopods", what: "Starter Culture", seller: "", platform: "" });
    });
    const sumYr = (arr) => arr.filter((e) => (e.date || "").startsWith(yr)).reduce((s, e) => s + (+e.price || 0), 0);
    const byCat = {};
    const catSrc = moneySales.length ? moneySales : moneySpends;
    catSrc.filter((e) => (e.date || "").startsWith(yr)).forEach((e) => { const c = e.cat || "Other"; byCat[c] = (byCat[c] || 0) + (+e.price || 0); });
    return { bins, parsed, weeks, money: { sales: moneySales, spends: moneySpends, unpriced: moneyUnpriced, yearIn: sumYr(moneySales), yearSpent: sumYr(moneySpends), byCat } };
  }

  _weeksHtml(b, weeks) {
    const name = b.summary;
    let recent = weeks.slice(0, 8);
    const cell = (label, ok, cur) => `<span class="wkc ${ok === true ? "y" : ok === false ? "n" : "u"}"><b>${ok === true ? "✓" : ok === false ? "✗" : cur ? "…" : "·"}</b><small>${esc(label)}</small></span>`;
    // a week counts as tended when its record says so or a Misted & Fed was logged in it (Mon–Sun)
    const mf = IsoLogic.ents(this._items(I_LOG), name).filter((x) => x.d.event === "Misted & Fed").map((x) => x.d.date);
    const inWk = (wk) => mf.some((dt) => dt >= wk && dt <= addDays(wk, 6));
    // (a bin with a misting date is tended this week only by a misting this week: on the phone its checked-off status can
    // be last week's, as nothing unchecks it on Monday; one never misted keeps its check-off, as isopod_add gives it)
    const ws = weekStartOf(todayStr()), lc = careIso((b._d || {}).last_care);
    // (no weekly records, as on the phone, where nothing writes Monday's: the weeks since the colony arrived, from its log;
    // after 5 weeks of tending it said "No Weekly History Yet", l-beginner)
    if (!recent.length) { const first = iAddedIso((b._d || {}).added) || mf.filter(Boolean).sort()[0] || ""; const fw = first ? weekStartOf(first) : ws; recent = Array.from({ length: 8 }, (_, i) => addDays(ws, -7 * (i + 1))).filter((wk) => wk >= fw).map((wk) => ({ week: wk, done: [], missed: inWk(wk) ? [] : [name] })); }
    const thisDone = inWk(ws) || (lc ? lc >= ws : b.status === "completed" && !(iAddedIso((b._d || {}).added) >= ws));
    // (E5: a week of the trip, Away Mode or the gap marked as away, isn't missed care, and nor is the week the colony
    // arrived: an untended one shows ✈️ / · and isn't counted)
    let tr = null; try { tr = window.IsoRoom && window.IsoRoom.trip ? window.IsoRoom.trip() : null; } catch (e) { tr = null; }
    const aw = (wk) => !!tr && tr.from <= addDays(wk, 6) && wk <= tr.to, addWk = iAddedIso((b._d || {}).added) ? weekStartOf(iAddedIso((b._d || {}).added)) : "";
    // (E14 #5: a week with no Misted + Fed due in it isn't missed either: on a 14-day schedule, the week between two mistings,
    // and the first week before its first one is due. Due: the misting before that week, or the day added, plus its Every)
    const every = schedEvery(b._d || {}, "mist"), added0 = iAddedIso((b._d || {}).added) || "";
    const dueIn = (wk) => { if (!(every > 0)) return true; const before = mf.filter((dt) => dt && dt < wk).sort().pop() || added0; return !before || addDays(before, every) <= addDays(wk, 6); };
    const ok = (w) => w.done.includes(name) || inWk(w.week), miss = (w) => !ok(w) && w.missed.includes(name) && !aw(w.week) && !(addWk && w.week <= addWk) && dueIn(w.week);
    const cells = [cell("This Wk", thisDone ? true : null, true)].concat(recent.map((w) => (!ok(w) && aw(w.week) ? `<span class="wkc u"><b>✈️</b><small>${esc(prettyShort(w.week))}</small></span>` : cell(prettyShort(w.week), ok(w) ? true : miss(w) ? false : null))));
    const tended = recent.filter(ok).length, counted = recent.filter((w) => ok(w) || miss(w)).length;
    return `${this._sect("Weekly Tending")}<div class="wk">${cells.join("")}</div>
      <div class="muted">${counted ? `Tended ${tended} of the last ${counted} week${counted === 1 ? "" : "s"}.` : "No Weekly History Yet"}</div>`;
  }

  // the names used before in Money, this bin's first (the What box's suggestions)
  _isoNames(bin) {
    const m = this._model(), all = [...m.money.sales, ...m.money.spends].filter((e) => e.what && !e.starter && !e.refund).sort((x, y) => (y.sortKey || 0) - (x.sortKey || 0));
    const pick = bin ? all.filter((e) => e.entity === bin).concat(all.filter((e) => e.entity !== bin)) : all;
    const seen = new Set(), out = [];
    pick.forEach((e) => { const n = String(e.what).trim().replace(/\s+/g, " "), k = MONEY_FOLD(n); if (n && !seen.has(k)) { seen.add(k); out.push(n); } });
    return out;
  }
  // words used before on the log (From, Platform), newest first
  _isoWords(k) {
    const seen = new Set(), out = [];
    this._model().parsed.filter((p) => p.kind === "event" && p[k]).sort((x, y) => (y.sortKey || 0) - (x.sortKey || 0))
      .forEach((p) => { const v = p[k], key = v.toLowerCase(); if (!seen.has(key)) { seen.add(key); out.push(v); } });
    return out;
  }
  _isoPlatforms() { const used = this._isoWords("platform"), seen = new Set(used.map((x) => x.toLowerCase())); return used.concat(window.ARC.MONEY.PLATFORMS.filter((x) => !seen.has(x.toLowerCase()))); }
  // the category of the newest entry of these events with that name (case and spacing ignored) or, without one, for that bin
  _lastCat(events, bin, what) {
    const key = MONEY_FOLD(what);
    if (!key && !bin) return "";
    const hit = this._model().parsed.filter((p) => p.kind === "event" && events.includes(p.event) && p.cat && (key ? MONEY_FOLD(p.what) === key : p.species === bin))
      .sort((x, y) => (y.sortKey || 0) - (x.sortKey || 0))[0];
    return hit ? hit.cat : "";
  }
  _purchaseCfg(live) {
    return {
      cats: I_BUY_CATS,
      forLabel: "Bin",
      // a purchase of a species not in the grove yet starts its bin, named from What
      forItems: live.map((b) => [b.summary, b.summary]).concat([[I_NEW_BIN, "➕ New Bin (Named From What)"]]),
      showQty: true,
      whatPh: "Cork Bark, Moss, Starter Culture",
      // an online order: the money now, the bin's count when it is marked arrived (Isopods into a bin)
      extraHtml: `<label class="chk"><input type="checkbox" id="iorder" ${this._state.iOrder ? "checked" : ""}>Not Arrived Yet (Online Order)</label>`,
      catFor: (forVal, what) => (forVal === I_NEW_BIN ? "Isopods" : this._lastCat(["Bought"], "", what)),
      whatNames: (forVal) => this._isoNames(forVal === I_NEW_BIN ? "" : forVal),
      sellers: () => this._isoWords("seller"),
      platforms: () => this._isoPlatforms(),
      onSubmit: async ({ what, price, cat, forVal, qty, note, date, seller, platform }) => {
        if (qty === 0) { this._refuse("How Many Must Be At Least 1"); return false; }
        const order = !!this._state.iOrder;
        if (order && (!forVal || (cat && cat !== "Isopods"))) { this._refuse("An Online Order Needs A Bin And The Isopods Category"); return false; }
        if (forVal === I_NEW_BIN) { const ok = await this._buyNewBin({ what, price, qty, note, date, seller, platform, order }); if (ok) this._state.iOrder = false; return ok; }
        // Keep Lines Pure: isopods bought into a bin must be its species and line
        if (forVal && (!cat || cat === "Isopods")) {
          const lc = this._whatCheck(forVal, what);
          if (lc.block) { this._refuse(`⚠️ Lines Stay Separate: ${lc.block}. ${lc.tail || "Pick ➕ New Bin Under Bin"}`); return false; }
        }
        const d = { event: "Bought", species: forVal || "", what, price, cat };
        if (order) d.order = "open";
        if (qty != null) d.quantity = qty;
        if (note) d.note = note;
        if (seller) d.seller = seller;
        if (platform) d.platform = platform;
        if (date && date !== todayStr()) d.date = date;
        // isopods bought into a bin add to its count
        const adds = forVal && qty > 0 && (!cat || cat === "Isopods") && !order;
        const ok = await this._logVia("isopod_log", d, "buy", I_LOG, order ? " · 📦 On Order: The Count Waits Until It Arrives" : adds ? this._countNote(forVal, "Bought", qty) : "");
        if (ok) this._state.iOrder = false;
        return ok;
      },
    };
  }
  // Purchase → New Bin: the bin is added (named from What, capitalized), then its purchase is logged into it (the count is
  // How Many); a purchase that doesn't save takes the new bin back out
  async _buyNewBin({ what, price, qty, note, date, seller, platform, order = false }) {
    const s = this._state, species = titleName(what);
    if (!species) { this._refuse("Type The Species In What"); return false; }
    if (binNameErr(species)) { this._refuse(binNameErr(species)); return false; }
    if (twoNames(species)) { this._refuse(ONE_LINE); return false; }
    if (this._items(I_BINS).some((b) => String(b.summary || "").toLowerCase() === species.toLowerCase())) { this._refuse(`${species} Is Already A Bin: Pick It Under For Which Bin`); return false; }
    if (s.busy) return false;
    s.busy = "buy"; this._render();
    try {
      const res = await this._script("isopod_add", { species });
      if (!res.ok) { this._toast(`⚠️ Not Added: ${res.error}`); return false; }
      // a purchase of springtails ("Silver Springtails") starts a springtail culture, as Add A Colony's Kind does: its own
      // care card, and it never counts toward Free (Duet E9 #1)
      const spring = SPRING_WHAT.test(species);
      if (spring) {
        try {
          const items = (await this._fresh(I_BINS)) || this._items(I_BINS), it = items.find((x) => x.summary === species);
          if (it) await this._hass.callService("todo", "update_item", { entity_id: I_BINS, item: it.uid, description: JSON.stringify(this._stamp(I_BINS, { ...parse(it.description), kind: "springtail", care: { ...SPRING_CARE } })) });
        } catch (e) { /* it stays an isopod bin: Edit Bin can change it */ }
      }
      const d = { event: "Bought", species, what: species, price, cat: "Isopods" };
      if (qty != null) d.quantity = qty;
      if (note) d.note = note; if (seller) d.seller = seller; if (platform) d.platform = platform;
      if (order) d.order = "open";
      if (date && date !== todayStr()) d.date = date;
      const lr = await this._script("isopod_log", d);
      if (!lr.ok) {
        // the bin and its "Added" line go again
        const back = await this._undoAdd(species, true);
        this._toast(back ? `⚠️ Not Added: The Purchase Didn't Save (${lr.error}). Nothing Changed.` : `⚠️ Added ${species}, But The Purchase Didn't Save (${lr.error})`);
        return false;
      }
      const rs = spring || (this._config && this._config.research === false) ? "" : " Care Research Is Running.";
      this._toastUndo((order ? `✅ Added ${species} From The Purchase (${fmtMoney(price)}) · 📦 On Order: The Count Waits Until It Arrives.${rs}` : `✅ Added ${species} With ${qty ? `${fmtCount(qty)} ` : ""}From The Purchase (${fmtMoney(price)}).${rs}`), I_LOG, lr.id, async () => ((await this._undoAdd(species, true)) ? ` · ${species} Removed` : ` · ${species} Kept (It Has Entries Now: Archive It Instead)`));
      return true;
    } finally { s.busy = null; this._render(); }
  }
  // the Sale form's collapsed "📦 Shipped" row (0 taps when not shipped): ship date, heat / cold pack, carrier, tracking.
  // Saved on the sale entry as `ship` {date, pack: "heat"|"cold"|"", carrier, track} after it's logged (_logWith)
  // Leaflitter Pro (the dashboard always): a sale's Shipping Charged and Postage Paid
  _proShip() { const P = window.IsoPro; return !P || P.active !== false; }
  // the last Shipped row's carrier and pack, kept on this device (Seller sim: retyped every sale; the platform: shared.js)
  _shipLast() { try { const v = JSON.parse(window.localStorage.getItem("isopod/pref.shipLast") || "{}"); return v && typeof v === "object" ? v : {}; } catch (e) { return {}; } }
  _shipKeep(o) { try { window.localStorage.setItem("isopod/pref.shipLast", JSON.stringify({ ...this._shipLast(), ...o })); } catch (e) { /* kept next time */ } }
  _shipHtml() {
    const s = this._state, last = this._shipLast(), o = s.saleShip || { carrier: typeof last.carrier === "string" ? last.carrier.slice(0, 40) : "", pack: ["heat", "cold"].includes(last.pack) ? last.pack : "" }, used = [...new Set(this._model().parsed.map((p) => p.item && p.item._d && p.item._d.ship && p.item._d.ship.carrier).filter(Boolean))];
    const carriers = [...new Set([...used, "USPS", "UPS", "FedEx"])].slice(0, 12);
    return `<details class="shiprow" id="sship" ${o.open ? "open" : ""} style="margin:6px 0 4px"><summary style="min-height:48px;display:flex;align-items:center;cursor:pointer;font-weight:600">📦 Shipped (Optional)</summary>
      <div class="row2"><label>Ship Date<input id="sh_date" type="date" value="${esc(o.date || todayStr())}"></label><label>Heat Or Cold Pack<select id="sh_pack"><option value="">No Pack</option><option value="heat" ${o.pack === "heat" ? "selected" : ""}>🔥 Heat Pack</option><option value="cold" ${o.pack === "cold" ? "selected" : ""}>❄️ Cold Pack</option></select></label></div>
      <div class="row2"><label>Carrier<input id="sh_car" maxlength="40" list="sh_carl" autocomplete="off" placeholder="USPS, UPS, FedEx" value="${esc(o.carrier || "")}"></label><label>Tracking (Optional)<input id="sh_trk" maxlength="60" autocomplete="off" value="${esc(o.track || "")}"></label></div>
      ${this._proShip() ? `<div class="row2"><label>Shipping Charged $ (Optional)<input id="sh_in" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(o.charged ?? "")}"></label><label>Postage Paid $ (Optional)<input id="sh_post" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(o.postage ?? "")}"></label></div><div class="muted small">Shipping Charged is part of Total Received; Postage Paid counts as Spent.</div>`
        : `<button class="link small" id="sh_pro" style="min-height:44px">⭐ Shipping Charged And Postage Paid (Pro)</button>`}
      <datalist id="sh_carl">${carriers.map((c) => `<option value="${esc(c)}"></option>`).join("")}</datalist></details>`;
  }
  // a sale's shipping money boxes (Pro): {charged, postage} or {err}; blank is none. Charged can't be more than the total
  _shipMoney(idIn, idPost, total) {
    const r = this.shadowRoot, out = {};
    for (const [id, k, label] of [[idIn, "charged", "Shipping Charged"], [idPost, "postage", "Postage Paid"]]) {
      const el = r.getElementById(id), t = el ? el.value.trim() : ""; if (!t) continue;
      if (badComma(t)) return { err: `⚠️ ${label}: Use A Period For Decimals (3.5)` };
      const x = readNum(t, "money", label); if (x.err) return { err: x.err };
      if (x.v > 0) out[k] = Math.round(x.v * 100) / 100;
    }
    if (out.charged && total != null && out.charged > total) return { err: `⚠️ Shipping Charged Can't Be More Than Total Received (${fmtMoney(total)}): Total Received Includes It` };
    return out;
  }
  // a heat or cold pack shipped takes one off the matching Supply ("Heat Packs"), when its On Hand is a number: {note, undo}
  async _packOff(pack) {
    const re = pack === "heat" ? /heat\s*-?\s*packs?/i : pack === "cold" ? /(cold|ice)\s*-?\s*packs?/i : null; if (!re) return {};
    const sup = this._supplies().find((x) => re.test(x.summary || "") && this._supQty(x._d).n != null); if (!sup) return {};
    const was = sup._d.qty, sq = this._supQty(sup._d); if (!(sq.n > 0)) return { note: ` · ⚠️ ${sup.summary} Is Already At 0` };
    const n = Math.max(0, Math.round((sq.n - 1) * 1000) / 1000);
    try { await this._hass.callService("todo", "update_item", { entity_id: I_SUP, item: sup.uid, description: JSON.stringify(this._stamp(I_SUP, { ...sup._d, qty: n, ...(sq.unit && !sup._d.unit ? { unit: sq.unit } : {}), updated: Date.now() })) }); }
    catch (e) { return { note: ` · ⚠️ ${sup.summary} Not Taken Off: ${e.message || e}` }; }
    return { note: ` · ${sup.summary} Now ${fmtCount(n)}${this._supLow({ _d: { ...sup._d, qty: n } }) ? " (Low)" : ""}`, undo: async () => {
      try { const cur = this._supplies().find((x) => x.uid === sup.uid); if (!cur) return ""; await this._hass.callService("todo", "update_item", { entity_id: I_SUP, item: sup.uid, description: JSON.stringify(this._stamp(I_SUP, { ...cur._d, qty: this._supQty(cur._d).n === n ? was : (this._supQty(cur._d).n || 0) + 1, updated: Date.now() })) }); return ` · ${sup.summary} Back To ${fmtCount(+was || 0)}`; }
      catch (e) { return ` · ⚠️ ${sup.summary} Not Put Back: ${e.message || e}`; } } };
  }
  // what the Shipped row says: null when it's closed (not shipped), else {ship} or {err}
  _shipRead(total) {
    const r = this.shadowRoot, box = r.getElementById("sship");
    if (!box || !box.open) return null;
    const g = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
    const date = g("sh_date") || todayStr();
    if (!realDate(date)) return { err: "⚠️ Ship Date Isn't A Real Date" };
    if (daysBetween(todayStr(), date) > 30) return { err: "⚠️ Ship Date Can't Be More Than 30 Days Ahead" };
    const ship = { date, pack: ["heat", "cold"].includes(g("sh_pack")) ? g("sh_pack") : "" };
    const car = g("sh_car").slice(0, 40), trk = g("sh_trk").replace(/\s+/g, "").slice(0, 60);
    if (car) ship.carrier = car; if (trk) ship.track = trk;
    if (this._proShip()) { const sm = this._shipMoney("sh_in", "sh_post", total); if (sm.err) return { err: sm.err }; Object.assign(ship, sm); }
    return { ship };
  }
  // a short line for a shipped sale: "📦 Shipped Dec 26 · Heat Pack · USPS"
  _shipTxt(sh) { return sh && typeof sh === "object" ? [`📦 Shipped${sh.date ? ` ${prettyShort(sh.date)}` : ""}`, sh.pack === "heat" ? "Heat Pack" : sh.pack === "cold" ? "Cold Pack" : "", sh.carrier || "", priceOf(sh.charged) > 0 ? `${fmtMoney(priceOf(sh.charged))} Shipping Charged` : "", priceOf(sh.postage) > 0 ? `${fmtMoney(priceOf(sh.postage))} Postage` : ""].filter(Boolean).join(" · ") : ""; }
  // log an entry, then add fields the script doesn't take (a sale's ship) or do a step after it (a Top-Up's supply):
  // one toast, and its Undo takes back both. after(result) → {note, undo} (undo → the words added to the Undo toast)
  async _logWith(data, busyKey, after) {
    const s = this._state;
    s.busy = busyKey; this._render();
    this._holdPush = true;
    let r; try { r = await this._script("isopod_log", data); } finally { this._holdPush = false; s.busy = null; }
    if (!r.ok) { this._toast(this._failTxt(r.error)); this._render(); return false; }
    let x = {}; try { x = (await after(r)) || {}; } catch (e) { x = { note: ` · ⚠️ ${e.message || e}` }; }
    this._toastUndo(`✅ Logged: ${this._toastSum(data, r)}${r.note ? ` · ${r.note}` : ""}${x.note || ""}`, I_LOG, r.id, x.undo);
    this._render();
    return true;
  }
  // add fields to a log entry by its id (the newest copy of the list)
  async _patchEntry(id, patch) {
    const log = (await this._fresh(I_LOG)) || this._items(I_LOG), it = log.find((x) => parse(x.description).id === id);
    if (!it) throw new Error("The Entry Wasn't Found");
    const d = { ...parse(it.description) };
    for (const [k, v] of Object.entries(patch)) { if (v == null) delete d[k]; else d[k] = v; }
    await this._hass.callService("todo", "update_item", { entity_id: I_LOG, item: it.uid, description: JSON.stringify(this._stamp(I_LOG, d)) });
    return d;
  }
  // the Sale form's How Many and Total, from the line's Available List starter: the bin's `sell` {size, price}, else another
  // active bin of its line's (same name before "#n", same Line). null when none was set: nothing is guessed from a buyer's price
  _salePrefill(forVal) {
    const bins = this._model().bins, b = bins.find((x) => x.summary === forVal); if (!b) return null;
    const base = (n) => String(n || "").replace(/\s*#\d+$/, "").trim().toLowerCase(), ln = (x) => String((x._d || {}).line || "").trim().toLowerCase();
    const sellOf = (x) => (x && x._d && x._d.sell && typeof x._d.sell === "object" ? x._d.sell : null);
    // (another bin of the line: the line check's rule, so "Dairy Cow Backup" takes Main's price, Duet E19 #6 "One line")
    const one = (x) => { try { return !this._lineCmp(this._lineInfo(x), this._lineInfo(b), x.summary, b.summary).block; } catch (e) { return base(x.summary) === base(b.summary) && ln(x) === ln(b); } };
    const sl = sellOf(b) || sellOf(bins.find((x) => x !== b && !x._d.archived && !isMixed(x._d) && sellOf(x) && one(x)));
    if (!sl) return null;
    const size = qtyOf(sl.size), price = priceOf(sl.price);
    if (!(size > 0) && !(price > 0)) return null;
    return { qty: size > 0 ? size : "", price: price > 0 ? price : "", say: `From The Available List: ${[size > 0 ? `${size.toLocaleString("en-US")} ct` : "", price > 0 ? fmtMoney(price) : ""].filter(Boolean).join(" · ")}` };
  }
  // the live bins a sale's What names: every word of a bin's species name is in What ("calico vulgare" → Calico); the
  // longest names win, so "Dairy Cow" beats "Cow". Mixed and archived bins are never picked
  _binsFromWhat(what) {
    const words = (t) => String(t || "").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w && !/^\d+(ct)?$/.test(w));
    const ws = new Set(words(what)); if (!ws.size) return [];
    const hits = this._model().bins.filter((b) => !b._d.archived && !isMixed(b._d)).map((b) => ({ b, w: words(speciesPart(b.summary)) })).filter((x) => x.w.length && x.w.every((w) => ws.has(w)));
    const most = Math.max(0, ...hits.map((x) => x.w.length));
    return hits.filter((x) => x.w.length === most).map((x) => x.b);
  }
  // a sale of animals with no bin: true to save it as General (asked once already), false after asking
  _noBinAsk(what, qty, price) {
    const key = `${what}|${qty}|${price}`;
    if (this._noBinOk === key) { this._noBinOk = null; return true; }
    const live = this._model().bins.filter((b) => !b._d.archived); if (!live.length) return true;
    this._noBinOk = key;
    const sf = this.shadowRoot.getElementById("sfor"), hit = this._binsFromWhat(what);
    if (hit.length === 1 && sf && [...sf.options].some((o) => o.value === hit[0].summary)) {
      sf.value = hit[0].summary; sf.dispatchEvent(new Event("change")); this._noBinOk = null;
      this._refuse(`Bin Picked From What: Tap Save again to sell these from ${hit[0].summary}.`); return false;
    }
    try { sf && sf.focus(); } catch (e) { /* no focus here */ }
    this._refuse(hit.length > 1 ? `Which Bin? What matches ${hit.slice(0, 3).map((b) => b.summary).join(", ")}${hit.length > 3 ? "…" : ""}. Pick one so its count goes down, or tap Save again to keep it as General.` : "Which Bin? Pick the bin they came from so its count goes down, or tap Save again to keep it as General.");
    return false;
  }
  _saleCfg(live) {
    if (this._state.modal !== "sale") { this._state.saleShip = null; this._state.salePre = null; }
    return {
      prefill: (forVal) => this._salePrefill(forVal),
      extraHtml: this._shipHtml(),
      // (Duet E19 #8: with Pro's Postage Paid box beside it, Fees is the platform's cut only, so postage isn't counted twice)
      ...(this._proShip() ? { feeHint: "Platform or auction cut" } : {}),
      hasTrade: true,
      cats: I_SALE_CATS,
      forLabel: "Bin",
      forItems: live.map((b) => [b.summary, b.summary]),
      whatPh: "10ct Starter Cup",
      fees: true,
      // the category of the last sale of that name, else of that bin's last sale, else Isopods for a bin
      catFor: (forVal, what) => this._lastCat(["Sold", "Traded"], "", what) || this._lastCat(["Sold", "Traded"], forVal, "") || (forVal ? "Isopods" : ""),
      whatNames: (forVal) => this._isoNames(forVal),
      platforms: () => this._isoPlatforms(),
      onSubmit: async ({ isTrade, what, qty, price, buyer, cat, forVal, note, date, platform, fee }) => {
        if (qty === 0) { this._refuse("How Many Must Be At Least 1"); return false; }
        // (Seller sim D20: a sale of animals with no bin picked never lowered a count. What names a bin: it is picked and
        // the keeper taps Save again; else they are asked which bin, and a second Save keeps General)
        if (!forVal && isoCat(cat) && !this._noBinAsk(what, qty, price)) return false;
        const d = { event: isTrade ? "Traded" : "Sold", species: forVal || "", cat };
        if (what) d.what = what;
        if (qty != null) d.quantity = qty;
        if (price != null) d.price = price;
        if (buyer) d.buyer = buyer;
        if (note) d.note = note;
        if (platform) d.platform = platform;
        if (fee) d.fee = fee;
        if (date && date !== todayStr()) d.date = date;
        const over = forVal && qty ? this._overCount(forVal, qty) : ""; if (over) { this._refuse(over); return false; }
        const sh = isTrade && !this.shadowRoot.getElementById("sship") ? null : this._shipRead(price);
        if (sh && sh.err) { this._refuse(sh.err.replace(/^⚠️ /, "")); return false; }
        if (!sh) return this._logVia("isopod_log", d, "sale", I_LOG, forVal ? this._countNote(forVal, d.event, qty) : "");
        const cn = forVal ? this._countNote(forVal, d.event, qty) : "";
        this._shipKeep({ carrier: sh.ship.carrier || "", pack: sh.ship.pack || "" });
        const ok = await this._logWith(d, "sale", async (res) => {
          let note;
          try { await this._patchEntry(res.id, { ship: sh.ship }); note = ` · ${this._shipTxt(sh.ship)}`; }
          catch (e) { return { note: ` · ⚠️ Shipping Not Saved: ${e.message || e}${cn}` }; }
          const pk = await this._packOff(sh.ship.pack);
          return { note: `${note}${pk.note || ""}${cn}`, ...(pk.undo ? { undo: pk.undo } : {}) };
        });
        if (ok) this._state.saleShip = null;
        return ok;
      },
    };
  }

  _editBinHtml(b) {
    const d = b._d;
    return `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">Edit ${esc(b.summary)}</div><button class="x" id="close" aria-label="Close">✕</button></div>
      <label>Name<input id="ed_name" maxlength="200" value="${esc(b.summary)}"></label>
      <label>Count<input id="ed_count" value="${esc(countBox(d))}" placeholder="40, 20-30 Or 1.5k"></label>
      <label>Added<input id="ed_added" value="${esc(d.added ?? "")}" placeholder="YYYY-MM-DD"></label>
      <label>Rack Or Shelf<input id="ed_rack" maxlength="40" value="${esc(d.rack ?? "")}" placeholder="Optional: Rack A, Shelf 2"></label>
      <div class="row2"><label>Starter Size<input id="ed_starterSize" inputmode="numeric" value="${esc(d.starterSize ?? "")}" placeholder="Optional"></label><label>What I Paid $<input id="ed_starterPrice" inputmode="decimal" value="${esc(d.starterPrice ?? "")}" placeholder="Optional"></label></div>
      <label>Notes<textarea id="ed_notes" rows="4">${esc(d.notes ?? "")}</textarea></label>
      ${isMixed(d) ? "" : `<label class="chk" style="min-height:48px"><input type="checkbox" id="ed_salestock" ${d.saleStock === true ? "checked" : ""}>Sale Stock (Keep No Breeding Group)</label><div class="muted small">Every animal in this bin is for sale: the Available List keeps none of them back. The line's other bins keep its breeding group.</div>`}
      <div class="row2"><label class="chk"><input type="checkbox" id="ed_q" ${quarOf(d) ? "checked" : ""}>In Quarantine</label><label>Quarantine Days<input id="ed_qdays" inputmode="numeric" value="${esc(d.quarantine && d.quarantine.days ? d.quarantine.days : "")}" placeholder="28"></label></div>${quarBad(d) ? `<div class="muted small">Quarantine was saved since ${esc(quarBad(d).slice(0, 24))}, which isn't a real date, so it is off. Check In Quarantine to start it today.</div>` : ""}
      <label class="chk" style="min-height:48px"><input type="checkbox" id="ed_mixed" ${(this._state.edMixed != null ? this._state.edMixed : isMixed(d)) ? "checked" : ""}>Mixed Bin (Cleanup Crew)</label><div class="muted small">${esc(MIXED_HINT)}</div>
      ${(this._state.edMixed != null ? this._state.edMixed : isMixed(d)) ? "" : `<details class="lineedit" ${LINE_KEYS.some((k) => d[k] != null && String(d[k]).trim() !== "") || d.parent ? "open" : ""} style="margin:10px 0 4px"><summary style="min-height:48px;display:flex;align-items:center;cursor:pointer;font-weight:600">🧬 Line (Optional) · One Line Per Bin</summary>
      <div class="row2"><label>Line<input id="ed_line" maxlength="40" value="${esc(d.line ?? "")}" placeholder="${esc(nameLine(b.summary) || "Line B")}"></label><label>Generation<input id="ed_gen" maxlength="12" value="${esc(d.gen ?? "")}" placeholder="F1"></label></div>
      <div class="row2"><label>From (Breeder Or Shop)<input id="ed_lineFrom" maxlength="60" value="${esc(d.lineFrom ?? "")}" placeholder="Optional"></label><label>Selected For<input id="ed_selFor" maxlength="60" value="${esc(d.selFor ?? "")}" placeholder="High White"></label></div>
      ${d.parent ? `<div class="muted small">Split From ${esc(d.parent)}</div>` : ""}</details>`}
      ${this._sect("Care Schedule", { sub: "Days · Blank = Default · 0 = None" })}
      <div class="row2">${SCHED.map(([k, , word]) => { const v = d.every && d.every[k] != null ? d.every[k] : ""; return `<label>${esc(word)} Every<input id="ev_${k}" inputmode="numeric" value="${esc(v)}" placeholder="${(() => { const n = schedEvery({ ...d, every: {} }, k); return n ? String(n) : "None"; })()}"></label>`; }).join("")}</div>${SCHED.map(([k, , word]) => {
        // (R9: a stored schedule the row reads another way is said under the boxes: "100000 days" is no value, "0.4" is daily)
        const v = d.every && d.every[k] != null ? String(d.every[k]).trim() : "", own = everyOf(d, k), used = schedEvery(d, k);
        if (v === "" || v === String(own)) return "";
        return `<div class="muted small">${esc(word)}: "${esc(v.slice(0, 24))}" ${own == null ? `isn't read, so ${used ? `every ${used} ${used === 1 ? "day" : "days"}` : "no schedule"} (the default) is used` : own === 0 ? "means no schedule" : `is read as every ${own} ${own === 1 ? "day" : "days"}`}.</div>`; }).join("")}
      ${maintOn(maintSet()) ? `<label class="chk" style="min-height:48px"><input type="checkbox" id="ed_mexact" ${d.maintExact === true ? "checked" : ""}>Keep Exact Date</label>${(() => { const rows = SCHED.map(([k, , word]) => { const l = landsOf(d, k), ev = schedEvery(d, k); return l ? `${word}: Every ${ev} Day${ev === 1 ? "" : "s"} · ${l}` : ""; }).filter(Boolean); return rows.length ? `<div class="muted small" id="ed_lands">${rows.map(esc).join("<br>")}</div>` : ""; })()}` : ""}
      ${this._ig() ? this._ig().editHtml(this, b) : ""}
      <div class="row2" style="margin-top:12px"><button class="primary alt" id="edcancel">Cancel</button><button class="primary" id="edsave" ${this._state.busy === "bin" ? "disabled" : ""}>Save</button></div>
    </div></div>`;
  }
  async _saveBin(b) {
    const r = this.shadowRoot, s = this._state;
    if (s.busy === "bin") return; // a second tap while the first save runs
    const g = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
    // a box left as it was drawn keeps what was stored exactly (R6: " 40 ", "dairy cow", "Rubber  Ducky", notes with outer
    // spaces, a name over 200 characters): only a box the keeper changed is read, trimmed
    const untouched = (id, was) => { const el = r.getElementById(id); return !el || el.value === el.defaultValue || el.value === String(was ?? ""); };
    const box = (id, was) => (untouched(id, was) ? String(was ?? "") : g(id));
    // the bin as it was when Edit opened: only what was changed in the form is saved, onto the bin as it is now, so a
    // sale or count logged meanwhile (voice, another phone) is never written back over
    const base = s.edBase && s.edBase.uid === b.uid ? parse(s.edBase.desc) : b._d;
    const cur = parse((this._items(I_BINS).find((x) => x.uid === b.uid) || {}).description);
    // Mixed Bin (Cleanup Crew): on any time (its Line and Generation go); off only while one kind came in
    const mixEl = r.getElementById("ed_mixed"), mixOn = mixEl ? mixEl.checked : isMixed(base), mixCh = mixOn !== isMixed(base);
    // Sale Stock (the Available List keeps none of this bin back; isosell.js readyFor)
    const ssEl = r.getElementById("ed_salestock"), ssOn = ssEl ? ssEl.checked && !mixOn : base.saleStock === true && !mixOn, ssCh = ssOn !== (base.saleStock === true);
    const keys = ["count", "added", "rack", "notes", "starterSize", "starterPrice", ...(mixOn ? [] : LINE_KEYS)];
    const shown = (d, k) => (k === "count" ? countBox(d) : d[k] ?? "");
    const fields = Object.fromEntries(keys.map((k) => [k, r.getElementById(`ed_${k}`) ? box(`ed_${k}`, shown(base, k)) : String(base[k] ?? "")]));
    const typedName = untouched("ed_name", b.summary) ? b.summary : String(g("ed_name") || b.summary), newName = typedName === b.summary ? b.summary : titleName(typedName.slice(0, 200)), renamed = newName !== b.summary;
    // the care schedule (days; blank = the default; 0 = none)
    const every = { ...((cur.every && typeof cur.every === "object") ? cur.every : {}) }, evBase = (base.every && typeof base.every === "object") ? base.every : {};
    let evCh = false;
    // Keep Exact Date (shown while Maintenance Days are on): this bin's due dates don't move
    const mxEl = r.getElementById("ed_mexact"), mxCh = !!mxEl && mxEl.checked !== (base.maintExact === true);
    // quarantine: on from today (or the day it was turned on), for its days (28 when blank)
    // (one reader, quarOf: a since of "Dec 20" is on; Quarantine Days typed with the box unticked is refused, never dropped)
    const qWasDays = String((base.quarantine && typeof base.quarantine === "object" && base.quarantine.days) || "");
    const qEl = r.getElementById("ed_q"), qWas = !!quarOf(base), qOn = !!(qEl && qEl.checked), qDaysT = box("ed_qdays", qWasDays);
    if (qEl && !qOn && !qWas && qDaysT !== "" && qDaysT !== qWasDays) { this._refuse("Check In Quarantine To Use Quarantine Days"); return; }
    let qCh = false, qNext = cur.quarantine;
    if (qEl && (qOn !== qWas || (qOn && qDaysT !== qWasDays))) {
      if (qOn) {
        const x = readNum(qDaysT, "days1", "Quarantine Days"); if (x.err) { this._toast(x.err); return; }
        qNext = { since: quarOf(cur) ? cur.quarantine.since : todayStr(), days: x.v || 28 };
      } else qNext = null;
      qCh = true;
    }
    for (const [k, , word] of SCHED) {
      const t = g(`ev_${k}`), was = evBase[k] != null ? String(evBase[k]) : "";
      if (t === was) continue;
      if (t === "") { delete every[k]; evCh = true; continue; }
      const x = readNum(t, "days", `${word} Every`); if (x.err) { this._toast(x.err); return; }
      every[k] = x.v; evCh = true;
    }
    if (renamed && binNameErr(newName)) { this._refuse(binNameErr(newName)); return; }
    if (renamed && !mixOn && twoNames(newName)) { this._refuse(NAME_ONE_LINE); return; }
    if (mixCh && !mixOn) {
      const all = mixedKinds(b.summary, (await this._fresh(I_LOG)) || this._items(I_LOG), this._items(I_BINS)), kinds = all.filter((k) => !k.startsWith("* "));
      if (all.length > 1) { this._refuse(`⚠️ Mixed Bin Stays On: ${b.summary} took in more than one kind${kinds.length ? ` (${kinds.map(titleName).join(", ")})` : ", from a Mixed Bin"}, so it can't become a pure bin.`); return; }
      if (twoNames(newName)) { this._refuse(NAME_ONE_LINE); return; }
    }
    if (renamed && this._items(I_BINS).some((x) => x.uid !== b.uid && String(x.summary || "").toLowerCase() === newName.toLowerCase())) { this._refuse(`There Is Already A Bin Named ${newName}`); return; }
    // the care targets (the app's species guide fills them; Edit can change them)
    const gt = this._ig() ? this._ig().editRead(this, base) : { changed: false };
    if (gt.err) { this._refuse(gt.err); return; }
    const ch = this._diff(Object.fromEntries(keys.map((k) => [k, shown(base, k)])), fields);
    if (!Object.keys(ch).length && !renamed && !evCh && !qCh && !mxCh && !mixCh && !ssCh && !gt.changed) { this._toast("No Changes"); s.editing = null; s.edBase = null; this._render(); return; }
    const moved = Object.keys(ch).filter((k) => String(shown(cur, k)) !== String(shown(base, k)));
    if (moved.length) { this._toast(`⚠️ This Bin Changed While You Were Editing (${moved.map((k) => ({ count: "Count", added: "Added", rack: "Rack Or Shelf", notes: "Notes", starterSize: "Starter Size", starterPrice: "What I Paid", line: "Line", lineFrom: "From", gen: "Generation", selFor: "Selected For" }[k])).join(", ")}). Close And Reopen Edit.`); return; }
    for (const [k, kind, label] of [["starterSize", "count", "Starter Size"], ["starterPrice", "money", "What I Paid"]]) {
      if (!(k in ch) || ch[k] === "") continue;
      const x = readNum(ch[k], kind, label); if (x.err) { this._toast(x.err); return; }
      ch[k] = x.v;
    }
    // Keep Lines Pure: a bin holds one line ("Line B x Line C" is two)
    if (("line" in ch && twoLines(ch.line)) || ("gen" in ch && twoLines(ch.gen))) { this._refuse(ONE_LINE); return; }
    if (ch.line) ch.line = titleName(ch.line);
    if (ch.gen) ch.gen = /^f\d+$/i.test(ch.gen) ? ch.gen.toUpperCase() : ch.gen;
    // (E5: a rename that makes the bin another line or morph, "Dairy Cow (Line C)" → "Dairy Cow (Line A) #9", moves its
    // animals into that line for selling and splits: it is said first, and a second Save does it)
    if (renamed && !mixOn) {
      const lnWas = String(base.line || nameLine(b.summary) || "").trim(), lnNow = String(("line" in ch ? ch.line : base.line) || nameLine(newName) || "").trim();
      const lineMove = !!lnWas && lineKey(lnWas) !== lineKey(lnNow), sp = spWords(b.summary).length && spWords(newName).length ? morphDiff(spWords(b.summary), spWords(newName), guideWords(base)) : [];
      const say = lineMove ? (lnNow ? `This makes ${b.summary} part of ${titleName(lnNow)}: its animals will be sold and split as ${titleName(lnNow)}.` : `This takes ${b.summary} out of ${titleName(lnWas)}: its animals will no longer be sold or split as ${titleName(lnWas)}.`)
        : sp.length ? `This makes ${b.summary} ${speciesPart(newName)}: its animals will be sold and split as ${speciesPart(newName)}.` : "";
      // one named line into another ("Line C" → "Line A") is refused outright: lines never mix (Stephen, Dec 31 2026); a
      // name with no line ("Dairy Cow #9") is still said first and done on a second Save
      if (lineMove && lnNow) { this._refuse(`Lines Never Mix: ${b.summary} Is ${titleName(lnWas)} And Can't Become ${titleName(lnNow)}`); return; }
      const okKey = `${b.uid}\u0001${newName}\u0001${lnNow}`;
      // (asked again after Edit is closed and opened: the second Save is the same edit's)
      if (say && !(this._renameOk && this._renameOk.k === okKey && this._renameOk.ed === s.edBase)) { this._renameOk = { k: okKey, ed: s.edBase }; this._refuse(`Another Line Or Morph? ${say} Tap Save again to rename it.`); return; }
    }
    // (Stephen, Jan 1 2027: only the Line box changed, "Line C" → "Line A", no rename: a typo fix is allowed when no other
    // bin of that morph, active or archived, already carries the new label; joining a line that exists is refused, lines
    // never mix)
    if (!renamed && !mixOn && "line" in ch && ch.line) {
      const lnWas = String(base.line || nameLine(b.summary) || "").trim(), lnNow = String(ch.line).trim();
      if (lnWas && lineKey(lnWas) !== lineKey(lnNow)) {
        const me = binKey(b.summary, { ...base, line: lnNow });
        const hit = this._items(I_BINS).find((x) => x.uid !== b.uid && !isMixed(parse(x.description)) && sameLine(me, binKey(x.summary, parse(x.description))));
        if (hit) { this._refuse(`Lines Never Mix: ${b.summary} Is ${titleName(lnWas)} And Can't Join ${titleName(lnNow)} (${hit.summary})`); return; }
      }
    }
    this._renameOk = null;
    // Added: a date (as the date box gives it), or the older "Dec 7" style already on a bin
    if (ch.added && !iAddedIso(ch.added)) { this._refuse("Added Must Be A Date Like 2026-12-07"); return; }
    if (ch.added && /^\d{4}-/.test(ch.added) && !this._okDate(ch.added, { label: "Added Date" })) return;
    // a new count is logged as a Count Update (so the log explains the number); a cleared count is just removed
    let logCount = null;
    if (ch.count != null && ch.count !== "") {
      if (badComma(ch.count)) { this._refuse("Count: Use A Period For Decimals (3.5)"); return; }
      const c = countParse(ch.count);
      // the log form's rule: a number, a range or 1.5k (a count with no number can't be counted by)
      const spring = base.kind === "springtail";
      if (c.n == null && !(spring && cultureWords(ch.count))) { this._refuse(spring ? CULT_COUNT : "Count Must Be A Number, A Range Like 20-30, Or 1.5k"); return; }
      if (c.n != null && c.n > 100000) { this._refuse("Count Must Be 0 To 100,000"); return; }
      if (c.n == null) ch.count = titleName(ch.count);
      logCount = c.n != null && !c.text ? c.n : ch.count;
      delete ch.count;
    }
    const next = { ...cur };
    if (!next.id) next.id = binId(b.summary);
    if (evCh) { if (Object.keys(every).length) next.every = every; else delete next.every; }
    if (qCh) { if (qNext) next.quarantine = qNext; else delete next.quarantine; }
    if (mxCh) { if (mxEl.checked) next.maintExact = true; else delete next.maintExact; }
    if (mixCh) { if (mixOn) { next.mixed = true; delete next.line; delete next.gen; } else delete next.mixed; }
    if (gt.changed) { if (gt.tgt) next.tgt = gt.tgt; else delete next.tgt; }
    if (ssCh) { if (ssOn) next.saleStock = true; else delete next.saleStock; }
    for (const [k, v] of Object.entries(ch)) {
      if (v === "") { delete next[k]; if (k === "count") { delete next.countNote; delete next.countBase; } }
      else next[k] = v;
    }
    s.busy = "bin";
    let msg = "";
    try {
      const own = Object.keys(ch).length || renamed || evCh || qCh || mxCh || mixCh || ssCh || gt.changed ? { entity_id: I_BINS, item: b.uid, description: JSON.stringify(this._stamp(I_BINS, next)), ...(renamed ? { rename: newName } : {}) } : null;
      // (a rename takes the bin's log with it: in the app the bin and all of its log are ONE save, E11 #1)
      if (renamed) { msg += await this._renameLog(b.summary, newName, own); s.open = newName; }
      else if (own) await this._hass.callService("todo", "update_item", own);
      if (logCount != null) {
        const was = countText(cur);
        const res = await this._script("isopod_log", { species: newName, event: "Count Update", quantity: logCount, note: was ? `Changed in Edit Bin (was ${was})` : "Set in Edit Bin" });
        msg += res.ok ? ` · Count Logged${this._countNote(newName, "Count Update", logCount)}` : ` · ⚠️ Count Not Saved: ${res.error || "unknown error"}`;
        if (!res.ok && !Object.keys(ch).length && !renamed) { this._toast(`⚠️ Count Not Saved: ${res.error || "unknown error"}`); return; }
      }
      this._toast(`✅ Saved: ${newName}${mixCh ? (mixOn ? " · Mixed Bin On" : " · Mixed Bin Off") : ""}${ssCh ? (ssOn ? " · Sale Stock On" : " · Sale Stock Off") : ""}${msg}`);
      s.editing = null; s.edBase = null; s.edMixed = null;
    } catch (e) {
      this._toast(`⚠️ Not Saved: ${e.message || e}`);
    } finally { s.busy = null; this._render(); }
  }

  // several items' edits [{entity_id, item, rename?, description?}]: in the app ONE journalled save (todo.batch: all of
  // them or none, and it throws when none were saved); on Home Assistant one update_item each, as before (stop: the first
  // that fails throws; otherwise it is counted in bad) → {n, bad}
  _canBatch() { const h = this._hass; return !!(h && h.local && h.services && h.services.todo && h.services.todo.batch); }
  async _updateMany(changes, opts = {}) {
    if (!changes.length) return { n: 0, bad: 0 };
    // (opts.rename {from, to}: the app also moves that bin's claims, holds and Waitlist wants in the same save: moved)
    if (this._canBatch()) { const r = await this._hass.callService("todo", "batch", { changes, ...(opts.rename ? { rename: opts.rename } : {}) }); return { n: changes.length, bad: 0, moved: (r && r.moved) || 0 }; }
    let n = 0, bad = 0;
    for (const c of changes) {
      try { await this._hass.callService("todo", "update_item", c); n++; } catch (e) { if (opts.stop) throw e; bad++; }
    }
    return { n, bad };
  }
  // a renamed bin takes its log along: its entries (species, fx, the line's text), the weekly records and the old lines.
  // own: the bin's own edit (its new name). In the app the bin, its log and the bins split from it are ONE save, so an app
  // closed part-way leaves it under its old name with all of its history, or renamed with all of it (E11 #1: it was a whole
  // save of the log per entry, minutes for a big bin). On Home Assistant the bin is saved first, then each entry.
  async _renameLog(from, to, own) {
    const batch = this._canBatch();
    if (own && !batch) await this._hass.callService("todo", "update_item", own);
    const items = (await this._fresh(I_LOG)) || this._items(I_LOG);
    const swap = (t) => String(t || "").split(` · ${from} · `).join(` · ${to} · `).replace(new RegExp(` · ${from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`), ` · ${to}`);
    let n = 0, bad = 0;
    const logCh = [], binCh = [];
    for (const it of items) {
      const d = parse(it.description);
      let nd = null, sum = it.summary;
      if (d.type === "event" && d.species === from) { nd = { ...d, species: to }; if (nd.fx && nd.fx.bin === from) nd.fx = { ...nd.fx, bin: to }; sum = swap(it.summary); }
      else if (d.type === "week" && [d.done, d.missed].some((a) => Array.isArray(a) && a.includes(from))) nd = { ...d, done: (d.done || []).map((x) => (x === from ? to : x)), missed: (d.missed || []).map((x) => (x === from ? to : x)) };
      else if (!d.type && swap(it.summary) !== it.summary) sum = swap(it.summary);
      if (!nd && sum === it.summary) continue;
      logCh.push({ entity_id: I_LOG, item: it.uid, ...(sum !== it.summary ? { rename: sum } : {}), ...(nd ? { description: JSON.stringify(this._stamp(I_LOG, nd)) } : {}) });
    }
    if (!batch) { const r = await this._updateMany(logCh); n += r.n; bad += r.bad; }
    // the bins split from it point at the new name (a new bin given the old name later isn't their parent)
    const bins = (await this._fresh(I_BINS)) || this._items(I_BINS);
    for (const c of bins) {
      const ownBin = batch && own && c.uid === own.item;
      const cd = ownBin ? parse(own.description) : parse(c.description); if (cd.parent !== from) continue;
      const desc = JSON.stringify(this._stamp(I_BINS, { ...cd, parent: to }));
      if (ownBin) own = { ...own, description: desc }; else binCh.push({ entity_id: I_BINS, item: c.uid, description: desc });
    }
    let moved = 0;
    if (batch) { const r = await this._updateMany([...(own ? [own] : []), ...logCh, ...binCh], { rename: { from, to } }); n = logCh.length; moved = r.moved || 0; }
    else { const r = await this._updateMany(binCh); bad += r.bad; }
    return ` · Renamed From ${from}${n ? ` · ${n} Log Entr${n === 1 ? "y" : "ies"} Moved` : ""}${moved > 0 ? ` · Claims And Waitlist Moved Too (${moved})` : ""}${moved < 0 ? " · ⚠️ Claims And Waitlist Not Moved: Check Claims And Holds" : ""}${bad ? ` · ⚠️ ${bad} Not Moved` : ""}`;
  }
  async _archiveBin(b) {
    const s = this._state, d = b._d;
    if (!d.archived && s.confirmArch !== b.summary) {
      s.confirmArch = b.summary; this._render();
      this._armFor("arch", () => s.confirmArch === b.summary, () => { s.confirmArch = null; const x = this.shadowRoot.getElementById("archbtn"); if (x) x.textContent = "🗄️ Archive"; });
      return;
    }
    if (!d.archived && this._armFresh("arch")) return; // the second half of a double tap is not the confirm
    s.confirmArch = null;
    const nextArchived = !d.archived;
    const next = { ...d, archived: nextArchived };
    // archiving checks the bin off (so it isn't counted as due); unarchiving puts back what its last tending says
    const status = nextArchived ? "completed" : (careIso(d.last_care) >= this._weekStart() ? "completed" : "needs_action");
    if (!next.id) next.id = binId(b.summary);
    try {
      await this._hass.callService("todo", "update_item", { entity_id: I_BINS, item: b.uid, description: JSON.stringify(this._stamp(I_BINS, next)), status });
      // Undo puts the bin back as it was (archived or not, and its tended check)
      const back = { ...d, id: next.id }, was = b.status;
      this._toastAct(`✅ ${nextArchived ? "Archived" : "Unarchived"} ${b.summary}`, async () => {
        try {
          // only the archived flag goes back: anything logged on the bin meanwhile stays
          const nowD = parse((this._items(I_BINS).find((x) => x.uid === b.uid) || {}).description);
          const undo = Object.keys(nowD).length ? { ...nowD, id: nowD.id || back.id } : back;
          if (d.archived) undo.archived = d.archived; else delete undo.archived;
          await this._hass.callService("todo", "update_item", { entity_id: I_BINS, item: b.uid, description: JSON.stringify(this._stamp(I_BINS, undo)), status: was });
          this._toast(`↩️ Undone: ${b.summary} ${nextArchived ? "Unarchived" : "Archived"} Again`);
        } catch (e) { this._toast(`⚠️ Couldn't Undo: ${e.message || e}`); }
      });
      s.open = null;
    } catch (e) {
      this._toast(`⚠️ Not Saved: ${e.message || e}`);
    }
    this._render();
  }

  // a toast with an Undo button that runs fn
  _toastAct(message, fn) {
    const gen = this._undoGen || 0;
    const act = () => (gen === (this._undoGen || 0) ? fn() : this._toast("⚠️ That Undo Is Out Of Date: The Data Was Replaced. Nothing Changed."));
    this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message, duration: 20000, action: { text: "Undo", action: act } }, bubbles: true, composed: true }));
  }
  // a springtail culture: its own bin kind (no mancae, no protein / calcium schedule, "Not Counted" until counted) with a
  // built-in care card (the isopod research doesn't fit it), added straight to the list and logged as Added
  async _addCulture(species, data, price, size) {
    const s = this._state;
    if (s.adding) return false;
    s.adding = true; this._render();
    const d = { id: binId(species), kind: "springtail", added: todayStr(), care: { ...SPRING_CARE } }, warn = [];
    if (data.count) d.count = data.count;
    // a culture picked in the guide (Add This Culture, or a name that is one) keeps its link and that species' care
    const g = this._ig() ? this._ig().addData(this, species) : {};
    if (g.guide) Object.assign(d, { guide: g.guide, ...(g.tgt ? { tgt: g.tgt } : {}), ...(g.care ? { care: g.care } : {}) });
    if (size) d.starterSize = size;
    if (price > 0) d.starterPrice = price;
    try {
      await this._hass.callService("todo", "add_item", { entity_id: I_BINS, item: species, description: JSON.stringify(this._stamp(I_BINS, d)) });
      try { await this._hass.callService("todo", "add_item", { entity_id: I_LOG, item: `${prettyShort(todayStr())} · ${species} · Added`, description: JSON.stringify(this._stamp(I_LOG, { type: "event", id: `iso-${Date.now()}`, date: todayStr(), sortKey: Date.now(), species, event: "Note", note: "Springtail culture added" })) }); } catch (e) { warn.push("Its Added Line Wasn't Logged"); }
      if (price > 0) { const pr = await this._script("isopod_log", { species, event: "Bought", what: "Starter Culture", price, cat: "Isopods", no_count: true, ...(size ? { quantity: size } : {}) }); if (!pr.ok) warn.push(`Its Price Isn't In Money (${pr.error}): Log It As A Purchase`); }
      if (s.modal === "add") s.modal = null; this._edKey = null;
      this._toastAct(`${warn.length ? "⚠️" : "✅"} Added ${species} (Springtails)${warn.map((w) => ` · ${w}`).join("")}`, () => this._undoAdd(species));
      return true;
    } catch (e) { this._toast(`⚠️ Not Added: ${e.message || e}`); return false; }
    finally { s.adding = false; this._render(); }
  }

  // ---------- export: CSV of bins, log, money and a full backup (every isopod list and the page settings) ----------
  _exportData(kind) {
    const m = this._model(), day = todayStr();
    // (importfix: the same headings Leaflitter's Import From A Spreadsheet reads, lineage, rack, species and schedules included,
    // so an export imports back as it was: test5980)
    if (kind === "bins") return { name: `isopods-bins-${day}.csv`, csv: true, text: toCsv([["Name", "Kind", "Count", "Count As Typed", "Species", "Rack Or Shelf", "Line", "Generation", "From", "Selected For", "Split From", "Added", "Last Misted", "Protein", "Calcium", "Mancae Seen", "Top-Up", "Problem", "Quarantine Since", "Quarantine Days", "Archived", "Starter Size", "Starter Price", "Misting Every (Days)", "Protein Every (Days)", "Calcium Every (Days)", "Top-Up Every (Days)", "Notes"],
      ...m.bins.map((b) => { const d = b._d, c = binCount(d), q = d.quarantine && typeof d.quarantine === "object" ? d.quarantine : null, ev = (k) => (d.every && d.every[k] != null && d.every[k] !== "" ? d.every[k] : "");
        return [b.summary, d.kind === "springtail" ? "Springtails" : isMixed(d) ? "Mixed Bin" : "Isopods", c.n, c.text, this._speciesOut(d), d.rack || "", d.line || "", d.gen || "", d.lineFrom || "", d.selFor || "", d.parent || "", iAddedIso(d.added) || d.added || "", careIso(d.last_care) || d.last_care || "", careIso(d.protein) || d.protein || "", careIso(d.calcium) || d.calcium || "", careIso(d.mancae) || d.mancae || "", careIso(d.topup) || d.topup || "", d.problem || "", (q && q.since) || "", (q && q.since && q.days) || "", d.archived ? "Yes" : "", d.starterSize ?? "", d.starterPrice ?? "", ev("mist"), ev("protein"), ev("calcium"), ev("topup"), d.notes || ""]; })]) };
    if (kind === "log") return { name: `isopods-log-${day}.csv`, csv: true, text: toCsv([["Date", "Bin", "Event", "How Many", "Price", "What", "Category", "Buyer", "From", "Platform", "Fees", "Note", "Line"],
      ...m.parsed.filter((p) => p.kind !== "week").sort((x, y) => (x.sortKey || 0) - (y.sortKey || 0)).map((p) => { const d = p.item._d || {}; return p.kind === "event" ? [p.date, p.species || "General", p.event, d.qty ?? "", d.price ?? "", d.what || "", d.cat || "", d.buyer || "", d.seller || "", d.platform || "", d.fee ?? "", d.note || "", p.item.summary || ""] : [p.date || "", p.species || "", p.event || "", p.qty || "", p.price || "", "", "", p.buyer || "", "", "", "", p.note || "", p.item.summary || ""]; })]) };
    if (kind === "money") {
      const rows = [...m.money.sales.map((e) => ({ e, k: e.isTrade ? "Trade" : "Sale" })), ...m.money.spends.map((e) => ({ e, k: e.refund ? "Refund" : "Purchase" })), ...m.money.unpriced.map((e) => ({ e, k: e.sale ? "Sale" : "Purchase" }))].sort((x, y) => (x.e.sortKey || 0) - (y.e.sortKey || 0));
      const st = (e) => ({ open: "On Order", arrived: "Arrived", cancelled: "Cancelled" }[((e.item && e.item._d) || {}).order] || "");
      return { name: `isopods-money-${day}.csv`, csv: true, text: toCsv([["Date", "Kind", "Bin", "What", "How Many", "Amount", "Fees", "Category", "Buyer / From", "Platform", "Status", "Note", "Shipping Charged", "Postage Paid", "Carrier", "Tracking"],
        // (money to the cent: 14.62, never 14.620000000000001; a refund is its own dated row, Kind Refund)
        ...rows.map(({ e, k }) => [e.date || "", k, e.noTank ? "General" : e.entity, e.what || "", e.qty || "", e.noPrice ? "" : cents(e.price), e.fee ? cents(e.fee) : "", e.cat || "", k === "Purchase" ? e.seller || "" : e.buyer || "", e.platform || "", st(e), ((e.item && e.item._d) || {}).note || "", ...(() => { const sh = (k === "Sale" || k === "Trade") && e.item && e.item._d && e.item._d.ship && typeof e.item._d.ship === "object" ? e.item._d.ship : {}; return [e.shipIn ? cents(e.shipIn) : "", e.postage ? cents(e.postage) : "", sh.carrier || "", sh.track || ""]; })()])]) };
    }
    const list = (eid) => this._items(eid).map((x) => ({ summary: x.summary, status: x.status, data: parse(x.description) }));
    return { name: `isopods-backup-${day}.json`, csv: false, text: JSON.stringify({ format: "isopod-backup", v: 1, made: new Date().toISOString(), lists: { bins: list(I_BINS), log: list(I_LOG), supplies: list(I_SUP), deleted: list(I_DEL), notes: list(I_NOTES) } }, null, 1) };
  }
  _exportHtml() {
    const m = this._model(), n = { bins: m.bins.length, log: m.parsed.filter((p) => p.kind !== "week").length, money: m.money.sales.length + m.money.spends.length + m.money.unpriced.length };
    const row = (k, t) => `<div class="kv exrow"><span>${esc(t)}</span><span><button class="link small" data-exdl="${k}" aria-label="Download ${esc(t)}">⬇️ Download</button> <button class="link small" data-excopy="${k}" aria-label="Copy ${esc(t)}">📋 Copy</button></span></div>`;
    return `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">⬇️ Export</div><button class="x" id="close" aria-label="Close">✕</button></div>
      ${row("bins", `Bins (${n.bins}) · CSV`)}${row("log", `Log (${n.log}) · CSV`)}${row("money", `Money (${n.money}) · CSV`)}${row("backup", "Full Backup · JSON")}
      <div class="muted small">The backup holds every isopod list and the page settings.</div></div></div>`;
  }
  _exDownload(k) {
    const x = this._exportData(k);
    try {
      const blob = new Blob([x.csv ? BOM + x.text : x.text], { type: x.csv ? "text/csv;charset=utf-8" : "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = x.name; a.style.display = "none";
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      this._toast(`✅ Downloaded ${x.name}`);
    } catch (e) { this._toast(`⚠️ Couldn't Download: ${e.message || e}`); }
  }
  async _exCopy(k) {
    const x = this._exportData(k);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(x.text);
      else { const t = document.createElement("textarea"); t.value = x.text; document.body.appendChild(t); t.select(); const ok = document.execCommand && document.execCommand("copy"); t.remove(); if (!ok) throw new Error("this browser won't copy"); }
      this._toast(`✅ Copied ${x.name.replace(/\.(csv|json)$/, "")}`);
    } catch (e) { this._toast(`⚠️ Couldn't Copy: ${e.message || e}`); }
  }

  // ---------- supplies (todo.isopod_supplies: summary = name; {id, qty, unit, low, expires, note, updated}) ----------
  _supplies() { return this._items(I_SUP).filter((x) => x && x.summary).map((x) => ({ ...x, _d: parse(x.description) })).sort((a, b) => String(a.summary).localeCompare(String(b.summary))); }
  // On Hand as a number: a number, or older / HA-chat text that plainly is one ("2 bags" → 2, unit "bags"); else n is null
  _supQty(d) {
    const v = d && d.qty;
    if (typeof v === "number") return { n: isFinite(v) ? v : null, unit: "" };
    const m = String(v == null ? "" : v).trim().match(/^(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)\s*([A-Za-z][A-Za-z .]*)?$/);
    return m ? { n: +m[1].replace(/,/g, ""), unit: (m[2] || "").trim() } : { n: null, unit: "" };
  }
  // what the row shows: the number and its unit, or the text as typed when it isn't one
  _supQtyTxt(d) { if (d.qty === "" || d.qty == null) return ""; const q = this._supQty(d); return q.n == null ? String(d.qty) : `${fmtCount(q.n)}${d.unit || q.unit ? ` ${unitFor(q.n, d.unit || q.unit)}` : ""}`; }
  _supLow(x) { const q = this._supQty(x._d).n, lo = this._supQty({ qty: x._d.low }).n; return q != null && (q <= 0 || (lo != null && q <= lo)); }
  _supExp(x) { const e = x._d.expires; return realDate(e) && daysBetween(todayStr(), e) <= 30; }
  _supplyState() { const l = this._supplies(); return { n: l.length, low: l.filter((x) => this._supLow(x)).length, exp: l.filter((x) => this._supExp(x)).length }; }
  _suppliesHtml() {
    const l = this._supplies();
    if (!l.length && !this._state.supShow) return "";
    const rows = l.map((x) => {
      const d = x._d, low = this._supLow(x), exp = this._supExp(x), q = this._supQtyTxt(d) || "—";
      const bits = [low ? `<span class="badge warn">Low</span>` : "", exp ? `<span class="badge warn">${daysBetween(todayStr(), d.expires) < 0 ? "Expired" : `Expires ${esc(prettyIn(d.expires))}`}</span>` : "", this._supPrepTxt(d) ? `<small class="muted">${esc(this._supPrepTxt(d))}</small>` : ""].filter(Boolean).join(" ");
      return `<div class="kv sup suprow"><span><b>${esc(x.summary)}</b> ${bits}</span><span>${esc(q)} <button class="link small" data-supused="${esc(x.uid)}" aria-label="Used One: ${esc(x.summary)}">− Used</button> <button class="link small" data-supbought="${esc(x.uid)}" aria-label="Bought One: ${esc(x.summary)}">+ Bought</button> <button class="del" data-supedit="${esc(x.uid)}" aria-label="Edit ${esc(x.summary)}">✏️</button></span></div>`;
    }).join("");
    const shop = l.some((x) => this._supLow(x) || this._supExp(x)) ? `<button class="link small" id="supshop">🛒 Copy Shopping List</button> ` : "";
    return `${this._sect("Supplies", { major: true, right: `${shop}<button class="link small" id="supadd">➕ Supply</button>` })}${rows || `<div class="muted">No Supplies Yet</div>`}`;
  }
  // a batch's "Baked Dec 20" (Supplies: Prepared date and how)
  _supPrepTxt(d) { if (!d || !realDate(d.prepared)) return ""; const how = { baked: "Baked", frozen: "Frozen", bought: "Bought Ready" }[d.prep] || "Prepared"; return `${how} ${prettyShort(d.prepared)}`; }
  // Supplies → 🛒 Copy Shopping List: the low and expiring supplies as plain text
  _supShopText() {
    const l = this._supplies().filter((x) => this._supLow(x) || this._supExp(x));
    const line = (x) => { const d = x._d, q = this._supQtyTxt(d); const why = this._supExp(x) ? (daysBetween(todayStr(), d.expires) < 0 ? "Expired" : `Expires ${prettyShort(d.expires)}`) : q ? `${q} Left` : "Out"; return `☐ ${x.summary} (${why})`; };
    return l.length ? `🛒 Shopping List · ${prettyShort(todayStr())}\n${l.map(line).join("\n")}` : "";
  }
  async _supShop() {
    const t = this._supShopText();
    if (!t) { this._toast("✅ Nothing Is Low: No Shopping List Needed"); return; }
    const n = t.split("\n").length - 1;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(t);
      else { const x = document.createElement("textarea"); x.value = t; document.body.appendChild(x); x.select(); const ok = document.execCommand && document.execCommand("copy"); x.remove(); if (!ok) throw new Error("this browser won't copy"); }
      this._toast(`✅ Copied A Shopping List Of ${n} ${n === 1 ? "Supply" : "Supplies"}`);
    } catch (e) { this._toast(`⚠️ Couldn't Copy: ${e.message || e}`); }
  }
  _supplyModalHtml(x) {
    const d = (x && x._d) || {}, s = this._state;
    return `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">${x ? `Edit ${esc(x.summary)}` : "Add A Supply"}</div><button class="x" id="close" aria-label="Close">✕</button></div>
      <label>Name<input id="su_name" value="${esc(x ? x.summary : "")}" placeholder="Leaf Litter"></label>
      <div class="row2"><label>On Hand<input id="su_qty" inputmode="decimal" value="${esc(d.qty ?? "")}" placeholder="2"></label><label>Unit<input id="su_unit" value="${esc(d.unit ?? "")}" placeholder="Bags"></label></div>
      <div class="row2"><label>Low At<input id="su_low" inputmode="decimal" value="${esc(d.low ?? "")}" placeholder="1"></label><label>Expires${d.expires && !realDate(d.expires) ? `<input id="su_exp" value="${esc(d.expires)}" placeholder="YYYY-MM-DD">` : `<input id="su_exp" type="date" value="${esc(d.expires ?? "")}">`}</label></div>
      <div class="row2"><label>Prepared (Optional)${d.prepared && !realDate(d.prepared) ? `<input id="su_prep" value="${esc(d.prepared)}" placeholder="YYYY-MM-DD">` : `<input id="su_prep" type="date" value="${esc(d.prepared ?? "")}">`}</label><label>How<select id="su_how"><option value="">—</option>${[["baked", "Baked"], ["frozen", "Frozen"], ["bought", "Bought Ready"]].map(([v, t]) => `<option value="${v}" ${d.prep === v ? "selected" : ""}>${t}</option>`).join("")}${d.prep != null && d.prep !== "" && !["baked", "frozen", "bought"].includes(d.prep) ? `<option value="${esc(d.prep)}" selected>${esc(titleName(String(d.prep)))} (As Saved)</option>` : ""}</select></label></div>
      <label>Note<input id="su_note" value="${esc(d.note ?? "")}"></label>
      <div class="row2" style="margin-top:12px"><button class="primary alt" id="sucancel">Cancel</button><button class="primary" id="susave">Save</button></div>
      ${x ? `<button class="link danger" id="sudel">${s.confirmSupDel === x.uid ? "Tap Again To Delete" : "🗑️ Delete"}</button>` : ""}</div></div>`;
  }
  async _saveSupply(x) {
    const r = this.shadowRoot, s = this._state, g = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
    // a box left as it was drawn keeps what was stored exactly (R6: "leaf litter", a How "Baked" the select doesn't list, a
    // Note with outer spaces), and a save that changes nothing says "No Changes" and writes nothing (no new edit time that
    // could win a sync over a real edit on another phone)
    const was0 = (x && s.supBase && s.supBase.uid === x.uid) ? s.supBase.d : (x ? x._d : {});
    const untouched = (id, v) => { const el = r.getElementById(id); return !!x && !!el && (el.value === el.defaultValue || el.value === String(v ?? "")); };
    const name = x && untouched("su_name", x.summary) ? x.summary : titleName(g("su_name"));
    if (!name) { this._refuse("Type The Supply's Name"); return; }
    if (this._supplies().some((y) => (!x || y.uid !== x.uid) && y.summary.toLowerCase() === name.toLowerCase())) { this._refuse(`${name} Is Already A Supply`); return; }
    // a box left as it was shown keeps what was saved ("2 bags", "Jan 2027" from older data or the HA chat)
    const asWas = (id, k) => x && was0[k] != null && was0[k] !== "" && (untouched(id, was0[k]) || g(id) === String(was0[k]).trim());
    const q = asWas("su_qty", "qty") ? { v: was0.qty } : readNum(g("su_qty"), "amount", "On Hand"); if (q.err) { this._toast(q.err); return; }
    const lo = asWas("su_low", "low") ? { v: was0.low } : readNum(g("su_low"), "amount", "Low At"); if (lo.err) { this._toast(lo.err); return; }
    if (!asWas("su_exp", "expires") && !this._okDate(g("su_exp"), { future: true, label: "Expires Date" })) return;
    if (!asWas("su_prep", "prepared") && !this._okDate(g("su_prep"), { label: "Prepared Date" })) return;
    // edit: start from the supply as it is now and change only what was retyped since the form opened (a Used / Bought meanwhile stays)
    const now = x ? (this._supplies().find((y) => y.uid === x.uid) || x) : null;
    const d = { ...((now && now._d) || { id: `sup-${Date.now().toString(36)}` }) };
    const was = (x && s.supBase && s.supBase.uid === x.uid) ? s.supBase.d : (x ? x._d : {});
    const same = (k, v) => x && String(v ?? "") === String(was[k] ?? "");
    const set = (k, v) => { if (same(k, v)) return; if (v === "" || v == null) delete d[k]; else d[k] = v; };
    const keep = (id, k) => (untouched(id, was[k]) ? was[k] ?? "" : g(id));
    const how = r.getElementById("su_how") ? r.getElementById("su_how").value : "";
    const before = JSON.stringify(d);
    set("qty", q.v); set("unit", keep("su_unit", "unit")); set("low", lo.v); set("expires", asWas("su_exp", "expires") ? was.expires : g("su_exp")); set("prepared", asWas("su_prep", "prepared") ? was.prepared : g("su_prep"));
    set("prep", x && how === String(was.prep ?? "") ? was.prep : ["baked", "frozen", "bought"].includes(how) ? how : ""); set("note", keep("su_note", "note"));
    if (x && name === x.summary && JSON.stringify(d) === before) { this._toast("No Changes"); s.modal = null; s.supEdit = null; s.supShow = true; this._render(); return; }
    d.updated = Date.now();
    // a second tap while the first save is on its way adds nothing
    if (s.supSaving) return;
    s.supSaving = true;
    try {
      if (x) await this._hass.callService("todo", "update_item", { entity_id: I_SUP, item: x.uid, ...(name !== x.summary ? { rename: name } : {}), description: JSON.stringify(this._stamp(I_SUP, d)) });
      else await this._hass.callService("todo", "add_item", { entity_id: I_SUP, item: name, description: JSON.stringify(this._stamp(I_SUP, d)) });
      this._toast(`✅ Saved: ${name}`); s.modal = null; s.supEdit = null; s.supShow = true;
    } catch (e) { this._toast(`⚠️ Not Saved: ${e.message || e}`); }
    finally { s.supSaving = false; }
    this._render();
  }
  async _supStep(uid, by) {
    const x = this._supplies().find((y) => y.uid === uid); if (!x) return false;
    const sq = this._supQty(x._d), blank = x._d.qty == null || x._d.qty === "";
    // (text that isn't a number is never replaced by a tap: the keeper fixes it in Edit)
    if (!blank && sq.n == null) { this._refuse(`${x.summary} On Hand Is "${String(x._d.qty)}": Edit It To A Number First`); return false; }
    if (by < 0 && !blank && !(sq.n > 0)) { this._refuse(`${x.summary} Is Already At 0`); return false; }
    const was = x._d.qty, n = Math.max(0, Math.round(((sq.n || 0) + by) * 1000) / 1000), d = { ...x._d, qty: n, ...(sq.unit && !x._d.unit ? { unit: sq.unit } : {}), updated: Date.now() };
    try {
      await this._hass.callService("todo", "update_item", { entity_id: I_SUP, item: uid, description: JSON.stringify(this._stamp(I_SUP, d)) });
      this._toastAct(`✅ ${x.summary}: ${by < 0 ? "Used 1" : "Bought 1"} · Now ${fmtCount(n)}${d.unit ? ` ${unitFor(n, d.unit)}` : ""}${by < 0 && this._supLow({ _d: d }) ? " · Low" : ""}`, async () => {
        try { await this._hass.callService("todo", "update_item", { entity_id: I_SUP, item: uid, description: JSON.stringify(this._stamp(I_SUP, { ...x._d, updated: Date.now() })) }); this._toast(`↩️ Undone: ${x.summary} Back To ${was ?? "—"}`); } catch (e) { this._toast(`⚠️ Couldn't Undo: ${e.message || e}`); }
      });
      return true;
    } catch (e) { this._toast(`⚠️ Not Saved: ${e.message || e}`); return false; }
  }
  async _delSupply(x) {
    const s = this._state;
    if (s.confirmSupDel !== x.uid) { s.confirmSupDel = x.uid; this._render(); this._armFor("supdel", () => s.confirmSupDel === x.uid, () => { s.confirmSupDel = null; this._render(); }); return; }
    if (this._armFresh("supdel")) return;
    s.confirmSupDel = null;
    try {
      await this._hass.callService("todo", "remove_item", { entity_id: I_SUP, item: x.uid });
      await this._tombstone(I_SUP, x);
      this._toastAct(`🗑️ Deleted: ${x.summary}`, async () => { try {
        // back with a newer edit time than its deletion marker, and the marker goes (a sync must not delete it again)
        await this._hass.callService("todo", "add_item", { entity_id: I_SUP, item: x.summary, description: JSON.stringify(this._stamp(I_SUP, { ...x._d })) });
        const id = x._d.id; if (id) { try { await this._hass.callService("todo", "remove_item", { entity_id: I_DEL, item: String(id) }); } catch (e) { /* no marker: nothing to take away */ } }
        this._toast(`↩️ Undone: ${x.summary} Is Back`); } catch (e) { this._toast(`⚠️ Couldn't Undo: ${e.message || e}`); } });
      s.modal = null; s.supEdit = null;
    } catch (e) { this._toast(`⚠️ Couldn't Delete: ${e.message || e}`); }
    this._render();
  }
  // Undo of Add Species: the bin and its "Added" line go, unless something was logged on it since
  // quiet: no toasts, returns true when the bin was removed (a Split into a New Bin that failed or was undone)
  async _undoAdd(species, quiet) {
    const say = (m) => { if (!quiet) this._toast(m); };
    const [bins, log] = await Promise.all([this._fresh(I_BINS), this._fresh(I_LOG)]);
    const bi = (bins || this._items(I_BINS)).find((x) => x.summary === species);
    if (!bi) { say(`⚠️ Couldn't Undo: ${species} Isn't There`); return false; }
    const items = log || this._items(I_LOG);
    // its own first lines (the JSON "Added", its starter purchase) don't count as something logged on it
    const ents = IsoLogic.ents(items, species), starter = ents.filter((x) => x.d.event === "Added" || (x.d.event === "Note" && x.d.note === "Springtail culture added") || (x.d.event === "Bought" && (x.d.noCount || x.d.what === species)));
    if (ents.length > starter.length) { say(`⚠️ Not Undone: ${species} Has Entries Now. Archive It Instead.`); return false; }
    try {
      await this._hass.callService("todo", "remove_item", { entity_id: I_BINS, item: bi.uid });
      await this._tombstone(I_BINS, bi);
      const line = items.filter((x) => !parse(x.description).type && String(x.summary || "").includes(` · ${species} · Added`)).pop();
      if (line) await this._hass.callService("todo", "remove_item", { entity_id: I_LOG, item: line.uid });
      for (const x of starter) { try { await this._hass.callService("todo", "remove_item", { entity_id: I_LOG, item: x.it.uid }); await this._tombstone(I_LOG, x.it); } catch (e) { /* already gone */ } }
      say(`↩️ Undone: ${species} Removed`);
      return true;
    } catch (e) { say(`⚠️ Couldn't Undo: ${e.message || e}`); return false; }
  }
  // what is due now per schedule: {mist: [bins], protein: [...], ...}
  _dueNow(live) {
    const out = Object.fromEntries(SCHED.map((x) => [x[0], []]));
    for (const b of live) for (const [k] of SCHED) { try { const x = dueOf(b, k); if (x && x.due) out[k].push(b.summary); } catch (e) { /* a bad record: nothing due */ } }
    return out;
  }
  // what is due on each of the next `days` days (overdue counts on today), for the header, reminders and a widget:
  // [{date, named: ["Misting: Rubber Ducky, Zebra", …], items: [{bin, kind, late}]}]
  dueSchedule(days = 14) {
    // (E11 #3: asked once per bin by Log All Due and Mark All Done, so it is kept for the rest of that run of code, while the
    // model and the day are the same; each caller gets its own copy)
    const turn = typeof IsoLogic !== "undefined" && IsoLogic.turnNow ? IsoLogic.turnNow() : null, m = this._model(), key = `${todayStr()}|${days}|${JSON.stringify(maintSet() || null)}`;
    const dc = this._dsC;
    const v = dc && turn && dc.turn === turn && dc.m === m && dc.key === key ? dc.v : this._dueSchedule(days);
    if (turn) this._dsC = { turn, m, key, v };
    return v.map((d) => ({ ...d, items: d.items.map((it) => ({ ...it })), named: d.named.slice() }));
  }
  _dueSchedule(days) {
    // (Maintenance Days on: a later day lists what the app will show as due that day if nothing is tended before, worked
    // out as that day, so a missed care day's job comes back on the care day it rolls on to; R5 blocker 5)
    const today = todayStr(), live = this._model().bins.filter((b) => !b._d.archived), out = [], mOn = maintOn(maintSet());
    const jobs = window.CareJobs ? live.map((b) => ({ b, list: this._jobsOf(b, today) })).filter((x) => x.list.length) : [];
    // (E11 #3: each bin's schedules as of today worked out once, not again for each of the days)
    const now = live.map((b) => SCHED.map(([k]) => { try { return dueOf(b, k, today); } catch (e) { return null; } }));
    for (let i = 0; i < days; i++) {
      const date = addDays(today, i), items = [];
      for (let bi = 0; bi < live.length; bi++) for (let si = 0; si < SCHED.length; si++) {
        const b = live[bi], [k, , word] = SCHED[si], x = now[bi][si];
        if (!x) continue;
        if (mOn && i > 0 && (x.last || (k !== "mist" && !x.none))) { let y = null; try { y = dueOf(b, k, date); } catch (e) { y = null; } if (y && y.next === date) items.push({ bin: b.summary, kind: word, late: 0 }); continue; }
        const on = x.next <= today ? today : x.next;
        if (on === date) items.push({ bin: b.summary, kind: word, late: Math.max(0, x.late) });
      }
      for (const b of live) { const q = this._quarantine(b); if (q && (q.end === date || (i === 0 && q.end < today))) items.push({ bin: b.summary, kind: "Quarantine Done", late: Math.max(0, daysBetween(q.end, today)) }); }
      // the bins' own jobs (Add A Job), named by the job: "Clean Glass: Rubber Ducky"
      jobs.forEach(({ b, list }) => list.forEach((j) => { if (j.paused || j.finished || !j.next) return; if (i === 0 ? j.next <= today : j.next === date) items.push({ bin: b.summary, kind: j.name, late: i === 0 ? j.late : 0, job: j.id }); }));
      const by = {}; items.forEach((it) => { (by[it.kind] = by[it.kind] || []).push(it.bin); });
      out.push({ date, items, named: Object.entries(by).map(([k, v]) => `${k}: ${v.join(", ")}`) });
    }
    return out;
  }
  // the colony's size over time, from its counts (a Count Update sets it; sales, trades, losses and counted purchases after it
  // move it): a small line chart once there are two numbers
  _growthHtml(b) {
    const ents = IsoLogic.ents(this._items(I_LOG), b.summary), pts = [];
    let c = null;
    for (const x of ents) {
      if (c == null && x.d.event !== "Count Update") continue;
      c = IsoLogic.step(c || { n: null, text: "" }, x.d);
      if (c.n != null && x.d.date) { if (pts.length && pts[pts.length - 1][0] === x.d.date) pts[pts.length - 1][1] = c.n; else pts.push([x.d.date, c.n]); }
    }
    if (pts.length < 2) return "";
    const W = 300, H = 70, t0 = dnum(pts[0][0]), t1 = Math.max(dnum(pts[pts.length - 1][0]), t0 + 1), hi = Math.max(...pts.map((p) => p[1]), 1);
    const xy = pts.map(([d, n]) => `${Math.round(((dnum(d) - t0) / (t1 - t0)) * (W - 8)) + 4},${Math.round(H - 4 - (n / hi) * (H - 12))}`).join(" ");
    return `${this._sect("Colony Size", { sub: `${fmtCount(pts[0][1])} → ${fmtCount(pts[pts.length - 1][1])} Since ${prettyIn(pts[0][0])}` })}
      <svg class="grow" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Colony Size From ${fmtCount(pts[0][1])} To ${fmtCount(pts[pts.length - 1][1])}"><polyline points="${xy}" fill="none" stroke="var(--w-leaf)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
  }
  // 🔍 Search: bins (name, notes, care name) and log entries (text, note, what, buyer), case and accents ignored
  _searchHtml() {
    const s = this._state, q = String(s.sq || "").trim(), fold = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const f = fold(q), m = this._model();
    let body = `<div class="muted">Bins, Log Entries And Notes</div>`;
    if (f) {
      const bins = m.bins.filter((b) => [b.summary, b._d.notes, b._d.care && b._d.care.name].some((x) => fold(x).includes(f))).slice(0, 50);
      const logs = m.parsed.filter((p) => p.kind !== "week" && p.kind !== "week-legacy" && [p.item.summary, p.note, p.what, p.buyer].some((x) => fold(x).includes(f)))
        .sort((x, y) => (y.sortKey || 0) - (x.sortKey || 0)).slice(0, 50).map((p) => p.item);
      body = (bins.length ? `${this._sect(`Bins (${bins.length})`)}${bins.map((b) => `<button class="srow" data-open="${esc(b.summary)}"><b>${esc(b.summary)}</b>${b._d.archived ? ` <span class="muted small">Archived</span>` : ""}${countText(b._d) ? `<span class="muted small"> · ${esc(countText(b._d))}</span>` : ""}</button>`).join("")}` : "")
        + (logs.length ? `${this._sect(`Log (${logs.length})`)}${this._logList(I_LOG, logs)}` : "")
        + (!bins.length && !logs.length ? `<div class="muted">Nothing Found For “${esc(q)}”</div>` : "");
    }
    return `<div class="overlay" id="ov"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">🔍 Search</div><button class="x" id="close" aria-label="Close">✕</button></div>
      <input id="sq" type="search" placeholder="Search" aria-label="Search" value="${esc(s.sq || "")}" autocomplete="off">${body}</div></div>`;
  }
  // a counted bin whose last Count Update (or its Added day) is over 90 days ago
  _noCount90(b) {
    if (binCount(b._d).n == null) return false;
    const cu = IsoLogic.ents(this._items(I_LOG), b.summary).filter((x) => x.d.event === "Count Update").map((x) => x.d.date).filter(Boolean).sort().pop();
    const since = cu || iAddedIso(b._d.added);
    return !!since && daysBetween(since, todayStr()) > 90;
  }
  _probLabel(p) { return probLabel(p); } // ("Mold Since Jan 28", for the app's screens)
  _weekStart() { const t = todayStr(); return addDays(t, -((new Date(dnum(t)).getUTCDay() + 6) % 7)); }
  _tendBin(species, toast = true) {
    const data = { species, event: "Misted & Fed" };
    return toast ? this._logVia("isopod_log", data, species, I_LOG) : this._script("isopod_log", data);
  }
  async _tendAll() {
    const s = this._state;
    if (s.tendingAll) return;
    const { bins } = this._model();
    const due = bins.filter((b) => !b._d.archived && (this._mistDue ? this._mistDue(b) : b.status !== "completed"));
    if (!due.length) {
      this._toast("Every Bin Is Already Tended");
      return;
    }
    s.tendingAll = true;
    this._render();
    let count = 0;
    const ids = [];
    try {
      // the app (Leaflitter): every bin in ONE save (isopod_batch: journalled, so an app closed part-way keeps all of them or
      // none; one by one, closing it mid-way kept some and undid one, as Siphon's Log All did: s-fishroom)
      if (due.length > 1 && this._hass && this._hass.local && this._hasScript("isopod_batch")) {
        const held = this._holdPush; this._holdPush = true;
        let r; try { r = await this._script("isopod_batch", { calls: due.map((b) => ({ service: "isopod_log", data: { species: b.summary, event: "Misted & Fed" } })) }); } finally { this._holdPush = held; }
        const res = r && Array.isArray(r.results) ? r.results : due.map(() => ({ ok: false, error: (r && r.error) || "unknown error" }));
        const bad = [];
        due.forEach((b, i) => { const x = res[i] || {}; if (x.ok) { count++; if (x.id) ids.push(x.id); } else bad.push(`${b.summary}${x.error ? ` (${x.error})` : ""}`); });
        const m = bad.length ? `⚠️ Tended ${count} Of ${due.length} Bins · Not Tended: ${bad.join(", ")}` : `✅ Tended ${count} Bin${count === 1 ? "" : "s"}`;
        if (ids.length) this._toastUndo(m, I_LOG, ids); else this._toast(m);
        return !bad.length;
      }
      for (const b of due) {
        const res = await this._tendBin(b.summary, false);
        if (res.ok && res.id) ids.push(res.id);
        if (!res.ok) {
          const m = `⚠️ Couldn't Tend ${b.summary}: ${res.error || "unknown error"}${count ? ` (${count} Tended Before It)` : ""}`;
          if (ids.length) this._toastUndo(m, I_LOG, ids); else this._toast(m);
          return false;
        }
        count++;
      }
      if (ids.length) this._toastUndo(`✅ Tended ${count} Bin${count === 1 ? "" : "s"}`, I_LOG, ids);
      else this._toast(`✅ Tended ${count} Bin${count === 1 ? "" : "s"}`);
      return true;
    } finally {
      s.tendingAll = false;
      this._render();
    }
  }

  async _add() {
    const r = this.shadowRoot, s = this._state;
    const species = titleName(r.getElementById("newname").value);
    const count = r.getElementById("newcount").value.trim();
    const sizeRaw = r.getElementById("newsize") ? r.getElementById("newsize").value.trim() : "";
    const priceRaw = r.getElementById("newprice") ? r.getElementById("newprice").value.trim().replace(/^\$/, "") : "";
    const rack = r.getElementById("newrack") ? r.getElementById("newrack").value.trim().replace(/\s+/g, " ").slice(0, 40) : "";
    if (s.adding) return; // a second tap while it is adding
    if (!species) { this._toast("⚠️ Type The Species Name"); return; }
    if (binNameErr(species)) { this._refuse(binNameErr(species)); return; }
    const mixed = !!s.newMixed && (r.getElementById("newkind") || {}).value !== "springtail";
    if (!mixed && twoNames(species)) { this._refuse(NAME_ONE_LINE); return; }
    { const dup = this._items(I_BINS).find((b) => String(b.summary || "").toLowerCase() === species.toLowerCase()); if (dup) { this._toast(`⚠️ ${species} Is Already A Bin${parse(dup.description).archived ? " In Archived: Open It There To Unarchive" : ""}`); return; } }
    const sz = readNum(sizeRaw, "count", "Starter Size"); if (sz.err) { this._toast(sz.err); return; }
    const pr = readNum(priceRaw, "money", "What I Paid"); if (pr.err) { this._toast(pr.err); return; }
    if (countParse(count).n > 100000 || /^(~|≈|about\s*|approx\.?\s*)?\s*-\s*\d/i.test(count)) { this._refuse("Rough Count Must Be 0 To 100,000"); return; }
    if (count && badComma(count)) { this._refuse("Rough Count: Use A Period For Decimals (3.5)"); return; }
    const culture = (r.getElementById("newkind") || {}).value === "springtail";
    if (count && countParse(count).n == null && !(culture && cultureWords(count))) { this._refuse(culture ? `Rough ${CULT_COUNT}` : "Rough Count Must Be A Number, A Range Like 20-30, Or 1.5k"); return; }
    const data = { species, count: count || (sz.v ? String(sz.v) : "") };
    if ((r.getElementById("newkind") || {}).value === "springtail") { const ok = await this._addCulture(species, data, pr.v, sz.v); if (ok && rack) await this._setRack(species, rack); return ok; }
    if (sz.v != null) data.starterSize = sz.v;
    if (pr.v != null) data.starterPrice = pr.v;
    if (mixed) data.mixed = true; // (a Mixed bin links no guide species)
    else if (this._ig()) Object.assign(data, this._ig().addData(this, species));
    // the form stays open (and keeps what was typed) until Home Assistant answers; a failure leaves it there to fix
    s.adding = true; this._render();
    this._toast(`⏳ Adding ${species}…`);
    let res; try { res = await this._script("isopod_add", data); } finally { s.adding = false; }
    if (res.ok) { if (s.modal === "add") s.modal = null; this._edKey = null; s.newMixed = false; }
    // (a Home Assistant whose isopod_add doesn't know `mixed` yet: the card sets it on the new bin itself)
    if (res.ok && mixed) await this._ensureMixed(species);
    if (res.ok && rack) await this._setRack(species, rack); // (Rack Or Shelf: the Tending Round walks the bins by it)
    // the starter price is a purchase in Money (How Many = the starter size; the bin's count is the rough count already)
    let buyNote = "";
    if (res.ok && pr.v > 0) {
      const lr = await this._script("isopod_log", { species, event: "Bought", what: "Starter Culture", price: pr.v, cat: "Isopods", no_count: true, ...(sz.v ? { quantity: sz.v } : {}) });
      buyNote = lr.ok ? ` · ${fmtMoney(pr.v)} Counted As Spent` : ` · ⚠️ What I Paid Isn't In Money: ${lr.error}`;
    }
    if (res.ok) this._toastAct(`✅ ${String(res.summary || "").replace(/\.\s*$/, "")}${buyNote}${data.guide ? ` · Care And Targets From The Guide (${(this._ig() && this._ig().byId(data.guide) || {}).n || "Linked"})` : ""}`, () => this._undoAdd(species)); else this._toast(`⚠️ Not Added: ${res.error}`);
    this._render();
    return res.ok;
  }

  async _research(name) {
    const s = this._state;
    if (s.researching) { this._toast(`⏳ Already Researching ${s.researching}`); return false; }
    s.researching = name; this._render();
    this._toast(`⏳ Researching ${name} (about 30 seconds)…`);
    // config `home`: the bins' setting the research writes care for (blank: the script's own description of this home)
    const home = this._config && typeof this._config.home === "string" ? this._config.home.trim() : "";
    let res; try { res = await this._script("isopod_research", home ? { species: name, home } : { species: name }); } finally { s.researching = null; }
    this._toast(res.ok ? `✅ ${res.summary}` : `⚠️ Research Failed: ${res.error}`);
    this._render();
    return res.ok;
  }

  async _logForm(b) {
    const r = this.shadowRoot, s = this._state;
    const name = b.summary;
    const event = r.getElementById("ev").value;
    const val = (id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "");
    const qty = val("qty"), note = val("fnote"), dt = val("fdate");
    if (event === "Count Update" && !qty) { this._refuse("Enter The New Count"); return false; }
    if (!this._okDate(dt, { required: true })) return false;
    if (event === "Split") return this._split(b, qty, val("fsplit"), val("fsplitnew"), note, dt);
    if (event === "Treatment") {
      const x = readNum(qty, "days1", "Days"); if (x.err) { this._toast(x.err); return false; }
      if (x.v == null) { this._refuse("Enter How Many Days The Course Runs"); return false; }
      if (!note) { this._refuse("Type What The Treatment Is"); return false; }
      const payload = { species: name, event, quantity: x.v, note };
      if (dt && dt !== todayStr()) payload.date = dt;
      const ok = await this._logVia("isopod_log", payload, name, I_LOG);
      if (ok) ["qty", "fnote"].forEach((id) => { const el = r.getElementById(id); if (el) el.value = ""; });
      return ok;
    }
    let q = null;
    if (qty && event === "Count Update") {
      // a count may be a range or 1.5k (saved as typed, read as its number); plain text has no number to count by
      if (badComma(qty)) { this._refuse("Count: Use A Period For Decimals (3.5)"); return false; }
      const c = countParse(qty), spring = this._isCulture(name);
      if (c.n == null && !(spring && cultureWords(qty))) { this._refuse(spring ? CULT_COUNT : "Count Must Be A Number, A Range Like 20-30, Or 1.5k"); return false; }
      if (c.n > 100000) { this._refuse("Count Must Be 0 To 100,000"); return false; }
      q = c.text || c.n == null ? titleName(qty) : c.n;
    } else if (qty) {
      const x = readNum(qty, "count", "How Many"); if (x.err) { this._toast(x.err); return false; }
      q = x.v;
      const over = event === "Loss" ? this._overCount(name, q) : ""; if (over) { this._refuse(over); return false; }
    }
    if (event === "Note" && !note) { this._refuse("Type The Note First"); return false; }
    // Selected: what the keepers were kept for (the bin's Selected For when left blank)
    let said = note;
    if (event === "Selected" && !said) said = String(b._d.selFor || "").trim();
    if (event === "Selected" && !said) { this._refuse("Type What You Kept Them For"); return false; }
    // a picked Problem Kind / Cause Of Loss chip goes first in the note
    const kind = KIND_CHIPS[event] ? (r.querySelector("[data-fkind].on") || {}).dataset?.fkind || "" : "";
    if (kind) said = [kind, note].filter(Boolean).join(" · ");
    const payload = { species: name, event };
    if (q != null) payload.quantity = q;
    if (said) payload.note = said;
    if (FOODS[event] && val("ffood")) payload.what = titleName(val("ffood"));
    if (dt && dt !== todayStr()) payload.date = dt;
    const sup = event === "Litter / Substrate Top-Up" && val("fsup") ? this._supplies().find((x) => x.uid === val("fsup")) : null;
    if (sup) {
      // which batch went in (for when mites show up), and 1 off its On Hand; Undo puts both back
      const from = `From ${sup.summary}${this._supPrepTxt(sup._d) ? ` (${this._supPrepTxt(sup._d)})` : ""}`;
      payload.note = note ? `${note} · ${from}` : from;
      const ok = await this._logWith(payload, name, async () => {
        const now = this._supplies().find((x) => x.uid === sup.uid); if (!now) return { note: ` · ⚠️ ${sup.summary} Isn't A Supply Any More` };
        if (now._d.qty === "" || now._d.qty == null) return {};
        const was = now._d.qty, sq = this._supQty(now._d); if (sq.n == null) return { note: ` · ⚠️ ${sup.summary} Not Taken Off: Its On Hand Is "${String(was)}"` };
        const n = Math.max(0, Math.round((sq.n - 1) * 1000) / 1000);
        try { await this._hass.callService("todo", "update_item", { entity_id: I_SUP, item: now.uid, description: JSON.stringify(this._stamp(I_SUP, { ...now._d, qty: n, ...(sq.unit && !now._d.unit ? { unit: sq.unit } : {}), updated: Date.now() })) }); }
        catch (e) { return { note: ` · ⚠️ ${sup.summary} Not Taken Off: ${e.message || e}` }; }
        return { note: ` · ${sup.summary} Now ${fmtCount(n)}${now._d.unit || sq.unit ? ` ${now._d.unit || sq.unit}` : ""}${this._supLow({ _d: { ...now._d, qty: n } }) ? " (Low)" : ""}`, undo: async () => {
          try { const cur = this._supplies().find((x) => x.uid === now.uid); if (!cur) return ""; await this._hass.callService("todo", "update_item", { entity_id: I_SUP, item: now.uid, description: JSON.stringify(this._stamp(I_SUP, { ...cur._d, qty: this._supQty(cur._d).n === n ? was : (this._supQty(cur._d).n || 0) + 1, updated: Date.now() })) }); return ` · ${sup.summary} Back To ${fmtCount(+was || 0)}`; }
          catch (e) { return ` · ⚠️ ${sup.summary} Not Put Back: ${e.message || e}`; } } };
      });
      if (ok) ["qty", "fnote"].forEach((id) => { const el = r.getElementById(id); if (el) el.value = ""; });
      return ok;
    }
    const ok = await this._logVia("isopod_log", payload, name, I_LOG, this._countNote(name, event, q));
    if (ok) { ["qty", "fnote"].forEach((id) => { const el = r.getElementById(id); if (el) el.value = ""; }); r.querySelectorAll("[data-fkind].on").forEach((el) => { el.classList.remove("on"); el.setAttribute("aria-pressed", "false"); }); }
    return ok;
  }

  // ---------- render ----------
  _tileHtml(b, weekStart, weekEnd) {
    const d = b._d;
    // Away Dates (Leaflitter's isoroom.js; the dashboard has none): on a trip day nothing is Due or Overdue, as on Today
    let away = null; try { away = window.IsoRoom && window.IsoRoom.awayNow ? window.IsoRoom.awayNow() : null; } catch (e) { away = null; }
    const ok = !!away || !(this._mistDue ? this._mistDue(b) : b.status !== "completed");
    const addedIso = iAddedIso(d.added);
    const isNew = !d.last_care && !!addedIso && addedIso >= weekStart && addedIso <= weekEnd;
    const care = d.care || {};
    const researching = !d.care && !(this._config && this._config.research === false);
    const flagBits = [];
    if (this._show("flags") && /twice/i.test(care.mist_schedule || "")) flagBits.push("💧 2×/Week");
    const bc = binCount(d);
    if (this._show("count") && bc.n != null) flagBits.push(`About ${esc(fmtCount(bc.n))}`);
    else if (this._show("count") && bc.text) flagBits.push("Not Counted");
    // alerts age out: mancae for 30 days, a count with no Count Update for 90 days says so
    const man = careIso(d.mancae);
    if (this._show("flags") && d.mancae && (!man || daysBetween(man, todayStr()) <= 30)) flagBits.push(`👶 ${esc(showDate(d.mancae))}`);
    if (this._show("flags") && !away) for (const k of ["protein", "calcium", "topup"]) { const x = dueOf(b, k); if (x && x.due) flagBits.push(`${{ protein: "🍤", calcium: "🦴", topup: "🍂" }[k]} ${SCHED.find((y) => y[0] === k)[2]} ${x.late > 0 ? "Overdue" : "Due"}`); }
    if (this._show("flags") && this._noCount90(b)) flagBits.push("🔢 No Count In 90d");
    const qq = this._quarantine(b);
    if (qq) { const left = daysBetween(todayStr(), qq.end); flagBits.push(left > 0 ? `🩺 Quarantine: ${left} Day${left === 1 ? "" : "s"} Left` : "🩺 Quarantine Done"); }
    if (d.kind === "springtail") flagBits.unshift("🌀 Springtails");
    if (this._openOrders(b.summary).length) flagBits.push(`📦 On Order`);
    if (this._show("flags") && d.problem) flagBits.push(`⚠️ ${esc(probLabel(d.problem))}`);
    const flags = flagBits.join(" · ");
    const diff = researching ? "⏳ Researching Care…" : !d.care ? "" : care.error ? "⚠️ Research Failed" : esc(care.looks || String(care.difficulty || "").split(/[;,.]/)[0]);
    return `<button class="tile ${ok ? "done" : "due"}" data-open="${esc(b.summary)}">
      <div class="temoji">${cute(b.summary)}</div>
      <div class="tname">${this._binKey(b) ? this._phThumb(this._binKey(b), "tthumb", b.summary) : ""}${esc(b.summary)}</div>
      ${this._show("status") ? `<div class="tstat">${away ? "✈️ With The Sitter" : isNew ? "🌱 New" : ok ? "🌿 Tended" : "🕯️ Needs Tending"}</div>` : ""}
      ${this._show("care") ? `<div class="tsub">${diff}</div>` : ""}
      ${flags ? `<div class="tsub">${flags}</div>` : ""}
    </button>`;
  }

  _render() {
    if (!this.shadowRoot) return;
    const snap = this._snapshot();
    const s = this._state;
    // the online-order tick belongs to one Purchase form: closing it (saved or not) clears it
    if (s.modal !== "buy") s.iOrder = false;
    const { bins, parsed, weeks, money } = this._model();
    // tended = misting not due (the schedule is the source of truth; the Monday reset only moves the tended check)
    const mistDue = (b) => { try { const x = dueOf(b, "mist"); return x ? x.due : false; } catch (e) { return b.status !== "completed"; } };
    const live = bins
      .filter((b) => !b._d.archived)
      .sort((a, b) => mistDue(b) - mistDue(a) || a.summary.localeCompare(b.summary));
    const archived = bins.filter((b) => b._d.archived);
    const left = live.filter(mistDue).length;
    const done = live.length - left;
    this._mistDue = mistDue;
    const today = todayStr();
    const weekStart = addDays(today, -((new Date(dnum(today)).getUTCDay() + 6) % 7));
    const weekEnd = addDays(weekStart, 6);

    // one bin that can't be drawn shows a small tile of its own instead of blanking the page
    const tiles = live.map((b) => { try { return this._tileHtml(b, weekStart, weekEnd); } catch (e) { return `<button class="tile due" data-open="${esc(b.summary)}"><div class="tname">${esc(b.summary)}</div><div class="tsub">⚠️ Can't Show This Bin</div></button>`; } }).join("");

    const lw = weeks[0];
    const lastWk = lw ? ` Last week: ${lw.done.length} of ${lw.done.length + lw.missed.length} tended.` : "";
    const sched = this._dueNow(live), probs = live.filter((b) => String(b._d.problem || "").trim()).length;
    const nOrd = this._openOrders().length, sup = this._supplyState();
    const extra = [nOrd ? `📦 ${nOrd} On Order` : "", sup.low ? `${sup.low} Suppl${sup.low === 1 ? "y" : "ies"} Low` : "", sup.exp ? `${sup.exp} Suppl${sup.exp === 1 ? "y" : "ies"} Expiring` : "", ...["protein", "calcium", "topup"].map((k) => (sched[k].length ? `${sched[k].length} ${SCHED.find((x) => x[0] === k)[2]} Due` : "")), probs ? `⚠️ ${probs} Problem${probs === 1 ? "" : "s"}` : "", this._kindLine(live)].filter(Boolean).join(" · ");
    const summary = (live.length === 0 ? "The Grove Is Empty For Now" : left === 0 ? (live.length === 1 ? "Your Colony Is Tended 🌿" : `All ${live.length} Colonies Tended 🌿`) : `${left} Of ${live.length} Colonies Need Tending`) + (extra ? ` · ${extra}` : "");

    const mPref = this._moneyPref(), yr0 = todayStr().slice(0, 4), soldIn = (y) => money.sales.some((e) => String(e.date).startsWith(y));
    const bigMoney = mPref === "show" || (mPref === "auto" && (soldIn(yr0) || (todayStr().slice(5, 7) === "01" && soldIn(String(+yr0 - 1)))));
    const moneyTile = this._moneyTileHtml({ sales: money.sales, spends: money.spends, slim: !bigMoney });

    const buyCfg = this._purchaseCfg(live);
    const saleCfg = this._saleCfg(live);

    let modal = "";
    const b = s.open && bins.find((x) => x.summary === s.open);
    if (s.modal === "add") {
      modal = `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle">
        <div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">Add A Colony</div><button class="x" id="close" aria-label="Close">✕</button></div>
        <div id="newfree">${this._freeNotice("")}</div>
        <label>Kind<select id="newkind"><option value="">Isopods</option><option value="springtail">Springtails (Culture)</option></select></label>
        <label>Species (As On The Bin)<input id="newname" maxlength="80" placeholder="Rubber Ducky"></label>
        <label>Rough Count (Optional)<input id="newcount" placeholder="20, 20-30 Or 1.5k"></label>
        <div class="row2"><label>Starter Size<input id="newsize" inputmode="numeric" placeholder="Optional"></label><label>What I Paid $<input id="newprice" inputmode="decimal" placeholder="Optional"></label></div>
        ${(() => { const racks = [...new Set(live.map((x) => String(x._d.rack || "").trim()).filter(Boolean))].sort((a, z) => a.localeCompare(z, "en", { numeric: true })).slice(0, 40); return `<label>Rack Or Shelf (Optional)<input id="newrack" maxlength="40" placeholder="Rack A, Shelf 2"${racks.length ? ' list="newracks"' : ""}></label>${racks.length ? `<datalist id="newracks">${racks.map((x) => `<option value="${esc(x)}"></option>`).join("")}</datalist>` : ""}`; })()}
        <label class="chk" style="min-height:48px"><input type="checkbox" id="newmixed" ${s.newMixed ? "checked" : ""}>Mixed Bin (Cleanup Crew)</label><div class="muted small">${esc(MIXED_HINT)}</div>
        ${this._ig() ? this._ig().addHtml(this) : ""}
        <button class="primary wide" id="addgo" ${s.adding ? "disabled" : ""}>${s.adding ? "⏳ Adding…" : "Add"}</button></div></div>`;
    } else if (s.modal === "guide" && this._ig()) {
      modal = this._ig().modalHtml(this);
    } else if (s.modal === "buy") {
      modal = this._purchaseModalHtml(buyCfg);
    } else if (s.modal === "sale") {
      modal = this._saleModalHtml(saleCfg);
    } else if (s.modal === "export") {
      modal = this._exportHtml();
    } else if (s.modal === "supply") {
      modal = this._supplyModalHtml(s.supEdit ? this._supplies().find((x) => x.uid === s.supEdit) : null);
    } else if (s.modal === "search") {
      modal = this._searchHtml();
    } else if (s.modal === "money") {
      modal = this._moneyModalHtml({
        logEid: I_LOG,
        entityLabel: "Bin",
        sales: money.sales,
        spends: money.spends,
        unpriced: money.unpriced,
        hasSource: true,
        richItems: true,
        settingsHtml: `<label class="yrpick">Money On The Main Page<select id="moneypref">${[["auto", "Auto (Big Once Something Is Sold)"], ["show", "Always Big"], ["small", "Always Small"]].map(([k, n]) => `<option value="${k}" ${k === this._moneyPref() ? "selected" : ""}>${n}</option>`).join("")}</select></label>`,
      });
    } else if (b && s.jobFor === b.summary && window.CareJobs) {
      modal = this._jobFormHtml(b); // (Add A Job / Edit Job, over its bin)
    } else if (b && s.editCare === b.summary) {
      modal = this._careEditHtml(b);
    } else if (b && s.editing === b.summary) {
      modal = this._editBinHtml(b);
    } else if (b) { try {
      const d = b._d, care = d.care || {}, name = b.summary;
      const busy = s.busy === name;
      const hasProblem = Boolean(String(d.problem || "").trim());
      // springtails have no mancae and no protein / calcium schedule
      const spring = d.kind === "springtail";
      const evOpts = EVENTS.filter((e) => (e !== "Problem Cleared" || hasProblem) && !(["Mancae Spotted", "Protein", "Calcium", "Selected"].includes(e) && d.kind === "springtail"));
      const ev = evOpts.includes(s.ev) ? s.ev : evOpts[0];
      const [qp, np] = FIELDS[ev] || FIELDS["Note"];
      const alerts = [];
      // (a problem: its banner names it, gives the guide's Watch Out tip and has Problem Cleared, not only Today)
      const watch = String((d.care && d.care.watch_out) || "").trim(), pn = d.problem ? probNote(d.problem) : "";
      const probHtml = String(d.problem || "").trim() ? `<div class="banner probban" role="status"><div>⚠️ <b>${esc(probLabel(d.problem))}</b>${pn ? ` · ${esc(pn)}` : ""}</div><div class="small">${esc(watch ? `Watch out: ${watch.replace(/^./, (c) => c.toLowerCase())}${/mou?ld|mite/i.test(watch) ? "" : ` ${PROB_TIP}`}` : PROB_TIP)}</div><button class="primary alt" id="probclr" ${busy ? "disabled" : ""}>✅ Problem Cleared</button></div>` : "";
      if (care.error) alerts.push(care.error);
      const quickHtml = `${probHtml}<div class="quick two">
        <button class="qb ${!(this._mistDue ? this._mistDue(b) : b.status !== "completed") ? "on" : ""}" data-q="Misted & Fed" ${busy ? "disabled" : ""}>💧 Misted + Fed</button>
        ${spring ? "" : [["Protein", "🍤"], ["Calcium", "🦴"]].map(([q, ic]) => { const f = this._lastFoods(name, q)[0]; return `<button class="qb" data-q="${q}" ${f ? `aria-label="${q}: ${esc(f)}"` : ""} ${busy ? "disabled" : ""}>${ic} ${q}${f ? `<span class="qfood">${esc(f)}</span>` : ""}</button>`; }).join("")}
        <button class="qb" id="binsold" ${busy ? "disabled" : ""}>💵 Sale</button>
      </div>`;
      // (Pet Sitter trip: a colony on the sheet is with the sitter, as on its tile and Today; one left off it stays the owner's)
      let withSitter = ""; try { const R = window.IsoRoom, t = R && R.awayNow ? R.awayNow() : null; withSitter = t && !(R.skipped && R.skipped().has(b.summary)) ? String(t.to || "") || "9999-12-31" : ""; } catch (e) { withSitter = ""; }
      const statusHtml = [
        ...this._lineRow(b),
        ["Count", countText(d) || "—"],
        ["Misted + Fed", (() => { const x = dueOf(b, "mist"), tended = !(this._mistDue ? this._mistDue(b) : b.status !== "completed"); return x ? { html: dueFirst(x, SCHED_VERB.mist, tended && x.last ? "✅ " : "", withSitter, tended && !x.last && !!x.st && !x.fresh) } : { html: noSched(SCHED_VERB.mist, d.last_care, tended && careIso(d.last_care) ? "✅ " : "") }; })(), landsOf(d, "mist")],
        ...(spring ? ["topup"] : ["protein", "calcium", "topup"]).map((k) => { const x = dueOf(b, k), F = SCHED.find((y) => y[0] === k)[1]; return [{ protein: "Protein", calcium: "Calcium", topup: "Litter / Substrate" }[k], { html: x ? dueFirst(x, SCHED_VERB[k], "", withSitter) : noSched(SCHED_VERB[k], d[F]) }, landsOf(d, k)]; }),
        ...(spring ? [] : [["Mancae Seen", showDate(d.mancae) || "—"]]),
        ["Problem", d.problem || "None Logged"],
        ...(this._ig() ? this._ig().statusRows(this, b) : []),
        ...(this._noCount90(b) ? [["Count Checked", "⚠️ No Count In 90 Days"]] : []),
        ["Added", showDate(d.added) || "—"],
      ].map(([k, v, note]) => `<div class="kv"><span>${k}</span><span>${v && v.html ? v.html : esc(v)}${note ? ` <span class="muted small mdlands">· ${esc(note)}</span>` : ""}</span></div>`).join("");
      let careHtml;
      const noResearch = this._config && this._config.research === false;
      if (!d.care) careHtml = `<div class="note">${noResearch ? "No Care Card Yet" : "⏳ Researching Care…"}</div>`;
      else if (care.error) careHtml = `<div class="note">⚠️ ${esc(care.error)}</div>`;
      else careHtml = `
        <div class="sci">${esc(care.name)}</div>
        ${care.looks ? `<div class="looks">${esc(care.looks)}</div>` : ""}
        <div class="muted">${esc(care.difficulty)}</div>
        ${CARE.map(([k, i, t]) => care[k] ? `<div class="care"><div class="ct">${i} ${t}</div><div>${esc(care[k])}</div></div>` : "").join("")}
        <div class="muted small">Confidence: ${esc(care.confidence)}<br>Sources: ${esc(Array.isArray(care.sources) ? care.sources.join(", ") : care.sources)}${d.researched ? ` · Researched ${esc(d.researched)}` : ""}${care.edited ? ` · Edited ${esc(showDate(care.edited))}` : ""}</div>`;
      const bk = this._binKey(b);
      const blocksHtml = `${this._jobsBlockHtml(b, busy)}${bk ? this._phThumb(bk, "phbanner", name) : ""}${bk ? this._ptlHtml(bk, name, d) : ""}${this._coursesHtml(b)}${this._ordersHtml(name)}${this._growthHtml(b)}${this._weeksHtml(b, weeks)}${this._ig() ? this._ig().binHtml(this, b) : ""}${this._sect("Care Card", { right: `<button class="link small" id="editcare">✏️ Edit Care</button>` })}${careHtml}`;
      const logFormHtml = `<select id="ev" aria-label="What Happened">${evOpts.map((e) => `<option value="${esc(e)}" ${e === ev ? "selected" : ""}>${esc(e)}</option>`).join("")}</select>
        ${qp ? `<label>${esc(qp)}<input id="qty" inputmode="numeric" aria-label="${esc(qp)}"></label>` : ""}
        ${ev === "Split" ? `<label>Into<select id="fsplit">${(() => { const into = bins.filter((x) => !x._d.archived && x.summary !== name && !this._lineCheck(name, x.summary).block); return `${into.map((x) => `<option value="${esc(x.summary)}">${esc(x.summary)}</option>`).join("")}<option value="${I_NEW_BIN}" ${into.length ? "" : "selected"}>➕ New Bin</option>`; })()}</select></label><div id="fsplitwarn"></div><label id="fsplitnewl">New Bin Name<input id="fsplitnew" maxlength="200" aria-label="New Bin Name" placeholder="Blank: ${esc(this._nextBinName(name))}"></label>` : ""}
        ${KIND_CHIPS[ev] ? `<div class="lchips" role="group" aria-label="${KIND_CHIPS[ev][0]} (Optional)">${KIND_CHIPS[ev][1].map((k, i) => `<button type="button" data-fkind="${esc(k)}" aria-pressed="false" ${i >= 4 ? 'class="fkx" style="display:none"' : ""}>${esc(k)}</button>`).join("")}${KIND_CHIPS[ev][1].length > 4 ? `<button type="button" id="fkmore" aria-expanded="false">More…</button>` : ""}</div>` : ""}
        ${FOODS[ev] ? (() => { const last = this._lastFoods(name, ev), list = [...last, ...FOODS[ev].filter((f) => !last.some((l) => l.toLowerCase() === f.toLowerCase()))].slice(0, Math.max(4, last.length)); return `<div class="lchips" role="group" aria-label="What Was Fed">${list.map((f) => `<button type="button" data-ffood="${esc(f)}" aria-pressed="${f === last[0]}" class="${f === last[0] ? "on" : ""}">${esc(f)}</button>`).join("")}</div><input id="ffood" maxlength="60" aria-label="What Was Fed" placeholder="What Was Fed (Optional)" value="${esc(last[0] || "")}">`; })() : ""}
        <label>${esc(np)}<input id="fnote" aria-label="${esc(np)}"></label>
        ${ev === "Litter / Substrate Top-Up" && this._supplies().length ? `<label>From Supply (Optional, Takes 1 Off)<select id="fsup"><option value="">—</option>${this._supplies().map((x) => `<option value="${esc(x.uid)}">${esc(x.summary)}${this._supPrepTxt(x._d) ? ` (${esc(this._supPrepTxt(x._d))})` : ""}${x._d.qty !== "" && x._d.qty != null ? ` · ${esc(this._supQty(x._d).n != null ? fmtCount(this._supQty(x._d).n) : String(x._d.qty))} Left` : ""}</option>`).join("")}</select></label>` : ""}
        <label>Date<input id="fdate" type="date" value="${todayStr()}" aria-label="Date"></label>
        <button class="primary wide" id="logbtn" ${busy ? "disabled" : ""}>Log</button>`;
      const recentAll = parsed
        .filter((p) => p.kind !== "week" && p.kind !== "week-legacy" && (p.kind === "event" ? p.species === name : String(p.item.summary || "").includes(` · ${name} · `) || String(p.item.summary || "").endsWith(` · ${name}`)))
        .sort((x, y) => (y.sortKey || 0) - (x.sortKey || 0) || y.item._idx - x.item._idx);
      const nRecent = Math.max(12, +s.recentN || 12);
      const recent = recentAll.slice(0, nRecent).map((p) => p.item);
      const detailRows = [
        ["Added", showDate(d.added)],
        ["Researched", d.researched],
        ["Starter Size", d.starterSize],
        ["What I Paid", d.starterPrice != null && d.starterPrice !== "" ? (priceOf(d.starterPrice) != null ? fmtMoney(priceOf(d.starterPrice)) : String(d.starterPrice)) : ""],
      ].filter(([, v]) => v).map(([k, v]) => `<div class="kv"><span>${k}</span><span>${esc(v)}</span></div>`).join("");
      const detailsHtml = `${detailRows}${d.notes ? `<div class="notes">${esc(d.notes)}</div>` : (!detailRows ? `<div class="muted small">No Notes Yet</div>` : "")}`;
      modal = this._itemModalHtml({
        titleHtml: `${cute(name)} ${esc(name)}`,
        subtitle: [care.name, care.difficulty].filter(Boolean).join(" · "),
        alerts,
        quickHtml,
        statusHtml,
        blocksHtml,
        logFormHtml,
        recentHtml: this._logList(I_LOG, recent, [` · ${name}`]) + this._moreHtml("recentmore", nRecent, recentAll.length).replace("Showing the newest", "Showing The Newest").replace(/ of (\d)/, " Of $1"),
        detailsTitle: "Details & Notes",
        detailsHtml,
        footerHtml: this._itemFooterHtml({
          archived: Boolean(d.archived),
          confirmKey: name,
          extraHtml: `${this._P().available() ? `<button class="link" id="binphoto" aria-label="Add Photo: ${esc(name)}">📷 Photo</button>` : ""}${noResearch ? "" : `<button class="link" id="rr" ${s.researching ? "disabled" : ""}>${s.researching === name ? "⏳ Researching…" : "🔄 Research"}</button>`}`,
        }),
      });
    } catch (e) {
      // one odd bin record can't take the page down: its popup says so and can still be closed
      modal = `<div class="overlay" id="ov"><div class="modal small" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mhead"><div class="mtitle" id="mtitle" tabindex="-1" role="heading" aria-level="2">${esc(b.summary)}</div><button class="x" id="close" aria-label="Close">✕</button></div><div class="note">⚠️ Can't Show This Bin</div></div></div>`;
    } }

    // the Isopod phone app (apps/isopod) passes layout: "app" and loads its own screens (ARC.ISOAPP); the dashboard never does
    const APP = this._config && this._config.layout === "app" && window.ARC.ISOAPP;
    if (APP) {
      this.shadowRoot.innerHTML = `<style>${STYLE}${this.THEME || ""}${this._styleExtra()}${APP.css}</style>${APP.page(this, { bins, live, archived, parsed, weeks, money, summary, tiles, moneyTile, sched, probs, left, done })}${this._undoHtml()}${modal}`;
      this._restore(snap); this._edPut(); this._phBind(); this._phFill();
      this._bind(b, buyCfg, saleCfg);
      APP.bind(this);
      return;
    }
    this.shadowRoot.innerHTML = `<style>${STYLE}${this.THEME || ""}${this._styleExtra()}</style><ha-card>
      ${this._headHtml({
        titleHtml: esc(this._lbl("title", (this._config && this._config.title) || "🌙 Jennie's Isopod Grove 🍄")),
        summary,
        subDef: `Mondays: mist + feed.${lastWk}`,
        extraBtn: `<button class="primary alt" id="tendall" ${s.tendingAll ? "disabled" : ""}>${s.tendingAll ? "Saving…" : esc(this._lbl("tendall", "💧 Tend All"))}</button><button class="primary alt" id="addbtn">${esc(this._lbl("add", "🌱 Species"))}</button><button class="primary alt" id="searchbtn" aria-label="Search">🔍</button>`,
      })}
      ${this._askHtml("Log Or Ask Anything…")}
      ${this._sections([
        ["bins", live.length ? `<div class="grid">${tiles}</div>` : `<div class="muted" style="margin:8px 0 14px">${archived.length ? "No Active Colonies" : "No Colonies Yet"}. Tap ${esc(this._lbl("add", "🌱 Species"))} to add one.</div>`],
        ["money", moneyTile],
        ["supplies", this._suppliesHtml()],
        ["archived", this._archivedHtml(archived.map((x) => ({ key: x.summary, name: x.summary })))],
      ])}
      <div style="margin-top:10px">${this._supplies().length ? "" : `<button class="link small" id="supshow">📦 Supplies</button> · `}<button class="link small" id="exportopen">⬇️ Export</button></div>
      ${this._undoHtml()}
    </ha-card>${modal}`;
    this._restore(snap);
    this._edPut();
    this._phBind(); this._phFill();
    this._bind(b, buyCfg, saleCfg);
  }

  _bind(b, buyCfg, saleCfg) {
    const r = this.shadowRoot, s = this._state;
    this._bindCommon("isopod_assistant");
    this._bindPurchase(buyCfg);
    this._bindSale(saleCfg);
    if (s.modal === "sale") {
      // Free: the shipping money boxes are a prompt that opens the Pro sheet
      r.getElementById("sh_pro")?.addEventListener("click", () => { const P = window.IsoPro; if (P && P.show) P.show("Shipping Charged And Postage Paid Are In Leaflitter Pro"); else this._toast("⭐ Shipping Charged And Postage Paid Are In Leaflitter Pro"); });
    }
    // the Sale form's 📦 Shipped row keeps what's typed (and whether it's open) over a redraw
    const shKeep = () => { const g = (id) => (r.getElementById(id) ? r.getElementById(id).value : ""); const box = r.getElementById("sship"); if (box) s.saleShip = { open: box.open, date: g("sh_date"), pack: g("sh_pack"), carrier: g("sh_car"), track: g("sh_trk") }; };
    r.getElementById("sship")?.addEventListener("toggle", shKeep);
    ["sh_date", "sh_pack", "sh_car", "sh_trk"].forEach((id) => r.getElementById(id)?.addEventListener("input", shKeep));
    r.getElementById("sh_pack")?.addEventListener("change", shKeep);
    // (E5: a sale from a claim fills Total Received with the claim's price, which has no shipping: while Total Received is
    // still what the form filled in, Shipping Charged is added to it, since Total Received includes it)
    const pre = s.modal === "sale" && s.salePre && s.salePre.claim && typeof s.salePre.price === "number" ? s.salePre : null, shIn = r.getElementById("sh_in"), spr = r.getElementById("sprice");
    if (pre && shIn && spr) {
      const money2 = (x) => String(Math.round(x * 100) / 100);
      let auto = spr.value;
      shIn.addEventListener("input", () => {
        if (spr.value.trim() !== auto) return; // (typed over: the keeper's own total stays)
        const t = shIn.value.trim(), x = t && !badComma(t) ? readNum(t, "money", "") : { v: 0 };
        if (x.err || !(x.v >= 0)) return;
        auto = money2(pre.price + (x.v || 0)); spr.value = auto;
      });
    }
    r.querySelectorAll("[data-open]").forEach((el) => el.addEventListener("click", () => {
      Object.assign(s, { open: el.dataset.open, modal: null, ev: EVENTS[0], confirmDel: null, editing: null, confirmArch: null, editLog: null, recentN: 12, fromSearch: s.modal === "search", editCare: null, jobFor: null, jobEdit: null, arriving: null, confirmCancelOrder: null });
      this._render();
    }));
    r.getElementById("exportopen")?.addEventListener("click", () => { Object.assign(s, { modal: "export", open: null }); this._render(); });
    r.querySelectorAll("[data-exdl]").forEach((el) => el.addEventListener("click", () => this._exDownload(el.dataset.exdl)));
    r.querySelectorAll("[data-excopy]").forEach((el) => el.addEventListener("click", () => this._exCopy(el.dataset.excopy)));
    r.getElementById("supshop")?.addEventListener("click", this._once("supshop", () => this._supShop()));
    r.getElementById("supadd")?.addEventListener("click", () => { Object.assign(s, { modal: "supply", supEdit: null, open: null }); this._render(); });
    r.getElementById("supshow")?.addEventListener("click", () => { Object.assign(s, { modal: "supply", supEdit: null, open: null }); this._render(); });
    r.querySelectorAll("[data-supedit]").forEach((el) => el.addEventListener("click", () => { const x = this._supplies().find((y) => y.uid === el.dataset.supedit); Object.assign(s, { modal: "supply", supEdit: el.dataset.supedit, supBase: x ? { uid: x.uid, d: { ...x._d } } : null, open: null, confirmSupDel: null }); this._render(); }));
    r.querySelectorAll("[data-supused]").forEach((el) => el.addEventListener("click", this._once(`su-:${el.dataset.supused}`, () => this._supStep(el.dataset.supused, -1))));
    r.querySelectorAll("[data-supbought]").forEach((el) => el.addEventListener("click", this._once(`su+:${el.dataset.supbought}`, () => this._supStep(el.dataset.supbought, 1))));
    r.getElementById("sucancel")?.addEventListener("click", () => { if (!this._cancelOk()) return; Object.assign(s, { modal: null, supEdit: null }); this._render(); });
    r.getElementById("susave")?.addEventListener("click", () => this._saveSupply(s.supEdit ? this._supplies().find((x) => x.uid === s.supEdit) : null));
    r.getElementById("sudel")?.addEventListener("click", () => { const x = this._supplies().find((y) => y.uid === s.supEdit); if (x) this._delSupply(x); });
    r.getElementById("iorder")?.addEventListener("change", (e) => { s.iOrder = e.target.checked; });
    r.getElementById("newmixed")?.addEventListener("change", (e) => { s.newMixed = e.target.checked; });
    // the free limit, said before any typing (the app's _freeNotice; a springtail culture never counts)
    r.getElementById("newkind")?.addEventListener("change", (e) => { const f = r.getElementById("newfree"); if (f) f.innerHTML = this._freeNotice(e.target.value); });
    r.getElementById("ed_mixed")?.addEventListener("change", (e) => { s.edMixed = e.target.checked; this._render(); });
    r.getElementById("moneypref")?.addEventListener("change", (e) => this._setMoneyPref(e.target.value));
    r.getElementById("tendall")?.addEventListener("click", this._once("tendall", () => this._tendAll()));
    // Edit Entry: another event shows that event's boxes (drawn again; the boxes both have keep what was typed)
    r.getElementById("le_event")?.addEventListener("change", (e) => { s.leEv = { uid: s.editLog, v: e.target.value }; this._render(); });
    r.getElementById("searchbtn")?.addEventListener("click", () => { Object.assign(s, { modal: "search", open: null, editing: null, editLog: null, confirmDel: null }); this._render(); setTimeout(() => r.getElementById("sq")?.focus(), 30); });
    r.getElementById("sq")?.addEventListener("input", (e) => { s.sq = e.target.value; this._render(); });
    r.getElementById("addbtn")?.addEventListener("click", () => {
      Object.assign(s, { modal: "add", open: null, editing: null, editLog: null, newMixed: false });
      this._render();
      setTimeout(() => r.getElementById("newname")?.focus(), 50);
    });
    r.getElementById("addgo")?.addEventListener("click", this._once("add", () => this._add(), () => (r.getElementById("newname") ? r.getElementById("newname").value.trim() : "")));
    if (this._ig()) this._ig().bind(this, b);
    if (!b) return;
    // Edit remembers the bin as it was when it opened (see _saveBin)
    r.getElementById("editbtn")?.addEventListener("click", () => { s.editing = b.summary; s.edMixed = null; s.edBase = { uid: b.uid, desc: (this._items(I_BINS).find((x) => x.uid === b.uid) || {}).description || "{}" }; this._render(); });
    r.getElementById("edcancel")?.addEventListener("click", () => { if (!this._cancelOk()) return; s.editing = null; s.edBase = null; s.edMixed = null; this._render(); });
    r.getElementById("edsave")?.addEventListener("click", () => this._saveBin(b));
    r.getElementById("archbtn")?.addEventListener("click", () => this._archiveBin(b));
    r.querySelectorAll("[data-arrive]").forEach((el) => el.addEventListener("click", () => { s.arriving = el.dataset.arrive; this._render(); }));
    r.getElementById("oarrcancel")?.addEventListener("click", () => { s.arriving = null; this._render(); });
    r.getElementById("oarrsave")?.addEventListener("click", this._once(`arr:${b.summary}`, () => this._arrive(r.getElementById("oarrsave").dataset.uid, b.summary)));
    r.querySelectorAll("[data-cancelord]").forEach((el) => el.addEventListener("click", () => this._cancelOrder(el.dataset.cancelord)));
    r.getElementById("editcare")?.addEventListener("click", () => { const c = b._d.care && typeof b._d.care === "object" && !b._d.care.error ? b._d.care : {}; s.editCare = b.summary; s.careBase = { uid: b.uid, care: { ...c } }; this._render(); });
    r.getElementById("cecancel")?.addEventListener("click", () => { if (!this._cancelOk()) return; s.editCare = null; this._render(); });
    r.getElementById("cesave")?.addEventListener("click", () => this._saveCare(b));
    if (b && !s.modal) this._jobBind(b); // (Add A Job)
    r.getElementById("recentmore")?.addEventListener("click", () => { s.recentN = Math.max(12, +s.recentN || 12) + 12; this._render(); });
    r.getElementById("binphoto")?.addEventListener("click", () => this._binPhoto(b));
    r.getElementById("rr")?.addEventListener("click", this._once("rr", () => this._research(b.summary)));
    r.getElementById("binsold")?.addEventListener("click", () => {
      Object.assign(s, { modal: "sale", open: null, saleType: "Sold", saleFor: b.summary, saleCat: "Isopods", confirmDel: null, editing: null, editLog: null });
      this._render();
    });
    r.getElementById("probclr")?.addEventListener("click", this._once(`q:${b.summary}:Problem Cleared`, () => this._quickLog(b.summary, "Problem Cleared")));
    r.querySelectorAll("[data-q]").forEach((el) => el.addEventListener("click", this._once(`q:${b.summary}:${el.dataset.q}`, () => (el.dataset.q === "Misted & Fed" ? this._tendBin(b.summary, true) : this._quickLog(b.summary, el.dataset.q)))));
    // Problem Kind / Cause Of Loss chips: one at a time, a second tap lets go (no redraw, so typed boxes stay)
    r.querySelectorAll("[data-fkind]").forEach((el) => el.addEventListener("click", () => {
      const on = !el.classList.contains("on");
      r.querySelectorAll("[data-fkind]").forEach((x) => { x.classList.toggle("on", x === el && on); x.setAttribute("aria-pressed", String(x === el && on)); });
    }));
    // the less common kinds wait behind More… (one tap shows them all)
    r.getElementById("fkmore")?.addEventListener("click", (e) => { r.querySelectorAll("[data-fkind].fkx").forEach((x) => { x.style.display = ""; }); e.currentTarget.remove(); });
    // What Was Fed: a chip fills the box (typing another food lets the chips go)
    const ffood = r.getElementById("ffood");
    const markFood = () => r.querySelectorAll("[data-ffood]").forEach((x) => { const on = !!ffood && x.dataset.ffood.toLowerCase() === ffood.value.trim().toLowerCase(); x.classList.toggle("on", on); x.setAttribute("aria-pressed", String(on)); });
    r.querySelectorAll("[data-ffood]").forEach((el) => el.addEventListener("click", () => { if (ffood) ffood.value = ffood.value.trim().toLowerCase() === el.dataset.ffood.toLowerCase() ? "" : el.dataset.ffood; markFood(); }));
    ffood?.addEventListener("input", markFood);
    if (ffood) markFood(); // (a redraw puts back what the box held: the chips show it, Duet D2 L5)
    // Keep Lines Pure: the Into box says at once when the bin picked is another species or line
    const fsp = r.getElementById("fsplit"), fwarn = r.getElementById("fsplitwarn");
    if (fsp && fwarn) {
      const warn = () => {
        fwarn.innerHTML = this._splitWarnHtml(b.summary, fsp.value) + (fsp.value === I_NEW_BIN ? this._freeNotice(b._d && b._d.kind) : "");
        // the New Bin Name box only while ➕ New Bin is picked (an existing bin needs no name)
        const nbx = r.getElementById("fsplitnewl") || r.getElementById("fsplitnew"); if (nbx) nbx.style.display = fsp.value === I_NEW_BIN ? "" : "none";
        r.getElementById("fsplitnewbtn")?.addEventListener("click", (e) => {
          fsp.value = I_NEW_BIN; fsp.dispatchEvent(new Event("change", { bubbles: true }));
          const nb = r.getElementById("fsplitnew"); if (nb) { nb.value = e.currentTarget.dataset.name || ""; nb.focus(); }
          this._toast(`➕ New Bin: ${e.currentTarget.dataset.name || ""}`);
        });
      };
      fsp.addEventListener("change", warn); warn(); setTimeout(warn, 0);
    }
    // a new kind of entry starts clean (only the date is kept)
    r.getElementById("ev")?.addEventListener("change", (e) => { s.ev = e.target.value; this._skipIds = /^(qty|fnote)$/; this._render(); });
    const logSig = () => ["ev", "qty", "fnote", "fdate"].map((id) => (r.getElementById(id) ? r.getElementById(id).value.trim() : "")).join("\u0001");
    r.getElementById("logbtn")?.addEventListener("click", this._once(`log:${b.summary}`, () => this._logForm(b), logSig));
  }
}

/* ---- earthy / witchy theme (moss, parchment, gold) ---- */
const I_THEME = `
:host { --w-bg1: #1b241d; --w-moss: #3f5a3a; --w-leaf: #8fae6b; --w-gold: #c9a45c; --w-parch: #efe6d0; --w-ink: #e9e2cf; --w-soft: #b3ab94; --w-terra: #b8643f; --t-accent: var(--w-gold); font-family: system-ui, sans-serif; }
ha-card { background: radial-gradient(ellipse at top left, #2f4029 0%, var(--w-bg1) 55%), var(--w-bg1); color: var(--w-ink); border-radius: 18px; border: 1px solid #4b5f40; box-shadow: inset 0 0 40px rgba(0,0,0,.35); padding: 20px; }
.head { align-items: center; }
.title { font-family: "Cormorant Garamond", "Cinzel", Georgia, "Times New Roman", serif; font-size: 1.7em; font-weight: 600; color: var(--w-gold); letter-spacing: .03em; margin-bottom: 4px; }
.big { font-family: Georgia, serif; color: var(--w-parch); font-weight: 500; font-style: italic; font-size: 1.3em; }
.muted, .tsub, .kv span:first-child { color: var(--w-soft); }
/* Due first (AGENTS.md rule 10): the due line is the bigger, bold line; .kv span:first-child (0,2,1) would mute it, so these come after it and outweigh it */
.kv span.duebig { color: inherit; font-size: 1.1em; font-weight: 700; } .kv span.duebig.bad { color: #e2a45c; } .kv span.duebig.neg { color: #d9825b; }
.grid { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); }
.tile { background: linear-gradient(160deg, #2e3b29, #232d20); color: var(--w-ink); border: 1px solid #4b5f40; border-radius: 14px; padding: 12px 14px; box-shadow: 0 2px 8px rgba(0,0,0,.35); transition: transform .12s ease; }
.tile:active { transform: scale(.97); }
.tile.done { border: 1px solid var(--w-leaf); border-left: 4px solid var(--w-leaf); }
.tile.due { border: 1px solid #7a5a3a; border-left: 4px solid var(--w-terra); }
.temoji { font-size: 1.6em; line-height: 1; margin-bottom: 4px; filter: saturate(.85); }
.tname { font-family: Georgia, serif; color: var(--w-parch); font-weight: 600; }
button.primary { background: var(--w-moss); color: var(--w-parch); border: 1px solid var(--w-gold); border-radius: 10px; padding: 10px 16px; box-shadow: 0 2px 8px rgba(0,0,0,.35); }
button.primary.alt { background: rgba(63,90,58,.28); color: var(--w-parch); border: 1px solid #5c6e4e; box-shadow: none; }
button.primary:disabled { opacity: .6; }
.overlay { background: rgba(10,14,10,.6); backdrop-filter: blur(2px); }
.modal { background: linear-gradient(170deg, #263222, #1b241d); color: var(--w-ink); border-radius: 18px; border: 1px solid var(--w-gold); }
.mtitle { font-family: "Cormorant Garamond", Georgia, serif; color: var(--w-gold); font-weight: 600; font-size: 1.5em; }
.msub { color: var(--w-soft); font-style: italic; }
.x { color: var(--w-soft); }
.qb { background: #2e3b29; color: var(--w-parch); border: 1px solid #4b5f40; border-radius: 12px; }
.qb.on { border-color: var(--w-leaf); background: #33452b; }
.sect { font-family: Georgia, serif; color: var(--w-gold); letter-spacing: .12em; }
.sect2 { font-family: Georgia, serif; color: var(--w-gold); border-bottom: 1px solid #36452f; padding-bottom: 6px; font-weight: 600; }
.kv { border-bottom: 1px solid #36452f; }
.care { background: var(--w-parch); color: #3a3226; border-radius: 10px; padding: 10px 12px; border: 1px solid #d6c7a1; box-shadow: inset 0 0 12px rgba(120,90,40,.15); margin-top: 10px; }
.ct { font-family: Georgia, serif; color: #6b4a1f; font-weight: 600; margin-bottom: 2px; }
.sci { font-family: Georgia, serif; font-style: italic; color: var(--w-leaf); font-weight: 600; }
.looks { color: var(--w-parch); margin-top: 2px; }
.note, .notes, .answer { background: #2a3626; border: 1px solid #5a6e48; border-radius: 12px; color: var(--w-ink); }
.note { padding: 10px; }
select, input, textarea, .ask textarea { color-scheme: dark; background: #1f291c; color: var(--w-parch); border: 1px solid #4b5f40; border-radius: 10px; }
select:focus, input:focus, textarea:focus, .ask textarea:focus { outline: none; border-color: var(--w-gold); }
.logline { border-bottom: 1px solid #36452f; }
.link { color: var(--w-gold); }
.link.danger { color: #d9825b; }
.good, .pos { color: var(--w-leaf); }
.bad, .banner { color: #e2a45c; }
.banner { background: rgba(184,100,63,.22); border: 1px solid rgba(184,100,63,.45); }
.probban .small { font-weight: 400; margin-top: 4px; } .probban button { margin-top: 8px; }
.neg { color: #d9825b; }
.badge { background: #2e3b29; color: var(--w-gold); border: 1px solid #4b5f40; }
.badge.warn { background: rgba(184,100,63,.22); color: #e2a45c; }
.logedit { border-color: var(--w-gold); }
button.money, .money { background: linear-gradient(160deg, #2b3826, #202a1e); border: 1px solid #4b5f40; color: var(--w-ink); margin-top: 10px; }
.money .big { color: var(--w-parch); font-style: normal; }
.wk { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 4px; }
.wkc { display: flex; flex-direction: column; align-items: center; min-width: 44px; padding: 4px 2px; border-radius: 10px; border: 1px solid #4b5f40; background: #222c1f; }
.wkc b { font-size: 1.1em; }
.wkc small { font-size: .7em; color: var(--w-soft); }
.wkc.y { border-color: var(--w-leaf); color: var(--w-leaf); }
.wkc.n { border-color: var(--w-terra); color: #d9825b; }
`;

// the count rule, for tests (kept in step with script.isopod_log)
IsopodRoomCard.countParse = countParse;
IsopodRoomCard.IsoLogic = IsoLogic;
/* ---- parts I_THEME doesn't cover, in its own colors (I_THEME itself stays as it is) ---- */
const I_EXTRA = `
.tthumb { pointer-events: none; }
.grow { width: 100%; height: 70px; display: block; margin: 4px 0 2px; }
.srow { display: block; width: 100%; text-align: left; margin: 0 0 6px; padding: 10px 12px; border-radius: 12px; border: 1px solid #4b5f40; background: #2e3b29; color: var(--w-parch); font: inherit; cursor: pointer; min-height: 44px; }
#sq { width: 100%; margin-bottom: 8px; box-sizing: border-box; }
.phbanner { flex: 1 1 100%; max-height: 180px; overflow: hidden; border-radius: 12px; cursor: pointer; }
.phbanner[hidden] { display: none; }
.phbanner img { width: 100%; max-height: 180px; object-fit: cover; display: block; }
.phbtn { min-width: 36px; min-height: 36px; border: 1px solid var(--divider-color); border-radius: 18px; background: var(--secondary-background-color); color: var(--primary-text-color); font: inherit; cursor: pointer; padding: 0 10px; }
.phthumb:empty { display: none; }
.phthumb:not(.phbanner) { display: inline-block; width: 28px; height: 28px; border-radius: 50%; overflow: hidden; vertical-align: middle; margin-right: 6px; cursor: pointer; }
.phthumb:not(.phbanner) img { width: 100%; height: 100%; object-fit: cover; display: block; }
.phv { position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: 99999; background: rgba(0,0,0,.92); color: #fff; display: flex; flex-direction: column; outline: none; box-sizing: border-box; padding: env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px) env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px); }
.phv .pvbar { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 14px; }
.phv .pvbar button { min-width: 44px; min-height: 44px; border: 1px solid rgba(255,255,255,.4); border-radius: 22px; background: transparent; color: #fff; font: inherit; font-size: 1.1em; cursor: pointer; padding: 0 14px; }
.phv .pvbar button.danger { background: #b3261e; border-color: #b3261e; }
.phv .pvbar button:disabled { opacity: .3; }
.phv .pvimg { flex: 1 1 auto; min-height: 0; display: flex; align-items: center; justify-content: center; }
.phv .pvimg img { max-width: 100%; max-height: 100%; object-fit: contain; }
.segb.on, .mchip.on { background: var(--w-gold); border-color: var(--w-gold); color: #161f14; }
.quick .qb { white-space: normal; overflow: visible; text-overflow: clip; line-height: 1.2; overflow-wrap: break-word; }
/* rows: the label wraps instead of running under its value (shared.js keeps it on one line) */
.kv { flex-wrap: wrap; }
.kv > span:first-child { white-space: normal; flex: 1 1 40%; min-width: 0; overflow-wrap: anywhere; }
.kv > span:last-child { min-width: 0; max-width: 100%; overflow-wrap: break-word; text-align: right; margin-left: auto; }
.kv.sup > span, .kv.order > span, .kv.exrow > span { flex: 1 1 100%; text-align: left; }
.kv.sup > span:last-child, .kv.order > span:last-child, .kv.exrow > span:last-child { display: flex; flex-wrap: wrap; gap: 6px; justify-content: flex-end; align-items: center; }
.modal a { overflow-wrap: anywhere; word-break: break-word; }
/* Money: an opened entry on the grove's own colours (not the Home Assistant theme's light grey) */
button.mitem.open, .mentry { background-color: #2e3b29; color: var(--w-ink); }
.phbtn { background: #2e3b29; color: var(--w-parch); border-color: #4b5f40; }
.phthumb:not(.phbanner):empty { display: none; }
/* tap targets people use often: at least 44 px */
.kv .del, .kv button.link.small, button.x, .logedit button.primary, .modal .row2 > button.primary, .phbtn { min-height: 44px; }
.kv .del, button.x { min-width: 44px; }
input[type=date] { min-width: 0; max-width: 100%; box-sizing: border-box; }
/* Log form chips (Problem Kind, Cause Of Loss, What Was Fed) and the Keep Lines Pure note */
.lchips { display: flex; flex-wrap: wrap; gap: 8px; margin: 2px 0 8px; }
.lchips button { min-height: 48px; min-width: 48px; padding: 4px 14px; border-radius: 24px; border: 1px solid #4b5f40; background: rgba(63,90,58,.28); color: var(--w-parch); font: inherit; white-space: nowrap; cursor: pointer; }
.lchips button.on { background: var(--w-gold); border-color: var(--w-gold); color: #161f14; }
.qb .qfood { display: block; font-size: .78em; font-weight: 400; opacity: .85; }
.lwarn { margin: 4px 0 8px; }
.lwarn .small { margin: 4px 0 8px; }
.lwarn button.primary { min-height: 48px; width: 100%; }
`;

if (!customElements.get("isopod-room-card")) customElements.define("isopod-room-card", IsopodRoomCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "isopod-room-card", name: "Isopod Room", description: "Jennie's isopod bins" });
})();
