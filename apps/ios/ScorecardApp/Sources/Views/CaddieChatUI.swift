import SwiftUI
import ScorecardCore

struct CaddieReviewHeader: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.locale) private var locale
    let entry: ArchivedRoundEntry
    let slot: Int

    var body: some View {
        ClubPanel(spacing: 5) {
            let player = entry.round.players[slot]
            Group {
                if GolferSelectionPolicy.uniqueSlot(in: entry.round, golfer: player.name) == nil {
                    Text("\(player.name) · \(player.tee) · Player \(slot + 1)")
                } else {
                    Text(verbatim: player.name)
                }
            }.font(palette.displayFont(.headline)).accessibilityAddTraits(.isHeader)
            let score = player.score
            Text("\(GolfStats.score(entry.round, score)) gross · \(GolfStats.thru(entry.round, score))/\(entry.round.holeCount) holes scored")
                .font(palette.displayFont(.title2).monospacedDigit())
            Text("\(entry.round.courseName) · \(entry.round.displayDate(locale: locale))")
                .font(.subheadline.monospacedDigit()).foregroundStyle(palette.saddle)
        }
        .foregroundStyle(palette.ink)
    }
}

extension ParChat.Turn {
    func label(reviewCourse: String?, locale: Locale) -> String {
        if question == CaddieRoundReview.instruction, let reviewCourse {
            return String(localized: "Review my round at \(reviewCourse)", locale: locale)
        }
        return displayQuestion ?? question
    }
}

struct CaddieUserBubble: View {
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    let turn: ParChat.Turn
    let reviewCourse: String?

    var body: some View {
        VStack(alignment: .trailing, spacing: 5) {
            if let hole = turn.hole {
                Text("Hole \(hole)").font(.caption).foregroundStyle(palette.graphite)
            }
            Text(verbatim: turn.label(reviewCourse: reviewCourse, locale: locale))
                .textSelection(.enabled)
                .padding(.horizontal, 16).padding(.vertical, 12)
                .foregroundStyle(palette.ink)
                .background(palette.wash, in: RoundedRectangle(cornerRadius: 22))
        }
        .padding(.leading, 34)
        .frame(maxWidth: .infinity, alignment: .trailing)
    }
}

struct CaddieReviewSharing: View {
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    let destination: String?
    let comparisons: Bool
    let memory: Bool

    var body: some View {
        let on = String(localized: "On", locale: locale)
        let off = String(localized: "Off", locale: locale)
        let endpoint = destination ?? String(localized: "Not connected", locale: locale)
        VStack(alignment: .leading, spacing: 3) {
            Text("OpenClaw: \(endpoint)").fontWeight(.medium)
            Text("Selected card stats, your question and eligible online messages")
                .foregroundStyle(palette.graphite)
            Text("Comparisons: \(comparisons ? on : off) · Memory: \(memory ? on : off)")
                .fontWeight(.semibold)
        }
        .font(.caption).foregroundStyle(palette.ink)
        .fixedSize(horizontal: false, vertical: true)
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}

struct CaddieLocalComparison: View {
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    let evidence: CaddieRoundComparison

    var body: some View {
        DisclosureGroup("Local comparison") {
            Text("\(evidence.baselineCards) earlier complete cards · \(evidence.scheduledHoles) holes")
            if let gross = evidence.metrics.first(where: { $0.kind == .gross }),
               let selected = gross.selected, let baseline = gross.baseline {
                let current = selected.formatted(.number.locale(locale).precision(.fractionLength(2)))
                let earlier = baseline.formatted(.number.locale(locale).precision(.fractionLength(2)))
                Text("Gross per scored hole: \(current) (n=\(gross.selectedCount)) · Earlier \(earlier) (n=\(gross.baselineCount))")
                    .monospacedDigit()
            }
            if evidence.scoredHoles < evidence.scheduledHoles {
                Text("Partial card: compare rates only, not a projected round total.").foregroundStyle(palette.saddle)
            }
            if !evidence.hasReliableDate {
                Text("This card has no reliable past date. Comparisons are unavailable.")
            } else if evidence.baselineCards == 0 {
                Text("No earlier complete cards of this length for this golfer.")
            } else if evidence.isSmallSample {
                Text("Fewer than five earlier cards: limited evidence, not a reliable trend.").foregroundStyle(palette.saddle)
            }
        }
        .font(.subheadline).foregroundStyle(palette.graphite)
        .disclosureGroupStyle(CaddieDisclosureStyle())
    }
}

struct CaddieRoundComparisonPanel: View {
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    let evidence: CaddieRoundComparison
    @Binding var consent: Bool
    var destination: String?
    @State var expanded = false
    var showsSummary = true

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            if showsSummary {
                CaddieLocalComparison(evidence: evidence)
                CaddieDestination(endpoint: destination)
            }
            CaddieToggle(title: "Share these comparisons with Caddie", isOn: $consent)
                .disabled(evidence.baselineCards == 0 || destination == nil)
                .font(.body)
            Text("Off by default. Only these anonymous aggregates are added when you send or retry. Consent lasts for this card, visit and destination; memory has its own switch. No names, exact dates, other golfers or raw cards.")
                .font(.footnote).foregroundStyle(palette.graphite)
            DisclosureGroup("Earlier comparable rounds", isExpanded: $expanded) {
                details
            }
        }
        .font(.subheadline).foregroundStyle(palette.ink).tint(palette.accent)
        .disclosureGroupStyle(CaddieDisclosureStyle())
        .padding(14).golfSurface(palette, textured: true)
    }

    private var details: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Only earlier complete cards of the same length for this golfer. Same-day, later, undated and partial cards are excluded. No course or tee adjustment.")
            Text("Per-hole rates, not full-round totals. Zero or invalid putts and unanswered fairways are excluded from putts/GIR and FIR.")
            ForEach(evidence.metrics) { metric in
                Divider()
                VStack(alignment: .leading, spacing: 4) {
                    Text(label(metric.kind)).fontWeight(.semibold).foregroundStyle(palette.ink)
                    Text("This card \(number(metric.selected)) (n=\(metric.selectedCount)) · Earlier \(number(metric.baseline)) (n=\(metric.baselineCount)) · Δ \(number(metric.delta, signed: true))")
                        .monospacedDigit()
                }
                .accessibilityElement(children: .combine)
            }
        }
        .foregroundStyle(palette.graphite)
    }

    private func label(_ kind: CaddieRoundComparison.Metric.Kind) -> LocalizedStringKey {
        switch kind {
        case .gross: "Gross / scored hole"
        case .putts: "Putts / valid putting hole"
        case .penalties: "Penalty strokes / scored hole"
        case .fir: "FIR · fraction of answered holes"
        case .gir: "GIR · fraction of evaluable holes"
        }
    }

    private func number(_ number: Double?, signed: Bool = false) -> String {
        guard let number else { return String(localized: "Unavailable", locale: locale) }
        return number.formatted(.number.locale(locale).precision(.fractionLength(2))
            .sign(strategy: signed ? .always() : .automatic))
    }
}

struct CaddieChatGlass: ViewModifier {
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency
    let background: Color

    @ViewBuilder func body(content: Content) -> some View {
        if reduceTransparency {
            content.background(background, in: RoundedRectangle(cornerRadius: 28))
        } else if #available(iOS 26, macOS 26, *) {
            content.glassEffect(.regular, in: RoundedRectangle(cornerRadius: 28))
        } else {
            content.background(.regularMaterial, in: RoundedRectangle(cornerRadius: 28))
        }
    }
}

struct CaddieChatWelcome: View {
    let portrait: Image
    let name: String
    let accent: Color

    var body: some View {
        VStack(spacing: 18) {
            portrait.resizable().scaledToFit().frame(width: 76, height: 76)
                .clipShape(Circle()).accessibilityHidden(true)
            Text("Let’s talk golf.")
                .font(.system(.largeTitle, design: .serif, weight: .semibold))
                .multilineTextAlignment(.center).accessibilityAddTraits(.isHeader)
            Text("A clearer next shot. A better next round.")
                .font(.subheadline).foregroundStyle(.secondary).multilineTextAlignment(.center)
            Text(verbatim: name).font(.caption.weight(.semibold)).foregroundStyle(accent)
        }
        .frame(maxWidth: .infinity)
        .padding(.horizontal, 12).padding(.vertical, 40)
    }
}

struct CaddieWaitingDot: View {
    let ink: Color
    let phase: Double

    var body: some View {
        let pulse = (1 - cos(phase * 2 * .pi)) / 2
        Circle().fill(ink)
            .frame(width: 10, height: 10)
            .scaleEffect(0.7 + 0.3 * pulse)
            .opacity(0.55 + 0.45 * pulse)
    }
}

struct CaddieWaitingIndicator: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.scenePhase) private var scene
    @State private var visible = false
    let ink: Color

    var body: some View {
        Text(verbatim: " ").hidden()
            .overlay(alignment: .leading) {
                TimelineView(.animation(minimumInterval: 1.0 / 30,
                                        paused: reduceMotion || scene != .active || !visible)) { timeline in
                    let phase = timeline.date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy: 1.6) / 1.6
                    CaddieWaitingDot(ink: ink, phase: reduceMotion ? 0.5 : phase)
                }
                .frame(width: 14, height: 10, alignment: .leading)
            }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Waiting for Caddie’s reply")
        .onGeometryChange(for: Bool.self) { proxy in
            guard let viewport = proxy.bounds(of: .scrollView) else { return false }
            return viewport.intersects(CGRect(origin: .zero, size: proxy.size))
        } action: { visible = $0 }
        .onDisappear { visible = false }
    }
}

struct CaddieComposerBar: View {
    @Binding var text: String
    let focused: FocusState<Bool>.Binding
    let waiting: Bool
    let background: Color
    let rule: Color
    let dictate: () -> Void
    let send: () -> Void
    let cancel: () -> Void

    var body: some View {
        HStack(alignment: .bottom, spacing: 4) {
            TextField("Ask Caddie", text: $text, axis: .vertical)
                .textFieldStyle(.plain)
                .focused(focused).lineLimit(1...5).padding(.leading, 14).padding(.vertical, 11)
            Button(action: dictate) {
                Image(systemName: "mic.fill").font(.title3).frame(width: 44, height: 44)
            }
            .disabled(waiting)
            .accessibilityLabel("Dictate question")
            .accessibilityHint("Stop to review before sending")
            if waiting {
                Button(action: cancel) {
                    Image(systemName: "stop.circle.fill").font(.title).frame(width: 44, height: 44)
                }.accessibilityLabel("Cancel reply")
            } else {
                Button(action: send) {
                    Image(systemName: "arrow.up.circle.fill").font(.title).frame(width: 44, height: 44)
                }
                .disabled(text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ||
                          text.trimmingCharacters(in: .whitespacesAndNewlines).unicodeScalars.count > 2000)
                .accessibilityLabel("Send question")
            }
        }
        .padding(5)
        .modifier(CaddieChatGlass(background: background))
        .overlay { RoundedRectangle(cornerRadius: 28).strokeBorder(rule.opacity(0.5)) }
    }
}

private struct MemoryDraftGuard: ViewModifier {
    @Environment(\.dismiss) private var dismiss
    let changed: Bool
    var pushed = false
    var done = false
    @State private var confirming = false

    func body(content: Content) -> some View {
        content
            .interactiveDismissDisabled(changed)
            #if os(iOS)
            .navigationBarBackButtonHidden(pushed && changed)
            .preference(key: ClubTabsHidden.self, value: pushed && changed)
            #endif
            .toolbar {
                if !pushed || changed {
                    ToolbarItem(placement: done ? .confirmationAction : .cancellationAction) {
                        Button(done ? "Done" : "Cancel") {
                            if changed { confirming = true } else { dismiss() }
                        }
                    }
                }
            }
            .confirmationDialog("Discard unsaved changes?", isPresented: $confirming, titleVisibility: .visible) {
                Button("Discard changes", role: .destructive) { dismiss() }
                Button("Keep editing", role: .cancel) {}
            }
    }
}

struct CaddieMemoryReview: View {
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    let golfer: String
    let memory: CaddieMemory
    let summary: String
    let destination: String?
    var sharingAvailable = true
    var showsBag = true
    var showsProfile = true
    var swing: SwingMemorySection?
    var performanceRoundCount: Int? = nil
    var performancePreview = ""
    @Binding var onlinePerformance: Bool
    @Binding var onlineSummary: Bool
    let clear: () throws -> Void
    let saveClub: (CaddieMemory.Club) throws -> Void
    let saveFact: (String, String) throws -> Void
    let forget: (String) throws -> Void
    @State private var confirming = false
    private enum Editor: Identifiable {
        case club(CaddieMemory.Club?)
        case fact(CaddieMemory.Fact?)

        var id: String {
            switch self {
            case .club(let value): "club:" + (value?.id ?? "new")
            case .fact(let value): "fact:" + (value?.id ?? "new")
            }
        }
    }
    @State private var editor: Editor?
    @State private var failed = false
    @State private var addingClub = ""
    @State private var showingEntry: Bool?
    @State private var quickCarry = ""
    @State private var bagUnit = CaddieMemory.Unit.yards
    @State private var quickMiss = ""
    @State private var quickConfidence = ""
    @State private var detailsExpanded = false
    @State private var forgetting: String?
    @State private var pendingChange: (() -> Void)?
    @FocusState private var enteringCarry: Bool

    private var availableClubs: [String] { memory.unsavedClubNames }
    private var hasDraft: Bool { !quickCarry.isEmpty || !quickMiss.isEmpty || !quickConfidence.isEmpty }
    private var selectedClub: String {
        availableClubs.contains(addingClub) ? addingClub : availableClubs.first ?? ""
    }
    private var quickEntry: CaddieMemory.Club? {
        guard availableClubs.contains(addingClub), let carry = Int(quickCarry) else { return nil }
        return CaddieMemory.Club(name: addingClub, carry: carry, unit: bagUnit,
                                 miss: quickMiss.isEmpty ? nil : quickMiss,
                                 confidence: quickConfidence.isEmpty ? nil : quickConfidence)
    }

    private var bagCard: some View {
        ClubCard(title: "My bag · \(memory.clubs.count) clubs") {
            if availableClubs.isEmpty {
                Text("All clubs have saved carries. Edit a club below.")
            } else {
                DisclosureGroup("Add club", isExpanded: Binding(
                    get: { showingEntry ?? memory.clubs.isEmpty },
                    set: { showingEntry = $0; if !$0 { enteringCarry = false } }
                )) { quickEditor }
            }
            ForEach(memory.clubs) { clubRow($0) }
        }
    }

    private var profileCard: some View {
        let facts = memory.profileFacts
        return ClubCard(title: "Target & profile") {
            CaddieAction(title: "Add golf fact", symbol: "plus") { editor = .fact(nil) }
            if facts.isEmpty {
                Text("No golf facts remembered yet.").foregroundStyle(palette.graphite)
            } else {
                ForEach(facts) { factRow($0) }
            }
        }
    }

    private var privacyPanel: some View {
        ClubPanel {
            DisclosureGroup("Memory & privacy") {
                Text("Hound and Whippet share memory for this golfer. Each golfer, including Guest, has a separate profile.")
                if !sharingAvailable {
                    Text("Sharing is controlled in Ask Caddie for the selected golfer and this visit.")
                }
                Text("Conversation-derived facts are not confirmed. Editing and saving confirms a value; manual values take priority over chat learning.")
                Text("Deleting a chat removes its learned contributions, but keeps manual edits. Forget blocks that fact from chat learning, including old and future messages, until you add it manually. Clear removes all bag and profile values and keeps chats and scorecards. New statements can be learned; old messages and individually forgotten facts stay blocked.")
                if swing != nil {
                    Text("Clear also forgets this golfer’s swing cues. Original notes stay in Swing Thoughts.")
                }
                CaddieAction(title: "Clear this golfer’s memory", symbol: "trash", destructive: true) { confirming = true }
                    .disabled(memory.facts.isEmpty && memory.swing.cues.isEmpty)
            }.font(.subheadline).foregroundStyle(palette.graphite)
        }
    }

    private var reviewTitle: LocalizedStringKey {
        if showsBag && showsProfile { return "Golf Memory" }
        return showsBag ? "Golf bag" : "Target & profile"
    }

    private var reviewPage: some View {
        CaddiePage {
            Text(verbatim: golfer).font(palette.displayFont(.title2)).accessibilityAddTraits(.isHeader)
            if sharingAvailable { sharing }
            if showsBag && showsProfile { swing }
            if showsBag { bagCard }
            if showsProfile { profileCard }
            privacyPanel
        }
        .navigationTitle(reviewTitle)
        .modifier(MemoryDraftGuard(changed: hasDraft, pushed: !sharingAvailable, done: sharingAvailable))
        .onChange(of: availableClubs, initial: true) { _, names in
            if addingClub.isEmpty, !memory.clubs.isEmpty, memory.clubs.allSatisfy({ $0.unit == .metres }) {
                bagUnit = .metres
            }
            if !names.contains(addingClub) { addingClub = names.first ?? "" }
        }
        .onChange(of: bagUnit) { quickCarry = "" }
        .onChange(of: addingClub) {
            quickCarry = ""
            quickMiss = ""
            quickConfidence = ""
            detailsExpanded = false
        }
        .toolbar {
            #if os(iOS)
            ToolbarItemGroup(placement: .keyboard) {
                Button(action: saveNextClub) {
                    Text(availableClubs.count == 1 ? "Save" : "Save & add next")
                }.disabled(quickEntry == nil)
                Spacer()
                Button("Done") { enteringCarry = false }
            }
            #endif
        }
    }

    var body: some View {
        let discarding = Binding<Bool>(
            get: { pendingChange != nil }, set: { if !$0 { pendingChange = nil } }
        )
        let forgettingValue = Binding<Bool>(
            get: { forgetting != nil }, set: { if !$0 { forgetting = nil } }
        )
        reviewPage
            .confirmationDialog("Discard pending entry?", isPresented: discarding,
                                titleVisibility: .visible, presenting: pendingChange) { change in
                Button("Discard changes", role: .destructive, action: change)
                Button("Keep editing", role: .cancel) {}
            }
            .confirmationDialog("Forget this golf value?", isPresented: forgettingValue,
                                titleVisibility: .visible, presenting: forgetting) { key in
                Button("Forget", role: .destructive) { forgetValue(key) }
                Button("Cancel", role: .cancel) {}
            }
            .confirmationDialog("Clear this golfer’s memory?", isPresented: $confirming, titleVisibility: .visible) {
                Button("Clear Memory", role: .destructive) {
                    do { try clear() } catch { failed = true }
                }
                Button("Cancel", role: .cancel) {}
            } message: {
                if swing != nil {
                    Text("Forget this golfer’s bag, profile and swing cues? Notes, chats and scorecards stay on this device.")
                } else {
                    Text("Only this golfer’s remembered golf facts will be forgotten. Saved conversations stay on this device.")
                }
            }
            .sheet(item: $editor) { item in
                NavigationStack {
                    switch item {
                    case .club(let club): CaddieClubEditor(club: club, existingClubs: Set(memory.bag.keys), save: saveClub)
                    case .fact(let fact): CaddieFactEditor(fact: fact, save: saveFact)
                    }
                }
            }
            .alert("Couldn’t update golf memory", isPresented: $failed) { Button("OK", role: .cancel) {} }
    }

    @ViewBuilder private var quickEditor: some View {
        CaddieChoice(title: "Distance unit", selection: Binding(get: { bagUnit }, set: { unit in
            guard unit != bagUnit else { return }
            if quickCarry.isEmpty { bagUnit = unit } else { pendingChange = { bagUnit = unit } }
        })) {
            Text(LocalizedStringKey(bagUnit.rawValue))
        } choices: {
            Text("yards").tag(CaddieMemory.Unit.yards)
            Text("metres").tag(CaddieMemory.Unit.metres)
        }
        Divider()
        CaddieChoice(title: "Club", selection: Binding(get: { selectedClub }, set: { club in
            guard club != selectedClub else { return }
            if hasDraft { pendingChange = { addingClub = club } } else { addingClub = club }
        })) {
            CaddieClubLabel(name: selectedClub)
        } choices: {
            ForEach(CaddieMemory.clubNames, id: \.self) { name in
                CaddieClubLabel(name: name).tag(name).disabled(memory.bag[name] != nil)
            }
        }
        CaddieField(title: "Usual carry (20–400)") {
            TextField("Carry", text: $quickCarry)
                .monospacedDigit().focused($enteringCarry)
                .submitLabel(.next).onSubmit(saveNextClub)
                #if os(iOS)
                .keyboardType(.numberPad)
                #endif
        }
        .accessibilityHint(Text("\(CaddieClubLabel(name: selectedClub).title) · \(Text(LocalizedStringKey(bagUnit.rawValue)))"))
        DisclosureGroup("Details", isExpanded: $detailsExpanded) {
            CaddieClubDetails(miss: $quickMiss, confidence: $quickConfidence)
            Text("Unit applies to new entries only. Saved clubs keep their original values and units.")
                .font(.footnote).foregroundStyle(palette.graphite)
        }
        .disclosureGroupStyle(CaddieDisclosureStyle())
        Button(action: saveNextClub) {
            Text(availableClubs.count == 1 ? "Save" : "Save & add next")
                .frame(maxWidth: .infinity, minHeight: GolfSpace.target)
        }
        .buttonStyle(.borderedProminent).tint(palette.accent).disabled(quickEntry == nil)
    }

    @ViewBuilder private var sharing: some View {
        CaddieSection(title: "Optional online summary") {
            if let destination {
                CaddieDestination(endpoint: destination)
                CaddieToggle(title: "Share golf summary online", isOn: $onlineSummary)
                Text("Includes saved carries and profile facts, not names or transcripts.")
                    .font(.subheadline)
                Text("Off by default. For this golfer and this destination only, during this chat visit. Changing golfer or destination turns sharing off.")
                    .font(.subheadline).foregroundStyle(palette.graphite)
                DisclosureGroup("Preview online summary") {
                    Text(verbatim: summary.isEmpty ? "—" : summary)
                        .font(.footnote.monospaced()).textSelection(.enabled)
                    Text("When enabled, only previewed golf values are added as memory: club carries and units, optional miss and confidence, profile facts and confirmation source, up to 600 characters. No names, golfer IDs or transcripts are added as memory. Your question, recent online messages and selected scorecard context still go to your bridge. Performance stats have a separate switch.")
                        .font(.subheadline).foregroundStyle(palette.graphite)
                }
            } else {
                Text("Memory stays on this device. Configure an online service to choose whether to share a summary.")
            }
        }
        if let count = performanceRoundCount {
            CaddieSection(title: "Saved-round performance") {
                Text("Scored saved rounds: \(count)").font(palette.displayFont(.headline).monospacedDigit())
                if count > 0 {
                    if destination != nil {
                        CaddieToggle(title: "Share performance stats online", isOn: $onlinePerformance)
                    }
                    Text("Off by default and separate from personal golf memory. For this golfer and destination during this visit only. Relevant anonymous stats vary with your question; the preview is representative. No raw scorecards or transcripts are added as performance stats.")
                        .font(.subheadline).foregroundStyle(palette.graphite)
                    Text("This permission also covers relevant anonymous course and hole aggregates. Venue labels stay on this device; differing tees and layouts are not treated as one comparable score.")
                        .font(.footnote).foregroundStyle(palette.graphite)
                    DisclosureGroup("Preview representative stats") {
                        Text(verbatim: performancePreview.split(whereSeparator: \.isNewline).prefix(4).joined(separator: "\n"))
                            .font(.subheadline.monospacedDigit()).textSelection(.enabled)
                        Text("Edit or delete saved rounds to update performance stats. Clearing golf memory keeps your scorecards.")
                            .font(.footnote).foregroundStyle(palette.graphite)
                    }
                } else {
                    Text("No scored saved rounds for this golfer.").foregroundStyle(palette.graphite)
                }
            }
        }
    }

    private func clubRow(_ club: CaddieMemory.Club) -> some View {
        let unit = String(localized: club.unit == .yards ? "yards" : "metres", locale: locale)
        return memoryRow(title: CaddieClubLabel(name: club.name).title,
                  value: Text("\(club.carry) \(unit) carry"), source: club.source,
                  edit: .club(club), key: "club:" + club.name) {
            if let miss = club.miss { Text("Typical miss: \(Text(LocalizedStringKey(miss)))") }
            if let confidence = club.confidence {
                Text("Confidence: \(Text(LocalizedStringKey(confidence)))")
            }
        }
    }

    private func factRow(_ fact: CaddieMemory.Fact) -> some View {
        let titleKey = fact.id == "goal" ? "Target" : fact.id
        let title = Text(LocalizedStringKey(titleKey))
        let value = Text(LocalizedStringKey(fact.value))
        return memoryRow(title: title, value: value, source: fact.source,
                         edit: .fact(fact), key: fact.id) { EmptyView() }
    }

    @ViewBuilder private func memoryRow<Detail: View>(
        title: Text, value: Text, source: CaddieMemory.Source, edit: Editor, key: String,
        @ViewBuilder detail: @escaping () -> Detail
    ) -> some View {
        Divider()
        DisclosureGroup {
            detail().font(.subheadline)
            if source == .confirmed { Text("User-confirmed").font(.footnote).foregroundStyle(palette.graphite) }
            HStack(spacing: 16) {
                Button { editor = edit } label: {
                    Text("Edit").frame(minWidth: GolfSpace.target, minHeight: GolfSpace.target)
                }.foregroundStyle(palette.accent).accessibilityLabel(Text("Edit: \(title)"))
                Spacer(minLength: 0)
                Button(role: .destructive) { forgetting = key } label: {
                    Text("Forget").foregroundStyle(palette.claret)
                        .frame(minWidth: GolfSpace.target, minHeight: GolfSpace.target)
                }.accessibilityLabel(Text("Forget: \(title)"))
            }.buttonStyle(.plain)
        } label: {
            VStack(alignment: .leading, spacing: 3) {
                let carry = value.font(.subheadline.monospacedDigit()).foregroundStyle(palette.graphite)
                ViewThatFits(in: .horizontal) {
                    HStack { title.fixedSize(); Spacer(); carry.fixedSize() }
                    VStack(alignment: .leading, spacing: 2) { title; carry }
                }
                if source != .confirmed {
                    Text("From conversation · not confirmed").font(.footnote).foregroundStyle(palette.saddle)
                }
            }.padding(.vertical, 6)
        }
    }

    private func forgetValue(_ key: String) {
        do { try forget(key) } catch { failed = true }
    }

    private func saveNextClub() {
        guard let entry = quickEntry else { return }
        do {
            try saveClub(entry)
            showingEntry = true
            addingClub = memory.nextUnsavedClub(after: entry.name) ?? ""
            quickCarry = ""
            enteringCarry = !addingClub.isEmpty
        } catch { failed = true }
    }
}

private struct CaddieClubDetails: View {
    @Binding var miss: String
    @Binding var confidence: String

    var body: some View {
        CaddieChoice(title: "Typical miss (optional)", selection: $miss) {
            Text(LocalizedStringKey(miss.isEmpty ? "Not set" : miss))
        } choices: {
            Text("Not set").tag("")
            ForEach(CaddieMemory.misses, id: \.self) { Text(LocalizedStringKey($0)).tag($0) }
        }
        Divider()
        CaddieChoice(title: "Confidence (optional)", selection: $confidence) {
            Text(LocalizedStringKey(confidence.isEmpty ? "Not set" : confidence))
        } choices: {
            Text("Not set").tag("")
            ForEach(CaddieMemory.confidences, id: \.self) { Text(LocalizedStringKey($0)).tag($0) }
        }
    }
}

struct CaddieClubEditor: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.clubPalette) private var palette
    let club: CaddieMemory.Club?
    let save: (CaddieMemory.Club) throws -> Void
    let existingClubs: Set<String>
    @State private var name = "driver"
    @State private var carry = ""
    @State private var unit = CaddieMemory.Unit.yards
    @State private var miss = ""
    @State private var confidence = ""
    @State private var failed = false
    @FocusState private var enteringCarry: Bool

    init(club: CaddieMemory.Club?, existingClubs: Set<String> = [],
         save: @escaping (CaddieMemory.Club) throws -> Void) {
        self.club = club
        self.save = save
        self.existingClubs = existingClubs
        _name = State(initialValue: club?.name ?? CaddieMemory.clubNames.first { !existingClubs.contains($0) } ?? "")
        _carry = State(initialValue: club.map { String($0.carry) } ?? "")
        _unit = State(initialValue: club?.unit ?? .yards)
        _miss = State(initialValue: club?.miss ?? "")
        _confidence = State(initialValue: club?.confidence ?? "")
    }

    private var entry: CaddieMemory.Club? {
        guard let number = Int(carry), club != nil || !existingClubs.contains(name) else { return nil }
        return .init(name: name, carry: number, unit: unit, miss: miss.isEmpty ? nil : miss,
                     confidence: confidence.isEmpty ? nil : confidence)
    }

    var body: some View {
        CaddiePage {
            ClubCard(title: "Golf bag", spacing: 8) {
                if club == nil {
                    CaddieChoice(title: "Club", selection: $name) { CaddieClubLabel(name: name) } choices: {
                        ForEach(CaddieMemory.clubNames.filter { !existingClubs.contains($0) }, id: \.self) {
                            CaddieClubLabel(name: $0).tag($0)
                        }
                    }
                } else {
                    CaddieClubLabel(name: name).font(palette.displayFont(.title2)).foregroundStyle(palette.accent)
                }
                CaddieField(title: "Usual carry (20–400)") {
                    TextField("", text: $carry).monospacedDigit().focused($enteringCarry)
                        .accessibilityLabel("Usual carry (20–400)")
                        #if os(iOS)
                        .keyboardType(.numberPad)
                        #endif
                }
                CaddieChoice(title: "Distance unit", selection: $unit) {
                    Text(LocalizedStringKey(unit.rawValue))
                } choices: {
                    Text("yards").tag(CaddieMemory.Unit.yards)
                    Text("metres").tag(CaddieMemory.Unit.metres)
                }
                if let club, unit != club.unit {
                    Text("Enter a carry in the selected unit. The saved value is unchanged until you save.")
                        .font(.footnote).foregroundStyle(palette.graphite)
                }
                DisclosureGroup("Details") {
                    CaddieClubDetails(miss: $miss, confidence: $confidence)
                    Text("Saving confirms only this club’s values. Other clubs are unchanged.")
                        .font(.subheadline).foregroundStyle(palette.graphite)
                }
                .disclosureGroupStyle(CaddieDisclosureStyle())
            }
        }
        .navigationTitle(club == nil ? "Add club" : "Edit club")
        .modifier(MemoryDraftGuard(changed: carry != (club.map { String($0.carry) } ?? "") ||
            unit != (club?.unit ?? .yards) || miss != (club?.miss ?? "") || confidence != (club?.confidence ?? "")))
        .toolbar {
            ToolbarItem(placement: .confirmationAction) {
                Button("Save") {
                    guard let entry else { return }
                    do { try save(entry); dismiss() } catch { failed = true }
                }.disabled(entry == nil)
            }
            #if os(iOS)
            ToolbarItemGroup(placement: .keyboard) {
                Spacer()
                Button("Done") { enteringCarry = false }
            }
            #endif
        }
        .onChange(of: unit) {
            if let club, unit == club.unit { carry = String(club.carry) }
            else { carry = "" }
        }
        .alert("Couldn’t update golf memory", isPresented: $failed) { Button("OK", role: .cancel) {} }
    }
}

struct CaddieFactEditor: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.clubPalette) private var palette
    let fact: CaddieMemory.Fact?
    let save: (String, String) throws -> Void
    @State private var key = "goal"
    @State private var value = "break 90"
    @State private var failed = false
    init(fact: CaddieMemory.Fact?, save: @escaping (String, String) throws -> Void) {
        self.fact = fact
        self.save = save
        _key = State(initialValue: fact?.id ?? "goal")
        _value = State(initialValue: fact?.value ?? "break 90")
    }
    private var valid: Bool {
        var checked = CaddieMemory()
        return checked.setFact(key, value: value)
    }

    var body: some View {
        CaddiePage {
            ClubCard(title: "Target & profile", spacing: 8) {
                if fact == nil {
                    CaddieChoice(title: "Golf fact", selection: $key) {
                        Text(LocalizedStringKey(key == "goal" ? "Target" : key))
                    } choices: {
                        ForEach((Array(CaddieMemory.factChoices.keys) + ["handicap"]).sorted(), id: \.self) {
                            Text(LocalizedStringKey($0 == "goal" ? "Target" : $0)).tag($0)
                        }
                    }
                } else {
                    Text(LocalizedStringKey(key == "goal" ? "Target" : key))
                        .font(palette.displayFont(.title2)).foregroundStyle(palette.accent)
                }
                Divider()
                if key == "handicap" {
                    CaddieField(title: "Handicap (0–54)") {
                        TextField("", text: $value).monospacedDigit()
                            #if os(iOS)
                            .keyboardType(.decimalPad)
                            #endif
                    }
                } else {
                    CaddieChoice(title: "Value", selection: $value) { Text(LocalizedStringKey(value)) } choices: {
                        ForEach(CaddieMemory.factChoices[key] ?? [], id: \.self) {
                            Text(LocalizedStringKey($0)).tag($0)
                        }
                    }
                }
            }
            Text("Saving confirms this golf fact.").font(.subheadline).foregroundStyle(palette.graphite)
        }
        .navigationTitle(fact == nil ? "Add golf fact" : "Edit golf fact")
        .modifier(MemoryDraftGuard(changed: key != (fact?.id ?? "goal") || value != (fact?.value ?? "break 90")))
        .toolbar {
            ToolbarItem(placement: .confirmationAction) {
                Button("Save") {
                    do { try save(key, value); dismiss() } catch { failed = true }
                }.disabled(!valid)
            }
        }
        .onChange(of: key) { value = CaddieMemory.factChoices[key]?.first ?? "" }
        .alert("Couldn’t update golf memory", isPresented: $failed) { Button("OK", role: .cancel) {} }
    }

}

struct CaddieClubLabel: View {
    let name: String
    var title: Text {
        let parts = name.split(separator: "-")
        if let first = parts.first, let number = Int(first) {
            if name.hasSuffix("-degree-wedge") { return Text("\(number)° wedge") }
            if name.hasSuffix("-iron") { return Text("\(number)-iron") }
            if name.hasSuffix("-wood") { return Text("\(number)-wood") }
            return Text("\(number)-hybrid")
        }
        return Text(LocalizedStringKey(name))
    }
    var body: some View { title }
}
