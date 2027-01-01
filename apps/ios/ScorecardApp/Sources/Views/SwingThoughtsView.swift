import ScorecardCore
import SwiftUI

struct SwingThoughtsView: View {
    let golfer: String?
    let store: SwingThoughtStore

    var body: some View {
        SwingNotebook(golfer: golfer, store: store)
            .id(golfer.map { Data($0.utf8) })
            .navigationTitle("Swing Thoughts")
    }
}

private extension SwingTag {
    var title: LocalizedStringKey { LocalizedStringKey(rawValue.capitalized) }
}

private struct SwingTagsLabel: View {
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
    let golfer: String?
    let store: SwingThoughtStore
    @State private var editing: Editing?
    @State private var search = ""
    @State private var tag: SwingTag?
    @State private var loadFailed = false

    var body: some View {
        CaddiePage {
            if let golfer {
                Text(verbatim: golfer).font(palette.displayFont(.title2))
            } else {
                Text("Guest · separate profile").font(palette.displayFont(.title2))
            }
            if loadFailed {
                CaddieSection(title: "Notebook") {
                    Text("Couldn’t open your swing notes.")
                    CaddieAction(title: "Try Again", action: load)
                }
            } else {
                CaddieSection(title: "Notebook") {
                    CaddieAction(title: "New swing thought", symbol: "square.and.pencil") {
                        editing = Editing(note: nil)
                    }
                    Text("Write freely. Clubhouse finds tags and a short cue on this device. Saving never sends your note.")
                        .font(.subheadline).foregroundStyle(palette.graphite)
                }
                SwingMemorySection(golfer: golfer, store: store, inNotebook: true)
                entries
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
            let notes = store.notes(for: golfer, search: search, tag: tag)
            CaddieSection(title: "Saved thoughts") {
                CaddieField(title: "Search notes and cues") {
                    TextField("Search notes and cues", text: $search)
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
                    Text("No matching thoughts.").foregroundStyle(palette.graphite)
                    CaddieAction(title: "Clear filters", symbol: "xmark.circle") {
                        search = ""
                        tag = nil
                    }
                }
            }
            LazyVStack(alignment: .leading, spacing: 14) {
                ForEach(notes) { note in
                    VStack(alignment: .leading, spacing: 10) {
                        Text(note.date, style: .date).font(.subheadline).foregroundStyle(palette.graphite)
                        if !note.cue.isEmpty {
                            Text(verbatim: note.cue).font(palette.displayFont(.headline))
                                .fixedSize(horizontal: false, vertical: true)
                        }
                        SwingTagsLabel(tags: note.tags)
                        Text(verbatim: note.text).lineLimit(4)
                        if note.remembered && !note.cue.isEmpty {
                            Label("Remembered by both caddies", systemImage: "checkmark.circle")
                                .font(.subheadline).foregroundStyle(palette.accent)
                        } else {
                            Text("Notebook only").font(.subheadline).foregroundStyle(palette.graphite)
                        }
                        Divider()
                        CaddieAction(title: "Read or edit", symbol: "square.and.pencil", disclosure: true) {
                            editing = Editing(note: note)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading).padding(14).golfSurface(palette)
                }
            }
        }
    }
}

struct SwingMemorySection: View {
    @Environment(\.clubPalette) private var palette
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
        CaddieSection(title: inNotebook ? "Hound & Whippet" : "Swing Thoughts") {
            if cues.isEmpty {
                Text("No remembered cues yet. Both caddies use the same cues.")
                    .font(.subheadline).foregroundStyle(palette.graphite)
            } else {
                if let sharing {
                    CaddieToggle(title: "Share relevant swing cues online", isOn: sharing)
                        .disabled(!cues.contains { $0.onlinePreview != nil })
                    Text("Off by default. Only for this golfer, destination and chat visit. Changing notes turns sharing off. Private notes are never sent.")
                        .font(.subheadline).foregroundStyle(palette.graphite)
                }
                Text("Both caddies can recall up to two relevant cues. Only the previews below can go to OpenClaw when sharing is on in chat.")
                    .font(.subheadline).foregroundStyle(palette.graphite)
                if inNotebook {
                    DisclosureGroup("Remembered cues (\(cues.count))") { cueRows(cues) }
                } else {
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
            Text(verbatim: note.cue).font(palette.displayFont(.headline))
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

struct SwingThoughtEditor: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.dismiss) private var dismiss
    private let golfer: String?
    private let store: SwingThoughtStore
    private let note: SwingThought?
    private let initial: SwingThoughtDraft
    @State private var draft: SwingThoughtDraft
    @State private var discarding = false
    @State private var deleting = false
    @State private var failed = false

    init(golfer: String?, store: SwingThoughtStore, note: SwingThought?) {
        self.golfer = golfer
        self.store = store
        self.note = note
        initial = note?.draft ?? SwingThoughtDraft()
        _draft = State(initialValue: initial)
    }

    private var dirty: Bool {
        draft.text != initial.text || draft.remembered != initial.remembered ||
            draft.cueOverride != initial.cueOverride || draft.tagOverride != initial.tagOverride
    }

    var body: some View {
        CaddiePage {
            CaddieSection(title: "Private note") {
                if let note { Text(note.date, style: .date).font(.subheadline).foregroundStyle(palette.graphite) }
                CaddieField(title: "What did you notice?") {
                    TextField("What did you notice?", text: $draft.text, axis: .vertical)
                        .lineLimit(5...)
                }
                SwingTagsLabel(tags: draft.tags)
                tagPicker
            }
            cueEditor
            if let note {
                CaddieAction(title: "Delete thought", symbol: "trash", destructive: true) { deleting = true }
                    .confirmationDialog("Delete this note and its cue?", isPresented: $deleting, titleVisibility: .visible) {
                        Button("Delete", role: .destructive) {
                            do { try store.delete(note.id, for: golfer); dismiss() } catch { failed = true }
                        }
                        Button("Cancel", role: .cancel) {}
                    }
            }
        }
        .navigationTitle(note == nil ? Text("New swing thought") : Text("Edit swing thought"))
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cancel") {
                    if dirty { discarding = true } else { dismiss() }
                }.frame(minHeight: GolfSpace.target)
            }
            ToolbarItem(placement: .confirmationAction) {
                Button("Save") {
                    do { try store.save(draft, for: golfer); dismiss() } catch { failed = true }
                }.frame(minHeight: GolfSpace.target).disabled(!dirty || !draft.canSave)
            }
        }
        .interactiveDismissDisabled(dirty)
        .confirmationDialog("Discard unsaved changes?", isPresented: $discarding, titleVisibility: .visible) {
            Button("Discard changes", role: .destructive) { dismiss() }
            Button("Keep editing", role: .cancel) {}
        }
        .alert("Couldn’t update this thought. Your draft is still here.", isPresented: $failed) {
            Button("OK", role: .cancel) {}
        }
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
        CaddieSection(title: "Caddie cue") {
            CaddieField(title: "Short reminder") {
                TextField("Short reminder", text: Binding(get: { draft.cueOverride ?? draft.cue },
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
