import ScorecardCore
import SwiftUI

struct MajorStamp: View {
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
            .accessibilityLabel(colors.theme.title)
            .accessibilityValue(earned ? "Stamp earned" : "Not yet earned")
    }
}

struct ClubhouseView: View {
    @Environment(\.clubPalette) private var palette
    @Environment(AppState.self) private var appState
    @State private var playerName: String?
    let today: Date
    let onStartEdit: () -> Void

    private var player: PlayerHistoryGroup? {
        appState.playerGroups.first { $0.name == playerName } ?? appState.playerGroups.first
    }

    var body: some View {
        let day = GolfDateCodec.today(calendar: Calendar(identifier: .gregorian), now: today)
        let passport = MajorPassport(player: player, through: day)
        List {
            Section {
                NavigationLink {
                    HistoryView(onStartEdit: onStartEdit)
                } label: {
                    Label("History", systemImage: "clock.arrow.circlepath")
                }
                NavigationLink {
                    CoursesView()
                } label: {
                    Label("Courses", systemImage: "map")
                }
            }
            .listRowBackground(palette.stock)

            if let club = CountryClubView.club {
                Section {
                    NavigationLink {
                        CountryClubView(club: club, today: today, playerName: $playerName, openScoring: onStartEdit)
                    } label: {
                        VStack(spacing: 0) {
                            Image("ClubTerrace").resizable().scaledToFit().accessibilityHidden(true)
                            HStack {
                                Image("ClubTurn").resizable().scaledToFit().frame(width: 36).accessibilityHidden(true)
                                Text("Explore Golf Dept.").font(palette.displayFont(.title3))
                                Spacer()
                                Text("18 holes").font(.caption.bold())
                            }
                            .foregroundStyle(Color(red: 0.06, green: 0.24, blue: 0.2))
                            .padding(10).background(Color(red: 0.99, green: 0.96, blue: 0.89))
                        }
                        .clipShape(RoundedRectangle(cornerRadius: 6))
                    }
                }
                .listRowBackground(palette.stock)
            }

            Section {
                if let player, appState.playerGroups.count > 1 {
                    Picker("Player", selection: Binding(get: { player.name }, set: { playerName = $0 })) {
                        ForEach(appState.playerGroups) { group in Text(group.name).tag(group.name) }
                    }
                }
                VStack(spacing: 14) {
                    HStack {
                        ForEach(GolfMajor.allCases, id: \.self) { major in
                            MajorStamp(major: major, earned: passport.stamps.contains(major))
                                .frame(maxWidth: .infinity)
                        }
                    }
                    if passport.hasGrandSlam {
                        Label("Personal Grand Slam", systemImage: "trophy.fill")
                            .font(palette.displayFont(.title3)).foregroundStyle(palette.accent)
                    } else {
                        Text("\(passport.stamps.count) of 4 stamps · Career Grand Slam")
                            .font(.subheadline).foregroundStyle(palette.graphite)
                    }
                }
                .padding(.vertical, 8)
                if !passport.scores.isEmpty {
                    NavigationLink("Major Week Scores") {
                        MajorScoresView(passport: passport)
                    }
                }
            } header: {
                Text("Personal Majors").clubLabel()
            } footer: {
                Text("Finish 9 or 18 holes from Monday through Sunday of a major. Collect all four stamps across any years.")
            }
            .listRowBackground(palette.stock)

            Section {
                NavigationLink {
                    WardrobeView(today: today, playerName: $playerName)
                } label: {
                    Label("Par’s Wardrobe", systemImage: "tshirt")
                }
                NavigationLink {
                    TravelPostersView(almanac: ClubAlmanac(on: today))
                } label: {
                    Label("Travel Posters", systemImage: "paintpalette")
                }
                NavigationLink {
                    VintageAlbumView()
                } label: {
                    Label("Vintage Photographs", systemImage: "photo.on.rectangle")
                }
            } header: {
                Text("Collection").clubLabel()
            }
            .listRowBackground(palette.stock)

            Section {
                ForEach(GolfMajor.allCases, id: \.self) { major in
                    let theme = ClubTheme.forMajor(major)
                    NavigationLink {
                        MajorArchiveView(major: major, today: today)
                            .environment(\.clubPalette, theme.palette)
                            .tint(theme.palette.accent)
                    } label: {
                        HStack(spacing: 14) {
                            theme.palette.emblem(size: 28)
                            Text(theme.title).font(theme.palette.displayFont(.headline))
                        }
                        .padding(.vertical, 5)
                    }
                }
            } header: {
                Text("Champions & Courses").clubLabel()
            }
            .listRowBackground(palette.stock)
        }
        .clubList(palette)
        .navigationTitle("Clubhouse")
    }
}

struct WardrobeView: View {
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
        let calendar = Calendar(identifier: .gregorian)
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
                    outfit(themes[index], month: ClubAlmanac.monthNames[index], earned: earned.contains(index + 1))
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
                        Text("Par \(character.rawValue)").font(.subheadline.weight(.semibold))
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
            Text(theme.title).font(.club(.subheadline)).foregroundStyle(colors.ink)
                .fixedSize(horizontal: false, vertical: true)
            Label(earned ? "Earned" : "Locked", systemImage: earned ? "checkmark.seal.fill" : "lock")
                .font(.caption.bold()).foregroundStyle(earned ? colors.accent : colors.graphite)
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity).padding(10)
        .golfSurface(colors, textured: true)
        .accessibilityElement(children: .combine)
    }
}

private struct MajorScoresView: View {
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
                        Text(ClubTheme.forMajor(item.major).title).font(.caption).foregroundStyle(palette.accent)
                        Text(round.courseName).font(.club(.headline))
                        Text("\(round.dateString ?? "") · \(round.holeCount) holes")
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
                            Button(theme.title) { scroll.scrollTo(theme, anchor: .top) }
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
                        Text(theme.title).font(theme.palette.displayFont(.headline))
                        if posters.count > 1 {
                            Spacer()
                            Text("Scene \(index + 1) of \(posters.count)")
                                .font(.caption).foregroundStyle(palette.graphite)
                        }
                    }
                    if let club = ClubAlmanac.clubhouse(in: posters[index]) {
                        Text("\(club.name) · \(club.location)")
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
    private let captions = [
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
                Text(palette.theme.title).font(palette.displayFont(.title2))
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
