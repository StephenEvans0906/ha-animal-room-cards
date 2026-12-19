// Q3: a record Home Assistant still has, but whose name is blank (only spaces), is "left alone" according to the sync's
// note, yet the phone's copy of it is removed. index() knows the id (idOf) but skips the item before the plan, so the plan
// sees "on the phone only, unchanged since the last sync" = "Home Assistant dropped it".
// Run: node q3-blank-name-dropped.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/c2-Q";
const S = require(path.join(REPO, "app/www/sync.js"));

const rec = { id: "app-1", tankId: "90g", type: "sale", what: "Neon", count: 5, price: 20, date: "2026-12-10", ts: 1, updated: 1, v: 1 };
const phoneItem = { uid: "p1", summary: "2026-12-10 · 90g · Sale · Neon · 5 · $20", status: "needs_action", description: JSON.stringify(rec) };
const phone = { tanks: [], log: [phoneItem], supplies: [], deleted: [] };
const base = S.baseOf(phone); // last sync: both sides had it
// in Home Assistant the item's name was blanked (spaces), its record is untouched
const ha = { tanks: [], log: [{ ...phoneItem, uid: "h1", summary: "   " }], supplies: [], deleted: [] };

const plan = S.planSync({ phone, ha, base });
console.log("notes:", JSON.stringify(plan.notes));
console.log("phone ops:", JSON.stringify(plan.phoneOps));
console.log("needs review:", S.needsReview(plan, phone, ha));
const removed = plan.phoneOps.some((o) => o.op === "remove" && o.uid === "p1");
console.log(removed ? "BUG REPRODUCED: the note says left alone, but the phone's sale (with its $20) is removed without asking" : "no bug");
