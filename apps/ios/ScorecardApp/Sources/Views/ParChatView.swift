import ScorecardCore
import SwiftUI

struct ParChatView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.dismiss) private var dismiss
    @Environment(\.caddie) private var inheritedCaddie
    @AppStorage(Caddie.preferenceKey) private var defaultCaddie = Caddie.hound
    var showsClose = true
    var historyGolfer: String? = nil
    var courseHistoryName: String? = nil
    @State private var historySelection: String?
    @State private var loaded = false
    @State private var failed = false

    @ViewBuilder private var content: some View {
        if !appState.isEditingArchivedRound {
            if historyGolfer == nil, let round = appState.activeRound, appState.par == nil {
                BringParView(round: round)
            } else if loaded, historyGolfer == nil, appState.activeRound == nil, appState.needsGolferChoice {
                CaddiePage {
                    CaddieSection(title: "Choose a golfer") {
                        ForEach(appState.golferNames, id: \.self) { name in
                            Button { appState.selectGolfer(name) } label: {
                                Text(verbatim: name).frame(maxWidth: .infinity, minHeight: GolfSpace.target, alignment: .leading)
                            }
                            Divider()
                        }
                        CaddieAction(title: "Guest · separate profile", symbol: "person") { appState.selectGolfer(nil) }
                    }
                }
                .navigationTitle("Ask Caddie")
                .toolbar {
                    if showsClose {
                        ToolbarItem(placement: .cancellationAction) { Button("Close") { dismiss() } }
                    }
                }
            } else if loaded {
                chat
            } else {
                ProgressView().onAppear {
                    do { try appState.chats.load() } catch { failed = true }
                    try? appState.coaching.load()
                    historySelection = historyGolfer
                    loaded = true
                }
            }
        }
    }

    var body: some View {
        content.alert("Couldn’t load saved chats", isPresented: $failed) {
            Button("OK", role: .cancel) {}
        } message: {
            Text("Your rounds are unaffected. Try opening Ask Caddie again.")
        }
        .preference(key: ClubTabsHidden.self, value: true)
        .toolbar(.hidden, for: .tabBar)
        .environment(\.caddie, historyGolfer == nil ? inheritedCaddie : defaultCaddie)
    }

    @ViewBuilder private var chat: some View {
        let round = historyGolfer == nil ? appState.activeRound : nil
        if let round {
            if let slot = appState.par?.options.slot, round.enabledPlayerSlots.contains(slot) {
                conversation(round: round, slot: slot)
            } else {
                ContentUnavailableView("Choose a golfer", systemImage: "person.crop.circle.badge.questionmark")
            }
        } else {
            conversation(round: nil, slot: 0)
        }
    }

    private func conversation(round: GolfRound?, slot: Int) -> some View {
        let selection = historyGolfer == nil
            ? Binding(get: { appState.selectedGolfer }, set: { appState.selectGolfer($0) }) : $historySelection
        let golfer = round?.players[slot].name ?? selection.wrappedValue
        let history = appState.playerGroups.first { $0.name == golfer }
        let scope = ParChat.Scope(golfer: golfer, roundID: round == nil ? nil : appState.par?.id,
                                  course: round?.courseName ?? courseHistoryName,
                                  hole: round.map { $0.courseHoleNumber(for: $0.currentHole) }, holePar: round?.currentPar)
        return ParConversation(round: round, slot: slot, history: history, scope: scope, selected: selection,
                               showsClose: showsClose, historyCourseName: courseHistoryName,
                               followsSharedGolfer: historyGolfer == nil)
            .id(scope)
            .id(golfer.map { Data($0.utf8) })
            .navigationBarTitleDisplayMode(.inline)
    }
}

struct CaddieRoundReviewView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.clubPalette) private var palette
    @Environment(\.dismiss) private var dismiss
    let requestedEntry: ArchivedRoundEntry
    let showsClose: Bool
    @State private var slot: Int?
    @State private var caddie: Caddie
    @State private var loaded = false
    @State private var failed = false
    @State private var openedReviews: Set<String> = []

    init(entry: ArchivedRoundEntry, playerSlot: Int? = nil, caddie: Caddie = .preferred(), showsClose: Bool = false) {
        self.requestedEntry = entry
        self.showsClose = showsClose
        _slot = State(initialValue: playerSlot)
        _caddie = State(initialValue: caddie)
    }

    private var entry: ArchivedRoundEntry? {
        appState.archivedRounds.first { $0.filename == requestedEntry.filename }
    }

    private var slots: [Int] {
        guard let entry else { return [] }
        return entry.round.enabledPlayerSlots.filter { CaddieRoundReview(round: entry.round, slot: $0) != nil }
    }

    var body: some View {
        VStack(spacing: 0) {
            if loaded, let entry, !slots.isEmpty, slot == nil {
                Picker("Golfer", selection: $slot) {
                    Text("Choose a golfer").tag(Int?.none)
                    ForEach(slots, id: \.self) { index in
                        Text("\(index + 1) · \(entry.round.players[index].name)").tag(Optional(index))
                    }
                }
                .pickerStyle(.menu).padding(.horizontal, 22).padding(.vertical, 8)
            }
            if loaded, let entry, let slot, slots.contains(slot),
               let review = CaddieRoundReview(round: entry.round, slot: slot) {
                let scope = ParChat.Scope(golfer: entry.round.players[slot].name,
                                          course: entry.round.courseName,
                                          reviewID: CaddieRoundReview.reviewID(for: entry, slot: slot))
                ParConversation(round: nil, slot: slot, history: nil, scope: scope,
                                selected: .constant(scope.golfer), showsClose: showsClose,
                                review: review, reviewEntry: entry, caddieSelection: $caddie,
                                reviewPlayerSelection: slots.count > 1 ? $slot : nil)
                    .id(scope)
                    .onAppear {
                        if let id = scope.reviewID, openedReviews.insert(id).inserted {
                            appState.markRoundOpened(entry, slot: slot)
                        }
                    }
            } else if loaded {
                ContentUnavailableView(slots.isEmpty ? "No scored holes to review" : "Choose a golfer",
                                       systemImage: slots.isEmpty ? "list.bullet.clipboard" : "person.crop.circle.badge.questionmark",
                                       description: Text("Review only the selected golfer’s scored holes. Nothing is sent until you ask."))
                    .toolbar {
                        if showsClose {
                            ToolbarItem(placement: .cancellationAction) { Button("Close") { dismiss() } }
                        }
                    }
            } else {
                ProgressView()
            }
        }
        .environment(\.caddie, caddie)
        .clubPage(palette)
        .navigationTitle("Review round")
        .navigationBarTitleDisplayMode(.inline)
        .preference(key: ClubTabsHidden.self, value: true)
        .toolbar(.hidden, for: .tabBar)
        .onAppear {
            guard !loaded else { return }
            do { try appState.chats.load() } catch { failed = true }
            if let slot {
                if !slots.contains(slot) { self.slot = nil }
            } else if slots.count == 1 {
                slot = slots.first
            } else if let golfer = appState.selectedGolfer, let entry {
                slot = GolferSelectionPolicy.scoredSlot(in: entry, golfer: golfer)
            }
            loaded = true
        }
        .onChange(of: slots) {
            if let slot, !slots.contains(slot) { self.slot = nil }
        }
        .alert("Couldn’t load saved chats", isPresented: $failed) { Button("OK", role: .cancel) {} }
    }
}

private extension ParChat {
    func displayTitle(locale: Locale) -> String {
        hasDefaultReviewTitle ? String(localized: "Review round", locale: locale) : title
    }
}

struct ParChatRow: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.locale) private var locale
    let chat: ParChat

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                if chat.pinned {
                    Image(systemName: "pin.fill").font(.caption).foregroundStyle(palette.saddle)
                        .accessibilityLabel("Pinned")
                }
                Text(verbatim: chat.displayTitle(locale: locale))
                    .font(.headline).foregroundStyle(palette.ink).lineLimit(2)
                Spacer(minLength: 6)
                Text(chat.updated, format: .dateTime.month(.abbreviated).day())
                    .font(.caption).layoutPriority(1)
            }
            if let course = chat.origin.course {
                Group {
                    if let hole = chat.origin.hole { Text("\(course) · Hole \(hole)") }
                    else if chat.origin.reviewID != nil { Text("Saved round · \(course)") }
                    else { Text("\(course) · Saved course history") }
                }
                .font(.caption.weight(.medium)).foregroundStyle(palette.accent)
            }
            if let last = chat.turns.last {
                Text(verbatim: last.answer.map {
                    let parsed = last.swingCitation == nil ? ParMarkdown($0) : ParMarkdown(notebook: $0)
                    return parsed.plainText.replacingOccurrences(of: "\n", with: " · ")
                }
                     ?? last.label(reviewCourse: chat.origin.reviewID == nil ? nil : chat.origin.course, locale: locale))
                    .font(.subheadline).lineLimit(1)
            }
        }
        .foregroundStyle(palette.graphite)
        .multilineTextAlignment(.leading).contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }
}

struct ParHistoryView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    @Environment(\.dismiss) private var dismiss
    let scope: ParChat.Scope
    let choose: (ParChat?) -> Void
    let changed: (UUID, ParChat?) -> Void
    @State private var query = ""
    @State private var rename: ParChat?
    @State private var title = ""
    @State private var deleting: ParChat?
    @State private var failed = false

    var body: some View {
        let matches = appState.chats.sessions(in: scope, search: query, pinsFirst: true)
        List {
            Button("New Chat", systemImage: "square.and.pencil") { choose(nil) }
                .listRowBackground(palette.stock)
            if matches.isEmpty {
                ContentUnavailableView(query.isEmpty ? "No conversations yet" : "No matches", systemImage: "bubble.left")
                    .listRowBackground(palette.paper)
            }
            ForEach(matches) { chat in
                HStack {
                    Button { choose(chat) } label: { ParChatRow(chat: chat) }.buttonStyle(.plain)
                    Menu {
                        Button(chat.pinned ? "Unpin" : "Pin", systemImage: chat.pinned ? "pin.slash" : "pin") {
                            var copy = chat
                            copy.pinned.toggle()
                            update(copy)
                        }
                        Button("Rename", systemImage: "pencil") {
                            title = chat.displayTitle(locale: locale)
                            rename = chat
                        }
                        Button("Delete", systemImage: "trash", role: .destructive) { deleting = chat }
                    } label: {
                        Image(systemName: "ellipsis").frame(width: 44, height: 44)
                    }
                    .accessibilityLabel("Actions for \(chat.displayTitle(locale: locale))")
                }
                .listRowBackground(palette.stock)
            }
        }
        .clubList(palette)
        .navigationTitle("Chat History")
        .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: "Search conversations")
        .toolbar {
            ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
        }
        .alert("Rename Chat", isPresented: Binding(get: { rename != nil }, set: { if !$0 { rename = nil } }),
               presenting: rename) { chat in
            TextField("Title", text: $title)
            Button("Cancel", role: .cancel) {}
            Button("Save") {
                var copy = chat
                copy.rename(title)
                update(copy)
            }.disabled(title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
        }
        .alert("Delete this chat?", isPresented: Binding(get: { deleting != nil }, set: { if !$0 { deleting = nil } }),
               presenting: deleting) { chat in
            Button("Cancel", role: .cancel) {}
            Button("Delete", role: .destructive) {
                do {
                    try appState.chats.remove(chat.id)
                    changed(chat.id, nil)
                } catch { failed = true }
            }
        } message: { chat in
            Text("“\(chat.displayTitle(locale: locale))” will be removed from this device. This can’t be undone.")
        }
        .alert("Couldn’t update this chat", isPresented: $failed) { Button("OK", role: .cancel) {} }
    }

    private func update(_ chat: ParChat) {
        do {
            try appState.chats.save(chat)
            changed(chat.id, chat)
        } catch { failed = true }
    }
}

// Keep historical answers out of the parser when only the streaming turn changes.
struct ParAnswer: View, Equatable {
    let source: String
    let streaming: Bool
    private let notebook: Bool

    init(source: String, streaming: Bool) {
        self.source = source
        self.streaming = streaming
        notebook = false
    }

    init(notebook source: String) {
        self.source = source
        streaming = false
        notebook = true
    }

    var body: some View {
        let answer = notebook ? ParMarkdown(notebook: source) : ParMarkdown(source, streaming: streaming)
        VStack(alignment: .leading, spacing: 0) {
            if notebook && answer.blocks.isEmpty { Text(verbatim: source) }
            ForEach(answer.blocks) { block in
                ParAnswerBlock(block: block)
                    .padding(.top, block.id == answer.blocks.first?.id ? 0 : block.depth > 0 ? 6 : 12)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .textSelection(.enabled)
    }
}

private struct ParAnswerBlock: View {
    @Environment(\.clubPalette) private var palette
    let block: ParMarkdown.Block

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 8) {
            if block.depth > 0 {
                Text(verbatim: block.marker ?? "")
                    .font(.body.weight(.semibold).monospacedDigit()).foregroundStyle(palette.accent)
                    .frame(minWidth: 16, alignment: .trailing)
                    .accessibilityHidden(block.marker == "•")
            }
            content
        }
        .padding(.leading, CGFloat(min(3, max(0, block.depth - 1))) * 18 + (block.quoted ? 13 : 0))
        .overlay(alignment: .leading) {
            if block.quoted { Capsule().fill(palette.accent).frame(width: 3) }
        }
        .tint(palette.accent)
    }

    @ViewBuilder private var content: some View {
        switch block.kind {
        case .paragraph:
            inline(block.text)
                .foregroundStyle(block.quoted ? palette.graphite : palette.ink)
        case .heading(let level):
            inline(block.text)
                .font(palette.displayFont(level == 1 ? .title2 : level == 2 ? .title3 : .headline))
                .foregroundStyle(palette.accent)
                .accessibilityHeading(level == 1 ? .h1 : level == 2 ? .h2 : .h3)
        case .code:
            Text(verbatim: String(block.text.characters).trimmingCharacters(in: .newlines))
                .font(.system(.footnote, design: .monospaced))
                .frame(maxWidth: .infinity, alignment: .leading).padding(12).golfSurface(palette)
        case .rule:
            Rectangle().fill(palette.rule).frame(height: 1).accessibilityHidden(true)
        case .table:
            table
        }
    }

    private func inline(_ source: AttributedString) -> Text {
        var styled = source
        for run in source.runs where run.inlinePresentationIntent?.contains(.code) == true {
            styled[run.range].font = .system(.callout, design: .monospaced)
            styled[run.range].backgroundColor = palette.wash
        }
        return Text(styled)
    }

    private var table: some View {
        let rows = block.rows
        return ViewThatFits(in: .horizontal) {
            Grid(alignment: .leading, horizontalSpacing: 16, verticalSpacing: 8) {
                ForEach(rows.indices, id: \.self) { row in
                    if row > 0 { Divider().gridCellUnsizedAxes(.horizontal) }
                    GridRow {
                        ForEach(rows[row].indices, id: \.self) { column in
                            inline(rows[row][column])
                                .fontWeight(row == 0 ? .semibold : .regular)
                                .foregroundStyle(row == 0 ? palette.accent : palette.ink)
                                .fixedSize()
                                .frame(maxWidth: .infinity, alignment: .leading)
                        }
                    }
                    .accessibilityElement(children: .combine)
                }
            }
            VStack(alignment: .leading, spacing: 8) {
                ForEach(rows.indices, id: \.self) { row in
                    if row > 0 || rows.count == 1 {
                        if row > 1 { Divider() }
                        ForEach(rows[row].indices, id: \.self) { column in
                            if !rows[row][column].characters.isEmpty {
                                VStack(alignment: .leading, spacing: 2) {
                                    if row > 0 && column < rows[0].count {
                                        inline(rows[0][column]).font(.caption.bold()).foregroundStyle(palette.accent)
                                    }
                                    inline(rows[row][column])
                                }
                                .accessibilityElement(children: .combine)
                            }
                        }
                    }
                }
            }
        }
        .font(.subheadline.monospacedDigit())
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(12).golfSurface(palette)
    }
}

struct ParTranscript: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.locale) private var locale
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let turns: [ParChat.Turn]
    let waiting: Bool
    var partial = ""
    var interrupted: UUID?
    var retryID: UUID?
    var retry: ((UUID) -> Void)?
    var saveCoaching: ((ParChat.Turn) -> Void)?
    var reviewCourse: String? = nil

    var body: some View {
        LazyVStack(alignment: .leading, spacing: 30) {
            ForEach(turns) { turn in
                let streaming = waiting && turn.id == turns.last?.id && !partial.isEmpty
                let awaiting = waiting && turn.id == turns.last?.id && partial.isEmpty && turn.answer == nil
                CaddieUserBubble(turn: turn, reviewCourse: reviewCourse)
                if turn.answer != nil || streaming || awaiting {
                    VStack(alignment: .leading, spacing: 9) {
                        HStack(spacing: 8) {
                            if let caddie = turn.caddie {
                                CaddiePortrait(size: 27).environment(\.caddie, caddie)
                                Text(verbatim: caddie.rawValue).font(.subheadline.weight(.semibold))
                            } else {
                                Image(systemName: "bubble.left").accessibilityHidden(true)
                                Text("Caddie").font(.subheadline.weight(.semibold))
                            }
                            if streaming {
                                Text("Replying…").font(.caption).foregroundStyle(palette.graphite)
                            } else if turn.online {
                                Text("Online").font(.caption).foregroundStyle(palette.graphite)
                            }
                        }
                        .opacity(awaiting ? 0 : 1)
                        .accessibilityHidden(awaiting)
                        if awaiting {
                            CaddieWaitingIndicator(ink: palette.ink)
                                .frame(maxWidth: .infinity, alignment: .leading)
                        } else if let citation = turn.swingCitation, let answer = turn.answer {
                            SwingReferenceLabel(citation: citation)
                            ParAnswer(notebook: answer).equatable()
                        } else {
                            ParAnswer(source: turn.answer ?? partial, streaming: streaming).equatable()
                        }
                        if !turn.recent.isEmpty { history(turn.recent) }
                        if turn.answer != nil, let saveCoaching {
                            Button("Save to coaching", systemImage: "bookmark") { saveCoaching(turn) }
                                .font(.subheadline).frame(minHeight: 44).disabled(waiting)
                        }
                    }
                    .animation(reduceMotion ? nil : .easeOut(duration: 0.15), value: awaiting)
                } else if !waiting || turn.id != turns.last?.id {
                    VStack(alignment: .leading, spacing: 10) {
                        Label(interrupted == turn.id ? "Caddie couldn’t finish the reply." : "Reply stopped",
                              systemImage: interrupted == turn.id ? "exclamationmark.circle" : "stop.circle")
                            .font(.footnote).foregroundStyle(palette.graphite)
                        if retryID == turn.id, let retry {
                            Button("Retry", systemImage: "arrow.clockwise") { retry(turn.id) }
                                .font(.subheadline.weight(.semibold))
                                .disabled(waiting)
                        }
                    }
                }
            }
        }
        .lineSpacing(5)
        .foregroundStyle(palette.ink)
    }

    private func history(_ rounds: [ParAdvice.Recent]) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Recent complete rounds").clubLabel().foregroundStyle(palette.graphite)
            ForEach(rounds.indices, id: \.self) { index in
                let item = rounds[index]
                Divider()
                LabeledContent {
                    Text("\(item.threePutts) with 3+ putts / \(item.holes) holes")
                } label: {
                    Text(ClubL10n.displayDate(GolfDateCodec.parse(item.date) ?? 0, locale: locale))
                }
            }
        }
        .font(.footnote.monospacedDigit())
        .padding(14).golfSurface(palette, textured: true)
    }
}

private struct ParConversation: View {
    @Environment(\.locale) private var locale
    @Environment(AppState.self) private var appState
    @Environment(\.dismiss) private var dismiss
    @Environment(\.clubPalette) private var palette
    @Environment(\.scenePhase) private var scene
    @Environment(\.caddie) private var caddie
    @AppStorage(Caddie.preferenceKey) private var defaultCaddie = Caddie.hound
    let round: GolfRound?
    let slot: Int
    let history: PlayerHistoryGroup?
    let scope: ParChat.Scope
    let showsClose: Bool
    let review: CaddieRoundReview?
    let reviewEntry: ArchivedRoundEntry?
    let caddieSelection: Binding<Caddie>?
    let historyCourseName: String?
    let followsSharedGolfer: Bool
    let reviewPlayerSelection: Binding<Int?>?
    @Binding var selected: String?
    @State private var conversation: ParChat?
    @State private var pending: Task<Void, Never>?
    @State private var partial = ""
    @State private var interrupted: UUID?
    @State private var followReply = true
    @Environment(\.accessibilityVoiceOverEnabled) private var voiceOver
    @State private var microphone: Task<Void, Never>?
    @State private var draft = ""
    @State private var browsing = false
    @State private var failed = false
    @State private var settings = false
    @State private var needsConnection = false
    @State private var homeSpeech = false
    @State private var reviewingMemory = false
    @State private var showingMyGame = false
    @State private var summaryConsent = false
    @State private var swingConsent: SwingCueMemory.Permission?
    @State private var consentGolfer: String?
    @State private var consentConnection: ParConnection?
    private var consentDestination: String? { consentConnection?.endpoint }
    @State private var performanceConsent = false
    @State private var performanceGolfer: String?
    @State private var confirmingPerformance = false
    @State private var performanceQuestionDestination: String?
    @State private var requestCaddie: Caddie?
    @State private var comparisonConsent = false
    @State private var coachingConsent = false
    @State private var coachingGolfer: String?
    @State private var coachingLoaded = false
    @State private var savingCoaching: CoachingPlan?
    @State private var coachingProgress: CoachingProgress?
    @State private var comparison: CaddieRoundComparison?
    @State private var snapshotRevision: UUID?
    @State private var coachingRevision: UUID?
    @State private var reviewOptions = false
    @FocusState private var typing: Bool

    init(round: GolfRound?, slot: Int, history: PlayerHistoryGroup?, scope: ParChat.Scope,
         selected: Binding<String?>, showsClose: Bool, review: CaddieRoundReview? = nil,
         reviewEntry: ArchivedRoundEntry? = nil, caddieSelection: Binding<Caddie>? = nil,
         historyCourseName: String? = nil, followsSharedGolfer: Bool = false,
         reviewPlayerSelection: Binding<Int?>? = nil) {
        self.round = round
        self.slot = slot
        self.history = history
        self.scope = scope
        self.showsClose = showsClose
        self.review = review
        self.reviewEntry = reviewEntry
        self.caddieSelection = caddieSelection
        self.historyCourseName = historyCourseName
        self.followsSharedGolfer = followsSharedGolfer
        self.reviewPlayerSelection = reviewPlayerSelection
        _selected = selected
    }

    private var speech: Bool { review == nil && round != nil ? appState.par?.options.speak ?? homeSpeech : homeSpeech }
    private var voice: ParVoice { appState.voice }
    private var selectedCourse: String? {
        historyCourseName ?? (conversation?.origin.roundID == nil ? conversation?.origin.course : nil)
    }
    private var performanceProfile: GolfPerformanceProfile? {
        review == nil ? appState.performanceProfile(for: scope.golfer) : nil
    }

    private var ambiguousGolfer: Bool {
        guard let card = round ?? reviewEntry?.round else { return false }
        guard let name = scope.golfer else { return true }
        return GolferSelectionPolicy.uniqueSlot(in: card, golfer: name) != slot
    }

    private var allowsSwingMemory: Bool { review == nil && !ambiguousGolfer }

    private func swingReference(_ text: String) -> SwingReference? {
        guard allowsSwingMemory, currentScopeIsValid else { return nil }
        return SwingReference.lookup(text, in: scope, lessons: appState.swingLessons,
                                     thoughts: appState.swingThoughts, round: round, slot: slot,
                                     language: ClubLanguage.match(locale.identifier))
    }

    private var currentSwingPermission: SwingCueMemory.Permission? {
        guard allowsSwingMemory, currentScopeIsValid else { return nil }
        return appState.swingThoughts.memory(for: scope.golfer).permission(in: scope, destination: consentDestination)
    }

    private func swingSharing(_ displayed: SwingCueMemory) -> Binding<Bool> {
        let offered = displayed.permission(in: scope, destination: consentDestination)
        return Binding(get: { swingConsent != nil && swingConsent == currentSwingPermission }, set: { enabled in
            stop()
            swingConsent = enabled && offered == currentSwingPermission ? offered : nil
        })
    }
    private func refreshEvidence() {
        snapshotRevision = appState.evidenceRevision
        if let reviewEntry {
            comparison = CaddieRoundComparison(entry: reviewEntry, slot: slot,
                                               history: appState.playerGroups.first { $0.name == scope.golfer })
        }
        refreshCoaching()
    }

    private func refreshCoaching() {
        coachingRevision = appState.coaching.revision
        coachingProgress = coachingLoaded && review == nil && !appState.coaching.plans(for: scope.golfer).isEmpty
            ? appState.coachingProgress(for: scope.golfer) : nil
    }
    private var currentReviewIsValid: Bool {
        guard let reviewEntry else { return true }
        if let reviewPlayerSelection, reviewPlayerSelection.wrappedValue != slot { return false }
        return appState.archivedRounds.contains {
            $0.filename == reviewEntry.filename &&
                CaddieRoundReview.reviewID(for: $0, slot: slot) == scope.reviewID
        }
    }

    private func saveCoaching(_ turn: ParChat.Turn) {
        stop()
        let title: String
        if let course = reviewEntry?.round.courseName, !course.isEmpty, course.count <= 48 {
            title = String(localized: "Practice after \(course)", locale: locale)
        } else if review != nil || turn.question.count > 70 {
            title = String(localized: "My practice priority", locale: locale)
        } else {
            title = ClubL10n.text(turn.question, locale: locale)
        }
        savingCoaching = CoachingPlan(title: title, recommendation: turn.answer ?? "",
                                     caddie: turn.caddie, sourceTurn: turn.id)
    }

    var body: some View {
        ScrollViewReader { scroll in
            ScrollView {
                VStack(alignment: .leading, spacing: 24) {
                    context
                    if coachingLoaded {
                        if let reviewEntry {
                            CoachingFollowUp(golfer: scope.golfer, moment: .afterRound,
                                             reviewedDay: reviewEntry.round.dateYmd,
                                             beforeReview: { stop(); revokeSharing() })
                        } else if let round {
                            if GolfStats.thru(round, round.players[slot].score) == 0 {
                                CoachingFollowUp(golfer: scope.golfer, moment: .beforeRound,
                                                 beforeReview: { stop(); revokeSharing() })
                            }
                        } else {
                            CoachingFollowUp(golfer: scope.golfer, moment: .betweenRounds,
                                             beforeReview: { stop(); revokeSharing() })
                        }
                        if let coachingProgress {
                            CoachingSharingPanel(progress: coachingProgress, destination: consentDestination,
                                consent: Binding(get: { coachingConsent }, set: {
                                    stop()
                                    coachingGolfer = scope.golfer
                                    coachingConsent = $0
                                }))
                        }
                    }
                    if let conversation {
                        ParTranscript(turns: conversation.turns, waiting: pending != nil,
                                      partial: partial, interrupted: interrupted,
                                      retryID: retryableTurn?.id, retry: retry,
                                      saveCoaching: saveCoaching, reviewCourse: reviewEntry?.round.courseName)
                    } else if review == nil {
                        welcome
                    }
                    Color.clear.frame(height: 1).id("end")
                        .onGeometryChange(for: Bool.self) { proxy in
                            guard let visible = proxy.bounds(of: .scrollView) else { return false }
                            return visible.maxY >= -12
                        } action: { atEnd in
                            if atEnd { followReply = true }
                        }
                }
                .frame(maxWidth: 680)
                .padding(.horizontal, 22).padding(.vertical, 16)
                .frame(maxWidth: .infinity)
            }
            .scrollDismissesKeyboard(.interactively)
            .simultaneousGesture(DragGesture(minimumDistance: 8).onChanged { gesture in
                if gesture.translation.height > 8 { followReply = false }
            })
            .overlay(alignment: .bottomTrailing) {
                if !followReply && conversation != nil {
                    Button {
                        followReply = true
                        scroll.scrollTo("end", anchor: .bottom)
                    } label: {
                        Image(systemName: "arrow.down").frame(width: 44, height: 44)
                            .foregroundStyle(palette.linen).background(palette.fairway, in: Circle())
                    }
                    .accessibilityLabel("Jump to latest message").padding()
                }
            }
            .onChange(of: conversation?.turns.last?.id) {
                followReply = true
                scroll.scrollTo(conversation == nil ? "start" : "end", anchor: conversation == nil ? .top : .bottom)
            }
            .onChange(of: partial) {
                if followReply && !voiceOver && !partial.isEmpty { scroll.scrollTo("end", anchor: .bottom) }
            }
            .onChange(of: conversation?.turns.last?.answer) {
                if followReply && !voiceOver && conversation != nil { scroll.scrollTo("end") }
            }
            .onChange(of: typing) { if typing && conversation != nil { scroll.scrollTo("end") } }
        }
        .clubPage(palette)
        .safeAreaInset(edge: .bottom) { composer }
        .toolbar {
            ToolbarItem(placement: .principal) {
                caddieControl
            }
            ToolbarItemGroup(placement: .topBarTrailing) {
                Button("My Game") {
                    stop()
                    revokeSharing()
                    showingMyGame = true
                }
                Menu {
                    Button("New Chat", systemImage: "square.and.pencil") { open(nil) }
                    Button("Chat History", systemImage: "clock.arrow.circlepath") {
                        stop()
                        browsing = true
                    }
                    Button("Golf Memory", systemImage: "brain") {
                        stop()
                        refreshDestination()
                        reviewingMemory = true
                    }
                    Divider()
                    Button(speech ? "Mute" : "Speak replies", systemImage: speech ? "speaker.slash" : "speaker.wave.2") {
                        if review == nil && round != nil && appState.par != nil {
                            appState.setParSpeech(!speech)
                        } else {
                            homeSpeech.toggle()
                            if !homeSpeech { voice.stopSpeaking() }
                        }
                    }
                    Button("Caddie Settings", systemImage: "gearshape") {
                        stop()
                        settings = true
                    }
                } label: {
                    Label("Caddie options", systemImage: "ellipsis.circle")
                }
                if showsClose {
                    Button("Close", systemImage: "xmark") {
                        stop()
                        dismiss()
                    }
                }
            }
        }
        .sheet(isPresented: $showingMyGame) {
            NavigationStack {
                MyGameView(golfer: ambiguousGolfer ? nil : scope.golfer, needsChoice: ambiguousGolfer)
            }
        }
        .sheet(item: $savingCoaching) { plan in
            NavigationStack { CoachingPlanEditor(golfer: scope.golfer, plan: plan) }
        }
        .sheet(isPresented: $settings) {
            NavigationStack {
                ParSettings {
                    stop()
                    revokeSharing()
                    refreshDestination()
                }
            }
        }
        .sheet(isPresented: $reviewingMemory) {
            let memory = allowsSwingMemory ? appState.golfMemory(for: scope.golfer) : appState.chats.memory(for: scope.golfer)
            NavigationStack {
                CaddieMemoryReview(
                    golfer: scope.golfer ?? String(localized: "Guest · separate profile", locale: locale),
                    memory: memory,
                    summary: memory.onlineSummary,
                    destination: consentDestination,
                    swing: allowsSwingMemory ? SwingMemorySection(
                        golfer: scope.golfer, store: appState.swingThoughts,
                        sharing: consentDestination == nil ? nil : swingSharing(memory.swing)
                    ) : nil,
                    performanceRoundCount: review == nil ? performanceProfile?.roundCount ?? 0 : nil,
                    performancePreview: performanceProfile?.summary(for: "") ?? "",
                    onlinePerformance: Binding(
                        get: { performanceConsent && performanceGolfer == scope.golfer },
                        set: { performanceConsent = $0; performanceGolfer = scope.golfer }
                    ),
                    onlineSummary: Binding(
                        get: { summaryConsent && consentGolfer == scope.golfer },
                        set: { summaryConsent = $0; consentGolfer = scope.golfer }
                    ),
                    clear: {
                        swingConsent = nil
                        summaryConsent = false
                        if allowsSwingMemory { try appState.clearGolfMemory(for: scope.golfer) }
                        else { try appState.chats.clearMemory(for: scope.golfer) }
                    },
                    saveClub: { try appState.chats.saveClub($0, for: scope.golfer) },
                    saveFact: { _ = try appState.chats.saveFact($0, value: $1, for: scope.golfer) },
                    forget: { try appState.chats.forgetFact($0, for: scope.golfer) }
                )
            }
        }
        .sheet(isPresented: $browsing) {
            NavigationStack {
                ParHistoryView(scope: scope, choose: open) { id, updated in
                    if conversation?.id == id {
                        if let updated { conversation = updated }
                        else { reset() }
                    }
                }
            }
        }
        .alert("Couldn’t save this conversation", isPresented: $failed) {
            Button("OK", role: .cancel) {}
        }
        .alert("Connect your Caddie bridge", isPresented: $needsConnection) {
            Button("Caddie Settings", systemImage: "gearshape") { settings = true }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("No question was sent. Your question is kept here. Configure your HTTPS Caddie bridge, then send or retry when ready.")
        }
        .alert("Share performance stats and ask?", isPresented: $confirmingPerformance) {
            Button("Share stats and ask", action: sharePerformanceAndAsk)
            Button("Review stats first") {
                refreshDestination()
                reviewingMemory = true
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("Include anonymous performance evidence from \(performanceProfile?.roundCount ?? 0) scored saved rounds for this golfer. Sharing lasts for this chat visit and destination. Personal golf memory has its own separate switch.")
            Text(verbatim: performanceQuestionDestination ?? String(localized: "Not connected", locale: locale))
        }
        .onChange(of: scene) { _, phase in
            if phase == .background || (phase == .inactive && !voice.requesting) { stop() }
            if phase == .background { revokeSharing() }
            if phase == .active { refreshDestination() }
        }
        .onAppear {
            refreshDestination()
            do { try appState.coaching.load(); coachingLoaded = true } catch { coachingLoaded = false }
            refreshEvidence()
        }
        .onChange(of: scope.golfer) { stop(); revokeSharing(); savingCoaching = nil }
        .onChange(of: appState.swingThoughts.revision) {
            if let swingConsent, swingConsent != currentSwingPermission {
                stop()
                self.swingConsent = nil
            }
        }
        .onChange(of: appState.coaching.revision) {
            if coachingConsent { stop(); coachingConsent = false }
            refreshCoaching()
        }
        .onChange(of: caddie) { stop(); swingConsent = nil }
        .onChange(of: appState.evidenceRevision) {
            if review != nil || performanceConsent || coachingConsent { stop() }
            comparisonConsent = false
            coachingConsent = false
            performanceConsent = false
            performanceGolfer = nil
            confirmingPerformance = false
            refreshEvidence()
        }
        .onDisappear {
            stop()
            revokeSharing()
        }
    }

    private var caddieControl: some View {
        Menu {
            if review == nil && round != nil && appState.par != nil {
                Text("Using this round’s caddie")
            } else {
                ForEach(Caddie.allCases, id: \.self) { option in
                    Button {
                        stop()
                        swingConsent = nil
                        if let caddieSelection { caddieSelection.wrappedValue = option }
                        else { defaultCaddie = option }
                    } label: {
                        Label {
                            Text(option == .hound ? "Hound — steady percentage play" : "Whippet — attacks scoring chances")
                        } icon: {
                            if option == caddie { Image(systemName: "checkmark") }
                        }
                    }
                }
            }
        } label: {
            HStack(spacing: 6) {
                CaddiePortrait(size: 28)
                Text(verbatim: caddie.rawValue).font(.headline)
                Image(systemName: "chevron.down").font(.caption2.weight(.semibold))
            }
            .foregroundStyle(palette.ink)
        }
        .accessibilityLabel("Choose caddie")
        .accessibilityValue(caddie.rawValue)
    }

    private func refreshDestination() {
        let connection = ParConnection.load()
        if connection != consentConnection {
            stop()
            revokeSharing()
            consentConnection = connection
        }
    }

    @ViewBuilder private var context: some View {
        if let reviewEntry {
            VStack(alignment: .leading, spacing: 14) {
                CaddieReviewHeader(entry: reviewEntry, slot: slot)
                if let comparison {
                    CaddieLocalComparison(evidence: comparison)
                }
                if conversation == nil, let review {
                    Button("Ask Caddie", systemImage: "bubble.left.and.bubble.right") { send(review.question) }
                        .buttonStyle(.borderedProminent).tint(palette.accent).frame(minHeight: 44)
                        .disabled(voice.listening || voice.requesting || voice.finishing)
                    Text("Nothing is sent until you ask. You can also type a question about this card.")
                        .font(.footnote).foregroundStyle(palette.graphite)
                }
                DisclosureGroup("Change", isExpanded: $reviewOptions) {
                    VStack(alignment: .leading, spacing: 14) {
                        Text("Follow-ups use this saved card, not a live round. Names, course, date and raw scorecards are not added.")
                            .font(.footnote).foregroundStyle(palette.graphite)
                        if let reviewPlayerSelection {
                            CaddieChoice(title: "Golfer", selection: reviewPlayerSelection) {
                                Text(verbatim: reviewEntry.round.players[slot].name)
                            } choices: {
                                ForEach(reviewEntry.round.enabledPlayerSlots.filter {
                                    CaddieRoundReview(round: reviewEntry.round, slot: $0) != nil
                                }, id: \.self) { index in
                                    Text("\(index + 1) · \(reviewEntry.round.players[index].name)").tag(Optional(index))
                                }
                            }
                        }
                        if let comparison {
                            CaddieRoundComparisonPanel(evidence: comparison, consent: $comparisonConsent,
                                                       destination: consentDestination, showsSummary: false)
                                .onChange(of: comparisonConsent) { stop() }
                        }
                        CaddieToggle(title: "Share golf summary online", isOn: Binding(
                            get: { summaryConsent && consentGolfer == scope.golfer },
                            set: { stop(); consentGolfer = scope.golfer; summaryConsent = $0 }
                        )).disabled(consentDestination == nil)
                        Text("Memory is independent of comparisons and off by default. Only saved carries and profile facts, not names or transcripts, are added.")
                            .font(.footnote).foregroundStyle(palette.graphite)
                        Button("Preview online summary") { stop(); refreshDestination(); reviewingMemory = true }
                    }
                    .padding(.top, 10)
                }
                .disclosureGroupStyle(CaddieDisclosureStyle())
            }
            .id("start")
        } else if let round {
            let player = round.players[slot]
            let hole = round.currentHole
            VStack(alignment: .leading, spacing: 5) {
                Text("\(player.name) · Hole \(round.courseHoleNumber(for: hole))").font(.club(.headline))
                let parts = [String(localized: "\(player.tee) tee", locale: locale),
                             round.par[hole] > 0 ? String(localized: "Par \(round.par[hole])", locale: locale) : nil,
                             player.yards[hole] > 0 ? String(localized: "\(player.yards[hole]) yd", locale: locale) : nil]
                Text(parts.compactMap { $0 }.joined(separator: " · ")).font(.subheadline)
            }
            .frame(maxWidth: .infinity, alignment: .leading).padding().clubCover(palette).id("start")
        } else {
            let golfers = appState.golferNames
            HStack {
                Menu {
                    if followsSharedGolfer, let golfer = scope.golfer, golfer != appState.meGolfer {
                        Button("This is me", systemImage: "person.crop.circle.badge.checkmark") {
                            appState.rememberGolfer(golfer)
                        }
                        Divider()
                    }
                    ForEach(golfers, id: \.self) { name in
                        Button {
                            stop()
                            revokeSharing()
                            selected = name
                        } label: {
                            if name == appState.meGolfer {
                                Text("\(name) · \(Text("Me"))")
                            } else {
                                Text(verbatim: name)
                            }
                        }
                    }
                    Button("Guest · separate profile") {
                        stop(); revokeSharing(); selected = nil
                    }
                } label: {
                    Label(scope.golfer ?? String(localized: "Guest · separate profile", locale: locale), systemImage: "person.circle")
                }
                Spacer()
                Text("Off the course").font(.caption).foregroundStyle(palette.graphite)
            }
            .id("start")
            if let selectedCourse {
                Label("\(selectedCourse) · Saved course history", systemImage: "map")
                    .font(.footnote).foregroundStyle(palette.graphite)
            }
            if let origin = conversation?.origin, let course = origin.course, let hole = origin.hole {
                Label("Past round · \(course) · Hole \(hole)", systemImage: "clock.arrow.circlepath")
                    .font(.footnote).foregroundStyle(palette.graphite)
            }
        }
    }

    private var welcome: some View {
        VStack(alignment: .leading, spacing: 24) {
            CaddieChatWelcome(portrait: caddie.portrait(in: palette.theme), name: caddie.rawValue,
                              accent: palette.accent)
            suggestions
        }
    }

    private var suggestions: some View {
        VStack(alignment: .leading, spacing: 9) {
            if allowsSwingMemory, appState.swingLessons.notes(for: scope.golfer).contains(where: \.remembered) {
                prompt("What was my last swing lesson?")
            }
            if round != nil {
                prompt("How should I play this hole?")
                prompt("What’s my score?")
                prompt("What does my saved history show about this hole?")
            } else {
                prompt("What should I practice for ten minutes?")
                if coachingConsent { prompt("What does my coaching progress show, and what should I practice next?") }
                if historyCourseName != nil {
                    prompt("What does my saved history show about this course?")
                }
                if history != nil { prompt("How was my last round?") }
                if let profile = performanceProfile, profile.roundCount > 0 {
                    Button {
                        refreshDestination()
                        if performanceConsent && performanceGolfer == scope.golfer {
                            send("How well do you know my golf game?")
                        } else {
                            performanceQuestionDestination = consentDestination
                            confirmingPerformance = true
                        }
                    } label: {
                        HStack {
                            Text("How well do you know my golf game?").multilineTextAlignment(.leading)
                            Spacer()
                            Image(systemName: "arrow.up.right")
                        }
                        .font(.subheadline).foregroundStyle(palette.graphite)
                        .frame(minHeight: 44).contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                }
            }
            Text("Caddie uses your scorecard, not GPS. Share a measured target and your usual carries for club advice.")
                .font(.footnote).foregroundStyle(palette.graphite)
        }
    }

    private func prompt(_ text: String) -> some View {
        Button { send(text) } label: {
            HStack {
                Text(ClubL10n.text(text, locale: locale)).multilineTextAlignment(.leading)
                Spacer()
                Image(systemName: "arrow.up.right")
            }
            .font(.subheadline)
            .foregroundStyle(palette.graphite)
            .frame(minHeight: 44).padding(.horizontal, 12)
        }
    }

    private var composer: some View {
        VStack(spacing: 8) {
            if review != nil {
                CaddieReviewSharing(destination: consentDestination,
                                    comparisons: comparisonConsent && (comparison?.baselineCards ?? 0) > 0,
                                    memory: summaryConsent && consentGolfer == scope.golfer && !failed)
            } else if !draft.isEmpty, let reference = swingReference(draft) {
                DisclosureGroup {
                    Text(verbatim: ParMarkdown(notebook: reference.text).plainText).lineLimit(4)
                        .frame(maxWidth: .infinity, alignment: .leading)
                } label: {
                    SwingReferenceLabel(citation: reference.citation)
                }.font(.subheadline).disclosureGroupStyle(CaddieDisclosureStyle())
            }
            if let notice = voice.notice {
                Text(ClubL10n.text(notice, locale: locale)).font(.footnote).foregroundStyle(palette.graphite)
            }
            if voice.listening || voice.requesting || voice.finishing {
                VStack(alignment: .leading, spacing: 10) {
                    let status: LocalizedStringKey = voice.listening ? "Listening…" : (voice.finishing ? "Finishing transcript…" : "Preparing microphone…")
                    Label(status, systemImage: "waveform")
                        .font(.headline)
                    if !voice.transcript.isEmpty { Text(voice.transcript).lineLimit(4) }
                    HStack {
                        Button("Cancel") { voice.stop() }
                        Spacer()
                        if voice.listening {
                            Button("Stop", systemImage: "stop.fill") { voice.endListening() }
                                .buttonStyle(.borderedProminent).tint(palette.fairway)
                        }
                    }
                }.padding().golfSurface(palette)
            } else {
                if draft.trimmingCharacters(in: .whitespacesAndNewlines).unicodeScalars.count > 2000 {
                    Text("Shorten your question to 2,000 characters before sending.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
                CaddieComposerBar(text: $draft, focused: $typing, waiting: pending != nil,
                                  background: palette.stock, rule: palette.rule) {
                    typing = false
                    microphone = Task { if !Task.isCancelled { await voice.listen() } }
                } send: {
                    send(draft)
                } cancel: {
                    cancelRequest()
                }
            }
        }
        .frame(maxWidth: 680)
        .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 10)
        .frame(maxWidth: .infinity)
        .onChange(of: voice.listening || voice.finishing) { wasListening, listening in
            if wasListening && !listening && !voice.transcript.isEmpty {
                draft = [draft, voice.transcript].filter { !$0.isEmpty }.joined(separator: " ")
            }
        }
    }

    private func reset() {
        stop()
        revokeSharing()
        interrupted = nil
        draft = ""
        conversation = nil
    }

    private func revokeSharing() {
        swingConsent = nil
        coachingConsent = false
        coachingGolfer = nil
        summaryConsent = false
        performanceConsent = false
        consentGolfer = nil
        performanceGolfer = nil
        performanceQuestionDestination = nil
        comparisonConsent = false
    }

    private func sharePerformanceAndAsk() {
        refreshDestination()
        guard let destination = performanceQuestionDestination, destination == consentDestination else {
            draft = "How well do you know my golf game?"
            needsConnection = true
            return
        }
        performanceConsent = true
        performanceGolfer = scope.golfer
        send("How well do you know my golf game?")
    }

    private func open(_ chat: ParChat?) {
        reset()
        browsing = false
        guard let chat, chat.visible(in: scope) else {
            typing = true
            return
        }
        conversation = chat
    }

    private func keep(_ chat: ParChat) {
        conversation = chat
        do { try appState.chats.save(chat) }
        catch {
            failed = true
        }
    }

    private func send(_ input: String) {
        let text = input.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty, text.unicodeScalars.count <= 2000, currentScopeIsValid, pending == nil,
              !voice.listening, !voice.requesting, !voice.finishing else { return }
        let isReviewPrompt = review?.question == text
        var active = conversation
        let displayQuestion = isReviewPrompt
            ? reviewEntry.map { String(localized: "Review my round at \($0.round.courseName)", locale: locale) } : nil
        if active == nil {
            active = ParChat(question: text, scope: scope, caddie: caddie,
                             reviewComparison: comparisonConsent, displayQuestion: displayQuestion)
        } else {
            active?.ask(text, in: scope, caddie: caddie, reviewComparison: comparisonConsent,
                        displayQuestion: displayQuestion)
        }
        guard let chat = active, let turn = chat.turns.last, turn.id != conversation?.turns.last?.id else { return }
        deliver(chat, turn: turn, retrying: false)
    }

    private var retryableTurn: ParChat.Turn? {
        guard let turn = conversation?.turns.last, turn.answer == nil, turn.question.unicodeScalars.count <= 2000,
              turn.hole == scope.hole, turn.holePar == scope.holePar else { return nil }
        return turn
    }

    private func retry(_ id: UUID) {
        guard currentScopeIsValid, pending == nil, !voice.listening, !voice.requesting, !voice.finishing,
              let chat = conversation, let turn = retryableTurn, turn.id == id else { return }
        deliver(chat, turn: turn, retrying: true)
    }

    private func deliver(_ chat: ParChat, turn: ParChat.Turn, retrying: Bool) {
        let clearDraft = !retrying || draft.trimmingCharacters(in: .whitespacesAndNewlines) == turn.question
        if let reference = swingReference(turn.question) {
            var answered = chat
            guard answered.answer(reference, turnID: turn.id) else { return }
            stop()
            interrupted = nil
            if clearDraft { draft = "" }
            keep(answered)
            if speech { voice.speak(ParMarkdown(notebook: reference.text).plainText) }
            return
        }
        guard let connection = ParConnection.load(),
              connection == consentConnection,
              let service = ParChatService(endpoint: connection.endpoint, token: connection.token) else {
            refreshDestination()
            if (!retrying || draft.isEmpty), turn.question != review?.question { draft = turn.question }
            typing = false
            needsConnection = true
            return
        }
        if clearDraft { draft = "" }
        voice.stop()
        typing = false
        if !retrying { keep(chat) }
        request(chat, turn: turn, connection: connection, service: service)
    }

    private func request(_ chat: ParChat, turn: ParChat.Turn, connection: ParConnection, service: ParChatService) {
        interrupted = nil
        partial = ""
        let memory = allowsSwingMemory ? appState.golfMemory(for: scope.golfer) : appState.chats.memory(for: scope.golfer)
        let past = scope.roundID == nil && chat.origin.roundID != nil
        refreshDestination()
        let grant = swingConsent
        let swing = memory.swing.context(for: turn.question, in: scope, destination: consentDestination, permission: grant)
        let sharesComparison = comparisonConsent && consentDestination == connection.endpoint && (comparison?.baselineCards ?? 0) > 0
        let advice = ParAdvice(round: round, slot: slot)
        let liveContext = round == nil ? nil : advice.context
        let request = chat.onlineHistory(in: scope, endpoint: connection.endpoint, reviewComparison: sharesComparison,
                                         liveContext: liveContext)
            + [ParChatService.Message(role: "user", content: turn.question)]
        let consent = summaryConsent && consentGolfer == scope.golfer &&
            consentDestination == connection.endpoint && !failed
        let sharesPerformance = performanceConsent && performanceGolfer == scope.golfer &&
            consentDestination == connection.endpoint
        let sharesCoaching = review == nil && coachingProgress != nil && coachingConsent && coachingGolfer == scope.golfer &&
            consentDestination == connection.endpoint
        let currentEvidence = snapshotRevision
        let currentCoaching = coachingRevision
        let context = review?.context(caddie: turn.caddie ?? caddie, memory: consent ? memory : nil,
                                      comparison: comparison, shareComparison: sharesComparison)
                       ?? advice.context(
                        caddie: turn.caddie ?? caddie, memory: consent ? memory : nil,
                        performance: sharesPerformance ? performanceProfile : nil,
                        question: turn.question, pastRound: past, courseName: selectedCourse, swing: swing)
        let tools = CaddieGolfTools(caddie: turn.caddie ?? caddie, question: turn.question,
                                   memory: consent ? memory : nil,
                                   performance: sharesPerformance ? performanceProfile : nil,
                                   round: round, slot: slot, review: review,
                                   comparison: sharesComparison ? comparison : nil,
                                   courseName: review == nil ? selectedCourse : nil, coaching: sharesCoaching ? coachingProgress : nil,
                                   pastRound: past, swing: swing)
        requestCaddie = caddie
        pending = Task {
            let config = URLSessionConfiguration.ephemeral
            config.timeoutIntervalForResource = 60
            config.urlCache = nil
            config.urlCredentialStorage = nil
            config.httpCookieStorage = nil
            let session = URLSession(configuration: config)
            defer { session.invalidateAndCancel() }
            let authorized: @MainActor @Sendable () -> Bool = {
                accepts(turn.id) && conversation?.id == chat.id &&
                    ParConnection.load() == connection && consentConnection == connection &&
                    grant == swingConsent && (swing == nil || grant == currentSwingPermission) &&
                    (!(sharesPerformance || sharesCoaching || review != nil) || currentEvidence == appState.evidenceRevision) &&
                    consent == (summaryConsent && consentGolfer == scope.golfer &&
                        consentDestination == connection.endpoint && !failed) &&
                    sharesPerformance == (performanceConsent && performanceGolfer == scope.golfer &&
                        consentDestination == connection.endpoint) &&
                    sharesCoaching == (review == nil && coachingProgress != nil && coachingConsent && coachingGolfer == scope.golfer &&
                        consentDestination == connection.endpoint) &&
                    (!sharesCoaching || currentCoaching == appState.coaching.revision) &&
                    sharesComparison == (comparisonConsent && consentDestination == connection.endpoint &&
                        (comparison?.baselineCards ?? 0) > 0) &&
                    (round == nil || appState.activeRound == round)
            }
            let reply = await service.reply(messages: request, context: context, session: session,
                                            tools: tools, toolContext: tools.context, authorized: authorized) { snapshot in
                if accepts(turn.id) { partial = snapshot }
            }
            guard !Task.isCancelled, conversation?.turns.last?.id == turn.id else { return }
            let current = authorized()
            pending = nil
            partial = ""
            guard current else { return }
            if let reply {
                answer(reply, turnID: turn.id, endpoint: connection.endpoint, reviewComparison: sharesComparison,
                       sharedGolfEvidence: swing != nil || consent || sharesPerformance || sharesComparison || sharesCoaching,
                       liveContext: liveContext)
            } else {
                interrupted = turn.id
            }
        }
    }

    private var currentScopeIsValid: Bool {
        if review != nil { return currentReviewIsValid }
        if let round {
            guard let name = scope.golfer else { return false }
            return appState.par?.id == scope.roundID && appState.par?.options.slot == slot &&
                appState.activeRound == round && round.enabledPlayerSlots.contains(slot) &&
                round.players[slot].name.utf8.elementsEqual(name.utf8)
        }
        return selected.map { Data($0.utf8) } == scope.golfer.map { Data($0.utf8) } &&
            (!followsSharedGolfer || (!appState.needsGolferChoice && appState.activeRound == nil))
    }

    private func accepts(_ turnID: UUID) -> Bool {
        !Task.isCancelled && currentScopeIsValid && pending != nil && requestCaddie == caddie && scene == .active &&
            !browsing && !settings && !reviewingMemory && !showingMyGame &&
            conversation?.turns.last?.id == turnID
    }

    private func answer(_ text: String, turnID: UUID, endpoint: String, reviewComparison: Bool,
                        sharedGolfEvidence: Bool, liveContext: String?) {
        guard var chat = conversation, chat.answer(text, turnID: turnID, endpoint: endpoint,
                                                  reviewComparison: reviewComparison,
                                                  sharedGolfEvidence: sharedGolfEvidence, liveContext: liveContext) else { return }
        keep(chat)
        if speech { voice.speak(ParMarkdown(text).plainText) }
    }

    private func cancelRequest() {
        pending?.cancel()
        pending = nil
        partial = ""
        requestCaddie = nil
    }

    private func stop() {
        typing = false
        microphone?.cancel()
        microphone = nil
        cancelRequest()
        voice.stop()
    }
}
