import ScorecardCore
import SwiftUI

struct MajorStamp: View {
    @Environment(\.locale) private var locale
    let major: GolfMajor
    let earned: Bool
    var size: CGFloat = 54

    var body: some View {
        let colors = ClubTheme.forMajor(major).palette
        Circle()
            .fill(earned ? colors.fairway : colors.wash)
            .overlay {
                Circle().inset(by: 4)
                    .stroke(earned ? colors.brass : colors.rule, style: StrokeStyle(lineWidth: 1, dash: [2, 2]))
                colors.emblem(size: size * 0.54, onCover: earned).opacity(earned ? 1 : 0.35)
            }
            .frame(width: size, height: size)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(ClubL10n.text(colors.theme.title, locale: locale))
            .accessibilityValue(earned ? Text("Stamp earned") : Text("Not yet earned"))
    }
}

private struct SeasonalTerrace: View {
    @Environment(\.seasonalEffectsActive) private var active
    @State private var attached = false
    @State private var visible = false
    let artwork: String

    var body: some View {
        let sky = Image(decorative: "BellwickSky" + artwork)
        let land = Image(decorative: "BellwickLand" + artwork)
        Color.clear.aspectRatio(900.0 / 350, contentMode: .fit)
            .overlay {
                if active && attached && visible {
                    TimelineView(.animation(minimumInterval: 1.0 / 24)) { tick in
                        BellwickTerrace(artwork: artwork, sky: sky, land: land,
                                        time: tick.date.timeIntervalSinceReferenceDate)
                    }
                } else {
                    BellwickTerrace(artwork: artwork, sky: sky, land: land, time: 0)
                }
            }
            .onGeometryChange(for: Bool.self) { proxy in
                guard let size = proxy.bounds(of: .scrollView)?.size else { return true }
                return proxy.frame(in: .scrollView).intersects(CGRect(origin: .zero, size: size))
            } action: { visible = $0 }
            .onAppear { attached = true }
            .onDisappear { attached = false }
            .clipped()
            .allowsHitTesting(false)
    }
}

struct ClubhouseView: View {
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(AppState.self) private var appState
    @State private var playerName: String?
    @State private var showingGame = false
    let today: Date
    let onStartEdit: () -> Void

    private var player: PlayerHistoryGroup? {
        appState.playerGroups.first { $0.name == playerName } ?? appState.playerGroups.first
    }

    var body: some View {
        let day = GolfDateCodec.today(calendar: Calendar(identifier: .gregorian), now: today)
        let passport = MajorPassport(player: player, through: day)
        ClubTabRoot {
            VStack(alignment: .leading, spacing: 18) {
                VStack(spacing: 6) {
                    if let club = CountryClubView.club {
                        NavigationLink {
                            CountryClubView(club: club, today: today, playerName: $playerName, openScoring: onStartEdit)
                        } label: {
                            terrace
                        }
                    }
                    Button {
                        showingGame = true
                    } label: {
                        HStack(spacing: 12) {
                            Image(systemName: "gamecontroller.fill")
                                .font(.title2)
                                .foregroundStyle(palette.accent)
                            VStack(alignment: .leading, spacing: 2) {
                                Text("Play Bellwick").font(palette.displayFont(.headline))
                                Text("Build a course, run the club and play your holes.")
                                    .font(.footnote).foregroundStyle(palette.graphite)
                            }
                            Spacer(minLength: 0)
                            disclosure
                        }
                        .padding(12)
                        .golfSurface(palette)
                        .contentShape(Rectangle())
                    }
                    let layout = typeSize > .xxLarge ? AnyLayout(VStackLayout()) : AnyLayout(HStackLayout())
                    layout {
                        NavigationLink {
                            HistoryView(onStartEdit: onStartEdit)
                        } label: {
                            shortcut("History", symbol: "clock.arrow.circlepath")
                        }
                        Divider()
                        NavigationLink {
                            CoursesView()
                        } label: {
                            shortcut("Courses", symbol: "map")
                        }
                    }
                }

                VStack(alignment: .leading, spacing: 8) {
                    let layout = typeSize > .large ? AnyLayout(VStackLayout(alignment: .leading)) : AnyLayout(HStackLayout())
                    layout {
                        heading("Personal Majors")
                        if let player, appState.playerGroups.count > 1 {
                            Menu {
                                Picker("Player", selection: Binding(get: { player.name }, set: { playerName = $0 })) {
                                    ForEach(appState.playerGroups) { group in Text(group.name).tag(group.name) }
                                }
                            } label: {
                                HStack(spacing: 4) {
                                    Text(player.name)
                                    Image(systemName: "chevron.up.chevron.down").imageScale(.small)
                                }
                                .font(.subheadline.weight(.medium))
                                .foregroundStyle(palette.accent)
                                .frame(minWidth: GolfSpace.target, minHeight: GolfSpace.target)
                                .contentShape(Rectangle())
                            }
                            .accessibilityLabel("Player")
                            .accessibilityValue(player.name)
                        }
                    }
                    if passport.hasGrandSlam {
                        Label("Personal Grand Slam", systemImage: "trophy.fill")
                            .font(palette.displayFont(.title3)).foregroundStyle(palette.accent)
                    } else {
                        Text("\(passport.stamps.count) of 4 stamps · Career Grand Slam")
                            .font(.subheadline.weight(.medium))
                    }
                    archives(passport)
                    Text("Finish 9 or 18 holes during major week (Monday–Sunday). Collect all four stamps across any years.")
                        .font(.footnote).foregroundStyle(palette.graphite)
                    if !passport.scores.isEmpty {
                        NavigationLink {
                            MajorScoresView(passport: passport)
                        } label: {
                            row("Major Week Scores", symbol: "list.number")
                        }
                    }
                }

                VStack(alignment: .leading, spacing: 4) {
                    heading("Collection")
                    NavigationLink {
                        WardrobeView(today: today, playerName: $playerName)
                    } label: {
                        row("Par’s Wardrobe", symbol: "tshirt")
                    }
                    Divider()
                    NavigationLink {
                        TravelPostersView(almanac: ClubAlmanac(on: today))
                    } label: {
                        row("Travel Posters", symbol: "paintpalette")
                    }
                    Divider()
                    NavigationLink {
                        VintageAlbumView()
                    } label: {
                        row("Vintage Photographs", symbol: "photo.on.rectangle")
                    }
                }
            }
            .padding(20)
            .buttonStyle(.plain)
            .foregroundStyle(palette.ink)
        }
        .clubPage(palette)
        .navigationTitle("Clubhouse")
        .navigationBarTitleDisplayMode(.inline)
        .fullScreenCover(isPresented: $showingGame) {
            BellwickGameView()
        }
    }

    private var terrace: some View {
        VStack(spacing: 0) {
            let season = ClubAlmanac(on: today).openingSeason(for: palette.theme)
            SeasonalTerrace(artwork: season.artwork ?? "Summer")
                .grayscale(palette.isMonochrome ? 1 : 0)
                .accessibilityHidden(true)
            HStack(spacing: 10) {
                Image(decorative: "ClubOystercatcher").resizable().scaledToFit().frame(width: 30)
                    .padding(4)
                let title = Text("Explore Bellwick").font(palette.displayFont(.title3))
                ViewThatFits(in: .horizontal) {
                    HStack {
                        title
                        Spacer()
                        Text("18 holes").font(.caption.bold()).foregroundStyle(palette.graphite)
                    }
                    title.frame(maxWidth: .infinity, alignment: .leading)
                }
                disclosure
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 6)
        }
        .clipShape(RoundedRectangle(cornerRadius: 5))
        .golfSurface(palette)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }

    private func shortcut(_ title: LocalizedStringKey, symbol: String) -> some View {
        Label(title, systemImage: symbol)
            .font(palette.displayFont(.headline))
            .foregroundStyle(palette.accent)
            .frame(maxWidth: .infinity, minHeight: GolfSpace.target)
            .contentShape(Rectangle())
    }

    private func archives(_ passport: MajorPassport) -> some View {
        let count = typeSize.isAccessibilitySize ? 1 : (typeSize > .large ? 2 : 4)
        return VStack(spacing: 8) {
            Text("Champions & Courses").font(palette.displayFont(.headline))
                .multilineTextAlignment(.center)
            let column = GridItem(.flexible(), spacing: 4, alignment: .top)
            LazyVGrid(columns: Array(repeating: column, count: count), spacing: 12) {
                ForEach(GolfMajor.allCases, id: \.self) { major in
                    let theme = ClubTheme.forMajor(major)
                    let earned = passport.stamps.contains(major)
                    NavigationLink {
                        MajorArchiveView(major: major, today: today)
                            .environment(\.clubPalette, theme.palette)
                            .tint(theme.palette.accent)
                    } label: {
                        VStack(spacing: 5) {
                            MajorStamp(major: major, earned: earned, size: 48)
                            HStack(spacing: 3) {
                                Text(ClubL10n.text(count == 4 ? shortTitle(major) : theme.title, locale: locale))
                                Image(systemName: "chevron.forward").imageScale(.small)
                            }
                            .font(.caption.weight(.semibold)).foregroundStyle(palette.accent)
                            .multilineTextAlignment(.center)
                        }
                        .frame(maxWidth: .infinity)
                        .contentShape(Rectangle())
                    }
                    .accessibilityLabel("\(ClubL10n.text(theme.title, locale: locale)), Champions & Courses")
                    .accessibilityValue(earned ? Text("Stamp earned") : Text("Not yet earned"))
                }
            }
        }
        .padding(.vertical, 10)
        .golfSurface(palette)
    }

    private func shortTitle(_ major: GolfMajor) -> String {
        switch major {
        case .masters: "Masters"
        case .pgaChampionship: "PGA"
        case .usOpen: "U.S. Open"
        case .theOpen: "The Open"
        }
    }

    private func heading(_ title: LocalizedStringKey) -> some View {
        HStack(spacing: 12) {
            Text(title).clubLabel().foregroundStyle(palette.graphite)
                .layoutPriority(1)
                .accessibilityAddTraits(.isHeader)
            if !typeSize.isAccessibilitySize {
                Rectangle().fill(palette.brass).frame(height: 1)
            }
        }
    }

    private var disclosure: some View {
        Image(systemName: "chevron.forward").foregroundStyle(palette.graphite).accessibilityHidden(true)
    }

    private func row(_ title: LocalizedStringKey, symbol: String) -> some View {
        HStack(spacing: 12) {
            if !typeSize.isAccessibilitySize {
                Image(systemName: symbol).frame(minWidth: 22).foregroundStyle(palette.accent).accessibilityHidden(true)
            }
            Text(title)
            Spacer(minLength: 0)
            disclosure
        }
        .frame(minHeight: GolfSpace.target)
        .contentShape(Rectangle())
    }
}

struct WardrobeView: View {
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(AppState.self) private var appState
    let today: Date
    @Binding var playerName: String?
    @State private var selectedYear: Int?
    @State private var preview: ParCharacter = .three

    var body: some View {
        ScrollView { collection.padding() }
            .clubPage(palette)
            .navigationTitle("Par’s Wardrobe")
            .navigationBarTitleDisplayMode(.inline)
    }

    private var collection: some View {
        let player = appState.playerGroups.first { $0.name == playerName } ?? appState.playerGroups.first
        var calendar = Calendar(identifier: .gregorian)
        calendar.locale = locale
        let months = calendar.standaloneMonthSymbols
        let current = calendar.component(.year, from: today)
        let wardrobe = ParWardrobe(player: player, through: GolfDateCodec.today(calendar: calendar, now: today))
        let years = wardrobe.years.union([current]).sorted(by: >)
        let year = selectedYear.flatMap { years.contains($0) ? $0 : nil } ?? current
        let earned = wardrobe.earned(in: year)
        let themes = ClubAlmanac.themes(in: year)
        let columns = [GridItem(.adaptive(minimum: typeSize.isAccessibilitySize ? 270 : 144), spacing: 12)]
        let selectors = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading)) : AnyLayout(HStackLayout())
        return VStack(alignment: .leading, spacing: 14) {
            selectors {
                if let player {
                    Picker("Golfer", selection: Binding(get: { player.name }, set: { playerName = $0 })) {
                        ForEach(appState.playerGroups) { group in Text(group.name).tag(group.name) }
                    }
                }
                if !typeSize.isAccessibilitySize { Spacer() }
                Picker("Year", selection: Binding(get: { year }, set: { selectedYear = $0 })) {
                    ForEach(years, id: \.self) { Text(String($0)).tag($0) }
                }
            }
            .pickerStyle(.menu)
            if wardrobe.hasGrandSlam(in: year) {
                Label("Clubhouse Year Grand Slam", systemImage: "trophy.fill")
                    .font(palette.displayFont(.title3)).foregroundStyle(palette.accent)
            }
            ProgressView(value: Double(earned.count), total: 12) {
                Text("\(earned.count) of 12 stamps").font(.headline)
            }
            Text("Finish 9 or 18 holes in each month for a Clubhouse Year Grand Slam. Stamps follow the round date, not your theme.")
                .font(.footnote).foregroundStyle(palette.graphite)
            previewSelector
            LazyVGrid(columns: columns, spacing: 12) {
                ForEach(themes.indices, id: \.self) { index in
                    outfit(themes[index], month: months[index], earned: earned.contains(index + 1))
                }
            }
        }
        .foregroundStyle(palette.ink)
        .frame(maxWidth: 720)
    }

    private var previewSelector: some View {
        HStack(spacing: 4) {
            ForEach(ParCharacter.allCases, id: \.self) { character in
                let selected = preview == character
                Button {
                    preview = character
                } label: {
                    HStack(spacing: 6) {
                        if typeSize <= .xLarge {
                            character.portrait(in: palette.theme).resizable().scaledToFit()
                                .frame(width: 26, height: 26).clipShape(Circle()).accessibilityHidden(true)
                        }
                        Text(verbatim: "Par \(character.rawValue)").font(.subheadline.weight(.semibold))
                    }
                    .frame(maxWidth: .infinity, minHeight: GolfSpace.target)
                    .foregroundStyle(selected ? palette.paper : palette.ink)
                    .background(selected ? palette.accent : palette.stock, in: RoundedRectangle(cornerRadius: 5))
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Preview Par \(character.rawValue)")
                .accessibilityAddTraits(selected ? .isSelected : [])
            }
        }
        .padding(3).golfSurface(palette)
    }

    private func outfit(_ theme: ClubTheme, month: String, earned: Bool) -> some View {
        let colors = theme.palette
        return VStack(spacing: 6) {
            Text(month).clubLabel().foregroundStyle(colors.saddle)
            preview.figure(in: theme).resizable().scaledToFit()
                .frame(height: 115).accessibilityHidden(true)
            Text(ClubL10n.text(theme.title, locale: locale)).font(.club(.subheadline)).foregroundStyle(colors.ink)
                .fixedSize(horizontal: false, vertical: true)
            Label(earned ? "Earned" as LocalizedStringKey : "Locked", systemImage: earned ? "checkmark.seal.fill" : "lock")
                .font(.caption.bold()).foregroundStyle(earned ? colors.accent : colors.graphite)
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity).padding(10)
        .golfSurface(colors, textured: true)
        .accessibilityElement(children: .combine)
    }
}

private struct MajorScoresView: View {
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    let passport: MajorPassport
    @State private var selected: ArchivedRoundEntry?

    var body: some View {
        List(passport.scores) { item in
            let round = item.entry.round
            let score = round.players[item.slot].score
            Button { selected = item.entry } label: {
                HStack(spacing: 12) {
                    MajorStamp(major: item.major, earned: true, size: 40)
                    VStack(alignment: .leading, spacing: 3) {
                        Text(ClubL10n.text(ClubTheme.forMajor(item.major).title, locale: locale)).font(.caption).foregroundStyle(palette.accent)
                        Text(round.courseName).font(.club(.headline))
                        Text("\(round.displayDate(locale: locale)) · \(round.holeCount) holes")
                            .font(.caption).foregroundStyle(palette.graphite)
                    }
                    Spacer()
                    VStack(alignment: .trailing) {
                        Text("\(GolfStats.score(round, score))").font(.club(.title2))
                        if GolfStats.hasPar(round) {
                            Text(GolfStats.formatToPar(GolfStats.toPar(round, score))).font(.caption)
                        }
                    }
                }
                .foregroundStyle(palette.ink)
                .padding(.vertical, 5)
            }
            .listRowBackground(palette.stock)
        }
        .clubList(palette)
        .navigationTitle("Major Week Scores")
        .fullScreenCover(item: $selected) { entry in
            let colors = entry.cardPalette(fallback: palette)
            NavigationStack { ScorecardTableView(round: entry.round, edition: entry.edition) }
                .environment(\.clubPalette, colors)
                .tint(colors.accent)
        }
    }
}

private struct TravelPostersView: View {
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    let almanac: ClubAlmanac

    var body: some View {
        ScrollViewReader { scroll in
            ScrollView {
                LazyVStack(spacing: 22) {
                    ForEach(almanac.themes, id: \.self) { theme in
                        series(theme).id(theme)
                    }
                }
                .padding()
            }
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Menu("Jump to Theme", systemImage: "list.bullet") {
                        ForEach(almanac.themes, id: \.self) { theme in
                            Button(ClubL10n.text(theme.title, locale: locale)) { scroll.scrollTo(theme, anchor: .top) }
                        }
                    }
                }
            }
        }
        .clubPage(palette)
        .navigationTitle("Travel Posters")
    }

    private func series(_ theme: ClubTheme) -> some View {
        let posters = theme.posters
        return VStack(alignment: .leading, spacing: 22) {
            ForEach(posters.indices, id: \.self) { index in
                VStack(alignment: .leading, spacing: 8) {
                    Image(posters[index]).resizable().scaledToFit()
                        .overlay { HomeAtmosphere(theme: theme, photo: posters[index]) }
                        .accessibilityHidden(true)
                    HStack {
                        theme.palette.emblem(size: 22)
                        Text(ClubL10n.text(theme.title, locale: locale)).font(theme.palette.displayFont(.headline))
                        if posters.count > 1 {
                            Spacer()
                            Text("Scene \(index + 1) of \(posters.count)")
                                .font(.caption).foregroundStyle(palette.graphite)
                        }
                    }
                    if let club = ClubAlmanac.clubhouse(in: posters[index]) {
                        club.caption(locale: locale)
                            .font(.subheadline).foregroundStyle(palette.graphite)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }
                .accessibilityElement(children: .combine)
            }
        }
        .foregroundStyle(palette.ink)
    }
}

private struct VintageAlbumView: View {
    @Environment(\.clubPalette) private var palette
    private let captions: [String: LocalizedStringKey] = [
        "FairwayPrint": "Pebble Beach · Seventh hole",
        "HomeWaterford": "Waterford · Ninth tee, 1929",
        "HomeSeattle": "Seattle Golf Club · The Highlands, c. 1925",
        "HomeOlympic": "Olympic Golf and Country Club · c. 1925",
        "HomeFairbanks": "Adelaide Fairbanks · Seattle, c. 1923",
        "HomeWaterton": "Waterton Lakes · First tee, 1920–25",
        "HomeGrounds": "Seattle Golf and Country Club · c. 1910",
        "HomeAugusta": "Forest Hill Hotel · Augusta, 1920",
        "HomeBoulie": "La Boulie · Versailles, 1920",
        "HomeWells": "Brown’s Wells · Hazlehurst, 1920",
        "HomeAmateur": "U.S. Amateur · St Louis, 1921",
        "HomeFourqueux": "Arnaud Massy · Fourqueux, 1929"
    ]

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 18) {
                ForEach(HomePhotoDeck(theme: .warmHeritage).photos, id: \.self) { name in
                    VStack(alignment: .leading, spacing: 6) {
                        Image(name).resizable().scaledToFit().accessibilityHidden(true)
                        Text(captions[name] ?? "From the archive").font(.footnote).foregroundStyle(palette.graphite)
                    }
                }
            }
            .padding()
        }
        .clubPage(palette)
        .navigationTitle("Vintage Photographs")
    }
}

private struct MajorArchiveView: View {
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    let major: GolfMajor
    let today: Date

    private var finals: [MajorFinal] {
        let cal = Calendar(identifier: .gregorian)
        let day = GolfDateCodec.today(calendar: cal, now: today)
        return stride(from: cal.component(.year, from: today), through: 2021, by: -1)
            .compactMap { major.scheduledFinal(year: $0) }
            .filter { $0.finalDate < (GolfDateCodec.format(day) ?? "") }
    }

    var body: some View {
        List {
            HStack(spacing: 14) {
                palette.emblem(size: 56)
                Text(ClubL10n.text(palette.theme.title, locale: locale)).font(palette.displayFont(.title2))
            }
            .padding(.vertical, 8)
            .listRowBackground(palette.stock)
            Section {
                ForEach(finals, id: \.finalDate) { final in
                    let winner = final.recordedChampion()
                    if winner != nil || final.venue != nil {
                        VStack(alignment: .leading, spacing: 5) {
                            HStack {
                                Text(String(final.finalDate.prefix(4))).font(.caption.monospacedDigit())
                                    .foregroundStyle(palette.accent)
                                if let winner {
                                    Text(winner.name).font(palette.displayFont(.headline))
                                    Spacer()
                                    Text(winner.score).monospacedDigit()
                                }
                            }
                            if let venue = final.venue {
                                Text("\(venue.course) · \(venue.location)").font(.footnote).foregroundStyle(palette.graphite)
                            }
                        }
                        .padding(.vertical, 5)
                    }
                }
            } header: {
                Text("Champions & Courses").clubLabel()
            }
            .listRowBackground(palette.stock)
            Section {
                ForEach(HomePhotoDeck(theme: palette.theme).credits) { photo in
                    VStack(alignment: .leading, spacing: 6) {
                        Image(photo.id).resizable().scaledToFit().accessibilityHidden(true)
                        Text(LocalizedStringKey(photo.credit)).font(.caption)
                    }
                }
            } header: {
                Text("Photographs").clubLabel()
            }
            .listRowBackground(palette.stock)
        }
        .clubList(palette)
        .navigationTitle("The Majors")
    }
}
