// Devices for the Z3 harness: Phone (Store + LocalHass + the app's sync flow) and Dash (the dashboard card's save path).
const L = require("./z3lib.js");
const { S, FS, FL, LH, J, P, clone, REAL, as, CARD, Killed, killableBackend, rowsNow } = L;

const OWED_FILE = "recount-owed.json";

class Phone {
  constructor(name, ha, R, skew, out) {
    Object.assign(this, { name, ha, R, skew, out, files: {}, online: true, signed: true, waiting: false, shownSig: null, recountResync: 0, dirty: false, syncs: 0, dead: false, fault: null, syncingFlag: false, busy: false });
    this.backend = killableBackend(this.files, R);
    this.imports = 0;
  }
  async start() {
    this.backend.budget = Infinity; this.backend.dead = false; this.dead = false;
    this.store = await as(this, () => new FS.Store(this.backend).load());
    this.local = LH.createLocalHass(this.store, FL, { onChange: () => { if (!this.syncingFlag) this.dirty = true; } });
    this.waiting = false; this.shownSig = null; this.recountResync = 0; this.busy = false; // the app starts fresh: no plan shown
    return this;
  }
  // the app was killed (or stopped): start it again, as app.js line 1069 + haStart (line 872) do
  async restart({ sync = true } = {}) {
    this.out.restarts++;
    await this.start();
    if (sync && this.signed && this.online) return this.haSync();
    return this.owedRecount();
  }
  readJson(f) { const t = this.files[f]; if (!t) return null; try { return JSON.parse(t); } catch (e) { return null; } }
  // app.js 545-548
  async owedWrite(before) {
    if (this.readJson(OWED_FILE)) return;
    await this.store.backend.write(OWED_FILE, JSON.stringify({ at: Date.now(), rows: (before && before.rows) || [], gone: (before && before.gone) || {}, goneAt: (before && before.goneAt) || {} }));
  }
  // app.js 549-569
  async recountAfterSync(r, before) {
    const again = Date.now() - this.recountResync < 60000; this.recountResync = 0;
    try {
      if (!r || r.status !== "done") return;
      const byList = (r.counts && r.counts.byList) || {}, n = (o) => Object.values(o || {}).some((v) => v && (typeof v === "object" ? Object.values(v).some(Boolean) : v));
      const owed = this.readJson(OWED_FILE);
      if (!owed && !r.changedPhone && !n(byList.toHA) && !n(byList.toPhone)) return;
      if (owed) { before = owed; this.out.owedUsed = (this.out.owedUsed || 0) + 1; }
      const res = await this.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_recount", service_data: { rows: (before && before.rows) || [], gone: (before && before.gone) || {}, goneAt: (before && before.goneAt) || {} }, return_response: true });
      const out = res && res.response;
      if (!out || !out.ok) throw new Error((out && out.error) || "no answer");
      await this.store.backend.write(OWED_FILE, "").catch(() => {});
      if (out.changed && out.changed.length && !again) { this.recountResync = Date.now(); this.dirty = true; this.out.followUps++; }
      if (out.notes && out.notes.length) this.out.recountNotes.push(...out.notes);
    } catch (e) {
      this.out.recountFails++;
      this.lastToast = "⚠️ Counts Not Rechecked After Sync: Tap Sync Now To Try Again";
    }
  }
  async owedRecount() { if (!this.readJson(OWED_FILE)) return { status: "none" }; await this.recountAfterSync({ status: "done", counts: {}, changedPhone: false }, null); return { status: "owed-recount" }; }
  // app.js haSync (581-660), without the screen. Returns {status, r?, err?}
  async haSync({ manual = false, approve = false, checks = null } = {}) {
    if (!this.signed || this.busy || this.dead) return { status: "skip" };
    if (!manual && !approve && this.waiting) return { status: "held" }; // an automatic sync never replaces a plan waiting for OK
    if (!this.online) { this.out.offlineTries++; return { status: "offline" }; }
    return as(this, async () => {
      this.busy = true; this.syncs++; this.out.syncs++;
      const fault = this.fault; this.fault = null;
      const conn = this.ha.connect(this.name, fault, checks ? (m) => checks.onCall(this, m) : null);
      try {
        await conn.call({ type: "auth/current_user" });
        this.syncingFlag = true;
        let r; const rowsBefore = rowsNow(this.store.lists), pre = clone(this.store.lists);
        try {
          r = await S.runSync({ conn, store: this.store, lock: this.local.run, review: !approve, approved: approve ? this.shownSig : null, stop: () => false, beforeWrite: () => this.owedWrite(rowsBefore) });
          if (r.changedPhone) this.local.notify();
          if (process.env.DBGP) this._dbg("after runSync " + r.status + (r.left && r.left.length ? " left=" + r.left.length : ""));
        } finally { this.syncingFlag = false; }
        if (checks) checks.afterSync(this, r, pre, approve);
        await this.recountAfterSync(r, rowsBefore);
        if (process.env.DBGP) this._dbg("after recount");
        if (this.backend.dead) throw new Killed("killed in recount");
        if (r.status === "review") { this.shownSig = r.sig; this.waiting = true; this.out.reviews++; if (r.lost) this.out.lostReviews++; if (r.phoneWins) this.out.phoneWinsReviews++; return { status: "review", r }; }
        this.waiting = false;
        if (r.left && r.left.length) this.out.leftAfter++;
        return { status: "done", r };
      } catch (e) {
        if (e instanceof Killed || this.backend.dead) { this.dead = true; this.out.kills++; return { status: "killed" }; }
        if (e && e.code === "unreadable") return { status: "unreadable" };
        this.out.syncErrors[e.message.replace(/todo\.\w+/, "todo.X")] = (this.out.syncErrors[e.message.replace(/todo\.\w+/, "todo.X")] || 0) + 1;
        return { status: "error", err: e.message };
      } finally { this.busy = false; conn.close(); }
    });
  }
  // ZR2: DBGP=<tank id> prints that tank (archived, gear, fat) on this phone and on HA after each sync step
  _dbg(what) { const id = process.env.DBGP, g = (ls) => { const it = (ls.tanks || []).find((y) => (P(y.description) || {}).id === id); const t = it && P(it.description); return t ? J({ arch: t.archived, eq: (t.equipmentList || []).map((x) => x.name + ":" + x.last), wc: t.wcDays, fat: t.fat, upd: t.updated }) : "none"; }; console.log(`DBGP ${this.name} ${what}: phone ${g(this.store.lists)} | HA ${g(this.ha.view())}`); }
  // the card on the phone: a script call or a plain todo call through LocalHass. Returns {ok, error?}
  async script(service, data) {
    return as(this, async () => {
      try {
        const res = await this.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true });
        return (res && res.response) || { ok: false, error: "No response" };
      } catch (e) { return { ok: false, error: e.message || String(e) }; }
    });
  }
  async todo(service, data) {
    return as(this, async () => { try { await this.local.hass.callService("todo", service, data); return { ok: true }; } catch (e) { return { ok: false, error: e.message || String(e) }; } });
  }
  lists() { return this.store.lists; }
}

// The dashboard card: FishRoomCard._fishRun / _fishRead from the card source, on a connection to the fake HA.
class Dash {
  constructor(name, ha, R, skew, out) { Object.assign(this, { name, ha, R, skew, out, fault: null }); }
  ctx() {
    const fault = this.fault; this.fault = null;
    const conn = this.ha.connect(this.name, fault);
    const hass = {
      local: false,
      connection: { sendMessagePromise: (m) => conn.call(m) },
      callService: (domain, service, data) => conn.call({ type: "call_service", domain, service, service_data: data }),
    };
    return { _hass: hass, _fishRead: CARD._fishRead, _config: {}, conn };
  }
  async script(service, data) {
    return as(this, async () => {
      const c = this.ctx();
      try { return await CARD._fishRun.call(c, service, data).catch((e) => ({ ok: false, error: (e && e.message) || String(e) })); } finally { c.conn.close(); }
    });
  }
  // a direct todo call (supplies: _supSubmit / _supWrite / _supDelete + _tombstone in the card)
  async todo(service, data) {
    return as(this, async () => { const c = this.ctx(); try { await c._hass.callService("todo", service, data); return { ok: true }; } catch (e) { return { ok: false, error: e.message || String(e) }; } finally { c.conn.close(); } });
  }
  async todoSeq(calls) { // several calls on one connection (delete + its marker)
    return as(this, async () => { const c = this.ctx(); const res = []; try { for (const [s, d] of calls) { try { await c._hass.callService("todo", s, d); res.push({ ok: true }); } catch (e) { res.push({ ok: false, error: e.message }); } } return res; } finally { c.conn.close(); } });
  }
  lists() { return this.ha.view(); }
}

module.exports = { Phone, Dash, OWED_FILE };
