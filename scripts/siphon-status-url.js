// Points the App Store Server Notifications of Siphon, Corkbark and Leaflitter (live and sandbox, V2) at the link in $NEW_URL, then reads it back.
// The link is a private webhook: this never prints it, only whether Apple now holds it.
const { token } = require("./roomapp-ios/apple.js");
// One link serves all three: Home Assistant tells the apps apart by the bundle id inside each notice (Dec 30 2026).
const APPS = { Siphon: "6851736963", Corkbark: "6853262620", Leaflitter: "6853262657" }, URL = (process.env.NEW_URL || "").trim();
async function call(APP, method, body) {
  const r = await fetch(`https://api.appstoreconnect.apple.com/v1/apps/${APP}` + (method === "GET" ? "?fields[apps]=subscriptionStatusUrl,subscriptionStatusUrlForSandbox,subscriptionStatusUrlVersion,subscriptionStatusUrlVersionForSandbox" : ""), { method, headers: { Authorization: "Bearer " + token(), "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method}: Apple said ${r.status} ` + (j.errors || []).map((e) => e.code + " " + String(e.detail || "").replace(/https?:\/\/\S+/g, "(link)")).join(", "));
  return j;
}
(async () => {
  if (!/^https:\/\/hooks\.nabu\.casa\/\S+$/.test(URL)) throw new Error("NEW_URL secret is missing or isn't a Nabu Casa webhook link");
  console.log("::add-mask::" + URL);
  let bad = 0;
  for (const [name, APP] of Object.entries(APPS)) {
  await call(APP, "PATCH", { data: { type: "apps", id: APP, attributes: { subscriptionStatusUrl: URL, subscriptionStatusUrlForSandbox: URL, subscriptionStatusUrlVersion: "V2", subscriptionStatusUrlVersionForSandbox: "V2" } } });
  const a = (await call(APP, "GET")).data.attributes;
  for (const k of ["subscriptionStatusUrl", "subscriptionStatusUrlForSandbox"]) console.log(`${k}: ${a[k] === URL ? "new link" : "differs"} (length ${String(a[k] || "").length} vs ${URL.length}, same start ${String(a[k] || "").slice(0, 40) === URL.slice(0, 40)})`);
  console.log(`versions: ${a.subscriptionStatusUrlVersion} / ${a.subscriptionStatusUrlVersionForSandbox}`);
  const ok = a.subscriptionStatusUrl === URL && a.subscriptionStatusUrlForSandbox === URL && a.subscriptionStatusUrlVersion === "V2";
  console.log(ok ? `Apple now sends ${name}'s purchase notices (live and sandbox) to the new link.` : `::error::Apple didn't keep the new link for ${name}`);
  if (!ok) bad++;
  }
  if (bad) process.exit(1);
})().catch((e) => { console.log("::error::" + e.message); process.exit(1); });
