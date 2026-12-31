import ScorecardCore
import SwiftUI

struct CoachingOverview: View {
    @Environment(\.clubPalette) private var palette
    let plans: [CoachingPlan]
    let edit: (CoachingPlan) -> Void
    let remove: (CoachingPlan) -> Void
    let evidence: (CoachingPlan) -> CoachingEvidence
    @State var expanded = false

    var body: some View {
        CaddieSection(title: "Coaching") {
            if let focus = plans.last(where: { $0.status == .active }) ?? plans.last {
                if !expanded {
                    CoachingPlanProgress(plan: focus)
                    CaddieAction(title: "Practice, edit & reflect", symbol: "square.and.pencil", disclosure: true) {
                        edit(focus)
                    }
                    Divider()
                }
                DisclosureGroup("Manage plans (\(plans.count))", isExpanded: $expanded) {
                    Text("One plan, both caddies. You choose what to save, practice and change.")
                        .font(.subheadline).foregroundStyle(palette.graphite)
                    ForEach(plans.reversed()) { plan in
                        Divider()
                        CoachingPlanProgress(plan: plan)
                        if !plan.recommendation.isEmpty {
                            Text(verbatim: plan.recommendation).font(.subheadline).lineLimit(4)
                        }
                        CoachingEvidenceView(evidence: evidence(plan))
                        CaddieAction(title: "Practice, edit & reflect", symbol: "square.and.pencil",
                                     disclosure: true) { edit(plan) }
                        CaddieAction(title: "Remove plan", symbol: "trash", destructive: true) { remove(plan) }
                    }
                    Text("Saved only on this phone. Notes, recommendations and reflections are never included in online progress.")
                        .font(.footnote).foregroundStyle(palette.graphite)
                }
                Divider()
            } else {
                Text("No coaching plans yet. Save a recommendation from Ask Caddie or add your own goal.")
                    .font(.subheadline).foregroundStyle(palette.graphite)
            }
            CaddieAction(title: "Add a goal", symbol: "plus") { edit(CoachingPlan(title: "")) }
        }
    }
}

struct CoachingPlanProgress: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.dynamicTypeSize) private var typeSize
    let plan: CoachingPlan
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .firstTextBaseline) {
                Text(LocalizedStringKey("coaching.focus." + plan.focus.rawValue))
                    .foregroundStyle(palette.saddle)
                Spacer(minLength: 4)
                Text(LocalizedStringKey("coaching.status." + plan.status.rawValue))
                    .foregroundStyle(palette.graphite)
            }.clubLabel()
            Text(verbatim: plan.title).font(palette.displayFont(.title3))
                .fixedSize(horizontal: false, vertical: true)
            let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: 3)) :
                AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: 8))
            layout {
                if let caddie = plan.caddie {
                    Text("Saved from \(caddie.rawValue)")
                } else if plan.sourceTurn != nil {
                    Text("Caddie")
                } else {
                    Text("Your own goal")
                }
                if !typeSize.isAccessibilitySize { Spacer(minLength: 0) }
                Text(plan.created, format: .dateTime.year().month().day())
            }
            .font(.subheadline).foregroundStyle(palette.graphite)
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
