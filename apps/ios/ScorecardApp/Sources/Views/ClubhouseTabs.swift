import ScorecardCore
import SwiftUI
import UIKit

private enum ClubTab: CaseIterable {
    case home, clubhouse, myGame, search

    var title: Text {
        switch self {
        case .home: Text("Home")
        case .clubhouse: Text("Clubhouse")
        case .myGame: Text("My Game")
        case .search: Text("Search")
        }
    }

    private var symbol: Image {
        switch self {
        case .home: Image(systemName: "house")
        case .clubhouse: Image(systemName: "building.columns")
        case .myGame: Image(systemName: "chart.bar")
        case .search: Image(systemName: "magnifyingglass")
        }
    }

    var label: Label<Text, Image> {
        Label { title } icon: { symbol }
    }

    @ViewBuilder func glassIcon(compact: Bool) -> some View {
        if self == .clubhouse {
            let size: CGFloat = compact ? 22 : 27
            Image("Clock345").resizable().scaledToFit().frame(width: size, height: size)
        } else {
            symbol.symbolVariant(.fill).font(.system(size: compact ? 18 : 22, weight: .medium))
        }
    }
}

struct ClubhouseTabs: View {
    @Environment(AppState.self) private var appState
    @Environment(\.clubPalette) private var palette
    let photo: String
    @Binding var theme: ClubTheme?
    let almanac: ClubAlmanac
    let rotation: MonthlyPar
    let today: Date

    @State private var selection = ClubTab.home
    @State private var homeRouteID: UUID?
    @State private var showingScoring = false
    @State private var showingSettings = false

    var body: some View {
        tabs
            .onChange(of: appState.myGameHomeRequest?.id, initial: true) { _, request in
                guard let request else { return }
                // Rebuild only the requested Home stack, including any destination-based pushes.
                homeRouteID = request
                selection = .home
            }
            .fullScreenCover(isPresented: $showingScoring) {
                NavigationStack {
                    ScoringView {
                        selection = .home
                        showingScoring = false
                    }
                    .toolbar {
                        ToolbarItem(placement: .topBarLeading) {
                            Button("Minimize Round", systemImage: "chevron.down", action: minimizeScoring)
                                .tint(palette.scoringBarInk)
                        }
                    }
                }
                .modifier(ClubhouseErrors(enabled: true))
                .environment(appState)
                .environment(\.clubPalette, palette)
            }
            .modifier(ClubhouseErrors(enabled: !showingScoring))
    }

    private func openScoring() {
        guard appState.activeRound != nil else { return }
        showingScoring = true
    }

    private func minimizeScoring() {
        showingScoring = false
    }

    private var tabs: some View {
        TabView(selection: $selection) {
            HomeView(photo: photo, today: today, openScoring: openScoring,
                     isForegroundTab: selection == .home && !showingScoring)
                .id(homeRouteID)
                .modifier(TabInset(selection: $selection, openScoring: openScoring))
                .tabItem { ClubTab.home.label }
                .tag(ClubTab.home)

            NavigationStack {
                ClubhouseView(today: today, onStartEdit: openScoring)
                    .toolbar {
                        ToolbarItem(placement: .topBarTrailing) {
                            Button {
                                showingSettings = true
                            } label: {
                                Label("Settings", systemImage: "gearshape")
                                    .labelStyle(.iconOnly)
                                    .symbolVariant(.fill)
                                    .frame(minWidth: 44, minHeight: 44)
                            }
                        }
                    }
                    .navigationDestination(isPresented: $showingSettings) {
                        SettingsView(theme: $theme, almanac: almanac, rotation: rotation)
                            .environment(\.isTabDestination, true)
                    }
            }
            .modifier(SeasonalEffects(visible: selection == .clubhouse && !showingScoring && appState.lastError == nil))
            .modifier(TabInset(selection: $selection, openScoring: openScoring))
            .tabItem { ClubTab.clubhouse.label }
            .tag(ClubTab.clubhouse)

            NavigationStack { MyGameView() }
                .modifier(TabInset(selection: $selection, openScoring: openScoring))
                .tabItem { ClubTab.myGame.label }
                .tag(ClubTab.myGame)

            NavigationStack { ClubSearchView(onStartEdit: openScoring) }
                .modifier(TabInset(selection: $selection, openScoring: openScoring))
                .tabItem { ClubTab.search.label }
                .tag(ClubTab.search)
        }
    }
}

private struct ClubhouseErrors: ViewModifier {
    @Environment(AppState.self) private var appState
    let enabled: Bool

    func body(content: Content) -> some View {
        content.alert("Clubhouse", isPresented: Binding(
            get: { enabled && appState.lastError != nil },
            set: { if !$0 { appState.lastError = nil } }
        )) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(appState.lastError ?? "")
        }
    }
}

struct ClubTabsHidden: PreferenceKey {
    static let defaultValue = false

    static func reduce(value: inout Bool, nextValue: () -> Bool) {
        value = value || nextValue()
    }
}

private struct TabInset: ViewModifier {
    @Environment(AppState.self) private var appState
    @State private var hidden = false
    @Binding var selection: ClubTab
    let openScoring: () -> Void

    func body(content: Content) -> some View {
        if #available(iOS 26, *) {
            content
                .toolbar(.hidden, for: .tabBar)
                .modifier(FloatingTabs(selection: $selection, openScoring: openScoring))
        } else {
            content
                .onPreferenceChange(ClubTabsHidden.self) { hidden = $0 }
                .toolbar(hidden ? .hidden : .automatic, for: .tabBar)
                .toolbarBackground(.thinMaterial, for: .tabBar)
                .safeAreaInset(edge: .bottom, spacing: 0) {
                    if appState.activeRound != nil && !hidden {
                        LiveRoundBar(inline: false, openScoring: openScoring)
                            .padding(.vertical, 6)
                            .background(.regularMaterial)
                            .overlay(alignment: .top) { Divider() }
                    }
                }
        }
    }
}

private extension EnvironmentValues {
    @Entry var isTabDestination = false
}

struct ClubTabRoot<Content: View>: View {
    @ViewBuilder let content: Content

    var body: some View {
        if #available(iOS 26, *) {
            RootScroll(content: content)
        } else {
            ScrollView { content }
        }
    }
}

@available(iOS 26, *)
@MainActor @Observable
private final class TabNavigation {
    var position = ScrollPosition()
    var glassTop: CGFloat?
    @ObservationIgnored weak var stack: UINavigationController?

    func reselect(animated: Bool) {
        if let stack, stack.viewControllers.count > 1 {
            stack.popToRootViewController(animated: animated)
        } else {
            withAnimation(animated ? .default : nil) { position.scrollTo(edge: .top) }
        }
    }
}

// Pushed lists and editors keep their own scroll position, not the tab root's.
extension View {
    @ViewBuilder func clubTabClearance(_ enabled: Bool) -> some View {
        if #available(iOS 26, *), enabled {
            modifier(TabDestinationClearance())
        } else {
            self
        }
    }
}

@available(iOS 26, *)
private struct TabDestinationClearance: ViewModifier {
    @Environment(TabNavigation.self) private var navigation
    @State private var bottom: CGFloat = 0

    func body(content: Content) -> some View {
        content
            .safeAreaPadding(.bottom, navigation.glassTop.map { max(0, bottom - $0) } ?? 0)
            .onGeometryChange(for: CGFloat.self) {
                $0.frame(in: .global).maxY - $0.safeAreaInsets.bottom
            } action: { bottom = $0 }
    }
}

@available(iOS 26, *)
private struct RootScroll<Content: View>: View {
    let content: Content
    @Environment(TabNavigation.self) private var navigation
    @Environment(\.isTabDestination) private var isDestination
    @State private var destinationPosition = ScrollPosition()
    @State private var viewportBottom: CGFloat = 0
    @State private var bottom = ScrollBottom()

    private struct ScrollBottom: Equatable {
        var inset: CGFloat = 0
        var pinned = false
    }

    var body: some View {
        @Bindable var navigation = navigation
        // NavigationStack can drop the outer safe-area inset. Reserve only the
        // part of the scrollable viewport still covered by the floating controls.
        let clearance = navigation.glassTop.map { max(0, viewportBottom - bottom.inset - $0) } ?? 0
        ScrollView {
            content.padding(.bottom, clearance)
        }
        .scrollPosition(isDestination ? $destinationPosition : $navigation.position)
        .defaultScrollAnchor(bottom.pinned ? .bottom : nil, for: .sizeChanges)
        .onGeometryChange(for: CGFloat.self) { $0.frame(in: .global).maxY } action: { viewportBottom = $0 }
        .onScrollGeometryChange(for: ScrollBottom.self) { geometry in
            let lastOffset = geometry.contentSize.height + geometry.contentInsets.bottom - geometry.containerSize.height
            return ScrollBottom(inset: geometry.contentInsets.bottom,
                                pinned: lastOffset > 0 && geometry.contentOffset.y >= lastOffset - 1)
        } action: { _, value in
            bottom = value
        }
        .background {
            if !isDestination { RootAnchor(navigation: navigation) }
        }
    }
}

// Destination-based NavigationLinks have no path binding to clear on reselect.
@available(iOS 26, *)
private struct RootAnchor: UIViewControllerRepresentable {
    let navigation: TabNavigation

    final class Anchor: UIViewController {
        weak var navigation: TabNavigation?

        override func viewDidAppear(_ animated: Bool) {
            super.viewDidAppear(animated)
            navigation?.stack = navigationController
        }
    }

    func makeUIViewController(context: Context) -> Anchor {
        let anchor = Anchor()
        anchor.view.isUserInteractionEnabled = false
        anchor.navigation = navigation
        return anchor
    }

    func updateUIViewController(_ controller: Anchor, context: Context) {}
}

@available(iOS 26, *)
private struct FloatingTabs: ViewModifier {
    @Environment(AppState.self) private var appState
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.accessibilityVoiceOverEnabled) private var voiceOver
    @Environment(\.dynamicTypeSize) private var typeSize
    @Binding var selection: ClubTab
    let openScoring: () -> Void
    @State private var navigation = TabNavigation()
    @State private var setup = false
    @State private var keyboard = false
    @State private var scroll = TabBarScroll()

    private var canCollapse: Bool {
        !keyboard && !setup && !voiceOver && !typeSize.isAccessibilitySize
    }

    func body(content: Content) -> some View {
        content
            .environment(navigation)
            .onPreferenceChange(ClubTabsHidden.self) { setup = $0 }
            .onScrollPhaseChange { _, phase, context in
                if canCollapse && phase == .interacting {
                    scroll.begin(at: context.geometry.tabBarOffset)
                } else if phase != .decelerating {
                    scroll.end()
                }
            }
            .onScrollGeometryChange(for: CGFloat.self) { $0.tabBarOffset } action: { _, offset in
                if canCollapse { scroll.update(offset) }
            }
            .safeAreaInset(edge: .bottom, spacing: 0) {
                VStack(spacing: 0) {
                    if !keyboard && !setup {
                        GlassTabs(selection: selection, compact: canCollapse && scroll.compact,
                                  openScoring: openScoring, select: select)
                            .animation(reduceMotion ? nil : .snappy(duration: 0.24), value: scroll.compact)
                    }
                }
                .onGeometryChange(for: CGFloat?.self) {
                    $0.size.height > 0 ? $0.frame(in: .global).minY : nil
                } action: { top in
                    navigation.glassTop = top
                }
            }
            .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillShowNotification)) { _ in
                keyboard = true
            }
            .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillHideNotification)) { _ in
                keyboard = false
            }
            .onChange(of: selection) { scroll.expand() }
            .onChange(of: canCollapse) { scroll.expand() }
            .onChange(of: appState.activeRound != nil) { scroll.expand() }
    }

    private func select(_ tab: ClubTab) {
        if tab != selection {
            selection = tab
        } else if scroll.compact && appState.activeRound != nil {
            scroll.expand()
        } else {
            scroll.expand()
            navigation.reselect(animated: !reduceMotion)
        }
    }
}

@available(iOS 26, *)
private extension ScrollGeometry {
    var tabBarOffset: CGFloat {
        let end = contentSize.height + contentInsets.top + contentInsets.bottom - containerSize.height
        return max(0, min(contentOffset.y + contentInsets.top, end))
    }
}

private struct TabBarScroll {
    private(set) var compact = false
    private var turningPoint: CGFloat?

    mutating func begin(at offset: CGFloat) { turningPoint = offset }
    mutating func end() { turningPoint = nil }

    mutating func update(_ offset: CGFloat) {
        guard let start = turningPoint else { return }
        if compact && (offset <= 0 || start - offset > 12) {
            expand()
        } else if !compact && offset - start > 40 {
            compact = true
            // The shorter footer can move a pinned scroll view back up without a new drag.
            end()
        } else {
            turningPoint = compact ? max(start, offset) : min(start, offset)
        }
    }

    mutating func expand() {
        compact = false
        end()
    }
}

@available(iOS 26, *)
private struct GlassTabs: View {
    @Environment(AppState.self) private var appState
    @Environment(\.clubPalette) private var palette
    @Environment(\.colorScheme) private var scheme
    @Environment(\.accessibilityReduceTransparency) private var opaque
    @ScaledMetric(relativeTo: .caption2) private var target: CGFloat = 244
    let selection: ClubTab
    let compact: Bool
    let openScoring: () -> Void
    let select: (ClubTab) -> Void

    private var inline: Bool { compact && appState.activeRound != nil }
    private var inset: CGFloat { compact ? 3 : 4 }

    private var pillWidth: CGFloat {
        let count = CGFloat(ClubTab.allCases.count)
        if inline { return GolfSpace.target + 2 * inset }
        if compact { return count * GolfSpace.target + 2 * inset }
        return max(count * GolfSpace.target + 8, appState.activeRound == nil ? target : target * 1.34)
    }

    var body: some View {
        VStack(spacing: 8) {
            if appState.activeRound != nil && !inline {
                glass {
                    LiveRoundBar(inline: false, openScoring: openScoring)
                        .frame(minHeight: 48)
                }
            }
            HStack(spacing: 8) {
                glass {
                    HStack(spacing: 0) {
                        ForEach(ClubTab.allCases, id: \.self) { tab in
                            if !inline || selection == tab {
                                Button { select(tab) } label: {
                                    tab.glassIcon(compact: compact)
                                        .foregroundStyle(selection == tab ? palette.accent : Color.primary)
                                        .frame(maxWidth: .infinity, minHeight: compact ? GolfSpace.target : 54)
                                        .background {
                                            if selection == tab {
                                                Capsule().fill(.black.opacity(scheme == .dark ? 0.36 : 0.09))
                                            }
                                        }
                                        .contentShape(Rectangle())
                                }
                                .buttonStyle(.plain)
                                .accessibilityLabel(tab.title)
                                .accessibilityAddTraits(selection == tab ? .isSelected : [])
                            }
                        }
                    }
                    .padding(inset)
                    .frame(maxWidth: pillWidth)
                }
                if inline {
                    glass {
                        LiveRoundBar(inline: true, openScoring: openScoring)
                            .frame(minHeight: 48)
                    }
                }
            }
        }
        .padding(.horizontal, 10)
        .padding(.bottom, 10)
    }

    @ViewBuilder private func glass<Content: View>(@ViewBuilder content: () -> Content) -> some View {
        if opaque {
            content().background(palette.paper, in: Capsule())
        } else {
            content().glassEffect(.regular, in: Capsule())
        }
    }
}

private struct LiveRoundBar: View {
    @Environment(AppState.self) private var appState
    @Environment(\.clubPalette) private var palette
    let inline: Bool
    let openScoring: () -> Void

    var body: some View {
        if let round = appState.activeRound {
            let player = round.players[round.currentPlayer]
            let hole = round.courseHoleNumber(for: round.currentHole)
            let gross = GolfStats.score(round, player.score)
            let played = GolfStats.thru(round, player.score) > 0
            let delta = GolfStats.toPar(round, player.score)
            let editing = appState.isEditingArchivedRound

            Button(action: openScoring) {
                HStack(spacing: inline ? 7 : 11) {
                    if !inline {
                        Image(systemName: editing ? "pencil" : "flag.fill")
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(palette.coverAccent)
                            .frame(width: 34, height: 34)
                            .background(palette.fairway, in: Circle())
                    }
                    VStack(alignment: .leading, spacing: 1) {
                        Text(round.courseName).font(.club(.subheadline))
                        if !inline {
                            Text("\(player.name) · Hole \(hole)")
                                .font(.caption).foregroundStyle(palette.graphite)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    if inline {
                        Text("H\(hole)").font(.caption.bold()).foregroundStyle(palette.accent)
                    }
                    Text(played ? "\(gross)" : "—")
                        .font(.club(inline ? .headline : .title3).monospacedDigit())
                    if !inline && played && GolfStats.hasPar(round) {
                        Text(GolfStats.formatToPar(delta))
                            .font(.caption.bold().monospacedDigit())
                            .foregroundStyle(palette.scoreInk(delta))
                    }
                    Image(systemName: "chevron.up").font(.caption.bold()).foregroundStyle(palette.accent)
                }
                .foregroundStyle(palette.ink)
                .lineLimit(1)
                .padding(.horizontal, inline ? 8 : 16)
                .frame(maxWidth: .infinity, minHeight: 44)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(editing ? "Resume Editing" : "Resume Round")
            .accessibilityValue("\(round.courseName), \(player.name), hole \(hole), \(gross) strokes")
        }
    }
}
