// R8: joinGone (sync.js, d1af1ae) through planSync + the app's after-sync recount + follow-up sync (new/rlib.js sync).
// Each scenario: one side (X) changes the tank in Edit Tank, the other (Y) logs; both devices × both orders (the side that
// acted last has the newer tank record and wins). Checks: both sides the same, no two rows with one id, no two rows with
// one name, the expected rows; then a second sync changes nothing.
// Run: node r8-join.js   (REPO env)
const R = require("../new/rlib.js");
const { L, S, J, P, ent, mk, clone, sync, runIn, tankOf } = R;
const out = []; let bad = 0;
const rowsOf = (l, tid = "t") => (tankOf(l, tid).livestock || []).filter((x) => x && typeof x === "object");
const view = (l) => rowsOf(l).map((x) => `${x.name} ${J(x.count)}`).sort().join(", ");
const rids = (l) => rowsOf(l).map((x) => (x.base && x.base.rid) || "-");
const dup = (a) => a.filter((x, i) => x !== "-" && a.indexOf(x) !== i);
function editTank(l, fn, counts = []) {
  const rs = clone(rowsOf(l)); const nrs = fn(rs) || rs;
  const r = runIn(l, L.fishTankUpdate, { tank: "t", changes: { livestock: nrs } });
  if (!r.result.ok) throw new Error("Edit Tank refused: " + r.result.error);
  for (const c of counts) runIn(l, L.fishLog, { tank: "t", type: "count", what: c.name, count: c.count, note: c.from == null ? "Set in Edit Tank" : `Changed in Edit Tank (was ${c.from})`, extra: { hand: true } });
}
const log = (l, type, what, count, extra = {}) => { const r = runIn(l, L.fishLog, { tank: "t", type, what, count, ...(type === "sale" ? { price: 1 } : {}), ...extra }); if (!r.result.ok) throw new Error(`${type} ${what} refused: ${r.result.error}`); };
const ren = (from, to) => (rs) => rs.map((x) => (x.name === from ? { ...x, name: to, renamedFrom: from } : x));
const rows0 = (names) => names;
function start(kind, rowsDef = [["Neon", 10, [5, 5]], ["Guppy", 5, [5]], ["Otto", 3, [3]]]) {
  const l = mk([{ id: "t", name: "T", livestock: rowsDef.map(([n, c]) => ({ name: n, count: c })) }],
    rowsDef.flatMap(([n, , adds]) => adds.map((a, i) => ent("t", "added", n, a, `2026-0${i + 1}-01`))));
  const phone = clone(l), ha = clone(l); let b = S.baseOf(phone);
  if (kind === "based") { for (const [n, c] of rowsDef) log(phone, "count", n, c); b = sync(phone, ha, b).base; }
  return { phone, ha, b };
}
function sc(label, X, Y, want, opts = {}) {
  for (const kind of opts.kinds || ["plain", "based"]) for (const xSide of ["phone", "ha"]) for (const xFirst of [true, false]) {
    const s = start(kind, opts.rows); const x = s[xSide], y = s[xSide === "phone" ? "ha" : "phone"];
    let err = null;
    try { if (xFirst) { X(x); Y(y); } else { Y(y); X(x); } } catch (e) { err = e.message; }
    const winner = xFirst ? (xSide === "phone" ? "dashboard" : "phone") : (xSide === "phone" ? "phone" : "dashboard");
    const tag = `${label} [${kind}; ${xSide === "phone" ? "phone" : "dashboard"} edits, ${winner} record wins]`;
    if (err) { out.push(`ERROR ${tag}: ${err}`); bad++; continue; }
    const r1 = sync(s.phone, s.ha, s.b);
    const pv = view(s.phone), hv = view(s.ha), pr = rids(s.phone), hr = rids(s.ha);
    const names = rowsOf(s.phone).map((r) => r.name);
    const w = typeof want === "function" ? want(winner) : want;
    const probs = [];
    if (pv !== hv) probs.push(`sides differ`);
    if (dup(pr).length || dup(hr).length) probs.push(`shared id ${J(dup(pr).concat(dup(hr)))}`);
    if (dup(names).length) probs.push(`two rows named ${J(dup(names))}`);
    if (w != null && pv !== w) probs.push(`want ${J(w)}`);
    const r2 = sync(s.phone, s.ha, r1.base);
    if (view(s.phone) !== pv || view(s.ha) !== hv) probs.push(`second sync moved: ${view(s.phone)} | ${view(s.ha)}`);
    if (probs.length) bad++;
    out.push(`${probs.length ? "WRONG" : "OK   "} ${tag}: ${pv}${pv !== hv ? " | " + hv : ""}${probs.length ? "   (" + probs.join("; ") + ")" : ""}` + (probs.length || opts.verbose ? `\n      rids ${J(pr)} | ${J(hr)} · notes ${J(r1.recount.notes)}${r2.recount.notes.length ? " · 2nd " + J(r2.recount.notes) : ""}` : ""));
  }
}
// R7 blocker 1 family
sc("S1 rename Neon → Neon Tetra; other side Loss 1 Neon", (l) => editTank(l, ren("Neon", "Neon Tetra")), (l) => log(l, "loss", "Neon", 1), "Guppy 5, Neon Tetra 9, Otto 3");
sc("S2 swap Neon ↔ Guppy; other side Loss 1 Guppy", (l) => editTank(l, (rs) => rs.map((x) => (x.name === "Neon" ? { ...x, name: "Guppy", renamedFrom: "Neon" } : x.name === "Guppy" ? { ...x, name: "Neon", renamedFrom: "Guppy" } : x))), (l) => log(l, "loss", "Guppy", 1), "Guppy 10, Neon 4, Otto 3");
sc("S2b swap Neon ↔ Guppy; other side Loss 1 Neon", (l) => editTank(l, (rs) => rs.map((x) => (x.name === "Neon" ? { ...x, name: "Guppy", renamedFrom: "Neon" } : x.name === "Guppy" ? { ...x, name: "Neon", renamedFrom: "Guppy" } : x))), (l) => log(l, "loss", "Neon", 1), "Guppy 9, Neon 5, Otto 3");
sc("S3 remove Guppy + rename Neon → Guppy in one save; other side Loss 1 Neon", (l) => editTank(l, (rs) => ren("Neon", "Guppy")(rs.filter((x) => x.name !== "Guppy"))), (l) => log(l, "loss", "Neon", 1), "Guppy 9, Otto 3");
sc("S3b remove Guppy + rename Neon → Guppy; other side Loss 1 Guppy (the removed row)", (l) => editTank(l, (rs) => ren("Neon", "Guppy")(rs.filter((x) => x.name !== "Guppy"))), (l) => log(l, "loss", "Guppy", 1), "Guppy 10, Otto 3");
sc("S3c remove Guppy + rename Neon → Guppy; other side Added 2 Guppy (the removed row)", (l) => editTank(l, (rs) => ren("Neon", "Guppy")(rs.filter((x) => x.name !== "Guppy"))), (l) => log(l, "added", "Guppy", 2), null);
sc("S4 rename on both sides: Neon → Neon A here, Neon → Neon B there", (l) => editTank(l, ren("Neon", "Neon A")), (l) => editTank(l, ren("Neon", "Neon B")), null);
sc("S4b rename on both sides + logs: Neon → Neon A & Loss 1 Neon A; Neon → Neon B & Loss 2 Neon B", (l) => { editTank(l, ren("Neon", "Neon A")); log(l, "loss", "Neon A", 1); }, (l) => { editTank(l, ren("Neon", "Neon B")); log(l, "loss", "Neon B", 2); }, null);
sc("S5 rename Otto → Platy here; new row Platy 4 added there", (l) => editTank(l, ren("Otto", "Platy")), (l) => editTank(l, (rs) => rs.concat([{ name: "Platy", count: 4, fresh: true }]), [{ name: "Platy", count: 4 }]), null);
sc("S5b rename Otto → Platy here; new row Platy 'lots' added there", (l) => editTank(l, ren("Otto", "Platy")), (l) => editTank(l, (rs) => rs.concat([{ name: "Platy", count: "lots", fresh: true }])), null);
sc("S6 same new kind in Edit Tank: Platy 4 here, Platy 'lots' there", (l) => editTank(l, (rs) => rs.concat([{ name: "Platy", count: 4, fresh: true }]), [{ name: "Platy", count: 4 }]), (l) => editTank(l, (rs) => rs.concat([{ name: "Platy", count: "lots", fresh: true }])), null);
sc("S6b same new kind in Edit Tank, no count on either side", (l) => editTank(l, (rs) => rs.concat([{ name: "Platy", count: "", fresh: true }])), (l) => editTank(l, (rs) => rs.concat([{ name: "Platy", count: "", fresh: true }])), null);
sc("S7 same new kind by Added: Added 4 Platy here, Added 6 Platy there", (l) => log(l, "added", "Platy", 4), (l) => log(l, "added", "Platy", 6), "Guppy 5, Neon 10, Otto 3, Platy 10");
sc("S8 remove Otto + add a new Otto 7 here; remove Otto + add a new Otto 2 there", (l) => editTank(l, (rs) => rs.filter((x) => x.name !== "Otto").concat([{ name: "Otto", count: 7, fresh: true }]), [{ name: "Otto", count: 7 }]), (l) => editTank(l, (rs) => rs.filter((x) => x.name !== "Otto").concat([{ name: "Otto", count: 2, fresh: true }]), [{ name: "Otto", count: 2 }]), null);
sc("S8b remove Otto + add a new Otto 'lots' here; Loss 1 Otto there", (l) => editTank(l, (rs) => rs.filter((x) => x.name !== "Otto").concat([{ name: "Otto", count: "lots", fresh: true }])), (l) => log(l, "loss", "Otto", 1), "Guppy 5, Neon 10, Otto \"lots\"");
// non-Latin and emoji
const NL = [["Неон", 10, [5, 5]], ["🦐", 5, [5]], ["ネオン", 3, [3]], ["Ελληνικός Σ", 4, [4]]];
sc("S9 renames Неон → Неон Тетра, 🦐 → 🦐🦐; other side Loss 1 Неон, Loss 1 🦐", (l) => editTank(l, (rs) => ren("🦐", "🦐🦐")(ren("Неон", "Неон Тетра")(rs))), (l) => { log(l, "loss", "Неон", 1); log(l, "loss", "🦐", 1); }, "Ελληνικός Σ 4, Неон Тетра 9, ネオン 3, 🦐🦐 4", { rows: NL });
sc("S9b swap ネオン ↔ Ελληνικός Σ; other side Loss 1 ネオン", (l) => editTank(l, (rs) => rs.map((x) => (x.name === "ネオン" ? { ...x, name: "Ελληνικός Σ", renamedFrom: "ネオン" } : x.name === "Ελληνικός Σ" ? { ...x, name: "ネオン", renamedFrom: "Ελληνικός Σ" } : x))), (l) => log(l, "loss", "ネオン", 1), "Ελληνικός Σ 2, Неон 10, ネオン 4, 🦐 5", { rows: NL });
sc("S9c remove 🦐 + rename Неон → 🦐; other side Loss 1 Неон", (l) => editTank(l, (rs) => ren("Неон", "🦐")(rs.filter((x) => x.name !== "🦐"))), (l) => log(l, "loss", "Неон", 1), "Ελληνικός Σ 4, ネオン 3, 🦐 9", { rows: NL });
// winner never touched the row (base-less there)
sc("S10 rename Neon → Neon Tetra + add a new Neon 'lots' here; Loss 1 Otto there", (l) => editTank(l, (rs) => ren("Neon", "Neon Tetra")(rs).concat([{ name: "Neon", count: "lots", fresh: true }])), (l) => log(l, "loss", "Otto", 1), "Guppy 5, Neon \"lots\", Neon Tetra 10, Otto 2");
sc("S11 remove Neon + add a new Neon 'lots' here; Loss 1 Otto there", (l) => editTank(l, (rs) => rs.filter((x) => x.name !== "Neon").concat([{ name: "Neon", count: "lots", fresh: true }])), (l) => log(l, "loss", "Otto", 1), "Guppy 5, Neon \"lots\", Otto 2");
sc("S12 remove Neon here; rename Neon → Neon Tetra there", (l) => editTank(l, (rs) => rs.filter((x) => x.name !== "Neon")), (l) => editTank(l, ren("Neon", "Neon Tetra")), "Guppy 5, Otto 3");
sc("S12b remove Neon here; rename Neon → Neon Tetra and Loss 1 Neon Tetra there", (l) => editTank(l, (rs) => rs.filter((x) => x.name !== "Neon")), (l) => { editTank(l, ren("Neon", "Neon Tetra")); log(l, "loss", "Neon Tetra", 1); }, "Guppy 5, Otto 3");
sc("S13 rename Guppy → Neon Tetra here; rename Neon → Neon Tetra there", (l) => editTank(l, ren("Guppy", "Neon Tetra")), (l) => editTank(l, ren("Neon", "Neon Tetra")), null);
sc("S14 rename Neon → Platy here; new row Neon 'lots' there (the name the rename left)", (l) => editTank(l, ren("Neon", "Platy")), (l) => editTank(l, (rs) => rs.concat([{ name: "Neon 2", count: "lots", fresh: true }])), "Guppy 5, Neon 2 \"lots\", Otto 3, Platy 10");
sc("S15 chain rename Neon → Guppy2 then Guppy → Neon (two saves) here; Loss 1 Guppy there", (l) => { editTank(l, ren("Neon", "Guppy2")); editTank(l, ren("Guppy", "Neon")); }, (l) => log(l, "loss", "Guppy", 1), "Guppy2 10, Neon 4, Otto 3");
console.log(out.join("\n")); console.log(`${bad} problem(s)`);
require("fs").writeFileSync(require("path").join(__dirname, "out/r8-join" + (process.env.TAG || "") + ".txt"), out.join("\n") + `\n${bad} problem(s)\n`);
