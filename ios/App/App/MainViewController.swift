import UIKit
import Capacitor

/// The app's bridge view controller: registers the app-local plugins (they live in the app target,
/// not in a package, so Capacitor can't find them on its own).
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(StarBanditsGamesPlugin())
    }
}
