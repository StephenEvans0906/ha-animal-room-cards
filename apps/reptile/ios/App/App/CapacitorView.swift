import SwiftUI
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> ReptileViewController {
        ReptileViewController()
    }

    public func updateUIViewController(_ vc: ReptileViewController, context: Context) {}
}

/// The app's page. Registers the app's own plugins (Capacitor 9: registerPluginInstance in capacitorDidLoad, as Siphon
/// does) and keeps the dark background behind the page so there's never a white flash: the kit's --k-bg, #06140a
/// (styles.css). Like Siphon, the page's text follows Settings › Accessibility › Text Size, up to 150% (R11 #13).
public final class ReptileViewController: CAPBridgeViewController {
    static let background = UIColor(red: 0x06 / 255, green: 0x14 / 255, blue: 0x0A / 255, alpha: 1)
    private var loading: NSKeyValueObservation?
    private var told = ""

    override public func capacitorDidLoad() {
        bridge?.registerPluginInstance(ReptileWidgetPlugin())
    }

    override public func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = ReptileViewController.background
        webView?.isOpaque = false
        webView?.backgroundColor = ReptileViewController.background
        webView?.scrollView.backgroundColor = ReptileViewController.background
        loading = webView?.observe(\.isLoading) { [weak self] w, _ in
            DispatchQueue.main.async { if !w.isLoading { self?.tellPage() } }
        }
        NotificationCenter.default.addObserver(self, selector: #selector(tellPage), name: UIContentSizeCategory.didChangeNotification, object: nil)
    }

    override public func traitCollectionDidChange(_ previous: UITraitCollection?) {
        super.traitCollectionDidChange(previous)
        tellPage()
    }

    /// Tells the page the text size (as Siphon's CapacitorView does), once per size and page load.
    @objc private func tellPage() {
        guard let w = webView else { return }
        let js = "(function(){var put=function(){var d=document.documentElement;if(!d)return false;d.style.webkitTextSizeAdjust='\(textPercent())%';window.dispatchEvent(new Event('resize'));return true;};if(!put())document.addEventListener('DOMContentLoaded',put,{once:true});})();"
        let key = js + (w.isLoading ? "" : w.url?.absoluteString ?? "")
        if key == told { return }
        told = key
        w.evaluateJavaScript(js)
    }

    /// Settings › Accessibility › Text Size, as the share of the usual size the page's text gets (Android's WebView does the
    /// same with its own setting). The largest sizes stop at 150%, where the layouts still hold. (The same steps as Siphon.)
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
