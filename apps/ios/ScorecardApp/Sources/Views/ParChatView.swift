import ScorecardCore
import SwiftUI

struct ParChatView: View {
    @Environment(AppState.self) private var appState
    @State private var selected: String?
    @State private var loaded = false
    @State private var failed = false

    @ViewBuilder private var content: some View {
        if !appState.isEditingArchivedRound {
            if let round = appState.activeRound, appState.par == nil {
                BringParView(round: round)
            } else if loaded {
                chat
            } else {
                ProgressView().onAppear {
                    do { try appState.chats.load() } catch { failed = true }
                    selected = appState.playerGroups.first?.name ?? appState.chats.golfers.compactMap { $0 }.sorted().first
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
    }

    private var chat: some View {
        let round = appState.activeRound
        let slot = appState.par?.options.slot ?? 0
        let golfer = round?.players[slot].name ?? selected
        let history = appState.playerGroups.first { $0.name == golfer }
        let scope = ParChat.Scope(golfer: golfer, roundID: appState.par?.id, course: round?.courseName,
                                  hole: round.map { $0.courseHoleNumber(for: $0.currentHole) }, holePar: round?.currentPar)
        return ParConversation(round: round, slot: slot, history: history, scope: scope, selected: $selected)
            .id(scope)
            .navigationBarTitleDisplayMode(.inline)
    }
}

struct ParChatRow: View {
    @Environment(\.clubPalette) private var palette
    let chat: ParChat

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                if chat.pinned {
                    Image(systemName: "pin.fill").font(.caption).foregroundStyle(palette.saddle)
                        .accessibilityLabel("Pinned")
                }
                Text(chat.title).font(.headline).foregroundStyle(palette.ink).lineLimit(2)
                Spacer(minLength: 6)
                Text(chat.updated, format: .dateTime.month(.abbreviated).day())
                    .font(.caption).layoutPriority(1)
            }
            if let course = chat.origin.course, let hole = chat.origin.hole {
                Text("\(course) · Hole \(hole)").font(.caption.weight(.medium)).foregroundStyle(palette.accent)
            }
            if let last = chat.turns.last {
                Text(verbatim: last.answer.map { ParMarkdown($0).plainText.replacingOccurrences(of: "\n", with: " · ") }
                     ?? last.question)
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
                            title = chat.title
                            rename = chat
                        }
                        Button("Delete", systemImage: "trash", role: .destructive) { deleting = chat }
                    } label: {
                        Image(systemName: "ellipsis").frame(width: 44, height: 44)
                    }
                    .accessibilityLabel("Actions for \(chat.title)")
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
            Text("“\(chat.title)” will be removed from this device. This can’t be undone.")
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
private struct ParAnswer: View, Equatable {
    let source: String
    let streaming: Bool

    var body: some View {
        let answer = ParMarkdown(source, streaming: streaming)
        VStack(alignment: .leading, spacing: 0) {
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
    let turns: [ParChat.Turn]
    let waiting: Bool
    var partial = ""
    var interrupted: UUID?

    var body: some View {
        LazyVStack(alignment: .leading, spacing: 20) {
            ForEach(turns) { turn in
                let streaming = waiting && turn.id == turns.last?.id && !partial.isEmpty
                VStack(alignment: .trailing, spacing: 5) {
                    if let hole = turn.hole {
                        Text("Hole \(hole)").font(.caption).foregroundStyle(palette.graphite)
                    }
                    Text(verbatim: turn.question)
                        .textSelection(.enabled)
                        .padding(.horizontal, 16).padding(.vertical, 12)
                        .foregroundStyle(palette.linen)
                        .background(palette.fairway, in: RoundedRectangle(cornerRadius: 20))
                }
                .padding(.leading, 34)
                .frame(maxWidth: .infinity, alignment: .trailing)
                if let answer = turn.answer ?? (streaming ? partial : nil) {
                    VStack(alignment: .leading, spacing: 9) {
                        HStack(spacing: 8) {
                            CaddiePortrait(size: 30)
                            Text(streaming ? "Caddie · Replying…" : turn.online ? "Caddie · Online" : "Caddie")
                                .font(.subheadline.weight(.semibold)).foregroundStyle(palette.accent)
                        }
                        ParAnswer(source: answer, streaming: streaming).equatable()
                        if !turn.recent.isEmpty { history(turn.recent) }
                    }
                } else if interrupted == turn.id {
                    Label("Online chat was interrupted. Try again.", systemImage: "exclamationmark.circle")
                        .font(.footnote).foregroundStyle(palette.graphite)
                } else if !waiting || turn.id != turns.last?.id {
                    Label("Reply stopped", systemImage: "stop.circle")
                        .font(.footnote).foregroundStyle(palette.graphite)
                }
            }
        }
        .lineSpacing(2)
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
    let round: GolfRound?
    let slot: Int
    let history: PlayerHistoryGroup?
    let scope: ParChat.Scope
    @Binding var selected: String?
    @State private var advice: ParAdvice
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
    @State private var homeSpeech = false
    @FocusState private var typing: Bool

    init(round: GolfRound?, slot: Int, history: PlayerHistoryGroup?, scope: ParChat.Scope, selected: Binding<String?>) {
        self.round = round
        self.slot = slot
        self.history = history
        self.scope = scope
        _selected = selected
        _advice = State(initialValue: ParAdvice(round: round, slot: slot, history: history))
    }

    private var speech: Bool { appState.par?.options.speak ?? homeSpeech }
    private var voice: ParVoice { appState.voice }

    var body: some View {
        ScrollViewReader { scroll in
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    context
                    if let conversation {
                        ParTranscript(turns: conversation.turns, waiting: pending != nil,
                                      partial: partial, interrupted: interrupted)
                    } else {
                        welcome
                    }
                    if pending != nil && partial.isEmpty {
                        ProgressView("Asking online…").font(.subheadline)
                    }
                    Color.clear.frame(height: 1).id("end")
                        .onGeometryChange(for: Bool.self) { proxy in
                            guard let visible = proxy.bounds(of: .scrollView) else { return false }
                            return visible.maxY >= -12
                        } action: { atEnd in
                            if atEnd { followReply = true }
                        }
                }
                .padding()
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
            ToolbarItem(placement: .topBarLeading) {
                Button("Chat History", systemImage: "sidebar.left") {
                    stop()
                    browsing = true
                }
            }
            ToolbarItem(placement: .principal) {
                HStack(spacing: 6) {
                    CaddiePortrait(size: 30)
                    Text("Ask Caddie").font(.headline).lineLimit(1).minimumScaleFactor(0.8)
                }
            }
            ToolbarItemGroup(placement: .topBarTrailing) {
                Button("New Chat", systemImage: "square.and.pencil") { open(nil) }
                Menu {
                    Button(speech ? "Mute" : "Speak replies", systemImage: speech ? "speaker.slash" : "speaker.wave.2") {
                        if appState.par != nil {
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
                Button("Close", systemImage: "xmark") {
                    stop()
                    dismiss()
                }
            }
        }
        .sheet(isPresented: $settings) {
            NavigationStack { ParSettings { open(nil) } }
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
        .onChange(of: scene) { _, phase in
            if phase == .background || (phase == .inactive && !voice.requesting) { stop() }
        }
        .onDisappear { stop() }
    }

    @ViewBuilder private var context: some View {
        if let round {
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
            let golfers = Set(appState.playerGroups.map(\.name)).union(appState.chats.golfers.compactMap { $0 })
            HStack {
                Menu {
                    ForEach(golfers.sorted(), id: \.self) { name in
                        Button(name) {
                            stop()
                            selected = name
                        }
                    }
                    if appState.chats.golfers.contains(nil) {
                        Button("Guest") { stop(); selected = nil }
                    }
                } label: {
                    Label(scope.golfer ?? String(localized: "Guest", locale: locale), systemImage: "person.circle")
                }
                .disabled(golfers.isEmpty)
                Spacer()
                Text("Off the course").font(.caption).foregroundStyle(palette.graphite)
            }
            .id("start")
            if let origin = conversation?.origin, let course = origin.course, let hole = origin.hole {
                Label("Past round · \(course) · Hole \(hole)", systemImage: "clock.arrow.circlepath")
                    .font(.footnote).foregroundStyle(palette.graphite)
            }
        }
    }

    private var welcome: some View {
        let recent = appState.chats.sessions(in: scope).prefix(3)
        return VStack(alignment: .leading, spacing: 14) {
            if round == nil {
                Text(ClubL10n.text(palette.theme.season?.greeting ?? "Let’s talk golf.", locale: locale))
                    .font(palette.displayFont(.title2)).foregroundStyle(palette.ink)
            }
            HStack {
                Text(recent.isEmpty ? "Start here" : "Recent chats").clubLabel().foregroundStyle(palette.graphite)
                Spacer()
                Button("New Chat", systemImage: "square.and.pencil") { open(nil) }.font(.subheadline.bold())
            }
            if !recent.isEmpty {
                VStack(spacing: 10) {
                    ForEach(recent) { item in
                        if item.id != recent.first?.id { Divider() }
                        Button { open(item) } label: { ParChatRow(chat: item) }.buttonStyle(.plain)
                    }
                }
                .padding(14).golfSurface(palette)
            }
            suggestions
        }
    }

    private var suggestions: some View {
        VStack(alignment: .leading, spacing: 9) {
            if round != nil {
                prompt("How should I play this hole?")
                prompt("What’s my score?")
            } else {
                prompt("What should I practice for ten minutes?")
                if history != nil { prompt("How was my last round?") }
            }
            prompt("How do I choose which club to use?")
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
            .frame(minHeight: 40).padding(9).golfSurface(palette)
        }
    }

    private var composer: some View {
        VStack(spacing: 8) {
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
                HStack(alignment: .bottom, spacing: 4) {
                    TextField("Ask Caddie", text: $draft, axis: .vertical)
                        .focused($typing).lineLimit(1...5).padding(.leading, 14).padding(.vertical, 11)
                    Button {
                        typing = false
                        microphone = Task { if !Task.isCancelled { await voice.listen() } }
                    } label: {
                        Image(systemName: "mic.fill").font(.title3).frame(width: 44, height: 44)
                    }
                    .disabled(pending != nil)
                    .accessibilityLabel("Dictate question")
                    .accessibilityHint("Stop to review before sending")
                    if pending != nil {
                        Button { cancelRequest() } label: {
                            Image(systemName: "stop.circle.fill").font(.title).frame(width: 44, height: 44)
                        }.accessibilityLabel("Cancel reply")
                    } else {
                        Button { send(draft) } label: {
                            Image(systemName: "arrow.up.circle.fill").font(.title).frame(width: 44, height: 44)
                        }
                        .disabled(draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                        .accessibilityLabel("Send question")
                    }
                }
                .padding(5)
                .background(palette.stock, in: RoundedRectangle(cornerRadius: 26))
                .overlay { RoundedRectangle(cornerRadius: 26).strokeBorder(palette.rule) }
            }
        }
        .padding(.horizontal).padding(.vertical, 8).background(palette.paper)
        .onChange(of: voice.listening || voice.finishing) { wasListening, listening in
            if wasListening && !listening && !voice.transcript.isEmpty {
                draft = [draft, voice.transcript].filter { !$0.isEmpty }.joined(separator: " ")
            }
        }
    }

    private func reset() {
        stop()
        interrupted = nil
        draft = ""
        conversation = nil
        advice = ParAdvice(round: round, slot: slot, history: history)
    }

    private func open(_ chat: ParChat?) {
        reset()
        browsing = false
        guard let chat, chat.visible(in: scope) else {
            typing = true
            return
        }
        conversation = chat
        // Restore the local club-choice follow-up only from this session and playing context.
        for turn in chat.turns.reversed().prefix(while: { $0.hole == scope.hole }).reversed()
            where !turn.online && turn.answer != nil {
            _ = advice.answer(turn.question)
        }
    }

    private func keep(_ chat: ParChat) {
        conversation = chat
        do { try appState.chats.save(chat) }
        catch { failed = true }
    }

    private func send(_ input: String) {
        let text = input.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty, pending == nil, !voice.listening, !voice.requesting, !voice.finishing else { return }
        voice.stop()
        typing = false
        draft = ""
        var active = conversation
        if active == nil { active = ParChat(question: text, scope: scope) }
        else { active?.ask(text, in: scope) }
        guard let chat = active, let turn = chat.turns.last else { return }
        keep(chat)
        if let response = advice.answer(text) {
            let history = response.contains(advice.practice) ? advice.recent : []
            answer(response, turnID: turn.id, history: history)
            return
        }
        guard let connection = ParConnection.load(),
              let service = ParChatService(endpoint: connection.endpoint, token: connection.token) else {
            answer(ParAdvice.fallback, turnID: turn.id)
            return
        }
        let request = chat.onlineHistory(in: scope, endpoint: connection.endpoint)
            + [ParChatService.Message(role: "user", content: text)]
        let past = scope.roundID == nil && chat.origin.roundID != nil
        let context = advice.context + (past ? " Earlier hole details refer to a past round." : "")
        pending = Task {
            let config = URLSessionConfiguration.ephemeral
            config.timeoutIntervalForResource = 60
            config.urlCache = nil
            config.urlCredentialStorage = nil
            config.httpCookieStorage = nil
            let session = URLSession(configuration: config)
            defer { session.invalidateAndCancel() }
            let reply = await service.reply(messages: request, context: context, session: session) { snapshot in
                if accepts(turn.id) { partial = snapshot }
            }
            guard !Task.isCancelled, conversation?.turns.last?.id == turn.id else { return }
            let current = accepts(turn.id)
            pending = nil
            partial = ""
            guard current else { return }
            if let reply {
                answer(reply, turnID: turn.id, endpoint: connection.endpoint)
            } else {
                interrupted = turn.id
            }
        }
    }

    private func accepts(_ turnID: UUID) -> Bool {
        !Task.isCancelled && pending != nil && scene == .active && !browsing && !settings &&
            conversation?.turns.last?.id == turnID && appState.par?.id == scope.roundID &&
            appState.activeRound?.currentHole == round?.currentHole &&
            (round != nil || selected == scope.golfer)
    }

    private func answer(_ text: String, turnID: UUID, endpoint: String? = nil, history: [ParAdvice.Recent] = []) {
        guard var chat = conversation, chat.answer(text, turnID: turnID, endpoint: endpoint, recent: history) else { return }
        keep(chat)
        if speech { voice.speak(ParMarkdown(text).plainText) }
    }

    private func cancelRequest() {
        pending?.cancel()
        pending = nil
        partial = ""
    }

    private func stop() {
        typing = false
        microphone?.cancel()
        microphone = nil
        cancelRequest()
        voice.stop()
    }
}
