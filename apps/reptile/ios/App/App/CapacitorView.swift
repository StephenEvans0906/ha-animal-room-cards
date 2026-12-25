import SwiftUI
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> ReptileViewController {
        ReptileViewController()
    }

    public func updateUIViewController(_ vc: ReptileViewController, context: Context) {}
}

/// The app's page. Registers the app's own plugins (Capacitor 9: registerPluginInstance in capacitorDidLoad, as Siphon
/// does) and keeps the dark background behind the page so there's never a white flash.
public final class ReptileViewController: CAPBridgeViewController {
    static let background = UIColor(red: 0x16 / 255, green: 0x13 / 255, blue: 0x10 / 255, alpha: 1)

    override public func capacitorDidLoad() {
        bridge?.registerPluginInstance(ReptileWidgetPlugin())
    }

    override public func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = ReptileViewController.background
        webView?.isOpaque = false
        webView?.backgroundColor = ReptileViewController.background
        webView?.scrollView.backgroundColor = ReptileViewController.background
    }
}
