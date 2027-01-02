import ScorecardCore
import SwiftUI

struct ClubSearchView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.locale) private var locale
    let onStartEdit: () -> Void

    var body: some View {
        let search = ClubSearch(courses: appState.courses, bellwick: CountryClubView.club?.course,
                                archived: appState.archivedRounds) {
            ClubL10n.displayDate($0, locale: locale)
        }
        SearchResults(search: search, onStartEdit: onStartEdit)
    }
}

private struct SearchResults: View {
    @Environment(AppState.self) private var appState
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    @State private var query = ""
    @State private var editing: Entry?
    let search: ClubSearch
    let onStartEdit: () -> Void

    private struct Entry: Identifiable {
        let golfer: String?
        let store: SwingThoughtStore
        let note: SwingThought
        var id: UUID { note.id }
    }

    var body: some View {
        let golfer = appState.selectedGolfer
        let includeNotes = !appState.needsGolferChoice && query.contains(where: { !$0.isWhitespace })
        let results = search.results(for: query,
                                     lessons: includeNotes ? appState.swingLessons.notes(for: golfer) : [],
                                     thoughts: includeNotes ? appState.swingThoughts.notes(for: golfer) : []) {
            ClubL10n.text($0.rawValue.capitalized, locale: locale)
        }
        ClubTabRoot {
            LazyVStack(alignment: .leading, spacing: 0) {
                if results.isEmpty && !results.isBrowsing {
                    ContentUnavailableView("No matches", systemImage: "magnifyingglass",
                                           description: Text("Courses, rounds, lessons or thoughts"))
                } else {
                    notebookResults(results.lessons, store: appState.swingLessons, golfer: golfer)
                    notebookResults(results.thoughts, store: appState.swingThoughts, golfer: golfer)
                    if !results.courses.isEmpty {
                        heading("Courses")
                        ForEach(results.courses) { course in
                            NavigationLink {
                                CourseTeeInfoView(course: course)
                            } label: {
                                row(course.name, detail: course.tees.map(\.name).joined(separator: " · "))
                            }
                            Divider()
                        }
                    }
                    if results.isBrowsing || !results.rounds.isEmpty {
                        heading("Past Rounds")
                        if results.rounds.isEmpty {
                            Text("No past rounds yet").foregroundStyle(palette.graphite)
                        }
                        ForEach(results.rounds) { match in
                            roundLinks(match)
                            Divider()
                        }
                    }
                }
            }
            .padding(.horizontal, 20)
            .padding(.bottom, 20)
            .buttonStyle(.plain)
            .foregroundStyle(palette.ink)
        }
        .scrollDismissesKeyboard(.interactively)
        .clubPage(palette)
        .navigationTitle("Search")
        .navigationBarTitleDisplayMode(.inline)
        .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always),
                    prompt: "Courses, rounds, lessons or thoughts")
        .sheet(item: $editing) { entry in
            NavigationStack {
                SwingThoughtEditor(golfer: entry.golfer, store: entry.store, note: entry.note)
            }
        }
    }

    @ViewBuilder private func notebookResults(_ notes: [SwingThought], store: SwingThoughtStore, golfer: String?) -> some View {
        if !notes.isEmpty {
            heading(store.notebook == .lessons ? "Swing Lessons" : "Swing Thoughts")
            ForEach(notes) { note in
                Button { editing = Entry(golfer: golfer, store: store, note: note) } label: {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(note.date, style: .date).font(.caption).foregroundStyle(palette.graphite)
                        Text(verbatim: ParMarkdown(notebook: note.draft.text(in: ClubLanguage.match(locale.identifier))).plainText)
                            .font(palette.displayFont(.headline)).lineLimit(3)
                        if !note.tags.isEmpty { SwingTagsLabel(tags: note.tags) }
                    }
                    .multilineTextAlignment(.leading)
                    .frame(maxWidth: .infinity, minHeight: GolfSpace.target, alignment: .leading)
                    .padding(.vertical, 10).padding(.trailing, 22)
                    .overlay(alignment: .trailing) {
                        Image(systemName: "chevron.forward").font(.caption.bold()).foregroundStyle(palette.accent)
                            .accessibilityHidden(true)
                    }
                    .contentShape(Rectangle())
                }.accessibilityHint("Read or edit")
                Divider()
            }
        }
    }

    private func heading(_ title: LocalizedStringKey) -> some View {
        Text(title).clubLabel().foregroundStyle(palette.graphite)
            .accessibilityAddTraits(.isHeader)
            .padding(.top, 20)
            .padding(.bottom, 8)
    }

    private func roundLinks(_ match: ClubSearch.RoundMatch) -> some View {
        let round = match.entry.round
        let colors = match.entry.cardPalette(fallback: palette)
        return VStack(alignment: .leading, spacing: 0) {
            Text(round.courseName).font(.club(.title3)).padding(.top, 10)
            Text(match.date).font(.subheadline).foregroundStyle(palette.graphite)
            ForEach(match.slots, id: \.self) { slot in
                let player = round.players[slot]
                NavigationLink {
                    ArchivedRoundMenuView(entry: match.entry, playerSlot: slot, onStartEdit: onStartEdit)
                        .environment(\.clubPalette, colors)
                        .tint(colors.accent)
                } label: {
                    row(player.name, detail: player.tee)
                }
            }
        }
    }

    private func row(_ title: String, detail: String) -> some View {
        HStack {
            VStack(alignment: .leading, spacing: 3) {
                Text(title).font(.headline)
                if !detail.isEmpty {
                    Text(detail).font(.subheadline).foregroundStyle(palette.graphite)
                }
            }
            Spacer()
            Image(systemName: "chevron.right").font(.caption.bold()).foregroundStyle(palette.accent)
                .accessibilityHidden(true)
        }
        .padding(.vertical, 10)
        .frame(minHeight: GolfSpace.target)
        .contentShape(Rectangle())
    }
}
