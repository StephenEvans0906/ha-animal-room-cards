// E10: shared bits for the hostile-data crawls of all three apps.
const H = require("./hostile.js");
// keys that hold a keeper's own words (names, notes, buyers, prey, gear...). Their values are replaced with payloads.
const TEXTKEYS = new Set(["name", "summary", "morph", "prey", "note", "notes", "what", "buyer", "source", "vendor", "enclosure", "hets", "lineage", "label", "title", "species", "from", "platform", "caption", "brand", "location", "problem", "reason", "dose", "med", "drug", "vet", "clinic", "contact", "how", "task", "job", "food", "seller", "line", "lineFrom", "selFor", "rack", "parent", "gen", "count", "who", "shop", "store", "kindText", "text", "desc", "description2", "msg", "plant", "fish", "tank", "group2", "nick", "tag", "custom", "own", "item2", "payee", "carrier", "pack", "waitlist", "phone", "email", "address", "speciesNote", "goal", "dateText", "sizeText", "size"]);
const PAY = [...H.XSS, H.AMP, H.EMOJI, H.RTL, H.BIDI, H.ZW];
let k = 0;
const next = () => PAY[k++ % PAY.length];
// replace text values in one object (deep); returns the paths changed
function mutate(o, path = "", changed = [], keep = () => false) {
  if (!o || typeof o !== "object") return changed;
  for (const key of Object.keys(o)) {
    const v = o[key], p = path ? `${path}.${key}` : key;
    if (typeof v === "string" && TEXTKEYS.has(key) && !keep(p, v) && !/^\d{4}-\d{2}-\d{2}/.test(v)) { o[key] = `${v} ${next()}`; changed.push(p); }
    else if (Array.isArray(v)) v.forEach((x, i) => { if (typeof x === "string" && /^(notes|tags|checks|donts|callIf|hets)$/.test(key)) { v[i] = `${x} ${next()}`; changed.push(`${p}[${i}]`); } else mutate(x, `${p}[${i}]`, changed, keep); });
    else if (v && typeof v === "object") mutate(v, p, changed, keep);
  }
  return changed;
}
// which buttons are safe to tap in a crawl (nothing that deletes, buys, leaves the app or starts a file pick)
const NOTAP = /del|remove|clear|erase|reset|wipe|undo|samples|feedback|shareapp|unlink|signout|probuy|prorestore|promanage|protest|studio|purchase-?go|import|restore|forget|logout|bulk/i;
module.exports = { TEXTKEYS, PAY, mutate, NOTAP };
