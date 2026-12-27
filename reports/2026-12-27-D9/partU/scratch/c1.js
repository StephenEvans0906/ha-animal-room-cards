const C = require("/root/w/d9U/repro/cork-lib.js");
(async () => { const h = await C.boot(process.argv[2]); const miss = await C.make(h); console.log("errors", h.errors); console.log(JSON.stringify(C.seen(h))); console.log(C.recs(C.keepStore(h),"log").map(x=>x.s).join(" | ")); process.exit(0); })().catch(e=>{console.error(e);process.exit(1)});
