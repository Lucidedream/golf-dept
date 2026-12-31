import ScorecardCore
import SwiftUI

#if os(iOS)
struct MyGameView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.clubPalette) private var palette
    @Environment(\.locale) private var locale
    @Environment(\.dismiss) private var dismiss
    private let tabRoot: Bool
    @State private var golfer: String?
    @State private var pickedGolfer = false
    @State private var editor: MyGameSummary.Editor?
    @State private var showingCourses = false
    @State private var memoryLoaded = false
    @State private var loadFailed = false

    init() {
        tabRoot = true
    }

    init(golfer: String?) {
        tabRoot = false
        _golfer = State(initialValue: golfer)
    }

    private var defaultGolfer: String? {
        if let round = appState.activeRound, !appState.isEditingArchivedRound {
            let slot = appState.par?.options.slot ?? round.currentPlayer
            if round.enabledPlayerSlots.contains(slot) { return round.players[slot].name }
        }
        return appState.playerGroups.first?.name ?? appState.chats.golfers.compactMap { $0 }.sorted().first
    }

    private var golfers: [String] {
        var names = Set(appState.playerGroups.map(\.name))
        names.formUnion(appState.chats.golfers.compactMap { $0 })
        names.formUnion(appState.coaching.namedGolfers)
        if let round = appState.activeRound {
            names.formUnion(round.enabledPlayerSlots.map { round.players[$0].name })
        }
        if let golfer { names.insert(golfer) }
        return names.sorted()
    }

    var body: some View {
        VStack(spacing: 0) {
            CaddieChoice(title: "Golfer", selection: Binding(get: { golfer }, set: {
                pickedGolfer = true
                golfer = $0
            })) {
                Text(verbatim: golfer ?? String(localized: "Guest · separate profile", locale: locale))
            } choices: {
                Text("Guest · separate profile").tag(String?.none)
                ForEach(golfers, id: \.self) { Text(verbatim: $0).tag(Optional($0)) }
            }
            .padding(.horizontal, 20)
            Divider()
            if memoryLoaded {
                MyGameSummary(
                    memory: appState.chats.memory(for: golfer),
                    profile: appState.performanceProfile(for: golfer),
                    isGuest: golfer == nil,
                    editMemory: { editor = $0 },
                    showCourses: { showingCourses = true },
                    coaching: AnyView(CoachingSection(golfer: golfer).id(golfer)),
                    tabRoot: tabRoot
                )
                .id(golfer)
            } else if loadFailed {
                ContentUnavailableView {
                    Label("Couldn’t load saved chats", systemImage: "exclamationmark.triangle")
                } description: {
                    Text("Your rounds are unaffected. Try opening Ask Caddie again.")
                } actions: {
                    Button("Try Again", action: loadMemory)
                }
            } else {
                ProgressView().frame(maxHeight: .infinity)
            }
        }
        .clubPage(palette)
        .navigationTitle("My Game")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            if !tabRoot {
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
            }
        }
        .navigationDestination(isPresented: $showingCourses) {
            if let golfer {
                GolferCourseHistoryView(golfer: golfer)
                    .clubTabClearance(tabRoot)
            }
        }
        .navigationDestination(item: $editor) { editor in
            let memory = appState.chats.memory(for: golfer)
            CaddieMemoryReview(
                golfer: golfer ?? String(localized: "Guest · separate profile", locale: locale),
                memory: memory, summary: memory.onlineSummary, destination: nil,
                sharingAvailable: false, showsBag: editor != .profile, showsProfile: editor != .bag,
                onlinePerformance: .constant(false), onlineSummary: .constant(false),
                clear: { try appState.chats.clearMemory(for: golfer) },
                saveClub: { try appState.chats.saveClub($0, for: golfer) },
                saveFact: { _ = try appState.chats.saveFact($0, value: $1, for: golfer) },
                forget: { try appState.chats.forgetFact($0, for: golfer) }
            )
            .clubTabClearance(tabRoot)
        }
        .onAppear(perform: loadMemory)
    }

    private func loadMemory() {
        do {
            try appState.chats.load()
            if tabRoot && !pickedGolfer { golfer = defaultGolfer }
            memoryLoaded = true
            loadFailed = false
        } catch {
            loadFailed = true
        }
    }
}

struct CoachingSection: View {
    @Environment(AppState.self) private var appState
    let golfer: String?
    @State private var editing: CoachingPlan?
    @State private var removing: CoachingPlan?
    @State private var failed = false
    @State private var loaded = false
    @State private var loadFailed = false

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            if loaded {
                CoachingOverview(plans: appState.coaching.plans(for: golfer),
                                 edit: { editing = $0 }, remove: { removing = $0 },
                                 evidence: { appState.coachingEvidence($0, golfer: golfer) })
            } else if loadFailed {
                CaddieHeading(title: "Coaching")
                Text("Couldn’t load coaching plans.")
                Button("Try Again", action: load)
            } else {
                ProgressView()
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .onAppear(perform: load)
        .sheet(item: $editing) { plan in
            NavigationStack { CoachingPlanEditor(golfer: golfer, plan: plan) }
        }
        .confirmationDialog("Remove this plan and its practice records?", isPresented: Binding(
            get: { removing != nil }, set: { if !$0 { removing = nil } }
        ), titleVisibility: .visible, presenting: removing) { plan in
            Button("Remove plan", role: .destructive) {
                do { try appState.coaching.remove(plan.id, for: golfer) } catch { failed = true }
            }
        }
        .alert("Couldn’t save coaching changes", isPresented: $failed) { Button("OK", role: .cancel) {} }
    }

    private func load() {
        do { try appState.coaching.load(); loaded = true } catch { loadFailed = true }
    }

}

struct CoachingPlanEditor: View {
    @Environment(AppState.self) private var appState
    let golfer: String?
    let plan: CoachingPlan

    var body: some View {
        CoachingPlanForm(golfer: golfer, plan: plan, evidence: appState.coachingEvidence(plan, golfer: golfer)) {
            try appState.coaching.save($0, for: golfer)
        }
    }
}
#endif

struct CoachingPlanForm: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.dismiss) private var dismiss
    @Environment(\.locale) private var locale
    let golfer: String?
    let plan: CoachingPlan
    let evidence: CoachingEvidence
    let save: (CoachingPlan) throws -> Void
    @State private var title: String
    @State private var recommendation: String
    @State private var focus: CoachingPlan.Focus
    @State private var target: Int
    @State private var status: CoachingPlan.Status
    @State private var reflection: String
    @State private var working: CoachingPlan
    @State private var minutes = 10
    @State private var practiceNote = ""
    @State private var editingPractice: UUID?
    @State private var failed = false

    init(golfer: String?, plan: CoachingPlan, evidence: CoachingEvidence, save: @escaping (CoachingPlan) throws -> Void) {
        self.golfer = golfer
        self.plan = plan
        self.evidence = evidence
        self.save = save
        _title = State(initialValue: plan.title)
        _recommendation = State(initialValue: plan.recommendation)
        _focus = State(initialValue: plan.focus)
        _target = State(initialValue: plan.targetSessions)
        _status = State(initialValue: plan.status)
        _reflection = State(initialValue: plan.reflection)
        _working = State(initialValue: plan)
    }

    var body: some View {
        ScrollViewReader { scroll in
            CaddiePage {
                fields
                practiceSection
                CaddieSection(title: "Reflect on later rounds") {
                    CoachingEvidenceView(evidence: evidence)
                    CaddieField(title: "Private reflection") {
                        TextField("", text: $reflection, axis: .vertical).lineLimit(3...8)
                    }
                }
                Text("Saved only on this phone. Notes, recommendations and reflections are never included in online progress.")
                    .font(.footnote).foregroundStyle(palette.graphite)
            }
            .onChange(of: editingPractice) {
                if editingPractice != nil { scroll.scrollTo("practice", anchor: .top) }
            }
        }
        .navigationTitle("Coaching")
        .toolbar {
            ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
            ToolbarItem(placement: .confirmationAction) {
                Button("Save") {
                    working.edit(title: title, recommendation: recommendation, focus: focus,
                                 targetSessions: target, status: status, reflection: reflection)
                    do {
                        try save(working)
                        dismiss()
                    } catch { failed = true }
                }
                .disabled(title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ||
                          editingPractice != nil || !practiceNote.isEmpty)
            }
        }
        .alert("Couldn’t save coaching changes", isPresented: $failed) { Button("OK", role: .cancel) {} }
    }

    private var fields: some View {
        CaddieSection(title: "Coaching plan") {
            CaddieValue(title: "Golfer", value: golfer ?? String(localized: "Guest · separate profile", locale: locale))
            CaddieField(title: "Goal") {
                TextField("", text: $title, axis: .vertical).font(palette.displayFont(.headline))
            }
            CaddieChoice(title: "Focus", selection: $focus) {
                Text(LocalizedStringKey("coaching.focus." + focus.rawValue))
            } choices: {
                ForEach(CoachingPlan.Focus.allCases, id: \.self) {
                    Text(LocalizedStringKey("coaching.focus." + $0.rawValue)).tag($0)
                }
            }
            Divider()
            CaddieStepper(title: "Target: \(target) practice sessions", value: $target, range: 1...100)
            Divider()
            CaddieChoice(title: "Plan status", selection: $status) {
                Text(LocalizedStringKey("coaching.status." + status.rawValue))
            } choices: {
                ForEach(CoachingPlan.Status.allCases, id: \.self) {
                    Text(LocalizedStringKey("coaching.status." + $0.rawValue)).tag($0)
                }
            }
            Text("Completing the target does not complete the plan automatically.")
                .font(.footnote).foregroundStyle(palette.graphite)
            CaddieField(title: "Recommendation or practice steps") {
                TextField("", text: $recommendation, axis: .vertical)
                    .lineLimit(3...12)
            }
            Group {
                if let caddie = plan.caddie { Text("Saved from \(caddie.rawValue)") }
                else if plan.sourceTurn != nil { Text("Caddie") }
                else { Text("Your own goal") }
            }.font(.subheadline).foregroundStyle(palette.saddle)
        }
    }

    private var practiceSection: some View {
        CaddieSection(title: "Completed practice") {
            VStack(alignment: .leading, spacing: 8) {
                if status == .active || editingPractice != nil || !practiceNote.isEmpty {
                    CaddieStepper(title: "Practice: \(minutes) minutes", value: $minutes, range: 1...600)
                    CaddieField(title: "Private practice note") {
                        TextField("", text: $practiceNote, axis: .vertical)
                    }
                }
                if let editingPractice {
                    CaddieAction(title: "Update practice entry", symbol: "checkmark") {
                        if working.editPractice(editingPractice, minutes: minutes, reflection: practiceNote) {
                            self.editingPractice = nil
                            practiceNote = ""
                        } else { failed = true }
                    }
                    CaddieAction(title: "Cancel") { self.editingPractice = nil; practiceNote = "" }
                } else if status == .active {
                    CaddieAction(title: "Add completed practice", symbol: "plus") {
                        working.edit(title: title, recommendation: recommendation, focus: focus,
                                     targetSessions: target, status: status, reflection: reflection)
                        if working.recordPractice(minutes: minutes, reflection: practiceNote) { practiceNote = "" }
                        else { failed = true }
                    }
                    .disabled(title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
                if editingPractice == nil && !practiceNote.isEmpty {
                    CaddieAction(title: "Cancel") { practiceNote = "" }
                }
                Text("Practice entries and edits are saved only when you tap Save.")
                    .font(.footnote).foregroundStyle(palette.graphite)
            }
            .id("practice")
            if !working.practice.isEmpty {
                Divider()
                DisclosureGroup("Practice history (\(working.practice.count))") {
                    ForEach(working.practice.reversed()) { practice in
                        Divider()
                        Text(practice.date, format: .dateTime.year().month().day()).font(palette.displayFont(.headline))
                        Text("\(practice.minutes) minutes").monospacedDigit().foregroundStyle(palette.saddle)
                        if !practice.reflection.isEmpty { Text(verbatim: practice.reflection).textSelection(.enabled) }
                        CaddieAction(title: "Edit", symbol: "pencil") {
                            editingPractice = practice.id
                            minutes = practice.minutes
                            practiceNote = practice.reflection
                        }
                        CaddieAction(title: "Remove practice entry", symbol: "trash", destructive: true) {
                            working.removePractice(practice.id)
                        }
                    }
                    .disabled(editingPractice != nil || !practiceNote.isEmpty)
                }
            }
        }
    }
}

#if os(iOS)
struct CoachingFollowUp: View {
    @Environment(AppState.self) private var appState
    @Environment(\.clubPalette) private var palette
    @Environment(\.dynamicTypeSize) private var typeSize
    let golfer: String?
    let moment: CoachingPrompt.Moment
    var reviewedDay: UInt16?
    var beforeReview: (() -> Void)? = nil
    @State private var editing: CoachingPlan?
    @State private var failed = false
    @State private var dismissed = false

    var body: some View {
        if !dismissed,
           let prompt = appState.coaching.prompt(for: golfer, moment: moment, reviewedDay: reviewedDay),
           let plan = appState.coaching.plans(for: golfer).first(where: { $0.id == prompt.planID }) {
            VStack(alignment: .leading, spacing: 6) {
                Text(LocalizedStringKey("coaching.focus." + plan.focus.rawValue)).clubLabel().foregroundStyle(palette.saddle)
                Text(moment == .beforeRound ? "A practice focus for this round?" :
                    moment == .afterRound ? "How did practice show up in this round?" : "Ready to revisit your practice plan?")
                    .font(palette.displayFont(.headline))
                let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: 2)) :
                    AnyLayout(HStackLayout(spacing: 12))
                layout {
                    Button("Review coaching") { beforeReview?(); editing = plan }.frame(minHeight: GolfSpace.target)
                    if !typeSize.isAccessibilitySize { Spacer(minLength: 0) }
                    Button("Not now") {
                        do {
                            try appState.coaching.dismiss(prompt, for: golfer)
                            dismissed = true
                        } catch { failed = true }
                    }.foregroundStyle(palette.graphite).frame(minHeight: GolfSpace.target)
                }
                Text("Nothing is sent or recorded by opening this prompt.").font(.footnote).foregroundStyle(palette.graphite)
            }
            .padding(14).golfSurface(palette, textured: true)
            .sheet(item: $editing) { plan in
                NavigationStack { CoachingPlanEditor(golfer: golfer, plan: plan) }
            }
            .alert("Couldn’t save coaching changes", isPresented: $failed) { Button("OK", role: .cancel) {} }
        }
    }
}
#endif

struct MyGameSummary: View {
    enum Editor: Hashable { case profile, bag, memory }
    @Environment(\.clubPalette) private var palette
    let memory: CaddieMemory
    let profile: GolfPerformanceProfile?
    let isGuest: Bool
    let editMemory: (Editor) -> Void
    let showCourses: () -> Void
    var coaching: AnyView? = nil
    var tabRoot = false
    var body: some View {
        CaddiePage(tabRoot: tabRoot) {
            VStack(alignment: .leading, spacing: 6) {
                Text("Your game, in good company.").font(palette.displayFont(.title2)).foregroundStyle(palette.accent)
                Text("A local view of your recorded golf, goals and caddie memory. Nothing is sent by opening My Game.")
                    .font(.subheadline).foregroundStyle(palette.graphite)
                if isGuest {
                    Text("Guest memory is separate from every named golfer. Choose an exact name to see saved scores.")
                        .font(.footnote).foregroundStyle(palette.graphite)
                }
            }
            if let coaching { coaching }
            CaddieSection(title: "Goals & profile") {
                if memory.profileFacts.isEmpty {
                    Text("No goals or profile facts yet. Add only what you want Caddie to remember.")
                        .font(.subheadline).foregroundStyle(palette.graphite)
                } else if let fact = memory.profileFacts.first(where: { $0.id == "goal" }) ?? memory.profileFacts.first {
                    VStack(alignment: .leading, spacing: 3) {
                        Text(LocalizedStringKey(fact.id)).font(.subheadline).foregroundStyle(palette.graphite)
                        Text(LocalizedStringKey(fact.value)).font(palette.displayFont(.title3))
                        Text(fact.source == .confirmed ? "User-confirmed" : "From conversation · not confirmed")
                            .font(.footnote).foregroundStyle(palette.graphite)
                    }
                    .accessibilityElement(children: .combine)
                }
                CaddieAction(title: "Edit goals and profile", symbol: "square.and.pencil", disclosure: true) {
                    editMemory(.profile)
                }
                Divider()
                CaddieAction(title: memory.clubs.isEmpty ? "Edit bag" : "My bag · \(memory.clubs.count) clubs",
                             symbol: "pencil", disclosure: true) { editMemory(.bag) }
                if memory.clubs.isEmpty {
                    Text("No clubs saved. Add your usual carry, not total distance.")
                        .font(.subheadline).foregroundStyle(palette.graphite)
                }
            }
            VStack(alignment: .leading, spacing: 8) {
                CaddieHeading(title: "Performance")
                if let profile, profile.roundCount > 0 {
                    MyGamePerformance(profile: profile)
                        .padding(.horizontal, 14).padding(.vertical, 10).golfSurface(palette, textured: true)
                } else {
                    Text("No scored saved rounds for this golfer.")
                    Text("Finish and save a round, or import an X4 scorecard, using this exact golfer name.")
                        .font(.footnote).foregroundStyle(palette.graphite)
                }
            }
            VStack(alignment: .leading, spacing: 6) {
                CaddieHeading(title: "Course & hole knowledge")
                if let profile, !profile.courseHistory.courses.isEmpty, !isGuest {
                    CaddieAction(title: "Explore course and hole history", symbol: "map",
                                 disclosure: true, action: showCourses)
                } else {
                    Text("No saved course history")
                    Text("Score and save a round for this golfer to build course and hole history.")
                        .font(.footnote).foregroundStyle(palette.graphite)
                }
            }
            VStack(alignment: .leading, spacing: 6) {
                CaddieHeading(title: "Memory & privacy")
                CaddieAction(title: "Review and edit memory", symbol: "brain", disclosure: true) { editMemory(.memory) }
                Text("Online sharing is off by default. Review permissions in Ask Caddie.")
                    .font(.subheadline).foregroundStyle(palette.graphite)
                DisclosureGroup("How sharing works") {
                    Text("Memory, performance, comparison and coaching progress each require separate permission.")
                    Text("Off by default. For this golfer and this destination only, during this chat visit. Changing golfer or destination turns sharing off.")
                    Text("Names are the archive’s golfer identity. Keep different golfers under distinct names; duplicate same-name slots on one card are excluded. Edits and deletions update this history.")
                }.font(.subheadline).foregroundStyle(palette.graphite)
            }
        }
    }
}

struct MyGamePerformance: View {
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    @Environment(\.dynamicTypeSize) private var typeSize
    let profile: GolfPerformanceProfile
    @State private var window = 0

    private var totals: GolfPerformanceProfile.Totals {
        window == 0 ? profile.lifetime : window == 1 ? profile.last10 : profile.last5
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            CaddieChoice(title: "Performance window", selection: $window) {
                Text(window == 0 ? "Lifetime" : window == 1 ? "Last 10" : "Last 5")
            } choices: {
                Text("Lifetime").tag(0)
                Text("Last 10").tag(1)
                Text("Last 5").tag(2)
            }
            Text("\(totals.cards) scored cards · \(totals.partialCards) partial · \(totals.holes) entered holes")
                .font(.subheadline).foregroundStyle(palette.graphite)
            if totals.cards < 5 { Text("Limited sample, not a reliable trend.").font(.footnote).foregroundStyle(palette.saddle) }
            Divider()
            scoring("9-hole complete cards", scoring: profile.scoring9)
            Divider()
            scoring("18-hole complete cards", scoring: profile.scoring18)
            Divider()
            DisclosureGroup("Recorded hole measures") { holeMeasures }
            DisclosureGroup("How scores are counted") {
                Text("Recorded · saved phone and X4 scorecards")
                Text("Recent windows exclude undated and future cards. Each complete-card window uses the latest eligible 9- or 18-hole cards; hole measures use the latest scored cards of either length. Same-day order is unknown.")
                Text("\(profile.undatedCards) undated cards · \(profile.futureDatedCards) future cards excluded from recent windows")
            }.font(.subheadline).foregroundStyle(palette.graphite)
        }
        .monospacedDigit()
    }

    private var holeMeasures: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(
                "These hole measures pool 9- and 18-hole cards, including partial cards. Complete-card scores above stay separate."
            )
            .font(.footnote).foregroundStyle(palette.graphite)
            measure("Fairways hit / answered", value: rate(totals.firHit, totals.firAnswered))
            measure("Greens in regulation / eligible", value: rate(totals.girHit, totals.girEligible))
            measure(
                "Putts / positive-putt hole",
                value: totals.puttingHoles > 0
                    ? number(Double(totals.putts) / Double(totals.puttingHoles)) : unavailable)
            measure("Three-putt holes / positive-putt holes", value: rate(totals.threePutts, totals.puttingHoles))
            measure(
                "Penalty strokes",
                value: totals.holes > 0
                    ? totals.penaltyStrokes.formatted(.number.locale(locale)) : unavailable)
            DisclosureGroup("Scoring patterns") {
                ForEach(0..<6) { index in
                    measure(
                        LocalizedStringKey(
                            ["Eagle or better", "Birdie", "Par", "Bogey", "Double bogey", "Triple bogey or worse"][
                                index]),
                        value: totals.distribution[index].formatted(.number.locale(locale)))
                }
                Text("\(totals.knownParHoles) entered holes with known par").font(.footnote)
                ForEach(0..<3) { index in
                    let par = totals.parPerformance[index]
                    Text(
                        "Par \(index + 3): \(par.holes) holes · \(par.holes > 0 ? GolfStats.formatToPar(par.toPar) : unavailable)"
                    )
                }
            }
            DisclosureGroup("Stroke zones & recovery") {
                Text("\(totals.zoneHoles) holes with valid putting counters")
                measure(
                    "Inside 100, excluding putts",
                    value: totals.zoneHoles > 0
                        ? totals.inside100ExcludingPutts.formatted(.number.locale(locale)) : unavailable)
                measure(
                    "Outside 100",
                    value: totals.zoneHoles > 0
                        ? totals.outside100.formatted(.number.locale(locale)) : unavailable)
                measure(
                    "Putts",
                    value: totals.zoneHoles > 0
                        ? totals.zonePutts.formatted(.number.locale(locale)) : unavailable)
                measure(
                    "Bogey or better after double+",
                    value: rate(totals.recoveredToBogeyOrBetter, totals.recoveryChances))
                Text("Recovery uses consecutive entered holes on the same card with known par.")
                    .font(.footnote)
            }
            Text(
                "\(totals.firAnswered) of \(totals.firEligible) eligible fairways answered · \(totals.puttingHoles) of \(totals.holes) holes with positive putts"
            )
            .font(.footnote)
            Text(
                "Only entered holes count. Zero putts may be missing; GIR needs valid positive putts and known par. No course adjustment or inferred causes."
            )
            .font(.footnote).foregroundStyle(palette.graphite)
        }
        .font(.subheadline)
    }

    private func scoring(_ title: LocalizedStringKey, scoring: GolfPerformanceProfile.Scoring) -> some View {
        let stats = window == 0 ? scoring.lifetime : window == 1 ? scoring.last10 : scoring.last5
        return VStack(alignment: .leading, spacing: 8) {
            Text(title).font(palette.displayFont(.headline))
            if typeSize.isAccessibilitySize {
                Text("\(stats.count) complete cards")
                measure("Average gross", value: stats.average.map(number) ?? unavailable)
                measure("Best gross", value: stats.best?.formatted(.number.locale(locale)) ?? unavailable)
            } else {
                HStack(spacing: 6) {
                    GolfMetric("Rounds", stats.count.formatted(.number.locale(locale)))
                    GolfMetric("Avg", stats.average.map(number) ?? "—")
                        .accessibilityLabel("Average gross").accessibilityValue(stats.average.map(number) ?? unavailable)
                    GolfMetric("Best", stats.best?.formatted(.number.locale(locale)) ?? "—")
                        .accessibilityLabel("Best gross")
                        .accessibilityValue(stats.best?.formatted(.number.locale(locale)) ?? unavailable)
                }
            }
            if totals.cards >= 5 && stats.count > 0 && stats.count < 5 {
                Text("Limited sample, not a reliable trend.").font(.footnote).foregroundStyle(palette.saddle)
            }
        }
    }

    private var unavailable: String { String(localized: "Unavailable", locale: locale) }
    private func number(_ number: Double) -> String {
        number.formatted(.number.locale(locale).precision(.fractionLength(1)))
    }
    private func rate(_ count: Int, _ denominator: Int) -> String {
        guard denominator > 0 else { return unavailable }
        return
            "\(count.formatted(.number.locale(locale)))/\(denominator.formatted(.number.locale(locale))) (\((Double(count) / Double(denominator)).formatted(.percent.locale(locale).precision(.fractionLength(0)))))"
    }
    private func measure(_ title: LocalizedStringKey, value: String) -> some View {
        CaddieValue(title: title, value: value)
    }
}
