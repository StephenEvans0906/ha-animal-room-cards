// Z4 step 8: a save cut off by the app stopping, left by an OLDER build, then this build starts on those files.
// For build B in 81 (older journal format) and 82 (the format since): B's own Store and fishlogic make one Loss (log add +
// tank update) on B's data, with the storage stopping for good at write k (k = 1 .. every write the save makes). This
// build's Store then loads the files, and this build's app boots on them.
// Expected for every k: tanks and log are BOTH the old version or BOTH the new one (never the Loss without its count
// change or the other way round: that would count it twice or lose it); the app says what it did; no prompt left open.
// Run: REPO=<checkout> node OUT/repro/cutoff.js
const fs = require("fs");
const path = require("path");
const L = require("./lib");
const { tick, say, P, J, clone } = L;
const { problems, flag, prompts } = require("./z4");

function loadIn(read, file) { // a UMD file (store.js, fishlogic.js) from build B, as a module
  const m = { exports: {} }; new Function("module", "exports", "window", "self", read(file))(m, m.exports, undefined, undefined); return m.exports;
}
(async () => {
  const NewStore = loadIn(L.buildReader("new"), "app/www/store.js");
  for (const B of [81, 82]) {
    const read = L.buildReader(B);
    const S = loadIn(read, "app/www/store.js"), FL = loadIn(read, "app/www/fishlogic.js");
    // B's data: the build-82 phone from make.js (its files are plain lists any build reads)
    const ST = P(fs.readFileSync(path.join(L.OUT, "out", "state-b82.json"), "utf8"));
    const base = {}; for (const [k, v] of Object.entries(ST.files)) if (k.startsWith("fishroom/") && !/journal|before|auto-backup|sync|ha-/.test(k)) base[k.slice(9)] = v;
    // how many writes one Loss makes
    const run = async (stopAt) => {
      const files = clone(base); let n = 0, stopped = false;
      const be = S.memoryBackend(files), w = be.write.bind(be);
      be.write = async (name, text) => { n++; if (stopAt && n >= stopAt) { stopped = true; throw new Error("app stopped"); } return w(name, text); };
      const st = new S.Store(be); await st.load();
      const r = FL.SCRIPTS.fish_log(st.lists, { tank: "Planted 40", type: "loss", what: "Neon Tetra", count: 1, date: "2026-12-13" }, { now: Date.parse("2026-12-13T10:00:00") });
      if (!r.result.ok) throw new Error("loss refused: " + r.result.error);
      n = 0; try { await st.applyOps(r.ops); } catch (e) { /* cut off */ }
      return { files, writes: n, stopped };
    };
    const full = await run(0);
    say(`\n=== build ${B}: one Loss makes ${full.writes} writes ===`);
    const neon = (lists) => { const t = lists.tanks.find((x) => x.summary === "Planted 40"); return P(t.description).livestock.find((r) => r.name === "Neon Tetra").count; };
    const lossN = (lists) => lists.log.filter((x) => { const d = P(x.description); return d.type === "loss" && d.date === "2026-12-13"; }).length;
    for (let k = 1; k <= full.writes; k++) {
      const { files } = await run(k);
      const raw = clone(files); // the app boots on the files exactly as the older build left them
      const st = new NewStore.Store(NewStore.memoryBackend(files)); await st.load(); try { await st.commitLoad?.(); } catch (e) {}
      const nn = neon(st.lists), ln = lossN(st.lists);
      const state = nn === 11 && ln === 0 ? "old (not saved)" : nn === 10 && ln === 1 ? "new (finished)" : `MIXED: Neon ${nn}, Loss entries ${ln}`;
      // this build's app on the same files: what it says
      const af = {}; for (const [kk, v] of Object.entries(raw)) af[`fishroom/${kk}`] = v;
      const h = await L.boot({ read: L.buildReader("new"), files: af, label: `cut ${B}/${k}`, idb: false });
      await tick(200);
      const shown = h.card()._model().tanks.find((t) => t.name === "Planted 40").livestock.find((r) => r.name === "Neon Tetra").count;
      const msg = [h.$a("msg") && h.$a("msg").textContent.trim(), h.$a("toasttext") && h.$a("toasttext").textContent.trim(), ...h.toasts].filter(Boolean).join(" / ");
      say(`  stopped at write ${k}: ${state}; app shows Neon ${shown}${msg ? `; says: ${msg.slice(0, 200)}` : ""}${st.recovered ? " [recovered " + st.recovered + "]" : ""}${st.undone ? " [undone " + st.undone + "]" : ""} ${J(prompts(h, "cut"))}`);
      if (/MIXED/.test(state)) flag("DATA", `build ${B} save cut at write ${k}: ${state}`);
      if (shown !== nn) flag("DATA", `build ${B} cut at ${k}: app shows ${shown}, store ${nn}`);
      if (h.errors.length) flag("BROKEN", `build ${B} cut at ${k}: errors ${h.errors.join(" | ")}`);
    }
  }
  say(`\nflagged (${problems.length}):\n  ${problems.join("\n  ") || "none"}`);
  fs.writeFileSync(path.join(L.OUT, "out", "cutoff.txt"), L.log.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
