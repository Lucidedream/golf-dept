import Foundation
import Observation
import ScorecardCore
import SwiftUI
#if canImport(UIKit)
import UIKit
#endif

@Observable
@MainActor
final class AppState {
    let store: GolfLocalStore
    let voice = ParVoice()
    var chats: ParChatHistory
    let swingLessons: SwingThoughtStore
    let swingThoughts: SwingThoughtStore
    let swingVideos: SwingVideoStore
    var coaching: CaddieCoachingStore
    private let parStore: ParRoundStore
    private(set) var par: ParRound?
    private(set) var briefing: String?
    private var pendingBriefing = false

    var activeRound: GolfRound?
    private let reactionStore: ScoreReaction.History.Store
    @ObservationIgnored private var scoreReactions = ScoreReaction.History()
    var promptedFairways: Set<Int> = []
    var editingFilename: String?
    var archivedRounds: [ArchivedRoundEntry] = []
    var courses: [GolfCourse] = []
    var recentCourses: [GolfCourse] = []
    var playerGroups: [PlayerHistoryGroup] = []
    private(set) var performanceProfiles: [String: GolfPerformanceProfile] = [:]
    private(set) var evidenceRevision = UUID()
    private var evidenceDay: UInt16?
    var lastError: String?
    var locale = ClubLanguage.system.locale()
    private static let preferencesKey = "clubhouse.myGame.identity.v1"
    private var myGamePreferences: GolferPreferences {
        didSet {
            if oldValue.me != myGamePreferences.me || oldValue.receipts != myGamePreferences.receipts {
                saveMyGamePreferences()
            }
        }
    }
    private let myGamePreferencesURL: URL
    private let identityDefaults: UserDefaults?

    enum MyGameHomeAction { case scan, round }
    struct MyGameHomeRequest: Identifiable {
        let id = UUID()
        let action: MyGameHomeAction
    }
    var myGameHomeRequest: MyGameHomeRequest?

    var golferNames: [String] {
        var names = Set(playerGroups.map(\.name))
        if let round = activeRound, !isEditingArchivedRound {
            names.formUnion(round.enabledPlayerSlots.map { round.players[$0].name })
        }
        names.formUnion(coaching.namedGolfers)
        names.formUnion(swingLessons.namedGolfers)
        names.formUnion(swingThoughts.namedGolfers)
        names.formUnion(swingVideos.namedGolfers)
        names.formUnion(chats.golfers.compactMap { $0 })
        return names
            .filter { !$0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
            .sorted()
    }

    var meGolfer: String? { myGamePreferences.me }
    private var golferChoice: GolferSessionChoice {
        let live = isEditingArchivedRound ? nil : activeRound.flatMap {
            GolferSelectionPolicy.liveGolfer(in: $0, caddieSlot: par?.options.slot)
        }
        if !isEditingArchivedRound, activeRound != nil, live == nil,
           myGamePreferences.session == .unresolved, meGolfer == nil { return .unresolved }
        return GolferSelectionPolicy.resolve(session: myGamePreferences.session, live: live, me: meGolfer, names: golferNames)
    }
    var selectedGolfer: String? {
        if case .named(let name) = golferChoice { return name }
        return nil
    }
    var needsGolferChoice: Bool { golferChoice == .unresolved }

    func selectGolfer(_ name: String?) { myGamePreferences.select(name) }
    func rememberGolfer(_ name: String?) { myGamePreferences.remember(name) }
    func latestRound(for golfer: String) -> (entry: ArchivedRoundEntry, slot: Int)? {
        GolferSelectionPolicy.latestRound(for: golfer, entries: archivedRounds)
    }
    func newX4Round(for golfer: String) -> (entry: ArchivedRoundEntry, slot: Int)? {
        myGamePreferences.receipts.pending(for: golfer, entries: archivedRounds)
    }
    func markRoundOpened(_ entry: ArchivedRoundEntry, slot: Int) {
        myGamePreferences.receipts.opened(entry, slot: slot)
    }
    func requestMyGameScan() { myGameHomeRequest = MyGameHomeRequest(action: .scan) }
    func requestMyGameRound() { myGameHomeRequest = MyGameHomeRequest(action: .round) }

    private func saveMyGamePreferences() {
        guard let data = try? JSONEncoder().encode(myGamePreferences) else { return }
        if let identityDefaults {
            identityDefaults.set(data, forKey: Self.preferencesKey)
        } else {
            do {
                try FileManager.default.createDirectory(at: myGamePreferencesURL.deletingLastPathComponent(), withIntermediateDirectories: true)
                try data.write(to: myGamePreferencesURL, options: .atomic)
            } catch { lastError = error.localizedDescription }
        }
    }

    var isEditingArchivedRound: Bool { editingFilename != nil }

    init(store: GolfLocalStore = .defaultDocumentsStore(), support: URL = .applicationSupportDirectory,
         defaults: UserDefaults? = nil) {
        self.store = store
        identityDefaults = defaults
        myGamePreferencesURL = support.appendingPathComponent("my-game-identity-v1.json")
        chats = ParChatHistory(directory: support)
        swingLessons = SwingThoughtStore(directory: support, notebook: .lessons)
        swingThoughts = SwingThoughtStore(directory: support)
        swingVideos = SwingVideoStore(directory: support)
        coaching = CaddieCoachingStore(directory: support)
        parStore = ParRoundStore(directory: support, active: store.activeRoundURL)
        reactionStore = ScoreReaction.History.Store(directory: support, active: store.activeRoundURL)
        let preferencesData: Data?
        if let defaults { preferencesData = defaults.data(forKey: Self.preferencesKey) }
        else { preferencesData = try? Data(contentsOf: myGamePreferencesURL) }
        myGamePreferences = preferencesData.flatMap { try? JSONDecoder().decode(GolferPreferences.self, from: $0) }
            ?? GolferPreferences()
        try? coaching.load()
        try? chats.load()
        reloadAll()
    }

    func reloadAll() {
        if activeRound == nil, let saved = store.loadActiveRound() {
            activeRound = saved
            scoreReactions = reactionStore.load()
            par = parStore.load(for: saved)
        }
        archivedRounds = store.listArchivedRounds()
        myGamePreferences.receipts.reconcile(archivedRounds)
        courses = store.listCourses()
        recentCourses = store.recentCourses(limit: 5, archived: archivedRounds, courses: courses)
        playerGroups = store.playerHistoryGroups(archived: archivedRounds)
        refreshProfiles()
    }

    func golfMemory(for golfer: String?) -> CaddieMemory {
        chats.memory(for: golfer, swingThoughts: swingThoughts)
    }

    func clearGolfMemory(for golfer: String?) throws {
        try swingThoughts.clearMemory(for: golfer)
        try chats.clearMemory(for: golfer)
    }

    func refreshProfilesIfNeeded() {
        if evidenceDay != GolfDateCodec.today(calendar: Calendar(identifier: .gregorian)) { refreshProfiles() }
    }

    private func refreshProfiles() {
        evidenceDay = GolfDateCodec.today(calendar: Calendar(identifier: .gregorian))
        performanceProfiles = playerGroups.reduce(into: [:]) { profiles, history in
            profiles[history.name] = GolfPerformanceProfile(history: history)
        }
        evidenceRevision = UUID()
    }

    func performanceProfile(for golfer: String?) -> GolfPerformanceProfile? {
        guard let golfer else { return nil }
        return performanceProfiles[golfer]
    }

    func coachingEvidence(_ plan: CoachingPlan, golfer: String?) -> CoachingEvidence {
        CoachingEvidence(plan: plan, golfer: golfer, profile: performanceProfile(for: golfer))
    }

    func coachingProgress(for golfer: String?) -> CoachingProgress {
        let plans = coaching.plans(for: golfer)
        return CoachingProgress(plans: plans, evidence: Dictionary(uniqueKeysWithValues:
            plans.suffix(CoachingProgress.planLimit).map { ($0.id, coachingEvidence($0, golfer: golfer)) }))
    }

    func startNewRound(_ round: GolfRound, caddie: ParOptions? = nil) {
        scoreReactions = ScoreReaction.History()
        promptedFairways.removeAll()
        editingFilename = nil
        resetPar(clear: true)
        activeRound = round
        par = caddie.flatMap { ParRound(round, options: $0) }
        if par?.options.briefings == true { prepareBriefing(round) }
        flushActiveRound()
    }

    func bringPar(_ options: ParOptions) {
        guard !isEditingArchivedRound, par == nil, let round = activeRound,
              let session = ParRound(round, options: options) else { return }
        par = session
        parStore.save(session)
        if options.briefings, round.currentHole == session.furthestHole,
           !round.players[options.slot].score.isEntered(hole: round.currentHole) {
            prepareBriefing(round)
        }
    }

    func beginEditingArchivedRound(_ entry: ArchivedRoundEntry, playerSlot: Int? = nil) {
        scoreReactions.cancelPending()
        promptedFairways.removeAll()
        resetPar(clear: false)
        editingFilename = entry.filename
        var copy = entry.round
        copy.currentHole = 0
        if let playerSlot, copy.enabledPlayerSlots.contains(playerSlot) { copy.currentPlayer = playerSlot }
        else { copy.currentPlayer = copy.enabledPlayerSlots.first ?? 0 }
        activeRound = copy
    }

    func updateActiveRound(_ mutate: (inout GolfRound) -> Void) {
        guard var round = activeRound else { return }
        let player = round.currentPlayer
        mutate(&round)
        if player != round.currentPlayer || activeRound?.currentHole != round.currentHole {
            scoreReactions.cancelPending()
        }
        if let par, player != round.currentPlayer || round.players[par.options.slot].score.isEntered(hole: round.currentHole) {
            clearBriefing()
        }
        activeRound = round
        if !isEditingArchivedRound {
            flushActiveRound()
        }
    }

    /// Commit the fairway answer and cursor together, before deriving the recap.
    func moveHole(to target: Int, fairway: GolfFairwayState? = nil) -> (recap: Int?, reaction: ScoreReaction?)? {
        guard var round = activeRound, (0..<round.holeCount).contains(target), target != round.currentHole else { return nil }
        let previous = round.currentHole
        if let fairway {
            promptedFairways.insert(previous)
            round.players[round.currentPlayer].score.fairways[previous] = fairway
        }
        clearBriefing()
        let reaction = leavingHole(round)
        round.currentHole = target
        activeRound = round
        let transition = par?.moved(from: previous, to: round)
        if transition?.brief == true { prepareBriefing(round) }
        flushActiveRound()
        return (transition?.recap, reaction)
    }

    private func leavingHole(_ round: GolfRound) -> ScoreReaction? {
        guard !isEditingArchivedRound else { return nil }
        return scoreReactions.leaving(round, slot: par?.options.slot ?? round.currentPlayer)
    }

    func startScoreReaction(_ reaction: ScoreReaction) -> Bool {
        guard !isEditingArchivedRound, scoreReactions.playbackStarted(reaction) else { return false }
        // The final summary plays after the live file and its sidecars have been removed.
        if activeRound != nil { reactionStore.save(scoreReactions) }
        return true
    }

    func setParSpeech(_ enabled: Bool) {
        if !enabled { voice.stopSpeaking() }
        par?.options.speak = enabled
        if par != nil { parStore.save(par) }
    }

    func setParCaddie(_ caddie: Caddie) {
        guard par != nil, par?.options.caddie != caddie else { return }
        voice.stopSpeaking()
        par?.options.caddie = caddie
        parStore.save(par)
        if briefing != nil, let round = activeRound {
            prepareBriefing(round)
        }
    }

    func speakBriefing() {
        guard pendingBriefing, let briefing, let par, let round = activeRound else { return }
        pendingBriefing = false
        guard par.options.speak else { return }
        let hole = round.currentHole
        let player = round.players[par.options.slot]
        let yards = player.yards[hole]
        let distance = yards > 0 ? "\(yards) yards from the \(player.tee) tees. " : ""
        voice.speak("Hole \(round.courseHoleNumber(for: hole)). \(distance)\(briefing)")
    }

    private func prepareBriefing(_ round: GolfRound) {
        guard let par else { return }
        briefing = ParAdvice.briefing(round, slot: par.options.slot, caddie: par.options.caddie)
        pendingBriefing = true
    }

    private func clearBriefing() {
        pendingBriefing = false
        briefing = nil
        voice.stopSpeaking()
    }

    private func resetPar(clear: Bool) {
        clearBriefing()
        voice.stop()
        par = nil
        if clear { parStore.save(nil) }
    }

    func flushActiveRound() {
        guard !isEditingArchivedRound, let round = activeRound else { return }
        do {
            try store.saveActiveRound(round)
            reactionStore.save(scoreReactions)
            if par != nil { parStore.save(par) }
        } catch {
            lastError = String(localized: "Couldn’t save the current round. \(error.localizedDescription)", locale: locale)
        }
    }

    @discardableResult
    func finishActiveRound(theme: ClubTheme) -> (entry: ArchivedRoundEntry, reaction: ScoreReaction?)? {
        guard var round = activeRound else { return nil }
        do {
            // The archive omits the cursor; the returned summary retains the round's Caddie slot.
            if let par { round.currentPlayer = par.options.slot }
            let entry = try store.archiveRound(round, replacingFilename: editingFilename, themeID: theme.rawValue)
            let reaction = leavingHole(round)
            if !isEditingArchivedRound {
                store.clearActiveRound()
                reactionStore.save(nil)
            }
            resetPar(clear: !isEditingArchivedRound)
            activeRound = nil
            editingFilename = nil
            reloadAll()
            return (entry, reaction)
        } catch {
            lastError = String(localized: "Couldn’t archive the round. \(error.localizedDescription)", locale: locale)
            return nil
        }
    }

    func abandonActiveRound() {
        scoreReactions.cancelPending()
        if !isEditingArchivedRound {
            store.clearActiveRound()
            reactionStore.save(nil)
        }
        resetPar(clear: !isEditingArchivedRound)
        activeRound = nil
        editingFilename = nil
        reloadAll()
    }

    func deleteArchivedRound(filename: String) {
        do {
            try store.deleteArchivedRound(filename: filename)
            reloadAll()
        } catch {
            lastError = String(localized: "Couldn’t delete the round. \(error.localizedDescription)", locale: locale)
        }
    }

    func removePlayer(slot: Int, from filename: String) {
        do {
            try store.removePlayer(slot: slot, from: filename)
            reloadAll()
        } catch {
            lastError = String(localized: "Couldn’t remove the player. \(error.localizedDescription)", locale: locale)
        }
    }

    @discardableResult
    func importFromQR(_ linkOrFragment: String, theme: ClubTheme) throws -> QrSyncResult {
        let result = try store.syncFromQR(linkOrFragment, themeID: theme.rawValue)
        myGamePreferences.receipts.record(result)
        reloadAll()
        return result
    }

    func importJsonFile(from url: URL, theme: ClubTheme) throws -> String {
        let accessed = url.startAccessingSecurityScopedResource()
        defer { if accessed { url.stopAccessingSecurityScopedResource() } }
        let data = try Data(contentsOf: url)

        if let course = try? GolfJsonCodec.decodeCourse(data) {
            _ = try store.saveCourse(course)
            reloadAll()
            return String(localized: "Imported course \"\(course.name)\"", locale: locale)
        }
        let round = try GolfJsonCodec.decodeRound(data)
        let entry = try store.archiveRound(round, themeID: theme.rawValue)
        reloadAll()
        return String(localized: "Imported round at \"\(entry.round.courseName)\"", locale: locale)
    }

    func hapticLight() {
        #if canImport(UIKit)
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
        #endif
    }

    func hapticSuccess() {
        #if canImport(UIKit)
        UINotificationFeedbackGenerator().notificationOccurred(.success)
        #endif
    }
}
