// Fish Room phone database.
// Records are kept in the same shape Home Assistant's todo lists use ({uid, summary, status, description}
// where description is the record's JSON), one file per list, so the Fish Room card and the sync layer
// can use them as-is. Records are matched across devices by the `id` inside the description.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.FishStore = api;
})(typeof self !== "undefined" ? self : this, function () {
  const LISTS = ["tanks", "log", "supplies", "deleted"];
  const JOURNAL = "journal.json";
  const BACKUP_FORMAT = "fish-room-backup";
  const BACKUP_VERSION = 1;

  const parseJson = (t) => { try { return JSON.parse(t); } catch (e) { return undefined; } };
  const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);
  let uidSeq = 0;
  const newUid = () => `local-${Date.now().toString(36)}-${(++uidSeq).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  // ---- storage backends: read(name) -> text|null, write(name, text) ----
  // App: Capacitor Filesystem in the app's private data folder.
  function capacitorBackend(fs) {
    const opts = (path) => ({ path: `fishroom/${path}`, directory: "DATA", encoding: "utf8" });
    return {
      kind: "phone",
      label: "Saved in the app's private storage on this phone",
      async read(name) {
        try { const r = await fs.readFile(opts(name)); return typeof r.data === "string" ? r.data : null; }
        catch (e) {
          // "no such file" is normal (nothing saved yet). Any other failure must not look like an empty
          // list, or the next save would overwrite real data: if the file is there, report the error.
          if (typeof fs.stat === "function") {
            let there = false;
            try { await fs.stat({ path: `fishroom/${name}`, directory: "DATA" }); there = true; } catch (e2) { there = false; }
            if (there) throw new Error(`Couldn't read ${name}: ${(e && e.message) || e}`);
          }
          return null;
        }
      },
      async write(name, text) { await fs.writeFile({ ...opts(name), data: text, recursive: true }); },
    };
  }
  // Browser preview: localStorage (not for real data).
  function localStorageBackend(ls) {
    return {
      kind: "browser",
      label: "⚠️ Saved in browser storage (preview only, not the phone app)",
      async read(name) { return ls.getItem(`fishroom/${name}`); },
      async write(name, text) { ls.setItem(`fishroom/${name}`, text); },
    };
  }
  // Tests.
  function memoryBackend(files = {}) {
    return {
      kind: "memory", label: "In memory (tests)", files,
      async read(name) { return Object.prototype.hasOwnProperty.call(files, name) ? files[name] : null; },
      async write(name, text) { files[name] = text; },
    };
  }

  // ---- backup file (Export on the Fish Room page) ----
  // Returns {ok, error} or {ok, lists, counts, skipped, exported}.
  function parseBackup(text) {
    const doc = parseJson(String(text || "").trim());
    if (!isObj(doc)) return { ok: false, error: "That isn't a Fish Room backup (not readable JSON)." };
    if (doc.format !== BACKUP_FORMAT) return { ok: false, error: "That file isn't a Fish Room backup. Use the JSON Backup from Export on the Fish Room page." };
    if (typeof doc.version !== "number" || doc.version > BACKUP_VERSION) return { ok: false, error: "This backup was made by a newer version. Update the app first." };
    if (!isObj(doc.lists)) return { ok: false, error: "The backup has no data in it." };
    const lists = {}, skipped = [];
    for (const name of LISTS) {
      const src = doc.lists[name] == null ? [] : doc.lists[name];
      if (!Array.isArray(src)) return { ok: false, error: `The backup's ${name} list is damaged.` };
      const seen = new Set(), out = [];
      for (const it of src) {
        const d = isObj(it) && typeof it.description === "string" ? parseJson(it.description) : undefined;
        const id = isObj(d) && d.id != null && d.id !== "" ? String(d.id) : null;
        if (!id || !isObj(it) || typeof it.summary !== "string") { skipped.push(`${name}: ${isObj(it) && it.summary ? it.summary : "an unreadable record"}`); continue; }
        if (seen.has(id)) { skipped.push(`${name}: duplicate ${it.summary}`); continue; }
        seen.add(id);
        out.push({ uid: newUid(), summary: it.summary, status: it.status === "completed" ? "completed" : "needs_action", description: it.description });
      }
      lists[name] = out;
    }
    return { ok: true, lists, counts: countsOf(lists), skipped, exported: typeof doc.exported === "string" ? doc.exported : null };
  }

  function countsOf(lists) {
    const tanks = (lists.tanks || []).map((x) => parseJson(x.description) || {});
    const archived = tanks.filter((t) => t.archived).length;
    return {
      tanks: tanks.length, activeTanks: tanks.length - archived, archivedTanks: archived,
      log: (lists.log || []).length, supplies: (lists.supplies || []).length, deleted: (lists.deleted || []).length,
    };
  }

  // ---- the store ----
  class Store {
    constructor(backend) { this.backend = backend; this.lists = { tanks: [], log: [], supplies: [], deleted: [] }; this.meta = {}; this.problems = []; }

    // Each list is written to <name>.json.new first, then <name>.json, so a crash mid-save
    // always leaves one complete copy; load() falls back to the .new copy if the main one is damaged.
    async _readList(name) {
      for (const file of [`${name}.json`, `${name}.json.new`]) {
        const text = await this.backend.read(file);
        if (text == null) continue;
        const arr = parseJson(text);
        if (Array.isArray(arr)) {
          // the main copy was damaged and the spare one is good: repair the main copy now, so a second
          // interrupted save can't leave both damaged
          if (file.endsWith(".new") && this.problems.some((p) => p.startsWith(`${name}.json `))) await this.backend.write(`${name}.json`, text);
          return arr;
        }
        this.problems.push(`${file} was damaged`);
      }
      return [];
    }
    async load() {
      this.problems = [];
      for (const name of LISTS) this.lists[name] = await this._readList(name);
      // a save that touched several lists and didn't finish: the journal holds all of them, so finish it
      const j = parseJson((await this.backend.read(JOURNAL)) || "");
      if (isObj(j) && isObj(j.lists) && Object.keys(j.lists).every((n) => LISTS.includes(n) && Array.isArray(j.lists[n]))) {
        for (const [n, arr] of Object.entries(j.lists)) { this.lists[n] = arr; await this.saveList(n); }
        await this.backend.write(JOURNAL, "");
        this.recovered = Object.keys(j.lists);
      }
      this.meta = parseJson((await this.backend.read("meta.json")) || "{}") || {};
      return this;
    }
    async saveList(name) {
      const text = JSON.stringify(this.lists[name]);
      await this.backend.write(`${name}.json.new`, text);
      await this.backend.write(`${name}.json`, text);
    }
    // Swap in new arrays for some lists and save them. Several lists at once (a log entry plus its tank, an
    // import, a restore) go to the journal first, so a crash part-way is finished on the next start instead
    // of leaving half a change. If saving fails while the app keeps running, the old lists are put back.
    async _saveAll(next) {
      const names = Object.keys(next);
      // a journal that couldn't be cleared earlier must go before anything else is saved, or the next start
      // would replay it over newer data
      if (this._journalStuck) { await this.backend.write(JOURNAL, ""); this._journalStuck = false; }
      const journal = names.length > 1;
      if (journal) await this.backend.write(JOURNAL, JSON.stringify({ at: Date.now(), lists: next }));
      const prev = {};
      for (const name of names) { prev[name] = this.lists[name]; this.lists[name] = next[name]; }
      try { for (const name of names) await this.saveList(name); }
      catch (e) {
        Object.assign(this.lists, prev);
        try { for (const name of names) await this.saveList(name); if (journal) await this.backend.write(JOURNAL, ""); }
        catch (e2) { if (journal) this._journalStuck = true; /* the next start finishes the change from the journal */ }
        throw e;
      }
      // the change is saved; a journal that won't clear is retried before the next save
      if (journal) { try { await this.backend.write(JOURNAL, ""); } catch (e) { this._journalStuck = true; } }
    }
    async saveMeta() { await this.backend.write("meta.json", JSON.stringify(this.meta)); }
    counts() { return countsOf(this.lists); }
    isEmpty() { return LISTS.every((n) => !this.lists[n].length); }

    // Replace everything on the phone with a parsed backup.
    async importBackup(parsed) {
      if (!parsed || !parsed.ok) throw new Error("Nothing to import");
      const next = {}; for (const name of LISTS) next[name] = parsed.lists[name];
      await this._saveAll(next);
      this.meta = { ...this.meta, importedAt: new Date().toISOString(), backupExported: parsed.exported || null };
      await this.saveMeta();
      // read it back so what we show is what's actually stored
      const check = await new Store(this.backend).load();
      const a = JSON.stringify(check.counts()), b = JSON.stringify(parsed.counts);
      if (a !== b) throw new Error("Saved data didn't match the backup when read back");
      return check.counts();
    }
    // Put back whole lists (the copy saved before the last sync). Journalled, so it's all or nothing.
    async restoreLists(lists) {
      if (!isObj(lists) || !LISTS.every((n) => Array.isArray(lists[n]))) throw new Error("That saved copy is damaged");
      const next = {}; for (const n of LISTS) next[n] = lists[n].slice();
      await this._saveAll(next);
      return this.counts();
    }

    // Apply todo-list changes (from FishLogic, or the card's own todo calls) and save the lists they touch.
    // Every op is checked before anything changes, so a bad op leaves the phone data as it was.
    async applyOps(ops) {
      const next = {};
      const get = (name) => {
        if (!LISTS.includes(name)) throw new Error(`Unknown list ${name}`);
        return next[name] || (next[name] = this.lists[name].slice());
      };
      const added = [];
      for (const op of ops || []) {
        const arr = get(op.list);
        if (op.op === "add") {
          if (typeof op.summary !== "string" || !op.summary.trim()) throw new Error("An item needs a name");
          const it = { uid: newUid(), summary: op.summary, status: op.status === "completed" ? "completed" : "needs_action", description: op.description == null ? "" : String(op.description) };
          arr.push(it); added.push(it.uid);
        } else if (op.op === "update" || op.op === "remove") {
          const i = arr.findIndex((x) => x.uid === op.uid);
          if (i < 0) throw new Error(`Item not found in ${op.list}`);
          if (op.op === "remove") arr.splice(i, 1);
          else {
            const it = { ...arr[i] };
            if (op.rename != null) it.summary = String(op.rename);
            if (op.description != null) it.description = String(op.description);
            if (op.status) it.status = op.status === "completed" ? "completed" : "needs_action";
            arr[i] = it;
          }
        } else throw new Error(`Unknown change ${op.op}`);
      }
      await this._saveAll(next);
      return added;
    }
    records(name) { return this.lists[name].map((it) => ({ ...it, data: parseJson(it.description) || {} })); }
  }

  function defaultBackend(g) {
    const fs = g && g.Capacitor && g.Capacitor.Plugins && g.Capacitor.Plugins.Filesystem;
    if (fs && g.Capacitor.isNativePlatform && g.Capacitor.isNativePlatform()) return capacitorBackend(fs);
    return localStorageBackend(g.localStorage);
  }

  return { Store, LISTS, JOURNAL, parseBackup, countsOf, memoryBackend, capacitorBackend, localStorageBackend, defaultBackend, BACKUP_FORMAT, BACKUP_VERSION };
});
