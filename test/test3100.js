// Apple refuses an upload (ITMS-90626) when an App Intent's title or description says "Siri" (1.0.1 build 5019, 26 Dec 2026).
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "../app/ios/App/App/SiphonShortcuts.swift"), "utf8");
const strs = [...src.matchAll(/(?:IntentDescription\(|LocalizedStringResource = |dialog: )"([^"]*)"/g)].map((m) => m[1]);
assert.ok(strs.length >= 5, "found the intent strings");
for (const s of strs) assert.ok(!/siri/i.test(s), `no "Siri" in App Intent text: ${s}`);
console.log("test3100 ok");
