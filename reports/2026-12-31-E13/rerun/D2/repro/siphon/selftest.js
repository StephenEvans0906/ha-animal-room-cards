// Checks that the fuzzer's invariants catch planted damage (a wrong count, a lost entry, a half move, a network call).
const F = require("./fuzz.js");
(async () => {
  const { S } = await F.runSeed(+(process.env.SEED || 5), 60);
  const L = require("./lib.js");
  const S2 = new F.Session(3); S2.log = []; S2.photoCheck = false;
  // re-run the same 60 steps to get a live session, then damage the saved data the way a bug would
  const R = await F.runTrace(S.seed, S.trace.slice(0, 60));
  console.log("clean run:", R.fail ? "FAIL " + JSON.stringify(R.fail.fails) : "ok");
  const plants = [
    ["wrong count", (files) => { const t = JSON.parse(files["fishroom/tanks.json"]); for (const it of t) { const d = JSON.parse(it.description); const x = (d.livestock || []).find((r) => r.base && typeof r.count === "number"); if (x) { x.count += 3; it.description = JSON.stringify(d); files["fishroom/tanks.json"] = JSON.stringify(t); return true; } } }],
    ["lost entry", (files) => { const l = JSON.parse(files["fishroom/log.json"]); l.splice(0, 1); files["fishroom/log.json"] = JSON.stringify(l); return true; }],
    ["half move", (files) => { const l = JSON.parse(files["fishroom/log.json"]); const i = l.findIndex((x) => /"move":"in"/.test(x.description)); if (i < 0) return false; console.log("  (removed one half of a move)"); l.splice(i, 1); files["fishroom/log.json"] = JSON.stringify(l); return true; }],
  ];
  for (const [name, dmg] of plants) {
    const trace = S.trace.slice(0, 60).concat([{ a: "day", s: 1 }]);
    const orig = F.A.day;
    F.A.day = async (S3, r) => { if (!dmg(S3.env.files)) console.log("  (nothing to damage)"); };
    const T = await F.runTrace(S.seed, trace, { photoCheck: false });
    F.A.day = orig;
    console.log(`${name}:`, T.fail ? T.fail.fails.map((f) => `[${f.inv}] ${f.msg.slice(0, 150)}`).join(" ;; ") : "NOT CAUGHT");
  }
  // a network call
  const orig = F.A.day;
  F.A.day = async (S3) => { S3.h.w.fetch("https://example.invalid/api/services/todo/add_item").catch(() => {}); };
  const T = await F.runTrace(S.seed, S.trace.slice(0, 10).concat([{ a: "day", s: 1 }]), { photoCheck: false });
  F.A.day = orig;
  console.log("network:", T.fail ? T.fail.fails.map((f) => `[${f.inv}] ${f.msg}`).join(" ;; ") : "NOT CAUGHT");
  F.A.day = async (S3) => { const b = S3.h.w.document.createElement("button"); b.addEventListener("click", () => { throw new Error("planted error"); }); S3.h.w.document.body.appendChild(b); b.click(); S3.h.w.eval("Promise.reject(new Error('planted rejection'))"); await new Promise((r) => setTimeout(r, 20)); };
  const T2 = await F.runTrace(S.seed, S.trace.slice(0, 10).concat([{ a: "day", s: 1 }]), { photoCheck: false });
  F.A.day = orig;
  console.log("errors:", T2.fail ? T2.fail.fails.map((f) => `[${f.inv}] ${f.msg.slice(0, 80)}`).join(" ;; ") : "NOT CAUGHT");
  process.exit(0);
})();
