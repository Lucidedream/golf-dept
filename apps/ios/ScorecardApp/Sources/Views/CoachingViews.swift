import ScorecardCore
import SwiftUI

struct CoachingDashboard: View {
    @Environment(\.clubPalette) private var palette
    let plans: [CoachingPlan]
    let edit: (CoachingPlan) -> Void
    let log: (CoachingPlan) -> Void
    let manage: () -> Void

    var body: some View {
        ClubCard(title: "Practice") {
            if let plan = plans.last(where: { $0.status == .active }) {
                CoachingPlanProgress(plan: plan, compact: true).padding(.bottom, 12)
                Divider()
                CaddieAction(title: "Log practice", symbol: "plus.circle", disclosure: true) { log(plan) }
            } else {
                CoachingStarterMenu(edit: edit)
                Text("Choose your own plan or start with three 10-minute sessions.")
                    .font(.footnote).foregroundStyle(palette.graphite).padding(.bottom, 8)
            }
            if !plans.isEmpty {
                Divider()
                CaddieAction(title: "All practice plans", symbol: "list.bullet", disclosure: true, action: manage)
            }
        }
    }
}

private struct CoachingStarterMenu: View {
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    let edit: (CoachingPlan) -> Void

    var body: some View {
        Menu {
            starter("Putting", focus: .putting, steps: "Putt to a target from three distances for 10 minutes.")
            starter("Accuracy", focus: .accuracy, steps: "Pick a landing area and practise hitting it for 10 minutes.")
            starter("Approach", focus: .approach, steps: "Choose a target on the green and practise approach shots for 10 minutes.")
            Divider()
            Button("Create custom plan") { edit(CoachingPlan(title: "")) }
        } label: {
            HStack(spacing: 10) {
                Image(systemName: "plus.circle").frame(width: 22)
                    .foregroundStyle(palette.accent).accessibilityHidden(true)
                Text("Start a practice plan").foregroundStyle(palette.ink)
                    .fixedSize(horizontal: false, vertical: true)
                Spacer(minLength: 0)
                Image(systemName: "chevron.down").font(.subheadline.weight(.semibold))
                    .foregroundStyle(palette.graphite).accessibilityHidden(true)
            }
            .multilineTextAlignment(.leading).frame(minHeight: GolfSpace.target).contentShape(Rectangle())
        }
        .menuIndicator(.hidden).buttonStyle(.plain)
    }

    private func starter(_ title: String, focus: CoachingPlan.Focus, steps: String.LocalizationValue) -> some View {
        Button(LocalizedStringKey(title)) {
            edit(.starter(focus: focus, title: ClubL10n.text(title, locale: locale),
                          steps: String(localized: steps, locale: locale)))
        }
    }
}

struct CoachingPracticeForm: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.locale) private var locale
    @Environment(\.dismiss) private var dismiss
    let golfer: String?
    let plan: CoachingPlan
    let save: (Int, String) throws -> Void
    @State private var minutes = 10
    @State private var note = ""
    @State private var failed = false
    @State private var discarding = false
    private var hasChanges: Bool { minutes != 10 || !note.isEmpty }

    var body: some View {
        CaddiePage {
            Text(verbatim: golfer ?? String(localized: "Guest · separate profile", locale: locale))
                .font(palette.displayFont(.title2)).accessibilityAddTraits(.isHeader)
            ClubPanel(spacing: 8) {
                Text(verbatim: plan.title).font(palette.displayFont(.headline)).padding(.top, 6)
                CaddieStepper(title: "Practice: \(minutes) minutes", value: $minutes, range: 1...600)
                CaddieField(title: "Private practice note (optional)") {
                    TextField("", text: $note, axis: .vertical).lineLimit(1...8)
                }
                DisclosureGroup("About practice") {
                    Text("Save records this session immediately for this golfer.")
                    Text("On this phone. Practice notes are never shared online.")
                }.font(.subheadline).foregroundStyle(palette.graphite)
            }
        }
        .navigationTitle("Log practice")
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cancel") { if hasChanges { discarding = true } else { dismiss() } }
            }
            ToolbarItem(placement: .confirmationAction) {
                Button("Save") {
                    do { try save(minutes, note); dismiss() } catch { failed = true }
                }
            }
        }
        .interactiveDismissDisabled(hasChanges)
        .confirmationDialog("Discard unsaved changes?", isPresented: $discarding, titleVisibility: .visible) {
            Button("Discard changes", role: .destructive) { dismiss() }
            Button("Keep editing", role: .cancel) {}
        }
        .alert("Couldn’t save coaching changes", isPresented: $failed) { Button("OK", role: .cancel) {} }
    }
}

struct CoachingOverview: View {
    @Environment(\.clubPalette) private var palette
    let plans: [CoachingPlan]
    let edit: (CoachingPlan) -> Void
    let remove: (CoachingPlan) -> Void
    let evidence: (CoachingPlan) -> CoachingEvidence
    var body: some View {
        ClubPanel { CoachingStarterMenu(edit: edit) }
        LazyVStack(alignment: .leading, spacing: 12) {
            ForEach(plans.reversed()) { plan in
                ClubPanel {
                    Button { edit(plan) } label: {
                        HStack {
                            CoachingPlanProgress(plan: plan, compact: true)
                            Image(systemName: "chevron.forward").font(.footnote)
                                .foregroundStyle(palette.graphite).accessibilityHidden(true)
                        }
                        .multilineTextAlignment(.leading).padding(.bottom, 8).contentShape(Rectangle())
                    }.buttonStyle(.plain).accessibilityHint("Practice, edit & reflect")
                    Divider()
                    DisclosureGroup("Details") {
                        CoachingPlanMetadata(plan: plan)
                        if !plan.recommendation.isEmpty {
                            Text(verbatim: plan.recommendation).font(.subheadline)
                        }
                        CoachingEvidenceView(evidence: evidence(plan))
                        CaddieAction(title: "Remove plan", symbol: "trash", destructive: true) { remove(plan) }
                    }
                }
            }
        }
        DisclosureGroup("About practice") {
            Text("One plan, both caddies. You choose what to save, practice and change.")
            Text("Saved only on this phone. Notes, recommendations and reflections are never included in online progress.")
        }.font(.subheadline).foregroundStyle(palette.graphite)
    }
}

private struct CoachingPlanMetadata: View {
    @Environment(\.clubPalette) private var palette
    let plan: CoachingPlan

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(LocalizedStringKey("coaching.focus." + plan.focus.rawValue)).foregroundStyle(palette.saddle)
            if let caddie = plan.caddie { Text("Saved from \(caddie.rawValue)") }
            else if plan.sourceTurn != nil { Text("Caddie") }
            else { Text("Your own plan") }
            Text(plan.created, format: .dateTime.year().month().day())
        }.font(.subheadline).foregroundStyle(palette.graphite)
    }
}

struct CoachingPlanProgress: View {
    @Environment(\.clubPalette) private var palette
    let plan: CoachingPlan
    var compact = false
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            if !compact || plan.status != .active {
                Text(LocalizedStringKey("coaching.status." + plan.status.rawValue))
                    .clubLabel().foregroundStyle(palette.saddle)
            }
            Text(verbatim: plan.title).font(compact ? .club(.headline) : palette.displayFont(.title3))
                .fixedSize(horizontal: false, vertical: true)
            if !compact { CoachingPlanMetadata(plan: plan) }
            ProgressView(value: Double(min(plan.practice.count, plan.targetSessions)), total: Double(plan.targetSessions))
                .progressViewStyle(CoachingProgressStyle())
                .tint(palette.accent)
                .accessibilityLabel("Practice progress")
            Text("\(plan.practice.count) of \(plan.targetSessions) practice sessions")
                .font(.subheadline.monospacedDigit()).foregroundStyle(palette.ink)
        }
        .padding(.top, 4)
    }
}

private struct CoachingProgressStyle: ProgressViewStyle {
    @Environment(\.clubPalette) private var palette
    func makeBody(configuration: Configuration) -> some View {
        GeometryReader { proxy in
            Capsule().fill(palette.rule)
                .overlay(alignment: .leading) {
                    Capsule().fill(.tint)
                        .frame(width: proxy.size.width * (configuration.fractionCompleted ?? 0))
                }
        }
        .frame(height: 6)
    }
}

struct CoachingEvidenceView: View {
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    let evidence: CoachingEvidence
    @State var expanded = false
    var body: some View {
        DisclosureGroup("Recorded evidence · before & after", isExpanded: $expanded) {
            window("Before plan", evidence.before)
            Divider()
            window("After plan", evidence.after)
            Text("Same-day, undated and future cards are excluded. Partial cards contribute only entered-hole measures. Edits and deletions update this evidence.")
                .font(.footnote).foregroundStyle(palette.graphite)
            Text("Small samples are not reliable trends. These observations cannot show that practice caused a change.")
                .font(.footnote).foregroundStyle(palette.graphite)
        }
        .disclosureGroupStyle(CaddieDisclosureStyle())
    }

    private func window(_ label: LocalizedStringKey, _ value: CoachingEvidence.Window) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(label).clubLabel().foregroundStyle(palette.saddle)
            Text("\(value.cards) cards · \(value.holes) scored holes").font(palette.displayFont(.headline))
            if value.holes > 0 {
                CaddieValue(title: "Putts / valid putting hole", value: fraction(value.putts, value.puttingHoles))
                CaddieValue(title: "Fairways hit / answered", value: fraction(value.fairwaysHit, value.fairwaysAnswered))
                CaddieValue(title: "Greens in regulation / eligible", value: fraction(value.greensHit, value.greensEligible))
                CaddieValue(title: "Penalty strokes", value: value.penalties.formatted(.number.locale(locale)))
                Text("9-hole complete cards: \(value.complete9) · Average: \(average(value.average9))")
                Text("18-hole complete cards: \(value.complete18) · Average: \(average(value.average18))")
            } else {
                Text("No qualifying cards in this period.").foregroundStyle(palette.graphite)
            }
        }
        .font(.subheadline.monospacedDigit()).padding(.vertical, 4)
    }

    private func fraction(_ count: Int, _ total: Int) -> String {
        total > 0 ? "\(count) / \(total)" : String(localized: "Unavailable", locale: locale)
    }

    private func average(_ value: Double?) -> String {
        value?.formatted(.number.locale(locale).precision(.fractionLength(1))) ??
            String(localized: "Unavailable", locale: locale)
    }
}

struct CoachingSharingPanel: View {
    @Environment(\.clubPalette) private var palette
    let progress: CoachingProgress
    let destination: String?
    @Binding var consent: Bool
    @State var expanded = false

    var body: some View {
        DisclosureGroup(isExpanded: $expanded) {
            VStack(alignment: .leading, spacing: 10) {
                CaddieDestination(endpoint: destination)
                CaddieToggle(title: "Share coaching progress online", isOn: $consent).disabled(destination == nil)
                Text("Only anonymous focus, status, practice counts and recorded before/after measures can be shared. No goals, recommendation text, practice notes, reflections, names or dates.")
                    .font(.subheadline)
                Text("Includes practice minutes and scorecard measures for up to ten recent plans. Requires a bridge with golf tools; legacy requests never include progress.")
                    .font(.footnote).foregroundStyle(palette.graphite)
                DisclosureGroup("Preview anonymous progress") {
                    ForEach(progress.facts.indices, id: \.self) { index in
                        Text(verbatim: progress.facts[index]).font(.subheadline.monospacedDigit()).textSelection(.enabled)
                    }
                }
                Text("Off by default. Applies only when you send, for this golfer, chat visit and destination. Both caddies use the same local plan. Advice and the data preview are in English.")
                    .font(.footnote).foregroundStyle(palette.graphite)
            }
            .padding(14).golfSurface(palette)
        } label: {
            VStack(alignment: .leading) {
                Text("Coaching progress & privacy")
                if consent { Text("Sharing on").font(.subheadline).foregroundStyle(palette.saddle) }
            }
        }
        .disclosureGroupStyle(CaddieDisclosureStyle()).foregroundStyle(palette.ink).tint(palette.accent)
    }
}
