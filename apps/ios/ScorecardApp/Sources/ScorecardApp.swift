import ScorecardCore
import SwiftUI
import UIKit

@main
struct ScorecardApp: App {
    private enum Opening { case playing, fading, finished }

    private let rotation = MonthlyPar()
    // An absent override follows the calendar; stored manual themes keep their existing raw values.
    @AppStorage("scorecardTheme") private var theme: ClubTheme?
    @AppStorage("seasonalIcons") private var seasonalIcons = true
    @State private var updatingIcon = false
    @State private var today = Date.now
    @State private var appState: AppState
    @State private var opening: Opening
    @State private var homePhotos: [String: String] = [:]
    @Environment(\.scenePhase) private var scenePhase

    init() {
        let state = AppState()
        _appState = State(initialValue: state)
        _opening = State(initialValue: state.activeRound == nil ? .playing : .finished)
        let bar = UINavigationBar.appearance()
        bar.titleTextAttributes = Self.titleAttributes(.headline)
        bar.largeTitleTextAttributes = Self.titleAttributes(.largeTitle)
    }

    private static func titleAttributes(_ style: UIFont.TextStyle) -> [NSAttributedString.Key: Any] {
        let font = UIFont.preferredFont(forTextStyle: style)
        let serif = font.fontDescriptor.withDesign(.serif) ?? font.fontDescriptor
        return [.font: UIFont(descriptor: serif, size: 0)]
    }

    private var selectedIcon: String? {
        guard seasonalIcons else { return nil }
        return (theme ?? ClubAlmanac(on: today).current).appIconName
    }

    private func finishOpening() {
        guard opening == .playing else { return }
        opening = .fading
    }

    @MainActor
    private func syncIcon() async {
        let app = UIApplication.shared
        guard opening == .finished, app.supportsAlternateIcons, !updatingIcon else { return }
        updatingIcon = true
        defer { updatingIcon = false }
        while scenePhase == .active {
            let icon = selectedIcon
            guard app.alternateIconName != icon else { return }
            do {
                try await app.setAlternateIconName(icon)
                guard app.alternateIconName == icon else { return }
            } catch {
                if scenePhase == .active { appState.lastError = "Couldn’t change the app icon. \(error.localizedDescription)" }
                return
            }
        }
    }

    var body: some Scene {
        WindowGroup {
            let almanac = ClubAlmanac(on: today)
            let palette = (theme ?? almanac.current).palette(on: today)
            let deck = HomePhotoDeck(theme: palette.theme)
            ClubhouseTabs(photo: homePhotos[deck.suffix] ?? deck.photos[0],
                          theme: $theme, almanac: almanac, rotation: rotation, today: today)
                .environment(appState)
                .environment(\.homePar, rotation.character(in: almanac, theme: theme))
                .environment(\.clubPalette, palette)
                .tint(palette.accent)
                .allowsHitTesting(opening == .finished)
                .accessibilityHidden(opening != .finished)
                .overlay {
                    if opening != .finished {
                        OpeningPutt(theme: palette.theme, season: almanac.openingSeason(for: theme), finish: finishOpening)
                            .opacity(opening == .playing ? 1 : 0)
                            .animation(.easeOut(duration: 0.35), value: opening)
                    }
                }
                .task(id: opening) {
                    guard opening == .fading else { return }
                    do { try await Task.sleep(for: .milliseconds(350)) } catch { return }
                    opening = .finished
                }
                .onChange(of: opening) { _, phase in
                    if phase == .finished { Task { await syncIcon() } }
                }
                .onChange(of: selectedIcon, initial: true) {
                    Task { await syncIcon() }
                }
                .onChange(of: deck.suffix, initial: true) {
                    if homePhotos[deck.suffix] == nil {
                        homePhotos[deck.suffix] = deck.draw()
                    }
                }
                .onReceive(NotificationCenter.default.publisher(for: UIApplication.significantTimeChangeNotification)) { _ in
                    today = .now
                }
                .onReceive(NotificationCenter.default.publisher(for: .NSCalendarDayChanged)) { _ in
                    today = .now
                }
                .onChange(of: scenePhase) { oldPhase, newPhase in
                    if oldPhase == .background {
                        today = .now
                        let refreshed = HomePhotoDeck(theme: theme ?? ClubAlmanac(on: today).current)
                        homePhotos = [refreshed.suffix: refreshed.draw()]
                    }
                    if newPhase == .active {
                        today = .now
                        Task { await syncIcon() }
                    } else if newPhase == .inactive || newPhase == .background {
                        if newPhase == .background || !appState.voice.requesting { appState.voice.stop() }
                        appState.flushActiveRound()
                    }
                }
        }
    }
}
