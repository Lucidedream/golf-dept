import ScorecardCore
import SwiftUI
import UIKit

@main
struct ScorecardApp: App {
    private let rotation = MonthlyPar()
    // An absent override follows the calendar; stored manual themes keep their existing raw values.
    @AppStorage("scorecardTheme") private var theme: ClubTheme?
    @AppStorage(Caddie.preferenceKey) private var defaultCaddie = Caddie.hound
    @AppStorage(ClubL10n.preferenceKey) private var language = ClubLanguage.system
    @State private var preferredLanguages = Locale.preferredLanguages
    @AppStorage("seasonalIcons") private var seasonalIcons = true
    @State private var updatingIcon = false
    @State private var today = Date.now
    @State private var appState: AppState
    @State private var opening = OpeningPolicy.launch
    @State private var homePhotos: [String: String] = [:]
    @Environment(\.scenePhase) private var scenePhase

    init() {
        let state = AppState()
        _appState = State(initialValue: state)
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
        while scenePhase == .active && opening == .finished {
            let icon = selectedIcon
            guard app.alternateIconName != icon else { return }
            do {
                try await app.setAlternateIconName(icon)
                guard app.alternateIconName == icon else { return }
            } catch {
                if scenePhase == .active {
                    appState.lastError = String(localized: "Couldn’t change the app icon. \(error.localizedDescription)", locale: appState.locale)
                }
                return
            }
        }
    }

    var body: some Scene {
        WindowGroup {
            let locale = language.locale(preferredLanguages: preferredLanguages)
            let almanac = ClubAlmanac(on: today)
            let palette = (theme ?? almanac.current).palette(on: today)
            let deck = HomePhotoDeck(theme: palette.theme)
            ClubhouseTabs(photo: homePhotos[deck.suffix] ?? deck.photos[0],
                          theme: $theme, almanac: almanac, rotation: rotation, today: today)
                .environment(appState)
                .environment(\.caddie, appState.par?.options.caddie ?? defaultCaddie)
                .environment(\.clubPalette, palette)
                .tint(palette.accent)
                .allowsHitTesting(opening == .finished)
                .accessibilityHidden(opening != .finished)
                .overlay {
                    if opening == .launch && appState.activeRound == nil {
                        Color("LaunchBackground").ignoresSafeArea()
                    } else if opening == .playing || opening == .fading {
                        OpeningPutt(theme: palette.theme, season: almanac.openingSeason(for: theme), finish: finishOpening)
                            .opacity(opening == .playing ? 1 : 0)
                            .animation(.easeOut(duration: 0.35), value: opening)
                    }
                }
                .environment(\.locale, locale)
                .onChange(of: locale, initial: true) { appState.locale = locale }
                .onReceive(NotificationCenter.default.publisher(for: NSLocale.currentLocaleDidChangeNotification)) { _ in
                    preferredLanguages = Locale.preferredLanguages
                }
                .task(id: opening) {
                    guard opening == .fading else { return }
                    do { try await Task.sleep(for: .milliseconds(350)) } catch { return }
                    guard opening == .fading else { return }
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
                    appState.refreshProfilesIfNeeded()
                }
                .onReceive(NotificationCenter.default.publisher(for: .NSCalendarDayChanged)) { _ in
                    today = .now
                    appState.refreshProfilesIfNeeded()
                }
                .onChange(of: scenePhase, initial: true) { oldPhase, newPhase in
                    if oldPhase == .background && newPhase != .background {
                        today = .now
                        let refreshed = HomePhotoDeck(theme: theme ?? ClubAlmanac(on: today).current)
                        homePhotos = [refreshed.suffix: refreshed.draw()]
                    }
                    if newPhase == .active {
                        appState.refreshProfilesIfNeeded()
                        preferredLanguages = Locale.preferredLanguages
                        today = .now
                        opening.activate(hasRound: appState.activeRound != nil || appState.isEditingArchivedRound)
                        Task { await syncIcon() }
                    } else if oldPhase != newPhase && (newPhase == .inactive || newPhase == .background) {
                        if newPhase == .background { opening.enterBackground() }
                        if newPhase == .background || !appState.voice.requesting { appState.voice.stop() }
                        appState.flushActiveRound()
                    }
                }
        }
    }
}
