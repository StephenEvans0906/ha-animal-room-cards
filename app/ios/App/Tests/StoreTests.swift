import XCTest
@testable import App

/// The widgets' and reminders' rules, the same ones Android's side follows (WidgetTapActivity, ReminderReceiver, SiphonReminders).
final class StoreTests: XCTestCase {
    private var store: SiphonStore!
    private let now = Calendar.current.date(bySettingHour: 10, minute: 0, second: 0, of: Date())!

    override func setUpWithError() throws {
        store = SiphonStore(folder: FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString))
        try write(pro: true)
    }
    override func tearDown() { try? FileManager.default.removeItem(at: store.folder) }

    private func write(pro: Bool) throws { try JSONSerialization.data(withJSONObject: Sample.file(pro: pro, now: now)).write(to: store.fileURL) }

    func testTwoTapsLogOneTapUndoes() throws {
        XCTAssertEqual(try store.tap("wc|pc", now: now), .armed)
        XCTAssertEqual(store.state().queue.count, 0)
        XCTAssertEqual(try store.tap("wc|pc", now: now.addingTimeInterval(2)), .logged)
        let q = store.state().queue
        XCTAssertEqual(q.count, 1)
        XCTAssertEqual(q[0]["date"] as? String, Day.string(now))
        XCTAssertEqual(((q[0]["row"] as? [String: Any])?["log"] as? [String: Any])?["type"] as? String, "wc", "the app gets the whole row back")
        XCTAssertEqual(try store.tap("wc|pc", now: now.addingTimeInterval(4)), .undone)
        XCTAssertEqual(store.state().queue.count, 0)
    }

    func testTheSecondTapMustComeInTime() throws {
        try store.tap("wc|pc", now: now)
        XCTAssertEqual(try store.tap("wc|pc", now: now.addingTimeInterval(6)), .armed, "too late: it asks again")
        XCTAssertEqual(try store.tap("dose|pc|easy green", now: now.addingTimeInterval(7)), .armed, "another row arms itself")
        XCTAssertEqual(try store.tap("wc|pc", now: now.addingTimeInterval(8)), .armed)
    }

    func testFreeOpenRowsAndOldFaces() throws {
        XCTAssertEqual(try store.tap("test|qt", now: now), .open(tank: "qt", form: "test"), "a water test needs its values")
        XCTAssertEqual(try store.tap("wc|pc", held: true, now: now), .ignored, "an old Logged face does nothing")
        XCTAssertEqual(try store.tap("gone|x", now: now), .ignored)
        XCTAssertEqual(try store.tap("wc|pc", now: now.addingTimeInterval(86400)), .ignored, "yesterday's rows can't be logged")
        try write(pro: false)
        XCTAssertEqual(try store.tap("wc|pc", now: now), .free)
        XCTAssertEqual(store.state().queue.count, 0)
    }

    func testTakeAndPutBack() throws {
        try store.tap("wc|pc", now: now); try store.tap("wc|pc", now: now)
        store.setOpen(Goto.pro.note)
        let r = try store.handOver()
        XCTAssertEqual(r.queue.count, 1)
        XCTAssertEqual(r.open?["pro"] as? Bool, true)
        XCTAssertTrue(store.state().queue.isEmpty)
        XCTAssertNil(store.state().open)
        try store.putBack(r.queue); try store.putBack(r.queue)
        XCTAssertEqual(store.state().queue.count, 1, "never twice")
    }

    func testManyTapsAtOnceKeepEveryRow() throws {
        let keys = (0..<40).map { "k\($0)" }
        DispatchQueue.concurrentPerform(iterations: keys.count) { i in
            let other = SiphonStore(folder: self.store.folder)
            _ = try? other.change { $0.queue.append(["key": keys[i]]) }
        }
        XCTAssertEqual(Set(store.state().queue.compactMap { $0["key"] as? String }), Set(keys))
    }

    func testCopyInBringsPhotosAndDropsOldOnes() throws {
        let from = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: from, withIntermediateDirectories: true)
        try JSONSerialization.data(withJSONObject: Sample.file(photo: true)).write(to: from.appendingPathComponent("widget.json"))
        try Data("a".utf8).write(to: from.appendingPathComponent("photo_pc.jpg"))
        try Data("old".utf8).write(to: store.folder.appendingPathComponent("photo_gone.jpg"))
        try store.copyIn(from: from)
        XCTAssertTrue(FileManager.default.fileExists(atPath: store.folder.appendingPathComponent("photo_pc.jpg").path))
        XCTAssertFalse(FileManager.default.fileExists(atPath: store.folder.appendingPathComponent("photo_gone.jpg").path))
    }

    func testLinksAndDates() {
        for g in [Goto.today, .pro, .tank("a b|c", form: "test")] { XCTAssertEqual(Goto(url: g.url), g) }
        XCTAssertNil(Goto(url: URL(string: "https://siphon-widget/today")!))
        XCTAssertEqual(Snapshot.namedCount("Water Change Due: A, B +2"), 4)
        XCTAssertEqual(Day.between("2026-03-07", "2026-03-09"), 2, "a daylight saving change is still whole days")
        XCTAssertNil(Day.parse("nope"))
    }

    func testAppGroupIsThere() {
        XCTAssertNotNil(FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: SiphonStore.group), "the app and its widgets share a folder")
    }

    // MARK: reminders

    private func plan(tasks: Int, days: Int = 14, single: Bool = false, pro: Bool = true, extra: String? = nil) -> [String: Any] {
        let list: [[String: Any]] = (0..<days).map { d in
            let at = Calendar.current.date(byAdding: .day, value: d, to: now)!.addingTimeInterval(3600)
            let rows: [[String: Any]] = (0..<tasks).map { ["key": "wc|\($0)", "tank": "\($0)", "kind": "wc", "title": "30% Water Change", "sub": "Tank \($0)", "late": d, "due": Day.string(now)] }
            return ["date": Day.string(at), "at": at.timeIntervalSince1970 * 1000, "remind": true, "title": "Siphon", "lines": ["Water Change Due: Tank"] + (extra.map { [$0] } ?? []), "tasks": rows]
        }
        return ["pro": pro, "single": single, "time": "09:30", "days": list]
    }
    private func items(_ p: [String: Any], _ s: [String: Any] = [:], at: Date? = nil) -> [ReminderSchedule.Item] { ReminderSchedule.items(plan: p, state: .init(json: s), now: at ?? now) }

    func testOneTaskIsOneNotification() {
        let i = items(plan(tasks: 1, days: 1))
        XCTAssertEqual(i.map(\.category), [ReminderSchedule.taskCategory])
        XCTAssertTrue(i[0].sound)
        XCTAssertEqual(items(plan(tasks: 1, days: 1, extra: "Supply Low: Salt")).count, 2, "the day's other news comes too")
    }

    func testNeverMoreThanIPhoneAllowsAndNoDayIsLost() {
        for n in [1, 3, 7, 20] {
            let i = items(plan(tasks: n))
            XCTAssertLessThanOrEqual(i.count, ReminderSchedule.limit)
            XCTAssertEqual(Set(i.map(\.thread)).count, 14, "\(n) tasks a day: every day still reminds")
            XCTAssertEqual(Set(i.map(\.id)).count, i.count)
        }
    }

    func testLoggedTasksAndFreeAndSingle() {
        XCTAssertTrue(items(plan(tasks: 1), ["queue": [["key": "wc|0", "date": Day.string(now)]]]).isEmpty, "logged from today's reminder: no reminder tomorrow either")
        XCTAssertEqual(items(plan(tasks: 1), ["queue": [["key": "wc|0", "date": Day.string(now, plus: -1)]]]).count, 14, "logged before it became due doesn't count")
        XCTAssertTrue(items(plan(tasks: 2, pro: false)).isEmpty)
        XCTAssertEqual(items(plan(tasks: 5, days: 2, single: true)).count, 2)
        XCTAssertTrue(items(plan(tasks: 2, days: 1), at: now.addingTimeInterval(7200)).isEmpty, "a time already past never posts at once")
    }

    func testSnooze() {
        let p = plan(tasks: 2, days: 2), later = now.addingTimeInterval(7200)
        let s: [String: Any] = ["snoozes": [["key": "wc|0", "at": later.timeIntervalSince1970 * 1000]]]
        XCTAssertEqual(items(p, s, at: now.addingTimeInterval(4000)).filter { $0.id.hasPrefix("siphon.snooze") }.count, 1, "back later today, after the day's reminder")
        XCTAssertEqual(items(p, s).filter { $0.id.hasPrefix("siphon.snooze") }.count, 0, "the day's own reminder takes it over")
        var gone = s; gone["queue"] = [["key": "wc|0", "date": Day.string(now)]]
        XCTAssertEqual(items(p, gone, at: now.addingTimeInterval(4000)).filter { $0.id.hasPrefix("siphon.snooze") }.count, 0, "logged meanwhile")
        let t = ReminderSchedule.snoozeTime(p, tomorrow: true, now: now)
        XCTAssertEqual(Day.string(t), Day.string(now, plus: 1))
        XCTAssertEqual(Calendar.current.component(.minute, from: t), 30)
    }

    func testTimeZoneTripAndNightSnooze() {
        let phx = TimeZone(identifier: "America/Phoenix")!, la = TimeZone(identifier: "America/Los_Angeles")!
        let sent = Date(timeIntervalSince1970: 1_798_300_800) // 2026-12-26 16:00 UTC: 9:00 AM in Phoenix
        XCTAssertEqual(ReminderSchedule.dayAt(date: "2026-12-26", time: "09:00", sent: sent, zone: "America/Phoenix", tz: phx), sent, "same zone: as the app sent it")
        XCTAssertEqual(ReminderSchedule.dayAt(date: "2026-12-26", time: "09:00", sent: sent, zone: nil, tz: la), sent, "an older plan without a zone")
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = la
        let t = ReminderSchedule.dayAt(date: "2026-12-26", time: "09:00", sent: sent, zone: "America/Phoenix", tz: la)
        XCTAssertEqual([cal.component(.day, from: t), cal.component(.hour, from: t), cal.component(.minute, from: t)], [26, 9, 0], "a trip: 9:00 AM where the iPhone is now")
        let p: [String: Any] = ["time": "09:30"]
        XCTAssertEqual(ReminderSchedule.snoozeTime(p, tomorrow: false, now: now), now.addingTimeInterval(7200), "daytime: in 2 hours")
        let evening = Calendar.current.date(bySettingHour: 21, minute: 0, second: 0, of: now)!
        let s = ReminderSchedule.snoozeTime(p, tomorrow: false, now: evening)
        XCTAssertEqual(Day.string(s), Day.string(now, plus: 1), "never in the night: tomorrow")
        XCTAssertEqual([Calendar.current.component(.hour, from: s), Calendar.current.component(.minute, from: s)], [9, 30], "at the reminder time")
    }

    func testLogItIsNeverTwice() throws {
        let row: [String: Any] = ["key": "wc|pc", "due": Day.string(now, plus: -3)]
        XCTAssertTrue(try SiphonNotifications.queue("wc|pc", row, in: store, now: now))
        XCTAssertFalse(try SiphonNotifications.queue("wc|pc", row, in: store, now: now))
        XCTAssertEqual(store.state().queue.first?["from"] as? String, "reminder")
    }
}
