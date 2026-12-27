const L = require("/root/w/d9U/repro/lib.js"); const M = require("/root/w/d9U/repro/sip-make.js");
(async () => {
  const h = await L.boot({ read: L.dirReader(process.argv[2]), label: "old", ios: process.argv[3] === "ios" });
  const miss = await M.makeOld(h);
  console.log("MISS", miss); console.log("errors", h.errors);
  console.log(JSON.stringify(M.seen(h), null, 0));
  console.log(L.logs(h).length, "log entries"); console.log(L.tanks(h).map(t=>t.summary+" "+JSON.stringify({size:t.size,volume:t.volume,volumeUnit:t.volumeUnit,dimL:t.dimL})).join("\n"));
  process.exit(0);
})();
