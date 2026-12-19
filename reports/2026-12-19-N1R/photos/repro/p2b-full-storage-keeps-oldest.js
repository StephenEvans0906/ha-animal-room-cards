// N1R copy of p2 with photo data that passes the new base64 check (the N1 data had "-" in it, now refused up front).
// Storage full while saving the 13th photo (user said Yes to "Remove The Oldest To Make Room?"):
// photos.add deletes the oldest in one transaction, then the add fails in a second one. The toast says the photo
// wasn't saved, but the oldest photo is already gone. Expected: nothing changes when the save fails. Actual: 12 -> 11.
const { J, tick, rec, IMG, IMG2, boot2 } = require("./h2.js");
(async () => {
  const lists = { tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [] })] };
  const h = await boot2(lists, { idbOpts: { quotaBytes: 12 * IMG(10).length + 5 } }); // room for exactly 12 small photos
  const PH = h.w.ARC.photos;
  for (let i = 1; i <= 12; i++) await PH.add("tank:ta", IMG(10 + i)); // the oldest is IMG(11)
  const unhandled = []; process.on("unhandledRejection", (e) => unhandled.push(String(e && e.message || e)));
  const before = await PH.list("tank:ta");
  await h.open("Main 40");
  h.w.confirm = () => true;
  PH.resize = async () => IMG2(99, 30); // the new photo is a little bigger than the oldest one
  await h.card._phSave("tank:ta", { type: "image/jpeg" }); await tick(100);
  const after = await PH.list("tank:ta");
  console.log("toast:", h.last());
  console.log("photos before:", before.length, "after:", after.length);
  console.log("oldest photo still there:", after.some((x) => x.data === IMG(11)));
  console.log("new photo saved:", after.some((x) => x.data === IMG2(99, 30)));
  console.log("unhandled promise rejections:", J(unhandled));
  console.log(after.length < before.length && /Couldn't Save/.test(h.last()) ? "RESULT: DATA (a failed save deleted the oldest photo)" : "RESULT: ok");

  // same with a plain save (fewer than 12): nothing lost, toast names the reason
  const h2 = await boot2(lists, { idbOpts: { quotaBytes: 10 } });
  h2.w.ARC.photos.resize = async () => IMG(1);
  await h2.open("Main 40");
  await h2.card._phSave("tank:ta", { type: "image/jpeg" }); await tick(60);
  console.log("plain save on a full phone, toast:", h2.last());
})().catch((e) => { console.error(e); process.exit(1); });
