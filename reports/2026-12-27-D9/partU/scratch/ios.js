const L = require("/root/w/d9U/repro/lib.js");
(async () => { for (const [d, n] of [["/root/w/d9U/old-ios", "old"], ["/root/w/d9wU", "new"]]) { const h = await L.boot({ read: L.dirReader(d), ios: true }); console.log(n, !!h.w.SiphonIOS, h.errors.length); } process.exit(0); })();
