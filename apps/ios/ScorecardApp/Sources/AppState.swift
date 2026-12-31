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

    var isEditingArchivedRound: Bool { editingFilename != nil }

    init(store: GolfLocalStore = .defaultDocumentsStore(), support: URL = .applicationSupportDirectory) {
        self.store = store
        chats = ParChatHistory(directory: support)
        coaching = CaddieCoachingStore(directory: support)
        parStore = ParRoundStore(directory: support, active: store.activeRoundURL)
        reactionStore = ScoreReaction.History.Store(directory: support, active: store.activeRoundURL)
        reloadAll()
    }

    func reloadAll() {
        if activeRound == nil, let saved = store.loadActiveRound() {
            activeRound = saved
            scoreReactions = reactionStore.load()
            par = parStore.load(for: saved)
        }
        archivedRounds = store.listArchivedRounds()
        courses = store.listCourses()
        recentCourses = store.recentCourses(limit: 5, archived: archivedRounds, courses: courses)
        playerGroups = store.playerHistoryGroups(archived: archivedRounds)
        refreshProfiles()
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

    func beginEditingArchivedRound(_ entry: ArchivedRoundEntry) {
        scoreReactions.cancelPending()
        promptedFairways.removeAll()
        resetPar(clear: false)
        editingFilename = entry.filename
        var copy = entry.round
        copy.currentHole = 0
        copy.currentPlayer = copy.enabledPlayerSlots.first ?? 0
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
        guard let round = activeRound else { return nil }
        do {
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
