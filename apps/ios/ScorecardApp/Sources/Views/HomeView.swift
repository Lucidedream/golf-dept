import ScorecardCore
import SwiftUI

struct HomePhotoDeck {
    struct Photo: Identifiable {
        let id: String
        let credit: String
    }

    private static let majors: [ClubTheme: [Photo]] = [
        .augusta: [
            Photo(id: "MastersRedbud", credit: "[Redbud](https://www.flickr.com/photos/gomattolson/124754396/) · Matt (gomattolson) · [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)"),
            Photo(id: "MastersHoganBridge", credit: "[AGNC-12](https://commons.wikimedia.org/wiki/File:AGNC-12.jpg) · Florian Fritsch, assisted by Mark Anderson · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)"),
            Photo(id: "MastersSignpost", credit: "[Augusta National Golf Club](https://www.flickr.com/photos/golf_pictures/8688530075/) · Dan Perry (danperry.com) · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)"),
            Photo(id: "MastersWeek", credit: "[Augusta National Golf Club, practice](https://www.flickr.com/photos/71018547@N00/8689649100) · Dan Perry (danperry.com) · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)")
        ],
        .pgaChampionship: [
            Photo(id: "PGAFlag", credit: "[Hole 16 at 2010 PGA Championship](https://commons.wikimedia.org/wiki/File:Hole_16_at_2010_PGA_Championship.jpg) · Jhansen23 · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)"),
            Photo(id: "PGAClubhouse", credit: "[Whistling Straits Clubhouse During 2010 PGA Championship](https://commons.wikimedia.org/wiki/File:Whistling_Straits_Clubhouse_During_2010_PGA_Championship.jpg) · Jhansen23 · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)"),
            Photo(id: "PGAStraits", credit: "[Whistling Straits Golf Course, Kohler, Wisconsin](https://www.flickr.com/photos/golf_pictures/2871025020/) · Dan Perry (danperry.com) · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)"),
            Photo(id: "PgaWeek", credit: "[Whistling Straits Golf Course, Kohler, Wisconsin](https://www.flickr.com/photos/71018547@N00/2871104608) · Dan Perry (danperry.com) · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)")
        ],
        .usOpen: [
            Photo(id: "USOpenCliffs", credit: "[Pebble Beach 6th hole](https://commons.wikimedia.org/wiki/File:Pebble_Beach_6th_hole.jpg) · Bernard Gagnon · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)"),
            Photo(id: "USOpenGallery", credit: "[US OPEN](https://www.flickr.com/photos/aweigend/4719139240/) · aweigend · [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)"),
            Photo(id: "USOpenEighteen", credit: "[Pebble Beach Golf Links, 18th green](https://commons.wikimedia.org/wiki/File:Pebble_Beach_Golf_Links,_18th_green.jpg) · WilliamFMeyer · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)"),
            Photo(id: "UsWeek", credit: "[Putting at US Open Course, Pebble Beach](https://www.flickr.com/photos/72752141@N00/4652485797) · Supermac1961 · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)")
        ],
        .theOpen: [
            Photo(id: "OpenSwilcan", credit: "[R&A Clubhouse, Old Course, Swilcan Burn bridge](https://commons.wikimedia.org/wiki/File:R%26A_Clubhouse,_Old_Course,_Swilcan_Burn_bridge.jpg) · Optograph · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)"),
            Photo(id: "OpenMist", credit: "[Old Course Bridge in the Fog](https://commons.wikimedia.org/wiki/File:Old_Course_Bridge_in_the_Fog.jpg) · Ally Crockford · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)"),
            Photo(id: "OpenHomeEnd", credit: "[Old 18th tee](https://commons.wikimedia.org/wiki/File:Old_18th_tee_lr.jpg) · Standrewslinks · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)"),
            Photo(id: "LinksWeek", credit: "[Swilcan Bridge, St Andrews](https://commons.wikimedia.org/wiki/File:St-andrews-3188376_1920.jpg) · Noah_Jurik · [CC0](https://creativecommons.org/publicdomain/zero/1.0/)")
        ]
    ]

    private static let originalPhotos = [
        "FairwayPrint", "HomeWaterford", "HomeSeattle", "HomeOlympic", "HomeFairbanks", "HomeWaterton"
    ]
    private static let vintage = originalPhotos + [
        "HomeGrounds", "HomeAugusta", "HomeBoulie", "HomeWells", "HomeAmateur", "HomeFourqueux"
    ]

    let suffix: String
    let photos: [String]
    let posters: [String]
    let credits: [Photo]

    private static let posterIDs = Set(ClubTheme.allCases.flatMap { $0.posters + $0.classicPosters })

    static func isPoster(_ name: String?) -> Bool {
        guard let name else { return false }
        return posterIDs.contains(name)
    }

    init(theme: ClubTheme) {
        credits = Self.majors[theme] ?? []
        posters = theme.posters
        suffix = posters.isEmpty ? "" : ".\(theme.rawValue)"
        photos = posters.isEmpty ? Self.vintage : posters
    }

    func draw(defaults: UserDefaults = .standard) -> String {
        // The Open has one print and never needs an old photo queue.
        if posters.count == 1 { return posters[0] }
        // A classic print and its Par replacement occupy the same slot in a shuffle.
        func activeID(_ id: String) -> String {
            guard !posters.isEmpty, !id.hasPrefix(ClubTheme.parPrefix) else { return id }
            let replacement = ClubTheme.parPrefix + id
            return posters.contains(replacement) ? replacement : id
        }

        // Keep the current photo first so a cold launch can resume the same shuffle.
        let key = "homePhotoDeck" + suffix
        let saved = defaults.stringArray(forKey: key)?.map(activeID) ?? []
        var remaining = saved.dropFirst().filter { photos.contains($0) }
        // Earlier installations saved the remaining queue but not the catalog.
        let catalogKey = "homePhotoCatalog" + suffix
        let catalog = defaults.stringArray(forKey: catalogKey)
        let previous = catalog?.map(activeID) ?? (posters.isEmpty ? Self.originalPhotos : posters)
        if !saved.isEmpty {
            if posters.count > 1,
               previous != photos || !saved.allSatisfy(photos.contains) || Set(saved).count != saved.count {
                // A pre-series queue may contain vintage photos. Count only the poster currently on display.
                remaining = posters.filter { $0 != saved.first }.shuffled()
            } else if previous != photos {
                let additions = photos.filter { !previous.contains($0) }
                remaining.insert(contentsOf: additions.shuffled(), at: 0)
            }
        }
        if catalog != photos {
            defaults.set(photos, forKey: catalogKey)
        }
        if remaining.isEmpty {
            remaining = photos.shuffled()
            if saved.isEmpty, !suffix.isEmpty, let first = remaining.firstIndex(of: photos[0]) {
                remaining.swapAt(0, first)
            }
            if remaining.count > 1, remaining.first == saved.first {
                remaining.swapAt(0, Int.random(in: 1..<remaining.count))
            }
        }
        defaults.set(remaining, forKey: key)
        return remaining[0]
    }
}

struct GolfMetric: View {
    @Environment(\.clubPalette) private var palette
    let title: String
    let value: String
    let posted: Bool

    init(_ title: String, _ value: String, posted: Bool = false) {
        self.title = title
        self.value = value
        self.posted = posted
    }

    var body: some View {
        VStack(spacing: 2) {
            Text(LocalizedStringKey(title)).clubLabel().foregroundStyle(posted ? palette.fairway : palette.graphite)
            Text(value).font((posted ? Font.title2.weight(.black) : .club(.title2)).monospacedDigit())
        }
        .lineLimit(1).minimumScaleFactor(0.7)
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .combine)
    }
}

struct MastersBoard: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.locale) private var locale
    @Environment(\.dynamicTypeSize) private var typeSize
    let round: GolfRound
    let score: GolfPlayerScore
    let showsHole: Bool

    var body: some View {
        let thru = GolfStats.thru(round, score)
        let hole = round.currentHole
        let delta = palette.showsStanding(round, score) ? GolfStats.toPar(round, score) : nil
        let layout = typeSize > .xxLarge ? AnyLayout(VStackLayout(spacing: 4)) : AnyLayout(HStackLayout(spacing: 0))
        layout {
            if showsHole {
                GolfMetric("Hole", score.isEntered(hole: hole) ? "\(GolfStats.holeScore(round, score, hole: hole))" : "—")
                Divider()
            }
            GolfMetric("Gross", thru > 0 ? "\(GolfStats.score(round, score))" : "—")
            Divider()
            GolfMetric("Thru", "\(thru)/\(round.holeCount)")
                .accessibilityLabel("Through \(thru) of \(round.holeCount) holes")
            Divider()
            GolfMetric("To Par", delta.map(GolfStats.formatToPar) ?? "—")
                .foregroundStyle(delta.map { $0 < 0 ? palette.claret : palette.accent } ?? palette.graphite)
                .accessibilityLabel(standingLabel(delta))
        }
        .fixedSize(horizontal: false, vertical: true)
        .foregroundStyle(palette.ink)
        .padding(.vertical, 7)
        .background(palette.stock)
        .overlay(alignment: .top) { palette.accent.frame(height: 2) }
        .overlay(alignment: .bottom) { palette.accent.frame(height: 1) }
    }

    private func standingLabel(_ delta: Int?) -> Text {
        guard let delta else { return Text("Round to par, unavailable") }
        return Text("Round to par, \(GolfStats.localizedToParWords(delta, locale: locale))")
    }
}

extension ClubAlmanac.Clubhouse {
    func caption(locale: Locale) -> Text {
        let subtitle = switch self {
        case let .venue(_, location): location
        case let .countryClub(scene): ClubL10n.text(scene, locale: locale)
        }
        return Text("Pictured: \(name) · \(subtitle)")
    }
}

struct HomeView: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.locale) private var locale
    @Environment(\.dynamicTypeSize) private var typeSize
    let photo: String
    let today: Date
    let openScoring: () -> Void
    let isForegroundTab: Bool
    @Environment(AppState.self) private var appState
    @State private var path: [Route] = []
    @State private var showQrScanner = false
    @State private var qrResult: QrSyncResult?
    @State private var showQrResult = false
    @State private var syncedCard: RoundAccess?
    @State private var syncedReview: RoundAccess?
    @State private var pendingSyncAccess: SyncAccess?
    @State private var showGolferChoice = false
    @State private var result: (date: String, champion: MajorFinal.Champion)?

    private struct RoundAccess: Identifiable {
        let entry: ArchivedRoundEntry
        let slot: Int
        var id: String { "\(entry.filename):\(slot)" }
    }
    private enum SyncAccess {
        case card(RoundAccess), review(RoundAccess)
    }

    private enum Route: Hashable {
        case newRound, setup(GolfCourse), askCaddie
    }

    private func roundStarted() {
        path = []
        openScoring()
    }

    private var homeVisible: Bool {
        isForegroundTab && path.isEmpty && !showQrScanner && !showQrResult &&
            syncedCard == nil && syncedReview == nil && !showGolferChoice && appState.lastError == nil
    }

    var body: some View {
        NavigationStack(path: $path) {
            ClubTabRoot {
                homeContent
            }
            .safeAreaInset(edge: .top, spacing: 0) {
                if palette.theme.isAlmanac {
                    // The hidden navigation bar leaves the status icons in the system color scheme.
                    palette.paper.frame(height: 1).background(palette.paper, ignoresSafeAreaEdges: .top)
                }
            }
            .background { HomeAtmosphere(theme: palette.theme, photo: nil) }
            .background(palette.paper)
            .modifier(SeasonalEffects(visible: homeVisible))
            .toolbar(.hidden, for: .navigationBar)
            .navigationDestination(for: Route.self) { route in
                switch route {
                case .newRound:
                    NewRoundView(onRoundStarted: roundStarted)
                        .toolbar(.hidden, for: .tabBar)
                case .setup(let course):
                    RoundSetupView(course: course, onStart: roundStarted)
                case .askCaddie:
                    ParChatView(showsClose: false)
                        .toolbar(.visible, for: .navigationBar)
                }
            }
            .sheet(isPresented: $showQrScanner, onDismiss: { showQrResult = qrResult != nil }) {
                QrScannerView { qrResult = $0 }
            }
            .sheet(isPresented: $showQrResult, onDismiss: finishSyncPresentation) {
                if let qrResult {
                    let colors = qrResult.entry.cardPalette(fallback: palette)
                    HomeSyncSheet(result: qrResult) { slot, review in
                        let access = RoundAccess(entry: qrResult.entry, slot: slot)
                        pendingSyncAccess = review ? .review(access) : .card(access)
                        showQrResult = false
                    } onDone: {
                        showQrResult = false
                    }
                    .environment(\.clubPalette, colors)
                    .tint(colors.accent)
                }
            }
            .fullScreenCover(item: $syncedCard) { access in
                let entry = access.entry
                let colors = entry.cardPalette(fallback: palette)
                NavigationStack {
                    ScorecardTableView(round: entry.round, edition: entry.edition, playerSlot: access.slot)
                }
                .environment(\.clubPalette, colors)
                .tint(colors.accent)
            }
            .sheet(item: $syncedReview) { access in
                let entry = access.entry
                let colors = entry.cardPalette(fallback: palette)
                NavigationStack {
                    CaddieRoundReviewView(entry: entry, playerSlot: access.slot, caddie: .preferred(), showsClose: true)
                }
                .environment(\.clubPalette, colors).tint(colors.accent)
            }
            .sheet(isPresented: $showGolferChoice) {
                NavigationStack {
                    List {
                        ForEach(appState.golferNames, id: \.self) { name in
                            Button {
                                appState.selectGolfer(name)
                                showGolferChoice = false
                            } label: {
                                HStack {
                                    Text(verbatim: name)
                                    Spacer()
                                    if appState.meGolfer == name { Text("Me").foregroundStyle(palette.graphite) }
                                    if appState.selectedGolfer == name { Image(systemName: "checkmark").accessibilityHidden(true) }
                                }
                                .frame(minHeight: 44)
                            }
                            .accessibilityAddTraits(appState.selectedGolfer == name ? .isSelected : [])
                        }
                        Button("Guest · separate profile") {
                            appState.selectGolfer(nil)
                            showGolferChoice = false
                        }
                        .accessibilityAddTraits(!appState.needsGolferChoice && appState.selectedGolfer == nil ? .isSelected : [])
                    }
                    .navigationTitle("Choose a golfer")
                    .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { showGolferChoice = false } } }
                    .clubList(palette)
                }
                .presentationDetents([.medium, .large])
            }
            .task(id: isForegroundTab) { consumeHomeRequest() }
        }
    }

    private func finishSyncPresentation() {
        let access = pendingSyncAccess
        pendingSyncAccess = nil
        qrResult = nil
        switch access {
        case .card(let card): syncedCard = card
        case .review(let review): syncedReview = review
        case nil: break
        }
    }

    private func consumeHomeRequest() {
        guard isForegroundTab, let request = appState.myGameHomeRequest else { return }
        appState.myGameHomeRequest = nil
        switch request.action {
        case .scan: showQrScanner = true
        case .round: startOrResumeRound()
        }
    }

    private func startOrResumeRound() {
        if appState.activeRound == nil { path.append(.newRound) }
        else { openScoring() }
    }

    private var homeContent: some View {
        VStack(spacing: 22) {
            calendarHeader
            VStack(alignment: .leading, spacing: 22) {
                hero
                if let round = appState.activeRound, !appState.isEditingArchivedRound {
                    Button { path.append(.askCaddie) } label: {
                        HStack(spacing: 12) {
                            CaddiePortrait(size: 46)
                            VStack(alignment: .leading, spacing: 2) {
                                Text("Ask Caddie").font(palette.displayFont(.title2)).foregroundStyle(palette.accent)
                                if let par = appState.par {
                                    Text("Caddie for \(round.players[par.options.slot].name)")
                                } else {
                                    Text("Bring Caddie into this round")
                                }
                            }
                            .font(.subheadline).foregroundStyle(palette.graphite)
                            Spacer(minLength: 0)
                            Image(systemName: "chevron.right").foregroundStyle(palette.accent)
                        }
                        .padding(12).golfSurface(palette, textured: true)
                    }
                    .buttonStyle(.plain)
                    .multilineTextAlignment(.leading)
                }
                if appState.activeRound == nil {
                    AskCaddieButton { path.append(.askCaddie) }
                }
                golferSelection
                snapshot
                if let golfer = appState.selectedGolfer, let latest = appState.latestRound(for: golfer) {
                    let access = RoundAccess(entry: latest.entry, slot: latest.slot)
                    VStack(alignment: .leading, spacing: 4) {
                        Button { syncedCard = access } label: {
                            latestRound(latest.entry, slot: latest.slot)
                        }
                        .buttonStyle(.plain)
                        .multilineTextAlignment(.leading)
                        .accessibilityHint("View Card")
                        Button { syncedReview = access } label: {
                            Label("Review round", systemImage: "text.book.closed")
                                .frame(maxWidth: .infinity, minHeight: GolfSpace.target)
                        }
                        .buttonStyle(.bordered)
                    }
                } else if !appState.needsGolferChoice {
                    Text("No scored saved rounds for this golfer.")
                        .font(.subheadline).foregroundStyle(palette.graphite)
                }
                if appState.activeRound == nil && !appState.recentCourses.isEmpty {
                    recentCourses
                }
                scanButton
            }
            .padding(.horizontal, 20)
            .frame(maxWidth: 620)
        }
        .padding(.bottom, 16)
        .frame(maxWidth: .infinity)
    }

    private var displayedVenue: GolfMajor.Venue? {
        if let result, let final = palette.theme.major?.recentFinal(on: today), result.date == final.finalDate {
            return final.venue
        }
        return palette.tournament?.venue
    }

    @ViewBuilder
    private var calendarHeader: some View {
        if let major = palette.theme.major, let tournament = palette.tournament {
            let dates = (tournament.openingDay..<tournament.finalDay).formatted(.interval.year().month(.abbreviated).day().locale(locale))
            let final = major.recentFinal(on: today)
            let champion = result?.date == final?.finalDate ? result?.champion : nil
            VStack(alignment: .leading, spacing: 4) {
                Text(LocalizedStringKey(palette.theme.title))
                    .font(palette.displayFont(.title2)).foregroundStyle(palette.linen)
                if let champion {
                    if major == .theOpen {
                        Text("Champion Golfer of the Year").font(.caption)
                        Text("\(champion.name) · \(champion.score)").font(.headline).foregroundStyle(palette.headerStatus)
                    } else {
                        HStack(spacing: 6) {
                            Text("Champion")
                            Text("\(champion.name) · \(champion.score)").fontWeight(.medium).foregroundStyle(palette.headerStatus)
                        }.font(.caption)
                    }
                } else {
                    let status = tournamentStatus(tournament.status).fontWeight(.medium)
                    ViewThatFits(in: .horizontal) {
                        HStack(spacing: 6) {
                            Text(dates)
                            Text("·").accessibilityHidden(true)
                            status
                        }
                        VStack(alignment: .leading, spacing: 4) {
                            Text(dates)
                            status
                        }
                    }
                    .font(.caption)
                }
                if let venue = displayedVenue {
                    ViewThatFits(in: .horizontal) {
                        Text("\(venue.course) · \(venue.location)")
                        VStack(alignment: .leading, spacing: 2) {
                            Text(venue.course)
                            Text(venue.location)
                        }
                    }
                    .font(.footnote)
                }
            }
            .foregroundStyle(palette.linen.opacity(0.91))
            .frame(maxWidth: .infinity, minHeight: 70, alignment: .leading)
            .padding(.horizontal, 20)
            .frame(maxWidth: 620)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 17)
            .background(palette.fairway, ignoresSafeAreaEdges: .horizontal)
            .overlay(alignment: .bottom) { palette.coverAccent.frame(height: 2) }
            .accessibilityElement(children: .combine)
            .task(id: today) {
                guard let final, let winner = await final.loadChampion(), !Task.isCancelled else { return }
                result = (final.finalDate, winner)
            }
            .id(major)
        } else if let season = palette.theme.season {
            HStack(spacing: 16) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(today, format: Date.FormatStyle(calendar: Calendar(identifier: .gregorian))
                        .weekday(.wide).day().month(.wide).year())
                        .font(.caption.weight(.semibold)).foregroundStyle(palette.coverAccent)
                    Text(LocalizedStringKey(palette.theme.title)).font(palette.displayFont(.title2))
                    Text(LocalizedStringKey(season.greeting)).font(.subheadline)
                }
                Spacer(minLength: 0)
                palette.emblem(size: 34, onCover: true)
            }
            .foregroundStyle(palette.linen)
            .padding(.horizontal, 20).padding(.vertical, 16)
            .frame(maxWidth: 620).frame(maxWidth: .infinity)
            .background(palette.fairway, ignoresSafeAreaEdges: .horizontal)
            .overlay(alignment: .bottom) { palette.coverAccent.frame(height: 2) }
            .accessibilityElement(children: .combine)
        } else {
            Text(today, format: .dateTime.weekday(.wide).day().month(.wide).year())
                .clubLabel()
                .foregroundStyle(palette.graphite)
                .frame(maxWidth: .infinity)
                .padding(.horizontal, 20)
                .padding(.top, 16)
                .frame(maxWidth: 620)
        }
    }

    private func tournamentStatus(_ status: GolfMajor.Tournament.Status) -> some View {
        Group {
            switch status {
            case .countdown(days: 1): Text("Tomorrow")
            case .countdown(let days): Text("In \(days) days")
            case .round(let number):
                HStack(spacing: 4) {
                    HStack(spacing: 2) {
                        ForEach(1...4, id: \.self) { day in
                            Image(systemName: day <= number ? "flag.fill" : "flag")
                                .font(.caption2)
                        }
                    }
                    .accessibilityHidden(true)
                    if number == 4 { Text("Final round") } else { Text("Round \(number)") }
                }
            }
        }
        .foregroundStyle(palette.headerStatus)
    }

    private var hero: some View {
        let frameInset: CGFloat = 10
        let artInset = HomePhotoDeck.isPoster(photo) ? frameInset - 2 : 0
        return Button(action: startOrResumeRound) {
            VStack(spacing: 0) {
                Image(photo)
                    .resizable().scaledToFit()
                    .grayscale(palette.isMonochrome ? 1 : 0)
                    .contrast(palette.isMonochrome ? 1.08 : 1)
                    .overlay { HomeAtmosphere(theme: palette.theme, photo: photo) }
                    // The poster already has a fine printed border just inside the artwork.
                    .padding(artInset)
                    .accessibilityHidden(true)
                if appState.activeRound == nil {
                    // Leave room for Par's shoes and putter at the bottom of these prints.
                    let overlap: CGFloat = photo == "ParClubPoster2" || photo == "ParHeartPoster2" ? 8 : 18
                    HStack(spacing: 8) {
                        Text("Tee Off").font(palette.displayFont(.title3))
                        Image(systemName: "arrow.right").font(.subheadline.bold())
                    }
                    .foregroundStyle(palette.fairway)
                    .padding(.horizontal, 16)
                    .padding(.vertical, 7)
                    .background(palette.linen, in: Capsule())
                    .overlay { Capsule().inset(by: 3).stroke(palette.fairway, lineWidth: 0.75) }
                    .padding(.top, -artInset - overlap)
                    .padding(.bottom, frameInset)
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("Tee off, start a new round")
                }
                if let club = ClubAlmanac.clubhouse(in: photo) {
                    club.caption(locale: locale)
                        .font(.caption2.weight(.medium))
                        .foregroundStyle(palette.linen)
                        .multilineTextAlignment(.center)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.horizontal, frameInset)
                        .padding(.bottom, 3)
                }
                if let round = appState.activeRound {
                    let player = round.players[round.currentPlayer]
                    let thru = GolfStats.thru(round, player.score)
                    VStack(alignment: .leading, spacing: 12) {
                        HStack {
                            palette.emblem(size: 24, onCover: true)
                            (appState.isEditingArchivedRound ? Text("Resume Editing") : Text("Resume Round"))
                                .clubLabel()
                        }
                        HStack {
                            VStack(alignment: .leading, spacing: 4) {
                                Text(round.courseName).font(palette.displayFont(.title2))
                                Text("\(player.name) · Hole \(round.courseHoleNumber(for: round.currentHole))")
                                    .font(.subheadline)
                            }
                            Spacer()
                            if palette.theme == .augusta {
                                Image(systemName: "arrow.right").bold()
                            } else {
                                VStack(alignment: .trailing) {
                                    Text("\(GolfStats.score(round, player.score))").font(.club(.largeTitle))
                                    if palette.showsStanding(round, player.score) {
                                        let delta = GolfStats.toPar(round, player.score)
                                        Text(GolfStats.formatToPar(delta))
                                            .accessibilityLabel(GolfStats.localizedToParWords(delta, locale: locale))
                                    }
                                }.monospacedDigit()
                            }
                        }
                        if palette.theme == .augusta {
                            MastersBoard(round: round, score: player.score, showsHole: false)
                        }
                        ProgressView(value: Double(thru), total: Double(round.holeCount)).tint(palette.coverAccent)
                        if palette.theme != .augusta {
                            HStack {
                                Text("Thru \(thru) of \(round.holeCount)")
                                Spacer()
                                Text("Continue").bold()
                                Image(systemName: "arrow.right")
                            }.font(.subheadline)
                        }
                    }
                    .padding(frameInset + 13)
                    .clubCover(palette, frameInset: frameInset)
                }
            }
            .multilineTextAlignment(.leading)
            .background(palette.fairway)
            .clipShape(RoundedRectangle(cornerRadius: 5))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }

    private var recentCourses: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Recent Courses").clubLabel().foregroundStyle(palette.graphite).background(palette.paper)
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 10) {
                    ForEach(appState.recentCourses) { course in
                        Button { path.append(.setup(course)) } label: {
                            VStack(alignment: .leading, spacing: 6) {
                                Text(course.name).font(.club(.headline)).lineLimit(1).foregroundStyle(palette.ink)
                                HStack {
                                    Text("\(course.holeCount) holes").foregroundStyle(palette.graphite)
                                    Spacer()
                                    Image(systemName: "arrow.up.right").foregroundStyle(palette.accent)
                                }.font(.subheadline)
                            }
                            .frame(width: 180, alignment: .leading)
                            .padding(14)
                            .golfSurface(palette, textured: true)
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
        }
    }

    @ViewBuilder
    private var snapshot: some View {
        if let golfer = appState.selectedGolfer,
           let primary = appState.playerGroups.first(where: { $0.name == golfer }) {
            let year = Calendar(identifier: .gregorian).component(.year, from: today)
            let rounds = primary.rounds.filter {
                GolfDateCodec.decode($0.entry.round.dateYmd)?.year == year &&
                    GolferSelectionPolicy.scoredSlot(in: $0.entry, golfer: golfer) == $0.slot
            }
            let stats = GolfStats.trendSummary(rounds: rounds.map { ($0.entry.round, $0.slot) })
            if let average = stats.averageScore, let best = stats.bestScore {
                VStack(alignment: .leading, spacing: 12) {
                    Text("Season Snapshot · \(primary.name)").clubLabel().foregroundStyle(palette.graphite)
                    let columns = typeSize.isAccessibilitySize ? 2 : 4
                    LazyVGrid(columns: Array(repeating: GridItem(.flexible()), count: columns)) {
                        GolfMetric("Avg", average.formatted(.number.locale(locale).precision(.fractionLength(1))))
                        GolfMetric("Best", "\(best)")
                        GolfMetric("FIR", stats.firPercent.map { "\($0)%" } ?? "—")
                        GolfMetric("GIR", stats.girPercent.map { "\($0)%" } ?? "—")
                    }
                }
                .foregroundStyle(palette.ink)
                .padding(14)
                .golfSurface(palette, textured: true)
            }
        }
    }

    private var golferSelection: some View {
        Button { showGolferChoice = true } label: {
            HStack(spacing: 10) {
                Image(systemName: "person.crop.circle").accessibilityHidden(true)
                if appState.needsGolferChoice { Text("Choose a golfer") }
                else if let golfer = appState.selectedGolfer {
                    Text(verbatim: golfer)
                    if golfer == appState.meGolfer { Text("Me").font(.caption) }
                } else { Text("Guest · separate profile") }
                Spacer()
                if !appState.needsGolferChoice { Text("Change").font(.subheadline) }
            }
            .font(palette.displayFont(.headline))
            .foregroundStyle(palette.accent)
            .frame(minHeight: 44)
            .padding(12)
            .golfSurface(palette)
        }
        .buttonStyle(.plain)
    }

    private var scanButton: some View {
        Button {
            qrResult = nil
            showQrScanner = true
        } label: {
            HStack(spacing: 14) {
                Image(systemName: "qrcode.viewfinder").font(.title2).foregroundStyle(palette.accent)
                VStack(alignment: .leading, spacing: 4) {
                    Text("Scan QR to Sync").font(.club(.headline)).foregroundStyle(palette.ink)
                    Text("X4 Pro").font(.caption).foregroundStyle(palette.graphite)
                }
                .fixedSize(horizontal: false, vertical: true)
                Spacer(minLength: 4)
                Image(systemName: "arrow.up.right").font(.footnote).foregroundStyle(palette.accent)
            }
            .frame(minHeight: 44)
            .padding(14).golfSurface(palette, textured: true)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }

    private func latestRound(_ entry: ArchivedRoundEntry, slot: Int) -> some View {
        let round = entry.round
        let player = round.players[slot]
        let delta = palette.showsStanding(round, player.score) ? GolfStats.toPar(round, player.score) : nil
        return ClubCard(title: "Last Round") {
            ClubRoundRow(course: round.courseName, gross: GolfStats.score(round, player.score), toPar: delta) {
                Text("\(round.displayDate(locale: locale)) · \(player.name) · \(player.tee)")
            }
        }
    }
}

private struct HomeSyncSheet: View {
    @Environment(AppState.self) private var appState
    @Environment(\.clubPalette) private var palette
    let result: QrSyncResult
    let onOpen: (Int, Bool) -> Void
    let onDone: () -> Void
    @State private var slot: Int?
    @State private var isMe = false
    @State private var choseSlot = false

    private var round: GolfRound { result.entry.round }

    var body: some View {
        NavigationStack {
            ScrollView {
                HomeSyncContent(round: round, slot: Binding(get: { slot }, set: {
                    slot = $0
                    choseSlot = true
                    isMe = false
                }), isMe: $isMe) { index, review in
                    applyChoice()
                    onOpen(index, review)
                }
            }
            .clubPage(palette)
            .navigationTitle(result.alreadySynced ? Text("Already synced") : Text("Synced"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") {
                        applyChoice()
                        onDone()
                    }
                }
            }
        }
        .presentationDetents([.height(460), .large])
        .presentationDragIndicator(.visible)
        .interactiveDismissDisabled(isMe || choseSlot)
        .onAppear {
            slot = GolferSelectionPolicy.suggestedSyncSlot(in: round, selected: appState.selectedGolfer)
        }
    }

    private func applyChoice() {
        guard let slot else { return }
        let name = round.players[slot].name
        guard GolferSelectionPolicy.uniqueSlot(in: round, golfer: name) == slot else { return }
        if isMe { appState.rememberGolfer(name) }
        else if choseSlot { appState.selectGolfer(name) }
    }
}

struct HomeSyncContent: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.locale) private var locale
    let round: GolfRound
    @Binding var slot: Int?
    @Binding var isMe: Bool
    let onOpen: (Int, Bool) -> Void

    private var isUniqueName: Bool {
        guard let slot else { return false }
        return GolferSelectionPolicy.uniqueSlot(in: round, golfer: round.players[slot].name) == slot
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            VStack(alignment: .leading, spacing: 4) {
                Text(verbatim: round.courseName).font(palette.displayFont(.title2))
                Text(verbatim: round.displayDate(locale: locale))
                    .font(.subheadline).foregroundStyle(palette.graphite)
            }
            VStack(alignment: .leading, spacing: 6) {
                if round.enabledPlayerSlots.count > 1 {
                    Picker("Choose a golfer", selection: $slot) {
                        Text("Choose a golfer").tag(nil as Int?)
                        ForEach(round.enabledPlayerSlots, id: \.self) { index in
                            Text("\(round.players[index].name) · \(round.players[index].tee) · Player \(index + 1)")
                                .tag(Optional(index))
                        }
                    }
                    .pickerStyle(.menu)
                    .frame(minHeight: 44)
                } else if let slot {
                    Text(verbatim: round.players[slot].name).font(palette.displayFont(.headline))
                }
                Toggle("This is me", isOn: $isMe)
                    .disabled(!isUniqueName)
                if slot != nil && !isUniqueName {
                    Text("This name isn’t unique on the card. You can review a player by slot without setting Me.")
                        .font(.footnote).foregroundStyle(palette.graphite)
                } else {
                    Text("Remember this golfer on this device. You can still view or review without setting Me.")
                        .font(.footnote).foregroundStyle(palette.graphite)
                }
            }
            .padding(14)
            .golfSurface(palette, textured: true)
            Button {
                guard let slot else { return }
                onOpen(slot, true)
            } label: {
                Label("Review my round", systemImage: "bubble.left.and.bubble.right")
                    .frame(maxWidth: .infinity, minHeight: 44)
            }
            .buttonStyle(.borderedProminent)
            .disabled(slot.map { CaddieRoundReview(round: round, slot: $0) == nil } ?? true)
            if let slot, GolfStats.thru(round, round.players[slot].score) == 0 {
                Text("No scored holes to review").font(.footnote).foregroundStyle(palette.graphite)
            }
            Button {
                guard let slot else { return }
                onOpen(slot, false)
            } label: {
                Label("View Card", systemImage: "tablecells")
                    .frame(maxWidth: .infinity, minHeight: 44)
            }
            .buttonStyle(.bordered)
            .disabled(slot == nil)
        }
        .padding(20)
        .foregroundStyle(palette.ink)
        .tint(palette.accent)
    }
}

private extension MajorFinal {
    func loadChampion() async -> Champion? {
        let defaults = UserDefaults.standard
        let key = cacheKey
        if let cached = recordedChampion(defaults: defaults) { return cached }
        let lastAttempt = defaults.object(forKey: key + ".attempt") as? Date
        if let lastAttempt, Date.now.timeIntervalSince(lastAttempt) < 1800 { return nil }
        let day = finalDate.replacingOccurrences(of: "-", with: "")
        guard let url = URL(string: "https://site.api.espn.com/apis/site/v2/sports/golf/pga/scoreboard?dates=\(day)") else {
            return nil
        }
        defaults.set(Date.now, forKey: key + ".attempt")
        let session = URLSession(configuration: .ephemeral)
        defer { session.finishTasksAndInvalidate() }
        do {
            let (data, response) = try await session.data(for: URLRequest(url: url, timeoutInterval: 10))
            guard (response as? HTTPURLResponse)?.statusCode == 200,
                  let winner = try champion(from: data) else { return nil }
            defaults.set(try JSONEncoder().encode(winner), forKey: key)
            return winner
        } catch {
            if Task.isCancelled { defaults.removeObject(forKey: key + ".attempt") }
            return nil
        }
    }
}

struct SettingsView: View {
    @AppStorage(Caddie.preferenceKey) private var defaultCaddie = Caddie.hound
    @Environment(\.clubPalette) private var palette
    @Environment(\.locale) private var locale
    @AppStorage(ClubL10n.preferenceKey) private var language = ClubLanguage.system
    @Environment(\.dynamicTypeSize) private var typeSize
    @AppStorage("seasonalIcons") private var seasonalIcons = true
    @AppStorage("seasonalEffects") private var seasonalEffects = true
    @AppStorage("homeEffects") private var homeEffects = true
    @State private var replayOpening = false
    @Binding var theme: ClubTheme?
    let almanac: ClubAlmanac
    let rotation: MonthlyPar

    var body: some View {
        ClubTabRoot {
            VStack(alignment: .leading, spacing: 24) {
                Menu {
                    Picker("Language", selection: $language) {
                        ForEach(ClubLanguage.allCases, id: \.self) { option in
                            languageName(option).tag(option)
                        }
                    }
                } label: {
                    HStack {
                        Label("Language", systemImage: "globe")
                        Spacer()
                        languageName(language).foregroundStyle(palette.accent)
                        Image(systemName: "chevron.up.chevron.down").font(.caption).accessibilityHidden(true)
                    }
                    .frame(minHeight: GolfSpace.target)
                    .contentShape(Rectangle())
                }
                VStack(spacing: 0) {
                    NavigationLink {
                        themePicker
                    } label: {
                        themePreview
                    }
                    Toggle(isOn: $seasonalIcons) {
                        setting("Match App Icon to Theme", detail: "Dress Par (P) in the current theme.")
                    }
                    .padding(.horizontal, 16)
                    .padding(.vertical, 12)
                }
                .golfSurface(palette)
                VStack(alignment: .leading, spacing: 8) {
                    heading("Default Caddie")
                    CaddiePicker(selection: $defaultCaddie)
                    Text("You can switch when you bring a caddie. This won’t change an active round.")
                        .font(.footnote).foregroundStyle(palette.graphite)
                }
                VStack(alignment: .leading, spacing: 6) {
                    heading("Motion")
                    Toggle(isOn: $seasonalEffects) {
                        setting("Seasonal Effects", detail: "Animate posters and seasonal scenes.")
                    }
                    .padding(.vertical, 6)
                    Divider()
                    Toggle("Home Effects", isOn: $homeEffects)
                        .frame(minHeight: GolfSpace.target)
                        .disabled(!seasonalEffects)
                }
                VStack(alignment: .leading, spacing: 6) {
                    heading("Clubhouse")
                    Button {
                        replayOpening = true
                    } label: {
                        action("Replay Opening", symbol: "play.circle")
                    }
                    Divider()
                    NavigationLink {
                        photoCredits
                    } label: {
                        action("Major Photo Credits", symbol: "photo", disclosure: true)
                    }
                }
            }
            .padding(20)
            .buttonStyle(.plain)
            .foregroundStyle(palette.ink)
        }
        .clubPage(palette)
        .navigationTitle("Settings")
        .navigationBarTitleDisplayMode(.inline)
        .fullScreenCover(isPresented: $replayOpening) {
            OpeningPutt(theme: palette.theme, season: almanac.openingSeason(for: theme)) { replayOpening = false }
        }
    }

    private func languageName(_ option: ClubLanguage) -> Text {
        switch option {
        case .system: Text("Follow iPhone")
        case .english: Text(verbatim: "English")
        case .simplified: Text(verbatim: "简体中文")
        case .traditional: Text(verbatim: "繁體中文")
        }
    }

    private var themePreview: some View {
        HStack(spacing: 10) {
            if !typeSize.isAccessibilitySize {
                CaddiePortrait(size: 56)
                    .environment(\.caddie, defaultCaddie)
                    .overlay { Circle().strokeBorder(palette.brass, lineWidth: 1) }
            }
            VStack(alignment: .leading, spacing: 4) {
                Text("Theme").clubLabel()
                Text(LocalizedStringKey((theme ?? almanac.current).title)).font(palette.displayFont(.title2))
                (theme == nil ? Text("Automatic") : Text("Manual")).font(.subheadline)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Image(systemName: "chevron.forward").accessibilityHidden(true)
        }
        .padding(16)
        .clubCover(palette)
        .clipShape(RoundedRectangle(cornerRadius: 5))
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }

    private func heading(_ title: LocalizedStringKey) -> some View {
        HStack(spacing: 12) {
            Text(title).clubLabel().foregroundStyle(palette.graphite)
                .layoutPriority(1)
                .accessibilityAddTraits(.isHeader)
            Rectangle().fill(palette.brass).frame(height: 1)
        }
    }

    private func setting(_ title: LocalizedStringKey, detail: LocalizedStringKey) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title)
            Text(detail).font(.footnote).foregroundStyle(palette.graphite)
        }
        .frame(minHeight: GolfSpace.target)
    }

    private func action(_ title: LocalizedStringKey, symbol: String, disclosure: Bool = false) -> some View {
        HStack(spacing: 12) {
            Image(systemName: symbol).frame(width: 22).foregroundStyle(palette.accent)
                .accessibilityHidden(true)
            Text(title)
            Spacer(minLength: 0)
            if disclosure {
                Image(systemName: "chevron.forward").foregroundStyle(palette.graphite)
                    .accessibilityHidden(true)
            }
        }
        .frame(minHeight: GolfSpace.target)
        .contentShape(Rectangle())
    }

    private var photoCredits: some View {
        List {
            Section {
                Text("The photographs in Clubhouse → Champions & Courses are cropped and color graded. Each adaptation retains the license linked below.")
            }
            ForEach(ClubTheme.allCases.filter(\.isMajor), id: \.self) { option in
                Section(LocalizedStringKey(option.title)) {
                    ForEach(HomePhotoDeck(theme: option).credits) { photo in
                        Text(LocalizedStringKey(photo.credit))
                    }
                }
            }
        }
        .font(.subheadline)
        .clubList(palette)
        .navigationTitle("Major Photo Credits")
    }

    private var themePicker: some View {
        List {
            Section {
                themeRow(nil)
                ForEach([ClubTheme.warmHeritage, .monochrome], id: \.self) { option in
                    themeRow(option)
                }
            }
            Section {
                ForEach(almanac.themes.indices, id: \.self) { index in
                    themeRow(almanac.themes[index], month: monthNames[index])
                }
            } header: {
                heading("Clubhouse Almanac · \(String(almanac.year))")
            } footer: {
                Text("Choose any outfit for Caddie, even before earning its stamp.")
            }
        }
        .clubList(palette)
        .navigationTitle("Theme")
        .navigationBarTitleDisplayMode(.inline)
    }

    private var monthNames: [String] {
        var calendar = Calendar(identifier: .gregorian)
        calendar.locale = locale
        return calendar.standaloneMonthSymbols
    }

    private func themeRow(_ option: ClubTheme?, month: String? = nil) -> some View {
        let character = rotation.character(in: almanac, theme: option)
        return Button {
            theme = option
        } label: {
            HStack(spacing: 14) {
                swatch((option ?? almanac.current).palette)
                VStack(alignment: .leading, spacing: 3) {
                    Text(LocalizedStringKey(option?.title ?? "Automatic")).font(.club(.headline)).foregroundStyle(palette.ink)
                    if option == nil {
                        Text("This month · \(ClubL10n.text(almanac.current.title, locale: locale)) · Par \(character.rawValue)")
                            .font(.subheadline).foregroundStyle(palette.graphite)
                    } else if let month {
                        Text("\(month) · Par \(character.rawValue)").font(.caption).foregroundStyle(palette.graphite)
                    }
                }
                Spacer(minLength: 0)
                if theme == option {
                    Image(systemName: "checkmark")
                        .font(.headline).foregroundStyle(palette.accent)
                        .accessibilityHidden(true)
                }
            }
            .frame(minHeight: GolfSpace.target)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(theme == option ? .isSelected : [])
        .listRowBackground(palette.stock)
    }

    private func swatch(_ colors: ClubPalette) -> some View {
        HStack(spacing: 0) {
            if colors.theme.isAlmanac {
                colors.fairway
                    .frame(width: 28)
                    .overlay { colors.emblem(size: 21, onCover: true) }
            } else {
                colors.fairway
            }
            colors.brass
            colors.linen
        }
        .frame(width: 48, height: 28)
        .clipShape(RoundedRectangle(cornerRadius: 4))
        .overlay { RoundedRectangle(cornerRadius: 4).strokeBorder(palette.rule, lineWidth: 0.6) }
        .accessibilityHidden(true)
    }
}
