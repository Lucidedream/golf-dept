import ScorecardCore
import SwiftUI

#if os(iOS)
import UIKit

struct MyGameView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.clubPalette) private var palette
    @Environment(\.locale) private var locale
    @Environment(\.dismiss) private var dismiss
    private let tabRoot: Bool
    @State private var golfer: String?
    @State private var unresolved = false
    @State private var showingLessons = false
    @State private var showingThoughts = false
    @State private var videoLibrary: VideoLibrary?

    private struct VideoLibrary: Hashable {
        let golfer: String?
    }
    @State private var editor: MyGameSummary.Editor?
    @State private var showingCourses = false
    @State private var showingRounds = false
    @State private var performanceWindow: GolfPerformanceProfile.FormWindow?
    @State private var choosingGolfer = false
    @State private var review: MyGameRound?
    @State private var routeAnchor = MyGameRouteAnchor()
    @State private var memoryLoaded = false
    @State private var loadFailed = false

    init() {
        tabRoot = true
    }

    init(golfer: String?, needsChoice: Bool = false) {
        tabRoot = false
        _golfer = State(initialValue: golfer)
        _unresolved = State(initialValue: needsChoice)
    }

    private var selected: String? { tabRoot ? appState.selectedGolfer : golfer }
    private var needsChoice: Bool { tabRoot ? appState.needsGolferChoice : unresolved }
    private var latest: MyGameRound? {
        selected.flatMap { appState.latestRound(for: $0) }.map { MyGameRound(entry: $0.entry, slot: $0.slot) }
    }
    private var pending: MyGameRound? {
        selected.flatMap { appState.newX4Round(for: $0) }.map { MyGameRound(entry: $0.entry, slot: $0.slot) }
    }

    var body: some View {
        VStack(spacing: 0) {
            if memoryLoaded {
                MyGameSummary(
                    memory: needsChoice ? CaddieMemory() : appState.golfMemory(for: selected),
                    profile: appState.performanceProfile(for: selected),
                    editMemory: { editor = $0 },
                    showCourses: { showingCourses = true },
                    coaching: AnyView(CoachingSection(golfer: selected, tabRoot: tabRoot)),
                    tabRoot: tabRoot, golfer: selected, isMe: selected != nil && selected == appState.meGolfer,
                    needsChoice: needsChoice,
                    hasLiveRound: appState.activeRound != nil,
                    chooseGolfer: { choosingGolfer = true },
                    showLessons: { showingLessons = true },
                    showThoughts: { showingThoughts = true },
                    showVideos: openVideos,
                    latest: latest, pending: pending, openRound: { review = $0 },
                    allRounds: { showingRounds = true }, fullPerformance: { performanceWindow = $0 },
                    scan: { route(appState.requestMyGameScan) }, score: { route(appState.requestMyGameRound) }
                )
                .id(selected.map { Data($0.utf8) })
            } else if loadFailed {
                ContentUnavailableView {
                    Label("Couldn’t load saved chats", systemImage: "exclamationmark.triangle")
                } description: {
                    Text("Your rounds are unaffected. Try opening Ask Caddie again.")
                } actions: {
                    Button("Try Again", action: loadMemory)
                    if needsChoice {
                        Button("Choose a golfer") { choosingGolfer = true }
                    } else {
                        Button("Swing Lessons") { showingLessons = true }
                        Button("Swing Thoughts") { showingThoughts = true }
                        Button("Swing Videos", action: openVideos)
                    }
                }
            } else {
                ProgressView().frame(maxHeight: .infinity)
            }
        }
        .clubPage(palette)
        .background { if !tabRoot { routeAnchor.frame(width: 0, height: 0) } }
        .navigationTitle("My Game")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            if !tabRoot {
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
            }
        }
        .sheet(isPresented: $choosingGolfer) {
            NavigationStack {
                golferChooser
            }
        }
        .navigationDestination(item: $review) { item in
            CaddieRoundReviewView(entry: item.entry, playerSlot: item.slot, caddie: .preferred(), showsClose: false)
                .clubTabClearance(tabRoot)
        }
        .navigationDestination(isPresented: $showingRounds) {
            rounds
        }
        .navigationDestination(isPresented: $showingLessons) {
            if !needsChoice {
                SwingThoughtsView(golfer: selected, store: appState.swingLessons)
                    .clubTabClearance(tabRoot)
            }
        }
        .navigationDestination(isPresented: $showingThoughts) {
            if !needsChoice {
                SwingThoughtsView(golfer: selected, store: appState.swingThoughts)
                    .clubTabClearance(tabRoot)
            }
        }
        .navigationDestination(item: $videoLibrary) { library in
            SwingVideosView(golfer: library.golfer, tabRoot: tabRoot)
        }
        .navigationDestination(item: $performanceWindow) { window in
            CaddiePage {
                if let profile = appState.performanceProfile(for: selected) {
                    MyGamePerformance(profile: profile, window: window)
                }
            }.clubTabClearance(tabRoot).navigationTitle("Full performance")
        }
        .navigationDestination(isPresented: $showingCourses) {
            if let selected {
                GolferCourseHistoryView(golfer: selected)
                    .clubTabClearance(tabRoot)
            }
        }
        .navigationDestination(item: $editor) { editor in
            let memory = appState.golfMemory(for: selected)
            CaddieMemoryReview(
                golfer: selected ?? String(localized: "Guest · separate profile", locale: locale),
                memory: memory, summary: memory.onlineSummary, destination: nil,
                sharingAvailable: false, showsBag: editor != .profile, showsProfile: editor != .bag,
                swing: SwingMemorySection(golfer: selected, store: appState.swingThoughts),
                onlinePerformance: .constant(false), onlineSummary: .constant(false),
                clear: { try appState.clearGolfMemory(for: selected) },
                saveClub: { try appState.chats.saveClub($0, for: selected) },
                saveFact: { _ = try appState.chats.saveFact($0, value: $1, for: selected) },
                forget: { try appState.chats.forgetFact($0, for: selected) }
            )
            .id(selected.map { Data($0.utf8) })
            .clubTabClearance(tabRoot)
        }
        .onAppear(perform: loadMemory)
    }

    private var golferChooser: some View {
        let names = Set(appState.golferNames + [selected, appState.meGolfer].compactMap { $0 })
        return List {
            ForEach(names.sorted(), id: \.self) { name in
                HStack(spacing: 8) {
                    Button { choose(name) } label: {
                        HStack {
                            Text(verbatim: name).font(palette.displayFont(.headline))
                            Spacer()
                            if name == appState.meGolfer { Text("Me").clubLabel().foregroundStyle(palette.saddle) }
                            if name == selected { Image(systemName: "checkmark").accessibilityHidden(true) }
                        }.frame(minHeight: GolfSpace.target).contentShape(Rectangle())
                    }
                    .accessibilityAddTraits(name == selected ? .isSelected : [])
                    Menu {
                        if name == appState.meGolfer {
                            Button("Clear Me", role: .destructive) { appState.rememberGolfer(nil) }
                        } else {
                            Button("This is me") {
                                appState.rememberGolfer(name)
                                choose(name)
                            }
                        }
                    } label: {
                        Image(systemName: "ellipsis.circle").frame(width: GolfSpace.target, height: GolfSpace.target)
                    }
                    .accessibilityLabel(name == appState.meGolfer ? Text("Clear Me") : Text("This is me"))
                    .accessibilityValue(Text(verbatim: name))
                }
                .buttonStyle(.borderless)
            }
            Button { choose(nil) } label: {
                HStack {
                    Text("Guest · separate profile")
                    Spacer()
                    if selected == nil && !needsChoice {
                        Image(systemName: "checkmark").accessibilityHidden(true)
                    }
                }.frame(minHeight: GolfSpace.target)
            }
            .accessibilityAddTraits(selected == nil && !needsChoice ? .isSelected : [])
        }
        .clubList(palette)
        .navigationTitle("Choose a golfer")
        .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { choosingGolfer = false } } }
    }

    private var rounds: some View {
        let items = appState.archivedRounds.compactMap { entry -> MyGameRound? in
            guard let selected, let slot = GolferSelectionPolicy.scoredSlot(in: entry, golfer: selected) else { return nil }
            return MyGameRound(entry: entry, slot: slot)
        }
        let newID = pending?.id
        return CaddiePage {
            if let selected { Text(verbatim: selected).font(palette.displayFont(.title2)) }
            if items.isEmpty { Text("No scored saved rounds for this golfer.") }
            LazyVStack(alignment: .leading, spacing: 14) {
                ForEach(items) { item in
                    NavigationLink {
                        CaddieRoundReviewView(entry: item.entry, playerSlot: item.slot, caddie: .preferred(), showsClose: false)
                            .clubTabClearance(tabRoot)
                    } label: {
                        ClubPanel { MyGameRoundLabel(item: item, isNew: item.id == newID) }
                            .contentShape(Rectangle())
                    }.buttonStyle(.plain).accessibilityHint("Review round")
                }
            }
        }.clubTabClearance(tabRoot).navigationTitle("All rounds")
    }

    private func openVideos() {
        guard !needsChoice else { return }
        appState.voice.stop()
        videoLibrary = VideoLibrary(golfer: selected)
    }

    private func choose(_ name: String?) {
        unresolved = false
        if tabRoot { appState.selectGolfer(name) } else { golfer = name }
        choosingGolfer = false
    }

    private func route(_ action: @escaping () -> Void) {
        if tabRoot { action() } else { routeAnchor.returnHome(action) }
    }

    private func loadMemory() {
        do {
            try appState.chats.load()
            memoryLoaded = true
            loadFailed = false
        } catch {
            loadFailed = true
        }
    }
}

// Ask Caddie can itself be a sheet over full-screen scoring. Unwind just this
// presentation chain before Home presents the scanner or resumes the round.
private struct MyGameRouteAnchor: UIViewControllerRepresentable {
    private let controller = UIViewController()

    func makeUIViewController(context: Context) -> UIViewController { controller }
    func updateUIViewController(_ uiViewController: UIViewController, context: Context) {}

    func returnHome(_ action: @escaping () -> Void) {
        var host = controller
        while let presenter = host.presentingViewController { host = presenter }
        if host === controller { action() }
        else { host.dismiss(animated: true, completion: action) }
    }
}

struct CoachingSection: View {
    @Environment(AppState.self) private var appState
    let golfer: String?
    let tabRoot: Bool
    @State private var editing: CoachingPlan?
    @State private var logging: CoachingPlan?
    @State private var managing = false
    @State private var loaded = false
    @State private var loadFailed = false

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            if loaded {
                CoachingDashboard(plans: appState.coaching.plans(for: golfer),
                                  edit: { editing = $0 }, log: { logging = $0 },
                                  manage: { managing = true })
            } else if loadFailed {
                ClubCard(title: "Practice") {
                    Text("Couldn’t load coaching plans.")
                    Button("Try Again", action: load).frame(minHeight: GolfSpace.target)
                }
            } else {
                ProgressView()
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .onAppear(perform: load)
        .sheet(item: $editing) { plan in
            NavigationStack { CoachingPlanEditor(golfer: golfer, plan: plan) }
        }
        .sheet(item: $logging) { plan in
            NavigationStack {
                CoachingPracticeForm(golfer: golfer, plan: plan) { minutes, note in
                    try appState.coaching.recordPractice(planID: plan.id, for: golfer, minutes: minutes, reflection: note)
                }
            }
        }
        .navigationDestination(isPresented: $managing) {
            CoachingPlanList(golfer: golfer).clubTabClearance(tabRoot)
        }
    }

    private func load() {
        do { try appState.coaching.load(); loaded = true } catch { loadFailed = true }
    }
}

private struct CoachingPlanList: View {
    @Environment(AppState.self) private var appState
    let golfer: String?
    @State private var editing: CoachingPlan?
    @State private var removing: CoachingPlan?
    @State private var failed = false

    var body: some View {
        CaddiePage {
            CoachingOverview(plans: appState.coaching.plans(for: golfer),
                             edit: { editing = $0 }, remove: { removing = $0 },
                             evidence: { appState.coachingEvidence($0, golfer: golfer) })
        }
        .navigationTitle("Practice plans")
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
    @State private var discarding = false
    @State private var discardingEntry = false

    private var pendingPractice: Bool { editingPractice != nil || minutes != 10 || !practiceNote.isEmpty }
    private var hasChanges: Bool {
        title != plan.title || recommendation != plan.recommendation || focus != plan.focus ||
        target != plan.targetSessions || status != plan.status || reflection != plan.reflection ||
        working.practice != plan.practice || pendingPractice
    }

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
                ClubPanel {
                    DisclosureGroup("Reflect on later rounds") {
                        CoachingEvidenceView(evidence: evidence)
                        CaddieField(title: "Private reflection") {
                            TextField("", text: $reflection, axis: .vertical).lineLimit(2...8)
                        }
                        Text("Saved only on this phone. Notes, recommendations and reflections are never included in online progress.")
                            .font(.footnote).foregroundStyle(palette.graphite)
                    }
                }
            }
            .onChange(of: editingPractice) {
                if editingPractice != nil { scroll.scrollTo("practice", anchor: .top) }
            }
        }
        .navigationTitle("Practice plan")
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cancel") { if hasChanges { discarding = true } else { dismiss() } }
            }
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
                          pendingPractice)
            }
        }
        .interactiveDismissDisabled(hasChanges)
        .confirmationDialog("Discard unsaved changes?", isPresented: $discarding, titleVisibility: .visible) {
            Button("Discard changes", role: .destructive) { dismiss() }
            Button("Keep editing", role: .cancel) {}
        }
        .alert("Couldn’t save coaching changes", isPresented: $failed) { Button("OK", role: .cancel) {} }
    }

    private var fields: some View {
        ClubPanel(spacing: 8) {
            CaddieValue(title: "Golfer", value: golfer ?? String(localized: "Guest · separate profile", locale: locale))
            CaddieField(title: "Plan title") {
                TextField("", text: $title, axis: .vertical).lineLimit(1...3).font(palette.displayFont(.headline))
                    .onChange(of: title) { title = String(title.prefix(120)) }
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
            .disabled(pendingPractice)
            CaddieField(title: "Recommendation or practice steps") {
                TextField("", text: $recommendation, axis: .vertical)
                    .lineLimit(2...12)
            }
            DisclosureGroup("About this plan") {
                if let caddie = plan.caddie { Text("Saved from \(caddie.rawValue)") }
                else if plan.sourceTurn != nil { Text("Caddie") }
                else { Text("Your own plan") }
                Text("Completing the target does not complete the plan automatically.")
            }.font(.subheadline).foregroundStyle(palette.graphite)
        }
    }

    private var practiceSection: some View {
        ClubCard(title: "Completed practice", spacing: 8) {
            VStack(alignment: .leading, spacing: 8) {
                if status == .active || pendingPractice {
                    CaddieStepper(title: "Practice: \(minutes) minutes", value: $minutes, range: 1...600)
                    CaddieField(title: "Private practice note") {
                        TextField("", text: $practiceNote, axis: .vertical)
                    }
                }
                if let editingPractice {
                    CaddieAction(title: "Update entry in draft", symbol: "checkmark") {
                        if working.editPractice(editingPractice, minutes: minutes, reflection: practiceNote) {
                            clearPendingPractice()
                        } else { failed = true }
                    }
                } else if status == .active {
                    CaddieAction(title: "Add entry to draft", symbol: "plus") {
                        working.edit(title: title, recommendation: recommendation, focus: focus,
                                     targetSessions: target, status: status, reflection: reflection)
                        if working.recordPractice(minutes: minutes, reflection: practiceNote) { clearPendingPractice() }
                        else { failed = true }
                    }
                    .disabled(title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
                if pendingPractice {
                    Text("Pending entry: add or update it before saving the plan.")
                        .font(.footnote).foregroundStyle(palette.saddle)
                    CaddieAction(title: "Discard pending entry", destructive: true) { discardingEntry = true }
                        .confirmationDialog("Discard pending entry?", isPresented: $discardingEntry, titleVisibility: .visible) {
                            Button("Discard changes", role: .destructive, action: clearPendingPractice)
                            Button("Keep editing", role: .cancel) {}
                        }
                }
                if working.practice != plan.practice {
                    Text("Practice entries and edits are saved only when you tap Save.")
                        .font(.footnote).foregroundStyle(palette.graphite)
                }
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
                    .disabled(pendingPractice)
                }
            }
        }
    }

    private func clearPendingPractice() {
        editingPractice = nil
        practiceNote = ""
        minutes = 10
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
    let editMemory: (Editor) -> Void
    let showCourses: () -> Void
    let coaching: AnyView
    var tabRoot = false
    var golfer: String? = nil
    var isMe = false
    var needsChoice = false
    var hasLiveRound = false
    let chooseGolfer: () -> Void
    let showLessons: () -> Void
    let showThoughts: () -> Void
    let showVideos: () -> Void
    var latest: MyGameRound? = nil
    var pending: MyGameRound? = nil
    let openRound: (MyGameRound) -> Void
    let allRounds: () -> Void
    let fullPerformance: (GolfPerformanceProfile.FormWindow) -> Void
    let scan: () -> Void
    let score: () -> Void

    var body: some View {
        CaddiePage(tabRoot: tabRoot) {
            if needsChoice {
                ClubCard(title: "Golfer") {
                    CaddieAction(title: "Choose a golfer", symbol: "person.2", disclosure: true, action: chooseGolfer)
                    Text("Guest memory is separate from every named golfer. Choose an exact name to see saved scores.")
                        .font(.subheadline).foregroundStyle(palette.graphite).padding(.bottom, 8)
                    Divider()
                    sharing
                }
            } else {
                identity
                if let latest {
                    roundSection(latest)
                } else {
                    startCard
                }
                ClubCard(title: "My Swing") {
                    CaddieAction(title: "Swing Lessons", symbol: "book.closed", disclosure: true, action: showLessons)
                    Divider()
                    CaddieAction(title: "Swing Videos", symbol: "video.fill", disclosure: true, action: showVideos)
                    Divider()
                    CaddieAction(title: "Swing Thoughts", symbol: "square.and.pencil", disclosure: true, action: showThoughts)
                }
                if latest != nil, let profile, profile.roundCount > 0 {
                    MyGameRecentForm(profile: profile, fullPerformance: fullPerformance)
                        .id(profile.defaultFormWindow)
                }
                coaching
                details
            }
            Text("On this phone. Nothing is sent by opening My Game.")
                .font(.footnote).foregroundStyle(palette.graphite)
        }
    }

    private var identity: some View {
        Button(action: chooseGolfer) {
            let name = HStack(alignment: .firstTextBaseline) {
                if let golfer { Text(verbatim: golfer) } else { Text("Guest · separate profile") }
                if isMe { Text("Me").clubLabel().foregroundStyle(palette.saddle) }
            }.font(palette.displayFont(.title2))
            let change = Text("Change").font(.subheadline.weight(.semibold)).foregroundStyle(palette.accent)
            ViewThatFits(in: .horizontal) {
                HStack { name.fixedSize(); Spacer(); change.fixedSize() }
                VStack(alignment: .leading, spacing: 4) { name; change }
            }
            .multilineTextAlignment(.leading)
            .frame(maxWidth: .infinity, minHeight: GolfSpace.target, alignment: .leading)
            .contentShape(Rectangle())
        }.buttonStyle(.plain).accessibilityHint("Choose a golfer")
    }

    private func roundSection(_ latest: MyGameRound) -> some View {
        ClubCard(title: "Last Round") {
            Button { openRound(latest) } label: {
                MyGameRoundLabel(item: latest, isNew: latest.id == pending?.id)
            }.buttonStyle(.plain).accessibilityHint("Review round")
            if let pending, pending.id != latest.id {
                Divider()
                Button { openRound(pending) } label: {
                    MyGameRoundLabel(item: pending, isNew: true)
                }.buttonStyle(.plain).accessibilityHint("Review round")
            }
            Divider()
            CaddieAction(title: "All rounds", symbol: "rectangle.stack", disclosure: true, action: allRounds)
            if golfer != nil, profile?.courseHistory.courses.isEmpty == false {
                Divider()
                CaddieAction(title: "Course history", symbol: "map", disclosure: true, action: showCourses)
            }
        }
    }

    private var startCard: some View {
        ClubCard(title: "Start your game book") {
            Text("A round, a few clubs, a little practice. Start anywhere.")
                .font(.subheadline).foregroundStyle(palette.graphite).padding(.vertical, 8)
            Divider()
            CaddieAction(title: "Scan an X4 card", symbol: "qrcode.viewfinder", disclosure: true, action: scan)
            Divider()
            CaddieAction(title: hasLiveRound ? "Resume Round" : "Score a round", symbol: "flag", disclosure: true, action: score)
            if memory.clubs.isEmpty {
                Divider()
                CaddieAction(title: "Set up my bag", symbol: "bag", disclosure: true) { editMemory(.bag) }
            }
        }
    }

    private var details: some View {
        ClubCard(title: "Profile") {
            if latest != nil || !memory.clubs.isEmpty {
                CaddieAction(title: "My bag · \(memory.clubs.count) clubs", symbol: "bag", disclosure: true) {
                    editMemory(.bag)
                }
                Divider()
            }
            CaddieAction(title: "Target & profile", symbol: "person.crop.circle", disclosure: true) { editMemory(.profile) }
            Divider()
            sharing
        }
    }

    private var sharing: some View {
        DisclosureGroup {
            if !needsChoice {
                CaddieAction(title: "Review and edit memory", symbol: "brain", disclosure: true) { editMemory(.memory) }
                Text("Guest memory is separate from every named golfer. Choose an exact name to see saved scores.")
            }
            Text("Online sharing is off by default. Review permissions in Ask Caddie.")
            Text("Golf summary, swing cues, performance, comparison and coaching progress each require separate permission.")
            Text("Off by default. For this golfer and this destination only, during this chat visit. Changing golfer or destination turns sharing off.")
            Text("Names are the archive’s golfer identity. Keep different golfers under distinct names; duplicate same-name slots on one card are excluded. Edits and deletions update this history.")
        } label: {
            HStack(spacing: 10) {
                Image(systemName: "lock").frame(width: 22).foregroundStyle(palette.accent).accessibilityHidden(true)
                Text("Memory & sharing").foregroundStyle(palette.ink)
            }.font(.body)
        }.font(.subheadline).foregroundStyle(palette.graphite)
    }
}

struct MyGameRound: Identifiable, Hashable {
    let entry: ArchivedRoundEntry
    let slot: Int
    var id: String { "\(entry.filename)|\(slot)" }
    static func == (lhs: Self, rhs: Self) -> Bool { lhs.entry == rhs.entry && lhs.slot == rhs.slot }
    func hash(into hasher: inout Hasher) { hasher.combine(id) }
}

struct MyGameRoundLabel: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.locale) private var locale
    let item: MyGameRound
    let isNew: Bool

    var body: some View {
        let round = item.entry.round
        let score = round.players[item.slot].score
        let entered = (0..<round.holeCount).filter { score.isEntered(hole: $0) }
        let known = entered.filter { (3...6).contains(round.par[$0]) }
        let relative = known.isEmpty ? nil : known.reduce(0) { $0 + GolfStats.scoreVsPar(round, score, hole: $1) }
        VStack(alignment: .leading, spacing: 0) {
            ClubRoundRow(course: round.courseName, gross: GolfStats.score(round, score), toPar: relative) {
                if isNew {
                    Text("New from X4").clubLabel().foregroundStyle(palette.saddle)
                }
                Text(verbatim: round.displayDate(locale: locale))
                Text("Thru \(entered.count) of \(round.holeCount)").monospacedDigit()
            }
            if !known.isEmpty && known.count != entered.count {
                Text("\(known.count) entered holes with known par").font(.footnote).foregroundStyle(palette.graphite)
                    .padding(.bottom, 8)
            }
            if entered.count != round.holeCount {
                Text("Partial card · entered holes only").font(.footnote).foregroundStyle(palette.saddle)
                    .padding(.bottom, 8)
            }
        }
        .multilineTextAlignment(.leading).contentShape(Rectangle())
    }
}

private struct FormWindowPicker: View {
    @Environment(\.dynamicTypeSize) private var typeSize
    @Binding var window: GolfPerformanceProfile.FormWindow

    var body: some View {
        let picker = Picker("Performance window", selection: $window) {
            Text("Last 5").tag(GolfPerformanceProfile.FormWindow.last5)
            Text("Last 10").tag(GolfPerformanceProfile.FormWindow.last10)
            Text("Lifetime").tag(GolfPerformanceProfile.FormWindow.lifetime)
        }
        if typeSize.isAccessibilitySize {
            picker.pickerStyle(.menu).frame(minHeight: GolfSpace.target)
        } else {
            picker.pickerStyle(.segmented).labelsHidden()
        }
    }
}

struct MyGameRecentForm: View {
    @Environment(\.clubPalette) private var palette
    @Environment(\.locale) private var locale
    @Environment(\.dynamicTypeSize) private var typeSize
    let profile: GolfPerformanceProfile
    let fullPerformance: (GolfPerformanceProfile.FormWindow) -> Void
    @State private var window: GolfPerformanceProfile.FormWindow
    @State private var expanded: Bool

    init(profile: GolfPerformanceProfile, expanded: Bool = false,
         fullPerformance: @escaping (GolfPerformanceProfile.FormWindow) -> Void) {
        self.profile = profile
        self.fullPerformance = fullPerformance
        _window = State(initialValue: profile.defaultFormWindow)
        _expanded = State(initialValue: expanded)
    }

    var body: some View {
        let length = profile.latestHoleCount ?? 18
        let form = profile.recentForm(window: window, holes: length)
        ClubCard(title: "Recent Form") {
            VStack(alignment: .leading, spacing: 12) {
                FormWindowPicker(window: $window)
                snapshot(form)
            }
            .padding(.vertical, 8)
            DisclosureGroup(isExpanded: $expanded) {
                details(form)
            } label: {
                Group {
                    if form.scores.count > 0 {
                        Text("\(length) holes · \(form.scores.count) complete cards")
                    } else {
                        Text("\(form.totals.cards) cards · \(form.totals.holes) scored holes")
                    }
                }.font(.subheadline).foregroundStyle(palette.graphite)
            }
            Divider()
            CaddieAction(title: "Full performance", symbol: "chart.bar", disclosure: true) { fullPerformance(window) }
        }
    }

    @ViewBuilder private func snapshot(_ form: GolfPerformanceProfile.RecentForm) -> some View {
        let totals = form.totals
        let putts = totals.zoneHoles > 0 ? number(Double(totals.zonePutts) / Double(totals.zoneHoles)) : nil
        let fairways = totals.firAnswered > 0 ? (Double(totals.firHit) / Double(totals.firAnswered))
            .formatted(.percent.locale(locale).precision(.fractionLength(0))) : nil
        if let average = form.scores.average, typeSize <= .xxLarge {
            HStack(spacing: 4) {
                GolfMetric("Avg gross", number(average)).accessibilityLabel("Average gross")
                    .accessibilityValue(number(average))
                if let putts { GolfMetric("Putts/hole", putts) }
                if let fairways { GolfMetric("Fairways", fairways) }
            }
        } else if totals.holes > 0 {
            VStack(spacing: 8) {
                if let average = form.scores.average {
                    CaddieValue(title: "Average gross", value: number(average))
                } else {
                    CaddieValue(title: "Gross per entered hole", value: number(Double(totals.gross) / Double(totals.holes)))
                }
                if let putts { CaddieValue(title: "Putts/hole", value: putts) }
                if let fairways { CaddieValue(title: "Fairways", value: fairways) }
            }
        } else {
            Text("No qualifying cards in this period.").foregroundStyle(palette.graphite)
        }
    }

    private func details(_ form: GolfPerformanceProfile.RecentForm) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            if form.scores.count > 0 {
                Text("\(form.totals.cards) cards · \(form.holes) holes each · \(form.totals.holes) entered holes")
                    .font(.footnote).foregroundStyle(palette.graphite)
            } else if form.totals.holes > 0 {
                Text("Partial card · entered holes only").font(.footnote).foregroundStyle(palette.graphite)
            }
            if form.grossChange != nil {
                Text("Changes: last 5 vs previous 5").font(.footnote).foregroundStyle(palette.accent)
            }
            if let delta = form.grossChange { change(delta, unit: "strokes") }
            if form.totals.zoneHoles > 0 {
                Divider()
                CaddieValue(title: "Putts / valid putting hole", value: "\(form.totals.zonePutts) / \(form.totals.zoneHoles)")
                if let delta = form.puttingChange { change(delta, unit: "putts per hole") }
            }
            if form.totals.firAnswered > 0 {
                Divider()
                CaddieValue(title: "Fairways hit / answered", value: "\(form.totals.firHit) / \(form.totals.firAnswered)")
                if let delta = form.fairwayChange { change(delta * 100, unit: "percentage points") }
            }
            if window == .last5 && form.grossChange == nil {
                Text("Changes need two sets of five complete cards with distinct date boundaries.")
                    .font(.footnote).foregroundStyle(palette.saddle)
            } else if window == .last5 && (form.puttingChange == nil || form.fairwayChange == nil) {
                Text("Rate changes need enough valid counters in both sets of five.")
                    .font(.footnote).foregroundStyle(palette.saddle)
            } else if form.scores.count < 5 {
                Text("Limited sample, not a reliable trend.").font(.footnote).foregroundStyle(palette.saddle)
            }
        }.font(.subheadline)
    }

    private func number(_ value: Double) -> String {
        value.formatted(.number.locale(locale).precision(.fractionLength(1)))
    }

    private func change(_ delta: Double, unit: String.LocalizationValue) -> some View {
        let value = delta.formatted(.number.locale(locale).precision(.fractionLength(1...2))
            .sign(strategy: .always(includingZero: false)))
        let unit = String(localized: unit, locale: locale)
        return Text("\(value) \(unit)")
            .font(.footnote.monospacedDigit()).foregroundStyle(palette.accent)
    }
}

struct MyGamePerformance: View {
    @Environment(\.locale) private var locale
    @Environment(\.clubPalette) private var palette
    @Environment(\.dynamicTypeSize) private var typeSize
    let profile: GolfPerformanceProfile
    @State private var window: GolfPerformanceProfile.FormWindow

    init(profile: GolfPerformanceProfile, window: GolfPerformanceProfile.FormWindow) {
        self.profile = profile
        _window = State(initialValue: window)
    }

    private var totals: GolfPerformanceProfile.Totals {
        switch window {
        case .last5: profile.last5
        case .last10: profile.last10
        case .lifetime: profile.lifetime
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            FormWindowPicker(window: $window)
            Text("\(totals.cards) scored cards · \(totals.partialCards) partial · \(totals.holes) entered holes")
                .font(.subheadline).foregroundStyle(palette.graphite)
            if totals.cards < 5 { Text("Limited sample, not a reliable trend.").font(.footnote).foregroundStyle(palette.saddle) }
            if scores(profile.scoring9).count > 0 {
                scoring("9-hole complete cards", scoring: profile.scoring9)
            }
            if scores(profile.scoring18).count > 0 {
                scoring("18-hole complete cards", scoring: profile.scoring18)
            }
            ClubPanel {
                DisclosureGroup("Recorded hole measures") { holeMeasures }
                Divider()
                DisclosureGroup("How scores are counted") {
                    Text("Recorded · saved phone and X4 scorecards")
                    Text("Recent windows exclude undated and future cards. Each complete-card window uses the latest eligible 9- or 18-hole cards; hole measures use the latest scored cards of either length. Same-day order is unknown.")
                    Text("Recent Form uses one card length. Changes require ten complete cards, with no tied dates across windows and complete counters for each rate.")
                    Text("\(profile.undatedCards) undated cards · \(profile.futureDatedCards) future cards excluded from recent windows")
                }.font(.subheadline).foregroundStyle(palette.graphite)
            }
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

    private func scores(_ scoring: GolfPerformanceProfile.Scoring) -> GolfPerformanceProfile.ScoreStatistics {
        switch window {
        case .last5: scoring.last5
        case .last10: scoring.last10
        case .lifetime: scoring.lifetime
        }
    }

    private func scoring(_ title: LocalizedStringKey, scoring: GolfPerformanceProfile.Scoring) -> some View {
        let stats = scores(scoring)
        return ClubCard(title: title, spacing: 8) {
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
