import Capacitor
import Foundation
import WidgetKit

/// window.Capacitor.Plugins.ReptileWidget: the iPhone side of the Android plugin of the same name
/// (android/.../ReptileWidgetPlugin.java), with the same method and answers.
/// update({ data }): data is a JSON string (an object is accepted too). It is saved in the App Group, then every
/// Reptile widget on the home screen draws again from it. A broken string never replaces the last good one.
@objc(ReptileWidgetPlugin)
public class ReptileWidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ReptileWidgetPlugin"
    public let jsName = "ReptileWidget"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
    ]

    @objc func update(_ call: CAPPluginCall) {
        var text: String?
        if let s = call.getString("data") {
            text = s
        } else if let o = call.getObject("data"), let d = try? JSONSerialization.data(withJSONObject: o) {
            text = String(data: d, encoding: .utf8)
        }
        guard let json = text else { call.reject("Couldn't update the widget: no data"); return }
        guard let d = json.data(using: .utf8), (try? JSONSerialization.jsonObject(with: d)) is [String: Any] else {
            call.reject("Couldn't update the widget: the data isn't a JSON object"); return
        }
        guard ReptileWidgetStore.save(json) else {
            call.reject("Couldn't update the widget: the App Group isn't set up"); return
        }
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve(["ok": true])
    }
}
