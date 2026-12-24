import AppIntents
import SwiftUI
import UIKit
import WidgetKit

/// Everything one widget needs to draw itself at one moment.
struct Moment {
    var now: Date
    var snap: Snapshot?
    var state: SiphonStore.State
    /// The tank picked for a Tank or Water widget: nil when none was picked (the first tank is shown), and its photo.
    var tankId: String?
    var photo: UIImage?
    /// iOS 17 and later: rows can be tapped to log. Before that a widget can only open the app.
    var interactive = true

    var today: String { Day.string(now) }
    var pro: Bool { snap?.pro ?? false }
    var canLog: Bool { pro && interactive }

    /// No file yet, or one past its last day: what to say instead of content.
    var blocker: (title: String, text: String, short: String)? {
        guard let snap else { return ("Siphon", "Open Siphon to set up", "Open Siphon") }
        return snap.outOfDate(now) ? ("Out Of Date", "Open Siphon to update", "Open Siphon") : nil
    }

    func check(_ r: Row) -> Check {
        guard canLog else { return .none }
        if !r.open.isEmpty { return .open }
        return state.isQueued(r.key) ? .done : state.isArmed(r.key, now) ? .armed : .ring
    }
    func justLogged(_ r: Row) -> Bool {
        state.tickedAt(r.key).map { now.timeIntervalSince($0) < SiphonStore.holdSeconds } ?? false
    }
    /// A widget doesn't scroll: a row logged a while ago moves to the end, so what's still due stays in view.
    func inOrder(_ rows: [Row]) -> [Row] {
        guard canLog else { return rows }
        let past = { (r: Row) in state.isQueued(r.key) && !justLogged(r) }
        return rows.filter { !past($0) } + rows.filter(past)
    }
    func left(_ rows: [Row]) -> Int { canLog ? rows.filter { !state.isQueued($0.key) }.count : rows.count }
}

// MARK: - the card itself

private struct StandaloneKey: EnvironmentKey { static let defaultValue = false }
extension EnvironmentValues {
    /// Drawn outside a home screen (the snapshot tests): the view paints its own card.
    var siphonStandalone: Bool {
        get { self[StandaloneKey.self] }
        set { self[StandaloneKey.self] = newValue }
    }
}

/// The deep teal card, the margins, and the size its content has to work with.
struct Shell<Content: View>: View {
    var back: AnyView = AnyView(Look.card)
    var url: URL
    @ViewBuilder let content: (CGSize) -> Content
    @Environment(\.siphonStandalone) private var standalone

    var body: some View {
        let inner = GeometryReader { g in
            content(CGSize(width: g.size.width - 2 * Look.margin, height: g.size.height - 2 * Look.margin))
                .frame(width: g.size.width - 2 * Look.margin, height: g.size.height - 2 * Look.margin, alignment: .topLeading)
                .padding(Look.margin)
        }
        .widgetURL(url)
        .environment(\.colorScheme, .dark)
        if #available(iOS 17.0, *), !standalone { inner.containerBackground(for: .widget) { back } } else { inner.background(back) }
    }
}

/// Something that opens Siphon at a place.
struct Opens<Content: View>: View {
    let to: Goto
    @ViewBuilder let content: Content
    @Family private var family
    var body: some View {
        if family == .systemSmall {
            if #available(iOS 17.0, *) { Button(intent: OpenSiphonIntent(to)) { content }.buttonStyle(.plain) } else { content }
        } else { Link(destination: to.url) { content } }
    }
}

/// A row's tap: logs it (Siphon Pro, tap twice), or opens Siphon.
struct RowTap<Content: View>: View {
    let row: Row, m: Moment
    var held = false
    @ViewBuilder let content: Content
    var body: some View {
        if m.canLog, row.open.isEmpty, #available(iOS 17.0, *) {
            Button(intent: TapRowIntent(key: row.key, held: held)) { content.contentShape(Rectangle()) }.buttonStyle(.plain)
        } else {
            Opens(to: m.pro && !row.open.isEmpty ? .tank(row.tank, form: row.open) : m.pro ? .tank(row.tank, form: "tank") : .today) { content.contentShape(Rectangle()) }
        }
    }
}

/// One task: its icon, the task, then the tank and how late it is, and the round check. mini: the smaller one-tank row.
struct TaskRow: View {
    let row: Row, m: Moment, room: CGFloat, height: CGFloat, k: CGFloat
    var showTank = true, showIcon = true, last = false

    var body: some View {
        let check = m.check(row), icon: CGFloat = height >= 40 ? 30 : 26, ring: CGFloat = height >= 40 ? 26 : 23
        let text: CGFloat = room - (showIcon ? icon + 10 : 0) - (check == .none ? 0 : ring + 8)
        let big: CGFloat = (height >= 40 ? 15 : 13.5) * k, small: CGFloat = (height >= 40 ? 12.5 : 11.5) * k
        let title = Look.pick(big, text, true, row.name, row.short)
        RowTap(row: row, m: m) {
            HStack(spacing: 0) {
                if showIcon { Disc(.kind(row.kind), icon).padding(.trailing, 10) }
                VStack(alignment: .leading, spacing: 1) {
                    Line(title, Look.size(title, big, 11, text, true), check == .done ? Look.dim : .white, true)
                    second(check, small, text)
                }
                Spacer(minLength: 0)
                CheckView(check: check, size: ring).padding(.leading, check == .none ? 0 : 8)
            }
            .frame(height: height)
            .overlay(alignment: .bottomTrailing) {
                if !last { Rectangle().fill(Color.white.opacity(0.1)).frame(width: max(0, room - (showIcon ? icon + 10 : 0)), height: 0.5) }
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel(label(check))
    }

    @ViewBuilder private func second(_ c: Check, _ s: CGFloat, _ w: CGFloat) -> some View {
        if c == .done { Line(Look.pick(s, w, false, "Logged · Tap To Undo", "Logged"), s, Look.green) }
        else if c == .armed { Line(Look.pick(s, w, true, "Tap Again To Log", "Tap Again"), s, Look.amber, true) }
        else {
            let late = row.late > 0 ? "\(row.late)d Late" : ""
            let tank = showTank ? tankText(s, w - (late.isEmpty ? 0 : Look.width(" · " + late, s, true))) : ""
            HStack(spacing: 0) {
                if !tank.isEmpty { Line(tank, s, Look.muted) }
                if !late.isEmpty { Line((tank.isEmpty ? "" : " · ") + late, s, Look.lateColor(row.late), true) }
                if tank.isEmpty && late.isEmpty { Line(row.open.isEmpty || !m.canLog ? "Due Today" : "Tap To Open", s, Look.muted) }
            }
        }
    }

    /// "5 ml · Planted 75", then without the amount, then the tank's short name: whichever fits whole.
    private func tankText(_ s: CGFloat, _ w: CGFloat) -> String {
        let a = row.amount.isEmpty ? "" : row.amount + " · "
        let t = Look.pick(s, w, false, a + row.sub, a + row.tankShort, row.sub, row.tankShort)
        return Look.fits(t, s, w) ? t : ""
    }

    private func label(_ c: Check) -> String {
        // VoiceOver, like TalkBack on Android: "Water Change, Black Rose, 6 Days Late, Tap Twice To Log" (labels are Title Case)
        let what = [row.title, row.sub, row.late > 0 ? "\(row.late) Days Late" : "Due Today"].filter { !$0.isEmpty }.joined(separator: ", ")
        switch c {
        case .done: return "\(what), Logged, Tap To Undo"
        case .armed: return "\(what), Tap Again To Log"
        case .ring: return "\(what), Tap Twice To Log"
        case .open: return "\(what), Tap To Open"
        default: return what
        }
    }
}

/// The line at the bottom of a Siphon Free widget: it opens the Siphon Pro sheet.
struct ProLine: View {
    let text: String, size: CGFloat
    var body: some View { Opens(to: .pro) { Line(text, size, Look.amber, true) } }
}

/// A big centred message (nothing due, or Siphon has to be opened).
struct Message: View {
    let icon: Icon, title: String, text: String, k: CGFloat, room: CGFloat
    var body: some View {
        VStack(spacing: 3) {
            Disc(icon, 40, icon == .task ? Look.green : Look.teal, icon == .task ? Look.doneBg : Look.iconBg).padding(.bottom, 4)
            Line(title, Look.size(title, 16 * k, 12, room, true), .white, true)
            Line(text, Look.size(text, 12.5 * k, 10, room, false), Look.muted)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

// MARK: - Today: what's due across the tanks

struct TodayView: View {
    let m: Moment
    @Family private var family
    @Environment(\.dynamicTypeSize) private var type

    var body: some View {
        Shell(url: Goto.today.url) { size in
            let k = Look.typeScale(type), small = family == .systemSmall
            let rows = m.inOrder(m.snap?.rows(on: m.now) ?? []), left = m.left(rows)
            let known = m.snap?.rowsAreFor(m.now) ?? false
            let due = known ? left : m.snap?.dueCount(m.today) ?? 0
            VStack(alignment: .leading, spacing: 0) {
                head(size, k, small, count: m.blocker != nil ? "" : known && !rows.isEmpty ? (left == 0 ? "All Done" : "\(left) Due") : due > 0 ? "\(due) Due" : "", done: known ? rows.count - left : 0)
                if let b = m.blocker { Message(icon: .refresh, title: b.title, text: b.text, k: k, room: size.width) }
                else if !known, due > 0 { Message(icon: .refresh, title: "\(due) Due Today", text: "Open Siphon to see them", k: k, room: size.width) }
                else if rows.isEmpty { Message(icon: .task, title: "All Caught Up", text: "Nothing Due Today", k: k, room: size.width) }
                else { list(rows, size, k, small) }
            }
        }
    }

    private func head(_ size: CGSize, _ k: CGFloat, _ small: Bool, count: String, done: Int) -> some View {
        let badge: CGFloat = small ? 26 : family == .systemLarge ? 38 : 32, room = size.width - badge - 8, s = 12.5 * k
        let long = Day.format(m.now, "EEE, MMM d"), short = Day.format(m.now, "EEE d")
        let more = done > 0 && count != "All Done" ? "\(count) · \(done) Done" : count
        let sub: (String, String) = [(long, more), (long, count), (short, more), (short, count), ("", count)].first { Look.fits($0.0 + " · " + $0.1, s, room) } ?? ("", count)
        return HStack(alignment: .center, spacing: 8) {
            VStack(alignment: .leading, spacing: 0) {
                Line("Today", (family == .systemLarge ? 21 : 17) * k, .white, true)
                HStack(spacing: 0) {
                    if !sub.0.isEmpty { Line(sub.0 + (sub.1.isEmpty ? "" : " · "), s, Look.muted) }
                    Line(sub.1, s, Look.teal, true)
                }
            }
            Spacer(minLength: 0)
            Badge(size: badge)
        }
    }

    @ViewBuilder private func list(_ rows: [Row], _ size: CGSize, _ k: CGFloat, _ small: Bool) -> some View {
        let large = family == .systemLarge, rowH: CGFloat = (large ? 46 : small ? 38 : 37) * k, fs: CGFloat = 11.5 * k, foot: CGFloat = fs * 1.2 + 4
        let titleH: CGFloat = large ? 21 : 17, room: CGFloat = size.height - (titleH + 12.5) * k * 1.2 - 5
        let free = m.snap?.pro == false
        let fitAll = Int(room / rowH), fitFoot = Int((room - foot) / rowH)
        // Siphon Free keeps its line; otherwise "+N More" shows only where it doesn't cost a row (the header has the count)
        let n = min(rows.count, max(1, free || (large && rows.count > fitAll) ? fitFoot : fitAll))
        VStack(alignment: .leading, spacing: 0) {
            ForEach(Array(rows.prefix(n).enumerated()), id: \.element.id) { i, r in
                TaskRow(row: r, m: m, room: size.width, height: rowH, k: k, showIcon: !small, last: i == n - 1)
            }
            Spacer(minLength: 0)
            if room - CGFloat(n) * rowH >= foot - 2 {
                if free { ProLine(text: Look.pick(fs, size.width, true, "Log these from here with Siphon Pro", "Log from here with Siphon Pro", "Log with Siphon Pro", "Siphon Pro"), size: fs) }
                else if rows.count > n { Line(Look.pick(fs, size.width, false, "+\(rows.count - n) More · Open Siphon", "+\(rows.count - n) More"), fs, Look.muted) }
                else if let t = m.snap?.dueCount(Day.string(m.now, plus: 1)), t > 0 { Line("Tomorrow · \(t) Due", fs, Look.muted) }
            }
        }
        .padding(.top, 5)
    }
}

// MARK: - Next Up: the one task most overdue

struct NextUpView: View {
    let m: Moment
    @Family private var family
    @Environment(\.dynamicTypeSize) private var type

    private struct Face {
        var icon: Icon = .refresh, iconColor = Look.teal, iconBg = Look.iconBg
        var kind = "Siphon", kindColor = Look.teal, big = "", bigColor = Color.white
        var title = "", short = "", tank = "", tankShort = "", late = "", lateColor = Look.muted
        var more = 0, check = Check.none, row: Row?, held = false
    }

    private func face() -> Face {
        var f = Face()
        if let b = m.blocker { f.title = b.title; f.tank = b.text; f.tankShort = b.short; f.big = "Open"; f.bigColor = Look.teal; return f }
        guard let snap = m.snap else { return f }
        let caughtUp = { (f: inout Face) in
            f.icon = .task; f.iconColor = Look.green; f.iconBg = Look.doneBg
            f.kind = "Caught Up"; f.kindColor = Look.green; f.big = "Done"; f.bigColor = Look.green
            f.title = "All Caught Up"; f.tank = "Nothing Due Today"; f.tankShort = "Nothing Due"
        }
        if !snap.rowsAreFor(m.now) {
            let n = snap.dueCount(m.today)
            if n == 0 { caughtUp(&f); return f }
            f.kind = "Due Today"; f.big = "\(n)"; f.bigColor = Look.amber
            f.title = "\(n) Due Today"; f.tank = "Open Siphon to see them"; f.tankShort = "Open Siphon"
            return f
        }
        let rows = snap.rows(on: m.now)
        // a task logged a moment ago stays (so it can be undone), else the most overdue one still to do
        let held = m.canLog ? rows.filter(m.justLogged).max { (m.state.tickedAt($0.key) ?? .distantPast) < (m.state.tickedAt($1.key) ?? .distantPast) } : nil
        let todo = m.canLog ? rows.filter { !m.state.isQueued($0.key) } : rows
        guard let r = held ?? todo.first else { caughtUp(&f); return f }
        f.row = r; f.held = held != nil; f.more = todo.count - (held == nil ? 1 : 0); f.check = m.check(r)
        f.icon = .kind(r.kind); f.kind = r.kindLabel; f.title = r.title; f.short = r.short; f.tank = r.sub; f.tankShort = r.tankShort
        f.big = r.late > 0 ? "\(r.late)d" : "Today"; f.bigColor = r.late > 0 ? Look.lateColor(r.late) : .white
        f.late = r.late > 0 ? "\(r.late)d Late" : "Due Today"; f.lateColor = r.late > 0 ? Look.lateColor(r.late) : Look.muted
        if f.held {
            f.icon = .task; f.iconColor = .white; f.iconBg = Look.done
            f.kind = "Logged"; f.kindColor = Look.green; f.big = "Done"; f.bigColor = Look.green; f.late = "Tap To Undo"; f.lateColor = Look.green
        } else if f.check == .armed {
            f.iconColor = .white; f.iconBg = Look.arm
            f.kind = "Tap Again"; f.kindColor = Look.amber; f.late = "Tap Again To Log"; f.lateColor = Look.amber
        }
        return f
    }

    /// VoiceOver reads the whole Next Up face as one button (its lines are cut to fit; this says them in full).
    private func said(_ f: Face) -> String {
        let act = f.held ? "Tap To Undo" : f.check == .armed ? "Tap Again To Log" : f.check == .open ? "Tap To Open" : f.check == .ring ? "Tap Twice To Log" : ""
        return ["Next Up", f.title, f.tank, f.held || f.check == .armed ? "" : f.late, f.held ? "Logged" : "", act].filter { !$0.isEmpty }.joined(separator: ", ")
    }

    var body: some View {
        let f = face(), k = Look.typeScale(type)
        // Siphon Free on a small widget has no room for a button of its own: the tap opens the Siphon Pro sheet
        let free = m.snap?.pro == false && f.row != nil
        Shell(url: free && family == .systemSmall ? Goto.pro.url : Goto.today.url) { size in
            if let r = f.row, m.pro { RowTap(row: r, m: m, held: f.held) { inside(f, size, k, free).frame(width: size.width, height: size.height).accessibilityElement(children: .combine).accessibilityLabel(said(f)) } }
            else { inside(f, size, k, free) }
        }
    }

    @ViewBuilder private func inside(_ f: Face, _ size: CGSize, _ k: CGFloat, _ free: Bool) -> some View {
        if family == .systemSmall { small(f, size, k, free) } else { wide(f, size, k, free) }
    }

    private func small(_ f: Face, _ size: CGSize, _ k: CGFloat, _ free: Bool) -> some View {
        let w = size.width, title = Look.pick(15 * k, w, true, f.title, f.short, f.kind)
        let big = f.title
        return VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 0) {
                Disc(f.icon, 34, f.iconColor, f.iconBg)
                Spacer(minLength: 6)
                if free { ProPill(size: 11 * k) } else if f.check != .none { CheckView(check: f.check, size: 28) } else { Badge(size: 28) }
            }
            Spacer(minLength: 2)
            if f.row != nil {
                Line(f.more > 0 ? "Next Up · +\(f.more)" : "Next Up", 11.5 * k, f.kindColor, true)
                Line(title, Look.size(title, 15 * k, 11.5, w, true), .white, true)
                Line(f.late, Look.size(f.late, 24 * k, 12, w, true), f.lateColor == Look.muted ? .white : f.lateColor, true)
                Line(Look.pick(12 * k, w, false, f.tank, f.tankShort), 12 * k, Look.muted)
            } else {
                Line(big, Look.size(big, 18 * k, 12, w, true), f.kindColor == Look.green ? .white : f.bigColor, true)
                Line(Look.pick(12.5 * k, w, false, f.tank, f.tankShort), 12.5 * k, Look.muted)
            }
        }
    }

    private func wide(_ f: Face, _ size: CGSize, _ k: CGFloat, _ free: Bool) -> some View {
        let disc: CGFloat = 52, w: CGFloat = size.width - disc - 14 - (f.check == .none ? 0 : 42)
        let title = Look.pick(20 * k, w, true, f.title, f.row?.name ?? "", f.short)
        return VStack(alignment: .leading, spacing: 0) {
            HStack {
                Line(f.row != nil && f.more > 0 ? "Next Up · +\(f.more)" : "Next Up", 12.5 * k, Look.teal, true)
                if free { ProPill(size: 10.5 * k) }
                Spacer(minLength: 0)
                Badge(size: 26)
            }
            Spacer(minLength: 4)
            HStack(spacing: 0) {
                Disc(f.icon, disc, f.iconColor, f.iconBg).padding(.trailing, 14)
                VStack(alignment: .leading, spacing: 2) {
                    Line(title, Look.size(title, 20 * k, 13, w, true), .white, true)
                    Line(Look.pick(13.5 * k, w, false, f.tank, f.tankShort), 13.5 * k, Look.muted)
                    if !f.late.isEmpty { Line(f.late, 13.5 * k, f.lateColor, true) }
                }
                Spacer(minLength: 0)
                CheckView(check: f.check, size: 34)
            }
            Spacer(minLength: 0)
        }
    }
}

struct ProPill: View {
    let size: CGFloat
    var body: some View {
        Opens(to: .pro) {
            Line("Pro", size, Look.amber, true).padding(.horizontal, 8).padding(.vertical, 2)
                .background(Capsule().fill(Look.rgb(0xF2B14C, 0.12))).overlay(Capsule().strokeBorder(Look.rgb(0xF2B14C, 0.6), lineWidth: 1))
        }
    }
}

// MARK: - Tank and Water: the name and one fact under it

private struct TankHead: View {
    let name: String, short: String, room: CGFloat, k: CGFloat, badge: CGFloat
    let sub: [(String, Color)]
    var drop = false
    var body: some View {
        let w = room - badge - 8, nm = Look.pick(16.5 * k, w, true, name, short)
        HStack(alignment: .center, spacing: 8) {
            VStack(alignment: .leading, spacing: 1) {
                Line(nm, Look.size(nm, 16.5 * k, 12.5, w, true), .white, true)
                HStack(spacing: 0) {
                    if drop { IconView(.wc, 11 * k, sub.first?.1 ?? Look.muted).padding(.trailing, 3) }
                    ForEach(Array(sub.enumerated()), id: \.offset) { _, s in Line(s.0, 12 * k, s.1) }
                }
            }
            Spacer(minLength: 0)
            Badge(size: badge)
        }
    }
}

/// What a Tank or Water widget says when there's no tank to show.
private struct NoTank: View {
    let m: Moment, size: CGSize, k: CGFloat
    var body: some View {
        if let b = m.blocker { Message(icon: .refresh, title: b.title, text: Look.pick(12.5 * k, size.width, false, b.text, b.short), k: k, room: size.width) }
        else if m.snap?.tanks.isEmpty ?? true { Message(icon: .mark, title: "No Tanks Yet", text: "Add one in Siphon", k: k, room: size.width) }
        else { Message(icon: .mark, title: "Tank Not Found", text: Look.pick(12 * k, size.width, false, "Hold, then tap Edit Widget", "Edit this widget"), k: k, room: size.width) }
    }
}

struct TankView: View {
    let m: Moment
    @Family private var family
    @Environment(\.dynamicTypeSize) private var type

    var body: some View {
        let k = Look.typeScale(type), t = m.blocker == nil ? m.snap?.tank(m.tankId) : nil, photo = t == nil ? nil : m.photo
        let behind = family == .systemSmall && photo != nil
        Shell(back: behind ? AnyView(ZStack {
            WholePhoto(image: photo!)
            LinearGradient(colors: [Look.rgb(0x0B171D, 0.78), Look.rgb(0x0B171D, 0.55), Look.rgb(0x0B171D, 0.94)], startPoint: .top, endPoint: .bottom)
        }) : AnyView(Look.card), url: t.map { Goto.tank($0.id, form: "tank").url } ?? Goto.today.url) { size in
            if let t {
                if let photo, family == .systemMedium {
                    HStack(spacing: 14) {
                        WholePhoto(image: photo).frame(width: size.width * 0.4 + 4, height: size.height + 12).clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous)).padding(.vertical, -6).padding(.leading, -6)
                        content(t, CGSize(width: size.width * 0.6 - 12, height: size.height), k)
                    }
                } else if let photo, family == .systemLarge {
                    VStack(spacing: 12) {
                        WholePhoto(image: photo).frame(width: size.width + 12, height: size.height * 0.42).clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous)).padding(.horizontal, -6).padding(.top, -6)
                        content(t, CGSize(width: size.width, height: size.height * 0.58 - 6), k)
                    }
                } else { content(t, size, k) }
            } else { NoTank(m: m, size: size, k: k) }
        }
    }

    @ViewBuilder private func content(_ t: Tank, _ size: CGSize, _ k: CGFloat) -> some View {
        let w = size.width, badge: CGFloat = w < 200 ? 26 : 32, f = Look.waterChange(t, m.today)
        let whole = Look.fits(f.full, 12 * k, w - badge - 8)
        let known = m.snap?.rowsAreFor(m.now) ?? false
        let rows = m.inOrder((m.snap?.rows(on: m.now) ?? []).filter { $0.tank == t.id })
        let calm = known && rows.isEmpty
        let headH: CGFloat = 28.5 * k * 1.2 + 1, chipH: CGFloat = 11.5 * k * 1.2 + 13
        let chips = pills(t, calm, w, k)
        let room: CGFloat = size.height - headH - (chips.isEmpty ? 0 : chipH) - 4
        VStack(alignment: .leading, spacing: 0) {
            TankHead(name: t.name, short: t.short, room: w, k: k, badge: badge, sub: [(whole ? f.full : f.short, f.color)], drop: !whole)
            if !chips.isEmpty { HStack(spacing: 5) { ForEach(chips, id: \.0) { Chip(text: $0.0, ok: $0.1, size: 11.5 * k) } }.padding(.top, 7) }
            if !known {
                Spacer(minLength: 0)
                HStack(spacing: 8) { Disc(.refresh, 24); Line(Look.pick(12.5 * k, w - 32, true, "Open Siphon for today’s tasks", "Open Siphon"), 12.5 * k, .white, true) }
                Spacer(minLength: 0)
            } else if calm { calmPart(t, w, room, k) } else { tasks(t, rows, w, room, k) }
        }
    }

    /// Out-of-range values ("pH 8.4 ↑"); with nothing due, the latest values too. As many as fit, then "+N" out of range.
    private func pills(_ t: Tank, _ calm: Bool, _ room: CGFloat, _ k: CGFloat) -> [(String, Bool)] {
        let bad = t.tests.filter(\.bad), good = t.tests.filter { $0.out == "" }, s = 11.5 * k
        var all = bad.map { ("\($0.name) \($0.value)\($0.arrow)", false) }
        if calm { all += good.map { ("\($0.name) \($0.value)", true) } } else if bad.isEmpty, !good.isEmpty { all.append(("Tests In Range", true)) }
        var out: [(String, Bool)] = [], used: CGFloat = 0, shownBad = 0
        for p in all {
            let left = bad.count - shownBad - (p.1 ? 0 : 1)
            let need = Look.width(p.0, s, true) + 21, plus = left > 0 ? Look.width("+\(left)", s, true) + 21 : 0
            if used + need + plus > room + 5 { break }
            out.append(p); used += need
            if !p.1 { shownBad += 1 }
        }
        if bad.count > shownBad { out.append(("+\(bad.count - shownBad)", false)) }
        return out
    }

    private func stock(_ t: Tank, _ w: CGFloat, _ k: CGFloat) -> String {
        guard t.species > 0 else { return "" }
        let sp = "\(t.species) Species"
        guard let n = t.stockCount else { return sp }
        return Look.pick(12 * k, w - 21, false, "\(n) Livestock · \(sp)", "\(n) Livestock", sp)
    }

    @ViewBuilder private func stockLine(_ s: String, _ k: CGFloat) -> some View {
        if !s.isEmpty { HStack(spacing: 6) { IconView(.mark, 15, Look.teal).widgetAccentable(); Line(s, 12 * k, Look.muted) } }
    }

    @ViewBuilder private func calmPart(_ t: Tank, _ w: CGFloat, _ room: CGFloat, _ k: CGFloat) -> some View {
        let st = stock(t, w, k), lineH = 18 * k, cardH = 46 * k, stockH = 21 * k
        let card = t.next != nil && room >= lineH + cardH + 6, showStock = !st.isEmpty && room >= lineH + (card ? cardH + 6 : 0) + stockH + 4
        Spacer(minLength: 0)
        HStack(spacing: 7) {
            Disc(.task, 18, Look.green, Look.doneBg)
            Line(Look.pick(12.5 * k, w - 25, true, "Nothing Due Today", "Nothing Due"), 12.5 * k, Look.green, true)
        }
        if let n = t.next {
            let day = Day.when(n.date, today: m.today), left = Day.between(m.today, n.date) ?? 0
            let when = Look.pick(12 * k, w - (card ? 58 : 0), false, left > 1 ? "Next · \(day) · In \(left)d" : "Next · \(day)", "Next · \(day)", day)
            if card {
                HStack(spacing: 10) {
                    Disc(.kind(n.kind), 28)
                    VStack(alignment: .leading, spacing: 1) {
                        Line(n.what, Look.size(n.what, 14 * k, 11, w - 58, true), .white, true)
                        Line(when, 12 * k, Look.teal)
                    }
                    Spacer(minLength: 0)
                }
                .padding(.horizontal, 9).frame(height: cardH)
                .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Color.white.opacity(0.09))).padding(.top, 6)
            } else if room >= lineH * 2 { Line(when, 12 * k, Look.teal).padding(.top, 4) }
        }
        Spacer(minLength: 0)
        if showStock { stockLine(st, k) }
    }

    @ViewBuilder private func tasks(_ t: Tank, _ rows: [Row], _ w: CGFloat, _ room: CGFloat, _ k: CGFloat) -> some View {
        let rowH: CGFloat = 35 * k, fs: CGFloat = 11.5 * k, foot: CGFloat = fs * 1.2 + 3, free = m.snap?.pro == false
        let n0 = max(1, Int((room - (free ? foot : 0)) / rowH)), n = min(rows.count, n0), spare = room - CGFloat(n) * rowH
        VStack(alignment: .leading, spacing: 0) {
            ForEach(Array(rows.prefix(n).enumerated()), id: \.element.id) { i, r in
                TaskRow(row: r, m: m, room: w, height: rowH, k: k, showTank: false, showIcon: w >= 150, last: i == n - 1)
            }
        }
        .padding(.top, 4)
        Spacer(minLength: 0)
        if spare >= foot - 1 {
            if free { ProLine(text: Look.pick(fs, w, true, "Log these from here with Siphon Pro", "Log from here with Siphon Pro", "Log with Siphon Pro", "Siphon Pro"), size: fs) }
            else if rows.count > n { Line(Look.pick(fs, w, false, "+\(rows.count - n) More · Open Siphon", "+\(rows.count - n) More"), fs, Look.muted) }
            else if m.left(rows) == 0 { Line("All Done", fs, Look.green, true) }
            else if spare >= 22 * k { stockLine(stock(t, w, k), k) }
        }
    }
}

// MARK: - Water: the last test, each value against its target

struct WaterView: View {
    let m: Moment
    @Family private var family
    @Environment(\.dynamicTypeSize) private var type

    var body: some View {
        let k = Look.typeScale(type), t = m.blocker == nil ? m.snap?.tank(m.tankId) : nil
        Shell(url: t.map { Goto.tank($0.id, form: "tank").url } ?? Goto.today.url) { size in
            if let t { content(t, size, k) } else { NoTank(m: m, size: size, k: k) }
        }
    }

    @ViewBuilder private func content(_ t: Tank, _ size: CGSize, _ k: CGFloat) -> some View {
        let w = size.width, badge: CGFloat = w < 200 ? 26 : 32
        VStack(alignment: .leading, spacing: 0) {
            TankHead(name: t.name, short: t.short, room: w, k: k, badge: badge, sub: tested(t, w - badge - 8, k))
            if t.tests.isEmpty { empty(t, w, k) } else { values(t, w, size.height - ((16.5 + 12) * k * 1.2 + 1), k) }
        }
    }

    /// "Tested Dec 21 · 2d Ago · Test Due" (Test Due in amber), the longest form that fits whole.
    private func tested(_ t: Tank, _ w: CGFloat, _ k: CGFloat) -> [(String, Color)] {
        let due = (m.snap?.rows(on: m.now) ?? []).contains { $0.tank == t.id && $0.kind == "test" }
        guard let n = Day.between(t.lastTest, m.today) else { return due ? [("Test Due", Look.amber)] : [("No Tests Yet", Look.muted)] }
        let ago = Day.ago(n), tail = due ? " · " : ""
        let forms = [n <= 1 ? "Tested \(ago)" : "Tested \(Day.short(t.lastTest)) · \(ago)", "Tested \(ago)", ago]
        for f in forms where Look.fits(f + tail + (due ? "Test Due" : ""), 12 * k, w) { return due ? [(f + tail, Look.muted), ("Test Due", Look.amber)] : [(f, Look.muted)] }
        return due ? [("Test Due", Look.amber)] : [(ago, Look.muted)]
    }

    private func empty(_ t: Tank, _ w: CGFloat, _ k: CGFloat) -> some View {
        VStack(spacing: 8) {
            Disc(.test, family == .systemLarge ? 48 : 34)
            Opens(to: .tank(t.id, form: "test")) {
                Text(Look.pick(13 * k, w - 32, true, "Log First Test", "Log A Test", "Log Test")).font(.system(size: 13 * k, weight: .semibold)).foregroundColor(Look.ink)
                    .padding(.horizontal, 16).padding(.vertical, 7).background(Capsule().fill(Look.teal))
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    /// Value tiles first (one row at least), then warnings and Siphon Pro's insights as the height allows, then a line.
    @ViewBuilder private func values(_ t: Tank, _ w: CGFloat, _ height: CGFloat, _ k: CGFloat) -> some View {
        let vals = t.testsBadFirst, cols = w >= 270 ? (family == .systemLarge ? 3 : min(5, max(3, vals.count))) : 2
        let warn = t.warnings, ins = m.pro ? t.insights : [], free = m.snap?.pro == false
        let fs: CGFloat = 11.5 * k, foot: CGFloat = fs * 1.2 + 4, note: CGFloat = 20 * k, gap: CGFloat = 6
        let tall: CGFloat = 58 * k, low: CGFloat = 43 * k, avail: CGFloat = height - 8
        let needRows = (vals.count + cols - 1) / cols, keep: CGFloat = (warn.isEmpty ? 0 : note) + (free ? foot : 0)
        // full tiles (with the target under the value) when every value fits that way, else the compact ones
        let full = CGFloat(needRows) * (tall + gap) + keep <= avail || (family == .systemMedium && tall + gap + keep <= avail)
        let tile = full ? tall : low
        let gridRows = max(1, min(needRows, Int((avail - keep + gap) / (tile + gap))))
        let shown = min(vals.count, gridRows * cols), rest: CGFloat = avail - CGFloat(gridRows) * (tile + gap) - (free ? foot : 0)
        let nWarn = min(warn.count, max(0, Int(rest / note))), rest2: CGFloat = rest - CGFloat(nWarn) * note
        let two = rest2 >= 34 * k, insH: CGFloat = two ? 34 * k : note, nIns = ins.isEmpty ? 0 : min(ins.count, max(0, Int(rest2 / insH)))
        let rest3: CGFloat = rest2 - CGFloat(nIns) * insH, hidden = vals.count - shown
        VStack(alignment: .leading, spacing: gap) {
            ForEach(0..<gridRows, id: \.self) { r in
                HStack(spacing: gap) {
                    ForEach(0..<cols, id: \.self) { c in
                        let i = r * cols + c
                        if i < shown { Tile(v: vals[i], full: full, room: (w - gap * CGFloat(cols - 1)) / CGFloat(cols), height: tile, k: k) } else { Color.clear.frame(maxWidth: .infinity).frame(height: tile) }
                    }
                }
            }
        }
        .padding(.top, 8)
        VStack(alignment: .leading, spacing: 0) {
            ForEach(Array(warn.prefix(nWarn).enumerated()), id: \.offset) { _, x in
                HStack(spacing: 7) { IconView(.warning(x.kind), 15, Look.amber); Line(x.text, Look.size(x.text, 12.5 * k, 10, w - 22, true), Look.amber, true) }.frame(height: note)
            }
            ForEach(Array(ins.prefix(nIns).enumerated()), id: \.offset) { _, x in
                let ti = Look.pick(12.5 * k, w - 22, true, x.title, x.titleShort)
                HStack(spacing: 7) {
                    IconView(.bulb, 15, Look.teal)
                    VStack(alignment: .leading, spacing: 0) {
                        Line(ti, Look.size(ti, 12.5 * k, 10, w - 22, true), .white, true)
                        if two { Line(Look.pick(11 * k, w - 22, false, x.sub, x.subShort), 11 * k, Look.muted) }
                    }
                }
                .frame(height: two ? 34 * k : note)
            }
        }
        .padding(.top, nWarn + nIns > 0 ? 4 : 0)
        Spacer(minLength: 0)
        if free {
            let n = t.insightCount, s = n == 1 ? "" : "s"
            ProLine(text: n > 0 ? Look.pick(fs, w, true, "\(n) Water Insight\(s) With Siphon Pro", "\(n) Insight\(s) With Pro", "Siphon Pro") : Look.pick(fs, w, true, "Water Insights With Siphon Pro", "Insights With Pro", "Siphon Pro"), size: fs)
        } else if rest3 >= foot {
            if hidden > 0 { Line(Look.pick(fs, w, false, "+\(hidden) More Value\(hidden > 1 ? "s" : "") · Open Siphon", "+\(hidden) More"), fs, Look.muted) }
            else { Opens(to: .tank(t.id, form: "test")) { Line("Log A Test ›", fs, Look.teal, true) } }
        }
    }
}

private struct Tile: View {
    let v: Value, full: Bool, room: CGFloat, height: CGFloat, k: CGFloat
    var body: some View {
        let w = room - 14, unit = v.unit.hasPrefix("°") || (v.range.isEmpty && !v.unit.isEmpty) ? v.unit : ""
        let vs = Look.size(v.value + v.arrow, 18 * k, 11, w - (unit.isEmpty ? 0 : Look.width(unit, 11 * k) + 1), true)
        VStack(alignment: .leading, spacing: 0) {
            Line(v.name, Look.size(v.name, 11 * k, 8, w, false), Look.muted)
            HStack(alignment: .firstTextBaseline, spacing: 1) {
                let color = v.out == nil ? Color.white : v.bad ? Look.red : Look.green
                if unit.isEmpty { Line(v.value + v.arrow, vs, color, true) } else {
                    Line(v.value, vs, color, true)
                    Line(unit, 11 * k, Look.muted)
                    if v.bad { Line(v.arrow, vs, color, true) }
                }
            }
            if full {
                let r = v.range.isEmpty ? "No Target" : v.range
                Line(Look.pick(10 * k, w, false, r, r.replacingOccurrences(of: " ", with: ""), v.unit.isEmpty ? "" : r.replacingOccurrences(of: v.unit, with: "").trimmingCharacters(in: .whitespaces)), 10 * k, Look.dim)
            }
        }
        .padding(.leading, 8).padding(.trailing, 6)
        .frame(maxWidth: .infinity, alignment: .leading)
        .frame(height: height)
        .background(RoundedRectangle(cornerRadius: 11, style: .continuous).fill(v.bad ? Look.rgb(0xFF8A7A, 0.13) : Color.white.opacity(0.08)))
        .overlay { if v.bad { RoundedRectangle(cornerRadius: 11, style: .continuous).strokeBorder(Look.rgb(0xFF8A7A, 0.4), lineWidth: 1) } }
        .accessibilityElement(children: .combine)
        .accessibilityLabel("\(v.name), \(v.value) \(v.unit)\(v.out == "hi" ? ", Above Target" : v.out == "lo" ? ", Below Target" : "")\(v.range.isEmpty ? "" : ", Target \(v.range)")")
    }
}
