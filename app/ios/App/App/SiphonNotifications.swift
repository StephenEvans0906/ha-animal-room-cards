import UIKit
import UserNotifications
import WidgetKit

extension Notification.Name {
    /// A Log It while Siphon is running: the app takes the queue once the notification's Undo time is over.
    static let siphonQueued = Notification.Name("app.siphon.queued")
}

/// Shows Siphon's notifications and answers their buttons, with the app open, in the background or not running (iOS starts
/// it for a moment). Log It puts the task on the widget's queue, dated today, as a second tap on the widget does; Siphon logs
/// it the next time it opens, with one Undo toast. A task already on the queue is never added twice.
final class SiphonNotifications: NSObject, UNUserNotificationCenterDelegate {
    static let shared = SiphonNotifications()
    static let loggedSeconds: TimeInterval = 6
    private let P = ReminderSchedule.prefix

    /// Called as the app starts, before anything else, so a button pressed while the app was closed finds this.
    func start() {
        let center = UNUserNotificationCenter.current()
        center.delegate = self
        func act(_ id: String, _ title: String, _ o: UNNotificationActionOptions = []) -> UNNotificationAction { UNNotificationAction(identifier: id, title: title, options: o) }
        let snooze = [act("later", "In 2 Hours"), act("tomorrow", "Tomorrow")]
        center.setNotificationCategories([
            UNNotificationCategory(identifier: ReminderSchedule.taskCategory, actions: [act("log", "Log It")] + snooze, intentIdentifiers: []),
            UNNotificationCategory(identifier: ReminderSchedule.openCategory, actions: [act("open", "Open", .foreground)] + snooze, intentIdentifiers: []),
            UNNotificationCategory(identifier: ReminderSchedule.loggedCategory, actions: [act("undo", "Undo")], intentIdentifiers: []),
        ])
        // a new time zone (a trip), the clock changed, a daylight saving change or midnight while Siphon is running: book
        // everything again, so each reminder is at the person's time where the iPhone is now
        _ = NotificationCenter.default.addObserver(forName: UIApplication.significantTimeChangeNotification, object: nil, queue: .main) { _ in
            Task { await ReminderSchedule.rebuild() }
        }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent n: UNNotification, withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
        done(n.request.content.interruptionLevel == .passive ? [.list] : n.request.content.sound == nil ? [.list, .banner] : [.list, .banner, .sound])
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive r: UNNotificationResponse, withCompletionHandler done: @escaping () -> Void) {
        Task { @MainActor in await self.answer(r); done() }
    }

    @MainActor private func answer(_ r: UNNotificationResponse) async {
        let info = r.notification.request.content.userInfo
        let key = info["key"] as? String ?? "", row = (info["row"] as? Data).flatMap(SiphonStore.object) ?? [:]
        switch r.actionIdentifier {
        case "log": await logIt(key, row)
        case "undo": await undo(key, row)
        case "later", "tomorrow": await snooze(key, tomorrow: r.actionIdentifier == "tomorrow")
        case UNNotificationDismissActionIdentifier: break
        default: // the notification itself, or Open: a one-tank task opens its tank (a water test, treatment or quarantine on
            // its form), the day's summary Today (test4520)
            let form = (row["open"] as? String) ?? ""
            if let tank = row["tank"] as? String, !tank.isEmpty { Goto.tank(tank, form: form.isEmpty ? "tank" : form).leave() } else { Goto.today.leave() }
        }
    }

    // MARK: the buttons

    /// Adds a row to the queue, dated today. False when it's there already. Throws when it couldn't be saved.
    static func queue(_ key: String, _ row: [String: Any], in store: SiphonStore = .shared, now: Date = Date()) throws -> Bool {
        try store.change { s in
            let today = Day.string(now)
            if s.covers(row, on: today) { return false }
            s.queue.append(["key": key, "row": row, "at": (now.timeIntervalSince1970 * 1000).rounded(), "date": today, "from": "reminder"])
            return true
        }
    }

    @MainActor private func logIt(_ key: String, _ row: [String: Any]) async {
        guard !key.isEmpty, !row.isEmpty, ((row["open"] as? String) ?? "").isEmpty else { return } // a water test needs its values
        let title = row["title"] as? String ?? "Siphon"
        do { _ = try SiphonNotifications.queue(key, row) } catch {
            await post("\(P)notice.\(key)", title, "Not Logged · Tap To Open Siphon", key: "", row: [:]) // nothing was saved: say so
            return
        }
        await ReminderSchedule.rebuild()
        WidgetCenter.shared.reloadAllTimelines()
        NotificationCenter.default.post(name: .siphonQueued, object: nil)
        await post("\(P)logged.\(key)", title, "Logged ✓ · Hold For Undo", category: ReminderSchedule.loggedCategory, key: key, row: row)
        clearSoon("\(P)logged.\(key)")
    }

    @MainActor private func undo(_ key: String, _ row: [String: Any]) async {
        let today = Day.string(Date())
        // only today's Log It from a reminder (one logged on the widget, or on an earlier day, stays)
        let taken = (try? SiphonStore.shared.change { s -> Bool in
            guard let i = s.queue.firstIndex(where: { $0["key"] as? String == key && $0["date"] as? String == today && $0["from"] as? String == "reminder" }) else { return false }
            s.queue.remove(at: i)
            return true
        }) ?? false
        await ReminderSchedule.rebuild()
        WidgetCenter.shared.reloadAllTimelines()
        if taken { await post("\(P)task.\(today).\(key)", row["title"] as? String ?? "Siphon", ReminderSchedule.line(row), category: ReminderSchedule.taskCategory, key: key, row: row) }
        else {
            // Siphon logged it already: its own Undo toast takes it back
            await post("\(P)logged.\(key)", row["title"] as? String ?? "Siphon", "Already Logged In Siphon · Undo It There", key: "", row: [:])
            clearSoon("\(P)logged.\(key)")
        }
    }

    private func snooze(_ key: String, tomorrow: Bool) async {
        guard !key.isEmpty else { return }
        _ = try? SiphonStore.shared.change { s in
            let at = ReminderSchedule.snoozeTime(s.plan, tomorrow: tomorrow, now: Date())
            s.snoozes = s.snoozes.filter { $0["key"] as? String != key } + [["key": key, "at": at.timeIntervalSince1970 * 1000]]
        }
        await ReminderSchedule.rebuild()
    }

    /// A quiet notification right now, in the task's place.
    private func post(_ id: String, _ title: String, _ body: String, category: String = "", key: String, row: [String: Any]) async {
        let c = UNMutableNotificationContent()
        c.title = title; c.body = body; c.categoryIdentifier = category; c.threadIdentifier = P + Day.string(Date()); c.interruptionLevel = .passive
        if !key.isEmpty, let d = try? JSONSerialization.data(withJSONObject: row) { c.userInfo = ["key": key, "row": d] }
        try? await UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: id, content: c, trigger: nil))
    }

    /// "Logged ✓" goes by itself after a few seconds (iOS gives the app that long in the background).
    @MainActor private func clearSoon(_ id: String) {
        let task = UIApplication.shared.beginBackgroundTask(withName: "siphon.logged")
        Task { @MainActor in
            try? await Task.sleep(nanoseconds: UInt64(SiphonNotifications.loggedSeconds * 1_000_000_000))
            UNUserNotificationCenter.current().removeDeliveredNotifications(withIdentifiers: [id])
            UIApplication.shared.endBackgroundTask(task)
        }
    }

    /// Send A Test Reminder: the same look as a real one, so it proves this iPhone shows them.
    static func test(after seconds: TimeInterval) async throws {
        let c = UNMutableNotificationContent()
        c.title = "Test Reminder"; c.body = "Phone Reminders work on this iPhone."; c.sound = .default
        try await UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: ReminderSchedule.prefix + "test", content: c, trigger: UNTimeIntervalNotificationTrigger(timeInterval: seconds, repeats: false)))
    }
}
