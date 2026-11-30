import Foundation
import Capacitor
import GameKit

/// Game Center (achievements, leaderboards) and the iCloud save slot for Star Bandits.
/// JS side: src/platform/gameServices.ts. Every call resolves quietly when Game Center is off,
/// so the game never depends on it. Setup: docs/GAME-SERVICES.md.
@objc(StarBanditsGamesPlugin)
public class StarBanditsGamesPlugin: CAPPlugin, CAPBridgedPlugin, GKGameCenterControllerDelegate {
    public let identifier = "StarBanditsGamesPlugin"
    public let jsName = "StarBanditsGames"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "signIn", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "unlockAchievement", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "submitScore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "showAchievements", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "showLeaderboards", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cloudLoad", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cloudSave", returnType: CAPPluginReturnPromise),
    ]

    private static let cloudKey = "profile"
    private var pendingSignIn: [CAPPluginCall] = []
    private var signInStarted = false

    // MARK: sign-in

    @objc func signIn(_ call: CAPPluginCall) {
        let player = GKLocalPlayer.local
        if player.isAuthenticated {
            call.resolve(["signedIn": true, "name": player.displayName])
            return
        }
        pendingSignIn.append(call)
        if signInStarted { return }
        signInStarted = true
        player.authenticateHandler = { [weak self] viewController, error in
            guard let self = self else { return }
            DispatchQueue.main.async {
                if let vc = viewController {
                    // Game Center wants to show its own login sheet
                    self.bridge?.viewController?.present(vc, animated: true)
                    return
                }
                let ok = error == nil && player.isAuthenticated
                let calls = self.pendingSignIn
                self.pendingSignIn = []
                self.signInStarted = ok
                for c in calls {
                    c.resolve(ok ? ["signedIn": true, "name": player.displayName] : ["signedIn": false])
                }
            }
        }
    }

    // MARK: achievements & leaderboards

    @objc func unlockAchievement(_ call: CAPPluginCall) {
        guard GKLocalPlayer.local.isAuthenticated, let id = call.getString("id") else {
            call.resolve()
            return
        }
        let a = GKAchievement(identifier: id)
        a.percentComplete = 100
        a.showsCompletionBanner = true
        GKAchievement.report([a]) { _ in call.resolve() }
    }

    @objc func submitScore(_ call: CAPPluginCall) {
        guard GKLocalPlayer.local.isAuthenticated, let lb = call.getString("leaderboard") else {
            call.resolve()
            return
        }
        let score = call.getInt("score") ?? 0
        GKLeaderboard.submitScore(score, context: 0, player: GKLocalPlayer.local, leaderboardIDs: [lb]) { _ in call.resolve() }
    }

    @objc func showAchievements(_ call: CAPPluginCall) {
        present(GKGameCenterViewController(state: .achievements), call)
    }

    @objc func showLeaderboards(_ call: CAPPluginCall) {
        if let lb = call.getString("leaderboard") {
            present(GKGameCenterViewController(leaderboardID: lb, playerScope: .global, timeScope: .allTime), call)
        } else {
            present(GKGameCenterViewController(state: .leaderboards), call)
        }
    }

    private func present(_ vc: GKGameCenterViewController, _ call: CAPPluginCall) {
        guard GKLocalPlayer.local.isAuthenticated else {
            call.reject("not signed in")
            return
        }
        DispatchQueue.main.async {
            vc.gameCenterDelegate = self
            self.bridge?.viewController?.present(vc, animated: true)
            call.resolve()
        }
    }

    public func gameCenterViewControllerDidFinish(_ gameCenterViewController: GKGameCenterViewController) {
        gameCenterViewController.dismiss(animated: true)
    }

    // MARK: cloud slot (iCloud key-value store, up to 1 MB; the profile is a few KB)

    @objc func cloudLoad(_ call: CAPPluginCall) {
        let store = NSUbiquitousKeyValueStore.default
        store.synchronize()
        if let data = store.string(forKey: Self.cloudKey) {
            call.resolve(["data": data])
        } else {
            call.resolve(["data": NSNull()])
        }
    }

    @objc func cloudSave(_ call: CAPPluginCall) {
        guard let data = call.getString("data") else {
            call.reject("no data")
            return
        }
        let store = NSUbiquitousKeyValueStore.default
        store.set(data, forKey: Self.cloudKey)
        store.synchronize()
        call.resolve()
    }
}
