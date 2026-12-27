p = '/root/w/d9U/repro/sip-twophones.js'
s = open(p).read()
anchor = '''  say("\\nFAILS:\\n" + (fails.join("\\n") || "(none)"));'''
assert anchor in s
partB = '''  // ---- B. at the same time: both phones in sync, then both change the same records before either syncs ----
  //   main: closes the Health case as Recovered and marks the RO/DI cartridges ✓ Replaced (Room Equipment)
  //   old (a minute later): Edit Entry on the same Health case (a note); Supplies → RO/DI Cartridges → Qty 3
  //   then main syncs first, the old phone second (the order that lets the older engine decide last)
  L.setClock("2026-12-21T09:00:00");
  N = await L.boot({ read: L.newReader(), label: "main", ha, files: keep(N), ls: N.lsDump(), idb: N.idbs });
  const caseId = recs(keep(N), "log").map((x) => x.d).find((x) => x.type === "health").id;
  await N.card()._hlClose(caseId, "recovered", "2026-12-21", true); await tick(80);
  const rgN = N.card()._rgList().find((x) => x.name === "RO/DI Cartridges"); await N.card()._rgDone(rgN.uid); await tick(120);
  const wantB = { outcome: (recs(keep(N), "log").find((x) => x.d.id === caseId) || {}).d.outcome, last: (recs(keep(N), "supplies").find((x) => x.s === "RO/DI Cartridges") || {}).d.last };
  say("B: main closed the case and replaced the cartridges:", J(wantB));
  L.setClock("2026-12-21T09:01:00");
  O = await L.boot({ read: L.dirReader(OLD), label: "old", ha, files: keep(O), ls: O.lsDump(), idb: O.idbs });
  await editEntry("Quarantine 10", /Health|Not Eating|health/i, "Health case (B)", async () => { if (O.$("le_note")) L.set(O, "le_note", "B: old phone note"); });
  await closeAll(O);
  { const s0 = O.card()._model().supplies.find((x) => x.name === "RO/DI Cartridges"); if (s0) await L.act(O, "old: Supplies → RO/DI Cartridges → Qty 3", async () => { Object.assign(O.card()._state, { modal: "supply", supEdit: s0.uid, open: null }); await O.card()._render(); await tick(100); L.set(O, "sp_qty", "3"); L.click(O, "spsave"); }, { wait: 450 }); }
  await closeAll(O);
  L.setClock("2026-12-21T09:05:00");
  await syncNow(N, "main"); await syncNow(O, "old"); await syncNow(N, "main"); await syncNow(O, "old");
  const hc = (recs(keep(N), "log").find((x) => x.d.id === caseId) || {}).d || {}, rg = (recs(keep(N), "supplies").find((x) => x.s === "RO/DI Cartridges") || {}).d || {};
  say("B after the syncs, on main:", J({ case: { outcome: hc.outcome, closed: hc.closed, note: hc.note }, rodi: { last: rg.last, done: (rg.done || []).length, qty: rg.qty } }));
  check(hc.outcome === wantB.outcome && /B: old phone note/.test(hc.note || ""), "B: the case stays Recovered (main) with the old phone's note", J(hc));
  check(rg.last === wantB.last && (rg.done || []).length >= 1, "B: the cartridges stay ✓ Replaced (main) after the old phone's Qty edit", J(rg));
  check(!N.errors.length && !O.errors.length, "B: no page error", [...O.errors, ...N.errors].join("\\n"));
'''
s = s.replace(anchor, partB + anchor)
open(p, 'w').write(s)
print("ok")
