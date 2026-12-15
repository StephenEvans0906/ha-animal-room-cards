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
        catch (e) { return null; }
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
        if (Array.isArray(arr)) return arr;
        this.problems.push(`${file} was damaged`);
      }
      return [];
    }
    async load() {
      this.problems = [];
      for (const name of LISTS) this.lists[name] = await this._readList(name);
      this.meta = parseJson((await this.backend.read("meta.json")) || "{}") || {};
      return this;
    }
    async saveList(name) {
      const text = JSON.stringify(this.lists[name]);
      await this.backend.write(`${name}.json.new`, text);
      await this.backend.write(`${name}.json`, text);
    }
    async saveMeta() { await this.backend.write("meta.json", JSON.stringify(this.meta)); }
    counts() { return countsOf(this.lists); }
    isEmpty() { return LISTS.every((n) => !this.lists[n].length); }

    // Replace everything on the phone with a parsed backup.
    async importBackup(parsed) {
      if (!parsed || !parsed.ok) throw new Error("Nothing to import");
      for (const name of LISTS) { this.lists[name] = parsed.lists[name]; await this.saveList(name); }
      this.meta = { ...this.meta, importedAt: new Date().toISOString(), backupExported: parsed.exported || null };
      await this.saveMeta();
      // read it back so what we show is what's actually stored
      const check = await new Store(this.backend).load();
      const a = JSON.stringify(check.counts()), b = JSON.stringify(parsed.counts);
      if (a !== b) throw new Error("Saved data didn't match the backup when read back");
      return check.counts();
    }
    records(name) { return this.lists[name].map((it) => ({ ...it, data: parseJson(it.description) || {} })); }
  }

  function defaultBackend(g) {
    const fs = g && g.Capacitor && g.Capacitor.Plugins && g.Capacitor.Plugins.Filesystem;
    if (fs && g.Capacitor.isNativePlatform && g.Capacitor.isNativePlatform()) return capacitorBackend(fs);
    return localStorageBackend(g.localStorage);
  }

  return { Store, LISTS, parseBackup, countsOf, memoryBackend, capacitorBackend, localStorageBackend, defaultBackend, BACKUP_FORMAT, BACKUP_VERSION };
});
