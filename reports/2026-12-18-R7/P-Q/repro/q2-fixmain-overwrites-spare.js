// Q2: start-up repair of a damaged main file writes over the only good copy first.
// log.json is damaged, log.json.new is good. load() reads the good spare, then saveList("log") rewrites it:
// it writes log.json.new FIRST (the only good copy). If that write is cut off (storage full, app killed), both files
// are damaged and the next start opens with an empty log (no journal covers this write).
// Run: node q2-fixmain-overwrites-spare.js
const path = require("path");
const REPO = process.env.REPO || "/root/w/c2-Q";
const FS = require(path.join(REPO, "app/www/store.js"));

const entry = (i) => ({ uid: `u${i}`, summary: `2026-12-0${(i % 9) + 1} · 90g · Water Change`, status: "needs_action", description: JSON.stringify({ id: `app-${1000 + i}`, tankId: "90g", type: "wc", date: `2026-12-0${(i % 9) + 1}`, ts: 1000 + i, updated: 1000 + i, v: 1 }) });
const good = JSON.stringify(Array.from({ length: 40 }, (_, i) => entry(i)));

(async () => {
  const files = {
    "tanks.json": "[]", "supplies.json": "[]", "deleted.json": "[]",
    "log.json": good.slice(0, 120), // main copy torn by an earlier cut-off save
    "log.json.new": good, // spare copy whole
  };
  const mem = FS.memoryBackend(files);
  // storage that cuts off the next write of log.json.new half-way (full disk, or the app is killed mid-write)
  let cut = true;
  const backend = { ...mem, async write(name, text) { if (cut && name === "log.json.new") { cut = false; files[name] = text.slice(0, Math.floor(text.length / 2)); throw new Error("ENOSPC"); } return mem.write(name, text); } };

  const s1 = await new FS.Store(backend).load();
  console.log("start 1: log entries shown =", s1.lists.log.length, "problems =", JSON.stringify(s1.problems));
  console.log("files after start 1: log.json.new is", (() => { try { JSON.parse(files["log.json.new"]); return "whole"; } catch (e) { return "TORN"; } })(), "; log.json is", (() => { try { JSON.parse(files["log.json"]); return "whole"; } catch (e) { return "TORN"; } })());

  const s2 = await new FS.Store(mem).load(); // the app is opened again
  console.log("start 2: log entries shown =", s2.lists.log.length, "lost =", JSON.stringify(s2.lost), "problems =", JSON.stringify(s2.problems));
  console.log("log.damaged.json length:", (files["log.damaged.json"] || "").length, "(the good copy was", good.length, "chars)");
  console.log(s1.lists.log.length === 40 && s2.lists.log.length === 0 ? "BUG REPRODUCED: 40 entries lost" : "no bug");
})();
