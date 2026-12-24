import Foundation
import UserNotifications

/// Phone Reminders you can act on (Siphon Pro), the iPhone side of Android's SiphonReminders.java. The app hands over the
/// same plan (app.js remPlan): for each of the next 14 days with something due, the time, the summary lines and one task
/// per thing due. Android posts a day's reminder from an alarm; an iPhone can't run code at that moment, so every
/// notification is booked ahead with iOS and booked again whenever something changes: a new plan, a task logged on the
/// widget or from a notification, a snooze. iOS keeps at most 64 of them for one app, so the nearest days come first and
/// a later day that no longer fits gets one summary instead of one per task.
enum ReminderSchedule {
    static let prefix = "siphon.", taskCategory = "siphon.task", openCategory = "siphon.open", loggedCategory = "siphon.logged"
    static let limit = 60
    static let laterSeconds: TimeInterval = 2 * 60 * 60

    struct Item: Equatable {
        var id: String, at: Date, title: String, body: String, category: String, thread: String, sound: Bool, key: String, row: Data?
    }

    // MARK: what to book (pure: checked in SiphonTests)

    static func items(plan: [String: Any], state: SiphonStore.State, now: Date) -> [Item] {
        guard (plan["pro"] as? NSNumber)?.boolValue == true else { return [] }
        let today = Day.string(now), single = (plan["single"] as? NSNumber)?.boolValue ?? false
        let all = (plan["days"] as? [[String: Any]] ?? []).compactMap { d -> PlanDay? in PlanDay(d, plan: plan) }
        let days = all.filter { $0.remind && $0.date >= today && $0.at > now }.sorted { $0.at < $1.at }
        var out = snoozed(all, state, now)
        var room = limit - out.count
        for (i, d) in days.enumerated() where room > 0 {
            let tasks = d.tasks.filter { !state.covers($0, on: d.date) }
            // every task was logged already and the day has nothing else to say
            if tasks.isEmpty, !d.tasks.isEmpty, d.lines.count <= Set(d.tasks.map { $0["kind"] as? String ?? "" }).count { continue }
            let thread = prefix + d.date, after = days.count - i - 1
            let summary = Item(id: "\(prefix)day.\(d.date)", at: d.at, title: d.title, body: d.lines.joined(separator: "\n"), category: "", thread: thread, sound: true, key: "", row: nil)
            if single || tasks.isEmpty || tasks.count + 1 > room - after { out.append(summary); room -= 1; continue }
            // one task and nothing else to say: that notification is the reminder; more: the day's text comes with them
            let alone = tasks.count == 1 && d.lines.count <= 1
            if !alone { out.append(summary); room -= 1 }
            for t in tasks { out.append(task(t, id: "\(prefix)task.\(d.date).", at: d.at, thread: thread, sound: alone)); room -= 1 }
        }
        return out
    }

    struct PlanDay {
        let date: String, at: Date, remind: Bool, title: String, lines: [String], tasks: [[String: Any]]
        init?(_ d: [String: Any], plan: [String: Any] = [:]) {
            guard let date = d["date"] as? String, let ms = (d["at"] as? NSNumber)?.doubleValue, ms > 0 else { return nil }
            self.date = date
            at = ReminderSchedule.dayAt(date: date, time: plan["time"] as? String, sent: Date(timeIntervalSince1970: ms / 1000), zone: plan["zone"] as? String, tz: .current)
            remind = (d["remind"] as? NSNumber)?.boolValue ?? false
            title = d["title"] as? String ?? "Siphon"
            lines = (d["lines"] as? [String] ?? []).filter { !$0.isEmpty }
            tasks = (d["tasks"] as? [[String: Any]] ?? []).filter { !(($0["key"] as? String) ?? "").isEmpty }
        }
    }

    /// Snoozes still worth showing: due on that day by the plan, not logged meanwhile, and not covered by the day's own reminder.
    private static func snoozed(_ days: [PlanDay], _ state: SiphonStore.State, _ now: Date) -> [Item] {
        state.snoozes.compactMap { s in
            guard let key = s["key"] as? String, let ms = (s["at"] as? NSNumber)?.doubleValue else { return nil }
            let at = Date(timeIntervalSince1970: ms / 1000), date = Day.string(at)
            guard at > now, let d = days.first(where: { $0.date == date }), let t = d.tasks.first(where: { $0["key"] as? String == key }) else { return nil }
            if state.covers(t, on: date) || (d.remind && d.at > now && d.at <= at) { return nil }
            return task(t, id: "\(prefix)snooze.", at: at, thread: prefix + date, sound: true)
        }
    }

    /// When a day's reminder comes. The app worked "at" out in the time zone it names ("zone"): in that zone it stands
    /// (daylight saving included); in another one (a trip) it is the date at the plan's time where the iPhone is now, as
    /// Android does (ReminderClock.java). A plan without a zone (an older app) keeps "at".
    static func dayAt(date: String, time: String?, sent: Date, zone: String?, tz: TimeZone) -> Date {
        guard let zone, !zone.isEmpty, zone != tz.identifier else { return sent }
        let t = (time ?? "").split(separator: ":").compactMap { Int($0) }, d = date.split(separator: "-").compactMap { Int($0) }
        guard t.count == 2, d.count == 3, (0..<24).contains(t[0]), (0..<60).contains(t[1]) else { return sent }
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = tz
        return cal.date(from: DateComponents(year: d[0], month: d[1], day: d[2], hour: t[0], minute: t[1])) ?? sent
    }

    static func line(_ row: [String: Any]) -> String {
        let late = (row["late"] as? NSNumber)?.intValue ?? 0, sub = row["sub"] as? String ?? ""
        return [sub, late > 0 ? "\(late)d Overdue" : ""].filter { !$0.isEmpty }.joined(separator: " · ")
    }

    static func task(_ row: [String: Any], id: String, at: Date, thread: String, sound: Bool) -> Item {
        let key = row["key"] as? String ?? "", open = !((row["open"] as? String) ?? "").isEmpty
        return Item(id: id + key, at: at, title: row["title"] as? String ?? "Siphon", body: line(row), category: open ? openCategory : taskCategory,
                    thread: thread, sound: sound, key: key, row: try? JSONSerialization.data(withJSONObject: row, options: .sortedKeys))
    }

    /// The quiet night: a 2-hour snooze that would come at 10 PM or later, or before 7 AM, waits for the reminder time.
    static let nightFrom = 22, nightTo = 7

    /// "later" is 2 hours from now (in the quiet night: the next reminder time instead), "tomorrow" is tomorrow at the
    /// reminder time (9:00 AM when unset). Same rule as Android's ReminderClock.snoozeAt.
    static func snoozeTime(_ plan: [String: Any], tomorrow: Bool, now: Date) -> Date {
        let p = (plan["time"] as? String ?? "09:00").split(separator: ":").compactMap { Int($0) }, cal = Calendar.current
        let hh = p.first ?? 9, mm = p.count > 1 ? p[1] : 0
        if !tomorrow {
            let later = now.addingTimeInterval(laterSeconds), h = cal.component(.hour, from: later)
            if h < nightFrom, h >= nightTo, cal.isDate(later, inSameDayAs: now) { return later }
            // just after midnight: today's reminder time, when it's still ahead
            if cal.component(.hour, from: now) < nightTo, let s = cal.date(bySettingHour: hh, minute: mm, second: 0, of: now), s > later { return s }
        }
        let d = cal.date(byAdding: .day, value: 1, to: now) ?? now
        return cal.date(bySettingHour: hh, minute: mm, second: 0, of: d) ?? d
    }

    // MARK: booking

    static func content(_ i: Item) -> UNMutableNotificationContent {
        let c = UNMutableNotificationContent()
        c.title = i.title; c.body = i.body; c.categoryIdentifier = i.category; c.threadIdentifier = i.thread
        if i.sound { c.sound = .default }
        c.relevanceScore = i.sound ? 1 : 0.5
        if let r = i.row { c.userInfo = ["key": i.key, "row": r] }
        return c
    }

    /// Books everything again from the saved plan, the queue and the snoozes, and takes down shown notifications for tasks
    /// that aren't due any more. Returns when the next one comes.
    @discardableResult
    static func rebuild(store: SiphonStore = .shared, now: Date = Date()) async -> Date? {
        let state = store.state(), center = UNUserNotificationCenter.current()
        let want = items(plan: state.plan, state: state, now: now)
        let old = await center.pendingNotificationRequests().map(\.identifier).filter { $0.hasPrefix(prefix) && !$0.hasPrefix(prefix + "test") }
        center.removePendingNotificationRequests(withIdentifiers: old)
        for i in want {
            let c = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute, .second], from: i.at)
            try? await center.add(UNNotificationRequest(identifier: i.id, content: content(i), trigger: UNCalendarNotificationTrigger(dateMatching: c, repeats: false)))
        }
        await tidy(state, now)
        return want.map(\.at).min()
    }

    private static func tidy(_ state: SiphonStore.State, _ now: Date) async {
        let center = UNUserNotificationCenter.current(), today = Day.string(now), pro = (state.plan["pro"] as? NSNumber)?.boolValue ?? false
        let day = (state.plan["days"] as? [[String: Any]] ?? []).compactMap { PlanDay($0, plan: state.plan) }.first { $0.date == today }
        let due = Dictionary((day?.tasks ?? []).map { ($0["key"] as? String ?? "", $0) }, uniquingKeysWith: { a, _ in a })
        let gone = await center.deliveredNotifications().filter { n in
            let id = n.request.identifier
            guard id.hasPrefix(prefix), !id.hasPrefix(prefix + "logged"), !id.hasPrefix(prefix + "test") else { return false }
            if !pro || day == nil { return true }
            guard let key = n.request.content.userInfo["key"] as? String else { return Day.string(n.date) != today }
            guard let row = due[key] else { return true }
            return state.covers(row, on: today)
        }
        center.removeDeliveredNotifications(withIdentifiers: gone.map(\.request.identifier))
    }
}
