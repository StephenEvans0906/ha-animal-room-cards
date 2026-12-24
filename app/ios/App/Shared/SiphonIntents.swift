import AppIntents
import Foundation
import WidgetKit

extension Notification.Name {
    /// Something asked Siphon to open on a tank, Today or the Siphon Pro sheet (the note is in state.json).
    static let siphonOpen = Notification.Name("app.siphon.open")
}

/// Where a tap goes. In medium and large widgets it's a link; a small widget has room for one link only, so there (iOS 17)
/// it's a button that opens the app.
enum Goto: Equatable {
    case today, pro
    case tank(String, form: String)
    /// A quick action or Siri (tests 880-889): the log form for wc / feed / test (that tank, or the most due), or Today.
    case shortcut(String, tank: String)

    /// The kinds the app's shortcutGo knows; anything else is never passed on.
    static let shortcutKinds: Set<String> = ["wc", "feed", "test", "today"]

    var note: [String: Any] {
        switch self {
        case .today: return ["today": true]
        case .pro: return ["pro": true]
        case let .tank(id, form): return ["tank": id, "open": form == "test" ? "test" : "tank"]
        case let .shortcut(kind, tank):
            let k = Goto.shortcutKinds.contains(kind) ? kind : "today"
            return tank.isEmpty || k == "today" ? ["shortcut": k] : ["shortcut": k, "tank": tank]
        }
    }

    var url: URL {
        var c = URLComponents()
        c.scheme = Goto.scheme
        switch self {
        case .today: c.host = "today"
        case .pro: c.host = "pro"
        case let .tank(id, form):
            c.host = "tank"
            c.queryItems = [URLQueryItem(name: "id", value: id), URLQueryItem(name: "form", value: form)]
        case let .shortcut(kind, tank):
            c.host = "shortcut"
            c.queryItems = [URLQueryItem(name: "kind", value: kind)] + (tank.isEmpty ? [] : [URLQueryItem(name: "tank", value: tank)])
        }
        return c.url!
    }

    /// Not registered as a URL scheme, so only Siphon's own widgets can use it.
    static let scheme = "siphon-widget"

    init?(url: URL) {
        guard url.scheme == Goto.scheme, let c = URLComponents(url: url, resolvingAgainstBaseURL: false) else { return nil }
        func q(_ n: String) -> String { c.queryItems?.first { $0.name == n }?.value ?? "" }
        switch c.host {
        case "today": self = .today
        case "pro": self = .pro
        case "tank" where !q("id").isEmpty: self = .tank(q("id"), form: q("form"))
        case "shortcut" where Goto.shortcutKinds.contains(q("kind")): self = .shortcut(q("kind"), tank: q("tank"))
        default: return nil
        }
    }

    /// Leaves the note the app reads (SiphonWidgetPlugin.takeQueue) and tells a running app to look.
    func leave(in store: SiphonStore = .shared) {
        store.setOpen(note)
        DispatchQueue.main.async { NotificationCenter.default.post(name: .siphonOpen, object: nil) }
    }
}

/// A tap on a row (Siphon Pro): the first arms it, the second logs it, a tap on a logged row takes it back.
@available(iOS 17.0, *)
struct TapRowIntent: AppIntent {
    static var title: LocalizedStringResource = "Log A Task"
    static var description = IntentDescription("Logs a task due today from the widget. The first tap asks, the second logs it.")
    static var isDiscoverable = false

    @Parameter(title: "Task") var key: String
    @Parameter(title: "Just Logged") var held: Bool

    init() { key = ""; held = false }
    init(key: String, held: Bool) { self.key = key; self.held = held }

    func perform() async throws -> some IntentResult {
        let result = try SiphonStore.shared.tap(key, held: held)
        if result == .logged || result == .undone { await ReminderSchedule.rebuild() }
        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}

/// Opens Siphon from a small widget (or its Siphon Pro line).
@available(iOS 17.0, *)
struct OpenSiphonIntent: AppIntent {
    static var title: LocalizedStringResource = "Open Siphon"
    static var openAppWhenRun = true
    static var isDiscoverable = false

    @Parameter(title: "Place") var place: String

    init() { place = Goto.today.url.absoluteString }
    init(_ g: Goto) { place = g.url.absoluteString }

    @MainActor
    func perform() async throws -> some IntentResult {
        if let u = URL(string: place), let g = Goto(url: u) { g.leave() }
        return .result()
    }
}

// MARK: - the tank a Tank or Water widget shows (hold the widget, Edit Widget), and Siri's tank (iOS 16)

@available(iOS 16.0, *)
struct TankEntity: AppEntity {
    static var typeDisplayRepresentation: TypeDisplayRepresentation = "Tank"
    static var defaultQuery = TankQuery()
    let id: String
    let name: String
    let detail: String
    var displayRepresentation: DisplayRepresentation { DisplayRepresentation(title: "\(name)", subtitle: "\(detail)") }

    init(_ t: Tank) {
        id = t.id
        name = t.name
        let tested = Day.between(t.lastTest, Day.string(Date())).map { "Tested \(Day.ago($0))" } ?? "No Tests Yet"
        detail = [t.group, t.size, tested].filter { !$0.isEmpty }.joined(separator: " · ")
    }
}

@available(iOS 16.0, *)
struct TankQuery: EntityQuery {
    func entities(for ids: [String]) async throws -> [TankEntity] {
        let all = SiphonStore.shared.snapshot()?.tanks ?? []
        return ids.compactMap { i in all.first { $0.id == i } }.map(TankEntity.init)
    }
    func suggestedEntities() async throws -> [TankEntity] { (SiphonStore.shared.snapshot()?.tanks ?? []).map(TankEntity.init) }
}

@available(iOS 17.0, *)
struct PickTankIntent: WidgetConfigurationIntent {
    static var title: LocalizedStringResource = "Choose A Tank"
    static var description = IntentDescription("The tank this widget shows.")
    @Parameter(title: "Tank") var tank: TankEntity?
}
