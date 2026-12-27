import AppIntents
import Foundation
import WidgetKit

// Siri and the Shortcuts app (tests 880-889), iOS 16 and later. App target only: one AppShortcutsProvider per app.
// - "Log a Water Change in Siphon" (Feeding, Water Test): opens Siphon on that form, the most-due tank (or the tank
//   picked in Shortcuts). Free, like a tap in the app: nothing is logged until it's saved there.
// - "What's due in Siphon": says today's tasks from the widget's file, without opening Siphon. Free (the widget is too).
// - "Mark the Water Change done in Siphon" (Feeding): logs the most overdue one without opening Siphon, after Siri asks.
//   Siphon Pro only, the widget's own rule: it goes on the widget's queue (from "siri") and the app logs it on its next
//   open, with an Undo toast. A water test needs its values, so it only opens.

enum SiphonTask: String, AppEnum {
    case wc, feed, test

    static var typeDisplayRepresentation: TypeDisplayRepresentation = "Task"
    static var caseDisplayRepresentations: [SiphonTask: DisplayRepresentation] = [
        .wc: "Water Change", .feed: "Feeding", .test: "Water Test",
    ]

    var name: String { self == .wc ? "Water Change" : self == .feed ? "Feeding" : "Water Test" }
}

struct LogTaskIntent: AppIntent {
    static var title: LocalizedStringResource = "Log A Task"
    static var description = IntentDescription("Opens Siphon on the form for a water change, a feeding or a water test.")
    static var openAppWhenRun = true

    @Parameter(title: "Task", default: .wc) var task: SiphonTask
    @Parameter(title: "Tank", description: "Leave empty for the tank where it's most overdue.") var tank: TankEntity?

    static var parameterSummary: some ParameterSummary { Summary("Log \(\.$task) for \(\.$tank)") }

    @MainActor
    func perform() async throws -> some IntentResult {
        Goto.shortcut(task.rawValue, tank: tank?.id ?? "").leave()
        return .result()
    }
}

struct OpenTodayIntent: AppIntent {
    static var title: LocalizedStringResource = "Open Today"
    static var description = IntentDescription("Opens Siphon on Today: what's due across your tanks.")
    static var openAppWhenRun = true

    @MainActor
    func perform() async throws -> some IntentResult {
        Goto.shortcut("today", tank: "").leave()
        return .result()
    }
}

/// What Siri says. Pure, so it can be read in the tests.
enum SiriWords {
    /// The rows still to do today (logged on the widget or by Siri: done), most overdue first.
    static func open(_ snap: Snapshot, _ state: SiphonStore.State, _ now: Date) -> [Row] {
        snap.rows(on: now).filter { !state.covers($0.raw, on: Day.string(now)) }.sorted { $0.late > $1.late }
    }

    static func line(_ r: Row) -> String { "\(r.title) for \(r.sub)\(r.late > 0 ? ", \(r.late) \(r.late == 1 ? "day" : "days") late" : "")" }

    static func due(_ snap: Snapshot?, _ state: SiphonStore.State, _ now: Date) -> String {
        guard let snap else { return "Open Siphon once to set it up, then ask again." }
        if snap.outOfDate(now) { return "Siphon's list is out of date. Open Siphon to update it." }
        if !snap.rowsAreFor(now) {
            let n = snap.dueCount(Day.string(now))
            return n == 0 ? "Nothing is due today. You're all caught up." : "\(n) \(n == 1 ? "thing is" : "things are") due today. Open Siphon to see them."
        }
        let rows = open(snap, state, now)
        if rows.isEmpty { return "Nothing is due today. You're all caught up." }
        let named = rows.prefix(3).map(line), more = rows.count - named.count
        let list = more > 0 ? named.joined(separator: "; ") + "; and \(more) more" : named.count > 1 ? named.dropLast().joined(separator: "; ") + "; and " + named.last! : named[0]
        return "\(rows.count) \(rows.count == 1 ? "thing is" : "things are") due today: \(list)."
    }

    /// The row "Mark Done" would log: that kind, that tank (if named), not one that only opens, most overdue first.
    static func pick(_ snap: Snapshot, _ state: SiphonStore.State, _ now: Date, kind: String, tank: String?) -> Row? {
        open(snap, state, now).first { $0.kind == kind && $0.open.isEmpty && (tank == nil || $0.tank == tank) && $0.raw["log"] is [String: Any] }
    }
}

struct WhatsDueIntent: AppIntent {
    static var title: LocalizedStringResource = "What's Due"
    static var description = IntentDescription("Says what's due today across your tanks, without opening Siphon.")

    func perform() async throws -> some IntentResult & ProvidesDialog {
        let store = SiphonStore.shared
        return .result(dialog: IntentDialog(stringLiteral: SiriWords.due(store.snapshot(), store.state(), Date())))
    }
}

struct MarkDoneIntent: AppIntent {
    static var title: LocalizedStringResource = "Mark A Task Done"
    static var description = IntentDescription("With Siphon Pro, logs the most overdue water change or feeding without opening Siphon. It asks you first.")

    @Parameter(title: "Task", default: .wc) var task: SiphonTask
    @Parameter(title: "Tank", description: "Leave empty for the tank where it's most overdue.") var tank: TankEntity?

    static var parameterSummary: some ParameterSummary { Summary("Mark \(\.$task) done for \(\.$tank)") }

    func perform() async throws -> some IntentResult & ProvidesDialog {
        let store = SiphonStore.shared, now = Date()
        guard let snap = store.snapshot(), !snap.outOfDate(now) else { return .result(dialog: "Open Siphon once to update it, then ask again.") }
        guard snap.pro else { return .result(dialog: "Logging by voice comes with Siphon Pro. Say “Log a \(task.name) in Siphon” to open the form instead.") }
        if task == .test { return .result(dialog: "A water test needs its values. Say “Log a Water Test in Siphon” to open the form.") }
        guard let row = SiriWords.pick(snap, store.state(), now, kind: task.rawValue, tank: tank?.id) else {
            let whose = tank.map { " for \($0.name)" } ?? ""
            return .result(dialog: "No \(task.name) is due today\(whose). Say “Log a \(task.name) in Siphon” to log one anyway.")
        }
        try await requestConfirmation(result: .result(dialog: "Log \(row.title) for \(row.sub)?"))
        let queued: Bool = try store.change { s in
            if s.covers(row.raw, on: Day.string(now)) { return false }
            s.queue.append(["key": row.key, "row": row.raw, "at": (now.timeIntervalSince1970 * 1000).rounded(), "date": Day.string(now), "from": "siri"])
            return true
        }
        _ = await ReminderSchedule.rebuild()
        WidgetCenter.shared.reloadAllTimelines()
        // a Siphon already running logs it now (the same note a widget tap sends); else it's logged on the next open
        DispatchQueue.main.async { NotificationCenter.default.post(name: .siphonOpen, object: nil) }
        return .result(dialog: IntentDialog(stringLiteral: queued ? "Logged \(row.title) for \(row.sub). Siphon adds it to the log when it next opens." : "That one is already logged."))
    }
}

struct SiphonAppShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: LogTaskIntent(), phrases: ["Log a \(\.$task) in \(.applicationName)", "Log \(\.$task) in \(.applicationName)", "\(.applicationName) log \(\.$task)"])
        AppShortcut(intent: WhatsDueIntent(), phrases: ["What's due in \(.applicationName)", "What's due today in \(.applicationName)", "Ask \(.applicationName) what's due"])
        AppShortcut(intent: MarkDoneIntent(), phrases: ["Mark the \(\.$task) done in \(.applicationName)", "Mark \(\.$task) done in \(.applicationName)"])
        AppShortcut(intent: OpenTodayIntent(), phrases: ["Open Today in \(.applicationName)", "Show today in \(.applicationName)"])
    }
}
