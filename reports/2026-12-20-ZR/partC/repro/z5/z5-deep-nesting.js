// Z5 repro: a record nested a few thousand levels deep (written into Home Assistant by anyone, or put in a backup file).
// 1. Home Assistant: every sync from then on fails with "Maximum call stack size exceeded", and the app says it can't
//    reach Home Assistant. Nothing syncs, either way, until someone finds and removes that one item in Home Assistant.
// 2. Backup file: Paste (or choose the file) → Check shows nothing at all; the error only goes to the problems log.
// Run: REPO=<checkout> NODE_PATH=<checkout>/node_modules node z5-deep-nesting.js
const L = require("./lib"); const { tick, click, P, J } = L;
const fs = require("fs"), path = require("path"); const out = []; const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };
const BASE = "https://ha.example.invalid", ACCESS = "Z5ACCESS", REFRESH = "Z5REFRESH";
const ENT = { "todo.fish_tanks": "tanks", "todo.fish_log": "log", "todo.fish_supplies": "supplies", "todo.fish_deleted": "deleted" };
const DEPTH = Number(process.env.DEPTH || 6000);
const now = Date.now();
const HA = { tanks: [
  { uid: "h1", summary: "Main 40", status: "needs_action", description: J({ id: "main-40", name: "Main 40", group: "Fish", wcDays: 7, livestock: [{ name: "Neon", count: 10 }], updated: now, v: 1 }) },
  { uid: "h2", summary: "Odd", status: "needs_action", description: `{"id":"odd","name":"Odd","group":"Fish","notes":${"[".repeat(DEPTH)}${"]".repeat(DEPTH)},"updated":1,"v":1}` },
], log: [], supplies: [], deleted: [] };
class WS { constructor() { this.readyState = 1; setTimeout(() => this.onmessage({ data: J({ type: "auth_required" }) }), 2); }
  send(t) { const m = P(t), r = (x) => setTimeout(() => this.onmessage({ data: J(x) }), 1);
    if (m.type === "auth") return r({ type: "auth_ok", ha_version: "2026.12.1" });
    if (m.type === "auth/current_user") return r({ type: "result", id: m.id, success: true, result: { name: "Owner" } });
    if (m.type === "todo/item/list") return r({ type: "result", id: m.id, success: true, result: { items: HA[ENT[m.entity_id]] } });
    r({ type: "result", id: m.id, success: true, result: {} }); }
  close() {} }
(async () => {
  say(`Commit: ${require("child_process").execSync("git rev-parse --short HEAD", { cwd: L.ROOT }).toString().trim()} · nesting depth ${DEPTH}`);
  const auth = { base: BASE, clientId: "x", access: ACCESS, refresh: REFRESH, expiresAt: Date.now() + 3600e3, savedAt: Date.now() };
  const h = await L.boot({ "fishroom/owner.json": J({ unlocked: true }), "fishroom/sync-state.json": J({ base: { lists: { tanks: {}, log: {}, supplies: {} }, markers: {} }, lastSync: Date.now() - 60000 }) }, { secure: true, secureInit: { "ha-auth": J(auth) }, ws: WS, http: () => ({ status: 200, data: {} }) });
  await tick(1500);
  click(h, "dataopen", h.w.document); await tick(100); click(h, "ha_check", h.w.document); await tick(1500);
  say("1. Home Assistant has one tank whose notes are nested", DEPTH, "levels deep, and one ordinary tank (Main 40).");
  say("   Sync Now → message:", h.$a("msg").textContent);
  say("   status line:", h.$a("ha_status").textContent);
  say("   sync line on the main page:", h.$a("syncline").textContent);
  say("   tanks on the phone after the sync:", J(P(h.files["fishroom/tanks.json"]).map((x) => x.summary)), "(Main 40 never arrives)");
  // backup file
  const h2 = await L.boot({});
  const doc = { format: "fish-room-backup", version: 1, lists: { tanks: [HA.tanks[0], HA.tanks[1]], log: [], supplies: [], deleted: [] } };
  click(h2, "dataopen", h2.w.document); await tick(50); click(h2, "pasteopen", h2.w.document); h2.$a("pastetext").value = J(doc); click(h2, "pastego", h2.w.document); await tick(200);
  say("2. The same two tanks in a backup, pasted → Check:");
  say("   message shown:", h2.$a("msg").classList.contains("hidden") ? "(none)" : h2.$a("msg").textContent, "· preview shown:", !h2.$a("preview").classList.contains("hidden"));
  say("   page error:", J(h2.errors.slice(0, 1)), "· problems log:", h2.w.localStorage.getItem("fishroom/problems"));
  fs.mkdirSync(path.join(__dirname, "..", "..", "out"), { recursive: true }); fs.writeFileSync(path.join(__dirname, "..", "..", "out", "z5-deep-nesting.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.log("FATAL", e && e.stack || e); process.exit(1); });
