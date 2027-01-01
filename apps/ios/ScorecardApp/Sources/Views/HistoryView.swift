import ScorecardCore
import SwiftUI

struct GolferCourseHistoryView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.clubPalette) private var palette
    let golfer: String
    var courseName: String? = nil

    private var courses: [GolfCourseHistory.Course] {
        let all = appState.performanceProfile(for: golfer)?.courseHistory.courses ?? []
        return all.filter { courseName == nil || $0.name == courseName }
    }

    var body: some View {
        CaddiePage {
            Text(verbatim: golfer).font(palette.displayFont(.title2)).accessibilityAddTraits(.isHeader)
            if courses.isEmpty {
                ContentUnavailableView("No saved course history", systemImage: "map",
                                       description: Text("Score and save a round for this golfer to build course and hole history."))
            }
            LazyVStack(spacing: 12) {
                ForEach(courses) { course in
                    ClubPanel {
                        CourseHistorySummary(course: course, expanded: courseName != nil) {
                            if !appState.isEditingArchivedRound {
                                NavigationLink {
                                    ParChatView(showsClose: false, historyGolfer: golfer, courseHistoryName: course.name)
                                } label: {
                                    Label("Ask about this course", systemImage: "bubble.left.and.bubble.right")
                                        .frame(maxWidth: .infinity, minHeight: GolfSpace.target, alignment: .leading)
                                        .contentShape(Rectangle())
                                }
                            }
                        }
                    }
                }
            }
            ClubPanel {
                DisclosureGroup("About course history") {
                    Text("Saved phone and X4 scores only. Available offline; opening history never contacts Caddie.")
                    Text("Ask Caddie needs a configured connection and an explicit question. Course and hole evidence uses the separate, default-off performance permission for this golfer, destination and chat visit.")
                }
                Divider()
                DisclosureGroup("How scores are counted") {
                    Text("Course labels are not verified venue identities. Similar names stay separate; identical names may still refer to different venues. Tee, selected nines, par and yardage variants stay separate.")
                    Text("Only entered holes count. Missing par has no relative score or percentage denominator. Penalties count actual strokes: hazard +1, OB +2. Partial cards never become complete-round bests or averages.")
                    Text("Fewer than five visits or hole observations is limited evidence. Trouble and opportunity candidates need at least three comparable known-par observations and describe recorded results, not future outcomes or causes.")
                    Text("Names are the archive’s golfer identity. Keep different golfers under distinct names; duplicate same-name slots on one card are excluded. Edits and deletions update this history.")
                }
            }
            .font(.subheadline)
        }
        .navigationTitle("Course History")
    }
}

private struct CourseHistorySummary<Action: View>: View {
    @Environment(\.clubPalette) private var palette
    let course: GolfCourseHistory.Course
    @State var expanded: Bool
    @ViewBuilder let action: () -> Action

    var body: some View {
        DisclosureGroup(isExpanded: $expanded) {
            CourseHistoryDetails(course: course)
            action()
        } label: {
            VStack(alignment: .leading, spacing: 4) {
                Text(verbatim: course.name).foregroundStyle(palette.ink)
                Text("\(course.visits) scored visits · \(course.partialCards) partial cards")
                    .font(.subheadline.monospacedDigit()).foregroundStyle(palette.graphite)
            }.padding(.vertical, 6)
        }
    }
}

private struct CourseHistoryDetails: View {
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    let course: GolfCourseHistory.Course

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            if course.isSmallSample { Text("Limited sample, not a reliable trend.").foregroundStyle(palette.saddle) }
            CourseHistoryMeasures(measures: course.measures)
            Text("Pooled hole observations across variants; not comparable round scores.")
                .font(.footnote).foregroundStyle(palette.graphite)
            if course.unmappedCards > 0 {
                Text("\(course.unmappedCards) cards have inconsistent nines; hole mapping and layout comparisons excluded.")
            }
            DisclosureGroup("Comparable layouts") {
                ForEach(Array(course.layouts.enumerated()), id: \.element.id) { index, layout in
                    VStack(alignment: .leading, spacing: 6) {
                        Text("Variant \(index + 1) · \(layout.configuration.holeCount) holes")
                            .font(.headline)
                        Text(verbatim: layout.configuration.tee)
                        Text("Course holes: \(layout.configuration.nines.map { "\($0.index * 9 + 1)–\($0.index * 9 + 9)" }.joined(separator: ", "))")
                        Text("\(layout.visits) visits · \(layout.comparableCards) complete known-par cards")
                        CaddieValue(title: "Best complete card vs par",
                                       value: layout.bestToPar.map(GolfStats.formatToPar) ?? unavailable)
                        CaddieValue(title: "Average complete card vs par", value: number(layout.averageToPar))
                        if !layout.configuration.hasCompleteMetadata {
                            Text("Missing par or yardage may conceal layout differences.").foregroundStyle(.secondary)
                        }
                    }
                    .padding(.vertical, 8)
                }
            }
            DisclosureGroup("Hole history") {
                ForEach(course.holes) { hole in
                    DisclosureGroup {
                        let par = hole.key.nine.par[(hole.key.number - 1) % 9]
                        let yards = hole.key.nine.yards[(hole.key.number - 1) % 9]
                        CaddieValue(title: "Nine", value: (hole.key.nine.index + 1).formatted(.number.locale(locale)))
                        CaddieValue(title: "Par", value: (3...6).contains(par) ? par.formatted(.number.locale(locale)) : unavailable)
                        CaddieValue(title: "Recorded tee length (yd)", value: yards > 0 ? yards.formatted(.number.locale(locale)) : unavailable)
                        if hole.isSmallSample { Text("Limited sample, not a reliable trend.").foregroundStyle(.secondary) }
                        if !hole.key.nine.hasCompleteMetadata {
                            Text("Missing par or yardage may conceal layout differences.").foregroundStyle(.secondary)
                        }
                        if course.troubleHoles.contains(where: { $0.key == hole.key }) {
                            Text("Observed trouble candidate").font(.caption.weight(.semibold))
                        }
                        if course.opportunityHoles.contains(where: { $0.key == hole.key }) {
                            Text("Observed par-or-better opportunity").font(.caption.weight(.semibold))
                        }
                        CourseHistoryMeasures(measures: hole.measures)
                    } label: {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("Course hole \(hole.key.number)")
                            Text(verbatim: hole.key.tee).font(.caption).foregroundStyle(palette.graphite)
                        }
                    }
                }
            }
        }
        .font(.subheadline)
    }

    private var unavailable: String { String(localized: "Unavailable", locale: locale) }
    private func number(_ number: Double?) -> String {
        number?.formatted(.number.locale(locale).precision(.fractionLength(2)).sign(strategy: .always())) ?? unavailable
    }
}

private struct CourseHistoryMeasures: View {
    @Environment(\.locale) private var locale
    let measures: GolfCourseHistory.Measures

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("\(measures.holes) scored holes · \(measures.knownParHoles) with known par")
            CaddieValue(title: "Best vs par / known-par hole",
                           value: measures.bestToPar.map(GolfStats.formatToPar) ?? String(localized: "Unavailable", locale: locale))
            CaddieValue(title: "Average vs par / known-par hole",
                           value: measures.averageToPar?.formatted(.number.locale(locale).precision(.fractionLength(2)).sign(strategy: .always()))
                            ?? String(localized: "Unavailable", locale: locale))
            CaddieValue(title: "Pars or better", value: rate(measures.parsOrBetter))
            CaddieValue(title: "Double bogey or worse", value: rate(measures.doubleOrWorse))
            CaddieValue(title: "Penalty strokes", value: measures.penaltyStrokes.formatted(.number.locale(locale)))
            CaddieValue(title: "Holes with penalties", value: rate(measures.withPenalty))
            DisclosureGroup("Scoring patterns") {
                ForEach(0..<6) { index in
                    CaddieValue(title: LocalizedStringKey(["Eagle or better", "Birdie", "Par", "Bogey", "Double bogey", "Triple bogey or worse"][index]),
                                   value: measures.distribution[index].formatted(.number.locale(locale)))
                }
            }
        }
        .monospacedDigit()
    }

    private func rate(_ rate: GolfCourseHistory.Rate) -> String {
        guard let percent = rate.percent else { return String(localized: "Unavailable", locale: locale) }
        return "\(rate.count.formatted(.number.locale(locale)))/\(rate.denominator.formatted(.number.locale(locale))) (\((percent / 100).formatted(.percent.locale(locale).precision(.fractionLength(0)))))"
    }
}

private struct HistoryTeeBadge: View {
    @Environment(\.clubPalette) private var palette
    let tee: String

    var body: some View {
        HStack(spacing: 5) {
            Circle()
                .fill(palette.teeDot(tee))
                .frame(width: 7, height: 7)
            Text(tee)
                .font(.caption2.weight(.semibold))
        }
        .foregroundStyle(palette.graphite)
        .padding(.horizontal, 8)
        .padding(.vertical, 3)
        .background(palette.wash, in: Capsule())
    }
}

struct HistoryView: View {
    @Environment(\.clubPalette) private var palette
    @Environment(AppState.self) private var appState
    let onStartEdit: () -> Void

    var body: some View {
        Group {
            if appState.playerGroups.isEmpty {
                ContentUnavailableView(
                    "No Rounds Yet",
                    systemImage: "clock.arrow.circlepath",
                    description: Text("Finished rounds and rounds imported from your X4 Pro will appear here.")
                )
                .clubPage(palette)
                .navigationTitle("History")
            } else if appState.playerGroups.count == 1, let solo = appState.playerGroups.first {
                // Solo golfer auto-opens straight into History Choice (matching X4 Pro).
                PlayerHistoryDetailView(group: solo, onStartEdit: onStartEdit)
            } else {
                List(appState.playerGroups) { group in
                    NavigationLink {
                        PlayerHistoryDetailView(group: group, onStartEdit: onStartEdit)
                    } label: {
                        HStack(spacing: 12) {
                            ZStack {
                                Circle()
                                    .fill(palette.accent.opacity(0.16))
                                    .frame(width: 38, height: 38)
                                Text(String(group.name.prefix(1)).uppercased())
                                    .font(.headline.weight(.bold))
                                    .foregroundStyle(palette.accent)
                            }
                            VStack(alignment: .leading, spacing: 2) {
                                Text(group.name)
                                    .font(.club(.title3))
                                    .foregroundStyle(palette.ink)
                                if let latest = appState.latestRound(for: group.name) {
                                    Text("Latest: \(latest.entry.round.courseName)")
                                        .font(.caption)
                                        .foregroundStyle(palette.graphite)
                                        .lineLimit(1)
                                }
                            }
                            Spacer()
                            Text(roundCountLabel(group.rounds.count))
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(palette.graphite)
                                .padding(.horizontal, 9)
                                .padding(.vertical, 4)
                                .background(palette.wash, in: Capsule())
                        }
                        .padding(.vertical, 4)
                    }
                    .listRowBackground(palette.stock)
                }
                .clubList(palette)
                .navigationTitle("Players")
            }
        }
    }
}

struct PlayerHistoryDetailView: View {
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    @Environment(AppState.self) private var appState
    let group: PlayerHistoryGroup
    let onStartEdit: () -> Void

    @State private var selectedTab = 0
    @State private var pendingRemoval: PendingRemoval?

    private struct PendingRemoval {
        let entry: ArchivedRoundEntry
        let slot: Int
        let playerName: String
        let isMultiplayer: Bool
    }

    private struct HistoryCard: Identifiable {
        let entry: ArchivedRoundEntry
        let slot: Int
        var id: String { "\(entry.filename):\(slot)" }
    }

    var body: some View {
        let currentGroup = appState.playerGroups.first(where: { $0.name == group.name }) ?? group
        let unambiguousRounds = currentGroup.rounds.filter {
            GolferSelectionPolicy.uniqueSlot(in: $0.entry.round, golfer: currentGroup.name) == $0.slot
        }

        VStack(spacing: 0) {
            Picker("Section", selection: $selectedTab) {
                Text("Rounds").tag(0)
                Text("Trends").tag(1)
                Text("Career").tag(2)
            }
            .pickerStyle(.segmented)
            .padding(.horizontal)
            .padding(.vertical, 10)
            .background(palette.paper)

            switch selectedTab {
            case 0:
                roundsList(currentGroup)
            case 1:
                TrendsView(rounds: unambiguousRounds.map { ($0.entry.round, $0.slot) })
            default:
                CareerStatsView(rounds: unambiguousRounds.map { ($0.entry.round, $0.slot) })
            }
        }
        .clubPage(palette)
        .navigationTitle(currentGroup.name)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                NavigationLink {
                    GolferCourseHistoryView(golfer: group.name)
                } label: {
                    Label("Course History", systemImage: "map")
                }
            }
        }
        .confirmationDialog(
            pendingRemoval.map { removal -> LocalizedStringKey in
                removal.isMultiplayer
                    ? "Remove \(removal.playerName) from this round?"
                    : "Delete this archived round?"
            } ?? "",
            isPresented: Binding(
                get: { pendingRemoval != nil },
                set: { if !$0 { pendingRemoval = nil } }
            ),
            titleVisibility: .visible
        ) {
            if let removal = pendingRemoval {
                Button(removal.isMultiplayer ? "Remove Player" as LocalizedStringKey : "Delete Round", role: .destructive) {
                    if removal.isMultiplayer {
                        appState.removePlayer(slot: removal.slot, from: removal.entry.filename)
                    } else {
                        appState.deleteArchivedRound(filename: removal.entry.filename)
                    }
                    pendingRemoval = nil
                }
            }
            Button("Cancel", role: .cancel) { pendingRemoval = nil }
        }
    }

    private func roundsList(_ currentGroup: PlayerHistoryGroup) -> some View {
        List {
            ForEach(currentGroup.rounds.map { HistoryCard(entry: $0.entry, slot: $0.slot) }) { item in
                let round = item.entry.round
                let slot = item.slot
                let player = round.players[slot]
                let s = player.score
                let gross = GolfStats.score(round, s)
                let toParVal = GolfStats.toPar(round, s)
                let isMultiplayer = round.enabledPlayerSlots.count > 1

                ZStack {
                    NavigationLink {
                        let colors = item.entry.cardPalette(fallback: palette)
                        ArchivedRoundMenuView(entry: item.entry, playerSlot: slot, onStartEdit: onStartEdit)
                            .environment(\.clubPalette, colors)
                            .tint(colors.accent)
                    } label: {
                        EmptyView()
                    }
                    .opacity(0)

                    HStack(spacing: 12) {
                        VStack(alignment: .leading, spacing: 6) {
                            Text(round.courseName)
                                .font(.club(.title3))
                                .foregroundStyle(palette.ink)
                                .lineLimit(1)
                            if GolferSelectionPolicy.uniqueSlot(in: round, golfer: player.name) == nil {
                                Text("\(player.name) · \(player.tee) · Player \(slot + 1)")
                                    .font(.caption).foregroundStyle(palette.graphite)
                            }

                            HStack(spacing: 6) {
                                Text(round.displayDate(locale: locale))
                                    .font(.caption.weight(.medium))
                                    .foregroundStyle(palette.graphite)
                                Text("·")
                                    .foregroundStyle(palette.graphite)
                                Text("\(round.holeCount)H")
                                    .font(.caption.weight(.semibold).monospacedDigit())
                                    .foregroundStyle(palette.graphite)
                                HistoryTeeBadge(tee: player.tee)
                                if isMultiplayer {
                                    Image(systemName: "person.2.fill")
                                        .font(.caption2)
                                        .foregroundStyle(palette.graphite)
                                }
                            }
                        }

                        Spacer(minLength: 8)

                        VStack(alignment: .trailing, spacing: 4) {
                            Text("\(gross)")
                                .font(.club(.title).monospacedDigit())
                                .foregroundStyle(palette.ink)
                            if palette.showsStanding(round, s) {
                                let color = palette.scoreInk(toParVal, doubleAt: 10)
                                Text(GolfStats.formatToPar(toParVal))
                                    .font(.caption.weight(.bold).monospacedDigit())
                                    .foregroundStyle(color)
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 2)
                                    .background(color.opacity(0.14), in: Capsule())
                            } else {
                                Text("Par-free")
                                    .font(.caption2.weight(.medium))
                                    .foregroundStyle(palette.graphite)
                            }
                        }

                        Image(systemName: "chevron.right")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(palette.graphite)
                    }
                    .padding(.horizontal, 14)
                    .padding(.vertical, 12)
                    .golfSurface(palette)
                }
                .listRowInsets(EdgeInsets(top: 5, leading: 16, bottom: 5, trailing: 16))
                .listRowSeparator(.hidden)
                .listRowBackground(Color.clear)
                .swipeActions(edge: .trailing, allowsFullSwipe: false) {
                    if appState.editingFilename != item.entry.filename {
                        Button(role: .destructive) {
                            pendingRemoval = PendingRemoval(
                                entry: item.entry,
                                slot: slot,
                                playerName: player.name,
                                isMultiplayer: isMultiplayer
                            )
                        } label: {
                            Label(isMultiplayer ? "Remove" as LocalizedStringKey : "Delete", systemImage: "trash")
                        }
                        .tint(palette.isMonochrome ? palette.claret : .red)
                    }
                }
            }
        }
        .clubList(palette)
    }
}

struct ArchivedRoundMenuView: View {
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    @Environment(AppState.self) private var appState
    @Environment(\.dismiss) private var dismiss

    let entry: ArchivedRoundEntry
    let playerSlot: Int
    let onStartEdit: () -> Void

    @State private var confirmDelete = false
    @State private var showCard = false
    @State private var activeModal: Modal?

    enum Modal: Identifiable {
        case stats, holes, share
        var id: Int { hashValue }
    }

    private var cardSubtitle: LocalizedStringKey {
        guard let edition = entry.edition else { return "Full scorecard" }
        return "\(edition.imprint(locale: locale))"
    }

    var body: some View {
        let round = entry.round
        let player = round.players[playerSlot]
        let s = player.score
        let gross = GolfStats.score(round, s)
        let toParVal = GolfStats.toPar(round, s)
        let thru = GolfStats.thru(round, s)
        let putts = GolfStats.puttsTotal(round, s)
        let penalties = GolfStats.penaltyTotal(round, s)
        let isMultiplayer = round.enabledPlayerSlots.count > 1

        ScrollView {
            VStack(spacing: 16) {
                VStack(spacing: 14) {
                    HStack(alignment: .top, spacing: 12) {
                        VStack(alignment: .leading, spacing: 6) {
                            Text(round.courseName)
                                .font(palette.displayFont(.title2))
                                .foregroundStyle(palette.ink)
                            Text("\(round.displayDate(locale: locale)) · \(player.name)")
                                .font(.subheadline)
                                .foregroundStyle(palette.graphite)
                            HStack(spacing: 6) {
                                HistoryTeeBadge(tee: player.tee)
                                Text("\(round.holeCount) holes")
                                    .font(.caption2.weight(.semibold))
                                    .foregroundStyle(palette.graphite)
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 3)
                                    .background(palette.wash, in: Capsule())
                                if isMultiplayer {
                                    Label("\(round.enabledPlayerSlots.count) players", systemImage: "person.2.fill")
                                        .font(.caption2.weight(.semibold))
                                        .foregroundStyle(palette.graphite)
                                        .padding(.horizontal, 8)
                                        .padding(.vertical, 3)
                                        .background(palette.wash, in: Capsule())
                                }
                            }
                        }

                        Spacer(minLength: 8)

                        VStack(alignment: .trailing, spacing: 6) {
                            Text("\(gross)")
                                .font(.club(.largeTitle).monospacedDigit())
                                .foregroundStyle(palette.ink)
                            if palette.showsStanding(round, s) {
                                let color = palette.scoreInk(toParVal, doubleAt: 10)
                                Text(GolfStats.formatToPar(toParVal))
                                    .font(.subheadline.weight(.bold).monospacedDigit())
                                    .foregroundStyle(color)
                                    .padding(.horizontal, 10)
                                    .padding(.vertical, 3)
                                    .background(color.opacity(0.15), in: Capsule())
                            }
                        }
                    }

                    Divider()

                    HStack {
                        heroStat(label: "Thru", value: "\(thru)/\(round.holeCount)")
                        Spacer()
                        heroStat(label: "Putts", value: "\(putts)")
                        Spacer()
                        heroStat(label: "Penalties", value: "\(penalties)")
                    }
                }
                .padding(16)
                .golfSurface(palette)

                // 2x2 Icon Tile Grid
                LazyVGrid(
                    columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)],
                    spacing: 12
                ) {
                    menuTile("View Card", subtitle: cardSubtitle, icon: "tablecells") {
                        showCard = true
                    }
                    menuTile("Hole by Hole", subtitle: "\(round.holeCount) holes", icon: "list.number") {
                        activeModal = .holes
                    }
                    menuTile("Statistics", subtitle: "FIR, GIR & putts", icon: "chart.bar") {
                        activeModal = .stats
                    }
                    menuTile("Send / Share", subtitle: "QR, JSON & CSV", icon: "square.and.arrow.up") {
                        activeModal = .share
                    }
                }

                // Bottom Actions
                VStack(spacing: 10) {
                    NavigationLink {
                        GolferCourseHistoryView(golfer: player.name, courseName: round.courseName)
                    } label: {
                        Label("Course History", systemImage: "map")
                            .font(.headline).frame(maxWidth: .infinity, minHeight: 44)
                    }
                    .buttonStyle(.bordered)
                    if CaddieRoundReview(round: entry.round, slot: playerSlot) != nil {
                        NavigationLink {
                            CaddieRoundReviewView(entry: entry, playerSlot: playerSlot, caddie: .preferred())
                        } label: {
                            Label("Ask Caddie to summarize", systemImage: "bubble.left.and.bubble.right")
                                .font(.headline).frame(maxWidth: .infinity, minHeight: 44)
                        }
                        .buttonStyle(.bordered)
                    }
                    Button {
                        if !appState.isEditingArchivedRound {
                            appState.beginEditingArchivedRound(entry, playerSlot: playerSlot)
                        }
                        dismiss()
                        onStartEdit()
                    } label: {
                        Label(appState.editingFilename == entry.filename ? "Resume Editing" as LocalizedStringKey : "Edit Round", systemImage: "pencil")
                            .font(.headline)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 12)
                    }
                    .buttonStyle(.bordered)
                    .disabled(appState.isEditingArchivedRound && appState.editingFilename != entry.filename)

                    Button(role: .destructive) {
                        confirmDelete = true
                    } label: {
                        Label(isMultiplayer ? "Remove Player" as LocalizedStringKey : "Delete Round", systemImage: "trash")
                            .font(.headline)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 12)
                    }
                    .buttonStyle(.bordered)
                    .tint(palette.isMonochrome ? palette.claret : .red)
                    .disabled(appState.editingFilename == entry.filename)
                }
                .padding(.top, 4)
            }
            .padding()
        }
        .clubPage(palette)
        .navigationTitle("Archived Round")
        .navigationBarTitleDisplayMode(.inline)
        .fullScreenCover(isPresented: $showCard) {
            NavigationStack { ScorecardTableView(round: round, edition: entry.edition, playerSlot: playerSlot) }
        }
        .sheet(item: $activeModal) { modal in
            NavigationStack {
                switch modal {
                case .stats: RoundStatisticsView(round: round, playerSlot: playerSlot)
                case .holes: HoleReviewView(round: round, playerSlot: playerSlot)
                case .share: ShareRoundSheet(round: round)
                }
            }
        }
        .confirmationDialog(
            isMultiplayer ? "Remove \(player.name) from this round?" as LocalizedStringKey : "Delete this archived round?",
            isPresented: $confirmDelete,
            titleVisibility: .visible
        ) {
            Button(isMultiplayer ? "Remove Player" as LocalizedStringKey : "Delete Round", role: .destructive) {
                if isMultiplayer {
                    appState.removePlayer(slot: playerSlot, from: entry.filename)
                } else {
                    appState.deleteArchivedRound(filename: entry.filename)
                }
                dismiss()
            }
            Button("Cancel", role: .cancel) {}
        }
    }

    private func heroStat(label: LocalizedStringKey, value: String) -> some View {
        VStack(spacing: 2) {
            Text(value)
                .font(.club(.headline).monospacedDigit())
                .foregroundStyle(palette.ink)
            Text(label)
                .font(.caption2.weight(.medium))
                .foregroundStyle(palette.graphite)
        }
        .frame(maxWidth: .infinity)
    }

    private func menuTile(
        _ title: LocalizedStringKey,
        subtitle: LocalizedStringKey,
        icon: String,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 10) {
                Image(systemName: icon)
                    .font(.title3)
                    .frame(height: 30)
                    .foregroundStyle(palette.accent)
                VStack(alignment: .leading, spacing: 2) {
                    Text(title)
                        .font(.club(.headline))
                        .foregroundStyle(palette.ink)
                    Text(subtitle)
                        .font(.caption)
                        .foregroundStyle(palette.graphite)
                        .lineLimit(1)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(14)
            .golfSurface(palette)
        }
        .buttonStyle(.plain)
    }
}
