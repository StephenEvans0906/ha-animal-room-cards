import Capacitor
import SwiftUI
import WidgetKit

// The Isopod app's page (replaces the template's CapacitorView.swift; scripts/ios.js copies it in). Registers the app's
// own plugin, IsoWidget: the same name and method as Android's (native/android/java/IsoWidgetPlugin.java), so isoapp.js
// calls it the same way on both.
public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> IsoViewController { IsoViewController() }
    public func updateUIViewController(_ vc: IsoViewController, context: Context) {}
}

public final class IsoViewController: CAPBridgeViewController {
    static let background = UIColor(red: 0x1B / 255, green: 0x24 / 255, blue: 0x1D / 255, alpha: 1)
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
