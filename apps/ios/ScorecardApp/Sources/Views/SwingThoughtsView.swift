import ScorecardCore
import SwiftUI

struct SwingReferenceLabel: View {
    @Environment(\.clubPalette) private var palette
    let citation: SwingReference.Citation

    var body: some View {
        Label {
            let source = citation.source == .lesson ? Text("Swing Lessons") : Text("Swing Thoughts")
            Text("\(source) · \(citation.date, style: .date)")
        } icon: {
            Image(systemName: "iphone")
        }
        .font(.subheadline.weight(.medium)).foregroundStyle(palette.accent)
    }
}

struct SwingThoughtsView: View {
    let golfer: String?
    let store: SwingThoughtStore

    var body: some View {
        SwingNotebook(golfer: golfer, store: store)
            .id(golfer.map { Data($0.utf8) })
            .navigationTitle(store.notebook == .lessons ? Text("Swing Lessons") : Text("Swing Thoughts"))
    }
}

private extension SwingTag {
    var title: LocalizedStringKey { LocalizedStringKey(rawValue.capitalized) }
}

struct SwingTagsLabel: View {
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    let tags: Set<SwingTag>

    var body: some View {
        if tags.isEmpty {
            Text("No tags").font(.subheadline).foregroundStyle(palette.graphite)
        } else {
            let labels = SwingTag.allCases.filter(tags.contains).map { ClubL10n.text($0.rawValue.capitalized, locale: locale) }
            Text(verbatim: labels.joined(separator: " · "))
                .font(.subheadline.weight(.medium)).foregroundStyle(palette.accent)
                .fixedSize(horizontal: false, vertical: true)
        }
    }
}

private struct SwingNotebook: View {
    private struct Editing: Identifiable {
        let id = UUID()
        let note: SwingThought?
    }

    @Environment(\.clubPalette) private var palette
    @Environment(\.locale) private var locale
    let golfer: String?
    let store: SwingThoughtStore
    @State private var editing: Editing?
    @State private var search = ""
    @State private var tag: SwingTag?
    @State private var loadFailed = false
    private var lessons: Bool { store.notebook == .lessons }

    var body: some View {
        CaddiePage {
            if let golfer {
                Text(verbatim: golfer).font(palette.displayFont(.title2))
            } else {
                Text("Guest · separate profile").font(palette.displayFont(.title2))
            }
            if loadFailed {
                ClubCard(title: "Notebook", spacing: 8) {
                    Text("Couldn’t open your swing notes.")
                    CaddieAction(title: "Try Again", action: load)
                }
            } else {
                ClubCard(title: lessons ? "Coach’s instructions" : "Notebook") {
                    CaddieAction(title: lessons ? "New swing lesson" : "New swing thought", symbol: "square.and.pencil") {
                        editing = Editing(note: nil)
                    }
                    Divider()
                    if lessons {
                        DisclosureGroup("How Caddie answers") {
                            Text("Hound and Whippet check your coach’s lessons first, then remembered Swing Thoughts. Local answers are never sent to online chat.")
                            Text("Use one lesson per topic. If two lessons match equally well, the most recent lesson wins. Turn off a reference to keep it for your records only.")
                        }.font(.subheadline).foregroundStyle(palette.graphite)
                    } else {
                        DisclosureGroup("About this notebook") {
                            Text("Tags and cues are found on this device. Save offers a rewrite for new drafts and only translates edits to bilingual entries.")
                        }.font(.subheadline).foregroundStyle(palette.graphite)
                    }
                }
                entries
                if !lessons { SwingMemorySection(golfer: golfer, store: store, inNotebook: true) }
            }
        }
        .onAppear(perform: load)
        .sheet(item: $editing) { item in
            NavigationStack {
                SwingThoughtEditor(golfer: golfer, store: store, note: item.note)
            }
        }
    }

    private func load() {
        do {
            try store.load(for: golfer)
            loadFailed = false
        } catch {
            loadFailed = true
        }
    }

    @ViewBuilder private var entries: some View {
        if !store.notes(for: golfer).isEmpty {
            let language = ClubLanguage.match(locale.identifier)
            let notes = store.notes(for: golfer, search: search, tag: tag)
            ClubCard(title: lessons ? "Saved lessons" : "Saved thoughts", spacing: 6) {
                CaddieField(title: lessons ? "Search lessons" : "Search notes and cues") {
                    TextField("", text: $search)
                }
                CaddieChoice(title: "Filter by tag", selection: $tag) {
                    Text(tag?.title ?? "All tags")
                } choices: {
                    Text("All tags").tag(nil as SwingTag?)
                    ForEach(SwingTag.allCases, id: \.self) { choice in
                        Text(choice.title).tag(Optional(choice))
                    }
                }
                if notes.isEmpty {
                    Text(lessons ? "No matching lessons." : "No matching thoughts.").foregroundStyle(palette.graphite)
                    CaddieAction(title: "Clear filters", symbol: "xmark.circle") {
                        search = ""
                        tag = nil
                    }
                }
            }
            LazyVStack(alignment: .leading, spacing: 14) {
                ForEach(notes) { note in
                    Button { editing = Editing(note: note) } label: {
                        ClubPanel(spacing: 5) {
                            HStack {
                                Text(note.date, style: .date).font(.subheadline).foregroundStyle(palette.graphite)
                                Spacer()
                                Image(systemName: "chevron.forward").font(.footnote).accessibilityHidden(true)
                            }
                            if !note.cue.isEmpty {
                                Text(verbatim: ParMarkdown(notebook: note.draft.cue(in: language)).plainText)
                                    .font(palette.displayFont(.headline))
                            }
                            Text(verbatim: ParMarkdown(notebook: note.draft.text(in: language)).plainText)
                                .lineLimit(lessons ? 3 : 2)
                                .font(lessons ? palette.displayFont(.headline) : .body)
                            if !note.tags.isEmpty { SwingTagsLabel(tags: note.tags) }
                            if lessons && note.remembered {
                                Label("Coach reference", systemImage: "checkmark.seal")
                                    .font(.footnote).foregroundStyle(palette.accent)
                            } else if note.remembered && !note.cue.isEmpty {
                                Label("Remembered by both caddies", systemImage: "checkmark.circle")
                                    .font(.footnote).foregroundStyle(palette.accent)
                            } else {
                                Text("Notebook only").font(.footnote).foregroundStyle(palette.graphite)
                            }
                        }
                        .multilineTextAlignment(.leading).contentShape(Rectangle())
                    }.buttonStyle(.plain).accessibilityHint("Read or edit")
                }
            }
        }
    }
}

struct SwingMemorySection: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.locale) private var locale
    let golfer: String?
    let store: SwingThoughtStore
    var inNotebook = false
    var sharing: Binding<Bool>?
    @State private var editing: SwingThought?
    @State private var forgetting: SwingThought?
    @State private var clearing = false
    @State private var failed = false

    var body: some View {
        let cues = store.remembered(for: golfer)
        ClubCard(title: inNotebook ? "Hound & Whippet" : "Swing Thoughts", spacing: 6) {
            if cues.isEmpty {
                Text("No remembered cues yet. Both caddies use the same cues.")
                    .font(.subheadline).foregroundStyle(palette.graphite)
            } else {
                if let sharing {
                    CaddieToggle(title: "Share relevant swing cues online", isOn: sharing)
                        .disabled(!cues.contains { $0.onlinePreview != nil })
                    Text("Off by default. Only for this golfer, destination and chat visit. Changing notes turns sharing off. Chat never includes your full notes.")
                        .font(.subheadline).foregroundStyle(palette.graphite)
                }
                DisclosureGroup("Remembered cues (\(cues.count))") {
                    Text("Both caddies can recall up to two relevant cues. Only the previews below can go to OpenClaw when sharing is on in chat.")
                        .font(.subheadline).foregroundStyle(palette.graphite)
                    cueRows(cues)
                }
            }
        }
        .sheet(item: $editing) { note in
            NavigationStack { SwingThoughtEditor(golfer: golfer, store: store, note: note) }
        }
        .confirmationDialog("Forget this cue?", isPresented: Binding(
            get: { forgetting != nil }, set: { if !$0 { forgetting = nil } }
        ), titleVisibility: .visible, presenting: forgetting) { note in
            Button("Forget", role: .destructive) {
                do { try store.forget(note.id, for: golfer) } catch { failed = true }
            }
            Button("Cancel", role: .cancel) {}
        } message: { _ in Text("Your notes will stay in the notebook.") }
        .confirmationDialog("Forget all cues for this golfer?", isPresented: $clearing, titleVisibility: .visible) {
            Button("Forget all cues", role: .destructive) {
                do { try store.clearMemory(for: golfer) } catch { failed = true }
            }
            Button("Cancel", role: .cancel) {}
        } message: { Text("Your notes will stay in the notebook.") }
        .alert("Couldn’t forget cues.", isPresented: $failed) { Button("OK", role: .cancel) {} }
    }

    @ViewBuilder private func cueRows(_ cues: [SwingThought]) -> some View {
        ForEach(cues) { note in
            Divider()
            Text(verbatim: ParMarkdown(notebook: note.draft.cue(in: ClubLanguage.match(locale.identifier))).plainText)
                .font(palette.displayFont(.headline))
            SwingCuePreview(draft: note.draft)
            CaddieAction(title: "Edit cue", symbol: "pencil") { editing = note }
            CaddieAction(title: "Forget", symbol: "minus.circle", destructive: true) { forgetting = note }
        }
        Divider()
        CaddieAction(title: "Forget all cues", symbol: "brain", destructive: true) { clearing = true }
    }
}

private struct SwingCuePreview: View {
    @Environment(\.clubPalette) private var palette
    let draft: SwingThoughtDraft

    var body: some View {
        if let summary = draft.onlinePreview {
            Text("OpenClaw preview").font(.subheadline.weight(.medium)).foregroundStyle(palette.graphite)
            Text(verbatim: summary).font(.subheadline.monospaced())
                .fixedSize(horizontal: false, vertical: true)
        } else if draft.remembered && !draft.cue.isEmpty {
            Text("On this device only. This cue has no shareable summary.")
                .font(.subheadline).foregroundStyle(palette.graphite)
        }
    }
}

struct SwingRewriteReview: View {
    @Environment(\.clubPalette) private var palette
    let proposal: SwingRewrite
    let original: String
    let translationFailed: Bool
    let approve: () -> Void
    let revise: () -> Void

    var body: some View {
        ClubCard(title: "Caddie rewrite", spacing: 8) {
            ParAnswer(notebook: proposal.text).equatable().padding(.vertical, 8)
            Divider()
            DisclosureGroup("Original draft") {
                ParAnswer(notebook: original).equatable().font(.subheadline)
            }
        }
        ClubPanel(spacing: 6) {
            if translationFailed {
                Text("Translation unavailable. Nothing was replaced. Retry or save the original.")
                    .font(.subheadline).foregroundStyle(palette.saddle)
            } else {
                Text("Approval sends the rewrite for translation. Only the final English and Chinese versions will be saved.")
                    .font(.subheadline).foregroundStyle(palette.graphite)
            }
            CaddieAction(title: translationFailed ? "Retry translation" : "Approve & translate",
                         symbol: "checkmark.circle", action: approve)
                .font(palette.displayFont(.headline))
            Divider()
            CaddieAction(title: "Back to draft", symbol: "pencil", action: revise)
        }
    }
}

struct SwingThoughtEditor: View {
    private enum TextMode { case edit, preview, translation }

    @Environment(\.clubPalette) private var palette
    @Environment(\.dismiss) private var dismiss
    @Environment(\.locale) private var locale
    @Environment(\.scenePhase) private var scene
    private let golfer: String?
    private let store: SwingThoughtStore
    private let note: SwingThought?
    private let initial: SwingThoughtDraft
    private var lesson: Bool { store.notebook == .lessons }
    @State private var lessonDate: Date
    @State private var draft: SwingThoughtDraft
    @State private var textMode: TextMode
    @State private var discarding = false
    @State private var deleting = false
    @State private var failed = false
    @State private var connection: ParConnection?
    @State private var request: SwingWriting?
    @State private var proposal: SwingRewrite?
    @State private var failedOperation: SwingWriting.Operation?

    private var language: ClubLanguage { ClubLanguage.match(locale.identifier) }
    private var writeUp: String { draft.text(in: language) }
    private var textChanged: Bool { writeUp != initial.text(in: language) }
    private var finalized: Bool { initial.translation(for: language) != nil }
    private var canTranslate: Bool { connection != nil && writeUp.unicodeScalars.count <= SwingWriting.limit }

    init(golfer: String?, store: SwingThoughtStore, note: SwingThought?) {
        self.golfer = golfer
        self.store = store
        self.note = note
        initial = note?.draft ?? SwingThoughtDraft()
        _draft = State(initialValue: initial)
        _textMode = State(initialValue: note == nil ? .edit : .preview)
        _lessonDate = State(initialValue: note?.date ?? .now)
    }

    private var dirty: Bool {
        textChanged || draft.remembered != initial.remembered ||
            draft.cueOverride != initial.cueOverride || draft.tagOverride != initial.tagOverride ||
            (lesson && note != nil && lessonDate != note?.date)
    }

    private var title: Text {
        if lesson { return note == nil ? Text("New swing lesson") : Text("Edit swing lesson") }
        return note == nil ? Text("New swing thought") : Text("Edit swing thought")
    }

    var body: some View {
        CaddiePage {
            if let request {
                ClubPanel {
                    ProgressView(request.operation == .rewrite ? "Rewriting…" : "Translating…")
                        .frame(maxWidth: .infinity, minHeight: GolfSpace.target)
                    CaddieAction(title: "Stop", symbol: "stop.circle") { self.request = nil }
                }
            } else if let proposal {
                SwingRewriteReview(proposal: proposal, original: writeUp, translationFailed: failedOperation == .translate) {
                    failedOperation = nil
                    request = proposal.translation
                } revise: {
                    self.proposal = nil
                    failedOperation = nil
                }
            } else {
                fields
            }
            if textChanged && draft.canSave && (canTranslate || finalized) {
                CaddieAction(title: finalized ? "Save without translation" : "Save Original",
                             symbol: "iphone") { persist(draft) }
            }
            if request == nil && proposal == nil, let note { deleteAction(note) }
        }
        .navigationTitle(proposal == nil ? title : Text("Review rewrite"))
        #if os(iOS)
        .onAppear { connection = ParConnection.load() }
        #endif
        .onChange(of: language) {
            if textMode == .translation { textMode = .preview }
            request = nil
            proposal = nil
            failedOperation = nil
        }
        .onChange(of: scene) {
            if scene != .active { request = nil }
        }
        .onDisappear { request = nil }
        .task(id: request) { if let request { await run(request) } }
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cancel") {
                    request = nil
                    if dirty { discarding = true } else { dismiss() }
                }.frame(minHeight: GolfSpace.target)
            }
            ToolbarItem(placement: .confirmationAction) {
                if request == nil && proposal == nil {
                    Button("Save", action: save).frame(minHeight: GolfSpace.target)
                        .disabled(!dirty || !draft.canSave || (finalized && textChanged && !canTranslate))
                }
            }
        }
        .interactiveDismissDisabled(dirty)
        .confirmationDialog("Discard unsaved changes?", isPresented: $discarding, titleVisibility: .visible) {
            Button("Discard changes", role: .destructive) { dismiss() }
            Button("Keep editing", role: .cancel) {}
        }
        .alert(lesson ? Text("Couldn’t update this lesson. Your draft is still here.") :
                Text("Couldn’t update this thought. Your draft is still here."), isPresented: $failed) {
            Button("OK", role: .cancel) {}
        }
    }

    @ViewBuilder private var fields: some View {
        ClubCard(title: lesson ? "Coach’s instructions" : "Private note", spacing: 8) {
            if lesson {
                DatePicker("Lesson date", selection: $lessonDate, in: ...Date.now, displayedComponents: .date)
            } else if let note {
                Text(note.date, style: .date).font(.subheadline).foregroundStyle(palette.graphite)
            }
            let translation = draft.translation(for: language)
            Picker(lesson ? "Coach’s instructions" : "Private note", selection: $textMode) {
                Text("Edit").tag(TextMode.edit)
                Text("Preview").tag(TextMode.preview)
                if translation != nil {
                    Text(verbatim: language == .english ? "中文" : "English").tag(TextMode.translation)
                }
            }.pickerStyle(.segmented).labelsHidden()
                .disabled(writeUp.isEmpty)
            if textMode != .edit {
                let displayed = textMode == .translation ? translation ?? writeUp : writeUp
                ParAnswer(notebook: displayed).equatable().padding(.vertical, 8)
            } else {
                CaddieField(title: lesson ? "What did your coach teach you?" : "What did you notice?") {
                    TextField("", text: Binding(get: { writeUp }, set: { value in
                        draft.editText(value, in: language, original: initial)
                        failedOperation = nil
                    }), axis: .vertical)
                        .lineLimit((lesson ? 5 : 3)...)
                }
            }
            if finalized && textChanged && !canTranslate {
                Text("Translation unavailable. Saving without translation removes the previous translation.")
                    .font(.footnote).foregroundStyle(palette.saddle)
            } else if let connection, !writeUp.isEmpty, textMode != .translation {
                if writeUp.unicodeScalars.count > SwingWriting.limit {
                    Text("Too long for Caddie. Save keeps the original on this device.")
                        .font(.footnote).foregroundStyle(palette.graphite)
                } else if textChanged {
                    let host = URL(string: connection.endpoint)?.host ?? connection.endpoint
                    if finalized {
                        Text("Save keeps your wording and sends it to \(host) only for translation.")
                            .font(.footnote).foregroundStyle(palette.graphite)
                    } else {
                        Text("Save sends this text to \(host) for review. Save Original skips Caddie.")
                            .font(.footnote).foregroundStyle(palette.graphite)
                    }
                }
                if note != nil && canTranslate && (finalized || !textChanged) {
                    CaddieAction(title: "Rewrite with Caddie", symbol: "wand.and.stars", action: rewrite)
                        .disabled(!draft.canSave)
                }
                if failedOperation == .translate {
                    Text("Translation unavailable. Your edits are still here. Tap Save to retry.")
                        .font(.footnote).foregroundStyle(palette.saddle)
                } else if failedOperation == .rewrite {
                    Text("Rewrite unavailable. Your draft is unchanged.")
                        .font(.footnote).foregroundStyle(palette.saddle)
                }
            }
            SwingTagsLabel(tags: draft.tags)
            tagPicker
        }
        if lesson {
            ClubPanel { CaddieToggle(title: "Use as coach reference", isOn: $draft.remembered) }
        } else {
            cueEditor
        }
    }

    private func deleteAction(_ note: SwingThought) -> some View {
        CaddieAction(title: lesson ? "Delete lesson" : "Delete thought", symbol: "trash", destructive: true) { deleting = true }
            .confirmationDialog(lesson ? Text("Delete this lesson?") : Text("Delete this note and its cue?"),
                                isPresented: $deleting, titleVisibility: .visible) {
                Button("Delete", role: .destructive) {
                    do { try store.delete(note.id, for: golfer); dismiss() } catch { failed = true }
                }
                Button("Cancel", role: .cancel) {}
            }
    }

    private func save() {
        guard textChanged, canTranslate else {
            persist(draft)
            return
        }
        failedOperation = nil
        request = draft.writingRequest(original: initial, language: language)
    }

    private func rewrite() {
        failedOperation = nil
        request = draft.writingRequest(original: initial, language: language, rewrite: true)
    }

    private func run(_ edit: SwingWriting) async {
        guard !Task.isCancelled, request == edit else { return }
        guard let connection, connection == ParConnection.load(),
              let service = ParChatService(endpoint: connection.endpoint, token: connection.token) else {
            request = nil
            failedOperation = edit.operation
            return
        }
        let config = URLSessionConfiguration.ephemeral
        config.urlCache = nil
        config.httpCookieStorage = nil
        config.urlCredentialStorage = nil
        config.timeoutIntervalForResource = 60
        let session = URLSession(configuration: config)
        defer { session.invalidateAndCancel() }
        let response = await service.editNotebook(edit, session: session)
        guard !Task.isCancelled, request == edit else { return }
        request = nil
        guard connection == ParConnection.load(), let response else {
            failedOperation = edit.operation
            return
        }
        switch edit.operation {
        case .rewrite:
            proposal = SwingRewrite(response: response, to: edit)
            if proposal == nil { failedOperation = .rewrite }
        case .translate:
            let expected = proposal?.translation ?? draft.writingRequest(original: initial, language: language)
            guard expected == edit, let final = draft.translated(edit, from: language, response: response) else {
                failedOperation = .translate
                return
            }
            persist(final)
        }
    }

    private func persist(_ value: SwingThoughtDraft) {
        request = nil
        do {
            try store.save(value, for: golfer, lessonDate: lesson ? lessonDate : nil)
            dismiss()
        } catch { failed = true }
    }

    private var tagPicker: some View {
        DisclosureGroup("Edit tags") {
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 120), alignment: .leading)], alignment: .leading) {
                ForEach(SwingTag.allCases, id: \.self) { tag in
                    let selected = draft.tags.contains(tag)
                    Button {
                        var tags = draft.tags
                        if selected { tags.remove(tag) } else { tags.insert(tag) }
                        draft.tagOverride = tags
                    } label: {
                        HStack {
                            Image(systemName: selected ? "checkmark.square.fill" : "square")
                                .foregroundStyle(palette.accent).accessibilityHidden(true)
                            Text(tag.title).multilineTextAlignment(.leading)
                                .fixedSize(horizontal: false, vertical: true)
                        }
                        .frame(maxWidth: .infinity, minHeight: GolfSpace.target, alignment: .leading)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(selected ? .isSelected : [])
                }
            }
            if draft.tagOverride != nil {
                CaddieAction(title: "Use automatic tags", symbol: "arrow.uturn.backward") { draft.tagOverride = nil }
            }
        }
    }

    private var cueEditor: some View {
        ClubCard(title: "Caddie cue", spacing: 8) {
            CaddieField(title: "Short reminder") {
                TextField("Short reminder", text: Binding(get: { draft.cueOverride ?? draft.cue(in: language) },
                                                         set: { draft.cueOverride = $0 }), axis: .vertical)
            }
            if draft.cue.count > SwingThoughtDraft.cueLimit {
                Text("Keep your cue to \(SwingThoughtDraft.cueLimit) characters or fewer.")
                    .font(.subheadline).foregroundStyle(palette.claret)
            } else if draft.cue.isEmpty && !draft.text.isEmpty {
                Text("No cue yet. Add one or save just the private note.")
                    .font(.subheadline).foregroundStyle(palette.graphite)
            }
            if draft.cueOverride != nil {
                CaddieAction(title: "Use automatic cue", symbol: "arrow.uturn.backward") { draft.cueOverride = nil }
            }
            CaddieToggle(title: "Remember for Hound & Whippet", isOn: $draft.remembered)
            if draft.remembered && !draft.cue.isEmpty {
                SwingCuePreview(draft: draft)
                if draft.onlinePreview != nil {
                    Text("Only this summary can go to OpenClaw for a relevant question when sharing is on in chat.")
                        .font(.subheadline).foregroundStyle(palette.graphite)
                }
            } else {
                Text("Notebook only").font(.subheadline).foregroundStyle(palette.graphite)
            }
        }
    }
}
