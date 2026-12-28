import Capacitor
import SwiftUI
import WebKit
import WidgetKit

// The Isopod app's page (replaces the template's CapacitorView.swift; scripts/ios.js copies it in). Registers the app's
// own plugin, IsoWidget: the same name and method as Android's (native/android/java/IsoWidgetPlugin.java), so isoapp.js
// calls it the same way on both.
public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> IsoViewController { IsoViewController() }
    public func updateUIViewController(_ vc: IsoViewController, context: Context) {}
}

public final class IsoViewController: CAPBridgeViewController {
    static let background = UIColor(red: 0x14 / 255, green: 0x0B / 255, blue: 0x06 / 255, alpha: 1)
    override public func capacitorDidLoad() {
        bridge?.registerPluginInstance(IsoWidgetPlugin())
    }
    override public func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = IsoViewController.background
        webView?.isOpaque = false
        webView?.backgroundColor = IsoViewController.background
        webView?.scrollView.backgroundColor = IsoViewController.background
        webView?.scrollView.contentInsetAdjustmentBehavior = .never
        // (R11: the text size chosen in Settings reaches the page, as Siphon's does: on each load and whenever it changes)
        loading = webView?.observe(\.isLoading) { [weak self] w, _ in
            DispatchQueue.main.async { if !w.isLoading { self?.tellPage() } }
        }
        NotificationCenter.default.addObserver(self, selector: #selector(tellPage), name: UIContentSizeCategory.didChangeNotification, object: nil)
    }

    private var loading: NSKeyValueObservation?
    private var told = ""

    @objc private func tellPage() {
        guard let w = webView else { return }
        let js = "(function(){var put=function(){var d=document.documentElement;if(!d)return false;d.style.webkitTextSizeAdjust='\(textPercent())%';window.dispatchEvent(new Event('resize'));return true;};if(!put())document.addEventListener('DOMContentLoaded',put,{once:true});})();"
        let key = js + (w.isLoading ? "" : w.url?.absoluteString ?? "")
        if key == told { return }
        told = key
        w.evaluateJavaScript(js)
    }

    /// Settings › Accessibility › Text Size, as the share of the usual size the page's text gets (Android's WebView does the
    /// same with its own setting). The largest sizes stop at 150%, where the layouts still hold (Siphon's steps).
    private func textPercent() -> Int {
        switch traitCollection.preferredContentSizeCategory {
        case .extraSmall: return 88
        case .small: return 92
        case .medium: return 96
        case .extraLarge: return 110
        case .extraExtraLarge: return 120
        case .extraExtraExtraLarge: return 130
        case .accessibilityMedium: return 140
        case .accessibilityLarge, .accessibilityExtraLarge, .accessibilityExtraExtraLarge, .accessibilityExtraExtraExtraLarge: return 150
        default: return 100
        }
    }
}

/// window.Capacitor.Plugins.IsoWidget: update({json}) keeps what's due today for the widget (App Group "__GROUP__") and
/// draws the widget again.
@objc(IsoWidgetPlugin)
public final class IsoWidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "IsoWidgetPlugin"
    public let jsName = "IsoWidget"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise)]
    static let group = "__GROUP__"

    @objc func update(_ call: CAPPluginCall) {
        guard let json = call.getString("json"), let data = json.data(using: .utf8),
              (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] != nil else {
            call.reject("The widget's data isn't valid"); return
        }
        guard let defaults = UserDefaults(suiteName: IsoWidgetPlugin.group) else { call.reject("The widget's shared storage isn't available"); return }
        defaults.set(json, forKey: "isowidget")
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve(["ok": true])
    }
}
