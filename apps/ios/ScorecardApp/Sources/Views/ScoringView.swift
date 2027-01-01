import ScorecardCore
import SwiftUI

struct ScoringView: View {
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(AppState.self) private var appState
    @ScaledMetric(relativeTo: .body) private var holeWidth: CGFloat = 46
    let onExitToHome: () -> Void

    private enum Panel: Identifiable, Hashable {
        case statistics, holes, courseHistory, share, mark(GolfField), fairway(Int), chat, videos, recap(Int, ScoreReaction?)

        var id: Self { self }
    }

    private struct Summary: Identifiable {
        let entry: ArchivedRoundEntry
        let reaction: ScoreReaction?
        var id: String { entry.id }
    }

    @State private var panel: Panel?
    @State private var showCard = false
    @State private var cardJump: Int?
    @State private var confirmFinish = false
    @State private var confirmAbandon = false
    @State private var summary: Summary?
    @State private var finalNote: String?
    @State private var finalCaddie = Caddie.hound
    @State private var speakingFinal = false
    @State private var pendingMove: (recap: Int?, reaction: ScoreReaction?)?
    @State private var editHole: Int?
    @State private var reaction: ScoreReaction?

    var body: some View {
        ZStack {
            palette.paper
            if let round = appState.activeRound {
                scoringContent(round)
                    .scoreReaction(reaction) { score in
                        reaction?.id == score.id && panel == nil && !showCard && !confirmFinish && !confirmAbandon
                            && appState.startScoreReaction(score)
                    }
                    .navigationTitle(round.courseName)
                    .toolbar {
                        ToolbarItemGroup(placement: .primaryAction) {
                            if !appState.isEditingArchivedRound {
                                Button("Record or import a swing", systemImage: "video.fill") {
                                    appState.voice.stop()
                                    panel = .videos
                                }
                                .tint(palette.scoringBarInk)
                                .accessibilityValue(Text("\(round.players[round.currentPlayer].name) · Hole \(round.courseHoleNumber(for: round.currentHole))"))
                            }
                            roundMenu.tint(palette.scoringBarInk)
                        }
                    }
                    .fullScreenCover(isPresented: $showCard, onDismiss: completeCardJump) {
                        NavigationStack {
                            ScorecardTableView(round: round) { cardJump = $0 }
                        }
                    }
                    .sheet(item: $panel, onDismiss: panelDismissed) { selection in
                        panelContent(selection, round: round)
                    }
            }
        }
        .navigationBarTitleDisplayMode(.inline)
        .onAppear { appState.speakBriefing() }
        .onDisappear { appState.voice.stop() }
        .confirmationDialog(LocalizedStringKey(appState.isEditingArchivedRound ? "Save edits to this round?" : "Archive this round?"),
                            isPresented: $confirmFinish, titleVisibility: .visible) {
            Button(LocalizedStringKey(appState.isEditingArchivedRound ? "Save Changes" : "Finish Round")) {
                let editing = appState.isEditingArchivedRound
                let par = appState.par
                guard let (entry, result) = appState.finishActiveRound(theme: palette.theme) else { return }
                finalNote = par?.finalFeedback(entry.round)
                finalCaddie = par?.options.caddie ?? .preferred()
                if let finalNote, par?.options.speak == true {
                    speakingFinal = true
                    appState.voice.speak(finalNote)
                }
                appState.hapticSuccess()
                if editing {
                    onExitToHome()
                } else {
                    summary = Summary(entry: entry, reaction: result)
                }
            }
        }
        .sheet(isPresented: $confirmAbandon) {
            if let round = appState.activeRound {
                AbandonRoundSheet(round: round, editing: appState.isEditingArchivedRound) {
                    guard confirmAbandon else { return }
                    confirmAbandon = false
                    appState.abandonActiveRound()
                    onExitToHome()
                }
                .environment(\.clubPalette, palette)
            }
        }
        .sheet(item: $summary, onDismiss: onExitToHome) { result in
            let colors = result.entry.cardPalette(fallback: palette)
            NavigationStack {
                RoundSummaryView(entry: result.entry, parMessage: finalNote, speaking: $speakingFinal) { summary = nil }
            }
            .scoreReaction(result.reaction) { summary?.reaction?.id == $0.id && appState.startScoreReaction($0) }
            .environment(\.clubPalette, colors)
            .environment(\.caddie, finalCaddie)
            .tint(colors.accent)
        }
    }

    private var roundMenu: some View {
        Menu {
            if !appState.isEditingArchivedRound {
                Button(LocalizedStringKey(appState.par == nil ? "Bring Caddie" : "Ask Caddie"), systemImage: "bubble.left.and.bubble.right") {
                    appState.voice.stopSpeaking()
                    panel = .chat
                }
            }
            Button("View Card", systemImage: "tablecells") { showCard = true }
            Button("Statistics", systemImage: "chart.bar.fill") { panel = .statistics }
            Button("Hole by Hole", systemImage: "list.number") { panel = .holes }
            Button("Course History", systemImage: "map") { panel = .courseHistory }
            if !appState.isEditingArchivedRound {
                Button("Share / Export", systemImage: "square.and.arrow.up") { panel = .share }
            }
            Divider()
            Button(LocalizedStringKey(appState.isEditingArchivedRound ? "Save Changes" : "Finish Round"),
                   systemImage: appState.isEditingArchivedRound ? "checkmark.circle" : "flag.checkered") {
                confirmFinish = true
            }
            Button(role: .destructive) { confirmAbandon = true } label: {
                Label(LocalizedStringKey(appState.isEditingArchivedRound ? "Discard Changes" : "Abandon Round"), systemImage: "xmark.circle")
            }
            .tint(palette.isMonochrome ? palette.claret : .red)
        } label: {
            Label("Round Menu", systemImage: "ellipsis.circle")
        }
    }

    @ViewBuilder
    private func panelContent(_ selection: Panel, round: GolfRound) -> some View {
        switch selection {
        case .fairway(let target):
            fairwayPrompt(round, target: target)
        case .mark(let field):
            MarkSheet(round: round, field: field)
        case .recap(let hole, let score):
            if let par = appState.par {
                NavigationStack {
                    ParRecap(round: round, slot: par.options.slot, hole: hole) { editHole = hole }
                }
                .environment(\.caddie, par.options.caddie)
                .scoreReaction(score) { panel == selection && appState.startScoreReaction($0) }
            }
        default:
            NavigationStack {
                switch selection {
                case .statistics:
                    RoundStatisticsView(round: round, playerSlot: round.currentPlayer)
                case .holes:
                    HoleReviewView(round: round, playerSlot: round.currentPlayer)
                case .courseHistory:
                    GolferCourseHistoryView(golfer: round.players[round.currentPlayer].name, courseName: round.courseName)
                case .share:
                    ShareRoundSheet(round: round)
                case .chat:
                    ParChatView()
                case .videos:
                    SwingVideosView(round: round)
                        .toolbar {
                            ToolbarItem(placement: .confirmationAction) { Button("Done") { panel = nil } }
                        }
                default:
                    EmptyView()
                }
            }
        }
    }

    private func scoringContent(_ round: GolfRound) -> some View {
        VStack(spacing: 0) {
            ViewThatFits(in: .vertical) {
                holePage(round)
                ScrollView { holePage(round) }
            }
            holeStrip(round, score: round.players[round.currentPlayer].score)
                .padding(.horizontal, 12)
                .padding(.bottom, 8)
        }
        .clubPage(palette, championshipBar: palette.theme.isAlmanac)
    }

    private func holePage(_ round: GolfRound) -> some View {
        let player = round.players[round.currentPlayer]
        let score = player.score

        return VStack(spacing: 8) {
            if appState.isEditingArchivedRound {
                Label("Editing archived round", systemImage: "pencil").font(.subheadline.bold())
            }
            if round.enabledPlayerSlots.count > 1 {
                playerSwitcher(round).fixedSize(horizontal: false, vertical: true)
            }
            holeHeader(round, player: player)
                .simultaneousGesture(holeSwipe(round))
            if let par = appState.par {
                ParPanel(player: round.players[par.options.slot]) {
                    appState.voice.stopSpeaking()
                    panel = .chat
                }
                .fixedSize(horizontal: false, vertical: true)
            }
            VStack(spacing: 8) {
                counter(.putts, in: round)
                counter(.in100, in: round)
                counter(.out100, in: round)
                totals(round, score: score).fixedSize(horizontal: false, vertical: true)
            }
            .contentShape(Rectangle())
            .simultaneousGesture(holeSwipe(round))
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 8)
    }

    private func holeSwipe(_ round: GolfRound) -> some Gesture {
        DragGesture(minimumDistance: 44).onEnded { drag in
            let delta = drag.translation
            guard drag.startLocation.x > 12, abs(delta.width) > 1.5 * abs(delta.height) else { return }
            go(to: round.currentHole + (delta.width < 0 ? 1 : -1))
        }
    }

    private func playerSwitcher(_ round: GolfRound) -> some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(round.enabledPlayerSlots, id: \.self) { slot in
                    let player = round.players[slot]
                    let selected = slot == round.currentPlayer
                    Button {
                        appState.updateActiveRound { $0.currentPlayer = slot }
                        appState.hapticLight()
                    } label: {
                        HStack(spacing: 6) {
                            Text(player.name)
                            Text("\(GolfStats.score(round, player.score))")
                            if palette.showsStanding(round, player.score) {
                                Text(GolfStats.formatToPar(GolfStats.toPar(round, player.score)))
                            }
                        }
                        .font(.subheadline.bold().monospacedDigit())
                        .padding(.horizontal, 14)
                        .frame(minHeight: 40)
                        .foregroundStyle(selected ? palette.paper : palette.ink)
                        .background(selected ? palette.accent : palette.stock, in: RoundedRectangle(cornerRadius: 5))
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(selected ? .isSelected : [])
                }
            }
        }
    }

    private func holeHeader(_ round: GolfRound, player: GolfPlayer) -> some View {
        let hole = round.currentHole
        let fw = player.score.fairways[hole]
        let guide = palette.theme == .pgaChampionship
        let stack = palette.theme.isAlmanac && typeSize > .xLarge
        let layout = stack ? AnyLayout(VStackLayout(spacing: 6)) : AnyLayout(HStackLayout(spacing: 4))
        return HStack(spacing: 4) {
            arrow("Previous hole", icon: "chevron.left", target: hole - 1)
                .disabled(hole == 0)
            layout {
                if guide {
                    holeGuide(round, player: player)
                } else {
                    holeTitle(round, player: player)
                }
                if GolfStats.fairwayEligible(round, hole: hole) {
                    Button {
                        changeScore { $0.fairways[hole] = fw.next }
                    } label: {
                        Text("FW: \(ClubL10n.text(fw.shortLabel, locale: locale))")
                            .font(.subheadline.bold())
                            .frame(minWidth: 78, minHeight: 44)
                            .foregroundStyle(fw == .hit ? palette.paper : palette.ink)
                            .background(fw == .hit ? palette.accent :
                                fw == .missed ? palette.saddle.opacity(0.2) : palette.wash, in: RoundedRectangle(cornerRadius: 5))
                            .background(palette.stock, in: RoundedRectangle(cornerRadius: 5))
                            .overlay { RoundedRectangle(cornerRadius: 5).strokeBorder(guide ? palette.coverAccent : palette.rule, lineWidth: 0.6) }
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Fairway")
                    .accessibilityValue(LocalizedStringKey(fw == .none ? "Unanswered" : fw.shortLabel))
                }
            }
            arrow("Next hole", icon: "chevron.right", target: hole + 1)
                .disabled(hole + 1 == round.holeCount)
        }
        .tint(guide ? palette.coverAccent : palette.accent)
        .padding(.vertical, 8)
        .background(guide ? palette.fairway : .clear, in: RoundedRectangle(cornerRadius: 5))
        .golfSurface(palette)
    }

    private func holeTitle(_ round: GolfRound, player: GolfPlayer) -> some View {
        let hole = round.currentHole
        let par = round.par[hole]
        let subtitle = [
            player.yards[hole] > 0 ? String(localized: "\(player.yards[hole]) yd", locale: locale) : nil,
            round.hasSi && round.si[hole] > 0 ? String(localized: "SI \(round.si[hole])", locale: locale) : nil,
            player.tee
        ].compactMap { $0 }.joined(separator: " · ")
        return VStack(alignment: .leading, spacing: 3) {
            let title = HStack(spacing: 6) {
                Text("Hole \(round.courseHoleNumber(for: hole))").font(palette.displayFont(.title2))
                if par > 0 {
                    Text("Par \(par)").font(.subheadline.bold())
                        .padding(.horizontal, 8).padding(.vertical, 3)
                        .foregroundStyle(palette.theme.isAlmanac ? palette.currentHoleInk : palette.ink)
                        .background(palette.theme.isAlmanac ? palette.currentHoleFill : palette.accent.opacity(0.10),
                                    in: RoundedRectangle(cornerRadius: 3))
                }
            }
            ViewThatFits(in: .horizontal) {
                if palette.theme.isAlmanac {
                    HStack(spacing: 6) {
                        palette.emblem(size: 18)
                        title
                    }
                    .fixedSize(horizontal: true, vertical: false)
                }
                title
            }
            Text(subtitle).font(.caption.weight(.medium)).foregroundStyle(palette.graphite)
        }
        .foregroundStyle(palette.ink)
        .lineLimit(1).minimumScaleFactor(0.72)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func holeGuide(_ round: GolfRound, player: GolfPlayer) -> some View {
        let hole = round.currentHole
        let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(spacing: 4)) : AnyLayout(HStackLayout(spacing: 2))
        return VStack(spacing: 3) {
            layout {
                guideMetric("Hole", round.courseHoleNumber(for: hole))
                if round.par[hole] > 0 { guideMetric("Par", round.par[hole]) }
                if player.yards[hole] > 0 { guideMetric("Yards", player.yards[hole]) }
            }
            let si = round.hasSi && round.si[hole] > 0 ? round.si[hole] : nil
            (si.map { Text("\(player.tee) · SI \($0)") } ?? Text(player.tee))
                .font(.caption.weight(.medium))
                .accessibilityLabel(si.map { Text("\(player.tee), stroke index \($0)") } ?? Text(player.tee))
        }
        .foregroundStyle(palette.linen)
        .accessibilityElement(children: .combine)
    }

    private func guideMetric(_ label: LocalizedStringKey, _ value: Int) -> some View {
        VStack(spacing: 0) {
            Text(label).font(.caption2.bold()).textCase(.uppercase).foregroundStyle(palette.coverAccent)
            Text("\(value)").font(palette.displayFont(.title3).monospacedDigit())
        }
        .lineLimit(1).minimumScaleFactor(0.75)
        .frame(maxWidth: .infinity)
    }

    private func arrow(_ label: LocalizedStringKey, icon: String, target: Int) -> some View {
        Button { go(to: target) } label: {
            Image(systemName: icon).font(.title3.bold()).frame(width: 44, height: 48).contentShape(Rectangle())
        }
        .accessibilityLabel(label)
    }

    private func counter(_ field: GolfField, in round: GolfRound) -> some View {
        let hole = round.currentHole
        let score = round.players[round.currentPlayer].score
        let par = round.par[hole]
        let preview = !score.isEntered(hole: hole) && par >= 3
        let value = preview ? (field == .out100 ? par - 2 : 2) : GolfRules.counterValue(score, hole: hole, field: field)
        let events = score.penalties(hole: hole, field: field)
        let canMark = field != .putts
        let fieldName = ClubL10n.text(field.displayName, locale: locale)
        return VStack(spacing: 0) {
            HStack(spacing: GolfSpace.row) {
                Text(fieldName).font(.club(.title3)).foregroundStyle(palette.ink)
                    .lineLimit(1).minimumScaleFactor(0.8)
                    .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
                    .contentShape(Rectangle())
                    .onLongPressGesture { if canMark { panel = .mark(field) } }
                if canMark {
                    Button { panel = .mark(field) } label: {
                        HStack(spacing: 4) {
                            if field == .in100 && score.bunkers[hole] { marker("B", count: 1, color: palette.saddle) }
                            marker("H", count: events.filter { $0.kind == .hazard }.count, color: palette.saddle)
                            marker("OB", count: events.filter { $0.kind == .ob }.count, color: palette.claret)
                            Label("Mark", systemImage: "plus")
                                .clubLabel()
                                .padding(.horizontal, 10).padding(.vertical, 6)
                                .overlay { Capsule().strokeBorder(palette.accent, lineWidth: 1) }
                        }
                        .frame(minHeight: 44).contentShape(Rectangle())
                    }
                    .accessibilityHint("Mark \(fieldName) or undo a penalty")
                }
            }
            .padding(.horizontal, GolfSpace.margin)
            GeometryReader { geometry in
                let size = min(80, geometry.size.height * 0.76)
                let centerWidth = max(GolfSpace.target, size * 1.4)
                Text("\(value)")
                    .font(.system(size: size, weight: .semibold, design: .serif).monospacedDigit())
                    .foregroundStyle(preview ? palette.graphite : palette.ink)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .contentShape(Rectangle())
                    .gesture(LongPressGesture().exclusively(before: SpatialTapGesture()).onEnded { action in
                        switch action {
                        case .first:
                            if canMark { panel = .mark(field) }
                        case .second(let tap):
                            let offset = tap.location.x - geometry.size.width / 2
                            if abs(offset) > centerWidth / 2 {
                                adjust(field, hole: hole, increase: offset > 0)
                            } else if preview {
                                changeScore()
                            }
                        }
                    })
                    .accessibilityLabel(fieldName)
                    .accessibilityValue(preview ? Text("\(value), par preview") : Text("\(value)"))
                    .accessibilityAdjustableAction { direction in
                        switch direction {
                        case .increment: adjust(field, hole: hole, increase: true)
                        case .decrement: adjust(field, hole: hole, increase: false)
                        @unknown default: break
                        }
                    }
                    .accessibilityAction { if preview { changeScore() } }
                    .accessibilityHint(LocalizedStringKey(preview ? "Double-tap to record par" : ""))
            }
            .frame(minHeight: 56, maxHeight: .infinity)
        }
        .padding(.horizontal, 6)
        .padding(.bottom, 10)
        .golfSurface(palette)
    }

    @ViewBuilder
    private func marker(_ text: String, count: Int, color: Color) -> some View {
        if count > 0 {
            let tag = ClubL10n.text(text, locale: locale)
            Text(count == 1 ? tag : "\(count)\(tag)")
                .font(.caption.bold()).foregroundStyle(palette.ink)
                .padding(5).background(color.opacity(0.25), in: Capsule())
        }
    }

    @ViewBuilder
    private func totals(_ round: GolfRound, score: GolfPlayerScore) -> some View {
        if palette.theme == .augusta {
            MastersBoard(round: round, score: score, showsHole: true)
        } else {
            let hole = round.currentHole
            let delta = GolfStats.toPar(round, score)
            let stack = palette.theme.isAlmanac && typeSize.isAccessibilitySize
            let layout = stack ? AnyLayout(VStackLayout(spacing: 4)) : AnyLayout(HStackLayout(spacing: 0))
            layout {
                GolfMetric("Hole", score.isEntered(hole: hole) ? "\(GolfStats.holeScore(round, score, hole: hole))" : "—")
                Divider()
                if palette.theme == .theOpen {
                    GolfMetric("Gross", "\(GolfStats.score(round, score))", posted: true)
                        .padding(.vertical, 6)
                        .foregroundStyle(palette.fairway)
                        .background(palette.coverAccent)
                } else {
                    GolfMetric(palette.theme == .usOpen ? "Gross" : "Total", "\(GolfStats.score(round, score))")
                }
                Divider()
                GolfMetric("To Par", palette.showsStanding(round, score) ? GolfStats.formatToPar(delta) : "—")
                    .foregroundStyle(palette.scoreInk(delta, doubleAt: 10))
            }
            .foregroundStyle(palette.ink)
            .padding(.vertical, palette.theme == .theOpen ? 2 : 8)
            .golfSurface(palette)
        }
    }

    private func holeStrip(_ round: GolfRound, score: GolfPlayerScore) -> some View {
        ScrollViewReader { proxy in
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 4) {
                    ForEach(0..<round.holeCount, id: \.self) { hole in
                        holeButton(hole, round: round, score: score).id(hole)
                    }
                }
            }
            .fixedSize(horizontal: false, vertical: true)
            .onChange(of: round.currentHole, initial: true) {
                proxy.scrollTo(round.currentHole, anchor: .center)
            }
            .onGeometryChange(for: CGSize.self) { $0.size } action: { _ in
                proxy.scrollTo(round.currentHole, anchor: .center)
            }
        }
    }

    private func holeButton(_ hole: Int, round: GolfRound, score: GolfPlayerScore) -> some View {
        let selected = hole == round.currentHole
        let entered = score.isEntered(hole: hole)
        let number = round.courseHoleNumber(for: hole)
        let gross = GolfStats.holeScore(round, score, hole: hole)
        let diff = GolfStats.scoreVsPar(round, score, hole: hole)
        let scoreInk = entered && round.par[hole] > 0 ? palette.scoreInk(diff) : palette.ink
        return Button { go(to: hole) } label: {
            VStack(spacing: 3) {
                Text("\(number)").font(.caption.bold())
                Text(entered ? "\(gross)" : "·")
                    .font(.body.bold())
                    .foregroundStyle(selected ? palette.currentHoleInk : scoreInk)
            }
            .monospacedDigit()
            .lineLimit(1)
            .padding(.vertical, 5)
            .frame(width: max(GolfSpace.target, holeWidth))
            .frame(minHeight: 48)
            .foregroundStyle(selected ? palette.currentHoleInk : palette.ink)
            .background(selected ? palette.currentHoleFill : palette.stock, in: RoundedRectangle(cornerRadius: 4))
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Hole \(number)")
        .accessibilityValue(entered ? GolfScoreMark.localizedSpokenScore(gross: gross, par: round.par[hole], locale: locale)
                                    : String(localized: "Not entered", locale: locale))
        .accessibilityAddTraits(selected ? .isSelected : [])
    }

    private func adjust(_ field: GolfField, hole: Int, increase: Bool) {
        changeScore { score in
            if increase {
                GolfRules.incrementCounter(&score, hole: hole, field: field)
            } else {
                GolfRules.subtractOrUndoPenalty(&score, hole: hole, field: field)
            }
        }
    }

    private func changeScore(_ change: (inout GolfPlayerScore) -> Void = { _ in }) {
        appState.updateActiveRound { round in
            let hole = round.currentHole
            let slot = round.currentPlayer
            GolfRules.seedHoleAtPar(&round.players[slot].score, hole: hole, par: round.par[hole])
            change(&round.players[slot].score)
        }
        appState.hapticLight()
    }

    private func completeCardJump() {
        guard let target = cardJump else { return }
        cardJump = nil
        go(to: target)
    }

    private func go(to target: Int) {
        guard panel == nil, let round = appState.activeRound else { return }
        switch GolfRules.holeMove(in: round, to: target, prompted: appState.promptedFairways) {
        case .stay: return
        case .askFairway:
            appState.voice.stopSpeaking()
            panel = .fairway(target)
        case .move:
            move(from: round, to: target)
            panelDismissed()
        }
    }

    private func move(from round: GolfRound, to target: Int, fairway: GolfFairwayState? = nil) {
        guard round.currentHole != target, appState.activeRound?.id == round.id,
              appState.activeRound?.currentHole == round.currentHole else { return }
        guard let result = appState.moveHole(to: target, fairway: fairway) else { return }
        pendingMove = result
        appState.hapticLight()
        reaction = nil
    }

    private func panelDismissed() {
        // Start playback only once the fairway prompt is out of the way.
        let result = pendingMove
        pendingMove = nil
        if let editHole {
            self.editHole = nil
            go(to: editHole)
        } else if let hole = result?.recap, let par = appState.par, let round = appState.activeRound {
            panel = .recap(hole, result?.reaction)
            if par.options.speak {
                appState.voice.speak(ParAdvice.feedback(round, slot: par.options.slot, hole: hole, caddie: par.options.caddie))
            }
        } else {
            reaction = result?.reaction
            appState.voice.stopSpeaking()
            appState.speakBriefing()
        }
    }

    private func fairwayPrompt(_ round: GolfRound, target: Int) -> some View {
        let hole = round.currentHole
        return VStack(spacing: 18) {
            Text("Hole \(round.courseHoleNumber(for: hole)) · Fairway?").font(.club(.title2))
            HStack {
                ForEach([GolfFairwayState.hit, .missed, .none], id: \.rawValue) { answer in
                    Button {
                        move(from: round, to: target, fairway: answer)
                        panel = nil
                    } label: {
                        Text(LocalizedStringKey(answer == .hit ? "Hit" : answer == .missed ? "Missed" : "Skip"))
                            .font(.headline).frame(maxWidth: .infinity, minHeight: 54)
                            .background(answer == .hit ? palette.accent.opacity(0.16) :
                                answer == .missed ? palette.saddle.opacity(0.2) : palette.stock,
                                in: RoundedRectangle(cornerRadius: 5))
                    }
                    .buttonStyle(.plain)
                }
            }
        }
        .padding()
        .foregroundStyle(palette.ink)
        .presentationBackground(palette.paper)
        .presentationDetents([.height(190), .medium])
        .interactiveDismissDisabled()
    }
}

private struct AbandonRoundSheet: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.dismiss) private var dismiss
    @Environment(\.dynamicTypeSize) private var typeSize
    @State private var contentHeight: CGFloat = 400
    let round: GolfRound
    let editing: Bool
    let confirm: () -> Void

    var body: some View {
        ScrollView {
            content
                .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { contentHeight = $0 }
        }
        .scrollBounceBehavior(.basedOnSize)
        .presentationBackground(palette.paper)
        .presentationDragIndicator(.visible)
        .presentationDetents(typeSize.isAccessibilitySize ? [.large] : [.height(contentHeight), .large])
    }

    private var content: some View {
        VStack(alignment: .leading, spacing: 18) {
            let header = typeSize.isAccessibilitySize
                ? AnyLayout(VStackLayout(alignment: .leading, spacing: 10))
                : AnyLayout(HStackLayout(spacing: 14))
            header {
                CaddiePortrait(size: 54)
                VStack(alignment: .leading, spacing: 4) {
                    Text(LocalizedStringKey(editing ? "Archived Round" : "Live Round"))
                        .clubLabel().foregroundStyle(palette.graphite)
                    Text(LocalizedStringKey(editing ? "Discard changes?" : "Abandon round?"))
                        .font(palette.displayFont(.title))
                        .fixedSize(horizontal: false, vertical: true)
                        .accessibilityAddTraits(.isHeader)
                }
            }
            VStack(alignment: .leading, spacing: 8) {
                Text(round.courseName)
                    .font(palette.displayFont(.title3))
                    .fixedSize(horizontal: false, vertical: true)
                ForEach(round.enabledPlayerSlots, id: \.self) { slot in
                    let player = round.players[slot]
                    let scored = GolfStats.thru(round, player.score)
                    let layout = typeSize.isAccessibilitySize
                        ? AnyLayout(VStackLayout(alignment: .leading, spacing: 2))
                        : AnyLayout(HStackLayout(spacing: 8))
                    layout {
                        Text(player.name).fontWeight(.medium)
                        if !typeSize.isAccessibilitySize { Spacer(minLength: 0) }
                        Text("\(scored) of \(round.holeCount) holes scored")
                            .monospacedDigit().foregroundStyle(palette.graphite)
                    }
                    .font(.subheadline)
                    .accessibilityElement(children: .combine)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(16)
            .golfSurface(palette, textured: true)
            Text(LocalizedStringKey(editing
                 ? "Your edits will be lost. The original saved round will stay in History."
                 : "All golfers’ scores for this round will be permanently deleted. This can’t be undone."))
                .font(.subheadline).foregroundStyle(palette.graphite)
            VStack(spacing: 6) {
                Button { dismiss() } label: {
                    Text(LocalizedStringKey(editing ? "Keep Editing" : "Keep Playing"))
                        .frame(maxWidth: .infinity, minHeight: 50)
                        .foregroundStyle(palette.linen)
                        .background(palette.fairway, in: RoundedRectangle(cornerRadius: 8))
                }
                .buttonStyle(.plain)
                Button(role: .destructive, action: confirm) {
                    Text(LocalizedStringKey(editing ? "Discard Changes" : "Abandon Round"))
                        .foregroundStyle(.red)
                        .frame(maxWidth: .infinity, minHeight: GolfSpace.target)
                }
            }
            .font(.headline)
        }
        .foregroundStyle(palette.ink)
        .padding(.horizontal, 22)
        .padding(.top, 30)
        .padding(.bottom, 12)
    }
}

private struct MarkSheet: View {
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    @Environment(AppState.self) private var appState
    @Environment(\.dismiss) private var dismiss
    let round: GolfRound
    let field: GolfField

    var body: some View {
        let hole = round.currentHole
        let slot = round.currentPlayer
        let score = round.players[slot].score
        let count = field == .in100 ? score.in100[hole] : score.out100[hole]
        let full = score.penalties[hole].count >= GolfLimits.maxPenaltiesPerHole || count >= GolfLimits.maxCounter
        return NavigationStack {
            List {
                Section {
                    ForEach(GolfPenaltyKind.allCases, id: \.rawValue) { kind in
                        Button {
                            appState.updateActiveRound { r in
                                GolfRules.seedHoleAtPar(&r.players[slot].score, hole: hole, par: r.par[hole])
                                GolfRules.appendPenalty(&r.players[slot].score, hole: hole, field: field, kind: kind)
                            }
                            appState.hapticLight()
                            dismiss()
                        } label: {
                            HStack {
                                Label(LocalizedStringKey(kind == .hazard ? "Hazard" : "Out of Bounds"),
                                      systemImage: kind == .hazard ? "drop.fill" : "xmark.octagon.fill")
                                Spacer()
                                Text("+\(kind.strokeCost)").monospacedDigit()
                            }
                            .font(.headline).frame(minHeight: 44).contentShape(Rectangle())
                        }
                        .disabled(full)
                    }
                } header: {
                    Text(LocalizedStringKey(field.displayName))
                } footer: {
                    Text(LocalizedStringKey(full ? "Limit reached for this hole." : "Adds one shot plus the penalty shown."))
                }
                .listRowBackground(palette.stock)
                if field == .in100 {
                    Toggle(isOn: Binding(
                        get: { appState.activeRound?.players[slot].score.bunkers[hole] ?? false },
                        set: { value in
                            appState.updateActiveRound { r in
                                GolfRules.seedHoleAtPar(&r.players[slot].score, hole: hole, par: r.par[hole])
                                r.players[slot].score.bunkers[hole] = value
                            }
                        }
                    )) {
                        Label("Greenside Bunker", systemImage: "mountain.2.fill")
                    }
                    .tint(palette.isMonochrome ? Color(white: 0.4) : palette.fairway)
                    .listRowBackground(palette.stock)
                }
                // Imported putt marks have no dedicated Mark button.
                ForEach([field, GolfField.putts]) { marked in
                    if let event = score.penalties(hole: hole, field: marked).last {
                        Button(role: .destructive) {
                            appState.updateActiveRound { r in
                                GolfRules.removeLatestPenalty(&r.players[slot].score, hole: hole, field: marked)
                            }
                            dismiss()
                        } label: {
                            let tag = ClubL10n.text(event.kind.shortTag, locale: locale)
                            let name = ClubL10n.text(marked.shortName, locale: locale)
                            Label("Undo \(tag) on \(name)", systemImage: "arrow.uturn.backward")
                        }
                        .tint(palette.isMonochrome ? palette.claret : .red)
                        .listRowBackground(palette.stock)
                    }
                }
            }
            .scrollContentBackground(.hidden)
            .clubPage(palette)
            .navigationTitle("Mark · Hole \(round.courseHoleNumber(for: hole))")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { Button("Done") { dismiss() } }
        }
        .presentationDetents([.medium, .large])
    }
}
