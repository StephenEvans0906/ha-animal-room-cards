import SwiftUI
import ImageIO
import UIKit
import WidgetKit

/// The widgets' look, the same as Android's WidgetKit.java: a deep teal card, teal accent, muted grey-teal, green for
/// done, amber for due, soft red for a week late. It stays dark in light mode too, as the app does.
enum Look {
    static func rgb(_ v: UInt32, _ a: Double = 1) -> Color {
        Color(.sRGB, red: Double((v >> 16) & 255) / 255, green: Double((v >> 8) & 255) / 255, blue: Double(v & 255) / 255, opacity: a)
    }
    static let ink = rgb(0x0F1E26), inkTop = rgb(0x16303A), white = Color.white, muted = rgb(0x93AEB5), teal = rgb(0x6FD3C5)
    static let green = rgb(0x5FD39B), amber = rgb(0xF2B14C), red = rgb(0xFF8A7A), dim = rgb(0x7F9AA1)
    static let iconBg = rgb(0x1E3D47), doneBg = rgb(0x1F4A3A), ring = rgb(0x5FA8A0), done = rgb(0x3DBE85), arm = rgb(0xE9A23B)
    static let margin: CGFloat = 16

    static func lateColor(_ n: Int) -> Color { n >= 7 ? red : amber }

    static var card: some View { LinearGradient(colors: [inkTop, ink], startPoint: .top, endPoint: .bottom) }

    // MARK: text that fits, measured as it will be drawn, so nothing is cut in the middle of a word

    static func width(_ s: String, _ size: CGFloat, _ medium: Bool = false) -> CGFloat {
        // (a little over: SwiftUI draws some lines a touch wider than UIKit measures them)
        ceil((s as NSString).size(withAttributes: [.font: UIFont.systemFont(ofSize: size, weight: medium ? .semibold : .regular)]).width * 1.02) + 1
    }
    static func fits(_ s: String, _ size: CGFloat, _ room: CGFloat, _ medium: Bool = false) -> Bool { width(s, size, medium) <= room }

    /// The first (longest) of the forms that fits, else the last (the shortest).
    static func pick(_ size: CGFloat, _ room: CGFloat, _ medium: Bool, _ forms: String...) -> String {
        let f = forms.filter { !$0.isEmpty }
        return f.first { fits($0, size, room, medium) } ?? f.last ?? ""
    }
    /// The largest size from big down to small at which it fits on one line.
    static func size(_ s: String, _ big: CGFloat, _ small: CGFloat, _ room: CGFloat, _ medium: Bool) -> CGFloat {
        var x = big
        while x > small { if fits(s, x, room, medium) { return x }; x -= 0.5 }
        return small
    }

    /// The phone's text size setting (Dynamic Type), kept within what a widget's fixed size can hold.
    static func typeScale(_ t: DynamicTypeSize) -> CGFloat {
        switch t {
        case .xSmall: return 0.92
        case .small: return 0.95
        case .medium, .large: return 1
        case .xLarge: return 1.06
        case .xxLarge: return 1.12
        default: return 1.18
        }
    }

    // MARK: the water change fact ("Water Change 3d Late"), full words; the short form follows a drop icon

    static func waterChange(_ t: Tank, _ today: String) -> (full: String, short: String, color: Color) {
        func two(_ f: String, _ c: Color) -> (String, String, Color) { ("Water Change \(f)", f, c) }
        if t.wcDays != 0, let left = Day.between(today, t.nextWc) {
            if left < 0 { return two("\(-left)d Late", lateColor(-left)) }
            if left == 0 { return two("Due Today", amber) }
            return two(left == 1 ? "Tomorrow" : "In \(left)d", muted)
        }
        if let since = Day.between(t.lastWc, today) { return two(Day.ago(since), muted) }
        return t.wcDays == 0 ? two("As Needed", muted) : ("No Water Change Yet", "None Yet", muted)
    }
}

// MARK: - icons: the same line icons as Android's drawables (24 x 24), drawn from their path data

enum Icon: String {
    case wc = "M12,2c-5.33,4.55 -8,8.48 -8,11.8c0,4.98 3.8,8.2 8,8.2s8,-3.22 8,-8.2C20,10.48 17.33,6.55 12,2z"
    case feed = "M11,9H9V2H7v7H5V2H3v7c0,2.12 1.66,3.84 3.75,3.97V22h2.5v-9.03C11.34,12.84 13,11.12 13,9V2h-2V9zM16,6v8h2.5v8H21V2C18.24,2 16,4.24 16,6z"
    case gear = "M22.7,19l-9.1,-9.1c0.9,-2.3 0.4,-5 -1.5,-6.9c-2,-2 -5,-2.4 -7.4,-1.3L9,6L6,9L1.6,4.7C0.4,7.1 0.9,10.1 2.9,12.1c1.9,1.9 4.6,2.4 6.9,1.5l9.1,9.1c0.4,0.4 1,0.4 1.4,0l2.3,-2.3C23.1,20 23.1,19.3 22.7,19z"
    case dose = "M19.8,18.4L14,10.67V6.5l1.35,-1.69C15.61,4.48 15.38,4 14.96,4H9.04C8.62,4 8.39,4.48 8.65,4.81L10,6.5v4.17L4.2,18.4C3.71,19.06 4.18,20 5,20h14C19.82,20 20.29,19.06 19.8,18.4z"
    case test = "M5,9.2h3V19H5V9.2zM10.6,5h2.8v14h-2.8V5zM16.2,13H19v6h-2.8V13z"
    case treat = "M19,3H5C3.9,3 3,3.9 3,5v14c0,1.1 0.9,2 2,2h14c1.1,0 2,-0.9 2,-2V5C21,3.9 20.1,3 19,3zM17,13h-4v4h-2v-4H7v-2h4V7h2v4h4V13z"
    case quar = "M6,2v6h0.01L6,8.01 10,12l-4,4 0.01,0.01H6V22h12v-5.99h-0.01L18,16l-4,-4 4,-3.99 -0.01,-0.01H18V2H6z"
    case topoff = "M9.5,6c-3.33,2.84 -5,5.3 -5,7.37c0,3.11 2.38,5.13 5,5.13s5,-2.02 5,-5.13C14.5,11.3 12.83,8.84 9.5,6zM17,2v3h-3v2h3v3h2V7h3V5h-3V2h-2z"
    case task = "M9,16.17L4.83,12l-1.42,1.41L9,19L21,7l-1.41,-1.41z"
    case mark = "M3,12c1.8,-3.6 5.4,-5.5 9.3,-5c2.6,0.33 4.6,1.9 5.9,3.6L21.5,7.5v9l-3.3,-3.1c-1.3,1.7 -3.3,3.27 -5.9,3.6C8.4,17.5 4.8,15.6 3,12zM7,11.2a1.2,1.2 0,1 0,2.4 0a1.2,1.2 0,1 0,-2.4 0z"
    case falling = "M16,18l2.29,-2.29 -4.88,-4.88 -4,4L2,7.41 3.41,6l6,6 4,-4 6.3,6.29L22,12v6z"
    case rising = "M16,6l2.29,2.29 -4.88,4.88 -4,-4L2,16.59 3.41,18l6,-6 4,4 6.3,-6.29L22,12V6z"
    case swing = "M7,2v11h3v9l7,-12h-4l4,-8z"
    case alert = "M1,21h22L12,2 1,21zM13,18h-2v-2h2v2zM13,14h-2v-4h2v4z"
    case bulb = "M9,21c0,0.55 0.45,1 1,1h4c0.55,0 1,-0.45 1,-1v-1H9v1zM12,2C8.14,2 5,5.14 5,9c0,2.38 1.19,4.47 3,5.74V17c0,0.55 0.45,1 1,1h6c0.55,0 1,-0.45 1,-1v-2.26c1.81,-1.27 3,-3.36 3,-5.74C19,5.14 15.86,2 12,2z"
    case refresh = "M17.65,6.35C16.2,4.9 14.21,4 12,4c-4.42,0 -7.99,3.58 -7.99,8s3.57,8 7.99,8c3.73,0 6.84,-2.55 7.73,-6h-2.08c-0.82,2.33 -3.04,4 -5.65,4 -3.31,0 -6,-2.69 -6,-6s2.69,-6 6,-6c1.66,0 3.14,0.69 4.22,1.78L13,11h7V4l-2.35,2.35z"

    static func kind(_ k: String) -> Icon {
        switch k {
        case "wc": return .wc
        case "topoff": return .topoff
        case "feed": return .feed
        case "gear": return .gear
        case "dose": return .dose
        case "test": return .test
        case "treat": return .treat
        case "quar": return .quar
        default: return .task
        }
    }
    static func warning(_ k: String) -> Icon { k == "falling" ? .falling : k == "swing" ? .swing : k == "rising" ? .rising : .alert }
}

struct IconShape: Shape {
    let icon: Icon
    func path(in r: CGRect) -> Path {
        let k = min(r.width, r.height) / 24
        return PathData.path(icon.rawValue).applying(CGAffineTransform(translationX: r.midX - 12 * k, y: r.midY - 12 * k).scaledBy(x: k, y: k))
    }
}

struct IconView: View {
    let icon: Icon, size: CGFloat, color: Color
    init(_ icon: Icon, _ size: CGFloat, _ color: Color) { self.icon = icon; self.size = size; self.color = color }
    var body: some View { IconShape(icon: icon).fill(color, style: FillStyle(eoFill: true)).frame(width: size, height: size).accessibilityHidden(true) }
}

/// A small SVG path reader: the commands Android's vector drawables use (M L H V C S A Z, absolute and relative).
enum PathData {
    private static var cache: [String: Path] = [:]
    private static let lock = NSLock()

    static func path(_ d: String) -> Path {
        lock.lock(); defer { lock.unlock() }
        if let p = cache[d] { return p }
        let p = parse(d)
        cache[d] = p
        return p
    }

    static func parse(_ d: String) -> Path {
        var p = Path(), cur = CGPoint.zero, start = CGPoint.zero, ctrl: CGPoint?
        let ch = Array(d.unicodeScalars)
        var i = 0
        func skip() { while i < ch.count, ch[i] == " " || ch[i] == "," { i += 1 } }
        func isDigit(_ c: Unicode.Scalar) -> Bool { c.value >= 48 && c.value <= 57 }
        func number() -> CGFloat? {
            skip()
            var s = "", dot = false
            if i < ch.count, ch[i] == "-" || ch[i] == "+" { s.unicodeScalars.append(ch[i]); i += 1 }
            while i < ch.count {
                if isDigit(ch[i]) { s.unicodeScalars.append(ch[i]) } else if ch[i] == ".", !dot { dot = true; s.unicodeScalars.append(ch[i]) } else { break }
                i += 1
            }
            return Double(s).map { CGFloat($0) }
        }
        func more() -> Bool { skip(); return i < ch.count && (isDigit(ch[i]) || ch[i] == "-" || ch[i] == "." || ch[i] == "+") }
        while true {
            skip()
            guard i < ch.count else { break }
            var c = Character(ch[i])
            i += 1
            if c == "z" || c == "Z" { p.closeSubpath(); cur = start; ctrl = nil; continue }
            repeat {
                let rel = c.isLowercase, o = rel ? cur : .zero
                func pt() -> CGPoint? { guard let x = number(), let y = number() else { return nil }; return CGPoint(x: o.x + x, y: o.y + y) }
                switch Character(c.lowercased()) {
                case "m":
                    guard let a = pt() else { return p }
                    p.move(to: a); cur = a; start = a; ctrl = nil
                    c = rel ? "l" : "L"
                case "l":
                    guard let a = pt() else { return p }
                    p.addLine(to: a); cur = a; ctrl = nil
                case "h":
                    guard let x = number() else { return p }
                    cur = CGPoint(x: o.x + x, y: cur.y); p.addLine(to: cur); ctrl = nil
                case "v":
                    guard let y = number() else { return p }
                    cur = CGPoint(x: cur.x, y: o.y + y); p.addLine(to: cur); ctrl = nil
                case "c":
                    guard let a = pt(), let b = pt(), let e = pt() else { return p }
                    p.addCurve(to: e, control1: a, control2: b); cur = e; ctrl = b
                case "s":
                    guard let b = pt(), let e = pt() else { return p }
                    let a = ctrl.map { CGPoint(x: 2 * cur.x - $0.x, y: 2 * cur.y - $0.y) } ?? cur
                    p.addCurve(to: e, control1: a, control2: b); cur = e; ctrl = b
                case "a":
                    // only the fish's eye uses arcs: circles drawn as two half turns
                    guard let r = number(), number() != nil, number() != nil, let _ = number(), let sweep = number(), let e = pt() else { return p }
                    let mid = CGPoint(x: (cur.x + e.x) / 2, y: (cur.y + e.y) / 2)
                    let a0 = atan2(cur.y - mid.y, cur.x - mid.x)
                    p.addArc(center: mid, radius: r, startAngle: .radians(a0), endAngle: .radians(a0 + (sweep == 0 ? -Double.pi : Double.pi)), clockwise: sweep == 0)
                    cur = e; ctrl = nil
                default: return p
                }
            } while more()
        }
        return p
    }
}

// MARK: - the widget's size and drawing mode: iOS's own, or what a snapshot test asks for (iOS lets nobody set its own)

private struct TestFamilyKey: EnvironmentKey { static let defaultValue: WidgetFamily? = nil }
private struct TestModeKey: EnvironmentKey { static let defaultValue: WidgetRenderingMode? = nil }
extension EnvironmentValues {
    var testFamily: WidgetFamily? { get { self[TestFamilyKey.self] } set { self[TestFamilyKey.self] = newValue } }
    var testMode: WidgetRenderingMode? { get { self[TestModeKey.self] } set { self[TestModeKey.self] = newValue } }
}

@propertyWrapper struct Family: DynamicProperty {
    @Environment(\.widgetFamily) private var real
    @Environment(\.testFamily) private var test
    init() {}
    var wrappedValue: WidgetFamily { test ?? real }
}

@propertyWrapper struct RenderMode: DynamicProperty {
    @Environment(\.widgetRenderingMode) private var real
    @Environment(\.testMode) private var test
    init() {}
    var wrappedValue: WidgetRenderingMode { test ?? real }
}

// MARK: - pieces every widget uses

/// One line of text at a fixed size (its form was already picked to fit).
struct Line: View {
    let text: String, size: CGFloat, color: Color, medium: Bool
    init(_ t: String, _ s: CGFloat, _ c: Color, _ m: Bool = false) { text = t; size = s; color = c; medium = m }
    var body: some View { Text(text).font(.system(size: size, weight: medium ? .semibold : .regular)).foregroundColor(color).lineLimit(1).minimumScaleFactor(0.7).fixedSize(horizontal: false, vertical: true) } // (never "7…": a line still too wide gets smaller; one short of height doesn't)
}

/// The Siphon badge: the white fish on a teal gradient circle.
struct Badge: View {
    let size: CGFloat
    @RenderMode private var mode
    var body: some View {
        ZStack {
            if mode == .fullColor {
                Circle().fill(LinearGradient(colors: [Look.rgb(0x5FE0D0), Look.rgb(0x127A84)], startPoint: .topLeading, endPoint: .bottomTrailing))
            } else { Circle().fill(Color.white.opacity(0.18)) }
            IconView(.mark, size * 0.64, .white)
        }
        .frame(width: size, height: size)
        .widgetAccentable()
        .accessibilityLabel("Siphon")
    }
}

/// A row's icon on its round background.
struct Disc: View {
    let icon: Icon, size: CGFloat, color: Color, fill: Color
    init(_ i: Icon, _ s: CGFloat, _ c: Color = Look.teal, _ f: Color = Look.iconBg) { icon = i; size = s; color = c; fill = f }
    @RenderMode private var mode
    var body: some View {
        ZStack {
            Circle().fill(mode == .fullColor ? fill : Color.white.opacity(0.14))
            IconView(icon, size * 0.58, color)
        }
        .frame(width: size, height: size)
        .widgetAccentable()
    }
}

enum Check { case none, ring, armed, done, open }

/// The round check on the right: an empty ring, amber once tapped, green once logged; a row that opens its tank shows ›.
struct CheckView: View {
    let check: Check, size: CGFloat
    @RenderMode private var mode
    var body: some View {
        Group {
            switch check {
            case .none: EmptyView()
            case .ring: Circle().strokeBorder(Look.ring, lineWidth: 2)
            case .armed: Circle().fill(mode == .fullColor ? Look.arm : Color.white.opacity(0.55))
            case .done: ZStack { Circle().fill(mode == .fullColor ? Look.done : Color.white.opacity(0.28)); IconView(.task, size * 0.66, .white) }
            case .open: Image(systemName: "chevron.right").font(.system(size: size * 0.52, weight: .semibold)).foregroundColor(Look.teal)
            }
        }
        .frame(width: check == .none ? 0 : size, height: size)
        .widgetAccentable()
        .accessibilityHidden(true)
    }
}

struct Chip: View {
    let text: String, ok: Bool, size: CGFloat
    var body: some View {
        Line(text, size, ok ? Look.green : Look.red, true).padding(.horizontal, 8).padding(.vertical, 3)
            .background(Capsule().fill(ok ? Look.rgb(0x3DBE85, 0.16) : Look.rgb(0xFF8A7A, 0.2)))
    }
}

/// The tank's own photo, never cropped: the whole picture, on a blurred and darkened copy of itself that fills the rest.
struct WholePhoto: View {
    let image: UIImage
    var body: some View {
        GeometryReader { g in
            ZStack {
                photo(PhotoLoader.blurred(image) ?? image).scaledToFill().frame(width: g.size.width, height: g.size.height).clipped()
                Color.black.opacity(0.45)
                photo(image).scaledToFit().frame(width: g.size.width, height: g.size.height)
            }
        }
        .accessibilityHidden(true)
    }
    private func photo(_ i: UIImage) -> some View {
        let v = Image(uiImage: i).resizable()
        if #available(iOS 18.0, *) { return AnyView(v.widgetAccentedRenderingMode(.fullColor)) }
        return AnyView(v)
    }
}

enum PhotoLoader {
    /// At most `side` pixels on its long side, so a widget's memory stays small.
    static func load(_ url: URL, side: CGFloat = 700) -> UIImage? {
        guard let src = CGImageSourceCreateWithURL(url as CFURL, nil),
              let cg = CGImageSourceCreateThumbnailAtIndex(src, 0, [
                kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true,
                kCGImageSourceThumbnailMaxPixelSize: side, kCGImageSourceShouldCacheImmediately: true,
              ] as CFDictionary) else { return nil }
        return UIImage(cgImage: cg)
    }

    /// The soft fill: the photo made tiny, then smoothed up again (cheap enough for a widget).
    static func blurred(_ i: UIImage) -> UIImage? {
        guard i.size.width > 0, i.size.height > 0 else { return nil }
        let f = UIGraphicsImageRendererFormat()
        f.scale = 1; f.opaque = true
        func draw(_ x: UIImage, _ w: CGFloat) -> UIImage {
            let s = CGSize(width: w, height: max(2, (w * i.size.height / i.size.width).rounded()))
            return UIGraphicsImageRenderer(size: s, format: f).image { c in c.cgContext.interpolationQuality = .high; x.draw(in: CGRect(origin: .zero, size: s)) }
        }
        return draw(draw(draw(i, 64), 12), 160)
    }
}
