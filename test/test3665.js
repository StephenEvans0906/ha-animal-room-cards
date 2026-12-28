// test3665: no secret reaches the output. The command line runs for real (apple.js's token, signed with a throwaway key) against
// a pretend App Store Connect loaded in place of fetch: a dry run, an --apply, and a run where Apple turns the key down. Its
// output never holds the key ID, the issuer ID, any of the .p8 text or the token it sent; a missing key value is named, not
// shown. listing.js, its mock and the listing workflows don't use the word the shipped files must not have.
const assert = require("assert"), cp = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const M = require("./asc-mock.js");
const ROOT = path.join(__dirname, ".."), SCRIPT = path.join(ROOT, "scripts/roomapp-ios/listing.js");
const sec = M.secrets(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "listing-cli-"));
const pre = path.join(tmp, "fake-apple.js"), tokens = path.join(tmp, "tokens.txt");
fs.writeFileSync(pre, `const M = require(${JSON.stringify(path.join(__dirname, "asc-mock.js"))}), fs = require("fs");
const S = M.state(), api = M.mock(S);
globalThis.fetch = async (url, opt = {}) => {
  const a = opt.headers && opt.headers.Authorization; if (a) fs.appendFileSync(${JSON.stringify(tokens)}, a + "\\n");
  if (process.env.FAKE_401 && url.startsWith(M.BASE)) return { ok: false, status: 401, json: async () => ({ errors: [{ code: "NOT_AUTHORIZED", title: "Authentication credentials are missing or invalid.", detail: "Provide a properly configured and signed bearer token." }] }) };
  return api.fetch(url, opt);
};
`);
const runCli = (args, extra = {}) => cp.spawnSync(process.execPath, ["-r", pre, SCRIPT, ...args], { encoding: "utf8", cwd: ROOT, env: { PATH: process.env.PATH, ...sec, ...extra } });
const leaks = (s) => {
  const bad = [sec.KEY_ID, sec.ISSUER, "PRIVATE KEY"];
  for (const l of sec.KEY_P8.split("\n").filter((x) => x.length > 20)) bad.push(l, l.slice(10, 40));
  for (const t of fs.existsSync(tokens) ? fs.readFileSync(tokens, "utf8").split("\n").filter(Boolean) : []) bad.push(t, t.replace("Bearer ", ""), t.split(".")[2]);
  return bad.filter((b) => b && s.includes(b));
};
const dry = runCli(["corkbark"]);
assert.strictEqual(dry.status, 0, dry.stdout + dry.stderr);
assert.ok(/dry run, nothing is changed/.test(dry.stdout) && /Would change:/.test(dry.stdout), dry.stdout);
assert.ok(fs.readFileSync(tokens, "utf8").startsWith("Bearer ey"), "a real token was made and sent");
const ap = runCli(["leaflitter", "--apply", "--text-only"]);
assert.strictEqual(ap.status, 1, "Leaflitter's id isn't the pretend app's, so it stops: " + ap.stdout);
const bad = runCli(["corkbark", "--apply"], { FAKE_401: "1" });
assert.ok(bad.status === 1 && /::error::GET apps\/6853262620: Apple said 401/.test(bad.stdout), bad.stdout);
const none = runCli(["corkbark"], { KEY_P8: "" });
assert.ok(none.status === 1 && /KEY_P8 isn't set/.test(none.stdout), none.stdout);
for (const [r, what] of [[dry, "dry run"], [ap, "apply"], [bad, "401"], [none, "no key"]]) assert.deepStrictEqual(leaks(r.stdout + r.stderr), [], `${what}: no secret in the output`);
// the same in-process, with --apply going all the way (every log line and anything written to stdout)
(async () => {
  const L = require(SCRIPT), { token } = (Object.assign(process.env, sec), require("../scripts/roomapp-ios/apple.js"));
  const S = M.state(), api = M.mock(S), seen = [];
  const write = process.stdout.write.bind(process.stdout);
  process.stdout.write = (s, ...a) => { seen.push(String(s)); return true; };
  try { await L.run({ app: "corkbark", apply: true, fetch: api.fetch, token, root: M.store("corkbark", { "6.9": [["1.png", 1320, 2868]] }) }); }
  finally { process.stdout.write = write; }
  const all = seen.join("");
  assert.ok(/Done\. Nothing was submitted for review\./.test(all), all);
  const sent = api.calls.map((c) => c.auth).filter(Boolean);
  assert.ok(sent.length > 10, "requests were signed");
  for (const t of sent) assert.ok(!all.includes(t.slice(7)) && !all.includes(t.split(".")[2]), "the token isn't printed");
  for (const v of [sec.KEY_ID, sec.ISSUER, "PRIVATE KEY"]) assert.ok(!all.includes(v), "no key value printed");
  // the word the shipped files must not have
  const cm = fs.readFileSync(path.join(ROOT, "codemagic.yaml"), "utf8");
  const wf = cm.slice(cm.indexOf("# The App Store listing of Corkbark"));
  for (const [f, t] of [["listing.js", fs.readFileSync(SCRIPT, "utf8")], ["asc-mock.js", fs.readFileSync(path.join(__dirname, "asc-mock.js"), "utf8")], ["the listing workflows", wf]]) assert.ok(!new RegExp("\\bown" + "er", "i").test(t), f);
  console.log("ok test3665");
})().catch((e) => { console.error(e); process.exit(1); });
