// P / the update banner on test builds (GitHub release "app-latest").
const { boot, rec, tick, J } = require("./harness");
const tank = rec("Planted 29", { id: "p29", name: "Planted 29", group: "Fish", wcDays: 7, livestock: [] });
const rel = (body, apk = true) => ({ status: 200, data: { body, assets: apk ? [{ name: "fish-room.apk" }] : [] } });

(async () => {
  const out = [];
  const run = async (name, { build, answer, after }) => {
    let calls = 0;
    const h = await boot({ buildJson: build, files: { "fishroom/tanks.json": J([tank]) }, http: async (r) => { if (/api.github.com/.test(r.url)) { calls++; return typeof answer === "function" ? answer(calls) : answer; } throw new Error("offline"); } });
    await tick(100);
    let extra = "";
    if (after) extra = await after(h, () => calls);
    out.push(`${name}: banner ${h.shown("update") ? `"${h.$("update").textContent}"` : "hidden"} · GitHub asked ${calls}x${extra}`);
    h.w.close();
  };
  const test = { number: 90, commit: "abcdef0123", date: "2026-12-18" };
  await run("test build 90, release says 95", { build: test, answer: rel("Test build 95 from abc1234 (2026-12-18). Install fish-room.apk"), after: async (h) => { h.$("update").click(); await tick(50); return ` · tap opens ${J(h.opened)} · toast "${h.toast()}"`; } });
  await run("test build 90, release says 90", { build: test, answer: rel("Test build 90 from abc1234") });
  await run("test build 90, release mid-upload", { build: test, answer: rel("Uploading…") });
  await run("test build 90, notes say 95 but the APK isn't up", { build: test, answer: rel("Test build 95", false) });
  await run("Play build", { build: { ...test, store: "play" }, answer: rel("Test build 95") });
  await run("offline at start, online at resume", { build: test, answer: (n) => { if (n === 1) throw new Error("offline"); return rel("Test build 95"); }, after: async (h, c) => { await h.fire("resume", null, 100); return ` (after resume: ${c()} asks)`; } });
  await run("resume right after a check", { build: test, answer: rel("Test build 90"), after: async (h, c) => { await h.fire("resume", null, 100); return ` (after resume: ${c()} asks)`; } });
  console.log(out.join("\n"));
  require("fs").mkdirSync(__dirname + "/out", { recursive: true });
  require("fs").writeFileSync(__dirname + "/out/update.txt", out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
