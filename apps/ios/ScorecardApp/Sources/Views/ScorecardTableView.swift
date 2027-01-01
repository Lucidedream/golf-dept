import ScorecardCore
import SwiftUI
import UIKit

private struct CardShareSheet: UIViewControllerRepresentable, Identifiable {
    let id = UUID()
    let image: UIImage

    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: [image], applicationActivities: nil)
    }

    func updateUIViewController(_ controller: UIActivityViewController, context: Context) {}
}

extension GolfStats {
    static func localizedToParWords(_ value: Int, locale: Locale) -> String {
        if value == 0 { return String(localized: "Even", locale: locale) }
        return value > 0 ? String(localized: "\(value) over", locale: locale)
                         : String(localized: "\(-value) under", locale: locale)
    }
}

/// The paper card: holes run across, one row per player.
struct ScorecardTableView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    let round: GolfRound
    let edition: CardEdition?
    let playerSlot: Int?
    var onSelectHole: ((Int) -> Void)?
    @Environment(\.dismiss) private var dismiss
    @Environment(\.displayScale) private var displayScale

    @State private var shareSheet: CardShareSheet?
    @State private var exportFailed = false

    init(round: GolfRound, edition: CardEdition? = nil, playerSlot: Int? = nil, onSelectHole: ((Int) -> Void)? = nil) {
        self.round = round
        self.edition = edition
        self.playerSlot = playerSlot
        self.onSelectHole = onSelectHole
    }

    private enum Row: Hashable {
        case hole, yards, si, par, player(Int)
    }

    private enum Column {
        case hole(Int)
        case total(String, Range<Int>)
    }

    private var hasPar: Bool { GolfStats.hasPar(round) }
    private var yards: [Int]? { GolfStats.sharedYards(round) }
    private var slots: [Int] { round.enabledPlayerSlots }

    private var rows: [Row] {
        var rows: [Row] = [.hole]
        if yards != nil { rows.append(.yards) }
        if round.hasSi { rows.append(.si) }
        if hasPar { rows.append(.par) }
        return rows + slots.map { Row.player($0) }
    }

    var body: some View {
        GeometryReader { proxy in
            let landscape = proxy.size.width > proxy.size.height
            ViewThatFits(in: .vertical) {
                card(landscape: landscape)
                ScrollView { card(landscape: landscape) }
            }
        }
        .foregroundStyle(palette.ink)
        .clubPage(palette)
        .navigationTitle("Scorecard")
        .navigationBarTitleDisplayMode(.inline)
        .onAppear {
            guard onSelectHole == nil, let filename = round.filename,
                  let slot = playerSlot ?? (slots.count == 1 ? slots.first : nil) else { return }
            appState.markRoundOpened(ArchivedRoundEntry(filename: filename, round: round, edition: edition), slot: slot)
        }
        .toolbar {
            if onSelectHole == nil {
                ToolbarItem(placement: .topBarLeading) {
                    Button("Share Scorecard Image", systemImage: "square.and.arrow.up", action: shareImage)
                }
            }
            ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
        }
        .sheet(item: $shareSheet) { $0 }
        .alert("Couldn’t render scorecard", isPresented: $exportFailed) {
            Button("OK", role: .cancel) {}
        }
    }

    private func shareImage() {
        // Render the paper, not the current viewport, so scrolling and rotation never crop the export.
        let print = card(landscape: false)
            .frame(width: 440)
            .fixedSize(horizontal: false, vertical: true)
            .padding(14)
            .foregroundStyle(palette.ink)
            .background(palette.paper)
            .overlay { Rectangle().inset(by: 6).stroke(palette.accent, lineWidth: 1) }
            .environment(\.clubPalette, palette)
            .environment(\.locale, locale)
            .environment(\.colorScheme, .light)
            .environment(\.dynamicTypeSize, .large)
            .environment(\.displayScale, 3)
        let renderer = ImageRenderer(content: print)
        renderer.scale = 3
        guard let image = renderer.uiImage else {
            exportFailed = true
            return
        }
        shareSheet = CardShareSheet(image: image)
    }

    private func card(landscape: Bool) -> some View {
        let layout = blocks(landscape: landscape)
        return VStack(alignment: .leading, spacing: 10) {
            heading.fixedSize(horizontal: false, vertical: true)
            ForEach(layout.indices, id: \.self) { index in
                block(layout[index], landscape: landscape)
            }
            .dynamicTypeSize(...DynamicTypeSize.xLarge)
            roundTotals.fixedSize(horizontal: false, vertical: true)
        }
        .padding(.horizontal, 6)
        .padding(.vertical, 4)
        .background {
            if edition != nil { palette.printTexture.opacity(0.38) }
        }
    }

    private var heading: some View {
        VStack(alignment: .leading, spacing: 4) {
            if let edition {
                Text(edition.imprint(locale: locale)).clubLabel().foregroundStyle(palette.accent)
            }
            ViewThatFits(in: .horizontal) {
                HStack(alignment: palette.theme.isAlmanac ? .center : .firstTextBaseline) {
                    palette.emblem(size: 20)
                    Text(round.courseName).font(palette.displayFont(.title2)).foregroundStyle(palette.ink).fixedSize()
                    Spacer()
                    Text(round.displayDate(locale: locale)).monospacedDigit().fixedSize()
                }
                VStack(alignment: .leading, spacing: 2) {
                    Text(round.courseName).font(palette.displayFont(.headline)).foregroundStyle(palette.ink)
                    HStack(spacing: 6) {
                        palette.emblem(size: 16)
                        Text(round.displayDate(locale: locale)).monospacedDigit()
                    }
                }
            }
            Text(slots.map { "\(round.players[$0].name), \(round.players[$0].tee)" }.joined(separator: " · "))
        }
        .font(.footnote)
        .foregroundStyle(palette.graphite)
        .padding(.horizontal, GolfSpace.margin)
    }

    private var roundTotals: some View {
        Grid(horizontalSpacing: 16, verticalSpacing: 10) {
            GridRow {
                Text("Round Total")
                    .frame(maxWidth: .infinity, alignment: .leading)
                Text("Gross").gridColumnAlignment(.trailing)
                if hasPar { Text("To Par").gridColumnAlignment(.trailing) }
            }
            .clubLabel()
            .foregroundStyle(palette.graphite)
            ForEach(slots, id: \.self) { slot in
                let player = round.players[slot]
                let score = player.score
                let played = GolfStats.thru(round, score) > 0
                Divider().gridCellUnsizedAxes(.horizontal)
                GridRow {
                    Text(player.name)
                        .fontWeight(slot == playerSlot ? .bold : .regular)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    Text(played ? "\(GolfStats.score(round, score))" : "—")
                        .font(.club(.title2))
                    if hasPar {
                        Text(played ? GolfStats.localizedToParWords(GolfStats.toPar(round, score), locale: locale) : "—")
                            .foregroundStyle(played ? palette.scoreInk(GolfStats.toPar(round, score), doubleAt: 10) : palette.graphite)
                    }
                }
                .font(.club(.body))
                .accessibilityElement(children: .combine)
            }
        }
        .monospacedDigit()
        .padding(.horizontal, GolfSpace.margin)
        .padding(.vertical, 10)
        .background {
            if edition != nil {
                palette.emblem(size: 124).opacity(0.07)
            }
        }
        .background(palette.stock)
        .clipped()
    }

    private func blocks(landscape: Bool) -> [[Column]] {
        let holes = { (range: Range<Int>) -> [Column] in range.map { Column.hole($0) } }
        guard round.holeCount > 9 else {
            return [holes(0..<round.holeCount)]
        }
        let front = 0..<9
        let back = 9..<round.holeCount
        let out = holes(front) + [Column.total(String(localized: "OUT", locale: locale), front)]
        let inward = holes(back) + [Column.total(String(localized: "IN", locale: locale), back)]
        return landscape ? [out + inward] : [out, inward]
    }

    private func fixedWidth(_ column: Column) -> CGFloat {
        switch column {
        case .hole: return 0
        case .total: return 30
        }
    }

    private func minimumHeight(_ row: Row) -> CGFloat {
        switch row {
        case .hole: return 28
        case .yards, .si: return 18
        case .par: return 22
        case .player: return 34
        }
    }

    private func block(_ columns: [Column], landscape: Bool) -> some View {
        let labelWidth: CGFloat = landscape ? 60 : 48
        let holesAcross = landscape ? round.holeCount : 9
        let fixed = columns.reduce(CGFloat(0)) { $0 + fixedWidth($1) }
        let minimum = rows.reduce(CGFloat(0)) { $0 + minimumHeight($1) }
        return GeometryReader { space in
            let holeWidth = max(0, (space.size.width - labelWidth - fixed) / CGFloat(holesAcross))
            // Use the same scale for labels, scores and subtotals so their rules stay aligned.
            let scale = max(1, space.size.height / minimum)
            HStack(spacing: 0) {
                labels(scale: scale).frame(width: labelWidth)
                ForEach(columns.indices, id: \.self) { index in
                    column(columns[index], holeWidth: holeWidth, scale: scale)
                }
            }
        }
        .frame(minHeight: minimum, maxHeight: .infinity)
    }

    private func labels(scale: CGFloat) -> some View {
        VStack(spacing: 0) {
            ForEach(rows, id: \.self) { row in
                label(row)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .frame(height: minimumHeight(row) * scale)
                    .background(band(row))
                    .overlay(alignment: .bottom) { rowRule(row) }
            }
        }
        .overlay(alignment: .top) { heavyRule.frame(height: 1.5) }
        .accessibilityHidden(true)
    }

    @ViewBuilder
    private func label(_ row: Row) -> some View {
        switch row {
        case .hole: small(String(localized: "HOLE", locale: locale), heading: true)
        case .yards: small(String(localized: "YARDS", locale: locale))
        case .si: small(String(localized: "SI", locale: locale))
        case .par:
            if palette.theme == .usOpen {
                Text("PAR").font(.caption.bold()).foregroundStyle(palette.accent)
            } else {
                small(String(localized: "PAR", locale: locale))
            }
        case .player(let slot):
            Text(round.players[slot].name)
                .font(.caption2.weight(.semibold))
                .lineLimit(1)
                .minimumScaleFactor(0.8)
        }
    }

    @ViewBuilder
    private func column(_ column: Column, holeWidth: CGFloat, scale: CGFloat) -> some View {
        switch column {
        case .hole(let hole):
            let stack = cells(column, width: holeWidth, scale: scale)
            if let onSelectHole {
                Button {
                    onSelectHole(hole)
                    dismiss()
                } label: {
                    stack.contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(spoken(hole))
                .accessibilityHint("Go to this hole")
                .accessibilityAddTraits(hole == round.currentHole ? .isSelected : [])
            } else {
                stack
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel(spoken(hole))
            }
        case .total(let name, let holes):
            cells(column, width: fixedWidth(column), scale: scale)
                .overlay(alignment: .leading) { heavyRule.frame(width: 1.5) }
                .overlay(alignment: .trailing) { heavyRule.frame(width: 1.5) }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(spokenTotal(name, holes: holes))
        }
    }

    private func cells(_ column: Column, width: CGFloat, scale: CGFloat) -> some View {
        VStack(spacing: 0) {
            ForEach(rows, id: \.self) { row in
                let height = minimumHeight(row) * scale
                // The margin keeps outlines in neighbouring holes apart.
                cell(row, column, markSide: max(0, min(width - 3, height - 4, 48)))
                    .frame(width: width, height: height)
                    .background(cellFill(row, column))
                    .overlay(alignment: .bottom) { rowRule(row) }
            }
        }
        .overlay(alignment: .top) { heavyRule.frame(height: 1.5) }
    }

    @ViewBuilder
    private func cell(_ row: Row, _ column: Column, markSide: CGFloat) -> some View {
        switch column {
        case .hole(let hole):
            switch row {
            case .hole:
                Text("\(round.courseHoleNumber(for: hole))")
                    .font(.footnote.weight(.bold).monospacedDigit())
                    .foregroundStyle(isCurrentHeading(row, column) ? currentHeadingInk : headingInk)
            case .yards: small("\(yards?[hole] ?? 0)")
            case .si: small(round.si[hole] > 0 ? "\(round.si[hole])" : "·")
            case .par: parValue(round.par[hole])
            case .player(let slot):
                let score = round.players[slot].score
                if score.isEntered(hole: hole) {
                    ScoreMark(gross: GolfStats.holeScore(round, score, hole: hole),
                              par: round.par[hole], side: markSide)
                } else {
                    Text("·").foregroundStyle(palette.graphite)
                }
            }
        case .total(let name, let holes):
            switch row {
            case .hole:
                if palette.theme == .theOpen {
                    Text(name).font(.caption2.weight(.heavy)).foregroundStyle(palette.fairway)
                        .lineLimit(1).minimumScaleFactor(0.7)
                } else {
                    small(name, heading: true)
                }
            case .yards: small("\(holes.reduce(0) { $0 + (yards?[$1] ?? 0) })")
            case .si: Color.clear
            case .par:
                parValue(holes.reduce(0) { $0 + round.par[$1] })
            case .player(let slot):
                Text(total(slot, holes: holes))
                    .font(.footnote.weight(.bold).monospacedDigit())
                    .foregroundStyle(palette.theme == .theOpen ? palette.fairway : palette.ink)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
            }
        }
    }

    private var headingInk: Color { palette.theme.isAlmanac ? palette.linen : palette.ink }
    private var currentHeadingInk: Color { palette.theme == .usOpen ? palette.fairway : palette.currentHoleInk }

    private func parValue(_ value: Int) -> some View {
        Text("\(value)").font(.footnote.monospacedDigit())
            .bold(palette.theme == .usOpen)
            .foregroundStyle(palette.theme == .usOpen ? palette.accent : palette.ink)
    }

    private func small(_ text: String, heading: Bool = false) -> some View {
        Text(text)
            .font(.caption2.monospacedDigit())
            .foregroundStyle(heading && palette.theme.isAlmanac ? palette.linen : palette.graphite)
            .lineLimit(1)
            .minimumScaleFactor(0.7)
    }

    private func isCurrentHeading(_ row: Row, _ column: Column) -> Bool {
        guard onSelectHole != nil, case .hole = row, case .hole(let hole) = column else { return false }
        return hole == round.currentHole
    }

    private func cellFill(_ row: Row, _ column: Column) -> Color {
        if isCurrentHeading(row, column) {
            return palette.theme == .usOpen && !palette.finalSunday ? palette.linen : palette.currentHoleFill
        }
        if palette.theme == .theOpen, case .total = column {
            switch row {
            case .hole, .player: return palette.coverAccent
            default: break
            }
        }
        return band(row)
    }

    private func band(_ row: Row) -> Color {
        if case .hole = row, palette.theme.isAlmanac { return palette.fairway }
        if case .par = row, palette.theme == .usOpen { return palette.wash }
        if case .par = row { return palette.accent.opacity(0.09) }
        if case .player = row { return palette.stock }
        return Color.clear
    }

    private func rowRule(_ row: Row) -> some View {
        let baseline = palette.theme == .usOpen && row == .par
        return Rectangle().fill(baseline ? palette.accent : palette.rule)
            .frame(height: baseline ? 1.5 : 1 / displayScale)
    }

    private var heavyRule: some View {
        Rectangle().fill(palette.accent.opacity(0.75))
    }

    private func total(_ slot: Int, holes: Range<Int>) -> String {
        let score = round.players[slot].score
        let strokes = holes.reduce(0) { result, hole in
            result + (score.isEntered(hole: hole) ? GolfStats.holeScore(round, score, hole: hole) : 0)
        }
        return strokes == 0 ? "·" : "\(strokes)"
    }

    private func spoken(_ hole: Int) -> String {
        var parts = [String(localized: "Hole \(round.courseHoleNumber(for: hole))", locale: locale)]
        if hasPar { parts.append(String(localized: "par \(round.par[hole])", locale: locale)) }
        if let yards { parts.append(String(localized: "\(yards[hole]) yards", locale: locale)) }
        if round.hasSi && round.si[hole] > 0 { parts.append(String(localized: "SI \(round.si[hole])", locale: locale)) }
        for slot in slots {
            let player = round.players[slot]
            let score = player.score.isEntered(hole: hole)
                ? GolfScoreMark.localizedSpokenScore(gross: GolfStats.holeScore(round, player.score, hole: hole),
                                                     par: round.par[hole], locale: locale)
                : String(localized: "not played", locale: locale)
            parts.append("\(player.name) \(score)")
        }
        return parts.joined(separator: ", ")
    }

    private func spokenTotal(_ name: String, holes: Range<Int>) -> String {
        let title = String(localized: "\(name.capitalized) total", locale: locale)
        let players = slots.map { slot in
            let sum = total(slot, holes: holes)
            let value = sum == "·" ? String(localized: "not played", locale: locale) : sum
            return "\(round.players[slot].name) \(value)"
        }
        return ([title] + players).joined(separator: ", ")
    }
}

struct RoundSummaryView: View {
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    @Environment(AppState.self) private var appState
    @Environment(\.caddie) private var caddie
    let entry: ArchivedRoundEntry
    let parMessage: String?
    @Binding var speaking: Bool
    let onDone: () -> Void
    @ScaledMetric(relativeTo: .largeTitle) private var scoreSize: CGFloat = 72
    @State private var showShare = false
    @State private var showCard = false

    var body: some View {
        ScrollView {
            VStack(spacing: 20) {
                VStack(spacing: 2) {
                    if palette.theme.isAlmanac {
                        palette.emblem(size: 36).padding(.bottom, 6)
                    }
                    Text(entry.round.courseName).font(palette.displayFont(.title))
                    Text(entry.round.displayDate(locale: locale)).clubLabel().foregroundStyle(palette.graphite)
                    if let edition = entry.edition {
                        Text(edition.imprint(locale: locale)).font(.caption).foregroundStyle(palette.accent)
                    }
                    if let season = palette.theme.season {
                        Text(LocalizedStringKey(season.signoff)).font(.subheadline).foregroundStyle(palette.saddle)
                            .multilineTextAlignment(.center).padding(.top, 4)
                    }
                }
                if let parMessage {
                    ParFeedback(message: parMessage)
                    if speaking {
                        Button("Stop speaking", systemImage: "speaker.slash") {
                            appState.voice.stopSpeaking()
                            speaking = false
                        }
                    }
                }
                ForEach(entry.round.enabledPlayerSlots, id: \.self) { slot in
                    Divider()
                    summary(entry.round, player: entry.round.players[slot])
                    if let major = MajorPassport.stamp(for: entry.round, slot: slot,
                                                        through: GolfDateCodec.today(calendar: Calendar(identifier: .gregorian))) {
                        HStack {
                            MajorStamp(major: major, earned: true, size: 36)
                            Text("\(ClubL10n.text(ClubTheme.forMajor(major).title, locale: locale)) stamp earned")
                                .font(.subheadline.weight(.medium))
                        }
                    }
                }
                let reviewSlots = entry.round.enabledPlayerSlots.filter { CaddieRoundReview(round: entry.round, slot: $0) != nil }
                if reviewSlots.contains(entry.round.currentPlayer) {
                    NavigationLink {
                        CaddieRoundReviewView(entry: entry, playerSlot: entry.round.currentPlayer, caddie: caddie)
                    } label: {
                        Label("Ask Caddie to summarize", systemImage: "bubble.left.and.bubble.right")
                            .frame(maxWidth: .infinity, minHeight: 44)
                    }
                    .buttonStyle(.bordered)
                } else if !reviewSlots.isEmpty {
                    Text("Choose a golfer").font(.headline)
                    ForEach(reviewSlots, id: \.self) { slot in
                        let player = entry.round.players[slot]
                        NavigationLink {
                            CaddieRoundReviewView(entry: entry, playerSlot: slot, caddie: caddie)
                        } label: {
                            Text("\(player.name) · \(player.tee) · Player \(slot + 1)")
                                .frame(maxWidth: .infinity, minHeight: 44)
                        }
                        .buttonStyle(.bordered)
                        .accessibilityHint("Review my round")
                    }
                }
            }
            .padding()
        }
        .clubPage(palette)
        .foregroundStyle(palette.ink)
        .navigationTitle("Round Complete")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar { Button("Done", action: onDone) }
        .safeAreaInset(edge: .bottom) {
            HStack {
                Button { showCard = true } label: {
                    Label("View Card", systemImage: "tablecells")
                        .frame(maxWidth: .infinity, minHeight: 44)
                }
                .buttonStyle(.borderedProminent)
                .tint(palette.fairway)
                Button { showShare = true } label: {
                    Label("Share Report", systemImage: "square.and.arrow.up")
                        .frame(maxWidth: .infinity, minHeight: 44)
                }
                .buttonStyle(.bordered)
            }
            .font(.subheadline.weight(.semibold))
            .buttonBorderShape(.roundedRectangle(radius: 5))
            .padding()
            .background(palette.paper)
        }
        .fullScreenCover(isPresented: $showCard) {
            NavigationStack { ScorecardTableView(round: entry.round, edition: entry.edition) }
        }
        .sheet(isPresented: $showShare) {
            NavigationStack { ShareRoundSheet(round: entry.round) }
        }
    }

    private func summary(_ round: GolfRound, player: GolfPlayer) -> some View {
        let score = player.score
        return VStack(spacing: 16) {
            VStack(spacing: 0) {
                Text(player.name).font(.club(.title3))
                Text("\(GolfStats.score(round, score))")
                    .font(.system(size: scoreSize, weight: .semibold, design: .serif).monospacedDigit())
                    .foregroundStyle(palette.accent)
                if palette.showsStanding(round, score) {
                    let delta = GolfStats.toPar(round, score)
                    Text(GolfStats.localizedToParWords(delta, locale: locale)).font(.title3)
                        .foregroundStyle(palette.theme.isMajor ? palette.scoreInk(delta) : palette.ink)
                }
                Text("\(player.tee) · Thru \(GolfStats.thru(round, score))/\(round.holeCount)")
                    .font(.caption).foregroundStyle(palette.graphite)
            }
            .accessibilityElement(children: .combine)
            LazyVGrid(columns: Array(repeating: GridItem(.flexible()), count: 3), spacing: 16) {
                GolfMetric(GolfField.out100.displayName, "\(GolfStats.longTotal(round, score))")
                GolfMetric("In 100", "\(GolfStats.in100Total(round, score))")
                GolfMetric("Putts", "\(GolfStats.puttsTotal(round, score))")
                GolfMetric("FIR", ratio(GolfStats.fairwaysHit(round, score), GolfStats.fairwaysAnswered(round, score)))
                GolfMetric("GIR", ratio(GolfStats.greensInRegulation(round, score), GolfStats.greensEligible(round, score)))
                GolfMetric("Penalties", "\(GolfStats.penaltyTotal(round, score))")
            }
        }
    }

    private func ratio(_ made: Int, _ attempts: Int) -> String {
        attempts == 0 ? "—" : "\(made)/\(attempts)"
    }
}

struct HoleReviewView: View {
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    let round: GolfRound
    let playerSlot: Int
    @Environment(\.dismiss) private var dismiss
    @ScaledMetric(relativeTo: .body) private var markSide: CGFloat = 36

    var body: some View {
        let player = round.players[playerSlot]
        let score = player.score
        List(0..<round.holeCount, id: \.self) { h in
            let par = round.par[h]
            let entered = score.isEntered(hole: h)
            HStack(spacing: 12) {
                VStack(alignment: .leading, spacing: 2) {
                    let number = round.courseHoleNumber(for: h)
                    (par > 0 ? Text("Hole \(number) · Par \(par)") : Text("Hole \(number)"))
                        .font(.club(.headline))
                    Group {
                        if entered {
                            Text("Putts \(score.putts[h]) · In 100 \(score.in100[h]) · To Score Zone \(score.out100[h])")
                            let detail = notes(score, hole: h, par: par)
                            if !detail.isEmpty { Text(detail) }
                        } else {
                            Text("Not played")
                        }
                    }
                    .font(.footnote)
                    .foregroundStyle(palette.graphite)
                }
                Spacer()
                if entered {
                    ScoreMark(gross: GolfStats.holeScore(round, score, hole: h), par: par, side: markSide)
                } else {
                    Text("·").foregroundStyle(palette.graphite).frame(width: markSide)
                        .accessibilityHidden(true)
                }
            }
            .listRowBackground(palette.stock)
        }
        .foregroundStyle(palette.ink)
        .clubList(palette)
        .navigationTitle("Hole by Hole · \(player.name)")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar { Button("Done") { dismiss() } }
    }

    private func notes(_ score: GolfPlayerScore, hole: Int, par: Int) -> String {
        var notes: [String] = []
        switch score.fairways[hole] {
        case .hit: notes.append(String(localized: "Fairway hit", locale: locale))
        case .missed: notes.append(String(localized: "Fairway missed", locale: locale))
        case GolfFairwayState.none: break
        }
        if (3...5).contains(par) {
            notes.append(ClubL10n.text(GolfStats.greenInRegulation(round, score, hole: hole) ? "GIR" : "GIR missed", locale: locale))
        }
        for (kind, count) in [(GolfPenaltyKind.hazard, score.hazards(hole: hole)), (.ob, score.obs(hole: hole))] where count > 0 {
            let tag = ClubL10n.text(kind.shortTag, locale: locale)
            notes.append(count == 1 ? tag : "\(tag) ×\(count)")
        }
        if hole < score.bunkers.count && score.bunkers[hole] { notes.append(String(localized: "Bunker", locale: locale)) }
        return notes.joined(separator: " · ")
    }
}
