// E16: a pretend cloud shared by two (or more) phones, and one fake backup plugin per phone (SiphonBackup / RoomBackup).
// Each plugin keeps its own phone's state (the plugin's SharedPreferences: uri, hold, lastHash, lastGood, runs, mine) as
// test/folder-rig.js's fakePlugin does (it behaves like SiphonBackupCore.java / RoomBackupCore.java), but the folder and the
// single Drive file live in `cloud`, so what one phone writes the other reads. Nothing leaves the process.
//   const cloud = mkCloud(); const pA = phonePlugin(cloud, { kit, now }); const pB = phonePlugin(cloud, { kit, now: skewed })
const J2 = (o) => JSON.parse(JSON.stringify(o));
function mkCloud() { return { trees: new Map(), files: new Map(), writes: [] }; }
const DRIVE_TREE = { uri: "content://com.google.android.apps.docs.storage/tree/abc", name: "Backups" };
const DRIVE_FILE = (name) => ({ uri: "content://com.google.android.apps.docs.storage/document/f1", name });
function phonePlugin(cloud, opts = {}) {
  const K = opts.kit;
  const clock = opts.now || (() => Date.now());
  const tag = opts.tag || "phone";
  const st = { uri: "", kind: "", name: "", hold: false, pro: false, access: true, exists: true, runs: [], lastHash: "", lastPhotosHash: "", lastGood: null, meta: null, lists: null, photos: null, mine: [] };
  const calls = [];
  const tree = () => { if (!cloud.trees.has(st.uri)) cloud.trees.set(st.uri, new Map()); return cloud.trees.get(st.uri); };
  const P = {
    st, calls, tag,
    pick: opts.pick || DRIVE_TREE,
    filePick: opts.filePick || DRIVE_FILE("Backup.json"),
    status: async () => { calls.push("status"); return J2({ uri: st.uri, kind: st.uri ? st.kind : "", hold: st.hold, name: st.name, provider: st.uri ? st.uri.split("/")[2] : "", pro: st.pro, ...(st.uri ? { access: st.access, exists: st.access ? st.exists : null } : {}), runs: st.runs, lastHash: st.lastHash, lastPhotosHash: st.lastPhotosHash, lastGood: st.lastGood, staged: st.meta, mine: st.mine }); },
    setTarget(t, kind, hold) {
      if (st.uri !== t.uri) Object.assign(st, { lastHash: "", lastPhotosHash: "", lastGood: null, runs: [] });
      Object.assign(st, { uri: t.uri, kind, hold: !!hold, name: t.name, access: true, exists: true });
    },
    pickFolder: async ({ hold } = {}) => { calls.push(`pickFolder:${!!hold}`); P.setTarget(P.pick, "tree", hold); tree(); return P.status(); },
    pickFile: async ({ existing, hold } = {}) => {
      calls.push(`pickFile:${!!existing}:${!!hold}`);
      if (!existing) cloud.files.set(P.filePick.uri, "");
      P.setTarget(P.filePick, "file", hold);
      return P.status();
    },
    configure: async ({ pro, hold }) => { calls.push(`configure:${pro}${hold != null ? `:hold=${hold}` : ""}`); if (pro != null) st.pro = !!pro; if (hold != null) st.hold = !!hold; return P.status(); },
    stage: async ({ meta, lists, photos }) => { calls.push("stage"); if (photos != null) st.photos = photos; st.lists = lists; st.meta = JSON.parse(meta); return { ok: true }; },
    backupNow: async ({ by = "app", force = false } = {}) => {
      calls.push(`backupNow:${by}:${force}`);
      const now = clock(), res = { at: now, by };
      const rec = (r) => { st.runs.push({ ...r }); st.runs = st.runs.slice(-12); return r; };
      if (!st.uri) return { ...res, ok: false, error: "no backup folder is chosen" };
      if (by === "night" && !st.pro) return { ...res, ok: false, skipped: true };
      if (!force && st.hold) return { ...res, ok: false, skipped: true, held: true };
      if (force) st.hold = false;
      if (!st.meta || !st.lists) return rec({ ...res, ok: false, error: "the data isn't ready yet: open the app once" });
      const file = st.kind === "file";
      const listsNew = force || st.meta.hash !== st.lastHash;
      const photosNew = !file && st.photos != null && st.meta.photosHash && st.meta.photosHash !== "none" && (force || st.meta.photosHash !== st.lastPhotosHash);
      if (!listsNew && !photosNew) return rec({ ...res, ok: true, skipped: true });
      if (file) { cloud.files.set(st.uri, st.lists); cloud.writes.push({ by: tag, at: now, file: st.name }); st.lastHash = st.meta.hash; st.lastGood = { at: now, name: st.name }; st.hold = false; return rec({ ...res, ok: true, name: st.name }); }
      const T = tree();
      const nm = (kind) => { let n = K.nameFor(now, kind); if (T.has(n)) n = K.nameFor(now, kind, true); return n; };
      if (listsNew) { const n = nm("lists"); T.set(n, st.lists); cloud.writes.push({ by: tag, at: now, name: n }); st.mine.push(n); st.lastHash = st.meta.hash; st.lastGood = { at: now, name: n }; res.name = n; }
      if (photosNew) { const n = nm("photos"); T.set(n, st.photos); st.mine.push(n); st.lastPhotosHash = st.meta.photosHash; res.photos = n; }
      return rec({ ...res, ok: true });
    },
    list: async () => { calls.push("list"); if (st.kind === "file") return { files: [{ name: st.name, size: String(cloud.files.get(st.uri) || "").length, modified: 0 }] }; const T = tree(); return { files: [...T.keys()].map((name) => ({ name, size: T.get(name).length, modified: 0 })) }; },
    read: async ({ name }) => { calls.push(`read:${name}`); if (st.kind === "file") return { text: cloud.files.get(st.uri) || "" }; const T = tree(); if (!T.has(name)) throw new Error(`${name} isn't in the folder any more`); return { text: T.get(name) }; },
    remove: async ({ name }) => { calls.push(`remove:${name}`); if (!K.parseName(name) || st.kind === "file") throw new Error("only the app's own backup copies can be removed"); return { ok: tree().delete(name) }; },
    forget: async () => { calls.push("forget"); Object.assign(st, { uri: "", kind: "", hold: false, name: "", lastHash: "", lastPhotosHash: "", lastGood: null, runs: [] }); return P.status(); },
  };
  return P;
}
// a store plugin (@capgo/native-purchases) for one store account, shared by every phone signed in to it
function storeAccount(products) {
  const acct = { owned: [], buys: [] };
  acct.plugin = (o = {}) => {
    const np = { listeners: {}, acks: [], offline: !!o.offline };
    np.getProducts = async ({ productType }) => { if (np.offline) throw new Error("offline"); return productType === "inapp" ? { products: [{ identifier: products.lifetime, priceString: "$59.99", price: 59.99 }] } : { products: [{ identifier: "monthly", priceString: "$2.99", price: 2.99, offerToken: "m" }, { identifier: "yearly", priceString: "$24.99", price: 24.99, offerToken: "y" }] }; };
    np.getPurchases = async ({ productType } = {}) => { if (np.offline) throw new Error("Network unavailable"); return { purchases: acct.owned.filter((p) => !productType || (productType === "subs") === (p.productIdentifier === products.sub)) }; };
    np.purchaseProduct = async (x) => { acct.buys.push(x); const t = { productIdentifier: x.productIdentifier, purchaseState: "1", purchaseToken: "tok" + acct.buys.length, isAcknowledged: false }; acct.owned.push(t); return t; };
    np.acknowledgePurchase = async (x) => { np.acks.push(x.purchaseToken); };
    np.restorePurchases = async () => {};
    np.addListener = async (ev, fn) => { np.listeners[ev] = fn; return { remove() {} }; };
    return np;
  };
  return acct;
}
module.exports = { mkCloud, phonePlugin, storeAccount, DRIVE_TREE, DRIVE_FILE };
