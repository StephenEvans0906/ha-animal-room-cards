# After launch (Jan 8-9 2027 batch): parked work

Things deliberately left until after the launch submissions. Each line says who decided and when.

## Decided: do after launch
- **Dashboards' app layout: live readings and graphs** (Stephen, Jan 1 2027). `layout: "app"` on /reptile-room/animals shows
  Corkbark's screens but not the classic card's live temperature / humidity on each animal, the off-target boxes, or the
  tap-through graph with the day/night target band (cards/shared.js history code). The classic page still works at
  /reptile-room/classic. Check the fish and isopod dashboards' app layouts for the same gap (Rule 0). Moving the
  dashboard resource pins needs Stephen's OK; never @main.
- **Siphon: Bring Back All for tanks parked at the free limit** (Stephen, Jan 1 2027; Corkbark and Leaflitter have it).
- **Nightly Android backup: check for another phone's write** before replacing the Drive file (Stephen, Jan 1 2027;
  runs while the app is open already check). Java: SiphonBackupCore / RoomBackupCore.
- **Backup ordering with a hand-set wrong phone clock** (Stephen, Jan 1 2027): use Drive's own modified time.
- **Siphon Android tablet: layout flip when the keyboard opens** (E7 #4; not a blocker).

## To check after launch
- **Corkbark Govee history gaps while the app is closed.** Readings are recorded while the app runs (Bluetooth) or checks
  Govee's cloud; if testers see overnight gaps, add background recording. Owner test builds fill graphs from Home
  Assistant's history instead (claude/k-live, Jan 1 2027).

## Ideas, not decided
- A public "Connect Home Assistant" option in the store apps. Stephen, Jan 1 2027: not at launch.
